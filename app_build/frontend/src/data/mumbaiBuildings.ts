export interface ExtrudedBuilding {
  id: string
  height_m: number
  polygon: [number, number][]
}

function block(
  id: string,
  lon: number,
  lat: number,
  wDeg: number,
  hDeg: number,
  height_m: number,
): ExtrudedBuilding {
  return {
    id,
    height_m,
    polygon: [
      [lon, lat],
      [lon + wDeg, lat],
      [lon + wDeg, lat + hDeg],
      [lon, lat + hDeg],
    ],
  }
}

// Calm, low-contrast open-data Mumbai urban massing blocks around Parel, Dadar, Mahim,
// Bandra, Sion, and South Mumbai so Standard 3D Mode works offline at 60 fps.
export const MUMBAI_STANDARD_BUILDINGS: ExtrudedBuilding[] = [
  // Parel / Lower Parel high-rises
  block('parel-1', 72.836, 19.001, 0.0018, 0.0014, 95),
  block('parel-2', 72.839, 19.004, 0.0016, 0.0013, 72),
  block('parel-3', 72.844, 19.001, 0.0015, 0.0012, 48),
  block('parel-4', 72.834, 18.996, 0.0020, 0.0015, 110),
  block('parel-5', 72.846, 19.008, 0.0014, 0.0012, 36),
  // Dadar / Hindmata
  block('dadar-1', 72.848, 19.015, 0.0015, 0.0012, 42),
  block('dadar-2', 72.853, 19.018, 0.0016, 0.0014, 54),
  block('dadar-3', 72.841, 19.020, 0.0015, 0.0011, 38),
  block('dadar-4', 72.857, 19.013, 0.0014, 0.0012, 32),
  // Mahim / Shivaji Park
  block('mahim-1', 72.837, 19.031, 0.0014, 0.0012, 44),
  block('mahim-2', 72.841, 19.036, 0.0015, 0.0013, 50),
  block('mahim-3', 72.835, 19.040, 0.0013, 0.0011, 34),
  // Bandra / BKC
  block('bandra-1', 72.826, 19.052, 0.0015, 0.0013, 58),
  block('bandra-2', 72.831, 19.056, 0.0014, 0.0012, 46),
  block('bkc-1', 72.864, 19.064, 0.0020, 0.0016, 85),
  block('bkc-2', 72.868, 19.067, 0.0018, 0.0015, 76),
  // Sion / Kurla
  block('sion-1', 72.861, 19.038, 0.0016, 0.0013, 38),
  block('kurla-1', 72.878, 19.070, 0.0018, 0.0014, 42),
  // Byculla / Mumbai Central / South Mumbai
  block('byculla-1', 72.831, 18.965, 0.0017, 0.0014, 64),
  block('mc-1', 72.821, 18.972, 0.0016, 0.0013, 88),
  block('fort-1', 72.835, 18.936, 0.0018, 0.0014, 52),
  block('nariman-1', 72.824, 18.928, 0.0019, 0.0015, 96),
  // Andheri / Vile Parle
  block('parle-1', 72.842, 19.097, 0.0015, 0.0012, 40),
  block('andheri-1', 72.827, 19.129, 0.0018, 0.0014, 70),
]
