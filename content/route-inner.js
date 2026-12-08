/* content/route-inner.js */
/*
 * Northlight — Sherrard Sound: everything that happens ONLY on this route (English).
 *
 * THIS ROUTE'S FILES (a change to this route stays inside them):
 *   content/route-inner.js        scenes, dialogues, notes, prompts, photos (this file)
 *   content/route-inner.zh.js     the same ids in Simplified Chinese
 *   src/art/route-inner.art.js    scenery of this route
 *   src/audio/route-inner.recordings.js   recordings of this route (files under assets/audio/route-inner/)
 * The other route (Outer Pelagic: route-outer) has the same four files. Shared story, rules and code are NOT edited from here:
 * tests/route_boundaries.py checks it, and on a branch named `route-inner/...` refuses any other changed file.
 *
 * IDS  Every scene, dialogue, note and prompt id in this file starts with `d24_inner` (the opening that existed before
 *      the split) or `inner_`. An id that also exists in another content file is an error (pack.js reports it).
 *
 * [Inner V1.4 · Sherrard Sound Days 24–25, playable] GENERATED from the Inner V1.4 handoff package (19 beats, SS-D24-00 …
 * SS-D25-08): the bilingual string table (NL_SS_… ids) and, for the lines it reuses, the V3.3 catalogue with the
 * approved corrections of 2026-11-24 (NL_D24_… / NL_D25_…; see tools/route-inner/README.md). Every catalogue line carries `src: '<string id>'`; its text is
 * the catalogue text with the corrections of 2026-11-24 (Wheelhouse as the place, “grey”, typographic quotation marks,
 * no stage directions or developer codes). Do not reword these lines here.
 *   STATE. This file keeps no state and sets no flag except `inner_sam_photo_talk_d24` (the talk with Sam at Cape Wren
 *   happened). A line that depends on the voyage carries `if: 'state:<name>'`, a read-only selector of the shared day flow
 *   (src/gameplay/dayflow.js lists them; the Sherrard Sound ones: route, gull, gullphase, gullcan.<ACTION>, gullmain,
 *   gullchange, gullwaited, transited, cape, capephoto, deck, deckacc, water, waterok.<MODE>, watermode, lradio.<ID>,
 *   board.<TASK>, handed26, stageday.<TASK>.<STAGE>). The passage, the local radio log, the freshwater confirmation and
 *   the Day 26 handoff are shared actions (dayGull, dayLocalRadio, dayWater, dayHandoff26); the rules are campaign-state.js
 *   §11–12. Live figures in a line (`{{…}}`) come from the state; their words are this file's `inner_val_…` prompts.
 *   FLOW (each scene's entry list begins with its checkpoint; the two settlements run just before theirs):
 *     d24_inner → inner_d24_dawn SS-D24-00 → inner_d24_handover SS-D24-02 → inner_d24_walk_bridge SS-D24-03 (Foredeck,
 *     Mess, Engine room; the chart table opens the board) → inner_d24_board SS-D24-04 → inner_d24_1400 SS-D24-05 →
 *     inner_d24_results SS-D24-06 → inner_d24_gull SS-D24-07 (Gull Cut: proceed / wait / review / hold) →
 *     inner_d24_summary SS-D24-08 → inner_d24_dusk (Cape Wren) or inner_d24_dusk_plain SS-D24-09 → inner_d24_night
 *     SS-D24-10 → inner_d25_morning SS-D25-01 (after a held night: the 07:30 review) → inner_d25_walk_bridge SS-D25-02 →
 *     inner_d25_board SS-D25-03 → inner_d25_1400 SS-D25-04 → inner_d25_results SS-D25-05 / 06 → inner_d25_evening_bridge
 *     SS-D25-07 → inner_d25_log SS-D25-08 (the Day 26 handoff record, then the end of this build).
 *   CAPE WREN. Two different things (decision 12-07): the Cape is SEEN wherever the ship actually is at W0 (`cape`,
 *     also on Day 25 after a recovered crossing), and the Day 24 dusk PHOTOGRAPH exists only on Day 24 at W0
 *     (`capephoto`). Nothing here grants it later or speaks of a Day 24 photograph that was not taken.
 *   NOT PLAYED, AND WHY
 *     SS-D24-01 (Northern Star 06:30) and the 13:15 coastal event of SS-D24-05: DEC-05 and COAST-01 are not approved.
 *     NL_D24_02_010 (“used our only reassignment”): amendment 12-01, reassignment is never a resource.
 *     Recovery (R1 / R2, NL_SS_D24_04_014 / 015, NL_SS_REC_…, NL_SS_D25_08_010): no Incident story is approved.
 *     NL_SS_D24_05_021 / 022, NL_SS_D25_04_006: with the approved stage times the inspection and the filter are done by 14:00.
 *     NL_D24_00_002 / 003 / 004 and NL_D24_03_001: the opening plays straight through.
 *   PLACEHOLDER WORDING TO REVIEW (not in the package): the result cards of the route's own tasks (inner_res_…), the
 *     record headings and texts (notes; the radio record quotes the runtime config's broadcasts), the record labels
 *     (inner_rec_…), the live-value phrasing (inner_val_…), photo captions for spots #1 and #2, the end card.
 *   STAND-INS / PLACEHOLDER ART: Foredeck = the route's sea view with the shared rail; Gull Cut = the paper schematic
 *     (inner_gull, no location marker); Cape Wren = a neutral lighthouse (inner_cape); Engine room = a plain
 *     silhouette (inner_engine). Night = the evening Wheelhouse. No route recordings exist.
 */
