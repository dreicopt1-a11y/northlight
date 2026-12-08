/* task-lifecycle.js */
/*
 * Northlight — Shared task planning and lifecycle (Phase 4.1). Loaded after campaign-state.js. PURE: reads a Campaign
 * State handed in and returns new objects. It is not wired to any scene, to the board, to the stored active state, to
 * Voyage.persistent, to storage or to the log, and it keeps no state of its own.
 *
 * What it answers, for whichever route was committed (there is one set of rules; the route is never looked at):
 *   - what work exists on the state's current day, and where it comes from;
 *   - who may take it (approved requirements, one primary assignment a day);
 *   - whether a proposed plan is legal;
 *   - what a legal plan looks like as a DRAFT on a copy of the state.
 * Nothing here dispatches, performs, settles or completes work, files evidence, moves morale or changes the day.
 *
 * WHERE WORK COMES FROM
 *   1. INHERITED_CORE     a Core in the state that is still OPEN (lifecycle OPEN, not resolved). Its requirements
 *                         (capacity, qualified crew, needs_one_of) are the approved Day 23 task definition as the state
 *                         carries it; its remaining stages are the stages not done. Today: C23-H2 (HOLD2), C23-SC (SEA_CHEST).
 *   2. DAY_RECORD         a Daily Task record of the state's own day that is not final (only while Day 23 is being read).
 *   3. APPROVED_DAY_TASK  a task approved for one specific day: DAY_TASK_DEFS below. THE PRODUCTION LIST IS EMPTY: no
 *                         Day 24 task has been approved. The pure functions accept an explicit `ctx.definitions` so the
 *                         rules can be tested with fixtures; the live integration (Phase 4.2) must use DAY_TASK_DEFS only.
 *   Not work: a resolved Core (CORE_RESOLVED), a legacy-excluded Core (LEGACY_EXCLUDED), a Daily Task record of an
 *   earlier day (DAILY_TASK_CLOSED: history, never reopened), anything else (UNKNOWN_TASK).
 *
 * RULES
 *   Primary assignment   one per assignable crew member per game day (crew.days[day].primary_used). Dispatched work
 *                        keeps it used, also after an interruption. A draft uses nothing. Earlier days do not count.
 *   Qualification        requirements.qualified of the task (own keys only). A day's qualifications are DERIVED from the
 *                        work available that day (qualifications()); an empty stored list on Day 24 means only that
 *                        nothing has been derived yet.
 *   Capacity             requirements.capacity, counted per day: people already dispatched to the task today plus the plan.
 *   needs_one_of         at least one of the listed people in the day's team.
 *   Stages               a team must be able to do at least one remaining stage. STAGE_PERFORMERS names the stages only
 *                        certain people can do: Hold 2 tool securing is Marek's (campaign-state.js TOOL_SPECIALIST). A
 *                        stage that is done is never offered or credited again; an optional stage is never owed.
 *                        An assignment is refused only when the day's team can do NONE of the available stages; it
 *                        need not be able to resolve the Core.
 *   Optional stages      useful work once their prerequisites hold, and only then offered: every stage before it in the
 *                        Core's order is done, and for Hold 2's temporary securing the looseness has actually been
 *                        observed (knowledge.hold2). Before that it is not listed anywhere, so nothing hints at a
 *                        finding nobody has made. Doing one never makes it owed and never resolves the Core.
 *   Core lifecycle       due: NOT_DUE before the mandatory day, MANDATORY_TODAY on it, OVERDUE after. It is a label for
 *                        the later mandatory processing; nothing is completed, failed or abandoned here.
 *   Commitments          listed with their due day and status, apart from tasks. Whether keeping one uses a primary
 *                        assignment has NOT been specified: `assignment_rule: 'NOT_SPECIFIED'`, and none is used.
 *   Reassignment         [12-01] the answer to an approved event, never a resource: no allowance, no quota. Moving
 *                        someone who has not been dispatched today is ordinary scheduling, not a reassignment.
 *                        checkReassignment() answers two separate things about a move: `ok`, whether it would be
 *                        operationally legal (qualification, the target team, as for a plan), and `permitted`,
 *                        whether it may be made NOW: `ok` and offered by the day's open approved decision (Day 24
 *                        noon, branch 1B: VoyageCampaign.noonOptions; only the move that event offers). No open
 *                        event, nothing is permitted; Day 25 has none. It commits nothing: the event's own command does. The Day 23 14:10 flow
 *                        (late assignment, displacement) stays in chart.js and is not re-modelled.
 *   Visibility           planningView() is the player-facing projection: no hidden world, and for a Hold 2 nobody has
 *                        inspected it offers the inspection only (as VoyageCampaign.playerViewOf). `optional_stages`
 *                        lists optional work apart from the owed stages, and only once its prerequisites hold.
 *
 * API (window.VoyageTasks)
 *   availableWork(state, ctx?)           -> { ok, reason, day, work[], unavailable[], commitments[], reassignment, rejected_definitions[] }
 *   qualifications(state, ctx?)          -> { crewId: [task ids available today the person is qualified for] }
 *   eligibility(state, crewId, taskId, ctx?) -> { ok, reason, detail, role }
 *   validatePlan(state, plan, ctx?)      -> { ok, reason, errors[], day, assignments[], teams{}, free[] }      plan = { day, assignments: [{ crew, task }] }
 *   draftState(state, plan, ctx?)        -> { ok, reason, errors[], state }   a COPY with the plan as today's draft
 *   checkReassignment(state, move, ctx?) -> { ok, reason, from, to, offered, permitted, decision, uses_allowance: false }   move = { crew, to }
 *   planningView(state, ctx?)            -> player-facing projection
 *   ctx = { definitions }   optional day-task definitions { id: { id, day, requirements: { capacity, qualified, needs_one_of } } }
 */
