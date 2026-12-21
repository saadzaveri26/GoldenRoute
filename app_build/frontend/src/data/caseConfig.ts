import type { CaseType, Severity } from '../types/goldenroute'

export interface CaseConfigItem {
  value: CaseType
  label: string
  checklist: string[]
}

// Single frontend source of truth matching app_build/backend/app/engine/config.py
export const CASE_CONFIG: Record<CaseType, CaseConfigItem> = {
  stroke: {
    value: 'stroke',
    label: 'Stroke',
    checklist: ['CT scanner slot cleared', 'Neurologist alerted', 'Stroke / ICU bed ready'],
  },
  cardiac: {
    value: 'cardiac',
    label: 'Cardiac (STEMI)',
    checklist: ['Cath lab prepped', 'Cardiologist on standby', 'CCU bed reserved'],
  },
  trauma: {
    value: 'trauma',
    label: 'Major Trauma',
    checklist: [
      'Trauma team assembled',
      'Operating theatre cleared',
      'Blood bank units staged',
      'Trauma / ICU bed ready',
    ],
  },
  obstetric: {
    value: 'obstetric',
    label: 'Obstetric',
    checklist: [
      'Obstetrician alerted',
      'Operating theatre cleared',
      'Blood bank units staged',
      'NICU bed reserved',
    ],
  },
}

export const CASE_OPTIONS: CaseConfigItem[] = [
  CASE_CONFIG.stroke,
  CASE_CONFIG.cardiac,
  CASE_CONFIG.trauma,
  CASE_CONFIG.obstetric,
]

export const SEVERITY_META: Record<
  Severity,
  { label: string; className: string }
> = {
  critical: {
    label: 'Critical',
    className: 'border-rose-400/60 bg-rose-500/20 text-rose-200',
  },
  urgent: {
    label: 'Urgent',
    className: 'border-amber-400/60 bg-amber-500/20 text-amber-200',
  },
  moderate: {
    label: 'Moderate',
    className: 'border-sky-400/60 bg-sky-500/20 text-sky-200',
  },
}

export function formatTier(tier: string): string {
  switch (tier) {
    case 'public_tertiary':
      return 'Public tertiary'
    case 'private_tertiary':
      return 'Private tertiary'
    case 'public_general':
      return 'Public general'
    case 'specialty':
      return 'Specialty centre'
    default:
      return 'Hospital'
  }
}

export function formatStatusLabel(status: string): string {
  if (!status) return 'Uncertain'
  return status.charAt(0).toUpperCase() + status.slice(1)
}
