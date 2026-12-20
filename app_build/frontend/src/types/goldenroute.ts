export type DataSource = 'real' | 'simulated'
export type FeedStatus = 'live' | 'manual' | 'none'
export type CaseType = 'stroke' | 'cardiac' | 'trauma' | 'obstetric'
export type Severity = 'critical' | 'urgent' | 'moderate'
export type FreshnessState = 'live' | 'cached' | 'estimated'

export interface GeoLocation {
  lat: number
  lon: number
}

export interface HospitalState {
  hospital_id: string
  name: string
  area: string
  tier: string
  location: GeoLocation
  reported_at: string
  beds: {
    icu: number
    ccu: number
    nicu: number
    trauma: number
  }
  specialists_on_duty: {
    neurologist: number
    cardiologist: number
    trauma_surgeon: number
    obstetrician: number
  }
  resources: {
    ct: boolean
    cath_lab: boolean
    ot: boolean
    blood_units: number
    ventilators: number
  }
  source: DataSource
  capacity_source: DataSource
  feed: FeedStatus
}

export interface RequirementReadiness {
  name: string
  label: string
  observed: boolean
  prior: number
  probability: number
}

export interface RankedHospital {
  hospital: HospitalState
  p_ready: number
  p_low: number
  p_high: number
  band_width: number
  status_label: string
  eta_low: number
  eta_high: number
  eta_mid: number
  expected_minutes: number
  route_source: DataSource
  flood_affected: boolean
  explanation: string
  requirements: RequirementReadiness[]
}

export interface DecisionPoint {
  location: GeoLocation
  progress: number
  note: string
}

export interface ActiveAmbulance {
  ambulance_id: string
  case_type: CaseType
  severity: Severity
  position: GeoLocation
  primary: string
  backup: string | null
  primary_route: [number, number][]
  backup_route: [number, number][]
  eta_minutes: number
  decision_point?: DecisionPoint | null
}

export interface PreAlertPayload {
  case_type: CaseType
  severity: Severity
  vitals_summary: string
  eta: number
  ambulance_id: string
}

export interface IncidentResponse {
  ambulance_id: string
  case_type: CaseType
  severity: Severity
  advisory_note: string
  primary_hospital_id: string
  backup_hospital_id: string | null
  decision_point: DecisionPoint | null
  primary_route: [number, number][]
  backup_route: [number, number][]
  ranked_hospitals: RankedHospital[]
  pre_alert: PreAlertPayload
}
