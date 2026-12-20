import { Compass, Eye, Globe, LocateFixed, Navigation } from 'lucide-react'
import type { CameraMode } from '../types/goldenroute'

interface CameraModeSwitcherProps {
  mode: CameraMode
  hasAmbulance: boolean
  showRecentre: boolean
  realismOn: boolean
  onSelectMode: (mode: CameraMode) => void
  onRecentre: () => void
  onToggleRealism: () => void
}

export function CameraModeSwitcher({
  mode,
  hasAmbulance,
  showRecentre,
  realismOn,
  onSelectMode,
  onRecentre,
  onToggleRealism,
}: CameraModeSwitcherProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <div
        role="group"
        aria-label="Camera mode"
        className="flex items-center rounded border border-slate-700 bg-slate-950 p-0.5"
      >
        <button
          type="button"
          onClick={() => onSelectMode('overview')}
          title="Overview camera (O)"
          className={`flex items-center gap-1 rounded px-2 py-1 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-amber-400 ${
            mode === 'overview'
              ? 'bg-amber-500 text-slate-950'
              : 'text-slate-300 hover:text-slate-100'
          }`}
        >
          <Eye className="h-3.5 w-3.5" />
          <span>Overview</span>
        </button>

        <button
          type="button"
          disabled={!hasAmbulance}
          onClick={() => onSelectMode('follow')}
          title="Follow ambulance (F)"
          className={`flex items-center gap-1 rounded px-2 py-1 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:cursor-not-allowed disabled:opacity-40 ${
            mode === 'follow'
              ? 'bg-amber-500 text-slate-950'
              : 'text-slate-300 hover:text-slate-100'
          }`}
        >
          <Navigation className="h-3.5 w-3.5" />
          <span>Follow</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectMode('free-fly')}
          title="Free-fly orbit and pan"
          className={`flex items-center gap-1 rounded px-2 py-1 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-amber-400 ${
            mode === 'free-fly'
              ? 'bg-amber-500 text-slate-950'
              : 'text-slate-300 hover:text-slate-100'
          }`}
        >
          <Compass className="h-3.5 w-3.5" />
          <span>Free-fly</span>
        </button>
      </div>

      {showRecentre && hasAmbulance && (
        <button
          type="button"
          onClick={onRecentre}
          className="flex items-center gap-1 rounded border border-amber-400 bg-amber-500/20 px-2.5 py-1 text-xs font-semibold text-amber-200 hover:bg-amber-500/30 focus:outline-none focus:ring-2 focus:ring-amber-400"
        >
          <LocateFixed className="h-3.5 w-3.5" />
          <span>Re-centre</span>
        </button>
      )}

      <button
        type="button"
        aria-pressed={realismOn}
        onClick={onToggleRealism}
        title="Toggle Google Photorealistic 3D Tiles"
        className={`flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-amber-400 ${
          realismOn
            ? 'border-sky-400 bg-sky-500/20 text-sky-200'
            : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-sky-400'
        }`}
      >
        <Globe className="h-3.5 w-3.5" />
        <span>Realism</span>
      </button>
    </div>
  )
}
