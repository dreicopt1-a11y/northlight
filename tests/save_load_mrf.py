"""Save/Load stage 1: the Minimal Resume Foundation (docs/save-load-architecture.md, sections 5, 6.1, 6.2, 8.4).

E  the engine: frames, goto ending its list, checkpoint placement, Scene.restore for a rest and a marker cursor
   (on scenes registered by the test: no production scene carries a checkpoint).
R  a real close and reopen: Day 23 is played to the Day 24 opening, a TEST FIXTURE is written from the page, the
   browser is closed completely and started again on the same profile, and the page resumes from the fixture.
V  every way the record can be wrong is refused before anything is applied (each on a newly loaded page).

A fixture is assembled by this test. It is not a player save: the game cannot write one yet, and nothing here shows
that Save / Continue works for a player."""
import json, pathlib, shutil, tempfile
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
exec(open(HERE / '_helpers.py').read())
KEY = 'northlight.test.fixture'
FIX = URL + '?fixture=1#en'
K = 'VoyageCampaign'
# test scenes, registered in the page before the session starts
SCENES = """() => { const S = Voyage.content.scenes, base = { period: 'present', day: 'Day 30', place: 'Test', time: '10:00 ST', art: S.d23_mess.art, audio: {}, actors: [] };
  window.__probe = []; window.__sink = [];
  Voyage.registerAction('probe', tag => { window.__probe.push([tag, Voyage.frames().map(f => f.kind + ':' + (f.list || '')).join('>')]); });
  Voyage.onCheckpoint(c => window.__sink.push(c));
  S.t_a = Object.assign({}, base, { onFirstEnter: [{ set: { a_first: true } }, { probe: 'a.first' }, { run2: [{ probe: 'a.nested' }, { checkpoint: 'cp_nested' }] }, { goto: 't_b' }, { set: { after_goto: true } }, { probe: 'a.after_goto' }], onEnter: [{ set: { a_enter_after_goto: true } }],
    hotspots: [] });
  S.t_b = Object.assign({}, base, { onFirstEnter: [{ probe: 'b.first' }, { checkpoint: 'cp_b' }, { set: { b_first: true } }], onEnter: [{ probe: 'b.enter' }, { set: { b_enter: true } }],
    hotspots: [{ id: 'hs1', label: 'Test', rect: [10, 10, 20, 20], onClick: [{ probe: 'b.hotspot' }, { checkpoint: 'cp_hotspot' }, { set: { hs_done: true } }] }] });
  S.t_m = Object.assign({}, base, { onFirstEnter: [{ set: { m_before: true } }, { probe: 'm.before' }, { checkpoint: 'cp_m' }, { set: { m_after: true } }, { probe: 'm.after' }, { set: { m_other: true }, if: 'never_set' }], onEnter: [{ set: { m_enter: true } }, { probe: 'm.enter' }],
    hotspots: [{ id: 'hs_m', label: 'Test', rect: [10, 10, 20, 20], onClick: [{ set: { m_hs: true } }] }] });
  S.t_dup = Object.assign({}, base, { onFirstEnter: [{ checkpoint: 'cp_m' }, { checkpoint: 'cp_x' }, { checkpoint: 'cp_x' }], hotspots: [{ id: 'hsd', label: 'T', rect: [1, 1, 2, 2], onClick: [{ checkpoint: 'cp_in_hotspot' }] }] });
  Voyage.registerAction('run2', list => Voyage.run(list)); return Object.keys(S).filter(k => /^t_/.test(k)); }"""
EVS = "Voyage.log.events.map(e => e.type)"
def fresh(br, url):
    cx = br.new_context(viewport={'width': 1440, 'height': 900}, reduced_motion='reduce'); pg = cx.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e))); pg.goto(url); pg.wait_for_timeout(350); return cx, pg
REST = 'inner_d24_walk_bridge'
def play_to_day24(pg, plan, route='SHERRARD_SOUND'):
    pg.wait_for_timeout(300); pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); pg.click('#start button')
    until(pg, lambda s: s['scene'] == 'd23_bridge' and not s['busy'] and s['hs'] and not s['dlg'])
    pg.click('.hs[data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500)
    for c, tk in plan:
        pg.click(f'.cb-crew[data-crew="{c}"]'); pg.wait_for_timeout(60); pg.click(f'.cb-slot[data-task="{tk}"].can-drop:not(.is-filled) >> nth=0'); pg.wait_for_timeout(60)
    pg.click('[data-act="run"]'); pg.wait_for_timeout(200)
    if st(pg)['sheet']: pg.click('#cb-confirm [data-go]'); pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'report_mid'); pg.wait_for_timeout(600); pg.click('[data-act="continue"]'); pg.wait_for_timeout(300)
    s = until(pg, lambda s: s['board'] in ('revise', 'report_end'))
    if s['board'] == 'revise':
        pg.wait_for_timeout(500); pg.click('.cb-crew[data-crew="MAREK"]'); pg.wait_for_timeout(120); pg.click('.cb-slot[data-task="HOLD2"].can-drop >> nth=0'); pg.wait_for_timeout(200); pg.click('[data-act="confirm"]'); pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'report_end'); pg.wait_for_timeout(600); pg.click('#cb [data-act="continue"]'); pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'route', 1500); pg.wait_for_timeout(900)
    pg.click(f'button[data-route="{route}"]'); pg.wait_for_timeout(200); pg.click('[data-act="route_commit"]'); pg.wait_for_timeout(300); pg.click('#cb-confirm [data-go]')
    pg.wait_for_timeout(500); until(pg, lambda s: pg.evaluate("VoyageDays.S.d23.ended === true"), 2000); pg.wait_for_timeout(900)
    if pg.evaluate("!document.getElementById('cb-recap').hidden"): pg.click('#cb-recap [data-close]'); pg.wait_for_timeout(300)
    pg.click('#title [data-d24]'); pg.wait_for_function("/^d24_/.test(Voyage.state.scene || '')", timeout=60000)
    # [inner V1.4] Sherrard Sound's opening now leads into the playable day: the first place it rests is the free look in the
    # wheelhouse after the briefing (content/route-inner.js). The fixture is taken there, at rest.
    if route == 'SHERRARD_SOUND': until(pg, lambda s: s['scene'] == REST and not s['busy'] and s['hs'] and not s['dlg'], 1500)
    pg.wait_for_function("!Voyage.state.busy && Voyage.frames().length === 0", timeout=60000); pg.wait_for_timeout(500)
# The fixture, exactly as section 8.4 lists it: read through existing read-only access, the world cut to its five fields.
FIXTURE = """() => { const W = VoyageWorld, c = o => JSON.parse(JSON.stringify(o)), S = Voyage.state, K = VoyageCampaign;
  return { format: 'northlight.save', save_version: 1, origin: 'test-fixture', authority: 'CAMPAIGN',
    cursor: { kind: 'rest', scene: S.scene },
    engine: { flags: c(S.flags), visited: c(S.visited), clock: c(S.clock), artPatch: c(S.artPatch), actorPatch: c(S.actorPatch), availSeen: c(S.availSeen), docs: c(S.docs), onboarding: c(S.onboarding), guide: null, guideNext: null },
    world: { seed: W.seed, seedFixed: W.seedFixed, roll: W.roll, hold2: W.hold2, source: W.source },
    persistent: c(Voyage.persistent), days: c(VoyageDays.S), campaign: JSON.parse(JSON.stringify(K.serialize(K.active()))),
    // [stage 2 contract] the four owner blocks every record must carry, each from its owner's own serializer
    cards: VoyageCards.serialize(), transactions: VoyageDays.ledger(), outbox: VoyageDays.outbox(), clock: { active_play_ms: Voyage.voyageNow() } }; }"""
LIVE = """() => { const K = VoyageCampaign; return { world: JSON.stringify(VoyageWorld), day23world: JSON.stringify(Day23.world), hidden: VoyageDays.S.d23.hidden.hold2, days: JSON.stringify(VoyageDays.S), persistent: JSON.stringify(Voyage.persistent),
  campaign: K.handoffStatus().active ? K.serialize(K.active()) : null, status: K.handoffStatus(), scene: Voyage.state.scene, started: Voyage.state.started, busy: Voyage.state.busy, ended: Voyage.state.ended, frames: Voyage.frames().length,
  session: Voyage.log.session, events: Voyage.log.events.map(e => [e.seq, e.type]), boot: { mode: VoyageBoot.mode, reason: VoyageBoot.reason, fixture: VoyageBoot.fixture }, morale: [VoyageMorale.value, VoyageMorale.band, VoyageMorale.authority || null],
  startCard: !document.getElementById('start').hidden, title: document.getElementById('title').hidden ? null : document.getElementById('title').innerText.replace(/\\s+/g, ' ').trim(), sceneDay: Voyage.day() }; }"""
