"""Phase 4.2 · Campaign Schema 4: the transaction ledger, per-transaction scopes, the Day 24 morning dispatch and the
migration of Schema 3 records (docs/save-load-architecture.md §8.1, §8.2, §10.10; group D1–D3c, E1 of section 11).

WHAT IS REAL
  A Day 23 game is played on the real board (plan C kept: Hold 2 hand-secured by Sam, sea-chest never started, so both
  Cores are open on Day 24), Outer Pelagic is committed and Day 24 entered by the existing button. Every dispatch below
  goes through the live command VoyageCampaign.commitDispatch(opportunity, plan); every reload is a real page load from a
  record the game's own serializer wrote (the stage 2 test fixture path, as in save_load_state.py).
WHAT IS NOT HERE
  No Day 24 board, scene or marker exists yet: the dispatch is called from the test, and the record after it is taken
  at rest. No Day 24 task definition is approved (DAY_TASK_DEFS is empty): only the two inherited Cores can be staffed.
  The Schema 3 record of E1 is the Day 24 marker record with the ledger removed and the version set back to 3, which is
  exactly what a Save/Load V1 build wrote at that marker.
"""
import json, pathlib, copy
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
# the stage 2 helpers: the checkpoint sink, playing Day 23 to the Day 24 opening, rest records and fixture resumes
exec((HERE / 'save_load_state.py').read_text(encoding='utf-8').split('\nwith sync_playwright()')[0])
R = []
LEDGER24 = [{'id': 'handoff:24', 'type': 'DAY_HANDOFF', 'day': 24}]
DISP = {'id': 'd24:dispatch:morning', 'type': 'DISPATCH', 'day': 24}
FREE = {'primary_used': False, 'confirmed_task': None, 'current_task': None, 'draft_task': None, 'interrupted_from': None, 'late_assignment': False, 'qualified_for': []}

