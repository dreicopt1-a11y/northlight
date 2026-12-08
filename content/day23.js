/* content/day23.js */
/* content/day23.js */
/*
 * Voyage Game — Day 23 content (Chart Table vertical slice, part 1)
 * Source: "Day 23 Implementation Handoff". Confirmed rules are marked [CONFIRMED];
 * anything written to fill a gap is marked [PROVISIONAL] and should be replaced
 * when Task 6A.3 settles timing, narrative and state details.
 *
 * Structure follows the prologue engine (scenes, dialogues, notes) plus a `day23`
 * block read by chart.js: crew, tasks, evidence, rules text and the resolution
 * functions for 14:00 and 17:30.
 * Information flow [CONFIRMED]: mandatory briefing (six concerns) → optional evidence investigation
 * → primary crew assignment → task outcomes → conditional revision.
 * Language: English here; Simplified Chinese in content/day23.zh.js (same IDs and line order). Both PROVISIONAL until 6A.3 is final.
 *
 * FINDING YOUR WAY: every part starts with a banner you can search for.
 *   "§ SCENES"      then "SCENE · 08:00", "SCENE · 08:30", "SCENE · 09:00", "SCENE · 14:00", "SCENE · 17:30", "SCENE · 18:00", "SCENE · Day 24"
 *   "§ DIALOGUES"   then "DIALOGUE · 08:00", "· 08:30", "· 14:00", "· 14:10", "· 17:30", "· 17:45", "· 18:00"
 *   "§ DOCUMENTS"   notes and evidence source texts
 *   "§ BOARD DATA"  then "BOARD · crew / tasks / evidence / ...", "SETTLEMENT · 14:00", "SETTLEMENT · 17:30", "ROUTE · 18:00"
 * The Chinese file mirrors this one by id; change both together.
 *
 * v0.8 (independent playtest fixes, 2026-10-25):
 *   - 14:00 extra-work branch: if Sam confirms the loose support and Marek had no primary task, the Captain may ask
 *     Marek to take on unscheduled repair work (revision kind EXTRA_WORK; the INTERRUPT kind is unchanged).
 *   - status words and a separate risk label (finishing a task is not removing a risk); route board with a schematic,
 *     route-relevant preparation and a neutral recap; plain 17:30 transition; old fax context via Claire; no task codes.
 *   - crew morale events (shared value, see content/meta.js and morale.js): D23_MAREK_INTERRUPTED, D23_MAREK_EXTRA_WORK.
 *     [Phase 3A, 2026-11-21] Both are retired and no longer triggered: a legitimate reassignment or late assignment
 *     does not lower Crew Morale. Day 23 now applies no morale event.
 */
