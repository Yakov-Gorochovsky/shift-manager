import json
from sqlalchemy import Column, Integer, String, Boolean, DateTime, Float, ForeignKey, Text
from sqlalchemy.orm import relationship
from database import Base


class Role(Base):
    __tablename__ = "roles"
    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String, nullable=False, unique=True)


class Config(Base):
    __tablename__ = "config"
    id = Column(Integer, primary_key=True, default=1)
    schedule_start = Column(DateTime, nullable=True)
    schedule_end = Column(DateTime, nullable=True)
    shift_duration_hours = Column(Float, default=8.0)
    min_rest_shifts = Column(Integer, default=2)


class ShiftType(Base):
    __tablename__ = "shift_types"
    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String, nullable=False)
    color = Column(String, default="#4f8ef7")
    requirements_json = Column(Text, default="{}")  # {"Chef": 1, "Sous Chef": 2}

    shifts = relationship("Shift", back_populates="shift_type", cascade="all, delete-orphan")

    @property
    def requirements(self):
        return json.loads(self.requirements_json)

    @requirements.setter
    def requirements(self, value):
        self.requirements_json = json.dumps(value)


class Person(Base):
    __tablename__ = "people"
    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String, nullable=False)
    roles_json = Column(Text, default="[]")  # ["Chef", "Head Waiter"]

    attendances = relationship("Attendance", back_populates="person", cascade="all, delete-orphan")
    assignments = relationship("Assignment", back_populates="person", cascade="all, delete-orphan")

    @property
    def roles(self):
        return json.loads(self.roles_json)

    @roles.setter
    def roles(self, value):
        self.roles_json = json.dumps(value)


class Attendance(Base):
    __tablename__ = "attendance"
    id = Column(Integer, primary_key=True, autoincrement=True)
    person_id = Column(Integer, ForeignKey("people.id"), nullable=False)
    arrival = Column(DateTime, nullable=False)
    departure = Column(DateTime, nullable=True)

    person = relationship("Person", back_populates="attendances")


class Shift(Base):
    __tablename__ = "shifts"
    id = Column(Integer, primary_key=True, autoincrement=True)
    shift_type_id = Column(Integer, ForeignKey("shift_types.id"), nullable=False)
    start = Column(DateTime, nullable=False)
    end = Column(DateTime, nullable=False)

    shift_type = relationship("ShiftType", back_populates="shifts")
    assignments = relationship("Assignment", back_populates="shift", cascade="all, delete-orphan")


class Assignment(Base):
    __tablename__ = "assignments"
    id = Column(Integer, primary_key=True, autoincrement=True)
    shift_id = Column(Integer, ForeignKey("shifts.id"), nullable=False)
    person_id = Column(Integer, ForeignKey("people.id"), nullable=False)
    role = Column(String, nullable=False)
    is_manual = Column(Boolean, default=False)
    is_warning = Column(Boolean, default=False)

    shift = relationship("Shift", back_populates="assignments")
    person = relationship("Person", back_populates="assignments")
