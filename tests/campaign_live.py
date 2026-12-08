import pathlib, json
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
exec(open(HERE / '_helpers.py').read())
R = []
# Phase 3C.1: who holds Crew Morale before and after the Day 23 -> Day 24 handoff, the controlled way the active Campaign
# State changes, and the top bar / Voyage panel following it.
#
# HOW THE PRESENTATION IS TESTED WITHOUT A FAKE STORY EVENT IN THE GAME. The live Campaign State cannot be changed here:
# the production Incident registry is empty and there is no live Recovery command. So the morale display is tested in a
# page where the TEST replaces the global `window.VoyageCampaign` with a stand-in whose isActive() / morale() answer from
# an ISOLATED controller (VoyageCampaign.isolatedController: its own copy of a state, TEST_ONLY_ story ids, simulated
# values). The game's own stored state, registry, log and persistent values are never given a synthetic Incident. The
# stand-in exists only in this test page and is removed again at the end.
# Later days are SIMULATED by `adv` (the game has no Day 24 -> Day 25 handoff).

FIX = r"""
  const J = JSON.stringify, C = o => JSON.parse(JSON.stringify(o)), M = VoyageMorale, B = { min: M.config.min, max: M.config.max };
  const DEFS = { TEST_ONLY_SAM: { actor: 'SAM', counterpart: 'MAREK', delta: -1 }, TEST_ONLY_ZERO: { actor: 'SAM', counterpart: 'MAREK', delta: 0 }, TEST_ONLY_BIG: { actor: 'MAREK', counterpart: null, delta: -3 }, TEST_ONLY_CLAIRE: { actor: 'CLAIRE', counterpart: null, delta: -1 } };
  const occ = (id, storyId, actor, counterpart, day) => ({ id, storyId, actor, counterpart, day, confirmed: true });
  const done = (incidentId, actor, day, performedBy) => ({ incidentId, actor, day, confirmed: true, performedBy, usedPrimaryAssignment: true });
  const setMorale = (st, v) => { const s = C(st); s.shared.morale.value = v; return s; };
  const adv = (st, to) => { const s = C(st); s.transition = Object.assign({}, s.transition, { from_day: to - 1, to_day: to }); s.voyage.day = to; Object.values(s.crew).forEach(c => { c.days[String(to)] = C(c.days[String(to - 1)] || c.days['24'] || {}); }); return s; };
  const logN = t => Voyage.log.events.filter(e => e.type === t).length;
"""
SHOW = r"""
  const show = () => { const b = document.getElementById('hud-morale'), dd = document.querySelector('#hud-voyage dd[data-band]'), row = dd && dd.closest('.hp-row');
    return { word: b.querySelector('.hm-word').textContent, band: b.dataset.band, aria: b.getAttribute('aria-label'), title: b.getAttribute('title'), tip: b.querySelector('.hm-tip-p').textContent, tipH: b.querySelector('.hm-tip-h').textContent, width: b.querySelector('.hm-fill').style.width,
      pulse: [b.classList.contains('is-up'), b.classList.contains('is-down')], panelOpen: !document.getElementById('hud-voyage').hidden, panelBand: dd ? dd.dataset.band : null, panelWord: dd ? dd.textContent.trim() : null, panelWidth: dd ? dd.querySelector('.hm-fill').style.width : null,
      panelNote: row ? row.querySelector('.hp-note').textContent : null, readable: [b.innerText, b.getAttribute('aria-label'), b.getAttribute('title') || '', b.querySelector('.hud-tip').textContent, row ? row.innerText : '', row ? row.querySelector('dt').textContent : ''].join(' | '),
      api: [M.value, M.band, M.authority, M.snapshot().value, M.snapshot().authority] }; };
"""

def play(br):
    cx = br.new_context(viewport={'width': 1440, 'height': 900}); pg = cx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.add_init_script("try { localStorage.setItem('voyage.d23.world', JSON.stringify({ mode: 'fixed', seed: '12345', hold2: 'LATENT_SLACK' })); } catch (e) {} window.__ev = []; window.addEventListener('voyage:campaign', e => window.__ev.push(JSON.parse(JSON.stringify(e.detail))));")
    pg.goto(URL + '?start=d23_brief#en'); pg.wait_for_timeout(400); pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); pg.click('#start button')
    o = {'start': pg.evaluate("({ value: VoyageMorale.value, authority: VoyageMorale.authority, band: VoyageMorale.band, persistent: Voyage.persistent.crew_morale, active: VoyageCampaign.isActive(), morale: VoyageCampaign.morale(), word: document.querySelector('#hud-morale .hm-word').textContent })")}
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
    o['after_reassign'] = pg.evaluate("({ value: VoyageMorale.value, authority: VoyageMorale.authority, events: VoyageMorale.events.length, persistent: [Voyage.persistent.crew_morale, Voyage.persistent.morale_events], flags: [Voyage.state.flags.sc_interrupted, Voyage.state.flags.cargo_resecured] })")
    pg.click('#cb [data-act="continue"]'); pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'route', 1500); pg.wait_for_timeout(900)
    pg.click('button[data-route="OUTER_PELAGIC"]'); pg.wait_for_timeout(200); pg.click('[data-act="route_commit"]'); pg.wait_for_timeout(300); pg.click('#cb-confirm [data-go]')
    pg.wait_for_timeout(500); until(pg, lambda s: pg.evaluate("VoyageDays.S.d23.ended === true"), 2000); pg.wait_for_timeout(900)
    if pg.evaluate("!document.getElementById('cb-recap').hidden"): pg.click('#cb-recap [data-close], #cb-recap .cb-btn.primary'); pg.wait_for_timeout(300)
    o['end_card'] = pg.evaluate("""({ value: VoyageMorale.value, authority: VoyageMorale.authority, active: VoyageCampaign.isActive(), morale: VoyageCampaign.morale(), ev: window.__ev.length, snap: VoyageMorale.snapshot(),
      early: VoyageCampaign.commitIncident({ id: 'T-EARLY', storyId: 'TEST_ONLY_SAM', actor: 'SAM', counterpart: 'MAREK', day: 23, confirmed: true }), stillInactive: VoyageCampaign.isActive(), d23: JSON.stringify(VoyageDays.S.d23).length })""")
    pg.click('#title [data-d24]'); pg.wait_for_timeout(600)
    until(pg, lambda s: pg.evaluate("VoyageCampaign.isActive()"), 400); pg.wait_for_timeout(400)
    return cx, pg, errs, o

