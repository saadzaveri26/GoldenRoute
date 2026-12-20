# M5b Shape Brief: Navigation Banner, Camera Switcher & Realism Toggle

1. **Job & audience:** Mumbai ambulance dispatchers, crews, and Singularity 2.0 judges in Operate mode who need to track an active ambulance in 3D turn-by-turn view and switch seamlessly between citywide Overview, Follow, Free-fly, and Photorealistic 3D Tiles.
2. **Outcome & proof:** Users immediately see the next maneuver, street, distance, and advisory destination readiness without losing sight of the 3D hospital towers or flood zones, and can toggle Realism ON/OFF with automatic fallback.
3. **Selected direction:** Solid `#0f172a` control-room HUD panels with `#334155` borders, `#f59e0b` active mode/primary accents, large high-contrast maneuver typography, and tabular monospace for ETA/distance.
4. **Scope & boundaries:**
   - **Turn-by-Turn Banner:** Top-center solid card with maneuver icon, instruction, street, step distance, remaining distance, ETA range, and advisory destination hospital + readiness label (`aria-live="polite"`). Updates only when `next_step` changes.
   - **Mode Switcher & Realism Toggle:** Segmented control (`Overview`, `Follow`, `Free-fly`) + `Realism` toggle + `Re-centre` pill when dragged out of Follow.
   - **Anti-goals:** No floating text on raw tiles, no `"Go to"` imperative copy, no unlabelled third-party imagery.
5. **Constraints:** Keyboard accessible (`F`, `O`, `Space`, `Tab` focus rings), `prefers-reduced-motion` honored, <30fps guard in Realism mode.
