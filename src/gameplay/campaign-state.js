/* campaign-state.js */
/*
 * Northlight — Canonical Campaign State: the contract, a read-only view of Day 23, and the one-time handoff into Day 24.
 * Schema version 4 (Phase 4.2). Version 1 (Phase 1) put all four Day 23 tasks under `cores`, left Hold 2 resolution and
 * mandatory days open, and named the crate fields loosely; version 2 (Phase 1.1) applied the approved rules below;
 * version 3 adds `transition` (null in a Day 23 snapshot) and the one-time handoff into Day 24; version 4 adds the
 * transaction `ledger`, a scope of its own for each transaction type, and the Day 24 dispatch (section 9 below).
 * A version 3 state (a Save/Load V1 save) is brought to version 4 by migrate(), on a copy, when it is restored.
 * [docs/save-load-architecture.md §8.1–8.2, §10.10. The number 4 for this schema (and 5 for photography) is the
 *  renumbering that document proposes; if it is not approved, only VERSION and the migrator's target change.]
 *
 * AUTHORITY, AND THE HANDOFF (Phase 2)
 *   While Day 23 is played, the Day 23 state (chart.js `S.d23`, `Voyage.persistent`) is the authority and this file only
 *   reads it. When Day 23 is over and the player enters Day 24, the finished Day 23 is read ONCE into the Campaign State
 *   kept inside this file. From then on that state is the authority for cross-day gameplay; Day 23's own state stays as
 *   it was, as the historical source, and is never written back to (no two-way synchronisation).
 *     Activation guard   handoffToDay24() activates only if ALL hold: Day 23's final settlement is complete and agrees
 *                        with itself (see handoffBlockedBy: both settlement records present with a status for every
 *                        task, final status / cargo / results / commitments equal to the live Day 23 values, a cargo
 *                        state and commitments this adapter knows); a route is committed (D.route.id equal to
 *                        persistent.route_id: a hovered or selected route is neither); Day 23's ending has run
 *                        (D.ended); the game is in a Day 24 scene; and the resulting state validates. It
 *                        is called by this file when a Day 24 scene is entered (one log listener; no new navigation), and
 *                        refuses everywhere else: at 17:30, on the route board, on the end card, in the recap or Journal.
 *     Exactly once       After activation every further call returns the stored state unchanged: nothing is recomputed,
 *                        re-read from Day 23 or overwritten. A refused call stores nothing and can be retried.
 *     Storage            A private variable in this closure. Not in Voyage.persistent (the engine logs and reads that),
 *                        not in localStorage, not in the event log. A reload starts a new playthrough.
 *     Access             active() returns a deep copy of the whole state, hidden world included: for systems, tests and
 *                        facilitators. playerView() returns a copy without the hidden world, in which open Core work is
 *                        limited to what the crew has established. Changing a returned object changes nothing here.
 *   The handoff adds no rules: nobody is dispatched or locked, no Day 24 task exists, the legacy reassignment record and
 *   morale are carried as they stand, no incident is created, no evidence is filed.
 *
 * What it is NOT:
 *   - It is not a second, parallel source of truth. Authority is in one place at a time: Day 23's own state while Day 23
 *     is played, the state held here once it has been handed off (see above). Day 23's state is never written to from
 *     here. Nothing here writes to the game, to storage or to the log, and no game system reads this state yet.
 *   - It does not settle anything. `resolveMid` / `resolveEnd` are untouched; this only restates their results.
 *   - It has no UI, no Day 24/25 task rules of its own (the planning rules are VoyageTasks'), no mandatory queue.
 *     [4.2] It records a confirmed dispatch (section 9); it does not perform, settle or report the work.
 *
 * Incidents and Recovery (Phase 3B): the contract and PURE transitions only. Nothing in the game calls them yet.
 *   Record   shared.incidents[] = { id, actor, counterpart, storyId, day, actualMoraleLoss, status: PENDING | RECOVERED }
 *            and nothing else. Recovered records stay as history. Schema version unchanged (the array was already there).
 *   Rules    An Incident is a specific narrative event that happened: only a story id in the definitions handed in (the
 *            production registry INCIDENT_DEFS is EMPTY: no Day 23-25 Incident is approved yet) and only when the
 *            occurrence is confirmed. A task outcome, a reassignment or unfinished work is never one. At most one new
 *            Incident per game day; an actor with a Pending Incident takes no second penalty; the loss stored is what
 *            was actually deducted after clamping. Recovery: optional, from the day after, no deadline, once only,
 *            gives back at most that actual loss, never more than the upper bound allows, never a bonus.
 *   Purity   registerIncident / applyRecovery take a state and return a NEW state (or the reason for refusing, with an
 *            unchanged copy). They never touch the stored active state, Voyage.persistent, VoyageMorale, the HUD,
 *            storage or the log. Making the result the live state, and showing it, is Phase 3C.
 *   Numbers  Whole morale points only: integer bounds with min < max, an integer current value within them, an integer
 *            effect that is zero or negative, a non-negative integer actualMoraleLoss.
 *            [3C.1] An effect of 0 is a real Incident (an interpersonal problem that does not lower the crew's shared
 *            morale): one Pending record, morale unchanged, loss 0, recoverable from the next day, Recovery restores 0.
 *
 * Controlled mutation (Phase 3C.1). After the handoff the stored state is the authority for morale
 * (shared.morale.value) and for Incidents (shared.incidents). It changes only through a transaction:
 *   - a named transition (one of the pure reducers above) is run on a copy of the current state;
 *   - the result must be ok, must validate with the real morale bounds (meta.morale), and may differ from the current
 *     state only in shared.morale.value and shared.incidents;
 *   - only then does it replace the stored state; a refusal or a repeat leaves it byte-for-byte as it was.
 *   There is no way to hand in a state, a callback or definitions. The live commands are commitIncident(occurrence),
 *   which uses the production registry only (EMPTY, so it cannot register anything yet), and, from Phase 4.2,
 *   commitDispatch(opportunity, plan) (section 9). [Schema 4] Each type has its own scope (SCOPES in section 8) and
 *   appends one ledger entry; a log record also carries the ledger id as `txn`. There is NO live Recovery
 *   command: a completion would only be the caller's word until the task system exists.
 *   After a change (and after the handoff) the window event `voyage:campaign` is sent with { type, day, morale_changed }
 *   and nothing else; morale.js and hud.js redraw from it. A transaction is logged once as `campaign_transaction`
 *   { transaction, id, day, status, reason }: never a state, never the hidden world.
 *   isolatedController(state, opts) builds the same mechanism around a state of its own, for tests. It cannot reach
 *   the stored state, the log or the HUD.
 *   Bounds   The morale bounds are not part of the state: the caller passes them (ctx.bounds = { min, max }, in the
 *            game: meta.morale). Without them nothing is computed.
 *   People   Date eligibility comes from the record and the day alone (recoveryEligibility). Whether somebody is free
 *            is NOT known here: recoveryPersonnel() only evaluates an assignment context supplied by the future task
 *            system, and applyRecovery() needs that system's confirmed completion.
 *
 * API (window.VoyageCampaign), all pure functions except `snapshotNow`:
 *   create(defs)              empty Campaign State from the game's definitions (crew, tasks, deadline day)
 *   fromDay23(src)            normalized snapshot from the Day 23 state objects passed in; never mutates them
 *   validate(state)           { ok, errors[] }: structural and consistency checks
 *   remainingStages(state)    { taskId: [stage ids still to do] } for Core Tasks; reads only
 *   serialize(state)          JSON-safe deep copy with stable key order (for future persistence; nothing is stored here)
 *   snapshotNow()             convenience: collects the live inputs (window.VoyageDays, Voyage) and calls fromDay23
 *   handoffToDay24(src?)      the one-time Day 23 → Day 24 handoff: { ok, activated, reason, state }. See above.
 *   isActive() / active() / playerView() / openCores() / handoffStatus()   controlled reads of the stored state (copies)
 *   playerViewOf(state)       the same player-facing projection for a state passed in (pure)
 *   registerIncident(state, occurrence, ctx)   -> { ok, changed, reason, errors, state, incident, morale }
 *   recoveryEligibility(state, incidentId?)    -> per Incident: status, eligible_by_date, reason; personnel NOT_CHECKED
 *   recoveryPersonnel(state, incidentId, assignmentContext)   -> who of the people involved the given context leaves free
 *   applyRecovery(state, completion, ctx)      -> { ok, changed, reason, errors, state, incident, morale, restored }
 *   coreDefinition(def)       a Core definition with its lifecycle dates (mandatory day = first available day + 2).
 *                             Builds a definition only; it does not register a Core with create() or validate() (see CORE_DEFS).
 *
 * APPROVED RULES (Phase 1.1)
 *   Classification   HOLD2 → Core C23-H2, SEA_CHEST → Core C23-SC (three-day Cores). MF_RADIO and WX_LOG are Daily Tasks:
 *                    final on their day, never carried forward. A Daily Task may create a commitment; the commitment is
 *                    a separate record and does not keep the task open.
 *   Lifecycle        mandatory_day = first_available_day + 2 (the first day counts as day 1). C23-H2 and C23-SC: Day 25.
 *                    A resolved Core does not enter mandatory processing. An unresolved one carries only its remaining stages.
 *   C23-H2           Hold 2 has a loose support in the approved design (content slackChance 1.0). The Core is resolved once
 *                    Marek has secured the support with tools; nothing else is required (no crate or instrument check, no
 *                    claim about future cargo safety). By reported cargo state: UNCHANGED, HAND_TIGHTENED,
 *                    HAND_TIGHTENED_LASHED → not resolved; FITTINGS_RESECURED, RESECURED → resolved. The board's status
 *                    word and Marek merely being assigned decide nothing: only the reported physical result does.
 *   C23-SC           Filter cleaned and refitted, then cooling flow checked. Resolved only when both are done. At 14:00 the
 *                    work is under way (not final); an interruption keeps stage 1 and leaves stage 2 to do.
 *   Deadline         Day 28, 07:30 ST (ship's time; never converted).
 *   Resources        none modelled: `voyage.resources` stays {}.
 *
 * Rules the adapter keeps:
 *   1. World and knowledge are separate. `world.hidden` is copied from the day's hidden state and from nowhere else.
 *      Everything under `knowledge`, `cores` and `daily` is derived from what the crew reported (the cargo state the
 *      settlement wrote, evidence ids, assignments, the 14:10 decision), never from `hidden`.
 *   2. Jonas's knocking report is not evidence about Hold 2. Its source is carried as UNKNOWN in every variant.
 *   3. Nothing says the cargo is safe, and an open structural risk is not turned into damage.
 *   4. Attribution: `participants` are the people on the task; `performers` only those the record or an approved rule
 *      names for that operation (tool work: Marek). What no record attributes goes under `unattributed`.
 *
 * LEGACY COMPATIBILITY (to clean up in a later migration)
 *   The prototype still has a facilitator-only world in which an inspection finds nothing loose; it reports the cargo
 *   states CHECKED and CHECKED_FITTINGS. Those are not outcomes of the approved game. They are passed through as they
 *   were reported (no looseness, no repair is made up), marked `compatibility: 'LEGACY_NO_LOOSENESS_REPORTED'`, given
 *   `resolved: null` and `lifecycle: 'LEGACY_EXCLUDED'`, and listed under `gaps`. They must not enter the Day 24 Core
 *   lifecycle. The marker is derived from the reported cargo state, not from the hidden world.
 *
 * NOTES FOR LATER PHASES
 *   - Afternoon work record: when Marek is moved at 14:10 and secures the support, the game reports it at 17:30 only as a
 *     result line; no record is filed, and the 13:50 card (rightly) still says the fitting needs tools. The adapter takes
 *     the 17:30 result and marks the stage `record: 'NOT_FILED'`. A separately filed follow-up record is the approved
 *     direction; it is not implemented here.
 *   - Morale (Phase 3A, done): the two automatic Day 23 deductions (D23_MAREK_INTERRUPTED, D23_MAREK_EXTRA_WORK) are
 *     retired; a reassignment or late assignment changes no morale and makes no incident. This module only mirrors the
 *     game's morale value and applied events; it applies none itself. Incidents and recovery are Phase 3B/3C.
 */
