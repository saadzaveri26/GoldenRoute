from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field


class GeoLocation(BaseModel):
    lat: float = Field(..., ge=-90.0, le=90.0)
    lon: float = Field(..., ge=-180.0, le=180.0)


class BedCounts(BaseModel):
    icu: int = Field(..., ge=0)
    ccu: int = Field(..., ge=0)
    nicu: int = Field(..., ge=0)
    trauma: int = Field(..., ge=0)


class SpecialistCounts(BaseModel):
    neurologist: int = Field(..., ge=0)
    cardiologist: int = Field(..., ge=0)
    trauma_surgeon: int = Field(..., ge=0)
    obstetrician: int = Field(..., ge=0)


class ResourceAvailability(BaseModel):
    ct: bool
    cath_lab: bool
    ot: bool
    blood_units: int = Field(..., ge=0)
    ventilators: int = Field(..., ge=0)


DataSource = Literal["real", "simulated"]
FeedStatus = Literal["live", "manual", "none"]
HospitalTier = Literal["public_tertiary", "private_tertiary", "public_general", "specialty"]


class HospitalState(BaseModel):
    """Canonical hospital state contract shared across data, simulator, and API."""

    hospital_id: str
    name: str
    area: str
    tier: HospitalTier
    location: GeoLocation
    reported_at: datetime
    beds: BedCounts
    specialists_on_duty: SpecialistCounts
    resources: ResourceAvailability
    source: DataSource
    capacity_source: DataSource = "simulated"
    feed: FeedStatus