(function () {
  'use strict';
  const K = window.VoyageCampaign;
  if (!K) return;
  const clone = o => (o == null ? o : JSON.parse(JSON.stringify(o)));
  const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
  const own = (o, k) => isObj(o) && typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const str = v => typeof v === 'string' && v.length > 0;

  const DAY_TASK_DEFS = {};                                                  // approved day tasks for production: none yet
  const STAGE_PERFORMERS = { HOLD2: { TOOL_SECURE: [K.TOOL_SPECIALIST] } };  // stages only these people can do
  const DUE = (day, mandatory) => (!Number.isInteger(mandatory) ? null : day < mandatory ? 'NOT_DUE' : day === mandatory ? 'MANDATORY_TODAY' : 'OVERDUE');

  // A usable state: validates, and has a current day with a record for every crew member.
  function entry(state) {
    if (!isObj(state) || !isObj(state.cores) || !isObj(state.daily) || !isObj(state.crew) || !isObj(state.voyage) || !isObj(state.shared)) return { reason: 'INVALID_STATE', errors: ['not a Campaign State'] };
    let v; try { v = K.validate(state); } catch (x) { return { reason: 'INVALID_STATE', errors: [String(x && x.message || x)] }; }
    if (!v.ok) return { reason: 'INVALID_STATE', errors: v.errors.slice(0, 8) };
    if (!Number.isInteger(state.voyage.day)) return { reason: 'NO_CURRENT_DAY', errors: [] };
    if (Object.keys(state.crew).some(id => !isObj(state.crew[id].days[String(state.voyage.day)]))) return { reason: 'NO_DAY_RECORD', errors: [] };
    return null;
  }
  // Day-task definitions that may be used on this state's day. Anything malformed, for another day, or colliding with a
  // task the state already has a record of is refused and listed, never repaired.
  function dayTasks(state, ctx) {
    const defs = isObj(ctx) && isObj(ctx.definitions) ? ctx.definitions : DAY_TASK_DEFS, day = state.voyage.day, good = {}, rejected = [];
    Object.keys(defs).forEach(id => {
      const d = defs[id], r = isObj(d) ? d.requirements : null, no = why => rejected.push({ task_id: id, reason: why });
      if (!isObj(d) || d.id !== id || !str(id)) return no('MALFORMED');
      if (own(state.cores, id) || own(state.daily, id) || own(state.ops || {}, id)) return no('ID_IN_USE');                  // never a way to reopen yesterday's record
      if (!Number.isInteger(d.day)) return no('NO_DAY');
      if (d.day !== day) return;                                                                 // approved, but for another day: simply not today's work
      if (!isObj(r) || !Number.isInteger(r.capacity) || r.capacity < 1 || !isObj(r.qualified) || !Object.keys(r.qualified).length) return no('MALFORMED');
      if (Object.keys(r.qualified).some(c => !own(state.crew, c) || !state.crew[c].assignable)) return no('UNKNOWN_OR_UNASSIGNABLE_CREW');
      if (r.needs_one_of != null && (!Array.isArray(r.needs_one_of) || !r.needs_one_of.length || r.needs_one_of.some(c => !own(r.qualified, c)))) return no('MALFORMED');
      good[id] = { task_id: id, kind: 'DAILY', source: 'APPROVED_DAY_TASK', core_id: null, day: d.day, requirements: { capacity: r.capacity, qualified: clone(r.qualified), needs_one_of: r.needs_one_of ? r.needs_one_of.slice() : null },
        first_available_day: d.day, mandatory_day: null, due: null, remaining: [], required_remaining: [], optional_available: [], done: [] };
    });
    return { good, rejected };
  }
  // An optional stage may be offered only when its prerequisites actually hold: the stages before it in the Core's order
  // are done, and what it would act on has been observed (Hold 2: looseness seen at an inspection).
  const OPTIONAL_NEEDS = { HOLD2: { TEMPORARY_SECURE: st => { const h = (st.knowledge || {}).hold2 || {}; return h.inspected === true && h.looseness_observed === true; } } };
  function optionalReady(state, core, index) {
    if (core.stages.slice(0, index).some(s => s.state === 'NOT_DONE')) return false;
    const need = (OPTIONAL_NEEDS[core.id] || {})[core.stages[index].id];
    return need ? need(state) === true : true;
  }
  // Everything that can be assigned today (engine side), and everything that cannot, with the reason.
  function catalog(state, ctx) {
    const day = state.voyage.day, work = {}, unavailable = {};
    Object.values(state.cores).forEach(c => {
      if (c.lifecycle === 'LEGACY_EXCLUDED') { unavailable[c.id] = 'LEGACY_EXCLUDED'; return; }
      if (c.resolved === true || c.lifecycle !== 'OPEN') { unavailable[c.id] = 'CORE_RESOLVED'; return; }
      if (Number.isInteger(c.first_available_day) && c.first_available_day > day) { unavailable[c.id] = 'NOT_YET_AVAILABLE'; return; }
      const def = K.CORE_DEFS[c.id] || { optional: [] }, remaining = c.stages.filter(s => s.state === 'NOT_DONE').map(s => s.id);
      work[c.id] = { task_id: c.id, kind: 'CORE', source: 'INHERITED_CORE', core_id: c.core_id, day, requirements: clone(c.requirements),
        first_available_day: c.first_available_day, mandatory_day: c.mandatory_day, due: DUE(day, c.mandatory_day),
        remaining, required_remaining: remaining.filter(s => !def.optional.includes(s)),
        optional_available: c.stages.filter((s, i) => def.optional.includes(s.id) && s.state !== 'DONE' && optionalReady(state, c, i)).map(s => s.id),
        done: c.stages.filter(s => s.state === 'DONE').map(s => s.id) };
    });
    Object.values(state.daily).forEach(d => {
      if (d.day === day && d.final !== true && d.closed !== true) work[d.id] = { task_id: d.id, kind: 'DAILY', source: 'DAY_RECORD', core_id: null, day, requirements: clone(d.requirements), first_available_day: day, mandatory_day: null, due: null, remaining: [], required_remaining: [], optional_available: [], done: [] };
      else unavailable[d.id] = 'DAILY_TASK_CLOSED';
    });
    // [4.2] Operational tasks the state carries (campaign-state.js OPS_DEFS: O24-ETA, D24-SWELL, O25-RECV): open, and
    // today within their days. A finished or expired one is history, like a closed Daily Task.
    Object.values(state.ops || {}).forEach(o => {
      if (o.status === 'OPEN' && o.day <= day && o.last_day >= day) work[o.id] = { task_id: o.id, kind: 'OPERATIONAL', source: 'APPROVED_DAY_TASK', core_id: null, day: o.day, requirements: clone(o.requirements), first_available_day: o.day, mandatory_day: null, due: null, remaining: [], required_remaining: [], optional_available: [], done: [], carried: o.day < day };
      else unavailable[o.id] = o.status === 'DONE' ? 'TASK_DONE' : o.status === 'EXPIRED' ? 'TASK_EXPIRED' : 'NOT_TODAY';
    });
    const dt = dayTasks(state, ctx); Object.assign(work, dt.good);
    return { day, work, unavailable, rejected: dt.rejected };
  }
  const today = (state, crewId) => state.crew[crewId].days[String(state.voyage.day)];
  const onTaskToday = (state, taskId) => Object.keys(state.crew).filter(c => today(state, c).current_task === taskId);
  // Remaining stages this team could do (in the Core's order), and those it could not.
  function stagesFor(task, team) {
    const rule = STAGE_PERFORMERS[task.task_id] || {}, can = [], cannot = [];
    task.remaining.concat(task.optional_available.filter(s => !task.remaining.includes(s))).forEach(s => ((!rule[s] || rule[s].some(p => team.includes(p))) ? can : cannot).push(s));
    return { can, cannot, needs: [...new Set(cannot.reduce((a, s) => a.concat(rule[s]), []))] };
  }

  // The one feasibility check for a day's team on a task, used for a plan and for a reassignment alike: capacity,
  // needs_one_of, and (Core Tasks) at least one available stage the team can do. null when the team is feasible.
  function teamProblem(task, team) {
    if (team.length > task.requirements.capacity) return { code: 'CAPACITY_EXCEEDED', detail: team.length + ' for ' + task.requirements.capacity };
    const need = task.requirements.needs_one_of;
    if (Array.isArray(need) && need.length && !team.some(c => need.includes(c))) return { code: 'NEEDS_ONE_OF_UNMET', detail: need.join(',') };
    if (task.kind === 'CORE') { const st = stagesFor(task, team); if (!st.can.length) return { code: 'SPECIALIST_REQUIRED', detail: st.needs.join(',') }; }
    return null;
  }

  function availableWork(state, ctx) {
    const bad = entry(state); if (bad) return { ok: false, reason: bad.reason, errors: bad.errors, day: null, work: [], unavailable: [], commitments: [], reassignment: null, rejected_definitions: [] };
    const cat = catalog(state, ctx), day = cat.day, r = state.shared.reassignment;
    return { ok: true, reason: null, errors: [], day,
      work: Object.values(cat.work).map(clone),
      unavailable: Object.keys(cat.unavailable).map(id => ({ task_id: id, reason: cat.unavailable[id] })),
      commitments: state.commitments.map(c => ({ id: c.id, kind: c.kind, day: c.day, time: c.time, time_basis: c.time_basis, with: c.with, status: c.status,
        due: c.status !== 'PENDING' ? 'CLOSED' : c.day === day ? 'DUE_TODAY' : c.day < day ? 'PAST_DUE_DAY' : 'LATER', assignment_rule: 'NOT_SPECIFIED', uses_primary_assignment: null })),
      // [12-01] no allowance: whether the day's approved decision is open, and Day 23's own record (history, gates nothing)
      reassignment: { open_decision: openDecision(state), recorded: { used: r.used, used_on_day: r.used_on_day == null ? null : r.used_on_day } },
      rejected_definitions: cat.rejected };
  }
  function eligibilityIn(state, cat, crewId, taskId) {
    const no = (reason, detail) => ({ ok: false, reason, detail: detail || null, role: null });
    if (!own(state.crew, crewId)) return no('UNKNOWN_CREW');
    if (!str(taskId) || (!own(cat.work, taskId) && !own(cat.unavailable, taskId))) return no('UNKNOWN_TASK');
    if (!own(cat.work, taskId)) return no('TASK_NOT_AVAILABLE', cat.unavailable[taskId]);
    if (!state.crew[crewId].assignable) return no('NOT_ASSIGNABLE');
    const q = cat.work[taskId].requirements.qualified || {};
    if (!own(q, crewId)) return no('NOT_QUALIFIED');
    if (today(state, crewId).primary_used) return no('PRIMARY_ASSIGNMENT_USED', today(state, crewId).current_task || today(state, crewId).interrupted_from || null);
    return { ok: true, reason: null, detail: null, role: q[crewId] };
  }
  function eligibility(state, crewId, taskId, ctx) {
    const bad = entry(state); if (bad) return { ok: false, reason: bad.reason, detail: null, role: null };
    return eligibilityIn(state, catalog(state, ctx), crewId, taskId);
  }
  function qualifications(state, ctx) {
    const bad = entry(state); if (bad) return {};
    const cat = catalog(state, ctx);
    return Object.fromEntries(Object.keys(state.crew).map(c => [c, state.crew[c].assignable ? Object.keys(cat.work).filter(t => own(cat.work[t].requirements.qualified || {}, c)) : []]));
  }
  function validatePlan(state, plan, ctx) {
    const out = (ok, errors, extra) => Object.assign({ ok, reason: errors.length ? errors[0].code : null, errors, day: null, assignments: [], teams: {}, free: [], committed: false }, extra || {});
    const bad = entry(state); if (bad) return out(false, [{ code: bad.reason, crew: null, task: null, detail: bad.errors[0] || null }]);
    const cat = catalog(state, ctx), day = cat.day;
    if (!isObj(plan) || !Array.isArray(plan.assignments)) return out(false, [{ code: 'INVALID_PLAN', crew: null, task: null, detail: null }], { day });
    if (plan.day !== day) return out(false, [{ code: 'DAY_MISMATCH', crew: null, task: null, detail: 'the state is on day ' + day }], { day });
    const errors = [], seen = new Set(), list = [], byCrew = {};
    plan.assignments.forEach(a => {
      if (!isObj(a) || !str(a.crew) || !str(a.task)) { errors.push({ code: 'INVALID_ASSIGNMENT', crew: null, task: null, detail: null }); return; }
      const key = a.crew + '\u0000' + a.task; if (seen.has(key)) return; seen.add(key);            // the same line twice is one assignment
      const e = eligibilityIn(state, cat, a.crew, a.task);
      if (!e.ok) { errors.push({ code: e.reason, crew: a.crew, task: a.task, detail: e.detail }); return; }
      if (byCrew[a.crew]) { errors.push({ code: 'PRIMARY_ASSIGNMENT_CONFLICT', crew: a.crew, task: a.task, detail: byCrew[a.crew] }); return; }
      byCrew[a.crew] = a.task; list.push({ crew: a.crew, task: a.task, role: e.role });
    });
    const teams = {};
    [...new Set(list.map(a => a.task))].forEach(t => {
      const task = cat.work[t], planned = list.filter(a => a.task === t).map(a => a.crew), already = onTaskToday(state, t).filter(c => !planned.includes(c)), team = already.concat(planned), st = stagesFor(task, team);
      teams[t] = { planned, already_dispatched: already, team, capacity: task.requirements.capacity, stages_team_can_do: st.can, stages_team_cannot_do: st.cannot };
      const p = teamProblem(task, team); if (p) errors.push({ code: p.code, crew: null, task: t, detail: p.detail });
    });
    // [4.2] Day 25 Mandatory Assignment Enforcement (approved 2026-11-23): see lockState() below.
    const lock = lockIn(state, cat), mk = byCrew[K.TOOL_SPECIALIST] || null;
    if (lock.state !== 'FREE' && !today(state, K.TOOL_SPECIALIST).primary_used && !lock.due.includes(mk))
      errors.push({ code: lock.state === 'LOCKED_SINGLE' ? 'MANDATORY_ASSIGNMENT_REQUIRED' : 'MANDATORY_CHOICE_REQUIRED', crew: K.TOOL_SPECIALIST, task: lock.state === 'LOCKED_SINGLE' ? lock.due[0] : null, detail: lock.due.join(',') });
    return out(!errors.length, errors, { day, assignments: list, teams, lock,
      free: Object.keys(state.crew).filter(c => state.crew[c].assignable && !today(state, c).primary_used && !byCrew[c]) });
  }
  // The plan as today's DRAFT on a copy of the state. Nothing is dispatched: primary assignments, current tasks, Cores,
  // Daily Tasks, commitments, evidence, morale and the day are exactly as they were.
  function draftState(state, plan, ctx) {
    const v = validatePlan(state, plan, ctx);
    if (!v.ok) return { ok: false, reason: v.reason, errors: v.errors, state: null };
    const missing = v.assignments.filter(a => !own(state.cores, a.task) && !own(state.daily, a.task) && !own(state.ops || {}, a.task));
    if (missing.length) return { ok: false, reason: 'DAY_TASK_RECORD_MISSING', errors: missing.map(a => ({ code: 'DAY_TASK_RECORD_MISSING', crew: a.crew, task: a.task, detail: null })), state: null };
    const next = clone(state), q = qualifications(state, ctx), d = String(v.day);
    Object.keys(next.crew).forEach(c => { const x = next.crew[c].days[d], a = v.assignments.find(y => y.crew === c);
      x.qualified_for = q[c].filter(t => own(state.cores, t) || own(state.daily, t) || own(state.ops || {}, t));
      if (!x.primary_used) x.draft_task = a ? a.task : null; });
    const chk = K.validate(next);
    if (!chk.ok) return { ok: false, reason: 'INVALID_RESULT', errors: chk.errors.slice(0, 8).map(e => ({ code: 'INVALID_RESULT', crew: null, task: null, detail: e })), state: null };
    return { ok: true, reason: null, errors: [], state: next };
  }
  /* [4.2] Day 25 Mandatory Assignment Enforcement. Shared by both routes; the route is never read.
       An inherited Core that is still OPEN on its mandatory day (first day + 2) takes the tool specialist's primary
       assignment that day:
         FREE                no such Core: Marek may take any approved work he is qualified for, or stay in Reserve
         LOCKED_SINGLE       one: Marek's assignment today is that Core
         LOCKED_DUAL_CHOOSE  two: the Captain chooses which one Marek takes; there is no default and no ranking here.
                             The other stays open and overdue.
       It enforces the ASSIGNMENT only. Nothing is completed, resolved, penalised or failed by it: what the work achieves
       is settled from the stages actually done. A legacy-excluded Core is not part of it. Cores whose mandatory day
       has passed (overdue) stay in the list for as long as they are open. */
  function lockIn(state, cat) {
    const day = cat.day, due = Object.values(cat.work).filter(w => w.kind === 'CORE' && Number.isInteger(w.mandatory_day) && w.mandatory_day <= day && own(w.requirements.qualified || {}, K.TOOL_SPECIALIST)).map(w => w.task_id);
    return { state: !due.length ? 'FREE' : due.length === 1 ? 'LOCKED_SINGLE' : 'LOCKED_DUAL_CHOOSE', due, crew: K.TOOL_SPECIALIST };
  }
  function lockState(state, ctx) { const bad = entry(state); if (bad) return { state: 'FREE', due: [], crew: K.TOOL_SPECIALIST, reason: bad.reason }; return lockIn(state, catalog(state, ctx)); }
  // [12-01] The approved reassignment event open right now, or null. One exists: Day 24 noon, branch 1B (the rule is the
  // Campaign module's: Sam's filed report, the tool specialist on the sea-chest, Hold 2 inspected and unresolved, not yet answered).
  const openDecision = state => { const o = K.noonOptions(state); return o.branch && o.choice ? { id: 'd24:noon:decision', branch: o.branch, crew: K.TOOL_SPECIALIST, to: 'HOLD2' } : null; };
  // Would moving this person, already dispatched today, to another task be operationally legal (`ok`), and is it the move
  // an open approved event offers (`offered`; `permitted` = both)? `uses_allowance` is always false: kept for callers
  // written before 12-01, there is no allowance.
  function checkReassignment(state, move, ctx) {
    const no = (reason, detail) => ({ ok: false, reason, detail: detail || null, from: null, to: null, uses_allowance: false, offered: false, permitted: false, decision: null });
    const bad = entry(state); if (bad) return no(bad.reason);
    if (!isObj(move) || !str(move.crew) || !str(move.to)) return no('INVALID_MOVE');
    const cat = catalog(state, ctx);
    if (!own(state.crew, move.crew)) return no('UNKNOWN_CREW');
    if (!state.crew[move.crew].assignable) return no('NOT_ASSIGNABLE');
    if (!own(cat.work, move.to)) return no(own(cat.unavailable, move.to) ? 'TASK_NOT_AVAILABLE' : 'UNKNOWN_TASK', cat.unavailable[move.to]);
    const x = today(state, move.crew), from = x.current_task;
    if (!x.primary_used || !from) return no('NOT_A_REASSIGNMENT', 'not dispatched today: changing a draft or assigning a free person is ordinary scheduling');
    if (from === move.to) return no('SAME_TASK');
    const task = cat.work[move.to];
    if (!own(task.requirements.qualified || {}, move.crew)) return no('NOT_QUALIFIED');
    // The team the target task would have today must be feasible by the same rules as a plan. The task being left may
    // stay short-handed or unfinished: an interrupted task is a legitimate outcome.
    const team = onTaskToday(state, move.to).filter(c => c !== move.crew).concat([move.crew]), p = teamProblem(task, team);
    if (p) return no(p.code, p.detail);
    const open = openDecision(state), offered = !!open && move.crew === open.crew && move.to === open.to && from === 'SEA_CHEST';
    return { ok: true, reason: null, detail: null, from, to: move.to, uses_allowance: false, offered, permitted: offered, decision: offered ? open.id : null, target_team: team, stages_team_can_do: stagesFor(task, team).can };
  }
  // Player-facing: what the Captain can see from the records. No hidden world; an uninspected Hold 2 offers the inspection only.
  function planningView(state, ctx) {
    const a = availableWork(state, ctx); if (!a.ok) return { ok: false, reason: a.reason };
    const pv = K.playerViewOf(state), q = qualifications(state, ctx), shown = Object.fromEntries((pv.cores || []).map(c => [c.id, c.open_work]));
    return { ok: true, reason: null, day: a.day, route: clone(pv.route),
      work: a.work.map(w => ({ task_id: w.task_id, kind: w.kind, source: w.source, core_id: w.core_id, due: w.due, mandatory_day: w.mandatory_day, first_available_day: w.first_available_day,
        offered_stages: w.kind === 'CORE' ? (shown[w.task_id] || []).slice() : [],
        optional_stages: w.optional_available.slice(),   // optional work whose prerequisites already hold (observed, earlier stages done); never owed
        done_stages: w.done.slice(), requirements: clone(w.requirements) })),
      closed: a.unavailable.filter(u => u.reason !== 'LEGACY_EXCLUDED'), lock: lockState(state, ctx),
      commitments: a.commitments, reassignment: a.reassignment,
      crew: Object.keys(state.crew).map(c => ({ id: c, assignable: state.crew[c].assignable, primary_used_today: !!today(state, c).primary_used, current_task: today(state, c).current_task || null, draft_task: today(state, c).draft_task || null, qualified_for: q[c] })) };
  }

  window.VoyageTasks = { DAY_TASK_DEFS: clone(DAY_TASK_DEFS), STAGE_PERFORMERS: clone(STAGE_PERFORMERS), availableWork, qualifications, eligibility, validatePlan, draftState, checkReassignment, planningView, lockState };
})();
