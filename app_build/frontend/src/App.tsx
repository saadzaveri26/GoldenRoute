import { useCallback, useEffect, useRef, useState } from 'react'
import { Activity, Ambulance, BellRing, GitCompare, PlayCircle } from 'lucide-react'
import { CameraModeSwitcher } from './components/CameraModeSwitcher'
import { ComparePanel } from './components/ComparePanel'
import { DemoBar } from './components/DemoBar'
import { ActiveScenarioChips, EventsStrip } from './components/EventsStrip'
import { HospitalDetailPanel } from './components/HospitalDetailPanel'
import { MumbaiTwinMap } from './components/MumbaiTwinMap'
import { PreAlertCard } from './components/PreAlertCard'
import { RecommendationCard } from './components/RecommendationCard'
import { TurnByTurnBanner } from './components/TurnByTurnBanner'
import { TwinLegend } from './components/TwinLegend'
import { CASE_OPTIONS } from './data/caseConfig'
import {
  DEMO_SCRIPT,
  OFFLINE_DEMO_HOSPITALS,
  OFFLINE_RUN_42,
} from './data/demoScript'
import { OVERVIEW_VIEW, useCameraMode } from './hooks/useCameraMode'
import { type RunComparison, useGoldenRouteLive } from './hooks/useGoldenRouteLive'
import type {
  ActiveAmbulance,
  CameraMode,
  CaseType,
  PreAlertPayload,
  RankedHospital,
  RerouteEvent,
} from './types/goldenroute'