INIT = """window.__win = []; ['voyage:campaign', 'voyage:restored'].forEach(n => window.addEventListener(n, e => window.__win.push([n, e.detail && e.detail.type || null, (window.Voyage && Voyage.log.events.length) || 0])));
  window.__pulse = 0; document.addEventListener('DOMContentLoaded', () => { const b = document.getElementById('hud-morale'); if (b) new MutationObserver(() => { if (b.classList.contains('is-up') || b.classList.contains('is-down')) window.__pulse++; }).observe(b, { attributes: true, attributeFilter: ['class'] }); });"""
def put(pg, fx): pg.evaluate("([k, v]) => localStorage.setItem(k, v)", [KEY, json.dumps(fx)])
def load(cx, url=FIX):
    pg = cx.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e))); pg.add_init_script(INIT); pg.goto(url); pg.wait_for_timeout(450); return pg
def variant(cx, base, change, url=FIX):
    """A newly loaded page on the fixture changed by `change`; returns (page, what resumeFromBoot answered, state after)."""
    fx = json.loads(json.dumps(base)); change(fx)
    pg = load(cx, URL + '#en'); put(pg, fx); pg.close()
    pg = load(cx, url); boot = pg.evaluate("({ mode: VoyageBoot.mode, reason: VoyageBoot.reason })")
    r = pg.evaluate("Voyage.resumeFromBoot()") if boot['mode'] == 'resume' else None
    pg.wait_for_timeout(250); return pg, boot, r, pg.evaluate(LIVE)
