from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
import json

from database import engine, get_db, Base
from models import Config, ShiftType, Person, Attendance, Shift, Assignment, Role
from scheduler import generate_shifts, run_auto_assign, validate_manual_assignment

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Shift Manager")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Init default config ────────────────────────────────────────────────────────

def ensure_config(db: Session):
    if not db.query(Config).first():
        db.add(Config(id=1))
        db.commit()


# ── Pydantic schemas ───────────────────────────────────────────────────────────

class ConfigUpdate(BaseModel):
    schedule_start: Optional[datetime] = None
    schedule_end: Optional[datetime] = None
    shift_duration_hours: Optional[float] = None
    min_rest_shifts: Optional[int] = None


class ShiftTypeCreate(BaseModel):
    name: str
    color: str = "#4f8ef7"
    requirements: dict  # {"Chef": 1, "Sous Chef": 2}


class ShiftTypeUpdate(BaseModel):
    name: Optional[str] = None
    color: Optional[str] = None
    requirements: Optional[dict] = None


class PersonCreate(BaseModel):
    name: str
    roles: List[str]


class PersonUpdate(BaseModel):
    name: Optional[str] = None
    roles: Optional[List[str]] = None


class AttendanceCreate(BaseModel):
    person_id: int
    arrival: datetime
    departure: Optional[datetime] = None


class AttendanceUpdate(BaseModel):
    arrival: Optional[datetime] = None
    departure: Optional[datetime] = None


class ManualAssignRequest(BaseModel):
    person_id: int
    role: str


class RoleCreate(BaseModel):
    name: str


class AttendanceCopyCreate(BaseModel):
    person_id: int
    arrival: datetime
    departure: Optional[datetime] = None


# ── Config ─────────────────────────────────────────────────────────────────────

@app.get("/config")
def get_config(db: Session = Depends(get_db)):
    ensure_config(db)
    c = db.query(Config).first()
    return {
        "schedule_start": c.schedule_start,
        "schedule_end": c.schedule_end,
        "shift_duration_hours": c.shift_duration_hours,
        "min_rest_shifts": c.min_rest_shifts,
    }


@app.put("/config")
def update_config(body: ConfigUpdate, db: Session = Depends(get_db)):
    ensure_config(db)
    c = db.query(Config).first()
    if body.schedule_start is not None:
        c.schedule_start = body.schedule_start
    if body.schedule_end is not None:
        c.schedule_end = body.schedule_end
    if body.shift_duration_hours is not None:
        c.shift_duration_hours = body.shift_duration_hours
    if body.min_rest_shifts is not None:
        c.min_rest_shifts = body.min_rest_shifts
    db.commit()
    return {"ok": True}


@app.post("/config/generate")
def generate_and_assign(db: Session = Depends(get_db)):
    generate_shifts(db)
    run_auto_assign(db)
    return {"ok": True}


# ── Shift Types ────────────────────────────────────────────────────────────────

@app.get("/shift-types")
def list_shift_types(db: Session = Depends(get_db)):
    types = db.query(ShiftType).all()
    return [{"id": st.id, "name": st.name, "color": st.color, "requirements": st.requirements} for st in types]


@app.post("/shift-types")
def create_shift_type(body: ShiftTypeCreate, db: Session = Depends(get_db)):
    st = ShiftType(name=body.name, color=body.color)
    st.requirements = body.requirements
    db.add(st)
    db.commit()
    db.refresh(st)
    return {"id": st.id, "name": st.name, "color": st.color, "requirements": st.requirements}


@app.put("/shift-types/{st_id}")
def update_shift_type(st_id: int, body: ShiftTypeUpdate, db: Session = Depends(get_db)):
    st = db.query(ShiftType).get(st_id)
    if not st:
        raise HTTPException(404)
    if body.name is not None:
        st.name = body.name
    if body.color is not None:
        st.color = body.color
    if body.requirements is not None:
        st.requirements = body.requirements
    db.commit()
    return {"ok": True}


