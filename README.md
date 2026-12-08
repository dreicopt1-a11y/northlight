# Northlight: The Final Passage

This repository contains the Northlight V2.3 prototype, updated to the November 17 revision. It runs as a static web project without a build step.

## Run locally

From the repository root, start a local server (Python 3):

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open [http://127.0.0.1:8000/](http://127.0.0.1:8000/). Serve the project over HTTP so the browser can load the MP3 recordings. Use the gear menu to switch between English and Simplified Chinese.

## Team ownership

| Area | Where to work | Coordinate with |
| --- | --- | --- |
| Narrative and localization | `content/prologue.js` for the opening and guided replay, `content/day23.js` for the main day, `content/galley.js` for galley content. Keep each matching `.zh.js` in sync. | Gameplay when changing scene, task, or evidence IDs. Audio when changing voice IDs. |
| Route stories (Day 24 onward) | Outer Pelagic: `content/route-outer.js` + `.zh.js`, `src/art/route-outer.art.js`, `src/audio/route-outer.recordings.js`, assets under `assets/audio/route-outer/` and `assets/images/route-outer/`. Sherrard Sound: the same with `route-inner`. See “Route files” below. | Gameplay when a route needs something the engine or the task rules do not offer yet. |
| Gameplay and engine | `src/core/engine.js` for scenes, dialogue, input, and common actions. `src/gameplay/` for assignments, the Captain’s Journal, evidence, morale, and the galley activity; for Days 24–25 the Campaign State (`campaign-state.js`), the planning rules (`task-lifecycle.js`) and the shared board and day flow (`dayflow.js`). The board is `chart.js`; its interface text (`chart.text.js`), Hold 2 schematic (`chart.hold2.js`), 17:45 weather picture (`chart.weather.js`) and facilitator Decision trace (`chart.trace.js`) are separate files that load before it. | Narrative for rules and scene transitions. UI for the board and Journal markup in `chart.js`. |
| UI and UX | `styles/` for layout and appearance, `src/ui/` for the HUD, Map, and guidance. `index.html` holds the shared page structure. | Gameplay for board and Journal interactions. Narrative for localized labels. |
| Art | `src/art/art.js` for SVG scenes, props, and characters. `assets/images/evidence/` for card images and `src/art/card-art.js` for their paths and dimensions. | Gameplay for the evidence-to-image mapping in `src/gameplay/cards.js`. |
| Audio | `assets/audio/` for music, ambience, sound effects, and voice clips grouped by character. `src/audio/recordings.js` maps clip IDs to paths. `src/audio/audio.js` and `sfx.js` handle playback and synthesized sound. | Narrative when adding or replacing a voiced line. Keep the clip ID in sync with the dialogue. |
| Playtest and analysis | `src/playtest/telemetry.js` for session records and local exports. | Gameplay before changing event names or fields used in playtest exports. |

## Tests

Browser tests live in `tests/`. They play the game in a headless browser and check what happened (Python 3 with Playwright: `pip install playwright`, then `playwright install chromium`).

```sh
python tests/run.py            # only the suites that cover the files you changed (compared with origin/main)
python tests/run.py --all      # everything, before a pull request (about 8 minutes)
python tests/run.py --list     # what each suite covers and which files trigger it
```

- `day23_settlement` plays nine crew plans and compares every report, status, flag, card and morale event with `tests/baseline/day23_settlement.json`. If a settlement change is intended, record a new baseline on purpose with `python tests/run.py day23_settlement --update-baseline` and say so in the pull request.
- Most suites run with reduced motion and close the evidence card quickly, which only shortens waits. `--slow` uses the real timings.
- Logs and screenshots are written to `tests/.out/` (not committed).

## Route files

Outer Pelagic and Sherrard Sound each have their own content, art and recordings files, so one route’s story can be written without touching the other route or any shared code.

- Work on a route in a branch named `route-outer/<topic>` or `route-inner/<topic>`. On such a branch `tests/route_boundaries.py` fails if any file outside that route’s own files has changed.
- IDs carry the route: scenes, dialogues and notes start with `outer_` / `inner_` (the two existing openings are `d24_outer` and `d24_inner`); recordings start with `NL-OUTER-` / `NL-INNER-` (or `amb_`, `sfx_`, `bgm_` + route).
- Scenery: `registerRouteView` draws what lies beyond the rail in the Day 24 sea view; `registerScene('outer_<name>', …)` adds a new scene of that route. A route file cannot replace a shared scene.
- Anything both routes need, or that needs a new engine feature, rule or test, is shared work and goes on its own branch.

## Shared files

- Keep stylesheet and script order in `index.html`. The content scripts populate a shared registry, the engine reads it, and feature scripts extend the engine.
- Keep asset paths relative to the project. Update the matching manifest when renaming or adding an image or recording.
- Changes to shared IDs, load order, or event fields affect multiple areas and benefit from review by the relevant team members.
