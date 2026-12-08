import pathlib, json
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
exec(open(HERE / '_helpers.py').read())
R = []
# Phase 3B: the Incident & Recovery contract and its PURE transitions (VoyageCampaign.registerIncident, recoveryEligibility,
# recoveryPersonnel, applyRecovery). One Day 23 is played on the real board (plan A, Marek reassigned: an ordinary
# reassignment with the sea-chest left unfinished), a route is committed and Day 24 entered by the existing button. Every
# operation below then runs on COPIES of that real Day 24 state.
#
# SYNTHETIC FIXTURES. No Incident is approved for the game yet (the production registry is empty). The story ids used here
# all start with TEST_ONLY_ and exist only in this file; they are passed to the operations as an explicit definitions
# argument and are never added to the game. Later days (25, 26, 27) are SIMULATED by `adv` below: the game has no
# Day 24 -> Day 25 handoff. "Bonus" and other morale changes are likewise simulated by setting the value on a copy.

def play(br):
    cx = br.new_context(viewport={'width': 1440, 'height': 900}); pg = cx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.add_init_script("try { localStorage.setItem('voyage.d23.world', JSON.stringify({ mode: 'fixed', seed: '12345', hold2: 'LATENT_SLACK' })); } catch (e) {}")
    pg.goto(URL + '?start=d23_brief#en'); pg.wait_for_timeout(400); pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); pg.click('#start button')
    until(pg, lambda s: s['scene'] == 'd23_bridge' and not s['busy'] and s['hs'] and not s['dlg'])
    pg.click('.hs[data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500)
    for c, tk in PLANS['A']:
        pg.click(f'.cb-crew[data-crew="{c}"]'); pg.wait_for_timeout(60); pg.click(f'.cb-slot[data-task="{tk}"].can-drop:not(.is-filled) >> nth=0'); pg.wait_for_timeout(60)
    pg.click('[data-act="run"]'); pg.wait_for_timeout(200)
    if st(pg)['sheet']: pg.click('#cb-confirm [data-go]'); pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'report_mid'); pg.wait_for_timeout(700)
    pg.click('[data-act="continue"]'); pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'revise'); pg.wait_for_timeout(500)
    pg.click('.cb-crew[data-crew="MAREK"]'); pg.wait_for_timeout(120); pg.click('.cb-slot[data-task="HOLD2"].can-drop >> nth=0'); pg.wait_for_timeout(200); pg.click('[data-act="confirm"]'); pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'report_end'); pg.wait_for_timeout(700)
    pg.click('#cb [data-act="continue"]'); pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'route', 1500); pg.wait_for_timeout(900)
    pg.click('button[data-route="OUTER_PELAGIC"]'); pg.wait_for_timeout(200); pg.click('[data-act="route_commit"]'); pg.wait_for_timeout(300); pg.click('#cb-confirm [data-go]')
    pg.wait_for_timeout(500); until(pg, lambda s: pg.evaluate("VoyageDays.S.d23.ended === true"), 2000); pg.wait_for_timeout(900)
    if pg.evaluate("!document.getElementById('cb-recap').hidden"): pg.click('#cb-recap [data-close], #cb-recap .cb-btn.primary'); pg.wait_for_timeout(300)
    pg.click('#title [data-d24]'); pg.wait_for_timeout(600)
    until(pg, lambda s: pg.evaluate("VoyageCampaign.isActive()"), 400); pg.wait_for_timeout(400)
    return cx, pg, errs

