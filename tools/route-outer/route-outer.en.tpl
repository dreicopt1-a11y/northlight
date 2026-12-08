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
/*NOTES*/
  },

  /* ── Dialogues. `src` = string id in the V3.3 catalogue; the Chinese file holds the same lines in the same order. ── */
  dialogues: {
/*DIALOGUES*/
  },

  /* ── Texts the shared board and result page show for this route (task cards, buttons, result lines) ── */
  prompts: {
/*PROMPTS*/
  }
};
