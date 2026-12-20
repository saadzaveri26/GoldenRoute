import { GitCompare, X } from 'lucide-react'
import type { RunComparison } from '../hooks/useGoldenRouteLive'

interface ComparePanelProps {
  run: RunComparison
  onClose: () => void
}

export function ComparePanel({ run, onClose }: ComparePanelProps) {
  return (
    <section
      aria-label="Nearest vs GoldenRoute comparison"
      className="pointer-events-auto w-[26rem] max-w-[calc(100vw-2rem)] rounded-lg border border-slate-700 bg-slate-900 p-4 text-xs text-slate-100 shadow-xl"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <GitCompare className="h-4 w-4 text-amber-400" />
          <h2 className="text-sm font-semibold text-slate-50">
            Nearest vs GoldenRoute
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded border border-slate-700 bg-slate-950 px-2 py-0.5 font-mono text-[11px] text-amber-300">
            Simulation, seed {run.seed}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close compare mode"
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 rounded border border-slate-800 bg-slate-950 p-2.5">
        <div>
          <div className="text-[11px] text-slate-400">Nearest Avg E[T]</div>
          <div className="font-mono text-base font-semibold text-slate-200">
            {run.summary.nearest_avg_expected_minutes}m
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-400">GoldenRoute E[T]</div>
          <div className="font-mono text-base font-semibold text-emerald-400">
            {run.summary.goldenroute_avg_expected_minutes}m
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-400">Avg Saved</div>
          <div className="font-mono text-base font-semibold text-amber-300">
            {run.summary.minutes_saved_avg}m
          </div>
          <div className="text-[10px] text-slate-400">
            {run.summary.potential_bounces_avoided} switches
          </div>
        </div>
      </div>

      <div className="mt-3 max-h-48 space-y-1.5 overflow-y-auto pr-1">
        {run.incidents.map((inc) => (
          <div
            key={inc.incident_index}
            className="rounded border border-slate-800 bg-slate-950 px-2.5 py-2"
          >
            <div className="flex items-center justify-between font-medium text-slate-200">
              <span>
                #{inc.incident_index} · {inc.case_type}
              </span>
              <span className="font-mono text-[11px] text-amber-300">
                {inc.nearest_expected_minutes}m → {inc.recommended_expected_minutes}m
              </span>
            </div>
            <div className="mt-1 text-[11px] text-slate-400">
              Nearest: {inc.nearest_hospital} · Recommended: {inc.recommended_hospital}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
