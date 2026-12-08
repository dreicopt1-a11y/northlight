"""Design amendment 2026-12-01 · Event-driven reassignment without a shared quota.

A reassignment is the answer to an approved event, committed once, and never a resource: there is no allowance per
voyage, per day or across days. This suite shows the amendment's six points on states that real play produced, and
answers its question whether one voyage can hold both approved opportunities (Day 23 14:10 and Day 24 noon, branch 1B).

PART R · REACHABILITY, by real play. Day 23 is played on the real board with every plan in which the 14:10 decision
  moves Marek (A, B, C, D accepted, world LATENT_SLACK, the only world that offers the decision), Outer Pelagic is
  committed and Day 24 entered. Each state the handoff produced is asked whether branch 1B can still arise.
PART E · THE RULES, on the real Day 24 state of plan C kept (Sam inspects Hold 2 and hand-tightens, files his chalk
  reference; the sea-chest is never started; no Day 23 reassignment), through VoyageCampaign.isolatedController: the
  same transactions as the live commands, around a copy.
  The LEGACY flag (`shared.reassignment.used`) is the one thing set by hand, on a copy, because no real voyage carries
  it into branch 1B (PART R): it stands for a save made before the amendment. No task state is made up.
PART T · the player-facing text of both languages holds no allowance wording.

Protected and unchanged, compared elsewhere: the Day 23 settlement (tests/day23_settlement.py against the recorded
baseline; the two obsolete items read out of the recorded side are listed in tests/_helpers.py `recorded`).
Not covered: sound, real screens, the inner route (it has no playable Day 24)."""
import json, pathlib
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
_s3 = (HERE / 'save_load_storage.py').read_text(encoding='utf-8'); exec(_s3[:_s3.index('\nwith sync_playwright() as p:')])
_d24 = (HERE / 'day24_loop.py').read_text(encoding='utf-8'); exec(_d24[_d24.index('R = []'):_d24.index('\nwith sync_playwright() as p:')])
R = []

# what a real Day 24 state says about branch 1B, whatever the Captain plans (run on an isolated controller)
REACH = r"""(() => { const K = VoyageCampaign, T = VoyageTasks, S = K.active(), m = Voyage.content.meta.morale, bounds = { min: m.min, max: m.max };
  const P = (...pairs) => ({ assignments: pairs.map(([crew, task]) => ({ crew, task })) }), b = r => [r.ok, r.status, r.reason];
  const rd = (Voyage.log.events.filter(e => e.type === 'revision_decision')[0]) || {}, snap = Voyage.log.events.filter(e => /^(declined|reassignment_accepted|late_assignment_accepted)$/.test(e.outcome || ''))[0] || {}, rev = Object.assign({}, rd, { outcome: snap.outcome });
  const o = { day: S.voyage.day, valid: K.validate(S).ok, d23: { outcome: rev.outcome, moved: rev.moved || null, from: rev.from || null, interrupted: !!rev.reassignment_quota_used }, record: [S.shared.reassignment.used, S.shared.reassignment.used_on_day],
    entry: S.daylog['24'].entry, h2: [S.cores.HOLD2.resolved, S.cores.HOLD2.remaining], offered: T.availableWork(S).work.map(w => w.task_id), plans: [] };
  // every way the two people of branch 1B can be sent: Sam to the swell watch or left in Reserve (with and without the
  // approved passage), Marek to whatever is offered to him or left in Reserve
  const marekTasks = [null].concat(o.offered.filter(t => T.eligibility(S, 'MAREK', t).ok));
  for (const mt of marekTasks) for (const sam of ['SWELL', 'RESERVE', 'PASSAGE']) {
    const c = K.isolatedController(S, { bounds }), pairs = []; if (mt) pairs.push(['MAREK', mt]); if (sam === 'SWELL') pairs.push(['SAM', 'D24-SWELL']);
    const plan = P(...pairs); if (sam === 'PASSAGE') plan.arrangements = ['SAM_RESERVE_PASSAGE'];
    const d = c.dispatch('morning', plan); if (!d.ok) { o.plans.push([mt, sam, 'dispatch ' + d.reason]); continue; }
    c.watch('OFFSHORE_ROLL_D24'); const a = c.read(), n = K.noonOptions(a);
    o.plans.push([mt, sam, n.branch, n.choice, (a.world.events || []).length, !!(a.daylog['24'].watch || {}).report, b(c.noon('REASSIGN'))[2], T.availableWork(a).reassignment.open_decision]); }
  return o; })()"""

