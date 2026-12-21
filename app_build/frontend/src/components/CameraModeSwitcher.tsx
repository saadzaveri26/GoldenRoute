import { Compass, Eye, Globe, LocateFixed, Navigation, RotateCcw } from 'lucide-react'
import type { CameraMode } from '../types/goldenroute'

interface CameraModeSwitcherProps {
  mode: CameraMode
  hasAmbulance: boolean
  showRecentre: boolean
  realismOn: boolean
  onSelectMode: (mode: CameraMode) => void
  onResetView: () => void
  onRecentre: () => void
  onToggleRealism: () => void
}

export function CameraModeSwitcher({
  mode,
  hasAmbulance,
  showRecentre,
  realismOn,
  onSelectMode,
  onResetView,
  onRecentre,
  onToggleRealism,
}: CameraModeSwitcherProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <div
        role="group"
        aria-label="Camera mode"
        className="flex items-center rounded-lg border border-slate-700 bg-slate-950 p-0.5"
      >
        <button
          type="button"
          onClick={() => onSelectMode('overview')}
          title="Overview camera (O)"
          aria-label="Overview camera"
          className={`flex items-center gap-1 rounded px-2 py-1 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-amber-400 ${
            mode === 'overview'
              ? 'bg-slate-800 text-white'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Eye className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Overview</span>
        </button>

        <button
          type="button"
          disabled={!hasAmbulance}
          onClick={() => onSelectMode('follow')}
          title="Follow ambulance (F)"
          aria-label="Follow ambulance"
          className={`flex items-center gap-1 rounded px-2 py-1 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:cursor-not-allowed disabled:opacity-40 ${
            mode === 'follow'
              ? 'bg-slate-800 text-white'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Navigation className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Follow</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectMode('free-fly')}
          title="Free-fly orbit and pan"
          aria-label="Free-fly camera"
          className={`flex items-center gap-1 rounded px-2 py-1 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-amber-400 ${
            mode === 'free-fly'
              ? 'bg-slate-800 text-white'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Compass className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Free-fly</span>
        </button>
      </div>

      <button
        type="button"
        onClick={onResetView}
        title="Reset view to Mumbai island and suburbs (O)"
        aria-label="Reset view"
        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        <span className="hidden xl:inline">Reset view</span>
      </button>

      {showRecentre && hasAmbulance && (
        <button
          type="button"
          onClick={onRecentre}
          title="Re-centre camera on ambulance"
          className="inline-flex items-center gap-1 rounded-lg border border-amber-400 bg-amber-500/20 px-2.5 py-1 text-xs font-semibold text-amber-200 hover:bg-amber-500/30 focus:outline-none focus:ring-2 focus:ring-amber-400"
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
        aria-label="Toggle Realism mode"
        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-amber-400 ${
          realismOn
            ? 'border-sky-400 bg-sky-500/20 text-sky-200'
            : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-sky-400'
        }`}
      >
        <Globe className="h-3.5 w-3.5" />
        <span className="hidden lg:inline">Realism</span>
      </button>
    </div>
  )
}
