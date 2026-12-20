# Start Cycle

Run this at the start of every working session and for every new task. One task per cycle.

## Phase 0: first run only
Skip this phase if `progress.md` exists and has a milestone list.

1. Create `production_artifacts/tech_stack.md` from the stack in `agents.md`, with a line for each tool and why it was chosen.
2. Scaffold: `app_build/backend` (FastAPI) and `app_build/frontend` (Vite + React + TypeScript + Tailwind). Add `.env.example` and a `.gitignore` entry for `.env` and `.impeccable` runtime files.
3. Install Impeccable: `npx impeccable install` from the project root, accept the design hook, reload the IDE. Then run `/impeccable init`.
4. Create `progress.md` with this milestone list:
   - M1: data. Real hospital list (OSM / BMC) in `app_build/.data`, simulated bed and specialist feed to the documented schema, seeded generator
   - M2: readiness engine. Score, confidence band, expected time to care, primary and backup selection, tests
   - M3: routing. OSRM running locally, ETA with time-of-day and flood adjustment, cache
   - M4: live layer. WebSocket state stream, ambulance simulation
   - M5: 3D twin. Map, hospital towers, ambulance trails, flood zones
   - M6: scenario panel and compare mode (nearest vs readiness)
   - M7: pre-alert card, privacy fields, offline snapshot indicator
   - M8: demo mode with a scripted scenario, recorded runs for the numbers, polish
5. Commit the scaffold. Stop and report before starting M1.

## Phase 1: orient (every cycle)
1. Read `agents.md`, `production_artifacts/tech_stack.md`, `progress.md`.
2. Run the app or tests to confirm the current state is healthy. If it is broken, fixing that is the task.
3. Pick the first unchecked item in the current milestone. If the user named a task, do that instead.

## Phase 2: plan
Write the plan in at most five lines: what will change, which files, what "done" looks like, any assumption. Read the matching skill from `.agents/.skills/`. For UI work, also run `/impeccable shape <target>`.

## Phase 3: build
- Backend and engine work: follow `goldenroute-backend` and `goldenroute-readiness`. Write tests for the readiness maths before wiring it into the API.
- UI work: follow `goldenroute-twin-ui`, with `PRODUCT.md` and `DESIGN.md` as the design context.
- Keep the diff focused on the task. Do not refactor unrelated code.

## Phase 4: verify
1. Backend: run the tests and the type or lint check.
2. Frontend: run the build and the type check.
3. UI tasks: `npx impeccable detect app_build/frontend/src`, then `/impeccable critique <target>`, fix the top findings, then `/impeccable audit <target>`.
4. Check the rules in `agents.md` that the task touches: labelled sources, minimal patient fields, graceful degradation, advisory wording.
5. Confirm the app still starts with the documented commands.

## Phase 5: record
1. Update `progress.md`: tick finished items, add one line on what changed, list blockers and the next task.
2. Save any critique or audit reports to `production_artifacts/`.
3. Suggest a commit message in the form `M<n>: <what changed>`.

## Phase 6: report
Reply to the user in plain language, no more than about ten lines: what was done, how to see it, what is next, anything that needs their decision. Do not start the next task without being asked.
