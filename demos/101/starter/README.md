# Minimal Three.js Lane Runner

Small browser-based runner game built with Three.js.

- **Tech:** HTML + ES modules + `three` (import map)
- **Runtime:** Browser only (no build step)
- **Server required:** Run via HTTP origin (not `file://`) because module imports use a CDN map

## Project structure

- `index.html` — page shell, HUD elements, and import map
- `script.js` — scene setup, runner controls, movement, collisions, camera, and animation loop
- `src/score.mjs` — score state helpers
- `tests/score.test.mjs` — unit tests for scoring helpers

## Getting started

From the repository root:

```bash
python3 -m http.server 8080
```

Then open:

```text
http://localhost:8080
```

Alternative:

```bash
npx http-server .
```

## Codex 101 facilitator setup

Use this repo for the Codex for Developers 101 live demos.

Before the session:

```bash
node --test tests/score.test.mjs
python3 -m http.server 8080
```

Then open:

```text
http://localhost:8080
```

Recommended demo flow:

1. Ask Codex to inspect the repo before editing.
2. Ask Codex to identify executable checks and run the baseline unit test.
3. Use Plan Mode to plan one bounded vertical slice: add pause/resume behavior.
4. Approve the plan, implement the slice, validate with tests and browser/manual checks, then run `/review`.

Participants do not need access to this repo during the session. Facilitators can show the workflow live and give participants the same prompt pattern to reuse in their own repos.

## Gameplay

Lane runner on three lanes (`left`, `center`, `right`) with endless obstacles.

Controls:

- `ArrowLeft` / `A` — move left
- `ArrowRight` / `D` — move right
- `Space` — jump (while grounded)
- `ArrowDown` / `S` — duck

You can collide with red obstacles and trigger game over.

## Score

- Score increases with traveled distance.
- Score module in `src/score.mjs` tracks:
  - `distanceTravelled`
  - current `value`
  - `bestValue` (highest completed run)
  - completion state (`isFinished`)

## Notes

- This project is intentionally minimal and runs entirely in the browser.
- There is no bundler/build pipeline.
- Assets are currently generated primitives (no external model files).
