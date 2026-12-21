import { useState } from 'react'
import { HelpCircle, X } from 'lucide-react'
import type { FreshnessState } from '../types/goldenroute'

interface TwinLegendProps {
  freshness: FreshnessState
  snapshotSavedAt: string | null
  realismOn: boolean
  realismAttribution: string | null
}

export function TwinLegend({
  freshness,
  snapshotSavedAt,
  realismOn,
  realismAttribution,
}: TwinLegendProps) {
  const [open, setOpen] = useState(false)
  const savedLabel = snapshotSavedAt
    ? new Date(snapshotSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null

  return (
    <div className="relative pointer-events-auto">
      {open && (
        <div
          role="dialog"
          aria-label="Map legend"
          className="animate-panel-enter absolute bottom-11 left-0 w-72 rounded-xl border border-slate-700 bg-slate-900/95 p-3.5 text-xs text-slate-200 shadow-2xl backdrop-blur-sm"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="font-semibold text-white">Twin Legend</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close legend"
              className="rounded p-0.5 text-slate-300 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <ul className="mt-2.5 space-y-2 text-xs text-slate-300">
            <li>
              <strong className="text-white">Tower height:</strong> Arrival readiness P(ready)
            </li>
            <li>
              <strong className="text-white">Upper spire cap:</strong> Confidence band (wider =
              older or missing data)
            </li>
            <li>
              <strong className="text-white">White ring:</strong> Hospital has no live feed
            </li>
            <li>
              <strong className="text-white">Solid amber / dashed blue:</strong> Primary / backup
              corridor
            </li>
          </ul>
          <div className="mt-2.5 border-t border-slate-800 pt-2 text-[11px] text-slate-400">
            {realismOn ? (
              <span className="text-sky-300">
                Google Photorealistic 3D Tiles (third-party imagery)
                {realismAttribution ? ` · ${realismAttribution}` : ' · Google'}
              </span>
            ) : (
              <span>Basemap: CARTO Dark Matter (CC BY 4.0) · OpenStreetMap contributors</span>
            )}
          </div>
        </div>
      )}

      <div className="flex items-center gap-3 rounded-lg border border-slate-700/80 bg-slate-900/95 px-3 py-1.5 text-xs text-slate-200 shadow-lg backdrop-blur-sm">
        <span className="inline-flex items-center gap-1.5">
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              freshness === 'live'
                ? 'bg-emerald-400'
                : freshness === 'cached'
                  ? 'bg-amber-400'
                  : 'bg-slate-400'
            }`}
          />
          <span className="font-medium capitalize">{freshness}</span>
          {freshness === 'cached' && savedLabel && (
            <span className="tabular-nums text-amber-300">({savedLabel})</span>
          )}
        </span>

        <span className="text-slate-600">·</span>

        <span>
          Locations <strong className="text-white">real</strong> · Capacities{' '}
          <strong className="text-amber-300">simulated</strong>
        </span>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          title="Show map legend and attribution"
          className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-950 px-2 py-0.5 text-xs font-medium text-slate-200 hover:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
        >
          <HelpCircle className="h-3 w-3" />
          <span>Legend</span>
        </button>
      </div>
    </div>
  )
}