@app.delete("/shift-types/{st_id}")
def delete_shift_type(st_id: int, db: Session = Depends(get_db)):
    st = db.query(ShiftType).get(st_id)
    if not st:
        raise HTTPException(404)
    db.delete(st)
    db.commit()
    return {"ok": True}


# ── Roles ─────────────────────────────────────────────────────────────────────

@app.get("/roles")
def list_roles(db: Session = Depends(get_db)):
    roles = db.query(Role).order_by(Role.name).all()
    return [{"id": r.id, "name": r.name} for r in roles]


@app.post("/roles")
def create_role(body: RoleCreate, db: Session = Depends(get_db)):
    existing = db.query(Role).filter(Role.name == body.name).first()
    if existing:
        raise HTTPException(400, f"Role '{body.name}' already exists")
    r = Role(name=body.name)
    db.add(r)
    db.commit()
    db.refresh(r)
    return {"id": r.id, "name": r.name}


@app.delete("/roles/{role_id}")
def delete_role(role_id: int, db: Session = Depends(get_db)):
    r = db.query(Role).get(role_id)
    if not r:
        raise HTTPException(404)
    db.delete(r)
    db.commit()
    return {"ok": True}


# ── People ─────────────────────────────────────────────────────────────────────

@app.get("/people")
def list_people(db: Session = Depends(get_db)):
    people = db.query(Person).all()
    now = datetime.utcnow()
    result = []
    for p in people:
        open_att = db.query(Attendance).filter(
            Attendance.person_id == p.id,
            Attendance.arrival <= now,
            Attendance.departure == None,
        ).first()
        status = "PRESENT" if open_att else "ABSENT"
        result.append({"id": p.id, "name": p.name, "roles": p.roles, "status": status})
    return result


@app.post("/people")
def create_person(body: PersonCreate, db: Session = Depends(get_db)):
    p = Person(name=body.name)
    p.roles = body.roles
    db.add(p)
    db.commit()
    db.refresh(p)
    return {"id": p.id, "name": p.name, "roles": p.roles}


@app.put("/people/{person_id}")
def update_person(person_id: int, body: PersonUpdate, db: Session = Depends(get_db)):
    p = db.query(Person).get(person_id)
    if not p:
        raise HTTPException(404)
    if body.name is not None:
        p.name = body.name
    if body.roles is not None:
        p.roles = body.roles
    db.commit()
    return {"ok": True}


@app.delete("/people/{person_id}")
def delete_person(person_id: int, db: Session = Depends(get_db)):
    p = db.query(Person).get(person_id)
    if not p:
        raise HTTPException(404)
    db.delete(p)
    db.commit()
    return {"ok": True}


# ── Attendance ─────────────────────────────────────────────────────────────────

@app.get("/attendance")
def list_attendance(db: Session = Depends(get_db)):
    records = db.query(Attendance).all()
    return [{"id": r.id, "person_id": r.person_id, "arrival": r.arrival, "departure": r.departure} for r in records]


@app.post("/attendance")
def create_attendance(body: AttendanceCreate, db: Session = Depends(get_db)):
    r = Attendance(person_id=body.person_id, arrival=body.arrival, departure=body.departure)
    db.add(r)
    db.commit()
    db.refresh(r)
    run_auto_assign(db)
    return {"id": r.id, "person_id": r.person_id, "arrival": r.arrival, "departure": r.departure}


@app.put("/attendance/{att_id}")
def update_attendance(att_id: int, body: AttendanceUpdate, db: Session = Depends(get_db)):
    r = db.query(Attendance).get(att_id)
    if not r:
        raise HTTPException(404)
    if body.arrival is not None:
        r.arrival = body.arrival
    if body.departure is not None:
        r.departure = body.departure
    db.commit()
    run_auto_assign(db)
    return {"ok": True}


@app.delete("/attendance/{att_id}")
def delete_attendance(att_id: int, db: Session = Depends(get_db)):
    r = db.query(Attendance).get(att_id)
    if not r:
        raise HTTPException(404)
    db.delete(r)
    db.commit()
    run_auto_assign(db)
    return {"ok": True}


