import { useCallback, useEffect, useRef, useState } from 'react'
import { loadSnapshot, saveSnapshot } from '../lib/snapshotCache'
import type {
  ActiveAmbulance,
  CaseType,
  FreshnessState,
  IncidentResponse,
  PreAlertPayload,
  RankedHospital,
} from '../types/goldenroute'

const API_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://127.0.0.1:8000'
const WS_URL = (import.meta.env.VITE_WS_URL as string | undefined) ?? 'ws://127.0.0.1:8000/ws'

export interface LiveState {
  hospitals: RankedHospital[]
  ambulances: ActiveAmbulance[]
  activeFloods: string[]
  activeTraffic: string[]
  freshness: FreshnessState
  serverTime: string | null
  toast: string | null
  latestPreAlert: PreAlertPayload | null
  lastIncident: IncidentResponse | null
}

export function useGoldenRouteLive(caseType: CaseType) {
  const [state, setState] = useState<LiveState>({
    hospitals: [],
    ambulances: [],
    activeFloods: [],
    activeTraffic: [],
    freshness: 'estimated',
    serverTime: null,
    toast: null,
    latestPreAlert: null,
    lastIncident: null,
  })
  const wsRef = useRef<WebSocket | null>(null)
  const retryRef = useRef(0)

  const fetchHospitals = useCallback(async (ct: CaseType) => {
    try {
      const resp = await fetch(`${API_URL}/hospitals?case_type=${ct}`)
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
      const data = (await resp.json()) as RankedHospital[]
      await saveSnapshot(data)
      setState((prev) => ({
        ...prev,
        hospitals: data,
        freshness: 'live',
      }))
    } catch {
      const cached = await loadSnapshot()
      if (cached) {
        setState((prev) => ({
          ...prev,
          hospitals: cached.hospitals,
          freshness: 'cached',
        }))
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
              ambulances: (msg.ambulances as ActiveAmbulance[]) ?? [],
              serverTime,
              freshness: 'live',
            }))
            void fetchHospitals(caseType)
          } else if (type === 'ambulance_position') {
            const ambId = msg.ambulance_id as string
            const updated: ActiveAmbulance = {
              ambulance_id: ambId,
              case_type: caseType,
              severity: 'critical',
              position: msg.position as ActiveAmbulance['position'],
              primary: msg.primary as string,
              backup: (msg.backup as string | null) ?? null,
              primary_route: (msg.current_route as [number, number][]) ?? [],
              backup_route: (msg.backup_route as [number, number][]) ?? [],
              eta_minutes: (msg.eta_minutes as number) ?? 0,
            }
            setState((prev) => {
              const others = prev.ambulances.filter((a) => a.ambulance_id !== ambId)
              return {
                ...prev,
                ambulances: [...others, updated],
                serverTime,
              }
            })
          } else if (type === 'recommendation_changed') {
            const reason = (msg.reason as string) ?? 'Recommendation updated'
            setState((prev) => ({
              ...prev,
              toast: reason,
              serverTime,
            }))
            void fetchHospitals(caseType)
          } else if (type === 'scenario_applied') {
            const ev = msg.event as string
            const target = (msg.name as string) ?? (msg.target as string) ?? ''
            setState((prev) => ({
              ...prev,
              toast: `Scenario applied: ${ev} (${target})`,
              serverTime,
            }))
            void fetchHospitals(caseType)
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
  }, [caseType, fetchHospitals])

  const dispatchTestIncident = useCallback(async () => {
    const resp = await fetch(`${API_URL}/incident`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        case_type: caseType,
        severity: 'critical',
        location: { lat: 19.0176, lon: 72.8562 },
        vitals_summary: 'BP 92/60, SpO2 91%, HR 114',
      }),
    })
    if (!resp.ok) return
    const data = (await resp.json()) as IncidentResponse
    setState((prev) => ({
      ...prev,
      hospitals: data.ranked_hospitals,
      lastIncident: data,
      latestPreAlert: data.pre_alert,
      toast: data.advisory_note,
      ambulances: [
        ...prev.ambulances.filter((a) => a.ambulance_id !== data.ambulance_id),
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
          decision_point: data.decision_point,
        },
      ],
    }))
  }, [caseType])

  const clearToast = useCallback(() => {
    setState((prev) => ({ ...prev, toast: null }))
  }, [])

  return {
    ...state,
    API_URL,
    dispatchTestIncident,
    refreshHospitals: () => fetchHospitals(caseType),
    clearToast,
  }
}
