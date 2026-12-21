from datetime import datetime
from typing import Any, Literal
from pydantic import BaseModel, ConfigDict, Field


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
CaseType = Literal["stroke", "cardiac", "trauma", "obstetric"]
Severity = Literal["critical", "urgent", "moderate"]
ScenarioType = Literal["flood", "traffic", "hospital_failure", "clear", "reset"]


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


class IncidentRequest(BaseModel):
    """Minimal DPDP-aligned incident payload. No names, phone numbers, or IDs."""

    model_config = ConfigDict(extra="forbid")

    case_type: CaseType
    severity: Severity = "critical"
    location: GeoLocation
    vitals_summary: str = Field(default="BP 90/60, SpO2 92%", max_length=120)


class PreAlertPayload(BaseModel):
    """Strict privacy-minimized pre-alert payload for the receiving hospital."""

    model_config = ConfigDict(extra="forbid")

    case_type: CaseType
    severity: Severity
    vitals_summary: str
    eta: float = Field(..., ge=0.0)
    ambulance_id: str


class RequirementReadinessDTO(BaseModel):
    name: str
    label: str
    observed: bool
    prior: float
    probability: float


class RankedHospitalDTO(BaseModel):
    hospital: HospitalState
    p_ready: float
    p_low: float
    p_high: float
    band_width: float
    status_label: str
    eta_low: float
    eta_high: float
    eta_mid: float
    expected_minutes: float
    route_source: DataSource
    flood_affected: bool
    explanation: str
    requirements: list[RequirementReadinessDTO]


class DecisionPointDTO(BaseModel):
    location: GeoLocation
    progress: float
    note: str


class NextStepDTO(BaseModel):
    """Turn-by-turn next maneuver instruction for navigation banner."""

    instruction: str
    street: str
    distance_m: float = Field(..., ge=0.0)
    maneuver_type: str
    bearing_after: float = Field(..., ge=0.0, lt=360.0)


class IncidentResponse(BaseModel):
    ambulance_id: str
    case_type: CaseType
    severity: Severity
    advisory_note: str
    primary_hospital_id: str
    backup_hospital_id: str | None
    decision_point: DecisionPointDTO | None
    primary_route: list[tuple[float, float]]
    backup_route: list[tuple[float, float]]
    next_step: NextStepDTO | None = None
    heading_deg: float = 0.0
    remaining_distance_m: float = 0.0
    eta_low: float = 0.0
    eta_high: float = 0.0
    ranked_hospitals: list[RankedHospitalDTO]
    pre_alert: PreAlertPayload


class ScenarioRequest(BaseModel):
    type: ScenarioType
    params: dict[str, Any] = Field(default_factory=dict)