RULES = r"""(() => { const K = VoyageCampaign, T = VoyageTasks, J = JSON.stringify, C = x => JSON.parse(J(x)), o = {};
  const S = K.active(), m = Voyage.content.meta.morale, bounds = { min: m.min, max: m.max };
  const P = (...pairs) => ({ assignments: pairs.map(([crew, task]) => ({ crew, task })) });
  const mk = base => K.isolatedController(base || S, { bounds }), b = r => [r.ok, r.status, r.reason, r.txn];
  const stage = (st, core, id) => st.cores[core].stages.find(s => s.id === id);
  const chk = (st, crew, to, ctx) => { const r = T.checkReassignment(st, { crew, to }, ctx); return [r.ok, r.reason, r.offered, r.permitted, r.decision, r.uses_allowance]; };
  const results = st => st.daylog[String(st.voyage.day)].results.map(x => [x.time, x.task, x.outcome, x.stages || null, x.performers || null]);
  const led = st => st.ledger.map(e => e.id);
  o.base = { day: S.voyage.day, record: S.shared.reassignment, entry: S.daylog['24'].entry, valid: K.validate(S).ok, d23: Voyage.log.events.filter(e => /^(declined|reassignment_accepted|late_assignment_accepted)$/.test(e.outcome || '')).map(e => [e.outcome, !!e.reassignment_quota_used]) };

  // ── E1 · no approved event, no option ─────────────────────────────────────────────────────────
  { const c = mk(); o.e1 = { before: [K.noonOptions(c.read()), b(c.noon('REASSIGN')), T.availableWork(c.read()).reassignment] };
    c.dispatch('morning', P(['SAM', 'D24-SWELL'], ['MAREK', 'SEA_CHEST'], ['CLAIRE', 'O24-ETA']));
    // dispatched, the 10:30 watch not yet run: nothing has been reported
    o.e1.noReport = [K.noonOptions(c.read()), b(c.noon('REASSIGN')), chk(c.read(), 'MAREK', 'HOLD2'), J(c.read().daylog['24'].noon || null)]; }
  // ── E2 · an event nobody observed creates no opportunity (Sam in Reserve: it happened in the hidden world only) ──
  { const c = mk(); c.dispatch('morning', P(['MAREK', 'SEA_CHEST'])); c.watch('OFFSHORE_ROLL_D24'); const a = c.read();
    o.e2 = { happened: (a.world.events || []).length, report: (a.daylog['24'].watch || {}).report || null, noon: K.noonOptions(a), tries: [b(c.noon('REASSIGN')), b(c.noon('KEEP'))], chk: chk(a, 'MAREK', 'HOLD2'), open: T.availableWork(a).reassignment.open_decision,
      marek: c.read().crew.MAREK.days['24'].current_task, view: /CRATE_SHIFT|EV_D24_SAM_CARGO_NOTE/.test(J(K.playerViewOf(a))) }; }
  // ── E3 · invalid answers and invalid events ───────────────────────────────────────────────────
  { const c = mk(); c.dispatch('morning', P(['SAM', 'D24-SWELL'], ['MAREK', 'SEA_CHEST'])); const pre = J(c.read());
    o.e3 = { unknownEvent: [b(c.watch('ANY_OTHER_EVENT')), b(c.watch()), J(c.read()) === pre, K.noonOptions(c.read())] };
    c.watch('OFFSHORE_ROLL_D24'); const a = J(c.read());
    o.e3.badAnswers = [b(c.noon('MOVE_SAM')), b(c.noon()), b(c.noon({ choice: 'REASSIGN' })), J(c.read()) === a];
    // a noon decision written into a state without the report is refused by validate (it cannot be loaded as a save)
    const h = mk(); h.dispatch('morning', P(['MAREK', 'SEA_CHEST'])); h.watch('OFFSHORE_ROLL_D24'); const x = C(h.read());
    x.daylog['24'].noon = { time: '12:00', branch: '1B', choice: 'REASSIGN', handover: { crew: 'MAREK', from: 'SEA_CHEST', to: 'HOLD2', stage_signed_at: '14:00', transfer_at: '14:10' } }; x.ledger.push({ id: 'd24:noon:decision', type: 'NOON_DECISION', day: 24 });
    o.e3.forged = K.validate(x).ok; }
  // ── E4 · Reserve crew get no first assignment through a reassignment ──────────────────────────
  { const c = mk(); c.dispatch('morning', P(['SAM', 'D24-SWELL'])); c.watch('OFFSHORE_ROLL_D24'); const a = c.read();
    o.e4 = { report: !!a.daylog['24'].watch.report, noon: K.noonOptions(a), tries: [b(c.noon('REASSIGN')), b(c.noon('KEEP'))], chk: chk(a, 'MAREK', 'HOLD2'), marek: c.read().crew.MAREK.days['24'] }; }
  // ── E5 · the legitimate opportunity: one decision, and only the move the event offers ─────────
  const open = mk(); open.dispatch('morning', P(['SAM', 'D24-SWELL'], ['MAREK', 'SEA_CHEST'], ['CLAIRE', 'O24-ETA'])); open.watch('OFFSHORE_ROLL_D24'); const A = open.read();
  o.e5 = { noon: K.noonOptions(A), open: T.availableWork(A).reassignment, offered: chk(A, 'MAREK', 'HOLD2'), notOffered: [chk(A, 'SAM', 'HOLD2'), chk(A, 'CLAIRE', 'HOLD2'), chk(A, 'MAREK', 'O24-ETA'), chk(A, 'CAPTAIN', 'HOLD2')] };
  // ── E6 · repeating the decision or the settlement adds nothing ────────────────────────────────
  const settleAll = c => { const r = [b(c.settle('afternoon'))]; r.push(b(c.settle('afternoon'))); return r; };
  const run = (base, choice) => { const c = mk(base), first = b(c.noon(choice)), a1 = c.read(), again = [b(c.noon(choice)), b(c.noon(choice === 'KEEP' ? 'REASSIGN' : 'KEEP'))], same = J(c.read()) === J(a1);
    const closed = [K.noonOptions(c.read()), chk(c.read(), 'MAREK', 'HOLD2'), T.availableWork(c.read()).reassignment.open_decision];
    const hs = choice === 'REASSIGN' ? [b(c.stageHandover()), b(c.stageHandover())] : null, st = settleAll(c), e = c.read(), lateNoon = b(c.noon(choice));
    c.advance(); const d25 = c.read(), d25c = mk(d25); d25c.dispatch('morning', T.lockState(d25).due[0] === 'HOLD2' ? P(['MAREK', 'HOLD2']) : P(['MAREK', 'SEA_CHEST'])); const f = d25c.read();
    return { first, again, same, closed, hs, settle: st, lateNoon, noon: a1.daylog['24'].noon, marek: a1.crew.MAREK.days['24'], record: [e.shared.reassignment.used, e.shared.reassignment.used_on_day, e.shared.reassignment.used_source || null],
      results: results(e), noonCount: led(e).filter(x => x === 'd24:noon:decision').length, settleCount: led(e).filter(x => /^d24:settle/.test(x)).length,
      filter: [stage(e, 'SEA_CHEST', 'CLEAN_FILTER').state, stage(e, 'SEA_CHEST', 'CLEAN_FILTER').time || null, stage(e, 'SEA_CHEST', 'CLEAN_FILTER').performers], flow: stage(e, 'SEA_CHEST', 'CHECK_COOLING_FLOW').state,
      sc: [e.cores.SEA_CHEST.resolved, e.cores.SEA_CHEST.remaining], h2: [e.cores.HOLD2.resolved, stage(e, 'HOLD2', 'TOOL_SECURE').performers], morale: e.shared.morale.value === S.shared.morale.value, incidents: e.shared.incidents.length, valid: K.validate(e).ok,
      d25: { entry: d25.daylog['25'].entry, lock: [T.lockState(d25).state, T.lockState(d25).due], noon: K.noonOptions(d25), tryNoon: b(mk(d25).noon('REASSIGN')), open: T.availableWork(f).reassignment.open_decision,
        legalButNotPermitted: chk(f, 'MAREK', T.lockState(d25).due[0] === 'HOLD2' ? 'SEA_CHEST' : 'HOLD2') } }; };
  o.re = run(A, 'REASSIGN'); o.keep = run(A, 'KEEP');
  // ── E7 · the legacy used flag (a save from before the amendment) follows the new rule ─────────
  // (a) as Day 23 would have written it, on the state before any Day 24 work; the old entry field is there as well
  { const u = C(S); Object.assign(u.shared.reassignment, { used: true, used_on_day: 23, used_source: { day: 23, at: '14:10', event: 'revision_decision', kind: 'INTERRUPT', moved: 'MAREK', from: 'SEA_CHEST', to: 'HOLD2', displaced: null } }); u.daylog['24'].entry.reassignment_available = false;
    const c = mk(u); o.legacy = { made: !!c, valid: K.validate(u).ok };
    if (c) { c.dispatch('morning', P(['SAM', 'D24-SWELL'], ['MAREK', 'SEA_CHEST'], ['CLAIRE', 'O24-ETA'])); c.watch('OFFSHORE_ROLL_D24'); const a = c.read();
      o.legacy.noon = K.noonOptions(a); o.legacy.chk = chk(a, 'MAREK', 'HOLD2'); const r = run(a, 'REASSIGN');
      o.legacy.sameAsWithout = J([r.first, r.again, r.hs, r.settle, r.noon, r.marek, r.results, r.filter, r.flow, r.sc, r.h2, r.d25.lock]) === J([o.re.first, o.re.again, o.re.hs, o.re.settle, o.re.noon, o.re.marek, o.re.results, o.re.filter, o.re.flow, o.re.sc, o.re.h2, o.re.d25.lock]);
      o.legacy.record = r.record.slice(0, 2); o.legacy.validAfter = r.valid; } }
  // (b) as the previous build wrote a Day 24 use: the decision made, the allowance fields set to Day 24. It still loads.
  { const c = mk(A); c.noon('REASSIGN'); const x = C(c.read()); Object.assign(x.shared.reassignment, { used: true, used_on_day: 24, used_source: { day: 24, at: '12:00', event: 'noon_reassignment', kind: 'INTERRUPT', moved: 'MAREK', from: 'SEA_CHEST', to: 'HOLD2', displaced: null } }); x.daylog['24'].entry.reassignment_available = true;
    const d = mk(x); o.legacyD24 = { valid: K.validate(x).ok, made: !!d };
    if (d) { o.legacyD24.again = b(d.noon('KEEP')); o.legacyD24.hs = b(d.stageHandover()); o.legacyD24.settle = b(d.settle('afternoon')); o.legacyD24.results = J(results(d.read())) === J(o.re.results); o.legacyD24.record = [d.read().shared.reassignment.used, d.read().shared.reassignment.used_on_day]; } }
  o.liveUntouched = J(K.active()) === J(S);
  return o; })()"""

