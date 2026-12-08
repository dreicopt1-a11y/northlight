# Northlight: The Final Passage — notes for Claude

A static web game (no build step): `index.html` loads plain scripts in a fixed order. Team course project; several
people edit this repository. README.md has the ownership table: read it before touching a file outside the task.

## Run and test

```sh
python -m http.server 8000 --bind 127.0.0.1      # then open http://127.0.0.1:8000/  (HTTP is required for the MP3s)
python tests/run.py            # suites covering the files changed since origin/main (1–4 min)
python tests/run.py --all      # everything, before a pull request (about 8 min)
python tests/run.py --list     # what each suite covers
```

- Run the tests after every change and report the real counts. Say plainly what was not verified (real screens, sound).
- `?start=<scene id>` starts at a scene (for example `?start=d23_brief`); `#en` / `#zh` sets the language.
- Opening `index.html` as a local file is not supported: audio does not load, and stored session logs were seen to go
  missing between page loads in headless tests (cause not established).

## How the pieces load

Order in `index.html` matters. Do not reorder it.

1. `content/pack.js`, then `content/*.js` and `*.zh.js`: fill the registries `VOYAGE_CONTENT` (English) and
   `VOYAGE_I18N.zh`. Every `.zh.js` mirrors its English file by id.
2. `src/art/art.js`, then `src/core/engine.js`: scenes, dialogue, hotspots, guidance, settings, the event log (`Voyage`).
3. Feature scripts extend the engine through `Voyage.registerAction` and `Voyage.onEvent`: `sfx`, `cards`, the board
   (`chart.text.js`, `chart.hold2.js`, `chart.weather.js`, `chart.trace.js`, then `chart.js`), `morale`, `galley`,
   `hud`, `map`, `coach`, audio, `telemetry`.

The four `chart.*.js` parts register factories on `window.VoyageChartParts`; `chart.js` calls each once and passes in
what it needs. A part must load before `chart.js`.

