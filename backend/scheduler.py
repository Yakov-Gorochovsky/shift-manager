from datetime import datetime, timedelta
from collections import defaultdict
from sqlalchemy.orm import Session
from models import Config, ShiftType, Shift, Person, Attendance, Assignment


def generate_shifts(db: Session) -> None:
    """Generate all shift slots for all shift types across the configured period."""
    config = db.query(Config).first()
    if not config or not config.schedule_start or not config.schedule_end:
        return

    shift_types = db.query(ShiftType).all()
    if not shift_types:
        return

    duration = timedelta(hours=config.shift_duration_hours)
    current = config.schedule_start

    # Collect existing manual assignments to preserve them
    manual_assignments = {}  # (shift_type_id, slot_start) -> list of Assignment
    existing_shifts = db.query(Shift).all()
    for shift in existing_shifts:
        for a in shift.assignments:
            if a.is_manual:
                key = (shift.shift_type_id, shift.start)
                manual_assignments.setdefault(key, []).append({
                    "person_id": a.person_id,
                    "role": a.role,
                    "is_manual": True,
                    "is_warning": a.is_warning,
                })

    # Delete all non-manual assignments, then regenerate shifts
    for shift in existing_shifts:
        for a in shift.assignments:
            if not a.is_manual:
                db.delete(a)
    db.flush()

    # Remove shifts that no longer fall in the period, keep ones that do
    existing_shift_keys = {}
    for shift in existing_shifts:
        if shift.start >= config.schedule_start and shift.end <= config.schedule_end:
            existing_shift_keys[(shift.shift_type_id, shift.start)] = shift
        else:
            db.delete(shift)
    db.flush()

    # Generate missing shifts
    current = config.schedule_start
    while current + duration <= config.schedule_end:
        slot_end = current + duration
        for st in shift_types:
            key = (st.id, current)
            if key not in existing_shift_keys:
                shift = Shift(shift_type_id=st.id, start=current, end=slot_end)
                db.add(shift)
                db.flush()
                # Restore manual assignments if they existed for this slot
                for ma in manual_assignments.get(key, []):
                    db.add(Assignment(
                        shift_id=shift.id,
                        person_id=ma["person_id"],
                        role=ma["role"],
                        is_manual=True,
                        is_warning=ma["is_warning"],
                    ))
        current += duration

    db.commit()


def run_auto_assign(db: Session) -> None:
    """
    Run fair global assignment algorithm.
    Preserves manual assignments. Clears and refills auto assignments.
    """
    config = db.query(Config).first()
    if not config:
        return

    rest_window = timedelta(hours=config.shift_duration_hours * config.min_rest_shifts)

    # Clear all auto assignments
    auto_assignments = db.query(Assignment).filter(Assignment.is_manual == False).all()
    for a in auto_assignments:
        db.delete(a)
    db.flush()

    # Load data
    people = db.query(Person).all()
    attendances = db.query(Attendance).all()
    shifts = db.query(Shift).order_by(Shift.start, Shift.shift_type_id).all()
    manual_assignments = db.query(Assignment).filter(Assignment.is_manual == True).all()

    # Build attendance index: person_id -> list of (arrival, departure)
    attendance_index = defaultdict(list)
    for att in attendances:
        attendance_index[att.person_id].append((att.arrival, att.departure))

    # Track assignments per person (for fairness + rest checking)
    # person_id -> list of (shift_start, shift_end)
    person_schedule = defaultdict(list)
    person_assignment_count = defaultdict(int)

    # Seed with manual assignments
    for ma in manual_assignments:
        shift = db.query(Shift).get(ma.shift_id)
        if shift:
            person_schedule[ma.person_id].append((shift.start, shift.end))
            person_assignment_count[ma.person_id] += 1

    def is_available(person_id: int, shift_start: datetime, shift_end: datetime) -> bool:
        # Check attendance covers full shift
        covered = False
        for arrival, departure in attendance_index[person_id]:
            dep = departure if departure else datetime.max
            if arrival <= shift_start and dep >= shift_end:
                covered = True
                break
        if not covered:
            return False

        # Check rest constraint (global across all shift types)
        for s_start, s_end in person_schedule[person_id]:
            # Gap between shifts must be >= rest_window
            gap_before = shift_start - s_end
            gap_after = s_start - shift_end
            # If shifts overlap or gap is too small in either direction
            if not (gap_after >= rest_window or gap_before >= rest_window):
                return False
        return True

    def time_since_last(person_id: int, before: datetime) -> timedelta:
        relevant = [s_end for s_start, s_end in person_schedule[person_id] if s_end <= before]
        if not relevant:
            return timedelta(days=9999)
        return before - max(relevant)

    # Process each shift slot in order
    for shift in shifts:
        st = shift.shift_type
        requirements = st.requirements  # {"Chef": 1, "Sous Chef": 2}

        # Find which roles are already covered by manual assignments
        manual_for_shift = [ma for ma in manual_assignments if ma.shift_id == shift.id]
        manual_role_counts = defaultdict(int)
        for ma in manual_for_shift:
            manual_role_counts[ma.role] += 1

        for role, needed in requirements.items():
            already_filled = manual_role_counts.get(role, 0)
            slots_to_fill = needed - already_filled
            if slots_to_fill <= 0:
                continue

            # Find eligible candidates
            candidates = []
            for person in people:
                if role not in person.roles:
                    continue
                if not is_available(person.id, shift.start, shift.end):
                    continue
                candidates.append(person)

            # Sort: fewest total assignments first, then longest gap since last
            candidates.sort(key=lambda p: (
                person_assignment_count[p.id],
                -time_since_last(p.id, shift.start).total_seconds()
            ))

            assigned = 0
            for person in candidates:
                if assigned >= slots_to_fill:
                    break
                a = Assignment(
                    shift_id=shift.id,
                    person_id=person.id,
                    role=role,
                    is_manual=False,
                    is_warning=False,
                )
                db.add(a)
                person_schedule[person.id].append((shift.start, shift.end))
                person_assignment_count[person.id] += 1
                assigned += 1

    db.commit()


def validate_manual_assignment(
    db: Session,
    person_id: int,
    shift_id: int,
) -> dict:
    """Check if a manual assignment violates rest constraints. Returns warning info."""
    config = db.query(Config).first()
    rest_window = timedelta(hours=config.shift_duration_hours * config.min_rest_shifts)

    shift = db.query(Shift).get(shift_id)
    person = db.query(Person).get(person_id)

    existing = (
        db.query(Assignment)
        .join(Shift)
        .filter(Assignment.person_id == person_id, Assignment.shift_id != shift_id)
        .all()
    )

    warnings = []
    for a in existing:
        s = a.shift
        gap_before = shift.start - s.end
        gap_after = s.start - shift.end
        if not (gap_after >= rest_window or gap_before >= rest_window):
            warnings.append(f"Rest conflict with shift {s.start.strftime('%Y-%m-%d %H:%M')}")

    return {"warnings": warnings, "has_warning": len(warnings) > 0}
