import { useCallback, useEffect, useRef, useState } from 'react'
import { loadSnapshot, saveSnapshot } from '../lib/snapshotCache'
import type {
  ActiveAmbulance,
  CaseType,
  DecisionPoint,
  FreshnessState,
  IncidentResponse,
  NextStep,
  PreAlertPayload,
  RankedHospital,
  RerouteEvent,
} from '../types/goldenroute'

function resolveApiUrl(): string {
  const envUrl = (import.meta.env.VITE_API_URL as string | undefined)?.trim()
  if (envUrl) return envUrl.replace(/\/$/, '')
  if (import.meta.env.DEV) return 'http://127.0.0.1:8000'
  return `${window.location.origin}/api`
}

function resolveWsUrl(): string {
  const envWs = (import.meta.env.VITE_WS_URL as string | undefined)?.trim()
  if (envWs) return envWs
  if (import.meta.env.DEV) return 'ws://127.0.0.1:8000/ws'
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${proto}//${window.location.host}/ws`
}

const API_URL = resolveApiUrl()
const WS_URL = resolveWsUrl()

export interface RunComparison {
  seed: number
  source: 'simulated' | 'real'
  incidents: {
    incident_index: number
    case_type: CaseType
    nearest_hospital: string
    nearest_expected_minutes: number
    recommended_hospital: string
    recommended_expected_minutes: number
  }[]
  summary: {
    nearest_avg_expected_minutes: number
    goldenroute_avg_expected_minutes: number
    minutes_saved_avg: number
    potential_bounces_avoided: number
  }
}

export interface LiveState {
  hospitals: RankedHospital[]
  ambulances: ActiveAmbulance[]
  activeFloods: string[]
  activeTraffic: string[]
  failedHospitals: string[]
  loading: boolean
  freshness: FreshnessState
  snapshotSavedAt: string | null
  serverTime: string | null
  toast: string | null
  latestPreAlert: PreAlertPayload | null
  lastIncident: IncidentResponse | null
  rerouteEvent: RerouteEvent | null
}

