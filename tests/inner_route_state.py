import pathlib, json
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
exec(open(HERE / '_helpers.py').read())
R = []
# Inner route V1.4 · shared state (branch feature/inner-route-state). A real Day 23 is played on the board, Sherrard Sound
# is committed and Day 24 entered by the existing button; the checks then work on COPIES of that real Campaign State.
#
# 1a  Campaign Schema 6: operational tasks belong to their route. Sherrard Sound is never given Outer Pelagic's work
#     (inner V1.4 contract §1, route isolation); a Schema 5 inner voyage that was given it loses it on migration, but only
#     while nobody touched it.
# 1b  Sherrard Sound's own record (route_state.SHERRARD_SOUND): the Gull Cut passage in all four authored fixtures, the
#     explicit scenario selection, local radio receipts, the freshwater arithmetic, and how each is refused, repeated
#     (ALREADY_APPLIED after a reload) and validated (the record is the replay of its ledger). Expected numbers were
#     cross-checked with the package's reference_engine.py.
# 1c  Sherrard Sound's day work: the Deck and Freshwater Cores, the Shoreline and radio watches, the frozen day board of
#     operational candidates, each actor's concrete outcome at settlement, the player's water plan confirmation, the Day 26
#     handoff (with SS_D26_LOST_PREP_WINDOW after a dual technical choice), and the migration of a Schema 5 inner day.

def play(br, plan, route, lang='en'):
    cx = br.new_context(viewport={'width': 1440, 'height': 900}); pg = cx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.add_init_script("try { localStorage.setItem('voyage.d23.world', JSON.stringify({ mode: 'fixed', seed: '12345', hold2: 'LATENT_SLACK' })); } catch (e) {}")
    pg.goto(URL + '?start=d23_brief#' + lang); pg.wait_for_timeout(400); pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); pg.click('#start button')
    until(pg, lambda s: s['scene'] == 'd23_bridge' and not s['busy'] and s['hs'] and not s['dlg'])
    pg.click('.hs[data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500)
    for c, tk in PLANS[plan]:
        pg.click(f'.cb-crew[data-crew="{c}"]'); pg.wait_for_timeout(60); pg.click(f'.cb-slot[data-task="{tk}"].can-drop:not(.is-filled) >> nth=0'); pg.wait_for_timeout(60)
    pg.click('[data-act="run"]'); pg.wait_for_timeout(200)
    if st(pg)['sheet']: pg.click('#cb-confirm [data-go]'); pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'report_mid'); pg.wait_for_timeout(700)
    pg.click('[data-act="continue"]'); pg.wait_for_timeout(300)
    s = until(pg, lambda s: s['board'] in ('revise', 'report_end'))
    if s['board'] == 'revise': pg.wait_for_timeout(500); pg.click('[data-act="keep"]'); pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'report_end'); pg.wait_for_timeout(700)
    pg.click('#cb [data-act="continue"]'); pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'route', 1500); pg.wait_for_timeout(900)
    pg.click(f'button[data-route="{route}"]'); pg.wait_for_timeout(200); pg.click('[data-act="route_commit"]'); pg.wait_for_timeout(300); pg.click('#cb-confirm [data-go]')
    pg.wait_for_timeout(500); until(pg, lambda s: pg.evaluate("VoyageDays.S.d23.ended === true"), 2000); pg.wait_for_timeout(900)
    if pg.evaluate("!document.getElementById('cb-recap').hidden"): pg.click('#cb-recap [data-close], #cb-recap .cb-btn.primary'); pg.wait_for_timeout(300)
    pg.click('#title [data-d24]'); pg.wait_for_timeout(600)
    until(pg, lambda s: pg.evaluate("VoyageCampaign.isActive()"), 400); pg.wait_for_timeout(400)
    return cx, pg, errs

ROUTE_OPS = r"""() => { const K = VoyageCampaign, J = JSON.stringify, C = o => JSON.parse(J(o)), S = K.active(), frozen = J(S), o = {};
  o.base = { version: S.version, route: S.voyage.route, day: S.voyage.day, ops: Object.keys(S.ops), board: S.daylog['24'].board.operational, valid: K.validate(S).ok, defs: Object.fromEntries(Object.values(K.OPS_DEFS).map(d => [d.id, d.route])) };
  // an Outer Pelagic task in an inner voyage, as a Schema 5 day opening used to put there
  const outerOp = id => { const d = K.OPS_DEFS[id]; return { id, kind: 'OPERATIONAL', day: d.day, last_day: d.last_day, requirements: C(d.requirements), status: 'OPEN', performers: [], settled: null, result: null }; };
  const withOuter = C(S); withOuter.ops['O24-ETA'] = outerOp('O24-ETA'); withOuter.ops['D24-SWELL'] = outerOp('D24-SWELL');
  const v = K.validate(withOuter); o.injected = { ok: v.ok, why: v.errors.filter(e => /another route/.test(e)) };
  // 5 → 6
  const v5 = C(withOuter); v5.version = 5; const t5 = J(v5), m = K.migrate(v5);
  o.mig5 = { ok: m.ok, migrated: m.migrated, from: m.from, version: m.state && m.state.version, ops: m.state && Object.keys(m.state.ops), valid: m.state && K.validate(m.state).ok, sameAsLive: m.state && J(m.state) === frozen, input: J(v5) === t5 };
  const used = C(v5); Object.assign(used.ops['O24-ETA'], { status: 'DONE', performers: ['CLAIRE'], settled: { day: 24, time: '16:15' }, result: { window: null, window_status: 'NOT_APPROVED' } });
  const mu = K.migrate(used); o.used = { ok: mu.ok, errors: mu.errors };
  // a Schema 3 inner voyage: the day it reopens gets no Outer work either
  const v3 = C(S); delete v3.ledger; delete v3.ops; delete v3.daylog; delete v3.shared.photography; delete v3.route_state; v3.version = 3; const m3 = K.migrate(v3);
  o.mig3 = { ok: m3.ok, version: m3.state && m3.state.version, ops: m3.state && Object.keys(m3.state.ops), valid: m3.state && K.validate(m3.state).ok };
  // a real Schema 5 inner Day 24 had none of its own work: migrated before its dispatch, it gets exactly what a Schema 6 day opens with
  const old5 = C(S); delete old5.cores.DECK_TIDY; delete old5.daily.SHORELINE_VIS; old5.ops = {}; delete old5.daylog['24'].board; delete old5.route_state; old5.version = 5; const mo = K.migrate(old5);
  o.migWork = { ok: mo.ok, sameAsLive: mo.state && J(mo.state) === frozen };
  const done5 = C(old5); done5.ledger.push({ id: 'd24:dispatch:morning', type: 'DISPATCH', day: 24 }); done5.daylog['24'].dispatch = { opportunity: 'morning', time: '09:00', assignments: [], reserve: [], lock: null }; const md = K.migrate(done5);
  o.migDone = { ok: md.ok, cores: md.state && Object.keys(md.state.cores), ops: md.state && Object.keys(md.state.ops), valid: md.state && K.validate(md.state).ok };
  // [review 12-07] that migrated, already-dispatched Day 24 can still be finished and left: its route Cores are first
  // created by the advance (fresh), which the advance's scope must accept
  { const bnd = { min: VOYAGE_CONTENT.meta.morale.min, max: VOYAGE_CONTENT.meta.morale.max }, c = md.state && K.isolatedController(md.state, { bounds: bnd }), b = r => [r.status, r.reason];
    o.migDoneOn = c ? [b(c.settle('afternoon')), b(c.gull('ARRIVE')), b(c.gull('PROCEED')), b(c.gull('ONWARD')), b(c.advance()), c.read().voyage.day, Object.keys(c.read().cores).sort(), K.validate(c.read(), { bounds: bnd }).ok] : null; }
  o.liveUntouched = J(K.active()) === frozen;
  return o; }"""

OUTER_OPS = r"""() => { const K = VoyageCampaign, S = K.active(); return { version: S.version, route: S.voyage.route.id, ops: Object.keys(S.ops).sort(), valid: K.validate(S).ok,
  stripped: (() => { const x = JSON.parse(JSON.stringify(S)); x.version = 5; const m = K.migrate(x); return [m.ok, m.state && Object.keys(m.state.ops).sort()]; })() }; }"""

