import { CloudRain, TrafficCone, Building2, RotateCcw } from 'lucide-react'

interface ScenarioPanelProps {
  activeFloods: string[]
  activeTraffic: string[]
  primaryHospitalId: string | null
  onTrigger: (
    type: 'flood' | 'traffic' | 'hospital_failure' | 'reset',
    params?: Record<string, unknown>,
  ) => void
}

export function ScenarioPanel({
  activeFloods,
  activeTraffic,
  primaryHospitalId,
  onTrigger,
}: ScenarioPanelProps) {
  return (
    <section
      aria-label="Live disruption scenarios"
      className="pointer-events-auto rounded-lg border border-slate-700 bg-slate-900 p-3 text-xs text-slate-100 shadow-lg"
    >
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-semibold uppercase tracking-wide text-slate-300">
          Live Scenarios
        </h2>
        <button
          type="button"
          onClick={() => onTrigger('reset', { seed: 42 })}
          className="flex items-center gap-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-300 hover:border-slate-500 hover:text-slate-100"
        >
          <RotateCcw className="h-3 w-3" />
          Reset
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => onTrigger('flood', { zone_id: 'hindmata' })}
          className={`flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-left ${
            activeFloods.includes('hindmata')
              ? 'border-sky-400 bg-sky-500/20 text-sky-200'
              : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-sky-500/60'
          }`}
        >
          <CloudRain className="h-3.5 w-3.5 shrink-0 text-sky-400" />
          <span>Flood: Hindmata</span>
        </button>

        <button
          type="button"
          onClick={() => onTrigger('flood', { zone_id: 'kurla_lbs' })}
          className={`flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-left ${
            activeFloods.includes('kurla_lbs')
              ? 'border-sky-400 bg-sky-500/20 text-sky-200'
              : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-sky-500/60'
          }`}
        >
          <CloudRain className="h-3.5 w-3.5 shrink-0 text-sky-400" />
          <span>Flood: Kurla LBS</span>
        </button>

        <button
          type="button"
          onClick={() => onTrigger('traffic', { corridor_id: 'weh' })}
          className={`flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-left ${
            activeTraffic.includes('weh')
              ? 'border-amber-400 bg-amber-500/20 text-amber-200'
              : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-amber-500/60'
          }`}
        >
          <TrafficCone className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span>Peak: WEH</span>
        </button>

        <button
          type="button"
          onClick={() =>
            onTrigger(
              'hospital_failure',
              primaryHospitalId ? { hospital_id: primaryHospitalId } : {},
            )
          }
          className="flex items-center gap-1.5 rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-left text-slate-200 hover:border-rose-400"
        >
          <Building2 className="h-3.5 w-3.5 shrink-0 text-rose-400" />
          <span>Fail Primary Hosp</span>
        </button>
      </div>
    </section>
  )
}
