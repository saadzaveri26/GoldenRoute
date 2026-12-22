import { useEffect, useMemo, useRef, useState } from 'react'
import maplibregl from 'maplibre-gl'
import { Deck, FlyToInterpolator } from '@deck.gl/core'
import { PathStyleExtension, type PathStyleExtensionProps } from '@deck.gl/extensions'
import { Tile3DLayer } from '@deck.gl/geo-layers'
import { ColumnLayer, PathLayer, PolygonLayer, ScatterplotLayer } from '@deck.gl/layers'
import { MapboxOverlay } from '@deck.gl/mapbox'
import { Tiles3DLoader } from '@loaders.gl/3d-tiles'
import { MUMBAI_STANDARD_BUILDINGS, type ExtrudedBuilding } from '../data/mumbaiBuildings'
import {
  MUMBAI_FLOOD_ZONES,
  MUMBAI_TRAFFIC_CORRIDORS,
  type FloodZoneGeo,
  type TrafficCorridorGeo,
} from '../data/zones'
import type { CameraViewState } from '../hooks/useCameraMode'
import type { ActiveAmbulance, RankedHospital, RerouteEvent } from '../types/goldenroute'

const GOOGLE_TILES_URL = 'https://tile.googleapis.com/v1/3dtiles/root.json'
const CARTO_DARK_VECTOR_STYLE =
  'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json'

const OFFLINE_DARK_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {},
  layers: [
    {
      id: 'background',
      type: 'background',
      paint: { 'background-color': '#09111e' },
    },
  ],
}

function hasWebGLSupport(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')),
    )
  } catch {
    return false
  }
}

function animateRouteSlice(
  coords: [number, number][],
  progress: number,
): [number, number][] {
  if (coords.length < 2 || progress >= 1) return coords
  if (progress <= 0) return [coords[0], coords[0]]
  const exactIdx = progress * (coords.length - 1)
  const whole = Math.floor(exactIdx)
  const frac = exactIdx - whole
  const sliced = coords.slice(0, whole + 1)
  if (whole < coords.length - 1) {
    const [x1, y1] = coords[whole]
    const [x2, y2] = coords[whole + 1]
    sliced.push([x1 + (x2 - x1) * frac, y1 + (y2 - y1) * frac])
  }
  return sliced
}

interface MumbaiTwinMapProps {
  hospitals: RankedHospital[]
  ambulances: ActiveAmbulance[]
  activeFloods: string[]
  activeTraffic: string[]
  selectedHospitalId: string | null
  primaryHospitalId: string | null
  rerouteEvent: RerouteEvent | null
  viewState: CameraViewState
  realismOn: boolean
  googleApiKey: string
  onViewStateChange: (vs: CameraViewState) => void
  onUserDrag: () => void
  onSelectHospital: (hospital: RankedHospital) => void
  onRealismAttribution: (text: string | null) => void
  onRealismFallback: (reason: string) => void
  onRealismLowFps: () => void
}

