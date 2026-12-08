/* content/galley.js */
/* content/galley.js */
/*
 * Voyage Game — "Pouring at Sea" (Day 23 coffee corner) and the hidden Steady-Hand Barista record. [v0.9.1]
 * Player-facing text adapted from the Gemini narrative package (corrected version), checked against the spec (§10) and the
 * playable source: the corner is a plain 1990s drip coffee machine with a glass jug (not a kettle-only or espresso set-up);
 * imperfect pours only spill into the tray or sink (no scalding); nobody is in the mess at 08:30, so there are no crew
 * comments; no numbers of the unlock rule appear in any line. Runtime: galley.js.
 *
 * `future` is PREPARED, NOT PLAYABLE: the in-world award (a handwritten certificate taped up in the wheelhouse) and its
 * Memory Card. Nothing in Day 22–23 calls it; a later wheelhouse scene would run { baristaAward: true } once the record
 * says it is due. The earliest possible day is Day 25 (drinks start on Day 23; three different days are needed).
 */
window.VOYAGE_CONTENT = {
  galley: {
    title: 'Pouring at Sea', kicker: 'Mess · coffee corner',
    intro: 'A compact coffee corner inside the counter’s guard rail: the drip coffee machine with its glass jug, a tin of tea bags, a carton of juice, and the cold tap. Even in a light swell, a full mug takes timing.',
    how: 'Pour when the needle is in the level band, as the ship steadies.',
    again: 'The coffee corner is ready.',
    pick: 'What are you pouring?',
    drinks: {
      coffee: { name: 'Coffee', from: 'From the glass jug on the warming plate.' },
      tea: { name: 'Tea', from: 'Hot water over a tea bag.' },
      juice: { name: 'Juice', from: 'From the long-life carton.' },
      water: { name: 'Water', from: 'From the cold tap.' }
    },
    gauge: { port: 'Rolling to port', level: 'Level', starboard: 'Rolling to starboard', label: 'Roll of the ship', stopped: 'stopped here' },
    pour: 'Pour', wait: 'Wait for the next roll', step: 'Step by step (no moving needle)',
    step_help: 'The needle moves only when you press “Wait for the next roll”.',
    another: 'Pour another', other: 'Choose another drink', back: 'Step back',
    results: { PERFECT: 'Perfect pour', ACCEPTABLE: 'Good enough', IMPERFECT: 'A bit spilled' },
    // [v0.9.2] The large mark on the result (PERFECT is a stamp; GOOD and SPILLED are pencilled). Not an achievement.
    marks: { PERFECT: 'PERFECT!', ACCEPTABLE: 'GOOD', IMPERFECT: 'SPILLED' },
    feedback: {
      coffee: {
        PERFECT: 'Right on the mark. Hot coffee to the brim, and not a drip on the tray.',
        ACCEPTABLE: 'A small roll catches the rim and leaves a few drops on the tray. Still a solid mug of coffee.',
        IMPERFECT: 'The deck tilts mid-pour and a splash goes into the drip tray. Half a mug, but drinkable.'
      },
      tea: {
        PERFECT: 'Timed between swells. The water covers the tea bag right to the top, and the counter stays dry.',
        ACCEPTABLE: 'The water sways near the top and wets the counter a little. A perfectly good cup of tea.',
        IMPERFECT: 'You mistime the roll: part of the pour misses the mug and runs into the sink. A weak half-cup.'
      },
      juice: {
        PERFECT: 'A clean, level pour as the hull steadies. Full to the line, and not a sticky spot on the counter.',
        ACCEPTABLE: 'A couple of drops land on the counter as she rolls. One wipe of the cloth.',
        IMPERFECT: 'A sudden roll nudges your elbow and a stripe of juice goes into the tray. You wipe the counter before stepping back.'
      },
      water: {
        PERFECT: 'You shut the tap just as the deck levels. A full mug, dead calm.',
        ACCEPTABLE: 'A light splash in the sink as she heels; the mug is still nearly full.',
        IMPERFECT: 'She rolls as you open the tap, and half the stream goes down the drain.'
      }
    },
    // Facilitator / test mode only (Decision trace). Never shown in Player Mode.
    trace: {
      h: 'Coffee corner · hidden achievement (facilitators only)',
      help: 'Players never see these counters, the rule or any progress. Counted: finished pours only (opening the corner counts nothing).',
      made: 'Drinks poured', perfect: 'PERFECT pours', days: 'Days with a PERFECT pour', unlocked: 'Steady-Hand Barista',
      locked: 'not unlocked', unlocked_on: 'unlocked on {day}', award: 'In-world award',
      award_none: 'not due', award_pending: 'due: prepared for a later wheelhouse scene (no such scene in this build)', award_done: 'shown',
      rule: 'Rule for this build: at least 5 PERFECT pours, on at least 3 different days. Drinks start on Day 23, so the earliest unlock is Day 25. It cannot unlock in this Day 22–23 build.',
      check_h: 'Rule check on an isolated test record (not this player’s)', th_case: 'Test case', th_result: 'Result',
      cases: { one: '1 PERFECT pour on Day 23', two_days: '5 PERFECT pours on Days 23 and 24', three_days: '5 PERFECT pours on Days 23, 24 and 25', repeat: 'The same, then 3 more PERFECT pours on Day 26' },
      res_locked: 'stays locked', res_unlocked: 'unlocks once (on {day})', res_once: 'still unlocked once (no second award)',
      preview_h: 'Prepared award (future content, not in any scene yet)'
    },
    future: {
      setup: 'Stepping into the wheelhouse, you spot a square of spare chart paper taped to the bulkhead. Marek is busy with a gauge nearby; Sam looks up from his notebook, trying not to grin.',
      lines: [
        { who: 'claire', text: 'Don’t look at me, Captain. I only witnessed it. Sam did the lettering; Marek found the tape.' },
        { who: 'sam', text: 'However much she rolls, you pour to the brim and leave the counter dry. We thought that deserved the bulkhead.' },
        { who: 'marek', text: 'Less wiping for the rest of us. Keep it up.' }
      ],
      certificate: 'M/S CORMORANT · WHEELHOUSE COMMENDATION\nSTEADY-HAND BARISTA\nAwarded to the Captain\nfor pouring to the mark in a rolling sea and leaving the mess counter dry.\nC. Lin · M. Kovač · S. Holloway',
      certificate_note: '(In the corner, Sam has sketched a tilted ship and a perfectly level mug.)',
      memory: { title: 'Steady-Hand Barista', text: 'A handwritten certificate the crew taped up in the wheelhouse, for pouring cleanly in a rolling sea. Sam drew a level mug in the corner.' }
    }
  }
};