UNTOUCHED = lambda s: (not s['started']) and s['campaign'] is None and s['session'] is None and s['events'] == [] and s['startCard']
with sync_playwright() as p:
    br = p.chromium.launch()
    # ══ E · engine ═══════════════════════════════════════════════════════════════════════════════════
    cx, pg = fresh(br, URL + '?start=t_a#en'); names = pg.evaluate(SCENES)
    cps = pg.evaluate("Voyage.checkpoints()")
    cx2, pg2 = fresh(br, URL + '#en'); prod = pg2.evaluate("Voyage.checkpoints()"); cx2.close()
    # [stage 2] the production content now carries the ten approved markers (architecture §5.10) and nothing else
    APPROVED = [('p_replay_done', 'd22_wheelhouse_return'), ('d23_brief_open', 'd23_brief'), ('d23_1400_report', 'd23_1400'), ('d23_1410_decided', 'd23_1400'), ('d23_1730_results', 'd23_1730'), ('d23_1800_meridian', 'd23_1800'), ('d23_route_committed', 'd23_1800'), ('d23_ended', 'd23_1800'), ('d24_outer_open', 'd24_outer'), ('d24_inner_open', 'd24_inner')]
    # [Phase 4.2] Outer Pelagic Days 24–25: one marker at the start of each scene of the playable flow (content/route-outer.js)
    OUTER_D24 = [('outer_d24_dawn', 'outer_d24_dawn'), ('outer_d24_handover', 'outer_d24_handover'), ('outer_d24_walk', 'outer_d24_walk_bridge'), ('outer_d24_board', 'outer_d24_board'), ('outer_d24_1030', 'outer_d24_1030'), ('outer_d24_dispatched', 'outer_d24_noon'), ('outer_d24_noon_decided', 'outer_d24_1400'), ('outer_d24_settled', 'outer_d24_results'),
                 ('outer_d24_summary', 'outer_d24_summary'), ('outer_d24_dusk', 'outer_d24_dusk'), ('outer_d24_night', 'outer_d24_night'), ('outer_d25_open', 'outer_d25_morning'), ('outer_d25_board', 'outer_d25_board'), ('outer_d25_walk', 'outer_d25_walk_bridge'), ('outer_d25_dispatched', 'outer_d25_radio'), ('outer_d25_settled', 'outer_d25_results'), ('outer_d25_evening', 'outer_d25_evening_bridge'), ('outer_d25_log', 'outer_d25_log')]
    # [inner V1.4] Sherrard Sound Days 24–25: the same, for its playable flow (content/route-inner.js)
    INNER_D24 = [('inner_d24_dawn', 'inner_d24_dawn'), ('inner_d24_handover', 'inner_d24_handover'), ('inner_d24_walk', 'inner_d24_walk_bridge'), ('inner_d24_board', 'inner_d24_board'), ('inner_d24_dispatched', 'inner_d24_1400'), ('inner_d24_settled', 'inner_d24_results'),
                 ('inner_d24_gull', 'inner_d24_gull'), ('inner_d24_summary', 'inner_d24_summary'), ('inner_d24_dusk', 'inner_d24_dusk'), ('inner_d24_dusk_plain', 'inner_d24_dusk_plain'), ('inner_d24_night', 'inner_d24_night'),
                 ('inner_d25_open', 'inner_d25_morning'), ('inner_d25_walk', 'inner_d25_walk_bridge'), ('inner_d25_board', 'inner_d25_board'), ('inner_d25_dispatched', 'inner_d25_1400'), ('inner_d25_settled', 'inner_d25_results'), ('inner_d25_evening', 'inner_d25_evening_bridge'), ('inner_d25_log', 'inner_d25_log')]
    OUTER_D24 = OUTER_D24 + INNER_D24
    AS = lambda r: sorted((x['id'], x['scene']) for x in r['found'] if x['list'] == 'onFirstEnter')
    ck('E1 the production content carries exactly the ten approved checkpoints and, since Phase 4.2, the eighteen of Outer Pelagic Days 24–25 and, since inner V1.4, the eighteen of Sherrard Sound Days 24–25, each a top-level marker of a scene entry list, and no problem is reported', AS(prod) == sorted(APPROVED + OUTER_D24) and len(prod['found']) == 10 + len(OUTER_D24) and prod['problems'] == [], prod)
    ck('E2 checkpoint ids are checked for the whole content: a reused id and a marker inside a hotspot are both reported', sorted(x['problem'] + ':' + str(x['id']) for x in cps['problems']) == ['DUPLICATE_ID:cp_m', 'DUPLICATE_ID:cp_x', 'NOT_IN_ENTRY_LIST:cp_hotspot', 'NOT_IN_ENTRY_LIST:cp_in_hotspot', 'NOT_IN_ENTRY_LIST:cp_nested'] and {'id': 'cp_b', 'scene': 't_b', 'list': 'onFirstEnter', 'index': 1} in cps['found'], cps)
    pg.reload(); pg.wait_for_timeout(350); pg.evaluate(SCENES); pg.evaluate("delete Voyage.content.scenes.t_dup"); pg.click('#start button')
    pg.wait_for_function("Voyage.state.scene === 't_b' && !Voyage.state.busy", timeout=30000); pg.wait_for_timeout(200)
    fl = pg.evaluate("Voyage.state.flags"); pr = pg.evaluate("window.__probe"); sink = pg.evaluate("window.__sink"); ev = pg.evaluate(EVS)
    ck('E3 goto ends its list: nothing after it runs (the flag and the probe after the goto never happen); the next scene runs in full', fl.get('a_first') and not fl.get('after_goto') and not any(t == 'a.after_goto' for t, _ in pr) and fl.get('b_first') and fl.get('b_enter'), (fl, pr))
    ck('E3b the scene left by a goto still finishes as a scene: its onEnter runs when control comes back (that list is another frame)', fl.get('a_enter_after_goto') is True, fl)
    ck('E4 frames follow the lists: an entry list, a list nested inside an action, and the next scene\'s lists running inside the goto', dict(pr).get('a.first') == 'entry:onFirstEnter' and dict(pr).get('a.nested') == 'entry:onFirstEnter>list:' and dict(pr).get('b.first') == 'entry:onFirstEnter>entry:onFirstEnter' and dict(pr).get('b.enter') == 'entry:onFirstEnter>entry:onEnter', pr)
    ck('E5 a checkpoint at the top level of an entry list reaches the sink with a stable cursor (scene, list, id); one nested in another list does not', sink == [{'kind': 'marker', 'scene': 't_b', 'list': 'onFirstEnter', 'checkpoint': 'cp_b'}] and ev.count('checkpoint_reached') == 1 and ev.count('checkpoint_ignored') == 1, (sink, ev))
    pg.click('.hs[data-id="hs1"]'); pg.wait_for_function("Voyage.state.flags.hs_done === true && !Voyage.state.busy", timeout=10000)
    ck('E6 a checkpoint in a hotspot list is ignored (logged, no sink call) and the list carries on; when everything has finished no frame is left open', pg.evaluate("window.__sink.length") == 1 and pg.evaluate(EVS).count('checkpoint_ignored') == 2 and dict(pg.evaluate("window.__probe")).get('b.hotspot') == 'hotspot:' and pg.evaluate("Voyage.frames()") == [], pg.evaluate("window.__probe"))
    r = pg.evaluate("Voyage.restoreScene({ kind: 'rest', scene: 't_b' })")
    ck('E7 once a scene has been entered, Scene.restore refuses', r == {'ok': False, 'reason': 'SCENE_ALREADY_ENTERED'}, r); ck('E no page errors (1)', not pg.errs, pg.errs); cx.close()
    # marker resume and rest restore, each on a newly loaded page
    def page_for_restore():
        cx, pg = fresh(br, URL + '#en'); pg.evaluate(SCENES); pg.evaluate("delete Voyage.content.scenes.t_dup"); return cx, pg
    cx, pg = page_for_restore()
    r0 = pg.evaluate("Voyage.restoreScene({ kind: 'rest', scene: 't_m' })")
    pg.evaluate("Voyage.log.start(); Voyage.state.started = true")
    bad = pg.evaluate("""(async () => { const o = {}; for (const [k, c] of Object.entries({ none: null, kind: { kind: 'x', scene: 't_m' }, scene: { kind: 'rest', scene: 'nowhere' }, unvisited: { kind: 'rest', scene: 't_m' },
      })) o[k] = (await Voyage.restoreScene(c)).reason; Voyage.state.visited.t_m = true;
      for (const [k, c] of Object.entries({ list: { kind: 'marker', scene: 't_m', list: 'hotspots', checkpoint: 'cp_m' }, cp: { kind: 'marker', scene: 't_m', list: 'onFirstEnter', checkpoint: 'nope' }, cp_other_list: { kind: 'marker', scene: 't_m', list: 'onEnter', checkpoint: 'cp_m' } })) o[k] = (await Voyage.restoreScene(c)).reason;
      return [o, Voyage.state.scene, Voyage.log.events.length, Object.keys(Voyage.state.flags).length, window.__probe.length]; })()""")
    ck('E8 Scene.restore needs a started session, and refuses an unknown kind, scene, list or checkpoint and a scene never visited; a refusal changes nothing', r0['reason'] == 'SESSION_NOT_STARTED' and bad[0] == {'none': 'NO_CURSOR', 'kind': 'UNKNOWN_KIND', 'scene': 'UNKNOWN_SCENE', 'unvisited': 'SCENE_NOT_VISITED', 'list': 'UNKNOWN_LIST', 'cp': 'UNKNOWN_CHECKPOINT', 'cp_other_list': 'UNKNOWN_CHECKPOINT'} and bad[2:] == [0, 0, 0], (r0, bad))
    r = pg.evaluate("Voyage.restoreScene({ kind: 'marker', scene: 't_m', list: 'onFirstEnter', checkpoint: 'cp_m' })"); pg.wait_for_timeout(200)
    m = pg.evaluate("({ flags: Voyage.state.flags, probe: window.__probe, ev: Voyage.log.events.map(e => e.type), scene: Voyage.state.scene, busy: Voyage.state.busy, hs: document.querySelectorAll('.hs[data-id=hs_m]').length, frames: Voyage.frames().length, sink: window.__sink.length, visited: Voyage.state.visited.t_m })")
    ck('E9 marker resume: the list continues with the action after the checkpoint (nothing before it runs, the checkpoint itself is not reported again), conditions are read from the flags, then onEnter runs as on an ordinary entry', r['ok'] and m['flags'] == {'m_after': True, 'm_enter': True} and [t for t, _ in m['probe']] == ['m.after', 'm.enter'] and dict(m['probe'])['m.after'] == 'entry:onFirstEnter' and dict(m['probe'])['m.enter'] == 'entry:onEnter' and m['sink'] == 0, m)
    ck('E10 it is logged as scene_restore and never as scene_enter; afterwards the scene is at rest with its hotspots and no frame open', 'scene_restore' in m['ev'] and 'scene_enter' not in m['ev'] and 'scene_exit' not in m['ev'] and m['scene'] == 't_m' and not m['busy'] and m['hs'] == 1 and m['frames'] == 0, m)
    r2 = pg.evaluate("Voyage.restoreScene({ kind: 'rest', scene: 't_m' })"); ck('E11 Scene.restore works once per page', r2 == {'ok': False, 'reason': 'ALREADY_RESTORED'}, r2); ck('E no page errors (2)', not pg.errs, pg.errs); cx.close()
    cx, pg = page_for_restore(); pg.evaluate("Voyage.log.start(); Voyage.state.started = true; Voyage.state.visited.t_m = true")
    r = pg.evaluate("Voyage.restoreScene({ kind: 'rest', scene: 't_m' })"); pg.wait_for_timeout(200)
    m = pg.evaluate("({ flags: Voyage.state.flags, probe: window.__probe, ev: Voyage.log.events.map(e => e.type), scene: Voyage.state.scene, busy: Voyage.state.busy, hs: document.querySelectorAll('.hs[data-id=hs_m]').length, frames: Voyage.frames().length })")
    ck('E12 rest restore: the scene is painted and offered, and nothing at all is run (no entry list, no flag, no probe); the only events are scene_restore and the hotspot being offered', r['ok'] and m['flags'] == {} and m['probe'] == [] and m['ev'][0] == 'scene_restore' and set(m['ev']) <= {'scene_restore', 'hotspot_available'} and m['scene'] == 't_m' and not m['busy'] and m['hs'] == 1 and m['frames'] == 0, m)
    pg.evaluate("document.getElementById('start').hidden = true"); pg.click('.hs[data-id="hs_m"]'); pg.wait_for_timeout(300); ck('E13 play carries on from the restored scene (its hotspot works)', pg.evaluate("Voyage.state.flags.m_hs === true")); ck('E no page errors (3)', not pg.errs, pg.errs); cx.close()
    br.close()
    # ══ R · a real close and reopen ══════════════════════════════════════════════════════════════════
    prof = tempfile.mkdtemp(prefix='northlight-mrf-')
    def launch(): return p.chromium.launch_persistent_context(prof, viewport={'width': 1440, 'height': 900}, reduced_motion='reduce')
    cx = launch(); pg = load(cx, URL + '?start=d23_brief#en')
    pg.evaluate("localStorage.setItem('voyage.d23.world', JSON.stringify({ mode: 'new', seed: '', hold2: 'LATENT_SLACK' }))"); pg.close()
    pg = load(cx, URL + '?start=d23_brief#en'); play_to_day24(pg, PLANS['A'])
    fx = pg.evaluate(FIXTURE); before = pg.evaluate(LIVE); put(pg, fx)
    ck('R0 the played page: Day 24 reached by the ordinary handoff, a world set by hand (source manual) on a random seed, the Campaign State active', before['status']['active'] and before['scene'] == REST and json.loads(before['world'])['source'] == 'manual' and json.loads(before['world'])['seedFixed'] is False and sorted(fx['world']) == ['hold2', 'roll', 'seed', 'seedFixed', 'source'], (before['scene'], before['world']))
    cfg_before = pg.evaluate("localStorage.getItem('voyage.d23.world')")
    cx.close()                                                                       # the browser is closed completely
    cx = launch()                                                                    # and started again on the same profile
    pg = load(cx, URL + '#en'); o = pg.evaluate(LIVE)
    ck('R1 an ordinary page load ignores the fixture: fresh boot, the start card, a world of its own, nothing active, no Continue of any kind', o['boot'] == {'mode': 'fresh', 'reason': 'NO_SAVE_SOURCE', 'fixture': False} and o['startCard'] and o['campaign'] is None and json.loads(o['world'])['seed'] != fx['world']['seed'] and pg.evaluate("localStorage.getItem('%s') !== null" % KEY), o['boot'])
    r = pg.evaluate("Voyage.resumeFromBoot()"); kr = pg.evaluate(K + ".restoreAtBoot()")
    ck('R2 on an ordinary page the resume entry and restoreAtBoot() refuse and change nothing', r['reason'] == 'NOT_RESUMING' and kr['reason'] == 'NOT_RESUMING' and UNTOUCHED(pg.evaluate(LIVE)), (r, kr))
    pg.click('#start button'); pg.wait_for_function("!!Voyage.state.scene && Voyage.log.events.some(e => e.type === 'scene_enter')", timeout=20000)
    ck('R3 and an ordinary game starts from it as always (session_start without `resumed`, a scene entered)', pg.evaluate("Voyage.log.events[0].type === 'session_start' && !('resumed' in Voyage.log.events[0])") and not pg.errs, pg.errs); pg.close()
    # the facilitator changes the stored configuration after the fixture was made: it must not reach the restored world
    pg = load(cx, URL + '#en'); pg.evaluate("localStorage.setItem('voyage.d23.world', JSON.stringify({ mode: 'fixed', seed: '1', hold2: 'NOMINAL_TENSION' }))"); cfg_changed = pg.evaluate("localStorage.getItem('voyage.d23.world')"); pg.close()
    pg = load(cx); o = pg.evaluate(LIVE); W = json.loads(o['world'])
    ck('R4 with the test flag the page resumes from the fixture: the world is the recorded one in every consumer, derived fields rebuilt, before anything was started', o['boot'] == {'mode': 'resume', 'reason': None, 'fixture': True} and o['world'] == before['world'] and o['day23world'] == before['world'] and o['hidden'] == fx['world']['hold2'] and W['hidden'] == {'hold2': fx['world']['hold2']} and W['key'] == 'Hold 2 ' + fx['world']['hold2'] and not o['started'], (o['boot'], o['world'], before['world']))
    ck('R5 the changed facilitator configuration (fixed seed 1, the other Hold 2 state) did not override it, and was neither rewritten nor deleted', W['seed'] == fx['world']['seed'] and W['hold2'] == 'LATENT_SLACK' and W['source'] == 'manual' and pg.evaluate("localStorage.getItem('voyage.d23.world')") == cfg_changed and cfg_changed != cfg_before, W)
    h0 = pg.evaluate(K + ".handoffToDay24()"); r = pg.evaluate("Voyage.resumeFromBoot()"); pg.wait_for_timeout(400); a = pg.evaluate(LIVE)
    ck('R6 before the restore a handoff is refused (RESTORE_IN_PROGRESS): the state is restored, never rebuilt', h0['ok'] is False and h0['reason'] == 'RESTORE_IN_PROGRESS', h0)
    ck('R7 resume succeeds: Day 23 and prologue history, Voyage.persistent and the Campaign State are exactly the recorded ones', r['ok'] and a['days'] == json.dumps(fx['days'], separators=(',', ':'), ensure_ascii=False) and a['persistent'] == json.dumps(fx['persistent'], separators=(',', ':'), ensure_ascii=False) and a['campaign'] == before['campaign'] and a['status']['active'] and a['status']['day'] == 24, (r, a['status']))
    types = [t for _, t in a['events']]
    ck('R8 the restore is recorded in the NEW session, from seq 1, in this actual order: session_start (resumed), then what the existing session_start listeners add (hidden_state with the restored world, hud_cargo_status), then session_resume, campaign_restore, scene_restore', types[:6] == ['session_start', 'hidden_state', 'hud_cargo_status', 'session_resume', 'campaign_restore', 'scene_restore'] and [s for s, _ in a['events'][:6]] == [1, 2, 3, 4, 5, 6] and a['session'] != before['session'] and pg.evaluate("Voyage.log.events[0].resumed === true && Voyage.log.events[1].restored === true && Voyage.log.events[1].hold2 === VoyageWorld.hold2"), a['events'][:8])
    GAME = {'scene_enter', 'scene_exit', 'campaign_transaction', 'run_turn', 'revision_decision', 'route_commit', 'slice_end', 'resolution', 'outcome', 'evidence_opened', 'card_obtained', 'day24_opening_start', 'flag_set'}
    win = pg.evaluate("window.__win")
    ck('R9 nothing that records play or a decision is produced by a restore, and no handoff: no scene_enter, no DAY_HANDOFF', not (set(types) & GAME) and [w[:2] for w in win] == [['voyage:campaign', 'RESTORE'], ['voyage:restored', None]] and all(w[2] >= 3 for w in win), (types, win))
    ck('R10 the route scene is back, at rest, with nothing run: Day 24, not busy, no frame, start card gone (the preview\'s end card is not shown again: expected at this stage)', a['scene'] == REST and not a['busy'] and not a['ended'] and a['frames'] == 0 and not a['startCard'] and a['title'] is None, (a['scene'], a['busy'], a['title']))
    ck('R11 afterwards: a second restoreAtBoot() and a second resume are refused, a handoff answers ALREADY_ACTIVE, and the state has not moved', pg.evaluate(K + ".restoreAtBoot().reason") == 'ALREADY_ACTIVE' and pg.evaluate("Voyage.resumeFromBoot()")['reason'] == 'SESSION_STARTED' and pg.evaluate(K + ".handoffToDay24().reason") == 'ALREADY_ACTIVE' and pg.evaluate(K + ".serialize(" + K + ".active())") == before['campaign'])
    ck('R12 restoreAtBoot takes no state (no parameters; an argument is refused) and the fixture, frozen at boot, cannot be altered from the page', pg.evaluate(K + ".restoreAtBoot.length") == 0 and pg.evaluate(K + ".restoreAtBoot({})")['reason'] == 'NO_ARGUMENTS_ACCEPTED' and pg.evaluate("(() => { try { VoyageBoot.save.campaign.shared.morale.value = 0; VoyageBoot.mode = 'fresh'; window.VoyageBoot = null; } catch (e) {} return Object.isFrozen(VoyageBoot.save.campaign.shared.morale) && VoyageBoot.mode === 'resume'; })()"))
    ck('R13 restoring wrote nothing: the fixture and the facilitator key are byte-identical, and no save key exists', pg.evaluate("localStorage.getItem('%s')" % KEY) == json.dumps(fx) and pg.evaluate("localStorage.getItem('voyage.d23.world')") == cfg_changed and pg.evaluate("Object.keys(localStorage).filter(k => /^northlight\\.save/.test(k)).length") == 0)
    ck('R no page errors', not pg.errs, pg.errs); pg.close()
    worlds = []
    for i in range(2):
        pg = load(cx); worlds.append(pg.evaluate("JSON.stringify(VoyageWorld)")); pg.close()
    ck('R14 repeated reloads give the same world every time (a rolled world would differ)', worlds == [before['world']] * 2, worlds)
    # morale: a restored value that differs from the default must be shown without the change pulse
    def m5(f): f['campaign']['shared']['morale']['value'] = 4
    pg, boot, r, s = variant(cx, fx, m5); pg.wait_for_timeout(1300)
    ck('R15 a restored morale of 4 (default 6) is the value shown, from the Campaign State, with no change pulse', r and r['ok'] and s['morale'][0] == 4 and pg.evaluate("window.__pulse") == 0 and pg.evaluate("VoyageMorale.value") == 4, (r, s['morale'], pg.evaluate("window.__pulse")))
    pulse_ok = pg.evaluate("(() => { const b = document.getElementById('hud-morale'); window.dispatchEvent(new CustomEvent('voyage:campaign', { detail: { type: 'INCIDENT_REGISTER', day: 24, morale_changed: false } })); return window.__pulse; })()")
    ck('R15b (control) an ordinary campaign event with an unchanged value does not pulse either; the pulse is still tied to a real change', pulse_ok == 0, pulse_ok); pg.close()
    # ══ V · wrong records are refused before anything is applied ═════════════════════════════════════
    def world(k, v):
        def f(x):
            if v is DROP: del x['world'][k]
            else: x['world'][k] = v
        return f
    DROP = object()
    WORLDS = { 'missing block': lambda x: x.pop('world'), 'hold2 unknown': world('hold2', 'X'), 'seed negative': world('seed', -1), 'seed text': world('seed', 'abc'), 'seed too large': world('seed', 1000000000), 'roll 2': world('roll', 2), 'roll with 5 decimals': world('roll', 0.12345),
               'source unknown': world('source', 'x'), 'seedFixed not boolean': world('seedFixed', 1), 'a field missing': world('roll', DROP), 'extra hidden': world('hidden', {'hold2': 'LATENT_SLACK'}), 'extra key': world('key', 'Hold 2 LATENT_SLACK'), 'an array': lambda x: x.__setitem__('world', [1, 2]) }
    res = {}
    for name, ch in WORLDS.items():
        pg, boot, r, s = variant(cx, fx, ch); res[name] = (boot, s['startCard'], pg.errs, s['campaign'], json.loads(s['world'])['seed'] != fx['world']['seed']); pg.close()
    ck('V1 an invalid world block never reaches chart.js: fresh boot with reason WORLD_INVALID, no page error, the start card, a new world, nothing active (13 variants: missing, wrong values, a missing field, extra hidden / key, an array)', all(v[0] == {'mode': 'fresh', 'reason': 'WORLD_INVALID'} and v[1] and not v[2] and v[3] is None for v in res.values()), {k: v for k, v in res.items() if v[0] != {'mode': 'fresh', 'reason': 'WORLD_INVALID'} or v[2]})
    pg, boot, r, s = variant(cx, fx, world('roll', 1)); ok1 = boot['mode'] == 'resume' and r['ok'] and json.loads(s['world'])['roll'] == 1; pg.close()
    def seeded(x):   # recorded as decided by the seed, with an outcome today's slack chance would not give for that roll
        x['world'].update({'source': 'seed', 'roll': 0.5, 'hold2': 'NOMINAL_TENSION'}); x['days']['d23']['hidden']['hold2'] = 'NOMINAL_TENSION'; x['campaign']['world']['hidden']['hold2'] = 'NOMINAL_TENSION'
    pg, boot, r, s = variant(cx, fx, seeded); W = json.loads(s['world'])
    ck('V2 roll === 1 is a valid recorded roll; and a world recorded as seeded with a roll that would not give its outcome today is restored as recorded (the outcome is not recomputed)', ok1 and boot['mode'] == 'resume' and r['ok'] and W['source'] == 'seed' and W['roll'] == 0.5 and W['hold2'] == 'NOMINAL_TENSION' and W['key'] == 'Hold 2 NOMINAL_TENSION' and pg.evaluate("0.5 < VOYAGE_CONTENT.days.d23.slackChance") and s['hidden'] == 'NOMINAL_TENSION', (ok1, boot, r, W)); pg.close()
    for name, ch, why in [('not valid JSON', None, 'BOOT_ERROR'), ('another origin', lambda x: x.__setitem__('origin', 'game'), 'NOT_A_FIXTURE'), ('another save_version', lambda x: x.__setitem__('save_version', 2), 'SAVE_VERSION'), ('another format', lambda x: x.__setitem__('format', 'x'), 'NOT_A_SAVE')]:
        if ch is None:
            pg = load(cx, URL + '#en'); pg.evaluate("localStorage.setItem('%s', '{not json')" % KEY); pg.close(); pg = load(cx); b = pg.evaluate("({ mode: VoyageBoot.mode, reason: VoyageBoot.reason })"); e = pg.errs
        else: pg, b, r, s = variant(cx, fx, ch); e = pg.errs
        ck(f'V3 fixture key holding {name}: fresh boot ({why}), no page error', b == {'mode': 'fresh', 'reason': why} and not e, (b, e)); pg.close()
    def cur(c): return lambda x: x.__setitem__('cursor', c)
    def unvisit(x): x['engine']['visited'][x['cursor']['scene']] = False
    CASES = { 'cursor: unknown scene': cur({'kind': 'rest', 'scene': 'nowhere'}), 'cursor: scene never visited': unvisit, 'cursor: a Day 23 scene under the Campaign State': cur({'kind': 'rest', 'scene': 'd23_bridge'}), 'cursor: a prologue scene': cur({'kind': 'rest', 'scene': 'd22_wheelhouse'}),
      'cursor: unknown kind': cur({'kind': 'x', 'scene': 'd24_inner'}), 'cursor: marker that does not exist': cur({'kind': 'marker', 'scene': 'd24_inner', 'list': 'onFirstEnter', 'checkpoint': 'nope'}),
      'authority DAY23 with a Campaign State': lambda x: x.__setitem__('authority', 'DAY23'), 'engine block missing': lambda x: x.pop('engine'), 'engine.flags not an object': lambda x: x['engine'].__setitem__('flags', []),
      'campaign removed': lambda x: x.__setitem__('campaign', None), 'campaign: a required part missing': lambda x: x['campaign'].pop('crew'), 'campaign: unknown crew member': lambda x: x['campaign']['crew'].__setitem__('NOBODY', x['campaign']['crew']['SAM']),
      'campaign: version 99': lambda x: x['campaign'].__setitem__('version', 99), 'campaign: another route': lambda x: x['campaign']['voyage']['route'].__setitem__('id', 'OUTER_PELAGIC'), 'campaign: another hidden Hold 2 state': lambda x: x['campaign']['world']['hidden'].__setitem__('hold2', 'NOMINAL_TENSION'),
      'campaign: day 23': lambda x: x['campaign']['voyage'].__setitem__('day', 23), 'campaign: morale outside the scale': lambda x: x['campaign']['shared']['morale'].__setitem__('value', 99),
      'Day 23 not ended': lambda x: x['days']['d23'].__setitem__('ended', False), 'Day 23 without its 17:30 settlement': lambda x: x['days']['d23'].__setitem__('end', None), 'Day 23: another hidden Hold 2 state': lambda x: x['days']['d23']['hidden'].__setitem__('hold2', 'NOMINAL_TENSION'),
      'Day 23: unknown crew in an assignment': lambda x: x['days']['d23']['assign']['HOLD2'].append('NOBODY'), 'Day 23: unknown evidence': lambda x: x['days']['d23']['evidence'].append({'id': 'EV_NOPE', 'origin': 'HOLD2', 't': 1}),
      'Day 23: a field missing': lambda x: x['days']['d23'].pop('assign'), 'days: prologue missing': lambda x: x['days'].pop('prologue'), 'persistent: another route': lambda x: x['persistent'].__setitem__('route_id', 'OUTER_PELAGIC') }
    out = {}
    for name, ch in CASES.items():
        pg, boot, r, s = variant(cx, fx, ch); out[name] = (boot['mode'], r and r['reason'], r and r.get('discard'), UNTOUCHED(s), pg.errs, r and r['errors'][:2]); pg.close()
    badc = {k: v for k, v in out.items() if not (v[0] == 'resume' and v[1] == 'INVALID_RECORD' and v[2] is False and v[3] and not v[4])}
    ck(f'V4 {len(CASES)} wrong records (cursor, authority, engine block, Campaign State, Day 23 history, persistent) are each refused as INVALID_RECORD before anything is applied: no session, no log, nothing active, start card still up, page not spoiled', not badc, badc)
    ck('V5 each refusal says what is wrong (for example the scene, the route, the hidden world)', 'unknown scene' in str(out['cursor: unknown scene'][5]) and 'route' in str(out['campaign: another route'][5]) and 'hidden' in str(out['campaign: another hidden Hold 2 state'][5]) and 'Day 23' in str(out['cursor: a Day 23 scene under the Campaign State'][5]), {k: v[5] for k, v in out.items()})
    # restoreAtBoot() by itself: its own checks, atomic refusal, one shot
    pg = load(cx, URL + '#en'); put(pg, fx); pg.close(); pg = load(cx)
    d = pg.evaluate("(() => { const K = VoyageCampaign, a = K.restoreAtBoot(), b = K.restoreAtBoot(), s = K.handoffStatus(); return { a, b, s, started: Voyage.state.started, ev: Voyage.log.events.length }; })()")
    ck('V6 restoreAtBoot() called before the Day 23 history is back refuses (DAY23_NOT_RESTORED) and leaves nothing active; it is one shot, so a second call is refused too (ALREADY_TRIED) and the page stays empty', d['a']['ok'] is False and d['a']['reason'] == 'DAY23_NOT_RESTORED' and d['b']['reason'] == 'ALREADY_TRIED' and not d['s']['active'] and not d['started'] and d['ev'] == 0, d)
    r = pg.evaluate("Voyage.resumeFromBoot()"); s = pg.evaluate(LIVE)
    ck('V7 after that the resume is refused inside the campaign step and reports the page as spent (discard); the Campaign State is still not active and no session was started', r['ok'] is False and r['reason'].startswith('CAMPAIGN_REFUSED') and r['discard'] is True and s['campaign'] is None and not s['started'] and s['events'] == [], (r, s['status'])); pg.close()
    # ══ F · stage 1 review fixes (added after the independent review; counted separately below) ══════
    N0 = len(R)
    HALT = """() => ({ halted: Voyage.halted(), attr: document.documentElement.dataset.halted || null, notice: (document.getElementById('resume-halt') || {}).textContent || null,
      noticeShown: !!document.getElementById('resume-halt') && document.getElementById('resume-halt').getBoundingClientRect().height > 0, startDisabled: document.getElementById('btn-start').disabled, hs: document.querySelectorAll('.hs').length })"""
    ENG = "JSON.stringify(['flags','visited','clock','artPatch','actorPatch','availSeen','docs','onboarding','scene','started','busy','ended'].map(k => Voyage.state[k]))"
    # every way a player could try to start: the button as it is, the button forced back on, and the public scene entry
    TRY = """async () => { const b = document.getElementById('btn-start'), n0 = Voyage.log.events.length; b.click(); b.disabled = false; b.removeAttribute('aria-disabled'); b.click(); b.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await new Promise(r => setTimeout(r, 300)); const sc = Voyage.state.scene; await Voyage.go('d23_mess'); await new Promise(r => setTimeout(r, 200));
      return { started: Voyage.state.started, session: Voyage.log.session, added: Voyage.log.events.slice(n0).map(e => e.type), sceneSame: Voyage.state.scene === sc, busy: Voyage.state.busy, frames: Voyage.frames().length }; }"""
    INERT = lambda t: t['started'] is False and t['session'] is None and t['added'] == [] and t['sceneSame'] and t['frames'] == 0
    # F1–F3 · the reviewer's case: a sound fixture with ONLY campaign.transition.kind changed
    def badkind(x): x['campaign']['transition']['kind'] = 'INVALID_KIND'
    fxk = json.loads(json.dumps(fx)); badkind(fxk)
    pg = load(cx, URL + '#en'); put(pg, fxk); pg.close(); pg = load(cx)
    s0 = pg.evaluate(LIVE); e0 = pg.evaluate(ENG); pre = pg.evaluate(K + ".bootProblem()"); r = pg.evaluate("Voyage.resumeFromBoot()"); pg.wait_for_timeout(250); s1 = pg.evaluate(LIVE); e1 = pg.evaluate(ENG); h = pg.evaluate(HALT)
    ck('F1 transition.kind = INVALID_KIND is refused by the preflight, as INVALID_RECORD naming NO_HANDOFF_RECORD, with nothing applied (discard false); the shared helper gives the same reason when asked directly',
       s0['boot']['mode'] == 'resume' and r['ok'] is False and r['reason'] == 'INVALID_RECORD' and r['discard'] is False and 'NO_HANDOFF_RECORD' in str(r['errors']) and pre and pre['reason'] == 'NO_HANDOFF_RECORD', (r, pre))
    same = {k: s0[k] == s1[k] for k in ('world', 'day23world', 'hidden', 'days', 'persistent', 'campaign', 'status', 'scene', 'started', 'busy', 'ended', 'frames', 'session', 'events', 'morale')}
    ck('F2 observed state after that refusal, compared field by field with the page before the call: Day 23 and prologue history, Voyage.persistent, the engine block (flags, visited, clock, patches, docs, onboarding), the world, morale: all identical; nothing active, no session, no event, no window event; the recorded Day 23 was NOT put in',
       all(same.values()) and e0 == e1 and s1['campaign'] is None and s1['events'] == [] and s1['days'] != json.dumps(fxk['days'], separators=(',', ':'), ensure_ascii=False) and pg.evaluate("window.__win.length") == 0 and UNTOUCHED(s1), (same, e0 == e1))
    t = pg.evaluate(TRY); r2 = pg.evaluate("Voyage.resumeFromBoot()"); ho = pg.evaluate(K + ".handoffToDay24()"); s2 = pg.evaluate(LIVE)
    ck('F3 and the page is closed, not left with a working Start: halted flag, a visible notice on the start card, Start disabled; clicking Start (also with the button forced back on) and Voyage.go() start nothing; a second resume answers PAGE_HALTED; a handoff is refused; still nothing active and no event',
       h['halted'] == 'INVALID_RECORD' and h['attr'] == 'INVALID_RECORD' and h['noticeShown'] and 'Reload' in (h['notice'] or '') and h['startDisabled'] and s1['startCard'] and INERT(t) and r2['reason'] == 'PAGE_HALTED' and r2['halted'] is True and ho['ok'] is False and s2['campaign'] is None and s2['events'] == [] and pg.evaluate("window.__win.length") == 0 and not pg.errs, (h, t, r2, ho, pg.errs)); pg.close()
    # F4 · a sound resume page before anything was asked of it: Start cannot begin a new voyage on the saved world, and the resume still works afterwards
    pg = load(cx, URL + '#en'); put(pg, fx); pg.close(); pg = load(cx)
    h = pg.evaluate(HALT); t = pg.evaluate(TRY); s = pg.evaluate(LIVE); r = pg.evaluate("Voyage.resumeFromBoot()"); pg.wait_for_timeout(400); a = pg.evaluate(LIVE)
    ck('F4 on a page initialized from a fixture the Start control is off from the first frame; its handler starts nothing even when forced back on, and Voyage.go() enters no scene before the resume: no session, no event, scene unchanged, nothing active; the page is not halted',
       h['halted'] is None and h['startDisabled'] and INERT(t) and s['events'] == [] and s['campaign'] is None and json.loads(s['world'])['seed'] == fx['world']['seed'], (h, t))
    ck('F4b and the one thing that page may do still works afterwards: the resume succeeds, Day 24 scene at rest, Campaign State active, session_start exactly once (resumed)',
       r['ok'] and a['scene'] == REST and a['status']['active'] and [x[1] for x in a['events']].count('session_start') == 1 and pg.evaluate("Voyage.log.events[0].resumed === true") and not a['startCard'] and pg.evaluate("Voyage.halted()") is None and not pg.errs, (r, a['scene'], a['events'], pg.errs)); pg.close()
    # F5 · forced late refusal: the Campaign step fails AFTER the engine and Day 23 state were applied
    pg = load(cx, URL + '#en'); put(pg, fx); pg.close(); pg = load(cx)
    first = pg.evaluate(K + ".restoreAtBoot().reason"); r = pg.evaluate("Voyage.resumeFromBoot()"); pg.wait_for_timeout(250); s = pg.evaluate(LIVE); h = pg.evaluate(HALT); t = pg.evaluate(TRY); s2 = pg.evaluate(LIVE)
    applied = s['days'] == json.dumps(fx['days'], separators=(',', ':'), ensure_ascii=False) and s['persistent'] == json.dumps(fx['persistent'], separators=(',', ':'), ensure_ascii=False)
    ck('F5 late refusal (restoreAtBoot spent beforehand): the resume is refused inside the campaign step with discard AND halted; the recorded Day 23 and persistent ARE in the page by then (this is the partial state), the Campaign State is not active',
       first == 'DAY23_NOT_RESTORED' and r['ok'] is False and r['reason'].startswith('CAMPAIGN_REFUSED') and r['discard'] is True and r['halted'] is True and applied and s['campaign'] is None and not s['status']['active'], (first, r, applied))
    ck('F6 that partial state cannot be played: page halted with the notice, Start disabled; Start (forced back on) and Voyage.go() start nothing: no session, no session_start, no scene_enter, no hidden_state, scene unchanged; restoreScene and a second resume answer PAGE_HALTED',
       h['halted'] and h['noticeShown'] and h['startDisabled'] and s['startCard'] and INERT(t) and pg.evaluate("Voyage.restoreScene({ kind: 'rest', scene: 'd24_inner' })")['reason'] == 'PAGE_HALTED' and pg.evaluate("Voyage.resumeFromBoot()")['reason'] == 'PAGE_HALTED', (h, t))
    ck('F7 nothing was announced or duplicated by the failed resume: the log is empty (no session_start, session_resume, campaign_restore, handoff or gameplay event), no voyage:campaign / voyage:restored window event, a handoff is still refused, and the fixture in storage is byte-identical',
       s2['events'] == [] and s2['session'] is None and pg.evaluate("window.__win.length") == 0 and pg.evaluate(K + ".handoffToDay24()")['ok'] is False and pg.evaluate(K + ".handoffStatus().active") is False and pg.evaluate("localStorage.getItem('%s')" % KEY) == json.dumps(fx) and not pg.errs, (s2['events'], pg.errs)); pg.close()
    # F8 · late refusal at the last step: the scene's own list throws after the Campaign State is active
    fxm = json.loads(json.dumps(fx)); fxm['cursor'] = {'kind': 'marker', 'scene': 'd24_inner', 'list': 'onEnter', 'checkpoint': 'cp_test_only'}
    pg = load(cx, URL + '#en'); put(pg, fxm); pg.close(); pg = load(cx)
    pg.evaluate("""() => { window.__rej = []; window.addEventListener('unhandledrejection', e => window.__rej.push(String(e.reason)));
      Voyage.registerAction('boom', () => { throw new Error('test action failed'); });
      const sc = Voyage.content.scenes.d24_inner; sc.onEnter = [{ checkpoint: 'cp_test_only' }, { boom: 1 }, { set: { after_boom: true } }].concat(sc.onEnter || []); }""")
    r = pg.evaluate("Voyage.resumeFromBoot()"); pg.wait_for_timeout(400); s = pg.evaluate(LIVE); h = pg.evaluate(HALT); n = len(s['events'])
    go = pg.evaluate("(async () => { await Voyage.go('d23_mess'); await new Promise(r => setTimeout(r, 200)); return [Voyage.state.scene, Voyage.log.events.length, Voyage.state.busy]; })()")
    ck('F8 a throwing action during the scene step (after the Campaign State is active): resumeFromBoot answers SCENE_REFUSED: ERROR with discard and halted, no page error and no unhandled rejection, busy cleared, no frame left, no hotspot offered, start card back with the notice; Voyage.go enters nothing; exactly one session_start / campaign_restore, no scene_enter',
       r['ok'] is False and r['reason'] == 'SCENE_REFUSED: ERROR' and r['discard'] is True and r['halted'] is True and 'test action failed' in str(r['errors']) and not pg.errs and pg.evaluate("window.__rej") == [] and s['busy'] is False and s['frames'] == 0 and h['hs'] == 0 and h['halted'] and h['noticeShown'] and s['startCard']
       and go == ['d24_inner', n, False] and [x[1] for x in s['events']].count('session_start') == 1 and [x[1] for x in s['events']].count('campaign_restore') == 1 and 'scene_enter' not in [x[1] for x in s['events']] and pg.evaluate("Voyage.state.flags.after_boom") is None, (r, h, go, s['events'], pg.errs)); pg.close()
    cx.close(); shutil.rmtree(prof, ignore_errors=True)
    # F9 · an ordinary page is untouched by all this
    br = p.chromium.launch()
    cxf, pg = fresh(br, URL + '#en'); f = pg.evaluate(HALT)
    ck('F9 ordinary Fresh page: not halted, no notice, Start enabled (R1–R3 above show it starting a game as always)', f['halted'] is None and f['attr'] is None and f['notice'] is None and f['startDisabled'] is False, f); cxf.close()
    # F10–F12 · Scene.go and Scene.restore: one continuation. The same scene, entered without interruption on one page
    # and restored at its checkpoint on another; what happens after the checkpoint is compared.
    SC2 = """() => { const S = Voyage.content.scenes, base = { period: 'present', day: 'Day 30', place: 'Test', time: '10:00 ST', art: S.d23_mess.art, audio: {}, actors: [] }; window.__probe = []; window.__rej = [];
      window.addEventListener('unhandledrejection', e => window.__rej.push(String(e.reason)));
      Voyage.registerAction('probe', tag => { window.__probe.push([tag, Voyage.frames().map(f => f.kind + ':' + f.scene + ':' + (f.list || '')).join('>'), Voyage.state.scene]); });
      Voyage.registerAction('boom', () => { throw new Error('test action failed'); });
      S.t_c = Object.assign({}, base, { onFirstEnter: [{ probe: 'c.before' }, { checkpoint: 'cp_c' }, { set: { c_after: true } }, { probe: 'c.after' }, { goto: 't_d' }, { set: { c_after_goto: true } }, { probe: 'c.after_goto' }], onEnter: [{ set: { c_enter: true } }, { probe: 'c.enter' }], hotspots: [{ id: 'hs_c', label: 'T', rect: [10, 10, 20, 20], onClick: [] }] });
      S.t_d = Object.assign({}, base, { onFirstEnter: [{ probe: 'd.first' }, { set: { d_first: true } }], onEnter: [{ probe: 'd.enter' }], hotspots: [{ id: 'hs_d', label: 'T', rect: [10, 10, 20, 20], onClick: [] }] });
      S.t_e = Object.assign({}, base, { onFirstEnter: [{ checkpoint: 'cp_e' }, { set: { e_one: true } }, { boom: 1 }, { set: { e_two: true } }], onEnter: [{ set: { e_enter: true } }], hotspots: [] }); }"""
    OBS = """(mark) => { const ev = Voyage.log.events, i = ev.findIndex(e => e.type === mark), pr = window.__probe, j = pr.findIndex(x => x[0] === 'c.before');
      return { probes: pr.slice(j + 1), events: ev.slice(i + 1).map(e => e.type + (e.scene ? ':' + e.scene : '')), flags: Voyage.state.flags, scene: Voyage.state.scene, busy: Voyage.state.busy, frames: Voyage.frames().length,
        hs: [...document.querySelectorAll('.hs')].map(x => x.dataset.id), visited: [!!Voyage.state.visited.t_c, !!Voyage.state.visited.t_d] }; }"""
    cxa, pa = fresh(br, URL + '?start=t_c#en'); pa.evaluate(SC2); pa.click('#start button'); pa.wait_for_function("Voyage.state.flags.c_enter === true && !Voyage.state.busy", timeout=30000); pa.wait_for_timeout(300); A = pa.evaluate(OBS, 'checkpoint_reached')
    cxb, pb = fresh(br, URL + '#en'); pb.evaluate(SC2); pb.evaluate("Voyage.log.start(); Voyage.state.started = true; Voyage.state.visited.t_c = true; document.getElementById('start').hidden = true")
    rb = pb.evaluate("Voyage.restoreScene({ kind: 'marker', scene: 't_c', list: 'onFirstEnter', checkpoint: 'cp_c' })"); pb.wait_for_timeout(300); B = pb.evaluate(OBS, 'scene_restore')
    ck('F10 uninterrupted entry, after its checkpoint: the rest of onFirstEnter up to the goto, the next scene in full inside that goto, nothing after the goto, THEN the entered scene\'s own onEnter (the existing E3b behaviour, unchanged)',
       [x[0] for x in A['probes']] == ['c.after', 'd.first', 'd.enter', 'c.enter'] and A['flags'].get('c_enter') is True and not A['flags'].get('c_after_goto') and A['scene'] == 't_d' and not A['busy'] and A['frames'] == 0, A)
    cmp = {k: A[k] == B[k] for k in ('probes', 'events', 'flags', 'scene', 'busy', 'frames', 'hs', 'visited')}
    ck('F11 restoring at that checkpoint continues identically: the same actions in the same order in the same frames with the same scene on screen at each, the same events, flags, final scene, hotspots, visited marks; not busy, no frame (before the fix the restored page skipped c.enter)',
       rb['ok'] and all(cmp.values()), (cmp, A, B)); ck('F no page errors (compare)', not pa.errs and not pb.errs, (pa.errs, pb.errs)); cxa.close(); cxb.close()
    cxe, pe = fresh(br, URL + '#en'); pe.evaluate(SC2); pe.evaluate("Voyage.log.start(); Voyage.state.started = true; Voyage.state.visited.t_e = true; document.getElementById('start').hidden = true")
    re_ = pe.evaluate("Voyage.restoreScene({ kind: 'marker', scene: 't_e', list: 'onFirstEnter', checkpoint: 'cp_e' })"); pe.wait_for_timeout(300)
    oe = pe.evaluate("({ busy: Voyage.state.busy, frames: Voyage.frames().length, flags: Voyage.state.flags, rej: window.__rej, again: null })"); again = pe.evaluate("Voyage.restoreScene({ kind: 'rest', scene: 't_e' })")
    ck('F12 an action that throws during Scene.restore: the call resolves { ok: false, reason: ERROR } with the message, no unhandled rejection and no page error, the busy flag is cleared, no frame is left open, nothing after the failing action ran (its onEnter included), and the one-shot rule still holds',
       re_['ok'] is False and re_['reason'] == 'ERROR' and 'test action failed' in re_.get('error', '') and oe['rej'] == [] and not pe.errs and oe['busy'] is False and oe['frames'] == 0 and oe['flags'] == {'e_one': True} and again['reason'] == 'ALREADY_RESTORED', (re_, oe, again, pe.errs)); cxe.close()
    # F13–F14 · static validation finds markers nested in other structures
    cxn, pn = fresh(br, URL + '#en'); pn.evaluate(SCENES); pn.evaluate("delete Voyage.content.scenes.t_dup")
    c1 = pn.evaluate("Voyage.checkpoints()"); nest = [x for x in c1['problems'] if x['id'] == 'cp_nested']
    ck('F13 the checkpoint inside the run2 list of t_a (ignored at run time, E5) is now reported by Voyage.checkpoints(): NOT_IN_ENTRY_LIST, with the scene, the list, the position and the action it sits in; it is not among the accepted markers',
       nest == [{'id': 'cp_nested', 'where': {'scene': 't_a', 'list': 'onFirstEnter', 'index': 2, 'inside': 'run2'}, 'problem': 'NOT_IN_ENTRY_LIST'}] and not any(x['id'] == 'cp_nested' for x in c1['found']), c1)
    c2 = pn.evaluate("""() => { const C = Voyage.content, S = C.scenes, base = { period: 'present', day: 'Day 30', place: 'Test', time: '10:00 ST', art: S.d23_mess.art, audio: {}, actors: [] };
      S.t_n = Object.assign({}, base, { onFirstEnter: [{ checkpoint: 'cp_ok1' }, { coach: { then: [{ wait: 1 }, { run2: [{ checkpoint: 'cp_deep' }] }] } }, { checkpoint: 'cp_ok2', if: 'x' }], onEnter: [{ checkpoint: 'cp_ok3' }, { choice: { options: [{ label: 'a', do: [{ checkpoint: 'cp_option' }] }] } }],
        onLeave: [{ checkpoint: 'cp_other_field' }], hotspots: [{ id: 'h', label: 'T', rect: [1, 1, 2, 2], onClick: [{ run2: [{ checkpoint: 'cp_hs_deep' }] }] }] });
      C.dialogues.t_dlg = { lines: [{ who: 'SAM', text: 'x', do: [{ checkpoint: 'cp_line' }], choices: [{ text: 'y', do: [{ run2: [{ checkpoint: 'cp_choice_deep' }] }] }] }] };
      const r = Voyage.checkpoints(); return { found: r.found.filter(x => x.scene === 't_n').map(x => x.id + '@' + x.list + '#' + x.index), bad: r.problems.filter(x => /^cp_(deep|option|other_field|hs_deep|line|choice_deep)$/.test(x.id)).map(x => x.id + ':' + x.problem).sort(), okAsBad: r.problems.filter(x => /^cp_ok/.test(x.id)).length }; }""")
    ck('F14 the rule is unchanged (only a direct item of onFirstEnter / onEnter is a marker) and everything else is reported wherever it sits: two levels down inside actions, in an option list of an action, in another scene field, nested in a hotspot list, in a dialogue line and nested under a dialogue choice',
       c2 == {'found': ['cp_ok1@onFirstEnter#0', 'cp_ok2@onFirstEnter#2', 'cp_ok3@onEnter#0'], 'bad': ['cp_choice_deep:NOT_IN_ENTRY_LIST', 'cp_deep:NOT_IN_ENTRY_LIST', 'cp_hs_deep:NOT_IN_ENTRY_LIST', 'cp_line:NOT_IN_ENTRY_LIST', 'cp_option:NOT_IN_ENTRY_LIST', 'cp_other_field:NOT_IN_ENTRY_LIST'], 'okAsBad': 0}, c2); ck('F no page errors (static)', not pn.errs, pn.errs); cxn.close(); br.close()
    # ══ G · the shape of a marker (final checkpoint validation correction; counted separately below) ══
    N1 = len(R); br = p.chromium.launch()
    SC3 = """() => { const S = Voyage.content.scenes, base = { period: 'present', day: 'Day 30', place: 'Test', time: '10:00 ST', art: S.d23_mess.art, audio: {}, actors: [], hotspots: [] }; window.__sink = [];
      Voyage.onCheckpoint(c => window.__sink.push(c.checkpoint));
      S.t_g = Object.assign({}, base, { onFirstEnter: [{ set: { inspected: true }, checkpoint: 'cp_inspected' }, { checkpoint: 'cp_first_key', set: { never_runs: true } }, { checkpoint: 'cp_plain' }, { set: { g_yes: true } },
        { checkpoint: 'cp_cond', if: 'g_yes' }, { checkpoint: 'cp_cond_off', if: 'g_no' }, { set: { g_after: true } }], onEnter: [{ set: { g_enter: true } }] }); }"""
    cxg, pg = fresh(br, URL + '?start=t_g#en'); pg.evaluate(SC3); c = pg.evaluate("Voyage.checkpoints()")
    mine = lambda xs: [x for x in xs if x.get('scene') == 't_g' or (x.get('where') or {}).get('scene') == 't_g']
    ck('G1 static: { set, checkpoint } is NOT a marker and is reported (MIXED_ACTION, with scene, list and position), whichever key comes first; a standalone { checkpoint } and one with only an `if` are the accepted markers',
       [(x['id'], x['list'], x['index']) for x in mine(c['found'])] == [('cp_plain', 'onFirstEnter', 2), ('cp_cond', 'onFirstEnter', 4), ('cp_cond_off', 'onFirstEnter', 5)]
       and [(x['id'], x['problem'], x['where']) for x in mine(c['problems'])] == [('cp_inspected', 'MIXED_ACTION', {'index': 0, 'scene': 't_g', 'list': 'onFirstEnter'}), ('cp_first_key', 'MIXED_ACTION', {'index': 1, 'scene': 't_g', 'list': 'onFirstEnter'})], (mine(c['found']), mine(c['problems'])))
    pg.click('#start button'); pg.wait_for_function("Voyage.state.flags.g_enter === true && !Voyage.state.busy", timeout=30000); pg.wait_for_timeout(200)
    o = pg.evaluate("({ sink: window.__sink, flags: Voyage.state.flags, reached: Voyage.log.events.filter(e => e.type === 'checkpoint_reached').map(e => e.id), ignored: Voyage.log.events.filter(e => e.type === 'checkpoint_ignored').map(e => [e.id, e.reason]) })")
    ck('G2 at run time the same rule: the mixed object runs its `set` and reports no checkpoint; with `checkpoint` written first it is ignored and logged (MIXED_ACTION), never offered as a place to resume; the standalone marker and the conditional one whose condition holds reach the sink, the one whose condition fails does not; the list runs to its end',
       o['sink'] == ['cp_plain', 'cp_cond'] and o['reached'] == ['cp_plain', 'cp_cond'] and o['ignored'] == [['cp_first_key', 'MIXED_ACTION']] and o['flags'] == {'inspected': True, 'g_yes': True, 'g_after': True, 'g_enter': True} and not pg.errs, (o, pg.errs)); cxg.close()
    cxg, pg = fresh(br, URL + '#en'); pg.evaluate(SC3); pg.evaluate("Voyage.log.start(); Voyage.state.started = true; Voyage.state.visited.t_g = true; document.getElementById('start').hidden = true")
    bad = pg.evaluate("""(async () => { const o = []; for (const id of ['cp_inspected', 'cp_first_key']) o.push((await Voyage.restoreScene({ kind: 'marker', scene: 't_g', list: 'onFirstEnter', checkpoint: id })).reason);
      return [o, Voyage.state.scene, Voyage.log.events.length, Object.keys(Voyage.state.flags).length]; })()""")
    r = pg.evaluate("Voyage.restoreScene({ kind: 'marker', scene: 't_g', list: 'onFirstEnter', checkpoint: 'cp_cond' })"); pg.wait_for_timeout(200); fl = pg.evaluate("Voyage.state.flags")
    ck('G3 Scene.cursorProblem / Scene.restore: a cursor naming either mixed object is refused (UNKNOWN_CHECKPOINT) and changes nothing; a cursor at the conditional marker is accepted and continues with the action after it, then onEnter',
       bad[0] == ['UNKNOWN_CHECKPOINT', 'UNKNOWN_CHECKPOINT'] and bad[2:] == [0, 0] and r['ok'] and fl == {'g_after': True, 'g_enter': True} and not pg.errs, (bad, r, fl, pg.errs)); cxg.close()
    # boot preflight: the fixture's cursor names a mixed object / a real marker in the resumed scene
    def boot_cursor(inject):
        cxb, pg = fresh(br, URL + '#en'); fxc = json.loads(json.dumps(fx)); fxc['cursor'] = {'kind': 'marker', 'scene': 'd24_inner', 'list': 'onEnter', 'checkpoint': 'cp_boot_test'}; put(pg, fxc); pg.close()
        pg = load(cxb); pg.evaluate("(a) => { const sc = Voyage.content.scenes.d24_inner; sc.onEnter = [a].concat(sc.onEnter || []); }", inject)
        r = pg.evaluate("Voyage.resumeFromBoot()"); pg.wait_for_timeout(400); s = pg.evaluate(LIVE); e = pg.errs; cxb.close(); return r, s, e
    r1, s1, e1 = boot_cursor({'set': {'boot_mixed': True}, 'checkpoint': 'cp_boot_test'}); r2, s2, e2 = boot_cursor({'checkpoint': 'cp_boot_test', 'if': 'never_set'})
    ck('G4 boot preflight: a record whose cursor names a mixed object is refused as INVALID_RECORD (cursor: unknown checkpoint) before anything is applied (no session, no event, nothing active); the same record with a real conditional marker there resumes',
       r1['ok'] is False and r1['reason'] == 'INVALID_RECORD' and r1['discard'] is False and 'unknown checkpoint' in str(r1['errors']) and UNTOUCHED(s1) and not e1 and r2['ok'] is True and s2['status']['active'] and s2['scene'] == 'd24_inner' and not e2, (r1, r2, e1, e2))
    cxg, pg = fresh(br, URL + '#en')
    d = pg.evaluate("""() => { const S = Voyage.content.scenes, base = { period: 'present', day: 'Day 30', place: 'Test', time: '10:00 ST', art: S.d23_mess.art, audio: {}, actors: [], hotspots: [] };
      const nest = (n, id) => { let v = [{ checkpoint: id }]; for (let i = 0; i < n; i++) v = [{ run2: v }]; return v[0]; };
      S.t_deep = Object.assign({}, base, { onFirstEnter: [nest(3, 'cp_shallow'), nest(20, 'cp_abyss'), { checkpoint: 'cp_top' }] });
      const r = Voyage.checkpoints(), at = x => (x.where || {}).scene === 't_deep'; return { found: r.found.filter(x => x.scene === 't_deep').map(x => x.id), problems: r.problems.filter(at).map(x => [x.id, x.problem, x.where.index, x.where.inside]) }; }""")
    ck('G5 depth: a marker nested within the supported depth is reported where it is (NOT_IN_ENTRY_LIST); one nested beyond it is not passed over in silence: that subtree is reported as TOO_DEEP at its entry-list position, so the content cannot validate as clean; the top-level marker next to them is still accepted',
       d == {'found': ['cp_top'], 'problems': [['cp_shallow', 'NOT_IN_ENTRY_LIST', 0, 'run2'], [None, 'TOO_DEEP', 1, 'run2']]} and not pg.errs, d)
    prod = pg.evaluate("(() => { delete Voyage.content.scenes.t_deep; return Voyage.checkpoints(); })()")
    ck('G6 the production content still validates clean under the stricter scan: the ten approved markers plus the eighteen of each route’s Days 24–25 and no problem (nothing in it is deeper than the scan follows)', AS(prod) == sorted(APPROVED + OUTER_D24) and len(prod['found']) == 10 + len(OUTER_D24) and prod['problems'] == [], prod); cxg.close(); br.close()
    NEW = R[N0:N1]; FIN = R[N1:]
print(f'\nmarker-shape checks (G): {sum(FIN)} passed, {len(FIN) - sum(FIN)} failed   ·   review-fix checks (F): {sum(NEW)} passed, {len(NEW) - sum(NEW)} failed   ·   original checks (E, R, V): {sum(R[:N0])} passed, {N0 - sum(R[:N0])} failed')
print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