export function MumbaiTwinMap({
  hospitals,
  ambulances,
  activeFloods,
  activeTraffic,
  selectedHospitalId,
  primaryHospitalId,
  rerouteEvent,
  viewState,
  realismOn,
  googleApiKey,
  onViewStateChange,
  onUserDrag,
  onSelectHospital,
  onRealismAttribution,
  onRealismFallback,
  onRealismLowFps,
}: MumbaiTwinMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const deckCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const overlayRef = useRef<MapboxOverlay | null>(null)
  const standaloneDeckRef = useRef<Deck | null>(null)
  const [webglAvailable] = useState<boolean>(() => hasWebGLSupport())
  const [rerouteDrawProgress, setRerouteDrawProgress] = useState(1)

  // Animate new route stroke during reroute moment
  useEffect(() => {
    if (!rerouteEvent) {
      setRerouteDrawProgress(1)
      return
    }
    setRerouteDrawProgress(0.05)
    let rafId = 0
    const start = performance.now()
    const duration = 1200
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration)
      setRerouteDrawProgress(p)
      if (p < 1) rafId = requestAnimationFrame(step)
    }
    rafId = requestAnimationFrame(step)
    return () => cancelAnimationFrame(rafId)
  }, [rerouteEvent])

  // Performance guard: if FPS < 30 for 3s in Realism mode, offer to switch off
  useEffect(() => {
    if (!realismOn) return
    let frames = 0
    let lowSeconds = 0
    let lastCheck = performance.now()
    let rafId = 0

    const loop = (now: number) => {
      frames += 1
      const elapsed = now - lastCheck
      if (elapsed >= 1000) {
        const fps = (frames * 1000) / elapsed
        frames = 0
        lastCheck = now
        if (fps < 30) {
          lowSeconds += 1
          if (lowSeconds >= 3) {
            onRealismLowFps()
            return
          }
        } else {
          lowSeconds = 0
        }
      }
      rafId = requestAnimationFrame(loop)
    }
    rafId = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(rafId)
  }, [realismOn, onRealismLowFps])

  const layers = useMemo(() => {
    const zOffset = realismOn ? 18 : 0
    const floodPolygons = MUMBAI_FLOOD_ZONES.filter((z) => activeFloods.includes(z.zone_id))
    const trafficPolygons = MUMBAI_TRAFFIC_CORRIDORS.filter((c) =>
      activeTraffic.includes(c.corridor_id),
    )

    const resultLayers = []

    if (realismOn && googleApiKey) {
      resultLayers.push(
        new Tile3DLayer({
          id: 'google-3d-tiles',
          data: GOOGLE_TILES_URL,
          loaders: [Tiles3DLoader],
          loadOptions: {
            fetch: {
              headers: {
                'X-GOOG-API-KEY': googleApiKey,
              },
            },
            tileset: {
              throttleRequests: true,
              maximumMemoryUsage: 256,
            },
          },
          onTilesetLoad: (tileset3d) => {
            tileset3d.options.maximumScreenSpaceError = 18
          },
          onTileError: () => {
            onRealismFallback('Realism unavailable, showing standard 3D')
          },
          onTraversalComplete: (selectedTiles: unknown[]) => {
            const credits = new Set<string>()
            for (const tile of selectedTiles) {
              const c = (tile as { content?: { gltf?: { asset?: { copyright?: string } } } })
                ?.content?.gltf?.asset?.copyright
              if (c) credits.add(c)
            }
            onRealismAttribution(credits.size > 0 ? Array.from(credits).join('; ') : 'Google')
            return selectedTiles as never
          },
        }),
      )
    } else {
      // Standard 3D Mode: calm dark extruded open-data buildings
      resultLayers.push(
        new PolygonLayer<ExtrudedBuilding>({
          id: 'standard-3d-buildings',
          data: MUMBAI_STANDARD_BUILDINGS,
          extruded: true,
          wireframe: false,
          getPolygon: (d) => d.polygon,
          getElevation: (d) => d.height_m,
          getFillColor: [30, 41, 59, 175],
          getLineColor: [51, 65, 85, 160],
          lineWidthMinPixels: 1,
        }),
      )
    }

    resultLayers.push(
      new PolygonLayer<FloodZoneGeo>({
        id: 'flood-zones',
        data: floodPolygons,
        getPolygon: (d) =>
          d.polygon.map(([lon, lat]): [number, number, number] => [lon, lat, zOffset]),
        getFillColor: [14, 165, 233, 95],
        getLineColor: [56, 189, 248, 220],
        lineWidthMinPixels: 2,
        stroked: true,
        filled: true,
      }),
      new PolygonLayer<TrafficCorridorGeo>({
        id: 'traffic-corridors',
        data: trafficPolygons,
        getPolygon: (d) =>
          d.polygon.map(([lon, lat]): [number, number, number] => [lon, lat, zOffset]),
        getFillColor: [245, 158, 11, 55],
        getLineColor: [251, 191, 36, 190],
        lineWidthMinPixels: 2,
        stroked: true,
        filled: true,
      }),
      // Ground base ring for every hospital so markers stay anchored
      new ScatterplotLayer<RankedHospital>({
        id: 'hospital-base-rings',
        data: hospitals,
        getPosition: (d) => [d.hospital.location.lon, d.hospital.location.lat, zOffset + 2],
        getRadius: 230,
        radiusMinPixels: 5,
        radiusMaxPixels: 18,
        filled: true,
        stroked: true,
        lineWidthMinPixels: 1.5,
        getFillColor: [15, 23, 42, 180],
        getLineColor: (d) =>
          d.hospital.hospital_id === primaryHospitalId
            ? [245, 158, 11, 230]
            : [148, 163, 184, 150],
      }),
      // Confidence band upper hexagonal prism (subtle, proportional)
      new ColumnLayer<RankedHospital>({
        id: 'hospital-confidence-caps',
        data: hospitals,
        diskResolution: 6,
        radius: 130,
        extruded: true,
        elevationScale: 950,
        getPosition: (d) => [d.hospital.location.lon, d.hospital.location.lat, zOffset],
        getElevation: (d) => Math.max(0.14, d.p_high),
        getFillColor: (d) =>
          d.hospital.feed === 'none' ? [226, 232, 240, 115] : [250, 204, 21, 90],
        transitions: { getElevation: 250 },
      }),
      // Sleek hexagonal readiness prism proportional to P_ready
      new ColumnLayer<RankedHospital>({
        id: 'hospital-readiness-towers',
        data: hospitals,
        diskResolution: 6,
        radius: 205,
        extruded: true,
        elevationScale: 950,
        pickable: true,
        getPosition: (d) => [d.hospital.location.lon, d.hospital.location.lat, zOffset],
        getElevation: (d) => Math.max(0.1, d.p_ready),
        getFillColor: (d) => {
          if (d.hospital.hospital_id === selectedHospitalId) return [255, 255, 255, 250]
          if (d.hospital.hospital_id === primaryHospitalId) return [245, 158, 11, 250]
          if (d.p_ready >= 0.7) return [16, 185, 129, 235]
          if (d.p_ready >= 0.4) return [251, 191, 36, 230]
          return [244, 63, 94, 230]
        },
        onClick: (info) => {
          if (info.object) onSelectHospital(info.object)
        },
        transitions: { getElevation: 250, getFillColor: 200 },
      }),
      new ScatterplotLayer<RankedHospital>({
        id: 'no-feed-outlines',
        data: hospitals.filter((h) => h.hospital.feed === 'none'),
        getPosition: (d) => [d.hospital.location.lon, d.hospital.location.lat, zOffset + 5],
        getRadius: 280,
        radiusMinPixels: 6,
        radiusMaxPixels: 26,
        stroked: true,
        filled: false,
        lineWidthMinPixels: 2,
        getLineColor: [226, 232, 240, 230],
      }),
    )

    // Reroute old route (dashed grey) + animated new route
    if (rerouteEvent && rerouteEvent.old_route_geometry.length >= 2) {
      resultLayers.push(
        new PathLayer<[number, number][], PathStyleExtensionProps<[number, number][]>>({
          id: 'reroute-old-path',
          data: [rerouteEvent.old_route_geometry],
          getPath: (d) => d.map(([lon, lat]): [number, number, number] => [lon, lat, zOffset + 6]),
          getColor: [148, 163, 184, 175],
          widthMinPixels: 3,
          rounded: true,
          extensions: [new PathStyleExtension({ dash: true })],
          getDashArray: [6, 4],
          dashJustified: true,
        }),
      )
    }

    resultLayers.push(
      new PathLayer<ActiveAmbulance, PathStyleExtensionProps<ActiveAmbulance>>({
        id: 'backup-routes',
        data: ambulances.filter((a) => a.backup_route.length >= 2),
        getPath: (d) =>
          d.backup_route.map(([lon, lat]): [number, number, number] => [lon, lat, zOffset + 6]),
        getColor: [56, 189, 248, 200],
        widthMinPixels: 3,
        rounded: true,
        extensions: [new PathStyleExtension({ dash: true })],
        getDashArray: [6, 4],
        dashJustified: true,
      }),
      new PathLayer<ActiveAmbulance>({
        id: 'primary-routes',
        data: ambulances.filter((a) => a.primary_route.length >= 2),
        getPath: (d) => {
          const path = rerouteEvent
            ? animateRouteSlice(d.primary_route, rerouteDrawProgress)
            : d.primary_route
          return path.map(([lon, lat]): [number, number, number] => [lon, lat, zOffset + 8])
        },
        getColor: [245, 158, 11, 245],
        widthMinPixels: 4.5,
        rounded: true,
      }),
      new ScatterplotLayer<ActiveAmbulance>({
        id: 'decision-points',
        data: ambulances.filter((a) => a.decision_point != null),
        getPosition: (d) => [
          d.decision_point!.location.lon,
          d.decision_point!.location.lat,
          zOffset + 10,
        ],
        getRadius: 18,
        radiusMinPixels: 6,
        radiusMaxPixels: 13,
        filled: true,
        stroked: true,
        lineWidthMinPixels: 2,
        getFillColor: [56, 189, 248, 230],
        getLineColor: [255, 255, 255, 255],
      }),
      new ScatterplotLayer<ActiveAmbulance>({
        id: 'ambulance-markers',
        data: ambulances,
        getPosition: (d) => [d.position.lon, d.position.lat, zOffset + 14],
        getRadius: 24,
        radiusMinPixels: 8,
        radiusMaxPixels: 16,
        filled: true,
        stroked: true,
        lineWidthMinPixels: 2.5,
        getFillColor: [250, 204, 21, 255],
        getLineColor: [15, 23, 42, 255],
      }),
    )

    return resultLayers
  }, [
    realismOn,
    googleApiKey,
    hospitals,
    ambulances,
    activeFloods,
    activeTraffic,
    selectedHospitalId,
    primaryHospitalId,
    rerouteEvent,
    rerouteDrawProgress,
    onSelectHospital,
    onRealismFallback,
    onRealismAttribution,
  ])

  // Standard 3D Mode: MapLibre + MapboxOverlay
  useEffect(() => {
    if (!webglAvailable || realismOn || !mapContainerRef.current) return

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: navigator.onLine ? CARTO_DARK_VECTOR_STYLE : OFFLINE_DARK_STYLE,
      center: [viewState.longitude, viewState.latitude],
      zoom: viewState.zoom,
      pitch: viewState.pitch,
      bearing: viewState.bearing,
    })

    map.on('error', () => {
      // Fall back cleanly if remote vector style fails to load
      if (map.getStyle()?.layers?.length === 0) {
        map.setStyle(OFFLINE_DARK_STYLE)
      }
    })

    const overlay = new MapboxOverlay({ interleaved: false, layers: [] })
    map.addControl(new maplibregl.NavigationControl(), 'bottom-right')
    map.addControl(overlay)

    map.on('dragstart', (e) => {
      if (e.originalEvent) onUserDrag()
    })
    map.on('wheel', (e) => {
      if (e.originalEvent) onUserDrag()
    })
    map.on('moveend', (e) => {
      if (!e.originalEvent) return
      const c = map.getCenter()
      onViewStateChange({
        longitude: c.lng,
        latitude: c.lat,
        zoom: map.getZoom(),
        pitch: map.getPitch(),
        bearing: map.getBearing(),
      })
    })

    mapRef.current = map
    overlayRef.current = overlay

    return () => {
      overlayRef.current = null
      mapRef.current = null
      map.remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webglAvailable, realismOn])

  // Sync viewState into MapLibre
  useEffect(() => {
    const map = mapRef.current
    if (!map || realismOn) return
    const dur = viewState.transitionDuration ?? 0
    if (dur > 0) {
      map.flyTo({
        center: [viewState.longitude, viewState.latitude],
        zoom: viewState.zoom,
        pitch: viewState.pitch,
        bearing: viewState.bearing,
        duration: dur,
        essential: true,
      })
    } else {
      map.jumpTo({
        center: [viewState.longitude, viewState.latitude],
        zoom: viewState.zoom,
        pitch: viewState.pitch,
        bearing: viewState.bearing,
      })
    }
  }, [viewState, realismOn])

  useEffect(() => {
    if (!realismOn) {
      overlayRef.current?.setProps({ layers })
    }
  }, [layers, realismOn])

  // Realism Mode: standalone Deck with Tile3DLayer
  useEffect(() => {
    if (!webglAvailable || !realismOn || !deckCanvasRef.current) return

    const deck = new Deck({
      canvas: deckCanvasRef.current,
      initialViewState: viewState,
      controller: true,
      layers: [],
      onDragStart: () => onUserDrag(),
      onViewStateChange: ({ viewState: nextVs }) => {
        const vs = nextVs as CameraViewState
        onViewStateChange(vs)
      },
    })
    standaloneDeckRef.current = deck

    return () => {
      standaloneDeckRef.current = null
      deck.finalize()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webglAvailable, realismOn])

  useEffect(() => {
    if (!realismOn || !standaloneDeckRef.current) return
    standaloneDeckRef.current.setProps({ layers })
  }, [layers, realismOn])

  useEffect(() => {
    if (!realismOn || !standaloneDeckRef.current) return
    const dur = viewState.transitionDuration ?? 0
    if (dur > 0) {
      standaloneDeckRef.current.setProps({
        initialViewState: {
          ...viewState,
          transitionDuration: dur,
          transitionInterpolator: new FlyToInterpolator(),
        },
      })
    }
  }, [viewState, realismOn])

  if (!webglAvailable) {
    return (
      <div className="h-full w-full overflow-y-auto bg-slate-950 p-6 pt-20 text-slate-100">
        <div className="mx-auto max-w-3xl rounded-lg border border-slate-800 bg-slate-900 p-5">
          <h2 className="text-base font-semibold text-amber-300">
            2D Fallback View (WebGL Unavailable)
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            3D map rendering is disabled on this device. Hospital readiness rankings remain active.
          </p>
          <ul className="mt-4 space-y-2">
            {hospitals.map((item, idx) => (
              <li key={item.hospital.hospital_id}>
                <button
                  type="button"
                  onClick={() => onSelectHospital(item)}
                  className="flex w-full items-center justify-between rounded border border-slate-800 bg-slate-950 px-3 py-2 text-left hover:border-amber-400"
                >
                  <div>
                    <span className="mr-2 font-mono text-xs text-slate-400">#{idx + 1}</span>
                    <span className="font-medium text-slate-100">{item.hospital.name}</span>
                    <span className="ml-2 text-xs text-slate-400">{item.hospital.area}</span>
                  </div>
                  <div className="text-right font-mono text-xs">
                    <span className="text-amber-300">{Math.round(item.p_ready * 100)}% ready</span>
                    <span className="ml-3 text-slate-400">
                      E[T] {Math.round(item.expected_minutes)}m
                    </span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    )
  }

  return (
    <div className="relative h-full w-full">
      {realismOn ? (
        <canvas
          ref={deckCanvasRef}
          className="h-full w-full"
          aria-label="Mumbai Photorealistic 3D digital twin"
        />
      ) : (
        <div
          ref={mapContainerRef}
          className="h-full w-full"
          aria-label="Mumbai 3D digital twin map"
        />
      )}
    </div>
  )
}
