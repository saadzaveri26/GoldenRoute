import { useState } from 'react'
import {
  Building2,
  ChevronDown,
  ChevronUp,
  CloudRain,
  RotateCcw,
  TrafficCone,
  X,
} from 'lucide-react'
import type { RankedHospital } from '../types/goldenroute'

interface EventsStripProps {
  activeFloods: string[]
  activeTraffic: string[]
  failedHospitals: string[]
  primaryHospitalId: string | null
  onTrigger: (
    type: 'flood' | 'traffic' | 'hospital_failure' | 'clear' | 'reset',
    params?: Record<string, unknown>,
  ) => void
}

export function EventsStrip({
  activeFloods,
  activeTraffic,
  failedHospitals,
  primaryHospitalId,
  onTrigger,
}: EventsStripProps) {
  const [collapsed, setCollapsed] = useState(false)

  const hindmataActive = activeFloods.includes('hindmata')
  const kurlaActive = activeFloods.includes('kurla_lbs')
  const wehActive = activeTraffic.includes('weh')
  const failureActive = failedHospitals.length > 0

  return (
    <section
      aria-label="Live disruption events"
      className="animate-panel-enter pointer-events-auto w-full max-w-[360px] rounded-xl border border-slate-700/80 bg-slate-900/95 text-xs text-slate-100 shadow-xl backdrop-blur-sm"
    >
      <div className="flex items-center justify-between px-4 py-2.5">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
          Events
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onTrigger('reset', { seed: 42 })}
            title="Reset all active events"
            className="flex items-center gap-1 rounded border border-slate-700 bg-slate-950 px-2 py-0.5 text-xs text-slate-200 hover:border-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Expand events' : 'Collapse events'}
            className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="flex flex-wrap gap-1.5 border-t border-slate-800 px-4 py-3">
          <button
            type="button"
            aria-pressed={hindmataActive}
            onClick={() =>
              hindmataActive
                ? onTrigger('clear', { event_type: 'flood', target: 'hindmata' })
                : onTrigger('flood', { zone_id: 'hindmata' })
            }
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-amber-400 ${
              hindmataActive
                ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-sky-400/60'
            }`}
          >
            <CloudRain className="h-3.5 w-3.5 text-sky-400" />
            <span>Flood: Hindmata</span>
          </button>

          <button
            type="button"
            aria-pressed={kurlaActive}
            onClick={() =>
              kurlaActive
                ? onTrigger('clear', { event_type: 'flood', target: 'kurla_lbs' })
                : onTrigger('flood', { zone_id: 'kurla_lbs' })
            }
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-amber-400 ${
              kurlaActive
                ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-sky-400/60'
            }`}
          >
            <CloudRain className="h-3.5 w-3.5 text-sky-400" />
            <span>Flood: Kurla LBS</span>
          </button>

          <button
            type="button"
            aria-pressed={wehActive}
            onClick={() =>
              wehActive
                ? onTrigger('clear', { event_type: 'traffic', target: 'weh' })
                : onTrigger('traffic', { corridor_id: 'weh' })
            }
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-amber-400 ${
              wehActive
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-amber-400/60'
            }`}
          >
            <TrafficCone className="h-3.5 w-3.5 text-amber-400" />
            <span>Peak: Western Express Hwy</span>
          </button>

          <button
            type="button"
            aria-pressed={failureActive}
            onClick={() =>
              onTrigger(
                'hospital_failure',
                primaryHospitalId ? { hospital_id: primaryHospitalId } : {},
              )
            }
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-amber-400 ${
              failureActive
                ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-rose-400/60'
            }`}
          >
            <Building2 className="h-3.5 w-3.5 text-rose-400" />
            <span>Hospital failure</span>
          </button>
        </div>
      )}
    </section>
  )
}

interface ActiveScenarioChipsProps {
  activeFloods: string[]
  activeTraffic: string[]
  failedHospitals: string[]
  hospitals: RankedHospital[]
  onClear: (eventType: 'flood' | 'traffic' | 'hospital_failure', target: string) => void
}

const FLOOD_NAMES: Record<string, string> = {
  hindmata: 'Hindmata / Dadar TT',
  kurla_lbs: 'Kurla / LBS Marg',
  sion: 'Sion Circle',
  milan_subway: 'Milan Subway',
  andheri_subway: 'Andheri Subway',
}

const TRAFFIC_NAMES: Record<string, string> = {
  weh: 'Western Express Highway',
  eeh: 'Eastern Express Highway',
  lbs_marg: 'LBS Marg',
  jvlr: 'JVLR',
  sion_panvel: 'Sion-Panvel Expressway',
}

export function ActiveScenarioChips({
  activeFloods,
  activeTraffic,
  failedHospitals,
  hospitals,
  onClear,
}: ActiveScenarioChipsProps) {
  if (
    activeFloods.length === 0 &&
    activeTraffic.length === 0 &&
    failedHospitals.length === 0
  ) {
    return null
  }

  return (
    <div className="pointer-events-auto flex flex-wrap gap-1.5" aria-label="Active scenario chips">
      {activeFloods.map((zid) => (
        <span
          key={`flood-${zid}`}
          className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/60 bg-slate-900/95 px-2.5 py-1 text-xs text-sky-200 shadow"
        >
          <CloudRain className="h-3 w-3 text-sky-400" />
          <span>Flood: {FLOOD_NAMES[zid] ?? zid}</span>
          <button
            type="button"
            onClick={() => onClear('flood', zid)}
            aria-label={`Clear flood ${FLOOD_NAMES[zid] ?? zid}`}
            className="rounded-full p-0.5 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}

      {activeTraffic.map((cid) => (
        <span
          key={`traffic-${cid}`}
          className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/60 bg-slate-900/95 px-2.5 py-1 text-xs text-amber-200 shadow"
        >
          <TrafficCone className="h-3 w-3 text-amber-400" />
          <span>Peak traffic: {TRAFFIC_NAMES[cid] ?? cid}</span>
          <button
            type="button"
            onClick={() => onClear('traffic', cid)}
            aria-label={`Clear traffic ${TRAFFIC_NAMES[cid] ?? cid}`}
            className="rounded-full p-0.5 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}

      {failedHospitals.map((hid) => {
        const name =
          hospitals.find((h) => h.hospital.hospital_id === hid)?.hospital.name ?? 'Hospital'
        return (
          <span
            key={`fail-${hid}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/60 bg-slate-900/95 px-2.5 py-1 text-xs text-rose-200 shadow"
          >
            <Building2 className="h-3 w-3 text-rose-400" />
            <span>Hospital failure: {name}</span>
            <button
              type="button"
              onClick={() => onClear('hospital_failure', hid)}
              aria-label={`Restore ${name}`}
              className="rounded-full p-0.5 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        )
      })}
    </div>
  )
}