INNER = r"""() => { const K = VoyageCampaign, J = JSON.stringify, C = o => JSON.parse(J(o)), S = K.active(), frozen = J(S), o = {};
  const bounds = { min: VOYAGE_CONTENT.meta.morale.min, max: VOYAGE_CONTENT.meta.morale.max }, M = K.absMin, b = r => [r.status, r.reason];
  const day24 = () => { const c = K.isolatedController(S, { bounds }); c.dispatch('morning', { assignments: [] }); return c; };
  const settled = () => { const c = day24(); c.settle('afternoon'); return c; };
  const G = c => (c.read().route_state.SHERRARD_SOUND || {}).gull, opts = c => K.gullOptions(c.read());
  const ids = c => c.read().ledger.map(x => x.id).filter(x => /gull|scenario|localradio/.test(x));
  o.fresh = { rs: S.route_state, opts: K.gullOptions(S) };
  // the ship reaches H0 only after the day's work is settled
  { const c = day24(); o.early = [b(c.gull('ARRIVE')), J(c.read().route_state)]; }
  // A_NORMAL, straight through
  { const c = settled(), a = [];
    a.push([b(c.gull('ARRIVE')), opts(c)]); a.push([b(c.gull('ARRIVE')), G(c).minute]);
    const held = b(c.gull('HOLD')), early = b(c.advance());
    a.push([b(c.gull('PROCEED')), G(c).node, G(c).exit_minute, G(c).arrival_forecast, G(c).delay_minutes, opts(c)]);
    const atX0 = b(c.advance());
    a.push([b(c.gull('ONWARD')), G(c).node, G(c).view_minute, K.capeView(c.read()), K.capePhoto(c.read())]);
    o.A = { a, held, early, atX0, ev: G(c).evidence.map(e => e.id), events: G(c).events.map(e => [e.kind, e.start, e.end, e.to]), ids: ids(c), valid: K.validate(c.read(), { bounds }).ok,
      rs: [c.read().route_state.SHERRARD_SOUND.scenario, c.read().route_state.SHERRARD_SOUND.scenario_source], fc: K.waterForecast(c.read(), M(25, 960)), night: b(c.advance()), after: [c.read().voyage.day, opts(c)], d25cape: [K.capeView(c.read()), K.capePhoto(c.read())] }; }
  // A_NORMAL, waiting twice: the cut-off offers PROCEED and HOLD, never a third wait
  { const c = settled(); c.gull('ARRIVE'); const w = [b(c.gull('WAIT_2')), b(c.gull('WAIT_1')), opts(c), b(c.gull('WAIT_1')), b(c.gull('WAIT_2')), opts(c), G(c).minute];
    c.gull('PROCEED'); o.Aw = { w, exit: G(c).exit_minute, delay: G(c).delay_minutes, ev: G(c).evidence.map(e => [e.id, e.observed_at]), ids: ids(c) }; }
  // B_TEMPORARY selected before the passage: the channel opens at 17:00
  { const c = settled(); const sel = [b(c.innerScenario('B_TEMPORARY')), b(c.innerScenario('B_TEMPORARY')), b(c.innerScenario('C_RECOVER_NEXT_DAY'))];
    c.gull('ARRIVE'); const p = [opts(c), b(c.gull('PROCEED')), b(c.gull('HOLD'))]; c.gull('WAIT_1'); p.push(opts(c)); c.gull('WAIT_2'); p.push(opts(c));
    const ev = G(c).evidence.map(e => [e.id, e.main, e.material_change]); c.gull('PROCEED'); c.gull('ONWARD');
    o.B = { sel, p, ev, exit: G(c).exit_minute, view: [G(c).view_minute, K.capeView(c.read())], rs: [c.read().route_state.SHERRARD_SOUND.scenario, c.read().route_state.SHERRARD_SOUND.scenario_source], ids: ids(c), valid: K.validate(c.read(), { bounds }).ok }; }
  // C_RECOVER_NEXT_DAY: held overnight, reviewed at 07:30 on Day 25, through at 08:10, W0 at 08:55
  { const c = settled(); c.innerScenario('C_RECOVER_NEXT_DAY'); c.gull('ARRIVE'); c.gull('WAIT_1'); c.gull('WAIT_2');
    const cut = [opts(c), b(c.gull('PROCEED'))], hold = [b(c.gull('HOLD')), G(c).phase, G(c).next_review, opts(c)], review24 = b(c.gull('REVIEW'));
    const radio24 = [b(c.localRadio('E25-LOCAL-01')), b(c.localRadio('E25-ALIAS')), b(c.localRadio('E25-ALIAS'))];
    const adv = b(c.advance()), d25 = [c.read().voyage.day, opts(c)];
    const r1 = b(c.localRadio('E25-LOCAL-01')), alias25 = b(c.localRadio('E25-ALIAS'));
    const rv = [b(c.gull('REVIEW')), G(c).minute, G(c).evidence.slice(-1).map(e => [e.id, e.main, e.material_change]), opts(c)];
    const pr = [b(c.gull('PROCEED')), G(c).exit_minute, G(c).delay_minutes, G(c).arrival_forecast]; const on = [b(c.gull('ONWARD')), G(c).view_minute, K.capeView(c.read()), K.capePhoto(c.read())];
    const r2 = b(c.localRadio('E25-LOCAL-02')), rec = c.read().route_state.SHERRARD_SOUND.radio.received;
    o.C = { cut, hold, review24, radio24, adv, d25, r1, alias25, rv, pr, on, r2, rec, ids: ids(c), valid: K.validate(c.read(), { bounds }).ok,
      at0900: K.radioAt(c.read(), M(25, 540)), at1100: K.radioAt(c.read(), M(25, 660)), at1730: K.radioAt(c.read(), M(25, 1050)), fc: K.waterForecast(c.read(), M(25, 960)),
      pos: [K.positionAt(c.read(), M(24, 979)), K.positionAt(c.read(), M(25, 430)), K.positionAt(c.read(), M(25, 470)), K.positionAt(c.read(), M(25, 640))] }; }
  // C_PERSIST_NEXT_DAY: held through Day 25; no forecast is invented
  { const c = settled(); c.innerScenario('C_PERSIST_NEXT_DAY'); c.gull('ARRIVE'); c.gull('WAIT_1'); c.gull('WAIT_2'); c.gull('HOLD'); c.advance(); c.gull('REVIEW');
    const r = [opts(c), b(c.gull('PROCEED')), b(c.gull('HOLD')), G(c).phase, G(c).next_review, opts(c), K.capeView(c.read()), K.capePhoto(c.read())];
    const sorted = v => (v === null || typeof v !== 'object' ? v : Array.isArray(v) ? v.map(sorted) : Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])));
    o.P = { r, fc: K.waterForecast(c.read(), M(25, 960)), ids: ids(c), valid: K.validate(c.read(), { bounds }).ok, validSorted: K.validate(sorted(c.read()), { bounds }).ok }; }
  // a scenario cannot be chosen once the passage started, nor on another day, nor an unknown one
  { const c = settled(); c.gull('ARRIVE'); o.late = [b(c.innerScenario('B_TEMPORARY')), b(c.innerScenario('D_NOPE')), b(c.gull('JUMP')), b(c.localRadio('E99'))]; }
  // forged records are refused by validate
  { const c = settled(); c.gull('ARRIVE'); c.gull('PROCEED'); const base = c.read(), bad = f => { const x = C(base); f(x); return K.validate(x, { bounds }).ok; }, I = x => x.route_state.SHERRARD_SOUND;
    o.forged = { ok: K.validate(base, { bounds }).ok,
      minute: bad(x => { I(x).gull.minute += 20; }), forecast: bad(x => { I(x).gull.arrival_forecast -= 60; }), noLedger: bad(x => { x.ledger = x.ledger.filter(e => e.type !== 'GULL'); }),
      extraStep: bad(x => { I(x).gull.steps.push({ action: 'ONWARD', day: 24 }); }), scenario: bad(x => { I(x).scenario = 'B_TEMPORARY'; }), selectedNoTxn: bad(x => { I(x).scenario_source = 'SELECTED'; }),
      outerRecord: bad(x => { x.route_state.OUTER_PELAGIC = {}; }), futureEv: bad(x => { I(x).gull.evidence.push({ id: 'EV_SS_GULL_A_NORMAL_25_450' }); }),
      radioForged: bad(x => { I(x).radio.received.push({ id: 'E25-LOCAL-01', day: 25, at: M(25, 430), node: 'H0_HOLDING', source: 'NORTH_SHORE_WORK_SITE' }); }),
      noRouteState: bad(x => { delete x.route_state; }) }; }
  o.liveUntouched = J(K.active()) === frozen;
  return o; }"""

OUTER_INNER = r"""() => { const K = VoyageCampaign, S = K.active(), bounds = { min: VOYAGE_CONTENT.meta.morale.min, max: VOYAGE_CONTENT.meta.morale.max }, b = r => [r.status, r.reason];
  const c = K.isolatedController(S, { bounds }); c.dispatch('morning', { assignments: [] }); c.settle('afternoon');
  return { rs: S.route_state, opts: K.gullOptions(S), refused: [b(c.gull('ARRIVE')), b(c.innerScenario('B_TEMPORARY')), b(c.localRadio('E25-ALIAS'))], same: JSON.stringify(c.read().route_state), adv: b(c.advance()) }; }"""

