import type { RunComparison } from '../hooks/useGoldenRouteLive'
import type { RankedHospital } from '../types/goldenroute'

export interface DemoStep {
  step: number
  title: string
  description: string
  action: 'incident' | 'flood' | 'hospital_failure' | 'compare'
}

export const DEMO_SCRIPT: DemoStep[] = [
  {
    step: 1,
    title: 'Dispatch Critical Stroke',
    description: 'Ambulance amb-001 dispatched near Dadar/Parel. Primary and backup selected by E[T].',
    action: 'incident',
  },
  {
    step: 2,
    title: 'Trigger Hindmata Flood',
    description: 'Monsoon waterlogging at Hindmata increases route ETA and uncertainty.',
    action: 'flood',
  },
  {
    step: 3,
    title: 'Primary Hospital Failure',
    description: 'Primary hospital loses CT/specialist. GoldenRoute switches recommendation to backup.',
    action: 'hospital_failure',
  },
  {
    step: 4,
    title: 'Compare Nearest vs GoldenRoute',
    description: 'Replay seed 42 outcomes: minutes saved and potential bounces avoided.',
    action: 'compare',
  },
]

// Offline fallback run (matches app_build/.data/runs/42.json)
export const OFFLINE_RUN_42: RunComparison = {
  seed: 42,
  source: 'simulated',
  incidents: [
    {
      incident_index: 1,
      case_type: 'stroke',
      nearest_hospital: 'King Edward Memorial (KEM) Hospital',
      nearest_expected_minutes: 31.4,
      recommended_hospital: 'PD Hinduja Hospital',
      recommended_expected_minutes: 18.2,
    },
    {
      incident_index: 2,
      case_type: 'cardiac',
      nearest_hospital: 'KB Bhabha Municipal General Hospital',
      nearest_expected_minutes: 34.8,
      recommended_hospital: 'Lilavati Hospital and Research Centre',
      recommended_expected_minutes: 16.5,
    },
    {
      incident_index: 3,
      case_type: 'trauma',
      nearest_hospital: 'Rajawadi Municipal Hospital',
      nearest_expected_minutes: 29.5,
      recommended_hospital: 'SevenHills Hospital',
      recommended_expected_minutes: 19.8,
    },
  ],
  summary: {
    nearest_avg_expected_minutes: 31.9,
    goldenroute_avg_expected_minutes: 18.17,
    minutes_saved_avg: 13.73,
    potential_bounces_avoided: 3,
  },
}

// Offline fallback hospitals if backend is unreachable during Demo Mode
export const OFFLINE_DEMO_HOSPITALS: RankedHospital[] = [
  {
    hospital: {
      hospital_id: 'hosp_hinduja_mahim',
      name: 'PD Hinduja Hospital',
      area: 'Mahim',
      tier: 'private_tertiary',
      location: { lat: 19.0335, lon: 72.8387 },
      reported_at: '2026-12-20T10:28:00Z',
      beds: { icu: 6, ccu: 4, nicu: 2, trauma: 4 },
      specialists_on_duty: { neurologist: 2, cardiologist: 2, trauma_surgeon: 1, obstetrician: 1 },
      resources: { ct: true, cath_lab: true, ot: true, blood_units: 18, ventilators: 7 },
      source: 'real',
      capacity_source: 'simulated',
      feed: 'live',
    },
    p_ready: 0.99,
    p_low: 0.95,
    p_high: 1.0,
    band_width: 0.05,
    status_label: 'likely ready',
    eta_low: 11,
    eta_high: 15,
    eta_mid: 13,
    expected_minutes: 13.2,
    route_source: 'simulated',
    flood_affected: false,
    explanation: 'Recommended: 3 min further than nearest, but 99% likely ready vs 38%.',
    requirements: [
      { name: 'ct', label: 'CT scanner', observed: true, prior: 0.89, probability: 0.99 },
      { name: 'neurologist', label: 'Neurologist on duty', observed: true, prior: 0.72, probability: 0.99 },
      { name: 'icu_bed', label: 'Stroke / ICU bed', observed: true, prior: 0.75, probability: 0.99 },
    ],
  },
  {
    hospital: {
      hospital_id: 'hosp_lilavati_bandra',
      name: 'Lilavati Hospital and Research Centre',
      area: 'Bandra West',
      tier: 'private_tertiary',
      location: { lat: 19.051, lon: 72.8286 },
      reported_at: '2026-12-20T10:27:00Z',
      beds: { icu: 5, ccu: 5, nicu: 3, trauma: 3 },
      specialists_on_duty: { neurologist: 1, cardiologist: 2, trauma_surgeon: 2, obstetrician: 1 },
      resources: { ct: true, cath_lab: true, ot: true, blood_units: 22, ventilators: 6 },
      source: 'real',
      capacity_source: 'simulated',
      feed: 'live',
    },
    p_ready: 0.98,
    p_low: 0.92,
    p_high: 1.0,
    band_width: 0.08,
    status_label: 'likely ready',
    eta_low: 14,
    eta_high: 19,
    eta_mid: 16.5,
    expected_minutes: 17.0,
    route_source: 'simulated',
    flood_affected: false,
    explanation: 'Recommended candidate: 98% likely ready (likely ready), 17 min ETA.',
    requirements: [
      { name: 'ct', label: 'CT scanner', observed: true, prior: 0.89, probability: 0.99 },
      { name: 'neurologist', label: 'Neurologist on duty', observed: true, prior: 0.72, probability: 0.99 },
      { name: 'icu_bed', label: 'Stroke / ICU bed', observed: true, prior: 0.75, probability: 0.99 },
    ],
  },
  {
    hospital: {
      hospital_id: 'hosp_kem_parel',
      name: 'King Edward Memorial (KEM) Hospital',
      area: 'Parel',
      tier: 'public_tertiary',
      location: { lat: 19.0022, lon: 72.8419 },
      reported_at: '2026-12-20T09:50:00Z',
      beds: { icu: 0, ccu: 2, nicu: 1, trauma: 2 },
      specialists_on_duty: { neurologist: 0, cardiologist: 1, trauma_surgeon: 1, obstetrician: 1 },
      resources: { ct: true, cath_lab: true, ot: true, blood_units: 10, ventilators: 3 },
      source: 'real',
      capacity_source: 'simulated',
      feed: 'manual',
    },
    p_ready: 0.38,
    p_low: 0.16,
    p_high: 0.6,
    band_width: 0.44,
    status_label: 'uncertain',
    eta_low: 8,
    eta_high: 12,
    eta_mid: 10,
    expected_minutes: 25.6,
    route_source: 'simulated',
    flood_affected: false,
    explanation: 'Recommended candidate: 38% likely ready (uncertain), 10 min ETA.',
    requirements: [
      { name: 'ct', label: 'CT scanner', observed: true, prior: 0.85, probability: 0.91 },
      { name: 'neurologist', label: 'Neurologist on duty', observed: false, prior: 0.65, probability: 0.52 },
      { name: 'icu_bed', label: 'Stroke / ICU bed', observed: false, prior: 0.71, probability: 0.56 },
    ],
  },
]
