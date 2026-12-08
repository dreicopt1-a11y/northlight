/* content/route-outer.js */
/*
 * Northlight — Outer Pelagic: everything that happens ONLY on this route (English).
 *
 * THIS ROUTE'S FILES (a change to this route stays inside them):
 *   content/route-outer.js        scenes, dialogues, notes, inspects, prompts (this file)
 *   content/route-outer.zh.js     the same ids in Simplified Chinese
 *   src/art/route-outer.art.js    scenery of this route
 *   src/audio/route-outer.recordings.js   recordings of this route (files under assets/audio/route-outer/)
 * The other route (Sherrard Sound: route-inner) has the same four files. Shared story, rules and code are NOT edited from here:
 * tests/route_boundaries.py checks it, and on a branch named `route-outer/...` refuses any other changed file.
 *
 * IDS  Every scene, dialogue, note, inspect and prompt id in this file starts with `d24_outer` or `outer_`.
 *
 * [Phase 4.2 · Outer Pelagic Days 24–25, playable] Source: the V3.3 bilingual narrative package (20 beats, D24-00 … D25-08;
 * string ids NL_D24_… / NL_D25_…) and its Integration Contract. Every line taken from it carries `src: '<string id>'`;
 * its text is the catalogue text with the approved corrections of 2026-11-24: the game's names (Wheelhouse, not "Bridge",
 * as a place; spoken calls like "Bridge—Marek" stay; Foredeck; no Bridge Wing), "grey", typographic quotation marks,
 * stage directions and developer codes left out. Do not reword these lines here.
 *   STATE. This file keeps no state and sets no flag. A line that depends on the voyage carries `if: 'state:<name>'`:
 *   a named, read-only selector of the shared day flow (src/gameplay/dayflow.js lists the names). The board, the
 *   settlement and the step into Day 25 are shared actions (dayBoard, daySettle, dayReport, dayAdvance); this file only
 *   says which of ITS texts they show (`prompts` below).
 *   FLOW (each scene's entry list begins with its checkpoint; the two settlements run just before theirs):
 *     d24_outer (the sea, as before) → outer_d24_dawn D24-00 → outer_d24_handover D24-02 → outer_d24_walk_bridge D24-03
 *     (free look: Foredeck, Mess; the chart table opens the board) → outer_d24_board D24-04 (dispatch, then the 10:30
 *     watch) → [outer_d24_1030 D24-05, only with Sam's filed report] → outer_d24_noon D24-06 (branch 1B: the decision)
 *     → [outer_d24_1400 D24-07, only after a reassignment] → outer_d24_results D24-08 → outer_d24_summary D24-09 →
 *     outer_d24_dusk D24-10 → outer_d24_night D24-11 → outer_d25_morning D25-01 → outer_d25_board D25-03 →
 *     outer_d25_radio D25-04 / D25-05 → outer_d25_results D25-06 → outer_d25_evening_bridge D25-07 → outer_d25_log
 *     D25-08 (the end of this build: Day 25 is the last playable day).
 *   THE 10:30 EVENT AND WHAT IS KNOWN OF IT are two things (contract §2). The shared rules decide from the records
 *     whether crate H2-01 moved and, separately, whether Sam was there to see it. This file never asks whether it
 *     moved: it can only ask whether Sam's report is filed (`state:report`). With no report, no scene, line, card,
 *     summary or log in this file differs.
 *   NOT PLAYED, AND WHY
 *     D24-01 (Northern Star, 06:30): DEC-05 is not approved; the scene is skipped and Claire's "quiet channel" line is said.
 *     Arrival windows (DEC-02 is not approved): no line or card with a window is reachable. That is NL_D24_08_035,
 *       NL_D24_09_001 / 003, NL_D25_01_007, NL_D25_04_001 / 005 / 008 / 011 / 013–024 / 030 / 031 / 038 / 039 / 052 /
 *       053 / 058, NL_D25_06_008 and route A of the call. A finished reconciliation is shown with PLACEHOLDER wording.
 *     NL_D25_08_002 (the log's work line) needs two generated summaries the catalogue does not define.
 *     Photographs: the three approved spots are here (D24-03, D24-10, D25-02) with Sam's film lines (D24-10, D25-07).
 *       Photo illustrations do not exist: a print on the wall is a framed caption. Day 23 has no approved photo spot.
 *     Marek's cassette: no engine room.
 *   PLACEHOLDER WORDING TO REVIEW (not in the catalogue; tools/route-outer/README.md lists them): outer_d24_res_swell_done,
 *     the Day 25 end card, the Reserve arrangement's label and note, the record headings and labels in `notes` /
 *     outer_*_rec_*. Lines with `src: 'XH_1130_…'` were approved by Xi Hu on 2026-11-30 (reviewed passage, no window).
 *   STAND-INS TO REVIEW (provisional pictures, existing components only). D24-05: the Wheelhouse, no intercom call bar
 *     and no position sketch (the record is a log card). The Reserve passage has no scene of its own. D24-07: the Wheelhouse, no engine-room or hatch scenery.
 *     D24-10: the existing Foredeck picture (no dusk light). D24-11, D25-07, D25-08: the evening Wheelhouse, labelled
 *     "Evening" (a night look does not exist). D25-04: the Wheelhouse, no radio close-up.
 */
