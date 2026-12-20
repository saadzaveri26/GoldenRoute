import { Pause, Play, SkipForward, Square } from 'lucide-react'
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
      className="pointer-events-auto flex flex-wrap items-center gap-3 rounded-lg border border-amber-500/60 bg-slate-900 px-3.5 py-2 text-xs text-slate-100 shadow-xl"
    >
      <div>
        <div className="font-mono text-[11px] font-semibold text-amber-300">
          DEMO MODE · Step {current.step}/{DEMO_SCRIPT.length}: {current.title}
        </div>
        <div className="text-[11px] text-slate-300">{current.description}</div>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onTogglePause}
          title="Pause/Resume (Space)"
          className="flex items-center gap-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 hover:border-amber-400"
        >
          {paused ? <Play className="h-3.5 w-3.5 text-emerald-400" /> : <Pause className="h-3.5 w-3.5 text-amber-300" />}
          <span>{paused ? 'Resume' : 'Pause'}</span>
        </button>

        <button
          type="button"
          onClick={onStep}
          title="Next step (Right Arrow)"
          className="flex items-center gap-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 hover:border-amber-400"
        >
          <SkipForward className="h-3.5 w-3.5" />
          <span>Step</span>
        </button>

        <button
          type="button"
          onClick={onStop}
          className="flex items-center gap-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-300 hover:border-rose-400 hover:text-rose-200"
        >
          <Square className="h-3 w-3" />
          <span>Exit</span>
        </button>
      </div>
    </div>
  )
}
