import React from 'react'
import {
  AlertTriangle,
  ArrowUp,
  CornerUpLeft,
  CornerUpRight,
  Eye,
  Flag,
  Navigation,
  RotateCw,
} from 'lucide-react'
import type { ActiveAmbulance, RankedHospital, RerouteEvent } from '../types/goldenroute'

interface TurnByTurnBannerProps {
  ambulance: ActiveAmbulance | null
  destination: RankedHospital | null
  rerouteEvent: RerouteEvent | null
  isFreeFly: boolean
  onViewReroute: () => void
}

function ManeuverIcon({ type }: { type: string }) {
  const t = type.toLowerCase()
  if (t.includes('left')) return <CornerUpLeft className="h-6 w-6 text-amber-400" />
  if (t.includes('right')) return <CornerUpRight className="h-6 w-6 text-amber-400" />
  if (t.includes('roundabout') || t.includes('rotary')) {
    return <RotateCw className="h-6 w-6 text-amber-400" />
  }
  if (t.includes('arrive')) return <Flag className="h-6 w-6 text-emerald-400" />
  if (t.includes('depart')) return <Navigation className="h-6 w-6 text-amber-400" />
  return <ArrowUp className="h-6 w-6 text-amber-400" />
}

function formatDistance(meters: number | undefined): string {
  if (meters == null) return '—'
  if (meters >= 1000) return `${(meters / 1000).toFixed(1)} km`
  return `${Math.max(10, Math.round(meters / 10) * 10)} m`
}

export const TurnByTurnBanner = React.memo(
  function TurnByTurnBanner({
    ambulance,
    destination,
    rerouteEvent,
    isFreeFly,
    onViewReroute,
  }: TurnByTurnBannerProps) {
    if (!ambulance && !rerouteEvent) return null

    if (rerouteEvent) {
      return (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-auto w-[32rem] max-w-[calc(100vw-2rem)] rounded-lg border-2 border-amber-400 bg-slate-900 px-4 py-3 text-slate-100 shadow-2xl"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 rounded-md bg-amber-500/20 p-2">
                <AlertTriangle className="h-6 w-6 text-amber-300" />
              </div>
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-amber-300">
                  Recommended destination changed
                </div>
                <div className="mt-0.5 text-base font-semibold text-slate-50">
                  {rerouteEvent.new_hospital_name}
                </div>
                <p className="mt-1 text-xs text-slate-200">{rerouteEvent.reason}</p>
              </div>
            </div>
            {isFreeFly && (
              <button
                type="button"
                onClick={onViewReroute}
                className="flex shrink-0 items-center gap-1 rounded border border-amber-400 bg-amber-500/20 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/30 focus:outline-none focus:ring-2 focus:ring-amber-400"
              >
                <Eye className="h-3.5 w-3.5" />
                View
              </button>
            )}
          </div>
        </div>
      )
    }

    const step = ambulance?.next_step
    const instruction = step?.instruction ?? 'Proceed along recommended corridor'
    const street = step?.street ?? 'Mumbai Arterial Road'
    const stepDist = formatDistance(step?.distance_m)
    const remDist = formatDistance(ambulance?.remaining_distance_m)
    const etaLow = Math.round(ambulance?.eta_low ?? destination?.eta_low ?? ambulance?.eta_minutes ?? 0)
    const etaHigh = Math.round(ambulance?.eta_high ?? destination?.eta_high ?? (etaLow + 3))

    return (
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-auto w-[32rem] max-w-[calc(100vw-2rem)] rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-slate-100 shadow-2xl"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-slate-700 bg-slate-950">
            <ManeuverIcon type={step?.maneuver_type ?? instruction} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-base font-semibold text-slate-50">
              {instruction}
            </div>
            <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-300">
              <span className="truncate font-medium">{street}</span>
              <span className="text-slate-500">·</span>
              <span className="font-mono text-amber-300">{stepDist}</span>
            </div>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-2 text-xs">
          <div className="flex items-center gap-3 font-mono text-slate-200">
            <span>Rem: {remDist}</span>
            <span className="text-slate-600">|</span>
            <span>
              ETA: {etaLow}–{etaHigh}m
            </span>
          </div>
          {destination && (
            <div className="flex min-w-0 items-center gap-1.5 text-right">
              <span className="shrink-0 text-slate-400">Recommended:</span>
              <span className="max-w-[200px] truncate font-semibold text-slate-100">
                {destination.hospital.name}
              </span>
              <span className="shrink-0 rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[11px] text-amber-300">
                {destination.status_label}
              </span>
            </div>
          )}
        </div>
      </div>
    )
  },
  (prev, next) =>
    prev.rerouteEvent?.started_at === next.rerouteEvent?.started_at &&
    prev.isFreeFly === next.isFreeFly &&
    prev.ambulance?.next_step?.instruction === next.ambulance?.next_step?.instruction &&
    prev.ambulance?.next_step?.distance_m === next.ambulance?.next_step?.distance_m &&
    prev.destination?.hospital.hospital_id === next.destination?.hospital.hospital_id &&
    prev.destination?.status_label === next.destination?.status_label,
)