WATER = r"""() => { const K = VoyageCampaign, W = K.waterPlans, F = K.waterReviewFlags;
  return { two: W(800, 3600), wider: W(800, 4200), none: W(800, 4600), edge: W(720, 3600), recover: W(800, 4510), noBatch: W(800, 3600, { pending: false }), notDeferrable: W(800, 3600, { deferrable: false }),
    outside: W(800, 3600, { within: false }), unassigned: W(800, 3600, { assigned: false }), unverified: W(800, 3600, { verified: false }), noForecast: W(800, null),
    flags: [F({ signed_arrival: 100, new_arrival: 460, predicted_now: 300, measured_now: 250, projected_reserve: 119 }), F({ signed_arrival: 100, new_arrival: 459, predicted_now: 300, measured_now: 251, projected_reserve: 120 }), F({ signed_arrival: 100, new_arrival: null }), F({ material_change: true })] }; }"""

# 1c: one real day plan through Days 24-25 on a copy. P(...) plans; F(c) a compact record of what happened.
WORK = r"""(args) => { const K = VoyageCampaign, T = VoyageTasks, J = JSON.stringify, S = K.active(), frozen = J(S), bounds = { min: VOYAGE_CONTENT.meta.morale.min, max: VOYAGE_CONTENT.meta.morale.max }, b = r => [r.status, r.reason];
  const run = (scenario, d24, d25, opts) => { opts = opts || {}; const c = K.isolatedController(S, { bounds }), P = a => ({ day: c.read().voyage.day, assignments: a.map(([crew, task]) => ({ crew, task })) }), o = {};
    if (scenario !== 'A_NORMAL') c.innerScenario(scenario);
    o.board24 = c.read().daylog['24'].board; o.work24 = T.availableWork(c.read()).work.map(w => w.task_id);
    o.dispatch24 = b(c.dispatch('morning', P(d24))); o.earlyWater = b(c.waterPlan('NORMAL')); o.settle24 = b(c.settle('afternoon'));
    const s1 = c.read(); o.res24 = s1.daylog['24'].results.map(r => [r.time, r.task, r.performers.join(), r.outcome]); o.deck24 = [s1.cores.DECK_TIDY.resolved, s1.cores.DECK_TIDY.outcome];
    o.shore = [s1.daily.SHORELINE_VIS.outcome, (s1.knowledge.evidence.find(e => e.id === 'EV_SS_D24_SHORELINE_LOG') || {}).clarity_level || null]; o.ops24 = Object.fromEntries(Object.values(s1.ops).map(x => [x.id, [x.status, x.result && x.result.tier]]));
    c.gull('ARRIVE'); if (scenario === 'A_NORMAL') { c.gull('PROCEED'); c.gull('ONWARD'); } else { c.gull('WAIT_1'); c.gull('WAIT_2'); if (scenario === 'B_TEMPORARY') { c.gull('PROCEED'); c.gull('ONWARD'); } else c.gull('HOLD'); }
    if (!opts.noAlias) c.localRadio('E25-ALIAS');
    o.adv = b(c.advance()); const s2 = c.read(); o.closed24 = [s2.daily.SHORELINE_VIS.final, s2.daily.SHORELINE_VIS.closed, s2.daily.SHORELINE_VIS.outcome, Object.fromEntries(Object.values(s2.ops).filter(x => x.day === 24).map(x => [x.id, x.status]))];
    o.board25 = s2.daylog['25'].board; o.lock25 = T.lockState(s2).state; o.work25 = T.availableWork(s2).work.map(w => w.task_id);
    if (scenario === 'C_RECOVER_NEXT_DAY' || scenario === 'C_PERSIST_NEXT_DAY') { c.gull('REVIEW'); if (scenario === 'C_RECOVER_NEXT_DAY') { c.gull('PROCEED'); c.gull('ONWARD'); } else c.gull('HOLD'); }
    c.localRadio('E25-LOCAL-01'); if (!opts.noUpdate) c.localRadio('E25-LOCAL-02');
    o.dispatch25 = b(c.dispatch('morning', P(d25))); o.early26 = b(c.day26()); o.settle25 = b(c.settle('afternoon'));
    const s3 = c.read(), F = s3.cores.FRESHWATER_PLAN, rl = s3.knowledge.evidence.find(e => e.id === 'EV_SS_D25_RADIO_LOG');
    o.res25 = s3.daylog['25'].results.map(r => [r.time, r.task, r.performers.join(), r.outcome]);
    o.water = F.plan ? { state: F.plan.state, feasible: F.plan.feasible, normal: F.plan.normal, wider: F.plan.wider, detail: F.plan.detail, missing: F.plan.missing, remaining: F.plan.forecast && F.plan.forecast.remaining_minutes, stages: F.stages.map(x => x.state) } : null;
    o.radio = rl ? [rl.actor, rl.records, rl.radio_insight_flags] : null; o.ops25 = Object.fromEntries(Object.values(s3.ops).filter(x => x.day === 25).map(x => [x.id, [x.status, x.result && x.result.tier]]));
    o.stow = s3.cores.DECK_TIDY.stow || null; o.deck25 = s3.cores.DECK_TIDY.outcome; o.o2 = s3.ops['25-O2'] ? [s3.ops['25-O2'].ledger_scope, s3.ops['25-O2'].result] : null;
    if (opts.confirm) o.confirm = opts.confirm.map(m => b(c.waterPlan(m)));
    const s4 = c.read(); o.waterAfter = [s4.cores.FRESHWATER_PLAN.resolved, s4.cores.FRESHWATER_PLAN.plan && s4.cores.FRESHWATER_PLAN.plan.confirmed];
    { const x = JSON.parse(J(c.read())); x.ledger = x.ledger.filter(e => e.id !== 'd25:water:confirm'); o.waterNoTxn = x.cores.FRESHWATER_PLAN.plan && x.cores.FRESHWATER_PLAN.plan.confirmed ? K.validate(x, { bounds }).errors : null; }
    o.h26 = [b(c.day26()), b(c.day26())]; o.d26 = (c.read().route_state.SHERRARD_SOUND || {}).d26 || null; o.valid = K.validate(c.read(), { bounds }).errors; o.end = c.read();
    return o; };
  const out = {};
  for (const [k, sc, d24, d25, opts] of args) { const r = run(sc, d24, d25, opts); delete r.end; out[k] = r; }
  // forged records
  { const c = K.isolatedController(S, { bounds }); c.dispatch('morning', { day: 24, assignments: [{ crew: 'CLAIRE', task: 'SHORELINE_VIS' }] }); c.settle('afternoon'); const base = c.read(), C = o => JSON.parse(J(o)), bad = f => { const x = C(base); f(x); return K.validate(x, { bounds }).ok; };
    out.forged = { ok: K.validate(base, { bounds }).ok, opOffBoard: bad(x => { x.ops['24-O4'] = Object.assign(C(x.ops['24-O1']), { id: '24-O4' }); }), shoreNoRecord: bad(x => { x.knowledge.evidence = x.knowledge.evidence.filter(e => e.id !== 'EV_SS_D24_SHORELINE_LOG'); }),
      waterEarly: bad(x => { x.cores.FRESHWATER_PLAN = C(x.cores.DECK_TIDY); Object.assign(x.cores.FRESHWATER_PLAN, { id: 'FRESHWATER_PLAN', core_id: 'C25-FW', first_available_day: 25, mandatory_day: 27, stages: [{ id: 'GATHER_AND_VERIFY', state: 'NOT_DONE', participants: [], performers: [], unattributed: [], evidence: [] }, { id: 'CONFIRM_PLAN', state: 'NOT_DONE', participants: [], performers: [], unattributed: [], evidence: [] }], remaining: ['GATHER_AND_VERIFY', 'CONFIRM_PLAN'] }); }),
      dailyOtherRoute: bad(x => { x.daily.SHORELINE_VIS.route = 'OUTER_PELAGIC'; }), stowUnfinished: bad(x => { x.cores.DECK_TIDY.stow = { FORE_SCOPE: { by: 'SAM', day: 24, access: 'OPTIMIZED_REACH', equipment_arranged: false, ledger_synced: false, synced_by: null } }; }),
      d26NoTxn: bad(x => { x.route_state.SHERRARD_SOUND = { config: 'INNER_V14_IMPLEMENTATION_BASELINE', scenario: 'A_NORMAL', scenario_source: 'DEFAULT', gull: null, radio: { received: [] }, d26: {} }; }) }; }
  out.liveUntouched = J(K.active()) === frozen;
  return out; }"""

