import { useCallback, useEffect, useRef, useState } from 'react'
import type { ActiveAmbulance, CameraMode } from '../types/goldenroute'

export interface CameraViewState {
  longitude: number
  latitude: number
  zoom: number
  pitch: number
  bearing: number
  transitionDuration?: number
}

export const OVERVIEW_VIEW: CameraViewState = {
  longitude: 72.862,
  latitude: 19.045,
  zoom: 11.4,
  pitch: 48,
  bearing: -10,
}

/** Shortest-angle interpolation in degrees, handling 359 -> 0 wrap cleanly. */
export function lerpBearing(currentDeg: number, targetDeg: number, alpha: number): number {
  const diff = ((((targetDeg - currentDeg) % 360) + 540) % 360) - 180
  return (((currentDeg + diff * alpha) % 360) + 360) % 360
}

/** Offset lat/lon forward by distanceMeters along headingDeg for look-ahead. */
function offsetLookAhead(
  lat: number,
  lon: number,
  headingDeg: number,
  distanceMeters: number,
): { lat: number; lon: number } {
  const rad = (headingDeg * Math.PI) / 180
  const dLat = (distanceMeters * Math.cos(rad)) / 111320
  const dLon = (distanceMeters * Math.sin(rad)) / (111320 * Math.cos((lat * Math.PI) / 180))
  return { lat: lat + dLat, lon: lon + dLon }
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  )

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mq) return
    const onChange = () => setReduced(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  return reduced
}

export function useCameraMode(activeAmbulance: ActiveAmbulance | null) {
  const [mode, setMode] = useState<CameraMode>('overview')
  const [showRecentre, setShowRecentre] = useState(false)
  const [viewState, setViewState] = useState<CameraViewState>(OVERVIEW_VIEW)
  const reducedMotion = usePrefersReducedMotion()

  const smoothedRef = useRef({
    lat: activeAmbulance?.position.lat ?? OVERVIEW_VIEW.latitude,
    lon: activeAmbulance?.position.lon ?? OVERVIEW_VIEW.longitude,
    bearing: activeAmbulance?.heading_deg ?? 0,
  })
  const flyDuration = reducedMotion ? 200 : 1200

  const switchMode = useCallback(
    (nextMode: CameraMode) => {
      setMode(nextMode)
      if (nextMode !== 'free-fly') {
        setShowRecentre(false)
      }
      if (nextMode === 'overview') {
        setViewState({ ...OVERVIEW_VIEW, transitionDuration: flyDuration })
      } else if (nextMode === 'follow' && activeAmbulance) {
        const heading = activeAmbulance.heading_deg ?? 0
        const ahead = offsetLookAhead(
          activeAmbulance.position.lat,
          activeAmbulance.position.lon,
          heading,
          reducedMotion ? 80 : 150,
        )
        smoothedRef.current = { lat: ahead.lat, lon: ahead.lon, bearing: heading }
        setViewState({
          latitude: ahead.lat,
          longitude: ahead.lon,
          zoom: 16.8,
          pitch: reducedMotion ? 45 : 60,
          bearing: heading,
          transitionDuration: flyDuration,
        })
      }
    },
    [activeAmbulance, flyDuration, reducedMotion],
  )

  const handleUserDrag = useCallback(() => {
    setMode((prev) => {
      if (prev === 'follow') {
        setShowRecentre(true)
        return 'free-fly'
      }
      return prev
    })
  }, [])

  const recentre = useCallback(() => {
    switchMode('follow')
  }, [switchMode])

  // Smooth exponential easing loop when in Follow mode
  useEffect(() => {
    if (mode !== 'follow' || !activeAmbulance) return

    // If we just entered Follow mode or ambulance just appeared, snap initial smoothed target
    // and trigger a smooth flyTo before starting per-frame tracking.
    const initialHeading = activeAmbulance.heading_deg ?? 0
    const initialAhead = offsetLookAhead(
      activeAmbulance.position.lat,
      activeAmbulance.position.lon,
      initialHeading,
      reducedMotion ? 80 : 150,
    )
    smoothedRef.current = {
      lat: initialAhead.lat,
      lon: initialAhead.lon,
      bearing: initialHeading,
    }
    setViewState({
      latitude: initialAhead.lat,
      longitude: initialAhead.lon,
      zoom: 16.2,
      pitch: reducedMotion ? 45 : 60,
      bearing: initialHeading,
      transitionDuration: flyDuration,
    })

    let rafId = 0
    let lastTs = performance.now()
    const startTs = lastTs

    const tick = (now: number) => {
      // Wait for flyTo transition to settle before jumpTo tracking
      if (now - startTs < flyDuration) {
        lastTs = now
        rafId = requestAnimationFrame(tick)
        return
      }
      const dt = Math.min(0.1, (now - lastTs) / 1000)
      lastTs = now
      const alpha = 1 - Math.exp(-dt * (reducedMotion ? 8.0 : 4.5))

      const targetHeading = activeAmbulance.heading_deg ?? smoothedRef.current.bearing
      const ahead = offsetLookAhead(
        activeAmbulance.position.lat,
        activeAmbulance.position.lon,
        targetHeading,
        reducedMotion ? 80 : 150,
      )

      smoothedRef.current.lat += (ahead.lat - smoothedRef.current.lat) * alpha
      smoothedRef.current.lon += (ahead.lon - smoothedRef.current.lon) * alpha
      smoothedRef.current.bearing = lerpBearing(
        smoothedRef.current.bearing,
        targetHeading,
        alpha,
      )

      setViewState({
        latitude: smoothedRef.current.lat,
        longitude: smoothedRef.current.lon,
        zoom: 16.2,
        pitch: reducedMotion ? 45 : 60,
        bearing: smoothedRef.current.bearing,
        transitionDuration: 0,
      })

      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [mode, activeAmbulance, reducedMotion, flyDuration])

  // Keyboard shortcuts: F = Follow, O = Overview
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault()
        switchMode('follow')
      } else if (e.key === 'o' || e.key === 'O') {
        e.preventDefault()
        switchMode('overview')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [switchMode])

  return {
    mode,
    viewState,
    setViewState,
    showRecentre,
    reducedMotion,
    switchMode,
    handleUserDrag,
    recentre,
  }
}