LIVE = "(() => {" + FIX + SHOW + r"""
  const K = VoyageCampaign, P = Voyage.persistent, o = {}, act = K.active(), frozen = J(act), hidden = Object.values(act.world.hidden).filter(v => typeof v === 'string' && v);
  o.ordinary = { tx: logN('campaign_transaction'), moraleEvents: logN('morale_event'), legacyRefused: logN('morale_legacy_refused'), ev: C(window.__ev), incidents: act.shared.incidents, value: act.shared.morale.value, events: act.shared.morale.events_applied,
    reassign: act.shared.reassignment.used, marek: act.crew.MAREK.days['23'].interrupted_from, sea: act.cores.SEA_CHEST.resolved, hold2: act.cores.HOLD2.resolved, daily: Object.values(act.daily).map(d => [d.outcome, d.final, d.closed]), commitments: act.commitments.length, status: K.handoffStatus() };
  // B · authority after the handoff
  o.after = { show: show(), persistent: [P.crew_morale, P.morale_events.slice()], canon: K.morale(), same: M.value === act.shared.morale.value, snap: M.snapshot(), history: M.events.length };
  P.crew_morale = 2; M.draw(); o.stale = { show: show(), value: M.value, band: M.band, canon: K.morale().value, active: K.active().shared.morale.value }; P.crew_morale = 6; M.draw();
  const before = J([P, frozen]);
  o.legacy = { ok: [M.apply('D22_PEACHES_SHARED'), M.apply('D22_WHOLE_SONG_HEARD')], retired: M.apply('D23_MAREK_INTERRUPTED'), unknown: M.apply('NOT_AN_EVENT'), viaAction: null, unchanged: null, refused: null, logs: null };
  return (async () => { await Voyage.run([{ morale: 'D22_PEACHES_SHARED' }]);
  o.legacy.unchanged = J([P, J(K.active())]) === before && M.value === 6 && M.events.length === 0; o.legacy.logs = [logN('morale_legacy_refused'), logN('morale_retired_ignored'), logN('morale_unknown'), logN('morale_event'), logN('morale_repeat_ignored')];
  o.legacy.last = Voyage.log.events.filter(e => e.type === 'morale_legacy_refused').map(e => [e.id, e.reason]); o.legacy.show = show();
  const again = K.handoffToDay24(); o.rehandoff = { flags: [again.ok, again.activated, again.reason], value: K.morale().value, ev: window.__ev.length, same: J(K.active()) === frozen };
  // reads are copies
  const a1 = K.active(); a1.shared.morale.value = 0; a1.shared.incidents.push({ x: 1 }); const m1 = K.morale(); m1.value = 0; const s1 = M.snapshot(); s1.value = 0; s1.events.push('x'); const pv = K.playerView(); pv.morale.value = 0;
  o.reads = { same: J(K.active()) === frozen, value: [K.morale().value, M.value, M.snapshot().value, K.playerView().morale.value], show: show().word };
  // the one live command: production registry only
  const txBefore = logN('campaign_transaction'), evBefore = window.__ev.length, t1 = occ('T-LIVE-1', 'TEST_ONLY_SAM', 'SAM', 'MAREK', 24);
  const c1 = K.commitIncident(t1), c1b = K.commitIncident(t1), c1c = K.commitIncident(C(t1), { definitions: DEFS, bounds: B }, DEFS), c2 = K.commitIncident(occ('T-LIVE-2', 'TEST_ONLY_ZERO', 'SAM', 'MAREK', 24)), c3 = K.commitIncident(null), c4 = K.commitIncident({ id: 'T-LIVE-4', storyId: 'D23_MAREK_INTERRUPTED', actor: 'MAREK', counterpart: null, day: 24, confirmed: true }),
    c5 = K.commitIncident({ id: 'T-LIVE-5', storyId: 'TEST_ONLY_SAM', actor: 'SAM', counterpart: 'MAREK', day: 24, confirmed: true, state: setMorale(act, 1), shared: { morale: { value: 1 } } });
  const tx = Voyage.log.events.filter(e => e.type === 'campaign_transaction');
  o.live = { results: [c1, c1b, c1c, c2, c3, c4, c5], same: J(K.active()) === frozen, tx: tx.map(e => [e.transaction, e.id, e.day, e.status, e.reason]), txNew: tx.length - txBefore, txKeys: tx.map(e => Object.keys(e).filter(k => !['t', 'type', 'scene', 'lang', 'seq', 'phase', 'ship_time', 'day_id', 'session'].includes(k)).sort().join(',')),
    leak: hidden.filter(v => J(tx).includes(v) || J(window.__ev).includes(v)), stateInLog: tx.some(e => J(e).includes('"world"') || J(e).includes('"cores"') || J(e).length > 400), ev: window.__ev.length - evBefore, show: show(), persistent: [P.crew_morale, P.morale_events.slice()],
    registry: [K.INCIDENT_DEFS, (() => { K.INCIDENT_DEFS.TEST_ONLY_SAM = DEFS.TEST_ONLY_SAM; const r = K.commitIncident(occ('T-LIVE-6', 'TEST_ONLY_SAM', 'SAM', 'MAREK', 24)); delete K.INCIDENT_DEFS.TEST_ONLY_SAM; return r.reason; })()], arity: K.commitIncident.length,
    restoreGuard: (() => { const before = JSON.stringify(K.active()), a = K.restoreAtBoot(), b = K.restoreAtBoot({ voyage: {} }); return [K.restoreAtBoot.length, a.ok, a.reason, b.ok, b.reason, JSON.stringify(K.active()) === before]; })(),
    fns: Object.keys(K).filter(k => typeof K[k] === 'function').sort(), writers: Object.keys(K).filter(k => typeof K[k] === 'function' && /^(set|commit|save|write|store|activate|update|replace|install|load|restore|apply|register|mutate|dispatch)/i.test(k)).sort(), noRecovery: [typeof K.commitRecovery, typeof K.applyRecoveryLive, typeof K.recover] };
  // C · the mechanism itself, on an isolated controller (its own copy of the Day 24 state, TEST_ONLY definitions)
  const notes = [], logs = [], opts = { bounds: { min: B.min, max: B.max }, definitions: DEFS, notify: d => notes.push(C(d)), log: (t, d) => logs.push([t, C(d)]) }, ctl = K.isolatedController(act, opts);
  const t0 = J(ctl.read()), r1 = ctl.registerIncident(occ('T-C-1', 'TEST_ONLY_SAM', 'SAM', 'MAREK', 24)), afterR1 = ctl.read(), n1 = notes.length, l1 = logs.length;
  const r1b = ctl.registerIncident(occ('T-C-1', 'TEST_ONLY_SAM', 'SAM', 'MAREK', 24)), r1c = ctl.registerIncident(occ('T-C-1', 'TEST_ONLY_SAM', 'SAM', 'MAREK', 24)), n2 = notes.length, l2 = logs.length, sameAfterDup = J(ctl.read()) === J(afterR1);
  const bad = [ctl.registerIncident(occ('T-C-2', 'NOT_APPROVED', 'SAM', null, 24)), ctl.registerIncident(occ('T-C-2', 'NOT_APPROVED', 'SAM', null, 24)), ctl.registerIncident(occ('T-C-3', 'TEST_ONLY_CLAIRE', 'CLAIRE', null, 24)), ctl.registerIncident(occ('T-C-4', 'TEST_ONLY_CLAIRE', 'CLAIRE', null, 25)),
    ctl.registerIncident({ id: 'T-C-5', storyId: 'TEST_ONLY_CLAIRE', actor: 'CLAIRE', counterpart: null, day: 24 }), ctl.registerIncident(null), ctl.applyRecovery(done('T-C-1', 'SAM', 24, 'SAM')), ctl.applyRecovery(done('NOPE', 'SAM', 24, 'SAM')), ctl.applyRecovery(Object.assign(done('T-C-1', 'SAM', 24, 'SAM'), { bonus: 1 }))];
  const sameAfterBad = J(ctl.read()) === J(afterR1), n3 = notes.length, l3 = logs.length;
  DEFS.TEST_ONLY_LATE = { actor: 'CLAIRE', counterpart: null, delta: -1 }; opts.bounds.max = 99; opts.bounds.min = -50; const late = ctl.registerIncident(occ('T-C-6', 'TEST_ONLY_LATE', 'CLAIRE', null, 24)); delete DEFS.TEST_ONLY_LATE; opts.bounds.max = B.max; opts.bounds.min = B.min;
  const callerDefs = ctl.registerIncident(occ('T-C-7', 'TEST_ONLY_X', 'CLAIRE', null, 24), { definitions: { TEST_ONLY_X: { actor: 'CLAIRE', counterpart: null, delta: -1 } } });
  const x = ctl.read(); x.shared.morale.value = 0; x.shared.incidents.length = 0; x.world.hidden = {}; const mm = ctl.morale(); mm.value = 0;
  const ctl25 = K.isolatedController(adv(ctl.read(), 25), { bounds: B, definitions: DEFS, notify: d => notes.push(C(d)), log: (t, d) => logs.push([t, C(d)]) }), n4 = notes.length;
  const rec = ctl25.applyRecovery(done('T-C-1', 'SAM', 25, 'SAM')), recState = ctl25.read(), rec2 = ctl25.applyRecovery(done('T-C-1', 'SAM', 25, 'SAM')), n5 = notes.length;
  o.ctl = { r1, afterR1: [afterR1.shared.morale.value, afterR1.shared.incidents], n1, l1, firstNote: notes[0], firstLog: logs[0], r1b, r1c, n2, l2, sameAfterDup, bad: bad.map(r => [r.ok, r.changed, r.status, r.reason]), sameAfterBad, n3, l3, late: late.reason, callerDefs: callerDefs.reason,
    copies: [ctl.morale().value, ctl.read().shared.incidents.length, Object.keys(ctl.read().world.hidden).length > 0], liveSame: J(K.active()) === frozen, startSame: t0 === frozen, resultKeys: Object.keys(r1).sort().join(','), noteKeys: [...new Set(notes.map(n => Object.keys(n).sort().join(',')))], logKeys: [...new Set(logs.map(l => l[0] + ':' + Object.keys(l[1]).sort().join(',')))],
    leak: hidden.filter(v => J(notes).includes(v) || J(logs).includes(v) || J(r1).includes(v) || J(ctl.playerView()).includes(v)), viewHasWorld: 'world' in ctl.playerView(), rec, recState: [recState.shared.morale.value, recState.shared.incidents], rec2: [rec2.ok, rec2.changed, rec2.status, rec2.reason, rec2.restored], n4, n5, lastNote: notes[notes.length - 1],
    gameLog: logN('campaign_transaction'), methods: Object.keys(ctl).sort(),
    invalid: [K.isolatedController(setMorale(act, 5.5), opts), K.isolatedController(setMorale(act, 11), opts), K.isolatedController(setMorale(act, -1), opts), K.isolatedController((() => { const s = C(act); s.shared.incidents.push({ id: 'X' }); return s; })(), opts),
      K.isolatedController((() => { const s = C(afterR1); s.shared.incidents[0].actor = 'toString'; return s; })(), opts), K.isolatedController(act, { bounds: { min: 0, max: 0 } }), K.isolatedController(act, {}), K.isolatedController(null, opts), K.isolatedController(act)].map(c => c === null) };
  // E · zero-delta through the mechanism
  const zn = [], zc = K.isolatedController(act, { bounds: B, definitions: DEFS, notify: d => zn.push(C(d)) }), z1 = zc.registerIncident(occ('T-Z-1', 'TEST_ONLY_ZERO', 'SAM', 'MAREK', 24)), zs = zc.read(), z1b = zc.registerIncident(occ('T-Z-1', 'TEST_ONLY_ZERO', 'SAM', 'MAREK', 24)), z2 = zc.registerIncident(occ('T-Z-2', 'TEST_ONLY_CLAIRE', 'CLAIRE', null, 24));
  const zc25 = K.isolatedController(adv(zs, 25), { bounds: B, definitions: DEFS, notify: d => zn.push(C(d)) }), zel = [K.recoveryEligibility(zs)[0].eligible_by_date, K.recoveryEligibility(zc25.read())[0].eligible_by_date], zr = zc25.applyRecovery(done('T-Z-1', 'SAM', 25, 'SAM')), zrs = zc25.read(), zr2 = zc25.applyRecovery(done('T-Z-1', 'SAM', 25, 'SAM'));
  o.zero = { z1, state: [zs.shared.morale.value, zs.shared.incidents], z1b: [z1b.ok, z1b.changed, z1b.status], z2: [z2.status, z2.reason], notes: zn, zel, zr, zrs: [zrs.shared.morale.value, zrs.shared.incidents], zr2: [zr2.status, zr2.reason, zr2.restored], liveSame: J(K.active()) === frozen };
  o.end = { same: J(K.active()) === frozen, persistent: [P.crew_morale, P.morale_events.slice()], show: show(), storage: Object.keys(localStorage).filter(k => /incident|campaign/i.test(k) || /"incidents"|actualMoraleLoss|northlight\.campaign|TEST_ONLY/.test(localStorage.getItem(k))), scene: Voyage.state.scene,
    board: !document.getElementById('cb').hidden && document.getElementById('cb').getClientRects().length > 0, text: document.body.innerText.toLowerCase() };
  return o; })(); })()"""

