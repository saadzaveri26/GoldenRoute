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
  const savedLabel = snapshotSavedAt
    ? new Date(snapshotSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null

  return (
    <div className="pointer-events-auto rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-xs text-slate-200 shadow-lg">
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-1.5">
          <span
            className={`inline-block h-2.5 w-2.5 rounded-full ${
              freshness === 'live'
                ? 'bg-emerald-400'
                : freshness === 'cached'
                  ? 'bg-amber-400'
                  : 'bg-slate-400'
            }`}
          />
          <span className="font-medium capitalize">{freshness}</span>
          {freshness === 'cached' && savedLabel && (
            <span className="font-mono text-[11px] text-amber-300">
              (snapshot {savedLabel})
            </span>
          )}
        </div>

        <span className="text-slate-500">|</span>

        <div>
          Locations: <strong className="text-slate-100">real</strong> · Capacities:{' '}
          <strong className="text-amber-300">simulated</strong>
        </div>

        <span className="text-slate-500">|</span>

        <div className="flex items-center gap-3 text-[11px] text-slate-300">
          <span>Tower height = P(ready)</span>
          <span>Translucent cap = uncertainty</span>
          <span>White ring = no live feed</span>
        </div>
      </div>

      {realismOn && (
        <div className="mt-1.5 border-t border-slate-800 pt-1.5 text-[11px] text-sky-300">
          <strong>Google Photorealistic 3D Tiles (third-party imagery)</strong>
          {realismAttribution ? ` · ${realismAttribution}` : ' · Google'}
        </div>
      )}
    </div>
  )
}