LIVE = r"""(() => { const K = VoyageCampaign, T = VoyageTasks, J = JSON.stringify, o = {};
  const P = (...pairs) => ({ assignments: pairs.map(([crew, task]) => ({ crew, task })) });
  const tx = () => Voyage.log.events.filter(e => e.type === 'campaign_transaction').map(e => [e.transaction, e.id, e.day, e.status, e.reason, e.txn]);
  const keys = () => [...new Set(Voyage.log.events.filter(e => e.type === 'campaign_transaction').map(e => Object.keys(e.data || e).filter(k => !['t', 'type', 'session', 'scene', 'seq', 'wall', 'vt', 'clock', 'ts', 'ship_time', 'at'].includes(k)).sort().join(',')))];
  const s0 = J(K.active()), w0 = window.__win.length, tx0 = tx().length, m0 = K.active().shared.morale.value;
  o.start = { ledger: K.active().ledger, version: K.active().version, opps: K.DISPATCH_OPPORTUNITIES, arity: K.commitDispatch.length, valid: K.validate(K.active()).ok };
  const brief = r => [r.ok, r.changed, r.status, r.reason, r.txn];
  // D3 · opportunity names the controller does not define for the day, and ordinals in place of a name
  o.unknown = [K.commitDispatch('afternoon', P(['MAREK', 'HOLD2'])), K.commitDispatch(0, P(['MAREK', 'HOLD2'])), K.commitDispatch(1, P(['MAREK', 'HOLD2'])), K.commitDispatch('', P()), K.commitDispatch(null, P()), K.commitDispatch('MORNING', P()), K.commitDispatch('morning ', P())].map(brief);
  // illegal plans: the whole plan is revalidated at commit by the shared planning rules
  const ill = { both: K.commitDispatch('morning', P(['MAREK', 'HOLD2'], ['MAREK', 'SEA_CHEST'])), samSea: K.commitDispatch('morning', P(['SAM', 'SEA_CHEST'])), jonas: K.commitDispatch('morning', P(['JONAS', 'HOLD2'])),
    unapproved: K.commitDispatch('morning', P(['CLAIRE', 'O25-RECV'])), closedDaily: K.commitDispatch('morning', P(['CLAIRE', 'MF_RADIO'])), samAlone: K.commitDispatch('morning', P(['SAM', 'HOLD2'])),
    callerDefs: K.commitDispatch('morning', P(['CLAIRE', 'TEST_ONLY_D24_WATCH']), { definitions: { TEST_ONLY_D24_WATCH: { id: 'TEST_ONLY_D24_WATCH', day: 24, requirements: { capacity: 1, qualified: { CLAIRE: 'best' }, needs_one_of: null } } } }),
    noPlan: K.commitDispatch('morning'), badPlan: K.commitDispatch('morning', { assignments: 'MAREK' }), wrongDay: K.commitDispatch('morning', Object.assign(P(['MAREK', 'HOLD2']), { day: 25 })),
    stateInPlan: K.commitDispatch('morning', Object.assign(P(['MAREK', 'HOLD2'], ['MAREK', 'SEA_CHEST']), { state: K.active() })) };
  o.illegal = Object.fromEntries(Object.entries(ill).map(([k, r]) => [k, [r.ok, r.status, r.reason, r.errors]]));
  o.afterRefusals = { same: J(K.active()) === s0, ledger: K.active().ledger.length, win: window.__win.length - w0, tx: tx().slice(tx0) };
  // D1 · a legal plan: Marek and Sam on Hold 2 (Marek can do the tool securing that is left); the same line twice is one assignment
  const r = K.commitDispatch('morning', P(['MAREK', 'HOLD2'], ['SAM', 'HOLD2'], ['MAREK', 'HOLD2'])), a = K.active(), b = JSON.parse(s0);
  o.applied = { r: brief(r).concat([r.morale_changed]), dispatch: r.dispatch, ledger: a.ledger, d24: Object.fromEntries(Object.keys(a.crew).map(c => [c, a.crew[c].days['24']])),
    d23same: Object.keys(a.crew).every(c => J(a.crew[c].days['23']) === J(b.crew[c].days['23'])),
    restSame: (() => { const x = JSON.parse(J(a)), y = JSON.parse(J(b)); [x, y].forEach(s => { s.ledger = null; s.daylog['24'].dispatch = null; ['MAREK', 'SAM'].forEach(c => { s.crew[c].days['24'] = null; }); }); return J(x) === J(y); })(),
    morale: [m0, a.shared.morale.value, VoyageMorale.value], win: window.__win.slice(w0), valid: K.validate(a).ok, view: K.playerView().crew.MAREK.today, viewHidden: J(K.playerView()).includes('LATENT_SLACK') };
  // D2 · the same opportunity again: the same answer and the same id, whatever the plan; nothing is computed or stored
  const s1 = J(K.active()), w1 = window.__win.length;
  o.repeat = [K.commitDispatch('morning', P(['MAREK', 'HOLD2'], ['SAM', 'HOLD2'])), K.commitDispatch('morning', P(['CLAIRE', 'HOLD2'])), K.commitDispatch('morning', P()), K.commitDispatch('morning', P(['MAREK', 'SEA_CHEST'], ['SAM', 'SEA_CHEST']))].map(brief);
  o.repeatSame = { same: J(K.active()) === s1, win: window.__win.length - w1, ledger: K.active().ledger.length };
  // after the dispatch the planner sees the used primary assignments: the same people cannot be sent again today
  o.planner = { marekSea: T.validatePlan(K.active(), { day: 24, assignments: [{ crew: 'MAREK', task: 'SEA_CHEST' }] }).errors.map(e => e.code), claireHold: T.validatePlan(K.active(), { day: 24, assignments: [{ crew: 'CAPTAIN', task: 'HOLD2' }] }).errors.map(e => e.code), free: T.validatePlan(K.active(), { day: 24, assignments: [] }).free };
  o.tx = tx().slice(tx0); o.txKeys = keys();
  o.leak = J(o).includes('LATENT_SLACK') || J(o).includes('NOMINAL_TENSION');
  return o; })()"""

# the ledger rules of validate(), on copies of the dispatched state
TAMPER = r"""(() => { const K = VoyageCampaign, a = K.active(), C = o => JSON.parse(JSON.stringify(o)), mk = f => { const s = C(a); f(s); return K.validate(s); };
  const cases = { ok: K.validate(a), notList: mk(s => { s.ledger = {}; }), missing: mk(s => { delete s.ledger; }), twice: mk(s => { s.ledger.push(C(s.ledger[1])); }), unknownType: mk(s => { s.ledger.push({ id: 'x:1', type: 'COFFEE', day: 24 }); }),
    badId: mk(s => { s.ledger.push({ id: 'd24:dispatch:afternoon', type: 'DISPATCH', day: 24 }); }), ordinal: mk(s => { s.ledger.push({ id: 'd24:dispatch:2', type: 'DISPATCH', day: 24 }); }),
    future: mk(s => { s.ledger.push({ id: 'd25:dispatch:morning', type: 'DISPATCH', day: 25 }); }), dayMismatch: mk(s => { s.ledger[1].day = 23; }), extraKey: mk(s => { s.ledger[1].plan = []; }),
    noHandoff: mk(s => { s.ledger.shift(); }), handoffDay: mk(s => { s.ledger[0].day = 23; }) };
  return Object.fromEntries(Object.entries(cases).map(([k, v]) => [k, [v.ok, v.errors.filter(e => /ledger|missing/.test(e)).length > 0]])); })()"""

