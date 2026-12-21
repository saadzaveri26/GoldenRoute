import { useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  Radio,
} from 'lucide-react'
import { formatStatusLabel } from '../data/caseConfig'
import type { RankedHospital } from '../types/goldenroute'

interface RecommendationCardProps {
  primary: RankedHospital | null
  backup: RankedHospital | null
  loading: boolean
  hasActiveIncident: boolean
  onSelectPrimary: (h: RankedHospital) => void
}

function StatusChip({ statusLabel }: { statusLabel: string }) {
  const lower = statusLabel.toLowerCase()
  const isReady = lower === 'likely ready'
  const isNoFeed = lower === 'no live feed'

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${
        isReady
          ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
          : isNoFeed
            ? 'border-slate-500/60 bg-slate-800 text-slate-200'
            : 'border-amber-400/50 bg-amber-500/15 text-amber-200'
      }`}
    >
      {isReady ? (
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
      ) : isNoFeed ? (
        <Radio className="h-3.5 w-3.5 text-slate-300" />
      ) : (
        <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
      )}
      <span>{formatStatusLabel(statusLabel)}</span>
    </span>
  )
}

export function RecommendationCard({
  primary,
  backup,
  loading,
  hasActiveIncident,
  onSelectPrimary,
}: RecommendationCardProps) {
  const [collapsed, setCollapsed] = useState(false)

  if (loading && !primary) {
    return (
      <section
        aria-label="Loading recommendation"
        className="pointer-events-auto w-full max-w-[360px] rounded-xl border border-slate-700/80 bg-slate-900/95 p-4 shadow-xl backdrop-blur-sm"
      >
        <div className="h-3 w-28 animate-pulse rounded bg-slate-800" />
        <div className="mt-2 h-5 w-4/5 animate-pulse rounded bg-slate-800" />
        <div className="mt-3 h-10 w-full animate-pulse rounded bg-slate-800" />
      </section>
    )
  }

  if (!primary) return null

  const pct = Math.round(primary.p_ready * 100)
  const lowPct = Math.round(primary.p_low * 100)
  const highPct = Math.round(primary.p_high * 100)

  return (
    <section
      aria-label="Recommended hospital"
      aria-live="polite"
      className="animate-panel-enter pointer-events-auto w-full max-w-[360px] rounded-xl border border-slate-700/80 bg-slate-900/95 text-slate-100 shadow-xl backdrop-blur-sm"
    >
      <div className="flex items-center justify-between px-4 py-3">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
          Recommended destination
        </span>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expand recommendation' : 'Collapse recommendation'}
          title={collapsed ? 'Expand recommendation' : 'Collapse recommendation'}
          className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white focus:outline-none focus:ring-2 focus:ring-amber-400"
        >
          {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
        </button>
      </div>

      {!collapsed && (
        <div className="border-t border-slate-800 px-4 pb-4 pt-3">
          <button
            type="button"
            onClick={() => onSelectPrimary(primary)}
            className="w-full text-left focus:outline-none focus:ring-2 focus:ring-amber-400 rounded"
          >
            <h2 className="text-base font-semibold leading-snug text-white hover:text-amber-300">
              {primary.hospital.name}
            </h2>
          </button>

          <div className="mt-3 flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold tracking-tight tabular-nums text-amber-300">
                {pct}%
              </span>
              <span className="text-xs tabular-nums text-slate-300">
                band {lowPct}–{highPct}%
              </span>
            </div>
            <StatusChip statusLabel={primary.status_label} />
          </div>

          <div className="mt-2 flex items-center justify-between text-xs text-slate-300">
            <span className="tabular-nums">
              ETA {Math.round(primary.eta_low)}–{Math.round(primary.eta_high)} min
            </span>
            <span className="tabular-nums text-slate-300">
              Expected care {Math.round(primary.expected_minutes)} min
            </span>
          </div>

          <p className="mt-3 rounded-lg border border-slate-800 bg-slate-950/80 px-3 py-2 text-xs leading-relaxed text-slate-200">
            {primary.explanation}
          </p>

          {backup && (
            <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-slate-300">
              <span className="text-slate-400">Backup:</span>
              <span className="truncate font-medium text-slate-200">
                {backup.hospital.name} ({Math.round(backup.p_ready * 100)}%)
              </span>
            </div>
          )}

          {!hasActiveIncident && (
            <div className="mt-3 flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-2 text-xs text-slate-300">
              <Info className="h-3.5 w-3.5 shrink-0 text-sky-400" />
              <span>No active incident. Press Dispatch test incident to route.</span>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