JS = r"""(() => {
  const K = VoyageCampaign, M = VoyageMorale, J = JSON.stringify, C = o => JSON.parse(JSON.stringify(o)), o = {};
  const B = { min: M.config.min, max: M.config.max };
  // SYNTHETIC, test-only story events. Not game content.
  const DEFS = { TEST_ONLY_SAM_SNAPS: { actor: 'SAM', counterpart: 'MAREK', delta: -1 }, TEST_ONLY_SAM_AGAIN: { actor: 'SAM', counterpart: 'CLAIRE', delta: -1 },
    TEST_ONLY_CLAIRE_ALONE: { actor: 'CLAIRE', counterpart: null, delta: -2 }, TEST_ONLY_MAREK_BIG: { actor: 'MAREK', counterpart: null, delta: -3 },
    TEST_ONLY_NOBODY: { actor: 'NOBODY', counterpart: null, delta: -1 }, TEST_ONLY_POSITIVE: { actor: 'SAM', counterpart: null, delta: 1 }, TEST_ONLY_ZERO: { actor: 'SAM', counterpart: null, delta: 0 },
    D23_MAREK_INTERRUPTED: { actor: 'MAREK', counterpart: null, delta: -1 }, D23_MAREK_EXTRA_WORK: { actor: 'MAREK', counterpart: null, delta: -1 } };
  const ctx = { bounds: B, definitions: DEFS };
  const occ = (id, storyId, actor, counterpart, day, x) => Object.assign({ id, storyId, actor, counterpart, day, confirmed: true }, x || {});
  const done = (incidentId, actor, day, performedBy, x) => Object.assign({ incidentId, actor, day, confirmed: true, performedBy, usedPrimaryAssignment: true }, x || {});
  // SIMULATED later day: the same state with the calendar moved on and an empty day opened for everyone. Not a game handoff.
  const adv = (st, to) => { const s = C(st); s.transition = Object.assign({}, s.transition, { from_day: to - 1, to_day: to }); s.voyage.day = to;
    Object.values(s.crew).forEach(c => { c.days[String(to)] = C(c.days['24']); }); return s; };
  const setMorale = (st, v) => { const s = C(st); s.shared.morale.value = v; return s; };          // SIMULATED other morale change (a Bonus, a later event)
  const slim = (r, input) => ({ ok: r.ok, changed: r.changed, reason: r.reason, errors: r.errors, restored: r.restored, morale: r.morale, incident: r.incident,
    inc: r.state && r.state.shared.incidents, val: r.state && r.state.shared.morale.value, events: r.state && r.state.shared.morale.events_applied,
    valid: r.state ? K.validate(r.state, { bounds: B }).ok : null, same: input ? J(r.state) === J(input) : null });
  const rest = st => { const s = C(st); s.shared.incidents = []; s.shared.morale.value = null; return J(s); };   // everything except the two things an operation may change

  const live = () => J([Voyage.persistent, VoyageMorale.value, VoyageMorale.events, Voyage.log.events.length, Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k).length]),
    document.getElementById('hud-morale').innerText, K.handoffStatus(), K.playerView(), VoyageDays.S.d23, Voyage.state.flags]);
  const base = K.active(), frozen = J(base), liveBefore = live();
  o.base = { day: base.voyage.day, val: base.shared.morale.value, events: base.shared.morale.events_applied, inc: base.shared.incidents, valid: K.validate(base, { bounds: B }), validPlain: K.validate(base).ok,
    marek: base.crew.MAREK.days['23'], sea: base.cores.SEA_CHEST.remaining, seaResolved: base.cores.SEA_CHEST.resolved, reassign: base.shared.reassignment.used, bounds: B, registry: K.INCIDENT_DEFS, version: K.VERSION };

  // 1 · a valid confirmed Incident
  const o1 = occ('T-INC-1', 'TEST_ONLY_SAM_SNAPS', 'SAM', 'MAREK', 24);
  const r1 = K.registerIncident(base, o1, ctx); o.r1 = slim(r1, base); o.r1rest = rest(r1.state) === rest(base); const s1 = r1.state;
  // 2 · duplicates
  o.dup = slim(K.registerIncident(s1, o1, ctx), s1);
  o.dup3 = (() => { let s = s1; for (let i = 0; i < 3; i++) s = K.registerIncident(s, C(o1), ctx).state; return [s.shared.morale.value, s.shared.incidents.length]; })();
  o.idConflict = slim(K.registerIncident(s1, occ('T-INC-1', 'TEST_ONLY_CLAIRE_ALONE', 'CLAIRE', null, 24), ctx), s1);
  o.sameStory = slim(K.registerIncident(s1, occ('T-INC-1b', 'TEST_ONLY_SAM_SNAPS', 'SAM', 'MAREK', 24), ctx), s1);
  // 3 · one new Incident per game day
  o.daily = slim(K.registerIncident(s1, occ('T-INC-2', 'TEST_ONLY_CLAIRE_ALONE', 'CLAIRE', null, 24), ctx), s1);
  // 4 · the actor already has a Pending Incident (SIMULATED Day 25)
  const s25 = adv(s1, 25); o.s25valid = K.validate(s25, { bounds: B });
  o.actorPending = slim(K.registerIncident(s25, occ('T-INC-3', 'TEST_ONLY_SAM_AGAIN', 'SAM', 'CLAIRE', 25), ctx), s25);
  // 5 · a different actor on a later day
  const r5 = K.registerIncident(s25, occ('T-INC-2', 'TEST_ONLY_CLAIRE_ALONE', 'CLAIRE', null, 25), ctx); o.r5 = slim(r5, s25); const s25two = r5.state;
  // 6 · things that are not Incidents
  o.notApproved = ['REASSIGNMENT', 'LATE_ASSIGNMENT', 'CORE_UNFINISHED', 'SEA_CHEST_INTERRUPTED', 'UNRESOLVED', 'STRAINED', 'TASK_DELAYED', 'PROFESSIONAL_DISAGREEMENT', 'D23_MAREK_INTERRUPTED', 'D23_MAREK_EXTRA_WORK', 'toString', '__proto__']
    .map(id => { const r = K.registerIncident(base, occ('T-X', id, 'MAREK', null, 24), ctx); return [id, r.ok, r.reason, J(r.state) === frozen]; });
  o.defaultRegistry = slim(K.registerIncident(base, o1, { bounds: B }), base);                       // production registry (empty): even the fixture is refused
  o.unconfirmed = [undefined, false, 'yes', 1].map(v => K.registerIncident(base, occ('T-U', 'TEST_ONLY_SAM_SNAPS', 'SAM', 'MAREK', 24, { confirmed: v }), ctx)).map(r => [r.ok, r.reason, J(r.state) === frozen]);
  o.badReg = { noBounds: K.registerIncident(base, o1, { definitions: DEFS }).reason, badBounds: K.registerIncident(base, o1, { bounds: { min: 5, max: 1 }, definitions: DEFS }).reason, noCtx: K.registerIncident(base, o1).reason,
    noState: K.registerIncident(null, o1, ctx).reason, notState: K.registerIncident({ a: 1 }, o1, ctx).reason, noOcc: K.registerIncident(base, null, ctx).reason, noId: K.registerIncident(base, occ('', 'TEST_ONLY_SAM_SNAPS', 'SAM', 'MAREK', 24), ctx).reason,
    wrongActor: K.registerIncident(base, occ('T-A', 'TEST_ONLY_SAM_SNAPS', 'CLAIRE', 'MAREK', 24), ctx).reason, unknownActor: K.registerIncident(base, occ('T-A', 'TEST_ONLY_NOBODY', 'NOBODY', null, 24), ctx).reason,
    wrongCounterpart: K.registerIncident(base, occ('T-A', 'TEST_ONLY_SAM_SNAPS', 'SAM', 'CLAIRE', 24), ctx).reason, missingCounterpart: K.registerIncident(base, occ('T-A', 'TEST_ONLY_SAM_SNAPS', 'SAM', null, 24), ctx).reason,
    selfCounterpart: K.registerIncident(base, occ('T-A', 'TEST_ONLY_SELF', 'SAM', 'SAM', 24), { bounds: B, definitions: { TEST_ONLY_SELF: { actor: 'SAM', counterpart: 'SAM', delta: -1 } } }).reason,
    yesterday: K.registerIncident(base, occ('T-A', 'TEST_ONLY_SAM_SNAPS', 'SAM', 'MAREK', 23), ctx).reason, tomorrow: K.registerIncident(base, occ('T-A', 'TEST_ONLY_SAM_SNAPS', 'SAM', 'MAREK', 25), ctx).reason,
    noDay: K.registerIncident(base, occ('T-A', 'TEST_ONLY_SAM_SNAPS', 'SAM', 'MAREK', '24'), ctx).reason, positive: K.registerIncident(base, occ('T-A', 'TEST_ONLY_POSITIVE', 'SAM', null, 24), ctx).reason,
    zero: K.registerIncident(base, occ('T-A', 'TEST_ONLY_ZERO', 'SAM', null, 24), ctx).reason, moraleUnknown: K.registerIncident(setMorale(base, null), o1, ctx).reason, moraleOut: K.registerIncident(setMorale(base, 11), o1, ctx).reason };

  // 7 · same-day Recovery   8 · next-day eligibility   9 · skipping   10 · eligible is not completed
  const comp = done('T-INC-1', 'SAM', 25, 'SAM');
  o.sameDay = slim(K.applyRecovery(s1, done('T-INC-1', 'SAM', 24, 'SAM'), ctx), s1); o.elig24 = K.recoveryEligibility(s1);
  o.elig25 = K.recoveryEligibility(s25); o.elig25one = K.recoveryEligibility(s25, 'T-INC-1'); o.eligNone = [K.recoveryEligibility(base), K.recoveryEligibility(s25, 'NOPE'), K.recoveryEligibility(null)];
  const s27 = adv(adv(s25, 26), 27); o.skip = { valid: K.validate(s27, { bounds: B }).ok, inc: s27.shared.incidents, val: s27.shared.morale.value, elig: K.recoveryEligibility(s27), sameRecords: J(s27.shared) === J(s1.shared) };
  const before10 = J(s25);
  const ctxFree = { day: 25, crew: { SAM: { primary_used: false, mandatory_work: false }, MAREK: { primary_used: true, mandatory_work: false } } };
  o.pers = { none: K.recoveryPersonnel(s25, 'T-INC-1'), free: K.recoveryPersonnel(s25, 'T-INC-1', ctxFree),
    samBusy: K.recoveryPersonnel(s25, 'T-INC-1', { day: 25, crew: { SAM: { primary_used: true, mandatory_work: false }, MAREK: { primary_used: false, mandatory_work: false } } }),
    bothBusy: K.recoveryPersonnel(s25, 'T-INC-1', { day: 25, crew: { SAM: { primary_used: true, mandatory_work: false }, MAREK: { primary_used: false, mandatory_work: true } } }),
    partial: K.recoveryPersonnel(s25, 'T-INC-1', { day: 25, crew: { SAM: { primary_used: true, mandatory_work: false } } }), empty: K.recoveryPersonnel(s25, 'T-INC-1', { day: 25, crew: {} }),
    otherDay: K.recoveryPersonnel(s25, 'T-INC-1', Object.assign({}, ctxFree, { day: 24 })), sameDay: K.recoveryPersonnel(s1, 'T-INC-1', Object.assign({}, ctxFree, { day: 24 })), unknown: K.recoveryPersonnel(s25, 'NOPE', ctxFree), noId: K.recoveryPersonnel(s25, undefined, ctxFree) };
  o.readsChangeNothing = J(s25) === before10 && s25.shared.incidents[0].status === 'PENDING';
  o.unconfirmedRec = [done('T-INC-1', 'SAM', 25, 'SAM', { confirmed: false }), done('T-INC-1', 'SAM', 25, 'SAM', { confirmed: undefined }), done('T-INC-1', 'SAM', 25, 'SAM', { usedPrimaryAssignment: false }), done('T-INC-1', 'SAM', 25, 'SAM', { usedPrimaryAssignment: undefined }),
    { incidentId: 'T-INC-1', opened: true }, { incidentId: 'T-INC-1', viewed: true, eligible: true }].map(c => slim(K.applyRecovery(s25, c, ctx), s25));
  // 11 · confirmed Recovery   12 · duplicate Recovery
  const r11 = K.applyRecovery(s25, comp, ctx); o.r11 = slim(r11, s25); o.r11rest = rest(r11.state) === rest(s25); const sRec = r11.state;
  o.byCounterpart = slim(K.applyRecovery(s25, done('T-INC-1', 'SAM', 25, 'MAREK'), ctx), s25);
  o.again = slim(K.applyRecovery(sRec, comp, ctx), sRec); o.againLater = slim(K.applyRecovery(adv(sRec, 26), done('T-INC-1', 'SAM', 26, 'SAM'), ctx));
  o.reRegister = [slim(K.registerIncident(sRec, o1, ctx), sRec), slim(K.registerIncident(sRec, occ('T-INC-9', 'TEST_ONLY_SAM_SNAPS', 'SAM', 'MAREK', 25), ctx), sRec)];
  o.eligAfter = K.recoveryEligibility(sRec); o.persAfter = K.recoveryPersonnel(sRec, 'T-INC-1', ctxFree);
  o.badRec = { unknown: K.applyRecovery(s25, done('NOPE', 'SAM', 25, 'SAM'), ctx).reason, noId: K.applyRecovery(s25, { confirmed: true }, ctx).reason, none: K.applyRecovery(s25, null, ctx).reason,
    wrongActor: K.applyRecovery(s25, done('T-INC-1', 'MAREK', 25, 'MAREK'), ctx).reason, outsider: K.applyRecovery(s25, done('T-INC-1', 'SAM', 25, 'CLAIRE'), ctx).reason, captain: K.applyRecovery(s25, done('T-INC-1', 'SAM', 25, 'CAPTAIN'), ctx).reason,
    nobody: K.applyRecovery(s25, done('T-INC-1', 'SAM', 25, 'NOBODY'), ctx).reason, noPerformer: K.applyRecovery(s25, done('T-INC-1', 'SAM', 25, undefined), ctx).reason,
    wrongDay: K.applyRecovery(s25, done('T-INC-1', 'SAM', 26, 'SAM'), ctx).reason, pastDay: K.applyRecovery(s25, done('T-INC-1', 'SAM', 24, 'SAM'), ctx).reason, noBounds: K.applyRecovery(s25, comp, {}).reason, noState: K.applyRecovery(null, comp, ctx).reason,
    bonus: ['bonus', 'delta', 'restore', 'amount', 'morale'].map(k => { const r = K.applyRecovery(s25, done('T-INC-1', 'SAM', 25, 'SAM', { [k]: 1 }), ctx); return [r.reason, r.restored, J(r.state) === J(s25)]; }) };
  // 13 · a Bonus does not clear a Pending Incident   14 · Recovery after other morale changes
  const sBonus = setMorale(s25, s25.shared.morale.value + 1);          // SIMULATED +1 Bonus on Day 25
  o.bonus = { valid: K.validate(sBonus, { bounds: B }).ok, inc: sBonus.shared.incidents, elig: K.recoveryEligibility(sBonus), val: sBonus.shared.morale.value, rec: slim(K.applyRecovery(sBonus, comp, ctx)) };
  o.afterDrop = slim(K.applyRecovery(setMorale(s25, 3), comp, ctx)); o.afterRise = slim(K.applyRecovery(setMorale(s25, 8), comp, ctx));
  o.twoOpen = { rec1: slim(K.applyRecovery(s25two, comp, ctx)), rec2: slim(K.applyRecovery(adv(s25two, 26), done('T-INC-2', 'CLAIRE', 26, 'CLAIRE'), ctx)),
    both: (() => { const a = K.applyRecovery(adv(s25two, 26), done('T-INC-2', 'CLAIRE', 26, 'CLAIRE'), ctx).state; return slim(K.applyRecovery(a, done('T-INC-1', 'SAM', 26, 'SAM'), ctx)); })() };
  // 15 · clamping
  const low = K.registerIncident(setMorale(base, B.min), o1, ctx); o.low = slim(low); o.lowRec = slim(K.applyRecovery(adv(low.state, 25), comp, ctx));
  const part = K.registerIncident(setMorale(base, B.min + 1), occ('T-BIG', 'TEST_ONLY_MAREK_BIG', 'MAREK', null, 24), ctx); o.part = slim(part); o.partRec = slim(K.applyRecovery(adv(part.state, 25), done('T-BIG', 'MAREK', 25, 'MAREK'), ctx));
  o.top = slim(K.applyRecovery(setMorale(s25, B.max), comp, ctx)); o.topAgain = slim(K.applyRecovery(K.applyRecovery(setMorale(s25, B.max), comp, ctx).state, comp, ctx));
  o.nearTop = slim(K.applyRecovery(setMorale(adv(s25two, 26), B.max - 1), done('T-INC-2', 'CLAIRE', 26, 'CLAIRE'), ctx));
  // 16 · history across SIMULATED days, through serialization
  const far = adv(adv(K.applyRecovery(adv(s25two, 26), done('T-INC-2', 'CLAIRE', 26, 'CLAIRE'), ctx).state, 27), 28), round = JSON.parse(J(K.serialize(far))), SB = K.serialize(base);
  o.far = { valid: K.validate(far, { bounds: B }), roundValid: K.validate(round, { bounds: B }).ok, inc: round.shared.incidents, val: round.shared.morale.value, elig: K.recoveryEligibility(round), sameAfterRound: J(K.serialize(round)) === J(K.serialize(far)),
    cores: J(round.cores) === J(SB.cores), commitments: J(round.commitments) === J(SB.commitments), reassign: J(round.shared.reassignment) === J(SB.shared.reassignment), d23: J(Object.values(round.crew).map(c => c.days['23'])) === J(Object.values(SB.crew).map(c => c.days['23'])),
    late: slim(K.applyRecovery(round, done('T-INC-1', 'SAM', 28, 'SAM'), ctx)) };
  // 17 · determinism, serialization, defensive copies
  const deep = x => { Object.values(x).forEach(v => { if (v && typeof v === 'object') deep(v); }); return Object.freeze(x); };
  const fz = deep(C(base)), fo = deep(C(o1)), fc = deep({ bounds: Object.assign({}, B), definitions: C(DEFS) });
  let threw = null, rf = null; try { rf = K.registerIncident(fz, fo, fc); K.applyRecovery(deep(adv(rf.state, 25)), deep(C(comp)), fc); K.recoveryEligibility(fz); K.recoveryPersonnel(deep(C(s25)), 'T-INC-1', deep(C(ctxFree))); K.playerViewOf(fz); } catch (x) { threw = String(x); }
  const a = K.registerIncident(base, o1, ctx), b2 = K.registerIncident(C(base), C(o1), { bounds: C(B), definitions: C(DEFS) });
  const m = K.registerIncident(base, o1, ctx); m.state.shared.incidents[0].status = 'RECOVERED'; m.state.shared.morale.value = 99; m.incident.actor = 'X'; m.morale.before = 99;
  const refusal = K.registerIncident(s1, occ('T-INC-2', 'TEST_ONLY_CLAIRE_ALONE', 'CLAIRE', null, 24), ctx); refusal.state.shared.incidents.length = 0;
  o.pure = { threw, frozenOk: !!rf && rf.ok, same: J(a) === J(b2) && J(K.serialize(a.state)) === J(K.serialize(b2.state)), sameRec: J(K.applyRecovery(s25, comp, ctx)) === J(K.applyRecovery(C(s25), C(comp), ctx)),
    inputs: J(base) === frozen && J(o1) === J(occ('T-INC-1', 'TEST_ONLY_SAM_SNAPS', 'SAM', 'MAREK', 24)) && J(DEFS.TEST_ONLY_SAM_SNAPS) === J({ actor: 'SAM', counterpart: 'MAREK', delta: -1 }) && J(B) === J({ min: M.config.min, max: M.config.max }),
    notAliased: a.state !== base && a.state.shared !== base.shared && J(K.registerIncident(base, o1, ctx)) === J(a) && s1.shared.incidents.length === 1 && s1.shared.incidents[0].status === 'PENDING',
    serial: J(K.serialize(s25two)) === J(K.serialize(C(s25two))) && J(Object.keys(K.serialize(s25two).shared.incidents[0])) === J(['actor', 'actualMoraleLoss', 'counterpart', 'day', 'id', 'status', 'storyId']),
    registryCopy: (() => { K.INCIDENT_DEFS.TEST_ONLY_SAM_SNAPS = DEFS.TEST_ONLY_SAM_SNAPS; const r = K.registerIncident(base, o1, { bounds: B }); delete K.INCIDENT_DEFS.TEST_ONLY_SAM_SNAPS; return r.reason; })() };
  // 18 · invalid Incident objects
  const good = s25two.shared.incidents, withInc = (fn, st) => { const s = C(st || s25two); fn(s.shared.incidents, s); return s; };
  const BAD = { not_an_array: s => { s.shared.incidents = {}; }, record_null: i => { i[0] = null; }, record_string: i => { i[0] = 'T-INC-1'; }, missing_status: i => { delete i[0].status; }, missing_loss: i => { delete i[0].actualMoraleLoss; }, missing_counterpart: i => { delete i[0].counterpart; },
    extra_field: i => { i[0].note = 'x'; }, extra_restored: i => { i[0].restored = 1; }, empty_id: i => { i[0].id = ''; }, duplicate_id: i => { i[1].id = i[0].id; }, same_story_twice: i => { i[1].storyId = i[0].storyId; }, retired_story: i => { i[0].storyId = 'D23_MAREK_INTERRUPTED'; },
    bad_status: i => { i[0].status = 'OPEN'; }, lower_status: i => { i[0].status = 'pending'; }, unknown_actor: i => { i[0].actor = 'NOBODY'; }, actor_missing: i => { i[0].actor = null; }, unknown_counterpart: i => { i[0].counterpart = 'NOBODY'; }, counterpart_is_actor: i => { i[0].counterpart = i[0].actor; },
    future_day: i => { i[1].day = 26; }, day_zero: i => { i[0].day = 0; }, day_string: i => { i[0].day = '24'; }, day_fraction: i => { i[0].day = 24.5; }, negative_loss: i => { i[0].actualMoraleLoss = -1; }, loss_string: i => { i[0].actualMoraleLoss = '1'; }, loss_null: i => { i[0].actualMoraleLoss = null; },
    two_on_one_day: i => { i[1].day = i[0].day; }, two_pending_one_actor: i => { i[1].actor = i[0].actor; i[1].counterpart = null; } };
  o.bad = Object.fromEntries(Object.entries(BAD).map(([k, fn]) => { const s = k === 'not_an_array' ? (() => { const x = C(s25two); fn(x); return x; })() : withInc(fn); const v = K.validate(s), vb = K.validate(s, { bounds: B });
    return [k, [v.ok, vb.ok, K.registerIncident(s, occ('T-N', 'TEST_ONLY_MAREK_BIG', 'MAREK', null, 25), ctx).reason, K.applyRecovery(s, comp, ctx).reason, (v.errors[0] || '')]]; }));
  o.badBounds = { lossOverRange: K.validate(withInc(i => { i[0].actualMoraleLoss = B.max - B.min + 1; }), { bounds: B }).ok, lossOverRangeNoBounds: K.validate(withInc(i => { i[0].actualMoraleLoss = B.max - B.min + 1; })).ok,
    valueOver: K.validate(setMorale(s25two, B.max + 1), { bounds: B }).ok, valueUnder: K.validate(setMorale(s25two, B.min - 1), { bounds: B }).ok, badBounds: K.validate(s25two, { bounds: { min: 1 } }).ok };
  o.goodStates = [base, s1, s25, s25two, sRec, far, low.state, K.create({ crew: VoyageDays.DAYS.d23.crew, tasks: VoyageDays.DAYS.d23.tasks, day: 23 }), K.snapshotNow()].map(s => [K.validate(s).ok, K.validate(s, { bounds: B }).ok || s.shared.morale.value == null]);
  o.futureOnEmptyDay = K.validate(withInc(() => {}, Object.assign(C(s25two), { voyage: Object.assign(C(s25two.voyage), { day: null }) }))).ok;
  // Review of 6e52681 · crew references that are only inherited object names, a record that is not PENDING, non-finite numbers
  const PROTO = ['toString', 'constructor', 'hasOwnProperty', 'valueOf', '__proto__'];
  o.proto = PROTO.map(name => { const pd = { bounds: B, definitions: { TEST_ONLY_P: { actor: name, counterpart: null, delta: -1 }, TEST_ONLY_Q: { actor: 'SAM', counterpart: name, delta: -1 } } };
    const ra = K.registerIncident(base, occ('T-P', 'TEST_ONLY_P', name, null, 24), pd), rc = K.registerIncident(base, occ('T-Q', 'TEST_ONLY_Q', 'SAM', name, 24), pd);
    return [name, K.validate(withInc(i => { i[0].actor = name; })).ok, K.validate(withInc(i => { i[0].counterpart = name; })).ok, ra.ok, ra.reason, J(ra.state) === frozen, rc.ok, rc.reason, J(rc.state) === frozen,
      K.applyRecovery(s25, done('T-INC-1', 'SAM', 25, name), ctx).reason, K.recoveryPersonnel(withInc(i => { i[0].counterpart = name; }, s25), 'T-INC-1', ctxFree).candidates.map(c => c.id)]; });
  const odd = withInc(i => { i[0].status = 'OPEN'; }, s25);
  o.notPending = { elig: K.recoveryEligibility(odd)[0], pers: K.recoveryPersonnel(odd, 'T-INC-1', ctxFree), rec: K.applyRecovery(odd, comp, ctx).reason };
  const NUM = { nan: NaN, inf: Infinity, negInf: -Infinity }, live2 = (st, fn) => { const s = C(st); fn(s); return s; };            // set after the JSON copy: JSON would turn these into null
  o.numbers = Object.fromEntries(Object.entries(NUM).map(([k, n]) => [k, {
    boundsMin: [K.registerIncident(base, o1, { bounds: { min: n, max: 10 }, definitions: DEFS }).reason, K.applyRecovery(s25, comp, { bounds: { min: n, max: 10 } }).reason, K.validate(s25, { bounds: { min: n, max: 10 } }).ok],
    boundsMax: [K.registerIncident(base, o1, { bounds: { min: 0, max: n }, definitions: DEFS }).reason, K.applyRecovery(s25, comp, { bounds: { min: 0, max: n } }).reason, K.validate(s25, { bounds: { min: 0, max: n } }).ok],
    delta: K.registerIncident(base, occ('T-N', 'TEST_ONLY_N', 'SAM', null, 24), { bounds: B, definitions: { TEST_ONLY_N: { actor: 'SAM', counterpart: null, delta: n } } }).reason,
    value: (() => { const s = live2(base, x => { x.shared.morale.value = n; }), r = K.registerIncident(s, o1, ctx); return [r.ok, r.reason, K.validate(s, { bounds: B }).ok]; })(),
    loss: (() => { const s = live2(s25, x => { x.shared.incidents[0].actualMoraleLoss = n; }), r = K.applyRecovery(s, comp, ctx); return [r.ok, r.reason, r.restored, K.validate(s).ok, K.validate(s, { bounds: B }).ok]; })(),
    incDay: K.validate(live2(s25, x => { x.shared.incidents[0].day = n; })).ok, occDay: K.registerIncident(base, occ('T-INC-1', 'TEST_ONLY_SAM_SNAPS', 'SAM', 'MAREK', n), ctx).reason, compDay: K.applyRecovery(s25, done('T-INC-1', 'SAM', n, 'SAM'), ctx).reason }]));
  // Recovery can never return more than the recorded loss: every start value, effect size and later morale level
  o.sweep = (() => { let cases = 0, bad = 0; for (let v = B.min; v <= B.max; v++) for (let d = -1; d >= -12; d--) for (let lvl = B.min; lvl <= B.max; lvl++) {
      const r = K.registerIncident(setMorale(base, v), occ('T-S', 'TEST_ONLY_S', 'SAM', null, 24), { bounds: B, definitions: { TEST_ONLY_S: { actor: 'SAM', counterpart: null, delta: d } } }), loss = r.incident.actualMoraleLoss;
      const x = K.applyRecovery(setMorale(adv(r.state, 25), lvl), done('T-S', 'SAM', 25, 'SAM'), ctx), y = K.applyRecovery(x.state, done('T-S', 'SAM', 25, 'SAM'), ctx); cases++;
      if (!r.ok || loss !== v - r.state.shared.morale.value || loss > -d || loss < 0 || !x.ok || x.restored < 0 || x.restored > loss || x.state.shared.morale.value !== lvl + x.restored || x.state.shared.morale.value > B.max || y.ok || y.restored !== 0 || y.state.shared.morale.value !== x.state.shared.morale.value) bad++; }
    return { cases, bad }; })();
  // Integer-only contract: fractional effects, losses, bounds and morale values
  const reg = (st, delta, bounds) => K.registerIncident(st, occ('T-F', 'TEST_ONLY_F', 'SAM', null, 24), { bounds: bounds || B, definitions: { TEST_ONLY_F: { actor: 'SAM', counterpart: null, delta } } });
  o.ints = {
    deltas: [-0.1, -0.5, -1.5, -2.000001, 0.5, 1, 2, '-1', '0', null, undefined, true, NaN, Infinity, -Infinity].map(d => { const r = reg(base, d); return [String(d), r.ok, r.reason, J(r.state) === frozen]; }),
    goodDeltas: [0, -0, -1, -2, -3].map(d => { const r = reg(base, d); return [r.ok, r.state.shared.morale.value, r.incident.actualMoraleLoss]; }),
    losses: [0.5, 1.5, 0.0999, -0.5, 1e-9, '1', null, true].map(v => { const s = withInc(i => { i[0].actualMoraleLoss = v; }, s25), r = K.applyRecovery(s, comp, ctx); return [String(v), K.validate(s).ok, K.validate(s, { bounds: B }).ok, r.ok, r.reason, r.restored, K.recoveryEligibility(s)[0].status]; }),
    goodLosses: [0, 1, 10].map(v => { const s = withInc(i => { i[0].actualMoraleLoss = v; }, s25); return [K.validate(s).ok, K.validate(s, { bounds: B }).ok]; }),
    bounds: [{ min: 0.5, max: 10 }, { min: 0, max: 9.5 }, { min: -0.1, max: 10.1 }, { min: 0, max: 0 }, { min: 5, max: 5 }, { min: 10, max: 0 }, { min: '0', max: '10' }, { min: 0 }, { max: 10 }, {}, [0, 10]]
      .map(b => [J(b), reg(base, -1, b).reason, K.applyRecovery(s25, comp, { bounds: b }).reason, K.validate(s25, { bounds: b }).ok, J(reg(base, -1, b).state) === frozen]),
    goodBounds: [{ min: 0, max: 10 }, { min: 0, max: 6 }, { min: -5, max: 20 }, { min: 5, max: 6 }].map(b => [reg(base, -1, b).ok, K.validate(base, { bounds: b }).ok]),
    values: [5.5, 5.999, 0.1, '6'].map(v => { const s = setMorale(base, v), r = reg(s, -1), s2 = setMorale(s25, v), x = K.applyRecovery(s2, comp, ctx); return [String(v), r.ok, r.reason, x.ok, x.reason, K.validate(s, { bounds: B }).ok]; }),
    // the lower bound still gives a recorded, valid loss of 0
    zeroLoss: (() => { const r = reg(setMorale(base, B.min), -1); return [r.ok, r.incident.actualMoraleLoss, r.state.shared.morale.value, K.validate(r.state).ok, K.validate(r.state, { bounds: B }).ok]; })(),
    // a state whose morale has not been set yet (new state, before any day is read) is still a valid state
    unset: (() => { const n = K.create({ crew: VoyageDays.DAYS.d23.crew, tasks: VoyageDays.DAYS.d23.tasks, day: 23 }), u = setMorale(base, null);
      return [n.shared.morale.value, K.validate(n).ok, K.validate(n, { bounds: B }).ok, K.validate(u).ok, K.validate(u, { bounds: B }).ok, K.registerIncident(u, o1, ctx).reason, K.registerIncident(n, o1, ctx).reason]; })(),
    config: [M.config.min, M.config.max, M.config.start, M.config.bands, Object.values(M.config.events).map(e => e.delta)] };
  // [3C.1] an Incident whose effect is 0: a real Pending record, no morale deduction
  o.zero = (() => { const zc = { bounds: B, definitions: { TEST_ONLY_Z: { actor: 'SAM', counterpart: 'MAREK', delta: 0 }, TEST_ONLY_Z2: { actor: 'CLAIRE', counterpart: null, delta: 0 }, TEST_ONLY_Z3: { actor: 'SAM', counterpart: null, delta: -1 } } };
    const oz = occ('T-Z', 'TEST_ONLY_Z', 'SAM', 'MAREK', 24), r = K.registerIncident(base, oz, zc), z = r.state, z25 = adv(z, 25), zdone = done('T-Z', 'SAM', 25, 'SAM'), rec = K.applyRecovery(z25, zdone, zc), z27 = adv(adv(z25, 26), 27);
    return { reg: slim(r, base), rest: rest(z) === rest(base), dup: slim(K.registerIncident(z, oz, zc), z), dup3: (() => { let s = z; for (let i = 0; i < 3; i++) s = K.registerIncident(s, C(oz), zc).state; return [s.shared.morale.value, s.shared.incidents.length]; })(),
      daily: slim(K.registerIncident(z, occ('T-Z2', 'TEST_ONLY_Z2', 'CLAIRE', null, 24), zc), z), actor: slim(K.registerIncident(z25, occ('T-Z3', 'TEST_ONLY_Z3', 'SAM', null, 25), zc), z25), sameStory: slim(K.registerIncident(z25, occ('T-Zb', 'TEST_ONLY_Z', 'SAM', 'MAREK', 25), zc), z25),
      other: slim(K.registerIncident(z25, occ('T-Z2', 'TEST_ONLY_Z2', 'CLAIRE', null, 25), zc), z25), sameDay: slim(K.applyRecovery(z, done('T-Z', 'SAM', 24, 'SAM'), zc), z), elig24: K.recoveryEligibility(z)[0], elig25: K.recoveryEligibility(z25)[0],
      carry: [K.validate(z27, { bounds: B }).ok, z27.shared.incidents, z27.shared.morale.value, K.recoveryEligibility(z27)[0].eligible_by_date], unconfirmed: slim(K.applyRecovery(z25, Object.assign({}, zdone, { confirmed: false }), zc), z25),
      rec: slim(rec, z25), recRest: rest(rec.state) === rest(z25), again: slim(K.applyRecovery(rec.state, zdone, zc), rec.state), bonus: K.applyRecovery(z25, Object.assign({}, zdone, { bonus: 1 }), zc).reason, top: slim(K.applyRecovery(setMorale(z25, B.max), zdone, zc)), low: slim(K.applyRecovery(setMorale(z25, B.min), zdone, zc)),
      view: K.playerViewOf(z25).incidents, serial: K.validate(JSON.parse(J(K.serialize(z25))), { bounds: B }).ok }; })();
  // 19 · the player-facing projection
  const pv = K.playerViewOf(sRec), pvTwo = K.playerViewOf(far), hidden = Object.values(base.world.hidden).filter(v => typeof v === 'string' && v);
  o.view = { hidden, noWorld: !('world' in pv) && !('world' in pvTwo), leak: hidden.filter(v => J(pv).includes(v) || J(pvTwo).includes(v) || J(K.recoveryEligibility(far)).includes(v) || J(r1).replace(J(r1.state), '').includes(v)), inc: pvTwo.incidents, morale: pvTwo.morale.value,
    knowledge: J(pv.knowledge) === J(K.playerView().knowledge) && J(pv.cores) === J(K.playerView().cores), unobserved: pv.knowledge.unobserved, activeView: J(K.playerViewOf(base)) === J(K.playerView()), nullView: K.playerViewOf(null) };
  // 20 · nothing live changed
  o.untouched = { active: J(K.active()) === frozen, live: live() === liveBefore, activeInc: K.active().shared.incidents, activeVal: K.active().shared.morale.value, persistent: [Voyage.persistent.crew_morale, Voyage.persistent.morale_events], moraleApi: [M.value, M.events.length, M.band],
    logTypes: Voyage.log.events.filter(e => /incident|recovery/i.test(e.type)).length, storage: Object.keys(localStorage).filter(k => /incident|campaign/i.test(k) || /incident/i.test(localStorage.getItem(k))), api: ['registerIncident', 'recoveryEligibility', 'recoveryPersonnel', 'applyRecovery', 'playerViewOf'].map(k => typeof K[k]),
    noLiveMutator: Object.keys(K).filter(k => typeof K[k] === 'function' && /^(set|commit|save|write|store|activate|update|replace)/i.test(k)) };
  return o; })()"""