# pure migration on the recorded Schema 4 state turned back into Schema 3
MIGRATE = r"""(rec) => { const K = VoyageCampaign, J = JSON.stringify, C = o => JSON.parse(J(o)), v3 = C(rec.campaign); delete v3.ledger; delete v3.ops; delete v3.daylog; delete v3.shared.photography; v3.version = 3;
  const t3 = J(v3), m1 = K.migrate(v3), m2 = K.migrate(m1.state), m3 = K.migrate(v3), withInc = C(v3);
  withInc.shared.incidents.push({ id: 'T-MIG-1', actor: 'SAM', counterpart: null, storyId: 'TEST_ONLY_MIG', day: 24, actualMoraleLoss: 0, status: 'PENDING' });
  const mi = K.migrate(withInc), led3 = C(v3); led3.ledger = [];
  return { first: [m1.ok, m1.migrated, m1.from, m1.state.version, m1.state.ledger], same: J(m1.state) === J(m3.state), idempotent: [m2.ok, m2.migrated, J(m2.state) === J(m1.state)], inputSame: J(v3) === t3,
    equalElse: (() => { const x = C(m1.state), y = C(rec.campaign); delete x.ledger; delete y.ledger; return J(Object.keys(x).sort().map(k => [k, x[k]])) === J(Object.keys(y).sort().map(k => [k, y[k]])); })(),
    valid: K.validate(m1.state).ok, sameAsNew: J(K.serialize(m1.state)) === J(K.serialize(rec.campaign)), noHistory: [m1.state.daylog['24'].dispatch, m1.state.daylog['24'].results.length, m1.state.daylog['24'].settled, Object.values(m1.state.ops).map(o => o.status).join()], v3valid: K.validate(v3).ok, incident: mi.state.ledger,
    refused: [K.migrate(Object.assign(C(v3), { version: 2 })), K.migrate(Object.assign(C(v3), { version: 7 })), K.migrate(led3), K.migrate(null), K.migrate(Object.assign(C(v3), { schema: 'other' }))].map(r => [r.ok, r.errors.length > 0]),
    record: [K.recordProblem(Object.assign(C(rec), { campaign: v3 })), (K.recordProblem(Object.assign(C(rec), { campaign: Object.assign(C(rec.campaign), { version: 7 }) })) || {}).reason, (K.recordProblem(Object.assign(C(rec), { campaign: led3 })) || {}).reason] }; }"""