window.VOYAGE_CONTENT = {
  /* ── § META ──────────────────────────────────────────────────────────────────────────────────────── */
  meta: {
    id: 'voyage-day23',
    title: 'Voyage Game · Day 23',
    script: 'Day 23 Implementation Handoff (6A.3 pending)',
    build: 'day23-proto-0.4',
    start: 'd23_brief',
    config: { idleNudgeMs: 25000 },
    ui: {
      start_kicker: 'Voyage Game · Day 23 prototype',
      start_title: 'Day 23',
      start_help: 'Look around the ship, talk to the crew, then plan the day at the chart table. Click or tap things to look closer; click, tap or press Space to move dialogue on.',
      sum_finished: 'Day 23 slice finished.', sum_running: 'Day 23 slice still in progress.',
      restart: 'Restart Day 23', target: 'no design target set yet',
      test_off_help: 'Test mode adds “Test data” and “Decision trace” buttons: session counts, the event log, the hidden world and run comparison. Leave it off when a player is testing. Adding {code} to the page address also turns it on.'
    }
  },

  /* ── § GUIDANCE PROMPTS (onboarding text, not story) ─────────────────────────────────────────────── */
  /* Contextual guidance (onboarding UI, not story). */
  prompts: {
    // [Schema 5] photo caption on the Mess wall (dayflow: the prompt ending in `_photo_<opportunity id>`)
    d23_photo_photo_d23_morning_watch: 'The Morning Watch',
    d23_wall_empty: 'The board holds only a few empty pushpins and an old routing note.',
    d23_tour: 'Before work starts at nine, you can move around the ship and talk to the crew.',
    'd23_tour:door_deck': 'Out to the foredeck and Hold 2',
    'd23_tour:stairs_mess': 'Down to the mess',
    'd23_tour:claire_talk': 'Talk to the crew',
    'd23_tour:chart_table': 'Plan today’s work here when you’re ready',
    'd23_deck_tour:hold2_below': 'Go below to Hold 2',
    'd23_deck_tour:hold2_hatch': 'Inspection record',
    'd23_deck_tour:sam_talk': 'Talk to Sam',
    d23_journal: 'When you’re ready, open the Captain’s Journal to plan today’s work.'
  },

  /* ── § CHARACTERS ────────────────────────────────────────────────────────────────────────────────── */
  characters: {
    claire: { name: 'Claire', color: '#b7c46a' },
    marek: { name: 'Marek', color: '#d8664e' },
    sam: { name: 'Sam', color: '#6fb0c9' },
    jonas: { name: 'Jonas', color: '#9aa3c0' },
    // The player's own spoken lines after a decision (never a recommendation). No figure on stage.
    captain: { name: 'Captain', color: '#d9c48f' },
    // [4.2] A voice on the radio from shore (Day 25, 11:30). No figure on stage. The Chinese lines name it with `as`.
    northlight_ops: { name: 'Northlight Ops', color: '#b9b3a4' }
  },

  /* ── § SCENES (in story order) ───────────────────────────────────────────────────────────────────── */
  scenes: {
    /* ── SCENE · 08:00 · Morning briefing in the wheelhouse (mandatory, same in every world) ───────── */
    /* 08:00 · Morning briefing [CONFIRMED beat; dialogue PROVISIONAL] */
    d23_brief: {
      period: 'present', day: 'Day 23', place: 'Wheelhouse', time: '08:00 ST',
      art: 'wheelhouse', artState: { logOpen: false, mug: true, day23: true },
      audio: { engine: 1, sea: 0.6 },
      actors: [
        { id: 'claire', x: 24, bottom: 0, h: 56 },
        { id: 'jonas', x: 43, bottom: 0, h: 60, prop: 'mug' },
        { id: 'sam', x: 62, bottom: 0, h: 60 },
        { id: 'marek', x: 81, bottom: 0, h: 64, prop: 'thermos' }
      ],
      // The briefing is mandatory. It names every operational concern the crew already knows about;
      // exploration afterwards only adds detail. The Captain's notes go into the Journal automatically.
      onFirstEnter: [
        // [Save/Load stage 2] Checkpoint (§5.10): the prologue is over and recorded. Nothing of this list has run.
        { checkpoint: 'd23_brief_open' },
        { title: { kicker: 'M/S Cormorant · five days to Northlight', text: 'DAY 23', sub: '08:00 ST · Morning briefing', ms: 2600 } },
        { dialogue: 'briefing' },   // [Playtest build] three lines, one speaker at a time, each advanced by the player
        { briefingNotes: 'EV_BRIEFING' },
        // [V2] The briefing hands over to the wheelhouse at 08:30. The assignment board opens only from the chart table.
        { goto: 'd23_bridge', transition: 'fade' }
      ],
      hotspots: []
    },

    /* ── SCENE · 08:30 · Wheelhouse before work starts: overview, Journal, chart, night watch log, fax ──── */
    /* 08:30 · Optional exploration: wheelhouse */
    d23_bridge: {
      period: 'present', day: 'Day 23', place: 'Wheelhouse', time: '08:30 ST',
      art: 'wheelhouse', artState: { logOpen: false, mug: true, day23: true },
      audio: { engine: 1, sea: 0.6 },
      actors: [{ id: 'claire', x: 46, bottom: 0, h: 56 }],
      onFirstEnter: [
        { title: { text: '08:30 ST', sub: 'A little time before nine', size: 'small', ms: 1200, pass: true } }
      ],
      // [revision 11-17] Straight after the briefing the next step is pointed out: the Captain's Journal on the desk (the
      // same book as on Day 22). It stays until the player opens it, and comes back if they wander off and return.
      // [11-17c] First an overview of where the player can go and what they can do (four places lit, nothing dimmed, gone
      // at the first use of anything). The Journal is lit on its own only afterwards, and without dimming.
      onEnter: [
        { guide: { id: 'd23_tour', tour: ['door_deck', 'stairs_mess', 'claire_talk', 'chart_table'], next: { id: 'd23_journal', target: 'chart_table', soft: true } }, if: '!plan_committed' },
        { hint: 'map', if: '!plan_committed' }
      ],
      hotspots: [
        // The id stays 'chart_table' (logs, tests and the Journal's Today's Work tab use it); the object is now the Journal
        // book on the desk. The chart beside it opens the Map; Jonas's night watch log is its own notebook on the console.
        { id: 'chart_table', label: 'Captain’s Journal · today’s work', kind: 'required', step: 1, rect: [230.5, 690, 291.5, 172],
          // [V2] Opens "Today's Assignments" over the wheelhouse at 08:30, with the draft kept. Leaving it ("Back to the
          // wheelhouse") just closes it: no scene change, so the clock never goes back. Only RUN TURN moves on to 09:00.
          onClick: [{ chart: 'plan' }, { goto: 'd23_chart', transition: 'zoom', if: 'plan_committed' }] },
        { id: 'desk_chart', label: 'Chart · open the Map', kind: 'optional', rect: [0, 690, 230.5, 250],
          onClick: [{ map: 'desk_chart' }] },
        { id: 'night_log', label: 'Night Watch Log · Jonas', kind: 'optional', rect: [266, 452, 236, 84],
          onClick: [{ note: 'EV_NIGHT_LOG' }, { evidence: 'EV_NIGHT_LOG' }] },
        { id: 'claire_talk', label: 'Claire', kind: 'optional', actor: 'claire', rect: [0, 0, 200, 400],
          onClick: [{ dialogue: 'ask_claire' }] },
        { id: 'weather_fax', label: 'Weather fax', kind: 'optional', rect: [995, 695, 120, 90],
          // d23_fax_viewed records that the player has read the fax (set only after the note is closed). It unlocks
          // the fax question for Claire; it is never set by the hidden world or by other weather evidence.
          onClick: [{ note: 'EV_OLD_FAX' }, { evidence: 'EV_OLD_FAX' }, { set: { d23_fax_viewed: true }, if: '!d23_fax_viewed' }] },
        { id: 'camera', label: 'Sam’s camera', kind: 'optional', rect: [1120, 440, 140, 90],
          onClick: [{ note: 'NOTE_CAMERA' }] },
        { id: 'peach_label', label: 'Peach can label', kind: 'optional', rect: [36, 176, 160, 142],
          onClick: [{ note: 'NOTE_PEACH' }] },
        { id: 'door_deck', label: 'Door · out to the foredeck', kind: 'optional', rect: [1400, 220, 200, 700],
          onClick: [{ goto: 'd23_deck', transition: 'light' }] },
        // [opening redesign] Always open: it no longer depends on the parked Day 22 evening scene (was when: 'd22_outcome').
        { id: 'stairs_mess', label: 'Stairs · down to the mess', kind: 'optional', rect: [1110, 792, 280, 208],
          onClick: [{ goto: 'd23_mess', transition: 'fade' }] }
      ]
    },

    /* ── SCENE · 08:30 · Mess (Marek) ──────────────────────────────────────────────────────────────── */
    /* 08:30 · Optional: the mess, as Day 22 left it (tin and tape player only; no new information) */
    d23_mess: {
      period: 'present', day: 'Day 23', place: 'Mess', time: '08:30 ST',
      art: 'mess', artState: { light: 'morning', clock: '08:30', carry: true, galley: true, marek: true },
      audio: { engine: 0.3, sea: 0.15 },
      // [V2.3 environments] Marek sits on the bench behind the table (the table is the foreground layer, drawn over him).
      // Where he is at 08:30 is scenery: it changes nothing about who can be assigned at 09:00.
      actors: [{ id: 'marek', x: 62, bottom: 30, h: 38 }],
      back: { to: 'd23_bridge', label: 'Back up to the wheelhouse', transition: 'fade' },
      hotspots: [
        // The door the mess art already shows (art.js mess: x 1328–1546, y 98–618), back up to the wheelhouse.
        // Same destination and transition as the Back button, which stays as the accessible alternative.
        { id: 'mess_door_wheelhouse', label: 'Door · back to the wheelhouse', kind: 'optional', rect: [1340, 112, 196, 506],
          onClick: [{ goto: 'd23_bridge', transition: 'fade' }] },
        // [v0.9.1] Coffee corner (art.js galleyCorner, x 140–358): "Pouring at Sea", optional, galley.js. Making a drink uses
        // no assignment, moves no clock and changes no flag, card, morale or risk. Content: content/galley.js.
        // [v0.9.2] Larger target (the machine, its lamp and the mugs); on the first visit galley.js shows its label briefly.
        { id: 'mess_coffee_corner', label: 'Coffee corner · pour a drink', kind: 'optional', rect: [132, 282, 236, 206],
          onClick: [{ galley: 'pour' }] },
        { id: 'marek_talk', label: 'Marek', kind: 'optional', actor: 'marek', rect: [9, 6, 182, 394],
          onClick: [{ dialogue: 'ask_marek' }] },
        { id: 'mess_thermos', label: 'Marek’s thermos', kind: 'optional', rect: [1030, 528, 62, 150],
          onClick: [{ dialogue: 'obs_thermos', mode: 'ambient' }] },
        // [Schema 5, 11-30] The Mess photo wall, the shared component (dayflow.js dayWall). Before the handoff it shows
        // Day 23's own inventory and photographs; the same ones are there after it. Reading it changes nothing.
        { id: 'd23_wall', label: 'Photo wall', kind: 'optional', rect: [1100, 250, 220, 200],
          onClick: [{ dayWall: { empty: 'd23_wall_empty' } }] }
      ]
    },

    /* ── SCENE · 08:30 · Foredeck (Sam, Hold 2 hatch record, way below) ────────────────────────────── */
    /* 08:30 · Optional exploration: foredeck (art.js vista). [V2.3 environments] Outdoor scene: sea and sky first.
       Sam stays by the Hold 2 hatch; Marek is in the mess. The hatch record (EV_HOLD2_TAG) and going below are two
       separate hotspots. Rects follow the recomposed art (stem at y 650): hatch 654–946 × 764–890, scuttle 434–578 × 800–962. */
    d23_deck: {
      period: 'present', day: 'Day 23', place: 'Foredeck', time: '08:30 ST',
      art: 'vista',
      audio: { engine: 0.15, sea: 0.4, wind: 0.3 },
      actors: [
        { id: 'sam', x: 64.5, bottom: 6, h: 21 }
      ],
      // [11-17c] First time on the foredeck: the way below, the hatch record and Sam are pointed out once.
      onEnter: [{ guide: { id: 'd23_deck_tour', tour: ['hold2_below', 'hold2_hatch', 'sam_talk'] } }, { hint: 'look_again' }],
      back: { to: 'd23_bridge', label: 'Back to the wheelhouse', transition: 'fade' },
      hotspots: [
        { id: 'horizon', label: 'Look out at the horizon', kind: 'optional', rect: [330, 330, 940, 240],
          onClick: [{ gaze: { id: 'horizon', rect: [300, 300, 1000, 240], dialogue: 'obs_horizon' } }] },
        { id: 'hold2_hatch', label: 'Hold 2 hatch · inspection record', kind: 'optional', rect: [650, 756, 300, 138], shipMotion: true,
          onClick: [{ note: 'EV_HOLD2_TAG' }, { evidence: 'EV_HOLD2_TAG' }] },
        // [Schema 5 · shared photography] The one Day 23 photo opportunity ("The Morning Watch"), before the routes part.
        // Optional; the player's own choice in the dialogue is the only thing that uses a sheet. Gone once taken.
        { id: 'd23_spot_morning_watch', label: 'Photograph · The Morning Watch', kind: 'optional', when: '!state:photo.photo_d23_morning_watch', rect: [1300, 330, 250, 230],
          onClick: [{ dialogue: 'd23_photo_morning_watch' }] },
        { id: 'hold2_below', label: 'Go below to Hold 2', kind: 'optional', rect: [428, 792, 156, 176], shipMotion: true,
          onClick: [{ goto: 'd23_hold2', transition: 'down' }] },
        { id: 'sam_talk', label: 'Sam', kind: 'optional', actor: 'sam', rect: [-14, -4, 228, 408],
          onClick: [{ dialogue: 'ask_sam' }] }
      ]
    },

    /* ── SCENE · 08:30 · Hold 2, below the foredeck ────────────────────────────────────────────────── */
    /* 08:30 · Optional exploration: Hold 2, below deck (art.js hold2). [V2.3 environments]
       A place to stand in, not an inspection: nothing here reads the hidden world, grants a card, moves the clock, uses an
       assignment or changes a flag. Observations are single ambient lines. The pouch re-opens EV_HOLD2_TAG only if the
       player already has it (note only, no `evidence` action, so no second card and no new timestamp). */
    d23_hold2: {
      period: 'present', day: 'Day 23', place: 'Hold 2 · Below Deck', time: '08:30 ST',
      art: 'hold2',
      audio: { engine: 0.3, sea: 0.1, muffle: true },
      actors: [],
      back: { to: 'd23_deck', label: 'Back up to the foredeck', transition: 'up' },
      hotspots: [
        { id: 'h2_racks', label: 'Cargo racks', kind: 'optional', rect: [50, 250, 440, 380],
          onClick: [{ dialogue: 'obs_h2_racks', mode: 'ambient' }] },
        { id: 'h2_supports', label: 'Support frames', kind: 'optional', rect: [1090, 640, 420, 280],
          onClick: [{ dialogue: 'obs_h2_supports', mode: 'ambient' }] },
        { id: 'h2_record', label: 'Hold 2 inspection record · read again', kind: 'optional', rect: [596, 418, 112, 138], when: 'card:EV_HOLD2_TAG',
          onClick: [{ note: 'EV_HOLD2_TAG' }] },
        { id: 'h2_pouch', label: 'Document pouch', kind: 'optional', rect: [596, 418, 112, 138], when: '!card:EV_HOLD2_TAG',
          onClick: [{ dialogue: 'obs_h2_pouch', mode: 'ambient' }] },
        { id: 'h2_ladder', label: 'Ladder · back up to the foredeck', kind: 'optional', rect: [896, 0, 124, 640],
          onClick: [{ goto: 'd23_deck', transition: 'up' }] }
      ]
    },

    /* ── Day 24 scenes live in the route files ──────────────────────────────────────────────────────
       content/route-outer.js (d24_outer, Outer Pelagic) and content/route-inner.js (d24_inner, Sherrard Sound), each with
       its .zh.js. Reached from the Day 23 end card / recap (chart.js picks the scene of the committed route). */

    /* ── SCENE · 09:00 · Chart table: the plan board (Today’s Work), then work begins ──────────────── */
    /* 09:00 · Chart table, primary assignment, RUN TURN [CONFIRMED] */
    d23_chart: {
      period: 'present', day: 'Day 23', place: 'Chart table', time: '09:00 ST',
      art: 'chart',
      audio: { engine: 0.9, sea: 0.5 },
      actors: [],
      // [V2] Entered after RUN TURN (from the chart table in d23_bridge): 09:00, the turn runs. The board is opened here only
      // when a facilitator starts at this scene directly (?start=d23_chart).
      onEnter: [
        { chart: 'plan', if: '!plan_committed' },
        { goto: 'd23_bridge', transition: 'fade', if: '!plan_committed' },
        // [11-20] The "Work begins" title was removed: the 14:00 title in the next scene carries the jump.
        { resolve: 'mid', if: 'plan_committed' },
        { goto: 'd23_1400', transition: 'fade', if: 'plan_committed' }
      ],
      hotspots: []
    },

    /* ── SCENE · 14:00 · Mid-day reports and the 14:10 reassignment decision ───────────────────────── */
    /* ~14:00 · Mid-turn resolution; the single conditional revision [CONFIRMED rule; timing PROVISIONAL] */
    d23_1400: {
      period: 'present', day: 'Day 23', place: 'Wheelhouse', time: '14:00 ST',
      art: 'wheelhouse', artState: { logOpen: false, mug: false, day23: true },
      audio: { engine: 1, sea: 0.8 },
      actors: [
        { id: 'claire', x: 30, bottom: 0, h: 56 },
        { id: 'sam', x: 54, bottom: 0, h: 60, hidden: true },
        { id: 'marek', x: 78, bottom: 0, h: 64, hidden: true }
      ],
      // Every legal plan gets exactly one Hold 2 report (flags from resolveMid; mutually exclusive).
      // The revision dialogue only plays when the revision was offered and decided. [Day 23 P0]
      // v0.8: two kinds of revision. INTERRUPT (Marek on the sea-chest) is unchanged; EXTRA_WORK (Marek had no
      // primary task) has its own report, board text and answers. Both need Sam's confirmed finding (hold2_slack_found).
      onFirstEnter: [
        // [Save/Load stage 2] Checkpoint (§5.10): the plan is confirmed and the 14:00 settlement is done (d23_chart). Nothing of this list has run.
        { checkpoint: 'd23_1400_report' },
        // [11-20] Passing titles (engine.js Title): no cover, no input. `wait` holds the report back just long enough to read the title.
        { title: { text: '14:00 ST', sub: 'Report', size: 'small', ms: 1000, pass: true, wait: 1100 } },
        // [opening redesign 2026-11-15] The 14:00 summary in the Journal (report_mid) carries the routine findings. The
        // routine Hold 2 readouts (mid_h2_unchecked, mid_hold2_ok, mid_hold2_ok_capt, mid_h2_team_*, mid_h2_marek_*) are
        // off the main path; they stay in this file, unused. Dialogue plays only around the reassignment choice, under the
        // unchanged eligibility rules in resolveMid (revision_available).
        { chart: 'report_mid' },
        { dialogue: 'mid_hold2_slack', if: ['revision_available', 'hold2_slack_found', '!captain_in_hold2', '!revision_extra'] },
        { dialogue: 'mid_hold2_slack_capt', if: ['revision_available', 'hold2_slack_found', 'captain_in_hold2', '!revision_extra'] },
        { dialogue: 'mid_extra_slack', if: ['revision_available', 'revision_extra', '!captain_in_hold2'] },
        { dialogue: 'mid_extra_slack_capt', if: ['revision_available', 'revision_extra', 'captain_in_hold2'] },
        { dialogue: 'mid_marek_cost', if: 'revision_interrupt' },
        // [V3.3 bridge, contract §1] After a Hold 2 inspection Sam really carried out and reported at 14:00: his one line
        // about the chalk mark, and the reference record, once. The action (chart.js `h2Reference`) decides from the
        // settled day (Sam on the morning's Hold 2 team and his inspection record filed), never from the assignment
        // alone; settlement, flags, morale and the inspection record itself are untouched.
        { h2Reference: { dialogue: 'd23_h2_chalk', evidence: 'EV_D23_H2_CRATE_REFERENCE' } },
        { chart: 'revise', if: 'revision_available' },
        // [Save/Load stage 2] Checkpoint (§5.10): the 14:10 decision is made (or was never offered). The lines below are chosen by its flags.
        { checkpoint: 'd23_1410_decided' },
        { dialogue: 'rev_moved', if: ['revision_moved', '!revision_displaced', 'revision_interrupt'] },
        { dialogue: 'rev_moved_capt', if: ['revision_moved', 'revision_displaced', 'revision_interrupt'] },
        { dialogue: 'rev_kept', if: ['revision_kept', 'revision_interrupt'] },
        { dialogue: 'rev_extra_accept', if: ['revision_moved', '!revision_displaced', 'revision_extra'] },
        { dialogue: 'rev_extra_accept_capt', if: ['revision_moved', 'revision_displaced', 'revision_extra'] },
        { dialogue: 'rev_extra_decline', if: ['revision_kept', 'revision_extra'] },
        { resolve: 'end' },
        { goto: 'd23_1730', transition: 'fade' }
      ],
      hotspots: []
    },

    /* ── SCENE · 17:30 · End-of-day reports, then the 17:45 weather picture ────────────────────────── */
    /* 17:30 · Task outcomes, then 17:45 · what the weather information adds up to */
    d23_1730: {
      period: 'present', day: 'Day 23', place: 'Wheelhouse', time: '17:30 ST',
      art: 'wheelhouse', artState: { logOpen: false, mug: false, day23: true, evening: true },
      audio: { engine: 1, sea: 0.9, wind: 0.3 },
      actors: [
        { id: 'claire', x: 34, bottom: 0, h: 56, prop: 'dividers' },
        { id: 'sam', x: 54, bottom: 0, h: 60, hidden: true },
        { id: 'marek', x: 74, bottom: 0, h: 64, prop: 'thermos', hidden: true }
      ],
      onFirstEnter: [
        // [Save/Load stage 2] Checkpoint (§5.10): the 17:30 settlement is done (end of the 14:00 list). Nothing of this list has run.
        { checkpoint: 'd23_1730_results' },
        { title: { text: '17:30 ST', sub: 'Results', size: 'small', ms: 1000, pass: true, wait: 1100 } },
        // [opening redesign 2026-11-15] The 17:30 outcomes are summarised in the Journal (report_end: status, confirmed
        // result and risk per task). The spoken readouts that repeated it (end_extra_done, end_extra_declined, end_sc_done,
        // end_sc_interrupted, end_sc_none) are off the main path; they stay in this file, unused. Their flags are unchanged.
        { chart: 'report_end' },
        { dialogue: 'evening' },
        // 17:45: Claire sums up only the weather information the crew actually obtained today (no new readings).
        { clock: '17:45' },
        { title: { text: '17:45 ST', sub: 'The weather picture', size: 'small', ms: 1200, pass: true, i18n: ['scenes', 'd23_1730', 'title_wx'] } },
        { dialogue: 'wx_full', if: ['wx_log_done', 'radio_ns'] },
        { dialogue: 'wx_log_coast', if: ['wx_log_done', 'radio_coast'] },
        { dialogue: 'wx_log_only', if: ['wx_log_done', '!radio_ns', '!radio_coast'] },
        { dialogue: 'wx_ns_only', if: ['!wx_log_done', 'radio_ns'] },
        { dialogue: 'wx_coast_only', if: ['!wx_log_done', 'radio_coast'] },
        { dialogue: 'wx_none', if: ['!wx_log_done', '!radio_ns', '!radio_coast'] },
        // [v0.9.2] Claire's one-line introduction (one of the six variants above, conditions unchanged) is followed by the
        // weather picture, which opens by itself: Claire's notes sit beside each piece of evidence, details open in place.
        // The player leaves it with "Continue to Point Meridian" (chart.js wxBoard). Nothing on it changes flags, cards,
        // morale or the route. (v0.9.1's separate question menu, wx_ask, is retired; its useful answers are now notes.)
        { wxBoard: true },
        { goto: 'd23_1800', transition: 'evening' }
      ],
      hotspots: []
    },

    /* ── SCENE · 18:00 · Point Meridian: route decision, recap, end of the slice ───────────────────── */
    /* 18:00 · Point Meridian: the crew's advice, then the irreversible route commitment [SPEC §3, §9, §12] */
    d23_1800: {
      period: 'present', day: 'Day 23', place: 'Wheelhouse', time: '18:00 ST',
      art: 'wheelhouse', artState: { logOpen: false, mug: false, day23: true, evening: true },
      audio: { engine: 1, sea: 1, wind: 0.4 },
      actors: [
        { id: 'claire', x: 28, bottom: 0, h: 56, prop: 'dividers' },
        { id: 'sam', x: 52, bottom: 0, h: 60 },
        { id: 'marek', x: 76, bottom: 0, h: 64, prop: 'thermos' }
      ],
      onFirstEnter: [
        // [Save/Load stage 2] Checkpoint (§5.10): nothing new is committed here; a place to resume before the route is chosen.
        { checkpoint: 'd23_1800_meridian' },
        // [11-20] A new stage of the day: the place is the large word, the time the small line above it.
        { title: { kicker: '18:00 ST', text: 'POINT MERIDIAN', sub: 'Choose the route', ms: 1900, pass: true, wait: 600 } },
        { dialogue: 'route_base' },
        // Sam on the cargo: what the crew actually established (exactly one)
        { dialogue: 'route_cargo_unsecured', if: 'cargo_unsecured' },
        { dialogue: 'route_cargo_resecured', if: 'cargo_resecured' },
        { dialogue: 'route_cargo_resecured_marek', if: 'cargo_resecured_marek' },
        { dialogue: 'route_cargo_ok', if: 'cargo_ok' },
        { dialogue: 'route_cargo_ok_marek', if: 'cargo_ok_marek' },
        { dialogue: 'route_cargo_unknown', if: 'cargo_unknown' },
        // Marek on the engine work (exactly one)
        { dialogue: 'route_engine_done', if: 'sc_done' },
        { dialogue: 'route_engine_open', if: '!sc_done' },
        { dialogue: 'route_radio', if: 'radio_checkin' },
        { chart: 'route' },
        // [Save/Load stage 2] Checkpoint (§5.10): the route is committed. The line below is chosen by its flag.
        { checkpoint: 'd23_route_committed' },
        { dialogue: 'route_go_outer', if: 'route_outer' },
        { dialogue: 'route_go_inner', if: 'route_inner' },
        // [Save/Load stage 2] The end of the day is one transaction (endDay: the record of the day), then the card that
        // shows it (endCard: presentation only, same texts as before). The checkpoint between them is added with the others.
        { endDay: 'd23' },
        // [Save/Load stage 2] Checkpoint (§5.10): Day 23 has ended and its record is made. What follows only shows it.
        { checkpoint: 'd23_ended' },
        { endCard: { kicker: '18:00 ST · Point Meridian', text: 'OUTER PELAGIC ROUTE', sub: 'Course set for the open sea · End of Day 23', i18n: ['scenes', 'd23_1800', 'end_outer'] }, if: 'route_outer' },
        { endCard: { kicker: '18:00 ST · Point Meridian', text: 'SHERRARD SOUND', sub: 'Course set for the inner channel · End of Day 23', i18n: ['scenes', 'd23_1800', 'end_inner'] }, if: 'route_inner' }
      ],
      hotspots: []
    }
  },

  /* ── § DIALOGUES (in story order; each voiced line carries its clip id) ──────────────────────────── */
  /* [Schema 5] Photography opportunities of the shared days (before the routes part): { day, route: null }. The
     inventory and the rules are in campaign-state.js; this only declares that the opportunity exists. */
  photos: {
    photo_d23_morning_watch: { day: 23, route: null }
  },

  dialogues: {
    /* ── DIALOGUE · 08:00 briefing ─────────────────────────────────────────────────────────────────── */
    /* 08:00 briefing [CONFIRMED: six topics, mandatory; wording PROVISIONAL].
       Characters report what they know. Nobody names a source for the knocking or recommends an assignment.
       Identical in every hidden world. */
    briefing: [
      // [Playtest build 2026-11-16] Four spoken lines (Claire has two), manual Next. The full picture (all six concerns, with their
      // uncertainty) is in the Captain's briefing notes (EV_BRIEFING), filed right after, and in the optional conversations.
      // briefing_topic is logged only for what is actually said: voyage and priority (Claire), knock and cargo (Sam),
      // engine (Marek). The weather is not spoken here, so it is NOT logged as heard; it is in the notes.
      { who: 'claire', do: [{ log: { type: 'briefing_topic', data: { topic: 'voyage' } } }],
        voice: 'NL-CLAIRE-005', text: 'Morning, Captain. We reach Point Meridian at six, and that’s where we choose our route.' },
      { who: 'claire', do: [{ log: { type: 'briefing_topic', data: { topic: 'priority' } } }],
        /* wording changed 11-20; the old take still plays until the new one is in (Xi Hu's decision) */ voice: 'NL-CLAIRE-006', text: 'The open-sea route is faster, but it leaves us more exposed to heavy seas. Sherrard Sound is sheltered, but fog could slow us. And there’s more work than hands today.' },
      { who: 'sam', do: [{ actor: { id: 'jonas', hide: true, exit: 'down' } }, { log: { type: 'briefing_topic', data: { topic: 'knock' } } }, { log: { type: 'briefing_topic', data: { topic: 'cargo' } } }],
        /* wording changed 11-20; the old take still plays until the new one is in (Xi Hu's decision) */ voice: 'NL-SAM-007', text: 'Jonas heard knocking from somewhere forward, below deck, last night. I’d like Hold 2 checked.' },
      { who: 'marek', do: [{ log: { type: 'briefing_topic', data: { topic: 'engine' } } }],
        voice: 'NL-MAREK-004', text: 'The seawater intake’s overdue, too. It’s on the work board.' }
    ],

    /* ── DIALOGUE · 08:30 talks and observations (Claire, Sam, Marek, things looked at) ────────────── */
    /* 08:30 optional conversations: more detail on concerns the briefing already raised, plus small talk. */
    ask_claire: [
      { id: 'ask_claire', kind: 'optional', prompt: 'Ask Claire',
        choice: [
          { id: 'night', text: 'Did you hear the knocking last night?',
            then: [{ who: 'claire', text: 'No, I was asleep aft. Jonas wrote it up properly, though. The night log is on the chart table.' }] },
          { id: 'weather', text: 'How sure are we about this weather?',
            then: [{ who: 'claire', text: 'Not very. The pressure is falling slowly, and Buoy 44-North has been silent since yesterday. Until someone out there reports, it’s an old forecast and a feeling.' }] },
          // Only after the player has read the fax by the radio (see d23_bridge.weather_fax).
          { id: 'fax', when: 'd23_fax_viewed', text: 'Is that weather fax by the radio any use?',
            then: [
              { who: 'claire', text: 'That one’s for Haldor South. It isn’t the sea area we’re in, and the warning ran out on Day 21.' },
              { who: 'claire', text: 'Old forecasts still show you how a system was moving. Just don’t read it as today’s weather.' }] },
          { id: 'jonas', text: 'How is Jonas getting on?',
            then: [{ who: 'claire', text: 'Fine. He says the night watch is the only time anyone lets him finish a sentence.' }] },
          // [12-01, Xi Hu] a way out: ends the conversation, says nothing, records nothing but the choice itself
          { id: 'leave', type: 'leave', text: 'Leave it for now' }
        ] }
    ],

    go_plan: [
      { id: 'go_plan', kind: 'optional', prompt: 'The chart table',
        choice: [
          { id: 'now', text: 'Lay out the day’s work now.',
            then: [{ text: 'You spread the chart. It’s nearly nine.', do: [{ set: { plan_now: true } }] }] },
          { id: 'later', text: 'Not yet. Look around first.',
            then: [{ text: 'There’s still a little time before nine.' }] }
        ] }
    ],

    /* Sam's and Marek's answers about the knocking keep both sources open. */
    // [V2.3 environments] One-line observations (ambient, narration). No knowledge beyond what the eye gets from the spot.
    obs_horizon: [{ text: 'Grey water all the way to the horizon. Nothing out there says what tomorrow will bring.' }],
    // [Schema 5] Day 23 photo spot: "Take a Photo" is the only thing that uses a sheet (one, once).
    d23_photo_morning_watch: [
      { id: 'd23_photo_morning_watch_choice', kind: 'required', choice: [
          { id: 'take', when: ['state:canphoto.photo_d23_morning_watch'], text: 'Take a Photo (Shared film left: {{sharedFilmRemaining}})', do: [{ dayPhoto: 'photo_d23_morning_watch' }] },
          { id: 'no_film', when: ['state:film=0', '!state:photo.photo_d23_morning_watch'], text: 'Out of Film (Take a moment to look)' },
          { id: 'skip', text: 'Skip Photo, Return to Deck' }
        ] }
    ],
    obs_h2_racks: [{ text: 'Instrument crates are strapped to racks on both sides of the aisle.' }],
    obs_h2_supports: [{ text: 'The supports and fittings are all here. A glance won’t tell you how secure they are.' }],
    obs_h2_pouch: [{ text: 'A pouch for the hold’s paperwork. The inspection record hangs up at the hatch.' }],
    obs_thermos: [{ text: 'Marek’s thermos sits beside his mug.' }],
    ask_sam: [
      { id: 'ask_sam', kind: 'optional', prompt: 'Ask Sam',
        choice: [
          { id: 'hold2', text: 'What’s worrying you about Hold 2?',
            then: [
              { who: 'sam', note: 'nodding at the hatch', text: 'Rack three is the heavy one. Spectrometer housings. If anything’s going to shift, it’ll be that.' },
              { who: 'sam', text: 'The inspection record is on the hatch. I haven’t been down since Day 16.' }] },
          { id: 'knock', text: 'What do you make of Jonas’s knocking?',
            then: [
              { who: 'sam', text: 'Forward and below deck? That’s either my racks or the anchor chain. The chain locker is right in front of Hold 2.' },
              { who: 'sam', text: 'I can’t tell you which from up here.' }] },
          // [Schema 5] Sam introduces the shared camera (approved wording 11-30). Optional. It uses no film. The
          // ten-sheet statement is true only before any capture; after one, the live count is read instead.
          { id: 'camera', when: ['!state:photoday.23'], text: 'About your camera…',
            then: [
              { who: 'sam', text: 'I’ve brought the instant camera along, Captain. We’ve got ten sheets for the rest of the voyage, and we’re sharing them.' },
              { who: 'sam', text: 'If you see something worth keeping, look for a chance to take a photograph. One picture, one sheet.' },
              { who: 'sam', text: 'We can put the photographs up in the mess. It’ll be nice to have something to remember this voyage by.' }] },
          { id: 'camera_left', when: ['state:photoday.23'], text: 'How much film is left?',
            then: [{ who: 'sam', text: '{{sharedFilmRemaining}} of the ten sheets left, Captain. One picture, one sheet.' }] },
          // [12-01, Xi Hu] a way out: ends the conversation, says nothing, records nothing but the choice itself
          { id: 'leave', type: 'leave', text: 'Leave it for now' }
        ] }
    ],
    ask_marek: [
      { id: 'ask_marek', kind: 'optional', prompt: 'Ask Marek',
        choice: [
          { id: 'strainers', text: 'How long will the engine work take?',
            then: [
              { who: 'marek', note: 'wiping his hands on a rag', text: 'The filter takes the morning if it isn’t too fouled. Checking the cooling flow takes the afternoon.' },
              { who: 'marek', text: 'Hold 2 is Sam’s business until something needs a spanner. Then it’s mine.' }] },
          { id: 'knock', text: 'Did you hear the knocking?',
            then: [
              { who: 'marek', text: 'Not a thing. The engine room is louder than anything up forward.' },
              { who: 'marek', text: 'On a long swell the anchor chain does that in its locker. Has done since Day 3.' },
              { who: 'marek', text: 'Could be something else. Jonas isn’t one to make things up.' }] },
          { id: 'peaches', text: 'I see the peach can is empty.',
            then: [{ who: 'marek', text: 'Sixty-two north at twenty hundred. Empty by twenty thirty. Some traditions you keep.' }] },
          // [12-01, Xi Hu] a way out: ends the conversation, says nothing, records nothing but the choice itself
          { id: 'leave', type: 'leave', text: 'Leave it for now' }
        ] }
    ],

    /* ── DIALOGUE · 14:00 Hold 2 reports (one per plan and world) ──────────────────────────────────── */
    /* 14:00 · Hold 2 reports. Exactly one plays for every legal plan (flags set in resolveMid).
       Physical model [SPEC §7.3 + team decision E1]: LATENT_SLACK = about 6 mm of side-to-side movement at one
       rack 3 support, from two slack strap tensioners and a deck fitting working loose. Repairs use only the
       existing materials: tensioners, the deck fitting, an extra lashing. Nobody claims cargo damage. */
    mid_h2_unchecked: [
      { text: 'Sam stops by the chart table.', do: [{ actor: { id: 'sam', show: true, enter: 'fade' } }] },
      { who: 'sam', text: 'We haven’t properly checked the supports in Hold 2. I can’t tell you whether they’re loose.' }
    ],
    // v0.8: the straps / deck-fitting / instruments detail is on the Evidence Card (Observed / Possible consequence / Unknown),
    // so the spoken report keeps to the finding and why help is needed.
    mid_hold2_slack: [
      { text: 'Sam comes up the ladder two steps at a time.', do: [{ actor: { id: 'sam', show: true, enter: 'up' } }] },
      { who: 'sam', voice: 'NL-SAM-013', text: 'Captain, I found a six-millimetre gap in one of the cargo supports in Hold 2. It shifts from side to side when the ship rolls.' },
      { who: 'sam', text: 'I can check the equipment, but Marek’s the one for heavy repairs. Without him, I can’t fully secure that support.' }
    ],
    // [V3.3 bridge] NL_D23_BRIDGE_H2_CHALK_001. The mark is where crate H2-01 stands on the deck; it is not the
    // 6 mm movement of the rack 3 support, and it says nothing has shifted.
    d23_h2_chalk: [
      { src: 'NL_D23_BRIDGE_H2_CHALK_001', who: 'sam', text: 'I marked H2-01’s position on the deck, too. At least we’ll have something to compare it to if it shifts.' }
    ],
    mid_hold2_slack_capt: [
      { text: '13:50, Hold 2. Sam runs the torch along rack 3 and stops at one of its supports.' },
      { who: 'sam', voice: 'NL-SAM-015', text: 'There. A six-millimetre gap. It shifts from side to side every time she rolls.' },
      { who: 'sam', text: 'Marek’s the one for heavy repairs. Without him, we can’t fully secure that support.' }
    ],
    /* 14:00 · Extra-work branch (Marek had no primary task) [Gemini emergency-work patch, team addendum]:
       discovery and the reason for asking (Sam), Marek's reaction (routine duties, worth doing). No repeat of the
       physical detail; no claim that his routine work is mechanically delayed. */
    mid_extra_slack: [
      { text: 'Sam comes up the ladder two steps at a time.', do: [{ actor: { id: 'sam', show: true, enter: 'up' } }] },
      { who: 'sam', voice: 'NL-SAM-017', text: 'There’s a six-millimetre gap in one of the cargo supports. I’ve tightened what I can, but it needs Marek’s tools.' },
      { who: 'marek', note: 'on the engine-room phone', text: 'I wasn’t put on a main job today, Captain, but I’ve still got my regular rounds.' },
      { who: 'marek', note: 'on the engine-room phone', text: 'If that support’s moving, though, it’s worth sorting before rough water. Your call.' }
    ],
    mid_extra_slack_capt: [
      { text: '13:50, Hold 2. Sam runs the torch along rack 3 and stops at one of its supports.' },
      { who: 'sam', voice: 'NL-SAM-018', text: 'There. A six-millimetre gap. We’ve tightened what we can, but it needs Marek’s tools. He’d have to take your place down here.' },
      { who: 'marek', note: 'on the engine-room phone', text: 'I wasn’t put on a main job today, Captain, but I’ve still got my regular rounds.' },
      { who: 'marek', note: 'on the engine-room phone', text: 'If that support’s moving, though, it’s worth sorting before rough water. Your call.' }
    ],
    mid_hold2_ok: [
      { text: 'Sam leans in at the wheelhouse door.', do: [{ actor: { id: 'sam', show: true, enter: 'fade' } }] },
      { who: 'sam', text: 'The supports in Hold 2 are holding. I checked the mounting points, and nothing appears loose.' },
      { who: 'sam', text: 'That doesn’t tell us exactly what Jonas heard last night.' }
    ],
    mid_hold2_ok_capt: [
      { text: '12:30, Hold 2. You hold the torch while Sam goes over every support on rack 3.' },
      { who: 'sam', text: 'Nothing loose. The supports are holding at every mounting point.' },
      { who: 'sam', text: 'That doesn’t tell us exactly what Jonas heard last night.' }
    ],
    mid_h2_team_slack: [
      { text: 'Sam and Marek come up from the foredeck. Marek still has his tool bag.', do: [{ actor: { id: 'sam', show: true, enter: 'up' } }, { actor: { id: 'marek', show: true, enter: 'up' } }] },
      { who: 'sam', text: 'We found a six-millimetre gap in one of the cargo supports. It was shifting from side to side as the ship rolled.' },
      { who: 'marek', text: 'Two slack straps and a loose deck fitting. I bolted the fitting down, we tightened the straps and added a lashing.' },
      { who: 'sam', text: 'It’s secure for now, and the instruments look undamaged.' }
    ],
    mid_h2_team_ok: [
      { text: 'Sam and Marek come up from the foredeck. Marek still has his tool bag.', do: [{ actor: { id: 'sam', show: true, enter: 'up' } }, { actor: { id: 'marek', show: true, enter: 'up' } }] },
      { who: 'sam', text: 'The supports in Hold 2 are holding. We checked every mounting point, and nothing appears loose.' },
      { who: 'marek', text: 'Deck fittings are tight too.' },
      { who: 'sam', text: 'So that doesn’t tell us what Jonas heard last night.' }
    ],
    mid_h2_marek_slack: [
      { text: 'Marek comes up, wiping his hands.', do: [{ actor: { id: 'marek', show: true, enter: 'up' } }] },
      { who: 'marek', text: 'Rack three in Hold 2. Two straps slack, and the deck fitting under one support had worked loose. About six millimetres of side-to-side movement.' },
      { who: 'marek', text: 'Fitting’s bolted down and the straps are tight. I didn’t open the instrument crates. That’s Sam’s call.' }
    ],
    mid_h2_marek_ok: [
      { text: 'Marek comes up, wiping his hands.', do: [{ actor: { id: 'marek', show: true, enter: 'up' } }] },
      { who: 'marek', text: 'Rack three’s fittings and straps are tight. Nothing’s moving.' },
      { who: 'marek', text: 'I didn’t open the instrument crates. That’s Sam’s call.' }
    ],

    /* ── DIALOGUE · 14:10 Marek on the phone, and the replies after the decision ───────────────────── */
    /* 14:00 · The single conditional revision: what moving Marek would cost, then the spoken confirmation. */
    mid_marek_cost: [
      { who: 'marek', note: 'on the engine-room phone', /* wording changed 11-17; the old take plays again until the new one is in (Xi Hu's decision 11-20) */ voice: 'NL-MAREK-013', text: 'I’ve cleaned the filter, but I haven’t checked the cooling flow yet. If you take me off this now, the engine work stays half-done.' }
    ],
    rev_moved: [
      { who: 'captain', text: 'Leave the engine work there, Marek. Sam needs your help securing the cargo.' },
      { who: 'marek', note: 'on the engine-room phone', text: 'Understood. But remember what’s still unfinished if we take the inner route.' }
    ],
    rev_moved_capt: [
      { who: 'captain', text: 'Leave the engine work there, Marek. Sam needs your help securing the cargo.' },
      { who: 'marek', note: 'on the engine-room phone', text: 'Understood. But remember what’s still unfinished if we take the inner route.' },
      { text: 'You hand your place in Hold 2 to Marek and go back to routine bridge duties.' }
    ],
    rev_kept: [
      { who: 'captain', text: 'Finish the engine work, Marek. Sam, keep monitoring the cargo support.' },
      { who: 'sam', text: 'I’ll keep an eye on it. But the support will remain unsecured.' }
    ],
    rev_extra_accept: [
      { who: 'captain', text: 'Marek, I need you in Hold 2 this afternoon. That support needs securing.' },
      { who: 'marek', note: 'on the engine-room phone', text: 'All right. It pushes my routine work later, and the engine intake will still be waiting.' },
      { who: 'sam', text: 'I’ll head back down with you.' }
    ],
    rev_extra_accept_capt: [
      { who: 'captain', text: 'Marek, I need you in Hold 2 this afternoon. That support needs securing.' },
      { who: 'marek', note: 'on the engine-room phone', text: 'All right. It pushes my routine work later, and the engine intake will still be waiting.' },
      { text: 'You hand your place in Hold 2 to Marek and go back to routine bridge duties.' }
    ],
    rev_extra_decline: [
      { who: 'captain', text: 'Leave it for now, Marek. We’ll make the route decision knowing it’s not fully secured.' },
      { who: 'marek', note: 'on the engine-room phone', text: 'Understood. Just don’t count it as fixed.' },
      { who: 'sam', text: 'I’ll keep an eye on it this afternoon.' }
    ],

    /* ── DIALOGUE · 17:30 end-of-day reports ───────────────────────────────────────────────────────── */
    /* 17:30 · Extra-work branch: only the established securing work; no new inspection or measurement [addendum 4] */
    end_extra_done: [
      { text: 'Marek comes up the stairs with Sam.', do: [{ actor: { id: 'marek', show: true, enter: 'up' } }, { actor: { id: 'sam', show: true, enter: 'up' } }] },
      { who: 'marek', text: 'Straps tightened, deck fitting bolted down, an extra lashing on the support. The seawater intake is as it was this morning.' }
    ],
    end_extra_declined: [
      { who: 'sam', text: 'We found movement in the support this afternoon. I tightened what I could, but it hasn’t been properly reinforced.', do: [{ actor: { id: 'sam', show: true, enter: 'up' } }] }
    ],

    /* 17:30 · What physically changed in the engine work (two stages: filter, then cooling flow) [team decision E4] */
    end_sc_done: [
      { text: 'Marek comes up the stairs.', do: [{ actor: { id: 'marek', show: true, enter: 'up' } }] },
      { who: 'marek', text: 'The filter’s clean and the cooling flow’s been checked. The engine work is done.' }
    ],
    end_sc_interrupted: [
      { text: 'Marek comes up the stairs.', do: [{ actor: { id: 'marek', show: true, enter: 'up' } }] },
      { who: 'marek', text: 'The filter’s clean, but the cooling flow still needs checking. The engine work isn’t finished.' }
    ],
    end_sc_none: [
      { text: 'Marek comes up the stairs.', do: [{ actor: { id: 'marek', show: true, enter: 'up' } }] },
      { who: 'marek', text: 'Nobody’s worked on the seawater intake today. The filter and the cooling flow are as they were this morning.' }
    ],

    /* ── DIALOGUE · 17:45 Claire introduces the weather picture (six variants) ─────────────────────── */
    /* 17:45 · Claire puts together only what the crew obtained today: pressure log (09:00–13:00), radio report
       (Northern Star or coast station), or nothing. No new readings are invented. [team decision E5]
       [v0.9.2] Same six conditions (the scene's `if`s are unchanged); each is now a short, natural introduction, and the
       detail moves onto the weather picture, where Claire's notes sit beside the evidence they explain (days.d23.wxboard).
       The v0.9.1 question menu (wx_ask) is retired: its answers (pressure and damp air, Sam's gap, the Northern Star,
       the coast station, what we don't know) became notes on the board; "where does that leave the two routes?" was
       dropped, since the 08:00 briefing and the 18:00 comparison already set out the trade-off. */
    wx_full: [
      { who: 'claire', if: 'card:EV_RADIO_CLAIRE', text: 'We’ve got our own pressure log and my call with the Northern Star, Captain. I’ve laid it all out on the chart table.' },
      { who: 'claire', if: 'card:EV_RADIO_CAPTAIN', text: 'We’ve got our own pressure log and your call with the Northern Star, Captain. I’ve laid it all out on the chart table.' }
    ],
    wx_log_coast: [
      { who: 'claire', text: 'Our own pressure log, and the coast station broadcast Sam copied down. It’s all on the chart table.' }
    ],
    wx_log_only: [
      { who: 'claire', if: '!card:EV_WX_SAM', text: 'Only our own pressure log today. Nobody out there was heard. Have a look.' },
      { who: 'claire', if: 'card:EV_WX_SAM', text: 'Only Sam’s pressure log today, and nobody out there was heard. Have a look.' }
    ],
    wx_ns_only: [
      { who: 'claire', if: 'card:EV_RADIO_CLAIRE', text: 'No pressure log of our own today, Captain. Just my call with the Northern Star. Here it is.' },
      { who: 'claire', if: 'card:EV_RADIO_CAPTAIN', text: 'No pressure log of our own today, Captain. Just your call with the Northern Star. Here it is.' }
    ],
    wx_coast_only: [
      { who: 'claire', text: 'No pressure log today, and Sam couldn’t raise any ships. Just the coast station broadcast he copied down.' }
    ],
    wx_none: [
      { who: 'claire', text: 'We’re still working with old weather reports, Captain. Nothing new was logged or heard today.' }
    ],

    /* ── DIALOGUE · 18:00 Point Meridian ───────────────────────────────────────────────────────────── */
    /* 18:00 · Point Meridian. Base trade-off, then only the lines that match what the crew established. */
    route_base: [
      { who: 'claire', voice: 'NL-CLAIRE-021', text: 'Point Meridian, Captain. Time to choose.' },
      { who: 'claire', voice: 'NL-CLAIRE-022', text: 'Outer Pelagic is faster. It gives us more time before the delivery deadline, but the open sea could get rough.' },
      { who: 'marek', voice: 'NL-MAREK-017', text: 'Sherrard Sound has calmer water, but fog could slow us down, and the muddy water could put more strain on the engine.' }
    ],
    route_cargo_unsecured: [{ who: 'sam', text: 'We found a loose cargo support, and it still hasn’t been fully secured. Rough seas could make that worse.' }],
    route_cargo_resecured: [{ who: 'sam', text: 'The support’s been secured. That should reduce the risk, but heavy waves could still damage the equipment.' }],
    route_cargo_resecured_marek: [{ who: 'sam', text: 'Marek’s secured the support. That should reduce the risk, though I haven’t looked at the instruments themselves.' }],
    route_cargo_ok: [{ who: 'sam', text: 'The supports checked out. That helps, though rough seas are still hard on sensitive equipment.' }],
    route_cargo_ok_marek: [{ who: 'sam', text: 'Marek says the supports are tight. That helps, though I haven’t looked at the instruments, and rough seas are hard on them.' }],
    route_cargo_unknown: [{ who: 'sam', text: 'We still don’t know whether the supports are loose. That’s one more uncertainty if we head into open water.' }],
    route_engine_done: [{ who: 'marek', text: 'The cooling system’s been checked. We’re better prepared for the inner route, though nothing’s guaranteed.' }],
    route_engine_open: [{ who: 'marek', text: 'The engine maintenance isn’t finished. Keep that in mind if you take the inner route.' }],
    route_radio: [{ who: 'claire', text: 'Either way, the Northern Star will be on the radio at half past six tomorrow.' }],
    route_go_outer: [
      { who: 'captain', text: 'All right. Bring her onto the new heading.' },
      { text: 'The Cormorant turns away from the coast, toward the open sea.' }
    ],
    route_go_inner: [
      { who: 'captain', text: 'All right. Bring her onto the new heading.' },
      { text: 'The Cormorant turns in toward the land and the mouth of Sherrard Sound.' }
    ],

    /* ── DIALOGUE · evening transition ─────────────────────────────────────────────────────────────── */
    evening: [
      // v0.8: neutral transition; weather knowledge comes only from the day's actual records (17:45). [playtest G]
      { text: '17:30. Half an hour to Point Meridian. The kettle is on again.' },
      { who: 'claire', text: 'Point Meridian at six, Captain. Whatever we know by then is what we decide with.' }
    ]
  },

  /* ── § DOCUMENTS (notes that become Evidence Cards when read) ────────────────────────────────────── */
  /* Documents. Exploration documents become Evidence Cards when read. */
  notes: {
    /* Captain's notes from the briefing: added to the Journal for everyone, so nobody has to remember the briefing. */
    EV_BRIEFING: { style: 'pencil', heading: 'Captain’s notes · 08:00 briefing',
      text: 'Day 23. Delivery at Northlight due Day 28.\n18:00 Point Meridian: choose our route. Open sea (Outer Pelagic) or the inner channel (Sherrard Sound).\nOuter route: faster, more exposed to heavy seas. Sherrard Sound: sheltered, but fog could slow us. Tomorrow’s conditions not known yet.\nWeather: latest report out of date. Buoy 44-North not reporting since yesterday. Bad weather may be coming; where and when unknown.\nJonas: knocking forward, below deck, about 03:10 to 03:40. Source unknown.\nSam: wants Hold 2 checked. Sensitive instruments; supports last checked Day 16.\nMarek: engine seawater filter (the sea-chest) overdue, cooling flow not checked. His job only. On the inner route, silt could clog the filter and strain the engine cooling.\nClaire can try the radio for ships further out. Someone can log our own pressure readings on the bridge.\nOne primary job each today.' },

    /* Deeper evidence. Identical in every hidden world: the knocking happens whether or not Hold 2 is secure. */
    EV_NIGHT_LOG: { style: 'log', heading: 'Night log · Day 22–23 · Jonas',
      text: '23:00  Wind NW 4. Sea slight. Barometer 1018. All lights burning.\n01:30  One vessel far to port, heading south. No contact.\n03:10  Long swell from NW, about 2 m. Knocking somewhere forward, below deck, only on the bigger rolls. Metal, I think. A dozen times, maybe more.\n03:25  Went forward with the torch. Nothing loose on deck, hatches shut. Couldn’t tell where it came from.\n03:40  Stopped. Swell easing.\n05:00  Barometer 1016. Kettle on.  — J.' },
    EV_HOLD2_TAG: { style: 'tag', heading: 'Hold 2 hatch · inspection record',
      text: 'HOLD 2 — SCIENTIFIC INSTRUMENTS\nINSPECTION RECORD\nDay 16 · Supports, straps and tensioners checked. All tight. — Sam\n\nIn pencil underneath: rack 3 heavy — check tensioners weekly',
      // [11-20] Shown as a historical evidence card (engine.js Note.draw): date and source → found at the time → pencil note.
      // The card restates `text` and nothing more: it is the Day 16 record, not the state of Hold 2 today. The drawing is
      // the neutral one already on the evidence card (frames, bracing, crates; no condition shown).
      card: { kicker: 'Hold 2 · Inspection Record', source: 'Day 16 · Sam', foundLabel: 'Found at the time', finding: 'All fittings tight',
        detail: 'Sam checked the supports, straps and tensioners. No looseness was found.',
        pencilLabel: 'Note in pencil', pencil: 'Rack 3: heavy load. Check tensioners weekly.',
        art: { key: 'hold2_record', crop: [122, 180, 446, 316] }, artAlt: 'Pencil drawing of the cargo-support frames in Hold 2: posts, cross-bracing and crates.' } },
    EV_OLD_FAX: { style: 'fax', heading: 'Weather fax · taped beside the radio',
      text: 'GALE WARNING\nSEA AREA HALDOR SOUTH\nISSUED  DAY 20  0600Z\nVALID UNTIL  DAY 21  1800Z\nSOUTHWESTERLY GALE FORCE 8 EXPECTED LATER.\nSEA STATE ROUGH, OCCASIONALLY VERY ROUGH.\n\n(No receipt time on this copy.)',
      // [v0.9] Opens in the document inspector (engine.js DocInspect): the player can examine it line by line.
      // `lines` are line numbers in `text` (the Chinese text keeps the same lines). Region notes restate only what is
      // printed or what the Captain already knows (today is Day 23; the briefing's plan); they never call the fax wrong,
      // old or irrelevant, invent no receipt time and add no weather data. The player draws the conclusion.
      inspect: {
        hint: 'Tap or click a line on the fax to look closer.',
        close: 'Put the fax back',
        regions: [
          { id: 'area', lines: [1], label: 'Sea area', note: 'The warning names one sea area: HALDOR SOUTH. Today’s plan from the briefing: Point Meridian at 18:00.' },
          { id: 'issued', lines: [2], label: 'Issued', note: 'Issued on Day 20 at 0600Z (Z means UTC; the fax gives no ship time). Today is Day 23.' },
          { id: 'valid', lines: [3], label: 'Valid until', note: 'Valid until Day 21 at 1800Z. Today is Day 23.' },
          { id: 'forecast', lines: [4, 5], label: 'Forecast and sea state', note: 'A south-westerly gale, force 8, expected later; sea rough, occasionally very rough. This is the forecast for the sea area and the period printed above it.' },
          { id: 'receipt', lines: [7], label: 'Receipt', note: 'This copy does not say when it was received on board.' }
        ]
      } },
    NOTE_CAMERA: { style: 'pencil', heading: 'Sam’s camera',
      text: 'SAM — NO MORE SEAGULLS.\nSam’s instant camera, kept by the radio.' },
    NOTE_PEACH: { style: 'pencil', heading: 'Peach can label',
      text: 'LOCKED UNTIL 62° NORTH. NO POKER DEBTS.\nNew, in pencil: CROSSED 62° N AT 20:00. CAN EMPTY BY 20:30. — M.' },

    /* Task outputs [PROVISIONAL content]. Different crew obtain different information. */
    // [Day 23 comprehension pass] Task cards separate what was observed from what it may mean and what is unknown.
    // Readings are the same as before (09:00–13:00); nothing measured after 13:00 exists in the game.
    EV_WX_CLAIRE: { style: 'log', heading: 'Pressure log · Day 23 · Claire',
      text: 'OBSERVED\n09:00  pressure 1015.6 hPa · humidity 79%\n11:00  1014.7 hPa · 83%\n13:00  1013.8 hPa · 86%\nWind NW 4, freshening to 5 by 13:00.\n\nESTIMATED\nSteady fall, a little under 1 hPa every two hours. The weather system is getting closer.\n\nUNKNOWN\nWhere and when the worst weather arrives. Buoy 44-North is still silent. — C.' },
    EV_WX_CAPTAIN: { style: 'log', heading: 'Pressure log · Day 23 · Captain',
      text: 'OBSERVED\n09:00  pressure 1015.6 hPa · humidity 79%\n11:00  1014.7 hPa · 83%\n13:00  1013.8 hPa · 86%\nWind NW 4 → 5.\n\nUNKNOWN\nWhere and when the worst weather arrives.' },
    EV_WX_SAM: { style: 'log', heading: 'Pressure log · Day 23 · Sam',
      text: 'OBSERVED\n09:00  pressure 1015.6 hPa · humidity 79%\n11:00  missed, sorry\n11:40  1014.4 hPa · 84%\n13:00  1013.8 hPa · 86%\nWind seems stronger? — S.' },
    EV_RADIO_CLAIRE: { style: 'log', heading: 'Radio · 13:10 · F/V Northern Star · Claire',
      text: 'REPORTED BY THE NORTHERN STAR\nAbout 60 miles north-west of us, hauling gear.\nSwell from NW, 2 m now. Skipper expects 3 m offshore by tomorrow evening.\nTheir barometer down 4 hPa since dawn.\n\nAGREED\nScheduled radio check-in tomorrow, 06:30 ST. — C.' },
    EV_RADIO_CAPTAIN: { style: 'log', heading: 'Radio · 13:10 · F/V Northern Star · Captain',
      text: 'REPORTED BY THE NORTHERN STAR\nAbout 60 miles north-west of us.\nSwell from NW, 2 m now, building.\nTheir barometer falling since dawn.\nSkipper busy hauling; no time to talk again.' },
    EV_RADIO_SAM: { style: 'log', heading: 'Radio · 12:40 · coast station · Sam',
      text: 'Couldn’t raise any ships.\nCoast station routine broadcast: “Moderate, becoming rough in outer waters later. Visibility good.”\nNo time given for “later”. — S.' },
    // Hold 2 [SPEC §7.3, team decision E1]: about 6 mm of side-to-side movement at one rack 3 support.
    EV_HOLD2_FOUND: { style: 'log', heading: 'Hold 2 · 13:50 · Sam',
      text: 'OBSERVED\nOne support on rack 3 moves about 6 mm side to side when the ship rolls.\nTwo strap tensioners slack; the deck fitting under the support is working loose.\nTensioners hand-tightened. The deck fitting needs tools. Not fully secured.\nInstrument crates dry, no visible damage.\n\nPOSSIBLE CONSEQUENCE\nThe scientific equipment may shift during heavy rolling.\n\nUNKNOWN\nWhether cargo damage will actually occur.' },
    EV_HOLD2_FOUND_CAPT: { style: 'log', heading: 'Hold 2 · 13:50 · Sam and Captain',
      text: 'OBSERVED\nOne support on rack 3 moves about 6 mm side to side when the ship rolls.\nTwo strap tensioners slack; the deck fitting under the support is working loose.\nTensioners hand-tightened and one lashing added across rack 3. The deck fitting needs tools. Not fully secured.\nInstrument crates dry, no visible damage.\n\nPOSSIBLE CONSEQUENCE\nThe scientific equipment may shift during heavy rolling.\n\nUNKNOWN\nWhether cargo damage will actually occur.' },
    // [V3.3 bridge] Sam's reference mark. PROVISIONAL WORDING (the catalogue has his spoken line only, no card text):
    // it states the mark and its purpose and nothing else. No time of its own (the inspection's record carries that).
    EV_D23_H2_CRATE_REFERENCE: { style: 'log', heading: 'Hold 2 · Day 23 · Sam',
      text: 'REFERENCE MARK\nChalk line on the deck at the present position of crate H2-01.\nMade during the support check, to compare against later.\n\nNOT A MEASUREMENT\nThe line shows where the crate stands today. It is a separate record from the movement of the rack 3 support.' },
    EV_HOLD2_MAREK: { style: 'log', heading: 'Hold 2 · 13:30 · Marek',
      text: 'OBSERVED\nRack 3: two strap tensioners slack, the deck fitting under one support working loose. About 6 mm of side-to-side movement.\n\nDONE\nDeck fitting refastened, tensioners re-tightened. Movement taken up.\nDidn’t open the instrument crates. That’s Sam’s call.\n\nUNKNOWN\nThe condition of the instruments inside the crates.' },
    EV_HOLD2_TEAM: { style: 'log', heading: 'Hold 2 · 12:20 · Sam and Marek',
      text: 'OBSERVED\nOne support on rack 3 had about 6 mm of side-to-side movement: two strap tensioners slack, the deck fitting working loose.\n\nDONE\nDeck fitting refastened, tensioners re-tightened, extra lashing on rack 3.\nInstrument crates dry, no visible damage.\n\nPOSSIBLE CONSEQUENCE\nSecuring reduces the risk. Heavy rolling can still strain sensitive equipment.\n\nUNKNOWN\nWhether any damage will occur in rough seas.' },
    EV_HOLD2_OK: { style: 'log', heading: 'Hold 2 · 12:30 · Sam',
      text: 'OBSERVED\nSupports appear properly secured. Straps at normal tension; nothing has moved.\nInstrument crates dry.\n\nPOSSIBLE CONSEQUENCE\nHeavy rolling may still affect sensitive equipment.\n\nUNKNOWN\nThe source of the knocking Jonas heard in the night.' },
    EV_HOLD2_OK_CAPT: { style: 'log', heading: 'Hold 2 · 12:30 · Sam and Captain',
      text: 'OBSERVED\nSupports appear properly secured. Straps at normal tension; nothing has moved.\nInstrument crates dry.\n\nPOSSIBLE CONSEQUENCE\nHeavy rolling may still affect sensitive equipment.\n\nUNKNOWN\nThe source of the knocking Jonas heard in the night.' },
    EV_HOLD2_OK_TEAM: { style: 'log', heading: 'Hold 2 · 11:50 · Sam and Marek',
      text: 'OBSERVED\nSupports appear properly secured. Straps at normal tension, deck fittings tight; nothing has moved.\nInstrument crates dry.\n\nPOSSIBLE CONSEQUENCE\nHeavy rolling may still affect sensitive equipment.\n\nUNKNOWN\nThe source of the knocking Jonas heard in the night.' },
    EV_HOLD2_OK_MAREK: { style: 'log', heading: 'Hold 2 · 11:20 · Marek',
      text: 'OBSERVED\nRack 3: deck fittings and strap tensioners tight. Nothing moving.\nDidn’t open the instrument crates. That’s Sam’s call.\n\nUNKNOWN\nThe condition of the instruments inside the crates, and the source of the knocking Jonas heard.' }
  },

  inspects: {},

  /* ── § BOARD DATA AND RULES (read by chart.js) ───────────────────────────────────────────────────── */
  /* ── Chart Table data and rules (read by chart.js) ───────────────────── */
  day23: {
    label: 'Day 23',
    // Chance that Hold 2 starts in LATENT_SLACK, drawn from the run's seed. [team setting 2026-10-26: 1.0, so the support
    // is loose in every run; was 0.65, a provisional test value.] NOMINAL_TENSION now happens only when a facilitator
    // picks it by hand in the decision trace (Next run's world → Hold 2 state).
    slackChance: 1.0,

    /* ── BOARD · crew ──────────────────────────────────────────────────────────────────────────────── */
    crew: [
      { id: 'CAPTAIN', name: 'Captain', role: 'Command · navigation · can assist', color: '#d9c48f', assignable: true },
      { id: 'CLAIRE', name: 'Claire', role: 'Navigation · radio · weather', color: '#b7c46a', assignable: true },
      { id: 'MAREK', name: 'Marek', role: 'Engineering · repairs · carpentry', color: '#d8664e', assignable: true },
      { id: 'SAM', name: 'Sam', role: 'Scientific cargo · instruments', color: '#6fb0c9', assignable: true },
      { id: 'JONAS', name: 'Jonas', role: 'Night lookout', color: '#9aa3c0', assignable: false, note: 'Asleep after the night watch. Not assigned by day.' }
    ],

    /* ── BOARD · tasks, who may take them, slots ───────────────────────────────────────────────────── */
    // [CONFIRMED] task list, preferred/alternative crew and slot capacity.
    // [PROVISIONAL] Hold 2 needs Sam or Marek; the Captain assists only; Claire is not on the Hold 2 list.
    // Descriptions explain each object at the decision point (sea-chest, Hold 2) [comprehension pass].
    // barks: what a crew member says when placed (Day 22 system); characterful, never advice or a forecast.
    tasks: [
      { id: 'MF_RADIO', code: 'TASK_D23_MF_RADIO_WATCH', title: 'Radio: call ships offshore',
        desc: 'Try to reach ships further out for recent sea and weather reports.',
        cap: 1, roles: { CLAIRE: 'best', CAPTAIN: 'can do', SAM: 'can do' },
        produces: 'May produce: evidence', ifNone: 'No offshore reports today.',
        barks: {
          CLAIRE: 'I’ll call round the fishing boats out west and see who’s listening.',
          SAM: 'I can copy the coast station. Claire’s better at getting the fishing skippers talking.'
        } },
      { id: 'HOLD2', code: 'TASK_D23_HOLD2_PREP', title: 'Hold 2 inspection and securing',
        desc: 'Hold 2 carries the scientific instruments, held in support frames. Heavy rolling strains their mounts. Check the supports and secure what needs it.',
        cardDesc: 'Inspect the instrument supports. Secure whatever needs it.',
        cap: 2, roles: { SAM: 'lead', MAREK: 'heavy work', CAPTAIN: 'assist only' }, needsOneOf: ['SAM', 'MAREK'],
        produces: 'May produce: evidence, cargo securing', ifNone: 'Hold 2 stays uninspected today.',
        barks: {
          SAM: 'I’ll take the measuring tools down. By two we’ll know whether anything has shifted.',
          MAREK: 'If it needs bolting, I’ll bolt it. The crates are Sam’s call.'
        } },
      { id: 'SEA_CHEST', code: 'TASK_D23_SEA_CHEST_MAINT', title: 'Sea-chest maintenance',
        desc: 'The sea-chest is the engine’s seawater intake for cooling; debris can restrict the flow. Stage 1: clean the seawater filter. Stage 2: check the cooling flow.',
        cardDesc: 'Stage 1: clean the seawater filter. Stage 2: check the cooling flow.',
        cap: 1, roles: { MAREK: 'specialist' },
        produces: 'May produce: maintenance result', ifNone: 'Filter not cleaned and cooling flow not checked today.',
        barks: { MAREK: 'Filter this morning, cooling flow this afternoon. Leave me to it.' } },
      { id: 'WX_LOG', code: 'TASK_D23_BRIDGE_WX_LOG', title: 'Local weather log',
        desc: 'Log our own pressure and humidity readings on the bridge through the morning.',
        cap: 1, roles: { CAPTAIN: 'best', CLAIRE: 'best', SAM: 'can do' },
        produces: 'May produce: evidence', ifNone: 'No pressure log today.',
        barks: {
          CLAIRE: 'I’ll compare our pressure readings with the old reports.',
          SAM: 'I can keep the readings. Working out what they mean is more Claire’s line.'
        } }
    ],

    /* ── BOARD · why an assignment is refused ──────────────────────────────────────────────────────── */
    // Why a card cannot go somewhere (Known Rules, said plainly).
    refusals: {
      SEA_CHEST: 'Only Marek does specialist engine maintenance.',
      MF_RADIO: 'Radio: Claire, the Captain or Sam can do it.',
      WX_LOG: 'Weather log: the Captain or Claire; Sam can also do it.',
      HOLD2: 'Hold 2: Sam leads, Marek does the heavy work, the Captain can assist.',
      HOLD2_CAPTAIN_ALONE: 'The Captain can only assist in Hold 2. Put Sam or Marek there first.',
      JONAS: 'Jonas is asleep after the night watch. He isn’t assigned by day.'
    },

    /* ── BOARD · rules sheet ───────────────────────────────────────────────────────────────────────── */
    // [CONFIRMED] Known Rules shown at the chart table.
    rules: [
      'Each crew member takes one primary task a day. That includes you, the Captain.',
      'Some tasks take two people. Each task lists who can lead and who can help.',
      'Finishing a task early does not free anyone for a second primary task.',
      'If someone is moved off unfinished work, what they physically finished is kept. The rest stays undone.',
      'Routine watchkeeping and safety duties carry on whatever you assign.',
      'Once work starts, the crew get on with it. Assignments change only if something important comes up.'
    ],

    /* ── BOARD · the six concerns and what bears on each ───────────────────────────────────────────── */
    // Which exploration documents exist, and their role (facilitator view only; never shown to players).
    // [CONFIRMED] The six briefing topics. Everyone hears them. Exploration items add detail to a concern;
    // they never reveal that a concern exists. Item lists are for the facilitator view only.
    concerns: [
      { id: 'voyage', label: 'Voyage progress, Day 28 delivery, Point Meridian at 18:00', items: [], tasks: [] },
      { id: 'weather', label: 'Weather system coming; forecast a day old; Buoy 44-North silent', tasks: ['MF_RADIO', 'WX_LOG'],
        items: [{ talk: 'ask_claire:weather', label: 'Claire on the weather' }, { doc: 'EV_OLD_FAX', label: 'Old weather fax', note: 'expired, other sea area' },
          { talk: 'ask_claire:fax', label: 'Claire on the old fax' }] },
      { id: 'knock', label: 'Jonas: knocking from somewhere forward, below deck, in the night; source unknown', tasks: [],
        items: [{ doc: 'EV_NIGHT_LOG', label: 'Night log' }, { talk: 'ask_claire:night', label: 'Claire (points to the log)' },
          { talk: 'ask_sam:knock', label: 'Sam: racks or anchor chain' }, { talk: 'ask_marek:knock', label: 'Marek: anchor chain, since Day 3' }] },
      { id: 'cargo', label: 'Sam: Hold 2 securing; no check since Day 16', tasks: ['HOLD2'],
        items: [{ doc: 'EV_HOLD2_TAG', label: 'Hold 2 inspection record' }, { talk: 'ask_sam:hold2', label: 'Sam on Hold 2' }] },
      { id: 'engine', label: 'Marek: sea-chest filter and cooling-flow check overdue', tasks: ['SEA_CHEST'],
        items: [{ talk: 'ask_marek:strainers', label: 'Marek on the engine work' }] },
      { id: 'priority', label: 'One primary job each today', tasks: [], items: [{ rules: true, label: 'Rules opened' }] }
    ],
    // Character and atmosphere details, not instrumental to the decision (facilitator view only).
    atmosphere: [{ doc: 'NOTE_CAMERA', label: 'Sam’s camera' }, { doc: 'NOTE_PEACH', label: 'Peach can label' },
      { talk: 'ask_claire:jonas', label: 'Claire on Jonas' }, { talk: 'ask_sam:camera', label: 'Sam on the shared camera' }, { talk: 'ask_marek:peaches', label: 'Marek’s peaches' }],


    /* ── BOARD · evidence cards (ids, titles, where found) ─────────────────────────────────────────── */
    evidence: {
      EV_BRIEFING: { title: 'Captain’s notes, 08:00 briefing', origin: 'briefing' },
      EV_NIGHT_LOG: { title: 'Night log, Jonas', concern: 'knock', role: 'detail', origin: 'exploration' },
      EV_HOLD2_TAG: { title: 'Hold 2 inspection record', concern: 'cargo', role: 'detail', origin: 'exploration' },
      EV_OLD_FAX: { title: 'Weather fax by the radio', concern: 'weather', role: 'noise', origin: 'exploration' },
      EV_WX_CLAIRE: { title: 'Pressure log', role: 'task', origin: 'WX_LOG' },
      EV_WX_CAPTAIN: { title: 'Pressure log', role: 'task', origin: 'WX_LOG' },
      EV_WX_SAM: { title: 'Pressure log', role: 'task', origin: 'WX_LOG' },
      EV_RADIO_CLAIRE: { title: 'Radio: Northern Star', role: 'task', origin: 'MF_RADIO' },
      EV_RADIO_CAPTAIN: { title: 'Radio: Northern Star', role: 'task', origin: 'MF_RADIO' },
      EV_RADIO_SAM: { title: 'Radio: coast station', role: 'task', origin: 'MF_RADIO' },
      EV_HOLD2_FOUND: { title: 'Hold 2 support check', role: 'task', origin: 'HOLD2', figure: 'support_gap' },
      EV_HOLD2_FOUND_CAPT: { title: 'Hold 2 support check', role: 'task', origin: 'HOLD2', figure: 'support_gap' },
      EV_HOLD2_MAREK: { title: 'Hold 2 support check', role: 'task', origin: 'HOLD2', figure: 'support_gap' },
      EV_D23_H2_CRATE_REFERENCE: { title: 'Hold 2 crate position mark', role: 'task', origin: 'HOLD2' },   // [V3.3 bridge] no figure: the support sketch is not this record
      EV_HOLD2_TEAM: { title: 'Hold 2 support check', role: 'task', origin: 'HOLD2', figure: 'support_gap' },
      EV_HOLD2_OK: { title: 'Hold 2 support check', role: 'task', origin: 'HOLD2' },
      EV_HOLD2_OK_CAPT: { title: 'Hold 2 support check', role: 'task', origin: 'HOLD2' },
      EV_HOLD2_OK_TEAM: { title: 'Hold 2 support check', role: 'task', origin: 'HOLD2' },
      EV_HOLD2_OK_MAREK: { title: 'Hold 2 support check', role: 'task', origin: 'HOLD2' }
    },
    // [CONFIRMED] Jonas's report (briefing and night log) is identical in every world, whatever the Hold 2 state.
    // It is not a reliable indicator of LATENT_SLACK.
    knockIndependentOfHold2: true,

    /* ── BOARD · Hold 2 schematic (chart.hold2.js) ─────────────────────────────────────────────────── */
    // [v0.9] Hold 2 support schematic, opened from a Hold 2 inspection card. Every sentence is taken from that card
    // (or from the 17:30 confirmed result); nothing here adds a measurement, a damage forecast or a verdict.
    // Which text applies is decided by the card the player holds, never by the hidden world.
    h2model: {
      title: 'Hold 2 · rack 3 support', stamp: 'Schematic · not to scale',
      open: 'Examine the schematic', back: 'Back to the card', back_route: 'Back to the route comparison',
      views: { side: 'Side view', iso: 'Three-quarter view' },
      parts: { support: 'Support', straps: 'Straps and tensioners', fitting: 'Deck fitting', crates: 'Instrument crates' },
      heads: { observed: 'Observed', done: 'Done', open: 'Still open', possible: 'Possible consequence', unknown: 'Unknown', after: 'This afternoon' },
      hint: 'Choose a part to see what the crew reported about it.',
      source: 'From the card: {card}',
      move_seen: 'about 6 mm side to side (observed)', move_before: 'about 6 mm side to side (before re-securing)',
      lashing: 'extra lashing',
      cards: {
        EV_HOLD2_FOUND: {
          support: { observed: 'One support on rack 3 moves about 6 mm side to side when the ship rolls.', open: 'Not fully secured.' },
          straps: { observed: 'Two strap tensioners slack.', done: 'Tensioners hand-tightened.' },
          fitting: { observed: 'The deck fitting under the support is working loose.', open: 'The deck fitting needs tools. Not fully secured.' },
          crates: { observed: 'Instrument crates dry, no visible damage.', possible: 'The scientific equipment may shift during heavy rolling.', unknown: 'Whether cargo damage will actually occur.' } },
        EV_HOLD2_FOUND_CAPT: {
          support: { observed: 'One support on rack 3 moves about 6 mm side to side when the ship rolls.', open: 'Not fully secured.' },
          straps: { observed: 'Two strap tensioners slack.', done: 'Tensioners hand-tightened and one lashing added across rack 3.' },
          fitting: { observed: 'The deck fitting under the support is working loose.', open: 'The deck fitting needs tools. Not fully secured.' },
          crates: { observed: 'Instrument crates dry, no visible damage.', possible: 'The scientific equipment may shift during heavy rolling.', unknown: 'Whether cargo damage will actually occur.' } },
        EV_HOLD2_MAREK: {
          support: { observed: 'About 6 mm of side-to-side movement.', done: 'Movement taken up.' },
          straps: { observed: 'Two strap tensioners slack.', done: 'Tensioners re-tightened.' },
          fitting: { observed: 'The deck fitting under one support working loose.', done: 'Deck fitting refastened.' },
          crates: { observed: 'Marek didn’t open the instrument crates. That’s Sam’s call.', unknown: 'The condition of the instruments inside the crates.' } },
        EV_HOLD2_TEAM: {
          support: { observed: 'One support on rack 3 had about 6 mm of side-to-side movement.', done: 'Extra lashing on rack 3.' },
          straps: { observed: 'Two strap tensioners slack.', done: 'Tensioners re-tightened.' },
          fitting: { observed: 'The deck fitting working loose.', done: 'Deck fitting refastened.' },
          crates: { observed: 'Instrument crates dry, no visible damage.', possible: 'Securing reduces the risk. Heavy rolling can still strain sensitive equipment.', unknown: 'Whether any damage will occur in rough seas.' } },
        EV_HOLD2_OK: {
          support: { observed: 'Supports appear properly secured; nothing has moved.', unknown: 'The source of the knocking Jonas heard in the night.' },
          straps: { observed: 'Straps at normal tension.' },
          fitting: { observed: 'Sam’s report doesn’t mention the deck fittings separately.' },
          crates: { observed: 'Instrument crates dry.', possible: 'Heavy rolling may still affect sensitive equipment.' } },
        EV_HOLD2_OK_CAPT: {
          support: { observed: 'Supports appear properly secured; nothing has moved.', unknown: 'The source of the knocking Jonas heard in the night.' },
          straps: { observed: 'Straps at normal tension.' },
          fitting: { observed: 'The report doesn’t mention the deck fittings separately.' },
          crates: { observed: 'Instrument crates dry.', possible: 'Heavy rolling may still affect sensitive equipment.' } },
        EV_HOLD2_OK_TEAM: {
          support: { observed: 'Supports appear properly secured; nothing has moved.', unknown: 'The source of the knocking Jonas heard in the night.' },
          straps: { observed: 'Straps at normal tension.' },
          fitting: { observed: 'Deck fittings tight.' },
          crates: { observed: 'Instrument crates dry.', possible: 'Heavy rolling may still affect sensitive equipment.' } },
        EV_HOLD2_OK_MAREK: {
          support: { observed: 'Nothing moving.', unknown: 'The source of the knocking Jonas heard.' },
          straps: { observed: 'Strap tensioners tight.' },
          fitting: { observed: 'Deck fittings tight.' },
          crates: { observed: 'Marek didn’t open the instrument crates. That’s Sam’s call.', unknown: 'The condition of the instruments inside the crates.' } }
      },
      // After a 14:10 decision on Sam's finding: the reported situation only (14:10 decision, then the 17:30 confirmed result).
      after: {
        pending: 'At 14:10 Marek was sent to secure it. The result is reported at 17:30.',
        kept: 'At 14:10 the plan was kept. The support stays not fully secured.',
        reinforced: '17:30 confirmed result: re-secured — deck fitting refastened, tensioners re-tightened, extra lashing.',
        still_open: '17:30: still not fully secured.'
      },
      // [v0.9.1] Status strip (adapted from the Gemini package, mapped to the real card IDs and cargo states): what the
      // inspection found, what securing was reported, and what is known about the crates, kept as three separate lines.
      context: 'Sensitive instruments sit in racks on supports. Heavy rolling puts load on those mounts.',
      status: { inspection: 'Inspection', securing: 'Securing (as reported)', crates: 'Instrument crates' },
      insp: {
        EV_HOLD2_FOUND: 'Sam, 13:50: about 6 mm of side-to-side movement at one rack 3 support; two tensioners slack; deck fitting working loose.',
        EV_HOLD2_FOUND_CAPT: 'Sam and the Captain, 13:50: about 6 mm of side-to-side movement at one rack 3 support; two tensioners slack; deck fitting working loose.',
        EV_HOLD2_MAREK: 'Marek, 13:30: about 6 mm of movement at rack 3; two tensioners slack; deck fitting working loose.',
        EV_HOLD2_TEAM: 'Sam and Marek, 12:20: about 6 mm of movement at one rack 3 support; two tensioners slack; deck fitting working loose.',
        EV_HOLD2_OK: 'Sam, 12:30: supports appear properly secured; nothing has moved.',
        EV_HOLD2_OK_CAPT: 'Sam and the Captain, 12:30: supports appear properly secured; nothing has moved.',
        EV_HOLD2_OK_TEAM: 'Sam and Marek, 11:50: supports, straps and deck fittings tight; nothing has moved.',
        EV_HOLD2_OK_MAREK: 'Marek, 11:20: deck fittings and strap tensioners tight; nothing moving.'
      },
      secure: {
        HAND_TIGHTENED: 'Tensioners hand-tightened. The deck fitting needs tools: not fully secured.',
        HAND_TIGHTENED_LASHED: 'Tensioners hand-tightened and one lashing added. The deck fitting needs tools: not fully secured.',
        FITTINGS_RESECURED: 'Deck fitting refastened, tensioners re-tightened.',
        RESECURED: 'Re-secured: deck fitting refastened, tensioners re-tightened, extra lashing.',
        CHECKED: 'No securing work: nothing was found loose.',
        CHECKED_FITTINGS: 'No securing work: Marek found the fittings and tensioners tight.'
      },
      crates: {
        EV_HOLD2_FOUND: 'Dry, no visible damage.', EV_HOLD2_FOUND_CAPT: 'Dry, no visible damage.', EV_HOLD2_TEAM: 'Dry, no visible damage.',
        EV_HOLD2_OK: 'Dry.', EV_HOLD2_OK_CAPT: 'Dry.', EV_HOLD2_OK_TEAM: 'Dry.',
        EV_HOLD2_MAREK: 'Not opened (Marek left that to Sam). The instruments inside are unknown.',
        EV_HOLD2_OK_MAREK: 'Not opened (Marek left that to Sam). The instruments inside are unknown.'
      }
    },

    /* ── BOARD · 17:45 weather picture (chart.weather.js) ──────────────────────────────────────────── */
    /* [v0.9.2] 17:45 weather picture (chart.js wxBoard). Opens by itself after Claire's introduction and is built only
       from the cards the Captain holds: the pressure log (EV_WX_*) and the radio card (EV_RADIO_*). It adds no readings,
       grants no card and changes nothing; the player leaves it with "Continue to Point Meridian".
       Two levels. Level 1 (always visible, beside each document): what was observed or reported (`key`; a radio card's
       forecast line is shown apart from what was seen, `fc`), Claire's plain-language note (`say`), why it may matter
       (`why`) and what it does not tell us (`limit`). Level 2 (opened in place, never required): the card as written,
       the readings, where the source comes from (`origin`), the lines sorted into observed / reported / forecast or
       estimate / not known (`lines`, as in v0.9.1), word notes (`terms`: hPa, swell, wind force, observation vs
       forecast) and, when both exist, the log and the radio report side by side (`cmp`).
       `logs` repeat exactly the readings printed on each card (tests check them against the card text): Sam's 11:00 entry
       is recorded as missed and is never filled in. Claire may explain the evidence; she never ranks risks, recommends a
       route or turns a forecast into an outcome. The old fax is not a source here. */
    wxboard: {
      title: 'Today’s weather', when: '17:45', kicker: 'Chart table · Claire’s working papers', claire: 'Claire',
      intro: 'What the crew measured and heard today. Ask Claire about anything you like; nothing has to be opened.',
      // [12-01, Xi Hu] Claire's note on a paper is shown when the Captain asks for it (chart.weather.js, layer 2)
      ask_log: 'Claire, what does this mean?', ask_radio: 'Claire, how relevant is this to us?', ask_unknown: 'Claire, what don’t we know yet?',
      s1: 'What we’ve observed', s2: 'What others are reporting', s3: 'What remains uncertain',
      why: 'Why it may matter', limit: 'What it doesn’t tell us',
      more: 'Look closer', less: 'Hide the details',
      original: 'The card, as written', readings: 'Readings', origin_h: 'Where this comes from', kinds_h: 'Seen, reported or expected?',
      fc_tag: 'his estimate', fc_tag_coast: 'forecast',
      extra: 'Claire’s note, not on the card',
      tags: { observed: 'measured or seen by our crew', reported: 'seen and reported by someone else', inferred: 'a forecast or an estimate', unknown: 'not known', note: 'about the call' },
      kshort: { observed: 'ours', reported: 'reported', inferred: 'estimate', unknown: 'not known', note: '' },
      no_log: 'No pressure log was kept today.', no_log_say: 'So there’s no trend of our own to look at, and I won’t guess one.',
      no_radio: 'Nobody out there was heard today: no ship, no coast station.', no_radio_say: 'So there’s no report from further out to set beside anything else.',
      hpa: 'hPa', rh: 'humidity', missed: 'missed', time: 'Time', pressure: 'Pressure', humidity: 'Humidity',
      chart_alt: 'Pressure readings: {list}.', chart_missed: '{t} missed (no reading)',
      compare: 'Put the log and the report side by side', compare_off: 'Hide the comparison',
      compare_h: 'Side by side', not_in: 'not in this source',
      rows: { where: 'Where', when: 'When', pressure: 'Pressure', sea: 'Sea', wind: 'Wind', visibility: 'Visibility', ahead: 'Looking ahead' },
      unknown_say: 'These are open questions, not warnings. Nobody can answer them yet.',
      closing: 'That’s what we have, Captain. Your call at six.',
      continue: 'Continue to Point Meridian', continue_help: 'Nothing here has to be opened. The route is chosen at 18:00.',
      fax_note: 'Not used here: the gale warning taped by the radio is for Haldor South and was valid until Day 21, 1800Z.',
      terms: {
        hpa: { label: 'What is hPa?', text: 'hPa (hectopascal) is the unit our barometer reads air pressure in. Around 1013 is about average at sea level. The number on its own matters less than which way it is moving.' },
        wind: { label: 'What does “NW 4 → 5” mean?', text: 'Wind from the north-west, on the Beaufort scale: 4 is a moderate breeze, 5 a fresh breeze. Stronger than this morning, but not a gale.' },
        swell: { label: 'What is swell?', text: 'Swell is long, rolling waves sent out by wind somewhere else. It travels a long way from the wind that made it, so a ship can roll even where the wind is light.' },
        forecast: { label: 'Observation or forecast?', text: 'An observation is what someone measured or saw, at that time and place. A forecast or an estimate is a judgement about later. Both can be useful; only the first has already happened.' }
      },
      sources: {
        EV_WX_CLAIRE: { name: 'Pressure log · Claire', hand: 'ink', chart_note: 'steady fall (C.)',
          logs: [{ t: '09:00', hpa: 1015.6, rh: 79 }, { t: '11:00', hpa: 1014.7, rh: 83 }, { t: '13:00', hpa: 1013.8, rh: 86 }],
          key: 'Our barometer fell steadily from 09:00 to 13:00, and the air got damper.',
          say: 'See how the pressure keeps falling? That usually means the weather is changing. It’s a steady fall, not a plunge.',
          why: 'If the change carries on, tomorrow’s sea and visibility may not be like today’s.',
          limit: 'Where the weather is heading, when the sea gets rough, or how rough. Damp air makes fog more likely, not certain.',
          terms: ['hpa', 'wind'],
          origin: 'Kept by Claire, aboard, every two hours from 09:00 to 13:00. Her own estimate is written at the bottom.',
          lines: [
            { tag: 'observed', text: 'Three readings, 09:00 to 13:00: 1015.6 → 1014.7 → 1013.8 hPa; humidity 79% → 86%.' },
            { tag: 'observed', text: 'Wind NW 4, freshening to 5 by 13:00.' },
            { tag: 'inferred', text: 'Claire’s estimate: a steady fall, a little under 1 hPa every two hours. The weather system is getting closer.' },
            { tag: 'unknown', text: 'Where and when the worst weather arrives. Buoy 44-North is still silent.' }],
          cmp: { where: ['observed', 'Here, aboard'], when: ['observed', '09:00–13:00'], pressure: ['observed', '1015.6 → 1013.8 hPa'], wind: ['observed', 'NW 4, freshening to 5'], ahead: ['inferred', 'System getting closer (Claire’s estimate)'] } },
        EV_WX_CAPTAIN: { name: 'Pressure log · Captain', hand: 'pencil',
          logs: [{ t: '09:00', hpa: 1015.6, rh: 79 }, { t: '11:00', hpa: 1014.7, rh: 83 }, { t: '13:00', hpa: 1013.8, rh: 86 }],
          key: 'Your barometer readings fell from 09:00 to 13:00, and the air got damper.',
          say: 'Your log has the numbers only. Reading them: the pressure keeps falling, steadily, and that usually means the weather is changing.',
          why: 'If the change carries on, tomorrow’s sea and visibility may not be like today’s.',
          limit: 'Where the weather is heading, when the sea gets rough, or how rough. Damp air makes fog more likely, not certain.',
          terms: ['hpa', 'wind'],
          origin: 'Kept by you, aboard, every two hours from 09:00 to 13:00. Measurements only: no estimate was written on it.',
          lines: [
            { tag: 'observed', text: 'Three readings, 09:00 to 13:00: 1015.6 → 1014.7 → 1013.8 hPa; humidity 79% → 86%.' },
            { tag: 'observed', text: 'Wind NW 4 → 5.' },
            { tag: 'note', text: 'Measurements only: no estimate was written on this log.', extra: true },
            { tag: 'unknown', text: 'Where and when the worst weather arrives.' }],
          cmp: { where: ['observed', 'Here, aboard'], when: ['observed', '09:00–13:00'], pressure: ['observed', '1015.6 → 1013.8 hPa'], wind: ['observed', 'NW 4 → 5'] } },
        EV_WX_SAM: { name: 'Pressure log · Sam', hand: 'quick',
          logs: [{ t: '09:00', hpa: 1015.6, rh: 79 }, { t: '11:00', missed: true }, { t: '11:40', hpa: 1014.4, rh: 84 }, { t: '13:00', hpa: 1013.8, rh: 86 }],
          key: 'Sam’s readings fell from 09:00 to 13:00, and the air got damper. He missed 11:00 and took a reading at 11:40.',
          say: 'The gap doesn’t change the direction: it’s still down. It only makes it harder to say whether the fall sped up before noon.',
          why: 'Falling pressure usually means the weather is changing. If it carries on, tomorrow may not be like today.',
          limit: 'What the pressure was at 11:00. And, like any log, where the weather is heading, or when.',
          terms: ['hpa'],
          origin: 'Kept by Sam, aboard. The 11:00 reading was missed (“missed, sorry”); nothing was recorded for it, and nothing is filled in here.',
          lines: [
            { tag: 'observed', text: 'Readings at 09:00, 11:40 and 13:00: 1015.6 → 1014.4 → 1013.8 hPa; humidity 79% → 86%.' },
            { tag: 'observed', text: 'The 11:00 reading was missed (“missed, sorry”). Nothing was recorded for it.' },
            { tag: 'observed', text: '“Wind seems stronger?” (Sam’s impression; no wind force noted).' },
            { tag: 'inferred', text: 'Even with the gap, the readings point the same way: down.', extra: true },
            { tag: 'unknown', text: 'Whether the fall sped up around midday: there is no 11:00 reading.', extra: true }],
          cmp: { where: ['observed', 'Here, aboard'], when: ['observed', '09:00–13:00 (11:00 missed)'], pressure: ['observed', '1015.6 → 1013.8 hPa'], wind: ['observed', '“Seems stronger?”'] } },
        EV_RADIO_CLAIRE: { name: 'Radio · 13:10 · F/V Northern Star · Claire', radio: 'F/V NORTHERN STAR', at: '13:10',
          key: 'The Northern Star, about 60 miles north-west of us, has a 2-metre swell from the north-west. Their barometer is down 4 hPa since dawn.',
          fc: 'Their skipper expects 3 metres offshore by tomorrow evening.',
          say: 'That’s what they are seeing out there, right now. It isn’t a measurement of our route. The three metres is his estimate. We’ll hear from them again at half past six tomorrow.',
          why: 'It shows the sea is already building somewhere north-west of us, and there’s someone to check with in the morning.',
          limit: 'Whether that sea reaches our route, or when.',
          terms: ['swell', 'forecast'],
          origin: 'Claire’s radio call at 13:10. The Northern Star was hauling gear about 60 miles north-west of us.',
          lines: [
            { tag: 'reported', text: 'About 60 miles north-west of us, hauling gear.' },
            { tag: 'reported', text: 'Swell from NW, 2 m now.' },
            { tag: 'reported', text: 'Their barometer down 4 hPa since dawn.' },
            { tag: 'inferred', text: 'The skipper expects 3 m offshore by tomorrow evening (his estimate).' },
            { tag: 'note', text: 'Agreed: radio check-in tomorrow, 06:30 ST.' },
            { tag: 'unknown', text: 'How much of this we will meet: they are about 60 miles north-west, not on our route.', extra: true }],
          cmp: { where: ['reported', 'About 60 miles NW'], when: ['reported', '13:10 call'], pressure: ['reported', 'Their barometer down 4 hPa since dawn'], sea: ['reported', 'NW swell 2 m now'], ahead: ['inferred', 'Skipper expects 3 m offshore by tomorrow evening'] } },
        EV_RADIO_CAPTAIN: { name: 'Radio · 13:10 · F/V Northern Star · Captain', radio: 'F/V NORTHERN STAR', at: '13:10',
          key: 'The Northern Star, about 60 miles north-west of us: swell 2 metres from the north-west and building, their barometer falling since dawn.',
          say: 'You heard it yourself: a general warning. No figures for their barometer, no forecast, and they’re not on our route.',
          why: 'It shows the sea is building somewhere north-west of us.',
          limit: 'How fast it’s building, or whether it reaches our route. No next call was arranged.',
          terms: ['swell'],
          origin: 'Your radio call at 13:10. The skipper was busy hauling and had no time to talk again.',
          lines: [
            { tag: 'reported', text: 'About 60 miles north-west of us.' },
            { tag: 'reported', text: 'Swell from NW, 2 m now, building.' },
            { tag: 'reported', text: 'Their barometer falling since dawn.' },
            { tag: 'note', text: 'The skipper was busy hauling; no time to talk again.' },
            { tag: 'unknown', text: 'Their barometer figures, and how much of this we will meet: they are about 60 miles north-west, not on our route.', extra: true }],
          cmp: { where: ['reported', 'About 60 miles NW'], when: ['reported', '13:10 call'], pressure: ['reported', 'Their barometer falling since dawn'], sea: ['reported', 'NW swell 2 m now, building'] } },
        EV_RADIO_SAM: { name: 'Radio · 12:40 · coast station · Sam', radio: 'COAST STATION', at: '12:40',
          fc_first: true, fc: '“Moderate, becoming rough in outer waters later.”',
          key: 'The coast station’s routine broadcast at 12:40. It also said: “Visibility good.”',
          say: 'That’s a forecast for a big stretch of sea. Useful for the big picture: rougher water further out, later. But “later” has no time, and it doesn’t mention Point Meridian.',
          why: 'It’s the only word today about the wider area, and it points to rougher water further out.',
          limit: 'When “later” is, or whether fog forms in the Sound. “Visibility good” was said at 12:40; it isn’t a promise about tonight.',
          terms: ['forecast'],
          origin: 'Sam’s radio watch at 12:40. He couldn’t raise any ships; this is the coast station’s routine broadcast for its sea area.',
          lines: [
            { tag: 'note', text: 'Sam couldn’t raise any ships.' },
            { tag: 'inferred', text: 'Routine broadcast: “Moderate, becoming rough in outer waters later.”' },
            { tag: 'reported', text: 'Same broadcast: “Visibility good.”' },
            { tag: 'unknown', text: 'No time given for “later”.' },
            { tag: 'unknown', text: 'Nothing in it is specific to Point Meridian.', extra: true }],
          cmp: { where: ['reported', 'The coast station’s forecast area'], when: ['reported', '12:40 broadcast'], sea: ['inferred', '“Moderate, becoming rough in outer waters later”'], visibility: ['reported', '“Visibility good”'], ahead: ['unknown', 'No time given for “later”'] } }
      },
      // Section 3: only what the Captain legitimately does not know, given what was (and was not) obtained today.
      unknown: {
        timing: 'When the weather turns, and how rough the open sea gets.',
        buoy: 'Buoy 44-North is still silent, so there’s less to check any of this against.',
        fog: 'Whether fog forms in Sherrard Sound. It’s possible, but nobody has seen any.',
        ns_here: 'Whether the sea the Northern Star sees, about 60 miles north-west, is what we’ll meet.',
        later: 'What “later” means in the coast station’s forecast.',
        no_log: 'Our own pressure trend: nobody kept a log today.',
        no_radio: 'What it’s like further out: nobody was heard today.'
      }
    },

    /* ── BOARD · cargo status wording ──────────────────────────────────────────────────────────────── */
    // Cargo preparation states shown as Confirmed Results. None of them claims the cargo is safe.
    cargo: {
      UNCHANGED: 'Not inspected today. Condition of Hold 2 unknown.',
      CHECKED: 'Checked. Supports holding, straps at normal tension; nothing had moved.',
      CHECKED_FITTINGS: 'Marek checked the supports’ deck fittings and strap tensioners: tight. Instrument crates not opened.',
      FITTINGS_RESECURED: 'About 6 mm of side-to-side movement found at a rack 3 support. Marek refastened the deck fitting and re-tightened the tensioners. Instrument crates not opened.',
      HAND_TIGHTENED: 'About 6 mm of side-to-side movement found at a rack 3 support. Tensioners hand-tightened; the deck fitting still needs tools. Not fully secured.',
      HAND_TIGHTENED_LASHED: 'About 6 mm of side-to-side movement found at a rack 3 support. Tensioners hand-tightened and one lashing added; the deck fitting still needs tools. Not fully secured.',
      RESECURED: 'About 6 mm of side-to-side movement found at a rack 3 support. Re-secured: deck fitting refastened, tensioners re-tightened, extra lashing.'
    },

    /* ── BOARD · report and result text ────────────────────────────────────────────────────────────── */
    // Text shown in task reports, keyed so the reports redraw when the language changes.
    text: {
      nobody: 'Nobody assigned.',
      wx_done: 'Pressure log finished after the 13:00 reading.',
      radio_CLAIRE: 'Claire reached F/V Northern Star at 13:10.',
      radio_CAPTAIN: 'You reached F/V Northern Star at 13:10.',
      radio_SAM: 'Sam couldn’t raise any ships. He logged the coast station broadcast.',
      commit_radio: 'Day 24, 06:30 ST: scheduled radio check-in with F/V Northern Star.',
      h2_none: 'Nobody assigned. Hold 2 has not been opened.',
      // v0.8: the board states the finding in one line; the measurements are on the Evidence Card. [playtest C]
      h2_team_slack: 'Sam and Marek found a loose support and re-secured it.',
      h2_team_ok: 'Sam and Marek checked every support, strap and fitting. Nothing loose.',
      h2_marek_slack: 'Marek found a loose support and refastened it.',
      h2_marek_ok: 'Marek checked the fittings and tensioners. All tight.',
      h2_found: 'Sam found a loose support at 13:50. Hand-tightened only.',
      // [UX 11-23] The same report as two lines on the 14:00 work report (day.report below): what was found, what was
      // done. rp_h2_hand is the wording approved for Sam inspecting alone (it follows his record EV_HOLD2_FOUND:
      // tensioners hand-tightened, the deck fitting needs tools). rp_h2_hand_only is the second sentence of h2_found,
      // unchanged, and is used where the Captain assisted until that wording is reviewed.
      rp_h2_found: 'Sam found a loose support at 13:50.',
      rp_h2_hand: 'Strap tensioners hand-tightened; the deck fitting still needs tools.',
      rp_h2_hand_only: 'Hand-tightened only.',
      h2_ok: 'Every support and strap checked. Nothing loose.',
      // Sea-chest, two stages [SPEC §7.2 “滤网／校准”; team decision E4]. Same statuses and times as before:
      // stage 1 is done by 14:00; stage 2 runs in the afternoon and finishes at 17:10, or is lost if Marek is moved at 14:10.
      sc_mid_1: 'Stage 1 · seawater filter: cleaned and refitted.',
      sc_mid_2: 'Stage 2 · cooling-flow check: this afternoon.',
      sc_stage1_done: 'Stage 1 · seawater filter: cleaned and refitted.',
      sc_stage2_done: 'Stage 2 · cooling flow: checked, finished at 17:10.',
      sc_stage2_interrupted: 'Stage 2 · cooling flow: not checked. Marek moved to Hold 2 at 14:10.',
      sc_none: 'Not started: filter not cleaned, cooling flow not checked.',
      // Status words shown on the board (presentation only; the internal statuses are unchanged). [v0.8 B]
      st_none: 'Not assigned today',
      st_h2_none: 'Not inspected', st_h2_on: 'Inspection under way', st_h2_done: 'Inspection finished', st_h2_secure: 'Securing incomplete',
      st_sc_none: 'Not started', st_sc_on: 'Stage 1 done', st_sc_done: 'Both stages done', st_sc_int: 'Stopped after stage 1',
      // Risk label beside the status: what the work did, or did not do, about the risk. Never "safe".
      risk_h: 'Risk',
      risk_h2_UNCHANGED: 'Support condition unknown',
      risk_h2_CHECKED: 'Nothing loose found',
      risk_h2_CHECKED_FITTINGS: 'Fittings tight · instruments not opened',
      risk_h2_FITTINGS_RESECURED: 'Loose support re-secured · instruments not opened',
      risk_h2_HAND_TIGHTENED: 'Support not fully secured',
      risk_h2_HAND_TIGHTENED_LASHED: 'Support not fully secured',
      risk_h2_RESECURED: 'Loose support re-secured',
      risk_sc_none: 'Engine maintenance outstanding',
      risk_sc_open: 'Cooling flow not checked',
      risk_sc_done: 'Filter cleaned · cooling flow checked',
      wx_result: 'Pressure log kept from 09:00 to 13:00.',
      radio_result: 'Radio report logged.',
      not_done: 'Not done today.',
      // 18:00 route board: what the Captain knows (never the hidden world)
      ctx_cargo: 'Hold 2 cargo supports',
      ctx_cargo_UNCHANGED: 'Not inspected',
      ctx_cargo_CHECKED: 'Checked: nothing loose',
      ctx_cargo_CHECKED_FITTINGS: 'Checked by Marek: tight · instruments not opened',
      ctx_cargo_FITTINGS_RESECURED: 'Loose support found and re-secured by Marek · instruments not opened',
      ctx_cargo_HAND_TIGHTENED: 'Loose support found · not fully secured',
      ctx_cargo_HAND_TIGHTENED_LASHED: 'Loose support found · not fully secured',
      ctx_cargo_RESECURED: 'Loose support found and re-secured',
      ctx_engine: 'Engine cooling (sea-chest)',
      ctx_engine_COMPLETED: 'Maintenance complete: filter cleaned, cooling flow checked',
      ctx_engine_INTERRUPTED: 'Maintenance incomplete: filter cleaned, cooling flow not checked',
      ctx_engine_PENDING: 'Maintenance not done',
      ctx_weather: 'Weather information',
      ctx_wx_full: 'Own pressure log (falling) · report from the Northern Star',
      ctx_wx_log_coast: 'Own pressure log (falling) · coast station broadcast',
      ctx_wx_log: 'Own pressure log (falling) · no reports from offshore',
      ctx_wx_ns: 'No pressure log · report from the Northern Star',
      ctx_wx_coast: 'No pressure log · coast station broadcast',
      ctx_wx_none: 'Only this morning’s out-of-date forecast',
      ctx_radio: 'Radio check-in tomorrow, 06:30',
      ctx_radio_yes: 'Arranged with the Northern Star',
      ctx_radio_no: 'None arranged',
      reason_no_new_evidence: 'no meaningful new evidence',
      reason_no_unfinished_commitment: 'Marek is neither on unfinished sea-chest work nor free of a primary task',
      reason_no_feasible_alternative: 'no feasible alternative',
      // 18:00 route board: preparation that matters for each route (known results only) [v0.8 D3]
      imp_h: 'From today’s work',
      imp_cargo_UNCHANGED: 'Cargo supports not inspected. Their condition is unknown.',
      imp_cargo_CHECKED: 'Supports checked; nothing loose. Heavy rolling is still hard on the instruments.',
      imp_cargo_CHECKED_FITTINGS: 'Marek found the fittings tight. Nobody opened the instrument crates.',
      imp_cargo_FITTINGS_RESECURED: 'A loose support was re-secured by Marek. Nobody checked the instruments.',
      imp_cargo_HAND_TIGHTENED: 'A loose support is still not fully secured. Rough open water would put it under strain.',
      imp_cargo_HAND_TIGHTENED_LASHED: 'A loose support is still not fully secured. Rough open water would put it under strain.',
      imp_cargo_RESECURED: 'A loose support was found and re-secured. Heavy rolling can still strain the instruments.',
      imp_engine_PENDING: 'No engine cooling maintenance today. Silty water in the inner channel adds to the cooling system’s load.',
      imp_engine_INTERRUPTED: 'Filter cleaned, cooling flow not checked. Silty water in the inner channel adds to the cooling system’s load.',
      imp_engine_COMPLETED: 'Filter cleaned and cooling flow checked. Nothing is guaranteed.',
      // 18:00 route board: timing is qualitative; no distances or ETAs have been agreed [v0.8 D2]
      time_h: 'Arrival',
      // [v0.9] route comparison grid (labels only; every value is an existing reported or approved text)
      cmp_h: 'Compare the two routes',
      cmp_help: 'Point at, focus or tap a route to compare. Choosing one is not committing: you still confirm at the end.',
      cmp_possible: 'Possible on this route', cmp_both: 'Same for both routes', cmp_unknown: 'Not known', cmp_h2: 'Hold 2 schematic',
      tag_possible: 'possible', tag_known: 'reported today', tag_unknown: 'unknown',
      time_OUTER_PELAGIC: 'Faster than the inner channel.',
      time_SHERRARD_SOUND: 'Slower than the open sea; fog can add delay.',
      time_note: 'Delivery is due Day 28, 07:30 ST. How much time either route gains or loses is not known: nobody aboard has a reliable estimate.',
      // Schematic chart on the route board (not a navigational chart) [v0.8 D1]
      chart_note: 'Schematic · not to scale · no distances',
      chart_here: 'Point Meridian',
      chart_now: '18:00 today',
      chart_dest: 'Northlight Research Station',
      chart_due: 'delivery Day 28, 07:30',
      chart_outer: 'open sea · exposed to swell',
      chart_inner: 'inner channel · sheltered · fog, silty water',
      // End card recap: a record of the day, not a verdict [v0.8 D4]
      recap_h: 'Day 23 at 18:00', d24_go: 'Continue to Day 24 opening',
      recap_route: 'Route chosen',
      recap_done: 'Done today',
      recap_open: 'Still unresolved',
      recap_missing: 'Not known',
      recap_note: 'A record of what stood at 18:00, not a verdict on it. Day 24 is not part of this prototype.',
      rc_wx: 'Own pressure log kept, 09:00–13:00',
      rc_ns: 'Report from the Northern Star',
      rc_coast: 'Coast station broadcast logged',
      rc_checkin: 'Radio check-in with the Northern Star arranged for Day 24, 06:30',
      rc_h2_CHECKED: 'Hold 2 supports checked; nothing loose',
      rc_h2_CHECKED_FITTINGS: 'Hold 2 fittings checked by Marek; tight',
      rc_h2_FITTINGS_RESECURED: 'Loose Hold 2 support re-secured by Marek',
      rc_h2_RESECURED: 'Loose Hold 2 support re-secured',
      rc_h2_HAND_TIGHTENED: 'Loose Hold 2 support found and hand-tightened',
      rc_h2_HAND_TIGHTENED_LASHED: 'Loose Hold 2 support found, hand-tightened and lashed',
      rc_sc_done: 'Engine cooling maintenance: both stages done',
      rc_sc_int: 'Seawater filter cleaned (stage 1)',
      ro_h2: 'A loose cargo support is not fully secured',
      ro_sc: 'Engine cooling flow not checked',
      rm_h2: 'Whether the Hold 2 supports are loose',
      rm_instr: 'The condition of the instruments inside the crates',
      rm_wx: 'No pressure log of our own',
      rm_ns: 'No report from ships further out',
      rm_storm: 'Where and when the worst weather arrives',
      rm_none: 'Nothing listed',
      // Sketch on the Hold 2 card when movement was actually found [v0.8 I1]
      fig_support: 'support', fig_fitting: 'deck fitting', fig_gap: 'about 6 mm side to side', fig_note: 'Sketch · not to scale'
    },

    /* ── BOARD · 14:10 reassignment wording ────────────────────────────────────────────────────────── */
    /* ── 14:00 WORK REPORT LAYOUT (presentation only; chart.js reportParts) [UX 11-23] ──────────────────
       Which heading each reported line (D.lines, from resolveMid) stands under. Anything not listed is "done". `split`
       shows one reported line as two shorter ones. Nothing here is read by the settlement, and no line says more than
       the report or the record it comes from. */
    report: {
      found: ['h2_ok', 'h2_team_ok', 'h2_marek_ok', 'h2_team_slack', 'h2_marek_slack'],
      open: ['sc_mid_2'],
      none: ['nobody', 'h2_none'],
      split: { h2_found: D => ({ found: ['rp_h2_found'], done: [D.cargo === 'HAND_TIGHTENED' ? 'rp_h2_hand' : 'rp_h2_hand_only'] }) }
    },

    revision: {
      header: 'Review crew reassignment',
      sub: 'Keep the current plan or move Marek to Hold 2.',
      // [UX 11-23] The two choices side by side on the 14:10 page (approved wording). move / keep: Marek leaves the
      // sea-chest (with or without the Captain in Hold 2). extra_*: Marek had no task (Late Assignment); extra_capt_move
      // when he takes the Captain's place. What each choice leaves done and undone, nothing about which is better.
      cons: {
        move_h: 'Move Marek', keep_h: 'Keep the plan',
        move: 'Hold 2 securing can continue. Sea-chest Stage 1 is preserved; Stage 2 remains unfinished today.',
        keep: 'Marek continues Sea-chest maintenance. The Hold 2 support remains not fully secured today.',
        extra_move: 'Marek works with Sam in Hold 2 this afternoon and securing can continue. This is his one task for today; his routine rounds run late.',
        extra_capt_move: 'Hold 2 securing can continue. This is Marek’s one task for today; his routine rounds run late.',
        extra_keep: 'Marek stays on routine duties. The Hold 2 support remains not fully secured today.'
      },
      prompt: 'One reassignment is possible. You can also keep the current plan.',
      // [11-20] Shown once on the 14:10 page, in the crew column, in place of `prompt` (chart.js revNow).
      now: 'You can make one reassignment or keep the current plan. Work already completed will be kept.',
      // Extra-work kind: Marek had no primary task, so nothing is interrupted and the sea-chest stays not started. [v0.8 A3]
      extra: {
        header: 'Assign Marek to Hold 2?',
        prompt: 'Marek has not been given a task today. He is on routine duties.',
        how: 'Drag Marek to Hold 2 to assign him (or tap Marek, then the place), or leave him on routine duties.',
        how_capt: 'Drag Marek onto your place in Hold 2 to assign him (or tap Marek, then that place), or leave him on routine duties.',
        confirm: 'Assign Marek to Hold 2', not: 'Don’t Send Marek'
      }
    },

    /* ── SETTLEMENT · 14:00 (do not change without the team: tests/baseline/day23_settlement.json) ──── */
    /* ~14:00 resolution [PROVISIONAL outcomes and times; rules CONFIRMED] */
    resolveMid(D) {
      const A = D.assign, on = (t, c) => A[t].includes(c), slack = D.hidden.hold2 === 'LATENT_SLACK';
      const r = { status: {}, lines: {}, evidence: [], flags: {}, knowledge: {}, cargo: D.cargo, commitments: [], revision: { available: false } };

      // Flags below only gate dialogue: each names what the crew actually did or found (never the hidden world
      // directly). Exactly one Hold 2 report flag is set for every legal plan. [Day 23 P0]
      if (A.WX_LOG.length) {
        const w = A.WX_LOG[0];
        r.status.WX_LOG = 'COMPLETED'; r.evidence.push('EV_WX_' + w);
        r.lines.WX_LOG = ['wx_done']; r.flags.wx_log_done = true;
      } else { r.status.WX_LOG = 'PENDING'; r.lines.WX_LOG = ['nobody']; }

      if (A.MF_RADIO.length) {
        const w = A.MF_RADIO[0];
        r.status.MF_RADIO = 'COMPLETED'; r.evidence.push('EV_RADIO_' + w);
        r.lines.MF_RADIO = ['radio_' + w];
        if (w === 'SAM') r.flags.radio_coast = true; else r.flags.radio_ns = true;   // Claire or the Captain reach the Northern Star
        if (w === 'CLAIRE') { r.commitments.push('commit_radio'); r.flags.radio_checkin = true; }   // [team decision E6: fixed, no roll]
      } else { r.status.MF_RADIO = 'PENDING'; r.lines.MF_RADIO = ['nobody']; }

      if (!A.HOLD2.length) {
        r.status.HOLD2 = 'PENDING'; r.knowledge.hold2 = 'UNINSPECTED'; r.cargo = 'UNCHANGED';
        r.lines.HOLD2 = ['h2_none']; r.flags.h2_unchecked = true;
      } else {
        r.knowledge.hold2 = 'INSPECTED';
        const sam = on('HOLD2', 'SAM'), marek = on('HOLD2', 'MAREK'), capt = on('HOLD2', 'CAPTAIN');
        if (sam && marek) {
          r.status.HOLD2 = 'COMPLETED'; r.evidence.push(slack ? 'EV_HOLD2_TEAM' : 'EV_HOLD2_OK_TEAM'); r.cargo = slack ? 'RESECURED' : 'CHECKED';
          r.lines.HOLD2 = [slack ? 'h2_team_slack' : 'h2_team_ok']; r.flags[slack ? 'h2_team_slack' : 'h2_team_ok'] = true;
        } else if (marek) {
          // Marek alone (or with the Captain): a competent structural check of the supports; he leaves the crates to Sam. [E3]
          r.status.HOLD2 = 'COMPLETED'; r.evidence.push(slack ? 'EV_HOLD2_MAREK' : 'EV_HOLD2_OK_MAREK'); r.cargo = slack ? 'FITTINGS_RESECURED' : 'CHECKED_FITTINGS';
          r.lines.HOLD2 = [slack ? 'h2_marek_slack' : 'h2_marek_ok']; r.flags[slack ? 'h2_marek_slack' : 'h2_marek_ok'] = true;
        } else if (slack) {
          r.status.HOLD2 = 'IN_PROGRESS'; r.evidence.push(capt ? 'EV_HOLD2_FOUND_CAPT' : 'EV_HOLD2_FOUND'); r.cargo = capt ? 'HAND_TIGHTENED_LASHED' : 'HAND_TIGHTENED';
          r.flags.hold2_slack_found = true; if (capt) r.flags.captain_in_hold2 = true;
          r.lines.HOLD2 = ['h2_found'];
        } else {
          r.status.HOLD2 = 'COMPLETED'; r.evidence.push(capt ? 'EV_HOLD2_OK_CAPT' : 'EV_HOLD2_OK'); r.cargo = 'CHECKED';
          r.flags.hold2_ok_sam = true; if (capt) r.flags.captain_in_hold2 = true;
          r.lines.HOLD2 = ['h2_ok'];
        }
      }

      // Stage 1 (filter) is finished by 14:00; stage 2 (cooling flow) is the afternoon's work. [E4]
      if (A.SEA_CHEST.length) { r.status.SEA_CHEST = 'IN_PROGRESS'; r.lines.SEA_CHEST = ['sc_mid_1', 'sc_mid_2']; }
      else { r.status.SEA_CHEST = 'PENDING'; r.lines.SEA_CHEST = ['nobody']; }

      // The single conditional revision (one per day; Day 23–24 cap) [CONFIRMED conditions]:
      // 1 meaningful new evidence: Sam's inspection confirmed movement and the work there is still open (hold2_slack_found);
      // 3 a feasible alternative: Marek can do the heavy work in Hold 2;
      // 2 and either an unfinished relevant commitment (INTERRUPT: Marek's sea-chest work is in progress; it keeps what he finished)
      //   or, from v0.8, Marek has no primary task at all (EXTRA_WORK: unscheduled repair on top of his routine duties).
      // The hidden state alone is never enough; only Sam's confirmed finding opens either kind. Keeping the plan stays possible.
      const evidence = !!r.flags.hold2_slack_found;
      const unfinished = r.status.SEA_CHEST === 'IN_PROGRESS' && on('SEA_CHEST', 'MAREK');
      const idle = !Object.keys(A).some(t => A[t].includes('MAREK'));
      const feasible = !on('HOLD2', 'MAREK');
      if (evidence && unfinished && feasible) {
        r.flags.revision_available = true; r.flags.revision_interrupt = true;
        r.revision = { available: true, kind: 'INTERRUPT', movable: ['MAREK'], target: 'HOLD2', from: 'SEA_CHEST', conditions: { evidence, unfinished, idle, feasible } };
      } else if (evidence && idle && feasible) {
        r.flags.revision_available = true; r.flags.revision_extra = true;
        r.revision = { available: true, kind: 'EXTRA_WORK', movable: ['MAREK'], target: 'HOLD2', from: null, conditions: { evidence, unfinished, idle, feasible } };
      } else {
        r.revision = { available: false, conditions: { evidence, unfinished, idle, feasible },
          reason: !evidence ? 'no_new_evidence' : !(unfinished || idle) ? 'no_unfinished_commitment' : 'no_feasible_alternative' };
      }
      return r;
    },

    /* ── SETTLEMENT · 17:30 ────────────────────────────────────────────────────────────────────────── */
    /* ~17:30 resolution [PROVISIONAL outcomes and times] */
    resolveEnd(D) {
      const A = D.assign, mid = D.midStatus, rev = D.revisionDecision || {};
      const r = { status: {}, results: {}, cargo: D.cargo, flags: {} };

      r.status.WX_LOG = mid.WX_LOG; r.results.WX_LOG = mid.WX_LOG === 'COMPLETED' ? 'wx_result' : 'not_done';
      r.status.MF_RADIO = mid.MF_RADIO; r.results.MF_RADIO = mid.MF_RADIO === 'COMPLETED' ? 'radio_result' : 'not_done';

      if (mid.HOLD2 === 'PENDING') { r.status.HOLD2 = 'PENDING'; r.cargo = 'UNCHANGED'; }
      else if (mid.HOLD2 === 'IN_PROGRESS') {
        r.status.HOLD2 = 'COMPLETED';
        if (rev.moved === 'MAREK') r.cargo = 'RESECURED';
      } else r.status.HOLD2 = mid.HOLD2;
      r.results.HOLD2 = 'cargo.' + r.cargo;

      // Extra-work branch outcome flags (17:30 dialogue). Accepting re-secures Hold 2 above (rev.moved); the sea-chest was never started.
      if (rev.kind === 'EXTRA_WORK') r.flags[rev.moved === 'MAREK' ? 'extra_work_done' : 'extra_work_declined'] = true;

      // Two stages, each reported as what physically happened. Interrupting keeps stage 1. [E4]
      if (mid.SEA_CHEST === 'PENDING') { r.status.SEA_CHEST = 'PENDING'; r.results.SEA_CHEST = ['sc_none']; r.flags.sc_none = true; }
      else if (rev.moved === 'MAREK' && rev.from === 'SEA_CHEST') { r.status.SEA_CHEST = 'INTERRUPTED'; r.results.SEA_CHEST = ['sc_stage1_done', 'sc_stage2_interrupted']; r.flags.sc_interrupted = true; }
      else { r.status.SEA_CHEST = 'COMPLETED'; r.results.SEA_CHEST = ['sc_stage1_done', 'sc_stage2_done']; r.flags.sc_done = true; }

      // What the crew can say about the cargo at 18:00 (exactly one; from confirmed results only)
      const cargoFlag = { UNCHANGED: 'cargo_unknown', CHECKED: 'cargo_ok', CHECKED_FITTINGS: 'cargo_ok_marek', FITTINGS_RESECURED: 'cargo_resecured_marek',
        HAND_TIGHTENED: 'cargo_unsecured', HAND_TIGHTENED_LASHED: 'cargo_unsecured', RESECURED: 'cargo_resecured' }[r.cargo];
      if (cargoFlag) r.flags[cargoFlag] = true;

      void A;
      return r;
    },

    /* ── ROUTE · 18:00 comparison data ─────────────────────────────────────────────────────────────── */
    /* 18:00 · Point Meridian route commitment [SPEC §3, §3.2, §9; team decision E8]. Trade-offs, not forecasts. */
    route: {
      header: 'Point Meridian · choose the route',
      prompt: 'Once you alter course here, you can’t switch routes later. You can still slow down, wait or detour along the way.',
      options: [
        { id: 'OUTER_PELAGIC', title: 'Outer Pelagic', sub: 'Open-ocean route', points: ['Rougher seas possible', 'Cargo protection matters'] },
        { id: 'SHERRARD_SOUND', title: 'Sherrard Sound', sub: 'Inner channel route', points: ['More sheltered water', 'Fog possible', 'Engine readiness matters'] }
      ],
      context_h: 'What you know at 18:00',
      select: 'Choose this route', selected: 'Chosen', none: 'Choose a route. You can change your mind until you commit.',
      ready: 'Commit to {route}. This can’t be changed later.', commit: 'Commit to route',
      confirm_title: 'Commit to {route}?',
      confirm_help: 'This becomes the main route for the rest of the voyage. You won’t be able to switch to {other} later.',
      confirm_go: 'Commit'
    },
    /* ── DERIVED · status words, risk labels, route implications, recap ────────────────────────────── */
    // Status word for a task card (presentation only) [v0.8 B]. Returns a text key or null (generic word).
    statusKey(taskId, st, D) {
      if (st === 'PENDING' && !(D.assign[taskId] || []).length) return taskId === 'HOLD2' ? 'st_h2_none' : taskId === 'SEA_CHEST' ? 'st_sc_none' : 'st_none';
      // [UX 11-23] The inspection has reported (support found loose, hand-tightened): what is unfinished is the securing.
      if (taskId === 'HOLD2' && st === 'IN_PROGRESS' && /^HAND_TIGHTENED/.test(D.cargo || '')) return 'st_h2_secure';
      if (taskId === 'HOLD2') return { IN_PROGRESS: 'st_h2_on', COMPLETED: 'st_h2_done' }[st] || null;
      if (taskId === 'SEA_CHEST') return { IN_PROGRESS: 'st_sc_on', COMPLETED: 'st_sc_done', INTERRUPTED: 'st_sc_int' }[st] || null;
      return null;
    },
    // Risk label beside the status: tone + text key, from reported results only. phase 'mid' | 'end'.
    riskOf(taskId, D, phase) {
      if (taskId === 'HOLD2') {
        const tone = { UNCHANGED: 'unknown', CHECKED: 'checked', CHECKED_FITTINGS: 'checked', FITTINGS_RESECURED: 'treated', RESECURED: 'treated', HAND_TIGHTENED: 'risk', HAND_TIGHTENED_LASHED: 'risk' }[D.cargo];
        return tone ? { tone, key: 'risk_h2_' + D.cargo } : null;
      }
      if (taskId === 'SEA_CHEST') {
        const st = D.status.SEA_CHEST;
        if (st === 'PENDING') return { tone: 'risk', key: 'risk_sc_none' };
        if (st === 'INTERRUPTED') return { tone: 'risk', key: 'risk_sc_open' };
        if (st === 'COMPLETED') return { tone: 'treated', key: 'risk_sc_done' };
        return phase === 'mid' ? null : { tone: 'risk', key: 'risk_sc_open' };
      }
      return null;
    },
    // 18:00: what today's work means for each route [label?, value key, tone]; 'BOTH' rows go under the cards. Known results only.
    routeImplications(D) {
      const cargoTone = (this.riskOf('HOLD2', D, 'end') || {}).tone || 'unknown';
      const engineTone = (this.riskOf('SEA_CHEST', D, 'end') || {}).tone || 'risk';
      return [
        { route: 'OUTER_PELAGIC', key: 'imp_cargo_' + D.cargo, tone: cargoTone },
        { route: 'SHERRARD_SOUND', key: 'imp_engine_' + (D.status.SEA_CHEST || 'PENDING'), tone: engineTone }
      ];
    },
    // End-card recap: what was done, what is unresolved, what is not known. Text keys only; no judgement.
    recap(D) {
      const has = id => D.evidence.some(e => e.id === id);
      const wx = ['EV_WX_CLAIRE', 'EV_WX_CAPTAIN', 'EV_WX_SAM'].some(has), ns = has('EV_RADIO_CLAIRE') || has('EV_RADIO_CAPTAIN'), coast = has('EV_RADIO_SAM');
      const done = [], open = [], missing = [];
      if (wx) done.push('rc_wx');
      if (ns) done.push('rc_ns'); else if (coast) done.push('rc_coast');
      if (D.commitments.includes('commit_radio')) done.push('rc_checkin');
      if (D.cargo !== 'UNCHANGED') done.push('rc_h2_' + D.cargo);
      if (D.status.SEA_CHEST === 'COMPLETED') done.push('rc_sc_done');
      if (D.status.SEA_CHEST === 'INTERRUPTED') done.push('rc_sc_int');
      if (D.cargo === 'HAND_TIGHTENED' || D.cargo === 'HAND_TIGHTENED_LASHED') open.push('ro_h2');
      if (D.status.SEA_CHEST !== 'COMPLETED') open.push('ro_sc');
      if (D.cargo === 'UNCHANGED') missing.push('rm_h2');
      if (D.cargo === 'CHECKED_FITTINGS' || D.cargo === 'FITTINGS_RESECURED') missing.push('rm_instr');
      if (!wx) missing.push('rm_wx');
      if (!ns) missing.push('rm_ns');
      missing.push('rm_storm');
      return { done, open, missing };
    },
    // Lines for the "What you know" panel: [label key, value key], built only from reported results.
    routeContext(D) {
      const has = id => D.evidence.some(e => e.id === id);
      const log = ['EV_WX_CLAIRE', 'EV_WX_CAPTAIN', 'EV_WX_SAM'].some(has);
      const ns = has('EV_RADIO_CLAIRE') || has('EV_RADIO_CAPTAIN'), coast = has('EV_RADIO_SAM');
      const wx = log ? (ns ? 'ctx_wx_full' : coast ? 'ctx_wx_log_coast' : 'ctx_wx_log') : (ns ? 'ctx_wx_ns' : coast ? 'ctx_wx_coast' : 'ctx_wx_none');
      return [
        ['ctx_cargo', 'ctx_cargo_' + D.cargo],
        ['ctx_engine', 'ctx_engine_' + (D.status.SEA_CHEST || 'PENDING')],
        ['ctx_weather', wx],
        ['ctx_radio', D.commitments.includes('commit_radio') ? 'ctx_radio_yes' : 'ctx_radio_no']
      ];
    }
  }
};
