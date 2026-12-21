import { Pause, Play, SkipForward, X } from 'lucide-react'
import { DEMO_SCRIPT } from '../data/demoScript'

interface DemoBarProps {
  active: boolean
  paused: boolean
  stepIndex: number
  onTogglePause: () => void
  onStep: () => void
  onStop: () => void
}

export function DemoBar({
  active,
  paused,
  stepIndex,
  onTogglePause,
  onStep,
  onStop,
}: DemoBarProps) {
  if (!active) return null
  const current = DEMO_SCRIPT[Math.min(stepIndex, DEMO_SCRIPT.length - 1)]

  return (
    <div
      aria-label="Demo mode controls"
      className="animate-panel-enter pointer-events-auto flex flex-wrap items-center gap-3 rounded-xl border border-amber-500/60 bg-slate-900/95 px-3.5 py-2 text-xs text-slate-100 shadow-xl backdrop-blur-sm"
    >
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1" aria-label={`Step ${current.step} of ${DEMO_SCRIPT.length}`}>
          {DEMO_SCRIPT.map((s, idx) => (
            <span
              key={s.step}
              className={`h-2 w-2 rounded-full ${
                idx === stepIndex
                  ? 'bg-amber-400'
                  : idx < stepIndex
                    ? 'bg-emerald-400'
                    : 'bg-slate-700'
              }`}
            />
          ))}
        </div>
        <span className="font-semibold text-white">{current.title}</span>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onTogglePause}
          title="Pause or resume (Space)"
          className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 hover:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
        >
          {paused ? (
            <Play className="h-3.5 w-3.5 text-emerald-400" />
          ) : (
            <Pause className="h-3.5 w-3.5 text-amber-300" />
          )}
          <span>{paused ? 'Resume' : 'Pause'}</span>
        </button>

        <button
          type="button"
          onClick={onStep}
          title="Next step (Right Arrow)"
          className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 hover:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
        >
          <SkipForward className="h-3.5 w-3.5" />
          <span>Step</span>
        </button>

        <button
          type="button"
          onClick={onStop}
          aria-label="Exit demo mode"
          title="Exit demo mode"
          className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-300 hover:border-rose-400 hover:text-rose-200 focus:outline-none focus:ring-2 focus:ring-amber-400"
        >
          <X className="h-3.5 w-3.5" />
          <span>Exit</span>
        </button>
      </div>
    </div>
  )
}
