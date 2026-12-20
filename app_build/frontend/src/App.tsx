import { useEffect, useRef } from 'react'
import maplibregl from 'maplibre-gl'

const MUMBAI_CENTER: [number, number] = [72.8777, 19.076]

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

export function App() {
  const mapContainerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!mapContainerRef.current) return

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: OSM_STYLE,
      center: MUMBAI_CENTER,
      zoom: 11.5,
      pitch: 45,
      bearing: 0,
    })

    map.addControl(new maplibregl.NavigationControl(), 'top-right')

    return () => {
      map.remove()
    }
  }, [])

  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <div ref={mapContainerRef} className="h-full w-full" aria-label="Mumbai map" />
    </main>
  )
}

export default App