with sync_playwright() as p:
    br = p.chromium.launch(); cx, pg, errs = play(br)
    o = pg.evaluate(JS)
    INC1 = {'id': 'T-INC-1', 'actor': 'SAM', 'counterpart': 'MAREK', 'storyId': 'TEST_ONLY_SAM_SNAPS', 'day': 24, 'actualMoraleLoss': 1, 'status': 'PENDING'}
    INC2 = {'id': 'T-INC-2', 'actor': 'CLAIRE', 'counterpart': None, 'storyId': 'TEST_ONLY_CLAIRE_ALONE', 'day': 25, 'actualMoraleLoss': 2, 'status': 'PENDING'}
    REC1 = dict(INC1, status='RECOVERED'); REC2 = dict(INC2, status='RECOVERED')
    refused = lambda r, why, val=None: r['ok'] is False and r['changed'] is False and r['reason'] == why and r['same'] in (True, None) and (val is None or r['val'] == val)
    b = o['base']
    ck('start: a real Day 24 state from a played Day 23 (Marek reassigned, sea-chest left unfinished): day 24, morale 6, no Incident, valid; schema version 4 (Phase 4.2: the ledger; no other change)', b['day'] == 24 and b['val'] == 6 and b['events'] == [] and b['inc'] == [] and b['valid']['ok'] and b['validPlain'] and b['version'] == 6 and b['bounds'] == {'min': 0, 'max': 10}, b)
    ck('6 an ordinary reassignment and an unfinished Core made no Incident in the played game (reassignment used, sea-chest open, Marek interrupted, incidents empty)', b['reassign'] is True and b['seaResolved'] is False and b['sea'] and b['marek']['interrupted_from'] == 'SEA_CHEST' and b['inc'] == [], b)
    ck('the production Incident registry is empty: no Day 23-25 Incident exists in the game', b['registry'] == {})
    # 1
    r = o['r1']
    ck('1 a valid confirmed Incident creates exactly one PENDING record with the contract fields and nothing else', r['ok'] and r['changed'] and r['reason'] is None and r['inc'] == [INC1] and r['incident'] == INC1 and r['valid'], r)
    ck('1 it deducts once: 6 -> 5, actualMoraleLoss 1 = before - after; events_applied untouched; nothing else in the state differs', r['val'] == 5 and r['morale'] == {'before': 6, 'after': 5} and r['events'] == [] and o['r1rest'] and r['same'] is False, r['morale'])
    # 2
    d = o['dup']
    ck('2 submitting the same occurrence again: accepted as already registered, no second record, no second deduction', d['ok'] and d['changed'] is False and d['reason'] == 'ALREADY_REGISTERED' and d['inc'] == [INC1] and d['val'] == 5 and d['same'] and o['dup3'] == [5, 1], d)
    ck('2 the same id with different content, or the same story event under a new id, is refused without a deduction', refused(o['idConflict'], 'INCIDENT_ID_CONFLICT', 5) and refused(o['sameStory'], 'STORY_ALREADY_REGISTERED', 5), [o['idConflict']['reason'], o['sameStory']['reason']])
    # 3 4 5
    ck('3 a second Incident on the same game day (another actor) is refused: one record, morale unchanged', refused(o['daily'], 'DAILY_INCIDENT_LIMIT', 5) and o['daily']['inc'] == [INC1], o['daily'])
    ck('4 an actor with a Pending Incident takes no second penalty (simulated Day 25): refused, one record, morale unchanged', o['s25valid']['ok'] and refused(o['actorPending'], 'ACTOR_HAS_PENDING_INCIDENT', 5) and o['actorPending']['inc'] == [INC1], [o['s25valid'], o['actorPending']])
    r = o['r5']
    ck('5 a different actor on a later day gets an Incident of their own: second PENDING record, its own loss (5 -> 3, loss 2), first record untouched', r['ok'] and r['changed'] and r['inc'] == [INC1, INC2] and r['val'] == 3 and r['morale'] == {'before': 5, 'after': 3} and r['valid'], r)
    # 6
    ck('6 no unapproved story id makes an Incident: task and outcome labels, the two retired morale ids (even if a definitions list names them), prototype keys', all(x[1] is False and x[2] == 'STORY_NOT_APPROVED' and x[3] for x in o['notApproved']) and len(o['notApproved']) == 12, o['notApproved'])
    ck('6 without an explicit definitions list the (empty) production registry applies: the test fixture itself is refused; the exported registry copy cannot be used to add one', refused(o['defaultRegistry'], 'STORY_NOT_APPROVED', 6) and o['pure']['registryCopy'] == 'STORY_NOT_APPROVED', [o['defaultRegistry']['reason'], o['pure']['registryCopy']])
    ck('6 an occurrence that is not confirmed (missing, false, or anything but true) is refused', all(x == [False, 'OCCURRENCE_NOT_CONFIRMED', True] for x in o['unconfirmed']), o['unconfirmed'])
    g = o['badReg']; want = {'noBounds': 'NO_MORALE_BOUNDS', 'badBounds': 'NO_MORALE_BOUNDS', 'noCtx': 'NO_MORALE_BOUNDS', 'noState': 'INVALID_STATE', 'notState': 'INVALID_STATE', 'noOcc': 'INVALID_OCCURRENCE', 'noId': 'INVALID_OCCURRENCE', 'wrongActor': 'INVALID_ACTOR', 'unknownActor': 'INVALID_ACTOR',
        'wrongCounterpart': 'INVALID_COUNTERPART', 'missingCounterpart': 'INVALID_COUNTERPART', 'selfCounterpart': 'INVALID_COUNTERPART', 'yesterday': 'INVALID_DAY', 'tomorrow': 'INVALID_DAY', 'noDay': 'INVALID_DAY', 'positive': 'INVALID_DEFINITION', 'zero': None, 'moraleUnknown': 'MORALE_UNKNOWN', 'moraleOut': 'INVALID_STATE'}
    ck(f'registration refuses {len(want)} malformed inputs, each with its reason (bounds, state, occurrence, actor, counterpart, day, a positive effect, unknown morale); [3C.1] an effect of 0 is no longer one of them', g == want, {k: (g.get(k), v) for k, v in want.items() if g.get(k) != v})
    # 7 8 9 10
    ck('7 same-day Recovery is refused and the Incident is not eligible on its own day', refused(o['sameDay'], 'SAME_DAY_RECOVERY', 5) and o['sameDay']['inc'] == [INC1] and len(o['elig24']) == 1 and o['elig24'][0]['eligible_by_date'] is False and o['elig24'][0]['reason'] == 'NOT_BEFORE_NEXT_DAY' and o['elig24'][0]['first_eligible_day'] == 25, o['elig24'])
    e = o['elig25'][0]
    ck('8 from the next day a Pending Incident is eligible by date; eligibility says nothing about people or completion', len(o['elig25']) == 1 and e['eligible_by_date'] is True and e['reason'] == 'ELIGIBLE_BY_DATE' and e['status'] == 'PENDING' and e['personnel'] == 'NOT_CHECKED' and e['completed'] is False and o['elig25one'] == o['elig25'] and o['eligNone'] == [[], [], []], o['elig25'])
    s = o['skip']
    ck('9 skipping Recovery for three simulated days: still PENDING, morale still 5, still eligible (no expiry), no extra penalty', s['valid'] and s['inc'] == [INC1] and s['val'] == 5 and s['sameRecords'] and s['elig'][0]['eligible_by_date'] is True, s)
    ck('10 being eligible completes nothing: asking for eligibility or personnel changes no state; opening, viewing or an unconfirmed completion is refused', o['readsChangeNothing'] and all(refused(x, 'RECOVERY_NOT_CONFIRMED', 5) and x['inc'] == [INC1] for x in o['unconfirmedRec']) and len(o['unconfirmedRec']) == 6, [x['reason'] for x in o['unconfirmedRec']])
    pe = o['pers']
    ck('personnel: without an assignment context nobody is called available; with one, only what it states is used (actor free -> ok)', pe['none'] == {'ok': False, 'reason': 'NO_ASSIGNMENT_CONTEXT', 'candidates': []} and pe['free']['ok'] is True and pe['free']['candidates'] == [{'id': 'SAM', 'available': True, 'reason': None}, {'id': 'MAREK', 'available': False, 'reason': 'PRIMARY_ASSIGNMENT_USED'}], pe['free'])
    ck('personnel: a used primary assignment or mandatory work rules a person out; unknown people stay unknown, never "available"', pe['samBusy']['ok'] is True and pe['samBusy']['candidates'][0] == {'id': 'SAM', 'available': False, 'reason': 'PRIMARY_ASSIGNMENT_USED'} and pe['bothBusy'] == {'ok': False, 'reason': 'NOBODY_AVAILABLE', 'candidates': [{'id': 'SAM', 'available': False, 'reason': 'PRIMARY_ASSIGNMENT_USED'}, {'id': 'MAREK', 'available': False, 'reason': 'MANDATORY_WORK'}]}
       and pe['partial']['ok'] is False and pe['partial']['reason'] == 'AVAILABILITY_UNKNOWN' and pe['partial']['candidates'][1] == {'id': 'MAREK', 'available': None, 'reason': 'NOT_IN_CONTEXT'} and pe['empty']['reason'] == 'AVAILABILITY_UNKNOWN', pe)
    ck('personnel: wrong day, same day, unknown or missing Incident are refused', [pe['otherDay']['reason'], pe['sameDay']['reason'], pe['unknown']['reason'], pe['noId']['reason']] == ['CONTEXT_FOR_ANOTHER_DAY', 'NOT_BEFORE_NEXT_DAY', 'UNKNOWN_INCIDENT', 'UNKNOWN_INCIDENT'], pe)
    # 11 12
    r = o['r11']
    ck('11 a confirmed Recovery restores exactly the Incident\'s actual loss (5 -> 6, restored 1) and closes it; the record stays as history; nothing else differs', r['ok'] and r['changed'] and r['restored'] == 1 and r['val'] == 6 and r['morale'] == {'before': 5, 'after': 6} and r['inc'] == [REC1] and r['incident'] == REC1 and r['events'] == [] and r['valid'] and o['r11rest'], r)
    ck('11 the counterpart may carry the Recovery instead of the actor (same result)', o['byCounterpart']['ok'] and o['byCounterpart']['val'] == 6 and o['byCounterpart']['inc'] == [REC1])
    ck('12 a second Recovery of the same Incident restores nothing, the same day or later', refused(o['again'], 'ALREADY_RECOVERED', 6) and o['again']['restored'] == 0 and o['againLater']['reason'] == 'ALREADY_RECOVERED' and o['againLater']['val'] == 6 and o['againLater']['restored'] == 0, [o['again'], o['againLater']['reason']])
    ck('12 a recovered Incident cannot be registered or penalised again (same occurrence: no change; same story under a new id: refused); it is no longer eligible', o['reRegister'][0]['changed'] is False and o['reRegister'][0]['val'] == 6 and o['reRegister'][0]['inc'] == [REC1] and refused(o['reRegister'][1], 'STORY_ALREADY_REGISTERED', 6)
       and o['eligAfter'][0]['eligible_by_date'] is False and o['eligAfter'][0]['reason'] == 'ALREADY_RECOVERED' and o['eligAfter'][0]['completed'] is True and o['persAfter']['reason'] == 'ALREADY_RECOVERED', [o['reRegister'], o['eligAfter']])
    g = o['badRec']; want = {'unknown': 'UNKNOWN_INCIDENT', 'noId': 'INVALID_COMPLETION', 'none': 'INVALID_COMPLETION', 'wrongActor': 'INVALID_CREW', 'outsider': 'INVALID_CREW', 'captain': 'INVALID_CREW', 'nobody': 'INVALID_CREW', 'noPerformer': 'INVALID_CREW', 'wrongDay': 'INVALID_DAY', 'pastDay': 'INVALID_DAY', 'noBounds': 'NO_MORALE_BOUNDS', 'noState': 'INVALID_STATE'}
    ck(f'Recovery refuses {len(want)} invalid completions, each with its reason (unknown Incident, wrong actor, someone not involved, unknown crew, wrong day)', {k: g[k] for k in want} == want, {k: (g.get(k), v) for k, v in want.items() if g.get(k) != v})
    ck('a Recovery completion that carries any bonus or amount of its own is refused: nothing restored, state unchanged', g['bonus'] == [['RECOVERY_CANNOT_GRANT_BONUS', 0, True]] * 5, g['bonus'])
    # 13 14
    x = o['bonus']
    ck('13 a (simulated) +1 Bonus raises morale but leaves the Incident PENDING and eligible', x['valid'] and x['val'] == 6 and x['inc'] == [INC1] and x['elig'][0]['eligible_by_date'] is True and x['elig'][0]['status'] == 'PENDING', x)
    ck('14 Recovery adds its own loss on top of whatever morale is by then: after a Bonus 6 -> 7, after a drop 3 -> 4, after a rise 8 -> 9; never reset to the earlier value', x['rec']['val'] == 7 and x['rec']['restored'] == 1 and o['afterDrop']['val'] == 4 and o['afterDrop']['restored'] == 1 and o['afterRise']['val'] == 9 and o['afterRise']['restored'] == 1, [x['rec']['val'], o['afterDrop']['val'], o['afterRise']['val']])
    t = o['twoOpen']
    ck('14 two open Incidents are recovered separately, each by its own loss: 3 -> 4 (first), 3 -> 5 (second), both -> 6', t['rec1']['val'] == 4 and t['rec1']['inc'] == [REC1, INC2] and t['rec2']['val'] == 5 and t['rec2']['inc'] == [INC1, REC2] and t['both']['val'] == 6 and t['both']['inc'] == [REC1, REC2], [t['rec1']['val'], t['rec2']['val'], t['both']['val']])
    # 15
    ck('15 lower bound: an Incident at morale 0 is recorded with actualMoraleLoss 0 and stays 0; its Recovery restores 0 and still closes it', o['low']['ok'] and o['low']['val'] == 0 and o['low']['inc'] == [dict(INC1, actualMoraleLoss=0)] and o['low']['morale'] == {'before': 0, 'after': 0} and o['lowRec']['ok'] and o['lowRec']['restored'] == 0 and o['lowRec']['val'] == 0 and o['lowRec']['inc'] == [dict(REC1, actualMoraleLoss=0)], [o['low'], o['lowRec']])
    ck('15 lower bound: a -3 effect at morale 1 stores loss 1 (what was deducted), and Recovery gives back 1, not 3', o['part']['val'] == 0 and o['part']['inc'][0]['actualMoraleLoss'] == 1 and o['partRec']['restored'] == 1 and o['partRec']['val'] == 1, [o['part'], o['partRec']])
    ck('15 upper bound: Recovery at the maximum restores 0, closes the Incident and never exceeds 10; a repeat gives nothing; one below the maximum a loss of 2 restores only 1', o['top']['ok'] and o['top']['restored'] == 0 and o['top']['val'] == 10 and o['top']['inc'] == [REC1] and o['topAgain']['reason'] == 'ALREADY_RECOVERED' and o['topAgain']['val'] == 10 and o['nearTop']['restored'] == 1 and o['nearTop']['val'] == 10 and o['nearTop']['inc'] == [INC1, REC2], [o['top'], o['nearTop']])
    # 16
    f = o['far']
    ck('16 Incident history survives three simulated day changes and a serialize / parse round trip: one PENDING, one RECOVERED, morale 5, state valid', f['valid']['ok'] and f['roundValid'] and f['inc'] == [INC1, REC2] and f['val'] == 5 and f['sameAfterRound'], f)
    ck('16 the rest of the campaign is carried unchanged alongside (Cores, commitments, reassignment allowance, Day 23 crew history); the old Pending Incident is still recoverable on simulated Day 28', f['cores'] and f['commitments'] and f['reassign'] and f['d23'] and f['elig'][0]['eligible_by_date'] is True and f['elig'][1]['completed'] is True and f['late']['ok'] and f['late']['val'] == 6 and f['late']['inc'] == [REC1, REC2], f['late'])
    # 17
    pu = o['pure']
    ck('17 every operation works on deeply frozen inputs: none of them writes to what it is given', pu['threw'] is None and pu['frozenOk'], pu['threw'])
    ck('17 deterministic: the same inputs give the same result and the same serialization; inputs are identical afterwards', pu['same'] and pu['sameRec'] and pu['inputs'] and pu['serial'], pu)
    ck('17 defensive copies: changing a returned state, record or refusal changes neither the input nor a later result', pu['notAliased'])
    # 18
    bad = o['bad']
    ck(f'18 validate() rejects all {len(bad)} malformed Incident states, with and without bounds', len(bad) == 27 and all(v[0] is False and v[1] is False and v[4] for v in bad.values()), {k: v for k, v in bad.items() if v[0] or v[1]})
    ck('18 both reducers refuse to work on an invalid Incident state (INVALID_STATE): nothing is repaired or applied', all(v[2] == 'INVALID_STATE' and v[3] == 'INVALID_STATE' for v in bad.values()), {k: v[2:4] for k, v in bad.items() if v[2] != 'INVALID_STATE' or v[3] != 'INVALID_STATE'})
    bb = o['badBounds']
    ck('18 with bounds: a loss larger than the whole scale and a morale value outside the scale are rejected; an Incident on a state with no current day is rejected', bb == {'lossOverRange': False, 'lossOverRangeNoBounds': True, 'valueOver': False, 'valueUnder': False, 'badBounds': False} and o['futureOnEmptyDay'] is False, [bb, o['futureOnEmptyDay']])
    ck('18 valid states stay valid: empty Incident arrays (new state, Day 23 snapshot, Day 24), Pending, Recovered, mixed, zero-loss', all(a and b_ for a, b_ in o['goodStates']) and len(o['goodStates']) == 9, o['goodStates'])
    # review of 6e52681
    ck('[review] a crew reference must be one of the state\'s own crew ids: inherited object names (toString, constructor, ...) are rejected as actor, counterpart and performer, by validate() and by both reducers',
       len(o['proto']) == 5 and all(x[1] is False and x[2] is False and x[3] is False and x[4] == 'INVALID_ACTOR' and x[5] and x[6] is False and x[7] == 'INVALID_COUNTERPART' and x[8] and x[9] == 'INVALID_CREW' and x[10] == ['SAM'] for x in o['proto']), o['proto'])
    n = o['notPending']
    ck('[review] only a PENDING record is ever eligible: a record with another status is NOT_PENDING for eligibility and personnel, and Recovery refuses the state', n['elig']['eligible_by_date'] is False and n['elig']['reason'] == 'NOT_PENDING' and n['elig']['completed'] is False and n['pers'] == {'ok': False, 'reason': 'NOT_PENDING', 'candidates': []} and n['rec'] == 'INVALID_STATE', n)
    ck('[review] NaN, Infinity and -Infinity are rejected everywhere a number is read: bounds, effect size, morale value, recorded loss, days',
       all(v['boundsMin'] == ['NO_MORALE_BOUNDS', 'NO_MORALE_BOUNDS', False] and v['boundsMax'] == ['NO_MORALE_BOUNDS', 'NO_MORALE_BOUNDS', False] and v['delta'] == 'INVALID_DEFINITION' and v['value'] == [False, 'INVALID_STATE', False]
           and v['loss'] == [False, 'INVALID_STATE', 0, False, False] and v['incDay'] is False and v['occDay'] == 'INVALID_DAY' and v['compDay'] == 'INVALID_DAY' for v in o['numbers'].values()) and len(o['numbers']) == 3, o['numbers'])
    ck(f"[review] across {o['sweep']['cases']} combinations of start value, effect size and later morale, the recorded loss is what was deducted, Recovery never returns more than it, never passes the maximum, and a repeat returns 0", o['sweep']['cases'] == 11 * 12 * 11 and o['sweep']['bad'] == 0, o['sweep'])
    # integer-only contract
    it = o['ints']
    ck('[int] an Incident effect must be an integer <= 0: -0.1, -0.5, -1.5, other fractions, positives (1, 2), strings, null, booleans, NaN and the infinities are refused (INVALID_DEFINITION), state unchanged; 0, -1, -2, -3 are accepted', len(it['deltas']) == 15 and all(x[1] is False and x[2] == 'INVALID_DEFINITION' and x[3] for x in it['deltas']) and it['goodDeltas'] == [[True, 6, 0], [True, 6, 0], [True, 5, 1], [True, 4, 2], [True, 3, 3]], it['deltas'])
    ck('[int] actualMoraleLoss must be a non-negative integer, also when validate() is called without bounds: fractions, negatives and non-numbers are rejected and no Recovery is computed from them', len(it['losses']) == 8 and all(x[1] is False and x[2] is False and x[3] is False and x[4] == 'INVALID_STATE' and x[5] == 0 for x in it['losses']) and it['goodLosses'] == [[True, True]] * 3, it['losses'])
    ck('[int] morale bounds must be integers with min < max: fractional, equal, inverted, string, partial or missing bounds are refused by both reducers and by validate()', len(it['bounds']) == 11 and all(x[1] == 'NO_MORALE_BOUNDS' and x[2] == 'NO_MORALE_BOUNDS' and x[3] is False and x[4] for x in it['bounds']) and it['goodBounds'] == [[True, True]] * 4, it['bounds'])
    ck('[int] the reducers need an integer current morale value within the bounds: a fractional or string value is refused by both', len(it['values']) == 4 and all(x[1] is False and x[2] == 'INVALID_STATE' and x[3] is False and x[4] == 'INVALID_STATE' and x[5] is False for x in it['values']), it['values'])
    ck('[int] the lower bound still records a valid Incident with actualMoraleLoss 0', it['zeroLoss'] == [True, 0, 0, True, True], it['zeroLoss'])
    ck('[int] a state whose morale is not set yet stays valid, with and without bounds; a reducer only says it cannot work on it (MORALE_UNKNOWN)', it['unset'] == [None, True, True, True, True, 'MORALE_UNKNOWN', 'MORALE_UNKNOWN'], it['unset'])
    ck('[int] the provisional morale configuration is untouched: 0-10, start 6, bands 6 / 3, event values +1 +1 -1 -1', it['config'] == [0, 10, 6, {'cohesive': 6, 'strained': 3}, [1, 1, -1, -1]], it['config'])
    # [3C.1] zero-delta Incident
    z = o['zero']; Z = {'id': 'T-Z', 'actor': 'SAM', 'counterpart': 'MAREK', 'storyId': 'TEST_ONLY_Z', 'day': 24, 'actualMoraleLoss': 0, 'status': 'PENDING'}; ZR = dict(Z, status='RECOVERED')
    ck('[zero] an Incident with effect 0 is a real Incident: one PENDING record, actualMoraleLoss 0, morale still 6, nothing else in the state differs, state valid', z['reg']['ok'] and z['reg']['changed'] and z['reg']['inc'] == [Z] and z['reg']['incident'] == Z and z['reg']['val'] == 6 and z['reg']['morale'] == {'before': 6, 'after': 6} and z['reg']['valid'] and z['rest'] and z['view'] == [Z] and z['serial'], z['reg'])
    ck('[zero] submitting it again creates nothing (three more times: still one record, morale 6)', z['dup']['ok'] and z['dup']['changed'] is False and z['dup']['reason'] == 'ALREADY_REGISTERED' and z['dup']['inc'] == [Z] and z['dup']['val'] == 6 and z['dup3'] == [6, 1], z['dup'])
    ck('[zero] it counts like any Incident: a second one that day is refused, the actor takes no other Incident while it is Pending, the same story cannot be registered again; another actor can have one the next day', refused(z['daily'], 'DAILY_INCIDENT_LIMIT', 6) and refused(z['actor'], 'ACTOR_HAS_PENDING_INCIDENT', 6) and refused(z['sameStory'], 'STORY_ALREADY_REGISTERED', 6) and z['other']['ok'] and z['other']['val'] == 6 and len(z['other']['inc']) == 2, [z['daily']['reason'], z['actor']['reason'], z['sameStory']['reason']])
    ck('[zero] Pending carries over (three simulated days: same record, morale 6); not eligible the same day, eligible by date from the next; an unconfirmed completion is refused', z['carry'] == [True, [Z], 6, True] and refused(z['sameDay'], 'SAME_DAY_RECOVERY', 6) and z['elig24']['eligible_by_date'] is False and z['elig25']['eligible_by_date'] is True and z['elig25']['reason'] == 'ELIGIBLE_BY_DATE' and refused(z['unconfirmed'], 'RECOVERY_NOT_CONFIRMED', 6), [z['carry'], z['elig25']])
    ck('[zero] a confirmed Recovery closes it and restores exactly 0: morale 6 -> 6, RECOVERED, nothing else differs; at the top and bottom of the scale too; no bonus possible', z['rec']['ok'] and z['rec']['changed'] and z['rec']['restored'] == 0 and z['rec']['val'] == 6 and z['rec']['morale'] == {'before': 6, 'after': 6} and z['rec']['inc'] == [ZR] and z['recRest']
       and z['top']['restored'] == 0 and z['top']['val'] == 10 and z['low']['restored'] == 0 and z['low']['val'] == 0 and z['bonus'] == 'RECOVERY_CANNOT_GRANT_BONUS', z['rec'])
    ck('[zero] a second Recovery is refused and restores nothing', refused(z['again'], 'ALREADY_RECOVERED', 6) and z['again']['restored'] == 0 and z['again']['inc'] == [ZR], z['again'])
    # 19
    v = o['view']
    ck('19 the player-facing projection of a state with Incidents has no hidden world and leaks no hidden value; nor do the operation results or eligibility', v['hidden'] and v['noWorld'] and v['leak'] == [] and v['nullView'] is None, v['leak'])
    ck('19 the projection shows the Incident records as they are and leaves knowledge, unobserved items and Core work exactly as before', v['inc'] == [INC1, REC2] and v['morale'] == 5 and v['knowledge'] and v['activeView'], v['inc'])
    # 20
    u = o['untouched']
    ck('20 the stored active Campaign State is byte-for-byte what it was: no Incident, morale 6', u['active'] and u['activeInc'] == [] and u['activeVal'] == 6)
    ck('20 nothing live changed: Voyage.persistent, VoyageMorale (value, history, band), the top bar, the log, storage, Day 23 state, flags, handoff status and the live player view', u['live'] and u['persistent'] == [6, []] and u['moraleApi'] == [6, 0, 'cohesive'] and u['logTypes'] == 0 and u['storage'] == [], u)
    ck('20 the API is five pure functions; [3C.1] the only commands that can reach the active state are commitIncident (production registry only) and, from Phase 4.2, commitDispatch (production task definitions only), commitSettlement and commitAdvance (they take no state, no result and no definitions); nothing sets, stores or replaces a state. [Schema 6] commitInnerScenario, commitGull, commitLocalRadio and commitWaterPlan take a name only, commitDay26Handoff nothing (tests/inner_route_state.py)', u['api'] == ['function'] * 5 and u['noLiveMutator'] == ['commitInnerScenario', 'commitGull', 'commitLocalRadio', 'commitWaterPlan', 'commitDay26Handoff', 'commitIncident', 'commitDispatch', 'commitSettlement', 'commitAdvance', 'commitWatch', 'commitNoon', 'commitRadio', 'commitBriefing', 'commitStageHandover', 'commitPhoto'], u['noLiveMutator'])   # [4.2 dynamic loop] + the day's fixed moments: a context name, the player's answer(s); never a state
    shown = pg.evaluate("({ scene: Voyage.state.scene, board: !document.getElementById('cb').hidden && document.getElementById('cb').getClientRects().length > 0, text: document.body.innerText })")
    ck('20 Day 24 on screen is the same scenic opening: no Incident, Recovery or task board anywhere a player can read', shown['scene'].startswith('d24_') and not shown['board'] and not any(w in shown['text'].lower() for w in ('incident', 'recovery', 'test_only')), shown['scene'])
    ck('no page errors', not errs, errs)
    cx.close(); br.close()
print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
