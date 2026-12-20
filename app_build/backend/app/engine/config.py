from dataclasses import dataclass
from typing import Callable

from app.schemas import HospitalState


@dataclass(frozen=True)
class RequirementSpec:
    name: str
    label: str
    check: Callable[[HospitalState], bool]
    base_prior: float


# Single config table for case-type requirements so new case types or cities
# do not require changing the readiness maths.
CASE_REQUIREMENTS: dict[str, list[RequirementSpec]] = {
    "stroke": [
        RequirementSpec(
            name="ct",
            label="CT scanner",
            check=lambda h: h.resources.ct,
            base_prior=0.82,
        ),
        RequirementSpec(
            name="neurologist",
            label="Neurologist on duty",
            check=lambda h: h.specialists_on_duty.neurologist > 0,
            base_prior=0.62,
        ),
        RequirementSpec(
            name="icu_bed",
            label="Stroke / ICU bed",
            check=lambda h: h.beds.icu > 0,
            base_prior=0.68,
        ),
    ],
    "cardiac": [
        RequirementSpec(
            name="cath_lab",
            label="Cath lab",
            check=lambda h: h.resources.cath_lab,
            base_prior=0.78,
        ),
        RequirementSpec(
            name="cardiologist",
            label="Cardiologist on duty",
            check=lambda h: h.specialists_on_duty.cardiologist > 0,
            base_prior=0.72,
        ),
        RequirementSpec(
            name="ccu_bed",
            label="CCU bed",
            check=lambda h: h.beds.ccu > 0,
            base_prior=0.65,
        ),
    ],
    "trauma": [
        RequirementSpec(
            name="trauma_team",
            label="Trauma surgeon",
            check=lambda h: h.specialists_on_duty.trauma_surgeon > 0,
            base_prior=0.68,
        ),
        RequirementSpec(
            name="ot",
            label="Operating theatre",
            check=lambda h: h.resources.ot,
            base_prior=0.84,
        ),
        RequirementSpec(
            name="blood_units",
            label="Blood bank units",
            check=lambda h: h.resources.blood_units >= 2,
            base_prior=0.80,
        ),
        RequirementSpec(
            name="trauma_icu_bed",
            label="Trauma / ICU bed",
            check=lambda h: h.beds.trauma > 0 or h.beds.icu > 0,
            base_prior=0.66,
        ),
    ],
    "obstetric": [
        RequirementSpec(
            name="obstetrician",
            label="Obstetrician on duty",
            check=lambda h: h.specialists_on_duty.obstetrician > 0,
            base_prior=0.70,
        ),
        RequirementSpec(
            name="ot",
            label="Operating theatre",
            check=lambda h: h.resources.ot,
            base_prior=0.84,
        ),
        RequirementSpec(
            name="blood_units",
            label="Blood bank units",
            check=lambda h: h.resources.blood_units >= 2,
            base_prior=0.80,
        ),
        RequirementSpec(
            name="nicu_bed",
            label="NICU bed",
            check=lambda h: h.beds.nicu > 0,
            base_prior=0.60,
        ),
    ],
}

DEFAULT_TAU_MINUTES = 20.0
DEFAULT_HANDOVER_MINUTES = 12.0


def rule_based_prior(
    hospital: HospitalState,
    req: RequirementSpec,
    hour_utc: int,
    weekday: int,
) -> float:
    """
    Rule-based prior availability for a requirement given hospital tier,
    IST hour of day, and weekday (0=Monday .. 6=Sunday).
    """
    p = req.base_prior

    # Tertiary hospitals have higher baseline capability
    if hospital.tier == "private_tertiary":
        p += 0.07
    elif hospital.tier == "public_tertiary":
        p += 0.03
    elif hospital.tier == "public_general":
        p -= 0.12

    # Peak evening/night IST hours slightly reduce bed/specialist availability
    ist_hour = (hour_utc + 5) % 24
    if 18 <= ist_hour <= 23 or 0 <= ist_hour <= 3:
        p -= 0.06
    elif 9 <= ist_hour <= 17:
        p += 0.03

    # Sunday slightly reduces specialist coverage
    if weekday == 6:
        p -= 0.04

    return max(0.05, min(0.95, p))
