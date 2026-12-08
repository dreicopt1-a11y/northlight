/* content/prologue.js */
/* content/prologue.js */
/*
 * Voyage Game — Prologue content
 * Source: Final Low-Fi Prototype Prologue (original Scenes 01, 02, 3C clipboard, 04 ending)
 *         + Prologue Revision v1.1 (3A, 3B, 3C dialogue, Scene 04 dialogue, interaction counts).
 *         Where the two differ, v1.1 wins.
 *
 * Prologue alignment pass (2026-10-23) for the combined build. The story is unchanged; what changed:
 *   - every scene has dayKey 'prologue', so its cards go to the Prologue section of the Captain's Journal
 *     (never to Day 23 by fallback); `days.prologue` below is a journal-only day: cards, no crew tasks
 *   - five Prologue cards (four on the main path, one optional), each saying when it was observed (Day 11)
 *     and, for the Day 22 ones, when it was read
 *   - the chart table: the Terskel anchorage plays the second option only; the decision itself is read
 *     afterwards as the Captain's own 11:30 log entry (a record of the past, not a choice now)
 *   - Sam's clipboard at Terskel Cove shows only Day 10–11 readings; the later checks are on Day 22
 *   - the ending lingers on the sea and hands over to Day 22 evening (no [ BEGIN DAY 22 ] prompt)
 *   - ship time written "11:00 ST"; page-turn and hull-creak sound cues
 *
 * Opening redesign (2026-11-15): shorter Day 22 morning (coffee joke, one Marek line, Claire's logbook handoff); Day 11
 * shows the humidity evidence and a short stay-or-stop comparison, then the 11:30 entry as already decided; a Guided
 * Replay teaches the Captain's Journal (days.prologue below); a fixed work report; a short Day 22 exchange; Jonas's
 * 21:00 watch change; then the night transition straight to Day 23. The Day 22 evening cassette scene is parked
 * (content/parked/day22.js) and is not on the main path.
 *
 * V2 (branch v2-entry-flow-repair, 2026-11-15): no chart-table scene on the path (the 11:00 options and the 11:30 entry are
 * read in the Captain's Journal); one replay task with Sam already placed and Marek as the only assignment; shorter
 * grouped exchanges.
 *
 * All story text lives in this file. engine.js never contains story text, so the
 * team can edit scenes, dialogue, hotspots and transitions here without touching code.
 * The Chinese text lives in prologue.zh.js, mapped to the same scene, dialogue and line positions.
 * English is the source of truth for structure: add or remove lines here, then mirror them there.
 *
 * QUICK REFERENCE
 *   scene.period       "present" | "memory"   (memory scenes are tinted sepia)
 *   scene.art          key in VOYAGE_ART.scenes (art.js)
 *   scene.artState     options passed to the art function (can change in play with { artState: {...} })
 *   scene.audio        ambient levels { engine, sea, wind, muffle }  (0 = silent, 1 = normal)
 *   scene.actors       [{ id, x, h, bottom, prop, hidden }]  x = centre %, h = height %, bottom = % from stage foot
 *   scene.hotspots     [{ id, label, kind, step, rect:[x,y,w,h] | type:"button", icon, when, onClick:[actions] }]
 *                      An actor hotspot uses that figure's 200 × 400 coordinates; actorProp can require a held prop.
 *                      rect is in stage units (1600 × 1000). kind "required" = main path, "optional" = exploration.
 *                      Two hotspots may share an id when they do the same thing (counted once);
 *                      give one of them `lkey` so its label can be translated separately.
 *   scene.back         { to, label, transition }  adds a back button (close-ups)
 *   scene.nudgeMs      overrides the idle-nudge delay for this scene
 *   scene.onFirstEnter / scene.onEnter   [actions]
 *
 *   Actions: { dialogue:id } { inspect:id } { note:id } { goto:id, transition }
 *            { set:{flag:value} } { title:{ kicker, text, sub, size, ms } }
 *            { actor:{ id, show|hide, enter|exit, prop } } { artState:{...} } { effect:"roll" }
 *            { point:{ x, y, who } } { wait:ms } { chapterEnd:{ id, lingerMs } } { sfx:'name', wait }
 *            { evidence:'CARD_ID', via } { memory:'CARD_ID' }   (cards: chart.js / cards.js; this file's cards are in days.prologue)
 *            Any action can carry `if: "flag"` or `if: "!flag"`.
 *   Transitions: fade | cut | zoom | memory-in | memory-out | light | later | night
 *
 *   Dialogue lines: { who, as, note, text, do:[actions] }   (no `who` = narration; `as` renames the speaker)
 *                   { choice:[{ id, text, then:[lines] }], id, kind, step, prompt }
 */