# [12-07] the 6th candidate as a TEST fixture only: a TEST_ONLY Incident (never in production) on plan C's Day 24
SIXTH = r"""() => { const K = VoyageCampaign, S = K.active(), bounds = { min: VOYAGE_CONTENT.meta.morale.min, max: VOYAGE_CONTENT.meta.morale.max }, C = o => JSON.parse(JSON.stringify(o));
  const DEFS = { TEST_ONLY_MAREK: { actor: 'MAREK', counterpart: null, delta: 0 } };
  const day24 = () => { const c = K.isolatedController(S, { bounds, definitions: DEFS }); c.dispatch('morning', { day: 24, assignments: [{ crew: 'SAM', task: 'DECK_TIDY' }, { crew: 'CLAIRE', task: 'SHORELINE_VIS' }, { crew: 'MAREK', task: '24-O1' }] }); c.settle('afternoon'); c.gull('ARRIVE'); c.gull('PROCEED'); c.gull('ONWARD'); return c; };
  const a = day24(); const r = K.registerIncident(a.read(), { id: 'T-SIXTH', storyId: 'TEST_ONLY_MAREK', actor: 'MAREK', counterpart: null, day: 24, confirmed: true }, { definitions: DEFS, bounds });
  const c = K.isolatedController(r.state, { bounds, definitions: DEFS }); c.advance();
  const n = day24(); n.advance();
  // the same Day 25 with no eligible operational candidate left: no 6th, no filler
  const noc = C(c.read()); ['25-O1', '25-O2', '25-O3', '25-O4'].forEach(id => { noc.ops[id] = { id, kind: 'OPERATIONAL', day: 25, last_day: 25, requirements: {}, status: 'DONE', performers: [], settled: null, result: null }; });
  return { reg: r.ok, with: c.read().daylog['25'].board, without: n.read().daylog['25'].board, noCand: K.innerBoard(noc, 25), prodDefs: K.INCIDENT_DEFS }; }"""

OUTER_WORK = r"""() => { const K = VoyageCampaign, S = K.active(), bounds = { min: VOYAGE_CONTENT.meta.morale.min, max: VOYAGE_CONTENT.meta.morale.max }, b = r => [r.status, r.reason], C = o => JSON.parse(JSON.stringify(o));
  const c = K.isolatedController(S, { bounds });
  const deck = C(S); deck.cores.DECK_TIDY = { id: 'DECK_TIDY', core_id: 'C24-DT', kind: 'CORE', first_available_day: 24, mandatory_day: 26, route: 'SHERRARD_SOUND', requirements: { capacity: 1, qualified: { SAM: 'can do' }, needs_one_of: null }, assignment_status: 'PENDING', day_outcome_final: false,
    stages: [{ id: 'FORE_SCOPE', state: 'NOT_DONE', participants: [], performers: [], unattributed: [], evidence: [] }, { id: 'SIDE_SCOPE', state: 'NOT_DONE', participants: [], performers: [], unattributed: [], evidence: [] }], remaining: ['FORE_SCOPE', 'SIDE_SCOPE'], resolved: false, resolution_basis: 'NOT_STARTED', lifecycle: 'OPEN', compatibility: null, observed: [], outcome: null };
  return { cores: Object.keys(S.cores), daily: Object.keys(S.daily), board: 'board' in S.daylog['24'], water: b(c.waterPlan('NORMAL')), d26: b(c.day26()), deckValid: K.validate(deck, { bounds }).ok, obligations: K.day26Obligations(S) }; }"""

