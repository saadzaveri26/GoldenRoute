import { useEffect, useMemo, useRef, useState } from 'react'
import maplibregl from 'maplibre-gl'
import { MapboxOverlay } from '@deck.gl/mapbox'
import { ColumnLayer, PathLayer, PolygonLayer, ScatterplotLayer } from '@deck.gl/layers'
import { MUMBAI_FLOOD_ZONES, MUMBAI_TRAFFIC_CORRIDORS } from '../data/zones'
import type { ActiveAmbulance, RankedHospital } from '../types/goldenroute'

const MUMBAI_CENTER: [number, number] = [72.862, 19.045]

const OSM_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '&copy; OpenStreetMap contributors',
    },
  },
  layers: [
    {
      id: 'osm-tiles',
      type: 'raster',
      source: 'osm',
      minzoom: 0,
      maxzoom: 19,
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

interface MumbaiTwinMapProps {
  hospitals: RankedHospital[]
  ambulances: ActiveAmbulance[]
  activeFloods: string[]
  activeTraffic: string[]
  selectedHospitalId: string | null
  primaryHospitalId: string | null
  onSelectHospital: (hospital: RankedHospital) => void
}

export function MumbaiTwinMap({
  hospitals,
  ambulances,
  activeFloods,
  activeTraffic,
  selectedHospitalId,
  primaryHospitalId,
  onSelectHospital,
}: MumbaiTwinMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const overlayRef = useRef<MapboxOverlay | null>(null)
  const [webglAvailable] = useState<boolean>(() => hasWebGLSupport())

  const layers = useMemo(() => {
    const floodPolygons = MUMBAI_FLOOD_ZONES.filter((z) => activeFloods.includes(z.zone_id))
    const trafficPolygons = MUMBAI_TRAFFIC_CORRIDORS.filter((c) =>
      activeTraffic.includes(c.corridor_id),
    )

    const floodLayer = new PolygonLayer({
      id: 'flood-zones',
      data: floodPolygons,
      getPolygon: (d) => d.polygon,
      getFillColor: [14, 165, 233, 95],
      getLineColor: [56, 189, 248, 220],
      lineWidthMinPixels: 2,
      stroked: true,
      filled: true,
    })

    const trafficLayer = new PolygonLayer({
      id: 'traffic-corridors',
      data: trafficPolygons,
      getPolygon: (d) => d.polygon,
      getFillColor: [245, 158, 11, 55],
      getLineColor: [251, 191, 36, 190],
      lineWidthMinPixels: 2,
      stroked: true,
      filled: true,
    })

    // Confidence band outer/upper translucent cap
    const confidenceCapLayer = new ColumnLayer<RankedHospital>({
      id: 'hospital-confidence-caps',
      data: hospitals,
      diskResolution: 12,
      radius: 260,
      extruded: true,
      elevationScale: 2400,
      getPosition: (d) => [d.hospital.location.lon, d.hospital.location.lat],
      getElevation: (d) => Math.max(0.12, d.p_high),
      getFillColor: (d) =>
        d.hospital.feed === 'none' ? [148, 163, 184, 70] : [250, 204, 21, 55],
      transitions: {
        getElevation: 450,
      },
    })

    // Solid inner column proportional to P_ready
    const readinessTowerLayer = new ColumnLayer<RankedHospital>({
      id: 'hospital-readiness-towers',
      data: hospitals,
      diskResolution: 12,
      radius: 190,
      extruded: true,
      elevationScale: 2400,
      pickable: true,
      getPosition: (d) => [d.hospital.location.lon, d.hospital.location.lat],
      getElevation: (d) => Math.max(0.08, d.p_ready),
      getFillColor: (d) => {
        if (d.hospital.hospital_id === selectedHospitalId) return [255, 255, 255, 240]
        if (d.hospital.hospital_id === primaryHospitalId) return [245, 158, 11, 240]
        if (d.p_ready >= 0.7) return [16, 185, 129, 220]
        if (d.p_ready >= 0.4) return [251, 191, 36, 210]
        return [244, 63, 94, 210]
      },
      onClick: (info) => {
        if (info.object) {
          onSelectHospital(info.object)
        }
      },
      transitions: {
        getElevation: 450,
        getFillColor: 300,
      },
    })

    // Distinct outline ring for hospitals with no live feed
    const noFeedRingLayer = new ScatterplotLayer<RankedHospital>({
      id: 'no-feed-outlines',
      data: hospitals.filter((h) => h.hospital.feed === 'none'),
      getPosition: (d) => [d.hospital.location.lon, d.hospital.location.lat],
      getRadius: 340,
      stroked: true,
      filled: false,
      lineWidthMinPixels: 2,
      getLineColor: [226, 232, 240, 230],
    })

    const primaryPathsLayer = new PathLayer<ActiveAmbulance>({
      id: 'primary-routes',
      data: ambulances.filter((a) => a.primary_route.length >= 2),
      getPath: (d) => d.primary_route,
      getColor: [245, 158, 11, 240],
      widthMinPixels: 4,
      rounded: true,
    })

    const backupPathsLayer = new PathLayer<ActiveAmbulance>({
      id: 'backup-routes',
      data: ambulances.filter((a) => a.backup_route.length >= 2),
      getPath: (d) => d.backup_route,
      getColor: [56, 189, 248, 175],
      widthMinPixels: 2.5,
      rounded: true,
    })

    const decisionPointsLayer = new ScatterplotLayer<ActiveAmbulance>({
      id: 'decision-points',
      data: ambulances.filter((a) => a.decision_point != null),
      getPosition: (d) => [
        d.decision_point!.location.lon,
        d.decision_point!.location.lat,
      ],
      getRadius: 150,
      filled: true,
      stroked: true,
      lineWidthMinPixels: 2,
      getFillColor: [56, 189, 248, 230],
      getLineColor: [255, 255, 255, 255],
    })

    const ambulanceMarkersLayer = new ScatterplotLayer<ActiveAmbulance>({
      id: 'ambulance-markers',
      data: ambulances,
      getPosition: (d) => [d.position.lon, d.position.lat],
      getRadius: 170,
      filled: true,
      stroked: true,
      lineWidthMinPixels: 2.5,
      getFillColor: [250, 204, 21, 255],
      getLineColor: [15, 23, 42, 255],
    })

    return [
      floodLayer,
      trafficLayer,
      confidenceCapLayer,
      readinessTowerLayer,
      noFeedRingLayer,
      backupPathsLayer,
      primaryPathsLayer,
      decisionPointsLayer,
      ambulanceMarkersLayer,
    ]
  }, [
    hospitals,
    ambulances,
    activeFloods,
    activeTraffic,
    selectedHospitalId,
    primaryHospitalId,
    onSelectHospital,
  ])

  useEffect(() => {
    if (!webglAvailable || !mapContainerRef.current) return

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: OSM_STYLE,
      center: MUMBAI_CENTER,
      zoom: 11.4,
      pitch: 48,
      bearing: -10,
    })

    const overlay = new MapboxOverlay({
      interleaved: false,
      layers: [],
    })

    map.addControl(new maplibregl.NavigationControl(), 'bottom-right')
    map.addControl(overlay)
    overlayRef.current = overlay

    return () => {
      overlayRef.current = null
      map.remove()
    }
  }, [webglAvailable])

  useEffect(() => {
    overlayRef.current?.setProps({ layers })
  }, [layers])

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

  return <div ref={mapContainerRef} className="h-full w-full" aria-label="Mumbai 3D digital twin map" />
}