@app.post("/attendance/copy/{att_id}")
def copy_attendance(att_id: int, body: AttendanceCopyCreate, db: Session = Depends(get_db)):
    source = db.query(Attendance).get(att_id)
    if not source:
        raise HTTPException(404, "Source attendance record not found")
    person = db.query(Person).get(body.person_id)
    if not person:
        raise HTTPException(404, "Person not found")
    r = Attendance(person_id=body.person_id, arrival=body.arrival, departure=body.departure)
    db.add(r)
    db.commit()
    db.refresh(r)
    run_auto_assign(db)
    return {"id": r.id, "person_id": r.person_id, "arrival": r.arrival, "departure": r.departure}


# ── Schedule ───────────────────────────────────────────────────────────────────

@app.get("/schedule")
def get_schedule(db: Session = Depends(get_db)):
    shifts = db.query(Shift).order_by(Shift.start, Shift.shift_type_id).all()
    people = {p.id: p for p in db.query(Person).all()}
    result = []
    for shift in shifts:
        st = shift.shift_type
        reqs = st.requirements
        assignments_out = []
        filled_roles = {}
        for a in shift.assignments:
            person = people.get(a.person_id)
            assignments_out.append({
                "id": a.id,
                "person_id": a.person_id,
                "person_name": person.name if person else "Unknown",
                "role": a.role,
                "is_manual": a.is_manual,
                "is_warning": a.is_warning,
            })
            filled_roles[a.role] = filled_roles.get(a.role, 0) + 1

        # Compute per-role fill status
        role_status = {}
        for role, needed in reqs.items():
            filled = filled_roles.get(role, 0)
            role_status[role] = {"needed": needed, "filled": filled}

        fully_filled = all(v["filled"] >= v["needed"] for v in role_status.values())
        has_gaps = any(v["filled"] < v["needed"] for v in role_status.values())

        result.append({
            "id": shift.id,
            "shift_type_id": st.id,
            "shift_type_name": st.name,
            "shift_type_color": st.color,
            "start": shift.start,
            "end": shift.end,
            "requirements": reqs,
            "role_status": role_status,
            "assignments": assignments_out,
            "fully_filled": fully_filled,
            "has_gaps": has_gaps,
        })

    return result


@app.post("/schedule/shifts/{shift_id}/assign")
def manual_assign(shift_id: int, body: ManualAssignRequest, db: Session = Depends(get_db)):
    shift = db.query(Shift).get(shift_id)
    if not shift:
        raise HTTPException(404, "Shift not found")
    person = db.query(Person).get(body.person_id)
    if not person:
        raise HTTPException(404, "Person not found")
    if body.role not in person.roles:
        raise HTTPException(400, f"Person does not have role '{body.role}'")

    # Check if already assigned
    existing = db.query(Assignment).filter(
        Assignment.shift_id == shift_id,
        Assignment.person_id == body.person_id,
    ).first()
    if existing:
        raise HTTPException(400, "Already assigned to this shift")

    validation = validate_manual_assignment(db, body.person_id, shift_id)
    a = Assignment(
        shift_id=shift_id,
        person_id=body.person_id,
        role=body.role,
        is_manual=True,
        is_warning=validation["has_warning"],
    )
    db.add(a)
    db.commit()
    run_auto_assign(db)
    return {"ok": True, "warnings": validation["warnings"]}


@app.delete("/schedule/assignments/{assignment_id}")
def remove_assignment(assignment_id: int, db: Session = Depends(get_db)):
    a = db.query(Assignment).get(assignment_id)
    if not a:
        raise HTTPException(404)
    db.delete(a)
    db.commit()
    run_auto_assign(db)
    return {"ok": True}


@app.post("/schedule/reassign")
def reassign_all(db: Session = Depends(get_db)):
    run_auto_assign(db)
    return {"ok": True}