window.VOYAGE_CONTENT = {
  meta: {
    id: 'voyage-prologue',
    title: 'Voyage Game · Prologue',
    script: 'Final Low-Fi Prototype Prologue + Revision v1.1',
    build: 'prologue-proto-0.3',
    start: 'd22_wheelhouse',
    config: {
      // Only used by the engine's `beginDay` action, which the combined build no longer plays at the end of
      // the Prologue (it hands over with chapterEnd + the 'later' transition). Main path: 5 required interactions.
      beginDayMode: 'auto',
      // Pulse the next main-path hotspot after this long without input (ms). 0 turns it off.
      idleNudgeMs: 20000
    }
  },

  /* Contextual guidance (onboarding UI, not story). Shown in the tutorial banner by { guide: { id, target } };
     only the named hotspot is highlighted. [V2] p_journal is retired: the Day 11 work plan opens by itself. */
  prompts: {
    p_logbook: 'Open the Captain’s Journal on the desk.',
    p_door: 'When you’re ready, step outside through the wheelhouse door.',
    p_strip: 'Look at the pink humidity strip. It brings back what happened on Day 11.'
  },

  characters: {
    sam:    { name: 'Sam',    color: '#6fb0c9' },
    marek:  { name: 'Marek',  color: '#d8664e' },
    claire: { name: 'Claire', color: '#b7c46a' }
  },

  scenes: {
    /* ── SCENE 01 · Day 22, wheelhouse, morning ───────────────────────── */
    d22_wheelhouse: {
      dayKey: 'prologue', period: 'present', day: 'Day 22', place: 'Wheelhouse', time: 'Morning',
      art: 'wheelhouse', artState: { logOpen: true, mug: false },
      audio: { engine: 1, sea: 0.5 },
      actors: [
        { id: 'claire', x: 40, bottom: 0, h: 56 },
        { id: 'sam',    x: 60, bottom: 0, h: 60, prop: 'mugs', hidden: true }
      ],
      onFirstEnter: [
        { title: { kicker: 'July 1998. Northern Waters.', text: 'DAY 22', sub: 'M/S Cormorant', ms: 2800 } },
        // The opening lines play by themselves as subtitles. `hold` keeps the room closed while they run, so the opening
        // is followed first: each line can be moved on early (Space, Enter, →, the Next button or a click on the line),
        // × closes them all. The Journal is offered and lit once they are over (engine.js Hotspots.render, Guide.quiet).
        { guide: { id: 'p_logbook', target: 'logbook' } },
        { dialogue: 'opening', mode: 'ambient', hold: true }
      ],
      hotspots: [
        { id: 'camera', label: 'Sam’s instant camera', kind: 'optional', rect: [1110, 430, 160, 120],
          onClick: [{ inspect: 'camera' }] },
        { id: 'peach_label', label: 'Peach can label', kind: 'optional', rect: [36, 176, 160, 142],
          onClick: [{ inspect: 'peach_label' }] },
        { id: 'logbook', label: 'Captain’s Journal', kind: 'required', step: 1, rect: [178, 684, 357, 172],
          onClick: [{ sfx: 'page', wait: false }, { goto: 'd22_logbook', transition: 'zoom' }] }
      ]
    },

    /* ── SCENE 02 · Logbook trigger ───────────────────────────────────── */
    d22_logbook: {
      dayKey: 'prologue', period: 'present', day: 'Day 22', place: 'Captain’s Logbook',
      art: 'logbook',
      audio: { engine: 0.8, sea: 0.4 },
      back: { to: 'd22_wheelhouse', label: 'Close the log', transition: 'fade' },
      onFirstEnter: [{ dialogue: 'logbook_sam' }],
      // After the logbook lines (and again if the player comes back without having used it): point at the strip.
      onEnter: [{ guide: { id: 'p_strip', target: 'humidity_strip' } }],
      hotspots: [
        { id: 'humidity_strip', label: 'Pink strip · look back at Day 11', kind: 'required', step: 2, rect: [64, 236, 240, 136],
          onClick: [{ goto: 'd11_hold', transition: 'memory-in' }] }
      ]
    },

    /* ── SCENE 03A · Day 11, forward hold (memory) ────────────────────────
       [V2] No walk upstairs to the chart table (d11_chart is removed from the path). The humidity evidence is heard here;
       then the Captain's Journal shows the Day 11 record: the two options discussed at 11:00 (EV_P_OPTIONS) and the 11:30
       log entry (EV_P_LOG_1130), already decided. Then the ship is at anchor and the work plan opens. */
    d11_hold: {
      dayKey: 'prologue', period: 'memory', day: 'Day 11', place: 'Forward Hold', time: 'Morning',
      art: 'hold', artState: { secured: false },
      audio: { engine: 0.4, sea: 0.2, muffle: true },
      actors: [
        { id: 'marek',  x: 46, bottom: 30, h: 44 },
        { id: 'sam',    x: 60, bottom: 0,  h: 68, prop: 'strip' }
      ],
      onFirstEnter: [
        { title: { kicker: 'Earlier in the voyage', text: 'DAY 11', sub: 'Forward hold' } },
        { dialogue: 'hold_intro' },
        // Reveal the crew's finding and the two Day 11 records together, then show the records in full.
        // `snapshot` only changes how this recap is shown (one compact Decision Snapshot). The two records are still filed in
        // full in the Journal exactly as before.
        { history: { day: 'prologue', discoveries: [{ id: 'EV_P_CRATE04', via: 'dialogue' }], cards: ['EV_P_OPTIONS', 'EV_P_LOG_1130'], snapshot: true } },
        { goto: 'd11_cove', transition: 'fade' }
      ],
      hotspots: []
    },

    /* ── SCENE 03C · Day 11, Terskel Cove at anchor (memory) ───────────────
       [V2] Guided Replay: one historical task, "Forward Hold — Protect the Cargo", two places. Sam is already on it
       (locked); the player's one assignment is Marek; RUN TURN becomes available as soon as he is placed. The result is
       fixed and lists only work that belongs to that task. The four-hour checks are a continuing plan, not work done. */
    d11_cove: {
      dayKey: 'prologue', period: 'memory', day: 'Day 11', place: 'Terskel Cove, at anchor',
      art: 'hold', artState: { secured: false },
      audio: { engine: 0, sea: 0.15, muffle: true },
      actors: [
        { id: 'marek', x: 30, bottom: 0, h: 60, prop: 'wrench' },
        { id: 'sam',   x: 64, bottom: 0, h: 64, prop: 'clipboard' }
      ],
      onFirstEnter: [
        { title: { text: 'TERSKEL COVE', sub: 'Day 11 · At anchor', size: 'small', ms: 1900 } },
        { chart: 'plan', day: 'prologue' },
        { artState: { secured: true }, fade: 900 },
        { resolve: 'finish', day: 'prologue' },
        // [11-20] The result is shown as a Work Debrief over the scene (chart.js openDebrief), not as the full-page report.
        { chart: 'report_end', day: 'prologue', view: 'debrief' },
        { set: { cove_done: true } },
        { goto: 'd22_wheelhouse_return', transition: 'memory-out' }
      ],
      hotspots: []
    },

    /* ── SCENE 04 · Back to Day 22 ────────────────────────────────────── */
    d22_wheelhouse_return: {
      dayKey: 'prologue', period: 'present', day: 'Day 22', place: 'Wheelhouse', time: 'Morning',
      art: 'wheelhouse', artState: { logOpen: true, mug: true },
      audio: { engine: 1, sea: 0.5 },
      actors: [
        { id: 'claire', x: 40, bottom: 0, h: 56, prop: 'dividers' },
        { id: 'sam',    x: 60, bottom: 0, h: 60, prop: 'clipboard' },
        { id: 'marek',  x: 82, bottom: 0, h: 64, prop: 'thermos', hidden: true }
      ],
      onFirstEnter: [
        // [Save/Load stage 2] Checkpoint (§5.10): the Guided Replay is complete (d11_cove ran to its end). Nothing of this list has run.
        { checkpoint: 'p_replay_done' },
        // [11-20] Three time labels run through the opening: Day 22 of the voyage (start card) → Earlier in the voyage · Day 11 → Back to Day 22 (a small passing title: the scene is not covered and nothing waits).
        { title: { text: 'BACK TO DAY 22', sub: 'Wheelhouse', size: 'small', ms: 1200, pass: true } },
        // [V2] Three short lines, shown together: the delay and the protected cargo (views, not a verdict). No reply choice.
        { dialogue: 'reflection' },
        { memory: 'MEM_P_TERSKEL' },
        { set: { talk_done: true } },
        // [revision 11-17] The next step is pointed out as soon as the conversation ends (it used to wait for the idle nudge).
        // [11-17c] First the Look Around hint (top bar). The door is lit, without dimming, once the player has looked at
        // something here or pressed Look Around; the idle nudge still covers a player who does nothing.
        { hint: 'look' },
        { guide: { id: 'p_door', target: 'wheelhouse_door', soft: true, after: 'explore' } }
      ],
      hotspots: [
        { id: 'camera', label: 'Sam’s instant camera', kind: 'optional', rect: [1110, 430, 160, 120],
          onClick: [{ inspect: 'camera' }] },
        { id: 'peach_label', label: 'Peach can label', kind: 'optional', rect: [36, 176, 160, 142],
          onClick: [{ inspect: 'peach_label' }] },
        // Sam's checks since Terskel Cove, read today (optional)
        { id: 'sam_checks', label: 'Sam’s clipboard · Crate 04 checks', kind: 'optional', actor: 'sam', actorProp: 'clipboard', rect: [24, 186, 100, 126],
          onClick: [{ inspect: 'clipboard_d22' }, { evidence: 'EV_P_CHECKS' }] },
        { id: 'wheelhouse_door', label: 'Wheelhouse door · step outside', kind: 'required', step: 3, rect: [1400, 220, 200, 700],
          when: 'talk_done',
          onClick: [{ goto: 'd22_deck', transition: 'light' }] }
      ]
    },

    /* ── Outside the wheelhouse door ──────────────────────────────────── */
    d22_deck: {
      dayKey: 'prologue', period: 'present', day: 'Day 22', place: 'Outside the wheelhouse', time: 'Morning',
      art: 'vista',
      audio: { engine: 0.15, sea: 0.4, wind: 0.3 },
      actors: [
        { id: 'marek', x: 38.5, bottom: 6, h: 21 },
        { id: 'sam',   x: 64.5, bottom: 6, h: 21 }
      ],
      // [opening redesign] The Day 22 evening cassette scene (content/parked/day22.js) is no longer on the main path:
      // the sea lingers, then hours pass to the 21:00 watch change.
      onFirstEnter: [{ chapterEnd: { id: 'prologue', lingerMs: 3000 } }, { goto: 'd22_watch', transition: 'later' }],
      hotspots: []
    },

    /* ── Day 22, 21:00 ST · watch change → night → Day 23 ─────────────────
       [opening redesign] Replaces the end of the cassette scene (jonas_handover): Jonas introduces himself and his written
       night-watch log with his existing handover line (text unchanged), the ship's bell marks 21:00, the Day 22 day_end
       event is still logged, and the same night transition leads to the Day 23 briefing. */
    d22_watch: {
      dayKey: 'prologue', period: 'present', day: 'Day 22', place: 'Wheelhouse', time: '21:00 ST',
      art: 'wheelhouse', artState: { logOpen: false, mug: false, evening: true },
      audio: { engine: 1, sea: 0.6 },
      actors: [{ id: 'jonas', x: 52, bottom: 0, h: 60, prop: 'logbook' }],
      onFirstEnter: [
        { title: { kicker: 'That evening', text: 'DAY 22', sub: '21:00 ST · Watch change', ms: 2200 } },
        { dialogue: 'watch_change' },
        { sfx: 'bell' },
        { log: { type: 'day_end', data: { day: 'd22' } } },
        { goto: 'd23_brief', transition: 'night' }
      ],
      hotspots: []
    }
  },

  dialogues: {
    /* Scene 01: the coffee joke, Marek on the speaking tube, and Claire's logbook handoff. */
    opening: [
      // AMBIENT: subtitles while the player can already look around. The stage actions run with their lines; if the player
      // leaves early, the state ones (Sam on stage, the mugs) still apply (engine.js relocateActions).
      { who: 'sam', do: [{ actor: { id: 'sam', show: true, enter: 'up' } }],
        voice: 'NL-SAM-001', text: 'Don’t touch the wheel. I filled the mug way too high.' },
      { who: 'sam', do: [{ effect: 'roll' }, { sfx: 'creak', wait: false }, { actor: { id: 'sam', prop: 'none' } }, { actor: { id: 'claire', prop: 'mug' } }, { artState: { mug: true } }],
        voice: 'NL-SAM-002', text: 'Ow. Nine-tenths of a coffee for the Captain.' },
      { who: 'marek', as: 'Marek’s voice', note: 'from the speaking tube', do: [{ point: { x: 1330, y: 420, who: 'marek' } }],
        voice: 'NL-MAREK-001', text: 'Did he drop it on the stairs again?' },
      { who: 'claire', voice: 'NL-CLAIRE-001', text: 'That was one morning, Sam.' },
      { who: 'claire', note: 'sliding the open logbook toward you',
        voice: 'NL-CLAIRE-002', text: 'Eight o’clock watch is yours, Captain. The log’s open.' }
    ],

    /* Scene 02 — original */
    logbook_sam: [
      { who: 'sam', note: 'looking over your shoulder',
        text: 'Eleven days ago already? I honestly thought you’d tell me I was worrying over nothing.' }
    ],

    /* 3A — the humidity evidence (Sam's reading, Marek's check of the hull and vent), one exchange. Nobody sends the
       Captain upstairs to the chart: the 11:00 options and the 11:30 decision are read in the Journal. */
    hold_intro: [
      { who: 'sam', note: 'holding up the humidity strip', voice: 'NL-SAM-004', text: 'Crate Four was at forty-five percent yesterday. It’s seventy now. Nothing inside is wet yet, but Dr. Vance told me those sensors can’t sit in damp air for days.' },
      { who: 'marek', note: 'running his fingers along the steel wall', voice: 'NL-MAREK-002', text: 'Hull’s fine. The colder water’s making the walls sweat, and that vent’s letting in a little spray.' }
    ],

    /* Scene 04 — back on Day 22: three short lines on the delay and the protected cargo (views, not a verdict). */
    reflection: [
      { who: 'marek', note: 'glancing at the open logbook', do: [{ actor: { id: 'marek', show: true, enter: 'up' } }], voice: 'NL-MAREK-003', text: 'Day eleven? Still think we’d have made that crossing. Sea was mild enough in the end.' },
      { who: 'sam', voice: 'NL-SAM-005', text: 'Maybe. But that strip was already turning pink.' },
      { who: 'claire', voice: 'NL-CLAIRE-003', text: 'We had some room in the schedule. Northlight had no spare clinic supplies.' }
    ],

    /* Day 22, 21:00 ST — Jonas's handover line, unchanged from the Day 22 evening script (d22_handover, line 1). */
    watch_change: [
      { who: 'jonas', note: 'closing his logbook',
        text: 'Twenty-one hundred, Captain. I’ll leave the night-watch log on the chart table before breakfast.' }
    ]
  },

  /* Close-up (pop-up) views. `alt` describes the picture for screen readers.
     `lines` play in the dialogue box while the close-up is open; with no lines, a tap closes it. */
  inspects: {
    camera: {
      title: 'Sam’s instant camera', art: 'camera',
      alt: 'Masking tape on the back reads: SAM — NO MORE SEAGULLS.',
      lines: [{ who: 'sam', text: 'I want to keep one for the day we reach Northlight Research Station.' }]
    },
    peach_label: {
      title: 'Peach can label', art: 'peach',
      alt: 'Label reads: LOCKED UNTIL 62° NORTH. NO POKER DEBTS.',
      lines: [{ who: 'claire', text: 'Fifty miles to go before anyone asks me for that locker key.' }]
    },
    clipboard_d22: {
      title: 'Sam’s clipboard · Day 22', art: 'clipboard_d22',
      alt: 'A column of checkmarks from Day 11 at Terskel to Day 22: 48% on Day 11, 47% on Day 16, 46% on Day 21, 46% on Day 22 at 06:00.'
    }
  },

  /* Card faces and documents. */
  notes: {
    // The Captain's 11:30 entry (shown in the Captain's Journal as the Day 11 record, and kept as an Evidence Card)
    EV_P_LOG_1130: {
      style: 'ink', heading: 'Captain’s Log · Day 11',
      text: '11:30 — Altered course for Terskel Cove. Took a five-hour delay and extra fuel to secure the clinic cargo and seal the vent before open water.'
    },

    /* Prologue card faces. heading = where and how it was learned, with the day it was observed. */
    EV_P_CRATE04: {
      style: 'log', heading: 'Forward hold · Sam’s strip, Marek’s check · Day 11, morning',
      text: 'Crate 04: 45% on Day 10, 70% on Day 11. Nothing inside wet yet.\nSam: Dr. Vance said the sensors can’t sit in damp air for days.\nMarek: hull sound. The colder sea is making the walls sweat, and the vent lets in a little spray.'
    },
    EV_P_OPTIONS: {
      style: 'pencil', heading: 'Chart table · crew discussion · Day 11 · 11:00 ST',
      text: 'Stay on course: Keep our schedule buffer, put a temporary cover under the vent, and check the crates each shift. Two days to the next sheltered stop—a patch might not hold.\nStop at Terskel Cove: Calm water to move the crates off the cold wall and seal the vent. Costs ~5 hours, extra fuel, and good sailing weather.\nContext: Mild forecast, tight time margin, no spare clinic supplies.'
    },
    EV_P_CHECKS: {
      style: 'log', heading: 'Sam’s clipboard · entries from Day 11 to Day 22 · read Day 22, morning',
      text: 'Checked every four hours since Terskel Cove.\nDay 11, at anchor: 48%. Day 16: 47%. Day 21: 46%.\nDay 22, 06:00: 46%, still dry.'
    },
    MEM_P_TERSKEL: {
      style: 'memory', heading: 'Wheelhouse · the crew look back · Day 22, morning',
      text: 'Marek still thinks they would have made the crossing; the sea was mild in the end. Sam remembers the strip already turning pink. Claire: there was some room in the schedule, and Northlight had no spare clinic supplies.'
    }
  },

  /* ── The Prologue in the Captain's Journal (read by chart.js) ───────────
     Each card's header says when the thing was observed; the Journal section says when it was recalled.
     [V2] The Prologue day also carries the Guided Replay: a practice work plan with one task (two places, Sam already
     on it) where the player's single assignment is Marek, by drag or by tap-then-tap. The placement is a tutorial
     re-enactment consistent with the story, not a Journal record from Day 11. The result is fixed. Board events are logged as tutorial_*
     with guided: true, in this day's own state (S.prologue): nothing here feeds Day 23's plan, metrics or saved runs. */
  days: {
    prologue: {
      label: 'Prologue · Day 22 morning',
      order: 0,                 // oldest: listed after Day 23
      noBriefing: true,
      replay: true,                          // chart.js: guided practice board (fixed steps, no confirmation, tutorial telemetry)
      committedFlag: 'd11_replay_committed',
      // [V2] One assignment action: Marek. Sam is already on the task (fixed, locked) before the player acts.
      replaySteps: [{ crew: 'MAREK', task: 'PROTECT_CARGO' }],
      // Only the two crew members the Day 11 scenes show at work in the forward hold. Role lines as on Day 23.
      crew: [
        { id: 'MAREK', name: 'Marek', role: 'Engineering · repairs · carpentry', color: '#d8664e', assignable: true },
        { id: 'SAM', name: 'Sam', role: 'Scientific cargo · instruments', color: '#6fb0c9', assignable: true }
      ],
      // One combined historical task. Its description names every part the report later lists (check the cargo, move the
      // crates away from the cold wall, secure them, seal the vent); the report names nothing outside it.
      tasks: [
        { id: 'PROTECT_CARGO', code: 'TASK_P_FORWARD_HOLD', title: 'Forward Hold — Protect the Cargo', where: 'Forward hold · at anchor',
          desc: 'In calm water at anchor: check the crates, move them away from the cold wall and secure them, and seal the vent that has been letting in spray.',
          cardDesc: 'Check the crates, move them off the cold wall, secure them, seal the vent.',
          cap: 2, roles: { SAM: 'cargo and instruments', MAREK: 'repairs and heavy work' }, fixed: ['SAM'], produces: 'At anchor' }
      ],
      ui: {
        tray: 'Evidence and memories', tray_empty: 'Nothing recorded yet.',
        when_plan: 'Day 11 · Terskel Cove, at anchor · replay', h_plan: 'Day 11 work', run: 'Start Work', crew_sub: 'Sam: scientific cargo and instruments · Marek: engineering and repairs',
        sub_plan: 'A practice replay of the work at anchor. The 11:30 decision is already in the Captain’s Journal; nothing here changes it.',
        rp_fixed_tag: 'Already on this task', crew_n: '{n} crew',
        rp_MAREK: 'Assign Marek beside Sam. Drag him into the empty slot, or select Marek and then the slot.',
        rp_slot: 'Now tap the empty place on “{task}”.',
        rp_run: 'Different crew members have different skills. Who you assign affects what gets done and what can be reported.',
        rp_wrong: 'In this replay, {name} goes into the empty place on “{task}”.',
        rp_fixed: '{name} is already on this task.',
        when_end: 'Day 11 · Terskel Cove, at anchor', h_end: 'Work report', sub_end: 'Reports describe what the crew actually checked and observed.',
        commitment: 'Continuing plan: {text}', continue: 'Back to Day 22',
        history_h: 'Captain’s Journal · Day 11', history_sub: 'From your log. This decision is already made.', kind_LOG: 'Log entry', history_go: 'Continue',
        // Day 11 recap shown as a Decision Snapshot (chart.js snapshotHtml). Presentation only: the evidence and log
        // records above are unchanged and stay in Records & Log.
        snap_when: 'Earlier in the voyage', snap_h: 'Day 11 · A Decision Made', snap_sub: 'From your captain’s log.',
        snap_decision: 'Diverted to Terskel Cove',
        snap_sum: 'You stopped to move the clinic crates away from the cold wall and seal the vent before crossing open water.',
        snap_delay: 'Delayed ~5 hours', snap_fuel: 'Extra fuel used', snap_cargo: 'Crates secured at Terskel',
        snap_note: 'No spare clinic supplies were available.',
        snap_more: 'View the original options', snap_less: 'Hide original options',
        snap_o1_h: 'Stay on Course', snap_o1: 'Keep the schedule buffer. Use a temporary cover under the vent and check the crates each shift. The patch might not last.',
        snap_o2_h: 'Stop at Terskel Cove', snap_o2: 'Move the crates away from the cold wall and seal the vent in sheltered water. Costs about five hours, extra fuel and good sailing weather.',
        snap_chosen: 'Chosen', snap_not: 'Not taken',
        snap_map_stay: 'Stay on course', snap_map_cove: 'Terskel Cove', snap_map_note: 'Sketch, not to scale',
        snap_map_alt: 'Sketch of the two options on Day 11. Staying on course, a dashed line, was not taken. The solid line, the route you chose, bends to Terskel Cove and then rejoins the course.'
      },
      text: {
        res_check: 'Sam re-read Crate 04: 48% humidity (70% this morning).',
        res_crates: 'Crates moved away from the cold wall and secured.',
        res_vent: 'Marek sealed the vent.',
        plan_checks: 'Sam will check Crate 04 every four hours.',
        // Work Debrief wording (chart.js debriefHtml). Shorter forms of the three result lines above, nothing added:
        // who moved the crates is not recorded, so no one is credited with it.
        db_kicker: 'Day 11 · Work report', db_where: 'Terskel Cove · At anchor', db_title: 'Forward Hold — Cargo Protected', db_go: 'Return to Day 22',
        db_vent: 'Vent sealed.', db_check: 'Crate 04 humidity: 48% (70% this morning).',
        db_sam: 'Re-read Crate 04', db_marek: 'Sealed the vent'
      },
      debrief: { kicker: 'db_kicker', where: 'db_where', go: 'db_go',
        tasks: { PROTECT_CARGO: { title: 'db_title', order: ['res_crates', 'res_vent', 'res_check'], lines: { res_vent: 'db_vent', res_check: 'db_check' }, crew: { SAM: 'db_sam', MAREK: 'db_marek' } } } },
      // Fixed result: what happened at Terskel Cove, whatever was tried on the board. Every line is part of the task above.
      resolve(step) {
        if (step !== 'finish') return {};
        return { status: { PROTECT_CARGO: 'COMPLETED' }, results: { PROTECT_CARGO: ['res_check', 'res_crates', 'res_vent'] },
          commitments: ['plan_checks'], end: true };
      },
      evidence: {
        EV_P_CRATE04: { title: 'Crate 04 humidity, Day 11', header: 'Forward hold · Sam’s strip, Marek’s check · Day 11, morning', origin: 'dialogue', role: 'history' },
        EV_P_OPTIONS: { title: 'Two options at the chart table', header: 'Chart table · crew discussion · Day 11 · 11:00 ST', origin: 'dialogue', role: 'history' },
        EV_P_LOG_1130: { title: 'Your log entry: Terskel Cove', header: 'Captain’s Logbook · your entry · Day 11 · 11:30 ST', origin: 'exploration', role: 'history', histKind: 'LOG' },
        EV_P_CHECKS: { title: 'Crate 04 checks since Terskel Cove', header: 'Sam’s clipboard · Day 11–22 entries · read Day 22, morning', origin: 'exploration', role: 'follow-up' },
        MEM_P_TERSKEL: { type: 'MEMORY', title: 'Terskel Cove, eleven days on', header: 'Wheelhouse · the crew look back · Day 22, morning', origin: 'dialogue', role: 'memory' }
      }
    }
  }
};
