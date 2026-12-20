import math
from dataclasses import dataclass
from datetime import datetime

from app.engine.config import (
    CASE_REQUIREMENTS,
    DEFAULT_TAU_MINUTES,
    rule_based_prior,
)
from app.schemas import HospitalState


@dataclass(frozen=True)
class RequirementReadiness:
    name: str
    label: str
    observed: bool
    prior: float
    probability: float


@dataclass(frozen=True)
class ReadinessResult:
    hospital_id: str
    p_ready: float
    p_low: float
    p_high: float
    band_width: float
    trust_weight: float
    age_minutes: float
    status_label: str
    requirements: list[RequirementReadiness]


def compute_readiness(
    hospital: HospitalState,
    case_type: str,
    now: datetime,
    tau_minutes: float = DEFAULT_TAU_MINUTES,
) -> ReadinessResult:
    """
    Compute arrival readiness probability P_ready and confidence band.
    Independence across requirements is assumed for the MVP.
    """
    reqs = CASE_REQUIREMENTS.get(case_type)
    if reqs is None:
        raise ValueError(f"Unsupported case_type: {case_type}")

    age_minutes = max(0.0, (now - hospital.reported_at).total_seconds() / 60.0)

    if hospital.feed == "none":
        w = 0.0
    else:
        w = math.exp(-age_minutes / tau_minutes)

    p_ready = 1.0
    req_results: list[RequirementReadiness] = []

    for req in reqs:
        observed_bool = req.check(hospital)
        observed = 1.0 if observed_bool else 0.0
        prior = rule_based_prior(hospital, req, now.hour, now.weekday())
        p_r = w * observed + (1.0 - w) * prior
        p_ready *= p_r
        req_results.append(
            RequirementReadiness(
                name=req.name,
                label=req.label,
                observed=observed_bool,
                prior=round(prior, 4),
                probability=round(p_r, 4),
            )
        )

    # Confidence band widens as trust weight w falls; widest when w == 0 (no feed)
    half_band = 0.04 + 0.24 * (1.0 - w)
    p_low = max(0.0, round(p_ready - half_band, 4))
    p_high = min(1.0, round(p_ready + half_band, 4))
    band_width = round(p_high - p_low, 4)

    if hospital.feed == "none":
        status_label = "no live feed"
    elif p_ready >= 0.70:
        status_label = "likely ready"
    else:
        status_label = "uncertain"

    return ReadinessResult(
        hospital_id=hospital.hospital_id,
        p_ready=round(p_ready, 4),
        p_low=p_low,
        p_high=p_high,
        band_width=band_width,
        trust_weight=round(w, 4),
        age_minutes=round(age_minutes, 2),
        status_label=status_label,
        requirements=req_results,
    )