const GOOGLE_MAPS_API_KEY =
  (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() ?? ''

export function App() {
  const [caseType, setCaseType] = useState<CaseType>('stroke')
  const [selectedHospital, setSelectedHospital] = useState<RankedHospital | null>(null)
  const [compareOpen, setCompareOpen] = useState(false)
  const [compareRun, setCompareRun] = useState<RunComparison | null>(null)
  const [showPreAlert, setShowPreAlert] = useState(false)

  // Realism mode state (default OFF)
  const [realismOn, setRealismOn] = useState(false)
  const [realismNotice, setRealismNotice] = useState<string | null>(null)
  const [realismLowFpsOffer, setRealismLowFpsOffer] = useState(false)
  const [realismAttribution, setRealismAttribution] = useState<string | null>(null)

  // Demo mode state (works online or offline from recorded seed 42)
  const [demoActive, setDemoActive] = useState(false)
  const [demoPaused, setDemoPaused] = useState(false)
  const [demoStep, setDemoStep] = useState(0)
  const [offlineHospitals, setOfflineHospitals] = useState<RankedHospital[] | null>(null)
  const [offlineAmbulance, setOfflineAmbulance] = useState<ActiveAmbulance | null>(null)
  const [offlineFloods, setOfflineFloods] = useState<string[]>([])
  const [offlinePreAlert, setOfflinePreAlert] = useState<PreAlertPayload | null>(null)
  const [offlineReroute, setOfflineReroute] = useState<RerouteEvent | null>(null)

  const live = useGoldenRouteLive(caseType)

  const hospitals = offlineHospitals ?? live.hospitals
  const ambulances = offlineAmbulance ? [offlineAmbulance] : live.ambulances
  const activeFloods = offlineHospitals ? offlineFloods : live.activeFloods
  const activePreAlert = offlinePreAlert ?? live.latestPreAlert
  const activeReroute = offlineReroute ?? live.rerouteEvent

  const activeAmb = ambulances[0] ?? null
  const primaryId = activeAmb?.primary ?? hospitals[0]?.hospital.hospital_id ?? null
  const backupId = activeAmb?.backup ?? hospitals[1]?.hospital.hospital_id ?? null
  const primaryHospital =
    hospitals.find((h) => h.hospital.hospital_id === primaryId) ?? hospitals[0] ?? null
  const backupHospital =
    hospitals.find((h) => h.hospital.hospital_id === backupId) ?? hospitals[1] ?? null
  const primaryHospitalName = primaryHospital?.hospital.name ?? 'Receiving Hospital'

  const camera = useCameraMode(activeAmb)
  const prevCameraModeRef = useRef<CameraMode>('overview')

  // Case-type sync: switching case type updates active incident & pre-alert to match
  const handleCaseTypeChange = useCallback(
    async (nextCase: CaseType) => {
      setCaseType(nextCase)
      if (offlinePreAlert) {
        setOfflinePreAlert({ ...offlinePreAlert, case_type: nextCase })
      }
      if (offlineAmbulance) {
        setOfflineAmbulance({ ...offlineAmbulance, case_type: nextCase })
      }
      if (live.ambulances.length > 0 && live.freshness === 'live') {
        await live.dispatchTestIncident(nextCase)
      }
    },
    [live, offlineAmbulance, offlinePreAlert],
  )

  const handleDispatch = useCallback(async () => {
    const res = await live.dispatchTestIncident(caseType)
    if (res) {
      setShowPreAlert(true)
    } else if (hospitals.length > 0) {
      // Offline fallback dispatch if backend is stopped
      const p = hospitals[0]
      const b = hospitals[1] ?? null
      setOfflineAmbulance({
        ambulance_id: 'amb-001',
        case_type: caseType,
        severity: 'critical',
        position: { lat: 19.0176, lon: 72.8562 },
        primary: p.hospital.hospital_id,
        backup: b?.hospital.hospital_id ?? null,
        primary_route: [
          [72.8562, 19.0176],
          [p.hospital.location.lon, p.hospital.location.lat],
        ],
        backup_route: b
          ? [
              [72.8562, 19.0176],
              [b.hospital.location.lon, b.hospital.location.lat],
            ]
          : [],
        eta_minutes: p.eta_mid,
        eta_low: p.eta_low,
        eta_high: p.eta_high,
        heading_deg: 315,
        remaining_distance_m: 2800,
        next_step: {
          instruction: 'Proceed on recommended corridor in 300 m',
          street: 'Dr Ambedkar Road',
          distance_m: 300,
          maneuver_type: 'depart',
          bearing_after: 315,
        },
      })
      setOfflinePreAlert({
        case_type: caseType,
        severity: 'critical',
        vitals_summary: 'BP 92/60, SpO2 91%, HR 114',
        eta: Math.round(p.eta_mid),
        ambulance_id: 'amb-001',
      })
      setShowPreAlert(true)
    }
  }, [caseType, hospitals, live])

  // Reroute moment: ease camera out to show both routes, hold banner 4s, then restore mode
  useEffect(() => {
    if (!activeReroute) return
    prevCameraModeRef.current = camera.mode

    if (camera.mode !== 'free-fly') {
      const midLon = activeAmb?.position.lon ?? OVERVIEW_VIEW.longitude
      const midLat = activeAmb?.position.lat ?? OVERVIEW_VIEW.latitude
      camera.setViewState({
        longitude: midLon,
        latitude: midLat,
        zoom: 12.8,
        pitch: camera.reducedMotion ? 35 : 46,
        bearing: -8,
        transitionDuration: camera.reducedMotion ? 250 : 1500,
      })
    }

    const timer = window.setTimeout(() => {
      live.clearRerouteEvent()
      setOfflineReroute(null)
      if (prevCameraModeRef.current !== 'free-fly') {
        camera.switchMode(prevCameraModeRef.current)
      }
    }, 4000)

    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeReroute?.started_at])

  const handleViewReroute = useCallback(() => {
    const midLon = activeAmb?.position.lon ?? OVERVIEW_VIEW.longitude
    const midLat = activeAmb?.position.lat ?? OVERVIEW_VIEW.latitude
    camera.setViewState({
      longitude: midLon,
      latitude: midLat,
      zoom: 12.8,
      pitch: 46,
      bearing: -8,
      transitionDuration: camera.reducedMotion ? 250 : 1200,
    })
  }, [activeAmb, camera])

  const handleToggleRealism = useCallback(() => {
    if (realismOn) {
      setRealismOn(false)
      setRealismLowFpsOffer(false)
      setRealismAttribution(null)
      return
    }
    if (!GOOGLE_MAPS_API_KEY || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      setRealismNotice('Realism unavailable, showing standard 3D')
      setRealismOn(false)
      return
    }
    setRealismNotice(null)
    setRealismLowFpsOffer(false)
    setRealismOn(true)
  }, [realismOn])

  const handleRealismFallback = useCallback((reason: string) => {
    setRealismOn(false)
    setRealismLowFpsOffer(false)
    setRealismAttribution(null)
    setRealismNotice(reason)
  }, [])

  const runDemoStep = useCallback(
    async (stepIdx: number) => {
      const step = DEMO_SCRIPT[stepIdx]
      if (!step) return

      const backendOnline = live.freshness === 'live'
      if (backendOnline) {
        if (step.action === 'incident') {
          await live.triggerScenario('reset', { seed: 42 })
          await live.dispatchTestIncident(caseType)
          setShowPreAlert(true)
          setCompareOpen(false)
          camera.switchMode('follow')
        } else if (step.action === 'flood') {
          await live.triggerScenario('flood', { zone_id: 'hindmata' })
        } else if (step.action === 'hospital_failure') {
          await live.triggerScenario('hospital_failure', {})
        } else if (step.action === 'compare') {
          const run = await live.fetchRun(42)
          setCompareRun(run)
          setCompareOpen(true)
        }
        return
      }

      // Offline demo fallback in Standard 3D mode using recorded seed 42 data
      setOfflineHospitals(OFFLINE_DEMO_HOSPITALS)
      if (step.action === 'incident') {
        setOfflineFloods([])
        setOfflineReroute(null)
        setCompareOpen(false)
        const route: [number, number][] = [
          [72.8562, 19.0176],
          [72.8475, 19.0255],
          [72.8387, 19.0335],
        ]
        setOfflineAmbulance({
          ambulance_id: 'amb-001',
          case_type: caseType,
          severity: 'critical',
          position: { lat: 19.0176, lon: 72.8562 },
          primary: 'hosp_hinduja_mahim',
          backup: 'hosp_lilavati_bandra',
          primary_route: route,
          backup_route: [
            [72.8562, 19.0176],
            [72.842, 19.034],
            [72.8286, 19.051],
          ],
          eta_minutes: 13,
          eta_low: 11,
          eta_high: 15,
          heading_deg: 312,
          remaining_distance_m: 2800,
          next_step: {
            instruction: 'Turn left onto Annie Besant Road in 300 m',
            street: 'Annie Besant Road',
            distance_m: 300,
            maneuver_type: 'turn',
            bearing_after: 312,
          },
        })
        setOfflinePreAlert({
          case_type: caseType,
          severity: 'critical',
          vitals_summary: 'BP 92/60, SpO2 91%, HR 114',
          eta: 13,
          ambulance_id: 'amb-001',
        })
        setShowPreAlert(true)
        camera.switchMode('follow')
      } else if (step.action === 'flood') {
        setOfflineFloods(['hindmata'])
      } else if (step.action === 'hospital_failure') {
        const oldRoute: [number, number][] = [
          [72.8562, 19.0176],
          [72.8475, 19.0255],
          [72.8387, 19.0335],
        ]
        const newRoute: [number, number][] = [
          [72.8562, 19.0176],
          [72.842, 19.034],
          [72.8286, 19.051],
        ]
        setOfflineAmbulance((prev) =>
          prev
            ? {
                ...prev,
                primary: 'hosp_lilavati_bandra',
                backup: 'hosp_kem_parel',
                primary_route: newRoute,
                eta_minutes: 16.5,
                eta_low: 14,
                eta_high: 19,
                heading_deg: 325,
                remaining_distance_m: 4100,
                next_step: {
                  instruction: 'Continue onto Western Express Highway in 450 m',
                  street: 'Western Express Highway',
                  distance_m: 450,
                  maneuver_type: 'continue',
                  bearing_after: 325,
                },
              }
            : null,
        )
        setOfflineReroute({
          ambulance_id: 'amb-001',
          old_primary: 'hosp_hinduja_mahim',
          new_primary: 'hosp_lilavati_bandra',
          new_hospital_name: 'Lilavati Hospital and Research Centre',
          old_route_geometry: oldRoute,
          new_route_geometry: newRoute,
          decision_point: null,
          reason: 'Primary hospital capability failure. Recommended switch to Lilavati Hospital.',
          started_at: Date.now(),
        })
        setOfflinePreAlert({
          case_type: caseType,
          severity: 'critical',
          vitals_summary: 'BP 92/60, SpO2 91%, HR 114',
          eta: 16.5,
          ambulance_id: 'amb-001',
        })
      } else if (step.action === 'compare') {
        setCompareRun(OFFLINE_RUN_42)
        setCompareOpen(true)
      }
    },
    [live, camera, caseType],
  )

  const startDemo = () => {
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
    setOfflineReroute(null)
    setCompareOpen(false)
    setShowPreAlert(false)
    camera.switchMode('overview')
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

  // Space pauses/resumes Demo Mode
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
    if (compareOpen) {
      setCompareOpen(false)
      return
    }
    const run = await live.fetchRun(42)
    setCompareRun(run)
    setCompareOpen(true)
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
        rerouteEvent={activeReroute}
        viewState={camera.viewState}
        realismOn={realismOn}
        googleApiKey={GOOGLE_MAPS_API_KEY}
        onViewStateChange={camera.setViewState}
        onUserDrag={camera.handleUserDrag}
        onSelectHospital={setSelectedHospital}
        onRealismAttribution={setRealismAttribution}
        onRealismFallback={handleRealismFallback}
        onRealismLowFps={() => setRealismLowFpsOffer(true)}
      />

      {/* Slim Top Bar */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        {/* Left: Product name + 1 subtitle */}
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-slate-700/80 bg-slate-900/95 px-3.5 py-2 shadow-lg backdrop-blur-sm">
          <Activity className="h-5 w-5 text-amber-400" />
          <div>
            <h1 className="text-sm font-semibold leading-none tracking-tight text-white">
              GoldenRoute
            </h1>
            <p className="mt-1 text-[11px] leading-none text-slate-300">
              Mumbai Golden-Hour Twin
            </p>
          </div>
        </div>

        {/* Middle: Case type selector */}
        <div className="pointer-events-auto rounded-xl border border-slate-700/80 bg-slate-900/95 p-1 shadow-lg backdrop-blur-sm">
          <label htmlFor="case-type-select" className="sr-only">
            Case type
          </label>
          <select
            id="case-type-select"
            value={caseType}
            onChange={(e) => void handleCaseTypeChange(e.target.value as CaseType)}
            className="rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-medium text-white focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            {CASE_OPTIONS.map((ct) => (
              <option key={ct.value} value={ct.value}>
                {ct.label}
              </option>
            ))}
          </select>
        </div>

        {/* Right: One filled primary button + secondary controls */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/95 p-1.5 shadow-lg backdrop-blur-sm">
          <button
            type="button"
            onClick={() => void handleDispatch()}
            title="Dispatch a test ambulance incident"
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            <Ambulance className="h-3.5 w-3.5" />
            <span>Dispatch test incident</span>
          </button>

          <CameraModeSwitcher
            mode={camera.mode}
            hasAmbulance={Boolean(activeAmb)}
            showRecentre={camera.showRecentre}
            realismOn={realismOn}
            onSelectMode={camera.switchMode}
            onResetView={() => camera.switchMode('overview')}
            onRecentre={camera.recentre}
            onToggleRealism={handleToggleRealism}
          />

          <button
            type="button"
            onClick={() => void toggleCompare()}
            title="Compare Nearest vs GoldenRoute"
            aria-label="Compare mode"
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-amber-400 ${
              compareOpen
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-amber-400'
            }`}
          >
            <GitCompare className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Compare</span>
          </button>

          {activePreAlert && (
            <button
              type="button"
              onClick={() => setShowPreAlert((v) => !v)}
              title="Toggle hospital Pre-Alert drawer"
              aria-label="Toggle Pre-Alert drawer"
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-amber-400 ${
                showPreAlert
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                  : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-emerald-400'
              }`}
            >
              <BellRing className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Pre-alert</span>
            </button>
          )}

          {!demoActive && (
            <button
              type="button"
              onClick={startDemo}
              title="Start scripted Demo Mode"
              aria-label="Start Demo Mode"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
            >
              <PlayCircle className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Demo</span>
            </button>
          )}
        </div>
      </header>

      {/* Top-center Turn-by-Turn Navigation Banner + Active Scenario Chips */}
      <div className="pointer-events-none absolute inset-x-0 top-16 z-10 flex flex-col items-center gap-2 px-4 pt-2">
        <TurnByTurnBanner
          ambulance={activeAmb}
          destination={primaryHospital}
          rerouteEvent={activeReroute}
          isFreeFly={camera.mode === 'free-fly'}
          onViewReroute={handleViewReroute}
        />

        <ActiveScenarioChips
          activeFloods={activeFloods}
          activeTraffic={live.activeTraffic}
          failedHospitals={live.failedHospitals}
          hospitals={hospitals}
          onClear={(et, tgt) => void live.triggerScenario('clear', { event_type: et, target: tgt })}
        />

        {realismNotice && (
          <div className="pointer-events-auto flex items-center gap-3 rounded-lg border border-sky-500/50 bg-slate-900/95 px-3 py-1.5 text-xs text-sky-200 shadow-lg">
            <span>{realismNotice}</span>
            <button
              type="button"
              onClick={() => setRealismNotice(null)}
              className="text-slate-300 hover:text-white"
            >
              Dismiss
            </button>
          </div>
        )}

        {realismLowFpsOffer && realismOn && (
          <div className="pointer-events-auto flex items-center gap-3 rounded-lg border border-amber-500/60 bg-slate-900/95 px-3 py-1.5 text-xs text-amber-200 shadow-lg">
            <span>Frame rate below 30 fps in Realism mode.</span>
            <button
              type="button"
              onClick={() => handleRealismFallback('Switched to standard 3D for smoother frame rate')}
              className="rounded border border-amber-400 bg-amber-500/20 px-2 py-0.5 font-semibold text-amber-200 hover:bg-amber-500/30"
            >
              Switch to Standard 3D
            </button>
          </div>
        )}
      </div>

      {/* Left rail: Single Recommendation card + Compact Events strip + Toast (bottom sheet on mobile) */}
      <div className="pointer-events-none absolute left-4 top-20 z-10 flex w-[360px] max-w-[calc(100vw-2rem)] flex-col gap-2 max-md:inset-x-3 max-md:bottom-14 max-md:top-auto max-md:w-auto">
        <RecommendationCard
          primary={primaryHospital}
          backup={backupHospital}
          loading={live.loading}
          hasActiveIncident={Boolean(activeAmb)}
          onSelectPrimary={setSelectedHospital}
        />

        <EventsStrip
          activeFloods={activeFloods}
          activeTraffic={live.activeTraffic}
          failedHospitals={live.failedHospitals}
          primaryHospitalId={primaryId}
          onTrigger={(type, params) => void live.triggerScenario(type, params)}
        />

        {live.toast && (
          <div
            role="status"
            aria-live="polite"
            className="animate-panel-enter pointer-events-auto flex items-start justify-between gap-2 rounded-lg border border-amber-500/40 bg-slate-900/95 px-3 py-2 text-xs text-amber-200 shadow-lg"
          >
            <span>{live.toast}</span>
            <button
              type="button"
              onClick={live.clearToast}
              className="text-slate-300 hover:text-white focus:outline-none focus:ring-2 focus:ring-amber-400"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* Right rail: Pre-Alert drawer, Compare panel, or Selected Hospital detail */}
      <div className="pointer-events-none absolute right-4 top-20 z-10 flex max-h-[calc(100vh-8rem)] w-[380px] max-w-[calc(100vw-2rem)] flex-col gap-2 overflow-y-auto">
        {showPreAlert && activePreAlert && (
          <PreAlertCard
            preAlert={activePreAlert}
            hospitalName={primaryHospitalName}
            onClose={() => setShowPreAlert(false)}
          />
        )}
        {compareOpen && (
          <ComparePanel run={compareRun} onClose={() => setCompareOpen(false)} />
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

      {/* Bottom bar: Slim status strip + Legend popover on left; Demo pill clear of zoom controls */}
      <footer className="pointer-events-none absolute inset-x-4 bottom-4 z-10 flex flex-wrap items-end justify-between gap-3">
        <TwinLegend
          freshness={live.freshness}
          snapshotSavedAt={live.snapshotSavedAt}
          realismOn={realismOn}
          realismAttribution={realismAttribution}
        />
        <div className="mr-12">
          <DemoBar
            active={demoActive}
            paused={demoPaused}
            stepIndex={demoStep}
            onTogglePause={() => setDemoPaused((p) => !p)}
            onStep={stepForward}
            onStop={stopDemo}
          />
        </div>
      </footer>
    </main>
  )
}

export default App