TEXTS = r"""(() => { const out = [], walk = (v, path) => { if (typeof v === 'string') out.push([path, v]); else if (v && typeof v === 'object') for (const k of Object.keys(v)) walk(v[k], path + '.' + k); };
  walk(window.VOYAGE_CONTENT, 'en'); walk(window.VOYAGE_I18N, 'i18n'); walk(window.VOYAGE_CHART_TEXT || {}, 'board');
  const bad = /only reassignment|one reassignment across|one mid-shift|our only reassignment|another switch|switch left|reassignment is not used|uses the one reassignment|Reassignment used|唯一的?一次(临时)?改派|唯一一次改派|没有使用改派|用过一次临时调人|用掉.{0,12}改派|state:reassign(?![a-z])/i;
  return { n: out.length, hits: out.filter(([p, s]) => bad.test(s)).map(([p, s]) => [p, s.slice(0, 90)]) }; })()"""

with sync_playwright() as p:
    br = p.chromium.launch()
    APPLIED = lambda t: [True, 'applied', None, t]; REPEAT = lambda t: [True, 'no_change', 'ALREADY_APPLIED', t]; NOPE = [False, 'refused', 'NO_DECISION_OPEN', 'd24:noon:decision']

    # ══ PART R · can one voyage hold both opportunities? ══════════════════════════════════════════
    reach = {}
    for plan in ('A', 'B', 'C', 'D'):
        cx = context(br); pg = start(cx); to_bridge(pg); day23(pg, plan, True, 'OUTER_PELAGIC'); pg.wait_for_timeout(300)
        reach[plan] = pg.evaluate(REACH); reach[plan]['errs'] = pg.errs if hasattr(pg, 'errs') else []; cx.close()
    for plan, want in (('A', ['reassignment_accepted', True]), ('B', ['reassignment_accepted', True]), ('C', ['late_assignment_accepted', False]), ('D', ['reassignment_accepted', True])):
        r = reach[plan]
        ck(f'R plan {plan}, the 14:10 decision accepted on the real board: Day 23 records {want[0]} (Marek to Hold 2; confirmed work interrupted: {want[1]}), and the state handed to Day 24 is valid',
           r['day'] == 24 and r['valid'] and [r['d23']['outcome'], r['d23']['interrupted']] == want and r['d23']['moved'] == 'MAREK' and r['record'] == [want[1], 23 if want[1] else None], (r['d23'], r['record']))
        ck(f'R plan {plan}: Marek\'s tool securing resolved Hold 2 on Day 23, so Day 24 opens with Hold 2 resolved and it is not offered as work',
           r['entry']['h2'] == 'TOOL_SECURED_RESOLVED' and r['h2'] == [True, []] and 'HOLD2' not in r['offered'], (r['entry'], r['h2'], r['offered']))
        ck(f'R plan {plan}: whatever is planned on Day 24 (Marek on each task open to him or in Reserve × Sam on the swell watch, in Reserve, or in Reserve with the passage), there is no event, no report, no branch 1B and no decision to answer',
           len(r['plans']) >= 6 and all(len(x) == 8 and x[2] is None and x[3] is False and x[4] == 0 and x[5] is False and x[6] == 'NO_DECISION_OPEN' and x[7] is None for x in r['plans']), r['plans'])
    ck('R ANSWER: under the present rules no voyage reaches both opportunities. Every accepted 14:10 decision sends Marek to Hold 2, his tool securing resolves it the same day, and branch 1B needs Hold 2 inspected and still unresolved on the morning of Day 24. The amendment therefore changes no reachable outcome today; it removes the rule that would have blocked the second opportunity',
       all(reach[k]['entry']['h2'] == 'TOOL_SECURED_RESOLVED' for k in reach), {k: reach[k]['entry']['h2'] for k in reach})

    # ══ PART E · the rules on a real Day 24 state ═════════════════════════════════════════════════
    cx = context(br); pg = start(cx); to_bridge(pg); day23(pg, 'C', False, 'OUTER_PELAGIC'); pg.wait_for_timeout(300)
    o = pg.evaluate(RULES); re, keep, e1, e2, e3, e4, e5 = o['re'], o['keep'], o['e1'], o['e2'], o['e3'], o['e4'], o['e5']
    NONE = {'branch': None, 'choice': False, 'decided': None}
    ck('E the played state: Day 24, Hold 2 inspected and unresolved (by Sam), the sea-chest untouched; Day 23 kept its plan (no reassignment recorded); the day\'s entry carries no allowance field',
       o['base']['day'] == 24 and o['base']['valid'] and o['base']['entry']['h2'] == 'INSPECTED_UNRESOLVED' and o['base']['entry']['sc_stage1'] is False and 'reassignment_available' not in o['base']['entry'] and o['base']['record']['used'] is False and o['base']['d23'] == [['declined', False]], o['base'])
    ck('E1 NO EVENT, NO OPTION: before the dispatch, and after it while nothing has been reported, there is no branch and no decision; REASSIGN is refused (NO_DECISION_OPEN) and writes nothing; the planner shows no open decision and no allowance',
       e1['before'][0] == NONE and e1['before'][1] == NOPE and e1['before'][2] == {'open_decision': None, 'recorded': {'used': False, 'used_on_day': None}} and e1['noReport'][0] == NONE and e1['noReport'][1] == NOPE and e1['noReport'][3] == 'null', e1)
    ck('E1 a move can be operationally legal and still not permitted: Marek from the sea-chest to Hold 2 is a feasible team (ok), but no event offers it (offered false, permitted false, no decision id)', e1['noReport'][2] == [True, None, False, False, None, False], e1['noReport'][2])
    ck('E2 AN EVENT NOBODY OBSERVED: with Sam in Reserve the 10:30 event happened in the hidden world (1) and nothing was reported; no branch 1B, both answers refused, Marek stays on the sea-chest, nothing is permitted, and the player\'s view holds neither the event nor a note',
       e2['happened'] == 1 and e2['report'] is None and e2['noon'] == NONE and e2['tries'] == [NOPE, NOPE] and e2['chk'][2:5] == [False, False, None] and e2['open'] is None and e2['marek'] == 'SEA_CHEST' and e2['view'] is False, e2)
    ck('E3 INVALID EVENTS AND ANSWERS: an unknown event name is refused and changes nothing (no branch follows); at an open decision only KEEP or REASSIGN are answers (anything else is refused, the state unchanged); a noon reassignment written into a state without Sam\'s report does not validate',
       all(x[1] == 'refused' for x in e3['unknownEvent'][:2]) and e3['unknownEvent'][2] is True and e3['unknownEvent'][3] == NONE and all(x[1] == 'refused' for x in e3['badAnswers'][:3]) and e3['badAnswers'][3] is True and e3['forged'] is False, e3)
    ck('E4 RESERVE IS NOT AN OPENING: with Sam\'s report filed but Marek left in Reserve there is no branch 1B; both answers are refused and Marek\'s primary assignment stays unused (no first assignment through a reassignment)',
       e4['report'] is True and e4['noon'] == NONE and e4['tries'] == [NOPE, NOPE] and e4['marek']['primary_used'] is False and e4['marek']['current_task'] is None and e4['chk'][3] is False, e4)
    ck('E5 THE LEGITIMATE OPPORTUNITY (Sam\'s report filed, Marek on the sea-chest, Hold 2 unresolved): branch 1B with an open choice; the planner names the open decision and the one move it offers',
       e5['noon'] == {'branch': '1B', 'choice': True, 'decided': None} and e5['open']['open_decision'] == {'id': 'd24:noon:decision', 'branch': '1B', 'crew': 'MAREK', 'to': 'HOLD2'} and e5['offered'] == [True, None, True, True, 'd24:noon:decision', False], (e5['noon'], e5['open'], e5['offered']))
    ck('E5 only that move: Sam, Claire or the Captain to Hold 2, or Marek anywhere else, are never permitted by the event (no free reassignment of anyone else)', all(x[2] is False and x[3] is False and x[4] is None for x in e5['notOffered']), e5['notOffered'])
    for tag, r, choice in (('REASSIGN', re, 'REASSIGN'), ('KEEP', keep, 'KEEP')):
        ck(f'E6 {tag}: answered ONCE. The first answer is applied (d24:noon:decision); the same answer and the other answer are ALREADY_APPLIED and leave the state byte-identical; the decision is closed (no choice, nothing permitted, no open decision); one ledger entry',
           r['first'] == APPLIED('d24:noon:decision') and r['again'] == [REPEAT('d24:noon:decision')] * 2 and r['same'] and r['closed'][0] == {'branch': '1B', 'choice': False, 'decided': choice} and r['closed'][1][3] is False and r['closed'][2] is None and r['noonCount'] == 1 and r['lateNoon'] == REPEAT('d24:noon:decision'), (r['first'], r['again'], r['closed']))
        ck(f'E6 {tag}: the settlement runs once (a repeat is ALREADY_APPLIED, one ledger entry, the results not doubled); no morale change, no Incident; the state validates; the legacy allowance record was written by nothing',
           r['settle'][0][1] == 'applied' and r['settle'][1][1:3] == ['no_change', 'ALREADY_APPLIED'] and r['settleCount'] == 1 and len(r['results']) == len({json.dumps(x) for x in r['results']}) and r['morale'] and r['incidents'] == 0 and r['valid'] and r['record'] == [False, None, None], (r['settle'], r['settleCount'], r['record']))
    ck('E6 CONSEQUENCES OF THE REASSIGNMENT, all intact: Marek\'s entry shows the interruption (now Hold 2, interrupted from the sea-chest); the handover is signed once at 14:00 (a repeat: ALREADY_APPLIED); the filter stage is done by Marek at 14:00, the cooling-flow check NOT done, the sea-chest stays open; Hold 2 is tool-secured by Marek and resolved',
       re['marek']['current_task'] == 'HOLD2' and re['marek']['interrupted_from'] == 'SEA_CHEST' and re['noon']['handover'] == {'crew': 'MAREK', 'from': 'SEA_CHEST', 'to': 'HOLD2', 'stage_signed_at': '14:00', 'transfer_at': '14:10'}
       and re['hs'][0] == APPLIED('d24:handover:1400') and re['hs'][1] == REPEAT('d24:handover:1400') and re['filter'] == ['DONE', '14:00', ['MAREK']] and re['flow'] == 'NOT_DONE' and re['sc'] == [False, ['CHECK_COOLING_FLOW']] and re['h2'] == [True, ['MAREK']], (re['marek'], re['filter'], re['flow'], re['sc'], re['h2']))
    ck('E6 CONSEQUENCES OF KEEPING THE PLAN: Marek is not interrupted, the whole sea-chest is done and resolved, Hold 2 is not touched and stays open',
       keep['marek']['current_task'] == 'SEA_CHEST' and keep['marek']['interrupted_from'] is None and keep['hs'] is None and keep['filter'][0] == 'DONE' and keep['flow'] == 'DONE' and keep['sc'] == [True, []] and keep['h2'][0] is False, (keep['marek'], keep['sc'], keep['h2']))
    ck('E6 DAY 25 keeps its Mandatory Assignment Enforcement either way (after the reassignment Marek is locked to the sea-chest, after keeping the plan to Hold 2), and has NO reassignment event: no branch, REASSIGN refused, no open decision after the dispatch; a move that would be operationally legal there is not permitted',
       [re['d25']['lock'], keep['d25']['lock']] == [['LOCKED_SINGLE', ['SEA_CHEST']], ['LOCKED_SINGLE', ['HOLD2']]] and all(x['d25']['noon'] == NONE and x['d25']['tryNoon'][1] == 'refused' and x['d25']['open'] is None and x['d25']['legalButNotPermitted'][2:5] == [False, False, None] and 'reassignment_available' not in x['d25']['entry'] for x in (re, keep)), (re['d25'], keep['d25']))
    lg, l24 = o['legacy'], o['legacyD24']
    ck('E7 THE LEGACY FLAG, as a save made before the amendment carries it after a Day 23 reassignment (set on a copy; PART R shows no real voyage brings it into branch 1B): the state validates, and the Day 24 opportunity is open all the same (branch 1B, choice open, the move offered and permitted)',
       lg['made'] and lg['valid'] and lg['noon'] == {'branch': '1B', 'choice': True, 'decided': None} and lg['chk'] == [True, None, True, True, 'd24:noon:decision', False], lg)
    ck('E7 with the legacy flag the reassignment runs exactly as without it: the same answers, repeats, handover, settlement, results, stages, Hold 2 and Day 25 lock; the Day 23 record is kept as it was (used, Day 23) and the state validates',
       lg['sameAsWithout'] is True and lg['record'] == [True, 23] and lg['validAfter'] is True, lg)
    ck('E7 a save the previous build wrote AFTER a Day 24 reassignment (decision made, allowance fields set to Day 24) still validates and continues: the decision stands (ALREADY_APPLIED), the handover and the settlement apply once with the same results; its recorded fields are left alone',
       l24['valid'] and l24['made'] and l24['again'] == REPEAT('d24:noon:decision') and l24['hs'] == APPLIED('d24:handover:1400') and l24['settle'][1] == 'applied' and l24['results'] is True and l24['record'] == [True, 24], l24)
    ck('E the rule trials never touched the live voyage; no page error', o['liveUntouched'] and not pg.errs, pg.errs)

    # ══ PART T · no allowance wording in either language ══════════════════════════════════════════
    t = pg.evaluate(TEXTS)
    ck('T every text of the content (English), of the Chinese pack and of the board (%d strings): none speaks of an only, remaining, used-up or saved reassignment, and no line is gated by the removed selector' % t['n'], t['n'] > 1500 and t['hits'] == [], t['hits'][:6])
    jr = pg.evaluate("(() => { const src = [...document.scripts].map(s => s.src).find(s => /dayflow\\.js/.test(s)); return fetch(src).then(r => r.text()).then(x => ({ keep: /jr_noon_keep_l: '([^']*)'/.exec(x)[1], re: /jr_noon_re_l: '([^']*)'/.exec(x)[1], zh: (x.match(/jr_noon_(?:keep|re)_l: '[^']*'/g) || []).slice(2), sel: /\\n\\s*reassign: v =>/.test(x) })); })()")
    ck('T the Journal\'s noon lines say what was decided and nothing about an allowance (both languages); the selector `reassign` is gone from the scene selectors',
       jr['keep'] == 'Marek stays on the sea-chest.' and jr['re'].endswith('goes to Hold 2 ({b}).') and len(jr['zh']) == 2 and not any('改派' in z.split("'")[1][-12:] or '唯一' in z for z in jr['zh']) and jr['sel'] is False, jr)
    cx.close(); br.close()

print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
