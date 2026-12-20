# Spike: Google Photorealistic 3D Tiles in deck.gl (`Tile3DLayer`)

## Decision
Render **deck.gl standalone** (using `@deck.gl/core` `Deck` with `Tile3DLayer` from `@deck.gl/geo-layers` and `Tiles3DLoader` from `@loaders.gl/3d-tiles`) when **Realism Mode** is ON, and **MapLibre GL JS + `MapboxOverlay`** when **Standard 3D Mode** is active.

## Why
1. **Coordinate & Elevation Alignment:** Google Photorealistic 3D Tiles are geocentric/ECEF 3D meshes with real-world terrain and building heights (above the WGS84 ellipsoid). In MapLibre `MapboxOverlay`, MapLibre's flat Mercator ground plane (`z = 0`) can conflict with 3D tile terrain elevation and depth buffers. Standalone `Deck` with `Tile3DLayer` (`operation: 'terrain+draw'` or explicit ground elevation offset) keeps hospital `ColumnLayer` towers, `PathLayer` ambulance routes, and `PolygonLayer` flood zones aligned without clipping under MapLibre's canvas.
2. **Clean Fallback & Zero Tile Caching:** Toggling Realism OFF (or falling back automatically on missing key, HTTP/quota error, offline state, or `<30 fps` for 3 s) immediately unmounts the `Tile3DLayer` and restores the offline-capable MapLibre + extruded OSM buildings scene without leaking WebGL contexts.
3. **Height Alignment Strategy:** Mumbai coastal elevation ranges ~5–25 m above sea level (and geoid-to-ellipsoid offset in Mumbai is ~-68 m, though `Tile3DLayer` with `operation: 'terrain+draw'` drapes/aligns vector layers onto the 3D tileset surface; for `ColumnLayer` towers we apply a `+18 m` base elevation offset and `depthTest: true` so towers rise cleanly above surrounding roofs).
4. **Attribution:** `onTraversalComplete` reads tile `copyright` strings from the loaded tileset and renders them alongside the required Google attribution in the bottom legend whenever Realism Mode is active.