with sync_playwright() as p:
    br = p.chromium.launch()
    cx, pg, errs = play(br, 'A', 'SHERRARD_SOUND')
    o = pg.evaluate(ROUTE_OPS)
    b = o['base']
    ck('1a a real Sherrard Sound Day 24: Campaign Schema 6, the committed inner route, and none of Outer Pelagic’s O24-ETA, D24-SWELL, O25-RECV (its operational tasks are its own board’s); valid',
       b['version'] == 6 and b['route'] == {'committed': True, 'id': 'SHERRARD_SOUND'} and b['day'] == 24 and b['ops'] == b['board'] and not set(b['ops']) & {'O24-ETA', 'D24-SWELL', 'O25-RECV'} and b['valid'], b)
    ck('1a every operational definition names its route: the three approved Outer ones and the eight Sherrard Sound candidates', b['defs'] == dict({'O24-ETA': 'OUTER_PELAGIC', 'D24-SWELL': 'OUTER_PELAGIC', 'O25-RECV': 'OUTER_PELAGIC'}, **{f'{d}-O{n}': 'SHERRARD_SOUND' for d in (24, 25) for n in (1, 2, 3, 4)}), b['defs'])
    ck('1a validate refuses an inner voyage holding Outer Pelagic tasks, and says why (another route)', o['injected']['ok'] is False and len(o['injected']['why']) == 2, o['injected'])
    m = o['mig5']
    ck('1a MIGRATION 5 → 6: a Schema 5 inner voyage that was given the Outer tasks loses them while nobody touched them; the result is valid and equal to the live Schema 6 state; the input is not changed',
       m == {'ok': True, 'migrated': True, 'from': 5, 'version': 6, 'ops': b['board'], 'valid': True, 'sameAsLive': True, 'input': True}, m)
    ck('1a MIGRATION 5 → 6 refuses rather than rewrites: an Outer task in an inner voyage that somebody performed is history, so the state is refused, not cleaned',
       o['used']['ok'] is False and any('another route was used' in e for e in o['used']['errors']), o['used'])
    ck('1a MIGRATION 3 → … → 6 for an inner voyage: the reopened Day 24 has no Outer work, only its own board; valid', o['mig3'] == {'ok': True, 'version': 6, 'ops': b['board'], 'valid': True}, o['mig3'])
    ck('1c MIGRATION 5 → 6: an inner Day 24 saved before its dispatch gets its Deck Core, Shoreline watch and frozen board, identical to a Schema 6 day; one already dispatched under Schema 5 keeps its history (no route work added), valid',
       o['migWork'] == {'ok': True, 'sameAsLive': True} and o['migDone'] == {'ok': True, 'cores': ['HOLD2', 'SEA_CHEST'], 'ops': [], 'valid': True}, [o['migWork'], o['migDone']])
    ck('1c [review 12-07] that migrated Day 24, already dispatched, is settled and left normally: the advance into Day 25 is applied (it creates the untouched Deck Core and the Freshwater Core then), Day 25, valid',
       o['migDoneOn'] == [['applied', None], ['applied', None], ['applied', None], ['applied', None], ['applied', None], 25, ['DECK_TIDY', 'FRESHWATER_PLAN', 'HOLD2', 'SEA_CHEST'], True], o['migDoneOn'])
    ck('1a everything above ran on copies; the live state is unchanged; no page errors', o['liveUntouched'] and not errs, errs)

    M = lambda d, m: d * 1440 + m
    i = pg.evaluate(INNER)
    ck('1b a fresh Sherrard Sound Day 24 has an empty route record (it appears with its first transaction) and offers only the arrival at H0', i['fresh'] == {'rs': {}, 'opts': ['ARRIVE']}, i['fresh'])
    ck('1b the ship does not reach H0 before the day’s work is settled (DAY_NOT_SETTLED); nothing is written', i['early'] == [['refused', 'DAY_NOT_SETTLED'], '{}'], i['early'])
    A = i['A']
    ck('1b A_NORMAL: arrival at H0 Day 24 16:20 with the 16:20 fact observed; PROCEED and WAIT_1 offered; a second ARRIVE is ALREADY_APPLIED and adds no time',
       A['a'][0] == [['applied', None], ['PROCEED', 'WAIT_1']] and A['a'][1] == [['no_change', 'ALREADY_APPLIED'], M(24, 980)], A['a'][:2])
    ck('1b A_NORMAL: HOLD is not offered before the cut-off (NOT_AVAILABLE); the night cannot start with the decision open at H0 (PASSAGE_OPEN)', A['held'] == ['refused', 'NOT_AVAILABLE'] and A['early'] == ['refused', 'PASSAGE_OPEN'], [A['held'], A['early']])
    ck('1b A_NORMAL PROCEED: E0 at 16:30, X0 at 17:00; arrival forecast D28 04:00 (X0 + 4980 min); no delay against the baseline; nothing more is offered at X0 but ONWARD',
       A['a'][2] == [['applied', None], 'X0_EXIT', M(24, 1020), M(28, 240), 0, ['ONWARD']], A['a'][2])
    ck('1b a ship left at X0 is not a night position either (PASSAGE_OPEN)', A['atX0'] == ['refused', 'PASSAGE_OPEN'], A['atX0'])
    ck('1b A_NORMAL ONWARD: W0 at 17:45, the Cape is physically in view and the Day 24 dusk photo opportunity is open (two predicates: capeView, capePhoto)', A['a'][3] == [['applied', None], 'W0_CAPE_VIEW', M(24, 1065), True, True], A['a'][3])
    ck('1b [12-07] the same ship on Day 25: still at W0 and the Cape still visible, but the Day 24 dusk photo opportunity is closed', A['d25cape'] == [True, False], A['d25cape'])
    ck('1b A_NORMAL: one evidence entry (no future fact), events H0 → E0 → X0 → W0 with their own times, one ledger entry per step, default scenario recorded as DEFAULT, valid',
       A['ev'] == ['EV_SS_GULL_A_NORMAL_24_980'] and A['events'] == [['ARRIVE', M(24, 980), M(24, 980), 'H0_HOLDING'], ['APPROACH', M(24, 980), M(24, 990), 'E0_ENTRANCE'], ['TRANSIT', M(24, 990), M(24, 1020), 'X0_EXIT'], ['ONWARD', M(24, 1020), M(24, 1065), 'W0_CAPE_VIEW']]
       and A['ids'] == ['d24:gull:arrive', 'd24:gull:proceed', 'd24:gull:onward'] and A['rs'] == ['A_NORMAL', 'DEFAULT'] and A['valid'], A)
    ck('1b A_NORMAL: the freshwater forecast at Day 25 16:00 is 60 h (3600 min) to D28 04:00; the night at W0 is accepted and Day 25 offers nothing more of the passage',
       A['fc'] == {'arrival': M(28, 240), 'remaining_minutes': 3600} and A['night'] == ['applied', None] and A['after'] == [25, []], [A['fc'], A['night'], A['after']])
    w = i['Aw']
    ck('1b WAIT: WAIT_2 before WAIT_1 is refused; each wait is +20 min at H0 with that time’s fact observed; a repeated WAIT_1 is ALREADY_APPLIED (a reload never waits twice); at the 17:00 cut-off PROCEED and HOLD, no third wait',
       w['w'] == [['refused', 'NOT_AVAILABLE'], ['applied', None], ['PROCEED', 'WAIT_2'], ['no_change', 'ALREADY_APPLIED'], ['applied', None], ['PROCEED', 'HOLD'], M(24, 1020)], w['w'])
    ck('1b WAIT then PROCEED: X0 at 17:40, 40 minutes behind the baseline; three observations at 16:20, 16:40, 17:00',
       w['exit'] == M(24, 1060) and w['delay'] == 40 and w['ev'] == [[f'EV_SS_GULL_A_NORMAL_24_{m}', M(24, m)] for m in (980, 1000, 1020)] and w['ids'] == ['d24:gull:arrive', 'd24:gull:wait_1', 'd24:gull:wait_2', 'd24:gull:proceed'], w)
    B = i['B']
    ck('1b SCENARIO: B_TEMPORARY selected before the passage, once; the same name again is ALREADY_APPLIED, another is refused (SCENARIO_FIXED); recorded as SELECTED with its own ledger entry',
       B['sel'] == [['applied', None], ['no_change', 'ALREADY_APPLIED'], ['refused', 'SCENARIO_FIXED']] and B['rs'] == ['B_TEMPORARY', 'SELECTED'] and B['ids'][0] == 'd24:scenario:b_temporary', (B['sel'], B['rs'], B['ids']))
    ck('1b B_TEMPORARY: closed at 16:20 and 16:40 (only waiting; PROCEED and HOLD refused), open at 17:00 with a material change; X0 at 17:40, W0 at 18:25, Cape view',
       B['p'] == [['WAIT_1'], ['refused', 'NOT_AVAILABLE'], ['refused', 'NOT_AVAILABLE'], ['WAIT_2'], ['PROCEED', 'HOLD']]
       and B['ev'] == [['EV_SS_GULL_B_TEMPORARY_24_980', False, False], ['EV_SS_GULL_B_TEMPORARY_24_1000', False, False], ['EV_SS_GULL_B_TEMPORARY_24_1020', True, True]]
       and B['exit'] == M(24, 1060) and B['view'] == [M(24, 1105), True] and B['valid'], B)
    C = i['C']
    ck('1b C_RECOVER: at the cut-off only HOLD (PROCEED refused); HOLD keeps the ship at H0 with the review set for Day 25 07:30; no review on Day 24',
       C['cut'] == [['HOLD'], ['refused', 'NOT_AVAILABLE']] and C['hold'] == [['applied', None], 'HELD', M(25, 450), []] and C['review24'] == ['refused', 'NOT_AVAILABLE'], [C['cut'], C['hold'], C['review24']])
    ck('1b LOCAL RADIO on Day 24: a Day 25 broadcast is not heard (NOT_TODAY); the onboard gazetteer alias is read once; again it is ALREADY_APPLIED (Day 24) / ALREADY_RECEIVED (Day 25)',
       C['radio24'] == [['refused', 'NOT_TODAY'], ['applied', None], ['no_change', 'ALREADY_APPLIED']] and C['alias25'] == ['refused', 'ALREADY_RECEIVED'], [C['radio24'], C['alias25']])
    ck('1b C_RECOVER: the held night is accepted; Day 25 offers the review; 07:10 broadcast heard at H0; review at 07:30 observes the recovered channel (material change); PROCEED or HOLD',
       C['adv'] == ['applied', None] and C['d25'] == [25, ['REVIEW']] and C['r1'] == ['applied', None] and C['rv'] == [['applied', None], M(25, 450), [['EV_SS_GULL_C_RECOVER_NEXT_DAY_25_450', True, True]], ['PROCEED', 'HOLD']], [C['adv'], C['d25'], C['r1'], C['rv']])
    ck('1b C_RECOVER PROCEED: X0 at 08:10 on Day 25 (910 min behind the baseline), forecast X0 + 4980; ONWARD reaches W0 at 08:55 (review 07:30, E0 07:40, X0 08:10, W0 08:55): the Cape is physically in view (capeViewAfterActualW0Day25), but the Day 24 dusk photo opportunity stays closed (no retrospective Day 24 photograph)',
       C['pr'] == [['applied', None], M(25, 490), 910, M(25, 490) + 4980] and C['on'] == [['applied', None], M(25, 535), True, False], [C['pr'], C['on']])
    ck('1b LOCAL RADIO receipts carry their authored time and where the ship was (H0 at 07:10; the 10:40 update after W0); the ledger has one entry each, in order; valid',
       C['rec'] == [{'id': 'E25-ALIAS', 'day': 24, 'at': None, 'node': None, 'source': 'ONBOARD_GAZETTEER'}, {'id': 'E25-LOCAL-01', 'day': 25, 'at': M(25, 430), 'node': 'H0_HOLDING', 'source': 'NORTH_SHORE_WORK_SITE'}, {'id': 'E25-LOCAL-02', 'day': 25, 'at': M(25, 640), 'node': 'W0_CAPE_VIEW', 'source': 'NORTH_SHORE_WORK_SITE'}]
       and C['r2'] == ['applied', None] and C['valid'] and C['ids'] == ['d24:scenario:c_recover_next_day', 'd24:gull:arrive', 'd24:gull:wait_1', 'd24:gull:wait_2', 'd24:gull:hold', 'd24:localradio:e25_alias', 'd25:localradio:e25_local_01', 'd25:gull:review', 'd25:gull:proceed', 'd25:gull:onward', 'd25:localradio:e25_local_02'], (C['rec'], C['ids']))
    ck('1b radio log by time: at 09:00 the 07:10 notice is active and no 10:40 update exists; at 11:00 the update supersedes it; after 17:00 everything is archive only',
       C['at0900'] == {'archived': ['E25-ALIAS', 'E25-LOCAL-01'], 'active': ['E25-LOCAL-01'], 'alias_known': True, 'update_received': False}
       and C['at1100'] == {'archived': ['E25-ALIAS', 'E25-LOCAL-01', 'E25-LOCAL-02'], 'active': ['E25-LOCAL-02'], 'alias_known': True, 'update_received': True}
       and C['at1730']['active'] == [] and len(C['at1730']['archived']) == 3, [C['at0900'], C['at1100'], C['at1730']])
    ck('1b position by time: not at Gull Cut before 16:20 Day 24; H0 at 07:10 Day 25; X0 at 08:10 counts from the transit’s end (E0 at 07:50 is between); W0 by 10:40; forecast at Day 25 16:00 = 4510 min',
       C['pos'] == [None, 'H0_HOLDING', 'E0_ENTRANCE', 'W0_CAPE_VIEW'] and C['fc'] == {'arrival': M(25, 490) + 4980, 'remaining_minutes': 4510}, [C['pos'], C['fc']])
    P = i['P']
    ck('1b C_PERSIST: the Day 25 review offers only HOLD; held through Day 25, next review Day 26 07:30; no Cape view and no photo opportunity (still at H0); no forecast is made up (remaining null)',
       P['r'] == [['HOLD'], ['refused', 'NOT_AVAILABLE'], ['applied', None], 'HELD', M(26, 450), [], False, False] and P['fc'] == {'arrival': None, 'remaining_minutes': None} and P['valid']
       and P['ids'][-2:] == ['d25:gull:review', 'd25:gull:hold'], P)
    ck('1b [12-07] the same held voyage, copied with every key sorted (the SaveGame canonical form), is still valid: the passage is compared by content, not key order', P['validSorted'] is True, P)
    ck('1b refusals: no scenario once the passage started (SCENARIO_FIXED); unknown scenario, action or radio record are UNKNOWN_OPPORTUNITY',
       i['late'] == [['refused', 'SCENARIO_FIXED'], ['refused', 'UNKNOWN_OPPORTUNITY'], ['refused', 'UNKNOWN_OPPORTUNITY'], ['refused', 'UNKNOWN_OPPORTUNITY']], i['late'])
    f = i['forged']
    ck('1b validate: the route record must be the replay of its ledger; a moved clock, a changed forecast, a step without ledger, a step that did not happen, a swapped or unrecorded scenario, a record for another route, a future observation, a receipt without ledger, or no route_state are all refused',
       f['ok'] and not any(v for k, v in f.items() if k != 'ok'), f)
    ck('1b everything above ran on copies; the live state is unchanged; no page errors', i['liveUntouched'] and not errs, errs)
    RUNS = [['A_sam', 'A_NORMAL', [['SAM', 'DECK_TIDY'], ['CLAIRE', 'SHORELINE_VIS'], ['CAPTAIN', '24-O1'], ['MAREK', 'HOLD2']], [['CAPTAIN', 'FRESHWATER_PLAN'], ['SAM', 'COASTAL_RADIO'], ['CLAIRE', '25-O1']], {'confirm': ['NORMAL', 'WIDER_MARGIN']}],
            ['A_capt', 'A_NORMAL', [['CAPTAIN', 'DECK_TIDY'], ['SAM', '24-O1'], ['MAREK', 'HOLD2']], [['CLAIRE', 'FRESHWATER_PLAN'], ['CAPTAIN', 'COASTAL_RADIO']], {'noUpdate': True}],
            ['C_rec', 'C_RECOVER_NEXT_DAY', [['SAM', 'DECK_TIDY'], ['MAREK', 'HOLD2']], [['MAREK', 'FRESHWATER_PLAN'], ['CLAIRE', 'COASTAL_RADIO']], {'confirm': ['NORMAL', 'WIDER_MARGIN']}],
            ['C_per', 'C_PERSIST_NEXT_DAY', [['MAREK', 'HOLD2']], [['SAM', 'FRESHWATER_PLAN'], ['MAREK', 'COASTAL_RADIO']], {'confirm': ['NORMAL']}],
            ['A_claire', 'A_NORMAL', [['CLAIRE', 'DECK_TIDY'], ['MAREK', 'HOLD2']], [['CAPTAIN', 'FRESHWATER_PLAN']], {}],
            ['A_sync', 'A_NORMAL', [['SAM', 'DECK_TIDY'], ['MAREK', 'HOLD2']], [['CLAIRE', '25-O2'], ['CAPTAIN', 'FRESHWATER_PLAN']], {}],
            ['A_marek', 'A_NORMAL', [['MAREK', 'DECK_TIDY']], [['MAREK', 'HOLD2']], {}]]
    W = pg.evaluate(WORK, RUNS)
    a = W['A_sam']
    ck('1c the inner Day 24 board is built once and frozen: the open Core Hold 2, the Deck Core, the Shoreline watch, then operational candidates in priority order up to five (24-O1, 24-O3), four crew free; the planner offers exactly the board',
       a['board24'] == {'frozen': True, 'fixed': ['HOLD2', 'DECK_TIDY', 'SHORELINE_VIS'], 'operational': ['24-O1', '24-O3'], 'free_after_locks': 4, 'target': 5, 'recovery': [], 'sixth': False} and a['work24'] == ['HOLD2', 'DECK_TIDY', 'SHORELINE_VIS', '24-O1', '24-O3'], [a['board24'], a['work24']])
    ck('1c Day 24 settlement in ship-time: Deck by Sam (both stages, 15:30, resolved, OPTIMIZED_REACH, ledger not synced), Shoreline by Claire (POSITION_TIME_FOG_SPLIT), 24-O1 by the Captain (optimal), Hold 2 by Marek at 15:45; a water plan before Day 25 is refused',
       a['dispatch24'] == ['applied', None] and a['settle24'] == ['applied', None] and a['earlyWater'] == ['refused', 'UNKNOWN_OPPORTUNITY']
       and a['res24'] == [['15:30', 'DECK_TIDY', 'SAM', 'RESOLVED'], ['15:30', 'SHORELINE_VIS', 'CLAIRE', 'DONE'], ['15:30', '24-O1', 'CAPTAIN', 'DONE'], ['15:45', 'HOLD2', 'MAREK', 'RESOLVED']]
       and a['deck24'] == [True, {'by': 'SAM', 'deck_access_state': 'OPTIMIZED_REACH', 'equipment_arranged': False, 'ledger_synced': False}] and a['shore'] == ['DONE', 'POSITION_TIME_FOG_SPLIT'] and a['ops24'] == {'24-O1': ['DONE', 'OPTIMAL'], '24-O3': ['OPEN', None]}, a)
    ck('1c entering Day 25: the Shoreline watch closes with its day, the unworked 24-O3 expires; Day 25 board: the Freshwater Core and the radio watch, then 25-O1, 25-O3 and 25-O2 (the deck moved and its record is not synced); nobody locked',
       a['closed24'] == [True, True, 'DONE', {'24-O1': 'DONE', '24-O3': 'EXPIRED'}] and a['board25'] == {'frozen': True, 'fixed': ['FRESHWATER_PLAN', 'COASTAL_RADIO'], 'operational': ['25-O1', '25-O3', '25-O2'], 'free_after_locks': 4, 'target': 5, 'recovery': [], 'sixth': False} and a['lock25'] == 'FREE', [a['closed24'], a['board25']])
    ck('1c Day 25 settlement: 25-O1 by Claire (optimal) at 15:30; water gathered and verified by the Captain at 16:00 against the passage forecast (60 h: NORMAL 200 L, WIDER 260 L, FULL_INTEGRATED); radio by Sam at 16:30 with both broadcasts (local activity + place name reconciled); no Day 26 handoff before the settlement',
       a['res25'] == [['15:30', '25-O1', 'CLAIRE', 'DONE'], ['16:00', 'FRESHWATER_PLAN', 'CAPTAIN', 'OPEN'], ['16:30', 'COASTAL_RADIO', 'SAM', 'DONE']] and a['early26'] == ['refused', 'DAY_NOT_SETTLED']
       and a['water'] == {'state': 'VERIFIED_TWO_PLANS', 'feasible': ['NORMAL', 'WIDER_MARGIN'], 'normal': 200, 'wider': 260, 'detail': 'FULL_INTEGRATED', 'missing': [], 'remaining': 3600, 'stages': ['DONE', 'NOT_DONE']}
       and a['radio'] == ['SAM', ['E25-LOCAL-01', 'E25-LOCAL-02'], ['LOCAL_ACTIVITY_CONTEXT', 'PLACE_NAME_RECONCILED']] and a['ops25'] == {'25-O1': ['DONE', 'OPTIMAL'], '25-O2': ['OPEN', None], '25-O3': ['OPEN', None]}, a)
    ck('1c [review 12-07] a confirmed water plan whose d25:water:confirm transaction is missing from the ledger is refused by validate, and that is the only objection',
       a['waterNoTxn'] == ['FRESHWATER_PLAN: a confirmed plan exactly with its d25:water:confirm transaction'], a['waterNoTxn'])
    ck('1c the player confirms the plan once: NORMAL closes the Freshwater Core with no water debited; a second confirmation is ALREADY_APPLIED',
       a['confirm'] == [['applied', None], ['no_change', 'ALREADY_APPLIED']] and a['waterAfter'] == [True, {'mode': 'NORMAL', 'version': 1, 'batch_deferred': False, 'actual_debit_l': 0}], [a['confirm'], a['waterAfter']])
    ck('1c Day 26 handoff once (a repeat is ALREADY_APPLIED): nothing overdue, no lost prep window, deck resolved with optimized reach (due Day 26), water resolved NORMAL (due Day 27), the ship at W0 with the D28 04:00 forecast; valid; Sam’s 15:45 Hold 2 joint work is untouched',
       a['h26'] == [['applied', None], ['no_change', 'ALREADY_APPLIED']] and a['d26'] == {'overdue_queue': [], 'lost_prep_window': None, 'deck': {'resolved': True, 'remaining': [], 'due_day': 26, 'deck_access_state': 'OPTIMIZED_REACH', 'unsynced_scopes': ['FORE_SCOPE', 'SIDE_SCOPE']},
         'water': {'resolved': True, 'due_day': 27, 'state': 'RESOLVED', 'mode': 'NORMAL', 'missing': [], 'batch': 'PENDING', 'review_required': False}, 'passage': {'node': 'W0_CAPE_VIEW', 'phase': 'AT_VIEW', 'minute': M(24, 1065), 'next_review': None, 'arrival_forecast': M(28, 240), 'delay_minutes': 0}} and a['valid'] == [], [a['d26'], a['valid']])
    a = W['A_capt']
    ck('1c other actors: the Captain on deck closes it STOWED_STANDARD; nobody on the Shoreline watch: NOT_DONE, no record, closed with Day 24 (no B); Sam on 24-O1 is suboptimal; the board does not change with the plan',
       a['deck24'] == [True, {'by': 'CAPTAIN', 'deck_access_state': 'STOWED_STANDARD', 'equipment_arranged': False, 'ledger_synced': False}] and a['shore'] == ['NOT_DONE', None] and a['closed24'][:3] == [True, True, 'NOT_DONE'] and a['ops24']['24-O1'] == ['DONE', 'SUBOPTIMAL'] and a['board24'] == W['A_sam']['board24'], a)
    ck('1c Claire on water: REVISED_BASELINE, the Core is verified the same way (no penalty); the Captain on the radio without the 10:40 update: only the BASIC summary, never REVISED_BASIC; the water left unconfirmed stays open and is handed to Day 26 unresolved (due Day 27)',
       a['water']['detail'] == 'REVISED_BASELINE' and a['water']['state'] == 'VERIFIED_TWO_PLANS' and a['radio'] == ['CAPTAIN', ['E25-LOCAL-01'], ['BASIC']] and a['waterAfter'] == [False, None]
       and a['d26']['water'] == {'resolved': False, 'due_day': 27, 'state': 'VERIFIED_TWO_PLANS', 'mode': None, 'missing': [], 'batch': 'PENDING', 'review_required': False} and a['valid'] == [], a)
    a = W['C_rec']
    ck('1c C_RECOVER: the forecast from the 08:10 Day 25 crossing leaves 4510 min at 16:00: only the wider margin is feasible (63.5 / 123.5 L, Marek: TECHNICAL_GAUGE); NORMAL is refused (NOT_FEASIBLE), WIDER_MARGIN then confirms and defers the cleaning batch; Claire’s radio audit has both broadcasts',
       a['water'] == {'state': 'VERIFIED_SINGLE_PLAN', 'feasible': ['WIDER_MARGIN'], 'normal': 63.5, 'wider': 123.5, 'detail': 'TECHNICAL_GAUGE', 'missing': [], 'remaining': 4510, 'stages': ['DONE', 'NOT_DONE']}
       and a['confirm'] == [['refused', 'NOT_FEASIBLE'], ['applied', None]] and a['waterAfter'] == [True, {'mode': 'WIDER_MARGIN', 'version': 1, 'batch_deferred': True, 'actual_debit_l': 0}] and a['d26']['water']['batch'] == 'DEFERRED_PENDING'
       and a['radio'] == ['CLAIRE', ['E25-LOCAL-01', 'E25-LOCAL-02'], ['SOURCE_VALIDITY_AUDITED', 'EXPIRED_FILTERED']] and a['valid'] == [], a)
    a = W['C_per']
    ck('1c C_PERSIST: still held, so no forecast: Sam’s water work leaves verification incomplete (ASSIGNED_DATA_INSUFFICIENT, missing FORECAST, no stage done, nothing guessed); no plan can be confirmed (NO_FEASIBLE_PLAN); Marek’s radio summary is operational only; Day 26 inherits H0 with the next review',
       a['water'] == {'state': 'ASSIGNED_DATA_INSUFFICIENT', 'feasible': [], 'normal': None, 'wider': None, 'detail': 'USAGE_SPLIT', 'missing': ['FORECAST'], 'remaining': None, 'stages': ['NOT_DONE', 'NOT_DONE']}
       and a['confirm'] == [['refused', 'NO_FEASIBLE_PLAN']] and a['radio'] == ['MAREK', ['E25-LOCAL-01', 'E25-LOCAL-02'], ['OPERATIONAL_ONLY']]
       and a['d26']['passage'] == {'node': 'H0_HOLDING', 'phase': 'HELD', 'minute': M(25, 450), 'next_review': M(26, 450), 'arrival_forecast': None, 'delay_minutes': None} and a['d26']['water']['missing'] == ['FORECAST']
       and a['d26']['deck'] == {'resolved': False, 'remaining': ['FORE_SCOPE', 'SIDE_SCOPE'], 'due_day': 26, 'deck_access_state': None, 'unsynced_scopes': []} and a['valid'] == [], a)
    a = W['A_claire']
    ck('1c [12-07] Claire stows the deck: standard stowing, and the formal ledger is synced for the scope she completed; so Day 25 offers no 25-O2 (nothing to reconcile), only the candidates that are really eligible (two: the board is not filled up)',
       a['deck24'] == [True, {'by': 'CLAIRE', 'deck_access_state': 'STOWED_STANDARD', 'equipment_arranged': False, 'ledger_synced': True}]
       and a['stow'] == {k: {'by': 'CLAIRE', 'day': 24, 'access': 'STOWED_STANDARD', 'equipment_arranged': False, 'ledger_synced': True, 'synced_by': 'CLAIRE'} for k in ('FORE_SCOPE', 'SIDE_SCOPE')}
       and a['board25']['operational'] == ['25-O1', '25-O3'] and a['d26']['deck']['unsynced_scopes'] == [] and a['valid'] == [], [a['deck24'], a['stow'], a['board25']])
    a = W['A_sync']
    ck('1c [12-07] Sam’s optimized stowing leaves both scopes unreconciled: 25-O2 is on the Day 25 board with exactly that scope; Claire’s sync marks those two scopes synced (by her) and the deck record synced; nothing else changes; Day 26 inherits no unsynced scope',
       a['o2'] == [['FORE_SCOPE', 'SIDE_SCOPE'], {'scope': 'SCOPE_SUPPLY_LEDGER_25', 'by': 'CLAIRE', 'tier': 'OPTIMAL', 'synced_scope_ids': ['FORE_SCOPE', 'SIDE_SCOPE'], 'ledger_synced': True}]
       and a['deck25'] == {'by': 'SAM', 'deck_access_state': 'OPTIMIZED_REACH', 'equipment_arranged': False, 'ledger_synced': True} and all(v['synced_by'] == 'CLAIRE' and v['by'] == 'SAM' for v in a['stow'].values())
       and a['d26']['deck']['unsynced_scopes'] == [] and a['valid'] == [], [a['o2'], a['deck25'], a['stow']])
    a = W['A_marek']
    ck('1c [12-07] Marek stows the deck: optimized access and the equipment arranged, ledger not synced; Day 25 (Hold 2 locked to him) offers 25-O2 only if it fits among five: here 25-O1 and 25-O3 come first in priority, so 25-O2 is eligible but not on the board',
       a['deck24'] == [True, {'by': 'MAREK', 'deck_access_state': 'OPTIMIZED_REACH', 'equipment_arranged': True, 'ledger_synced': False}] and a['lock25'] == 'LOCKED_SINGLE'
       and a['board25'] == {'frozen': True, 'fixed': ['HOLD2', 'FRESHWATER_PLAN', 'COASTAL_RADIO'], 'recovery': [], 'operational': ['25-O1', '25-O3'], 'free_after_locks': 3, 'target': 5, 'sixth': False} and a['valid'] == [], [a['deck24'], a['board25']])
    f = W['forged']
    ck('1c validate refuses: an operational task that is not on its frozen board, a Shoreline watch done without its record, the Freshwater Core before Day 25, a route Daily Task on another route, a Day 26 handoff without its transaction, a stow record for a scope nobody stowed',
       f['ok'] and not any(v for k, v in f.items() if k != 'ok'), f)
    ck('1c everything above ran on copies; the live state is unchanged; no page errors', W['liveUntouched'] and not errs, errs)
    wt = pg.evaluate(WATER)
    ck('1b WATER: 800 L, 60 h, batch pending and deferrable: NORMAL 200 L, WIDER 260 L, two plans (reference_engine.plans)', wt['two'] == {'state': 'VERIFIED_TWO_PLANS', 'feasible': ['NORMAL', 'WIDER_MARGIN'], 'normal': 200, 'wider': 260}, wt['two'])
    ck('1b WATER: 70 h → only the wider margin (110 / 170 L); 76:40 h → none (50 / 110 L); exactly 120 L is enough (>=); the C_RECOVER forecast 4510 min → only the wider margin (63.5 / 123.5 L)',
       wt['wider'] == {'state': 'VERIFIED_SINGLE_PLAN', 'feasible': ['WIDER_MARGIN'], 'normal': 110, 'wider': 170} and wt['none'] == {'state': 'VERIFIED_NO_FEASIBLE_PLAN', 'feasible': [], 'normal': 50, 'wider': 110}
       and wt['edge']['feasible'] == ['NORMAL', 'WIDER_MARGIN'] and wt['edge']['normal'] == 120 and wt['recover'] == {'state': 'VERIFIED_SINGLE_PLAN', 'feasible': ['WIDER_MARGIN'], 'normal': 63.5, 'wider': 123.5}, wt)
    ck('1b WATER: no wider option without a pending, deferrable batch inside the horizon (normal then has no batch only when it is not pending / outside); unassigned, unverified and no forecast are not guessed',
       wt['noBatch'] == {'state': 'VERIFIED_SINGLE_PLAN', 'feasible': ['NORMAL'], 'normal': 260, 'wider': None} and wt['notDeferrable'] == {'state': 'VERIFIED_SINGLE_PLAN', 'feasible': ['NORMAL'], 'normal': 200, 'wider': None}
       and wt['outside'] == wt['noBatch'] and wt['unassigned']['state'] == 'UNASSIGNED' and wt['unverified']['state'] == 'ASSIGNED_DATA_INSUFFICIENT' and wt['noForecast']['state'] == 'ASSIGNED_DATA_INSUFFICIENT', wt)
    ck('1b WATER review flags: +6 h, a 50 L same-time shortfall, below 120 L, a material change or a lost forecast; one minute / one litre less does not trigger',
       wt['flags'] == [['ETA_LATER_6H', 'SAME_TIME_SHORTFALL_50L', 'BELOW_TARGET'], [], ['MATERIAL_CHANGE'], ['MATERIAL_CHANGE']], wt['flags'])
    cx.close()

    # 1c · a Day 23 that left both technical Cores open (plan C: Marek never dispatched)
    cx, pg, errs = play(br, 'C', 'SHERRARD_SOUND')
    W = pg.evaluate(WORK, [['dual', 'A_NORMAL', [['MAREK', '24-O1'], ['SAM', 'DECK_TIDY'], ['CLAIRE', 'SHORELINE_VIS']], [['MAREK', 'HOLD2'], ['CAPTAIN', 'FRESHWATER_PLAN'], ['CLAIRE', 'COASTAL_RADIO'], ['SAM', '25-O4']], {}],
                               ['dual_bad', 'A_NORMAL', [['SAM', 'DECK_TIDY']], [['CAPTAIN', 'FRESHWATER_PLAN']], {}]])
    a = W['dual']
    ck('1c both technical Cores open: the Day 24 board fixes Hold 2, the sea-chest, Deck and Shoreline and adds one candidate (24-O1)',
       a['board24'] == {'frozen': True, 'fixed': ['HOLD2', 'SEA_CHEST', 'DECK_TIDY', 'SHORELINE_VIS'], 'operational': ['24-O1'], 'free_after_locks': 4, 'target': 5, 'recovery': [], 'sixth': False}, a['board24'])
    ck('1c Day 25 with both still open: LOCKED_DUAL_CHOOSE, three crew free; board Hold 2, sea-chest, Freshwater, radio and one candidate (25-O1, ahead of 25-O4 in priority)',
       a['lock25'] == 'LOCKED_DUAL_CHOOSE' and a['board25'] == {'frozen': True, 'fixed': ['HOLD2', 'SEA_CHEST', 'FRESHWATER_PLAN', 'COASTAL_RADIO'], 'operational': ['25-O1'], 'free_after_locks': 3, 'target': 5, 'recovery': [], 'sixth': False}, [a['lock25'], a['board25']])
    ck('1c a plan naming 25-O4, which is not on the frozen board, is refused as a whole; a plan without Marek on one of the two due Cores is refused (MANDATORY_CHOICE_REQUIRED)',
       a['dispatch25'][0] == 'refused' and W['dual_bad']['dispatch25'] == ['refused', 'ILLEGAL_PLAN'], [a['dispatch25'], W['dual_bad']['dispatch25']])
    W = pg.evaluate(WORK, [['dual', 'A_NORMAL', [['MAREK', '24-O1'], ['SAM', 'DECK_TIDY'], ['CLAIRE', 'SHORELINE_VIS']], [['MAREK', 'HOLD2'], ['CAPTAIN', 'FRESHWATER_PLAN'], ['CLAIRE', 'COASTAL_RADIO'], ['SAM', '25-O1']], {'confirm': ['WIDER_MARGIN']}]])
    a = W['dual']
    ck('1c Marek chooses Hold 2 and resolves it; the sea-chest stays open and overdue: Day 26 inherits it in the overdue queue and, once, SS_D26_LOST_PREP_WINDOW (60 min, prep outstanding, no delay applied, no B)',
       a['settle25'] == ['applied', None] and a['d26']['overdue_queue'] == ['SEA_CHEST'] and a['d26']['lost_prep_window'] == {'id': 'SS_D26_LOST_PREP_WINDOW', 'deferred_core': 'SEA_CHEST', 'chosen_core': 'HOLD2', 'lost_window_minutes': 60, 'receiving_prep_outstanding': True, 'actual_delay_applied': False}
       and a['h26'] == [['applied', None], ['no_change', 'ALREADY_APPLIED']] and a['valid'] == [], a['d26'])
    ck('1c no page errors, live state unchanged', W['liveUntouched'] and not errs, errs)
    sx = pg.evaluate(SIXTH)
    ck('1c SIXTH CANDIDATE (contract §3.1 step 5, TEST fixture): with a TEST_ONLY Incident only Marek can carry, three tasks compete for Marek (Hold 2, sea-chest, the Recovery) and the other three crew have two valid tasks: the board takes a 6th, eligible, candidate (25-O1); the Recovery is listed, not dispatched',
       sx['with'] == {'frozen': True, 'fixed': ['HOLD2', 'SEA_CHEST', 'FRESHWATER_PLAN', 'COASTAL_RADIO'], 'recovery': ['T-SIXTH'], 'operational': ['25-O1'], 'free_after_locks': 3, 'target': 5, 'sixth': True}, sx)
    ck('1c SIXTH CANDIDATE: the same voyage without the Incident has five (no 6th: Marek has two tasks, the others three); production has no Incident, so no production board reaches six; no filler is ever made',
       sx['without'] == {'frozen': True, 'fixed': ['HOLD2', 'SEA_CHEST', 'FRESHWATER_PLAN', 'COASTAL_RADIO'], 'recovery': [], 'operational': ['25-O1'], 'free_after_locks': 3, 'target': 5, 'sixth': False}
       and sx['noCand'] == {'frozen': True, 'fixed': ['HOLD2', 'SEA_CHEST', 'FRESHWATER_PLAN', 'COASTAL_RADIO'], 'recovery': ['T-SIXTH'], 'operational': [], 'free_after_locks': 3, 'target': 5, 'sixth': False} and sx['prodDefs'] == {}, sx)

    cx, pg, errs = play(br, 'A', 'OUTER_PELAGIC')
    q = pg.evaluate(OUTER_OPS)
    oi = pg.evaluate(OUTER_INNER)
    ow = pg.evaluate(OUTER_WORK)
    ck('1c Outer Pelagic gets none of the inner work: no Deck or Freshwater Core, no Shoreline watch, no board; a water plan or Day 26 handoff is refused (UNKNOWN_OPPORTUNITY on Day 24); a Deck Core injected into it is refused by validate; no obligations',
       ow == {'cores': ['HOLD2', 'SEA_CHEST'], 'daily': ['MF_RADIO', 'WX_LOG'], 'board': False, 'water': ['refused', 'UNKNOWN_OPPORTUNITY'], 'd26': ['refused', 'UNKNOWN_OPPORTUNITY'], 'deckValid': False, 'obligations': None}, ow)
    ck('1b Outer Pelagic has no route record and no passage: every Sherrard Sound transaction is OTHER_ROUTE, nothing is written, its night needs no passage',
       oi == {'rs': {}, 'opts': [], 'refused': [['refused', 'OTHER_ROUTE']] * 3, 'same': '{}', 'adv': ['applied', None]}, oi)
    ck('1a Outer Pelagic is unchanged: Day 24 opens O24-ETA and D24-SWELL, Schema 6, valid; a Schema 5 copy migrates without losing either',
       q['version'] == 6 and q['route'] == 'OUTER_PELAGIC' and q['ops'] == ['D24-SWELL', 'O24-ETA'] and q['valid'] and q['stripped'] == [True, ['D24-SWELL', 'O24-ETA']] and not errs, (q, errs))
    cx.close()
    br.close()
print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
