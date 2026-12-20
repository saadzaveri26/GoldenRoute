import { useState } from 'react'
import { Activity, Ambulance } from 'lucide-react'
import { HospitalDetailPanel } from './components/HospitalDetailPanel'
import { MumbaiTwinMap } from './components/MumbaiTwinMap'
import { TwinLegend } from './components/TwinLegend'
import { useGoldenRouteLive } from './hooks/useGoldenRouteLive'
import type { CaseType, RankedHospital } from './types/goldenroute'

const CASE_TYPES: { value: CaseType; label: string }[] = [
  { value: 'stroke', label: 'Stroke' },
  { value: 'cardiac', label: 'Cardiac (STEMI)' },
  { value: 'trauma', label: 'Major Trauma' },
  { value: 'obstetric', label: 'Obstetric' },
]

export function App() {
  const [caseType, setCaseType] = useState<CaseType>('stroke')
  const [selectedHospital, setSelectedHospital] = useState<RankedHospital | null>(null)
  const live = useGoldenRouteLive(caseType)

  const activeAmb = live.ambulances[0] ?? null
  const primaryId = activeAmb?.primary ?? live.hospitals[0]?.hospital.hospital_id ?? null
  const backupId = activeAmb?.backup ?? live.hospitals[1]?.hospital.hospital_id ?? null
  const topHospital = live.hospitals[0] ?? null

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-slate-950 text-slate-100">
      <MumbaiTwinMap
        hospitals={live.hospitals}
        ambulances={live.ambulances}
        activeFloods={live.activeFloods}
        activeTraffic={live.activeTraffic}
        selectedHospitalId={selectedHospital?.hospital.hospital_id ?? null}
        primaryHospitalId={primaryId}
        onSelectHospital={setSelectedHospital}
      />

      {/* Top control bar */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="pointer-events-auto flex items-center gap-3 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 shadow-lg">
          <Activity className="h-5 w-5 text-amber-400" />
          <div>
            <h1 className="text-sm font-semibold tracking-tight text-slate-50">
              GoldenRoute Mumbai
            </h1>
            <p className="text-[11px] text-slate-400">
              Advisory readiness ranking · {live.hospitals.length} hospitals
            </p>
          </div>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 p-2 shadow-lg">
          <label htmlFor="case-type-select" className="sr-only">
            Case type
          </label>
          <select
            id="case-type-select"
            value={caseType}
            onChange={(e) => setCaseType(e.target.value as CaseType)}
            className="rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-100 focus:border-amber-400 focus:outline-none"
          >
            {CASE_TYPES.map((ct) => (
              <option key={ct.value} value={ct.value}>
                {ct.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void live.dispatchTestIncident()}
            className="flex items-center gap-1.5 rounded bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400"
          >
            <Ambulance className="h-3.5 w-3.5" />
            Dispatch Test Incident
          </button>
        </div>
      </header>

      {/* Top recommendation summary + toast */}
      <div className="pointer-events-none absolute left-4 top-20 z-10 flex max-w-sm flex-col gap-2">
        {topHospital && (
          <button
            type="button"
            onClick={() => setSelectedHospital(topHospital)}
            className="pointer-events-auto rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-left shadow-lg hover:border-amber-400"
          >
            <div className="text-[11px] font-semibold uppercase tracking-wide text-amber-300">
              Recommended Primary
            </div>
            <div className="mt-0.5 text-sm font-semibold text-slate-50">
              {topHospital.hospital.name}
            </div>
            <div className="mt-1 text-xs text-slate-300">{topHospital.explanation}</div>
          </button>
        )}

        {live.toast && (
          <div className="pointer-events-auto flex items-start justify-between gap-2 rounded-lg border border-amber-500/40 bg-slate-900 px-3 py-2 text-xs text-amber-200 shadow-lg">
            <span>{live.toast}</span>
            <button
              type="button"
              onClick={live.clearToast}
              className="text-slate-400 hover:text-slate-100"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* Selected hospital side panel */}
      {selectedHospital && (
        <div className="pointer-events-none absolute right-4 top-20 z-10">
          <HospitalDetailPanel
            item={selectedHospital}
            isPrimary={selectedHospital.hospital.hospital_id === primaryId}
            isBackup={selectedHospital.hospital.hospital_id === backupId}
            onClose={() => setSelectedHospital(null)}
          />
        </div>
      )}

      {/* Persistent bottom-left legend */}
      <footer className="pointer-events-none absolute bottom-4 left-4 z-10">
        <TwinLegend freshness={live.freshness} />
      </footer>
    </main>
  )
}

export default App