`src/gameplay/campaign-state.js` (after `morale.js`) is the Canonical Campaign State (schema 6: 4 = Phase 4.2, 5 = shared
photography, 6 = day work owned by its route; a schema 3, 4 or 5 record is migrated on load by `migrate()`, 3 → 4 → 5 → 6).
Each operational task (`OPS_DEFS`) names its route; a day opens only the committed route's tasks. `route_state` holds the
committed route's own record (Sherrard Sound: the Gull Cut passage, scenario fixture, local radio receipts; section 11),
numbers and ids only, each step one ledger entry; player-facing words stay in the route's content. Sherrard Sound's day
work (section 12): route Cores in `CORE_DEFS` with a `route` (DECK_TIDY, FRESHWATER_PLAN), route Daily Tasks
(`ROUTE_DAILY`), operational candidates opened only through the day's frozen `daylog[day].board`. While Day 23 is played,
Day 23 state in `chart.js` is the authority and the module only reads it (`VoyageCampaign.snapshotNow()`). When a Day 24
scene is entered after Day 23 has ended with a committed route, it is handed off ONCE into a state kept privately in the
module (`handoffToDay24()`); from then on that state is the cross-day authority. Read it through `active()` (copy, with the
hidden world) or `playerView()` (copy, no hidden world). Never put it in `Voyage.persistent`, storage or the log.
Incidents and Recovery (`shared.incidents`, `registerIncident`, `recoveryEligibility`, `recoveryPersonnel`,
`applyRecovery`) are pure functions on a state passed in: they return a new state and are not wired to any scene. An
Incident's effect is an integer <= 0 (0 is a real Incident with no morale loss). The production Incident registry is
empty; `TEST_ONLY_*` story ids exist only in the tests.
Crew Morale has one authority at a time: `Voyage.persistent.crew_morale` until the handoff, the Campaign State after it.
`VoyageMorale` (value, band, snapshot, the top bar) and the Voyage panel read whichever it is; after the handoff
`VoyageMorale.apply()` is refused and nothing writes `persistent.crew_morale`. The stored state changes only through a
transaction in `campaign-state.js` (section 8): never add a setter, a callback or a way to pass in a state or
definitions. Every transaction appends one entry to the state's append-only `ledger` (`handoff:24`, `incident:<id>`,
`d24:dispatch:morning`; section 9) and may change only the fields its own scope (`SCOPES`) lists; a repeat answers
`ALREADY_APPLIED`. The live commands are `commitIncident()` (production registry only) and `commitDispatch(opportunity,
plan)` (Phase 4.2: the opportunities per day are held by the module, the whole plan is revalidated by `VoyageTasks` with
the production definitions, and only today's entries of the people in the plan change), `commitSettlement('afternoon')`
and `commitAdvance()` (one each per day; they take no state and no result), and the day's fixed moments
`commitWatch(<context name>)` (Day 24, 10:30), `commitNoon('KEEP' | 'REASSIGN')` (Day 24, 12:00) and
`commitRadio({ first, second } | null)` (Day 25, 11:30), `commitBriefing(<name>)` (Day 24, 07:45: files Jonas's watch
record `EV_D24_JONAS_D24` and closes the Day 23 06:30 appointment `commit_radio` as MISSED if the voyage has one; KEPT
would need an approved received report, DEC-05) and `commitStageHandover()` (Day 24, 14:00 after a noon REASSIGN: signs
the sea-chest filter stage; the settlement then only lists it); there is no live Recovery command
until a task system can confirm one. Days 24–25 (section 10): `ops` holds the approved operational tasks (O24-ETA,
D24-SWELL, O25-RECV), `daylog[day]` the day's entry snapshot, confirmed dispatch and settled results. Day 25 is the last
playable day. DEC-02 (arrival windows) and DEC-05 (Northern Star's Day 24 report) are NOT approved: a finished
reconciliation records `window: null`, and nothing may show an arrival window or that report. A world event and what the crew saw of it are two things: the Day 24 10:30 crate shift is written to `world.events`
only (never to knowledge, the day log, a ledger id, a result or the log), and a report exists only as a filed record
(`EV_D24_SAM_CARGO_NOTE`, `EV_D25_H2_DELAYED_OBSERVATION`) that never names the event. Both need Sam's Day 23 chalk
reference (`knowledge.hold2.reference`, filed by `chart.js` `h2Reference` only after an inspection he carried out); a
state without it gets none and no event. Reserve alone never puts anyone anywhere: Sam passes the Hold 2 companionway
only if the Captain asked for it with the 09:00 plan (`ARRANGEMENTS.SAM_RESERVE_PASSAGE`, off by default, kept in the
dispatch record; no assignment, no credit, no morale, no allowance). Shared photography (schema 5): ONE inventory, `shared.photography` (10 sheets, never replenished), changed only by
`commitPhoto(<opportunity id>)` (ledger `photo:<id>`; one opportunity, one photograph, one sheet, once a voyage; no
assignment, no morale). Opportunities are content (`photos: { <id>: { day, route } }` in the owning route's file);
route files never touch the inventory; the shared days declare theirs in `content/day23.js` (`route: null`). The supply
starts on Day 23: before the handoff the same inventory is Day 23's, in `Voyage.persistent.photography` (written only by
a capture; absent = ten sheets), and the handoff copies it ONCE (photographs keep their `photo:<id>` ledger id; an
unreadable record refuses the handoff, it is never refilled). `VoyageCampaign.photography()` / `photoOfferNow(id)` /
`commitPhoto(id)` answer for whichever holds it. The old six-film setting is gone (`sam_film_remaining` no longer
exists; the baseline file still records it and `tests/_helpers.py recorded()` reads the recorded side without it).
No picture or prop may show a film count: the count is the inventory's (`{{sharedFilmRemaining}}`). The wall is in the Day 23 Mess as well
(`d23_wall`). A print shows a picture when its opportunity declares `art: '<image path>'`; a route's evidence card faces
are listed by its art file in `VOYAGE_ROUTE_CARD_ART` (`{ src, w, h, previewBox, evidence: [ids] }`, read by `cards.js`;
the shared `ARTMAP` wins). An entry with `report: { task, outcome, stages?, performers? }` instead is the illustration of
the work report that matches every term (Journal record page only; never an evidence card). Asset requirements: `docs/asset-handoff.md`. Changes are announced by the window event `voyage:campaign`
(`{ type, day, morale_changed }` only). `isolatedController()` is the test seam and cannot reach the live state.
`src/gameplay/task-lifecycle.js` (after `campaign-state.js`; `VoyageTasks`) is the shared, route-independent planning
layer for Day 24 onward: what work a Campaign State offers on its day (open Cores with their unfinished stages), who may
take it (approved requirements, one primary assignment a day, capacity per day, `needs_one_of`, specialist stages), and
whether a plan is legal. It is pure: it dispatches, settles and stores nothing, and it never reads the route. The
operational tasks a state carries in `ops` are offered on their days; `DAY_TASK_DEFS` stays empty (it is the seam for
`TEST_ONLY_*` definitions in the tests). `lockState()` is Day 25's Mandatory Assignment Enforcement (FREE /
LOCKED_SINGLE / LOCKED_DUAL_CHOOSE), enforced inside `validatePlan`, so no dispatch can go round it; it forces the
assignment only, never a result.
`src/gameplay/dayflow.js` (after `task-lifecycle.js`) connects scenes to all this and holds no state: the named
selectors behind `if: 'state:<name>'` (a fixed table over the player's view; the list is in its header), the shared
Today's Work board and result page (`#db`, the Day 23 board's classes), and the actions `dayBoard`, `daySettle`,
`dayReport`, `dayAdvance`, `dayWatch`, `dayNoon`, `dayRadio`, `dayBriefing`, `dayHandover`, `dayCard`, `dayPhoto` (the player's confirmed capture) and
`dayWall` (the Mess photo wall: photographs actually taken); for Sherrard Sound (Schema 6) `dayGull` (one passage step),
`dayLocalRadio`, `dayWater`, `dayHandoff26`, `dayScenario` (the QA fixture `?scenario=`) and the selectors `gull…`,
`transited`, `cape` (the Cape is physically in view) apart from `capephoto` (the Day 24 dusk photo opportunity only),
`deck`, `deckacc`, `water…`, `lradio.<id>`, `board.<task>`, `stageday`. Texts a route supplies by ending
(`_jr_<key>`, `_photo_<id>`, `_val_<key>`) are taken from the committed route's own prompts, never the other route's. `{{sharedFilmRemaining}}` in a line or option text is the
live film count (`Voyage.values`); `{{dayResultsFrom}}` / `{{dayResultsTo}}` are the first and last result times of the
current day (a title's text is filled too), and the results page moves the HUD clock to the latest result when that is
later than the scene's own time. A scene passes the ids of its own texts (content
`prompts`, `notes`); rules never live in a scene, and no selector can see the hidden world (a scene can ask whether
Sam's report is filed, never whether the crate moved). A dialogue option may carry `do` (its own actions, run when it
is picked): that is how a choice commits its answer, so a list run again after a reload asks nothing twice.
It also gives the Journal its records for the days after the handoff (`window.VoyageJournalExt`, drawn by `chart.js`
with the Journal's own parts): built from the player's view only, texts from the route's prompts ending in
`_jr_<key>` and its notes that name an `evidence` id; whether a filed record was opened is the flag `opened_<id>`.
After the handoff the Journal's "Today's Work" tab is `VoyageJournalExt.work()`: the current day of the Campaign State,
read-only (no control in it: it can never open or repeat a dispatch); Day 23's own page is only for Day 23.
Its header holds the approved rules: HOLD2 and SEA_CHEST are three-day Cores
(C23-H2 is resolved only by Marek's tool securing; mandatory day = first day + 2), MF_RADIO and WX_LOG are Daily Tasks,
and the facilitator-only "nothing loose" world is a legacy outcome kept out of the Core lifecycle.

Finding things: `content/day23.js` and `src/core/engine.js` list their sections at the top; search for the banner text
(`SCENE · 14:00`, `DIALOGUE · 17:45`, `SETTLEMENT · 14:00`, `── Hotspots`).

## Route files

Everything that happens only on Outer Pelagic or only on Sherrard Sound lives in that route's own files
(`content/route-outer.js` + `.zh.js`, `src/art/route-outer.art.js`, `src/audio/route-outer.recordings.js`; the same with
`route-inner`), loaded after the shared content / `art.js` / `recordings.js`. Route work goes on a branch named
`route-outer/…` or `route-inner/…`; there `tests/route_boundaries.py` fails if any other file changed. Never put route
story, scenery or recordings into a shared file, and never make one route's file mention the other route. If a route
needs something the engine or the rules cannot do, that is shared work on its own branch: say so instead of working
around it in a route file. A route may have a FROZEN comparison base (`ROUTE_BASE` in `tests/route_boundaries.py`, a full
commit id of an unmerged shared branch, set in its own pin commit). None is set now: the Sherrard Sound V1.4 base was removed
when `feature/inner-route-state` was merged (2026-12-08); every route branch is compared with origin/main again.
`content/route-outer.js` and `.zh.js` are GENERATED from the V3.3 string catalogue (lines carry `src: '<string id>'`):
do not reword a catalogue line by hand (generator and templates: `tools/route-outer/`, whose README lists the wording that
is NOT from the catalogue; the catalogue itself is not in the repository). Outer Pelagic is playable from `d24_outer` to
the Captain's log at the end of Day 25 (the last playable day);
Sherrard Sound (inner V1.4) is playable from `d24_inner` to the Captain's log of Day 25 the same way: `content/route-inner.js`
and `.zh.js` are GENERATED from the V1.4 string table (`src: 'NL_SS_…'`; reused V3.3 lines as corrected in the Outer
files; generator, sources and the status of every V1.4 parameter: `tools/route-inner/README.md`); the header lists what is
not played, placeholder wording and art.
`d24_outer` / `d24_inner` enter the day only if `state:playable` (a real handoff, no legacy-excluded Core); otherwise
they show the preview end card. `tests/inner_route_play.py` plays the inner route end to end.

## Do not change without an explicit request

- **Settlement**: `resolveMid` / `resolveEnd` in `content/day23.js`, assignment eligibility, the reassignment rule
  (below), morale events, hidden world generation. `tests/day23_settlement` compares nine plans with a recorded baseline; update
  the baseline only when the change is intended, and say so.
- **Evidence and log texts**: what a record says is what the crew actually observed. Do not add facts, sharpen a
  finding, or let a card, label or picture state more than the record does.
- **Ids**: scene, task, evidence and dialogue ids; voice clip ids.
- **Event log**: event names and fields are used in playtest analysis. Add new events or fields; never rename or remove.
- **Hidden state**: nothing shown to the player may reveal the hidden world or a result not yet reported.

## Standing design decisions

- Reassignment is the answer to an approved event, never a resource (amendment 12-01): no allowance per voyage, day or
  across days. The approved events are Day 23 14:10 (`chart.js`) and Day 24 noon, branch 1B (`noonOptions` in
  `campaign-state.js`); each is answered and committed once and limits no other. Day 25 has none. Do not add an
  opportunity, a counter, or text about an only / remaining / used-up reassignment. `shared.reassignment`,
  `persistent.reassignment_used` and the log field `reassignment_quota_used` are kept as records (older saves,
  playtest analysis): nothing may read them to decide anything. `VoyageTasks.checkReassignment` answers `ok`
  (operationally legal) and `permitted` (offered by an open event) separately. `tests/reassignment_events.py`.

- No extra mandatory clicks, as little interruption as possible. Spoken opening lines are subtitles that play by
  themselves and can be skipped line by line; the evidence reveal files itself.
- Time passing is shown by a passing title (`title: { pass: true }`): the large lettering over the scene, no dark cover,
  no input, nothing waits (or a short `wait` before a full-page board). Chapter openings keep the covering title.
- Guidance appears when it is first useful, never during spoken lines or a card reveal. Dimming only where a single
  thing must be done.
- English and Simplified Chinese stay in step. A change to one is a change to both.
- A voiced line whose wording changes no longer matches its recording: comment out its `voice:` id until a new take
  exists (the line is then silent), and list the clip for re-recording. Exception decided 11-20: NL-CLAIRE-006, NL-SAM-007
  and NL-MAREK-013 keep playing their old take over the new wording until the new recordings arrive.
- Desktop is the main target. The opening and the Journal were also made usable on phones; the tests do not cover
  phone layouts, so check by eye before changing them.

## Things that are easy to get wrong

- Crew hotspots are buttons inside `#actors` (they follow the animated figures); object hotspots are in `#hotspots`.
  Both sit in `#scene-motion`, which also carries `has-spot`, `is-gazing` and the other motion classes.
- The evidence reveal is a native `<dialog id="evidence-reveal">` shown with `showModal()`; while it is open the page
  behind it is inert and global key handlers must not act.
- Board and Journal text: English in `src/gameplay/chart.text.js`, a day's own `ui` block in `content/` wins over it,
  Chinese under the same keys in `content/*.zh.js`.
- `prefers-reduced-motion` shortens the engine's own waits (`D()` in engine.js); the tests use it to run faster.
- The board ignores clicks for about half a second after it opens.

## Working in this repository

- Work on a branch; never commit to `main`. One purpose per branch.
- Where a request conflicts with something a teammate built or an earlier decision, name the conflict and let the
  person decide; do not pick a side silently.
- Uncommitted work from an interrupted session may be in the tree: check `git status` first and sort finished from
  half-finished before starting.