export function useGoldenRouteLive(caseType: CaseType) {
  const [state, setState] = useState<LiveState>({
    hospitals: [],
    ambulances: [],
    activeFloods: [],
    activeTraffic: [],
    failedHospitals: [],
    loading: true,
    freshness: 'estimated',
    snapshotSavedAt: null,
    serverTime: null,
    toast: null,
    latestPreAlert: null,
    lastIncident: null,
    rerouteEvent: null,
  })
  const wsRef = useRef<WebSocket | null>(null)
  const retryRef = useRef(0)
  const caseTypeRef = useRef<CaseType>(caseType)
  caseTypeRef.current = caseType

  const fetchHospitals = useCallback(async (ct: CaseType) => {
    try {
      const resp = await fetch(`${API_URL}/hospitals?case_type=${ct}`)
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
      const data = (await resp.json()) as RankedHospital[]
      setState((prev) => ({
        ...prev,
        hospitals: data,
        loading: false,
        freshness: 'live',
        snapshotSavedAt: new Date().toISOString(),
      }))
      void saveSnapshot(data)
    } catch {
      const cached = await loadSnapshot()
      if (cached) {
        setState((prev) => ({
          ...prev,
          hospitals: cached.hospitals,
          loading: false,
          freshness: 'cached',
          snapshotSavedAt: cached.savedAt,
        }))
      } else {
        setState((prev) => ({ ...prev, loading: false }))
      }
    }
  }, [])

  useEffect(() => {
    void fetchHospitals(caseType)
  }, [caseType, fetchHospitals])

  useEffect(() => {
    let closed = false
    let timer: number | undefined

    const connect = () => {
      if (closed) return
      const ws = new WebSocket(WS_URL)
      wsRef.current = ws

      ws.onopen = () => {
        retryRef.current = 0
        setState((prev) => ({ ...prev, freshness: 'live' }))
      }

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data as string) as Record<string, unknown>
          const type = msg.type as string
          const serverTime = (msg.server_time as string) ?? null

          if (type === 'full_state') {
            setState((prev) => ({
              ...prev,
              activeFloods: (msg.active_floods as string[]) ?? [],
              activeTraffic: (msg.active_traffic as string[]) ?? [],
              failedHospitals: (msg.failed_hospitals as string[]) ?? [],
              ambulances: (msg.ambulances as ActiveAmbulance[]) ?? [],
              serverTime,
              freshness: 'live',
            }))
            void fetchHospitals(caseTypeRef.current)
          } else if (type === 'ambulance_position') {
            const ambId = msg.ambulance_id as string
            setState((prev) => {
              const existing = prev.ambulances.find((a) => a.ambulance_id === ambId)
              const updated: ActiveAmbulance = {
                ambulance_id: ambId,
                case_type: existing?.case_type ?? caseTypeRef.current,
                severity: existing?.severity ?? 'critical',
                position: msg.position as ActiveAmbulance['position'],
                primary: msg.primary as string,
                backup: (msg.backup as string | null) ?? null,
                primary_route:
                  (msg.route_geometry as [number, number][] | undefined) ??
                  (msg.current_route as [number, number][] | undefined) ??
                  existing?.primary_route ??
                  [],
                backup_route:
                  (msg.backup_route as [number, number][] | undefined) ??
                  existing?.backup_route ??
                  [],
                eta_minutes: (msg.eta_minutes as number) ?? existing?.eta_minutes ?? 0,
                eta_low: (msg.eta_low as number | undefined) ?? existing?.eta_low,
                eta_high: (msg.eta_high as number | undefined) ?? existing?.eta_high,
                heading_deg: (msg.heading_deg as number | undefined) ?? existing?.heading_deg,
                remaining_distance_m:
                  (msg.remaining_distance_m as number | undefined) ??
                  existing?.remaining_distance_m,
                next_step: (msg.next_step as NextStep | null | undefined) ?? existing?.next_step,
                decision_point: existing?.decision_point,
              }
              const others = prev.ambulances.filter((a) => a.ambulance_id !== ambId)
              return {
                ...prev,
                ambulances: [...others, updated],
                serverTime,
              }
            })
          } else if (type === 'recommendation_changed') {
            const reason = (msg.reason as string) ?? 'Recommendation updated'
            const newPrimaryId = msg.new_primary as string
            setState((prev) => {
              const newHospName =
                prev.hospitals.find((h) => h.hospital.hospital_id === newPrimaryId)?.hospital.name ??
                newPrimaryId
              return {
                ...prev,
                toast: reason,
                serverTime,
                rerouteEvent: {
                  ambulance_id: (msg.ambulance_id as string) ?? 'amb-001',
                  old_primary: (msg.old_primary as string) ?? '',
                  new_primary: newPrimaryId,
                  new_hospital_name: newHospName,
                  old_route_geometry: (msg.old_route_geometry as [number, number][]) ?? [],
                  new_route_geometry: (msg.new_route_geometry as [number, number][]) ?? [],
                  decision_point: (msg.decision_point as DecisionPoint | null) ?? null,
                  reason,
                  started_at: Date.now(),
                },
              }
            })
            void fetchHospitals(caseTypeRef.current)
          } else if (type === 'scenario_applied') {
            const ev = msg.event as string
            const targetId = (msg.target as string) ?? ''
            const targetName = (msg.name as string) ?? targetId
            const clearedType = msg.cleared_type as string | undefined
            setState((prev) => {
              let nextFloods = prev.activeFloods
              let nextTraffic = prev.activeTraffic
              let nextFailed = prev.failedHospitals
              let toastMsg = `Scenario updated: ${targetName}`

              if (ev === 'flood' && targetId && !nextFloods.includes(targetId)) {
                nextFloods = [...nextFloods, targetId]
                toastMsg = `Flood active: ${targetName}`
              } else if (ev === 'traffic' && targetId && !nextTraffic.includes(targetId)) {
                nextTraffic = [...nextTraffic, targetId]
                toastMsg = `Peak traffic: ${targetName}`
              } else if (ev === 'hospital_failure' && targetId) {
                if (!nextFailed.includes(targetId)) nextFailed = [...nextFailed, targetId]
                toastMsg = `Hospital failure: ${targetName}`
              } else if (ev === 'clear') {
                if (clearedType === 'flood') nextFloods = nextFloods.filter((f) => f !== targetId)
                if (clearedType === 'traffic') nextTraffic = nextTraffic.filter((t) => t !== targetId)
                if (clearedType === 'hospital_failure') {
                  nextFailed = nextFailed.filter((h) => h !== targetId)
                }
                toastMsg = `Cleared: ${targetName}`
              } else if (ev === 'reset') {
                nextFloods = []
                nextTraffic = []
                nextFailed = []
                toastMsg = 'Simulation reset to baseline'
              }
              return {
                ...prev,
                activeFloods: nextFloods,
                activeTraffic: nextTraffic,
                failedHospitals: nextFailed,
                toast: toastMsg,
                serverTime,
              }
            })
            void fetchHospitals(caseTypeRef.current)
          } else if (type === 'pre_alert') {
            setState((prev) => ({
              ...prev,
              latestPreAlert: msg.payload as PreAlertPayload,
              serverTime,
            }))
          }
        } catch {
          // Ignore malformed WS frame
        }
      }

      ws.onclose = () => {
        if (closed) return
        setState((prev) => ({
          ...prev,
          freshness: prev.hospitals.length > 0 ? 'cached' : 'estimated',
        }))
        const delayMs = Math.min(10000, 1000 * 2 ** retryRef.current)
        retryRef.current += 1
        timer = window.setTimeout(connect, delayMs)
      }
    }

    connect()
    return () => {
      closed = true
      if (timer) window.clearTimeout(timer)
      wsRef.current?.close()
    }
  }, [fetchHospitals])

  const dispatchTestIncident = useCallback(
    async (overrideCaseType?: CaseType) => {
      const ct = overrideCaseType ?? caseTypeRef.current
      const resp = await fetch(`${API_URL}/incident`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          case_type: ct,
          severity: 'critical',
          location: { lat: 19.0176, lon: 72.8562 },
          vitals_summary: 'BP 92/60, SpO2 91%, HR 114',
        }),
      })
      if (!resp.ok) return null
      const data = (await resp.json()) as IncidentResponse
      setState((prev) => ({
        ...prev,
        hospitals: data.ranked_hospitals,
        lastIncident: data,
        latestPreAlert: data.pre_alert,
        toast: data.advisory_note,
        ambulances: [
          {
            ambulance_id: data.ambulance_id,
            case_type: data.case_type,
            severity: data.severity,
            position: { lat: 19.0176, lon: 72.8562 },
            primary: data.primary_hospital_id,
            backup: data.backup_hospital_id,
            primary_route: data.primary_route,
            backup_route: data.backup_route,
            eta_minutes: data.pre_alert.eta,
            eta_low: data.eta_low,
            eta_high: data.eta_high,
            heading_deg: data.heading_deg,
            remaining_distance_m: data.remaining_distance_m,
            next_step: data.next_step,
            decision_point: data.decision_point,
          },
        ],
      }))
      return data
    },
    [],
  )

  const triggerScenario = useCallback(
    async (
      type: 'flood' | 'traffic' | 'hospital_failure' | 'clear' | 'reset',
      params: Record<string, unknown> = {},
    ) => {
      const resp = await fetch(`${API_URL}/scenario`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, params }),
      })
      if (!resp.ok) return

      setState((prev) => {
        let nextFloods = prev.activeFloods
        let nextTraffic = prev.activeTraffic
        let nextFailed = prev.failedHospitals
        if (type === 'flood' && typeof params.zone_id === 'string') {
          if (!nextFloods.includes(params.zone_id)) nextFloods = [...nextFloods, params.zone_id]
        } else if (type === 'traffic' && typeof params.corridor_id === 'string') {
          if (!nextTraffic.includes(params.corridor_id)) {
            nextTraffic = [...nextTraffic, params.corridor_id]
          }
        } else if (type === 'hospital_failure' && typeof params.hospital_id === 'string') {
          if (!nextFailed.includes(params.hospital_id)) {
            nextFailed = [...nextFailed, params.hospital_id]
          }
        } else if (type === 'clear') {
          const et = params.event_type
          const tgt = params.target
          if (et === 'flood' && typeof tgt === 'string') {
            nextFloods = nextFloods.filter((f) => f !== tgt)
          } else if (et === 'traffic' && typeof tgt === 'string') {
            nextTraffic = nextTraffic.filter((t) => t !== tgt)
          } else if (et === 'hospital_failure' && typeof tgt === 'string') {
            nextFailed = nextFailed.filter((h) => h !== tgt)
          }
        } else if (type === 'reset') {
          nextFloods = []
          nextTraffic = []
          nextFailed = []
        }
        return {
          ...prev,
          activeFloods: nextFloods,
          activeTraffic: nextTraffic,
          failedHospitals: nextFailed,
          ambulances: type === 'reset' ? [] : prev.ambulances,
          latestPreAlert: type === 'reset' ? null : prev.latestPreAlert,
        }
      })
      await fetchHospitals(caseTypeRef.current)
    },
    [fetchHospitals],
  )

  const fetchRun = useCallback(async (seed: number): Promise<RunComparison | null> => {
    try {
      const resp = await fetch(`${API_URL}/runs/${seed}`)
      if (!resp.ok) return null
      return (await resp.json()) as RunComparison
    } catch {
      return null
    }
  }, [])

  const clearToast = useCallback(() => {
    setState((prev) => ({ ...prev, toast: null }))
  }, [])

  const clearRerouteEvent = useCallback(() => {
    setState((prev) => ({ ...prev, rerouteEvent: null }))
  }, [])

  return {
    ...state,
    API_URL,
    dispatchTestIncident,
    triggerScenario,
    fetchRun,
    refreshHospitals: () => fetchHospitals(caseType),
    clearToast,
    clearRerouteEvent,
  }
}