(function () {
  'use strict';
  const SCHEMA = 'northlight.campaign', VERSION = 6, MIGRATES_FROM = [3, 4, 5];   // [Schema 5 = shared photography, approved 2026-11-29; 6 = route-owned day work, inner route V1.4]
  /* ── Shared photography (Schema 5; rules: claude/northlight-shared-photography-spec.md §1–2) ─────────────────────
     One ship-wide instant camera and ONE inventory: 10 sheets from Day 23, never replenished, kept in
     shared.photography = { initial, remaining, photos: [{ id, day, route, sheet }] }. A photograph exists only through
     the PHOTO transaction (ledger `photo:<opportunity id>`): one opportunity, one photograph, one sheet, once a voyage.
     Opportunities are content (`photos`: { <id>: { day, route } }), owned by their route; the rules are here.
     Photography uses no assignment, completes nothing and never touches morale, tasks or the reassignment. */
  const FILM_SHEETS = 10, PHOTO_FIRST_DAY = 23;
  const newPhotography = () => ({ initial: FILM_SHEETS, remaining: FILM_SHEETS, photos: [] });
  /* Day 23 (before the handoff) has the same ONE inventory, kept where Day 23 keeps what it owns across scenes:
     `Voyage.persistent.photography` (as Crew Morale is in `persistent.crew_morale` until the handoff). It is written
     only by a capture; absent = no photograph yet, ten sheets. The handoff copies it ONCE into the Campaign State
     (fromDay23) and never starts a new supply; from then on persistent is not read or written for photography. */
  const day23PhotographyOk = p => !!p && typeof p === 'object' && !Array.isArray(p) && p.initial === FILM_SHEETS && Array.isArray(p.photos) && p.remaining === FILM_SHEETS - p.photos.length && p.remaining >= 0
    && new Set(p.photos.map(x => x && x.id)).size === p.photos.length
    && p.photos.every((x, i) => !!x && typeof x === 'object' && /^[a-z][a-z0-9_]*$/.test(String(x.id)) && x.day === PHOTO_FIRST_DAY && x.route == null && x.sheet === i + 1);
  // what Day 23 holds: a copy; a fresh inventory when nothing was captured; null when the record is unreadable
  const day23Photography = P => { const p = P ? P.photography : undefined; return p === undefined ? newPhotography() : day23PhotographyOk(p) ? JSON.parse(JSON.stringify(p)) : null; };
  const clone = o => (o == null ? o : JSON.parse(JSON.stringify(o)));
  const DEADLINE = { day: 28, time: '07:30', time_basis: 'ST' };   // content/meta.js ui.tl_due "Day 28, 07:30 ST"; meta.voyage.deadlineDay 28
  const mandatoryDay = first => (first == null ? null : first + 2);

  /* ── Core definitions: identity, stages and lifecycle dates ──
     `optional` stages may be done but are never owed: they start NOT_REQUIRED and are not counted in `remaining`.
     For C23-H2 the inspection and the tool securing are required (the support is loose in the approved game);
     Sam's temporary securing is optional and is not a precondition of Marek's tool work.
     coreDefinition() only builds a definition. It does not register a Core: create() and validate() know the two
     Day 23 Cores in CORE_DEFS and nothing else. Registering Cores of later days (O24-ETA, O25-RECV) belongs to the
     general Task Lifecycle engine and is not implemented here. [Schema 6] A Core with a `route` is that route's own,
     opened by its day (section 12), never part of Day 23. */
  function coreDefinition(d) {
    return { core_id: d.core_id, task_id: d.task_id || null, first_available_day: d.first_available_day, mandatory_day: mandatoryDay(d.first_available_day), stages: (d.stages || []).slice(), optional: (d.optional || []).slice() };
  }
  const CORE_DEFS = {
    HOLD2: coreDefinition({ core_id: 'C23-H2', task_id: 'HOLD2', first_available_day: 23, stages: ['INSPECT_SUPPORTS', 'TEMPORARY_SECURE', 'TOOL_SECURE'], optional: ['TEMPORARY_SECURE'] }),
    SEA_CHEST: coreDefinition({ core_id: 'C23-SC', task_id: 'SEA_CHEST', first_available_day: 23, stages: ['CLEAN_FILTER', 'CHECK_COOLING_FLOW'] }),
    // [Schema 6] Sherrard Sound's own Cores (section 12): opened by its days, never on another route
    DECK_TIDY: Object.assign(coreDefinition({ core_id: 'C24-DT', task_id: 'DECK_TIDY', first_available_day: 24, stages: ['FORE_SCOPE', 'SIDE_SCOPE'] }), { route: 'SHERRARD_SOUND' }),
    FRESHWATER_PLAN: Object.assign(coreDefinition({ core_id: 'C25-FW', task_id: 'FRESHWATER_PLAN', first_available_day: 25, stages: ['GATHER_AND_VERIFY', 'CONFIRM_PLAN'] }), { route: 'SHERRARD_SOUND' })
  };
  const DAILY_TASKS = ['MF_RADIO', 'WX_LOG'];
  const TOOL_SPECIALIST = 'MAREK';

  /* What each reported Hold 2 cargo state says was observed and done. Read from the records the crew file
     (content/day23.js notes EV_HOLD2_*), one row per value `resolveMid` / `resolveEnd` can write to D.cargo.
     temp / tool: 'DONE' | 'NOT_DONE' | 'NOT_REQUIRED'. legacy rows: see LEGACY COMPATIBILITY above. */
  const HOLD2_BY_CARGO = {
    UNCHANGED:             { inspected: false, looseness_observed: null,  temp: 'NOT_REQUIRED', tool: 'NOT_DONE', temporary_securing: 'NONE', resolved: false, basis: 'NOT_INSPECTED' },
    HAND_TIGHTENED:        { inspected: true,  looseness_observed: true,  temp: 'DONE', tool: 'NOT_DONE', temporary_securing: 'HAND_TIGHTENED', resolved: false, basis: 'TEMPORARY_SECURING_ONLY' },
    HAND_TIGHTENED_LASHED: { inspected: true,  looseness_observed: true,  temp: 'DONE', tool: 'NOT_DONE', temporary_securing: 'HAND_TIGHTENED_AND_LASHED', resolved: false, basis: 'TEMPORARY_SECURING_ONLY' },
    FITTINGS_RESECURED:    { inspected: true,  looseness_observed: true,  temp: 'NOT_REQUIRED', tool: 'DONE', temporary_securing: 'NONE', resolved: true, basis: 'TOOL_SECURED' },
    RESECURED:             { inspected: true,  looseness_observed: true,  temp: 'NOT_REQUIRED', tool: 'DONE', temporary_securing: 'NONE', resolved: true, basis: 'TOOL_SECURED' },
    CHECKED:               { inspected: true,  looseness_observed: false, temp: 'NOT_REQUIRED', tool: 'NOT_REQUIRED', temporary_securing: 'NONE', resolved: null, basis: 'LEGACY_NO_LOOSENESS_REPORTED', legacy: true },
    CHECKED_FITTINGS:      { inspected: true,  looseness_observed: false, temp: 'NOT_REQUIRED', tool: 'NOT_REQUIRED', temporary_securing: 'NONE', resolved: null, basis: 'LEGACY_NO_LOOSENESS_REPORTED', legacy: true }
  };
  // What the filed records say about the crates. Looking at them from outside is not opening them.
  //   exterior: the record mentions the crates' outside condition ("Instrument crates dry")
  //   damage:   false where the record says "no visible damage"; null where it does not say
  //   interior: false where the record says the crates were not opened; null where it does not say
  const CRATES_BY_EVIDENCE = {
    EV_HOLD2_FOUND: { exterior: true, damage: false, interior: null }, EV_HOLD2_FOUND_CAPT: { exterior: true, damage: false, interior: null },
    EV_HOLD2_TEAM: { exterior: true, damage: false, interior: null }, EV_HOLD2_MAREK: { exterior: false, damage: null, interior: false },
    EV_HOLD2_OK: { exterior: true, damage: null, interior: null }, EV_HOLD2_OK_CAPT: { exterior: true, damage: null, interior: null },
    EV_HOLD2_OK_TEAM: { exterior: true, damage: null, interior: null }, EV_HOLD2_OK_MAREK: { exterior: false, damage: null, interior: false }
  };
  // Commitments the content states in words (content/day23.js text.commit_radio: "Day 24, 06:30 ST: scheduled radio
  // check-in with F/V Northern Star."). Restated as data; a test checks the two stay in step.
  const COMMITMENTS = { commit_radio: { day: 24, time: '06:30', time_basis: 'ST', kind: 'RADIO_CHECK_IN', with: 'F/V Northern Star', text_key: 'commit_radio', source_task: 'MF_RADIO' } };
  /* [12-01, design amendment] LEGACY RECORD, NOT A RULE. Until 12-01 there was one reassignment across Days 23–24 and
     `shared.reassignment` was its counter. A reassignment is now the answer to an approved event (Day 23 14:10 in
     chart.js, Day 24 noon 1B here), each committed once, none limiting another. The object keeps its stored shape
     (Schema 5 is unchanged, older saves stay valid) and holds what Day 23 recorded; a state saved by an older build
     may also hold a Day 24 use. Nothing reads it to decide anything, and nothing writes it after the handoff. */
  const REASSIGNMENT = { allowance: 1, first_day: 23, last_day: 24 };
  // [V3.3 contract §1] The floor-position reference Sam chalks for crate H2-01 on Day 23. A reference, not a measurement:
  // the 6 mm of the Day 23 record is the rack 3 support's movement and has nothing to do with this line.
  const H2_REFERENCE = { evidence: 'EV_D23_H2_CRATE_REFERENCE', marked_by: 'SAM', marked_day: 23, object: 'H2-01', kind: 'CRATE_FLOOR_POSITION' };
  const SAM_H2_RECORDS = ['EV_HOLD2_FOUND', 'EV_HOLD2_FOUND_CAPT', 'EV_HOLD2_TEAM', 'EV_HOLD2_OK', 'EV_HOLD2_OK_CAPT', 'EV_HOLD2_OK_TEAM'];
  const newStage = (id, optional) => ({ id, state: optional ? 'NOT_REQUIRED' : 'NOT_DONE', participants: [], performers: [], unattributed: [], evidence: [] });

  /* ── 1 · create ───────────────────────────────────────────────────────────────────────────────────── */
  // defs: { crew: [{ id, assignable }], tasks: [{ id, roles, cap, needsOneOf }], deadlineDay, day }
  function create(defs) {
    defs = defs || {};
    const tasks = defs.tasks || [], req = t => ({ capacity: t.cap || 1, qualified: clone(t.roles || {}), needs_one_of: clone(t.needsOneOf || null) });
    return {
      schema: SCHEMA, version: VERSION,
      source: { from: 'none', phase: 'NOT_STARTED' },
      transition: null,
      voyage: { day: defs.day == null ? null : defs.day, route: { committed: false, id: null },
        deadline: { day: defs.deadlineDay == null ? DEADLINE.day : defs.deadlineDay, time: DEADLINE.time, time_basis: DEADLINE.time_basis }, resources: {} },
      cores: Object.fromEntries(tasks.filter(t => CORE_DEFS[t.id]).map(t => { const d = CORE_DEFS[t.id]; return [t.id, {
        id: t.id, core_id: d.core_id, kind: 'CORE', first_available_day: d.first_available_day, mandatory_day: d.mandatory_day,
        requirements: req(t), assignment_status: 'PENDING', day_outcome_final: false,
        stages: d.stages.map(id => newStage(id, d.optional.includes(id))), remaining: d.stages.filter(id => !d.optional.includes(id)),
        resolved: false, resolution_basis: 'NOT_STARTED', lifecycle: 'OPEN', compatibility: null, observed: []
      }]; })),
      daily: Object.fromEntries(tasks.filter(t => DAILY_TASKS.includes(t.id)).map(t => [t.id, {
        id: t.id, kind: 'DAILY', day: defs.day == null ? null : defs.day, requirements: req(t),
        assignment_status: 'PENDING', outcome: 'NOT_DONE', final: false, carries_forward: false, participants: [], evidence: [], observed: []
      }])),
      crew: Object.fromEntries((defs.crew || []).map(c => [c.id, { id: c.id, assignable: !!c.assignable, days: {} }])),
      world: { hidden: {} },
      knowledge: { hold2: { inspected: false, looseness_observed: null, temporary_securing: 'NONE', tool_secured: null, crate_exterior_checked: null, visible_damage_observed: null, instrument_interior_checked: null, cargo_state: 'UNCHANGED' },
        knocking: { reported: false, source: 'UNKNOWN' }, evidence: [], unobserved: [] },
      commitments: [],
      shared: { reassignment: Object.assign({ used: false, used_on_day: null }, REASSIGNMENT), morale: { value: null, events_applied: [] }, incidents: [], photography: newPhotography() },
      gaps: [],
      ledger: [],     // [Schema 4] one entry per applied transaction, append-only (section 9)
      ops: {},        // [Schema 4] operational / day tasks approved for Day 24 onward (section 10)
      daylog: {},     // [Schema 4] per day from Day 24: entry snapshot, confirmed dispatch, settled results (section 10)
      route_state: {} // [Schema 6] the committed route's own record, keyed by route id (section 11); empty until its first transaction
    };
  }

  /* ── 2 · Day 23 → snapshot ────────────────────────────────────────────────────────────────────────── */
  // src: { day: <S.d23>, def: <content days.d23>, persistent: <Voyage.persistent>, meta: <content.meta> }
  // Reads only. The same inputs always give the same snapshot (no clock, no randomness).
  function fromDay23(src) {
    const D = src.day, X = src.def, P = src.persistent || {}, meta = src.meta || {};
    const st = create({ crew: X.crew, tasks: X.tasks, deadlineDay: (meta.voyage || {}).deadlineDay, day: 23 });
    const phase = D.route ? 'ROUTE_COMMITTED' : D.end ? 'END_17_30' : D.mid ? 'MID_14_00' : D.committed ? 'WORK_STARTED' : 'PLANNING';
    st.source = { from: 'day23', phase };
    st.voyage.route = { committed: !!(D.route && D.route.id), id: (D.route && D.route.id) || null };

    const ev = D.evidence || [], hasEv = id => ev.some(e => e.id === id);
    const planned = (D.plan && D.plan.snapshot && D.plan.snapshot.assignments) || null;   // confirmed at 09:00
    const assign = D.assign || {}, rev = D.revisionDecision || null, fx = (rev && rev.crew_changes) || [];
    const reported = !!D.mid, final = !!D.end;   // results exist once the 14:00 resolution has run; the day's outcome is final at 17:30
    // (Sam's chalk reference is a record of its own under knowledge.hold2.reference: it is not the evidence of a stage.)
    const evOf = task => ev.filter(e => e.origin === task && e.id !== H2_REFERENCE.evidence).map(e => e.id);
    const who = task => (assign[task] || []).slice();
    const morning = task => ((planned && planned[task]) || who(task)).slice();           // the crew that did the morning's work

    /* knowledge: what the crew established. From D.cargo (written by the settlement from the work actually done) and
       from the records filed, never from D.hidden. */
    // A reported cargo state this table does not know is not guessed at: the snapshot says so under `gaps`, and the
    // handoff refuses it (handoffBlockedBy). The observations then stay at "nothing established".
    if (reported && !HOLD2_BY_CARGO[D.cargo]) st.gaps.push('UNKNOWN_CARGO_STATE');
    const cargo = reported && HOLD2_BY_CARGO[D.cargo] ? D.cargo : 'UNCHANGED', row = HOLD2_BY_CARGO[cargo];
    const midCargo = reported && D.mid.cargo && HOLD2_BY_CARGO[D.mid.cargo] ? D.mid.cargo : null, midRow = midCargo ? HOLD2_BY_CARGO[midCargo] : null;
    const afternoon = !!(midRow && midCargo !== cargo && row.tool === 'DONE');             // temporary work at 14:00, tool work reported at 17:30
    const crates = evOf('HOLD2').map(id => CRATES_BY_EVIDENCE[id]).filter(Boolean);
    const any = (k, v) => crates.some(c => c[k] === v);
    const h2 = {
      inspected: row.inspected, looseness_observed: row.looseness_observed,
      temporary_securing: afternoon ? midRow.temporary_securing : row.temporary_securing,
      tool_secured: !row.inspected ? null : row.legacy ? null : row.tool === 'DONE',
      crate_exterior_checked: !row.inspected ? null : any('exterior', true),
      visible_damage_observed: any('damage', false) ? false : null,
      instrument_interior_checked: any('interior', false) && !any('exterior', true) ? false : null,
      cargo_state: cargo
    };
    /* [V3.3 contract §1] Sam's chalk reference for crate H2-01. It exists only when the Day 23 game filed the record
       (chart.js `h2Reference`, after his inspection) AND the morning's Hold 2 team shows Sam as an inspector. It is never
       derived from "inspected" alone, so a save from before the bridge has none and gets none. */
    const samRecord = SAM_H2_RECORDS.find(hasEv) || null;
    if (reported && row.inspected && hasEv(H2_REFERENCE.evidence) && samRecord && morning('HOLD2').includes('SAM'))
      h2.reference = Object.assign({ source_evidence: samRecord }, H2_REFERENCE);
    if (afternoon) h2.history = [{ at: '14:00', cargo_state: midCargo }, { at: '17:30', cargo_state: cargo }];
    st.knowledge.hold2 = h2;
    st.knowledge.knocking = { reported: hasEv('EV_NIGHT_LOG') || (D.briefingTopics || []).includes('knock'), source: 'UNKNOWN' };
    st.knowledge.evidence = ev.map(e => ({ id: e.id, type: e.type, origin: e.origin || null, phase: e.phase || null, place: e.place || null, t: e.t == null ? null : e.t }));
    st.knowledge.unobserved = (h2.inspected ? [] : ['HOLD2_SUPPORTS']).concat(['HOLD2_INSTRUMENT_INTERIOR', 'KNOCKING_SOURCE']);

    /* cores */
    const stage = (c, sid) => c.stages.find(s => s.id === sid);
    const set = (c, sid, state, o) => Object.assign(stage(c, sid), { state, evidence: state === 'DONE' ? evOf(c.id) : [] }, o || {});

    // C23-H2
    const H = st.cores.HOLD2; H.assignment_status = D.status.HOLD2 || 'PENDING'; H.day_outcome_final = final;
    const m = morning('HOLD2');
    // Inspection: Sam where he is on the task (he leads); otherwise Marek. With both, the record is theirs jointly. The Captain assists.
    const inspectors = m.includes('SAM') && m.includes(TOOL_SPECIALIST) ? ['SAM', TOOL_SPECIALIST] : m.includes('SAM') ? ['SAM'] : m.includes(TOOL_SPECIALIST) ? [TOOL_SPECIALIST] : [];
    if (row.inspected) {
      set(H, 'INSPECT_SUPPORTS', 'DONE', { participants: m, performers: inspectors });
      const temp = afternoon ? midRow : row;
      if (temp.temp === 'DONE') set(H, 'TEMPORARY_SECURE', 'DONE', { participants: m, performers: m.includes('SAM') ? ['SAM'] : [], detail: temp.temporary_securing,
        unattributed: temp.temporary_securing === 'HAND_TIGHTENED_AND_LASHED' ? ['LASHING'] : [] });
      else set(H, 'TEMPORARY_SECURE', 'NOT_REQUIRED');
      if (row.tool === 'DONE') { set(H, 'TOOL_SECURE', 'DONE', { participants: who('HOLD2'), performers: who('HOLD2').includes(TOOL_SPECIALIST) ? [TOOL_SPECIALIST] : [] });
        if (afternoon) Object.assign(stage(H, 'TOOL_SECURE'), { evidence: [], reported_at: '17:30', record: 'NOT_FILED' }); }
      else set(H, 'TOOL_SECURE', row.tool);
      H.observed.push(row.looseness_observed ? 'LOOSENESS_OBSERVED' : 'NO_LOOSENESS_OBSERVED');
    } else set(H, 'TEMPORARY_SECURE', 'NOT_REQUIRED');
    H.resolved = row.resolved; H.resolution_basis = row.basis;
    if (row.legacy) { H.compatibility = 'LEGACY_NO_LOOSENESS_REPORTED'; H.lifecycle = 'LEGACY_EXCLUDED'; st.gaps.push('LEGACY_NO_LOOSENESS_OUTCOME'); }
    else H.lifecycle = row.resolved ? 'RESOLVED' : 'OPEN';
    if (afternoon) st.gaps.push('AFTERNOON_WORK_RECORD_NOT_FILED');

    // C23-SC: two stages, each reported as what physically happened
    const C = st.cores.SEA_CHEST, sc = D.status.SEA_CHEST || 'PENDING'; C.assignment_status = sc; C.day_outcome_final = final;
    const s1 = reported && sc !== 'PENDING', s2 = sc === 'COMPLETED', scCrew = morning('SEA_CHEST');
    const scBy = { participants: scCrew, performers: scCrew.filter(c => c === TOOL_SPECIALIST) };
    set(C, 'CLEAN_FILTER', s1 ? 'DONE' : 'NOT_DONE', s1 ? scBy : {});
    set(C, 'CHECK_COOLING_FLOW', s2 ? 'DONE' : 'NOT_DONE', s2 ? scBy : {});
    if (sc === 'INTERRUPTED') C.observed.push('INTERRUPTED_AFTER_STAGE_1');
    C.resolved = s1 && s2;
    C.resolution_basis = s1 && s2 ? 'BOTH_STAGES_DONE' : !reported ? 'NOT_STARTED' : !final && s1 ? 'WORK_UNDER_WAY' : s1 ? 'COOLING_FLOW_NOT_CHECKED' : 'NO_WORK_DONE';
    C.lifecycle = C.resolved ? 'RESOLVED' : 'OPEN';
    Object.values(st.cores).forEach(c => { c.remaining = c.stages.filter(s => s.state === 'NOT_DONE').map(s => s.id); });

    /* daily tasks: their outcome is the day's; nothing is carried forward */
    DAILY_TASKS.forEach(id => {
      const d = st.daily[id]; if (!d) return;
      const done = reported && D.status[id] === 'COMPLETED';
      Object.assign(d, { assignment_status: D.status[id] || 'PENDING', outcome: done ? 'DONE' : 'NOT_DONE', final, participants: done ? morning(id) : [], evidence: done ? evOf(id) : [] });
    });
    if (st.daily.MF_RADIO) {
      if (hasEv('EV_RADIO_CLAIRE') || hasEv('EV_RADIO_CAPTAIN')) st.daily.MF_RADIO.observed.push('REACHED_NORTHERN_STAR');
      if (hasEv('EV_RADIO_SAM')) st.daily.MF_RADIO.observed.push('REACHED_COAST_STATION');
    }

    /* crew: one primary assignment a day; what was confirmed at 09:00, what stands now, what was interrupted */
    const tasksAll = Object.keys(st.cores).concat(Object.keys(st.daily)), reqOf = t => (st.cores[t] || st.daily[t]).requirements;
    Object.values(st.crew).forEach(c => {
      const planTask = planned ? Object.keys(planned).find(t => (planned[t] || []).includes(c.id)) || null : null;
      const nowTask = tasksAll.find(t => (assign[t] || []).includes(c.id)) || null;
      const change = fx.find(e => e.crew === c.id) || null;
      c.days['23'] = {
        primary_used: (D.dispatched || []).includes(c.id),
        confirmed_task: planTask, current_task: D.committed ? nowTask : null, draft_task: D.committed ? null : nowTask,
        interrupted_from: change && change.from ? change.from : null,
        late_assignment: !!(change && !change.from && change.to),
        qualified_for: tasksAll.filter(t => reqOf(t).qualified[c.id])
      };
    });

    /* world: the hidden physical state, copied as it is and used for nothing above */
    st.world.hidden = clone(D.hidden || {});

    /* commitments: separate records; a future appointment is PENDING until its day */
    st.commitments = (D.commitments || []).map(id => { const k = COMMITMENTS[id] || {};
      return { id, kind: k.kind || 'UNKNOWN', day: k.day == null ? null : k.day, time: k.time || null, time_basis: k.time_basis || null, with: k.with || null, text_key: k.text_key || null,
        source: { task: k.source_task || null, day: 23, by: k.source_task ? (morning(k.source_task)[0] || null) : null }, status: 'PENDING' }; });

    /* shared across days: read as they are */
    st.shared.reassignment.used = !!P.reassignment_used;
    st.shared.reassignment.used_on_day = P.reassignment_used ? 23 : null;
    // which decision used it (the 14:10 revision): day and event stay attached to the flag across days
    st.shared.reassignment.used_source = P.reassignment_used && rev && rev.reassignment_quota_used ? { day: 23, at: '14:10', event: 'revision_decision', kind: rev.kind || null, moved: rev.moved || null, from: rev.from || null, to: rev.to || null, displaced: rev.displaced || null } : null;
    st.shared.morale = { value: P.crew_morale == null ? null : P.crew_morale, events_applied: (P.morale_events || []).slice() };
    // [Schema 5] Day 23's photographs and the sheets they used come over as they are. An unreadable record is not
    // replaced by a full pack: the gap is named and the handoff refuses it (handoffCheck).
    { const ph = day23Photography(P); if (ph) st.shared.photography = ph; else st.gaps.push('DAY23_PHOTOGRAPHY_UNREADABLE'); }
    return st;
  }

  /* ── 3 · validate ─────────────────────────────────────────────────────────────────────────────────── */
  const STAGE_STATES = ['DONE', 'NOT_DONE', 'NOT_REQUIRED'];
  // opts.bounds = { min, max } (optional): also checks morale and Incident losses against the morale bounds.
  function validate(st, opts) {
    const e = [], bad = m => e.push(m);
    if (!st || typeof st !== 'object') return { ok: false, errors: ['not an object'] };
    if (st.schema !== SCHEMA) bad('schema');
    if (st.version !== VERSION) bad('version');
    ['source', 'voyage', 'cores', 'daily', 'crew', 'world', 'knowledge', 'commitments', 'shared', 'gaps', 'ledger', 'ops', 'daylog', 'route_state'].forEach(k => { if (st[k] == null) bad('missing ' + k); });
    if (!('transition' in st)) bad('missing transition');
    if (e.length) return { ok: false, errors: e };
    try { if (JSON.stringify(JSON.parse(JSON.stringify(st))) !== JSON.stringify(st)) bad('not JSON-stable'); } catch (x) { bad('not serializable'); }
    const tr = st.transition;
    if (tr) {
      // [Schema 4] the handoff record stays; later days are entered by `advance:<day>` transactions (section 10)
      if (tr.to_day !== tr.from_day + 1 || !Number.isInteger(st.voyage.day) || st.voyage.day < tr.to_day) bad('transition: the active day must be the day entered, or a later one');
      if (st.voyage.day !== tr.to_day + (Array.isArray(st.ledger) ? st.ledger : []).filter(x => isObj(x) && x.type === 'DAY_ADVANCE').length) bad('transition: every day after the handoff is entered by one recorded advance');
      if (!st.voyage.route.committed || !st.voyage.route.id) bad('transition: no committed route');
      Object.values(st.crew).forEach(c => { if (!c.days[String(tr.to_day)] || !c.days[String(tr.from_day)] || !c.days[String(st.voyage.day)]) bad(c.id + ': a handed-off state keeps the old day and has the new one'); });
      Object.values(st.daily).forEach(d => { if (d.day <= tr.from_day && (!d.final || !d.closed)) bad(d.id + ': a Daily Task of a finished day must be final and closed'); });
      Object.values(st.cores).forEach(c => { if (c.first_available_day <= tr.from_day && !c.day_outcome_final) bad(c.id + ': handed off before the day’s outcome was final'); });
    }
    const dl = st.voyage.deadline || {};
    if (dl.day !== DEADLINE.day || dl.time !== DEADLINE.time || dl.time_basis !== DEADLINE.time_basis) bad('deadline must be Day 28, 07:30 ST');
    if (!st.voyage.resources || Array.isArray(st.voyage.resources) || Object.keys(st.voyage.resources).length) bad('voyage.resources must stay empty');
    Object.keys(st.cores).forEach(id => {
      const c = st.cores[id], def = CORE_DEFS[id];
      if (!def) return bad(DAILY_TASKS.includes(id) ? id + ' is a Daily Task, not a Core' : 'unknown core ' + id);
      if (c.id !== id || c.core_id !== def.core_id || c.kind !== 'CORE') bad(id + ': identity');
      if (def.route && (def.route !== routeOf(st) || c.route !== def.route || !Number.isInteger(st.voyage.day) || st.voyage.day < def.first_available_day)) bad(id + ': a route Core outside its route or before its day');
      if (c.mandatory_day !== mandatoryDay(c.first_available_day)) bad(id + ': mandatory day must be first available day + 2');
      if (c.stages.map(s => s.id).join() !== def.stages.join()) bad(id + ': stages');
      c.stages.forEach(s => {
        if (!STAGE_STATES.includes(s.state)) bad(id + '.' + s.id + ': state');
        if (s.state !== 'DONE' && (s.performers.length || s.participants.length)) bad(id + '.' + s.id + ': credited but not done');
        if (s.performers.some(p => !s.participants.includes(p))) bad(id + '.' + s.id + ': performer who was not on the task');
      });
      if (c.remaining.join() !== c.stages.filter(s => s.state === 'NOT_DONE').map(s => s.id).join()) bad(id + ': remaining out of step with stages');
      const legacy = c.compatibility != null;
      if (legacy ? c.resolved !== null || c.lifecycle !== 'LEGACY_EXCLUDED' : typeof c.resolved !== 'boolean') bad(id + ': resolved must be true or false (null only for a legacy outcome)');
      if (c.resolved === true && (c.remaining.length || c.lifecycle !== 'RESOLVED')) bad(id + ': resolved with work remaining');
      if (c.resolved === false && (!c.remaining.length || c.lifecycle !== 'OPEN')) bad(id + ': unresolved without remaining work');
      if (!c.resolution_basis) bad(id + ': resolution_basis');
    });
    const H = st.cores.HOLD2;
    if (H) {
      const tool = H.stages.find(s => s.id === 'TOOL_SECURE') || {};
      if (H.resolved === true && (tool.state !== 'DONE' || !tool.performers.includes(TOOL_SPECIALIST))) bad('HOLD2: resolved without Marek’s tool securing');
      if (tool.state === 'DONE' && tool.performers.some(p => p !== TOOL_SPECIALIST)) bad('HOLD2: tool securing credited to someone other than Marek');
      if (tool.state === 'DONE' && H.resolved !== true) bad('HOLD2: tool securing done but not resolved');
    }
    Object.keys(st.daily).forEach(id => { const d = st.daily[id];
      if (!(DAILY_TASKS.includes(id) || hasOwn(ROUTE_DAILY, id)) || d.kind !== 'DAILY') bad(id + ': not a Daily Task');
      if (hasOwn(ROUTE_DAILY, id) && (ROUTE_DAILY[id].route !== routeOf(st) || d.day !== ROUTE_DAILY[id].day || d.route !== ROUTE_DAILY[id].route)) bad(id + ': a route Daily Task outside its route or day');
      if (hasOwn(ROUTE_DAILY, id) && (d.outcome === 'DONE') !== (d.evidence.length === 1 && (st.knowledge.evidence || []).some(x => x.id === d.evidence[0]))) bad(id + ': done exactly with its filed record');
      if (d.carries_forward !== false) bad(id + ': a Daily Task never carries forward');
      if (!['DONE', 'NOT_DONE'].includes(d.outcome)) bad(id + ': outcome');
      if ('resolved' in d || 'mandatory_day' in d) bad(id + ': Daily Tasks have no Core lifecycle'); });
    const h = st.knowledge.hold2 || {};
    if (h.inspected === false && (h.looseness_observed !== null || h.crate_exterior_checked !== null || h.tool_secured !== null)) bad('hold2: observations without an inspection');
    if (h.looseness_observed === false && h.tool_secured) bad('hold2: securing without observed looseness');
    if (h.reference != null) {
      const r = h.reference, insp = H ? H.stages.find(s => s.id === 'INSPECT_SUPPORTS') || {} : {};
      if (!isObj(r) || Object.keys(H2_REFERENCE).some(k => r[k] !== H2_REFERENCE[k]) || !SAM_H2_RECORDS.includes(r.source_evidence)) bad('hold2: reference is not the Day 23 chalk reference');
      else if (!(st.knowledge.evidence || []).some(x => x.id === r.evidence) || !(st.knowledge.evidence || []).some(x => x.id === r.source_evidence)) bad('hold2: reference without its filed records');
      if (h.inspected !== true || !(insp.performers || []).includes('SAM')) bad('hold2: reference without Sam’s own inspection');
    }
    if ((st.knowledge.knocking || {}).source !== 'UNKNOWN') bad('knocking: source must stay UNKNOWN');
    const all = Object.assign({}, st.cores, st.daily, isObj(st.ops) ? st.ops : {});
    Object.values(st.crew).forEach(c => Object.keys(c.days).forEach(d => {
      const x = c.days[d];
      if (!c.assignable && (x.primary_used || x.current_task || x.confirmed_task)) bad(c.id + ': assigned but not assignable');
      // [4.1] Being on a task today means today's primary assignment is used. (Used with no current task is fine: interrupted.)
      if (x.current_task && x.primary_used !== true) bad(c.id + ': on ' + x.current_task + ' on day ' + d + ' without the primary assignment used');
      if (x.current_task && !x.qualified_for.includes(x.current_task)) bad(c.id + ': on a task without the qualification');
      // [4.1] A day's qualification list is derived from the approved task requirements: it cannot claim more than they grant.
      (x.qualified_for || []).forEach(t => { if (!Object.prototype.hasOwnProperty.call(all, t) || !Object.prototype.hasOwnProperty.call(all[t].requirements.qualified || {}, c.id)) bad(c.id + ': listed as qualified for ' + t + ' without the requirement'); });
      // [4.1] A Daily Task belongs to its own day: nobody works on its record on another day.
      [x.current_task, x.draft_task].forEach(t => { if (t && st.daily[t] && String(st.daily[t].day) !== d) bad(c.id + ': on the Daily Task ' + t + ' of another day'); });
    }));
    // [4.1] Capacity is a limit on one day's staffing. Earlier days are history, not people still on the task: the same
    // Core may be worked by a full team on consecutive days.
    Object.keys(all).forEach(id => {
      const perDay = {};
      Object.values(st.crew).forEach(c => Object.keys(c.days).forEach(d => { if (c.days[d].current_task === id) perDay[d] = (perDay[d] || 0) + 1; }));
      Object.keys(perDay).forEach(d => { if (perDay[d] > all[id].requirements.capacity) bad(id + ': over capacity on day ' + d); });
    });
    st.commitments.forEach(c => { if (!c.id || !c.source || c.status !== 'PENDING' && c.status !== 'KEPT' && c.status !== 'MISSED') bad('commitment ' + (c.id || '?')); });
    { const ph = st.shared.photography, led = (Array.isArray(st.ledger) ? st.ledger : []).filter(x => isObj(x) && x.type === 'PHOTO');
      if (!isObj(ph) || ph.initial !== FILM_SHEETS || !Number.isInteger(ph.remaining) || !Array.isArray(ph.photos)) bad('photography: one inventory of ' + FILM_SHEETS + ' sheets');
      else {
        if (ph.remaining !== ph.initial - ph.photos.length || ph.remaining < 0) bad('photography: remaining is the sheets not used, one per photograph');
        const ids = ph.photos.map(x => isObj(x) ? x.id : null);
        if (new Set(ids).size !== ids.length) bad('photography: one photograph per opportunity');
        ph.photos.forEach((x, i) => { if (!isObj(x) || !/^[a-z][a-z0-9_]*$/.test(String(x.id)) || !Number.isInteger(x.day) || x.day < PHOTO_FIRST_DAY || x.day > DEADLINE.day || (Number.isInteger(st.voyage.day) && x.day > st.voyage.day) || x.sheet !== i + 1
          || (x.route != null && x.route !== st.voyage.route.id)) bad('photography: photo ' + i + ' has no valid provenance'); });
        if (st.transition) { if (led.length !== ids.length || led.some(x => !ids.includes(x.id.slice(6)))) bad('photography: every photograph has its transaction, and only those'); }
        else if (ph.photos.some(x => isObj(x) && (x.day !== PHOTO_FIRST_DAY || x.route != null))) bad('photography: before the handoff only Day 23 photographs exist');
      } }
    const r = st.shared.reassignment;
    if (typeof r.used !== 'boolean' || r.allowance !== REASSIGNMENT.allowance) bad('reassignment');
    incidentProblems(st, opts).forEach(bad);
    ledgerProblems(st).forEach(bad);
    dayProblems(st).forEach(bad);
    innerProblems(st).forEach(bad);   // [Schema 6] the committed route's own record (section 11)
    // the hidden world must not appear anywhere outside `world`
    const outside = JSON.stringify(Object.assign({}, st, { world: null }));
    Object.values(st.world.hidden || {}).forEach(v => { if (typeof v === 'string' && v && outside.includes(v)) bad('hidden value "' + v + '" appears outside world'); });
    // [4.2 dynamic loop] A world event is a physical fact, not knowledge: it lives in world.events only. What the crew
    // saw of it is a separate record (knowledge.evidence, daylog), which never names the event.
    if ('events' in st.world) {
      const E = st.world.events;
      if (!Array.isArray(E) || E.length > 1 || E.some(x => !isObj(x) || Object.keys(x).length !== 3 || x.id !== H2_SHIFT.id || x.day !== H2_SHIFT.day || x.time !== H2_SHIFT.time)) bad('world.events: only the approved Day 24 10:30 event, once');
      else if (E.length && (!isObj(st.knowledge.hold2.reference) || !(Array.isArray(st.ledger) ? st.ledger : []).some(x => isObj(x) && x.id === 'd24:watch:1030'))) bad('world.events: an event without its Day 23 reference or its 10:30 watch');
    }
    if (outside.includes(H2_SHIFT.id) || /H2_CRATE_SHIFT/.test(outside)) bad('a world event is named outside world');
    if (/"(cargo_)?safe"|SAFE\b/.test(outside)) bad('no part of the state may declare the cargo safe');
    return { ok: !e.length, errors: e };
  }

  /* ── 4 · remaining stages of Core Tasks (reads only) ──────────────────────────────────────────────── */
  const remainingStages = st => Object.fromEntries(Object.keys(st.cores).map(id => [id, st.cores[id].stages.filter(s => s.state === 'NOT_DONE').map(s => s.id)]));

  /* ── 5 · serializable copy (stable key order; nothing is written anywhere) ────────────────────────── */
  function serialize(st) {
    const sort = o => (Array.isArray(o) ? o.map(sort) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map(k => [k, sort(o[k])])) : o);
    return sort(clone(st));
  }

  // Convenience for tests and for Phase 2: read the live Day 23 inputs. Still read-only.
  function snapshotNow() {
    const VD = window.VoyageDays, V = window.Voyage, C = window.VOYAGE_CONTENT;
    if (!VD || !VD.S || !VD.S.d23 || !V) return null;
    return fromDay23({ day: VD.S.d23, def: VD.DAYS.d23, persistent: V.persistent || {}, meta: (C && C.meta) || {} });
  }

  /* ── 6 · Day 23 → Day 24 handoff (Phase 2) ────────────────────────────────────────────────────────── */
  let ACTIVE = null, lastRefusal = null, attempts = 0;       // private: the one authoritative cross-day state
  const liveSrc = () => { const VD = window.VoyageDays, V = window.Voyage, C = window.VOYAGE_CONTENT;
    return VD && VD.S && VD.S.d23 && V ? { day: VD.S.d23, def: VD.DAYS.d23, persistent: V.persistent || {}, meta: (C && C.meta) || {}, scene: (V.state || {}).scene || null } : null; };
  /* Is Day 23's final settlement all there, and does it agree with itself? Checked against the shapes chart.js writes:
       resolve 'mid'  →  D.midStatus { task: status }, D.mid { status, evidence_new, knowledge, cargo, revision }
       resolve 'end'  →  D.status, D.results, D.cargo, and D.end { status, cargo, results, commitments }
     Returns null when sound, else { reason, errors[] }. Reads only; nothing is repaired or defaulted. */
  const TASKS23 = Object.keys(CORE_DEFS).filter(id => !CORE_DEFS[id].route).concat(DAILY_TASKS);   // [Schema 6] route Cores are not Day 23 work
  const FINAL_STATUS = { HOLD2: ['PENDING', 'COMPLETED'], SEA_CHEST: ['PENDING', 'INTERRUPTED', 'COMPLETED'], MF_RADIO: ['PENDING', 'COMPLETED'], WX_LOG: ['PENDING', 'COMPLETED'] };
  const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function settlementProblems(D) {
    const miss = [];
    if (!isObj(D.mid) || !isObj(D.mid.status)) miss.push('mid settlement record');
    if (!isObj(D.midStatus)) miss.push('mid status');
    if (!isObj(D.end)) miss.push('final settlement record');
    else {
      if (!isObj(D.end.status)) miss.push('final status');
      if (typeof D.end.cargo !== 'string' || !D.end.cargo) miss.push('final cargo state');
      if (!isObj(D.end.results)) miss.push('final results');
      if (!Array.isArray(D.end.commitments)) miss.push('final commitments');
    }
    if (!isObj(D.status)) miss.push('live status');
    if (!isObj(D.results)) miss.push('live results');
    if (!Array.isArray(D.commitments)) miss.push('live commitments');
    if (!isObj(D.assign) || TASKS23.some(t => !Array.isArray(D.assign[t]))) miss.push('assignments');
    if (!Array.isArray(D.dispatched)) miss.push('dispatch list');
    if (!Array.isArray(D.evidence)) miss.push('evidence list');
    if (!miss.length) TASKS23.forEach(t => {
      if (typeof D.midStatus[t] !== 'string' || typeof D.mid.status[t] !== 'string') miss.push('mid status of ' + t);
      if (typeof D.end.status[t] !== 'string') miss.push('final status of ' + t);
      if (D.end.results[t] == null) miss.push('final result of ' + t);
    });
    if (miss.length) return { reason: 'DAY23_SETTLEMENT_INCOMPLETE', errors: miss };
    const diff = [];
    TASKS23.forEach(t => {
      if (D.end.status[t] !== D.status[t]) diff.push(t + ': final status ' + D.end.status[t] + ' but live status ' + D.status[t]);
      else if (!FINAL_STATUS[t].includes(D.status[t])) diff.push(t + ': ' + D.status[t] + ' is not a final status');
    });
    if (D.end.cargo !== D.cargo) diff.push('cargo: outcome record says ' + D.end.cargo + ' but the reported state is ' + D.cargo);
    if (!same(D.end.results, D.results)) diff.push('results: outcome record and live results differ');
    if (!same(D.end.commitments, D.commitments)) diff.push('commitments: outcome record and live commitments differ');
    if (D.commitments.some(c => typeof c !== 'string') || new Set(D.commitments).size !== D.commitments.length) diff.push('commitments: malformed or duplicated');
    if (diff.length) return { reason: 'DAY23_SETTLEMENT_INCONSISTENT', errors: diff };
    if (!HOLD2_BY_CARGO[D.cargo]) return { reason: 'UNKNOWN_CARGO_STATE', errors: ['cargo state ' + D.cargo + ' is not one this adapter knows'] };
    const unknown = D.commitments.filter(c => !COMMITMENTS[c]);
    if (unknown.length) return { reason: 'UNKNOWN_COMMITMENT', errors: unknown.map(c => 'commitment ' + c + ' is not one this adapter knows') };
    return null;
  }
  // Why Day 23 cannot be handed off yet: { reason, errors } (null when it can). Reads only.
  function handoffCheck(src) {
    const no = (reason, errors) => ({ reason, errors: errors || [] });
    if (!src || !isObj(src.day) || !isObj(src.def) || !Array.isArray(src.def.crew) || !Array.isArray(src.def.tasks)) return no('NO_DAY23_STATE');
    const D = src.day, P = src.persistent || {};
    if (!D.end) return no('DAY23_NOT_SETTLED');                        // the 17:30 resolution has not run
    const sp = settlementProblems(D); if (sp) return sp;               // it has, but the record is incomplete, contradicts itself or is unknown
    if (!isObj(D.route) || !D.route.id || P.route_id !== D.route.id) return no('ROUTE_NOT_COMMITTED');
    if (D.ended !== true) return no('DAY23_ENDING_NOT_COMPLETE');
    if (!day23Photography(P)) return no('DAY23_PHOTOGRAPHY_INVALID', ['the Day 23 photography record is unreadable: no new film supply is invented']);
    if (!/^d24_/.test(src.scene || '')) return no('NOT_IN_DAY24');     // the player has to be in the Day 24 opening: not on the end card, the recap or the Journal
    return null;
  }
  const handoffBlockedBy = src => { const c = handoffCheck(src); return c ? c.reason : null; };
  // The Day 24 opening state: the finished Day 23 carried over, a new empty day opened. No rule is applied here.
  function day24From(snap) {
    const st = clone(snap);
    st.source = { from: 'day23', phase: 'DAY24_START' };
    st.transition = { from_day: 23, to_day: 24, kind: 'DAY_HANDOFF', source_phase: snap.source.phase };
    st.voyage.day = 24;
    Object.values(st.daily).forEach(d => { d.final = true; d.closed = true; d.carries_forward = false; });   // Day 23's Daily Tasks end with their day
    // A new calendar day: Day 23 stays as history; nobody is assigned, dispatched or locked on Day 24. No Day 24 task
    // exists yet, so nobody is listed as qualified for one.
    Object.values(st.crew).forEach(c => { c.days['24'] = { primary_used: false, confirmed_task: null, current_task: null, draft_task: null, interrupted_from: null, late_assignment: false, qualified_for: [] }; });
    st.ledger = [ledgerEntry('handoff:24', 'DAY_HANDOFF', 24)];   // [Schema 4] the handoff is recorded as the first transaction
    // [Schema 5] a photograph taken on Day 23 keeps its transaction id, so the same opportunity can never be taken again
    st.shared.photography.photos.forEach(x => st.ledger.push(ledgerEntry('photo:' + x.id, 'PHOTO', x.day)));
    openDay(st, 24);                                              // [Schema 4] Day 24's approved tasks and its entry snapshot
    return st;
  }
  function handoffToDay24(src) {
    attempts++;
    if (ACTIVE) return { ok: true, activated: false, reason: 'ALREADY_ACTIVE', state: clone(ACTIVE) };   // exactly once
    // A page that resumes a recorded Campaign State never hands off: the state is restored (restoreAtBoot), not rebuilt.
    if (restorePending()) { lastRefusal = { reason: 'RESTORE_IN_PROGRESS', errors: [] }; return { ok: false, activated: false, reason: 'RESTORE_IN_PROGRESS', state: null }; }
    let reason = null, st = null;
    try {
      src = src || liveSrc();
      const chk = handoffCheck(src);
      if (chk) { reason = chk.reason; lastRefusal = { reason, errors: chk.errors.slice(0, 8) }; }
      else { st = day24From(fromDay23(src)); const v = validate(st); if (!v.ok) { reason = 'INVALID_STATE'; lastRefusal = { reason, errors: v.errors.slice(0, 8) }; st = null; } }
    } catch (x) { reason = 'ERROR'; st = null; lastRefusal = { reason, errors: [String(x && x.message || x)] }; }
    // A refusal stores nothing: ACTIVE stays null, Day 23 is not touched, and a later call with a sound source can activate.
    if (!st) return { ok: false, activated: false, reason, state: null };
    ACTIVE = st; lastRefusal = null;
    announce({ type: 'DAY_HANDOFF', day: st.voyage.day, morale_changed: false });   // the authority for morale moved here; the value did not change
    return { ok: true, activated: true, reason: null, state: clone(ACTIVE) };
  }
  const isActive = () => !!ACTIVE;

  /* ── Restore at boot [Save/Load stage 1 · docs/save-load-architecture.md §3.4] ─────────────────────────────
     The one way a recorded Campaign State becomes the active one. It is NOT a setter:
       · it takes no argument. The state is read here from the record src/core/boot.js read and froze before any
         gameplay script ran (window.VoyageBoot.save.campaign); a caller can ask, it cannot supply;
       · startup only: the page must be resuming, the session must not have started, nothing may be active yet;
       · one shot: the first call decides, whatever its result;
       · all or nothing: every check runs on a private copy, and ACTIVE is assigned once, after the last check.
     Checks: complete; schema 3; validate() with the real morale bounds; and agreement with the Day 23 history that has
     already been put back (chart.js bootRestore): the same record, Day 23 ended and settled without contradictions,
     one route everywhere, one hidden Hold 2 state everywhere. Nothing is recomputed: fromDay23(), day24From() and the
     handoff are not called. It announces and logs nothing: the play session has not started yet (the caller records
     the restore afterwards, in the new session). */
  const bootSave = () => { const B = window.VoyageBoot; return B && B.mode === 'resume' && B.save ? B.save : null; };
  let restoreTried = false, restoreDone = false;
  const restorePending = () => { const sv = bootSave(); return !!sv && sv.authority === 'CAMPAIGN' && !restoreDone; };
  /* Everything that must hold of a RECORD before its Campaign State may become the active state, in one place.
     recordProblem(record) is a VALIDATOR and nothing else [Save/Load stage 3 review, fix 7]: it reads the record it is
     given (on private copies) and the content's morale bounds; it does not read or change ACTIVE, the restore latches
     (restoreTried, restoreDone), lastRefusal or the record; it announces and logs nothing. It returns null when the
     record is sound, else { reason, errors }. Being able to ask "is this record sound?" gives no way to install it:
     the only activation paths are still the handoff and restoreAtBoot() below, which takes no argument and reads the
     frozen boot record. Two callers, one list of rules, so they cannot drift apart:
       restoreProblem()          the frozen boot record: the resume preflight (engine.js) and restoreAtBoot()
       recordProblem(record)     a record about to be PUBLISHED (the save coordinator, through the engine) */
  function restoreProblem() {
    const sv = bootSave();
    return sv ? recordProblem(sv) : { reason: 'NOT_RESUMING', errors: [] };
  }
  function recordProblem(sv) {
    const no = (reason, errors) => ({ reason, errors: (errors || []).slice(0, 8) });
    try {
      if (arguments.length !== 1 || !isObj(sv)) return no('NOT_A_RECORD');
      if (sv.authority !== 'CAMPAIGN') return no('NOT_CAMPAIGN_AUTHORITY');
      if (!isObj(sv.campaign)) return no('NO_CAMPAIGN_STATE');
      const raw = clone(sv.campaign);
      const missing = ['schema', 'version', 'source', 'voyage', 'cores', 'daily', 'crew', 'world', 'knowledge', 'commitments', 'shared', 'gaps', 'transition'].filter(k => raw[k] == null);
      if (missing.length) return no('INCOMPLETE', missing.map(k => 'missing ' + k));
      if (raw.schema !== SCHEMA || (raw.version !== VERSION && !MIGRATES_FROM.includes(raw.version))) return no('INCOMPATIBLE', ['schema ' + String(raw.schema) + ' version ' + String(raw.version)]);
      const mg = migrate(raw); if (!mg.ok) return no('MIGRATION_FAILED', mg.errors);   // [Schema 4] an older record is judged as it will be activated
      const st = mg.state;
      const b = liveBounds(); if (!okBounds(b)) return no('NO_MORALE_BOUNDS');
      const v = validate(st, { bounds: b }); if (!v.ok) return no('INVALID_STATE', v.errors);
      if (!isObj(st.voyage) || !Number.isInteger(st.voyage.day) || st.voyage.day < 24) return no('NOT_AFTER_HANDOFF');
      if (!isObj(st.transition) || st.transition.kind !== 'DAY_HANDOFF') return no('NO_HANDOFF_RECORD', ['transition.kind is not DAY_HANDOFF']);
      // the recorded Day 23: ended, settled without contradictions, one route and one hidden Hold 2 state everywhere
      const D = isObj(sv.days) ? sv.days.d23 : null, P = isObj(sv.persistent) ? sv.persistent : null;
      if (!isObj(D) || !P) return no('NO_DAY23_RECORD');
      if (D.ended !== true || !D.end) return no('DAY23_NOT_ENDED');
      const sp = settlementProblems(clone(D)); if (sp) return no('DAY23_' + sp.reason, sp.errors);
      const route = isObj(D.route) ? D.route.id : null;
      if (!route || P.route_id !== route || !isObj(st.voyage.route) || st.voyage.route.id !== route || st.voyage.route.committed !== true) return no('ROUTE_MISMATCH', ['route differs between Day 23, persistent and the Campaign State']);
      const h = isObj(st.world) && isObj(st.world.hidden) ? st.world.hidden.hold2 : undefined;
      if (h == null || !isObj(D.hidden) || D.hidden.hold2 !== h || !isObj(sv.world) || sv.world.hold2 !== h) return no('WORLD_MISMATCH', ['hidden world differs between the record\'s world, Day 23 and the Campaign State']);
      return null;
    } catch (x) { return no('ERROR', [String(x && x.message || x)]); }
  }
  function restoreAtBoot() {
    const no = (reason, errors) => { lastRefusal = { reason, errors: (errors || []).slice(0, 8) }; return { ok: false, activated: false, reason, errors: (errors || []).slice(0, 8), day: null }; };
    if (arguments.length) return no('NO_ARGUMENTS_ACCEPTED');
    const sv = bootSave(), V = window.Voyage, VD = window.VoyageDays, W = window.VoyageWorld;
    if (!sv) return no('NOT_RESUMING');
    if (ACTIVE) return no('ALREADY_ACTIVE');
    if (restoreTried) return no('ALREADY_TRIED');
    restoreTried = true;
    try {
      if (!V || !V.state || V.state.started) return no('SESSION_STARTED');
      const rp = restoreProblem(); if (rp) return no(rp.reason, rp.errors);
      // and of the PAGE: the Day 23 history it now holds is the recorded one, and it was initialized with that world
      const D = VD && VD.S ? VD.S.d23 : null, P = (V && V.persistent) || {};
      if (!isObj(D) || !same(D, sv.days.d23) || !same(P, sv.persistent)) return no('DAY23_NOT_RESTORED');
      if (!W || W.hold2 !== sv.world.hold2) return no('WORLD_MISMATCH');
      const mg = migrate(sv.campaign); if (!mg.ok) return no('MIGRATION_FAILED', mg.errors);   // the same copy recordProblem judged
      const st = mg.state;
      ACTIVE = st; restoreDone = true; lastRefusal = null;
      return { ok: true, activated: true, reason: null, errors: [], day: st.voyage.day };
    } catch (x) { return no('ERROR', [String(x && x.message || x)]); }
  }
  const active = () => clone(ACTIVE);
  const handoffStatus = () => ({ active: !!ACTIVE, attempts, last_refusal: clone(lastRefusal), day: ACTIVE ? ACTIVE.voyage.day : null });
  // Internal scheduling view: Cores still open, with their remaining stages (approved work requirements).
  const openCores = () => (ACTIVE ? Object.values(ACTIVE.cores).filter(c => c.lifecycle === 'OPEN').map(c => ({ id: c.id, core_id: c.core_id, mandatory_day: c.mandatory_day, remaining: c.remaining.slice() })) : []);
  /* Player-facing projection. No hidden world. Open work is limited to what the crew has established: for a Hold 2
     nobody inspected, the player is owed "inspect it", not a securing job for a defect no one has seen. */
  const playerView = () => (ACTIVE ? playerViewOf(ACTIVE) : null);
  function playerViewOf(state) {
    if (!isObj(state)) return null;
    const st = clone(state); delete st.world;
    const seen = st.knowledge.hold2.inspected;
    return { schema: st.schema, version: st.version, day: st.voyage.day, transition: st.transition, route: st.voyage.route, deadline: st.voyage.deadline,
      cores: Object.values(st.cores).filter(c => c.lifecycle !== 'LEGACY_EXCLUDED').map(c => ({ id: c.id, core_id: c.core_id, resolved: c.resolved, mandatory_day: c.mandatory_day,
        open_work: c.id === 'HOLD2' && !seen ? c.remaining.filter(s => s === 'INSPECT_SUPPORTS') : c.remaining.slice(),
        done: c.stages.filter(s => s.state === 'DONE').map(s => ({ id: s.id, performers: s.performers.slice(), participants: s.participants.slice() })) })),
      closed_daily: Object.values(st.daily).map(d => ({ id: d.id, day: d.day, outcome: d.outcome })),
      commitments: st.commitments, knowledge: st.knowledge,
      crew: Object.fromEntries(Object.values(st.crew).map(c => [c.id, { assignable: c.assignable, today: c.days[String(st.voyage.day)], history: Object.fromEntries(Object.keys(c.days).filter(d => d !== String(st.voyage.day)).map(d => [d, c.days[d]])) }])),
      reassignment: st.shared.reassignment, morale: st.shared.morale, incidents: st.shared.incidents, photography: st.shared.photography,
      ops: st.ops || {}, daylog: st.daylog || {}, ledger: (st.ledger || []).map(e => e.id) };
  }
  /* The one hook: entering a Day 24 scene (the existing route-specific opening) asks for the handoff. The guard above
     decides; a refusal (for example a facilitator jumping straight to Day 24) changes nothing and the scene carries on.
     Listener errors never reach the game (engine.js Log.log). Nothing is logged from here. */
  if (window.Voyage && typeof window.Voyage.onEvent === 'function') {
    window.Voyage.onEvent(e => { if (e && e.type === 'scene_enter' && /^d24_/.test(e.scene || '')) handoffToDay24(); });
  }

  /* ── 7 · Incidents and Recovery (Phase 3B): contract and pure transitions. Not wired to any scene. ──────────────── */
  const INCIDENT_DEFS = {};                    // production registry of approved Incident story events: none approved yet
  const INCIDENT_STATUS = ['PENDING', 'RECOVERED'];
  const INCIDENT_KEYS = ['id', 'actor', 'counterpart', 'storyId', 'day', 'actualMoraleLoss', 'status'];
  const RETIRED_MORALE_IDS = ['D23_MAREK_INTERRUPTED', 'D23_MAREK_EXTRA_WORK'];   // never an Incident story id
  const BONUS_KEYS = ['bonus', 'delta', 'restore', 'amount', 'morale'];           // a Recovery completion may not carry any
  const str = v => typeof v === 'string' && v.length > 0;
  // A crew reference is an id the state's own crew list holds. (`crew[id]` alone would also accept inherited names such
  // as "toString" or "constructor".)
  const isCrew = (st, id) => str(id) && isObj(st.crew) && Object.prototype.hasOwnProperty.call(st.crew, id) && isObj(st.crew[id]);
  // The Incident system works in whole morale points only: bounds, the current value, an effect and a recorded loss are
  // all integers. (A morale value that has not been set yet, null, is not an error: it is simply not usable by a reducer.)
  const okBounds = b => isObj(b) && Number.isInteger(b.min) && Number.isInteger(b.max) && b.min < b.max;
  // What is wrong with shared.incidents (used by validate). Empty list when sound; an empty array is sound.
  function incidentProblems(st, opts) {
    const e = [], list = st.shared && st.shared.incidents, b = opts && opts.bounds;
    if (!Array.isArray(list)) return ['incidents'];
    if (b !== undefined && !okBounds(b)) e.push('incidents: invalid morale bounds given');
    const day = st.voyage.day, ids = new Set(), stories = new Set(), days = new Set(), pending = new Set(), v = st.shared.morale.value;
    if (okBounds(b) && v != null && (!Number.isInteger(v) || v < b.min || v > b.max)) e.push('morale: value is not a whole number within the bounds');
    list.forEach((x, n) => {
      const t = 'incident ' + (isObj(x) && str(x.id) ? x.id : '#' + n);
      if (!isObj(x)) return e.push(t + ': not a record');
      const extra = Object.keys(x).filter(k => !INCIDENT_KEYS.includes(k)), missing = INCIDENT_KEYS.filter(k => !(k in x));
      if (extra.length || missing.length) e.push(t + ': fields ' + (missing.length ? 'missing ' + missing.join(',') : '') + (extra.length ? ' unexpected ' + extra.join(',') : ''));
      if (!str(x.id)) e.push(t + ': id'); else if (ids.has(x.id)) e.push(t + ': duplicate id'); else ids.add(x.id);
      if (!str(x.storyId) || RETIRED_MORALE_IDS.includes(x.storyId)) e.push(t + ': storyId'); else if (stories.has(x.storyId)) e.push(t + ': the same story event twice'); else stories.add(x.storyId);
      if (!isCrew(st, x.actor)) e.push(t + ': actor is not a crew member');
      if (x.counterpart !== null && (!isCrew(st, x.counterpart) || x.counterpart === x.actor)) e.push(t + ': counterpart');
      if (!Number.isInteger(x.day) || x.day < 1) e.push(t + ': day');
      else if (!Number.isInteger(day) || x.day > day) e.push(t + ': dated after the current day');
      else if (days.has(x.day)) e.push(t + ': a second Incident on day ' + x.day); else days.add(x.day);
      if (!Number.isInteger(x.actualMoraleLoss) || x.actualMoraleLoss < 0 || (okBounds(b) && x.actualMoraleLoss > b.max - b.min)) e.push(t + ': impossible actualMoraleLoss');
      if (!INCIDENT_STATUS.includes(x.status)) e.push(t + ': status');
      else if (x.status === 'PENDING' && str(x.actor)) { if (pending.has(x.actor)) e.push(t + ': ' + x.actor + ' already has a Pending Incident'); else pending.add(x.actor); }
    });
    return e;
  }
  const refuse = (st, reason, errors) => ({ ok: false, changed: false, reason, errors: errors || [], state: isObj(st) ? clone(st) : null, incident: null, morale: null });
  // Common entry check of both reducers: a state, usable bounds, and a state that validates with them.
  function entry(state, ctx) {
    if (!isObj(state) || !isObj(state.shared) || !isObj(state.voyage) || !isObj(state.crew)) return refuse(null, 'INVALID_STATE', ['not a Campaign State']);
    if (!isObj(ctx) || !okBounds(ctx.bounds)) return refuse(state, 'NO_MORALE_BOUNDS');
    let v; try { v = validate(state, { bounds: ctx.bounds }); } catch (x) { return refuse(state, 'INVALID_STATE', [String(x && x.message || x)]); }
    if (!v.ok) return refuse(state, 'INVALID_STATE', v.errors.slice(0, 8));
    if (!Number.isInteger(state.shared.morale.value)) return refuse(state, 'MORALE_UNKNOWN');
    return null;
  }
  /* A. Register a confirmed Incident.
       occurrence { id, storyId, actor, counterpart (or null), day, confirmed: true }
       ctx        { bounds: { min, max }, definitions: { storyId: { actor, counterpart (or null), delta (integer <= 0) } } }
                  definitions default to the production registry, which is empty.
     Submitting the same occurrence again returns ok with changed: false and deducts nothing. */
  function registerIncident(state, occurrence, ctx) {
    const no = entry(state, ctx); if (no) return no;
    const o = occurrence, defs = isObj(ctx.definitions) ? ctx.definitions : INCIDENT_DEFS;
    if (!isObj(o) || !str(o.id) || !str(o.storyId)) return refuse(state, 'INVALID_OCCURRENCE');
    if (RETIRED_MORALE_IDS.includes(o.storyId) || !Object.prototype.hasOwnProperty.call(defs, o.storyId)) return refuse(state, 'STORY_NOT_APPROVED');
    const d = defs[o.storyId];
    if (!isObj(d) || !str(d.actor) || !Number.isInteger(d.delta) || d.delta > 0) return refuse(state, 'INVALID_DEFINITION');
    if (o.confirmed !== true) return refuse(state, 'OCCURRENCE_NOT_CONFIRMED');
    const cp = o.counterpart == null ? null : o.counterpart, dcp = d.counterpart == null ? null : d.counterpart, list = state.shared.incidents;
    const sameId = list.find(x => x.id === o.id);
    if (sameId) {
      if (sameId.storyId === o.storyId && sameId.actor === o.actor && sameId.counterpart === cp && sameId.day === o.day)
        return { ok: true, changed: false, reason: 'ALREADY_REGISTERED', errors: [], state: clone(state), incident: clone(sameId), morale: { before: state.shared.morale.value, after: state.shared.morale.value } };
      return refuse(state, 'INCIDENT_ID_CONFLICT');
    }
    if (list.some(x => x.storyId === o.storyId)) return refuse(state, 'STORY_ALREADY_REGISTERED');
    if (o.actor !== d.actor || !isCrew(state, o.actor)) return refuse(state, 'INVALID_ACTOR');
    if (cp !== dcp || (cp !== null && (!isCrew(state, cp) || cp === o.actor))) return refuse(state, 'INVALID_COUNTERPART');
    if (!Number.isInteger(o.day) || o.day !== state.voyage.day) return refuse(state, 'INVALID_DAY');
    if (list.some(x => x.day === o.day)) return refuse(state, 'DAILY_INCIDENT_LIMIT');
    if (list.some(x => x.actor === o.actor && x.status === 'PENDING')) return refuse(state, 'ACTOR_HAS_PENDING_INCIDENT');
    const b = ctx.bounds, before = state.shared.morale.value, after = Math.max(b.min, Math.min(b.max, before + d.delta));
    const next = clone(state), rec = { id: o.id, actor: o.actor, counterpart: cp, storyId: o.storyId, day: o.day, actualMoraleLoss: before - after, status: 'PENDING' };
    next.shared.morale.value = after; next.shared.incidents.push(rec);
    const v = validate(next, { bounds: b }); if (!v.ok) return refuse(state, 'INVALID_RESULT', v.errors.slice(0, 8));
    return { ok: true, changed: true, reason: null, errors: [], state: next, incident: clone(rec), morale: { before, after } };
  }
  /* B. Recovery eligibility by date. Says nothing about people or dispatch: `personnel` is always NOT_CHECKED here,
     and an eligible Incident stays PENDING until applyRecovery() is given a confirmed completion. */
  function recoveryEligibility(state, incidentId) {
    if (!isObj(state) || !isObj(state.shared) || !Array.isArray(state.shared.incidents) || !isObj(state.voyage)) return [];
    const day = state.voyage.day;
    return state.shared.incidents.filter(x => isObj(x) && (incidentId == null || x.id === incidentId)).map(x => {
      // Only a PENDING record can be eligible. A record with any other status is not offered for Recovery (validate() rejects it).
      const done = x.status === 'RECOVERED', byDate = x.status === 'PENDING' && Number.isInteger(day) && Number.isInteger(x.day) && day > x.day;
      return { id: x.id, actor: x.actor, counterpart: x.counterpart, storyId: x.storyId, day: x.day, status: x.status, first_eligible_day: Number.isInteger(x.day) ? x.day + 1 : null,
        eligible_by_date: byDate, reason: done ? 'ALREADY_RECOVERED' : x.status !== 'PENDING' ? 'NOT_PENDING' : byDate ? 'ELIGIBLE_BY_DATE' : 'NOT_BEFORE_NEXT_DAY', personnel: 'NOT_CHECKED', completed: done };
    });
  }
  /* Personnel interface for the future task system. context { day, crew: { ID: { primary_used, mandatory_work } } } is
     that system's statement of who is committed today; nothing is assumed for anyone it does not mention. The people who
     can carry a Recovery are the actor and the counterpart (assignable crew only). The Captain taking part in the
     conversation uses no assignment and is not evaluated here. */
  function recoveryPersonnel(state, incidentId, context) {
    const el = recoveryEligibility(state, incidentId)[0];
    if (!el || incidentId == null) return { ok: false, reason: 'UNKNOWN_INCIDENT', candidates: [] };
    if (el.completed) return { ok: false, reason: 'ALREADY_RECOVERED', candidates: [] };
    if (!el.eligible_by_date) return { ok: false, reason: el.reason, candidates: [] };
    if (!isObj(context) || !isObj(context.crew) || !Number.isInteger(context.day)) return { ok: false, reason: 'NO_ASSIGNMENT_CONTEXT', candidates: [] };
    if (context.day !== state.voyage.day) return { ok: false, reason: 'CONTEXT_FOR_ANOTHER_DAY', candidates: [] };
    const candidates = [el.actor, el.counterpart].filter(id => isCrew(state, id)).map(id => {
      const c = context.crew[id];
      if (!state.crew[id].assignable) return { id, available: false, reason: 'NOT_ASSIGNABLE' };
      if (!isObj(c) || typeof c.primary_used !== 'boolean' || typeof c.mandatory_work !== 'boolean') return { id, available: null, reason: 'NOT_IN_CONTEXT' };
      return c.primary_used ? { id, available: false, reason: 'PRIMARY_ASSIGNMENT_USED' } : c.mandatory_work ? { id, available: false, reason: 'MANDATORY_WORK' } : { id, available: true, reason: null };
    });
    const any = candidates.some(c => c.available === true);
    return { ok: any, reason: any ? null : candidates.some(c => c.available === null) ? 'AVAILABILITY_UNKNOWN' : 'NOBODY_AVAILABLE', candidates };
  }
  /* C. Apply a Recovery the task system has confirmed as carried out.
       completion { incidentId, actor, day, confirmed: true, performedBy, usedPrimaryAssignment: true }
       ctx        { bounds: { min, max } }
     Gives back at most the Incident's actual loss, never above the upper bound (possibly 0), and closes the record. */
  function applyRecovery(state, completion, ctx) {
    const no = entry(state, ctx); if (no) return Object.assign(no, { restored: 0 });
    const c = completion, R = (reason, errors) => Object.assign(refuse(state, reason, errors), { restored: 0 });
    if (!isObj(c) || !str(c.incidentId)) return R('INVALID_COMPLETION');
    if (BONUS_KEYS.some(k => c[k] !== undefined)) return R('RECOVERY_CANNOT_GRANT_BONUS');
    const inc = state.shared.incidents.find(x => x.id === c.incidentId);
    if (!inc) return R('UNKNOWN_INCIDENT');
    if (inc.status === 'RECOVERED') return R('ALREADY_RECOVERED');
    if (c.confirmed !== true || c.usedPrimaryAssignment !== true) return R('RECOVERY_NOT_CONFIRMED');
    if (c.actor !== inc.actor || !isCrew(state, c.performedBy) || !state.crew[c.performedBy].assignable || (c.performedBy !== inc.actor && c.performedBy !== inc.counterpart)) return R('INVALID_CREW');
    if (!Number.isInteger(c.day) || c.day !== state.voyage.day) return R('INVALID_DAY');
    if (c.day <= inc.day) return R('SAME_DAY_RECOVERY');
    const b = ctx.bounds, before = state.shared.morale.value, after = Math.min(b.max, before + inc.actualMoraleLoss), next = clone(state);
    next.shared.morale.value = after; const rec = next.shared.incidents.find(x => x.id === inc.id); rec.status = 'RECOVERED';
    const v = validate(next, { bounds: b }); if (!v.ok) return R('INVALID_RESULT', v.errors.slice(0, 8));
    return { ok: true, changed: true, reason: null, errors: [], state: next, incident: clone(rec), morale: { before, after }, restored: after - before };
  }

  /* ── 9 · Ledger, migration and the Day 24 dispatch (Schema 4 · Phase 4.2) ─────────────────────────────────────────
     [docs/save-load-architecture.md §8.1 identity, §8.2 scope and sequence, §10.10 migration]
     LEDGER   state.ledger = [{ id, type, day }], append-only. An id names one authorized decision opportunity, never a
              count, a click or a moment: `handoff:<day>`, `incident:<occurrence id>`, `recovery:<incident id>`,
              `d<day>:dispatch:<opportunity>`. The first thing a transaction does is look its id up; a repeat is answered
              ALREADY_APPLIED and nothing is computed. A state before the handoff has an empty ledger; a handed-off state
              starts with `handoff:24`. The ledger prevents repeats; state is restored from state, never replayed.
     MIGRATE  migrate(record) → { ok, migrated, from, state } on a copy: version 3 gets the ledger its state proves
              (`handoff:<to_day>` for its handoff, one `incident:<id>` per registered Incident; nothing is guessed);
              version 4 is copied unchanged; anything else is refused. restoreAtBoot() and recordProblem() use it.
     DISPATCH The decision opportunities that exist, per day, live here (DISPATCH_OPPORTUNITIES); a caller passes only
              the opportunity's name and the plan. An unknown name or an ordinal is UNKNOWN_OPPORTUNITY. The whole plan is
              revalidated at commit by the shared planning rules (VoyageTasks.validatePlan) with the PRODUCTION task
              definitions only. The result writes, for the current day only and only for the people in the plan:
              primary_used, confirmed_task, current_task, draft_task (cleared) and the day's derived qualifications.
              Nobody in the plan → still one decision: the ledger records it, and nobody can be dispatched again in that
              window. Nothing is performed, settled, filed or reported here: that is the day's settlement (Phase 4.3).
              [Assumed, to confirm with the task contract] one dispatch window per day, named `morning`, on Days 24 and
              25 (the architecture document's `d24:dispatch:morning` / `d25:dispatch:morning`).
              [Not here yet] approved Day 24–25 task definitions (DAY_TASK_DEFS is empty), their Daily Task records in
              the state, the Day 24 Reserve call-up, reassignment after Day 23, the Day 25 mandatory lock. */
  const LEDGER_TYPES = ['DAY_HANDOFF', 'INCIDENT_REGISTER', 'INCIDENT_RECOVER', 'DISPATCH', 'SETTLE', 'DAY_ADVANCE', 'WATCH', 'NOON_DECISION', 'RADIO', 'PHOTO', 'BRIEFING', 'STAGE_HANDOVER', 'INNER_SCENARIO', 'GULL', 'LOCAL_RADIO', 'WATER_PLAN', 'ROUTE_HANDOFF'];
  const LEDGER_ID = { DAY_HANDOFF: /^handoff:(\d+)$/, INCIDENT_REGISTER: /^incident:.+$/, INCIDENT_RECOVER: /^recovery:.+$/, DISPATCH: /^d(\d+):dispatch:([a-z][a-z0-9_]*)$/,
    SETTLE: /^d(\d+):settle:(afternoon)$/, DAY_ADVANCE: /^advance:(\d+)$/,
    // [4.2 dynamic loop] fixed moments of a day: the 10:30 watch (Day 24), the noon decision (Day 24), the 11:30 radio window (Day 25)
    PHOTO: /^photo:([a-z][a-z0-9_]*)$/,
    WATCH: /^d(24):watch:(1030)$/, NOON_DECISION: /^d(24):noon:(decision)$/, RADIO: /^d(25):radio:(1130)$/,
    // [final review R1/R3, R2] the 07:45 morning report (Day 24) and the 14:00 stage signing of a noon handover (Day 24)
    BRIEFING: /^d(24):briefing:(0745)$/, STAGE_HANDOVER: /^d(24):handover:(1400)$/,
    // [Schema 6] Sherrard Sound (section 11): the explicit scenario fixture, each step of the Gull Cut passage, each local radio receipt
    INNER_SCENARIO: /^d(24):scenario:(a_normal|b_temporary|c_recover_next_day|c_persist_next_day)$/, GULL: /^d(24|25):gull:(arrive|wait_1|wait_2|proceed|hold|review|onward)$/,
    LOCAL_RADIO: /^d(24|25):localradio:(e25_local_01|e25_local_02|e25_alias)$/,
    // [Schema 6] Sherrard Sound (section 12): the confirmed freshwater plan, and what Day 26 inherits
    WATER_PLAN: /^d(25):water:(confirm)$/, ROUTE_HANDOFF: /^d(25):handoff:(d26)$/ };
  const DISPATCH_OPPORTUNITIES = { 24: ['morning'], 25: ['morning'] };
  function ledgerEntry(id, type, day) { return { id, type, day }; }
  function txnId(day, kind, opportunity) { return Number.isInteger(day) && typeof kind === 'string' && /^[a-z]+$/.test(kind) && typeof opportunity === 'string' && /^[a-z][a-z0-9_]*$/.test(opportunity) ? 'd' + day + ':' + kind + ':' + opportunity : null; }
  function ledgerProblems(st) {
    const e = [], L = st.ledger;
    if (!Array.isArray(L)) return ['ledger: not a list'];
    const seen = new Set(), today = st.voyage && Number.isInteger(st.voyage.day) ? st.voyage.day : null;
    L.forEach((x, i) => {
      const at = 'ledger[' + i + ']';
      if (!isObj(x) || Object.keys(x).sort().join() !== 'day,id,type') return e.push(at + ': must be { id, type, day }');
      if (!LEDGER_TYPES.includes(x.type)) return e.push(at + ': unknown type ' + String(x.type));
      const m = typeof x.id === 'string' ? LEDGER_ID[x.type].exec(x.id) : null;
      if (!m) return e.push(at + ': id ' + String(x.id) + ' is not a ' + x.type + ' id');
      if (!Number.isInteger(x.day) || (today != null && x.day > today)) e.push(at + ': day');
      if (['SETTLE', 'WATCH', 'NOON_DECISION', 'RADIO', 'BRIEFING', 'STAGE_HANDOVER', 'INNER_SCENARIO', 'GULL', 'LOCAL_RADIO', 'WATER_PLAN', 'ROUTE_HANDOFF'].includes(x.type) && Number(m[1]) !== x.day) e.push(at + ': id and day differ');
      if (x.type === 'DAY_ADVANCE' && Number(m[1]) !== x.day + 1) e.push(at + ': an advance is recorded on the day that is left');
      if (x.type === 'DAY_HANDOFF' && Number(m[1]) !== x.day) e.push(at + ': handoff id and day differ');
      if (x.type === 'DISPATCH' && (Number(m[1]) !== x.day || !(DISPATCH_OPPORTUNITIES[x.day] || []).includes(m[2]))) e.push(at + ': not a dispatch opportunity of day ' + x.day);
      if (seen.has(x.id)) e.push(at + ': id ' + x.id + ' recorded twice'); seen.add(x.id);
    });
    if (st.transition && !L.some(x => isObj(x) && x.type === 'DAY_HANDOFF')) e.push('ledger: a handed-off state records its handoff');
    if (!st.transition && L.some(x => isObj(x) && ['DAY_HANDOFF', 'DISPATCH', 'SETTLE', 'DAY_ADVANCE', 'WATCH', 'NOON_DECISION', 'RADIO', 'PHOTO', 'BRIEFING', 'STAGE_HANDOVER', 'INNER_SCENARIO', 'GULL', 'LOCAL_RADIO', 'WATER_PLAN', 'ROUTE_HANDOFF'].includes(x.type))) e.push('ledger: no handoff, dispatch, settlement or advance before the handoff');
    return e;
  }
  function migrate(record) {
    try {
      if (!isObj(record) || record.schema !== SCHEMA) return { ok: false, migrated: false, from: null, errors: ['not a Campaign State'], state: null };
      const st = clone(record);
      if (st.version === VERSION) return { ok: true, migrated: false, from: VERSION, errors: [], state: st };
      const from = st.version;
      /* 5 → 6: day work belongs to its route. A Schema 5 voyage on another route was given Outer Pelagic's operational
         tasks when its day opened; they are taken away only if nobody was ever sent to them (no performer, no settlement,
         no result). Anything that was used is a record and is not rewritten: the state is refused instead. */
      const to6 = x => { if (!isObj(x.ops)) return 'no ops'; const r = routeOf(x);
        for (const id of Object.keys(x.ops)) { const d = OPS_DEFS[id]; if (!d || d.route === r) continue; if (!opUntouched(x.ops[id])) return id + ' of another route was used'; delete x.ops[id]; }
        if ('route_state' in x && JSON.stringify(x.route_state) !== '{}') return 'a route record before Schema 6'; x.route_state = {};   // none existed: nothing to carry
        x.version = 6;
        // a Sherrard Sound day that has not been dispatched yet gets its own work and board; a day already dispatched under
        // Schema 5 had none, and that history is not rewritten
        const L = Number.isInteger(x.voyage && x.voyage.day) && isObj(x.daylog) ? x.daylog[String(x.voyage.day)] : null;
        if (x.transition && isObj(L) && L.dispatch == null) openInnerDay(x, x.voyage.day);
        return null; };
      const chain6 = (x, f) => { const why = to6(x); return why ? { ok: false, migrated: false, from: f, errors: ['5 → 6: ' + why], state: null } : { ok: true, migrated: true, from: f, errors: [], state: x }; };
      if (from === 5) return chain6(st, 5);
      // 4 → 5: the photography state as a voyage that has taken no photograph. Nothing is invented: no photo, no used sheet.
      const to5 = x => { if (!isObj(x.shared) || 'photography' in x.shared) return false; x.shared.photography = newPhotography(); x.version = 5; return true; };
      if (from === 4) return to5(st) ? chain6(st, 4) : { ok: false, migrated: false, from: 4, errors: ['a version 4 state has no photography'], state: null };
      if (st.version !== 3) return { ok: false, migrated: false, from: st.version, errors: ['version ' + String(st.version) + ' cannot be migrated'], state: null };
      if ('ledger' in st) return { ok: false, migrated: false, from: 3, errors: ['a version 3 state has no ledger'], state: null };
      const L = [];
      if (isObj(st.transition) && st.transition.kind === 'DAY_HANDOFF' && Number.isInteger(st.transition.to_day)) L.push(ledgerEntry('handoff:' + st.transition.to_day, 'DAY_HANDOFF', st.transition.to_day));
      ((st.shared && Array.isArray(st.shared.incidents)) ? st.shared.incidents : []).forEach(i => { if (isObj(i) && str(i.id)) L.push(ledgerEntry('incident:' + i.id, 'INCIDENT_REGISTER', i.day)); });
      st.ledger = L; st.version = 4;
      // The Phase 4.2 structures, empty of history: a Schema 3 state has no dispatch, result or settled work after Day 23.
      // What is added is definitions (the tasks approved for the day) and a snapshot of what the state already says.
      st.ops = {}; st.daylog = {};
      if (isObj(st.transition) && Number.isInteger(st.voyage && st.voyage.day) && st.voyage.day >= 24) openDay(st, st.voyage.day);
      if (!to5(st)) return { ok: false, migrated: false, from: 3, errors: ['a version 3 state has no photography'], state: null };   // 3 → 4 → 5 → 6 in one pass
      return chain6(st, 3);
    } catch (x) { return { ok: false, migrated: false, from: null, errors: [String(x && x.message || x)], state: null }; }
  }
  // The dispatch as a transaction for makeController.commit. Pure: reads the state it is handed, changes only the copy.
  function dispatchTransaction(cur, opportunity, plan) {
    const day = isObj(cur) && isObj(cur.voyage) ? cur.voyage.day : null, scope = { day, crew: [] };
    const t = { type: 'DISPATCH', id: null, txn: null, scope, transition: null };
    if (!isObj(cur)) return t;                                                                    // commit answers NOT_ACTIVE
    if (typeof opportunity !== 'string' || !(DISPATCH_OPPORTUNITIES[day] || []).includes(opportunity)) return Object.assign(t, { refuse: 'UNKNOWN_OPPORTUNITY' });
    t.id = t.txn = txnId(day, 'dispatch', opportunity);
    const p = isObj(plan) ? clone(plan) : null;
    t.transition = st => {
      const T = window.VoyageTasks;
      if (!T || typeof T.validatePlan !== 'function' || typeof T.qualifications !== 'function') return { ok: false, reason: 'NO_TASK_RULES' };
      if (!p || !Array.isArray(p.assignments)) return { ok: false, reason: 'NO_PLAN' };
      if (p.day != null && p.day !== day) return { ok: false, reason: 'WRONG_DAY' };
      const r = T.validatePlan(st, { day, assignments: p.assignments });                          // production definitions only
      if (!r.ok) return { ok: false, reason: 'ILLEGAL_PLAN', errors: (r.errors || []).map(x => [x.code, x.crew, x.task].join(':')) };
      // [approved 11-30] Reserve arrangements named with the plan: ids from the fixed table, each only for its day and
      // only while its person really stays in Reserve under THIS plan. Never an assignment.
      const asked = p.arrangements == null ? [] : p.arrangements;
      if (!Array.isArray(asked) || asked.some(a => typeof a !== 'string' || !hasOwn(ARRANGEMENTS, a) || ARRANGEMENTS[a].day !== day) || new Set(asked).size !== asked.length) return { ok: false, reason: 'UNKNOWN_ARRANGEMENT' };
      if (asked.some(a => !(r.free || []).includes(ARRANGEMENTS[a].crew))) return { ok: false, reason: 'ARRANGEMENT_NEEDS_RESERVE' };
      const has = id => Object.prototype.hasOwnProperty.call(st.cores, id) || Object.prototype.hasOwnProperty.call(st.daily, id) || Object.prototype.hasOwnProperty.call(st.ops, id);
      if (!isObj(st.daylog[String(day)])) return { ok: false, reason: 'NO_DAY_RECORD' };
      if (r.assignments.some(a => !has(a.task))) return { ok: false, reason: 'DAY_TASK_RECORD_MISSING' };   // an approved day task the state has no record of
      const q = T.qualifications(st), d = String(day);
      r.assignments.forEach(a => { Object.assign(st.crew[a.crew].days[d], { primary_used: true, confirmed_task: a.task, current_task: a.task, draft_task: null, qualified_for: (q[a.crew] || []).filter(has) }); });
      scope.crew = r.assignments.map(a => a.crew);
      const lock = typeof T.lockState === 'function' ? T.lockState(st) : null, mk = r.assignments.find(a => a.crew === TOOL_SPECIALIST);
      st.daylog[d].dispatch = { opportunity, time: '09:00', assignments: r.assignments.map(a => ({ crew: a.crew, task: a.task })), reserve: (r.free || []).slice(),
        lock: lock ? { state: lock.state, due: lock.due.slice(), chosen: lock.state === 'FREE' ? null : (mk ? mk.task : null) } : null };
      if (asked.length) st.daylog[d].dispatch.arrangements = asked.map(a => ({ id: a, crew: ARRANGEMENTS[a].crew, place: ARRANGEMENTS[a].place, window: ARRANGEMENTS[a].window }));
      return { ok: true, changed: true, always: true, reason: null, state: st, dispatch: { day, opportunity, assignments: r.assignments.map(a => ({ crew: a.crew, task: a.task })), free: (r.free || []).slice() } };
    };
    return t;
  }

  /* ── 10 · Days 24–25: approved tasks, the day log, settlement and the step into the next day (Phase 4.2) ─────────────
     Source: V3.3 Integration Contract and scripts (D24-04, D24-08, D25-03), V3.2 Scene Integration Contract §3–4.
     OPS      state.ops[id]: an operational task approved for a day. O24-ETA (Day 24, carried into Day 25 while open),
              D24-SWELL (Day 24 only), O25-RECV (Day 25, the 11:30 window). One person each. They are records of their
              own: never Daily Tasks (MF_RADIO / WX_LOG stay closed history) and never Cores.
              O24-ETA: DEC-02 (concrete arrival windows) is NOT approved, so a finished reconciliation records
              `window: null`: the work is logged, no arrival window exists, and nothing may call it a verified estimate.
     DAYLOG   state.daylog[day] = { entry, dispatch, settled, results, closed }.
              entry     what the day opened with (Hold 2 three-state, sea-chest stage 1 / resolved): lines
                        such as "before this morning's dispatch" read this, never the live state after the work.
              dispatch  the confirmed 09:00 plan (written by the dispatch transaction), with the Day 25 lock it met.
              results   what the afternoon settlement recorded, in ship-time order (15:30 swell, 15:45 Cores, 16:15
                        arrival estimate). The order of this list is the order of settlement; a screen may show it otherwise.
     SETTLE   `d<day>:settle:afternoon`, once a day, after the dispatch. For each task its day's team actually did:
              Hold 2   Marek in the team: an inspection not yet done is done (performers: Marek, and Sam if he is in the
                       team), then the tool securing (Marek alone) resolves the Core. The Captain is a participant only.
                       Sam without Marek: the inspection (if not done) and the temporary securing (if offered); the
                       Core stays open. Dispatched is not done, done is not resolved: three separate facts.
              Sea-chest (Marek): the stages that remain, in order, in one shift.
              Nothing here moves morale, makes an Incident or decides anything by chance.
              TIMES     15:45 by default. After a noon reassignment (branch 1B): the filter stage at 14:00, Hold 2 at
                        17:30. After the decision to keep the plan: the sea-chest at 16:15.
     WATCH / NOON_DECISION / RADIO   the day's fixed moments (10:30 and 12:00 on Day 24, 11:30 on Day 25): below, each
              with its own rule. daylog[day].watch / .noon / .radio hold what the player may know of them.
     ADVANCE  `advance:<day>`, once, after the day is settled: the next day's empty crew entries, D24-SWELL expires if
              nobody did it, O25-RECV opens on Day 25, the new day's entry snapshot. Day 25 is the last playable day. */
  const LAST_PLAYABLE_DAY = 25;
  const OP_REQ = (...who) => ({ capacity: 1, qualified: Object.fromEntries(who.map(c => [c, 'can do'])), needs_one_of: null });
  /* [Schema 6] Each operational task belongs to the route whose story approved it (`route`). A day opens only the tasks
     of the voyage's committed route: Sherrard Sound never gets Outer Pelagic's work (inner V1.4 contract §1, route
     isolation). Before Schema 6 every route was given these three; migrate() takes them away again from a voyage on
     another route, but only while nobody has touched them. */
  const OPS_DEFS = {
    'O24-ETA':   { id: 'O24-ETA',   route: 'OUTER_PELAGIC', day: 24, last_day: 25, time: '16:15', requirements: OP_REQ('CLAIRE', 'CAPTAIN') },
    'D24-SWELL': { id: 'D24-SWELL', route: 'OUTER_PELAGIC', day: 24, last_day: 24, time: '15:30', requirements: OP_REQ('CLAIRE', 'CAPTAIN', 'SAM') },
    'O25-RECV':  { id: 'O25-RECV',  route: 'OUTER_PELAGIC', day: 25, last_day: 25, time: '11:30', requirements: OP_REQ('CLAIRE', 'CAPTAIN') },
    // [Schema 6] Sherrard Sound's operational candidates (section 12): only those its frozen day board selects are opened
    ...Object.fromEntries([['24-O1', 'SCOPE_OPTICS_24'], ['24-O2', 'SCOPE_TECH_SPARES'], ['24-O3', 'SCOPE_LOG_TIMES_24'], ['24-O4', 'SCOPE_DRY_SMALL_24'],
      ['25-O1', 'SCOPE_WORK_ZONES_25'], ['25-O2', 'SCOPE_SUPPLY_LEDGER_25'], ['25-O3', 'SCOPE_CARGO_ACCESSORY_25'], ['25-O4', 'SCOPE_TECH_SPARES']].map(([id, scope]) => { const day = Number(id.slice(0, 2));
      return [id, { id, route: 'SHERRARD_SOUND', day, last_day: day, time: '15:30', board: true, scope, requirements: OP_REQ('CAPTAIN', 'CLAIRE', 'MAREK', 'SAM') }]; }))
  };
  const routeOf = st => (isObj(st) && isObj(st.voyage) && isObj(st.voyage.route) && st.voyage.route.committed === true ? st.voyage.route.id : null);
  const opUntouched = o => isObj(o) && o.status !== 'DONE' && Array.isArray(o.performers) && !o.performers.length && o.settled == null && o.result == null;
  const OP_STATUS = ['OPEN', 'DONE', 'EXPIRED'];
  /* [4.2 dynamic loop · V3.3 contract §2–4] The physical event, and the records of what was seen of it, are different things.
     H2_SHIFT   the world event: crate H2-01 stands a little past Sam's Day 23 chalk line. No measurement, no damage.
                Written to world.events (never to knowledge, the day log, the ledger id or a result).
     SAM_NOTE   Sam's 10:30 report, filed only if he was really there (his swell watch near Hold 2, or his Reserve passage).
     DELAYED_NOTE  Marek's Day 25 observation during real Hold 2 work, only if nobody had reported the event. */
  const H2_SHIFT = { id: 'H2_CRATE_SHIFT_D24_1030', day: 24, time: '10:30' };
  const SAM_NOTE = 'EV_D24_SAM_CARGO_NOTE', DELAYED_NOTE = 'EV_D25_H2_DELAYED_OBSERVATION';
  // The contexts a route's scene may name for the 10:30 watch. The scene gives the name; what it means is fixed here.
  const WATCH_CONTEXTS = { OFFSHORE_ROLL_D24: { day: 24, txn: 'd24:watch:1030', event: H2_SHIFT } };
  /* [approved 2026-11-30] Reserve arrangements: something the Captain may ask of a person who stays in Reserve, named
     with the 09:00 plan. Default: not asked. Reserve alone never puts anyone anywhere.
       SAM_RESERVE_PASSAGE  Sam passes the Hold 2 companionway during the morning. It is kept in the day's dispatch
         record, and at 10:30 his passage is written to the watch record (whether or not anything happened there).
         It is no assignment: his primary assignment stays unused, no task or stage is done, nothing is repaired, and
         morale is untouched. If the plan sends him to a task, it cannot be asked. */
  const ARRANGEMENTS = { SAM_RESERVE_PASSAGE: { day: 24, crew: 'SAM', place: 'HOLD2_COMPANIONWAY', window: 'MORNING' } };
  const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const arrangementsOn = day => Object.keys(ARRANGEMENTS).filter(a => ARRANGEMENTS[a].day === day).map(a => Object.assign({ id: a }, ARRANGEMENTS[a]));
  const NOON_CHOICES = ['KEEP', 'REASSIGN'];
  const RADIO_FIRST = ['RECEIVING_NOW', 'TENTATIVE'], RADIO_SECOND = ['1', '2'];
  // What each outcome of the 11:30 call commits the ship to (contract §4). B2 / C2: contact made, nothing promised.
  const RADIO_COMMITMENTS = { A1: ['DAY26_ETA_REVIEW_CALL', 'PROMPT_NOTICE_ON_MATERIAL_SHIFT'], A2: ['DAY26_ROSTER_CALLBACK'], B1: ['DAY26_ROSTER_CALLBACK'], C1: ['DAY26_ROSTER_CALLBACK'], B2: [], C2: [] };
  const RADIO_ARRANGEMENT = { A1: 'COORDINATION_ACCEPTED', A2: 'PROVISIONAL_HOLD', B1: 'PROVISIONAL_HOLD', C1: 'PROVISIONAL_HOLD', B2: 'NONE', C2: 'NONE' };
  const stageOf = (core, id) => core.stages.find(x => x.id === id);
  const h2State = st => (st.cores.HOLD2 && st.cores.HOLD2.resolved === true ? 'TOOL_SECURED_RESOLVED' : st.knowledge.hold2.inspected === true ? 'INSPECTED_UNRESOLVED' : 'NOT_INSPECTED');
  function entrySnapshot(st) {
    const H = st.cores.HOLD2, S = st.cores.SEA_CHEST;
    return { h2: H ? h2State(st) : null, h2_legacy: !!(H && H.lifecycle === 'LEGACY_EXCLUDED'), h2_inspected_by_sam: !!(H && (stageOf(H, 'INSPECT_SUPPORTS') || { performers: [] }).performers.includes('SAM')),
      sc_stage1: !!(S && (stageOf(S, 'CLEAN_FILTER') || {}).state === 'DONE'), sc_resolved: !!(S && S.resolved === true),
      eta_done: !!(st.ops && st.ops['O24-ETA'] && st.ops['O24-ETA'].status === 'DONE') };
  }
  // Opens a day in the state handed in (a copy): the tasks approved to start that day, and its log with the entry snapshot.
  function openDay(st, day) {
    if (!isObj(st.ops)) st.ops = {}; if (!isObj(st.daylog)) st.daylog = {};
    Object.values(OPS_DEFS).forEach(d => { if (!d.board && d.route === routeOf(st) && d.day <= day && d.last_day >= day && !st.ops[d.id]) st.ops[d.id] = { id: d.id, kind: 'OPERATIONAL', day: d.day, last_day: d.last_day, requirements: clone(d.requirements), status: 'OPEN', performers: [], settled: null, result: null }; });
    st.daylog[String(day)] = { entry: entrySnapshot(st), dispatch: null, settled: false, results: [], closed: false };
    openInnerDay(st, day);                                       // [Schema 6] Sherrard Sound's own work and frozen board (section 12)
  }
  function dayProblems(st) {
    const e = [];
    if (!isObj(st.ops) || !isObj(st.daylog)) return ['ops / daylog: not objects'];
    Object.keys(st.ops).forEach(id => { const o = st.ops[id], d = OPS_DEFS[id];
      if (!d || !isObj(o) || o.id !== id || o.kind !== 'OPERATIONAL') return e.push('ops: unknown or malformed task ' + id);
      if (d.route !== routeOf(st)) e.push(id + ': belongs to another route');
      if (d.board && !(isObj(st.daylog[String(d.day)]) && isObj(st.daylog[String(d.day)].board) && st.daylog[String(d.day)].board.operational.includes(id))) e.push(id + ': not on its day’s frozen board');
      if (o.day !== d.day || o.last_day !== d.last_day || JSON.stringify(serialize(o.requirements)) !== JSON.stringify(serialize(d.requirements))) e.push(id + ': not the approved definition');
      if (!OP_STATUS.includes(o.status)) e.push(id + ': status');
      if ((o.status === 'DONE') !== (isObj(o.settled) && o.performers.length === 1)) e.push(id + ': done exactly when settled with one performer');
      if (o.performers.some(p => !Object.prototype.hasOwnProperty.call(d.requirements.qualified, p))) e.push(id + ': performer without the qualification');
      if (id === 'O24-ETA' && o.result && o.result.window != null) e.push('O24-ETA: no arrival window is approved (DEC-02)'); });
    const day = st.voyage && st.voyage.day;
    Object.keys(st.daylog).forEach(d => { const L = st.daylog[d], n = Number(d);
      if (!isObj(L) || !isObj(L.entry) || !Array.isArray(L.results) || typeof L.settled !== 'boolean' || typeof L.closed !== 'boolean') return e.push('daylog ' + d + ': malformed');
      if (!Number.isInteger(n) || n < 24 || (Number.isInteger(day) && n > day)) e.push('daylog ' + d + ': not a day played after the handoff');
      const has = id => (Array.isArray(st.ledger) ? st.ledger : []).some(x => isObj(x) && x.id === id);
      if ((L.dispatch != null) !== has('d' + d + ':dispatch:morning')) e.push('daylog ' + d + ': dispatch record and ledger disagree');
      if (L.settled !== has('d' + d + ':settle:afternoon')) e.push('daylog ' + d + ': settlement and ledger disagree');
      if (L.closed !== has('advance:' + (n + 1))) e.push('daylog ' + d + ': closed exactly when the next day was entered');
      if (L.settled && !L.dispatch) e.push('daylog ' + d + ': settled without a dispatch');
      if (!L.settled && L.results.length) e.push('daylog ' + d + ': results before the settlement');
      if (isObj(L.dispatch) && 'arrangements' in L.dispatch && (!Array.isArray(L.dispatch.arrangements) || L.dispatch.arrangements.some(a => !isObj(a) || !hasOwn(ARRANGEMENTS, a.id) || ARRANGEMENTS[a.id].day !== n || a.crew !== ARRANGEMENTS[a.id].crew || !(L.dispatch.reserve || []).includes(a.crew)))) e.push('daylog ' + d + ': an arrangement for someone who was not in Reserve');
      // [4.2 dynamic loop] the day's fixed moments: each record exists exactly when its transaction is in the ledger
      [['watch', 'd' + d + ':watch:1030'], ['noon', 'd' + d + ':noon:decision'], ['radio', 'd' + d + ':radio:1130']].forEach(([k, id]) => { if ((L[k] != null) !== has(id)) e.push('daylog ' + d + ': ' + k + ' record and ledger disagree'); });
      const kev = id => ((st.knowledge && st.knowledge.evidence) || []).filter(x => x.id === id).length;
      if (isObj(L.watch)) { const r = L.watch.report;
        if (r != null && (!isObj(r) || r.evidence !== SAM_NOTE || r.actor !== 'SAM' || !['SWELL_NEAR_H2', 'RESERVE_PASSAGE'].includes(r.source) || !isObj(L.watch.passage) || L.watch.passage.basis !== r.source
          || !isObj(st.knowledge.hold2.reference) || r.reference !== st.knowledge.hold2.reference.evidence || !(st.world.events || []).length)) e.push('daylog ' + d + ': Sam’s 10:30 report without a real observation');
        if (isObj(r) && r.source === 'RESERVE_PASSAGE' && !((L.dispatch || {}).arrangements || []).some(a => a.id === 'SAM_RESERVE_PASSAGE')) e.push('daylog ' + d + ': a Reserve passage nobody arranged');
        if ((r != null) !== (kev(SAM_NOTE) === 1)) e.push('daylog ' + d + ': Sam’s cargo note is filed exactly once, and only with his report'); }
      if (isObj(L.noon)) {
        if (L.noon.branch !== '1B' || !NOON_CHOICES.includes(L.noon.choice) || !isObj(L.watch) || !L.watch.report) e.push('daylog ' + d + ': a noon decision without Sam’s report');
        // [12-01] the decision's own record is the handover; the legacy allowance fields are not part of it any more
        if (L.noon.choice === 'REASSIGN' && !isObj(L.noon.handover)) e.push('daylog ' + d + ': a reassignment without its handover'); }
      if (isObj(L.radio) && (L.radio.actor == null) !== (L.radio.outcome === 'NOT_CONTACTED')) e.push('daylog ' + d + ': radio outcome and operator disagree'); });
    // [12-07] deck stowing: one stow record per stowed scope, never for unfinished scope; synced only by Claire's own
    // stowing or by the 25-O2 sync of the scope frozen with its board
    // [review 12-07] the freshwater confirmation exists exactly with its transaction, like every other route step
    { const Fw = isObj(st.cores) ? st.cores.FRESHWATER_PLAN : null, conf = !!(Fw && isObj(Fw.plan) && Fw.plan.confirmed != null);
      if (conf !== (Array.isArray(st.ledger) && st.ledger.some(x => isObj(x) && x.id === 'd25:water:confirm'))) e.push('FRESHWATER_PLAN: a confirmed plan exactly with its d25:water:confirm transaction'); }
    const Dk = isObj(st.cores) ? st.cores.DECK_TIDY : null;
    if (Dk) { const done = Dk.stages.filter(x => x.state === 'DONE').map(x => x.id), sw = isObj(Dk.stow) ? Dk.stow : {};
      if (Object.keys(sw).sort().join() !== done.slice().sort().join()) e.push('DECK_TIDY: a stow record exactly for each stowed scope');
      done.forEach(id => { const r = sw[id], O2 = st.ops['25-O2'];
        if (!isObj(r) || r.access !== DECK_ACCESS[r.by] || r.equipment_arranged !== (r.by === 'MAREK') || typeof r.ledger_synced !== 'boolean') return e.push('DECK_TIDY.' + id + ': stow record');
        if (r.ledger_synced && !(r.synced_by === r.by && DECK_LEDGER_SYNC[r.by]) && !(isObj(O2) && O2.status === 'DONE' && r.synced_by === O2.performers[0] && (O2.ledger_scope || []).includes(id))) e.push('DECK_TIDY.' + id + ': synced without a sync'); }); }
    if (((st.knowledge && st.knowledge.evidence) || []).filter(x => x.id === DELAYED_NOTE).length > 1) e.push('the delayed Hold 2 observation is filed at most once');
    { const own = (Object.values(BRIEFINGS).find(B => B.route === routeOf(st)) || { report: { evidence: JONAS_NOTE } }).report.evidence;   // [Schema 6] each route's own record of the night watch
      const all = (isObj(st.knowledge) && Array.isArray(st.knowledge.evidence) ? st.knowledge.evidence : []).filter(x => isObj(x) && Object.values(BRIEFINGS).some(B => B.report.evidence === x.id));
      const jn = all.filter(x => x.id === own), led = (Array.isArray(st.ledger) ? st.ledger : []).some(x => isObj(x) && x.id === 'd24:briefing:0745');
      if (jn.length > 1 || all.length !== jn.length || (jn.length === 1) !== led) e.push('Jonas’s watch report is filed exactly once, by the 07:45 report of the route');
      (Array.isArray(st.commitments) ? st.commitments : []).forEach(c => { if (isObj(c) && c.id === 'commit_radio' && c.status === 'MISSED' && (!led || !isObj(c.closed) || c.closed.day !== 24)) e.push('commit_radio: MISSED only as closed by the 07:45 report');
        if (isObj(c) && c.id === 'commit_radio' && c.status === 'KEPT') e.push('commit_radio: KEPT needs an approved received report (DEC-05), which does not exist'); }); }
    if (((st.knowledge && st.knowledge.evidence) || []).some(x => x.id === DELAYED_NOTE) && (((st.knowledge.evidence) || []).some(x => x.id === SAM_NOTE) || !(st.world.events || []).length)) e.push('a delayed observation needs an event nobody had reported');
    if (!st.transition && (Object.keys(st.ops).length || Object.keys(st.daylog).length)) e.push('ops / daylog: nothing before the handoff');
    return e;
  }
  // The afternoon settlement as a transaction. Pure.
  function settleTransaction(cur, opportunity) {
    const day = isObj(cur) && isObj(cur.voyage) ? cur.voyage.day : null, t = { type: 'SETTLE', id: null, txn: null, scope: { day }, transition: null };
    if (!isObj(cur)) return t;
    if (opportunity !== 'afternoon' || !Number.isInteger(day) || day < 24 || day > LAST_PLAYABLE_DAY) return Object.assign(t, { refuse: 'UNKNOWN_OPPORTUNITY' });
    t.id = t.txn = txnId(day, 'settle', opportunity);
    t.transition = st => {
      const d = String(day), L = st.daylog[d];
      if (!isObj(L) || !L.dispatch) return { ok: false, reason: 'NOT_DISPATCHED' };
      const order = Object.keys(st.crew), team = id => order.filter(c => st.crew[c].days[d].current_task === id), res = [];
      const done = (core, sid, performers, participants, time) => Object.assign(stageOf(core, sid), { state: 'DONE', performers: performers.slice(), participants: participants.slice(), day, time });
      const close = core => { core.remaining = core.stages.filter(x => x.state === 'NOT_DONE').map(x => x.id); };
      // [4.2 dynamic loop] The noon decision of branch 1B changes when the work is signed off, never what counts as done:
      //   REASSIGN  Marek closes the filter stage at 14:00, hands over at 14:10, and his Hold 2 work is reported at 17:30
      //   KEEP      Marek finishes the sea-chest; reported at 16:15
      const noon = isObj(L.noon) ? L.noon : null, handover = !!(noon && noon.choice === 'REASSIGN'), hTime = handover ? '17:30' : '15:45', sTime = noon && noon.choice === 'KEEP' ? '16:15' : '15:45';
      // Hold 2 (15:45; 17:30 after a noon handover)
      const H = st.cores.HOLD2, hT = team('HOLD2');
      if (H && H.lifecycle === 'OPEN' && hT.length) {
        const k = st.knowledge.hold2, did = [], insp = stageOf(H, 'INSPECT_SUPPORTS'), temp = stageOf(H, 'TEMPORARY_SECURE'), tool = stageOf(H, 'TOOL_SECURE');
        const marek = hT.includes(TOOL_SPECIALIST), sam = hT.includes('SAM');
        if ((marek || sam) && insp.state !== 'DONE') { done(H, 'INSPECT_SUPPORTS', hT.filter(c => c === 'SAM' || c === TOOL_SPECIALIST), hT, hTime); did.push('INSPECT_SUPPORTS');
          Object.assign(k, { inspected: true, looseness_observed: true, crate_exterior_checked: k.crate_exterior_checked == null ? true : k.crate_exterior_checked, tool_secured: false }); }
        if (marek) { done(H, 'TOOL_SECURE', [TOOL_SPECIALIST], hT, hTime); did.push('TOOL_SECURE'); if (temp.state === 'NOT_DONE') temp.state = 'NOT_REQUIRED';
          Object.assign(k, { tool_secured: true, cargo_state: 'FITTINGS_RESECURED' }); close(H); Object.assign(H, { resolved: true, resolution_basis: 'TOOL_SECURED', lifecycle: 'RESOLVED' }); }
        else if (sam && temp.state !== 'DONE' && insp.state === 'DONE') { done(H, 'TEMPORARY_SECURE', ['SAM'], hT, hTime); did.push('TEMPORARY_SECURE');
          Object.assign(k, { temporary_securing: 'HAND_TIGHTENED', cargo_state: 'HAND_TIGHTENED' }); close(H); H.resolution_basis = 'TEMPORARY_SECURING_ONLY'; }
        const row = { time: hTime, task: 'HOLD2', stages: did, team: hT, performers: marek ? (did.includes('INSPECT_SUPPORTS') && sam ? ['SAM', TOOL_SPECIALIST] : [TOOL_SPECIALIST]) : ['SAM'], outcome: H.resolved === true ? 'RESOLVED' : 'OPEN' };
        /* [contract §3] Delayed discovery: Marek, doing real tool work at the frame today, sees that H2-01 is not on Sam's
           Day 23 line. Only if the event happened, nobody reported it, and the Day 23 reference exists. Being dispatched
           is not enough: this is inside the settled work. It files one record and changes nothing else: no measurement,
           no damage, no time of movement, and nothing about Day 24 is rewritten. */
        const ref = k.reference || null, ev = st.knowledge.evidence;
        if (marek && did.includes('TOOL_SECURE') && ref && (st.world.events || []).some(x => x.id === H2_SHIFT.id) && !ev.some(x => x.id === SAM_NOTE || x.id === DELAYED_NOTE)) {
          ev.push({ id: DELAYED_NOTE, type: 'EVIDENCE', origin: 'HOLD2', phase: null, place: 'HOLD2', t: null, day, time: hTime, actor: TOOL_SPECIALIST, source: 'H2_TOOL_WORK', reference: ref.evidence });
          row.observed = [DELAYED_NOTE]; }
        if (did.length) res.push(row);
      }
      // Sea-chest (15:45)
      const S = st.cores.SEA_CHEST, sT = team('SEA_CHEST');
      if (S && S.lifecycle === 'OPEN' && sT.includes(TOOL_SPECIALIST)) {
        const did = S.stages.filter(x => x.state === 'NOT_DONE').map(x => x.id);
        did.forEach(sid => done(S, sid, [TOOL_SPECIALIST], sT, sTime)); close(S);
        Object.assign(S, { resolved: true, resolution_basis: 'BOTH_STAGES_DONE', lifecycle: 'RESOLVED' });
        if (did.length) res.push({ time: sTime, task: 'SEA_CHEST', stages: did, team: sT, performers: [TOOL_SPECIALIST], outcome: 'RESOLVED' });
      } else if (S && S.lifecycle === 'OPEN' && handover && noon.handover.from === 'SEA_CHEST') {
        // The stage Marek closed before he left (14:00). The cooling-flow check was not started: the Core stays open.
        // [final review R2] It is SIGNED at the 14:00 handover (stageHandoverTransaction). Here it is only listed with the
        // day's results. A state saved before that transaction existed, and already past 14:00, has the stage still open:
        // it is signed here, once, with the same 14:00 record. Either way the stage is settled exactly once.
        const f = stageOf(S, 'CLEAN_FILTER'), at = noon.handover.stage_signed_at;
        if (f.state === 'NOT_DONE') { done(S, 'CLEAN_FILTER', [TOOL_SPECIALIST], [TOOL_SPECIALIST], at); close(S); S.resolution_basis = 'COOLING_FLOW_NOT_CHECKED'; }
        if (f.state === 'DONE' && f.day === day && f.time === at) res.push({ time: at, task: 'SEA_CHEST', stages: ['CLEAN_FILTER'], team: [TOOL_SPECIALIST], performers: [TOOL_SPECIALIST], outcome: 'OPEN' });
      }
      // Operational tasks at their own times
      Object.values(st.ops).forEach(o => { const who = team(o.id), def = OPS_DEFS[o.id];
        if (def.board || o.status !== 'OPEN' || who.length !== 1 || o.id === 'O25-RECV') return;   // [Schema 6] board tasks: section 12       // the 11:30 radio window is its own decision, not afternoon work
        Object.assign(o, { status: 'DONE', performers: who.slice(), settled: { day, time: def.time }, result: o.id === 'O24-ETA' ? { window: null, window_status: 'NOT_APPROVED' } : { evidence: 'EV_D24_SWELL_OBS' } });
        res.push({ time: def.time, task: o.id, stages: [], team: who, performers: who.slice(), outcome: 'DONE' }); });
      if (routeOf(st) === 'SHERRARD_SOUND') innerSettle(st, day, team, res);               // [Schema 6] the route's own work (section 12)
      res.sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0));
      L.settled = true; L.results = res;
      return { ok: true, changed: true, always: true, reason: null, state: st, results: res };
    };
    return t;
  }
  /* [4.2 dynamic loop] 10:30 on Day 24 (contract §2). One transaction, recorded under the same id whether or not anything
     happened, so neither the ledger nor the answer tells. Two separate questions:
       THE EVENT   happens when all of these are records: the Day 23 chalk reference with Sam's provenance; Hold 2 was
                   INSPECTED_UNRESOLVED when the day began and still is; the named context (the route's offshore roll);
                   Marek was NOT dispatched to Hold 2 at 09:00 (his tool work had begun). It goes to world.events.
       THE REPORT  exists only if Sam was there: sent to the swell watch (kept near Hold 2), or left in Reserve at 09:00
                   AND asked at 09:00 to pass the Hold 2 companionway (the SAM_RESERVE_PASSAGE arrangement in the
                   dispatch record; his passage is written to the day log whether or not anything happened).
                   Otherwise: no report. The event then stays in the hidden world and nothing shows it.
     Nothing here settles work, uses an assignment, moves morale or measures the crate. */
  function watchTransaction(cur, context, contexts) {
    const day = isObj(cur) && isObj(cur.voyage) ? cur.voyage.day : null, t = { type: 'WATCH', id: null, txn: null, scope: { day }, transition: null };
    if (!isObj(cur)) return t;
    const table = isObj(contexts) ? contexts : WATCH_CONTEXTS;
    const X = typeof context === 'string' && Object.prototype.hasOwnProperty.call(table, context) ? table[context] : null;
    if (!X || X.day !== day) return Object.assign(t, { refuse: 'UNKNOWN_OPPORTUNITY' });
    t.id = t.txn = X.txn;
    t.transition = st => {
      const d = String(day), L = st.daylog[d];
      if (!isObj(L) || !L.dispatch) return { ok: false, reason: 'NOT_DISPATCHED' };
      if (L.settled) return { ok: false, reason: 'DAY_ALREADY_SETTLED' };
      const sentTo = c => (L.dispatch.assignments.find(a => a.crew === c) || { task: null }).task, ref = isObj(st.knowledge.hold2.reference) ? st.knowledge.hold2.reference : null;
      const occurs = !!ref && L.entry.h2 === 'INSPECTED_UNRESOLVED' && h2State(st) === 'INSPECTED_UNRESOLVED' && sentTo(TOOL_SPECIALIST) !== 'HOLD2';
      const source = sentTo('SAM') === 'D24-SWELL' ? 'SWELL_NEAR_H2' : (L.dispatch.arrangements || []).some(a => a.id === 'SAM_RESERVE_PASSAGE') && (L.dispatch.reserve || []).includes('SAM') ? 'RESERVE_PASSAGE' : null;
      L.watch = { time: X.event.time, passage: source ? { crew: 'SAM', place: 'HOLD2_COMPANIONWAY', basis: source } : null, report: null };
      if (occurs) st.world.events = (Array.isArray(st.world.events) ? st.world.events : []).concat([clone(X.event)]);
      if (occurs && source) {
        L.watch.report = { evidence: SAM_NOTE, day, time: X.event.time, actor: 'SAM', source, reference: ref.evidence };
        st.knowledge.evidence.push({ id: SAM_NOTE, type: 'EVIDENCE', origin: 'HOLD2', phase: null, place: 'HOLD2_COMPANIONWAY', t: null, day, time: X.event.time, actor: 'SAM', source, reference: ref.evidence });
      }
      return { ok: true, changed: true, always: true, reason: null, state: st };
    };
    return t;
  }
  /* [final review R1, R3] The 07:45 morning report of Day 24 (V3.3 script D24-02; V3.2 contract §6.3). A named moment, as
     the 10:30 watch is: it takes a name, never a state or a result. Two things are true by then and are put on record:
       JONAS'S WATCH REPORT   what he says at the briefing is filed once as EV_D24_JONAS_D24: a surface observation from
                              the night watch (about 03:00), reported at 07:45. Nothing measured, nothing about the engine.
       THE 06:30 CHECK-IN     the appointment Claire made on Day 23 (commit_radio), if this voyage HAS one and it is still
                              PENDING, is closed as MISSED: its window has passed and no approved report was received.
                              A voyage without the appointment gets none. KEPT needs an approved received report, which
                              does not exist (DEC-05): no report, no reading and no weather is written anywhere.
     Day 23's settlement is not touched: the commitment keeps its Day 23 source; only its status and its closing are new. */
  const JONAS_NOTE = 'EV_D24_JONAS_D24';
  const BRIEFINGS = { OUTER_D24_0745: { day: 24, time: '07:45', route: 'OUTER_PELAGIC',
    report: { evidence: JONAS_NOTE, actor: 'JONAS', source: 'NIGHT_WATCH', place: 'WHEELHOUSE', observed_at: '03:00' },
    checkin: { commitment: 'commit_radio', window: '06:30' } },
    // [Schema 6] Sherrard Sound's handover (inner V1.4 SS-D24-02): Jonas's report of the night inside the sound, its own
    // record; no time of observation is stated in it. The 06:30 appointment closes the same way (DEC-05 is not approved).
    INNER_D24_0745: { day: 24, time: '07:45', route: 'SHERRARD_SOUND',
      report: { evidence: 'EV_SS_D24_JONAS_WATCH', actor: 'JONAS', source: 'NIGHT_WATCH', place: 'WHEELHOUSE', observed_at: null },
      checkin: { commitment: 'commit_radio', window: '06:30' } } };
  function briefingTransaction(cur, name) {
    const day = isObj(cur) && isObj(cur.voyage) ? cur.voyage.day : null, t = { type: 'BRIEFING', id: null, txn: null, scope: { day }, transition: null };
    if (!isObj(cur)) return t;
    const X = typeof name === 'string' && Object.prototype.hasOwnProperty.call(BRIEFINGS, name) ? BRIEFINGS[name] : null;
    if (!X || X.day !== day) return Object.assign(t, { refuse: 'UNKNOWN_OPPORTUNITY' });
    t.id = t.txn = 'd' + X.day + ':briefing:' + X.time.replace(':', '');
    t.transition = st => {
      if (!isObj(st.voyage.route) || st.voyage.route.id !== X.route) return { ok: false, reason: 'OTHER_ROUTE' };
      const ev = st.knowledge.evidence, R = X.report;
      if (!ev.some(x => x.id === R.evidence)) ev.push({ id: R.evidence, type: 'EVIDENCE', origin: 'WATCH', phase: null, place: R.place, t: null, day: X.day, time: X.time, actor: R.actor, source: R.source, reference: null, observed_at: R.observed_at });
      const c = (st.commitments || []).find(x => x.id === X.checkin.commitment && x.status === 'PENDING' && x.day === X.day && x.time === X.checkin.window);
      if (c) Object.assign(c, { status: 'MISSED', closed: { day: X.day, time: X.time, window: X.checkin.window, basis: 'WINDOW_PASSED_NO_REPORT_RECEIVED' } });
      return { ok: true, changed: true, always: true, reason: null, state: st };
    };
    return t;
  }
  /* [final review R2] 14:00 on Day 24 after a noon REASSIGN: Marek signs the sea-chest filter stage before he goes to
     Hold 2 (the handover the noon decision recorded: stage_signed_at). Only that stage; the cooling-flow check stays
     NOT_DONE and the Core stays open. It decides nothing: the noon decision is as it was. */
  function stageHandoverTransaction(cur) {
    const day = isObj(cur) && isObj(cur.voyage) ? cur.voyage.day : null, t = { type: 'STAGE_HANDOVER', id: null, txn: null, scope: { day }, transition: null };
    if (!isObj(cur)) return t;
    if (day !== 24) return Object.assign(t, { refuse: 'UNKNOWN_OPPORTUNITY' });
    t.id = t.txn = 'd24:handover:1400';
    t.transition = st => {
      const L = st.daylog['24'], h = isObj(L) && isObj(L.noon) && L.noon.choice === 'REASSIGN' ? L.noon.handover : null, S = st.cores.SEA_CHEST;
      if (!h || h.from !== 'SEA_CHEST' || L.settled) return { ok: false, reason: 'NO_HANDOVER_OPEN' };
      const f = S && S.lifecycle === 'OPEN' ? stageOf(S, 'CLEAN_FILTER') : null;
      if (!f || f.state !== 'NOT_DONE') return { ok: false, reason: 'NOTHING_TO_SIGN' };
      Object.assign(f, { state: 'DONE', performers: [h.crew], participants: [h.crew], day: 24, time: h.stage_signed_at });
      S.remaining = S.stages.filter(x => x.state === 'NOT_DONE').map(x => x.id); S.resolution_basis = 'COOLING_FLOW_NOT_CHECKED';
      return { ok: true, changed: true, always: true, reason: null, state: st };
    };
    return t;
  }
  /* [4.2 dynamic loop] Noon on Day 24, branch 1B (contract §2). The branch is gated by INFORMATION: Sam's filed 10:30
     report, Marek sent to the sea-chest at 09:00, Hold 2 still inspected and unresolved. Never by the event itself.
     A choice exists while the filter stage was still open this morning (the handover closes it at 14:00) and the
     event has not been answered: once, like every decision. [12-01] A Day 23 reassignment does not close it: there
     is no shared allowance (see REASSIGNMENT). Marek in Reserve is not this branch: no first assignment is granted at noon. */
  function noonOptions(st) {
    const none = { branch: null, choice: false, decided: null };
    if (!isObj(st) || !isObj(st.voyage) || st.voyage.day !== 24 || !isObj(st.daylog)) return none;
    const L = st.daylog['24']; if (!isObj(L) || !L.dispatch) return none;
    const marek = (L.dispatch.assignments.find(a => a.crew === TOOL_SPECIALIST) || {}).task;
    const is1B = !!(isObj(L.watch) && L.watch.report) && marek === 'SEA_CHEST' && L.entry.h2 === 'INSPECTED_UNRESOLVED';
    if (!is1B) return none;
    return { branch: '1B', choice: !L.entry.sc_stage1 && !L.noon && !L.settled, decided: isObj(L.noon) ? L.noon.choice : null };
  }
  function noonTransaction(cur, choice) {
    const day = isObj(cur) && isObj(cur.voyage) ? cur.voyage.day : null, t = { type: 'NOON_DECISION', id: null, txn: null, scope: { day, crew: TOOL_SPECIALIST }, transition: null };
    if (!isObj(cur)) return t;
    if (day !== 24 || !NOON_CHOICES.includes(choice)) return Object.assign(t, { refuse: 'UNKNOWN_OPPORTUNITY' });
    t.id = t.txn = 'd24:noon:decision';
    t.transition = st => {
      const o = noonOptions(st), L = st.daylog['24'];
      if (o.branch !== '1B' || !o.choice) return { ok: false, reason: 'NO_DECISION_OPEN' };
      L.noon = { time: '12:00', branch: '1B', choice };
      if (choice === 'REASSIGN') {
        const m = st.crew[TOOL_SPECIALIST].days['24'];
        if (m.current_task !== 'SEA_CHEST' || !m.qualified_for.includes('HOLD2')) return { ok: false, reason: 'NOT_REASSIGNABLE' };
        Object.assign(m, { current_task: 'HOLD2', interrupted_from: 'SEA_CHEST' });
        L.noon.handover = { crew: TOOL_SPECIALIST, from: 'SEA_CHEST', to: 'HOLD2', stage_signed_at: '14:00', transfer_at: '14:10' };
      }
      return { ok: true, changed: true, always: true, reason: null, state: st };
    };
    return t;
  }
  /* [4.2 dynamic loop] 11:30 on Day 25: the Northlight radio window (contract §4).
     OWNER     whoever the 09:00 dispatch sent to O25-RECV (CLAIRE or CAPTAIN). Nobody: the window passes in silence
               (NOT_CONTACTED, no commitment). Nobody is given the radio at 11:30.
     SNAPSHOT  what is true about the arrival estimate AT THE CALL: the reconciliation done before today, started at 09:00
               (not finished: it settles at 16:15), or not started; and whether an approved window exists. DEC-02 is
               not approved, so `verified` is false and `window` null in every game, and route A cannot be reached.
               Work that was done is not a verified number, and the Day 28 07:30 deadline is never an estimate.
     ANSWERS   { first: RECEIVING_NOW | TENTATIVE, second: '1' | '2' }. RECEIVING_NOW goes to A only with a verified
               window, otherwise B; TENTATIVE to C. The outcome (B1, C2, ...) fixes the commitments, exactly as approved. */
  function radioFacts(st) {
    if (!isObj(st) || !isObj(st.voyage) || st.voyage.day !== 25 || !isObj(st.daylog)) return null;
    const L = st.daylog['25']; if (!isObj(L) || !L.dispatch) return null;
    const sent = task => (L.dispatch.assignments.find(a => a.task === task) || { crew: null }).crew, eta = (st.ops || {})['O24-ETA'] || {};
    const before = eta.status === 'DONE' && isObj(eta.settled) && eta.settled.day < 25, window = before && isObj(eta.result) && eta.result.window != null ? eta.result.window : null;
    return { owner: sent('O25-RECV'), eta_work: before ? 'DONE_BEFORE_TODAY' : sent('O24-ETA') ? 'STARTED_0900' : 'NOT_STARTED', verified: window != null, window, rough: false, decided: isObj(L.radio) ? L.radio.outcome : null };
  }
  function radioTransaction(cur, answers) {
    const day = isObj(cur) && isObj(cur.voyage) ? cur.voyage.day : null, t = { type: 'RADIO', id: null, txn: null, scope: { day }, transition: null };
    if (!isObj(cur)) return t;
    if (day !== 25) return Object.assign(t, { refuse: 'UNKNOWN_OPPORTUNITY' });
    t.id = t.txn = 'd25:radio:1130';
    const a = isObj(answers) ? { first: answers.first, second: answers.second } : null;
    t.transition = st => {
      const f = radioFacts(st), L = st.daylog['25'];
      if (!f) return { ok: false, reason: 'NOT_DISPATCHED' };
      if (L.settled) return { ok: false, reason: 'DAY_ALREADY_SETTLED' };
      const at = { eta_work: f.eta_work, verified: f.verified, window: f.window, rough: f.rough };
      if (!f.owner) {
        if (a) return { ok: false, reason: 'NO_RADIO_OPERATOR' };
        L.radio = { time: '11:30', actor: null, route: null, outcome: 'NOT_CONTACTED', arrangement: 'NONE', commitments: [], eta_at_call: at };
        return { ok: true, changed: true, always: true, reason: null, state: st };
      }
      if (!a || !RADIO_FIRST.includes(a.first) || !RADIO_SECOND.includes(a.second)) return { ok: false, reason: 'NO_ANSWER' };
      const route = a.first === 'TENTATIVE' ? 'C' : f.verified ? 'A' : 'B', outcome = route + a.second, made = RADIO_COMMITMENTS[outcome];
      L.radio = { time: '11:30', actor: f.owner, first: a.first, route, outcome, arrangement: RADIO_ARRANGEMENT[outcome], commitments: made.slice(), eta_at_call: at };
      made.forEach(id => { if (!st.commitments.some(c => c.id === id)) st.commitments.push({ id, kind: id === 'PROMPT_NOTICE_ON_MATERIAL_SHIFT' ? 'NOTICE_IF_CHANGED' : 'RADIO_CALLBACK', day: id === 'PROMPT_NOTICE_ON_MATERIAL_SHIFT' ? null : 26, time: null, time_basis: null, with: 'Northlight Station', text_key: null,
        source: { task: 'O25-RECV', day: 25, by: f.owner }, status: 'PENDING' }); });
      const o = st.ops['O25-RECV'];
      if (o && o.status === 'OPEN') { o.result = { contact: 'MADE', outcome, arrangement: RADIO_ARRANGEMENT[outcome] };
        if (outcome === 'A1') Object.assign(o, { status: 'DONE', performers: [f.owner], settled: { day: 25, time: '11:30' } }); }   // only an accepted arrangement closes the task
      return { ok: true, changed: true, always: true, reason: null, state: st };
    };
    return t;
  }
  /* [Schema 5] One photograph. `defs` are the opportunities the content declares ({ id: { day, route } }).
     Refused: an unknown opportunity, another day's, another route's, no film left. A repeat is ALREADY_APPLIED and
     uses nothing. It changes shared.photography only. */
  const photoDefOk = d => isObj(d) && Number.isInteger(d.day) && d.day >= PHOTO_FIRST_DAY && d.day <= DEADLINE.day && (d.route == null || str(d.route));
  function photoOffer(st, id, defs) {
    const none = { known: false, captured: false, available: false, reason: 'UNKNOWN_OPPORTUNITY', remaining: null };
    if (!isObj(st) || !isObj(st.shared) || !isObj(st.shared.photography)) return none;
    const ph = st.shared.photography, d = isObj(defs) && typeof id === 'string' && Object.prototype.hasOwnProperty.call(defs, id) ? defs[id] : null, out = { known: !!d && photoDefOk(d), captured: ph.photos.some(x => x.id === id), available: false, reason: null, remaining: ph.remaining };
    if (!out.known) return Object.assign(out, { reason: 'UNKNOWN_OPPORTUNITY' });
    if (out.captured) return Object.assign(out, { reason: 'ALREADY_CAPTURED' });
    if (d.day !== st.voyage.day) return Object.assign(out, { reason: 'NOT_TODAY' });
    if (d.route != null && d.route !== st.voyage.route.id) return Object.assign(out, { reason: 'OTHER_ROUTE' });
    if (ph.remaining < 1) return Object.assign(out, { reason: 'NO_FILM' });
    return Object.assign(out, { available: true });
  }
  function photoTransaction(cur, id, defs) {
    const day = isObj(cur) && isObj(cur.voyage) ? cur.voyage.day : null, t = { type: 'PHOTO', id: null, txn: null, scope: { day }, transition: null };
    if (!isObj(cur)) return t;
    if (typeof id !== 'string' || !/^[a-z][a-z0-9_]*$/.test(id) || !isObj(defs) || !Object.prototype.hasOwnProperty.call(defs, id) || !photoDefOk(defs[id])) return Object.assign(t, { refuse: 'UNKNOWN_OPPORTUNITY' });
    t.id = t.txn = 'photo:' + id;
    t.transition = st => {
      const o = photoOffer(st, id, defs); if (!o.available) return { ok: false, reason: o.reason };
      const ph = st.shared.photography;
      ph.photos.push({ id, day, route: defs[id].route == null ? null : defs[id].route, sheet: ph.photos.length + 1 }); ph.remaining = ph.initial - ph.photos.length;
      return { ok: true, changed: true, always: true, reason: null, state: st };
    };
    return t;
  }
  // Entering the next day as a transaction. Pure.
  function advanceTransaction(cur) {
    const day = isObj(cur) && isObj(cur.voyage) ? cur.voyage.day : null, to = Number.isInteger(day) ? day + 1 : null;
    const t = { type: 'DAY_ADVANCE', id: null, txn: null, scope: { from: day, to }, transition: null };
    if (!isObj(cur)) return t;
    if (!Number.isInteger(day) || day < 24) return Object.assign(t, { refuse: 'NOT_AFTER_HANDOFF' });
    if (to > LAST_PLAYABLE_DAY) return Object.assign(t, { refuse: 'PROTOTYPE_BOUNDARY' });
    t.id = t.txn = 'advance:' + to;
    t.transition = st => {
      const L = st.daylog[String(day)];
      if (!isObj(L) || !L.settled) return { ok: false, reason: 'DAY_NOT_SETTLED' };
      // [Schema 6] Sherrard Sound: once the ship is at Gull Cut, the night starts only with its position settled: held at
      // H0, or through the cut and on at W0. An open decision at H0, or a ship left at X0, is not a night position.
      const g = routeOf(st) === SS && innerOf(st) ? innerOf(st).gull : null;
      if (g && !(g.phase === 'HELD' || g.node === 'W0_CAPE_VIEW')) return { ok: false, reason: 'PASSAGE_OPEN' };
      L.closed = true; st.voyage.day = to;
      Object.values(st.crew).forEach(c => { c.days[String(to)] = { primary_used: false, confirmed_task: null, current_task: null, draft_task: null, interrupted_from: null, late_assignment: false, qualified_for: [] }; });
      Object.values(st.ops).forEach(o => { if (o.status === 'OPEN' && o.last_day < to) o.status = 'EXPIRED'; });
      // [Schema 6] a route Daily Task ends with its day, done or not (no B)
      Object.keys(st.daily).forEach(id => { const x = st.daily[id]; if (hasOwn(ROUTE_DAILY, id) && x.day < to) Object.assign(x, { final: true, closed: true }); });
      openDay(st, to);
      return { ok: true, changed: true, always: true, reason: null, state: st };
    };
    return t;
  }

  /* ── 11 · Sherrard Sound, Days 24–25 (inner route V1.4 implementation baseline, Schema 6) ─────────────────────────
     Source: handoff package Northlight_Inner_V1_4_ClaudeCode_Handoff (teamApproved: false; implementation defaults the
     user accepted for this branch): INNER_V1_4_RUNTIME_CONFIG.json (gull, water, localRadio), integration contract §5,
     §6, §6A, §8, reference_engine.py. FICTIONAL authored fixtures: no real navigation data, no real ship data.
     ROUTE STATE   state.route_state is keyed by route id and holds only the committed route's own record. Outer Pelagic
                   has none. Sherrard Sound's record appears with its first transaction:
                   { config, scenario, scenario_source, gull, radio }.
     NUMBERS ONLY  ids, minutes, litres and booleans live here; every player-facing word (observations, unknowns, radio
                   text, map labels) is the route's content, looked up by id (evidenceId, record id).
     CLOCK         the passage keeps its own ship-time in absolute minutes (day * 1440 + minute). It is the ship's
                   position clock, not a scene clock: it moves only when the ship waits, holds, transits or goes on.
     GULL CUT      H0_HOLDING → E0_ENTRANCE → X0_EXIT → W0_CAPE_VIEW. Arrival at H0 on Day 24 16:20 (after the day's
                   settlement). At each H0 review the latest authored fact at or before the ship's time is observed
                   once (no future fact is visible). Actions: WAIT_1 / WAIT_2 (+20 min, no travel, only while the whole
                   step ends by 17:00), PROCEED (10 min approach, 30 min transit; the fact must hold at H0, E0 and X0, or
                   the fixture is refused, never a teleport), HOLD (only at the Day 24 cut-off: overnight, review Day 25
                   07:30; at the Day 25 review: held through Day 25, next review Day 26 07:30), REVIEW (Day 25 07:30),
                   ONWARD (X0 → W0, 45 min, the day of the transit). Each step is one ledger entry, so a repeated call
                   after a reload is ALREADY_APPLIED and never adds time twice.
     SCENARIO      A_NORMAL unless one of the authored fixtures is selected explicitly before the passage starts; once.
                   No randomness. B opens at 17:00, C_RECOVER on Day 25 07:30, C_PERSIST not within Days 24–25.
     LOCAL RADIO   E25-LOCAL-01 (Day 25 07:10, until 15:00), E25-LOCAL-02 (Day 25 10:40, until 17:00, supersedes 01),
                   E25-ALIAS (onboard gazetteer). A broadcast is logged by the normal watch on its own day, and only where
                   the ship is covered (the Gull Cut nodes and the reach after them): never assumed before arrival.
     WATER         pure arithmetic of contract §6 (exact, in integers); the plan task itself is the next step. */
  const SS = 'SHERRARD_SOUND';
  const absMin = (day, minute) => day * 1440 + minute;
  const INNER = {
    config: 'INNER_V14_IMPLEMENTATION_BASELINE',
    gull: { nodes: ['H0_HOLDING', 'E0_ENTRANCE', 'X0_EXIT', 'W0_CAPE_VIEW'], arrive: absMin(24, 980), approach: 10, transit: 30, onward: 45,
      wait: 20, max_waits: 2, wait_end: 1020, review: 450, baseline_exit: absMin(24, 1020), remaining_at_exit: 4980, default_scenario: 'A_NORMAL',
      // [day, minute, mainAvailable, innerMarkVisible, approachPositionVerified, materialChange]; source ROUTINE_BRIDGE_CHECK at H0
      scenarios: {
        A_NORMAL:           [[24, 980, 1, 1, 1, 0], [24, 1000, 1, 1, 1, 0], [24, 1020, 1, 1, 1, 0], [25, 450, 1, 1, 1, 0]],
        B_TEMPORARY:        [[24, 980, 0, 0, 0, 0], [24, 1000, 0, 0, 0, 0], [24, 1020, 1, 1, 1, 1], [25, 450, 1, 1, 1, 0]],
        C_RECOVER_NEXT_DAY: [[24, 980, 0, 0, 0, 0], [24, 1000, 0, 0, 0, 0], [24, 1020, 0, 0, 0, 0], [25, 450, 1, 1, 1, 1]],
        C_PERSIST_NEXT_DAY: [[24, 980, 0, 0, 0, 0], [24, 1000, 0, 0, 0, 0], [24, 1020, 0, 0, 0, 0], [25, 450, 0, 0, 0, 0]] },
      view: { A_NORMAL: true, B_TEMPORARY: true, C_RECOVER_NEXT_DAY: true, C_PERSIST_NEXT_DAY: false } },
    water: { measured_l: 800, measured_at: absMin(25, 960), use_l_per_day: 216, reserve_l: 120,
      batch: { id: 'PATCH13_CLEAN_BATCH_01', l: 60, work_minutes: 45, deferrable: true },
      review: { later_minutes: 360, shortfall_l: 50 } },
    radio: { 'E25-LOCAL-01': { day: 25, minute: 430, end: 900, supersedes: null, source: 'NORTH_SHORE_WORK_SITE' },
             'E25-LOCAL-02': { day: 25, minute: 640, end: 1020, supersedes: 'E25-LOCAL-01', source: 'NORTH_SHORE_WORK_SITE' },
             'E25-ALIAS':    { day: 24, minute: 0, end: null, supersedes: null, source: 'ONBOARD_GAZETTEER' } }
  };
  const SCENARIOS = Object.keys(INNER.gull.scenarios);
  const GULL_ACTIONS = ['ARRIVE', 'WAIT_1', 'WAIT_2', 'PROCEED', 'HOLD', 'REVIEW', 'ONWARD'];
  const gullFacts = sc => (INNER.gull.scenarios[sc] || []).map(([day, minute, main, mark, pos, mat]) => ({ day, minute, at: absMin(day, minute),
    evidence: 'EV_SS_GULL_' + sc + '_' + day + '_' + minute, source: 'ROUTINE_BRIDGE_CHECK', main: !!main, mark: !!mark, position: !!pos, material: !!mat }));
  const gullFactAt = (sc, t) => { const f = gullFacts(sc).filter(x => x.at <= t); return f.length ? f[f.length - 1] : null; };
  const innerOf = st => (isObj(st) && isObj(st.route_state) && isObj(st.route_state[SS]) ? st.route_state[SS] : null);
  const newInner = scenario => ({ config: INNER.config, scenario, scenario_source: scenario === INNER.gull.default_scenario ? 'DEFAULT' : 'SELECTED', gull: null, radio: { received: [] } });
  function gullObserve(g, sc) {
    const f = gullFactAt(sc, g.minute);
    if (g.node === 'H0_HOLDING' && f && !g.evidence.some(x => x.id === f.evidence))
      g.evidence.push({ id: f.evidence, observed_at: g.minute, authored_at: f.at, node: g.node, source: f.source, main: f.main, material_change: f.material });
  }
  /* What the passage offers now. Pure. The guards of the entry recheck (position, propulsion, bridge crew, holding plan)
     are the authored facts of the fixture: propulsion and the bridge pair are available in every fixture, the holding
     reach is valid in every fixture; position and the main channel come from the fact at the ship's time. */
  function gullOptionsOf(g, sc, day) {
    if (!g) return day === 24 ? ['ARRIVE'] : [];
    const gday = Math.floor(g.minute / 1440), m = g.minute % 1440, out = [];
    if (g.phase === 'H0_REVIEW' && day === gday) {
      const f = gullFactAt(sc, g.minute);
      if (f && f.main && f.position) out.push('PROCEED');
      const canWait = day === 24 && g.waits < INNER.gull.max_waits && m + INNER.gull.wait <= INNER.gull.wait_end;
      if (canWait) out.push('WAIT_' + (g.waits + 1));
      if ((day === 24 && !canWait) || day === 25) out.push('HOLD');
    }
    if (g.phase === 'HELD' && day === 25 && g.next_review === absMin(25, INNER.gull.review)) out.push('REVIEW');
    if (g.node === 'X0_EXIT' && Math.floor(g.exit_minute / 1440) === day) out.push('ONWARD');
    return out;
  }
  // One step of the passage. Pure: returns { ok, g } or { ok: false, reason }. The same function replays a record (validate).
  function gullStep(g0, sc, action, day) {
    if (!GULL_ACTIONS.includes(action) || !INNER.gull.scenarios[sc]) return { ok: false, reason: 'UNKNOWN_ACTION' };
    if (!gullOptionsOf(g0, sc, day).includes(action)) return { ok: false, reason: 'NOT_AVAILABLE' };
    const G = INNER.gull, ev = (g, kind, start, to) => g.events.push({ kind, start, end: g.minute, to });
    if (action === 'ARRIVE') {
      const g = { phase: 'H0_REVIEW', node: 'H0_HOLDING', minute: G.arrive, waits: 0, next_review: null, exit_minute: null, view_minute: null,
        arrival_forecast: null, delay_minutes: null, evidence: [], events: [], steps: [{ action, day }] };
      ev(g, 'ARRIVE', G.arrive, 'H0_HOLDING'); gullObserve(g, sc); return { ok: true, g };
    }
    const g = clone(g0), start = g.minute; g.steps.push({ action, day });
    if (action === 'WAIT_1' || action === 'WAIT_2') { g.minute += G.wait; g.waits += 1; ev(g, 'WAIT20', start, 'H0_HOLDING'); gullObserve(g, sc); }
    else if (action === 'HOLD') { g.phase = 'HELD'; g.next_review = absMin(day + 1, G.review); ev(g, day === 24 ? 'HOLD_OVERNIGHT' : 'HOLD_DAY25', start, 'H0_HOLDING'); }
    else if (action === 'REVIEW') { g.minute = Math.max(g.minute, g.next_review); g.phase = 'H0_REVIEW'; g.next_review = null; ev(g, 'HELD_TO_REVIEW', start, 'H0_HOLDING'); gullObserve(g, sc); }
    else if (action === 'PROCEED') {
      const e = start + G.approach, x = e + G.transit;
      // stable through the configured transit, or the fixture is refused: no teleport and no invented continuation
      if (![e, x].every(t => (gullFactAt(sc, t) || {}).main)) return { ok: false, reason: 'UNSUPPORTED_MID_LEG' };
      g.events.push({ kind: 'APPROACH', start, end: e, to: 'E0_ENTRANCE' }, { kind: 'TRANSIT', start: e, end: x, to: 'X0_EXIT' });
      Object.assign(g, { minute: x, node: 'X0_EXIT', phase: 'TRANSITED', exit_minute: x, arrival_forecast: x + G.remaining_at_exit, delay_minutes: x - G.baseline_exit });
    }
    else if (action === 'ONWARD') { g.minute = Math.max(g.minute, g.exit_minute + G.onward); Object.assign(g, { node: 'W0_CAPE_VIEW', phase: 'AT_VIEW', view_minute: g.minute }); ev(g, 'ONWARD', start, 'W0_CAPE_VIEW'); }
    return { ok: true, g };
  }
  const gullTxn = (action, day) => 'd' + day + ':gull:' + action.toLowerCase();
  // Where the ship was at absolute minute t (null: not yet at Gull Cut). After W0 the ship is on the inner reach.
  function positionAt(g, t) {
    if (!g || t < INNER.gull.arrive) return null;
    let node = 'H0_HOLDING'; g.events.forEach(e => { if (e.end <= t) node = e.to; });
    return node;
  }
  function gullOptions(st) {
    const I = innerOf(st), day = isObj(st) && isObj(st.voyage) ? st.voyage.day : null;
    if (routeOf(st) !== SS) return [];
    return gullOptionsOf(I ? I.gull : null, I ? I.scenario : INNER.gull.default_scenario, day);
  }
  // The Cape view after an actual arrival at W0 (Day 24, or Day 25 after a recovered crossing). Photo eligibility also
  // needs film and the photography rules (photoOffer); there is no solar cut-off.
  function capeView(st) {
    const I = innerOf(st), g = I && I.gull;
    return !!(g && g.node === 'W0_CAPE_VIEW' && g.view_minute != null && INNER.gull.view[I.scenario]);
  }
  /* [decision 12-07] Two predicates, never one: capeView is PHYSICAL visibility (the ship is actually at W0; a Day 25
     arrival after a recovered crossing sees the Cape too). capePhoto is the Day 24 dusk photography opportunity: the
     ship reached W0 on Day 24 and it is still Day 24. It never opens on Day 25 and nothing grants it afterwards. */
  function capePhoto(st) {
    const I = innerOf(st), day = isObj(st) && isObj(st.voyage) ? st.voyage.day : null;
    return day === 24 && capeView(st) && Math.floor(I.gull.view_minute / 1440) === 24;
  }
  function scenarioTransaction(cur, name) {
    const day = isObj(cur) && isObj(cur.voyage) ? cur.voyage.day : null, t = { type: 'INNER_SCENARIO', id: null, txn: null, scope: { day }, transition: null };
    if (!isObj(cur)) return t;
    if (!SCENARIOS.includes(name) || day !== 24) return Object.assign(t, { refuse: 'UNKNOWN_OPPORTUNITY' });
    t.id = t.txn = 'd24:scenario:' + name.toLowerCase();
    t.transition = st => {
      if (routeOf(st) !== SS) return { ok: false, reason: 'OTHER_ROUTE' };
      const I = innerOf(st);
      if (I && (I.gull || I.scenario_source === 'SELECTED')) return { ok: false, reason: 'SCENARIO_FIXED' };
      if (!isObj(st.route_state)) st.route_state = {};
      st.route_state[SS] = I ? Object.assign(I, { scenario: name, scenario_source: 'SELECTED' }) : Object.assign(newInner(name), { scenario_source: 'SELECTED' });
      return { ok: true, changed: true, always: true, reason: null, state: st };
    };
    return t;
  }
  function gullTransaction(cur, action) {
    const day = isObj(cur) && isObj(cur.voyage) ? cur.voyage.day : null, t = { type: 'GULL', id: null, txn: null, scope: { day }, transition: null };
    if (!isObj(cur)) return t;
    if (!GULL_ACTIONS.includes(action) || (day !== 24 && day !== 25)) return Object.assign(t, { refuse: 'UNKNOWN_OPPORTUNITY' });
    t.id = t.txn = gullTxn(action, day);
    t.transition = st => {
      if (routeOf(st) !== SS) return { ok: false, reason: 'OTHER_ROUTE' };
      // the ship reaches H0 after the day's work was settled (Day 24 standard stages finish before 16:20)
      if (action === 'ARRIVE' && !(isObj(st.daylog['24']) && st.daylog['24'].settled)) return { ok: false, reason: 'DAY_NOT_SETTLED' };
      if (!isObj(st.route_state)) st.route_state = {};
      const I = innerOf(st) || (st.route_state[SS] = newInner(INNER.gull.default_scenario));
      const r = gullStep(I.gull, I.scenario, action, day);
      if (!r.ok) return r;
      I.gull = r.g;
      return { ok: true, changed: true, always: true, reason: null, state: st };
    };
    return t;
  }
  const radioTxn = (id, day) => 'd' + day + ':localradio:' + id.toLowerCase().replace(/-/g, '_');
  function localRadioTransaction(cur, id) {
    const day = isObj(cur) && isObj(cur.voyage) ? cur.voyage.day : null, t = { type: 'LOCAL_RADIO', id: null, txn: null, scope: { day }, transition: null };
    if (!isObj(cur)) return t;
    const R = typeof id === 'string' && hasOwn(INNER.radio, id) ? INNER.radio[id] : null;
    if (!R || (day !== 24 && day !== 25)) return Object.assign(t, { refuse: 'UNKNOWN_OPPORTUNITY' });
    t.id = t.txn = radioTxn(id, day);
    t.transition = st => {
      if (routeOf(st) !== SS) return { ok: false, reason: 'OTHER_ROUTE' };
      const I = innerOf(st), rec = I ? I.radio.received : null;
      if (!I || !I.gull) return { ok: false, reason: 'NO_POSITION' };
      if (rec.some(x => x.id === id)) return { ok: false, reason: 'ALREADY_RECEIVED' };        // e.g. the alias consulted on Day 24, asked again on Day 25
      const doc = R.source === 'ONBOARD_GAZETTEER';
      if (!doc && R.day !== day) return { ok: false, reason: 'NOT_TODAY' };                    // a broadcast is heard on its day or not at all
      const at = doc ? null : absMin(R.day, R.minute), node = doc ? null : positionAt(I.gull, at);
      if (!doc && !node) return { ok: false, reason: 'NO_COVERAGE' };
      rec.push({ id, day, at, node, source: R.source });
      return { ok: true, changed: true, always: true, reason: null, state: st };
    };
    return t;
  }
  // What the local radio log shows at absolute minute t: archived (received by then), active (not expired, not superseded).
  function radioAt(st, t) {
    const I = innerOf(st), got = I ? I.radio.received.filter(x => x.at == null || x.at <= t).map(x => x.id) : [];
    const active = got.filter(id => INNER.radio[id].end != null && t < absMin(INNER.radio[id].day, INNER.radio[id].end) && !got.some(o => INNER.radio[o].supersedes === id));
    return { archived: got, active, alias_known: got.includes('E25-ALIAS'), update_received: got.includes('E25-LOCAL-02') };
  }
  /* Freshwater (contract §6). Exact: litres are compared in twentieths (216 L/day = 3/20 L a minute). Inputs are the
     verified same-time reading v (L), the forecast's remaining travel in minutes, and the batch's facts. Six states. */
  function waterPlans(v, minutes, o) {
    o = isObj(o) ? o : {};
    if (o.assigned === false) return { state: 'UNASSIGNED', feasible: [], normal: null, wider: null };
    if (o.verified === false || !Number.isFinite(v) || !Number.isInteger(minutes)) return { state: 'ASSIGNED_DATA_INSUFFICIENT', feasible: [], normal: null, wider: null };
    if (v < 0 || minutes < 0) return { state: 'ASSIGNED_DATA_INSUFFICIENT', feasible: [], normal: null, wider: null };
    const W = INNER.water, c = o.pending !== false && o.within !== false ? W.batch.l : 0;
    const use20 = 3 * minutes, normal20 = 20 * v - use20 - 20 * c, wider20 = c && o.deferrable !== false ? 20 * v - use20 : null;
    const feasible = [['NORMAL', normal20], ['WIDER_MARGIN', wider20]].filter(([, x]) => x != null && x >= 20 * W.reserve_l).map(([k]) => k);
    return { state: ['VERIFIED_NO_FEASIBLE_PLAN', 'VERIFIED_SINGLE_PLAN', 'VERIFIED_TWO_PLANS'][feasible.length], feasible, normal: normal20 / 20, wider: wider20 == null ? null : wider20 / 20 };
  }
  function waterReviewFlags(o) {
    const W = INNER.water.review, f = [], n = x => x != null;
    if (n(o.signed_arrival) && n(o.new_arrival) && o.new_arrival - o.signed_arrival >= W.later_minutes) f.push('ETA_LATER_6H');
    if (n(o.predicted_now) && n(o.measured_now) && o.predicted_now - o.measured_now >= W.shortfall_l) f.push('SAME_TIME_SHORTFALL_50L');
    if (n(o.projected_reserve) && o.projected_reserve < INNER.water.reserve_l) f.push('BELOW_TARGET');
    if (o.material_change || (n(o.signed_arrival) && o.new_arrival == null)) f.push('MATERIAL_CHANGE');
    return f;
  }
  // Remaining travel at absolute minute t from the passage's own forecast; null while there is none (held: no guess).
  function waterForecast(st, t) {
    const I = innerOf(st), g = I && I.gull;
    return g && g.arrival_forecast != null ? { arrival: g.arrival_forecast, remaining_minutes: Math.max(0, g.arrival_forecast - t) } : { arrival: null, remaining_minutes: null };
  }
  const sortedJSON = v => (v === null || typeof v !== 'object' ? JSON.stringify(v) : Array.isArray(v) ? '[' + v.map(sortedJSON).join(',') + ']' : '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + sortedJSON(v[k])).join(',') + '}');
  const sameContent = (a, b) => sortedJSON(a) === sortedJSON(b);
  function innerProblems(st) {
    const e = [], R = st.route_state;
    if (!isObj(R)) return ['route_state: not an object'];
    Object.keys(R).forEach(k => { if (k !== SS) e.push('route_state: no record is defined for ' + k); else if (routeOf(st) !== SS) e.push('route_state: ' + k + ' belongs to another route'); });
    const I = innerOf(st), L = Array.isArray(st.ledger) ? st.ledger : [], ids = type => L.filter(x => isObj(x) && x.type === type);
    if (!I) { ['GULL', 'INNER_SCENARIO', 'LOCAL_RADIO', 'ROUTE_HANDOFF'].forEach(ty => { if (ids(ty).length) e.push('ledger: ' + ty + ' without a Sherrard Sound record'); }); return e; }
    if (Object.keys(I).filter(k => k !== 'd26').sort().join() !== 'config,gull,radio,scenario,scenario_source' || I.config !== INNER.config) return e.concat(['Sherrard Sound: malformed record']);
    if (('d26' in I) !== (ids('ROUTE_HANDOFF').length === 1) || ('d26' in I && !isObj(I.d26))) e.push('Sherrard Sound: the Day 26 handoff exists exactly with its transaction');
    if (!SCENARIOS.includes(I.scenario)) e.push('Sherrard Sound: unknown scenario');
    const sel = ids('INNER_SCENARIO');
    if (I.scenario_source === 'SELECTED' ? !(sel.length === 1 && sel[0].id === 'd24:scenario:' + String(I.scenario).toLowerCase()) : !(I.scenario_source === 'DEFAULT' && I.scenario === INNER.gull.default_scenario && !sel.length)) e.push('Sherrard Sound: the scenario is the default or one recorded selection');
    // the passage is exactly the replay of its recorded steps, and every step is one ledger entry
    const steps = I.gull ? I.gull.steps : [];
    if (I.gull != null) { let g = null; for (const s of Array.isArray(steps) ? steps : []) { const r = isObj(s) ? gullStep(g, I.scenario, s.action, s.day) : { ok: false }; if (!r.ok) { g = undefined; break; } g = r.g; }
      // [12-07] compared by content, not by key order: a record that went through the SaveGame's canonical (key-sorted)
      // form is the same record. Found by tests/inner_route_saveload.py: every save after a Gull Cut wait was refused.
      if (g === undefined || sameContent(g, I.gull) === false) e.push('Gull Cut: the record is not the replay of its steps'); }
    if (JSON.stringify(ids('GULL').map(x => [x.id, x.day])) !== JSON.stringify((Array.isArray(steps) ? steps : []).map(s => isObj(s) ? [gullTxn(String(s.action), s.day), s.day] : null))) e.push('Gull Cut: steps and ledger disagree');
    const rec = isObj(I.radio) && Array.isArray(I.radio.received) ? I.radio.received : null;
    if (!rec) return e.concat(['local radio: malformed']);
    rec.forEach(x => { const R = isObj(x) && hasOwn(INNER.radio, x.id) ? INNER.radio[x.id] : null, doc = R && R.source === 'ONBOARD_GAZETTEER';
      if (!R || x.source !== R.source || (doc ? x.at !== null || x.node !== null : x.day !== R.day || x.at !== absMin(R.day, R.minute) || !INNER.gull.nodes.includes(x.node) || x.at < INNER.gull.arrive)) e.push('local radio: ' + String(x && x.id) + ' is not a receipt the ship could make'); });
    if (JSON.stringify(ids('LOCAL_RADIO').map(x => [x.id, x.day])) !== JSON.stringify(rec.map(x => isObj(x) && str(x.id) ? [radioTxn(x.id, x.day), x.day] : null))) e.push('local radio: receipts and ledger disagree');
    return e;
  }

  /* ── 12 · Sherrard Sound day work (inner V1.4, Schema 6) ──────────────────────────────────────────────────────────
     Source: original inner task matrix (TASK_CREW_MATRIX_SOURCE.md), task_windows.json, contract §3, IMPLEMENTATION_RULES D/E.
     CORES    DECK_TIDY (24-C3 / 25-C3: one Core, due Day 26) and FRESHWATER_PLAN (25-C4, due Day 27), in CORE_DEFS with
              their route. Day aliases (24-C3, 25-C3) are the same record, never a new one.
     DAILY    SHORELINE_VIS (24-D1, Day 24 only) and COASTAL_RADIO (25-D1, Day 25 only). Not done: closed with the day, no B.
     BOARD    built ONCE when the day opens and frozen in daylog[day].board: the open Cores and the day's Daily Task are
              fixed; operational candidates are added in the task_windows priority order only if at least two crew stay
              free after the Day 25 mandatory lock, up to 5 on the board. The 6th slot (several tasks competing for Marek
              and other crew without valid work) never arises with this catalogue and is not generated. Only board
              candidates get an ops record. No recovery appears: no Incident story is approved (INCIDENT_DEFS is empty).
     WORK     09:00 start; a stage is done only if it fits the day's work window (task_windows): Deck 180 + 210 min,
              Shoreline 390 (15:30), Freshwater gathering 420 (16:00), Radio 450 (16:30), operational 390 (15:30).
     OUTCOMES concrete fields per actor (contract §3B); the internal tier of an operational task is never player text.
     WATER    settlement verifies the authored 16:00 reading (800 L) against the passage's own forecast. No forecast
              (still held): verification stays incomplete, nothing is guessed. The player confirms a feasible plan once
              (`d25:water:confirm`); that closes the Core, debits nothing, and WIDER_MARGIN defers the cleaning batch.
     DAY 26   `d25:handoff:d26`, once after the Day 25 settlement: the obligations Day 26 inherits, including
              SS_D26_LOST_PREP_WINDOW when Day 25 was a dual technical choice and the unchosen Core is still open. */
  const ROUTE_DAILY = { SHORELINE_VIS: { route: 'SHERRARD_SOUND', day: 24, minutes: 390 }, COASTAL_RADIO: { route: 'SHERRARD_SOUND', day: 25, minutes: 450 } };
  const WORK = { start: 540, end: { 24: 975, 25: 1050 }, stages: { FORE_SCOPE: 180, SIDE_SCOPE: 210, GATHER_AND_VERIFY: 420, CONFIRM_PLAN: 0 }, ops: 390 };
  const TECH_CORES = ['HOLD2', 'SEA_CHEST'];
  const OP_PRIORITY = ['24-O1', '24-O3', '24-O4', '24-O2', '25-O1', '25-O3', '25-O2', '25-O4'];
  const BOARD_TARGET = 5;
  // internal tier per actor (original matrix); [O]ptimal / [S]uboptimal, order CAPTAIN, CLAIRE, MAREK, SAM
  const OP_TIERS = { '24-O1': 'OSSS', '24-O2': 'SOOO', '24-O3': 'OOSS', '24-O4': 'OSSO', '25-O1': 'SOSO', '25-O2': 'SOSO', '25-O3': 'SOSO', '25-O4': 'SOOS' };
  const DAY_CREW = ['CAPTAIN', 'CLAIRE', 'MAREK', 'SAM'];
  /* [decision 12-07] Deck stowing per actor (an addition to the original matrix). Every stowed scope changes where gear
     lives; only Claire's stowing also brings the formal supply ledger in line for the scope she actually completed.
     Sam and Marek: optimized practical access (Marek also arranges the equipment); Captain and Claire: standard
     stowing. No morale, safety or reward difference. */
  const DECK_ACCESS = { SAM: 'OPTIMIZED_REACH', MAREK: 'OPTIMIZED_REACH', CAPTAIN: 'STOWED_STANDARD', CLAIRE: 'STOWED_STANDARD' };
  const DECK_LEDGER_SYNC = { CLAIRE: true };
  // 25-O2 is a full primary assignment: it is offered only for at least this many stowed scopes still unreconciled.
  const LEDGER_SYNC_MIN_SCOPES = 1;
  const unsyncedScopes = D => (isObj(D) && isObj(D.stow) ? D.stages.filter(s => s.state === 'DONE' && D.stow[s.id] && D.stow[s.id].ledger_synced === false).map(s => s.id) : []);
  const hhmm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const isOpen = c => isObj(c) && c.lifecycle === 'OPEN' && c.resolved === false;
  function newRouteCore(id) {
    const d = CORE_DEFS[id];
    return { id, core_id: d.core_id, kind: 'CORE', first_available_day: d.first_available_day, mandatory_day: d.mandatory_day, route: d.route,
      requirements: OP_REQ(...DAY_CREW), assignment_status: 'PENDING', day_outcome_final: false,
      stages: d.stages.map(s => newStage(s, false)), remaining: d.stages.slice(), resolved: false, resolution_basis: 'NOT_STARTED', lifecycle: 'OPEN', compatibility: null, observed: [], outcome: null };
  }
  function opEligible(st, id) {
    const tech = TECH_CORES.some(c => isOpen(st.cores[c])), D = st.cores.DECK_TIDY;
    if (id === '24-O2') return tech;                                                         // a real open repair with its parts unverified
    if (id === '25-O4') return tech && !(st.ops['24-O2'] && st.ops['24-O2'].status === 'DONE');   // the same scope, unless already done
    if (id === '25-O2') return unsyncedScopes(D).length >= LEDGER_SYNC_MIN_SCOPES;              // actual moved gear, not reconciled; never from `resolved`
    return true;
  }
  /* The frozen board (contract §3.1). Pure on the state handed in; returns what openInnerDay writes.
     fixed     open Cores (inherited and route), the day's Daily Task.
     recovery  PENDING Incidents eligible by date (production: none, INCIDENT_DEFS is empty). Listed, not dispatched:
               no live Recovery command exists.
     operational  candidates in priority order, only if at least two crew are free after the Day 25 lock, up to 5 on
               the board; a 6th only when several tasks compete for Marek (a Core only he can close, or a Recovery only he
               can carry) and the other crew have fewer valid tasks than people. Never filler: only eligible candidates. */
  function composeBoard(st, day) {
    const fixed = ['HOLD2', 'SEA_CHEST', 'DECK_TIDY', 'FRESHWATER_PLAN'].filter(id => isOpen(st.cores[id])).concat(Object.keys(ROUTE_DAILY).filter(id => ROUTE_DAILY[id].day === day));
    const recovery = recoveryEligibility(st).filter(x => x.eligible_by_date).map(x => x.id);
    const locked = TECH_CORES.some(id => isOpen(st.cores[id]) && st.cores[id].mandatory_day <= day), free = DAY_CREW.length - (locked ? 1 : 0), ops = [];
    const marekOnly = TECH_CORES.filter(id => fixed.includes(id)).length + recovery.filter(id => { const x = st.shared.incidents.find(i => i.id === id); return [x.actor, x.counterpart].filter(c => DAY_CREW.includes(c)).join() === 'MAREK'; }).length;
    const shown = () => fixed.length + recovery.length + ops.length, others = () => fixed.length - TECH_CORES.filter(id => fixed.includes(id)).length + ops.length;
    const cand = OP_PRIORITY.filter(id => OPS_DEFS[id].day === day && !st.ops[id] && opEligible(st, id));
    if (free >= 2) cand.forEach(id => { if (shown() < BOARD_TARGET) ops.push(id); });
    const sixth = free >= 2 && marekOnly >= 2 && others() < DAY_CREW.length - 1 && shown() < BOARD_TARGET + 1 && cand.length > ops.length;
    if (sixth) ops.push(cand[ops.length]);
    return { frozen: true, fixed, recovery, operational: ops, free_after_locks: free, target: BOARD_TARGET, sixth };
  }
  // Opens the route's own work of a day in the state handed in (a copy). Adds only what is missing; the board once.
  function openInnerDay(st, day) {
    if (routeOf(st) !== 'SHERRARD_SOUND' || !isObj(st.daylog[String(day)])) return;
    ['DECK_TIDY', 'FRESHWATER_PLAN'].forEach(id => { if (CORE_DEFS[id].first_available_day <= day && !st.cores[id]) st.cores[id] = newRouteCore(id); });
    Object.keys(ROUTE_DAILY).forEach(id => { if (ROUTE_DAILY[id].day === day && !st.daily[id]) st.daily[id] = { id, kind: 'DAILY', day, route: ROUTE_DAILY[id].route, requirements: OP_REQ(...DAY_CREW),
      assignment_status: 'PENDING', outcome: 'NOT_DONE', final: false, closed: false, carries_forward: false, participants: [], evidence: [], observed: [] }; });
    const L = st.daylog[String(day)]; if (isObj(L.board)) return;
    const B = composeBoard(st, day);
    B.operational.forEach(id => { const d = OPS_DEFS[id]; st.ops[id] = { id, kind: 'OPERATIONAL', day: d.day, last_day: d.last_day, requirements: clone(d.requirements), status: 'OPEN', performers: [], settled: null, result: null };
      if (id === '25-O2') st.ops[id].ledger_scope = unsyncedScopes(st.cores.DECK_TIDY); });   // the scope is frozen with the board: later stowing is not in it
    L.board = B;
  }
  // The afternoon work of the route, inside the day's settlement (same transaction, same scope). Pure on the copy.
  function innerSettle(st, day, team, res) {
    const end = WORK.end[day], ev = st.knowledge.evidence, push = x => { if (!ev.some(y => y.id === x.id)) ev.push(Object.assign({ type: 'EVIDENCE', phase: null, t: null, reference: null }, x)); };
    const stageDone = (core, sid, who, at) => Object.assign(stageOf(core, sid), { state: 'DONE', performers: who.slice(), participants: who.slice(), day, time: hhmm(at) });
    // DECK_TIDY: the stages that fit in the window, in order; resolved when none remain
    const D = st.cores.DECK_TIDY, dT = team('DECK_TIDY');
    if (isOpen(D) && dT.length) { let t = WORK.start; const did = [];
      D.stages.filter(s => s.state === 'NOT_DONE').forEach(s => { const m = WORK.stages[s.id]; if (t + m <= end) { t += m; stageDone(D, s.id, dT, t); did.push(s.id); } });
      D.remaining = D.stages.filter(s => s.state === 'NOT_DONE').map(s => s.id);
      if (!isObj(D.stow)) D.stow = {};
      did.forEach(id => { D.stow[id] = { by: dT[0], day, access: DECK_ACCESS[dT[0]], equipment_arranged: dT[0] === 'MAREK', ledger_synced: !!DECK_LEDGER_SYNC[dT[0]], synced_by: DECK_LEDGER_SYNC[dT[0]] ? dT[0] : null }; });
      if (!D.remaining.length) Object.assign(D, { resolved: true, lifecycle: 'RESOLVED', resolution_basis: 'SCOPE_STOWED', outcome: deckOutcome(D, dT[0]) });
      else D.resolution_basis = 'PARTIAL_SCOPE';
      if (did.length) res.push({ time: hhmm(t), task: 'DECK_TIDY', stages: did, team: dT, performers: dT.slice(), outcome: D.resolved ? 'RESOLVED' : 'OPEN' }); }
    // SHORELINE_VIS (Day 24): a completed day watch
    const S = st.daily.SHORELINE_VIS, sT = team('SHORELINE_VIS');
    if (S && S.day === day && sT.length && WORK.start + ROUTE_DAILY.SHORELINE_VIS.minutes <= end) { const at = hhmm(WORK.start + ROUTE_DAILY.SHORELINE_VIS.minutes);
      const clarity = { CLAIRE: 'POSITION_TIME_FOG_SPLIT', CAPTAIN: 'NAV_PRACTICAL', SAM: 'VISUAL_LANDMARKS', MAREK: 'RAW_OBSERVATIONS' }[sT[0]];
      Object.assign(S, { outcome: 'DONE', assignment_status: 'COMPLETED', participants: sT.slice(), evidence: ['EV_SS_D24_SHORELINE_LOG'] });
      push({ id: 'EV_SS_D24_SHORELINE_LOG', origin: 'SHORELINE_VIS', place: 'BRIDGE_WING', day, time: at, actor: sT[0], source: 'SHORELINE_WATCH', clarity_level: clarity });
      res.push({ time: at, task: 'SHORELINE_VIS', stages: [], team: sT, performers: sT.slice(), outcome: 'DONE' }); }
    // FRESHWATER_PLAN (Day 25): gathering and verification at 16:00 against the passage's own forecast
    const F = st.cores.FRESHWATER_PLAN, fT = team('FRESHWATER_PLAN');
    if (isOpen(F) && day === 25 && fT.length) { const W = INNER.water, at = W.measured_at, fc = waterForecast(st, at);
      const base = { version: 1, by: fT[0], measured: { l: W.measured_l, at, source: 'AUTHORED_VERIFIED_READING' }, reserve_l: W.reserve_l,
        batch: { id: W.batch.id, l: W.batch.l, status: 'PENDING', deferrable: W.batch.deferrable, within_forecast: fc.remaining_minutes != null },
        detail: { CAPTAIN: 'FULL_INTEGRATED', SAM: 'USAGE_SPLIT', MAREK: 'TECHNICAL_GAUGE', CLAIRE: 'REVISED_BASELINE' }[fT[0]], confirmed: null };
      if (fc.remaining_minutes == null) { F.plan = Object.assign(base, { state: 'ASSIGNED_DATA_INSUFFICIENT', missing: ['FORECAST'], forecast: null, feasible: [], normal: null, wider: null }); F.resolution_basis = 'DATA_INSUFFICIENT';
        res.push({ time: hhmm(at % 1440), task: 'FRESHWATER_PLAN', stages: [], team: fT, performers: fT.slice(), outcome: 'OPEN' }); }
      else { const p = waterPlans(W.measured_l, fc.remaining_minutes, {});
        F.plan = Object.assign(base, { state: p.state, missing: [], forecast: { arrival: fc.arrival, remaining_minutes: fc.remaining_minutes, source: 'PASSAGE_RECORD' }, feasible: p.feasible, normal: p.normal, wider: p.wider });
        stageDone(F, 'GATHER_AND_VERIFY', fT, at % 1440); F.remaining = F.stages.filter(s => s.state === 'NOT_DONE').map(s => s.id); F.resolution_basis = 'VERIFIED_AWAITING_CONFIRMATION';
        push({ id: 'EV_SS_D25_WATER_PLAN', origin: 'FRESHWATER_PLAN', place: 'GALLEY_TANKS', day, time: hhmm(at % 1440), actor: fT[0], source: 'WATER_VERIFICATION', plan_detail_level: F.plan.detail });
        res.push({ time: hhmm(at % 1440), task: 'FRESHWATER_PLAN', stages: ['GATHER_AND_VERIFY'], team: fT, performers: fT.slice(), outcome: 'OPEN' }); } }
    // COASTAL_RADIO (Day 25): reconcile what the watch actually received by 16:30
    const R = st.daily.COASTAL_RADIO, rT = team('COASTAL_RADIO'), rAt = WORK.start + ROUTE_DAILY.COASTAL_RADIO.minutes;
    if (R && R.day === day && rT.length && rAt <= end) { const got = radioAt(st, absMin(25, rAt)).archived.filter(id => id !== 'E25-ALIAS'), any = got.length > 0, upd = got.includes('E25-LOCAL-02');
      const flags = { SAM: any ? ['LOCAL_ACTIVITY_CONTEXT'].concat(upd ? ['PLACE_NAME_RECONCILED'] : []) : [], CLAIRE: any ? ['SOURCE_VALIDITY_AUDITED'].concat(upd ? ['EXPIRED_FILTERED'] : []) : [],
        MAREK: any ? ['OPERATIONAL_ONLY'] : [], CAPTAIN: upd ? ['REVISED_BASIC'] : any ? ['BASIC'] : [] }[rT[0]];
      Object.assign(R, { outcome: 'DONE', assignment_status: 'COMPLETED', participants: rT.slice(), evidence: ['EV_SS_D25_RADIO_LOG'] });
      push({ id: 'EV_SS_D25_RADIO_LOG', origin: 'COASTAL_RADIO', place: 'WHEELHOUSE', day, time: hhmm(rAt), actor: rT[0], source: 'LOCAL_RADIO_LOG', records: got, radio_insight_flags: flags });
      res.push({ time: hhmm(rAt), task: 'COASTAL_RADIO', stages: [], team: rT, performers: rT.slice(), outcome: 'DONE' }); }
    // operational candidates on the board: one person, the full scope in 390 minutes
    Object.values(st.ops).forEach(o => { const d = OPS_DEFS[o.id], who = team(o.id);
      if (!d.board || o.status !== 'OPEN' || who.length !== 1 || WORK.start + WORK.ops > end) return;
      Object.assign(o, { status: 'DONE', performers: who.slice(), settled: { day, time: d.time },
        result: { scope: d.scope, by: who[0], tier: OP_TIERS[o.id][DAY_CREW.indexOf(who[0])] === 'O' ? 'OPTIMAL' : 'SUBOPTIMAL' } });
      if (o.id === '25-O2') { const Dk = st.cores.DECK_TIDY, synced = (o.ledger_scope || []).filter(id => Dk.stow[id] && Dk.stow[id].ledger_synced === false);
        synced.forEach(id => Object.assign(Dk.stow[id], { ledger_synced: true, synced_by: who[0] }));
        if (isObj(Dk.outcome)) Dk.outcome.ledger_synced = Dk.stages.every(s => Dk.stow[s.id] && Dk.stow[s.id].ledger_synced);
        Object.assign(o.result, { synced_scope_ids: synced, ledger_synced: unsyncedScopes(Dk).length === 0 }); }
      res.push({ time: d.time, task: o.id, stages: [], team: who, performers: who.slice(), outcome: 'DONE' }); });
  }
  // Optimized access is claimed only when every scope was stowed for it; the ledger is synced only when every stowed scope is.
  function deckOutcome(D, by) {
    const all = D.stages.map(s => D.stow[s.id]);
    return { by, deck_access_state: all.every(x => x.access === 'OPTIMIZED_REACH') ? 'OPTIMIZED_REACH' : 'STOWED_STANDARD', equipment_arranged: all.some(x => x.equipment_arranged), ledger_synced: all.every(x => x.ledger_synced) };
  }
  // The player confirms one feasible plan of the current verification (Day 25, after the settlement). Once.
  function waterPlanTransaction(cur, mode) {
    const day = isObj(cur) && isObj(cur.voyage) ? cur.voyage.day : null, t = { type: 'WATER_PLAN', id: null, txn: null, scope: { day }, transition: null };
    if (!isObj(cur)) return t;
    if (day !== 25 || !['NORMAL', 'WIDER_MARGIN'].includes(mode)) return Object.assign(t, { refuse: 'UNKNOWN_OPPORTUNITY' });
    t.id = t.txn = 'd25:water:confirm';
    t.transition = st => {
      if (routeOf(st) !== 'SHERRARD_SOUND') return { ok: false, reason: 'OTHER_ROUTE' };
      const F = st.cores.FRESHWATER_PLAN, p = F && F.plan;
      if (!isOpen(F) || !isObj(p)) return { ok: false, reason: 'NOT_VERIFIED' };
      if (!p.feasible.includes(mode)) return { ok: false, reason: p.feasible.length ? 'NOT_FEASIBLE' : 'NO_FEASIBLE_PLAN' };
      const g = stageOf(F, 'GATHER_AND_VERIFY');
      Object.assign(stageOf(F, 'CONFIRM_PLAN'), { state: 'DONE', performers: g.performers.slice(), participants: g.participants.slice(), day, time: g.time });
      p.confirmed = { mode, version: p.version, batch_deferred: mode === 'WIDER_MARGIN', actual_debit_l: 0 }; p.state = 'RESOLVED';
      if (mode === 'WIDER_MARGIN') p.batch.status = 'DEFERRED_PENDING';
      Object.assign(F, { remaining: [], resolved: true, lifecycle: 'RESOLVED', resolution_basis: 'PLAN_CONFIRMED' });
      return { ok: true, changed: true, always: true, reason: null, state: st };
    };
    return t;
  }
  // What Day 26 inherits (pure; also the content of the handoff record)
  function day26Obligations(st) {
    const L = st.daylog['25'], lock = isObj(L) && isObj(L.dispatch) ? L.dispatch.lock : null, I = innerOf(st), g = I && I.gull, D = st.cores.DECK_TIDY, F = st.cores.FRESHWATER_PLAN;
    const overdue = TECH_CORES.filter(id => isOpen(st.cores[id]) && st.cores[id].mandatory_day <= 25);
    const other = lock && lock.state === 'LOCKED_DUAL_CHOOSE' && lock.chosen ? lock.due.find(id => id !== lock.chosen) : null;
    return {
      overdue_queue: overdue,
      lost_prep_window: other && isOpen(st.cores[other]) ? { id: 'SS_D26_LOST_PREP_WINDOW', deferred_core: other, chosen_core: lock.chosen, lost_window_minutes: 60, receiving_prep_outstanding: true, actual_delay_applied: false } : null,
      deck: D ? { resolved: D.resolved, remaining: D.remaining.slice(), due_day: D.mandatory_day, deck_access_state: isObj(D.outcome) ? D.outcome.deck_access_state : null, unsynced_scopes: unsyncedScopes(D) } : null,
      water: F ? { resolved: F.resolved, due_day: F.mandatory_day, state: isObj(F.plan) ? F.plan.state : 'UNASSIGNED', mode: isObj(F.plan) && F.plan.confirmed ? F.plan.confirmed.mode : null,
        missing: isObj(F.plan) ? F.plan.missing.slice() : ['VERIFICATION'], batch: isObj(F.plan) ? F.plan.batch.status : 'PENDING', review_required: false } : null,
      passage: g ? { node: g.node, phase: g.phase, minute: g.minute, next_review: g.next_review, arrival_forecast: g.arrival_forecast, delay_minutes: g.delay_minutes } : null };
  }
  function day26Transaction(cur) {
    const day = isObj(cur) && isObj(cur.voyage) ? cur.voyage.day : null, t = { type: 'ROUTE_HANDOFF', id: null, txn: null, scope: { day }, transition: null };
    if (!isObj(cur)) return t;
    if (day !== LAST_PLAYABLE_DAY) return Object.assign(t, { refuse: 'UNKNOWN_OPPORTUNITY' });
    t.id = t.txn = 'd25:handoff:d26';
    t.transition = st => {
      if (routeOf(st) !== 'SHERRARD_SOUND') return { ok: false, reason: 'OTHER_ROUTE' };
      if (!(isObj(st.daylog['25']) && st.daylog['25'].settled)) return { ok: false, reason: 'DAY_NOT_SETTLED' };
      const I = innerOf(st); if (!I || !I.gull) return { ok: false, reason: 'NO_PASSAGE_RECORD' };
      I.d26 = day26Obligations(st);
      return { ok: true, changed: true, always: true, reason: null, state: st };
    };
    return t;
  }

  /* ── 8 · Controlled mutation (Phase 3C.1; Schema 4: ledger and per-transaction scopes) ────────────────────────── */
  /* What each transaction type may change [docs/save-load-architecture.md §8.2]. Each entry masks the fields the type may
     change; everything else, compared as JSON, must come back identical. The ledger is masked here and checked on its
     own: the old ledger must be an unchanged prefix of the new one, longer by exactly this transaction's entry. Never in
     any scope: world, schema, version, source. The lists are constants: a caller can neither extend one nor bring its own. */
  const SCOPES = {
    INCIDENT_REGISTER: (s) => { s.shared.incidents = null; s.shared.morale.value = null; },
    INCIDENT_RECOVER:  (s) => { s.shared.incidents = null; s.shared.morale.value = null; },
    // today's assignment entries of the people in the plan, and nothing else (not morale, Incidents, stages, the
    // reassignment allowance, another day, or anyone not in the plan)
    DISPATCH:          (s, x) => { (x.crew || []).forEach(c => { if (s.crew[c] && s.crew[c].days) s.crew[c].days[String(x.day)] = null; }); if (isObj(s.daylog[String(x.day)])) s.daylog[String(x.day)].dispatch = null; },
    // the day's work: stages and status of the tasks, what the crew now knows, and the day's own result record. Not
    // morale, Incidents, the allowance, assignments, another day's log, the day itself.
    SETTLE:            (s, x) => { s.cores = null; s.ops = null; s.knowledge = null; Object.keys(s.daily).forEach(k => { if (hasOwn(ROUTE_DAILY, k)) s.daily[k] = null; }); const L = s.daylog[String(x.day)]; if (isObj(L)) { L.settled = null; L.results = null; } },
    // entering the next day: the day, each person's new empty day entry, the tasks that open or expire with the day,
    // the new day's log, and closing the finished day's log. No result of a finished day.
    // [4.2 dynamic loop] the 10:30 watch: the day's watch record, a filed report, and the one thing in `world` any
    // transaction may touch: the list of world events (world.hidden is never in any scope).
    WATCH:             (s, x) => { delete s.world.events; s.knowledge.evidence = null; if (isObj(s.daylog[String(x.day)])) s.daylog[String(x.day)].watch = null; },
    // the noon decision: its record and Marek's entry for today. No stage, no result, nobody else. [12-01] not the
    // legacy allowance record either
    NOON_DECISION:     (s, x) => { if (s.crew[x.crew] && s.crew[x.crew].days) s.crew[x.crew].days[String(x.day)] = null; if (isObj(s.daylog[String(x.day)])) s.daylog[String(x.day)].noon = null; },
    // the 11:30 call: its record, the commitments it makes, and the radio task's own record
    RADIO:             (s, x) => { s.commitments = null; if (isObj(s.ops)) s.ops['O25-RECV'] = null; if (isObj(s.daylog[String(x.day)])) s.daylog[String(x.day)].radio = null; },
    // [final review] the 07:45 report: the filed records and the commitments (the 06:30 appointment's closing). Nothing else.
    BRIEFING:          (s, x) => { s.commitments = null; s.knowledge.evidence = null; },
    // the 14:00 stage signing: the sea-chest Core and nothing else (no result, no allowance, nobody's assignment)
    STAGE_HANDOVER:    (s, x) => { if (isObj(s.cores)) s.cores.SEA_CHEST = null; },
    // a photograph: the photography state and nothing else
    PHOTO:             (s) => { s.shared.photography = null; },
    // [Schema 6] Sherrard Sound (section 11): the scenario fixture and the passage may create and change the route's own
    // record and nothing else; a radio receipt changes only the radio log inside it
    INNER_SCENARIO:    (s) => { if (isObj(s.route_state)) delete s.route_state[SS]; },
    GULL:              (s) => { if (isObj(s.route_state) && isObj(s.route_state[SS])) { s.route_state[SS].gull = null; const I = s.route_state[SS]; if (I.scenario_source === 'DEFAULT' && isObj(I.radio) && Array.isArray(I.radio.received) && !I.radio.received.length) delete s.route_state[SS]; } },   // created by the arrival: an untouched default record
    LOCAL_RADIO:       (s) => { if (isObj(s.route_state) && isObj(s.route_state[SS])) s.route_state[SS].radio = null; },
    // the confirmed water plan: that Core only. The Day 26 handoff: its own record inside the route's record only
    WATER_PLAN:        (s) => { if (isObj(s.cores)) s.cores.FRESHWATER_PLAN = null; },
    ROUTE_HANDOFF:     (s) => { if (isObj(s.route_state) && isObj(s.route_state[SS])) delete s.route_state[SS].d26; },
    // [review 12-07] a route Core the day's opening creates is in scope: one that starts on the new day, or one that the
    // opening creates now for an earlier day (a Schema 5 day migrated after its dispatch had none) and that is exactly a
    // fresh Core. A route Core with any recorded work is never excused.
    DAY_ADVANCE:       (s, x) => { Object.keys(s.cores).forEach(k => { if (CORE_DEFS[k] && CORE_DEFS[k].route && (CORE_DEFS[k].first_available_day === x.to || JSON.stringify(s.cores[k]) === JSON.stringify(newRouteCore(k)))) delete s.cores[k]; });
      Object.keys(s.daily).forEach(k => { if (hasOwn(ROUTE_DAILY, k)) { if (ROUTE_DAILY[k].day === x.to) delete s.daily[k]; else { s.daily[k].final = null; s.daily[k].closed = null; } } });   // [Schema 6] the route work a day opens and closes
      s.voyage.day = null; Object.values(s.crew).forEach(c => { delete c.days[String(x.to)]; }); s.ops = null; delete s.daylog[String(x.to)]; if (isObj(s.daylog[String(x.from)])) s.daylog[String(x.from)].closed = null; }
  };
  const masked = (st, type, x) => { const s = clone(st); s.ledger = null; SCOPES[type](s, x || {}); return JSON.stringify(s); };
  /* Transactions whose own pure rule already answers a repeat (an Incident registered again: ALREADY_REGISTERED; a
     Recovery applied again: refused) keep that answer, so the reasons the existing tests and the log know are
     unchanged; the ledger entry is still written when they apply. Every newer type looks its id up FIRST and answers
     ALREADY_APPLIED without computing anything (§8.2 step 2). */
  const RULE_ANSWERS_REPEAT = { INCIDENT_REGISTER: true, INCIDENT_RECOVER: true };
  /* One controller = one state and the only way to change it. io: get / set (the state it guards), bounds() (morale bounds),
     definitions (approved Incident story events), notify(detail) and log(type, data) (both optional), recovery (bool). */
  function makeController(io) {
    const told = new Set();
    function report(rec, detail) {
      const key = [rec.transaction, rec.id, rec.status, rec.reason].join('|');
      if (rec.status !== 'applied') { if (told.has(key)) return; told.add(key); }       // a repeated refusal or repeat is reported once
      if (io.log) { try { io.log('campaign_transaction', rec); } catch (e) {} }
      if (rec.status === 'applied' && io.notify) { try { io.notify(detail); } catch (e) {} }
    }
    /* t = { type, id (the log id), txn (the ledger id; null: none can be derived), scope (what SCOPES[type] needs),
             transition (pure: state copy, bounds → { ok, changed, reason, state, ... }) }
       The sequence of §8.2: copy → (repeat? ALREADY_APPLIED) → the type's own rule → scope → ledger entry → validate →
       one assignment → report. A refusal at any step stores nothing and announces nothing. */
    function commit(t) {
      const type = t.type, cur = io.get(), day = cur && cur.voyage ? cur.voyage.day : null, tid = str(t.id) ? t.id : null, txn = str(t.txn) ? t.txn : null;
      const out = (status, reason, extra) => { report({ transaction: type, id: tid, day, status, reason: reason || null, txn }, { type, day, morale_changed: !!(extra && extra.morale_changed) });
        return Object.assign({ ok: status !== 'refused', changed: status === 'applied', status, reason: reason || null, incident: null, morale_changed: false, restored: 0, txn, dispatch: null, errors: [], results: null }, extra || {}); };
      if (!cur) return out('refused', 'NOT_ACTIVE');
      if (t.refuse) return out('refused', t.refuse);
      const b = io.bounds(); if (!okBounds(b)) return out('refused', 'NO_MORALE_BOUNDS');
      if (!Array.isArray(cur.ledger)) return out('refused', 'NO_LEDGER');
      if (!RULE_ANSWERS_REPEAT[type]) {                                                             // §8.2 step 2
        if (!txn) return out('refused', 'NO_TRANSACTION_ID');
        if (cur.ledger.some(e => e.id === txn)) return out('no_change', 'ALREADY_APPLIED');
      }
      let r; try { r = t.transition(clone(cur), b); } catch (x) { return out('refused', 'ERROR'); }
      if (!r || !r.ok) return out('refused', (r && r.reason) || 'ERROR', r && r.errors ? { errors: r.errors.slice(0, 8) } : null);
      if (!r.always && (!r.changed || JSON.stringify(r.state) === JSON.stringify(cur))) return out('no_change', r.reason || 'NO_CHANGE', { incident: r.incident ? clone(r.incident) : null });
      if (!txn) return out('refused', 'NO_TRANSACTION_ID');
      if (cur.ledger.some(e => e.id === txn)) return out('refused', 'LEDGER_ID_IN_USE');            // a rule said "new" for an id already recorded
      if (masked(r.state, type, t.scope) !== masked(cur, type, t.scope)) return out('refused', 'OUT_OF_SCOPE_CHANGE');
      if (JSON.stringify(r.state.ledger) !== JSON.stringify(cur.ledger)) return out('refused', 'OUT_OF_SCOPE_CHANGE');   // the rule may not touch the ledger itself
      r.state.ledger = cur.ledger.concat([ledgerEntry(txn, type, day)]);
      let v; try { v = validate(r.state, { bounds: b }); } catch (x) { v = { ok: false }; }
      if (!v.ok) return out('refused', 'INVALID_RESULT', { errors: (v.errors || []).slice(0, 6) });
      const moved = r.state.shared.morale.value !== cur.shared.morale.value;
      io.set(clone(r.state));
      return out('applied', null, { incident: r.incident ? clone(r.incident) : null, morale_changed: moved, restored: r.restored || 0, dispatch: r.dispatch ? clone(r.dispatch) : null, results: r.results ? clone(r.results) : null });
    }
    const C = {
      isActive: () => !!io.get(),
      morale: () => { const s = io.get(); return s ? { value: s.shared.morale.value } : null; },
      read: () => (io.get() ? clone(io.get()) : null),
      playerView: () => (io.get() ? playerViewOf(io.get()) : null),
      // Definitions always come from the controller, never from the caller.
      registerIncident: occurrence => { const id = isObj(occurrence) ? occurrence.id : null;
        return commit({ type: 'INCIDENT_REGISTER', id, txn: str(id) ? 'incident:' + id : null, transition: (st, b) => registerIncident(st, isObj(occurrence) ? clone(occurrence) : occurrence, { bounds: b, definitions: io.definitions }) }); },
      // [4.2] The morning dispatch of the current day. The caller names the opportunity (content defines it) and the plan;
      // the controller knows which opportunities exist on which day, derives the id and revalidates the whole plan.
      dispatch: (opportunity, plan) => commit(dispatchTransaction(io.get(), opportunity, plan)),
      // [4.2] The day's settlement (one per day) and the step into the next day. Neither takes anything from the caller
      // but the name of the opportunity / nothing: results come from the state's own records and the approved rules.
      settle: opportunity => commit(settleTransaction(io.get(), opportunity)),
      // [4.2 dynamic loop] the day's fixed moments. Each takes a name or the player's answer, never a state or a result.
      watch: context => commit(watchTransaction(io.get(), context, io.watchContexts)),
      noon: choice => commit(noonTransaction(io.get(), choice)),
      briefing: name => commit(briefingTransaction(io.get(), name)),          // [final review] the name of the morning report
      stageHandover: () => commit(stageHandoverTransaction(io.get())),       // [final review] no argument: the handover is the noon decision's own record
      radio: answers => commit(radioTransaction(io.get(), answers)),
      photo: id => commit(photoTransaction(io.get(), id, io.photoDefs())),   // [Schema 5] the opportunity's id; its definition is the content's
      // [Schema 6] Sherrard Sound: the name of a fixture / a passage step / a radio record. Never a time, a state or a result.
      innerScenario: name => commit(scenarioTransaction(io.get(), name)),
      gull: action => commit(gullTransaction(io.get(), action)),
      localRadio: id => commit(localRadioTransaction(io.get(), id)),
      waterPlan: mode => commit(waterPlanTransaction(io.get(), mode)),
      day26: () => commit(day26Transaction(io.get())),
      advance: () => commit(advanceTransaction(io.get()))
    };
    if (io.recovery) C.applyRecovery = completion => { const id = isObj(completion) ? completion.incidentId : null;
      return commit({ type: 'INCIDENT_RECOVER', id, txn: str(id) ? 'recovery:' + id : null, transition: (st, b) => applyRecovery(st, isObj(completion) ? clone(completion) : completion, { bounds: b }) }); };
    return C;
  }
  // The real morale bounds: content/meta.js → meta.morale (the same object morale.js reads).
  // [Schema 5] the photography opportunities the loaded content declares (content `photos`); read at the moment of use
  const livePhotoDefs = () => clone((window.VOYAGE_CONTENT && window.VOYAGE_CONTENT.photos) || {});
  const liveBounds = () => { const m = (window.VOYAGE_CONTENT && window.VOYAGE_CONTENT.meta && window.VOYAGE_CONTENT.meta.morale) || {}; return { min: m.min, max: m.max }; };
  function announce(detail) { try { window.dispatchEvent(new CustomEvent('voyage:campaign', { detail: { type: detail.type, day: detail.day, morale_changed: !!detail.morale_changed } })); } catch (e) {} }
  // The live controller: the stored state, the production registry (empty), no Recovery command.
  const LIVE = makeController({ get: () => ACTIVE, set: s => { ACTIVE = s; }, bounds: liveBounds, definitions: INCIDENT_DEFS, watchContexts: WATCH_CONTEXTS, photoDefs: livePhotoDefs, notify: announce,
    log: (t, d) => { if (window.Voyage && window.Voyage.log) window.Voyage.log.log(t, d); }, recovery: false });
  const commitIncident = occurrence => LIVE.registerIncident(occurrence);     // one argument: nothing else is read
  const commitDispatch = (opportunity, plan) => LIVE.dispatch(opportunity, plan);   // [4.2] two arguments; definitions are the production list
  const commitSettlement = opportunity => LIVE.settle(opportunity);                 // [4.2] one argument: the name of the day's settlement
  const commitWatch = context => LIVE.watch(context);                               // [4.2] one argument: the name of the 10:30 context
  const commitNoon = choice => LIVE.noon(choice);                                   // [4.2] one argument: KEEP | REASSIGN
  const commitBriefing = name => LIVE.briefing(name);                               // [final review R1/R3] one argument: the name of the morning report
  const commitStageHandover = () => LIVE.stageHandover();                           // [final review R2] no argument
  const commitRadio = answers => LIVE.radio(answers == null ? null : answers);      // [4.2] the two answers, or nothing for the silent window
  /* [Schema 5] Before the handoff the photograph is Day 23's: same rules, same answer shape, kept in
     persistent.photography. It needs a Day 23 scene, an opportunity the content declares for Day 23 with no route, and a
     sheet. A repeat is ALREADY_APPLIED and uses nothing. */
  function commitPhotoDay23(id) {
    const V = window.Voyage, txn = typeof id === 'string' && /^[a-z][a-z0-9_]*$/.test(id) ? 'photo:' + id : null;
    const out = (status, reason) => { const rec = { transaction: 'PHOTO', id: txn, day: PHOTO_FIRST_DAY, status, reason: reason || null, txn };
      try { if (V && V.log) V.log.log('campaign_transaction', rec); } catch (e) {}
      if (status === 'applied') announce({ type: 'PHOTO', day: PHOTO_FIRST_DAY, morale_changed: false });
      return { ok: status !== 'refused', changed: status === 'applied', status, reason: reason || null, incident: null, morale_changed: false, restored: 0, txn, dispatch: null, errors: [], results: null }; };
    if (!V || !isObj(V.persistent)) return out('refused', 'NOT_ACTIVE');
    const defs = livePhotoDefs(), d = txn && Object.prototype.hasOwnProperty.call(defs, id) ? defs[id] : null;
    if (!d || !photoDefOk(d)) return out('refused', 'UNKNOWN_OPPORTUNITY');
    const ph = day23Photography(V.persistent); if (!ph) return out('refused', 'INVALID_STATE');
    if (ph.photos.some(x => x.id === id)) return out('no_change', 'ALREADY_APPLIED');
    if (d.day !== PHOTO_FIRST_DAY || !/^d23_/.test(String((V.state || {}).scene || ''))) return out('refused', 'NOT_TODAY');
    if (d.route != null) return out('refused', 'OTHER_ROUTE');
    if (ph.remaining < 1) return out('refused', 'NO_FILM');
    ph.photos.push({ id, day: PHOTO_FIRST_DAY, route: null, sheet: ph.photos.length + 1 }); ph.remaining = ph.initial - ph.photos.length;
    V.persistent.photography = ph;
    return out('applied', null);
  }
  const commitPhoto = id => ACTIVE ? LIVE.photo(id) : commitPhotoDay23(id);        // [Schema 5] one argument: the opportunity id
  // The one inventory as it stands now, whoever holds it (a copy; null only if Day 23's record is unreadable)
  const photographyNow = () => ACTIVE ? clone(ACTIVE.shared.photography) : day23Photography((window.Voyage || {}).persistent);
  // Can this opportunity be taken now? Same answer shape as photoOffer(state, id).
  function photoOfferNow(id) {
    if (ACTIVE) return photoOffer(ACTIVE, id, livePhotoDefs());
    const V = window.Voyage, ph = day23Photography((V || {}).persistent), defs = livePhotoDefs(), d = typeof id === 'string' && Object.prototype.hasOwnProperty.call(defs, id) ? defs[id] : null;
    const o = { known: !!d && photoDefOk(d), captured: !!ph && ph.photos.some(x => x.id === id), available: false, reason: null, remaining: ph ? ph.remaining : null };
    if (!ph) return Object.assign(o, { reason: 'INVALID_STATE' });
    if (!o.known) return Object.assign(o, { reason: 'UNKNOWN_OPPORTUNITY' });
    if (o.captured) return Object.assign(o, { reason: 'ALREADY_CAPTURED' });
    if (d.day !== PHOTO_FIRST_DAY || !/^d23_/.test(String(((V || {}).state || {}).scene || ''))) return Object.assign(o, { reason: 'NOT_TODAY' });
    if (d.route != null) return Object.assign(o, { reason: 'OTHER_ROUTE' });
    if (ph.remaining < 1) return Object.assign(o, { reason: 'NO_FILM' });
    return Object.assign(o, { available: true });
  }
  const commitInnerScenario = name => LIVE.innerScenario(name);                    // [Schema 6] QA / explicit fixture, before the passage, once
  const commitGull = action => LIVE.gull(action);                                   // [Schema 6] ARRIVE | WAIT_1 | WAIT_2 | PROCEED | HOLD | REVIEW | ONWARD
  const commitLocalRadio = id => LIVE.localRadio(id);                               // [Schema 6] E25-LOCAL-01 | E25-LOCAL-02 | E25-ALIAS
  const commitWaterPlan = mode => LIVE.waterPlan(mode);                              // [Schema 6] NORMAL | WIDER_MARGIN, once, a feasible plan only
  const commitDay26Handoff = () => LIVE.day26();                                    // [Schema 6] no argument: once, after the Day 25 settlement
  const commitAdvance = () => LIVE.advance();                                       // [4.2] no argument: the next day, once
  const morale = () => LIVE.morale();                                         // null before the handoff
  /* For tests: the same mechanism around a state of its own (a copy of what is passed in). It has no access to the stored
     state, the log or the HUD; its definitions and bounds are fixed when it is made. null if the state or bounds are invalid. */
  function isolatedController(state, opts) {
    const o = isObj(opts) ? opts : {};
    if (!isObj(state) || !okBounds(o.bounds)) return null;
    let v; try { v = validate(state, { bounds: o.bounds }); } catch (x) { return null; }
    if (!v.ok) return null;
    let own = clone(state); const b = { min: o.bounds.min, max: o.bounds.max }, defs = isObj(o.definitions) ? clone(o.definitions) : {};
    return makeController({ get: () => own, set: s => { own = s; }, bounds: () => ({ min: b.min, max: b.max }), definitions: defs, watchContexts: WATCH_CONTEXTS, photoDefs: () => (isObj(o.photo_defs) ? clone(o.photo_defs) : livePhotoDefs()),
      notify: typeof o.notify === 'function' ? o.notify : null, log: typeof o.log === 'function' ? o.log : null, recovery: true });
  }

  window.VoyageCampaign = { commitInnerScenario, commitGull, commitLocalRadio, commitWaterPlan, commitDay26Handoff, day26Obligations: st => (isObj(st) && routeOf(st) === 'SHERRARD_SOUND' ? day26Obligations(clone(st)) : null),
    ROUTE_DAILY: clone(ROUTE_DAILY), INNER_WORK: clone({ WORK, OP_PRIORITY, BOARD_TARGET }), gullOptions, capeView, capePhoto, innerBoard: (state, day) => composeBoard(clone(state), day), DECK_ACCESS: clone(DECK_ACCESS), LEDGER_SYNC_MIN_SCOPES, radioAt, waterPlans, waterReviewFlags, waterForecast, absMin, INNER: clone(INNER), GULL_ACTIONS: GULL_ACTIONS.slice(),
    gullFactAt: (sc, t) => clone(gullFactAt(sc, t)), positionAt: (st, t) => positionAt(innerOf(st) ? innerOf(st).gull : null, t),
    commitIncident, commitDispatch, commitSettlement, commitAdvance, commitWatch, commitNoon, commitRadio, commitBriefing, commitStageHandover, commitPhoto, photoOffer: (state, id) => photoOffer(state, id, livePhotoDefs()), photoOfferNow, photography: photographyNow, FILM_SHEETS, noonOptions, radioFacts, arrangementsOn, WATCH_CONTEXTS: Object.keys(WATCH_CONTEXTS), OPS_DEFS: clone(OPS_DEFS), LAST_PLAYABLE_DAY, h2State, migrate, txnId, DISPATCH_OPPORTUNITIES: clone(DISPATCH_OPPORTUNITIES), LEDGER_TYPES: LEDGER_TYPES.slice(), MIGRATES_FROM: MIGRATES_FROM.slice(), morale, isolatedController, TOOL_SPECIALIST, SCHEMA, VERSION, INCIDENT_DEFS: clone(INCIDENT_DEFS), INCIDENT_STATUS: INCIDENT_STATUS.slice(), registerIncident, recoveryEligibility, recoveryPersonnel, applyRecovery, playerViewOf, handoffToDay24, handoffBlockedBy, isActive, active, playerView, openCores, handoffStatus, DEADLINE: clone(DEADLINE), CORE_DEFS: clone(CORE_DEFS), DAILY_TASKS: DAILY_TASKS.slice(), HOLD2_BY_CARGO: clone(HOLD2_BY_CARGO), COMMITMENTS: clone(COMMITMENTS),
    create, fromDay23, validate, remainingStages, serialize, snapshotNow, coreDefinition, mandatoryDay, restoreAtBoot, bootProblem: () => restoreProblem(),
    // read-only validation of a candidate record (see recordProblem above): never an installation
    recordProblem: function (record) { return arguments.length === 1 ? recordProblem(record) : { reason: 'NOT_A_RECORD', errors: [] }; } };
})();
