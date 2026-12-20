import { useCallback, useEffect, useState } from 'react'
import { Activity, Ambulance, BellRing, GitCompare, PlayCircle } from 'lucide-react'
import { ComparePanel } from './components/ComparePanel'
import { DemoBar } from './components/DemoBar'
import { HospitalDetailPanel } from './components/HospitalDetailPanel'
import { MumbaiTwinMap } from './components/MumbaiTwinMap'
import { PreAlertCard } from './components/PreAlertCard'
import { ScenarioPanel } from './components/ScenarioPanel'
import { TwinLegend } from './components/TwinLegend'
import {
  DEMO_SCRIPT,
  OFFLINE_DEMO_HOSPITALS,
  OFFLINE_RUN_42,
} from './data/demoScript'
import { type RunComparison, useGoldenRouteLive } from './hooks/useGoldenRouteLive'
import type {
  ActiveAmbulance,
  CaseType,
  PreAlertPayload,
  RankedHospital,
} from './types/goldenroute'

const CASE_TYPES: { value: CaseType; label: string }[] = [
  { value: 'stroke', label: 'Stroke' },
  { value: 'cardiac', label: 'Cardiac (STEMI)' },
  { value: 'trauma', label: 'Major Trauma' },
  { value: 'obstetric', label: 'Obstetric' },
]