with sync_playwright() as p:
    br = p.chromium.launch()
    # ── Page 1 · a fresh Day 23 start, ordinary motion: the legacy authority, then the display on a stand-in ───────────
    cx = br.new_context(viewport={'width': 1440, 'height': 900}, reduced_motion='no-preference'); pg = cx.new_page(); errs1 = []
    pg.on('pageerror', lambda e: errs1.append(str(e)))
    pg.add_init_script("window.__ev = []; window.addEventListener('voyage:campaign', e => window.__ev.push(JSON.parse(JSON.stringify(e.detail))));")
    pg.goto(URL + '?start=d23_brief#en'); pg.wait_for_timeout(600)
    a = pg.evaluate("(() => {" + FIX + SHOW + r"""
      const K = VoyageCampaign, P = Voyage.persistent, o = { start: show(), persistent: [P.crew_morale, P.morale_events.slice()], active: K.isActive(), canon: K.morale(), snapKeys: Object.keys(M.snapshot()).sort(), cfg: [M.config.min, M.config.max, M.config.start, M.config.bands] };
      o.early = K.commitIncident(occ('T-EARLY', 'TEST_ONLY_SAM', 'SAM', 'MAREK', 23)); o.earlyActive = [K.isActive(), K.active(), logN('campaign_transaction')];
      o.retired = [M.apply('D23_MAREK_INTERRUPTED'), M.apply('D23_MAREK_EXTRA_WORK'), M.value, logN('morale_retired_ignored')];
      o.peach = M.apply('D22_PEACHES_SHARED'); o.afterPeach = { show: show(), persistent: [P.crew_morale, P.morale_events.slice()], hist: M.events.map(e => [e.id, e.delta, e.before, e.after]), again: M.apply('D22_PEACHES_SHARED'), value: M.value, logs: [logN('morale_event'), logN('morale_repeat_ignored'), logN('morale_legacy_refused')], ev: window.__ev.length };
      return o; })()""")
    pg.wait_for_timeout(1400)   # let the bar's pulse from the Day 22 event end
    b = pg.evaluate("(() => {" + FIX + SHOW + r"""
      const K = VoyageCampaign, real = K, base = setMorale(K.snapshotNow(), 6), o = { gameLogBefore: logN('campaign_transaction') };
      window.__real = real; window.__notes = [];
      const mk = st => real.isolatedController(st, { bounds: B, definitions: DEFS, notify: d => { window.__notes.push(C(d)); window.dispatchEvent(new CustomEvent('voyage:campaign', { detail: d })); } });
      window.__ctl = mk(base); window.__mk = mk; window.__base = base;
      // THE TEST'S STAND-IN (see the header): only isActive() and morale() are answered by the isolated controller.
      window.VoyageCampaign = Object.assign({}, real, { isActive: () => true, morale: () => window.__ctl.morale() });
      VoyageHud.show('voyage'); window.dispatchEvent(new CustomEvent('voyage:campaign', { detail: { type: 'TEST_SWITCH', day: 23, morale_changed: true } }));
      o.six = show(); return o; })()""")
    pg.wait_for_timeout(1400)
    c = pg.evaluate("(() => {" + FIX + SHOW + r"""
      const o = {}; const z = window.__ctl.registerIncident(occ('T-P-Z', 'TEST_ONLY_ZERO', 'SAM', 'MAREK', 23)); o.zero = { r: [z.ok, z.changed, z.status, z.morale_changed, z.incident], show: show(), note: window.__notes[window.__notes.length - 1], incidents: window.__ctl.read().shared.incidents.length };
      window.__ctl = window.__mk(window.__base); const r = window.__ctl.registerIncident(occ('T-P-1', 'TEST_ONLY_SAM', 'SAM', 'MAREK', 23)); o.five = { r: [r.ok, r.changed, r.status, r.morale_changed], show: show(), note: window.__notes[window.__notes.length - 1] };
      Voyage.persistent.crew_morale = 9; M.draw(); o.staleLegacy = { show: show(), persistent: Voyage.persistent.crew_morale }; Voyage.persistent.crew_morale = 7;
      o.legacyApply = [M.apply('D22_WHOLE_SONG_HEARD'), Voyage.persistent.crew_morale, Voyage.persistent.morale_events.slice(), M.events.length, logN('morale_legacy_refused'), M.value];
      return o; })()""")
    pg.wait_for_timeout(1400)
    d = pg.evaluate("(() => {" + FIX + SHOW + r"""
      const o = {}; window.__ctl = window.__mk(setMorale(window.__base, 5)); const r = window.__ctl.registerIncident(occ('T-P-3', 'TEST_ONLY_BIG', 'MAREK', null, 23)); o.two = { r: [r.ok, r.status, r.morale_changed, r.incident && r.incident.actualMoraleLoss], show: show() };
      window.__ctl = window.__mk(setMorale(window.__base, 3)); window.dispatchEvent(new CustomEvent('voyage:campaign', { detail: { type: 'TEST_SWITCH', day: 23, morale_changed: true } })); o.three = show();
      window.__ctl = window.__mk(setMorale(window.__base, 0)); window.dispatchEvent(new CustomEvent('voyage:campaign', { detail: { type: 'TEST_SWITCH', day: 23, morale_changed: true } })); o.zeroVal = show();
      window.__ctl = window.__mk(setMorale(window.__base, 10)); window.dispatchEvent(new CustomEvent('voyage:campaign', { detail: { type: 'TEST_SWITCH', day: 23, morale_changed: true } })); o.ten = show();
      window.__ctl = window.__mk(setMorale(window.__base, 2)); window.dispatchEvent(new CustomEvent('voyage:campaign', { detail: { type: 'TEST_SWITCH', day: 23, morale_changed: true } })); o.twoAgain = show();
      return o; })()""")
    pg.evaluate("Voyage.setLanguage('zh', 'test')"); pg.wait_for_timeout(300)
    zh = pg.evaluate("(() => {" + FIX + SHOW + "const o = { two: show() }; window.__ctl = window.__mk(setMorale(window.__base, 5)); window.dispatchEvent(new CustomEvent('voyage:campaign', { detail: { type: 'TEST_SWITCH', day: 23, morale_changed: true } })); o.five = show(); window.__ctl = window.__mk(setMorale(window.__base, 6)); window.dispatchEvent(new CustomEvent('voyage:campaign', { detail: { type: 'TEST_SWITCH', day: 23, morale_changed: true } })); o.six = show(); window.__ctl = window.__mk(setMorale(window.__base, 2)); window.dispatchEvent(new CustomEvent('voyage:campaign', { detail: { type: 'TEST_SWITCH', day: 23, morale_changed: true } })); return o; })()")
    pg.evaluate("Voyage.setLanguage('en', 'test')"); pg.wait_for_timeout(300)
    e = pg.evaluate("(() => {" + FIX + SHOW + r"""
      const o = { enAgain: show() };
      window.VoyageCampaign = window.__real; window.dispatchEvent(new CustomEvent('voyage:campaign', { detail: { type: 'TEST_SWITCH', day: 23, morale_changed: true } }));   // the stand-in is removed
      o.restored = { show: show(), active: VoyageCampaign.isActive(), canon: VoyageCampaign.morale(), realActive: VoyageCampaign.active(), persistent: [Voyage.persistent.crew_morale, Voyage.persistent.morale_events.slice()], gameLog: logN('campaign_transaction'), registry: VoyageCampaign.INCIDENT_DEFS,
        storage: Object.keys(localStorage).filter(k => /TEST_ONLY|incident/i.test(k + localStorage.getItem(k))) };
      o.song = [M.apply('D22_WHOLE_SONG_HEARD'), M.value, show().word]; return o; })()""")
    DIG = lambda sh: any(ch.isdigit() for ch in sh['readable']) or any(x in sh['readable'] for x in ('+', '%', 'T-P', 'TEST_ONLY', 'undefined', 'NaN'))
    AGREE = lambda sh, band, word: sh['band'] == band and sh['word'] == word and sh['panelOpen'] and sh['panelBand'] == band and sh['panelWord'] == word and sh['width'] == sh['panelWidth'] and sh['aria'].endswith(': ' + word) and sh['api'][1] == band
    s0 = a['start']
    ck('A Day 23 starts with morale 6 from the legacy authority: Cohesive, persistent 6, no Campaign State yet (morale() is null)', s0['api'] == [6, 'cohesive', 'LEGACY', 6, 'LEGACY'] and s0['word'] == 'Cohesive' and a['persistent'] == [6, []] and a['active'] is False and a['canon'] is None and a['cfg'] == [0, 10, 6, {'cohesive': 6, 'strained': 3}], s0['api'])
    ck('snapshot() keeps every earlier field (value, start, min, max, provisional, events) and adds `authority`', a['snapKeys'] == sorted(['value', 'authority', 'start', 'min', 'max', 'provisional', 'events']), a['snapKeys'])
    ck('C before the handoff the live command does nothing: refused NOT_ACTIVE, still no active state; the refusal is logged once, without a state', a['early']['ok'] is False and a['early']['changed'] is False and a['early']['status'] == 'refused' and a['early']['reason'] == 'NOT_ACTIVE' and a['earlyActive'] == [False, None, 1], [a['early'], a['earlyActive']])
    ck('F before the handoff retired Day 23 effects stay blocked (value 6, logged as retired)', a['retired'] == [False, False, 6, 2], a['retired'])
    ap = a['afterPeach']
    ck('F before the handoff a Day 22 event still works through the legacy path: 6 -> 7 in persistent, history recorded, bar pulses up, once only; no Campaign event is sent', a['peach'] is True and ap['persistent'] == [7, ['D22_PEACHES_SHARED']] and ap['hist'] == [['D22_PEACHES_SHARED', 1, 6, 7]] and ap['show']['api'][:3] == [7, 'cohesive', 'LEGACY'] and ap['show']['pulse'] == [True, False] and ap['again'] is False and ap['value'] == 7 and ap['logs'] == [1, 1, 0] and ap['ev'] == 0, ap)
    # D · presentation on the stand-in
    ck('D value 6 displays Cohesive: top bar, Voyage panel (open) and the public getters agree, read from the canonical source (not persistent, which is 7)', AGREE(b['six'], 'cohesive', 'Cohesive') and b['six']['api'] == [6, 'cohesive', 'CAMPAIGN', 6, 'CAMPAIGN'] and b['six']['tip'] == 'About where it was at the start.' and b['six']['panelNote'] == b['six']['tip'] and b['six']['width'] == '60%', b['six'])
    z = c['zero']
    ck('E a zero-delta Incident through the mechanism: one Pending record, a change is announced with morale_changed false, the display stays Cohesive and the bar does NOT pulse', z['r'][:4] == [True, True, 'applied', False] and z['r'][4]['actualMoraleLoss'] == 0 and z['r'][4]['status'] == 'PENDING' and z['incidents'] == 1 and z['note'] == {'type': 'INCIDENT_REGISTER', 'day': 23, 'morale_changed': False} and AGREE(z['show'], 'cohesive', 'Cohesive') and z['show']['pulse'] == [False, False] and z['show']['width'] == '60%', z)
    f = c['five']
    ck('D updating canonical morale 6 -> 5 refreshes both at once, with no scene change, reload or reopening: Strained in the top bar and in the open panel, bar pulses down', f['r'] == [True, True, 'applied', True] and f['note'] == {'type': 'INCIDENT_REGISTER', 'day': 23, 'morale_changed': True} and AGREE(f['show'], 'strained', 'Strained') and f['show']['api'] == [5, 'strained', 'CAMPAIGN', 5, 'CAMPAIGN'] and f['show']['width'] == '50%' and f['show']['pulse'] == [False, True] and f['show']['tip'] == 'Lower than at the start.', f)
    ck('B an old legacy value cannot override the canonical one: persistent set to 9 and redrawn, the display and getters still say Strained / 5', AGREE(c['staleLegacy']['show'], 'strained', 'Strained') and c['staleLegacy']['show']['api'][0] == 5 and c['staleLegacy']['persistent'] == 9, c['staleLegacy'])
    ck('B the legacy apply() is refused while a Campaign State is the authority: nothing changes in persistent, in the history or in the value; logged as morale_legacy_refused', c['legacyApply'] == [False, 7, ['D22_PEACHES_SHARED'], 1, 1, 5], c['legacyApply'])
    ck('D value 2 displays Divided (5 -> 2 by a transition); 3 Strained, 0 Divided, 10 Cohesive: the bands are 6-10 / 3-5 / 0-2', d['two']['r'] == [True, 'applied', True, 3] and AGREE(d['two']['show'], 'divided', 'Divided') and d['two']['show']['width'] == '20%' and AGREE(d['three'], 'strained', 'Strained') and AGREE(d['zeroVal'], 'divided', 'Divided') and d['zeroVal']['width'] == '0%' and AGREE(d['ten'], 'cohesive', 'Cohesive') and d['ten']['width'] == '100%' and AGREE(d['twoAgain'], 'divided', 'Divided'), d)
    ck('D switching language keeps the right status in both places: 分裂 at 2, 紧张 at 5, 齐心 at 6; back in English: Divided', AGREE(zh['two'], 'divided', '分裂') and AGREE(zh['five'], 'strained', '紧张') and AGREE(zh['six'], 'cohesive', '齐心') and zh['two']['tipH'] == '船员士气' and AGREE(e['enAgain'], 'divided', 'Divided') and e['enAgain']['tipH'] == 'Crew morale', [zh['two']['word'], zh['five']['word'], zh['six']['word'], e['enAgain']['word']])
    shows = [b['six'], z['show'], f['show'], d['two']['show'], d['three'], d['zeroVal'], d['ten'], zh['two'], zh['five'], zh['six'], e['enAgain']]
    ck(f'D no number, sign, percentage, Incident id or story id in anything a player can read or hear ({len(shows)} states: label, word, tooltip, aria-label, title, panel row)', not any(DIG(s) for s in shows), [s['readable'] for s in shows if DIG(s)])
    rs = e['restored']
    ck('the stand-in is gone again: the real module is back, still not active, legacy 7 Cohesive on screen; the game log, registry and storage never saw a synthetic Incident', rs['active'] is False and rs['canon'] is None and rs['realActive'] is None and rs['show']['api'] == [7, 'cohesive', 'LEGACY', 7, 'LEGACY'] and rs['persistent'] == [7, ['D22_PEACHES_SHARED']] and rs['gameLog'] == b['gameLogBefore'] == 1 and rs['registry'] == {} and rs['storage'] == [], rs)
    ck('F and the legacy path works again once nothing is active (second Day 22 event: 7 -> 8)', e['song'] == [True, 8, 'Cohesive'], e['song'])
    ck('page 1: no page errors', not errs1, errs1)
    cx.close()

    # ── Page 2 · a played Day 23, the real handoff, the real stored state ───────────────────────────────────────────
    cx, pg, errs, pl = play(br)
    o = pg.evaluate(LIVE)
    ck('A a played Day 23: morale 6 at the start and after Marek is reassigned (sea-chest interrupted, Hold 2 re-secured): no morale event, legacy authority throughout', pl['start']['value'] == 6 and pl['start']['authority'] == 'LEGACY' and pl['start']['word'] == 'Cohesive' and pl['after_reassign'] == {'value': 6, 'authority': 'LEGACY', 'events': 0, 'persistent': [6, []], 'flags': [True, True]}, pl['after_reassign'])
    ec = pl['end_card']
    ck('B on the Day 23 end card (settled, route committed, Day 24 not entered) the legacy value is still the authority and nothing has been announced; the live command is refused NOT_ACTIVE', ec['value'] == 6 and ec['authority'] == 'LEGACY' and ec['active'] is False and ec['morale'] is None and ec['ev'] == 0 and ec['snap']['authority'] == 'LEGACY' and ec['early']['reason'] == 'NOT_ACTIVE' and ec['stillInactive'] is False, ec)
    od = o['ordinary']
    ck('A the handoff happened exactly once, by entering Day 24: one DAY_HANDOFF announcement (morale_changed false), status active, 1 attempt', od['ev'] == [{'type': 'DAY_HANDOFF', 'day': 24, 'morale_changed': False}] and od['status']['active'] is True and od['status']['day'] == 24 and od['status']['attempts'] == 1, [od['ev'], od['status']])
    ck('A ordinary play made no Incident, no Recovery and no morale event: incidents empty, morale 6, events_applied empty; Core progress, Daily Tasks, commitments and the reassignment as before', od['incidents'] == [] and od['value'] == 6 and od['events'] == [] and od['moraleEvents'] == 0 and od['legacyRefused'] == 0 and od['reassign'] is True and od['marek'] == 'SEA_CHEST' and od['sea'] is False and od['hold2'] is True and od['daily'] == [['DONE', True, True], ['DONE', True, True]], od)
    ck('7 ordinary Day 23-24 play logged one campaign_transaction only because this test called the live command on the end card; nothing else', od['tx'] == 1, od['tx'])
    af = o['after']
    ck('B after the handoff morale is read from the Campaign State: value, band, snapshot and the top bar agree with active().shared.morale.value; persistent stays as Day 23 left it', af['show']['api'] == [6, 'cohesive', 'CAMPAIGN', 6, 'CAMPAIGN'] and af['show']['word'] == 'Cohesive' and af['canon'] == {'value': 6} and af['same'] and af['persistent'] == [6, []] and af['snap']['events'] == [] and af['show']['pulse'] == [False, False], af)
    sl = o['stale']
    ck('B an old legacy reference cannot override it: persistent.crew_morale set to 2 and redrawn, the display still says Cohesive and every getter 6', sl['show']['word'] == 'Cohesive' and sl['show']['band'] == 'cohesive' and sl['value'] == 6 and sl['band'] == 'cohesive' and sl['canon'] == 6 and sl['active'] == 6, sl)
    lg = o['legacy']
    ck('5 after the handoff the legacy apply() is refused explicitly, by direct call and by scene action: neither persistent nor the Campaign State changes; retired and unknown ids keep their own refusals; no morale_event is written', lg['ok'] == [False, False] and lg['retired'] is False and lg['unknown'] is False and lg['unchanged'] and lg['logs'] == [3, 1, 1, 0, 0] and lg['last'] == [['D22_PEACHES_SHARED', 'CAMPAIGN_STATE_ACTIVE'], ['D22_WHOLE_SONG_HEARD', 'CAMPAIGN_STATE_ACTIVE'], ['D22_PEACHES_SHARED', 'CAMPAIGN_STATE_ACTIVE']] and lg['show']['word'] == 'Cohesive', lg)
    rh = o['rehandoff']
    ck('B a repeated handoff does not reset or re-apply anything: ALREADY_ACTIVE, morale 6, state identical, no second announcement', rh == {'flags': [True, False, 'ALREADY_ACTIVE'], 'value': 6, 'ev': 1, 'same': True}, rh)
    ck('B reading cannot change the state: altering what active(), morale(), snapshot() and playerView() return changes nothing', o['reads'] == {'same': True, 'value': [6, 6, 6, 6], 'show': 'Cohesive'}, o['reads'])
    lv = o['live']
    ck('4 the one live command uses the production registry only: a TEST_ONLY story, a zero-delta one, a retired id, extra arguments carrying definitions, and an occurrence carrying a state are all refused; the stored state is byte-for-byte unchanged',
       [(r['ok'], r['changed'], r['status'], r['reason']) for r in lv['results']] == [(False, False, 'refused', 'STORY_NOT_APPROVED')] * 4 + [(False, False, 'refused', 'INVALID_OCCURRENCE'), (False, False, 'refused', 'STORY_NOT_APPROVED'), (False, False, 'refused', 'STORY_NOT_APPROVED')] and lv['same'] and lv['registry'] == [{}, 'STORY_NOT_APPROVED'] and lv['arity'] == 1, lv['results'])
    ck('4 [Save/Load stage 1] restoreAtBoot() is not a setter: it has no parameters, and on an ordinary page (not resuming from a boot record) it refuses, with or without an argument, and the active state is untouched', lv['restoreGuard'] == [0, False, 'NOT_RESUMING', False, 'NO_ARGUMENTS_ACCEPTED', True], lv['restoreGuard'])
    ck('4 a refused command shows nothing: no announcement, display still Cohesive, persistent untouched', lv['ev'] == 0 and lv['show']['word'] == 'Cohesive' and lv['show']['pulse'] == [False, False] and lv['persistent'] == [6, []], lv['show'])
    ck('7 telemetry: each distinct refusal is logged once (the repeated one is not logged again) with transaction, id, day, status, reason and (Phase 4.2) the ledger id txn, and nothing else; no state and no hidden value in the log',
       lv['txNew'] == 5 and lv['tx'] == [['INCIDENT_REGISTER', 'T-EARLY', None, 'refused', 'NOT_ACTIVE'], ['INCIDENT_REGISTER', 'T-LIVE-1', 24, 'refused', 'STORY_NOT_APPROVED'], ['INCIDENT_REGISTER', 'T-LIVE-2', 24, 'refused', 'STORY_NOT_APPROVED'], ['INCIDENT_REGISTER', None, 24, 'refused', 'INVALID_OCCURRENCE'], ['INCIDENT_REGISTER', 'T-LIVE-4', 24, 'refused', 'STORY_NOT_APPROVED'], ['INCIDENT_REGISTER', 'T-LIVE-5', 24, 'refused', 'STORY_NOT_APPROVED']]
       and set(lv['txKeys']) == {'day,id,reason,status,transaction,txn'} and lv['leak'] == [] and lv['stateInLog'] is False, [lv['tx'], lv['txKeys']])
    ck('4 production callers get no way to install a state: the only function that can reach the stored state is commitIncident (handoffToDay24 creates it once); there is no live Recovery command. [Save/Load stage 1] restoreAtBoot is the one reviewed addition: it takes no state (see the next check and tests/save_load_mrf.py). [Phase 4.2] commitDispatch takes an opportunity name and a plan, never a state or definitions (tests/campaign_dispatch.py); commitSettlement takes the name of the settlement and commitAdvance nothing (tests/day24_loop.py); commitWatch takes a context name, commitNoon and commitRadio the player\'s answer (tests/day24_dynamic.py). [Final review 11-30] commitBriefing takes the name of the morning report and commitStageHandover nothing (tests/final_review.py). [Schema 6] commitInnerScenario, commitGull and commitLocalRadio take a fixture name, a passage step or a radio record id, commitWaterPlan a plan mode, commitDay26Handoff nothing (tests/inner_route_state.py)', lv['writers'] == ['applyRecovery', 'commitAdvance', 'commitBriefing', 'commitDay26Handoff', 'commitDispatch', 'commitGull', 'commitIncident', 'commitInnerScenario', 'commitLocalRadio', 'commitNoon', 'commitPhoto', 'commitRadio', 'commitSettlement', 'commitStageHandover', 'commitWatch', 'commitWaterPlan', 'registerIncident', 'restoreAtBoot'] and lv['noRecovery'] == ['undefined'] * 3 and 'isolatedController' in lv['fns'], lv['writers'])
    ct = o['ctl']; I1 = {'id': 'T-C-1', 'actor': 'SAM', 'counterpart': 'MAREK', 'storyId': 'TEST_ONLY_SAM', 'day': 24, 'actualMoraleLoss': 1, 'status': 'PENDING'}
    ck('C isolated controller: a valid transition replaces ITS state (morale 6 -> 5, one Pending record), announces once and logs once; the real stored state is untouched', ct['startSame'] and ct['r1']['ok'] and ct['r1']['changed'] and ct['r1']['status'] == 'applied' and ct['r1']['morale_changed'] is True and ct['r1']['incident'] == I1 and ct['afterR1'] == [5, [I1]] and ct['n1'] == 1 and ct['l1'] == 1
       and ct['firstNote'] == {'type': 'INCIDENT_REGISTER', 'day': 24, 'morale_changed': True} and ct['firstLog'] == ['campaign_transaction', {'transaction': 'INCIDENT_REGISTER', 'id': 'T-C-1', 'day': 24, 'status': 'applied', 'reason': None, 'txn': 'incident:T-C-1'}] and ct['liveSame'], [ct['r1'], ct['firstLog']])
    ck('C a duplicate transition has no repeated effect: no_change both times, state identical, no second announcement, logged once', ct['r1b']['status'] == 'no_change' and ct['r1b']['changed'] is False and ct['r1b']['ok'] is True and ct['r1c']['status'] == 'no_change' and ct['sameAfterDup'] and ct['n2'] == 1 and ct['l2'] == 2, [ct['r1b'], ct['n2'], ct['l2']])
    ck('C invalid transitions are rejected without mutation: unapproved story (twice), daily limit, wrong day, unconfirmed, no occurrence, same-day Recovery, unknown Incident, Recovery with a bonus', ct['bad'] == [[False, False, 'refused', 'STORY_NOT_APPROVED']] * 2 + [[False, False, 'refused', 'DAILY_INCIDENT_LIMIT'], [False, False, 'refused', 'INVALID_DAY'], [False, False, 'refused', 'OCCURRENCE_NOT_CONFIRMED'], [False, False, 'refused', 'INVALID_OCCURRENCE'], [False, False, 'refused', 'SAME_DAY_RECOVERY'], [False, False, 'refused', 'UNKNOWN_INCIDENT'], [False, False, 'refused', 'RECOVERY_CANNOT_GRANT_BONUS']]
       and ct['sameAfterBad'] and ct['n3'] == 1 and ct['l3'] == 2 + 8, [ct['bad'], ct['l3']])
    ck('C definitions and bounds are fixed when the controller is made: changing the objects handed in afterwards, or passing definitions with the call, authorizes nothing', ct['late'] == 'STORY_NOT_APPROVED' and ct['callerDefs'] == 'STORY_NOT_APPROVED', [ct['late'], ct['callerDefs']])
    ck('C a controller cannot be built on an invalid morale value (5.5, 11, -1), an invalid Incident record, an inherited name as actor, bad or missing bounds, or no state', ct['invalid'] == [True] * 9, ct['invalid'])
    ck('C reads are copies and hidden information stays isolated: changing read() / morale() changes nothing; announcements carry type, day, morale_changed only; log records carry no state; results, the player view, announcements and logs hold no hidden value', ct['copies'] == [5, 1, True] and ct['noteKeys'] == ['day,morale_changed,type'] and ct['logKeys'] == ['campaign_transaction:day,id,reason,status,transaction,txn'] and ct['leak'] == [] and ct['viewHasWorld'] is False
       and ct['resultKeys'] == 'changed,dispatch,errors,incident,morale_changed,ok,reason,restored,results,status,txn' and ct['methods'] == ['advance', 'applyRecovery', 'briefing', 'day26', 'dispatch', 'gull', 'innerScenario', 'isActive', 'localRadio', 'morale', 'noon', 'photo', 'playerView', 'radio', 'read', 'registerIncident', 'settle', 'stageHandover', 'watch', 'waterPlan'], [ct['noteKeys'], ct['logKeys'], ct['resultKeys'], ct['methods']])
    ck('C on a simulated next day a confirmed synthetic Recovery is one more transition: restored 1, morale 5 -> 6, RECOVERED, announced once; a repeat is refused and announces nothing; isolated controllers never write to the game log', ct['rec']['status'] == 'applied' and ct['rec']['restored'] == 1 and ct['rec']['morale_changed'] is True and ct['recState'] == [6, [dict(I1, status='RECOVERED')]] and ct['rec2'] == [False, False, 'refused', 'ALREADY_RECOVERED', 0] and ct['n5'] == ct['n4'] + 1
       and ct['lastNote'] == {'type': 'INCIDENT_RECOVER', 'day': 25, 'morale_changed': True} and ct['gameLog'] == 7, [ct['rec'], ct['rec2'], ct['gameLog']])
    zz = o['zero']; Z1 = {'id': 'T-Z-1', 'actor': 'SAM', 'counterpart': 'MAREK', 'storyId': 'TEST_ONLY_ZERO', 'day': 24, 'actualMoraleLoss': 0, 'status': 'PENDING'}
    ck('E zero-delta through the mechanism: one Pending record with loss 0, morale stays 6, the change is announced with morale_changed false; a duplicate creates nothing; a second Incident that day is refused', zz['z1']['status'] == 'applied' and zz['z1']['morale_changed'] is False and zz['z1']['incident'] == Z1 and zz['state'] == [6, [Z1]] and zz['z1b'] == [True, False, 'no_change'] and zz['z2'] == ['refused', 'DAILY_INCIDENT_LIMIT'] and zz['notes'][0] == {'type': 'INCIDENT_REGISTER', 'day': 24, 'morale_changed': False}, zz)
    ck('E it is date-eligible from the next (simulated) day, and a confirmed synthetic Recovery completes with restored 0: RECOVERED, morale still 6, morale_changed false; a repeat is refused', zz['zel'] == [False, True] and zz['zr']['status'] == 'applied' and zz['zr']['restored'] == 0 and zz['zr']['morale_changed'] is False and zz['zrs'] == [6, [dict(Z1, status='RECOVERED')]] and zz['zr2'] == ['refused', 'ALREADY_RECOVERED', 0] and zz['notes'][1] == {'type': 'INCIDENT_RECOVER', 'day': 25, 'morale_changed': False} and zz['liveSame'], zz)
    en = o['end']
    ck('F after all of it the real stored state is byte-for-byte what the handoff made: no Incident, morale 6; persistent 6; Cohesive on screen; no Campaign State, Incident record or test story id in storage (the Day 23 run record and session log are stored as before)', en['same'] and en['persistent'] == [6, []] and en['show']['word'] == 'Cohesive' and en['show']['api'][:3] == [6, 'cohesive', 'CAMPAIGN'] and en['storage'] == [], [en['same'], en['persistent'], en['storage']])
    ck('F Day 24 is still the scenic opening: no board, and no Incident, Recovery or test wording anywhere a player can read', en['scene'].startswith('d24_') and not en['board'] and not any(w in en['text'] for w in ('incident', 'recovery', 'test_only', 't-live', 't-c-')), en['scene'])
    ck('page 2: no page errors', not errs, errs)
    cx.close(); br.close()
print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