window.VOYAGE_CONTENT = {
  scenes: {
    /* ── Day 24 opening · Outer Pelagic (shown only if this route was committed). The handoff into the Campaign State
       happens on entering this scene; its checkpoint is the first Day 24 save. ───── */
    d24_outer: {
      period: 'present', day: 'Day 24', place: 'Outer Pelagic · open sea', time: 'Morning',
      art: 'seaview', artState: { route: 'outer' },
      audio: { engine: 0.2, sea: 0.4, wind: 0.4 },
      actors: [], hotspots: [],
      onFirstEnter: [
        { checkpoint: 'd24_outer_open' },
        { title: { kicker: 'Day 24 · Morning', text: 'OUTER PELAGIC', ms: 2300, pass: true } },
        { linger: { id: 'd24_outer', caption: 'Open water stretches to the horizon. No land is visible ahead.', auto: 3800, i18n: ['scenes', 'd24_outer', 'linger'] } },
        // The day is played only on a voyage that was really handed off (and is not the facilitator's legacy world):
        // Day 23's end card is over, and the list ends in the first scene of the day.
        { chapterBegin: 'd24_outer', if: 'state:playable' },
        { goto: 'outer_d24_dawn', transition: 'fade', if: 'state:playable' },
        // Otherwise (a jump straight to this scene, a legacy world): the scenic preview and its honest end card, as before.
        { title: { persist: true, prompt: false, fade: true, kicker: 'End of playtest preview', text: 'DAY 24', sub: 'The day’s work and its outcomes are not part of this build.', i18n: ['scenes', 'd24_outer', 'end'] }, if: '!state:playable' }
      ]
    },

    /* ── D24-00 · 06:15 · Wheelhouse, entering open water ───────── */
    outer_d24_dawn: {
      period: 'present', day: 'Day 24', place: 'Wheelhouse', time: '06:15 ST',
      art: 'wheelhouse', artState: { logOpen: false, mug: false, day23: true },
      audio: { engine: 1, sea: 0.6 },
      actors: [], hotspots: [],
      onFirstEnter: [{ checkpoint: 'outer_d24_dawn' }, { dialogue: 'outer_d24_00_open' }, { goto: 'outer_d24_handover', transition: 'fade' }]
    },

    /* ── D24-02 · 07:45 · Watch handover and morning briefing ───── */
    outer_d24_handover: {
      period: 'present', day: 'Day 24', place: 'Wheelhouse', time: '07:45 ST',
      art: 'wheelhouse', artState: { logOpen: false, mug: true, day23: true },
      audio: { engine: 1, sea: 0.6 },
      actors: [
        { id: 'claire', x: 24, bottom: 0, h: 56 },
        { id: 'jonas', x: 43, bottom: 0, h: 60, prop: 'mug' },
        { id: 'sam', x: 62, bottom: 0, h: 60 },
        { id: 'marek', x: 81, bottom: 0, h: 64, prop: 'thermos' }
      ],
      hotspots: [],
      // [final review R1, R3] once Jonas has given his report it is on record (EV_D24_JONAS_D24), and the 06:30 check-in window,
      // which has passed with nothing received, closes the Day 23 appointment if this voyage has one (dayBriefing; once).
      onFirstEnter: [{ checkpoint: 'outer_d24_handover' }, { dialogue: 'outer_d24_02_jonas' }, { dayBriefing: 'OUTER_D24_0745' }, { dialogue: 'outer_d24_02_crew' }, { goto: 'outer_d24_walk_bridge', transition: 'fade' }]
    },

    /* ── D24-03 · 08:00 · Free look before work (optional; nothing here uses an assignment). The chart table opens the
       board at any time (NL_D24_02_020). ──── */
    outer_d24_walk_bridge: {
      period: 'present', day: 'Day 24', place: 'Wheelhouse', time: '08:00 ST',
      art: 'wheelhouse', artState: { logOpen: false, mug: true, day23: true },
      audio: { engine: 1, sea: 0.6 },
      actors: [],
      onFirstEnter: [{ checkpoint: 'outer_d24_walk' }],
      hotspots: [
        { id: 'outer_board_d24', label: 'Open today’s assignment board (09:00)', kind: 'required', step: 1, rect: [230.5, 690, 291.5, 172],
          onClick: [{ goto: 'outer_d24_board', transition: 'fade' }] },
        { id: 'outer_door_deck', label: 'Door · out to the foredeck', kind: 'optional', rect: [1400, 220, 200, 700],
          onClick: [{ goto: 'outer_d24_walk_deck', transition: 'light' }] },
        { id: 'outer_stairs_mess', label: 'Stairs · down to the mess', kind: 'optional', rect: [1110, 792, 280, 208],
          onClick: [{ goto: 'outer_d24_walk_mess', transition: 'fade' }] }
      ]
    },
    outer_d24_walk_deck: {
      period: 'present', day: 'Day 24', place: 'Foredeck', time: '08:00 ST',
      art: 'vista',
      audio: { engine: 0.15, sea: 0.4, wind: 0.3 },
      actors: [{ id: 'claire', x: 30, bottom: 6, h: 21 }],
      back: { to: 'outer_d24_walk_bridge', label: 'Back to the wheelhouse', transition: 'fade' },
      hotspots: [
        { id: 'outer_claire_sketchbook', label: 'Claire’s sketchbook', kind: 'optional', actor: 'claire', rect: [-14, -4, 228, 408],
          onClick: [{ dialogue: 'outer_d24_03_sketchbook' }] },
        // Photo spot #1 (shared photography: the capture is the shared command; this file names the opportunity and its texts)
        { id: 'outer_spot_fulmars', label: 'Sea & Fulmars', kind: 'optional', when: '!state:photo.outer_photo_d24_fulmars', rect: [560, 300, 520, 260],
          onClick: [{ dialogue: 'outer_d24_03_photo' }] }
      ]
    },
    outer_d24_walk_mess: {
      period: 'present', day: 'Day 24', place: 'Mess', time: '08:00 ST',
      art: 'mess', artState: { light: 'morning', clock: '08:00', galley: true },
      audio: { engine: 0.3, sea: 0.15 },
      actors: [],
      back: { to: 'outer_d24_walk_bridge', label: 'Back up to the wheelhouse', transition: 'fade' },
      hotspots: [
        { id: 'outer_coffee_corner', label: 'Coffee corner', kind: 'optional', rect: [132, 282, 236, 206],
          onClick: [{ dialogue: 'outer_d24_03_coffee', mode: 'ambient' }] },
        { id: 'outer_wall_d24', label: 'Photo wall', kind: 'optional', rect: [1040, 250, 300, 230],
          onClick: [{ dayWall: { empty: 'outer_wall_empty' } }] }
      ]
    },

    /* ── D24-04 · 09:00 · Today's assignment board (the shared board; this scene names its texts). Confirming is the
       one decision of this scene; the next scene begins with the checkpoint that saves it. ──── */
    outer_d24_board: {
      period: 'present', day: 'Day 24', place: 'Wheelhouse', time: '09:00 ST',
      art: 'wheelhouse', artState: { logOpen: true, mug: true, day23: true },
      audio: { engine: 1, sea: 0.6 },
      actors: [], hotspots: [],
      onFirstEnter: [
        { checkpoint: 'outer_d24_board' },
        { dayBoard: { opportunity: 'morning', when: 'outer_d24_board_when', confirm: 'outer_d24_board_confirm', cards: {
          HOLD2: [{ if: 'state:h2=NOT_INSPECTED', title: 'outer_d24_card_h2_inspect_t', body: 'outer_d24_card_h2_inspect_b' }, { title: 'outer_d24_card_h2_secure_t', body: 'outer_d24_card_h2_secure_b' }],
          SEA_CHEST: [{ if: 'state:sc1', title: 'outer_d24_card_sc_t', body: 'outer_d24_card_sc_half_b' }, { title: 'outer_d24_card_sc_t', body: 'outer_d24_card_sc_full_b' }],
          'O24-ETA': [{ title: 'outer_d24_card_eta_t', body: 'outer_d24_card_eta_b' }],
          'D24-SWELL': [{ title: 'outer_d24_card_swell_t', body: 'outer_d24_card_swell_b' }] },
          // [approved 11-30] offered while Sam is in Reserve on the board, off until asked; no assignment (shared rule: ARRANGEMENTS)
          arrangements: { SAM_RESERVE_PASSAGE: { label: 'outer_d24_arr_sam_passage', note: 'outer_d24_arr_sam_passage_note' } } } },
        // 10:30, decided by the shared rules from the records (dayWatch names this route's offshore roll and learns
        // nothing back). The 10:30 scene is entered only with Sam's filed report; otherwise the day goes on to noon
        // and nothing on screen differs, whether or not anything happened below.
        { dayWatch: 'OFFSHORE_ROLL_D24' },
        { goto: 'outer_d24_1030', transition: 'fade', if: 'state:report' },
        { goto: 'outer_d24_noon', transition: 'fade', if: '!state:report' }
      ]
    },

    /* ── D24-05 · 10:30 · Sam's report over the intercom (only with his filed report). STAND-IN: the Wheelhouse as it
       is; the intercom call bar and Sam's position sketch are not drawn yet (the record is shown as a log card). ──── */
    outer_d24_1030: {
      period: 'present', day: 'Day 24', place: 'Wheelhouse', time: '10:30 ST',
      art: 'wheelhouse', artState: { logOpen: true, mug: true, day23: true },
      audio: { engine: 1, sea: 0.8, wind: 0.3 },
      actors: [], hotspots: [],
      onFirstEnter: [
        { checkpoint: 'outer_d24_1030' },
        { title: { text: '10:30 ST', sub: 'Intercom', size: 'small', ms: 1200, pass: true } },
        { dialogue: 'outer_d24_05_report', if: 'state:report' },
        { goto: 'outer_d24_noon', transition: 'fade' }
      ]
    },

    /* ── D24-06 · 12:00 · Heavier seas, noon (the work is under way; nothing is settled yet) ──── */
    outer_d24_noon: {
      period: 'present', day: 'Day 24', place: 'Wheelhouse', time: '12:00 ST',
      art: 'wheelhouse', artState: { logOpen: true, mug: true, day23: true },
      audio: { engine: 1, sea: 0.9, wind: 0.4 },
      actors: [{ id: 'claire', x: 46, bottom: 0, h: 56 }],
      hotspots: [],
      onFirstEnter: [
        { checkpoint: 'outer_d24_dispatched' },
        { title: { text: '12:00 ST', sub: 'Heavier seas', size: 'small', ms: 1200, pass: true } },
        // Branch 1B is its own dialogue; its choice commits the answer when it is picked, so a list run again after a
        // reload finds the decision made (noondec) and asks nothing twice.
        { dialogue: 'outer_d24_06_1b', if: ['state:noon=1B', 'state:noondec=NONE'] },
        { dialogue: 'outer_d24_06_noon', if: '!state:noon=1B' },
        { goto: 'outer_d24_1400', transition: 'fade', if: 'state:noondec=REASSIGN' },
        { goto: 'outer_d24_results', transition: 'fade', if: '!state:noondec=REASSIGN' }
      ]
    },

    /* ── D24-07 · 14:00–14:10 · The handover after a reassignment at noon. STAND-IN: the Wheelhouse (no engine-room
       workbench or Hold 2 hatch scenery yet); the two beats are narration. ──── */
    outer_d24_1400: {
      period: 'present', day: 'Day 24', place: 'Wheelhouse', time: '14:00 ST',
      art: 'wheelhouse', artState: { logOpen: true, mug: true, day23: true },
      audio: { engine: 1, sea: 0.9, wind: 0.4 },
      actors: [], hotspots: [],
      onFirstEnter: [
        { checkpoint: 'outer_d24_noon_decided' },
        { title: { text: '14:00 ST', sub: 'Handover', size: 'small', ms: 1200, pass: true } },
        { dayHandover: true },   // [final review R2] the filter stage is signed now, at 14:00, before the lines that say so (once)
        { dialogue: 'outer_d24_07_handover' },
        { goto: 'outer_d24_results', transition: 'fade' }
      ]
    },

    /* ── D24-08 · 15:45 · Afternoon settlement and what the crew report. The settlement runs once, before the
       checkpoint; a resume here shows the results again and settles nothing. ──── */
    outer_d24_results: {
      period: 'present', day: 'Day 24', place: 'Wheelhouse', time: '15:45 ST',
      art: 'wheelhouse', artState: { logOpen: true, mug: true, day23: true },
      audio: { engine: 1, sea: 0.8, wind: 0.3 },
      actors: [{ id: 'claire', x: 24, bottom: 0, h: 56 }, { id: 'sam', x: 62, bottom: 0, h: 60 }, { id: 'marek', x: 81, bottom: 0, h: 64, prop: 'thermos' }],
      hotspots: [],
      onFirstEnter: [
        { daySettle: 'afternoon' },
        { checkpoint: 'outer_d24_settled' },
        { title: { text: '{{dayResultsTo}} ST', sub: 'Work results', size: 'small', ms: 1200, pass: true } },   // the time of the latest result shown [R2]
        { dialogue: 'outer_d24_08_results' },
        { dayReport: { when: 'outer_d24_results_when', go: 'outer_d24_results_go',
          titles: { HOLD2: 'outer_d24_card_h2_secure_t', SEA_CHEST: 'outer_d24_card_sc_t', 'O24-ETA': 'outer_d24_card_eta_t', 'D24-SWELL': 'outer_d24_card_swell_t' },
          cards: { 'HOLD2:RESOLVED': 'outer_d24_res_h2_done', 'HOLD2:OPEN': 'outer_d24_res_h2_open', 'SEA_CHEST:RESOLVED': 'outer_d24_res_sc_done', 'SEA_CHEST:OPEN': 'outer_d24_res_sc_stage1', 'O24-ETA:DONE': 'outer_d24_res_eta_logged', 'D24-SWELL:DONE': 'outer_d24_res_swell_done' },
          records: [{ evidence: 'EV_D24_SAM_CARGO_NOTE', note: 'outer_d24_sam_cargo_note', label: 'outer_d24_rec_sam_note' }] } },
        { goto: 'outer_d24_summary', transition: 'fade' }
      ]
    },

    /* ── D24-09 · 17:45 · End-of-day summary ──── */
    outer_d24_summary: {
      period: 'present', day: 'Day 24', place: 'Wheelhouse', time: '17:45 ST',
      art: 'wheelhouse', artState: { logOpen: true, mug: false, day23: true, evening: true },
      audio: { engine: 1, sea: 0.6 },
      actors: [{ id: 'claire', x: 46, bottom: 0, h: 56 }],
      hotspots: [],
      onFirstEnter: [{ checkpoint: 'outer_d24_summary' }, { dialogue: 'outer_d24_09_summary' }, { goto: 'outer_d24_dusk', transition: 'light' }]
    },

    /* ── D24-10 · Dusk · Foredeck (no Bridge Wing): the mandatory opening only. STAND-IN: the existing Foredeck picture;
       the dusk light is shared art work not built yet. The photograph and the talk with Sam belong to photography. ──── */
    outer_d24_dusk: {
      period: 'present', day: 'Day 24', place: 'Foredeck', time: 'Dusk',
      art: 'vista',
      audio: { engine: 0.15, sea: 0.4, wind: 0.2 },
      actors: [{ id: 'claire', x: 30, bottom: 6, h: 21 }, { id: 'sam', x: 66, bottom: 6, h: 21 }],
      onFirstEnter: [{ checkpoint: 'outer_d24_dusk' }, { dialogue: 'outer_d24_10_sunset' }],
      back: { to: 'outer_d24_night', label: 'End Day, Hand Over to Night Watch', transition: 'fade' },
      hotspots: [
        // Photo spot #2
        { id: 'outer_spot_sunset', label: 'Photograph the Northern Sunset', kind: 'optional', when: '!state:photo.outer_photo_d24_sunset', rect: [560, 300, 520, 260],
          onClick: [{ dialogue: 'outer_d24_10_photo' }] },
        { id: 'outer_sam_camera', label: 'Talk with Sam (Holding the Camera)', kind: 'optional', actor: 'sam', rect: [-14, -4, 228, 408],
          onClick: [{ dialogue: 'outer_d24_10_sam' }, { set: { outer_sam_photo_talk_d24: true } }] },
        { id: 'outer_wall_dusk', label: 'Check the Photo Wall in the Mess', kind: 'optional', rect: [60, 640, 300, 200],
          onClick: [{ dayWall: { empty: 'outer_wall_empty' } }] }
      ]
    },

    /* ── D24-11 · Jonas takes the wheel; Day 24 ends. STAND-IN: the evening Wheelhouse, labelled Evening (a night look
       does not exist yet and the evening one is not shown as night). The step into Day 25 is one transaction. ──── */
    outer_d24_night: {
      period: 'present', day: 'Day 24', place: 'Wheelhouse', time: 'Evening',
      art: 'wheelhouse', artState: { logOpen: false, mug: false, day23: true, evening: true },
      audio: { engine: 1, sea: 0.5 },
      actors: [{ id: 'jonas', x: 43, bottom: 0, h: 60, prop: 'mug' }],
      hotspots: [],
      onFirstEnter: [{ checkpoint: 'outer_d24_night' }, { dialogue: 'outer_d24_11_jonas' }, { dayAdvance: true }, { goto: 'outer_d25_morning', transition: 'fade' }]
    },

    /* ── D25-01 · 07:30 · Day 25 morning: the lock Marek is under, said by what is really open ──── */
    outer_d25_morning: {
      period: 'present', day: 'Day 25', place: 'Wheelhouse', time: '07:30 ST',
      art: 'wheelhouse', artState: { logOpen: false, mug: true, day23: true },
      audio: { engine: 1, sea: 0.5 },
      actors: [
        { id: 'claire', x: 24, bottom: 0, h: 56 },
        { id: 'jonas', x: 43, bottom: 0, h: 60, prop: 'mug' },
        { id: 'sam', x: 62, bottom: 0, h: 60 },
        { id: 'marek', x: 81, bottom: 0, h: 64, prop: 'thermos' }
      ],
      hotspots: [],
      onFirstEnter: [
        { checkpoint: 'outer_d25_open' },
        { title: { kicker: 'Outer Pelagic', text: 'DAY 25', sub: '07:30 ST', ms: 2000, pass: true } },
        { dialogue: 'outer_d25_01_open' }, { dialogue: 'outer_d25_01_state' }, { dialogue: 'outer_d25_01_radio_window' },
        { goto: 'outer_d25_walk_bridge', transition: 'fade' }
      ]
    },

    /* ── D25-02 · Morning free look (Foredeck, Mess) before the board. Nothing here is needed; the chart table opens
       the board. STAND-INS: the Day 24 pictures (no morning mist yet). ──── */
    outer_d25_walk_bridge: {
      period: 'present', day: 'Day 25', place: 'Wheelhouse', time: '08:00 ST',
      art: 'wheelhouse', artState: { logOpen: false, mug: true, day23: true },
      audio: { engine: 1, sea: 0.5 },
      actors: [],
      onFirstEnter: [{ checkpoint: 'outer_d25_walk' }],
      hotspots: [
        { id: 'outer_board_d25', label: 'Open today’s assignment board (09:00)', kind: 'required', step: 1, rect: [230.5, 690, 291.5, 172],
          onClick: [{ goto: 'outer_d25_board', transition: 'fade' }] },
        { id: 'outer_door_deck_d25', label: 'Door · out to the foredeck', kind: 'optional', rect: [1400, 220, 200, 700],
          onClick: [{ goto: 'outer_d25_walk_deck', transition: 'light' }] },
        { id: 'outer_stairs_mess_d25', label: 'Stairs · down to the mess', kind: 'optional', rect: [1110, 792, 280, 208],
          onClick: [{ goto: 'outer_d25_walk_mess', transition: 'fade' }] }
      ]
    },
    outer_d25_walk_deck: {
      period: 'present', day: 'Day 25', place: 'Foredeck', time: '08:00 ST',
      art: 'vista',
      audio: { engine: 0.15, sea: 0.3, wind: 0.2 },
      actors: [],
      back: { to: 'outer_d25_walk_bridge', label: 'Back to the wheelhouse', transition: 'fade' },
      hotspots: [
        // Photo spot #3
        { id: 'outer_spot_mist', label: 'Morning Mist & Open Sea', kind: 'optional', when: '!state:photo.outer_photo_d25_mist', rect: [560, 300, 520, 260],
          onClick: [{ dialogue: 'outer_d25_02_photo' }] }
      ]
    },
    outer_d25_walk_mess: {
      period: 'present', day: 'Day 25', place: 'Mess', time: '08:00 ST',
      art: 'mess', artState: { light: 'morning', clock: '08:00', galley: true },
      audio: { engine: 0.3, sea: 0.15 },
      actors: [{ id: 'sam', x: 62, bottom: 30, h: 38 }],
      back: { to: 'outer_d25_walk_bridge', label: 'Back up to the wheelhouse', transition: 'fade' },
      onFirstEnter: [{ dialogue: 'outer_d25_02_mess' }],
      hotspots: [
        { id: 'outer_wall_d25', label: 'Photo wall', kind: 'optional', rect: [1040, 250, 300, 230],
          onClick: [{ dayWall: { empty: 'outer_wall_empty' } }] }
      ]
    },

    /* ── D25-03 · 09:00 · Day 25 board: Mandatory Assignment Enforcement (shared rule) with this route's texts ──── */
    outer_d25_board: {
      period: 'present', day: 'Day 25', place: 'Wheelhouse', time: '09:00 ST',
      art: 'wheelhouse', artState: { logOpen: true, mug: true, day23: true },
      audio: { engine: 1, sea: 0.5 },
      actors: [], hotspots: [],
      onFirstEnter: [
        { checkpoint: 'outer_d25_board' },
        { dayBoard: { opportunity: 'morning', when: 'outer_d25_board_when', confirm: 'outer_d25_board_confirm',
          lock: { single: 'outer_d25_lock_single', dual: 'outer_d25_lock_dual', choose: { HOLD2: 'outer_d25_choose_h2', SEA_CHEST: 'outer_d25_choose_sc' } },
          cards: {
            HOLD2: [{ if: 'state:h2=NOT_INSPECTED', title: 'outer_d24_card_h2_inspect_t' }, { title: 'outer_d24_card_h2_secure_t' }],
            SEA_CHEST: [{ title: 'outer_d24_card_sc_t' }],
            'O25-RECV': [{ title: 'outer_d25_card_recv_t', body: 'outer_d25_card_recv_b' }],
            'O24-ETA': [{ title: 'outer_d25_card_eta_t', body: 'outer_d25_card_eta_b' }] } } },
        { goto: 'outer_d25_radio', transition: 'fade' }
      ]
    },

    /* ── D25-04 / D25-05 · 11:30 · The Northlight radio window. Whoever was sent to it at 09:00 makes the call; with
       nobody sent, the window passes in silence. The second answer commits the call; a list run again finds it made. ──── */
    outer_d25_radio: {
      period: 'present', day: 'Day 25', place: 'Wheelhouse', time: '11:30 ST',
      art: 'wheelhouse', artState: { logOpen: true, mug: true, day23: true },
      audio: { engine: 1, sea: 0.5 },
      actors: [{ id: 'claire', x: 30, bottom: 0, h: 56 }],
      hotspots: [],
      onFirstEnter: [
        { checkpoint: 'outer_d25_dispatched' },
        { title: { text: '11:30 ST', sub: 'Radio window', size: 'small', ms: 1200, pass: true } },
        { dialogue: 'outer_d25_04_call', if: ['!state:recv=NONE', 'state:radioout=NONE'] },
        { dayRadio: null, if: 'state:recv=NONE' },
        { dialogue: 'outer_d25_05_silent', if: 'state:recv=NONE' },
        { dialogue: 'outer_d25_04_close', if: '!state:recv=NONE' },
        { goto: 'outer_d25_results', transition: 'fade' }
      ]
    },

    /* ── D25-06 · 15:45 · Afternoon settlement. The settlement runs once, before the checkpoint. ──── */
    outer_d25_results: {
      period: 'present', day: 'Day 25', place: 'Wheelhouse', time: '15:45 ST',
      art: 'wheelhouse', artState: { logOpen: true, mug: true, day23: true },
      audio: { engine: 1, sea: 0.5 },
      actors: [{ id: 'claire', x: 24, bottom: 0, h: 56 }, { id: 'marek', x: 81, bottom: 0, h: 64, prop: 'thermos' }],
      hotspots: [],
      onFirstEnter: [
        { daySettle: 'afternoon' },
        { checkpoint: 'outer_d25_settled' },
        { title: { text: '{{dayResultsTo}} ST', sub: 'Work results', size: 'small', ms: 1200, pass: true } },   // the time of the latest result shown [R2]
        { dialogue: 'outer_d25_06_results' },
        { dayReport: { when: 'outer_d25_results_when', go: 'outer_d24_results_go',
          titles: { HOLD2: 'outer_d24_card_h2_secure_t', SEA_CHEST: 'outer_d24_card_sc_t', 'O24-ETA': 'outer_d24_card_eta_t' },
          cards: { 'HOLD2:RESOLVED': 'outer_d25_res_h2_done', 'SEA_CHEST:RESOLVED': 'outer_d24_res_sc_done', 'O24-ETA:DONE': 'outer_d24_res_eta_logged' },
          records: [{ evidence: 'EV_D25_H2_DELAYED_OBSERVATION', note: 'outer_d25_h2_delayed_note', label: 'outer_d25_rec_delayed' }, { evidence: 'EV_D24_SAM_CARGO_NOTE', note: 'outer_d24_sam_cargo_note', label: 'outer_d24_rec_sam_note' }] } },
        { goto: 'outer_d25_evening_bridge', transition: 'fade' }
      ]
    },

    /* ── D25-07 · Evening · Wheelhouse: Jonas before the night watch, and the night log. The Mess side of this window
       (Sam and the film, the photo wall) belongs to photography and is not here. ──── */
    outer_d25_evening_bridge: {
      period: 'present', day: 'Day 25', place: 'Wheelhouse', time: 'Evening',
      art: 'wheelhouse', artState: { logOpen: false, mug: false, day23: true, evening: true },
      audio: { engine: 1, sea: 0.5 },
      actors: [{ id: 'jonas', x: 43, bottom: 0, h: 60, prop: 'mug' }],
      onFirstEnter: [{ checkpoint: 'outer_d25_evening' }],
      hotspots: [
        { id: 'outer_jonas_talk', label: 'Jonas', kind: 'optional', actor: 'jonas', rect: [0, 0, 200, 400],
          onClick: [{ dialogue: 'outer_d25_07_jonas' }] },
        { id: 'outer_night_log', label: 'Write Night Log', kind: 'required', rect: [230.5, 690, 291.5, 172],
          onClick: [{ goto: 'outer_d25_log', transition: 'fade' }] },
        { id: 'outer_stairs_mess_eve', label: 'Stairs · down to the mess', kind: 'optional', rect: [1110, 792, 280, 208],
          onClick: [{ goto: 'outer_d25_evening_mess', transition: 'fade' }] }
      ]
    },
    // D25-07 A / B · the Mess in the evening: Sam and the film that is left, and the wall
    outer_d25_evening_mess: {
      period: 'present', day: 'Day 25', place: 'Mess', time: 'Evening',
      art: 'mess', artState: { light: 'evening', clock: '19:00', galley: true },
      audio: { engine: 0.3, sea: 0.15 },
      actors: [{ id: 'sam', x: 62, bottom: 30, h: 38 }],
      back: { to: 'outer_d25_evening_bridge', label: 'Back up to the wheelhouse', transition: 'fade' },
      hotspots: [
        { id: 'outer_sam_film', label: 'Sam', kind: 'optional', actor: 'sam', rect: [0, 0, 200, 400],
          onClick: [{ dialogue: 'outer_d25_07_sam' }] },
        { id: 'outer_wall_eve', label: 'Photo wall', kind: 'optional', rect: [1040, 250, 300, 230],
          onClick: [{ dayWall: { empty: 'outer_wall_empty' } }] }
      ]
    },

    /* ── D25-08 · Night · The Captain's log, then the end of this build (not an arrival, not a result of the voyage).
       Day 25 is the last playable day: nothing is advanced, and the commitments made today stay recorded. ──── */
    outer_d25_log: {
      period: 'present', day: 'Day 25', place: 'Wheelhouse', time: 'Evening',
      art: 'wheelhouse', artState: { logOpen: true, mug: false, day23: true, evening: true },
      audio: { engine: 1, sea: 0.5 },
      actors: [], hotspots: [],
      onFirstEnter: [
        { checkpoint: 'outer_d25_log' },
        { dialogue: 'outer_d25_08_log' },
        { title: { persist: true, prompt: false, fade: true, kicker: 'End of this build', text: 'DAY 25', sub: 'Day 26 is not part of this build. The voyage goes on north.', i18n: ['scenes', 'outer_d25_log', 'end'] } }
      ]
    }
  },

  /* ── Photography opportunities of this route (shared photography, Schema 5): ids and where they exist. One
     photograph each; the inventory, the capture and the wall are shared code. Captions: prompts outer_photo_<id>. ── */
  photos: {
    outer_photo_d24_fulmars: { day: 24, route: 'OUTER_PELAGIC', spot: 1 },
    outer_photo_d24_sunset: { day: 24, route: 'OUTER_PELAGIC', spot: 2 },
    outer_photo_d25_mist: { day: 25, route: 'OUTER_PELAGIC', spot: 3 }
  },

  /* ── Records this route's days file. The text is the catalogue's; filing is the Campaign State's. ── */
  notes: {
    outer_d24_sam_cargo_note: { style: 'log', evidence: 'EV_D24_SAM_CARGO_NOTE', title: 'Sam’s cargo note', heading: 'Hold 2 · Day 24 · 10:30 · Sam', text: 'OBSERVED\nCrate H2-01 remains upright, shifted slightly past the earlier deck chalk line; no visible exterior damage.\n\nPOSSIBLE CONCERN\nThe 6 mm lateral looseness logged in the support frame on Day 23 remains unsecured; heavier rolling may permit further movement.\n\nUNKNOWN\nInternal condition of the scientific instruments is unknown; this record does not identify the source of the Day 23 night-watch noise.' },
    outer_d24_jonas_watch_note: { style: 'log', evidence: 'EV_D24_JONAS_D24', title: 'Jonas’s night watch report', heading: 'Wheelhouse · night watch · Jonas · reported Day 24, 07:45', text: 'OBSERVED\nQuiet watch. Around 03:00 the short chop lengthened into a steady swell. Nothing sharp.' },
    outer_d25_h2_delayed_note: { style: 'log', evidence: 'EV_D25_H2_DELAYED_OBSERVATION', title: 'Hold 2 · Marek’s observation', heading: 'Hold 2 · Day 25 · Marek', text: 'OBSERVED\nObserved Day 25: H2-01 no longer aligned with the Day 23 reference mark. Time of movement unknown. No conclusion about instrument interiors.' }
  },

  /* ── Dialogues. `src` = string id in the V3.3 catalogue; the Chinese file holds the same lines in the same order. ── */
  dialogues: {
    /* D24-00 · 06:15 */
    outer_d24_00_open: [
      { src: 'NL_D24_00_001', text: 'At eighteen hundred last night, you brought the Cormorant past Point Meridian and set out onto the outer pelagic track. Overnight, the last of the coastal shoals dropped astern. Beyond the three forward windows there is no coastline left—only grey-blue water and low northern light.' }
    ],
    /* D24-02 · 07:45 · Jonas hands over */
    outer_d24_02_jonas: [
      { src: 'NL_D24_02_001', who: 'jonas', text: 'Morning, Captain. Quiet watch. Around zero-three-hundred the short chop lengthened into a steady swell—nothing sharp. Engine sounded even from up here.' },
      { src: 'NL_D24_02_002', text: 'Jonas gives a brief nod and heads down the ladder to rest.', do: [{ actor: { id: 'jonas', hide: true, exit: 'down' } }] }
    ],
    /* D24-02 · the crew, by what Day 23 left open (Hold 2 three-state × sea-chest). DEC-05 is not approved: no Northern Star report exists, so Claire’s "quiet channel" line is always said */
    outer_d24_02_crew: [
      { src: 'NL_D24_02_003', who: 'claire', text: 'Main channel’s been quiet since daylight. Once you clear the coast, there isn’t much traffic left out here.' },
      { src: 'NL_D24_02_004', if: ['state:h2=NOT_INSPECTED', 'state:sc=RESOLVED'], who: 'sam', text: 'We didn’t get down into Hold 2 for a formal inspection yesterday. Now that we’re in open water, the roll’s heavier—we still don’t know what shape the crates and supports are in.' },
      { src: 'NL_D24_02_005', if: ['state:h2=NOT_INSPECTED', 'state:sc=RESOLVED'], who: 'marek', text: 'Sea-chest was signed off yesterday. My board’s clear today—I can head down, inspect Hold 2, and brace it if it needs it.' },
      { src: 'NL_D24_02_006', if: ['state:h2=INSPECTED_UNRESOLVED', 'state:sc=RESOLVED'], who: 'sam', text: 'Yesterday’s inspection turned up six millimeters of lateral looseness in the Hold 2 support frame, and it still hasn’t been tool-secured. The roll’s heavier out here.' },
      { src: 'NL_D24_02_007', if: ['state:h2=INSPECTED_UNRESOLVED', 'state:sc=RESOLVED'], who: 'marek', text: 'Sea-chest was signed off yesterday. I’m clear today—I can take wedges down and brace Hold 2 properly.' },
      { src: 'NL_D24_02_008', if: ['state:h2=TOOL_SECURED_RESOLVED', 'state:sc=OPEN', 'state:sc1'], who: 'marek', text: 'Hold 2 was wrapped up yesterday. The sea-chest filter’s already clean—just the cooling-flow check left today.' },
      { src: 'NL_D24_02_009', if: ['state:h2=TOOL_SECURED_RESOLVED', 'state:sc=OPEN', '!state:sc1'], who: 'marek', text: 'Hold 2 was wrapped up yesterday. The sea-chest hasn’t been touched yet—I can clear the filter and run the cooling-flow check together today.' },
      { src: 'NL_D24_02_011', if: ['state:h2=NOT_INSPECTED', 'state:sc=OPEN'], who: 'marek', text: 'I can take the sea-chest, or I can go down and inspect and secure Hold 2. In one shift, I can’t finish both.' },
      { src: 'NL_D24_02_012', if: ['state:h2=NOT_INSPECTED', 'state:sc=OPEN'], who: 'sam', text: 'Hold 2 still hasn’t had a proper inspection. Out in open water, I’d rather not find out there’s a problem after the fact.' },
      { src: 'NL_D24_02_013', if: ['state:h2=NOT_INSPECTED', 'state:sc=OPEN'], who: 'marek', text: 'I hear you, Sam. Leave the cooling intake another day, though, and we’re still paying for it tomorrow.' },
      { src: 'NL_D24_02_015', if: ['state:h2=INSPECTED_UNRESOLVED', 'state:sc=OPEN'], who: 'marek', text: 'I can take the sea-chest, or I can go down and brace the Hold 2 support frame. In one shift, I can’t finish both.' },
      { src: 'NL_D24_02_016', if: ['state:h2=INSPECTED_UNRESOLVED', 'state:sc=OPEN'], who: 'sam', text: 'That frame’s still loose. If the roll picks up out here, I don’t want to wish we’d handled it first.' },
      { src: 'NL_D24_02_017', if: ['state:h2=INSPECTED_UNRESOLVED', 'state:sc=OPEN'], who: 'marek', text: 'Neither do I, Sam. Leave the cooling intake another day, though, and we’re still paying for it tomorrow.' },
      { src: 'NL_D24_02_014', if: ['!state:h2=TOOL_SECURED_RESOLVED', 'state:sc=OPEN'], who: 'claire', text: 'Both hit day three tomorrow. Whichever one stays open today will take Marek first thing in the morning.' },
      { src: 'NL_D24_02_018', who: 'claire', text: 'Aside from below decks, we haven’t reconciled our run or updated our arrival estimate since clearing the coast—Northlight’s going to ask tomorrow. And if we have the hands to spare, it’s worth checking whether the offshore swell still sits inside our working assumptions.' }
    ],
    /* D24-03 · hotspot B */
    outer_d24_03_sketchbook: [
      { src: 'NL_D24_03_008', text: 'Sea wind tugs at the pages of a small spiral sketchbook weighted against the rail. Two pale fulmars glide along the stern draft without a single wingbeat.' },
      { src: 'NL_D24_03_009', who: 'claire', text: 'They’ve been riding our wake since first light. Three weeks at sea and I still can’t get the curve of their wings right.' },
      { src: 'NL_D24_03_010', text: 'Going on a postcard to Halifax?' },
      { src: 'NL_D24_03_011', who: 'claire', text: 'Maybe. I can’t write ‘the sea was grey today’ on every postcard. After a while, the family won’t believe a word of it.' }
    ],
    /* D24-03 · hotspot C: held ready, shown by no scene (no engine-room scenery yet) */
    outer_d24_03_cassette: [
      { src: 'NL_D24_03_012', text: 'Beside the red thermos on the workbench sits an old cassette player, a thin acoustic guitar drifting out through tape hiss.' },
      { src: 'NL_D24_03_013', who: 'marek', text: 'Bought it in Prague in ‘91. Half the chorus is worn down to static—honestly, it makes the lyrics sound better.' },
      { src: 'NL_D24_03_014', who: 'marek', text: 'The day the diesel drowns out that guitar is the day you start worrying. Wherever you put me on the board, I’ll be there.' }
    ],
    /* D24-03 · hotspot D, coffee corner */
    outer_d24_03_coffee: [
      { src: 'NL_D24_03_016', text: 'Half a pot of strong early-morning coffee sits in the drip machine’s glass carafe, mugs hanging on their hooks while the grey-blue horizon lifts and falls outside the porthole.' }
    ],
    /* D24-03 · photo spot #1: the player’s own choice. "Take a Photo" is the only thing that uses a sheet (one, once); with no film the scenery is still there */
    outer_d24_03_photo: [
      { id: 'outer_d24_03_photo_choice', kind: 'required', choice: [
          { id: 'take', src: 'NL_D24_03_005', when: ['state:canphoto.outer_photo_d24_fulmars'], text: 'Take a Photo (Shared film left: {{sharedFilmRemaining}})', do: [{ dayPhoto: 'outer_photo_d24_fulmars' }] },
          { id: 'no_film', src: 'NL_D24_03_006', when: ['state:film=0', '!state:photo.outer_photo_d24_fulmars'], text: 'Out of Film (Take a moment to look)' },
          { id: 'skip', src: 'NL_D24_03_007', text: 'Skip Photo, Return to Deck' }
        ] }
    ],
    /* D24-10 · photo spot #2: the player’s own choice. "Take a Photo" is the only thing that uses a sheet (one, once); with no film the scenery is still there */
    outer_d24_10_photo: [
      { id: 'outer_d24_10_photo_choice', kind: 'required', choice: [
          { id: 'take', src: 'NL_D24_03_005', when: ['state:canphoto.outer_photo_d24_sunset'], text: 'Take a Photo (Shared film left: {{sharedFilmRemaining}})', do: [{ dayPhoto: 'outer_photo_d24_sunset' }] },
          { id: 'no_film', src: 'NL_D24_03_006', when: ['state:film=0', '!state:photo.outer_photo_d24_sunset'], text: 'Out of Film (Take a moment to look)' },
          { id: 'skip', src: 'NL_D24_10_005', text: 'Skip Photo, Return to Bridge Wing' }
        ] }
    ],
    /* D25-02 · photo spot #3: the player’s own choice. "Take a Photo" is the only thing that uses a sheet (one, once); with no film the scenery is still there */
    outer_d25_02_photo: [
      { id: 'outer_d25_02_photo_choice', kind: 'required', choice: [
          { id: 'take', src: 'NL_D24_03_005', when: ['state:canphoto.outer_photo_d25_mist'], text: 'Take a Photo (Shared film left: {{sharedFilmRemaining}})', do: [{ dayPhoto: 'outer_photo_d25_mist' }] },
          { id: 'no_film', src: 'NL_D24_03_006', when: ['state:film=0', '!state:photo.outer_photo_d25_mist'], text: 'Out of Film (Take a moment to look)' },
          { id: 'skip', src: 'NL_D25_02_007', text: 'Skip Photo, Return' }
        ] }
    ],
    /* D24-10 · Sam with the camera: the film that is really left ({{sharedFilmRemaining}} is the live count), then his line by the state of Hold 2 */
    outer_d24_10_sam: [
      { src: 'NL_D24_10_007', if: ['state:filmband=SIX_PLUS'], who: 'sam', text: 'We’ve got {{sharedFilmRemaining}} sheets left in the pack. If we’re selective, that’ll carry us all the way to Northlight.' },
      { src: 'NL_D24_10_008', if: ['state:filmband=TWO_TO_FIVE'], who: 'sam', text: 'Down to {{sharedFilmRemaining}} sheets left in the pack—we’ll have to pick our shots from here.' },
      { src: 'NL_D24_10_009', if: ['state:filmband=ONE'], who: 'sam', text: 'Only one sheet left. Better save it for the Northlight pier.' },
      { src: 'NL_D24_10_010', if: ['state:filmband=NONE'], who: 'sam', text: 'All ten sheets gone. Mess wall’s looking pretty full, though—we’ll keep the rest of the trip in our heads.' },
      { src: 'NL_D24_10_011', if: ['state:h2=TOOL_SECURED_RESOLVED'], who: 'sam', text: 'With the hold braced, it’s nice taking a photo without thinking about straps down below.' },
      { src: 'NL_D24_10_012', if: ['state:h2=INSPECTED_UNRESOLVED'], who: 'sam', text: 'Half my head’s still down on that loose frame, and then you step up here to a sky like this. Funny how both fit in the same day.' },
      { src: 'NL_D24_10_013', if: ['state:h2=NOT_INSPECTED'], who: 'sam', text: 'Still feels a bit unsettled not having formally checked Hold 2 yet—and then you walk up to a sunset like this. Strange contrast.' }
    ],
    /* D25-02 · the Mess in the morning: Sam on yesterday’s photograph only if one was really taken on Day 24; Marek by the lock */
    outer_d25_02_mess: [
      { src: 'NL_D25_02_002', if: ['state:photoday.24'], who: 'sam', text: 'It developed even deeper than it looked yesterday. Keep it up there—once we’re back in port, it’ll show people what we saw out here.' },
      { src: 'NL_D25_02_004', if: ['state:lock=FREE'], who: 'marek', text: 'First morning I haven’t had to carry my cup down a ladder.' },
      { src: 'NL_D25_02_005', if: ['!state:lock=FREE'], text: 'Only his empty red thermos sits on the table where he left it in a hurry—he’s already at the companionway getting ready to head below.' }
    ],
    /* D25-07 A · Sam and the film that is left, by the live count and by whether the two of you talked about it at sunset */
    outer_d25_07_sam: [
      { src: 'NL_D25_07_003', if: ['state:filmband=SIX_PLUS', 'outer_sam_photo_talk_d24'], who: 'sam', text: 'Like we said at sunset yesterday, we still have {{sharedFilmRemaining}} sheets left—plenty to save for Northlight.' },
      { src: 'NL_D25_07_004', if: ['state:filmband=SIX_PLUS', '!outer_sam_photo_talk_d24'], who: 'sam', text: 'Still have {{sharedFilmRemaining}} sheets left in the pack. Figured we’d save a few for the Northlight pier.' },
      { src: 'NL_D25_07_005', if: ['state:filmband=TWO_TO_FIVE', 'outer_sam_photo_talk_d24'], who: 'sam', text: 'Yesterday we said we’d pick our shots—down to {{sharedFilmRemaining}} sheets now. Better keep at least one for Northlight.' },
      { src: 'NL_D25_07_006', if: ['state:filmband=TWO_TO_FIVE', '!outer_sam_photo_talk_d24'], who: 'sam', text: 'Down to {{sharedFilmRemaining}} sheets left. We should stretch them so there’s one left for Northlight.' },
      { src: 'NL_D25_07_007', if: ['state:filmband=ONE', 'outer_sam_photo_talk_d24'], who: 'sam', text: 'Remember talking film yesterday? Down to the very last sheet now—let’s save it for Northlight.' },
      { src: 'NL_D25_07_008', if: ['state:filmband=ONE', '!outer_sam_photo_talk_d24'], who: 'sam', text: 'Only one sheet left in the pack. Let’s save it for the Northlight pier.' },
      { src: 'NL_D25_07_009', if: ['state:filmband=NONE'], who: 'sam', text: 'All ten sheets used up. Glanced at the mess photo wall earlier, though—it’s pretty full. We’ll remember the approach by eye.' }
    ],
    /* D24-05 · 10:30 · Sam’s report, only when he really saw it (the scene is entered only with his filed report). The card can be opened or left: it is filed either way */
    outer_d24_05_report: [
      { src: 'NL_D24_05_001', text: 'At ten-thirty the ship settles into a heavier roll. The wheelhouse intercom chimes twice.' },
      { src: 'NL_D24_05_002', if: ['state:obs=SWELL_NEAR_H2'], who: 'sam', text: 'Captain, I was logging the roll near Hold 2 and noticed something. H2-01 is a little past the chalk line I marked yesterday. The crate’s still upright, no visible exterior damage, but the frame’s still loose. I sketched both positions for the log.' },
      { src: 'NL_D24_05_009', if: ['state:obs=RESERVE_PASSAGE'], who: 'sam', text: 'Captain, I was passing the Hold 2 companionway and noticed H2-01 sitting a little past the chalk line I marked yesterday. The crate’s upright, no visible exterior damage, but the frame’s still loose. I sketched both positions for the log.' },
      { src: 'NL_D24_05_003', who: 'captain', text: 'Copy that, Sam. Leave the original chalk line untouched and file the sketch. We’ll weigh it against the weather at noon.' },
      { id: 'outer_d24_05_card', kind: 'required', choice: [
          { id: 'view', src: 'NL_D24_05_004', text: 'View Sam’s Position Sketch', do: [{ dayCard: { evidence: 'EV_D24_SAM_CARGO_NOTE', note: 'outer_d24_sam_cargo_note', where: 'call' } }] },
          { id: 'dismiss', src: 'NL_D24_05_005', text: 'Dismiss & Continue' }
        ] }
    ],
    /* D24-06 · 12:00 · branch 1B: gated by Sam’s filed report, Marek sent to the sea-chest, Hold 2 inspected and unresolved. The one decision of this event (the answer is committed when it is picked, once). Lines 018–020 describe a filter stage still open this morning */
    outer_d24_06_1b: [
      { src: 'NL_D24_06_016', text: 'The Cormorant heels further to starboard, holds for a long second, and rolls back. Spray rattles against the glass. The bulkhead radio handset crackles. Sam is calling from the passage outside Hold 2.' },
      { src: 'NL_D24_06_017', who: 'sam', text: 'Captain, since I logged H2-01 past the chalk line at ten-thirty, the roll’s gotten heavier. The crate’s still upright and looks undamaged outside, but the frame’s still loose—that’s what worries me.' },
      { src: 'NL_D24_06_018', if: ['!state:sc1e'], who: 'marek', text: 'I heard, Captain. Filter cleaning just needs final reassembly—I can sign off stage one around fourteen hundred. Cooling-flow check hasn’t started yet.' },
      { src: 'NL_D24_06_019', if: ['!state:sc1e'], who: 'captain', text: 'If I send you to Hold 2?' },
      { src: 'NL_D24_06_020', if: ['!state:sc1e'], who: 'marek', text: 'Then the flow check waits for tomorrow. I can bring my tools over around fourteen-ten to brace that frame, but I can’t finish both today.' },
      { src: 'NL_D24_06_021', if: ['state:noonchoice'], who: 'claire', text: 'If we pull Marek off now, there’s no changing it back today. Whatever stays unfinished will have to come first tomorrow morning.' },
      { id: 'outer_d24_06_decision', kind: 'required', choice: [
          { id: 'keep', src: 'NL_D24_06_022', when: ['state:noonchoice'], text: 'Stay on the sea-chest, Marek. Finish the cooling-flow check.', do: [{ dayNoon: 'KEEP' }],
            then: [
              { src: 'NL_D24_06_023', who: 'captain', text: 'Stay on the sea-chest, Marek. Finish the cooling-flow check. Sam, log H2-01’s position and stay out of the bay if the roll gets sharper.' },
              { src: 'NL_D24_06_024', who: 'marek', text: 'Understood, Captain. I’ll finish the run and sign it off.' },
              { src: 'NL_D24_06_025', who: 'sam', text: 'Copy that. I’ll mark the position clearly and keep the log clean.' }
            ] },
          { id: 'reassign', src: 'NL_D24_06_026', when: ['state:noonchoice'], text: 'Leave the flow check for tomorrow, Marek. Finish the filter at fourteen hundred and head to Hold 2.', do: [{ dayNoon: 'REASSIGN' }],
            then: [
              { src: 'NL_D24_06_027', who: 'captain', text: 'Leave the flow check for tomorrow, Marek. Close up the filter safely, log it, and take your wedges to Hold 2 at fourteen-ten.' },
              { src: 'NL_D24_06_028', who: 'marek', text: 'All right, Captain. I’ll bolt the housing back down, mark ‘filter clean, cooling flow pending’ in red ink in the engine log, and head to Hold 2 with my tools at fourteen-ten.' },
              { src: 'NL_D24_06_029', who: 'sam', text: 'I’ll meet you at the hatch with a work light, Marek.' }
            ] }
        ] }
    ],
    /* D24-07 · 14:00–14:10 · the handover, only after the reassignment was chosen */
    outer_d24_07_handover: [
      { src: 'NL_D24_07_001', text: 'At fourteen hundred sharp, Marek tightens the last bolt on the sea-chest housing, wipes his hands, and writes a neat line in red ink in the engine log: “Day 24 14:00 — Filter cleaned and reassembled (Stage 1 complete); cooling flow pending.”' },
      { src: 'NL_D24_07_002', text: 'At fourteen-ten he picks up his tool bag and pine wedges and starts down the rolling companionway to Hold 2. Sam is already waiting at the hatch with a work light.' }
    ],
    /* D24-06 · 12:00 · noon, by the 09:00 dispatch. Branch 1A-A, 1A-B, 1C, 1D (1B is its own dialogue above). Marek in Reserve keeps 1D: nothing is assigned at noon */
    outer_d24_06_noon: [
      { src: 'NL_D24_06_001', if: ['state:sc=RESOLVED', 'state:sent.MAREK=HOLD2'], text: 'The Cormorant leans deeper into each roll. Spray snaps across the lower wheelhouse windows and beads down the steel frame. Claire stands at the chart table, one hand braced against the wood to keep her pencil from rolling.' },
      { src: 'NL_D24_06_003', if: ['state:sc=RESOLVED', 'state:sent.MAREK=HOLD2'], who: 'claire', text: 'The roll’s noticeably heavier than it was at nine. No coastal shelter out here to blunt it.' },
      { src: 'NL_D24_06_004', if: ['state:sc=RESOLVED', 'state:sent.MAREK=HOLD2'], text: 'A muffled, rhythmic thud travels up through the deck plates—wood meeting steel, steady and unhurried. The wheelhouse intercom clicks.' },
      { src: 'NL_D24_06_005', if: ['state:sc=RESOLVED', 'state:sent.MAREK=HOLD2', 'state:h2e=INSPECTED_UNRESOLVED'], who: 'marek', text: 'Bridge—Marek. Swell’s slowing my hands down a little in Hold 2, not stopping the job. Main wedges are seated. I’ll finish it up this afternoon.' },
      { src: 'NL_D24_06_006', if: ['state:sc=RESOLVED', 'state:sent.MAREK=HOLD2', 'state:h2e=NOT_INSPECTED'], who: 'marek', text: 'Bridge—Marek. Checked Hold 2 this morning—the support frame did have six millimeters of lateral looseness. Main wedges are seated already. Swell’s slowing me down a bit, but I’ll finish this afternoon.' },
      { src: 'NL_D24_06_007', if: ['state:sc=RESOLVED', 'state:sent.MAREK=HOLD2'], who: 'captain', text: 'Copy that, Marek. Take the time you need to do it safely.' },
      { src: 'NL_D24_06_008', if: ['state:sc=RESOLVED', 'state:sent.MAREK=HOLD2'], who: 'marek', text: 'Always do.' },
      { src: 'NL_D24_06_009', if: ['state:sc=RESOLVED', 'state:sent.MAREK=HOLD2'], who: 'claire', text: 'The morning plan still holds in this motion. Working heavy timber from scratch in this roll would’ve been a different story.' },
      { src: 'NL_D24_06_010', if: ['state:h2=TOOL_SECURED_RESOLVED', 'state:sent.MAREK=SEA_CHEST'], text: 'The Cormorant leans deeper into each roll. Spray snaps across the lower wheelhouse windows. Claire braces a hand against the edge of the chart table.' },
      { src: 'NL_D24_06_011', if: ['state:h2=TOOL_SECURED_RESOLVED', 'state:sent.MAREK=SEA_CHEST'], who: 'claire', text: 'The roll’s noticeably heavier than it was at nine. No coastal shelter left to blunt it.' },
      { src: 'NL_D24_06_012', if: ['state:h2=TOOL_SECURED_RESOLVED', 'state:sent.MAREK=SEA_CHEST', 'state:sc1e'], who: 'marek', text: 'Bridge—Marek. Rolling’s making the flow gauges a bit harder to read down here, Captain, so I’m taking it slow. Housing’s solid. I’ll finish stage two before watch ends.' },
      { src: 'NL_D24_06_013', if: ['state:h2=TOOL_SECURED_RESOLVED', 'state:sent.MAREK=SEA_CHEST', '!state:sc1e'], who: 'marek', text: 'Bridge—Marek. Rolling’s heavy down here, Captain, so I’m taking it slow. Housing’s solid—once the filter’s clear I’ll run the flow check and wrap the whole job before watch ends.' },
      { src: 'NL_D24_06_014', if: ['state:h2=TOOL_SECURED_RESOLVED', 'state:sent.MAREK=SEA_CHEST'], who: 'captain', text: 'Copy that, Marek. Keep me posted.' },
      { src: 'NL_D24_06_015', if: ['state:h2=TOOL_SECURED_RESOLVED', 'state:sent.MAREK=SEA_CHEST'], who: 'claire', text: 'Morning plan still holds—good thing Hold 2 was already off the board yesterday.' },
      { src: 'NL_D24_06_032', if: ['!state:h2=TOOL_SECURED_RESOLVED', 'state:sc=OPEN', 'state:sent.MAREK=HOLD2'], who: 'claire', text: 'The roll’s noticeably heavier than it was at nine. No coastal shelter out here—the swell hits straight on.' },
      { src: 'NL_D24_06_033', if: ['!state:h2=TOOL_SECURED_RESOLVED', 'state:sc=OPEN', 'state:sent.MAREK=HOLD2'], who: 'marek', text: 'Main wedges are seated in Hold 2, Captain. Motion’s slowing me down a bit, but I can wrap it up. Sea-chest wasn’t touched today—that’ll be mine first thing tomorrow.' },
      { src: 'NL_D24_06_034', if: ['!state:h2=TOOL_SECURED_RESOLVED', 'state:sc=OPEN', 'state:sent.MAREK=HOLD2'], who: 'captain', text: 'Copy that. Finish Hold 2 cleanly.' },
      { src: 'NL_D24_06_035', if: ['!state:h2=TOOL_SECURED_RESOLVED', 'state:sent.MAREK=SEA_CHEST', '!state:noon=1B'], text: 'A heavy roll presses the ship down to starboard.' },
      { src: 'NL_D24_06_036', if: ['!state:h2=TOOL_SECURED_RESOLVED', 'state:sent.MAREK=SEA_CHEST', '!state:noon=1B'], who: 'claire', text: 'The roll’s heavier than it was at nine.' },
      { src: 'NL_D24_06_037', if: ['!state:h2=TOOL_SECURED_RESOLVED', 'state:sent.MAREK=SEA_CHEST', '!state:noon=1B', 'state:on.SAM=HOLD2'], who: 'marek', text: 'Rolling’s heavier down here than this morning, but I’ll keep a steady pace and finish the sea-chest. Sam’s checking Hold 2 today; if it needs tools, that waits for tomorrow morning.' },
      { src: 'NL_D24_06_038', if: ['!state:h2=TOOL_SECURED_RESOLVED', 'state:sent.MAREK=SEA_CHEST', '!state:noon=1B', '!state:on.SAM=HOLD2'], who: 'marek', text: 'Rolling’s heavier down here than this morning, but I’ll keep a steady pace and finish the sea-chest. Hold 2 will have to wait until tomorrow morning.' },
      { src: 'NL_D24_06_035', if: ['state:sent.MAREK=RESERVE'], text: 'A heavy roll presses the ship down to starboard.' },
      { src: 'NL_D24_06_036', if: ['state:sent.MAREK=RESERVE'], who: 'claire', text: 'The roll’s heavier than it was at nine.' },
      { src: 'NL_D24_06_039', if: ['state:sent.MAREK=RESERVE'], who: 'marek', text: 'No maintenance on the board for me today. Whatever’s left below decks will have my name on it first thing tomorrow.' }
    ],
    /* D24-08 · 15:45 · what the settled work reports, each result on its own (never by the dispatch alone) */
    outer_d24_08_results: [
      { src: 'NL_D24_08_001', if: ['state:res.HOLD2=RESOLVED', 'state:h2sam', '!state:noondec=REASSIGN'], text: 'The overhead cage lights sway gently in Hold 2. The air smells of diesel, cold steel, and fresh pine wedges. Marek is wiping his hands on a grey rag, his red thermos wedged upright in a corner bracket. Sam stands beside Crate H2-01, leaning his shoulder gently against the timber frame to test it—solid.' },
      { src: 'NL_D24_08_002', if: ['state:res.HOLD2=RESOLVED', 'state:h2sam', '!state:noondec=REASSIGN'], who: 'sam', text: 'It’s solid. Yesterday I could hear the whole bay working every time we rolled.' },
      { src: 'NL_D24_08_003', if: ['state:res.HOLD2=RESOLVED', 'state:h2sam', '!state:noondec=REASSIGN'], who: 'marek', text: 'Wedges are seated and the cross-brace is bolted down. I can’t say the sea could never shift it again, Captain, but in the swell we’re in now, it’s not going anywhere.' },
      { src: 'NL_D24_08_004', if: ['state:res.HOLD2=RESOLVED', 'state:h2sam', '!state:noondec=REASSIGN'], who: 'sam', text: 'I’ve been going on about Hold 2 since Day 23. It feels good to close the hatch and finally be at ease about what’s below.' },
      { src: 'NL_D24_08_005', if: ['state:res.HOLD2=RESOLVED', 'state:h2sam', '!state:noondec=REASSIGN'], who: 'marek', text: 'Good work, Sam. You spotted six millimeters of lateral looseness in that support frame—exactly the sort of early warning worth catching. Now I’m going to get something warm before dinner.' },
      { src: 'NL_D24_08_006', if: ['state:res.HOLD2=RESOLVED', 'state:h2sam', '!state:noondec=REASSIGN'], text: 'He nods to you and climbs the ladder. Sam logs the completion time and the crate’s current position, snaps his notebook shut, and follows him up.' },
      { src: 'NL_D24_08_007', if: ['state:res.HOLD2=RESOLVED', '!state:h2sam', '!state:noondec=REASSIGN'], who: 'marek', text: 'Went down and checked it—the support frame did have six millimeters of lateral looseness. Wedges are seated and the cross-brace is bolted down. I can’t say the sea could never shift it again, Captain, but in the swell we’re in now, it’s not going anywhere. Now I’m going to get something warm before dinner.' },
      { src: 'NL_D24_08_008', if: ['state:res.HOLD2=RESOLVED', '!state:h2sam', '!state:noondec=REASSIGN', 'state:team.HOLD2=CAPTAIN+MAREK'], text: 'You set the work light back in its rack and verify the bracing log with Marek; assisting crew are not credited as the tool-securing performer.' },
      { src: 'NL_D24_08_009', if: ['state:res.HOLD2=RESOLVED', '!state:h2sam', '!state:noondec=REASSIGN', 'state:team.HOLD2=MAREK'], text: 'Marek logs the inspection and bracing times, shoulders his tool bag, and climbs back to the deck.' },
      { src: 'NL_D24_08_010', if: ['state:res.HOLD2=OPEN', 'state:did.HOLD2.INSPECT_SUPPORTS', 'state:team.HOLD2=SAM'], text: 'Sam comes into the wheelhouse with his notebook and a piece of white chalk, calm and focused.' },
      { src: 'NL_D24_08_011', if: ['state:res.HOLD2=OPEN', 'state:did.HOLD2.INSPECT_SUPPORTS', 'state:team.HOLD2=SAM'], who: 'sam', text: 'Captain, I went through Hold 2. The support frame has about six millimeters of lateral looseness. I tightened the outer straps as a temporary measure and marked a chalk baseline by Crate H2-01—but structural bracing takes Marek’s tools and wedges. I can’t sign that off for him.' },
      { src: 'NL_D24_08_012', if: ['state:res.HOLD2=OPEN', 'state:did.HOLD2.INSPECT_SUPPORTS', 'state:team.HOLD2=SAM'], who: 'captain', text: 'Good to know what we’re looking at, Sam. File the measurements—tool bracing stays for Marek.' },
      { src: 'NL_D24_08_013', if: ['state:res.HOLD2=OPEN', 'state:did.HOLD2.INSPECT_SUPPORTS', 'state:team.HOLD2=CAPTAIN+SAM'], text: 'You and Sam work down the side framing of Hold 2, shifting the work light onto the third support bay.' },
      { src: 'NL_D24_08_014', if: ['state:res.HOLD2=OPEN', 'state:did.HOLD2.INSPECT_SUPPORTS', 'state:team.HOLD2=CAPTAIN+SAM'], who: 'sam', text: 'I’ve logged what we found, Captain—about six millimeters of lateral play in the support frame. Tightening the outer straps only buys us a temporary hold, and I’ve laid the chalk baseline beside H2-01. Locking the frame down properly still takes Marek’s tools.' },
      { src: 'NL_D24_08_015', if: ['state:res.HOLD2=OPEN', 'state:did.HOLD2.INSPECT_SUPPORTS', 'state:team.HOLD2=CAPTAIN+SAM'], text: 'You countersign the inspection log, confirming that today covered inspection and temporary securing—not structural tool bracing.' },
      { src: 'NL_D24_08_016', if: ['state:res.HOLD2=OPEN', '!state:did.HOLD2.INSPECT_SUPPORTS'], who: 'sam', text: 'I re-tensioned the outer straps for the current roll, Captain. The frame base itself is unchanged—tool bracing still waits on Marek, so we can’t call the job closed today.' },
      { src: 'NL_D24_08_017', if: ['state:res.HOLD2=OPEN', '!state:did.HOLD2.INSPECT_SUPPORTS', 'state:team.HOLD2=CAPTAIN+SAM'], text: 'You log your assist time beside Sam’s note; the tool-securing line remains blank.' },
      { src: 'NL_D24_08_018', if: ['state:res.SEA_CHEST=RESOLVED', 'state:h2e=TOOL_SECURED_RESOLVED'], text: 'Marek comes up from below smelling of warm oil and seawater, his red thermos tucked under one arm. He lays the engine log squarely on the chart table and signs the bottom line with a deliberate stroke.' },
      { src: 'NL_D24_08_019', if: ['state:res.SEA_CHEST=RESOLVED', 'state:h2e=TOOL_SECURED_RESOLVED', 'state:sc1e'], who: 'marek', text: 'Filter’s clean. Cooling flow held steady through the roll. That’s the whole job signed off, Captain—not just the half we had time for yesterday.' },
      { src: 'NL_D24_08_020', if: ['state:res.SEA_CHEST=RESOLVED', 'state:h2e=TOOL_SECURED_RESOLVED', 'state:sc1e'], who: 'captain', text: 'Appreciate you seeing it all the way through, Marek.' },
      { src: 'NL_D24_08_021', if: ['state:res.SEA_CHEST=RESOLVED', 'state:h2e=TOOL_SECURED_RESOLVED', 'state:sc1e'], who: 'marek', text: 'I don’t mind changing plans when the deck needs it. Just feels better when the engine room isn’t carrying yesterday’s leftovers. I’m going to go get a hot cup before dinner.' },
      { src: 'NL_D24_08_022', if: ['state:res.SEA_CHEST=RESOLVED', 'state:h2e=TOOL_SECURED_RESOLVED', '!state:sc1e'], who: 'marek', text: 'Filter’s clean and cooling flow held steady through the roll. The whole job’s signed off, Captain.' },
      { src: 'NL_D24_08_023', if: ['state:res.SEA_CHEST=RESOLVED', 'state:h2e=TOOL_SECURED_RESOLVED', '!state:sc1e'], who: 'captain', text: 'Appreciate you wrapping that up cleanly, Marek.' },
      { src: 'NL_D24_08_024', if: ['state:res.SEA_CHEST=RESOLVED', 'state:h2e=TOOL_SECURED_RESOLVED', '!state:sc1e'], who: 'marek', text: 'Good to have the engine room clear. I’m going to go get a hot cup before dinner.' },
      { src: 'NL_D24_08_025', if: ['state:res.SEA_CHEST=RESOLVED', '!state:h2e=TOOL_SECURED_RESOLVED', '!state:report'], who: 'marek', text: 'Sea-chest is wrapped up, Captain—filter’s clean and cooling flow held steady through the roll. That’s off the engine room’s books for tomorrow.' },
      { src: 'NL_D24_08_026', if: ['state:noon=1B', 'state:res.SEA_CHEST=RESOLVED'], who: 'marek', text: 'Sea-chest is done—filter clean, cooling flow steady through the whole roll. That’s one system completely off the board.' },
      { src: 'NL_D24_08_027', if: ['state:noon=1B', 'state:res.SEA_CHEST=RESOLVED'], text: 'Down at the Hold 2 companionway, you pass Sam crouching just inside the hatch with white chalk and his notebook. He isn’t angry—just focused on leaving an accurate record.' },
      { src: 'NL_D24_08_028', if: ['state:noon=1B', 'state:res.SEA_CHEST=RESOLVED'], who: 'sam', text: 'I marked where it was at noon. The crate’s still upright. I can’t tell you what’s happening inside, but Marek will have a clear starting point tomorrow.' },
      { src: 'NL_D24_08_029', if: ['state:noondec=REASSIGN', 'state:res.HOLD2=RESOLVED'], who: 'sam', text: 'The loose frame’s braced now. H2-01 is still a little past its original mark, but I haven’t seen any exterior damage. I’ve kept both positions in the log.' },
      { src: 'NL_D24_08_030', if: ['state:noondec=REASSIGN', 'state:res.HOLD2=RESOLVED'], who: 'marek', text: 'Hold 2’s braced. That red line’s my morning tomorrow, Captain. Cooling flow still needs a proper check before we’re anywhere near Northlight.' },
      { src: 'NL_D24_08_032', if: ['state:by.D24-SWELL=CLAIRE'], who: 'claire', text: 'Our afternoon roll and swell observations are logged. I’ve kept source, timestamp, and what’s still unknown clearly separated—without a second verified record, we can’t pretend we’ve cross-checked it.' },
      { src: 'NL_D24_08_033', if: ['state:by.D24-SWELL=CAPTAIN'], who: 'captain', text: 'Own-ship afternoon offshore roll and swell observations archived; record does not represent conditions at other vessels’ positions.' },
      { src: 'NL_D24_08_034', if: ['state:by.D24-SWELL=SAM'], who: 'sam', text: 'I logged the roll down by the cargo hold, Captain. It only tells us what’s happening where I was standing—the rest of the picture has to come from other records.' }
    ],
    /* D24-09 · 17:45 · Claire, maintenance × arrival estimate. "Reconciled" needs an approved window (DEC-02): not reachable yet */
    outer_d24_09_summary: [
      { src: 'NL_D24_09_001', if: ['state:maint=CLEARED', 'state:eta=RECONCILED'], who: 'claire', text: 'Hold 2, the sea-chest, and the arrival window are all logged. We won’t be scrambling when Northlight opens the channel tomorrow.' },
      { src: 'NL_D24_09_002', if: ['state:maint=CLEARED', '!state:eta=RECONCILED'], who: 'claire', text: 'That’s one less job hanging over tomorrow. We still haven’t reconciled the arrival window, though—Northlight will be asking for one.' },
      { src: 'NL_D24_09_003', if: ['state:maint=BACKLOG', 'state:eta=RECONCILED'], who: 'claire', text: 'We’ve got an updated arrival estimate ready for Northlight. Marek still has unfinished maintenance first thing tomorrow, but at least we won’t be calling them with yesterday’s numbers.' },
      { src: 'NL_D24_09_004', if: ['state:maint=BACKLOG', '!state:eta=RECONCILED'], who: 'claire', text: 'Marek has to take yesterday’s unfinished work first thing tomorrow—he won’t be free for anything else—and we still haven’t reconciled our arrival estimate. Tomorrow’s going to be tight.' }
    ],
    /* D24-10 · dusk, on the Foredeck: the mandatory opening */
    outer_d24_10_sunset: [
      { src: 'NL_D24_10_001', text: 'The cloud bank along the western horizon splits open. Low northern sunlight turns the slate-blue swell dark copper. For a full minute, no one on deck says a word.' },
      { src: 'NL_D24_10_002', who: 'claire', text: 'Twenty-four days out, and this is still the best part of the passage.' },
      { src: 'NL_D24_10_003', who: 'marek', text: 'Quiet, too. Even the hull stops complaining for a minute.' }
    ],
    /* D24-11 · Jonas takes the wheel */
    outer_d24_11_jonas: [
      { src: 'NL_D24_11_001', who: 'jonas', text: 'I have the wheel, Captain. Today’s logs are all filed on the chart table.' },
      { src: 'NL_D24_11_002', if: ['state:maint=BACKLOG'], who: 'jonas', text: 'Marek’s going to be straight back on the remaining work below at first light. Get some rest.' },
      { src: 'NL_D24_11_003', if: ['state:maint=CLEARED'], who: 'jonas', text: 'Rare night without an open work sheet hanging over the lower deck. Tomorrow morning might actually breathe a little.' }
    ],
    /* D25-01 · 07:30 */
    outer_d25_01_open: [
      { src: 'NL_D25_01_001', text: 'Day 25. Two days out from the coast, and the offshore swell has leveled into a steady rhythm. Northlight Research Station is close enough now that every choice on today’s board lands directly on arrival readiness.' },
      { src: 'NL_D25_01_002', who: 'jonas', text: 'Morning, Captain. Steady night—log’s on the chart table.', do: [{ actor: { id: 'jonas', hide: true, exit: 'down' } }] }
    ],
    /* D25-01 · Marek and Claire, by the Day 25 lock and the arrival estimate. {{overdueSingleCoreName}} is bound to the one Core that is due */
    outer_d25_01_state: [
      { src: 'NL_D25_01_003', if: ['state:lock=FREE'], who: 'marek', text: 'Hold 2 and the sea-chest are both wrapped up, Captain. I’m free for whatever else you need today.' },
      { src: 'NL_D25_01_004', if: ['state:lock=LOCKED_SINGLE', 'state:lockdue.HOLD2', 'state:h2=NOT_INSPECTED'], who: 'marek', text: 'Hold 2 is into day three now, Captain. That job takes my primary shift first—I’ll head down, check what we have, and handle what the inspection turns up.' },
      { src: 'NL_D25_01_005', if: ['state:lock=LOCKED_SINGLE', 'state:lockdue.HOLD2', 'state:h2=INSPECTED_UNRESOLVED'], who: 'marek', text: 'Hold 2 is into day three now, Captain. That has to take my shift first today—what gets signed off depends on the actual check and work down there.' },
      { src: 'NL_D25_01_005', if: ['state:lock=LOCKED_SINGLE', 'state:lockdue.SEA_CHEST'], who: 'marek', text: 'The sea-chest is into day three now, Captain. That has to take my shift first today—what gets signed off depends on the actual check and work down there.' },
      { src: 'NL_D25_01_006', if: ['state:lock=LOCKED_DUAL_CHOOSE'], who: 'marek', text: 'Both Hold 2 and the sea-chest hit day three today, Captain. I only have one day shift—you’ll need to decide which one I take first. The other stays open as overdue.' },
      { src: 'NL_D25_01_007', if: ['state:eta=RECONCILED'], who: 'claire', text: 'We reconciled the run yesterday and logged the arrival window. When Northlight asks how we got it, we can walk them through the numbers.' },
      { src: 'NL_D25_01_008', if: ['state:eta=OPEN'], who: 'claire', text: 'We haven’t reconciled the run since Point Meridian. Northlight opens the channel at eleven-thirty—if they ask when we’re getting in, we’re still working off our original estimate.' }
    ],
    /* D25-01 · always said */
    outer_d25_01_radio_window: [
      { src: 'NL_D25_01_009', who: 'claire', text: 'For the eleven-thirty radio window, if we want to coordinate a receiving crew with the station today, someone needs to be assigned to the radio on the board.' }
    ],
    /* D25-04 · 11:30 · the Northlight radio window, held by whoever was sent to it at 09:00 (Claire speaks only when it is hers). The estimate is described as it stands AT THE CALL. No arrival window is approved (DEC-02): the first answer is NL_D25_04_059, route A and every line with a window are not reachable, and when the run was reconciled before today there is no approved line that says so, so the status lines are left out there */
    outer_d25_04_call: [
      { src: 'NL_D25_04_002', text: 'Wheelhouse. 11:30 ST. Northern static clears into a dry, practical voice from shore.' },
      { src: 'NL_D25_04_003', if: ['state:recv=CLAIRE'], who: 'claire', text: 'Northlight Ops, this is Cormorant on our scheduled window. Over.' },
      { src: 'NL_D25_04_003', if: ['state:recv=CAPTAIN'], who: 'captain', text: 'Northlight Ops, this is Cormorant on our scheduled window. Over.' },
      { src: 'NL_D25_04_004', who: 'northlight_ops', text: 'We can pull together a receiving crew. But they’ll have to come off station duties, and I need to know when. Your delivery target is Day 28, zero-seven-thirty. What can you actually commit to? Over.' },
      { src: 'NL_D25_04_006', if: ['state:recv=CLAIRE', 'state:etacall=STARTED_0900'], who: 'claire', text: 'The passage check started at nine isn’t finished yet—we only have preliminary figures on the table.' },
      { src: 'NL_D25_04_007', if: ['state:recv=CLAIRE', 'state:etacall=NOT_STARTED'], who: 'claire', text: 'We’re still using the rough estimate made before we passed Point Meridian.' },
      { src: 'NL_D25_04_009', if: ['state:recv=CAPTAIN', 'state:etacall=STARTED_0900'], text: 'You glance down at the unfinished morning run math started at nine on the chart table. The handset waits in your hand.' },
      { src: 'NL_D25_04_010', if: ['state:recv=CAPTAIN', 'state:etacall=NOT_STARTED'], text: 'You glance at the rough estimate drawn up before the ship passed Point Meridian. The handset is in your hand.' },
      { src: 'XH_1130_ETA_CONSULT', if: ['state:recv=CLAIRE', 'state:etacall=DONE_BEFORE_TODAY'], who: 'claire', text: 'We checked our progress yesterday, but we still don’t have a reliable arrival window to give Northlight.' },
      { id: 'outer_d25_04_round1', kind: 'required', choice: [
          { id: 'receiving_now', src: 'NL_D25_04_059', text: 'Ask the station to arrange a receiving crew, even though we have no specific arrival window yet.',
            then: [
              { src: 'NL_D25_04_025', if: ['state:recv=CLAIRE'], who: 'claire', text: 'Northlight, we don’t have a specific arrival window yet, but our delivery target remains Day 28 at zero-seven-thirty. Could you begin planning receiving arrangements with that target in mind? Over.' },
              { src: 'NL_D25_04_026', if: ['state:recv=CAPTAIN'], who: 'captain', text: 'Northlight, we don’t have a specific arrival window yet, but our delivery target remains Day 28 at zero-seven-thirty. Requesting that you consider receiving arrangements against that target. Over.' },
              { src: 'NL_D25_04_027', if: ['!state:etacall=DONE_BEFORE_TODAY'], who: 'northlight_ops', text: 'Before I make that arrangement, Captain—have you checked your actual run since passing Point Meridian?' },
              { src: 'NL_D25_04_028', if: ['state:etacall=STARTED_0900', 'state:recv=CLAIRE'], who: 'claire', text: 'Not finished yet, Northlight. We started reconciling the run at zero-nine-hundred this morning—we only have preliminary numbers so far. Over.' },
              { src: 'NL_D25_04_028', if: ['state:etacall=STARTED_0900', 'state:recv=CAPTAIN'], who: 'captain', text: 'Not finished yet, Northlight. We started reconciling the run at zero-nine-hundred this morning—we only have preliminary numbers so far. Over.' },
              { src: 'NL_D25_04_029', if: ['state:etacall=NOT_STARTED', 'state:recv=CLAIRE'], who: 'claire', text: 'Not yet, Northlight. What we have right now is still our rough estimate from before Point Meridian. Over.' },
              { src: 'NL_D25_04_029', if: ['state:etacall=NOT_STARTED', 'state:recv=CAPTAIN'], who: 'captain', text: 'Not yet, Northlight. What we have right now is still our rough estimate from before Point Meridian. Over.' },
              { src: 'NL_D25_04_060', who: 'northlight_ops', text: 'Without a specific arrival time, I can’t confirm a receiving crew yet. I have station work to cover too. Bring me a checked estimate and we’ll talk definite arrangements.' },
              { src: 'NL_D25_04_061', if: ['state:recv=CLAIRE', '!state:etacall=DONE_BEFORE_TODAY'], who: 'claire', text: 'We haven’t even given them a specific time yet. They can’t pull staff away for that. Let’s check the passage properly before we ask them to commit anyone.' },
              { id: 'outer_d25_04_round2_b', kind: 'required', choice: [
                  { id: 'b1', src: 'NL_D25_04_032', text: 'Ask them to hold a provisional slot on tomorrow’s planning sheet. We’ll call before their roster closes.', do: [{ dayRadio: { first: 'RECEIVING_NOW', second: '1' } }],
                    then: [
                      { src: 'NL_D25_04_033', if: ['state:recv=CLAIRE'], who: 'claire', text: 'Copy that, Northlight. Please hold a provisional slot on tomorrow’s planning sheet—we’ll reconcile our run and call back before your roster closes tomorrow evening. Over.' },
                      { src: 'NL_D25_04_033', if: ['state:recv=CAPTAIN'], who: 'captain', text: 'Copy that, Northlight. Please hold a provisional slot on tomorrow’s planning sheet—we’ll reconcile our run and call back before your roster closes tomorrow evening. Over.' },
                      { src: 'NL_D25_04_034', who: 'northlight_ops', text: 'All right. I’ll keep your arrival on the planning sheet until tomorrow evening. Crew isn’t confirmed, though—you’ll need to raise us with the updated window.' }
                    ] },
                  { id: 'b2', src: 'NL_D25_04_035', text: 'Don’t ask them to hold anyone yet. We’ll contact them once we have a better estimate.', do: [{ dayRadio: { first: 'RECEIVING_NOW', second: '2' } }],
                    then: [
                      { src: 'NL_D25_04_036', if: ['state:recv=CLAIRE'], who: 'claire', text: 'Understood, Northlight. Don’t hold anyone for us yet—we’ll raise you once we’ve checked our arrival timing. Over.' },
                      { src: 'NL_D25_04_036', if: ['state:recv=CAPTAIN'], who: 'captain', text: 'Understood, Northlight. Don’t hold anyone for us yet—we’ll raise you once we’ve checked our arrival timing. Over.' },
                      { src: 'NL_D25_04_037', who: 'northlight_ops', text: 'Understood. I’ll keep my people on station duties. Call when your timing’s clearer and we’ll see what we can set up.' }
                    ] }
                ] }
            ] },
          { id: 'tentative', src: 'NL_D25_04_012', text: 'Be upfront that the timing is still uncertain and request a tentative arrangement for now.',
            then: [
              { src: 'NL_D25_04_040', if: ['state:recv=CLAIRE', 'state:etacall=STARTED_0900'], who: 'claire', text: 'Northlight, we started reconciling our run this morning and don’t have final figures yet, so our timing’s still uncertain. We’d like to ask for a provisional arrangement for now. Over.' },
              { src: 'NL_D25_04_041', if: ['state:recv=CAPTAIN', 'state:etacall=STARTED_0900'], who: 'captain', text: 'Northlight, we started reconciling our run this morning and don’t have final figures yet, so our timing’s still uncertain. Requesting a provisional arrangement for now. Over.' },
              { src: 'NL_D25_04_042', if: ['state:recv=CLAIRE', 'state:etacall=NOT_STARTED'], who: 'claire', text: 'Northlight, we haven’t reconciled our run since Point Meridian, so our arrival timing isn’t firm enough yet. We’d like to ask for a provisional arrangement for now. Over.' },
              { src: 'NL_D25_04_043', if: ['state:recv=CAPTAIN', 'state:etacall=NOT_STARTED'], who: 'captain', text: 'Northlight, we haven’t reconciled our run since Point Meridian, so our arrival timing isn’t firm enough yet. Requesting a provisional arrangement for now. Over.' },
              { src: 'XH_1130_ETA_REQUEST', if: ['state:recv=CLAIRE', 'state:etacall=DONE_BEFORE_TODAY'], who: 'claire', text: 'Northlight, we’ve checked our progress, but we still can’t give you a reliable arrival window. We’d like to request a provisional arrangement for now. Over.' },
              { src: 'XH_1130_ETA_REQUEST', if: ['state:recv=CAPTAIN', 'state:etacall=DONE_BEFORE_TODAY'], who: 'captain', text: 'Northlight, we’ve checked our progress, but we still can’t give you a reliable arrival window. We’d like to request a provisional arrangement for now. Over.' },
              { src: 'NL_D25_04_044', who: 'northlight_ops', text: 'All right, I’ll hold a provisional receiving slot for now. We have to lock our roster tomorrow evening—can you call back before then with an updated arrival estimate?' },
              { id: 'outer_d25_04_round2_c', kind: 'required', choice: [
                  { id: 'c1', src: 'NL_D25_04_045', text: 'Yes. We’ll review the run and contact you before tomorrow’s roster closes.', do: [{ dayRadio: { first: 'TENTATIVE', second: '1' } }],
                    then: [
                      { src: 'NL_D25_04_046', if: ['state:recv=CLAIRE'], who: 'claire', text: 'Northlight, we’ll check our arrival timing again tomorrow and call back before your roster locks tomorrow evening. Over.' },
                      { src: 'NL_D25_04_046', if: ['state:recv=CAPTAIN'], who: 'captain', text: 'Northlight, we’ll check our arrival timing again tomorrow and call back before your roster locks tomorrow evening. Over.' },
                      { src: 'NL_D25_04_047', who: 'northlight_ops', text: 'Good. I’ll leave room in the schedule until then. Bring me the updated window and we’ll settle the receiving crew.' }
                    ] },
                  { id: 'c2', src: 'NL_D25_04_048', text: 'We can’t promise a check-in time yet. Keep your people on normal duties.', do: [{ dayRadio: { first: 'TENTATIVE', second: '2' } }],
                    then: [
                      { src: 'NL_D25_04_049', if: ['state:recv=CLAIRE'], who: 'claire', text: 'Northlight, we can’t commit to a set check-in time yet—keep your crew on normal duties, and we’ll raise you when we have firmer numbers. Over.' },
                      { src: 'NL_D25_04_049', if: ['state:recv=CAPTAIN'], who: 'captain', text: 'Northlight, we can’t commit to a set check-in time yet—keep your crew on normal duties, and we’ll raise you when we have firmer numbers. Over.' },
                      { src: 'NL_D25_04_050', who: 'northlight_ops', text: 'Understood. We’ll run on our standard station roster. Call us when you have firmer word.' }
                    ] }
                ] }
            ] }
        ] }
    ],
    /* D25-04 · after the call, by its recorded outcome */
    outer_d25_04_close: [
      { src: 'NL_D25_04_051', text: 'The handset settles back into its cradle. The wheelhouse goes quiet except for the steady vibration of the diesel underfoot.' },
      { src: 'NL_D25_04_054', if: ['state:arr=PROVISIONAL_HOLD', 'state:recv=CLAIRE'], who: 'claire', text: 'Their roster locks tomorrow evening. We’ll need to call in an updated arrival estimate before then and confirm the receiving crew.' },
      { src: 'NL_D25_04_055', if: ['state:arr=PROVISIONAL_HOLD', 'state:recv=CAPTAIN'], text: 'You jot a reminder beside tomorrow’s date to raise Northlight again. The provisional slot holds for now, but before their roster locks tomorrow evening you’ll need to send an updated estimate and confirm.' },
      { src: 'NL_D25_04_056', if: ['state:arr=NONE', 'state:recv=CLAIRE'], who: 'claire', text: 'The delivery still goes ahead as planned. Receiving crew isn’t settled yet—we’ll need to raise them again.' },
      { src: 'NL_D25_04_057', if: ['state:arr=NONE', 'state:recv=CAPTAIN'], text: 'The receiving line in the logbook remains blank. Delivery proceeds as planned, but a receiving crew still needs to be confirmed with Northlight.' }
    ],
    /* D25-05 · 11:30 · nobody was sent to the radio: the window passes */
    outer_d25_05_silent: [
      { src: 'NL_D25_05_001', text: 'At eleven-thirty, only sparse static drifts out of the main channel. Nobody on today’s board was assigned to Northlight’s radio window, and the slot slips past in silence.' },
      { src: 'NL_D25_05_002', text: 'You enter a note in the log: no contact made with Northlight Station today; receiving arrangements remain open, with no callback promised—you will need to initiate contact tomorrow.' }
    ],
    /* D25-06 · afternoon · what the settled work reports. Marek’s delayed observation comes first, and only when his work today really filed it */
    outer_d25_06_results: [
      { src: 'NL_D25_06_010', if: ['state:saw.HOLD2'], who: 'marek', text: 'Something here, Captain. H2-01 isn’t quite where Sam marked it earlier. The line’s still clear, but I can’t tell you when it moved.' },
      { src: 'NL_D25_06_001', if: ['state:res.HOLD2=RESOLVED', 'state:h2e=NOT_INSPECTED'], who: 'marek', text: 'Checked down there today, Captain—turned out the third support bay had about six millimeters of lateral looseness. Tool bracing’s done and logged now, though nobody’s opened the crate to check the instruments inside.' },
      { src: 'NL_D25_06_002', if: ['state:res.HOLD2=RESOLVED', '!state:h2e=NOT_INSPECTED', 'state:sc=RESOLVED'], who: 'marek', text: 'Hold 2’s braced and signed off. With the sea-chest already behind us, I might actually drink a hot mug of tea sitting down tomorrow—assuming nothing else decides to shake loose overnight.' },
      { src: 'NL_D25_06_009', if: ['state:res.HOLD2=RESOLVED', '!state:h2e=NOT_INSPECTED', 'state:sc=OPEN'], who: 'marek', text: 'Hold 2’s braced and logged. One heavy job off the list, anyway. The sea-chest is still waiting below, so I’m not putting the coveralls away just yet.' },
      { src: 'NL_D25_06_003', if: ['state:on.MAREK=HOLD2', '!state:res.HOLD2=RESOLVED'], who: 'marek', text: 'Hold 2 took my shift today, Captain. I’ve logged the inspection and tool work that actually got done; the unsigned stage stays open in the log.' },
      { src: 'NL_D25_06_004', if: ['state:res.SEA_CHEST=RESOLVED', 'state:sc1e'], who: 'marek', text: 'No need to pull the filter again since it was cleaned earlier. I finished the cooling-flow check and signed the whole job off, Captain. Won’t be hanging over us tomorrow.' },
      { src: 'NL_D25_06_005', if: ['state:res.SEA_CHEST=RESOLVED', '!state:sc1e'], who: 'marek', text: 'Filter cleaning and cooling-flow check are both wrapped up, Captain—sea-chest is signed off. Won’t be hanging over us tomorrow.' },
      { src: 'NL_D25_06_006', if: ['state:on.MAREK=SEA_CHEST', '!state:res.SEA_CHEST=RESOLVED'], who: 'marek', text: 'Sea-chest took my primary shift today, Captain. Completed stages keep their records; whatever isn’t signed off stays on tomorrow’s maintenance sheet.' },
      { src: 'NL_D25_06_007', if: ['state:lockwas=LOCKED_DUAL_CHOOSE', 'state:lockchose=HOLD2', 'state:sc=OPEN'], text: 'A quiet line sits at the foot of the log: The sea-chest remains unresolved and enters the overdue queue at the end of Day 25, carrying into Day 26.' },
      { src: 'NL_D25_06_007', if: ['state:lockwas=LOCKED_DUAL_CHOOSE', 'state:lockchose=SEA_CHEST', '!state:h2=TOOL_SECURED_RESOLVED'], text: 'A quiet line sits at the foot of the log: Hold 2 remains unresolved and enters the overdue queue at the end of Day 25, carrying into Day 26.' }
    ],
    /* D25-07 · evening · Jonas before the night watch */
    outer_d25_07_jonas: [
      { src: 'NL_D25_07_010', text: 'Night lamps come on as Jonas climbs to the wheelhouse with a fresh mug of coffee, getting ready to take the night watch.' },
      { src: 'NL_D25_07_011', who: 'jonas', text: 'Almost time to take over. Funny thing—every time we get within two days of port, the ship goes quieter. Nobody’s even sighted the pier yet, and half the crew’s already packing in their heads.' },
      { src: 'NL_D25_07_012', if: ['!state:lockwas=FREE'], who: 'jonas', text: 'Marek left his red thermos on the workbench twice this week. That’s usually how I know he’s stretched thin.' },
      { src: 'NL_D25_07_013', if: ['state:lockwas=FREE'], who: 'jonas', text: 'Marek actually sat down for five minutes with a hot cup of tea this morning. Haven’t seen him that relaxed since Day 20.' }
    ],
    /* D25-08 · night · the Captain’s log: what was agreed with Northlight and what was promised, from the recorded call and commitments (NL_D25_08_002 needs two generated summaries the catalogue does not define: left out) */
    outer_d25_08_log: [
      { src: 'NL_D25_08_001', text: 'Day 25 · Night · Outer Pelagic — The sea has settled into a steady swell. The Cormorant holds her northerly heading with just over two days remaining to the Day 28 · 07:30 delivery target.' },
      { src: 'NL_D25_08_003', if: ['state:arr=COORDINATION_ACCEPTED'], text: 'Reached a receiving coordination agreement with Northlight Station; staff scheduling is underway against the current window, with exact pier call-out time to be narrowed after Day 26 review.' },
      { src: 'NL_D25_08_004', if: ['state:arr=PROVISIONAL_HOLD'], text: 'Provisional hold only; receiving crew not yet confirmed.' },
      { src: 'NL_D25_08_005', if: ['state:arr=NONE', '!state:radioout=NOT_CONTACTED'], text: 'Contact made, but no receiving arrangement reached.' },
      { src: 'NL_D25_08_006', if: ['state:radioout=NOT_CONTACTED'], text: 'No contact made with Northlight Station today; receiving arrangements remain open (no callback promised).' },
      { src: 'NL_D25_08_007', if: ['state:commit.DAY26_ETA_REVIEW_CALL'], text: 'Review the arrival estimate tomorrow as agreed and follow up with Northlight to narrow exact receiving and call-out details.' },
      { src: 'NL_D25_08_008', if: ['state:commit.DAY26_ROSTER_CALLBACK'], text: 'Contact Northlight before their roster locks tomorrow evening with an updated arrival estimate.' },
      { src: 'NL_D25_08_009', if: ['state:commit.PROMPT_NOTICE_ON_MATERIAL_SHIFT'], text: 'Whether tomorrow or Day 27, notify Northlight promptly if any material shift in arrival timing appears.' },
      { src: 'NL_D25_08_010', if: ['!state:commit.DAY26_ETA_REVIEW_CALL', '!state:commit.DAY26_ROSTER_CALLBACK'], text: 'No callback time has been promised to Northlight; initiate contact tomorrow to arrange a receiving crew.' },
      { src: 'NL_D25_08_011', text: 'You close the logbook and switch off the chart-table lamp. Below decks, the diesel hums evenly as the Cormorant holds north.' }
    ]
  },

  /* ── Texts the shared board and result page show for this route (task cards, buttons, result lines) ── */
  prompts: {
    outer_d24_board_when: 'Day 24 · 09:00 ST',
    outer_d24_board_confirm: 'Confirm Assignments & Advance',
    outer_d24_card_h2_inspect_t: 'Hold 2: Inspect & Secure',
    outer_d24_card_h2_inspect_b: 'Hold 2 has not had a formal inspection yet. Check the crates and support structure and secure as needed. If left unfinished today, it becomes mandatory tomorrow. Eligible: Sam (inspection and temporary securing; cannot complete structural tool securing) / Marek (structural inspection and tool securing); Hold 2 accepts up to 2 crew: Sam + Marek, Sam + Captain (Captain assist only), or Marek + Captain (Captain assist only).',
    outer_d24_card_h2_secure_t: 'Hold 2: Tool-Secure Support Frame',
    outer_d24_card_h2_secure_b: 'Yesterday’s inspection found 6 mm of lateral looseness in the support frame, not yet tool-secured. If left unfinished today, it becomes mandatory tomorrow. Tool securing requires Marek (Captain may join as second crew to assist).',
    outer_d24_card_sc_t: 'Sea-Chest Maintenance',
    outer_d24_card_sc_half_b: 'Filter was cleaned and reassembled yesterday; cooling-flow check still pending. If left unfinished today, it becomes mandatory tomorrow. Eligible: Marek only.',
    outer_d24_card_sc_full_b: 'Requires both filter cleaning/reassembly and cooling-flow check. If left unfinished today, it becomes mandatory tomorrow. Eligible: Marek only.',
    outer_d24_card_eta_t: 'Reconcile Passage & Arrival Estimate',
    outer_d24_card_eta_b: 'Northlight Station will ask for an arrival estimate tomorrow when coordinating a receiving crew. Reconcile distance run, remaining track, and logged records to update the arrival window. Eligible: Claire / Captain.',
    outer_d24_card_swell_t: 'Compare Offshore Swell Observations (Today Only)',
    outer_d24_card_swell_b: 'Record today’s offshore roll and swell against earlier timestamped logs to judge whether working conditions are departing from plan. Eligible: Claire / Captain / Sam (roll observation near the cargo hold).',
    outer_d24_results_when: 'Day 24 · {{dayResultsFrom}}–{{dayResultsTo}} ST',
    outer_d24_res_h2_done: 'Completed — Hold 2 has been tool-secured; this Core will not lock Marek on Day 25.',
    outer_d24_res_h2_open: 'Inspection complete — Marek’s tool securing is still pending; if unresolved at day end, Day 25 mandatory assignment applies.',
    outer_d24_res_sc_done: 'Completed — Sea-chest filter and cooling-flow stages are signed off.',
    outer_d24_res_eta_logged: 'Passage reviewed · Arrival window unavailable',
    outer_d24_res_swell_done: 'Own-ship roll and swell observations are filed with their time and place.',
    outer_d24_res_sc_stage1: 'Filter cleaned and reassembled (Stage 1 complete); cooling flow pending.',
    outer_photo_outer_photo_d24_fulmars: 'Fulmars off the foredeck',
    outer_photo_outer_photo_d24_sunset: 'The northern sunset',
    outer_photo_outer_photo_d25_mist: 'Morning mist and open sea',
    outer_wall_empty: 'The board holds only a few empty pushpins and an old routing note.',
    outer_d24_arr_sam_passage: 'Ask Sam to pass the Hold 2 companionway this morning',
    outer_d24_arr_sam_passage_note: 'Only while Sam stays in Reserve. Not an assignment: no task is done by it.',
    outer_d24_rec_sam_note: 'Sam’s cargo note · 10:30',
    outer_d24_results_go: 'Continue',
    outer_d25_results_when: 'Day 25 · {{dayResultsFrom}}–{{dayResultsTo}} ST',
    outer_d25_res_h2_done: 'Completed — Hold 2 has been tool-secured',
    outer_d25_rec_delayed: 'Hold 2 · Marek’s observation',
    outer_d25_board_when: 'Day 25 · 09:00 ST',
    outer_d25_board_confirm: 'Confirm Assignments & Advance to 11:30 ST',
    outer_d25_lock_single: 'This inherited maintenance task has entered its mandatory shift today. Marek is assigned to cover it; actual completion will be settled this afternoon based on work performed.',
    outer_d25_lock_dual: 'Both Hold 2 and the sea-chest have entered their mandatory shift today. Marek can only take one primary job per day—choose which he prioritizes first.',
    outer_d25_choose_h2: 'Prioritize Hold 2',
    outer_d25_choose_sc: 'Prioritize Sea-Chest',
    outer_d25_card_recv_t: 'Northlight Station Receiving Coordination (11:30 Radio Window)',
    outer_d25_card_recv_b: 'Northlight Station has limited shore personnel. Channel opens at 11:30—assign Claire or the Captain to contact the station, share our arrival estimate, and coordinate a receiving crew. Eligible: Claire / Captain.',
    outer_d25_card_eta_t: 'Reconcile Passage & Arrival Estimate (Day 2 Carry-Forward)',
    outer_d25_card_eta_b: 'Run has not been reconciled since Point Meridian. A check started at 09:00 today will sign off this afternoon; only preliminary figures are available at the 11:30 radio window. Eligible: Claire / Captain.',
    outer_jr_task_hold2: 'Hold 2: Tool-Secure Support Frame',
    outer_jr_task_sea_chest: 'Sea-Chest Maintenance',
    outer_jr_task_o24_eta: 'Reconcile Passage & Arrival Estimate',
    outer_jr_task_d24_swell: 'Compare Offshore Swell Observations (Today Only)',
    outer_jr_task_o25_recv: 'Northlight Station Receiving Coordination (11:30 Radio Window)',
    outer_jr_res_hold2_resolved_d24: 'Completed — Hold 2 has been tool-secured; this Core will not lock Marek on Day 25.',
    outer_jr_res_hold2_resolved: 'Completed — Hold 2 has been tool-secured',
    outer_jr_res_hold2_open: 'Inspection complete — Marek’s tool securing is still pending; if unresolved at day end, Day 25 mandatory assignment applies.',
    outer_jr_res_sea_chest_resolved: 'Completed — Sea-chest filter and cooling-flow stages are signed off.',
    outer_jr_res_sea_chest_open: 'Filter cleaned and reassembled (Stage 1 complete); cooling flow pending.',
    outer_jr_res_o24_eta_done: 'Passage reviewed · Arrival window unavailable',
    outer_jr_res_d24_swell_done: 'Own-ship roll and swell observations are filed with their time and place.',
    outer_jr_radio_coordination_accepted: 'Reached a receiving coordination agreement with Northlight Station; staff scheduling is underway against the current window, with exact pier call-out time to be narrowed after Day 26 review.',
    outer_jr_radio_provisional_hold: 'Provisional hold only; receiving crew not yet confirmed.',
    outer_jr_radio_none: 'Contact made, but no receiving arrangement reached.',
    outer_jr_radio_not_contacted: 'No contact made with Northlight Station today; receiving arrangements remain open (no callback promised).',
    outer_jr_commit_day26_eta_review_call: 'Review the arrival estimate tomorrow as agreed and follow up with Northlight to narrow exact receiving and call-out details.',
    outer_jr_commit_day26_roster_callback: 'Contact Northlight before their roster locks tomorrow evening with an updated arrival estimate.',
    outer_jr_commit_prompt_notice_on_material_shift: 'Whether tomorrow or Day 27, notify Northlight promptly if any material shift in arrival timing appears.'
  }
};