export function App() {
  const [caseType, setCaseType] = useState<CaseType>('stroke')
  const [selectedHospital, setSelectedHospital] = useState<RankedHospital | null>(null)
  const [compareRun, setCompareRun] = useState<RunComparison | null>(null)
  const [showPreAlert, setShowPreAlert] = useState(true)

  // Demo mode state (works online or offline from recorded seed 42)
  const [demoActive, setDemoActive] = useState(false)
  const [demoPaused, setDemoPaused] = useState(false)
  const [demoStep, setDemoStep] = useState(0)
  const [offlineHospitals, setOfflineHospitals] = useState<RankedHospital[] | null>(null)
  const [offlineAmbulance, setOfflineAmbulance] = useState<ActiveAmbulance | null>(null)
  const [offlineFloods, setOfflineFloods] = useState<string[]>([])
  const [offlinePreAlert, setOfflinePreAlert] = useState<PreAlertPayload | null>(null)

  const live = useGoldenRouteLive(caseType)

  const hospitals = offlineHospitals ?? live.hospitals
  const ambulances = offlineAmbulance ? [offlineAmbulance] : live.ambulances
  const activeFloods = offlineHospitals ? offlineFloods : live.activeFloods
  const activePreAlert = offlinePreAlert ?? live.latestPreAlert

  const activeAmb = ambulances[0] ?? null
  const primaryId = activeAmb?.primary ?? hospitals[0]?.hospital.hospital_id ?? null
  const backupId = activeAmb?.backup ?? hospitals[1]?.hospital.hospital_id ?? null
  const topHospital = hospitals[0] ?? null
  const primaryHospitalName =
    hospitals.find((h) => h.hospital.hospital_id === primaryId)?.hospital.name ??
    'Receiving Hospital'

  const runDemoStep = useCallback(
    async (stepIdx: number) => {
      const step = DEMO_SCRIPT[stepIdx]
      if (!step) return

      const backendOnline = live.freshness === 'live'
      if (backendOnline) {
        if (step.action === 'incident') {
          await live.triggerScenario('reset', { seed: 42 })
          await live.dispatchTestIncident()
          setCompareRun(null)
        } else if (step.action === 'flood') {
          await live.triggerScenario('flood', { zone_id: 'hindmata' })
        } else if (step.action === 'hospital_failure') {
          await live.triggerScenario('hospital_failure', {})
        } else if (step.action === 'compare') {
          const run = await live.fetchRun(42)
          setCompareRun(run ?? OFFLINE_RUN_42)
        }
        return
      }

      // Offline demo fallback using recorded seed 42 data
      setOfflineHospitals(OFFLINE_DEMO_HOSPITALS)
      if (step.action === 'incident') {
        setOfflineFloods([])
        setCompareRun(null)
        setOfflineAmbulance({
          ambulance_id: 'amb-001',
          case_type: 'stroke',
          severity: 'critical',
          position: { lat: 19.0176, lon: 72.8562 },
          primary: 'hosp_hinduja_mahim',
          backup: 'hosp_lilavati_bandra',
          primary_route: [
            [72.8562, 19.0176],
            [72.8475, 19.0255],
            [72.8387, 19.0335],
          ],
          backup_route: [
            [72.8562, 19.0176],
            [72.842, 19.034],
            [72.8286, 19.051],
          ],
          eta_minutes: 13,
        })
        setOfflinePreAlert({
          case_type: 'stroke',
          severity: 'critical',
          vitals_summary: 'BP 92/60, SpO2 91%, HR 114',
          eta: 13,
          ambulance_id: 'amb-001',
        })
      } else if (step.action === 'flood') {
        setOfflineFloods(['hindmata'])
      } else if (step.action === 'hospital_failure') {
        setOfflineAmbulance((prev) =>
          prev
            ? {
                ...prev,
                primary: 'hosp_lilavati_bandra',
                backup: 'hosp_kem_parel',
                primary_route: prev.backup_route,
                eta_minutes: 16.5,
              }
            : null,
        )
        setOfflinePreAlert({
          case_type: 'stroke',
          severity: 'critical',
          vitals_summary: 'BP 92/60, SpO2 91%, HR 114',
          eta: 16.5,
          ambulance_id: 'amb-001',
        })
      } else if (step.action === 'compare') {
        setCompareRun(OFFLINE_RUN_42)
      }
    },
    [live],
  )

  const startDemo = () => {
    setCaseType('stroke')
    setDemoActive(true)
    setDemoPaused(false)
    setDemoStep(0)
    setShowPreAlert(true)
    void runDemoStep(0)
  }

  const stopDemo = () => {
    setDemoActive(false)
    setDemoPaused(false)
    setDemoStep(0)
    setOfflineHospitals(null)
    setOfflineAmbulance(null)
    setOfflineFloods([])
    setOfflinePreAlert(null)
    setCompareRun(null)
  }

  const stepForward = useCallback(() => {
    setDemoStep((prev) => {
      const next = (prev + 1) % DEMO_SCRIPT.length
      void runDemoStep(next)
      return next
    })
  }, [runDemoStep])

  // Auto-advance demo every 4.5s when unpaused
  useEffect(() => {
    if (!demoActive || demoPaused) return
    const timer = window.setInterval(() => {
      stepForward()
    }, 4500)
    return () => window.clearInterval(timer)
  }, [demoActive, demoPaused, stepForward])

  // Keyboard shortcuts: Space (pause/resume), ArrowRight (step)
  useEffect(() => {
    if (!demoActive) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault()
        setDemoPaused((p) => !p)
      } else if (e.code === 'ArrowRight') {
        e.preventDefault()
        setDemoPaused(true)
        stepForward()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [demoActive, stepForward])

  const toggleCompare = async () => {
    if (compareRun) {
      setCompareRun(null)
      return
    }
    const run = await live.fetchRun(42)
    setCompareRun(run ?? OFFLINE_RUN_42)
  }

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-slate-950 text-slate-100">
      <MumbaiTwinMap
        hospitals={hospitals}
        ambulances={ambulances}
        activeFloods={activeFloods}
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
              Advisory readiness ranking · {hospitals.length} hospitals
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

          <button
            type="button"
            onClick={() => (demoActive ? stopDemo() : startDemo())}
            className={`flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-medium ${
              demoActive
                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-emerald-400'
            }`}
          >
            <PlayCircle className="h-3.5 w-3.5" />
            {demoActive ? 'Demo Active' : 'Demo Mode'}
          </button>

          <button
            type="button"
            onClick={() => void toggleCompare()}
            className={`flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-medium ${
              compareRun
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-amber-400'
            }`}
          >
            <GitCompare className="h-3.5 w-3.5" />
            Compare Mode
          </button>

          {activePreAlert && (
            <button
              type="button"
              onClick={() => setShowPreAlert((v) => !v)}
              className={`flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-medium ${
                showPreAlert
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                  : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-emerald-400'
              }`}
            >
              <BellRing className="h-3.5 w-3.5" />
              Pre-Alert
            </button>
          )}
        </div>
      </header>

      {/* Left stack: Recommendation summary + Scenario panel + Toast */}
      <div className="pointer-events-none absolute left-4 top-20 z-10 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2.5">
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

        <ScenarioPanel
          activeFloods={activeFloods}
          activeTraffic={live.activeTraffic}
          primaryHospitalId={primaryId}
          onTrigger={(type, params) => void live.triggerScenario(type, params)}
        />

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

      {/* Right stack: Pre-Alert, Compare Mode, or Selected Hospital Panel */}
      <div className="pointer-events-none absolute right-4 top-20 z-10 flex max-h-[calc(100vh-6rem)] flex-col gap-2.5 overflow-y-auto">
        {showPreAlert && activePreAlert && (
          <PreAlertCard
            preAlert={activePreAlert}
            hospitalName={primaryHospitalName}
            onClose={() => setShowPreAlert(false)}
          />
        )}
        {compareRun && (
          <ComparePanel run={compareRun} onClose={() => setCompareRun(null)} />
        )}
        {selectedHospital && (
          <HospitalDetailPanel
            item={selectedHospital}
            isPrimary={selectedHospital.hospital.hospital_id === primaryId}
            isBackup={selectedHospital.hospital.hospital_id === backupId}
            onClose={() => setSelectedHospital(null)}
          />
        )}
      </div>

      {/* Bottom bar: Legend + Demo Mode controls */}
      <footer className="pointer-events-none absolute inset-x-4 bottom-4 z-10 flex flex-wrap items-end justify-between gap-3">
        <TwinLegend freshness={live.freshness} snapshotSavedAt={live.snapshotSavedAt} />
        <DemoBar
          active={demoActive}
          paused={demoPaused}
          stepIndex={demoStep}
          onTogglePause={() => setDemoPaused((p) => !p)}
          onStep={stepForward}
          onStop={stopDemo}
        />
      </footer>
    </main>
  )
}

export default App
