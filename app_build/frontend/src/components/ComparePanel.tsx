import { GitCompare, X } from 'lucide-react'
import { CASE_CONFIG } from '../data/caseConfig'
import type { RunComparison } from '../hooks/useGoldenRouteLive'

interface ComparePanelProps {
  run: RunComparison | null
  onClose: () => void
}

export function ComparePanel({ run, onClose }: ComparePanelProps) {
  return (
    <section
      aria-label="Nearest vs GoldenRoute comparison"
      className="animate-panel-enter pointer-events-auto w-full max-w-[380px] rounded-xl border border-slate-700/80 bg-slate-900/95 p-4 text-xs text-slate-100 shadow-2xl backdrop-blur-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitCompare className="h-4 w-4 text-amber-400" />
          <h2 className="text-sm font-semibold text-white">Nearest vs GoldenRoute</h2>
        </div>
        <div className="flex items-center gap-2">
          {run && (
            <span className="rounded border border-slate-700 bg-slate-950 px-2 py-0.5 text-[11px] font-medium tabular-nums text-amber-300">
              Simulation, seed {run.seed}
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close compare mode"
            className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {!run ? (
        <p className="mt-3 rounded-lg border border-slate-800 bg-slate-950 px-3 py-4 text-center text-xs text-slate-300">
          No recorded run available for this seed. Start the backend to load recorded simulation runs.
        </p>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg border border-slate-800 bg-slate-950 p-2.5">
            <div>
              <div className="text-[11px] text-slate-400">Nearest E[T]</div>
              <div className="text-base font-semibold tabular-nums text-slate-200">
                {run.summary.nearest_avg_expected_minutes}m
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">GoldenRoute</div>
              <div className="text-base font-semibold tabular-nums text-emerald-400">
                {run.summary.goldenroute_avg_expected_minutes}m
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Avg saved</div>
              <div className="text-base font-semibold tabular-nums text-amber-300">
                {run.summary.minutes_saved_avg}m
              </div>
              <div className="text-[11px] text-slate-300">
                {run.summary.potential_bounces_avoided} bounces avoided
              </div>
            </div>
          </div>

          <div className="mt-3 max-h-44 space-y-1.5 overflow-y-auto pr-1">
            {run.incidents.map((inc) => (
              <div
                key={inc.incident_index}
                className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-2"
              >
                <div className="flex items-center justify-between font-medium text-slate-200">
                  <span>
                    Incident #{inc.incident_index} · {CASE_CONFIG[inc.case_type]?.label ?? inc.case_type}
                  </span>
                  <span className="tabular-nums text-amber-300">
                    {inc.nearest_expected_minutes}m → {inc.recommended_expected_minutes}m
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-slate-300">
                  Nearest: {inc.nearest_hospital} · Recommended: {inc.recommended_hospital}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
