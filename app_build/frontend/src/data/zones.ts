export interface FloodZoneGeo {
  zone_id: string
  name: string
  polygon: [number, number][]
}

export interface TrafficCorridorGeo {
  corridor_id: string
  name: string
  polygon: [number, number][]
}

export const MUMBAI_FLOOD_ZONES: FloodZoneGeo[] = [
  {
    zone_id: 'hindmata',
    name: 'Hindmata / Dadar TT',
    polygon: [
      [72.842, 19.0055],
      [72.8515, 19.0055],
      [72.8515, 19.0145],
      [72.842, 19.0145],
    ],
  },
  {
    zone_id: 'kurla_lbs',
    name: 'Kurla / LBS Marg',
    polygon: [
      [72.874, 19.066],
      [72.888, 19.066],
      [72.888, 19.079],
      [72.874, 19.079],
    ],
  },
  {
    zone_id: 'sion',
    name: 'Sion Circle / Gandhi Market',
    polygon: [
      [72.857, 19.034],
      [72.868, 19.034],
      [72.868, 19.0445],
      [72.857, 19.0445],
    ],
  },
  {
    zone_id: 'milan_subway',
    name: 'Milan Subway / Santacruz',
    polygon: [
      [72.838, 19.086],
      [72.847, 19.086],
      [72.847, 19.094],
      [72.838, 19.094],
    ],
  },
  {
    zone_id: 'andheri_subway',
    name: 'Andheri Subway',
    polygon: [
      [72.843, 19.114],
      [72.8525, 19.114],
      [72.8525, 19.123],
      [72.843, 19.123],
    ],
  },
]

export const MUMBAI_TRAFFIC_CORRIDORS: TrafficCorridorGeo[] = [
  {
    corridor_id: 'weh',
    name: 'Western Express Highway',
    polygon: [
      [72.835, 19.04],
      [72.865, 19.04],
      [72.865, 19.22],
      [72.835, 19.22],
    ],
  },
  {
    corridor_id: 'eeh',
    name: 'Eastern Express Highway',
    polygon: [
      [72.858, 19.02],
      [72.95, 19.02],
      [72.95, 19.18],
      [72.858, 19.18],
    ],
  },
  {
    corridor_id: 'lbs_marg',
    name: 'LBS Marg',
    polygon: [
      [72.87, 19.06],
      [72.945, 19.06],
      [72.945, 19.17],
      [72.87, 19.17],
    ],
  },
]
