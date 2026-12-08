# Stage 5 · consolidated desktop acceptance (2026-11-30)

Two kinds of evidence, kept apart.

## A · Automated, headless (what was actually run)

A headless Chromium at desktop sizes. Nobody looked at a screen and nobody heard a speaker.

| Item | Where it is checked | Notes |
|---|---|---|
| Fresh ordinary voyage | `stage5_desktop` | default address, real timings (no reduced motion), randomly generated world, Prologue → Day 25 evening |
| Day 23 → 24 → 25 Outer Pelagic | `stage5_desktop`, `day24_loop`, `day24_dynamic` | |
| Observed and unobserved cargo shift | `day24_dynamic` | report filed at 10:30; nobody there; delayed discovery on Day 25 |
| Noon reassignment | `day24_dynamic`, `day24_loop` | KEEP and REASSIGN |
| Mandatory assignment (Day 25) | `day24_loop`, `day24_dynamic`, `campaign_tasks` | LOCKED_SINGLE, LOCKED_DUAL_CHOOSE |
| Station negotiation and commitments | `day24_dynamic` | 11:30 radio window; no arrival window is shown (DEC-02) |
| Current-day Journal | `journal_today` | ledger checked on its own |
| Shared photography and wall | `photography`, `photography_day23` | Day 23 wall before the handoff, the same after |
| Save, Continue, New Game | `save_load_ui`, `save_load_storage`, `save_load_state`, `save_load_mrf`, `save_load_settlement` | saving is asked for with `?save=1`; `DEFAULT_ON` is false |
| Schema 3 → 4 → 5 | `day24_loop`, `campaign_dispatch`, `photography`, `save_load_storage` | |
| Formal-playtest isolation | `save_load_ui`, `save_load_telemetry`, `telemetry` | |
| Multi-tab | `stage5_desktop` B (two real tabs, a real `storage` event), `save_load_ui` | |
| Visibility | `save_load_telemetry` (events dispatched by the test) | **a really hidden tab could not be produced here**: with a second tab in front the first still reported `visible` |
| Audio playback, scene transitions | `stage5_desktop`, `audio`, `voice` | Web Audio context running, clock advancing, 45 recordings decoded, 53 sources started, no decode failure. Not heard. |
| Desktop layout | `stage5_desktop` | 20 screens × 1440×900, 1920×1080, 1366×768; and one scene swept over 820 window sizes |
| Performance | `stage5_desktop` | load ≈ 0.4–0.7 s from a local server (12 MB, 100 files); frame interval median 16.7 ms on 7 screens; one long task (≈ 0.43 s) in the whole voyage; JS heap ≈ 10 MB. Software rendering: not a measure of a real GPU. |

Numbers of the run: `tests/.out/stage5_desktop/metrics.json`.

### Found and corrected in Stage 5

- **Page 4–12 px taller than the window** on wide windows 950–1110 px high (a 1920×1080 screen in full screen,
  1680×1050): the top bar grows with the frame and was not allowed for. The page scrolled by that much. Corrected in
  `styles/ui-shell.css` (`--fw`); 820 window sizes from 1280×640 to 2560×1450 then show no overflow; 1440×900 and
  smaller are unchanged to the pixel.

### Could not be checked here

- The web fonts (Google Fonts): this environment has no outside network, so the page ran with fallback fonts. Text
  fit with the real fonts is unverified.
- A really hidden or minimised tab, a second browser window, a browser other than Chromium.
- Anything a person perceives: sound, timing, legibility, colour.

## B · Actual desktop, by the product owner — not done yet

Nothing below has been verified on a real screen, with the production fonts or by ear.

### Launch

```sh
cd Northlight && git checkout feature/phase-4-2-day24-day25 && python -m http.server 8000 --bind 127.0.0.1
```

| | Address |
|---|---|
| Normal game (no saving, as players get it today) | `http://127.0.0.1:8000/` |
| With Save, Continue and New Game | `http://127.0.0.1:8000/?save=1` |
| Chinese | add `#zh` (for example `http://127.0.0.1:8000/?save=1#zh`) |

Existing entry points that help (nothing was added for this review):

- `?start=<scene id>` starts at a scene: `?start=d23_bridge` is the Day 23 wheelhouse at 08:30 (no Prologue). A whole
  voyage begun this way was not run in the tests; the tested path starts at the Prologue.
- Settings (the gear) → Facilitator tools → Test mode: chapter start and the decision trace.
- Days 24–25 exist only after a real Day 23 with Outer Pelagic chosen (`?start=d24_outer` shows the preview card, by
  design). The quick way back in: play once with `?save=1`; afterwards **Continue** returns to the last marker
  (Day 24 opening, the 09:00 board, noon, Day 25 opening, …). Chrome or Edge.

### Checklist (about 15 minutes)

1. Window maximised and in full screen (F11): no page scrollbar; the top bar and the scene fit.
2. Fonts: headings in Alegreya, body in Atkinson Hyperlegible; Chinese readable; no clipped label on the boards.
3. Sound on: engine and sea ambience, the voiced lines of the Prologue and Day 23, no clicks or overlap at scene changes.
4. Day 23: Sam on the foredeck → the camera topic; "The Morning Watch"; the Mess wall shows it.
5. Day 24 on Outer Pelagic: board, 10:30, noon, results, dusk; Journal → Today's Work shows Day 24; Records & Log →
   the passage review shows its picture, Sam's cargo note its card.
6. Day 25: the mandatory assignment, the 11:30 call, the Captain's log.
7. With `?save=1`: close the browser mid-day, Continue; then New Game. Open the same address in a second tab and
   continue there: the first tab says it is no longer saving.
8. Switch to another tab or minimise for a minute and come back: the game is where it was, sound resumes.