window.VOYAGE_CONTENT = {
  scenes: {
    /* ── Day 24 opening · Sherrard Sound (shown only if this route was committed). The handoff into the Campaign State
       happens on entering this scene; its checkpoint is the first Day 24 save. ───── */
    d24_inner: {
      period: 'present', day: 'Day 24', place: 'Sherrard Sound · inner passage', time: 'Morning',
      art: 'seaview', artState: { route: 'inner' },
      audio: { engine: 0.25, sea: 0.15, wind: 0.1 },
      actors: [], hotspots: [],
      onFirstEnter: [
        // [Save/Load stage 2] Checkpoint: the Day 24 handoff has happened (on entering this scene). Everything below is presentation.
        { checkpoint: 'd24_inner_open' },
        { title: { kicker: 'Day 24 · Morning', text: 'SHERRARD SOUND', ms: 2300, pass: true } },
        { linger: { id: 'd24_inner', caption: 'The coastline comes into view on either side as the Cormorant follows the inner passage.', auto: 3800, i18n: ['scenes', 'd24_inner', 'linger'] } },
        // [inner V1.4] The day is played only on a voyage that was really handed off (and is not the facilitator's legacy world).
        { chapterBegin: 'd24_inner', if: 'state:playable' },
        { goto: 'inner_d24_dawn', transition: 'fade', if: 'state:playable' },
        // Otherwise (a jump straight to this scene, a legacy world): the scenic preview and its honest end card, as before.
        { title: { persist: true, prompt: false, fade: true, kicker: 'End of playtest preview', text: 'DAY 24', sub: 'The day’s work and its outcomes are not part of this build.', i18n: ['scenes', 'd24_inner', 'end'] }, if: '!state:playable' }
      ]
    },

    /* ── SS-D24-00 · 06:15 · entering Sherrard Sound. The QA fixture of the passage (`?scenario=`) is taken here, before anything of the passage exists ── */
    inner_d24_dawn: {
      period: 'present',
      day: 'Day 24',
      place: 'Wheelhouse',
      time: '06:15 ST',
      art: 'wheelhouse',
      artState: { logOpen: false, mug: false, day23: true },
      audio: { engine: 1, sea: 0.3 },
      actors: [],
      hotspots: [],
      onFirstEnter: [
        { checkpoint: 'inner_d24_dawn' },
        { dayScenario: true },
        { dialogue: 'inner_d24_00_open' },
        { goto: 'inner_d24_handover', transition: 'fade' }
      ]
    },

    /* ── SS-D24-02 · 07:45 · handover and briefing. Jonas’s report is put on record once (EV_SS_D24_JONAS_WATCH); the Day 23 06:30 appointment, if any, closes as missed (DEC-05) ── */
    inner_d24_handover: {
      period: 'present',
      day: 'Day 24',
      place: 'Wheelhouse',
      time: '07:45 ST',
      art: 'wheelhouse',
      artState: { logOpen: false, mug: true, day23: true },
      audio: { engine: 1, sea: 0.4 },
      actors: [{ id: 'claire', x: 24, bottom: 0, h: 56 }, { id: 'jonas', x: 43, bottom: 0, h: 60, prop: 'mug' }, { id: 'sam', x: 62, bottom: 0, h: 60 }, { id: 'marek', x: 81, bottom: 0, h: 64, prop: 'thermos' }],
      hotspots: [],
      onFirstEnter: [
        { checkpoint: 'inner_d24_handover' },
        { dialogue: 'inner_d24_02_jonas' },
        { dayBriefing: 'INNER_D24_0745' },
        { dialogue: 'inner_d24_02_crew' },
        { goto: 'inner_d24_walk_bridge', transition: 'fade' }
      ]
    },

    /* ── SS-D24-03 · free look before work (optional, no assignment used); the chart table opens the board at any time ── */
    inner_d24_walk_bridge: {
      period: 'present',
      day: 'Day 24',
      place: 'Wheelhouse',
      time: '08:00 ST',
      art: 'wheelhouse',
      artState: { logOpen: false, mug: true, day23: true },
      audio: { engine: 1, sea: 0.4 },
      actors: [],
      hotspots: [
        { id: 'inner_board_d24', label: 'Open today’s assignment board (09:00)', kind: 'required', step: 1, rect: [230.5, 690, 291.5, 172], onClick: [{ goto: 'inner_d24_board', transition: 'fade' }] },
        { id: 'inner_door_deck', label: 'Door · out to the foredeck', kind: 'optional', rect: [1400, 220, 200, 700], onClick: [{ goto: 'inner_d24_walk_deck', transition: 'light' }] },
        { id: 'inner_stairs_mess', label: 'Stairs · down to the mess', kind: 'optional', rect: [1110, 792, 280, 208], onClick: [{ goto: 'inner_d24_walk_mess', transition: 'fade' }] },
        { id: 'inner_ladder_engine', label: 'Ladder · down to the engine room', kind: 'optional', rect: [760, 760, 260, 220], onClick: [{ goto: 'inner_d24_walk_engine', transition: 'fade' }] }
      ],
      onFirstEnter: [
        { checkpoint: 'inner_d24_walk' }
      ]
    },

    /* ── SS-D24-03 · Foredeck. STAND-IN: the route’s own sea view with the shared rail (no shore cabin or sketch picture yet) ── */
    inner_d24_walk_deck: {
      period: 'present',
      day: 'Day 24',
      place: 'Foredeck',
      time: '08:00 ST',
      art: 'seaview',
      artState: { route: 'inner' },
      audio: { engine: 0.2, sea: 0.2, wind: 0.2 },
      actors: [{ id: 'claire', x: 30, bottom: 6, h: 21 }, { id: 'sam', x: 66, bottom: 6, h: 21 }],
      back: { to: 'inner_d24_walk_bridge', label: 'Back to the wheelhouse', transition: 'fade' },
      hotspots: [
        { id: 'inner_sam_cabin', label: 'Sam & the shore cabin', kind: 'optional', actor: 'sam', rect: [-14, -4, 228, 408], onClick: [{ dialogue: 'inner_d24_03_cabin' }] },
        { id: 'inner_claire_sketchbook', label: 'Claire’s sketchbook', kind: 'optional', actor: 'claire', rect: [-14, -4, 228, 408], onClick: [{ dialogue: 'inner_d24_03_sketchbook' }] }
      ]
    },

    /* ── SS-D24-03 · Mess: the photo wall and the coffee corner ── */
    inner_d24_walk_mess: {
      period: 'present',
      day: 'Day 24',
      place: 'Mess',
      time: '08:00 ST',
      art: 'mess',
      artState: { light: 'morning', clock: '08:00', galley: true },
      audio: { engine: 0.3, sea: 0.1 },
      actors: [],
      back: { to: 'inner_d24_walk_bridge', label: 'Back up to the wheelhouse', transition: 'fade' },
      hotspots: [
        { id: 'inner_coffee_corner', label: 'Coffee corner', kind: 'optional', rect: [132, 282, 236, 206], onClick: [{ dialogue: 'inner_d24_03_coffee', mode: 'ambient' }] },
        { id: 'inner_wall_d24', label: 'Photo wall', kind: 'optional', rect: [1040, 250, 300, 230], onClick: [{ dayWall: { empty: 'inner_wall_empty' } }] }
      ]
    },

    /* ── SS-D24-03 · Engine room (Marek’s cassette). PLACEHOLDER art: a plain engine-room silhouette (route art file) ── */
    inner_d24_walk_engine: {
      period: 'present',
      day: 'Day 24',
      place: 'Engine room',
      time: '08:00 ST',
      art: 'inner_engine',
      audio: { engine: 1.2, sea: 0.05 },
      actors: [{ id: 'marek', x: 60, bottom: 0, h: 60, prop: 'thermos' }],
      back: { to: 'inner_d24_walk_bridge', label: 'Back up to the wheelhouse', transition: 'fade' },
      hotspots: [
        { id: 'inner_cassette', label: 'Marek’s cassette player', kind: 'optional', actor: 'marek', rect: [-14, -4, 228, 408], onClick: [{ dialogue: 'inner_d24_03_cassette' }] }
      ]
    },

    /* ── SS-D24-04 · 09:00 · the frozen day board (campaign-state.js §12): only what is really on it is shown. Confirming is the one decision here ── */
    inner_d24_board: {
      period: 'present',
      day: 'Day 24',
      place: 'Wheelhouse',
      time: '09:00 ST',
      art: 'wheelhouse',
      artState: { logOpen: true, mug: true, day23: true },
      audio: { engine: 1, sea: 0.4 },
      actors: [],
      hotspots: [],
      onFirstEnter: [
        { checkpoint: 'inner_d24_board' },
        { dialogue: 'inner_d24_04_open' },
        { dayBoard: { opportunity: 'morning', when: 'inner_d24_board_when', confirm: 'inner_board_confirm', cards: { HOLD2: [{ if: 'state:h2=NOT_INSPECTED', title: 'inner_card_h2_inspect_t', body: 'inner_card_h2_inspect_b' }, { title: 'inner_card_h2_secure_t', body: 'inner_card_h2_secure_b' }], SEA_CHEST: [{ if: 'state:sc1', title: 'inner_card_sc_t', body: 'inner_card_sc_half_b' }, { title: 'inner_card_sc_t', body: 'inner_card_sc_full_b' }], DECK_TIDY: [{ title: 'inner_card_deck24_t', body: 'inner_card_deck24_b' }], SHORELINE_VIS: [{ title: 'inner_card_shore_t', body: 'inner_card_shore_b' }], '24-O1': [{ title: 'inner_card_o24_1_t', body: 'inner_card_o24_1_b' }], '24-O2': [{ title: 'inner_card_o24_2_t', body: 'inner_card_o24_2_b' }], '24-O3': [{ title: 'inner_card_o24_3_t', body: 'inner_card_o24_3_b' }], '24-O4': [{ title: 'inner_card_o24_4_t', body: 'inner_card_o24_4_b' }] } } },
        { goto: 'inner_d24_1400', transition: 'fade' }
      ]
    },

    /* ── SS-D24-05 · 14:00 · the intercom: work in progress, nothing signed ── */
    inner_d24_1400: {
      period: 'present',
      day: 'Day 24',
      place: 'Wheelhouse',
      time: '14:00 ST',
      art: 'wheelhouse',
      artState: { logOpen: true, mug: true, day23: true },
      audio: { engine: 1, sea: 0.4 },
      actors: [],
      hotspots: [],
      onFirstEnter: [
        { checkpoint: 'inner_d24_dispatched' },
        { title: { text: '14:00 ST', size: 'small', ms: 1200, pass: true, sub: 'Intercom' } },
        { dialogue: 'inner_d24_05_progress' },
        { dialogue: 'inner_d24_05_other', if: ['!state:h2=TOOL_SECURED_RESOLVED', 'state:sc=OPEN', 'state:on.MAREK=HOLD2'] },
        { dialogue: 'inner_d24_05_other', if: ['!state:h2=TOOL_SECURED_RESOLVED', 'state:sc=OPEN', 'state:on.MAREK=SEA_CHEST'] },
        { goto: 'inner_d24_results', transition: 'fade' }
      ]
    },

    /* ── SS-D24-06 · the afternoon settlement runs once, before the checkpoint; a resume shows the results again and settles nothing ── */
    inner_d24_results: {
      period: 'present',
      day: 'Day 24',
      place: 'Wheelhouse',
      time: '15:45 ST',
      art: 'wheelhouse',
      artState: { logOpen: true, mug: true, day23: true },
      audio: { engine: 1, sea: 0.4 },
      actors: [{ id: 'claire', x: 24, bottom: 0, h: 56 }, { id: 'sam', x: 62, bottom: 0, h: 60 }, { id: 'marek', x: 81, bottom: 0, h: 64, prop: 'thermos' }],
      hotspots: [],
      onFirstEnter: [
        { daySettle: 'afternoon' },
        { checkpoint: 'inner_d24_settled' },
        { title: { text: '{{dayResultsTo}} ST', size: 'small', ms: 1200, pass: true, sub: 'Work results' } },
        { dialogue: 'inner_d24_06_results' },
        { dayReport: { when: 'inner_d24_results_when', go: 'inner_results_go', titles: { HOLD2: 'inner_card_h2_secure_t', SEA_CHEST: 'inner_card_sc_t', DECK_TIDY: 'inner_card_deck24_t', SHORELINE_VIS: 'inner_card_shore_t', '24-O1': 'inner_card_o24_1_t', '24-O2': 'inner_card_o24_2_t', '24-O3': 'inner_card_o24_3_t', '24-O4': 'inner_card_o24_4_t' }, cards: { 'HOLD2:RESOLVED': 'inner_res_h2_done', 'HOLD2:OPEN': 'inner_res_h2_open', 'SEA_CHEST:RESOLVED': 'inner_res_sc_done', 'SEA_CHEST:OPEN': 'inner_res_sc_stage1', 'DECK_TIDY:RESOLVED': 'inner_res_deck_done', 'DECK_TIDY:OPEN': 'inner_res_deck_open', 'SHORELINE_VIS:DONE': 'inner_res_shore_done', 'FRESHWATER_PLAN:OPEN': 'inner_res_water_open', 'COASTAL_RADIO:DONE': 'inner_res_radio_done', '24-O1:DONE': 'inner_res_op_done', '24-O2:DONE': 'inner_res_op_done', '24-O3:DONE': 'inner_res_op_done', '24-O4:DONE': 'inner_res_op_done', '25-O1:DONE': 'inner_res_op_done', '25-O2:DONE': 'inner_res_op_done', '25-O3:DONE': 'inner_res_op_done', '25-O4:DONE': 'inner_res_op_done' }, records: [{ evidence: 'EV_SS_D24_SHORELINE_LOG', note: 'inner_d24_shore_note', label: 'inner_rec_shore' }, { evidence: 'EV_SS_D24_JONAS_WATCH', note: 'inner_d24_jonas_note', label: 'inner_rec_jonas' }] } },
        { goto: 'inner_d24_gull', transition: 'fade' }
      ]
    },

    /* ── SS-D24-07 · Gull Cut, at the ship’s actual H0 arrival (16:20 baseline). Every step is one committed passage step; the HUD clock follows the passage. After a wait the same options come back (at most two waits); reviewing the sources changes nothing. ONWARD (X0 → W0, 45 min) follows a crossing. PLACEHOLDER art: the paper schematic H0 → E0 → X0 → W0 (no location marker yet) ── */
    inner_d24_gull: {
      period: 'present',
      day: 'Day 24',
      place: 'Gull Cut · H0',
      time: '16:20 ST',
      art: 'inner_gull',
      audio: { engine: 0.8, sea: 0.3, wind: 0.2 },
      actors: [{ id: 'claire', x: 72, bottom: 0, h: 56 }],
      hotspots: [],
      onFirstEnter: [
        { checkpoint: 'inner_d24_gull' },
        { dayGull: 'ARRIVE' },
        { title: { text: '{{gullClock}} ST', size: 'small', ms: 1200, pass: true, sub: 'Gull Cut' } },
        { dialogue: 'inner_d24_07_arrive' },
        { dialogue: 'inner_d24_07_status', if: 'state:gullphase=H0_REVIEW' },
        { dialogue: 'inner_d24_07_decide', if: 'state:gullphase=H0_REVIEW' },
        { dialogue: 'inner_d24_07_status', if: 'state:gullphase=H0_REVIEW' },
        { dialogue: 'inner_d24_07_decide', if: 'state:gullphase=H0_REVIEW' },
        { dialogue: 'inner_d24_07_status', if: 'state:gullphase=H0_REVIEW' },
        { dialogue: 'inner_d24_07_decide', if: 'state:gullphase=H0_REVIEW' },
        { dialogue: 'inner_d24_07_status', if: 'state:gullphase=H0_REVIEW' },
        { dialogue: 'inner_d24_07_decide', if: 'state:gullphase=H0_REVIEW' },
        { dialogue: 'inner_d24_07_status', if: 'state:gullphase=H0_REVIEW' },
        { dialogue: 'inner_d24_07_decide_last', if: 'state:gullphase=H0_REVIEW' },
        { dayGull: 'ONWARD', if: 'state:gullcan.ONWARD' },
        { goto: 'inner_d24_summary', transition: 'fade' }
      ]
    },

    /* ── SS-D24-08 · end of Day 24, at the passage’s own time (17:45 at the earliest) ── */
    inner_d24_summary: {
      period: 'present',
      day: 'Day 24',
      place: 'Wheelhouse',
      time: '17:45 ST',
      art: 'wheelhouse',
      artState: { logOpen: true, mug: false, day23: true, evening: true },
      audio: { engine: 1, sea: 0.4 },
      actors: [{ id: 'claire', x: 46, bottom: 0, h: 56 }],
      hotspots: [],
      onFirstEnter: [
        { checkpoint: 'inner_d24_summary' },
        { clock: '17:45', if: '!state:gull=W0_CAPE_VIEW' },
        { dialogue: 'inner_d24_08_summary' },
        { goto: 'inner_d24_dusk', transition: 'light', if: 'state:capephoto' },
        { goto: 'inner_d24_dusk_plain', transition: 'fade', if: '!state:capephoto' }
      ]
    },

    /* ── SS-D24-09 case 1 · Cape Wren in view at dusk (Day 24 at W0 only). PLACEHOLDER art: a neutral lighthouse on a rock slope (route art file) ── */
    inner_d24_dusk: {
      period: 'present',
      day: 'Day 24',
      place: 'Foredeck · Cape Wren',
      time: 'Dusk',
      art: 'inner_cape',
      audio: { engine: 0.2, sea: 0.2, wind: 0.2 },
      actors: [{ id: 'claire', x: 30, bottom: 6, h: 21 }, { id: 'sam', x: 66, bottom: 6, h: 21 }],
      back: { to: 'inner_d24_night', label: 'End Day, Hand Over to Night Watch', transition: 'fade' },
      hotspots: [
        { id: 'inner_spot_cape', label: 'Watch & Photograph Cape Wren Lighthouse', kind: 'optional', when: '!state:photo.inner_photo_ss_d24_cape_wren', rect: [560, 300, 520, 260], onClick: [{ dialogue: 'inner_d24_09_photo' }] },
        { id: 'inner_sam_camera', label: 'Talk with Sam (Holding the Camera)', kind: 'optional', actor: 'sam', rect: [-14, -4, 228, 408], onClick: [{ dialogue: 'inner_d24_09_sam' }, { set: { inner_sam_photo_talk_d24: true } }] },
        { id: 'inner_wall_dusk', label: 'Check the Photo Wall in the Mess', kind: 'optional', rect: [60, 640, 300, 200], onClick: [{ dayWall: { empty: 'inner_wall_empty' } }] }
      ],
      onFirstEnter: [
        { checkpoint: 'inner_d24_dusk' },
        { dialogue: 'inner_d24_09_cape' }
      ]
    },

    /* ── SS-D24-09 case 2 · no Cape Wren this evening (held at H0, or no view). STAND-IN: the route’s sea view ── */
    inner_d24_dusk_plain: {
      period: 'present',
      day: 'Day 24',
      place: 'Foredeck',
      time: 'Dusk',
      art: 'seaview',
      artState: { route: 'inner' },
      audio: { engine: 0.2, sea: 0.2, wind: 0.1 },
      actors: [],
      back: { to: 'inner_d24_night', label: 'End Day, Hand Over to Night Watch', transition: 'fade' },
      hotspots: [
        { id: 'inner_wall_dusk_plain', label: 'Check the Photo Wall in the Mess', kind: 'optional', rect: [60, 640, 300, 200], onClick: [{ dayWall: { empty: 'inner_wall_empty' } }] }
      ],
      onFirstEnter: [
        { checkpoint: 'inner_d24_dusk_plain' },
        { dialogue: 'inner_d24_09_plain' }
      ]
    },

    /* ── SS-D24-10 · Jonas takes the watch; the step into Day 25 is one transaction (refused while the passage decision is open) ── */
    inner_d24_night: {
      period: 'present',
      day: 'Day 24',
      place: 'Wheelhouse',
      time: 'Night',
      art: 'wheelhouse',
      artState: { logOpen: false, mug: false, day23: true, evening: true },
      audio: { engine: 1, sea: 0.3 },
      actors: [{ id: 'jonas', x: 43, bottom: 0, h: 60, prop: 'mug' }],
      hotspots: [],
      onFirstEnter: [
        { checkpoint: 'inner_d24_night' },
        { dialogue: 'inner_d24_10_jonas' },
        { dayAdvance: true },
        { goto: 'inner_d25_morning', transition: 'fade' }
      ]
    },

    /* ── SS-D25-01 · 07:30 · the watch has logged the 07:10 broadcast (where the ship really was); after a held night the passage is reviewed first (a recovered crossing: E0 07:40, X0 08:10, briefing 08:20). Then the briefing and Marek by the lock ── */
    inner_d25_morning: {
      period: 'present',
      day: 'Day 25',
      place: 'Wheelhouse',
      time: '07:30 ST',
      art: 'wheelhouse',
      artState: { logOpen: false, mug: true, day23: true },
      audio: { engine: 1, sea: 0.4 },
      actors: [{ id: 'claire', x: 24, bottom: 0, h: 56 }, { id: 'jonas', x: 43, bottom: 0, h: 60, prop: 'mug' }, { id: 'sam', x: 62, bottom: 0, h: 60 }, { id: 'marek', x: 81, bottom: 0, h: 64, prop: 'thermos' }],
      hotspots: [],
      onFirstEnter: [
        { checkpoint: 'inner_d25_open' },
        { title: { kicker: 'Sherrard Sound', text: 'DAY 25', sub: '07:30 ST', ms: 2000, pass: true } },
        { dayLocalRadio: { until: '07:30' } },
        { dayGull: 'REVIEW', if: 'state:gullcan.REVIEW' },
        { dialogue: 'inner_d25_01_open' },
        { dialogue: 'inner_d25_01_review', if: 'state:gullphase=H0_REVIEW' },
        { clock: '08:20', if: 'state:gull=X0_EXIT' },
        { dialogue: 'inner_d25_01_brief' },
        { goto: 'inner_d25_walk_bridge', transition: 'fade' }
      ]
    },

    /* ── SS-D25-02 · free look before work (optional) ── */
    inner_d25_walk_bridge: {
      period: 'present',
      day: 'Day 25',
      place: 'Wheelhouse',
      time: '08:30 ST',
      art: 'wheelhouse',
      artState: { logOpen: false, mug: true, day23: true },
      audio: { engine: 1, sea: 0.4 },
      actors: [],
      hotspots: [
        { id: 'inner_board_d25', label: 'Open Day 25 assignment board (09:00)', kind: 'required', step: 1, rect: [230.5, 690, 291.5, 172], onClick: [{ goto: 'inner_d25_board', transition: 'fade' }] },
        { id: 'inner_door_deck_d25', label: 'Door · out to the foredeck', kind: 'optional', rect: [1400, 220, 200, 700], onClick: [{ goto: 'inner_d25_walk_deck', transition: 'light' }] },
        { id: 'inner_stairs_mess_d25', label: 'Stairs · down to the mess', kind: 'optional', rect: [1110, 792, 280, 208], onClick: [{ goto: 'inner_d25_walk_mess', transition: 'fade' }] }
      ],
      onFirstEnter: [
        { checkpoint: 'inner_d25_walk' }
      ]
    },

    /* ── SS-D25-02 · Foredeck, photo spot #3. STAND-IN: the route’s sea view ── */
    inner_d25_walk_deck: {
      period: 'present',
      day: 'Day 25',
      place: 'Foredeck',
      time: '08:30 ST',
      art: 'seaview',
      artState: { route: 'inner' },
      audio: { engine: 0.2, sea: 0.2, wind: 0.1 },
      actors: [],
      back: { to: 'inner_d25_walk_bridge', label: 'Back to the wheelhouse', transition: 'fade' },
      hotspots: [
        { id: 'inner_spot_mist', label: 'Morning Channel Mist', kind: 'optional', when: '!state:photo.inner_photo_ss_d25_channel_mist', rect: [560, 300, 520, 260], onClick: [{ dialogue: 'inner_d25_02_mist' }] }
      ]
    },

    /* ── SS-D25-02 · Mess: the wall, the coffee corner, the old parts box (only while Marek is free) ── */
    inner_d25_walk_mess: {
      period: 'present',
      day: 'Day 25',
      place: 'Mess',
      time: '08:30 ST',
      art: 'mess',
      artState: { light: 'morning', clock: '08:30', galley: true },
      audio: { engine: 0.3, sea: 0.1 },
      actors: [{ id: 'sam', x: 62, bottom: 30, h: 38 }],
      back: { to: 'inner_d25_walk_bridge', label: 'Back up to the wheelhouse', transition: 'fade' },
      hotspots: [
        { id: 'inner_wall_d25', label: 'Photo wall', kind: 'optional', rect: [1040, 250, 300, 230], onClick: [{ dialogue: 'inner_d25_02_wall', if: 'state:photo.inner_photo_ss_d24_cape_wren' }, { dialogue: 'inner_d25_02_wall_plain', if: '!state:photo.inner_photo_ss_d24_cape_wren' }, { dayWall: { empty: 'inner_wall_empty' } }] },
        { id: 'inner_coffee_d25', label: 'Coffee corner', kind: 'optional', rect: [132, 282, 236, 206], onClick: [{ dialogue: 'inner_d25_02_coffee', mode: 'ambient' }] },
        { id: 'inner_parts_box', label: 'Old parts box', kind: 'optional', when: 'state:lock=FREE', rect: [420, 560, 220, 160], onClick: [{ dialogue: 'inner_d25_02_parts' }] }
      ]
    },

    /* ── SS-D25-03 · 09:00 · after a recovered crossing the ship reaches W0 at 08:55 first; then the frozen board with the shared Mandatory Assignment Enforcement ── */
    inner_d25_board: {
      period: 'present',
      day: 'Day 25',
      place: 'Wheelhouse',
      time: '09:00 ST',
      art: 'wheelhouse',
      artState: { logOpen: true, mug: true, day23: true },
      audio: { engine: 1, sea: 0.4 },
      actors: [],
      hotspots: [],
      onFirstEnter: [
        { checkpoint: 'inner_d25_board' },
        { dayGull: 'ONWARD', if: 'state:gullcan.ONWARD' },
        { dayBoard: { opportunity: 'morning', when: 'inner_d25_board_when', confirm: 'inner_board_confirm', lock: { single: 'inner_card_lock_single', dual: 'inner_card_lock_dual', choose: { HOLD2: 'inner_card_choose_h2', SEA_CHEST: 'inner_card_choose_sc' } }, cards: { HOLD2: [{ if: 'state:h2=NOT_INSPECTED', title: 'inner_card_h2_inspect_t', body: 'inner_card_h2_inspect_b' }, { title: 'inner_card_h2_secure_t', body: 'inner_card_h2_secure_b' }], SEA_CHEST: [{ if: 'state:sc1', title: 'inner_card_sc_t', body: 'inner_card_sc_half_b' }, { title: 'inner_card_sc_t', body: 'inner_card_sc_full_b' }], DECK_TIDY: [{ title: 'inner_card_deck25_t', body: 'inner_card_deck25_b' }], FRESHWATER_PLAN: [{ title: 'inner_card_water_t', body: 'inner_card_water_b' }], COASTAL_RADIO: [{ title: 'inner_card_radio_t', body: 'inner_card_radio_b' }], '25-O1': [{ title: 'inner_card_o25_1_t', body: 'inner_card_o25_1_b' }], '25-O2': [{ title: 'inner_card_o25_2_t', body: 'inner_card_o25_2_b' }], '25-O3': [{ title: 'inner_card_o25_3_t', body: 'inner_card_o25_3_b' }], '25-O4': [{ title: 'inner_card_o25_4_t', body: 'inner_card_o25_4_b' }] } } },
        { goto: 'inner_d25_1400', transition: 'fade' }
      ]
    },

    /* ── SS-D25-04 · 13:30 · work in progress; the watch has logged the 10:40 update if the ship could receive it ── */
    inner_d25_1400: {
      period: 'present',
      day: 'Day 25',
      place: 'Wheelhouse',
      time: '13:30 ST',
      art: 'wheelhouse',
      artState: { logOpen: true, mug: true, day23: true },
      audio: { engine: 1, sea: 0.4 },
      actors: [],
      hotspots: [],
      onFirstEnter: [
        { checkpoint: 'inner_d25_dispatched' },
        { dayLocalRadio: { until: '13:30' } },
        { title: { text: '13:30 ST', size: 'small', ms: 1200, pass: true, sub: 'Progress' } },
        { dialogue: 'inner_d25_04_progress' },
        { goto: 'inner_d25_results', transition: 'fade' }
      ]
    },

    /* ── SS-D25-05 / 06 · the settlement runs once, before the checkpoint; the freshwater plan is confirmed only by the player’s own choice (once) ── */
    inner_d25_results: {
      period: 'present',
      day: 'Day 25',
      place: 'Wheelhouse',
      time: '15:45 ST',
      art: 'wheelhouse',
      artState: { logOpen: true, mug: true, day23: true },
      audio: { engine: 1, sea: 0.4 },
      actors: [{ id: 'claire', x: 24, bottom: 0, h: 56 }, { id: 'marek', x: 81, bottom: 0, h: 64, prop: 'thermos' }],
      hotspots: [],
      onFirstEnter: [
        { daySettle: 'afternoon' },
        { checkpoint: 'inner_d25_settled' },
        { title: { text: '{{dayResultsTo}} ST', size: 'small', ms: 1200, pass: true, sub: 'Work results' } },
        { dialogue: 'inner_d25_05_results' },
        { dialogue: 'inner_d25_05_water', if: ['state:did.FRESHWATER_PLAN.GATHER_AND_VERIFY', 'state:watermode=NONE', '!state:water=VERIFIED_NO_FEASIBLE_PLAN'] },
        { dayReport: { when: 'inner_d25_results_when', go: 'inner_results_go', titles: { HOLD2: 'inner_card_h2_secure_t', SEA_CHEST: 'inner_card_sc_t', DECK_TIDY: 'inner_card_deck25_t', FRESHWATER_PLAN: 'inner_card_water_t', COASTAL_RADIO: 'inner_card_radio_t', '25-O1': 'inner_card_o25_1_t', '25-O2': 'inner_card_o25_2_t', '25-O3': 'inner_card_o25_3_t', '25-O4': 'inner_card_o25_4_t' }, cards: { 'HOLD2:RESOLVED': 'inner_res_h2_done_d25', 'HOLD2:OPEN': 'inner_res_h2_open', 'SEA_CHEST:RESOLVED': 'inner_res_sc_done', 'SEA_CHEST:OPEN': 'inner_res_sc_stage1', 'DECK_TIDY:RESOLVED': 'inner_res_deck_done', 'DECK_TIDY:OPEN': 'inner_res_deck_open', 'SHORELINE_VIS:DONE': 'inner_res_shore_done', 'FRESHWATER_PLAN:OPEN': 'inner_res_water_open', 'COASTAL_RADIO:DONE': 'inner_res_radio_done', '24-O1:DONE': 'inner_res_op_done', '24-O2:DONE': 'inner_res_op_done', '24-O3:DONE': 'inner_res_op_done', '24-O4:DONE': 'inner_res_op_done', '25-O1:DONE': 'inner_res_op_done', '25-O2:DONE': 'inner_res_op_done', '25-O3:DONE': 'inner_res_op_done', '25-O4:DONE': 'inner_res_op_done' }, records: [{ evidence: 'EV_SS_D25_WATER_PLAN', note: 'inner_d25_water_note', label: 'inner_rec_water' }, { evidence: 'EV_SS_D25_RADIO_LOG', note: 'inner_d25_radio_note', label: 'inner_rec_radio' }] } },
        { goto: 'inner_d25_evening_bridge', transition: 'fade' }
      ]
    },

    /* ── SS-D25-07 · evening (optional): Jonas before the night watch; the night log ── */
    inner_d25_evening_bridge: {
      period: 'present',
      day: 'Day 25',
      place: 'Wheelhouse',
      time: 'Evening',
      art: 'wheelhouse',
      artState: { logOpen: false, mug: false, day23: true, evening: true },
      audio: { engine: 1, sea: 0.3 },
      actors: [{ id: 'jonas', x: 43, bottom: 0, h: 60, prop: 'mug' }],
      hotspots: [
        { id: 'inner_jonas_talk', label: 'Jonas', kind: 'optional', actor: 'jonas', rect: [0, 0, 200, 400], onClick: [{ dialogue: 'inner_d25_07_jonas' }] },
        { id: 'inner_night_log', label: 'Write Night Log', kind: 'required', rect: [230.5, 690, 291.5, 172], onClick: [{ goto: 'inner_d25_log', transition: 'fade' }] },
        { id: 'inner_stairs_mess_eve', label: 'Stairs · down to the mess', kind: 'optional', rect: [1110, 792, 280, 208], onClick: [{ goto: 'inner_d25_evening_mess', transition: 'fade' }] }
      ],
      onFirstEnter: [
        { checkpoint: 'inner_d25_evening' }
      ]
    },

    /* ── SS-D25-07 · the Mess in the evening: Sam and the film, Marek after shift, the wall ── */
    inner_d25_evening_mess: {
      period: 'present',
      day: 'Day 25',
      place: 'Mess',
      time: 'Evening',
      art: 'mess',
      artState: { light: 'evening', clock: '19:00', galley: true },
      audio: { engine: 0.3, sea: 0.1 },
      actors: [{ id: 'sam', x: 62, bottom: 30, h: 38 }, { id: 'marek', x: 30, bottom: 30, h: 40, prop: 'thermos' }],
      back: { to: 'inner_d25_evening_bridge', label: 'Back up to the wheelhouse', transition: 'fade' },
      hotspots: [
        { id: 'inner_sam_film', label: 'Sam', kind: 'optional', actor: 'sam', rect: [0, 0, 200, 400], onClick: [{ dialogue: 'inner_d25_07_sam' }] },
        { id: 'inner_marek_eve', label: 'Marek', kind: 'optional', actor: 'marek', rect: [0, 0, 200, 400], onClick: [{ dialogue: 'inner_d25_07_marek' }] },
        { id: 'inner_wall_eve', label: 'Photo wall', kind: 'optional', rect: [1040, 250, 300, 230], onClick: [{ dayWall: { empty: 'inner_wall_empty' } }] }
      ]
    },

    /* ── SS-D25-08 · the Captain’s log, the Day 26 handoff record (once), then the end of this build: Day 25 is the last playable day ── */
    inner_d25_log: {
      period: 'present',
      day: 'Day 25',
      place: 'Wheelhouse',
      time: 'Night',
      art: 'wheelhouse',
      artState: { logOpen: true, mug: false, day23: true, evening: true },
      audio: { engine: 1, sea: 0.3 },
      actors: [],
      hotspots: [],
      onFirstEnter: [
        { checkpoint: 'inner_d25_log' },
        { dayHandoff26: true },
        { dialogue: 'inner_d25_08_log' },
        { title: { persist: true, prompt: false, fade: true, kicker: 'End of this build', text: 'DAY 25', sub: 'Day 26 is not part of this build.', i18n: ['scenes', 'inner_d25_log', 'end'] } }
      ]
    }
  },

  /* ── Photography opportunities of this route (shared photography, Schema 5): ids and where they exist. One
     photograph each; the inventory, the capture and the wall are shared code. The Cape Wren photograph is a Day 24
     opportunity only (offered at dusk with capephoto); a Day 25 arrival at W0 sees the Cape but never photographs it
     for Day 24. Captions: prompts inner_photo_<id>. ── */
  photos: {
    inner_photo_ss_d24_shore_cabin: { day: 24, route: 'SHERRARD_SOUND', spot: 1 },
    inner_photo_ss_d24_cape_wren: { day: 24, route: 'SHERRARD_SOUND', spot: 2 },
    inner_photo_ss_d25_channel_mist: { day: 25, route: 'SHERRARD_SOUND', spot: 3 }
  },

  /* ── Records this route's days file (texts: PLACEHOLDER wording to review, except the broadcasts, which are the runtime config's). ── */
  notes: {
    inner_d24_jonas_note: { style: 'log', evidence: 'EV_SS_D24_JONAS_WATCH', title: 'Jonas’s night watch report', heading: 'Wheelhouse · night watch · Jonas · reported Day 24, 07:45', text: 'OBSERVED\nMorning, Captain. Could still make out that far slope a few minutes back, then we came around the bend and the headland cut it right off. Engine ran steady all night.\n\nLooks about the same right here as it did half an hour ago. As for what’s behind the point—we’ll know when the bow clears it.' },
    inner_d24_shore_note: { style: 'log', evidence: 'EV_SS_D24_SHORELINE_LOG', title: 'Shoreline & visibility log', heading: 'Wheelhouse · Day 24 · 15:30', text: 'OBSERVED\nThe near rocky shore outside the wheelhouse glass stays crisp, while a distant ridgeline landmark that was plain twenty minutes ago has quietly vanished.\n\nUNRESOLVED\nObservations not matched to a position stay separate; a fresh check is needed at the channel.' },
    inner_d25_water_note: { style: 'log', evidence: 'EV_SS_D25_WATER_PLAN', title: 'Freshwater verification sheet', heading: 'Galley tanks · Day 25 · 16:00', text: 'VERIFIED\nThe 16:00 tank reading, recent consumption and the passage forecast were checked against each other. Measured values and projections are kept in separate columns.\n\nNOT YET\nThe operating plan is signed only when the Captain confirms it.' },
    inner_d25_radio_note: { style: 'log', evidence: 'EV_SS_D25_RADIO_LOG', title: 'Local radio log', heading: 'Wheelhouse · Day 25 · 16:30', text: 'RECEIVED\n07:10 · North Shore work site: supply work is expected to finish at 15:00 today; changes will be reported.\n\nONBOARD GAZETTEER\nOld Shed = North Shore work site' }
  },

  /* ── Dialogues. `src` = string id (NL_SS_… inner V1.4 table; NL_D24_… / NL_D25_… the V3.3 catalogue with the approved corrections of 2026-11-24). The Chinese file holds the same lines in the same order. ── */
  dialogues: {
    /* SS-D24-00 · 06:15 */
    inner_d24_00_open: [
      { src: 'NL_SS_D24_00_001', text: 'At eighteen hundred last night, you brought the Cormorant into Sherrard Sound. Overnight, the long offshore swell dropped astern, replaced by close dark rock and low bands of mist. Ahead, the channel bends tightly—the shoreline sits close enough to touch, yet whatever waits past the next headland stays completely out of sight.' }
    ],
    /* SS-D24-02 · Jonas hands over (his report is filed by dayBriefing INNER_D24_0745 right after) */
    inner_d24_02_jonas: [
      { src: 'NL_SS_D24_02_001', who: 'jonas', text: 'Morning, Captain. Could still make out that far slope a few minutes back, then we came around the bend and the headland cut it right off. Engine ran steady all night.' },
      { src: 'NL_SS_D24_02_002', who: 'captain', text: 'Fog thickening up?' },
      { src: 'NL_SS_D24_02_003', who: 'jonas', text: 'Looks about the same right here as it did half an hour ago. As for what’s behind the point—we’ll know when the bow clears it.' },
      { src: 'NL_SS_D24_02_011', text: 'Jonas adds the handover time in the margin and clips his pen back to the board.' },
      { src: 'NL_D24_02_002', text: 'Jonas gives a brief nod and heads down the ladder to rest.', do: [{ actor: { id: 'jonas', hide: true, exit: 'down' } }] }
    ],
    /* SS-D24-02 · the crew by what Day 23 left open. DEC-05 is not approved: Claire’s quiet-radio line is always said. NL_D24_02_010 (an “only reassignment”) is never said: amendment 12-01 */
    inner_d24_02_crew: [
      { src: 'NL_SS_D24_02_004', who: 'claire', text: 'Radio’s been quiet since daylight. Once you get inside the sound, the hills cut off most of the distant traffic.' },
      { src: 'NL_SS_D24_02_005', if: ['state:h2=NOT_INSPECTED', 'state:sc=RESOLVED'], who: 'sam', text: 'We didn’t get down into Hold 2 for a formal inspection yesterday. The sound’s flatter than open water, sure, but we’ve got plenty of tight turns ahead—better to know what shape the crates and supports are actually in.' },
      { src: 'NL_D24_02_005', if: ['state:h2=NOT_INSPECTED', 'state:sc=RESOLVED'], who: 'marek', text: 'Sea-chest was signed off yesterday. My board’s clear today—I can head down, inspect Hold 2, and brace it if it needs it.' },
      { src: 'NL_SS_D24_02_006', if: ['state:h2=INSPECTED_UNRESOLVED', 'state:sc=RESOLVED'], who: 'sam', text: 'Yesterday’s inspection turned up six millimeters of lateral looseness in the Hold 2 support frame, and it still hasn’t been tool-secured. Water looks calm in here, but with narrow turns coming up I’d rather not leave it loose.' },
      { src: 'NL_D24_02_007', if: ['state:h2=INSPECTED_UNRESOLVED', 'state:sc=RESOLVED'], who: 'marek', text: 'Sea-chest was signed off yesterday. I’m clear today—I can take wedges down and brace Hold 2 properly.' },
      { src: 'NL_D24_02_008', if: ['state:h2=TOOL_SECURED_RESOLVED', 'state:sc=OPEN', 'state:sc1'], who: 'marek', text: 'Hold 2 was wrapped up yesterday. The sea-chest filter’s already clean—just the cooling-flow check left today.' },
      { src: 'NL_D24_02_009', if: ['state:h2=TOOL_SECURED_RESOLVED', 'state:sc=OPEN', '!state:sc1'], who: 'marek', text: 'Hold 2 was wrapped up yesterday. The sea-chest hasn’t been touched yet—I can clear the filter and run the cooling-flow check together today.' },
      { src: 'NL_D24_02_011', if: ['state:h2=NOT_INSPECTED', 'state:sc=OPEN'], who: 'marek', text: 'I can take the sea-chest, or I can go down and inspect and secure Hold 2. In one shift, I can’t finish both.' },
      { src: 'NL_SS_D24_02_007', if: ['state:h2=NOT_INSPECTED', 'state:sc=OPEN'], who: 'sam', text: 'Hold 2 still hasn’t had a proper inspection. I’d rather not find out there’s a problem right before we make port.' },
      { src: 'NL_D24_02_013', if: ['state:h2=NOT_INSPECTED', 'state:sc=OPEN'], who: 'marek', text: 'I hear you, Sam. Leave the cooling intake another day, though, and we’re still paying for it tomorrow.' },
      { src: 'NL_D24_02_015', if: ['state:h2=INSPECTED_UNRESOLVED', 'state:sc=OPEN'], who: 'marek', text: 'I can take the sea-chest, or I can go down and brace the Hold 2 support frame. In one shift, I can’t finish both.' },
      { src: 'NL_SS_D24_02_008', if: ['state:h2=INSPECTED_UNRESOLVED', 'state:sc=OPEN'], who: 'sam', text: 'That frame’s still loose. With narrow channel turns ahead, I don’t want to wish we’d handled it first.' },
      { src: 'NL_D24_02_017', if: ['state:h2=INSPECTED_UNRESOLVED', 'state:sc=OPEN'], who: 'marek', text: 'Neither do I, Sam. Leave the cooling intake another day, though, and we’re still paying for it tomorrow.' },
      { src: 'NL_D24_02_014', if: ['!state:h2=TOOL_SECURED_RESOLVED', 'state:sc=OPEN'], who: 'claire', text: 'Both hit day three tomorrow. Whichever one stays open today will take Marek first thing in the morning.' },
      { src: 'NL_SS_D24_02_009', if: ['state:h2=TOOL_SECURED_RESOLVED', 'state:sc=RESOLVED'], who: 'marek', text: 'Both of those old jobs below decks are signed off, Captain. I’m free for whatever else you need today.' },
      { src: 'NL_SS_D24_02_010', who: 'claire', text: 'One more thing. The spare sampling frames on deck are secure, but the small pieces are mixed in with the big ones. Let’s sort the gear and mark where it goes before arrival prep. Some landmarks keep coming and going today; if we have a hand free, match the observations to our positions.' }
    ],
    /* SS-D24-03 · hotspot A, photo spot #1: the player’s own choice; only “Keep this one” uses a sheet (one, once) */
    inner_d24_03_cabin: [
      { src: 'NL_SS_D24_03_001', text: 'A few pale roofs appear beyond the headland, their lower walls hidden by the slope. Sam watches from the rail.' },
      { src: 'NL_SS_D24_03_002', who: 'sam', text: 'I thought there was another one a moment ago.' },
      { id: 'inner_d24_03_cabin_choice', kind: 'required', choice: [{ id: 'ask', src: 'NL_SS_D24_03_003', text: '“Hidden behind the point?”', then: [{ src: 'NL_SS_D24_03_004', who: 'sam', text: 'Maybe. Might come back into view a little farther on.' }] }, { id: 'take', src: 'NL_SS_D24_03_005', when: ['state:canphoto.inner_photo_ss_d24_shore_cabin'], text: 'Keep this one (Shared film left: {{sharedFilmRemaining}})', do: [{ dayPhoto: 'inner_photo_ss_d24_shore_cabin' }], then: [{ src: 'NL_SS_D24_03_006', text: 'The shutter clicks and a print slides out. Sam doesn’t touch the developing image, setting it flat out of the wind.' }, { src: 'NL_SS_D24_03_007', who: 'sam', text: 'Got it this time. Half a roof less than before.' }] }, { id: 'no_film', src: 'NL_D24_03_006', when: ['state:film=0', '!state:photo.inner_photo_ss_d24_shore_cabin'], text: 'Out of Film (Take a moment to look)' }, { id: 'skip', src: 'NL_SS_D24_03_008', text: '“Just looking—skip the photo.”' }] }
    ],
    /* SS-D24-03 · hotspot B */
    inner_d24_03_sketchbook: [
      { src: 'NL_SS_D24_03_009', text: 'Damp morning air tugs at the pages of a small spiral sketchbook weighted against the rail. Halfway through her pencil outline, a band of low mist erases the upper half of the dark spruce slope.' },
      { src: 'NL_SS_D24_03_010', who: 'claire', text: 'Just got the ridgeline down, and we rounded a bend and hid it behind the headland. Funny—land looks right next to us in here, and it’s still harder to pin down than open water.' },
      { src: 'NL_SS_D24_03_011', who: 'captain', text: 'Going on a postcard to Halifax?' },
      { src: 'NL_SS_D24_03_012', who: 'claire', text: 'Maybe. I can’t write ‘the sea was grey today’ on every postcard—after a while the family won’t believe a word of it. A hillside at least proves we made it north.' }
    ],
    /* SS-D24-03 · hotspot C (engine room) */
    inner_d24_03_cassette: [
      { src: 'NL_D24_03_012', text: 'Beside the red thermos on the workbench sits an old cassette player, a thin acoustic guitar drifting out through tape hiss.' },
      { src: 'NL_D24_03_013', who: 'marek', text: 'Bought it in Prague in ‘91. Half the chorus is worn down to static—honestly, it makes the lyrics sound better.' },
      { src: 'NL_D24_03_014', who: 'marek', text: 'The day the diesel drowns out that guitar is the day you start worrying. Wherever you put me on the board, I’ll be there.' }
    ],
    /* SS-D24-03 · hotspot D: the wall (prints only if a photograph was really taken) and the coffee corner */
    inner_d24_03_coffee: [
      { src: 'NL_SS_D24_03_014', if: ['!state:film=10'], text: 'Instant prints from the voyage are pinned to the corkboard.' },
      { src: 'NL_SS_D24_03_015', if: ['state:film=10'], text: 'A few empty pushpins and an old routing note sit on the corkboard.' },
      { src: 'NL_SS_D24_03_013', text: 'Half a carafe of strong early-morning coffee sits in the insulated pot, mugs snug in the wooden fiddles while dark green rocky slopes slide steadily past the porthole.' }
    ],
    /* SS-D24-04 · 09:00 */
    inner_d24_04_open: [
      { src: 'NL_SS_D24_04_001', who: 'captain', text: 'Let’s get today’s board settled first.' }
    ],
    /* SS-D24-05 · 14:00, work in progress only (nothing is signed before the settlement). Stage times from task_windows: the Hold 2 inspection (150 min) is done by 11:30, the filter (300 min) at 14:00; so NL_SS_D24_05_021 / _022 are not reached in this build. The 13:15 coastal event (COAST-01) is not approved and not played */
    inner_d24_05_progress: [
      { src: 'NL_SS_D24_05_007', if: ['state:on.MAREK=HOLD2'], text: 'A couple of sharp metallic taps come through the intercom, then quiet.' },
      { src: 'NL_SS_D24_05_008', if: ['state:on.MAREK=HOLD2', 'state:h2e=NOT_INSPECTED'], who: 'marek', text: 'Captain, I checked Hold 2 this morning—the third support bay has about six millimeters of lateral looseness. Driving wedges now, not wrapped yet; I’ll call when it’s done.' },
      { src: 'NL_SS_D24_05_009', if: ['state:on.MAREK=HOLD2', '!state:h2e=NOT_INSPECTED'], who: 'marek', text: 'Captain, bracing’s underway in Hold 2 as planned. Steady deck in the sound makes it easier work—I’ll call before I sign off.' },
      { src: 'NL_SS_D24_05_010', if: ['state:on.MAREK=HOLD2'], who: 'captain', text: 'Copy that. Let me know when it’s done.' },
      { src: 'NL_SS_D24_05_011', if: ['state:on.MAREK=SEA_CHEST'], text: 'The engine-room hum holds steady behind the line. Marek turns a page in the engine log before keying the intercom.' },
      { src: 'NL_SS_D24_05_012', if: ['state:on.MAREK=SEA_CHEST', 'state:sc1e'], who: 'marek', text: 'Filter was cleaned and buttoned up earlier, so no need to pull it again. Running the cooling-flow check now—I’ll sign off once it settles.' },
      { src: 'NL_SS_D24_05_013', if: ['state:on.MAREK=SEA_CHEST', '!state:sc1e'], who: 'marek', text: 'Just finished clearing the filter and reassembling the housing; moving straight into the cooling-flow check next. I’ll sign off once both stages are through.' },
      { src: 'NL_SS_D24_05_014', if: ['state:on.MAREK=SEA_CHEST'], who: 'captain', text: 'Call up if anything looks off.' },
      { src: 'NL_SS_D24_05_015', if: ['state:on.MAREK=SEA_CHEST'], who: 'marek', text: 'Housing and gauges look clean so far. I’ll sign when it’s through.' },
      { src: 'NL_SS_D24_05_020', if: ['!state:on.MAREK=HOLD2', '!state:on.MAREK=SEA_CHEST'], text: 'Two o’clock passes quietly in the sound. Each station works through the morning board as the wheelhouse clock ticks into the afternoon.' }
    ],
    /* SS-D24-05 · both old jobs open and Marek on one of them */
    inner_d24_05_other: [
      { src: 'NL_SS_D24_05_016', who: 'marek', text: 'The other work sheet is still sitting on the desk. Won’t have hands for it today—that’ll be tomorrow morning.' },
      { id: 'inner_d24_05_other_choice', kind: 'required', choice: [{ id: 'finish', src: 'NL_SS_D24_05_017', text: '“Finish the one in front of you first.”' }, { id: 'read', src: 'NL_SS_D24_05_018', text: '“Read me what’s still open on the other sheet.”', then: [{ src: 'NL_SS_D24_05_019', who: 'marek', text: 'It’s all in the log—everything untouched stays as written, and I’ll pick it up first thing tomorrow.' }] }] }
    ],
    /* SS-D24-06 · the afternoon settlement, read from the settled day (never from the plan). The Captain’s own Hold 2 sign-off lines are narration. A partial deck stow is said by whoever did it (NL_SS_D24_06_012) */
    inner_d24_06_results: [
      { src: 'NL_D24_08_001', if: ['state:res.HOLD2=RESOLVED', 'state:h2sam', 'state:team.HOLD2=MAREK+SAM'], text: 'The overhead cage lights sway gently in Hold 2. The air smells of diesel, cold steel, and fresh pine wedges. Marek is wiping his hands on a grey rag, his red thermos wedged upright in a corner bracket. Sam stands beside Crate H2-01, leaning his shoulder gently against the timber frame to test it—solid.' },
      { src: 'NL_D24_08_002', if: ['state:res.HOLD2=RESOLVED', 'state:h2sam', 'state:team.HOLD2=MAREK+SAM'], who: 'sam', text: 'It’s solid. Yesterday I could hear the whole bay working every time we rolled.' },
      { src: 'NL_SS_D24_06_001', if: ['state:res.HOLD2=RESOLVED', 'state:h2sam', 'state:team.HOLD2=MAREK+SAM'], who: 'marek', text: 'Wedges are seated and the cross-brace is bolted down. The structural job’s signed off—nobody’s opened the crate itself, so the instruments inside stay logged as unknown.' },
      { src: 'NL_D24_08_004', if: ['state:res.HOLD2=RESOLVED', 'state:h2sam', 'state:team.HOLD2=MAREK+SAM'], who: 'sam', text: 'I’ve been going on about Hold 2 since Day 23. It feels good to close the hatch and finally be at ease about what’s below.' },
      { src: 'NL_D24_08_005', if: ['state:res.HOLD2=RESOLVED', 'state:h2sam', 'state:team.HOLD2=MAREK+SAM'], who: 'marek', text: 'Good work, Sam. You spotted six millimeters of lateral looseness in that support frame—exactly the sort of early warning worth catching. Now I’m going to get something warm before dinner.' },
      { src: 'NL_D24_08_006', if: ['state:res.HOLD2=RESOLVED', 'state:h2sam', 'state:team.HOLD2=MAREK+SAM'], text: 'He nods to you and climbs the ladder. Sam logs the completion time and the crate’s current position, snaps his notebook shut, and follows him up.' },
      { src: 'NL_SS_D24_06_047', if: ['state:res.HOLD2=RESOLVED', 'state:h2sam', '!state:team.HOLD2=MAREK+SAM'], text: 'Marek wipes his hands and climbs into the wheelhouse, red thermos tucked under one arm, laying the signed work sheet flat on the chart table.' },
      { src: 'NL_SS_D24_06_048', if: ['state:res.HOLD2=RESOLVED', 'state:h2sam', '!state:team.HOLD2=MAREK+SAM'], who: 'marek', text: 'Hold 2’s braced and signed off, Captain. Worked from Sam’s inspection note. Wedges and cross-brace are solid. Crate stayed sealed; the receiving crew will have to check inside. Let Sam know when he’s finished his shift.' },
      { src: 'NL_SS_D24_06_002', if: ['state:res.HOLD2=RESOLVED', '!state:h2sam'], who: 'marek', text: 'Went down and checked it—the support frame did have six millimeters of lateral looseness. Wedges and cross-brace are bolted down and signed off. Crate stayed sealed, so the interior stays logged as unknown. Now I’m going to get something warm before dinner.' },
      { src: 'NL_D24_08_008', if: ['state:res.HOLD2=RESOLVED', '!state:team.HOLD2=MAREK+SAM', 'state:team.HOLD2=CAPTAIN+MAREK'], text: 'You set the work light back in its rack and verify the bracing log with Marek; assisting crew are not credited as the tool-securing performer.' },
      { src: 'NL_D24_08_009', if: ['state:res.HOLD2=RESOLVED', '!state:team.HOLD2=MAREK+SAM', 'state:team.HOLD2=MAREK'], text: 'Marek logs the inspection and bracing times, shoulders his tool bag, and climbs back to the deck.' },
      { src: 'NL_D24_08_010', if: ['state:res.HOLD2=OPEN', 'state:did.HOLD2.INSPECT_SUPPORTS', 'state:team.HOLD2=SAM'], text: 'Sam comes into the wheelhouse with his notebook and a piece of white chalk, calm and focused.' },
      { src: 'NL_D24_08_011', if: ['state:res.HOLD2=OPEN', 'state:did.HOLD2.INSPECT_SUPPORTS', 'state:team.HOLD2=SAM'], who: 'sam', text: 'Captain, I went through Hold 2. The support frame has about six millimeters of lateral looseness. I tightened the outer straps as a temporary measure and marked a chalk baseline by Crate H2-01—but structural bracing takes Marek’s tools and wedges. I can’t sign that off for him.' },
      { src: 'NL_D24_08_012', if: ['state:res.HOLD2=OPEN', 'state:did.HOLD2.INSPECT_SUPPORTS', 'state:team.HOLD2=SAM'], who: 'captain', text: 'Good to know what we’re looking at, Sam. File the measurements—tool bracing stays for Marek.' },
      { src: 'NL_D24_08_013', if: ['state:res.HOLD2=OPEN', 'state:did.HOLD2.INSPECT_SUPPORTS', 'state:team.HOLD2=CAPTAIN+SAM'], text: 'You and Sam work down the side framing of Hold 2, shifting the work light onto the third support bay.' },
      { src: 'NL_D24_08_014', if: ['state:res.HOLD2=OPEN', 'state:did.HOLD2.INSPECT_SUPPORTS', 'state:team.HOLD2=CAPTAIN+SAM'], who: 'sam', text: 'I’ve logged what we found, Captain—about six millimeters of lateral play in the support frame. Tightening the outer straps only buys us a temporary hold, and I’ve laid the chalk baseline beside H2-01. Locking the frame down properly still takes Marek’s tools.' },
      { src: 'NL_D24_08_015', if: ['state:res.HOLD2=OPEN', 'state:did.HOLD2.INSPECT_SUPPORTS', 'state:team.HOLD2=CAPTAIN+SAM'], text: 'You countersign the inspection log, confirming that today covered inspection and temporary securing—not structural tool bracing.' },
      { src: 'NL_SS_D24_06_003', if: ['state:res.HOLD2=OPEN', '!state:did.HOLD2.INSPECT_SUPPORTS', 'state:team.HOLD2=CAPTAIN'], text: 'You head below to verify the bay and working scope and enter your notes in the log. Structural bracing still requires Marek’s tools.' },
      { src: 'NL_SS_D24_06_004', if: ['state:res.HOLD2=OPEN', '!state:did.HOLD2.INSPECT_SUPPORTS', 'state:team.HOLD2=CLAIRE'], who: 'claire', text: 'I’ve cross-checked the timestamps, bay positions, and earlier observation notes. The paper trail’s clean now, though tool bracing still waits on Marek.' },
      { src: 'NL_SS_D24_06_049', if: ['state:res.HOLD2=OPEN', 'state:on.MAREK=HOLD2'], who: 'marek', text: 'That’s as far as Hold 2 got today, Captain. What’s verified is in the log, but tool bracing isn’t signed off yet—it stays open for tomorrow.' },
      { src: 'NL_D24_08_018', if: ['state:res.SEA_CHEST=RESOLVED'], text: 'Marek comes up from below smelling of warm oil and seawater, his red thermos tucked under one arm. He lays the engine log squarely on the chart table and signs the bottom line with a deliberate stroke.' },
      { src: 'NL_SS_D24_06_005', if: ['state:res.SEA_CHEST=RESOLVED', 'state:sc1e'], who: 'marek', text: 'Yesterday’s filter job held fine, and the cooling flow ran steady today. Both stages are signed off, Captain.' },
      { src: 'NL_D24_08_020', if: ['state:res.SEA_CHEST=RESOLVED', 'state:sc1e'], who: 'captain', text: 'Appreciate you seeing it all the way through, Marek.' },
      { src: 'NL_SS_D24_06_050', if: ['state:res.SEA_CHEST=RESOLVED', 'state:sc1e'], who: 'marek', text: 'Feels better when the engine room isn’t carrying half-finished work. I’m going to go get a hot cup before dinner.' },
      { src: 'NL_SS_D24_06_006', if: ['state:res.SEA_CHEST=RESOLVED', '!state:sc1e'], who: 'marek', text: 'Filter cleaning, reassembly, and cooling-flow check are all wrapped and signed off together, Captain.' },
      { src: 'NL_D24_08_023', if: ['state:res.SEA_CHEST=RESOLVED', '!state:sc1e'], who: 'captain', text: 'Appreciate you wrapping that up cleanly, Marek.' },
      { src: 'NL_D24_08_024', if: ['state:res.SEA_CHEST=RESOLVED', '!state:sc1e'], who: 'marek', text: 'Good to have the engine room clear. I’m going to go get a hot cup before dinner.' },
      { src: 'NL_SS_D24_06_051', if: ['state:res.SEA_CHEST=OPEN', 'state:on.MAREK=SEA_CHEST'], who: 'marek', text: 'Got the sea-chest filter cleared and buttoned back up today, Captain. Cooling-flow check stays open for tomorrow—logged by stage.' },
      { src: 'NL_SS_D24_06_007', if: ['state:res.SEA_CHEST=OPEN', '!state:on.MAREK=SEA_CHEST'], text: 'Operating logs and observations are filed; professional engine-room maintenance still awaits Marek’s sign-off.' },
      { src: 'NL_SS_D24_06_008', if: ['state:res.DECK_TIDY=RESOLVED', 'state:by.DECK_TIDY=SAM'], who: 'sam', text: 'Everyday lines and mats are right by the hatch within arm’s reach, and the rest is boxed and lashed tight. Labels face out so nobody has to unstack three crates just to read what’s inside.' },
      { src: 'NL_SS_D24_06_009', if: ['state:res.DECK_TIDY=RESOLVED', 'state:by.DECK_TIDY=MAREK'], who: 'marek', text: 'All lashed down solid. Left clean working clearance around the winches and mooring bits—just drop things back on the deck marks when you’re done.' },
      { src: 'NL_SS_D24_06_010', if: ['state:res.DECK_TIDY=RESOLVED', 'state:by.DECK_TIDY=CAPTAIN'], text: 'You clear the designated gear out of the working zone in order of the next two days’ tasks and lash it down. A few less-used tools sit deep in the stack, so you add a brief retrieval note beside the manifest.' },
      { src: 'NL_SS_D24_06_011', if: ['state:res.DECK_TIDY=RESOLVED', 'state:by.DECK_TIDY=CLAIRE'], who: 'claire', text: 'Everything’s counted, tagged, and logged by crate. Took a little longer than I’d hoped—you’ll need to glance at the labels before grabbing something, but nothing’s misplaced.' },
      { src: 'NL_SS_D24_06_012', if: ['state:res.DECK_TIDY=OPEN', 'state:by.DECK_TIDY=SAM'], who: 'sam', text: '“Forward section’s cleared and lashed, but the aft side isn’t finished yet. I marked the remaining scope on the sheet so we can pick up right there tomorrow.”' },
      { src: 'NL_SS_D24_06_012', if: ['state:res.DECK_TIDY=OPEN', 'state:by.DECK_TIDY=MAREK'], who: 'marek', text: '“Forward section’s cleared and lashed, but the aft side isn’t finished yet. I marked the remaining scope on the sheet so we can pick up right there tomorrow.”' },
      { src: 'NL_SS_D24_06_012', if: ['state:res.DECK_TIDY=OPEN', 'state:by.DECK_TIDY=CAPTAIN'], who: 'captain', text: '“Forward section’s cleared and lashed, but the aft side isn’t finished yet. I marked the remaining scope on the sheet so we can pick up right there tomorrow.”' },
      { src: 'NL_SS_D24_06_012', if: ['state:res.DECK_TIDY=OPEN', 'state:by.DECK_TIDY=CLAIRE'], who: 'claire', text: '“Forward section’s cleared and lashed, but the aft side isn’t finished yet. I marked the remaining scope on the sheet so we can pick up right there tomorrow.”' },
      { src: 'NL_SS_D24_06_013', text: 'The near rocky shore outside the wheelhouse glass stays crisp, while a distant ridgeline landmark that was plain twenty minutes ago has quietly vanished.' },
      { src: 'NL_SS_D24_06_014', if: ['state:res.SHORELINE_VIS=DONE', 'state:by.SHORELINE_VIS=CLAIRE'], who: 'claire', text: 'This slope disappeared behind the headland, then came back into view. I matched the position and time here. This later observation is still unresolved—keep them separate. We’ll need a fresh check at the channel.' },
      { src: 'NL_SS_D24_06_015', if: ['state:res.SHORELINE_VIS=DONE', 'state:by.SHORELINE_VIS=CAPTAIN'], text: 'You match the observations to the ship’s position and circle the landmarks needed for the passage. Unverified stretches remain blank.' },
      { src: 'NL_SS_D24_06_016', if: ['state:res.SHORELINE_VIS=DONE', 'state:by.SHORELINE_VIS=SAM'], who: 'sam', text: 'Once we rounded that point, the slope came back. I drew what I saw; didn’t guess the distance. These have times, but this one only has the order.' },
      { src: 'NL_SS_D24_06_017', if: ['state:res.SHORELINE_VIS=DONE', 'state:by.SHORELINE_VIS=MAREK'], who: 'marek', text: 'Times and what vanished are in the log. I haven’t pinned down the cause for these bearings.' },
      { src: 'NL_SS_D24_06_018', if: ['state:res.SHORELINE_VIS=NONE'], text: 'No continuous shoreline watch was assigned today; the wheelhouse continues working off standard navigational watch reports.' },
      { src: 'NL_SS_OP_D24_O1_INTRO', if: ['state:res.24-O1=DONE'], text: 'With coastal watch picking up, the binoculars, night-glass spares, and range accessories need a proper serviceability check.' },
      { src: 'NL_SS_OP_D24_O1_CAP', if: ['state:res.24-O1=DONE', 'state:by.24-O1=CAPTAIN'], text: 'You inspect the full kit against what the sound actually demands, sorting ready-to-use sets, backups, and lenses showing dampness right beside the wheelhouse rack.' },
      { src: 'NL_SS_OP_D24_O1_CLA', if: ['state:res.24-O1=DONE', 'state:by.24-O1=CLAIRE'], who: 'claire', text: 'Condition notes and serial inventory are complete. I left the locker layout mostly as-is, ordered by number.' },
      { src: 'NL_SS_OP_D24_O1_MAR', if: ['state:res.24-O1=DONE', 'state:by.24-O1=MAREK'], who: 'marek', text: 'Checked seals and focus tension across the lot and tightened two loose mounts. Just marked pass or hold on the sheet.' },
      { src: 'NL_SS_OP_D24_O1_SAM', if: ['state:res.24-O1=DONE', 'state:by.24-O1=SAM'], who: 'sam', text: 'Cleaned the two best pairs and hung them right by the wheelhouse door where anyone can grab them. Kept the written notes brief.' },
      { src: 'NL_SS_OP_D24_O2_INTRO', if: ['state:res.24-O2=DONE'], text: 'With maintenance still open, spare gaskets, pine wedges, and fasteners in the storeroom need exact locations and counts verified.' },
      { src: 'NL_SS_OP_D24_O2_CLA', if: ['state:res.24-O2=DONE', 'state:by.24-O2=CLAIRE'], who: 'claire', text: 'Counted and tagged. Parts list, shelf numbers, quantities, and labels all match now—no hunting around when work starts.' },
      { src: 'NL_SS_OP_D24_O2_MAR', if: ['state:res.24-O2=DONE', 'state:by.24-O2=MAREK'], who: 'marek', text: 'Pulled every usable size that matches the open work sheets to the front shelf and penciled substitute specs on the bin lids.' },
      { src: 'NL_SS_OP_D24_O2_SAM', if: ['state:res.24-O2=DONE', 'state:by.24-O2=SAM'], who: 'sam', text: 'Everything’s located, staged in reach, and labeled in big marker. Actual repairs still wait on a shift.' },
      { src: 'NL_SS_OP_D24_O2_CAP', if: ['state:res.24-O2=DONE', 'state:by.24-O2=CAPTAIN'], text: 'You track down the main spares listed on the work sheets and note the general bays, leaving finer sorting for when tools come out.' },
      { src: 'NL_SS_OP_D24_O3_INTRO', if: ['state:res.24-O3=DONE'], text: 'Two entries from the last couple of days show mismatched handover times or missing sources and need tracing back to the originals.' },
      { src: 'NL_SS_OP_D24_O3_CAP', if: ['state:res.24-O3=DONE', 'state:by.24-O3=CAPTAIN'], text: 'Laying both logs along the voyage sequence clarifies the watch offset immediately; you note the explanation cleanly in the margin.' },
      { src: 'NL_SS_OP_D24_O3_CLA', if: ['state:res.24-O3=DONE', 'state:by.24-O3=CLAIRE'], who: 'claire', text: 'Found the original sheets. One was just logged twenty minutes late at watch change, the second source is filled in now, and the one genuinely uncertain entry stays flagged.' },
      { src: 'NL_SS_OP_D24_O3_MAR', if: ['state:res.24-O3=DONE', 'state:by.24-O3=MAREK'], who: 'marek', text: 'Engine-room timestamps and gauge logs line up fine. I left the wheelhouse-side entries alone.' },
      { src: 'NL_SS_OP_D24_O3_SAM', if: ['state:res.24-O3=DONE', 'state:by.24-O3=SAM'], who: 'sam', text: 'Got the actual sequence of what happened on deck straightened out. Didn’t dig up every original minute-by-minute slip, though.' },
      { src: 'NL_SS_OP_D24_O4_INTRO', if: ['state:res.24-O4=DONE'], text: 'Coastal damp is creeping in; a specific batch of paper tags, wrappings, and small attachments needs dry stowing before the ink runs.' },
      { src: 'NL_SS_OP_D24_O4_CAP', if: ['state:res.24-O4=DONE', 'state:by.24-O4=CAPTAIN'], text: 'You pack the batch into dry boxes by how soon each item will be needed, top-loading the essentials and logging the new spots.' },
      { src: 'NL_SS_OP_D24_O4_SAM', if: ['state:res.24-O4=DONE', 'state:by.24-O4=SAM'], who: 'sam', text: 'Sorted them by how badly they hate dampness and put quick-latch bags on the everyday bits. Left the Hold 2 framing untouched.' },
      { src: 'NL_SS_OP_D24_O4_CLA', if: ['state:res.24-O4=DONE', 'state:by.24-O4=CLAIRE'], who: 'claire', text: 'Every tag’s copied onto waterproof stock and boxed tight. Takes an extra strip of tape to open, but nothing’s getting wet.' },
      { src: 'NL_SS_OP_D24_O4_MAR', if: ['state:res.24-O4=DONE', 'state:by.24-O4=MAREK'], who: 'marek', text: 'Moved the lot into the dry steel locker—moisture won’t touch it. Grouped them rough by size.' }
    ],
    /* SS-D24-07 · arrival at H0 (the passage’s own time; 16:20 baseline) */
    inner_d24_07_arrive: [
      { src: 'NL_SS_D24_07_001', text: 'The ship reaches the designated holding area. Claire lays the latest check beside the chart.' },
      { src: 'NL_SS_D24_07_002', if: ['state:seen.EV_SS_D24_SHORELINE_LOG', 'state:by.SHORELINE_VIS=CLAIRE'], who: 'claire', text: 'Today’s shoreline notes are here. Verified obstruction and unresolved observations are separate. We still need a fresh check at the entrance.' },
      { src: 'NL_SS_D24_07_023', if: ['state:seen.EV_SS_D24_SHORELINE_LOG', '!state:by.SHORELINE_VIS=CLAIRE'], who: 'claire', text: 'Today’s shoreline notes help identify landmarks. We still need the current conditions before entering.' },
      { src: 'NL_SS_D24_07_003', if: ['!state:seen.EV_SS_D24_SHORELINE_LOG'], who: 'claire', text: 'The routine watch records are here. No supplementary shoreline report today.' }
    ],
    /* SS-D24-07 · what the latest check supports, and the status line (values: the passage record and the authored check) */
    inner_d24_07_status: [
      { src: 'NL_SS_D24_07_027', if: ['state:gullmain'], who: 'claire', text: 'The current check supports passage. The bend blocks our view, but we have no new restriction.' },
      { src: 'NL_SS_D24_07_024', if: ['!state:gullmain'], who: 'claire', text: 'The observations aren’t enough to support the original plan yet. Let’s stay here.' },
      { src: 'NL_SS_D24_07_025', if: ['state:gullcan.WAIT_1'], who: 'claire', text: 'We can watch for another twenty minutes. I’ll report changes straight away, though we may learn nothing new.' },
      { src: 'NL_SS_D24_07_025', if: ['state:gullcan.WAIT_2'], who: 'claire', text: 'We can watch for another twenty minutes. I’ll report changes straight away, though we may learn nothing new.' },
      { src: 'NL_SS_D24_07_004', text: 'Ship time: {{currentShipTimeDisplay}} | Confirmed: {{gullCutConfirmedConditions}} | Unknown: {{gullCutUnknowns}} | Next review: {{gullCutNextInfoSource}} | Wait: {{gullCutWaitDuration}} | Approach and transit: {{gullCutMainDuration}}' }
    ],
    /* SS-D24-07 · the decision. Each step is one committed passage step (dayGull); a list run again after a reload finds it made */
    inner_d24_07_decide: [
      { id: 'inner_d24_07_decision', kind: 'required', choice: [{ id: 'proceed', src: 'NL_SS_D24_07_005', when: ['state:gullcan.PROCEED'], text: 'Proceed as planned.', do: [{ dayGull: 'PROCEED' }], then: [{ src: 'NL_SS_D24_07_008', who: 'captain', text: 'All right. Let’s go in.' }, { src: 'NL_SS_D24_07_009', text: 'The wheelhouse falls quiet as the ship heads toward the entrance.' }, { src: 'NL_SS_D24_07_010', text: 'The ship clears the channel. The far shore slips astern, and you log the passage time.' }] }, { id: 'wait1', src: 'NL_SS_D24_07_006', when: ['state:gullcan.WAIT_1'], text: 'Wait another twenty minutes.', do: [{ dayGull: 'WAIT_1' }], then: [{ src: 'NL_SS_D24_07_011', text: 'The watch continues; you log this interval of waiting.' }, { src: 'NL_SS_D24_07_012', if: ['state:gullmain', 'state:gullchange'], who: 'claire', text: 'The latest observations line up. We can enter on the updated plan.' }, { src: 'NL_SS_D24_07_014', if: ['state:gullmain', '!state:gullchange'], who: 'claire', text: 'Much the same as before. No new restriction. The original plan still applies.' }, { src: 'NL_SS_D24_07_026', if: ['!state:gullmain'], who: 'claire', text: 'We’ve checked again. Still not enough.' }] }, { id: 'wait2', src: 'NL_SS_D24_07_006', when: ['state:gullcan.WAIT_2'], text: 'Wait another twenty minutes.', do: [{ dayGull: 'WAIT_2' }], then: [{ src: 'NL_SS_D24_07_011', text: 'The watch continues; you log this interval of waiting.' }, { src: 'NL_SS_D24_07_012', if: ['state:gullmain', 'state:gullchange'], who: 'claire', text: 'The latest observations line up. We can enter on the updated plan.' }, { src: 'NL_SS_D24_07_014', if: ['state:gullmain', '!state:gullchange'], who: 'claire', text: 'Much the same as before. No new restriction. The original plan still applies.' }, { src: 'NL_SS_D24_07_026', if: ['!state:gullmain'], who: 'claire', text: 'We’ve checked again. Still not enough.' }] }, { id: 'review', src: 'NL_SS_D24_07_028', text: 'Review sources and unknowns', then: [{ src: 'NL_SS_D24_07_004', text: 'Ship time: {{currentShipTimeDisplay}} | Confirmed: {{gullCutConfirmedConditions}} | Unknown: {{gullCutUnknowns}} | Next review: {{gullCutNextInfoSource}} | Wait: {{gullCutWaitDuration}} | Approach and transit: {{gullCutMainDuration}}' }] }, { id: 'hold', src: 'NL_SS_D24_07_020', when: ['state:gullcan.HOLD'], text: 'Remain under the overnight holding plan; review again tomorrow morning.', do: [{ dayGull: 'HOLD' }], then: [{ src: 'NL_SS_D24_07_029', text: 'Remaining here delays passage. The next planned review is Day 25 at 07:30; if passage is then possible, the crossing will be at least 15 hours 10 minutes later than the baseline.' }, { src: 'NL_SS_D24_07_021', text: 'You log the actual holding position and delay. Required monitoring continues.' }] }] }
    ],
    /* SS-D24-07 · the same decision when sources were already reviewed several times (no endless loop) */
    inner_d24_07_decide_last: [
      { id: 'inner_d24_07_decision_last', kind: 'required', choice: [{ id: 'proceed', src: 'NL_SS_D24_07_005', when: ['state:gullcan.PROCEED'], text: 'Proceed as planned.', do: [{ dayGull: 'PROCEED' }], then: [{ src: 'NL_SS_D24_07_008', who: 'captain', text: 'All right. Let’s go in.' }, { src: 'NL_SS_D24_07_009', text: 'The wheelhouse falls quiet as the ship heads toward the entrance.' }, { src: 'NL_SS_D24_07_010', text: 'The ship clears the channel. The far shore slips astern, and you log the passage time.' }] }, { id: 'wait1', src: 'NL_SS_D24_07_006', when: ['state:gullcan.WAIT_1'], text: 'Wait another twenty minutes.', do: [{ dayGull: 'WAIT_1' }], then: [{ src: 'NL_SS_D24_07_011', text: 'The watch continues; you log this interval of waiting.' }, { src: 'NL_SS_D24_07_012', if: ['state:gullmain', 'state:gullchange'], who: 'claire', text: 'The latest observations line up. We can enter on the updated plan.' }, { src: 'NL_SS_D24_07_014', if: ['state:gullmain', '!state:gullchange'], who: 'claire', text: 'Much the same as before. No new restriction. The original plan still applies.' }, { src: 'NL_SS_D24_07_026', if: ['!state:gullmain'], who: 'claire', text: 'We’ve checked again. Still not enough.' }] }, { id: 'wait2', src: 'NL_SS_D24_07_006', when: ['state:gullcan.WAIT_2'], text: 'Wait another twenty minutes.', do: [{ dayGull: 'WAIT_2' }], then: [{ src: 'NL_SS_D24_07_011', text: 'The watch continues; you log this interval of waiting.' }, { src: 'NL_SS_D24_07_012', if: ['state:gullmain', 'state:gullchange'], who: 'claire', text: 'The latest observations line up. We can enter on the updated plan.' }, { src: 'NL_SS_D24_07_014', if: ['state:gullmain', '!state:gullchange'], who: 'claire', text: 'Much the same as before. No new restriction. The original plan still applies.' }, { src: 'NL_SS_D24_07_026', if: ['!state:gullmain'], who: 'claire', text: 'We’ve checked again. Still not enough.' }] }, { id: 'hold', src: 'NL_SS_D24_07_020', when: ['state:gullcan.HOLD'], text: 'Remain under the overnight holding plan; review again tomorrow morning.', do: [{ dayGull: 'HOLD' }], then: [{ src: 'NL_SS_D24_07_029', text: 'Remaining here delays passage. The next planned review is Day 25 at 07:30; if passage is then possible, the crossing will be at least 15 hours 10 minutes later than the baseline.' }, { src: 'NL_SS_D24_07_021', text: 'You log the actual holding position and delay. Required monitoring continues.' }] }] }
    ],
    /* SS-D24-08 · end-of-day summary at the passage’s own time (17:45 at the earliest) */
    inner_d24_08_summary: [
      { src: 'NL_SS_D24_08_001', if: ['state:maint=CLEARED', 'state:deck=RESOLVED'], who: 'claire', text: 'Old repairs are signed off and the foredeck’s cleared. Marek’s free tomorrow, and we can put our heads into the freshwater numbers and the next stretch.' },
      { src: 'NL_SS_D24_08_002', if: ['state:maint=CLEARED', '!state:deck=RESOLVED'], who: 'claire', text: 'Below decks is finally clear, so Marek has open hands tomorrow. The deck gear’s still on the board, though—needs wrapping before Day 26.' },
      { src: 'NL_SS_D24_08_003', if: ['!state:maint=CLEARED', 'state:deck=RESOLVED'], who: 'claire', text: 'Clearing the deck today will save us time tomorrow. The remaining repair hits day three in the morning, so Marek’s spoken for first thing.' },
      { src: 'NL_SS_D24_08_004', if: ['!state:maint=CLEARED', '!state:deck=RESOLVED'], who: 'claire', text: 'Marek has to take the remaining repair first thing tomorrow, deck gear’s still open, and new work’s coming onto the board. Tomorrow’s going to be tight.' },
      { id: 'inner_d24_08_next', kind: 'required', choice: [{ id: 'cape', src: 'NL_SS_D24_08_005', when: ['state:capephoto'], text: 'Step out on deck for Cape Wren at dusk' }, { id: 'mess', src: 'NL_SS_D24_08_006', when: ['!state:capephoto'], text: 'Step into the mess before night-watch handover' }] }
    ],
    /* SS-D24-09 case 1 · Cape Wren is in view (Day 24, at W0): everyone is off shift at dusk */
    inner_d24_09_cape: [
      { src: 'NL_SS_D24_09_001', text: 'The lighthouse comes into view beyond the slope.' },
      { src: 'NL_D24_10_002', who: 'claire', text: 'Twenty-four days out, and this is still the best part of the passage.' },
      { src: 'NL_D24_10_003', who: 'marek', text: 'Quiet, too. Even the hull stops complaining for a minute.' }
    ],
    /* SS-D24-09 · photo spot #2: only on Day 24 at W0 (capephoto); the opportunity never reopens on Day 25 */
    inner_d24_09_photo: [
      { src: 'NL_SS_D24_09_003', who: 'sam', text: 'The tower’s clear of the slope now. Shall we keep a picture?' },
      { src: 'NL_SS_D24_09_004', text: 'He glances down at the instant camera, then back at the shore, leaving the call to you.' },
      { id: 'inner_d24_09_photo_choice', kind: 'required', choice: [{ id: 'take', src: 'NL_D24_03_005', when: ['state:canphoto.inner_photo_ss_d24_cape_wren', 'state:capephoto'], text: 'Take a Photo (Shared film left: {{sharedFilmRemaining}})', do: [{ dayPhoto: 'inner_photo_ss_d24_cape_wren' }], then: [{ src: 'NL_SS_D24_09_005', who: 'sam', text: 'Looked big when I took it. Tiny on the print. I’d better write the place down now.' }] }, { id: 'no_film', src: 'NL_D24_03_006', when: ['state:film=0', '!state:photo.inner_photo_ss_d24_cape_wren'], text: 'Out of Film (Take a moment to look)', then: [{ src: 'NL_SS_D24_09_006', who: 'sam', text: 'All out. The ones in the mess ought to hold us for a while, anyway.' }] }, { id: 'skip', src: 'NL_SS_D24_09_007', text: 'Watch a minute longer, skip the photo', then: [{ src: 'NL_SS_D24_09_008', who: 'sam', text: 'Fair enough. Don’t have to take every place home in a pocket.' }] }] }
    ],
    /* SS-D24-09 · Sam with the camera: the live film count, then Hold 2 as it is */
    inner_d24_09_sam: [
      { src: 'NL_D24_10_007', if: ['state:filmband=SIX_PLUS'], who: 'sam', text: 'We’ve got {{sharedFilmRemaining}} sheets left in the pack. If we’re selective, that’ll carry us all the way to Northlight.' },
      { src: 'NL_D24_10_008', if: ['state:filmband=TWO_TO_FIVE'], who: 'sam', text: 'Down to {{sharedFilmRemaining}} sheets left in the pack—we’ll have to pick our shots from here.' },
      { src: 'NL_D24_10_009', if: ['state:filmband=ONE'], who: 'sam', text: 'Only one sheet left. Better save it for the Northlight pier.' },
      { src: 'NL_D24_10_010', if: ['state:filmband=NONE'], who: 'sam', text: 'All ten sheets gone. Mess wall’s looking pretty full, though—we’ll keep the rest of the trip in our heads.' },
      { src: 'NL_SS_D24_09_009', if: ['state:h2=TOOL_SECURED_RESOLVED'], who: 'sam', text: 'With the hold braced, it’s nice watching a lighthouse come up without thinking about straps down below.' },
      { src: 'NL_SS_D24_09_010', if: ['state:h2=INSPECTED_UNRESOLVED'], who: 'sam', text: 'Half my head’s still down on that loose frame, and then you look up and there’s a quiet lighthouse like that. Funny how both fit in the same day.' },
      { src: 'NL_SS_D24_09_011', if: ['state:h2=NOT_INSPECTED'], who: 'sam', text: 'Still feels a bit unsettled not having formally checked Hold 2 yet—then the shore lights come on out here and everything slows down.' }
    ],
    /* SS-D24-09 case 2 · no Cape Wren this evening (held at H0, or the view is not available) */
    inner_d24_09_plain: [
      { src: 'NL_SS_D24_09_012', if: ['!state:transited'], text: 'Dusk settles while the Cormorant holds outside Gull Cut. The deck is quiet, with warm light spilling from the mess porthole.' },
      { src: 'NL_SS_D24_09_013', if: ['state:transited'], text: 'Gull Cut is astern. The lighthouse is not available to view now; you can take a break in the mess.' }
    ],
    /* SS-D24-10 · night watch; Cape Wren’s light only where the ship really is at W0 */
    inner_d24_10_jonas: [
      { src: 'NL_SS_D24_10_001', if: ['state:cape'], text: 'Cape Wren’s light drops astern to starboard, sweeping across the dark water every few seconds. The wheelhouse settles under red night lamps as Jonas steps up to the wheel.' },
      { src: 'NL_SS_D24_10_002', if: ['!state:cape'], text: 'Night closes in around the channel, dark shore shadows pressing close outside the glass. The wheelhouse settles under red night lamps as Jonas takes the watch.' },
      { src: 'NL_D24_11_001', who: 'jonas', text: 'I have the wheel, Captain. Today’s logs are all filed on the chart table.' },
      { src: 'NL_D24_11_002', if: ['state:maint=BACKLOG'], who: 'jonas', text: 'Marek’s going to be straight back on the remaining work below at first light. Get some rest.' },
      { src: 'NL_D24_11_003', if: ['state:maint=CLEARED'], who: 'jonas', text: 'Rare night without an open work sheet hanging over the lower deck. Tomorrow morning might actually breathe a little.' }
    ],
    /* SS-D25-01 · the morning, by where the ship really is */
    inner_d25_01_open: [
      { src: 'NL_SS_D25_01_001', if: ['state:transited'], text: 'Day 25. Gull Cut lies astern now, and Sherrard Sound widens slightly under damp pine-scented air. With less than three days left to the Day 28 · 07:30 delivery target, today’s board feeds straight into the final run.' },
      { src: 'NL_SS_D25_01_005', if: ['!state:transited'], text: 'Day 25. Holding outside Gull Cut overnight cost time. The ship is still awaiting a lawful passage window, and today’s run needs reassessing.' }
    ],
    /* SS-D25-01 · the 07:30 review after a held night (shown only then). Holding does not move the ship */
    inner_d25_01_review: [
      { src: 'NL_SS_D25_01_006', text: 'Current passage conditions: {{gullCutConfirmedConditions}}. Still unconfirmed: {{gullCutUnknowns}}.' },
      { id: 'inner_d25_01_passage', kind: 'required', choice: [{ id: 'proceed', src: 'NL_SS_D25_01_007', when: ['state:gullcan.PROCEED'], text: 'Proceed through Gull Cut on the verified conditions.', do: [{ dayGull: 'PROCEED' }], then: [{ src: 'NL_SS_D25_01_010', text: 'Passage complete. The bow turns toward the next reach, and you record the actual transit time.' }] }, { id: 'hold', src: 'NL_SS_D25_01_009', when: ['state:gullcan.HOLD'], text: 'Remain on hold; log the delay and plan today’s work from the actual position.', do: [{ dayGull: 'HOLD' }] }] }
    ],
    /* SS-D25-01 · the briefing: Marek by the lock he is under (NL_D25_01_005 with the Core named), then the day’s new work */
    inner_d25_01_brief: [
      { src: 'NL_D25_01_002', who: 'jonas', text: 'Morning, Captain. Steady night—log’s on the chart table.' },
      { src: 'NL_D25_01_003', if: ['state:lock=FREE'], who: 'marek', text: 'Hold 2 and the sea-chest are both wrapped up, Captain. I’m free for whatever else you need today.' },
      { src: 'NL_D25_01_004', if: ['state:lock=LOCKED_SINGLE', 'state:lockdue.HOLD2', 'state:h2=NOT_INSPECTED'], who: 'marek', text: 'Hold 2 is into day three now, Captain. That job takes my primary shift first—I’ll head down, check what we have, and handle what the inspection turns up.' },
      { src: 'NL_D25_01_005', if: ['state:lock=LOCKED_SINGLE', 'state:lockdue.HOLD2', 'state:h2=INSPECTED_UNRESOLVED'], who: 'marek', text: '{{overdueSingleCoreName}} is into day three now, Captain. That has to take my shift first today—what gets signed off depends on the actual check and work down there.' },
      { src: 'NL_D25_01_005', if: ['state:lock=LOCKED_SINGLE', 'state:lockdue.SEA_CHEST'], who: 'marek', text: '{{overdueSingleCoreName}} is into day three now, Captain. That has to take my shift first today—what gets signed off depends on the actual check and work down there.' },
      { src: 'NL_D25_01_006', if: ['state:lock=LOCKED_DUAL_CHOOSE'], who: 'marek', text: 'Both Hold 2 and the sea-chest hit day three today, Captain. I only have one day shift—you’ll need to decide which one I take first. The other stays open as overdue.' },
      { src: 'NL_SS_D25_01_002', who: 'claire', text: 'We need to match the latest passage estimate against our water. Sam mentioned a batch of spare transit boxes waiting to be washed. Check what they’re for and where the wash water comes from before putting anything on a deferral list.' },
      { src: 'NL_SS_D25_01_003', who: 'claire', text: 'Also, coastal radio started airing the latest local notices. Essential navigation warnings still come through automatically, but if we want local work zones and callouts sorted cleanly, someone needs to sit on it.' },
      { src: 'NL_SS_D25_01_004', if: ['!state:deck=RESOLVED'], who: 'claire', text: 'Yesterday’s deck stowing isn’t finished yet—the remaining zone hits its Day 26 deadline tomorrow, so keep it on your radar.' }
    ],
    /* SS-D25-02 · the photo wall with Sam (only when the Cape Wren photograph was really taken) */
    inner_d25_02_wall: [
      { src: 'NL_SS_D25_02_001', if: ['state:photo.inner_photo_ss_d24_cape_wren'], who: 'sam', text: 'That slope looks smaller in the photo than it did yesterday.' },
      { id: 'inner_d25_02_wall_choice', kind: 'required', choice: [{ id: 'differ', src: 'NL_SS_D25_02_002', when: ['state:photo.inner_photo_ss_d24_cape_wren'], text: '“Always looks different from the rail.”', then: [{ src: 'NL_D25_02_002', who: 'sam', text: 'It developed even deeper than it looked yesterday. Keep it up there—once we’re back in port, it’ll show people what we saw out here.' }] }, { id: 'wrote', src: 'NL_SS_D25_02_003', when: ['state:photo.inner_photo_ss_d24_cape_wren'], text: '“At least you wrote the place down this time.”', then: [{ src: 'NL_SS_D25_02_004', who: 'sam', text: 'Sure did. Saves the four of us from naming four different spots next week.' }] }, { id: 'look', src: 'NL_SS_D25_02_005', when: ['state:photo.inner_photo_ss_d24_cape_wren'], text: 'Just look at the print without saying anything.' }] }
    ],
    /* SS-D25-02 · the wall without the Cape print: Sam on the shore cabin print if there is one, else the prints as they are */
    inner_d25_02_wall_plain: [
      { src: 'NL_D25_02_002', if: ['state:photo.inner_photo_ss_d24_shore_cabin'], who: 'sam', text: 'It developed even deeper than it looked yesterday. Keep it up there—once we’re back in port, it’ll show people what we saw out here.' },
      { src: 'NL_SS_D25_02_009', if: ['!state:photo.inner_photo_ss_d24_shore_cabin', '!state:film=10'], text: 'Earlier prints sit quietly on the corkboard.' },
      { src: 'NL_SS_D25_02_010', if: ['state:film=10'], text: 'A few empty pushpins and an old routing note sit on the corkboard.' }
    ],
    /* SS-D25-02 · coffee corner: Marek by the lock; the deck echo only after optimized stowing */
    inner_d25_02_coffee: [
      { src: 'NL_D25_02_004', if: ['state:lock=FREE'], who: 'marek', text: 'First morning I haven’t had to carry my cup down a ladder.' },
      { src: 'NL_D25_02_005', if: ['!state:lock=FREE'], text: 'Only his empty red thermos sits on the table where he left it in a hurry—he’s already at the companionway getting ready to head below.' },
      { src: 'NL_SS_D25_02_007', if: ['state:deck=RESOLVED', 'state:deckacc=OPTIMIZED_REACH'], text: 'On the doorway rack, yesterday’s coiled lines and dry bags hang cleanly under fresh labels, right within easy reach.' }
    ],
    /* SS-D25-02 · hotspot D, only while Marek is free before work */
    inner_d25_02_parts: [
      { src: 'NL_SS_D25_02_011', text: 'A small box of old parts sits in the toolbox. Marek rests his hand on the lid.' },
      { src: 'NL_SS_D25_02_012', who: 'captain', text: 'Are those still useful?' },
      { src: 'NL_SS_D25_02_013', who: 'marek', text: 'Some of them.' },
      { src: 'NL_SS_D25_02_014', who: 'captain', text: 'And the rest?' },
      { src: 'NL_SS_D25_02_015', who: 'marek', text: 'Till I remember to throw them out.' },
      { src: 'NL_SS_D25_02_016', who: 'captain', text: 'Not today, then.' },
      { src: 'NL_SS_D25_02_017', who: 'marek', text: 'Let’s get to work.' }
    ],
    /* SS-D25-02 · photo spot #3 */
    inner_d25_02_mist: [
      { id: 'inner_d25_02_mist_choice', kind: 'required', choice: [{ id: 'take', src: 'NL_D24_03_005', when: ['state:canphoto.inner_photo_ss_d25_channel_mist'], text: 'Take a Photo (Shared film left: {{sharedFilmRemaining}})', do: [{ dayPhoto: 'inner_photo_ss_d25_channel_mist' }] }, { id: 'no_film', src: 'NL_D24_03_006', when: ['state:film=0', '!state:photo.inner_photo_ss_d25_channel_mist'], text: 'Out of Film (Take a moment to look)' }, { id: 'skip', src: 'NL_D25_02_007', text: 'Skip Photo, Return' }] }
    ],
    /* SS-D25-04 · 13:30–14:00, work in progress only */
    inner_d25_04_progress: [
      { src: 'NL_SS_D25_04_001', if: ['state:on.MAREK=HOLD2'], who: 'marek', text: 'Working through Hold 2 step by step, Captain. Once the cross-brace is tight I’ll double-check the sheet—nothing’s signed until it’s done.' },
      { src: 'NL_SS_D25_04_002', if: ['state:on.MAREK=SEA_CHEST', 'state:sc1e'], who: 'marek', text: 'Filter was already cleared earlier, so I’m straight on the cooling-flow gauges. I’ll come up to sign once the readings hold.' },
      { src: 'NL_SS_D25_04_003', if: ['state:on.MAREK=SEA_CHEST', '!state:sc1e'], who: 'marek', text: 'Filter’s clear and going back together now; cooling-flow check next. I’ll sign off once both stages are through.' },
      { src: 'NL_SS_D25_04_004', if: ['!state:team.FRESHWATER_PLAN=NONE'], text: 'Reserve gauge logs, consumption sheets, and passage tables spread across one corner of the chart table, a faint mug ring marking the paper edge as the numbers come together.' },
      { src: 'NL_SS_D25_04_005', if: ['!state:team.COASTAL_RADIO=NONE'], text: 'Local place names, work hours, and call signs drift intermittently from the handset while a pen scratches steadily across the pad.' }
    ],
    /* SS-D25-05 / 06 · the afternoon settlement: maintenance, deck, the six freshwater states, the radio watch by what was actually received, the operational candidates. No Recovery is played: no Incident story is approved */
    inner_d25_05_results: [
      { src: 'NL_D25_06_001', if: ['state:res.HOLD2=RESOLVED', 'state:h2e=NOT_INSPECTED'], who: 'marek', text: 'Checked down there today, Captain—turned out the third support bay had about six millimeters of lateral looseness. Tool bracing’s done and logged now, though nobody’s opened the crate to check the instruments inside.' },
      { src: 'NL_D25_06_002', if: ['state:res.HOLD2=RESOLVED', '!state:h2e=NOT_INSPECTED', 'state:sc=RESOLVED'], who: 'marek', text: 'Hold 2’s braced and signed off. With the sea-chest already behind us, I might actually drink a hot mug of tea sitting down tomorrow—assuming nothing else decides to shake loose overnight.' },
      { src: 'NL_D25_06_009', if: ['state:res.HOLD2=RESOLVED', '!state:h2e=NOT_INSPECTED', 'state:sc=OPEN'], who: 'marek', text: 'Hold 2’s braced and logged. One heavy job off the list, anyway. The sea-chest is still waiting below, so I’m not putting the coveralls away just yet.' },
      { src: 'NL_D25_06_003', if: ['state:on.MAREK=HOLD2', '!state:res.HOLD2=RESOLVED'], who: 'marek', text: 'Hold 2 took my shift today, Captain. I’ve logged the inspection and tool work that actually got done; the unsigned stage stays open in the log.' },
      { src: 'NL_D25_06_004', if: ['state:res.SEA_CHEST=RESOLVED', 'state:sc1e', 'state:stageday.SEA_CHEST.CLEAN_FILTER=24'], who: 'marek', text: 'No need to pull the filter again since it was cleaned earlier. I finished the cooling-flow check and signed the whole job off, Captain. Won’t be hanging over us tomorrow.' },
      { src: 'NL_SS_D25_05_029', if: ['state:res.SEA_CHEST=RESOLVED', 'state:sc1e', 'state:stageday.SEA_CHEST.CLEAN_FILTER=23'], who: 'marek', text: 'The filter was already cleared earlier, so no need to pull it again. I finished the cooling-flow check and signed the whole job off, Captain. Won’t be hanging over us tomorrow.' },
      { src: 'NL_D25_06_005', if: ['state:res.SEA_CHEST=RESOLVED', '!state:sc1e'], who: 'marek', text: 'Filter cleaning and cooling-flow check are both wrapped up, Captain—sea-chest is signed off. Won’t be hanging over us tomorrow.' },
      { src: 'NL_D25_06_006', if: ['state:on.MAREK=SEA_CHEST', '!state:res.SEA_CHEST=RESOLVED'], who: 'marek', text: 'Sea-chest took my primary shift today, Captain. Completed stages keep their records; whatever isn’t signed off stays on tomorrow’s maintenance sheet.' },
      { src: 'NL_D25_06_007', if: ['state:lockwas=LOCKED_DUAL_CHOOSE', 'state:lockchose=HOLD2', 'state:sc=OPEN'], text: 'A quiet line sits at the foot of the log: {{queuedCoreName}} remains unresolved and enters the overdue queue at the end of Day 25, carrying into Day 26.' },
      { src: 'NL_D25_06_007', if: ['state:lockwas=LOCKED_DUAL_CHOOSE', 'state:lockchose=SEA_CHEST', '!state:h2=TOOL_SECURED_RESOLVED'], text: 'A quiet line sits at the foot of the log: {{queuedCoreName}} remains unresolved and enters the overdue queue at the end of Day 25, carrying into Day 26.' },
      { src: 'NL_SS_D25_05_001', if: ['state:res.DECK_TIDY=RESOLVED', 'state:by.DECK_TIDY=SAM'], who: 'sam', text: 'Cleared the rest of yesterday’s section. Everyday gear’s right within reach and the working lanes are wide open.' },
      { src: 'NL_SS_D25_05_002', if: ['state:res.DECK_TIDY=RESOLVED', 'state:by.DECK_TIDY=MAREK'], who: 'marek', text: 'Everything left is lashed down tight with plenty of working room. Won’t be tripping over stray crates during arrival prep.' },
      { src: 'NL_SS_D25_05_003', if: ['state:res.DECK_TIDY=RESOLVED', 'state:by.DECK_TIDY=CAPTAIN'], text: 'You finish stowing and lashing the leftover zone by priority and update the deck list.' },
      { src: 'NL_SS_D25_05_004', if: ['state:res.DECK_TIDY=RESOLVED', 'state:by.DECK_TIDY=CLAIRE'], who: 'claire', text: 'Worked straight down yesterday’s remaining list, tagged and logged every piece. Everything matches the sheet now.' },
      { src: 'NL_SS_D25_05_005', if: ['state:res.DECK_TIDY=OPEN'], text: 'Progress on the remaining deck section is saved; the task reaches its Day 26 deadline tomorrow.' },
      { src: 'NL_SS_D25_05_030', if: ['state:water=UNASSIGNED'], text: 'No one was assigned to reconcile freshwater reserves today; the task remains open (Due Day 27).' },
      { src: 'NL_SS_D25_05_022', if: ['state:water=ASSIGNED_DATA_INSUFFICIENT'], text: 'Key verification figures are still missing from the table. You log what’s confirmed alongside the gaps and hold off signing a complete plan; work carries forward (Due Day 27).' },
      { src: 'NL_SS_D25_05_033', if: ['state:water=VERIFIED_NO_FEASIBLE_PLAN'], text: 'Reserve, usage and remaining passage have been checked, but no available plan currently meets the reserve target. Log the projected shortfall and keep the task open.' },
      { src: 'NL_SS_D25_05_006', if: ['state:res.FRESHWATER_PLAN=OPEN', 'state:did.FRESHWATER_PLAN.GATHER_AND_VERIFY', 'state:by.FRESHWATER_PLAN=CAPTAIN'], text: 'You lay the tank gauges beside the passage tables and cross out the double-counted entries one by one. The verified figures are ready—all that remains is signing off the operating plan.' },
      { src: 'NL_SS_D25_05_007', if: ['state:res.FRESHWATER_PLAN=OPEN', 'state:did.FRESHWATER_PLAN.GATHER_AND_VERIFY', 'state:by.FRESHWATER_PLAN=SAM'], who: 'sam', text: 'I separated the uses. The spare boxes and their cleaning plan have been checked too. The sheet shows whether they can wait.' },
      { src: 'NL_SS_D25_05_008', if: ['state:res.FRESHWATER_PLAN=OPEN', 'state:did.FRESHWATER_PLAN.GATHER_AND_VERIFY', 'state:by.FRESHWATER_PLAN=MAREK'], who: 'marek', text: 'Tank readings and usage records are checked. Measured values go in one column and passage estimates in another.' },
      { src: 'NL_SS_D25_05_009', if: ['state:res.FRESHWATER_PLAN=OPEN', 'state:did.FRESHWATER_PLAN.GATHER_AND_VERIFY', 'state:by.FRESHWATER_PLAN=CLAIRE'], who: 'claire', text: 'The cleaning allowance was counted twice. I found the original sheet and corrected it. This is the checked version.' },
      { src: 'NL_SS_D25_05_010', if: ['state:did.FRESHWATER_PLAN.GATHER_AND_VERIFY', 'state:by.FRESHWATER_PLAN=CLAIRE'], text: 'She draws a clean revision mark across the old draft rather than slipping it out of sight beneath the new one.' },
      { src: 'NL_SS_D25_05_011', if: ['state:did.FRESHWATER_PLAN.GATHER_AND_VERIFY'], text: 'Confirmed Reserve: {{waterConfirmedReserve}} | Recent Consumption: {{waterRecentUsage}} | Passage Basis: {{waterPassageBasis}} | Recheck Triggers: {{waterRecheckTriggers}}' },
      { src: 'NL_SS_D25_05_034', if: ['state:did.FRESHWATER_PLAN.GATHER_AND_VERIFY'], text: 'Projected reserve, normal: {{normalArrivalReserve}} | With cleaning deferred: {{deferredArrivalReserve}} | Target: {{arrivalReserveTarget}}' },
      { src: 'NL_SS_D25_05_023', if: ['state:res.COASTAL_RADIO=DONE', 'state:by.COASTAL_RADIO=SAM', 'state:lradio.E25-ALIAS', 'state:lradio.E25-LOCAL-02'], who: 'sam', text: 'They called it the Old Shed on the radio. Our local notes match it to the North Shore work site. It’s not a new site.' },
      { src: 'NL_SS_D25_05_024', if: ['state:res.COASTAL_RADIO=DONE', 'state:by.COASTAL_RADIO=SAM', 'state:lradio.E25-ALIAS', 'state:lradio.E25-LOCAL-02'], text: 'He writes the chart name beside the local callout without erasing the original phrasing.' },
      { src: 'NL_SS_D25_05_025', if: ['state:res.COASTAL_RADIO=DONE', 'state:by.COASTAL_RADIO=CLAIRE', 'state:lradio.E25-LOCAL-02'], who: 'claire', text: 'The original notice ran until 15:00. The 10:40 update extends it to 17:00. I kept the original and used the latest record in the summary.' },
      { src: 'NL_SS_D25_05_026', if: ['state:res.COASTAL_RADIO=DONE', 'state:by.COASTAL_RADIO=MAREK', 'state:lradio.E25-LOCAL-01'], who: 'marek', text: 'I pulled the relevant working hours and scope from the records we actually received. Kept the rest brief.' },
      { src: 'NL_SS_D25_05_027', if: ['state:res.COASTAL_RADIO=DONE', 'state:by.COASTAL_RADIO=CAPTAIN', 'state:lradio.E25-LOCAL-02'], text: 'You find the summary still uses the original 15:00 cutoff. You replace it with 17:00 from the 10:40 update, retaining the original record.' },
      { src: 'NL_SS_D25_05_036', if: ['state:res.COASTAL_RADIO=DONE', '!state:lradio.E25-LOCAL-02'], text: 'Only the received records are available. Unverified names or time windows remain open.' },
      { src: 'NL_SS_D25_05_028', if: ['state:res.COASTAL_RADIO=NONE'], text: 'No one was assigned to sort local coastal broadcasts today, so no extra local clues are logged; mandatory navigation safety warnings continue arriving normally.' },
      { src: 'NL_SS_OP_D25_O1_INTRO', if: ['state:res.25-O1=DONE'], text: 'Route activity notes gathered before dispatch are scattered across separate logs and need consolidating—without prematurely pulling in today’s unfinished radio results.' },
      { src: 'NL_SS_OP_D25_O1_CLA', if: ['state:res.25-O1=DONE', 'state:by.25-O1=CLAIRE'], who: 'claire', text: 'Sources, hours, and active boundaries are all reconciled—no risk of mixing up stretches.' },
      { src: 'NL_SS_OP_D25_O1_SAM', if: ['state:res.25-O1=DONE', 'state:by.25-O1=SAM'], who: 'sam', text: 'Put the local work habits next to the tide windows—makes it clear at a glance who’s actually out there and when.' },
      { src: 'NL_SS_OP_D25_O1_CAP', if: ['state:res.25-O1=DONE', 'state:by.25-O1=CAPTAIN'], text: 'You pull the work zones closest to the Cormorant’s track onto one reference page, skipping broader shore context.' },
      { src: 'NL_SS_OP_D25_O1_MAR', if: ['state:res.25-O1=DONE', 'state:by.25-O1=MAREK'], who: 'marek', text: 'Red-flagged every clearance limit and handling restriction. Kept the rest of the notes short.' },
      { src: 'NL_SS_OP_D25_O2_INTRO', if: ['state:res.25-O2=DONE'], text: 'Deck gear moved during stowing, and the formal supply ledger needs bringing in line with the new racks.' },
      { src: 'NL_SS_OP_D25_O2_CLA', if: ['state:res.25-O2=DONE', 'state:by.25-O2=CLAIRE'], who: 'claire', text: 'Actual positions, counts, and ledger entries match down the line. Skipped repeating the rows already synced yesterday.' },
      { src: 'NL_SS_OP_D25_O2_SAM', if: ['state:res.25-O2=DONE', 'state:by.25-O2=SAM'], who: 'sam', text: 'Reordered the ledger around how people actually pull gear on shift—one glance and you know where to walk.' },
      { src: 'NL_SS_OP_D25_O2_CAP', if: ['state:res.25-O2=DONE', 'state:by.25-O2=CAPTAIN'], text: 'You update the main gear positions and counts in the ledger, leaving minor items for later.' },
      { src: 'NL_SS_OP_D25_O2_MAR', if: ['state:res.25-O2=DONE', 'state:by.25-O2=MAREK'], who: 'marek', text: 'Tools and repair gear are matched accurately on the books; just ticked off the general supplies.' },
      { src: 'NL_SS_OP_D25_O3_INTRO', if: ['state:res.25-O3=DONE'], text: 'Manifests still show unmatched cargo accessories and outer tags that need reconciling—without opening the instrument crates.' },
      { src: 'NL_SS_OP_D25_O3_CLA', if: ['state:res.25-O3=DONE', 'state:by.25-O3=CLAIRE'], who: 'claire', text: 'Every accessory, tag, and crate number is paired cleanly. Instrument interiors remain logged as unopened.' },
      { src: 'NL_SS_OP_D25_O3_SAM', if: ['state:res.25-O3=DONE', 'state:by.25-O3=SAM'], who: 'sam', text: 'Grouped the accessories by unloading order and purpose so nobody’s scrambling at the pier.' },
      { src: 'NL_SS_OP_D25_O3_CAP', if: ['state:res.25-O3=DONE', 'state:by.25-O3=CAPTAIN'], text: 'You sort the high-priority accessories and tags first, keeping cross-reference notes brief.' },
      { src: 'NL_SS_OP_D25_O3_MAR', if: ['state:res.25-O3=DONE', 'state:by.25-O3=MAREK'], who: 'marek', text: 'Matched all the mounting brackets and technical fittings to their crates; grouped the plain packing gear roughly.' },
      { src: 'NL_SS_OP_D25_O4_INTRO', if: ['state:res.25-O4=DONE'], text: 'Open maintenance still calls for verifying technical-grade spares and separating confirmed stock from unverified parts.' },
      { src: 'NL_SS_OP_D25_O4_CLA', if: ['state:res.25-O4=DONE', 'state:by.25-O4=CLAIRE'], who: 'claire', text: 'Checked markings against actual shelf bins down the list and flagged the missing specs separately.' },
      { src: 'NL_SS_OP_D25_O4_MAR', if: ['state:res.25-O4=DONE', 'state:by.25-O4=MAREK'], who: 'marek', text: 'Matched sizes and pressure ratings to the open jobs—ready-to-use stock is up front, unverified parts set aside.' },
      { src: 'NL_SS_OP_D25_O4_SAM', if: ['state:res.25-O4=DONE', 'state:by.25-O4=SAM'], who: 'sam', text: 'Staged the boxes and tools within easy reach; left two technical specs flagged for verification rather than guessing.' },
      { src: 'NL_SS_OP_D25_O4_CAP', if: ['state:res.25-O4=DONE', 'state:by.25-O4=CAPTAIN'], text: 'You locate and mark the primary spares on the list, leaving detailed spec checks for when tools come out.' }
    ],
    /* SS-D25-05 · the freshwater plan: the player confirms one feasible plan, defers the batch, or leaves it unconfirmed (only shown when verification supports one or two plans) */
    inner_d25_05_water: [
      { src: 'NL_SS_D25_05_031', if: ['state:water=VERIFIED_SINGLE_PLAN'], text: 'Verification supports one workable operating plan: {{waterSinglePlanSummary}}.' },
      { id: 'inner_d25_05_water_choice', kind: 'required', choice: [{ id: 'confirm', src: 'NL_SS_D25_05_032', when: ['state:water=VERIFIED_SINGLE_PLAN', 'state:waterok.NORMAL'], text: 'Confirm this freshwater plan and sign off', do: [{ dayWater: 'NORMAL' }] }, { id: 'confirm_wider', src: 'NL_SS_D25_05_032', when: ['state:water=VERIFIED_SINGLE_PLAN', 'state:waterok.WIDER_MARGIN'], text: 'Confirm this freshwater plan and sign off', do: [{ dayWater: 'WIDER_MARGIN' }] }, { id: 'keep', src: 'NL_SS_D25_05_012', when: ['state:water=VERIFIED_TWO_PLANS'], text: 'Keep the original plan and review when the listed conditions change.', do: [{ dayWater: 'NORMAL' }], then: [{ src: 'NL_SS_D25_05_013', if: ['state:by.FRESHWATER_PLAN=SAM'], who: 'sam', text: 'Then let’s write out the actual uses. People follow a clear sheet better than a vague ‘go easy on the tap.‘' }, { src: 'NL_SS_D25_05_014', if: ['state:by.FRESHWATER_PLAN=MAREK'], who: 'marek', text: 'Works for me. If conditions shift, we recalculate—no pretending today’s sheet is carved in stone.' }, { src: 'NL_SS_D25_05_015', if: ['state:by.FRESHWATER_PLAN=CLAIRE'], who: 'claire', text: 'I’ll list the exact recheck triggers cleanly at the bottom.' }, { src: 'NL_SS_D25_05_016', if: ['state:by.FRESHWATER_PLAN=CAPTAIN'], text: 'You enter the normal plan and its recheck triggers into the log together.' }] }, { id: 'defer', src: 'NL_SS_D25_05_017', when: ['state:water=VERIFIED_TWO_PLANS'], text: 'Defer this batch of spare-box cleaning and mark it as outstanding.', do: [{ dayWater: 'WIDER_MARGIN' }], then: [{ src: 'NL_SS_D25_05_018', if: ['state:by.FRESHWATER_PLAN=SAM'], who: 'sam', text: 'All right. Keep the boxes separate; don’t count them as clean spares. Carry the job into the handover.' }, { src: 'NL_SS_D25_05_019', if: ['state:by.FRESHWATER_PLAN=MAREK'], who: 'marek', text: 'Just defer this batch. Essential drinking, hygiene and safety uses stay as planned.' }, { src: 'NL_SS_D25_05_020', if: ['state:by.FRESHWATER_PLAN=CLAIRE'], who: 'claire', text: 'I’ll keep the deferred list and the conditions for lifting it in two separate columns.' }, { src: 'NL_SS_D25_05_021', if: ['state:by.FRESHWATER_PLAN=CAPTAIN'], text: 'You note the exact deferrals beside the plan without turning it into a blanket restriction.' }] }, { id: 'leave', src: 'NL_SS_D25_05_035', text: 'Leave the plan unconfirmed; keep the verified figures.' }] }
    ],
    /* SS-D25-07 A · Sam and the film that is left (the Cape talk is remembered only if it happened at Cape Wren on Day 24) */
    inner_d25_07_sam: [
      { src: 'NL_SS_D25_07_001', if: ['state:filmband=SIX_PLUS', 'inner_sam_photo_talk_d24'], who: 'sam', text: 'Like we said out by Cape Wren yesterday, we still have {{sharedFilmRemaining}} sheets left—plenty to save for Northlight.' },
      { src: 'NL_D25_07_004', if: ['state:filmband=SIX_PLUS', '!inner_sam_photo_talk_d24'], who: 'sam', text: 'Still have {{sharedFilmRemaining}} sheets left in the pack. Figured we’d save a few for the Northlight pier.' },
      { src: 'NL_SS_D25_07_002', if: ['state:filmband=TWO_TO_FIVE', 'inner_sam_photo_talk_d24'], who: 'sam', text: 'Yesterday by the lighthouse we said we’d pick our shots—down to {{sharedFilmRemaining}} sheets now. Better keep at least one for Northlight.' },
      { src: 'NL_D25_07_006', if: ['state:filmband=TWO_TO_FIVE', '!inner_sam_photo_talk_d24'], who: 'sam', text: 'Down to {{sharedFilmRemaining}} sheets left. We should stretch them so there’s one left for Northlight.' },
      { src: 'NL_SS_D25_07_003', if: ['state:filmband=ONE', 'inner_sam_photo_talk_d24'], who: 'sam', text: 'Remember talking film by Cape Wren yesterday? Down to the very last sheet now—let’s save it for Northlight.' },
      { src: 'NL_D25_07_008', if: ['state:filmband=ONE', '!inner_sam_photo_talk_d24'], who: 'sam', text: 'Only one sheet left in the pack. Let’s save it for the Northlight pier.' },
      { src: 'NL_D25_07_009', if: ['state:filmband=NONE'], who: 'sam', text: 'All ten sheets used up. Glanced at the mess photo wall earlier, though—it’s pretty full. We’ll remember the approach by eye.' }
    ],
    /* SS-D25-07 B · Marek after shift, by what is really signed off; the deck echo only after optimized stowing */
    inner_d25_07_marek: [
      { src: 'NL_SS_D25_07_004', if: ['state:maint=CLEARED'], text: 'Marek comes through the mess after shift, sets his red thermos squarely on the table, and pulls out a chair.' },
      { src: 'NL_SS_D25_07_005', if: ['state:maint=CLEARED'], who: 'marek', text: 'No half-finished repair left on the books tonight.' },
      { src: 'NL_SS_D25_07_006', if: ['!state:maint=CLEARED', 'state:on.MAREK=HOLD2', 'state:res.HOLD2=RESOLVED'], text: 'Marek pauses by the mess doorway, wiping his hands dry with his red thermos tucked under one arm, matter-of-fact.' },
      { src: 'NL_SS_D25_07_007', if: ['!state:maint=CLEARED', 'state:on.MAREK=HOLD2', 'state:res.HOLD2=RESOLVED'], who: 'marek', text: 'Today’s job is done. The next one’s still in the log—I’ll pick it up tomorrow.' },
      { src: 'NL_SS_D25_07_006', if: ['!state:maint=CLEARED', 'state:on.MAREK=SEA_CHEST', 'state:res.SEA_CHEST=RESOLVED'], text: 'Marek pauses by the mess doorway, wiping his hands dry with his red thermos tucked under one arm, matter-of-fact.' },
      { src: 'NL_SS_D25_07_007', if: ['!state:maint=CLEARED', 'state:on.MAREK=SEA_CHEST', 'state:res.SEA_CHEST=RESOLVED'], who: 'marek', text: 'Today’s job is done. The next one’s still in the log—I’ll pick it up tomorrow.' },
      { src: 'NL_SS_D25_07_010', if: ['!state:maint=CLEARED', '!state:res.HOLD2=RESOLVED', '!state:res.SEA_CHEST=RESOLVED'], text: 'Marek passes through the mess with his red thermos, steady and matter-of-fact: “Today’s progress is in the log. Whatever wasn’t signed off stays open for tomorrow.”' },
      { src: 'NL_SS_D25_07_008', if: ['state:deck=RESOLVED', 'state:deckacc=OPTIMIZED_REACH'], text: 'Spare line clips and waterproof lamps hang neatly on the cleared companionway hooks, ready to grab without digging through crates.' }
    ],
    /* SS-D25-07 C · Jonas before the night watch */
    inner_d25_07_jonas: [
      { src: 'NL_D25_07_010', text: 'Night lamps come on as Jonas climbs to the wheelhouse with a fresh mug of coffee, getting ready to take the night watch.' },
      { src: 'NL_D25_07_011', who: 'jonas', text: 'Almost time to take over. Funny thing—every time we get within two days of port, the ship goes quieter. Nobody’s even sighted the pier yet, and half the crew’s already packing in their heads.' },
      { src: 'NL_SS_D25_07_011', if: ['!state:lockwas=FREE'], who: 'jonas', text: 'That red mug of Marek’s goes wherever he does. A hot drink has to wait until the work’s done.' },
      { src: 'NL_SS_D25_07_012', if: ['state:lockwas=FREE'], who: 'jonas', text: 'Not as much old work hanging over the engine room today. Hope he gets a hot cup of tea.' },
      { src: 'NL_SS_D25_07_009', who: 'jonas', text: 'Same coastline—all trees and rock in daylight, then after dark it’s just water noise and a couple of scattered lights. Get some sleep, Captain.' }
    ],
    /* SS-D25-08 · the Captain’s log (live values from the Campaign State); NL_SS_D25_08_010 (open recovery) is not reachable: no Incident is approved */
    inner_d25_08_log: [
      { src: 'NL_SS_D25_08_001', if: ['state:transited'], text: 'Day 25 · Night · Sherrard Sound — The channel widens as dark shore shadows slide steadily astern. The Cormorant holds her northerly heading with just over two days remaining to the Day 28 · 07:30 delivery target.' },
      { src: 'NL_SS_D25_08_012', if: ['!state:transited'], text: 'Day 25 · Night · Sherrard Sound — Still holding outside Gull Cut. Position and delay are logged; the delivery target remains Day 28 · 07:30.' },
      { src: 'NL_SS_D25_08_002', text: 'Below-Decks Maintenance: {{d25WorkSummary}}' },
      { src: 'NL_SS_D25_08_003', text: 'Deck Gear Stowing: {{d25DeckSummary}}' },
      { src: 'NL_SS_D25_08_004', text: 'Freshwater Plan: {{d25WaterSummary}}' },
      { src: 'NL_SS_D25_08_005', text: 'Coastal Radio & Route Notes: {{d25RadioSummary}}' },
      { src: 'NL_SS_D25_08_006', text: 'Gull Cut Transit: {{d25GullCutSummary}}' },
      { src: 'NL_SS_D25_08_007', if: ['state:maint=BACKLOG'], text: '{{queuedCoreName}} enters the overdue queue carrying into Day 26 and must be prioritized with downstream operational consequences.' },
      { src: 'NL_SS_D25_08_008', if: ['!state:deck=RESOLVED'], text: 'Non-essential deck gear stowing hits its Day 26 deadline tomorrow; finish the remaining scope.' },
      { src: 'NL_SS_D25_08_009', if: ['!state:water=RESOLVED'], text: 'Freshwater reserve and passage plan remains incomplete; finish before the Day 27 deadline.' },
      { src: 'NL_SS_D25_08_011', if: ['state:maint=CLEARED', 'state:deck=RESOLVED', 'state:water=RESOLVED', 'state:transited'], text: 'Current core jobs are signed off and filed; the ship enters the final coastal stretch with a clean board.' },
      { src: 'NL_D25_08_011', if: ['state:transited'], text: 'You close the logbook and switch off the chart-table lamp. Below decks, the diesel hums evenly as the Cormorant holds north.' },
      { src: 'NL_SS_D25_08_013', if: ['!state:transited'], text: 'You close the log and switch off the chart-table lamp. Jonas takes the watch; the ship remains in the holding area.' }
    ]
  },

  /* ── This route's texts for the shared board, results, Journal (`_jr_`), live values (`_val_`), the passage's authored checks (`_gull_obs_` / `_gull_unk_`) and photo captions. ── */
  prompts: {
    inner_d24_board_when: 'Day 24 · 09:00 ST',
    inner_d25_board_when: 'Day 25 · 09:00 ST',
    inner_board_confirm: 'Confirm Assignments & Advance',
    inner_card_h2_inspect_t: 'Hold 2: Inspect & Secure',
    inner_card_h2_inspect_b: 'Hold 2 has not had a formal inspection yet. Check the crates and support structure and secure as needed. If left unfinished today, it becomes mandatory tomorrow. Eligible: Sam (inspection and temporary securing; cannot complete structural tool securing) / Marek (structural inspection and tool securing); Hold 2 accepts up to 2 crew: Sam + Marek, Sam + Captain (Captain assist only), or Marek + Captain (Captain assist only).',
    inner_card_h2_secure_t: 'Hold 2: Tool-Secure Support Frame',
    inner_card_h2_secure_b: 'Yesterday’s inspection found 6 mm of lateral looseness in the support frame, not yet tool-secured. If left unfinished today, it becomes mandatory tomorrow. Tool securing requires Marek (Captain may join as second crew to assist).',
    inner_card_sc_t: 'Sea-Chest Maintenance',
    inner_card_sc_half_b: 'Filter was cleaned and reassembled yesterday; cooling-flow check still pending. If left unfinished today, it becomes mandatory tomorrow. Eligible: Marek only.',
    inner_card_sc_full_b: 'Requires both filter cleaning/reassembly and cooling-flow check. If left unfinished today, it becomes mandatory tomorrow. Eligible: Marek only.',
    inner_card_deck24_t: 'Non-Essential Deck Gear Stowing',
    inner_card_deck24_b: 'The designated spare gear is already secured and clear of passageways. Sort, label and improve access by Day 26. Report and address any immediate hazard separately.',
    inner_card_shore_t: 'Shoreline & Local Visibility Log',
    inner_card_shore_b: 'Headlands and localized fog bands keep cutting landmarks in and out. Run continuous position, timestamp, and visibility observations to support this afternoon’s channel passage.',
    inner_card_o24_1_t: 'Coastal Observation Gear Check',
    inner_card_o24_1_b: 'Coastal watch demands are up, and current inventory doesn’t confirm whether designated optics and spares are serviceable. Inspect, verify, and log usable vs. backup sets.',
    inner_card_o24_2_t: 'Spare Maintenance Supplies Locator',
    inner_card_o24_2_b: 'Unresolved maintenance remains on the board, and exact locations, counts, and markings for required spare parts haven’t been verified. Locate, count, and label.',
    inner_card_o24_3_t: 'Handover Log Timestamp Audit',
    inner_card_o24_3_b: 'Two logged records have missing timestamps or source entries. Trace the original sheets, fill in provenance, and note which discrepancies are explained.',
    inner_card_o24_4_t: 'Designated Small-Items Moisture Stowing',
    inner_card_o24_4_b: 'Coastal dampness is setting in; a specific batch of paper tags, wrappings, and small attachments needs dry stowing and updated location notes.',
    inner_card_deck25_t: 'Deck Gear Stowing Wrap-Up',
    inner_card_deck25_b: 'Finish clearing, lashing, and marking the remaining deck scope left over from yesterday.',
    inner_card_water_t: 'Freshwater Reserves & Passage Plan',
    inner_card_water_b: 'Verify usable freshwater reserves, recent consumption, and remaining passage needs to produce an actionable plan.',
    inner_card_radio_t: 'Latest Coastal Radio Notices',
    inner_card_radio_b: 'Monitor and sort local coastal radio notices, checking timestamps, active zones, and local work names. Essential safety notices are still received if unassigned.',
    inner_card_o25_1_t: 'Route Work-Zone Notes Compilation',
    inner_card_o25_1_b: 'Existing route activity notes are scattered across several sheets. Consolidate positions, hours, and validity into a single reference.',
    inner_card_o25_2_t: 'Supply Access Ledger Sync',
    inner_card_o25_2_b: 'Gear locations shifted after stowing, but the formal ledger isn’t synced yet. Check new positions and update counts.',
    inner_card_o25_3_t: 'Cargo Accessories & Tagging',
    inner_card_o25_3_b: 'Records show remaining loose cargo accessories and outer tags that need matching and logging—without opening instrument crates.',
    inner_card_o25_4_t: 'Technical Spare Supplies Locator',
    inner_card_o25_4_b: 'Open technical maintenance still requires verifying specific spare specs, separating confirmed usable parts from unverified stock.',
    inner_card_lock_single: 'This inherited maintenance task has entered its mandatory shift today. Marek is assigned to cover it; actual completion will be settled this afternoon based on work performed.',
    inner_card_lock_dual: 'Both Hold 2 and the sea-chest have entered their mandatory shift today. Marek can only take one primary job per day—choose which he prioritizes first.',
    inner_card_choose_h2: 'Prioritize Hold 2',
    inner_card_choose_sc: 'Prioritize Sea-Chest',
    inner_res_h2_done: 'Completed — Hold 2 has been tool-secured; this Core will not lock Marek on Day 25.',
    inner_res_h2_done_d25: 'Completed — Hold 2 has been tool-secured',
    inner_res_h2_open: 'Inspection complete — Marek’s tool securing is still pending; if unresolved at day end, Day 25 mandatory assignment applies.',
    inner_res_sc_done: 'Completed — Sea-chest filter and cooling-flow stages are signed off.',
    inner_res_sc_stage1: 'Filter cleaned and reassembled (Stage 1 complete); cooling flow pending.',
    inner_res_deck_done: 'Completed — the designated deck gear is stowed, lashed and marked.',
    inner_res_deck_open: 'Part of the deck scope is stowed; the remaining scope is marked on the sheet (due Day 26).',
    inner_res_shore_done: 'Shoreline and local visibility observations are logged against the ship’s position and time.',
    inner_res_water_open: 'Freshwater figures gathered; the plan is not signed off yet (due Day 27).',
    inner_res_radio_done: 'Local coastal radio notices received today are sorted and logged.',
    inner_res_op_done: 'Completed — the full scope of this task is done.',
    inner_results_go: 'Continue',
    inner_wall_empty: 'A few empty pushpins and an old routing note sit on the corkboard.',
    inner_d24_results_when: 'Day 24 · {{dayResultsFrom}}–{{dayResultsTo}} ST',
    inner_d25_results_when: 'Day 25 · {{dayResultsFrom}}–{{dayResultsTo}} ST',
    inner_rec_jonas: 'Jonas’s night watch report',
    inner_rec_shore: 'Shoreline & visibility log',
    inner_rec_water: 'Freshwater verification sheet',
    inner_rec_radio: 'Local radio log',
    inner_jr_task_hold2: 'Hold 2: Tool-Secure Support Frame',
    inner_jr_task_sea_chest: 'Sea-Chest Maintenance',
    inner_jr_task_deck_tidy: 'Non-Essential Deck Gear Stowing',
    inner_jr_task_shoreline_vis: 'Shoreline & Local Visibility Log',
    inner_jr_task_freshwater_plan: 'Freshwater Reserves & Passage Plan',
    inner_jr_task_coastal_radio: 'Latest Coastal Radio Notices',
    inner_jr_task_24_o1: 'Coastal Observation Gear Check',
    inner_jr_task_24_o2: 'Spare Maintenance Supplies Locator',
    inner_jr_task_24_o3: 'Handover Log Timestamp Audit',
    inner_jr_task_24_o4: 'Designated Small-Items Moisture Stowing',
    inner_jr_task_25_o1: 'Route Work-Zone Notes Compilation',
    inner_jr_task_25_o2: 'Supply Access Ledger Sync',
    inner_jr_task_25_o3: 'Cargo Accessories & Tagging',
    inner_jr_task_25_o4: 'Technical Spare Supplies Locator',
    inner_jr_res_hold2_resolved: 'Completed — Hold 2 has been tool-secured; this Core will not lock Marek on Day 25.',
    inner_jr_res_hold2_open: 'Inspection complete — Marek’s tool securing is still pending; if unresolved at day end, Day 25 mandatory assignment applies.',
    inner_jr_res_sea_chest_resolved: 'Completed — Sea-chest filter and cooling-flow stages are signed off.',
    inner_jr_res_sea_chest_open: 'Filter cleaned and reassembled (Stage 1 complete); cooling flow pending.',
    inner_jr_res_deck_tidy_resolved: 'Completed — the designated deck gear is stowed, lashed and marked.',
    inner_jr_res_deck_tidy_open: 'Part of the deck scope is stowed; the remaining scope is marked on the sheet (due Day 26).',
    inner_jr_res_shoreline_vis_done: 'Shoreline and local visibility observations are logged against the ship’s position and time.',
    inner_jr_res_freshwater_plan_open: 'Freshwater figures gathered; the plan is not signed off yet (due Day 27).',
    inner_jr_res_coastal_radio_done: 'Local coastal radio notices received today are sorted and logged.',
    inner_jr_res_24_o1_done: 'Completed — the full scope of this task is done.',
    inner_jr_res_24_o2_done: 'Completed — the full scope of this task is done.',
    inner_jr_res_24_o3_done: 'Completed — the full scope of this task is done.',
    inner_jr_res_24_o4_done: 'Completed — the full scope of this task is done.',
    inner_jr_res_25_o1_done: 'Completed — the full scope of this task is done.',
    inner_jr_res_25_o2_done: 'Completed — the full scope of this task is done.',
    inner_jr_res_25_o3_done: 'Completed — the full scope of this task is done.',
    inner_jr_res_25_o4_done: 'Completed — the full scope of this task is done.',
    inner_val_na: 'N/A',
    inner_val_minutes: '{n} min',
    inner_val_litres: '{l} L',
    inner_val_ship_time: 'Day {day} {time} ST',
    inner_val_gull_next_wait: 'routine wheelhouse check at {time}',
    inner_val_gull_next_review: 'Day {day} {time} review',
    inner_val_water_reserve: '{l} L usable (measured {time})',
    inner_val_water_usage: '{l} L/day; cleaning batch {batch} L counted separately',
    inner_val_water_basis: 'forecast arrival Day {day} {time} ST, {h} h of passage remaining from the measurement',
    inner_val_water_basis_none: 'no passage forecast yet (still holding); no projection is made',
    inner_val_water_triggers: 'arrival 6 h later or more; a same-time shortfall of {short} L; a projected reserve below {l} L; any material change',
    inner_val_water_plan_normal: 'the normal plan, {l} L projected at arrival',
    inner_val_water_plan_wider_margin: 'the wider-margin plan with the cleaning batch deferred, {l} L projected at arrival',
    inner_val_core_hold2: 'Hold 2',
    inner_val_core_sea_chest: 'The sea-chest',
    inner_val_work_hold2_done: 'Hold 2 signed off.',
    inner_val_work_hold2_open: 'Hold 2 open ({stages} of {of} stages signed).',
    inner_val_work_sea_chest_done: 'Sea-chest signed off.',
    inner_val_work_sea_chest_open: 'Sea-chest open ({stages} of {of} stages signed).',
    inner_val_deck_resolved: 'stowed, lashed and marked.',
    inner_val_deck_partial: 'part of the scope stowed; the rest is due Day 26.',
    inner_val_deck_open: 'not started; due Day 26.',
    inner_val_deck_none: '—',
    inner_val_water_sum_unassigned: 'not assigned today; due Day 27.',
    inner_val_water_sum_assigned_data_insufficient: 'verification incomplete (no passage forecast); due Day 27.',
    inner_val_water_sum_verified_no_feasible_plan: 'verified; no plan meets the reserve target yet; due Day 27.',
    inner_val_water_sum_verified_single_plan: 'verified, one workable plan; not signed off; due Day 27.',
    inner_val_water_sum_verified_two_plans: 'verified, two workable plans; not signed off; due Day 27.',
    inner_val_water_sum_resolved: 'signed off: {mode}{deferred}.',
    inner_val_water_sum_none: '—',
    inner_val_water_mode_normal: 'normal plan',
    inner_val_water_mode_wider_margin: 'wider margin',
    inner_val_water_deferred: '; cleaning batch deferred and outstanding',
    inner_val_radio_sum_done: '{n} local broadcast(s) received and sorted.',
    inner_val_radio_sum_none: 'no local watch kept; {n} broadcast(s) on the log, safety warnings as usual.',
    inner_val_gull_sum_passed: 'passed, clear of the exit at Day {day} {time} ST.',
    inner_val_gull_sum_held: 'holding at H0; next review Day {day} {time} ST.',
    inner_gull_obs_ev_ss_gull_a_normal_24_980: 'Both entrance reference marks are visible; the latest position check agrees with the chart. The local mist does not obscure the marks used by this passage plan.',
    inner_gull_unk_ev_ss_gull_a_normal_24_980: 'Conditions beyond the bend have not been directly observed; current position and propulsion still require a check before entry.',
    inner_gull_obs_ev_ss_gull_a_normal_24_1000: 'Both entrance reference marks are visible; the latest position check agrees with the chart. The local mist does not obscure the marks used by this passage plan.',
    inner_gull_unk_ev_ss_gull_a_normal_24_1000: 'Conditions beyond the bend have not been directly observed; current position and propulsion still require a check before entry.',
    inner_gull_obs_ev_ss_gull_a_normal_24_1020: 'Both entrance reference marks are visible; the latest position check agrees with the chart. The local mist does not obscure the marks used by this passage plan.',
    inner_gull_unk_ev_ss_gull_a_normal_24_1020: 'Conditions beyond the bend have not been directly observed; current position and propulsion still require a check before entry.',
    inner_gull_obs_ev_ss_gull_a_normal_25_450: 'Both entrance reference marks are visible; the latest position check agrees with the chart. The local mist does not obscure the marks used by this passage plan.',
    inner_gull_unk_ev_ss_gull_a_normal_25_450: 'Conditions beyond the bend have not been directly observed; current position and propulsion still require a check before entry.',
    inner_gull_obs_ev_ss_gull_b_temporary_24_980: 'Local mist obscures the inner entrance mark. The outer mark is visible, but the available position record does not confirm the approach line used in this ship’s plan.',
    inner_gull_unk_ev_ss_gull_b_temporary_24_980: 'Conditions beyond the bend have not been directly observed; current position and propulsion still require a check before entry.',
    inner_gull_obs_ev_ss_gull_b_temporary_24_1000: 'The outer mark remains visible and the inner mark is still obscured. The latest position check has not supplied the missing reference for the original plan.',
    inner_gull_unk_ev_ss_gull_b_temporary_24_1000: 'Conditions beyond the bend have not been directly observed; current position and propulsion still require a check before entry.',
    inner_gull_obs_ev_ss_gull_b_temporary_24_1020: 'The mist has moved off the entrance reference line. Both marks are visible again, and the fresh position check agrees with the planned approach.',
    inner_gull_unk_ev_ss_gull_b_temporary_24_1020: 'Conditions beyond the bend have not been directly observed; current position and propulsion still require a check before entry.',
    inner_gull_obs_ev_ss_gull_b_temporary_25_450: 'Both entrance reference marks are visible; the latest position check agrees with the chart. The local mist does not obscure the marks used by this passage plan.',
    inner_gull_unk_ev_ss_gull_b_temporary_25_450: 'Conditions beyond the bend have not been directly observed; current position and propulsion still require a check before entry.',
    inner_gull_obs_ev_ss_gull_c_recover_next_day_24_980: 'Local mist obscures the inner entrance mark. The outer mark is visible, but the available position record does not confirm the approach line used in this ship’s plan.',
    inner_gull_unk_ev_ss_gull_c_recover_next_day_24_980: 'Conditions beyond the bend have not been directly observed; current position and propulsion still require a check before entry.',
    inner_gull_obs_ev_ss_gull_c_recover_next_day_24_1000: 'The outer mark remains visible and the inner mark is still obscured. The latest position check has not supplied the missing reference for the original plan.',
    inner_gull_unk_ev_ss_gull_c_recover_next_day_24_1000: 'Conditions beyond the bend have not been directly observed; current position and propulsion still require a check before entry.',
    inner_gull_obs_ev_ss_gull_c_recover_next_day_24_1020: 'The outer mark remains visible and the inner mark is still obscured. The latest position check has not supplied the missing reference for the original plan.',
    inner_gull_unk_ev_ss_gull_c_recover_next_day_24_1020: 'Conditions beyond the bend have not been directly observed; current position and propulsion still require a check before entry.',
    inner_gull_obs_ev_ss_gull_c_recover_next_day_25_450: 'The mist has moved off the entrance reference line. Both marks are visible again, and the fresh position check agrees with the planned approach.',
    inner_gull_unk_ev_ss_gull_c_recover_next_day_25_450: 'Conditions beyond the bend have not been directly observed; current position and propulsion still require a check before entry.',
    inner_gull_obs_ev_ss_gull_c_persist_next_day_24_980: 'Local mist obscures the inner entrance mark. The outer mark is visible, but the available position record does not confirm the approach line used in this ship’s plan.',
    inner_gull_unk_ev_ss_gull_c_persist_next_day_24_980: 'Conditions beyond the bend have not been directly observed; current position and propulsion still require a check before entry.',
    inner_gull_obs_ev_ss_gull_c_persist_next_day_24_1000: 'The outer mark remains visible and the inner mark is still obscured. The latest position check has not supplied the missing reference for the original plan.',
    inner_gull_unk_ev_ss_gull_c_persist_next_day_24_1000: 'Conditions beyond the bend have not been directly observed; current position and propulsion still require a check before entry.',
    inner_gull_obs_ev_ss_gull_c_persist_next_day_24_1020: 'The outer mark remains visible and the inner mark is still obscured. The latest position check has not supplied the missing reference for the original plan.',
    inner_gull_unk_ev_ss_gull_c_persist_next_day_24_1020: 'Conditions beyond the bend have not been directly observed; current position and propulsion still require a check before entry.',
    inner_gull_obs_ev_ss_gull_c_persist_next_day_25_450: 'The outer mark remains visible and the inner mark is still obscured. The latest position check has not supplied the missing reference for the original plan.',
    inner_gull_unk_ev_ss_gull_c_persist_next_day_25_450: 'Conditions beyond the bend have not been directly observed; current position and propulsion still require a check before entry.',
    inner_photo_inner_photo_ss_d24_shore_cabin: 'Shore cabin beyond the headland',
    inner_photo_inner_photo_ss_d24_cape_wren: 'Cape Wren lighthouse',
    inner_photo_inner_photo_ss_d25_channel_mist: 'Morning Channel Mist'
  }
};