with sync_playwright() as p:
    br = p.chromium.launch()
    cx = context(br); pg, offered = play_day23(cx, plan='C', accept=False, route='OUTER_PELAGIC')
    rec24 = saved(pg, 'd24_outer_open')
    ck('0 the real Day 24 state: both Cores open (plan C kept), Outer Pelagic; the record at the Day 24 marker is Schema 4 with the handoff as its only ledger entry', rec24['authority'] == 'CAMPAIGN' and rec24['campaign']['version'] == 6 and rec24['campaign']['ledger'] == LEDGER24
       and pg.evaluate("VoyageCampaign.active().cores.HOLD2.lifecycle === 'OPEN' && VoyageCampaign.active().cores.SEA_CHEST.lifecycle === 'OPEN' && VoyageCampaign.active().voyage.route.id === 'OUTER_PELAGIC'") and not pg.errs, (rec24['campaign'].get('ledger'), pg.errs))
    o = pg.evaluate(LIVE)
    ck('1 the controller holds the opportunities: one dispatch window a day, `morning`, on Days 24 and 25; the command takes two arguments; the state starts valid with [handoff:24]', o['start']['opps'] == {'24': ['morning'], '25': ['morning']} and o['start']['arity'] == 2 and o['start']['ledger'] == LEDGER24 and o['start']['version'] == 6 and o['start']['valid'], o['start'])
    ck('D3 an opportunity the controller does not define for the day, an ordinal, an empty or differently written name: refused as UNKNOWN_OPPORTUNITY, no id derived', o['unknown'] == [[False, False, 'refused', 'UNKNOWN_OPPORTUNITY', None]] * 7, o['unknown'])
    il = o['illegal']
    ck('D1 the whole plan is revalidated at commit: one person on two tasks, an unqualified person, Jonas, a task that does not belong to Day 24 (O25-RECV has no record yet), a closed Daily Task, Sam alone on a Hold 2 that needs Marek\'s tool work — each refused as ILLEGAL_PLAN with the planner\'s own reason',
       all(il[k][:3] == [False, 'refused', 'ILLEGAL_PLAN'] for k in ('both', 'samSea', 'jonas', 'unapproved', 'closedDaily', 'samAlone'))
       and il['both'][3] == ['PRIMARY_ASSIGNMENT_CONFLICT:MAREK:SEA_CHEST'] and il['samSea'][3] == ['NOT_QUALIFIED:SAM:SEA_CHEST'] and il['unapproved'][3] == ['UNKNOWN_TASK:CLAIRE:O25-RECV'] and il['closedDaily'][3] == ['TASK_NOT_AVAILABLE:CLAIRE:MF_RADIO'] and il['samAlone'][3] == ['SPECIALIST_REQUIRED::HOLD2'], il)
    ck('D1 definitions come from the controller only: a third argument carrying a test task is ignored (UNKNOWN_TASK), a plan carrying a state is judged as a plan; no plan, a malformed plan and a plan for another day are refused (NO_PLAN, ILLEGAL_PLAN, WRONG_DAY)',
       il['callerDefs'][:3] == [False, 'refused', 'ILLEGAL_PLAN'] and il['callerDefs'][3] == ['UNKNOWN_TASK:CLAIRE:TEST_ONLY_D24_WATCH'] and il['stateInPlan'][2] == 'ILLEGAL_PLAN' and il['noPlan'][2] == 'NO_PLAN' and il['badPlan'][2] == 'NO_PLAN' and il['wrongDay'][2] == 'WRONG_DAY', il)
    ar = o['afterRefusals']
    ck('D3c a refused transaction leaves no ledger entry: the stored state is byte-identical after all 18 refusals and no window event was sent; each distinct refusal (transaction, id, reason) was logged once', ar['same'] and ar['ledger'] == 1 and ar['win'] == 0 and ar['tx'] == [['DISPATCH', None, 24, 'refused', 'UNKNOWN_OPPORTUNITY', None]] + [['DISPATCH', 'd24:dispatch:morning', 24, 'refused', r, 'd24:dispatch:morning'] for r in ('ILLEGAL_PLAN', 'NO_PLAN', 'WRONG_DAY')], ar)
    ap = o['applied']
    ck('D1 a legal plan is applied once: id d24:dispatch:morning, the duplicate line counted once; Marek and Sam on Hold 2, the Captain and Claire stay free; morale unchanged (6 → 6, top bar too)',
       ap['r'] == [True, True, 'applied', None, 'd24:dispatch:morning', False] and ap['dispatch'] == {'day': 24, 'opportunity': 'morning', 'assignments': [{'crew': 'MAREK', 'task': 'HOLD2'}, {'crew': 'SAM', 'task': 'HOLD2'}], 'free': ['CAPTAIN', 'CLAIRE']} and ap['morale'][0] == ap['morale'][1] == ap['morale'][2], ap['r'])
    ck('D3c the applied transaction leaves exactly one entry, in the same state as its result: ledger [handoff:24, d24:dispatch:morning]; the state validates', ap['ledger'] == LEDGER24 + [DISP] and ap['valid'], ap['ledger'])
    ck('D1 what the dispatch writes: for Day 24 only and only for Marek and Sam — primary assignment used, confirmed and current task Hold 2, no draft, their derived qualifications; Day 23 history, the other crew, Cores, operational tasks, knowledge, the allowance, morale and Incidents are byte-identical; the day log gains the confirmed plan',
       ap['d24']['MAREK'] == dict(FREE, primary_used=True, confirmed_task='HOLD2', current_task='HOLD2', qualified_for=['HOLD2', 'SEA_CHEST']) and ap['d24']['SAM'] == dict(FREE, primary_used=True, confirmed_task='HOLD2', current_task='HOLD2', qualified_for=['HOLD2', 'D24-SWELL'])
       and ap['d24']['CAPTAIN'] == FREE and ap['d24']['CLAIRE'] == FREE and ap['d24']['JONAS'] == FREE and ap['d23same'] and ap['restSame'], ap['d24'])
    ck('D1 announced once as { type: DISPATCH } (no morale pulse); the player view shows Marek on Hold 2 today and holds no hidden value', ap['win'] == [['voyage:campaign', 'DISPATCH']] and ap['view']['current_task'] == 'HOLD2' and ap['view']['primary_used'] is True and ap['viewHidden'] is False, (ap['win'], ap['view']))
    ck('D2 the same opportunity again — the same plan, another plan, an empty plan, a plan that would be legal for other people — answers ALREADY_APPLIED with the same id each time; nothing is computed, stored or announced; the ledger keeps its length',
       o['repeat'] == [[True, False, 'no_change', 'ALREADY_APPLIED', 'd24:dispatch:morning']] * 4 and o['repeatSame'] == {'same': True, 'win': 0, 'ledger': 2}, (o['repeat'], o['repeatSame']))
    ck('D1 the planner sees the used primary assignments: Marek cannot be planned again today; Hold 2 is full (capacity 2); only the Captain and Claire are free', o['planner']['marekSea'] == ['PRIMARY_ASSIGNMENT_USED'] and o['planner']['claireHold'] == ['CAPACITY_EXCEEDED'] and o['planner']['free'] == ['CAPTAIN', 'CLAIRE'], o['planner'])
    ck('telemetry: campaign_transaction records carry transaction, id, day, status, reason and the ledger id txn (plus the log\'s own lang and phase) — no state, no plan, no hidden value; the applied dispatch is logged once, its repeats once',
       o['txKeys'] == ['day,id,lang,phase,reason,status,transaction,txn'] and [t for t in o['tx'] if t[3] == 'applied'] == [['DISPATCH', 'd24:dispatch:morning', 24, 'applied', None, 'd24:dispatch:morning']] and [t for t in o['tx'] if t[4] == 'ALREADY_APPLIED'] == [['DISPATCH', 'd24:dispatch:morning', 24, 'no_change', 'ALREADY_APPLIED', 'd24:dispatch:morning']] and o['leak'] is False, (o['txKeys'], o['tx'][-3:]))
    tm = pg.evaluate(TAMPER)
    ck('ledger rules in validate(): the dispatched state is valid; a ledger that is not a list or missing, an id twice, an unknown type, a dispatch id for an opportunity that does not exist or written as an ordinal, a future day, a day that disagrees with its id, an extra field, a missing or misdated handoff — each invalid, with a ledger error',
       tm['ok'] == [True, False] and all(tm[k] == [False, True] for k in tm if k != 'ok'), tm)
    # D1 / D2 after a real reload. The Day 24 opening ends on its end card (the scene stays busy), so no record can be taken
    # at rest there, and no Day 24 marker after a dispatch exists yet. The record used is the game's own record at the
    # Day 24 marker with its Campaign State as the serializer writes it now (K.serialize(K.active())): what the next
    # marker after the dispatch will hold. The engine's publication check judges it like any save.
    rec_d = pg.evaluate("rec => Object.assign(JSON.parse(JSON.stringify(rec)), { campaign: JSON.parse(JSON.stringify(VoyageCampaign.serialize(VoyageCampaign.active()))) })", rec24)
    pub = pg.evaluate("rec => [VoyageCampaign.recordProblem(rec), VoyageDays.recordProblems(rec), VoyageCards.recordProblems(rec)]", rec_d)
    ck('the record carrying the dispatched Campaign State is sound for every owner (Campaign State, days, cards); the reload below runs the engine\'s complete resume check on it', pub == [None, [], []] and rec_d['campaign']['ledger'] == LEDGER24 + [DISP], pub)
    live_after = pg.evaluate("JSON.stringify(VoyageCampaign.serialize(VoyageCampaign.active()))"); pg.close()
    pg = resume(cx, rec_d, settle=1500)
    back = pg.evaluate("""(() => { const K = VoyageCampaign, J = JSON.stringify, s = J(K.serialize(K.active())), r = K.commitDispatch('morning', { assignments: [{ crew: 'CLAIRE', task: 'HOLD2' }] }), r2 = K.commitDispatch('morning', { assignments: [] });
      return { boot: VoyageBoot.mode, scene: Voyage.state.scene, same: s, r: [r.ok, r.changed, r.status, r.reason, r.txn], r2: [r2.status, r2.reason], after: J(K.serialize(K.active())) === s, marek: VoyageTasks.validatePlan(K.active(), { day: 24, assignments: [{ crew: 'MAREK', task: 'SEA_CHEST' }] }).errors.map(e => e.code) }; })()""")
    ck('D1 / D2 after a real reload: the page resumes on the Day 24 opening with a Campaign State byte-identical to the one before it closed (ledger included); the morning dispatch answers ALREADY_APPLIED with the same id and stores nothing; Marek still cannot be dispatched again',
       back['boot'] == 'resume' and back['scene'] in ('d24_outer', 'outer_d24_dawn') and back['same'] == live_after and back['r'] == [True, False, 'no_change', 'ALREADY_APPLIED', 'd24:dispatch:morning'] and back['r2'] == ['no_change', 'ALREADY_APPLIED'] and back['after'] and back['marek'] == ['PRIMARY_ASSIGNMENT_USED'] and not pg.errs, (back['boot'], back['scene'], back['r'], back['marek'], pg.errs))
    pg.close()
    # E1 · a Schema 3 record (what Save/Load V1 wrote at this marker) loads in the Schema 4 build
    pg = newpage(cx, URL + '#en', sink=False)
    mg = pg.evaluate(MIGRATE, rec24); pg.close()
    ck('E1 migrate(): a Schema 3 state becomes the current schema (5: through 4) on a copy, with the ledger its state proves ([handoff:24]), the approved task definitions of the day and its entry snapshot, and nothing else changed (equal to what a Schema 4 build recorded at the same marker); the input is untouched; migrating the result again changes nothing; a Schema 3 state is not valid as it is, the migrated one is',
       mg['first'] == [True, True, 3, 6, LEDGER24] and mg['same'] and mg['idempotent'] == [True, False, True] and mg['inputSame'] and mg['sameAsNew'] and mg['noHistory'] == [None, 0, False, 'OPEN,OPEN'] and mg['valid'] and mg['v3valid'] is False, mg)
    ck('E1 a registered Incident in a Schema 3 state gets its incident:<id> entry; a version 2, a newer version 7, a "version 3" that already has a ledger, no state and another schema are refused; recordProblem accepts the Schema 3 record and refuses version 5 (INCOMPATIBLE) and a malformed one (MIGRATION_FAILED)',
       mg['incident'] == LEDGER24 + [{'id': 'incident:T-MIG-1', 'type': 'INCIDENT_REGISTER', 'day': 24}] and mg['refused'] == [[False, True]] * 5 and mg['record'] == [None, 'INCOMPATIBLE', 'MIGRATION_FAILED'], (mg['incident'], mg['refused'], mg['record']))
    rec3 = copy.deepcopy(rec24); [rec3['campaign'].pop(k) for k in ('ledger', 'ops', 'daylog')]; rec3['campaign']['shared'].pop('photography'); rec3['campaign']['version'] = 3; text3 = json.dumps(rec3)
    pg = resume(cx, rec3, settle=1500)
    e1 = pg.evaluate("""(() => { const K = VoyageCampaign, a = K.active(), r = K.commitDispatch('morning', { assignments: [{ crew: 'MAREK', task: 'SEA_CHEST' }] });
      return { boot: VoyageBoot.mode, active: K.isActive(), version: a.version, ledger: a.ledger, scene: Voyage.state.scene, r: [r.ok, r.status, r.txn], after: K.active().ledger.map(e => e.id), stored: localStorage.getItem('northlight.test.fixture') }; })()""")
    ck('E1 a real reload from the Schema 3 record: the page resumes on the Day 24 opening with a Schema 4 Campaign State whose ledger is [handoff:24]; the stored record is byte-identical after the load; the migrated state can then take the morning dispatch',
       e1['boot'] == 'resume' and e1['active'] and e1['version'] == 6 and e1['ledger'] == LEDGER24 and e1['scene'] in ('d24_outer', 'outer_d24_dawn') and e1['r'] == [True, 'applied', 'd24:dispatch:morning'] and e1['after'] == ['handoff:24', 'd24:dispatch:morning'] and e1['stored'] == text3 and not pg.errs, ({k: e1[k] for k in e1 if k != 'stored'}, e1['stored'] == text3, pg.errs))
    pg.close(); cx.close()
    br.close()
print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
