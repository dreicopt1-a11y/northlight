import pathlib, json
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
exec(open(HERE / '_helpers.py').read())
R = []
# Phase 2: the one-time Day 23 → Day 24 handoff. Each scenario plays Day 23 on the real board, commits a route on the real
# route board, and enters Day 24 through the existing button on the end card.
K = "VoyageCampaign"
FP = """(() => JSON.stringify([VoyageDays.S.d23, Voyage.persistent, Voyage.state.flags]))()"""                       # Day 23 source and persistent values
SIDE = """(() => JSON.stringify([VoyageCards.snapshot().filter(c => c.obtained_ms != null).map(c => c.id).sort(), Voyage.persistent.crew_morale, Voyage.persistent.morale_events, Voyage.log.events.length,
  Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k).length]), VoyageDays.S.d23.assign, VoyageDays.S.d23.dispatched, VoyageDays.S.d23.evidence.length]))()"""
TRY = "(() => { const r = VoyageCampaign.handoffToDay24(); return { ok: r.ok, activated: r.activated, reason: r.reason, active: VoyageCampaign.isActive() }; })()"

def play(br, plan, world, accept, route, lang='en'):
    cx = br.new_context(viewport={'width': 1440, 'height': 900}); pg = cx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.add_init_script("try { localStorage.setItem('voyage.d23.world', JSON.stringify({ mode: 'fixed', seed: '12345', hold2: '%s' })); } catch (e) {}" % world)
    pg.goto(URL + '?start=d23_brief#' + lang); pg.wait_for_timeout(400); pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); pg.click('#start button')
    until(pg, lambda s: s['scene'] == 'd23_bridge' and not s['busy'] and s['hs'] and not s['dlg'])
    pg.click('.hs[data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500)
    for c, tk in plan:
        pg.click(f'.cb-crew[data-crew="{c}"]'); pg.wait_for_timeout(60); pg.click(f'.cb-slot[data-task="{tk}"].can-drop:not(.is-filled) >> nth=0'); pg.wait_for_timeout(60)
    o = {'t_plan': pg.evaluate(TRY)}
    pg.click('[data-act="run"]'); pg.wait_for_timeout(200)
    if st(pg)['sheet']: pg.click('#cb-confirm [data-go]'); pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'report_mid'); pg.wait_for_timeout(700); o['t_mid'] = pg.evaluate(TRY)
    pg.click('[data-act="continue"]'); pg.wait_for_timeout(300)
    s = until(pg, lambda s: s['board'] in ('revise', 'report_end'))
    if s['board'] == 'revise':
        pg.wait_for_timeout(500)
        if accept: pg.click('.cb-crew[data-crew="MAREK"]'); pg.wait_for_timeout(120); pg.click('.cb-slot[data-task="HOLD2"].can-drop >> nth=0'); pg.wait_for_timeout(200); pg.click('[data-act="confirm"]')
        else: pg.click('[data-act="keep"]')
        pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'report_end'); pg.wait_for_timeout(700)
    o['t_1730'] = pg.evaluate(TRY); o['end_snap'] = pg.evaluate(K + ".serialize(" + K + ".snapshotNow())")
    pg.click('#cb [data-act="continue"]'); pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'route', 1500); pg.wait_for_timeout(900)
    o['t_board'] = pg.evaluate(TRY)
    other = 'SHERRARD_SOUND' if route == 'OUTER_PELAGIC' else 'OUTER_PELAGIC'
    pg.click(f'button[data-route="{other}"]'); pg.wait_for_timeout(200); pg.hover(f'button[data-route="{route}"]'); pg.wait_for_timeout(200)
    o['t_preview'] = pg.evaluate(TRY)                                              # one route selected, the other hovered: nothing committed
    pg.click(f'button[data-route="{route}"]'); pg.wait_for_timeout(200); pg.click('[data-act="route_commit"]'); pg.wait_for_timeout(300)
    o['t_confirm_open'] = pg.evaluate(TRY)                                         # the confirmation sheet is up, not yet confirmed
    pg.click('#cb-confirm [data-go]')
    pg.wait_for_timeout(500); until(pg, lambda s: pg.evaluate("VoyageDays.S.d23.ended === true"), 2000); pg.wait_for_timeout(900)
    # Day 23 is over: end card (and recap). Still Day 23 on screen.
    o['route_snap'] = pg.evaluate(K + ".serialize(" + K + ".snapshotNow())")
    o['t_endcard'] = pg.evaluate(TRY); o['status_endcard'] = pg.evaluate(K + ".handoffStatus()")
    if pg.evaluate("!document.getElementById('cb-recap').hidden"): o['t_recap'] = pg.evaluate(TRY)
    for sid in ('cb-recap',):
        if pg.evaluate(f"!document.getElementById('{sid}').hidden"): pg.click(f'#{sid} [data-close], #{sid} .cb-btn.primary'); pg.wait_for_timeout(300)
    pg.click('#btn-journal'); pg.wait_for_selector('#cb-journal:not([hidden])'); pg.wait_for_timeout(300); o['t_journal_before'] = pg.evaluate(TRY)
    pg.click('#cb-journal .jb-close') if pg.query_selector('#cb-journal .jb-close') else pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    o['fp_before'] = pg.evaluate(FP); o['morale_d23'] = pg.evaluate("[Voyage.persistent.crew_morale, (Voyage.persistent.morale_events || []).slice()]")
    o['cards_before'] = pg.evaluate("VoyageCards.snapshot().filter(c => c.obtained_ms != null).map(c => c.id).sort()")
    # enter Day 24 by the existing button on the end card
    # Phase 2.1 · source integrity. Built from the real, finished Day 23 state (a deep copy each time; the game's own state
    # is never changed): every flag the guard looks at is valid (settled, route committed, ending run, Day 24 scene) and
    # exactly one thing is wrong with the settlement. Then the untouched copy, with ended === false. Nothing may activate.
    o['neg'] = pg.evaluate("""(() => { const K = VoyageCampaign, real = VoyageDays.S.d23, before = JSON.stringify([real, Voyage.persistent]);
      const mk = fn => { const D = JSON.parse(JSON.stringify(real)); fn(D); return { day: D, def: VoyageDays.DAYS.d23, persistent: JSON.parse(JSON.stringify(Voyage.persistent)), meta: VOYAGE_CONTENT.meta, scene: 'd24_outer' }; };
      const run = fn => { const src = mk(fn), frozen = JSON.stringify(src.day), r = K.handoffToDay24(src); return { reason: r.reason, ok: r.ok, activated: r.activated, state: r.state, active: K.isActive(), read: K.active(), view: K.playerView(), open: K.openCores().length, srcSame: frozen === JSON.stringify(src.day), why: K.handoffStatus().last_refusal, blocked: K.handoffBlockedBy(src) }; };
      const cases = {
        valid_shape_is_accepted_by_the_guard: (() => { const src = mk(() => {}); return { reason: K.handoffBlockedBy(src), ok: null, activated: false, state: null, active: K.isActive(), read: K.active(), view: K.playerView(), open: 0, srcSame: true, why: null, blocked: K.handoffBlockedBy(src) }; })(),
        end_empty: run(D => { D.end = {}; }),
        end_without_results: run(D => { delete D.end.results; }),
        end_status_missing_a_task: run(D => { delete D.end.status.SEA_CHEST; }),
        end_commitments_not_a_list: run(D => { D.end.commitments = null; }),
        mid_record_missing: run(D => { D.mid = null; }),
        mid_status_missing: run(D => { D.midStatus = null; }),
        status_mismatch: run(D => { D.status.SEA_CHEST = D.end.status.SEA_CHEST === 'COMPLETED' ? 'PENDING' : 'COMPLETED'; }),
        cargo_mismatch: run(D => { D.cargo = D.end.cargo === 'RESECURED' ? 'HAND_TIGHTENED' : 'RESECURED'; }),
        results_mismatch: run(D => { D.results = Object.assign({}, D.results, { SEA_CHEST: ['not_the_recorded_result'] }); }),
        commitments_mismatch: run(D => { D.commitments = D.commitments.concat(['commit_radio']); }),
        not_a_final_status: run(D => { D.status.SEA_CHEST = 'IN_PROGRESS'; D.end.status.SEA_CHEST = 'IN_PROGRESS'; }),
        unknown_cargo: run(D => { D.cargo = 'MYSTERY_STATE'; D.end.cargo = 'MYSTERY_STATE'; }),
        unknown_commitment: run(D => { D.commitments = ['commit_other']; D.end.commitments = ['commit_other']; }),
        ended_false: run(D => { D.ended = false; }),
        route_not_matching: run(D => { D.route.id = 'SOMEWHERE_ELSE'; }) };
      const unknownSnap = (() => { const D = JSON.parse(JSON.stringify(real)); D.cargo = 'MYSTERY_STATE'; D.end.cargo = 'MYSTERY_STATE'; return K.fromDay23({ day: D, def: VoyageDays.DAYS.d23, persistent: Voyage.persistent, meta: VOYAGE_CONTENT.meta }).gaps; })();
      return { cases, realUntouched: before === JSON.stringify([real, Voyage.persistent]), status: K.handoffStatus(), unknownSnap }; })()""")
    pg.click('#title [data-d24]')
    pg.wait_for_function("/^d24_/.test(Voyage.state.scene || '')", timeout=60000); pg.wait_for_timeout(400)
    o['scene'] = pg.evaluate("Voyage.state.scene"); o['status'] = pg.evaluate(K + ".handoffStatus()")
    o['state'] = pg.evaluate(K + ".serialize(" + K + ".active())"); o['view'] = pg.evaluate(K + ".playerView()"); o['open'] = pg.evaluate(K + ".openCores()")
    o['fp_after'] = pg.evaluate(FP); o['cards_after'] = pg.evaluate("VoyageCards.snapshot().filter(c => c.obtained_ms != null).map(c => c.id).sort()")
    o['persist_keys'] = pg.evaluate("Object.keys(Voyage.persistent).sort()"); o['stored'] = pg.evaluate("Object.keys(localStorage).some(k => (localStorage.getItem(k) || '').includes('northlight.campaign'))")
    o['logged'] = pg.evaluate("Voyage.log.events.filter(e => /campaign|handoff/i.test(e.type)).length + Voyage.log.events.filter(e => JSON.stringify(e).includes('northlight.campaign')).length")
    # idempotency and isolation
    o['idem'] = pg.evaluate("""(() => { const K = VoyageCampaign, S = j => JSON.stringify(K.serialize(j)), side = %s;
      const a0 = S(K.active()), n0 = K.handoffStatus().attempts;
      const r1 = K.handoffToDay24(), r2 = K.handoffToDay24();
      // a different (tampered) source must not replace what is stored
      const D2 = JSON.parse(JSON.stringify(VoyageDays.S.d23)); D2.cargo = 'UNCHANGED'; D2.status.SEA_CHEST = 'PENDING'; D2.commitments = ['commit_radio', 'commit_radio']; D2.route.id = 'OTHER';
      const r3 = K.handoffToDay24({ day: D2, def: VoyageDays.DAYS.d23, persistent: { route_id: 'OTHER', reassignment_used: false, crew_morale: 0, morale_events: [] }, meta: VOYAGE_CONTENT.meta, scene: 'd24_outer' });
      for (let i = 0; i < 5; i++) { K.active(); K.playerView(); K.openCores(); K.handoffStatus(); }
      // a consumer changes what it was given
      const m = K.active(); m.cores.SEA_CHEST.resolved = !m.cores.SEA_CHEST.resolved; m.cores.HOLD2.stages.length = 0; m.shared.reassignment.used = !m.shared.reassignment.used; m.shared.morale.value = -99; m.commitments.push({ id: 'fake' }); m.world.hidden.hold2 = 'X'; m.crew.MAREK.days['24'].primary_used = true; m.voyage.day = 99;
      const pv = K.playerView(); pv.cores.length = 0; pv.reassignment.used = 'x'; pv.crew.SAM.today.current_task = 'HOLD2'; pv.knowledge.hold2.inspected = 'x';
      const r4 = K.handoffToDay24(); r4.state.voyage.route.id = 'X';
      return { same: [S(r1.state), S(r2.state), S(r3.state), S(K.active())].every(x => x === a0), flags: [r1, r2, r3].map(r => [r.ok, r.activated, r.reason]), attempts: K.handoffStatus().attempts - n0,
        sideSame: side === %s, pvFresh: K.playerView().cores.length > 0 && K.playerView().reassignment.used === K.active().shared.reassignment.used }; })()""" % (SIDE, SIDE))
    pg.click('#btn-journal'); pg.wait_for_selector('#cb-journal:not([hidden])'); pg.wait_for_timeout(300)
    pg.click('#cb-journal .jb-close') if pg.query_selector('#cb-journal .jb-close') else pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    o['state_after_journal'] = pg.evaluate(K + ".serialize(" + K + ".active())"); o['fp_after_all'] = pg.evaluate(FP)
    # the existing Day 24 preview is what it was
    o['ui'] = pg.evaluate("({ linger: !!document.getElementById('linger'), board: !document.getElementById('cb').hidden, sea: !!document.querySelector('#art .mv-sea-near'), buttons: document.querySelectorAll('#linger button').length })")
    pg.wait_for_function("Voyage.log.events.some(e => e.type === 'linger_end')", timeout=20000); pg.wait_for_timeout(1300)
    o['end_card'] = pg.evaluate("document.getElementById('title').innerText"); o['state_at_end'] = pg.evaluate(K + ".serialize(" + K + ".active())")
    o['d24_events'] = pg.evaluate("[...new Set(Voyage.log.events.slice(Voyage.log.events.findIndex(e => e.type === 'day24_opening_start')).map(e => e.type))]")
    o['valid'] = pg.evaluate(K + ".validate(" + K + ".active())"); o['errs'] = errs
    cx.close(); return o

stage = lambda st, core: {s['id']: s['state'] for s in st['cores'][core]['stages']}
def checks(tag, o, route):
    refused = lambda k, why: o[k] == {'ok': False, 'activated': False, 'reason': why, 'active': False}
    ck(f'{tag} A no handoff while planning, at 14:00 or right after the 17:30 settlement', refused('t_plan', 'DAY23_NOT_SETTLED') and refused('t_mid', 'DAY23_NOT_SETTLED') and refused('t_1730', 'ROUTE_NOT_COMMITTED'), [o['t_plan'], o['t_mid'], o['t_1730']])
    ck(f'{tag} A no handoff on the route board, with a route only selected or hovered, or with the confirmation still open', refused('t_board', 'ROUTE_NOT_COMMITTED') and refused('t_preview', 'ROUTE_NOT_COMMITTED') and refused('t_confirm_open', 'ROUTE_NOT_COMMITTED'), [o['t_board'], o['t_preview'], o['t_confirm_open']])
    ck(f'{tag} A no handoff on the Day 23 end card, in the recap or with the Journal open, although the route is committed', refused('t_endcard', 'NOT_IN_DAY24') and refused('t_journal_before', 'NOT_IN_DAY24') and ('t_recap' not in o or refused('t_recap', 'NOT_IN_DAY24')) and o['status_endcard']['active'] is False, [o['t_endcard'], o['t_journal_before']])
    s, e, r = o['state'], o['end_snap'], o['route_snap']
    # [Schema 6] Sherrard Sound's handoff also opens its own Day 24 work (route Cores / Daily Tasks carry `route`). Day 23's
    # continuity is checked on Day 23's records alone; the route work is checked on its own (tests/inner_route_state.py).
    route_work = sorted([k for k, v in s['cores'].items() if 'route' in v] + [k for k, v in s['daily'].items() if 'route' in v])
    s = dict(s, cores={k: v for k, v in s['cores'].items() if 'route' not in v}, daily={k: v for k, v in s['daily'].items() if 'route' not in v})
    o['open'] = [x for x in o['open'] if x['id'] not in route_work]   # in place: the scenario checks after this read it too
    ck(f'{tag} [Schema 6] the handoff opens the route’s own Day 24 work and nothing else: Sherrard Sound its Deck Core and Shoreline watch, Outer Pelagic none', route_work == (['DECK_TIDY', 'SHORELINE_VIS'] if route == 'SHERRARD_SOUND' else []), route_work)
    n = o['neg']; c = n['cases']; want = {'end_empty': 'DAY23_SETTLEMENT_INCOMPLETE', 'end_without_results': 'DAY23_SETTLEMENT_INCOMPLETE', 'end_status_missing_a_task': 'DAY23_SETTLEMENT_INCOMPLETE', 'end_commitments_not_a_list': 'DAY23_SETTLEMENT_INCOMPLETE',
        'mid_record_missing': 'DAY23_SETTLEMENT_INCOMPLETE', 'mid_status_missing': 'DAY23_SETTLEMENT_INCOMPLETE', 'status_mismatch': 'DAY23_SETTLEMENT_INCONSISTENT', 'cargo_mismatch': 'DAY23_SETTLEMENT_INCONSISTENT', 'results_mismatch': 'DAY23_SETTLEMENT_INCONSISTENT',
        'commitments_mismatch': 'DAY23_SETTLEMENT_INCONSISTENT', 'not_a_final_status': 'DAY23_SETTLEMENT_INCONSISTENT', 'unknown_cargo': 'UNKNOWN_CARGO_STATE', 'unknown_commitment': 'UNKNOWN_COMMITMENT', 'ended_false': 'DAY23_ENDING_NOT_COMPLETE', 'route_not_matching': 'ROUTE_NOT_COMMITTED'}
    ck(f'{tag} 2.1 the unchanged copy of the finished Day 23 passes the guard (so each refusal below is caused by the one thing changed)', c['valid_shape_is_accepted_by_the_guard']['reason'] is None)
    ck(f'{tag} 2.1 an empty or incomplete final settlement is refused although route, ending and scene are all valid (D.end = {{}} is not a settlement)', all(c[k]['reason'] == want[k] for k in ('end_empty', 'end_without_results', 'end_status_missing_a_task', 'end_commitments_not_a_list', 'mid_record_missing', 'mid_status_missing')) and c['end_empty']['why']['errors'], {k: c[k]['reason'] for k in want})
    ck(f'{tag} 2.1 a final settlement that disagrees with the live reported state is refused (status, cargo, results, commitments, a non-final status)', all(c[k]['reason'] == want[k] for k in ('status_mismatch', 'cargo_mismatch', 'results_mismatch', 'commitments_mismatch', 'not_a_final_status')) and c['cargo_mismatch']['why']['errors'], {k: c[k]['reason'] for k in want})
    ck(f'{tag} 2.1 an unknown final cargo state is refused, not treated as UNCHANGED; the read-only snapshot flags it as a gap', c['unknown_cargo']['reason'] == 'UNKNOWN_CARGO_STATE' and c['unknown_commitment']['reason'] == 'UNKNOWN_COMMITMENT' and 'UNKNOWN_CARGO_STATE' in n['unknownSnap'], [c['unknown_cargo']['reason'], n['unknownSnap']])
    ck(f'{tag} 2.1 a complete settlement with ended === false returns DAY23_ENDING_NOT_COMPLETE; an uncommitted route still ROUTE_NOT_COMMITTED', c['ended_false']['reason'] == 'DAY23_ENDING_NOT_COMPLETE' and c['route_not_matching']['reason'] == 'ROUTE_NOT_COMMITTED')
    rej = [c[k] for k in want]
    ck(f'{tag} 2.1 none of the {len(rej)} refused attempts set the internal state: not active, nothing readable, nothing returned', all(x['ok'] is False and x['activated'] is False and x['state'] is None and x['active'] is False and x['read'] is None and x['view'] is None and x['open'] == 0 and x['blocked'] == x['reason'] for x in rej) and n['status']['active'] is False)
    ck(f'{tag} 2.1 refused attempts leave the source they were given, the real Day 23 state and persistent values untouched', all(x['srcSame'] for x in rej) and n['realUntouched'] and o['fp_before'] == o['fp_after'])
    ck(f'{tag} 2.1 after {len(rej)} refusals the legitimate source still activates, exactly once', o['status']['active'] and o['status']['last_refusal'] is None and o['idem']['flags'] == [[True, False, 'ALREADY_ACTIVE']] * 3)
    ck(f'{tag} A entering Day 24 by the existing button activates it, once, by itself', o['status']['active'] and o['status']['day'] == 24 and o['status']['last_refusal'] is None and o['scene'] == ('d24_outer' if route == 'OUTER_PELAGIC' else 'd24_inner'), o['status'])
    ck(f'{tag} B the committed route is kept ({route})', s['voyage']['route'] == {'committed': True, 'id': route} and o['view']['route']['id'] == route)
    ck(f'{tag} the active day is unambiguous: Day 24, entered from Day 23', s['voyage']['day'] == 24 and s['transition'] == {'from_day': 23, 'to_day': 24, 'kind': 'DAY_HANDOFF', 'source_phase': 'ROUTE_COMMITTED'} and s['source'] == {'from': 'day23', 'phase': 'DAY24_START'} and s['version'] == 6 and s['ledger'] == [{'id': 'handoff:24', 'type': 'DAY_HANDOFF', 'day': 24}] and o['valid']['ok'], [s['transition'], o['valid']])
    ck(f'{tag} C Core progress is exactly Day 23’s final result: no stage lost, repeated or added; performers and provenance kept', s['cores'] == r['cores'] == e['cores'], [stage(s, 'HOLD2'), stage(e, 'HOLD2')])
    ck(f'{tag} D the reassignment allowance is carried as it stood (not reset, not doubled), with its source', s['shared']['reassignment'] == r['shared']['reassignment'] and s['shared']['reassignment']['allowance'] == 1 and (s['shared']['reassignment']['used_source'] is None) == (not s['shared']['reassignment']['used']), s['shared']['reassignment'])
    ck(f'{tag} D morale is carried exactly as Day 23 left it; no event is applied by the handoff; no incident is made up', [s['shared']['morale']['value'], s['shared']['morale']['events_applied']] == o['morale_d23'] and s['shared']['incidents'] == [], [s['shared']['morale'], o['morale_d23']])
    ck(f'{tag} [3A] Day 23 ended with morale at the start value and no event, whatever was decided at 14:00; Day 24 starts with the same; a repeated handoff applies nothing', o['morale_d23'] == [6, []] and s['shared']['morale']['value'] == 6 and s['shared']['morale']['events_applied'] == [] and s['shared']['incidents'] == [] and o['idem']['sideSame'], [o['morale_d23'], s['shared']['morale']])
    d23 = {c: v['days']['23'] for c, v in s['crew'].items()}; d24 = {c: v['days']['24'] for c, v in s['crew'].items()}
    ck(f'{tag} D crew: Day 23 history kept as it was; Day 24 opens empty for everyone (nobody used, assigned, dispatched or locked)', d23 == {c: v['days']['23'] for c, v in r['crew'].items()} and all(x == {'primary_used': False, 'confirmed_task': None, 'current_task': None, 'draft_task': None, 'interrupted_from': None, 'late_assignment': False, 'qualified_for': []} for x in d24.values()) and s['crew']['JONAS']['assignable'] is False, d24['MAREK'])
    ck(f'{tag} E radio and weather are closed Day 23 outcomes; no Day 24 task is made up', all(d['final'] and d['closed'] and d['carries_forward'] is False and d['day'] == 23 for d in s['daily'].values()) and sorted(s['daily']) == ['MF_RADIO', 'WX_LOG'] and sorted(s['cores']) == ['HOLD2', 'SEA_CHEST'] and {d['id']: d['outcome'] for d in s['daily'].values()} == {d['id']: d['outcome'] for d in r['daily'].values()})
    ck(f'{tag} E commitments carried once each, still PENDING', s['commitments'] == r['commitments'] and len({c['id'] for c in s['commitments']}) == len(s['commitments']) and all(c['status'] == 'PENDING' for c in s['commitments']), s['commitments'])
    i = o['idem']
    ck(f'{tag} F triggered again (twice, and once with a different source): the stored state is returned unchanged, nothing recomputed', i['same'] and i['flags'] == [[True, False, 'ALREADY_ACTIVE']] * 3 and i['attempts'] == 4, i)
    ck(f'{tag} F read repeatedly, Journal reopened, preview played to its end: still the same state', o['state_after_journal'] == o['state'] and o['state_at_end'] == o['state'])
    ck(f'{tag} G the Day 23 source and persistent values are not touched by the handoff or by any later call', o['fp_before'] == o['fp_after'] == o['fp_after_all'])
    ck(f'{tag} G a consumer cannot change the stored state through anything it is given (active, playerView, handoff result)', i['same'] and i['pvFresh'])
    ck(f'{tag} G no evidence, work, assignment, morale event, log entry or storage write comes from the handoff', o['cards_before'] == o['cards_after'] and i['sideSame'] and o['logged'] == 0 and not o['stored'] and not any('campaign' in k.lower() for k in o['persist_keys']), [o['logged'], o['stored'], o['persist_keys']])
    pv = json.dumps(o['view'])
    ck(f'{tag} G the player view has no hidden world: no `world`, no hidden value, nothing called safe', 'world' not in o['view'] and 'LATENT_SLACK' not in pv and 'NOMINAL_TENSION' not in pv and 'hidden' not in pv and 'safe' not in pv.lower() and s['world']['hidden']['hold2'] in ('LATENT_SLACK', 'NOMINAL_TENSION'))
    ck(f'{tag} G player view: today’s capacity apart from history; open work matches the internal state where the crew has seen it', all(v['today'] == d24[c] and v['history'] == {'23': d23[c]} for c, v in o['view']['crew'].items()) and o['view']['day'] == 24)
    played = route in ('OUTER_PELAGIC', 'SHERRARD_SOUND') and not any(c['lifecycle'] == 'LEGACY_EXCLUDED' for c in o['state']['cores'].values())   # [Phase 4.2] a normal Outer Pelagic voyage plays Day 24 (tests/day24_loop.py); [inner V1.4] so does Sherrard Sound (tests/inner_route_play.py)
    ck(f'{tag} I ' + ('[4.2] the opening is the same sea view; no end card: the day goes on into the wheelhouse; nothing is dispatched or settled by the opening' if played else 'Day 24 still shows the scenic preview and its end card; no task board, no Day 24 work or outcome'), o['ui'] == {'linger': True, 'board': False, 'sea': True, 'buttons': 0} and (('END OF PLAYTEST PREVIEW' not in o['end_card'].upper() and o['state_at_end']['ledger'] == [{'day': 24, 'id': 'handoff:24', 'type': 'DAY_HANDOFF'}]) if played else ('END OF PLAYTEST PREVIEW' in o['end_card'].upper())) and not any(t.startswith(('assign', 'task_', 'resolution', 'outcome', 'chart_', 'morale', 'evidence')) for t in o['d24_events']), [o['ui'], o['d24_events']])
    ck(f'{tag} no JavaScript errors', not o['errs'], o['errs'])

with sync_playwright() as p:
    br = p.chromium.launch()
    S, N = 'LATENT_SLACK', 'NOMINAL_TENSION'
    INS, TMP, TOOL = 'INSPECT_SUPPORTS', 'TEMPORARY_SECURE', 'TOOL_SECURE'

    # 1 · Sam inspects, Marek moved at 14:10, Claire on the radio → Outer Pelagic
    o = play(br, [('SAM', 'HOLD2'), ('MAREK', 'SEA_CHEST'), ('CLAIRE', 'MF_RADIO')], S, True, 'OUTER_PELAGIC'); t = '1 Marek moved · Outer Pelagic ·'; checks(t, o, 'OUTER_PELAGIC'); s = o['state']
    ck(t + ' C Hold 2 resolved by Marek’s tool work: not carried forward', s['cores']['HOLD2']['resolved'] is True and s['cores']['HOLD2']['lifecycle'] == 'RESOLVED' and s['cores']['HOLD2']['remaining'] == [] and [x['id'] for x in o['open']] == ['SEA_CHEST'])
    ck(t + ' C sea-chest: the cleaned filter is kept (Marek), only the cooling-flow check is carried', stage(s, 'SEA_CHEST') == {'CLEAN_FILTER': 'DONE', 'CHECK_COOLING_FLOW': 'NOT_DONE'} and s['cores']['SEA_CHEST']['stages'][0]['performers'] == ['MAREK'] and o['open'] == [{'id': 'SEA_CHEST', 'core_id': 'C23-SC', 'mandatory_day': 25, 'remaining': ['CHECK_COOLING_FLOW']}], o['open'])
    ck(t + ' D the allowance used on Day 23 stays used on Day 24, with the 14:10 decision as its source', s['shared']['reassignment']['used'] is True and s['shared']['reassignment']['used_on_day'] == 23 and s['shared']['reassignment']['used_source'] == {'day': 23, 'at': '14:10', 'event': 'revision_decision', 'kind': 'INTERRUPT', 'moved': 'MAREK', 'from': 'SEA_CHEST', 'to': 'HOLD2', 'displaced': None}, s['shared']['reassignment'])
    ck(t + ' D Marek used Day 23’s assignment and is free on Day 24', s['crew']['MAREK']['days']['23']['primary_used'] is True and s['crew']['MAREK']['days']['23']['interrupted_from'] == 'SEA_CHEST' and s['crew']['MAREK']['days']['24']['primary_used'] is False)
    ck(t + ' E Claire’s Day 24 06:30 check-in is one PENDING commitment; the radio task itself is DONE and closed', [(c['id'], c['day'], c['time'], c['status']) for c in s['commitments']] == [('commit_radio', 24, '06:30', 'PENDING')] and s['daily']['MF_RADIO']['outcome'] == 'DONE' and s['daily']['MF_RADIO']['closed'] and s['commitments'][0]['source'] == {'task': 'MF_RADIO', 'day': 23, 'by': 'CLAIRE'}, s['commitments'])
    ck(t + ' the afternoon work-record note is carried, nothing else', s['gaps'] == ['AFTERNOON_WORK_RECORD_NOT_FILED'])

    # 2 · Sam + Captain, plan kept → Sherrard Sound
    o = play(br, PLANS['B'], S, False, 'SHERRARD_SOUND'); t = '2 plan kept · Sherrard Sound ·'; checks(t, o, 'SHERRARD_SOUND'); s = o['state']
    ck(t + ' C Hold 2 unresolved after temporary tightening and lashing: only the tool securing is carried (the board said COMPLETED)', s['cores']['HOLD2']['resolved'] is False and s['cores']['HOLD2']['remaining'] == [TOOL] and s['cores']['HOLD2']['assignment_status'] == 'COMPLETED' and stage(s, 'HOLD2') == {INS: 'DONE', TMP: 'DONE', TOOL: 'NOT_DONE'})
    ck(t + ' C sea-chest resolved with both stages: not carried forward', s['cores']['SEA_CHEST']['resolved'] is True and [x['id'] for x in o['open']] == ['HOLD2'] and o['open'][0]['remaining'] == [TOOL])
    ck(t + ' D the unused allowance stays available; not doubled', s['shared']['reassignment']['used'] is False and s['shared']['reassignment']['used_source'] is None and s['shared']['reassignment']['allowance'] == 1)
    hv = [c for c in o['view']['cores'] if c['id'] == 'HOLD2'][0]
    ck(t + ' player view: the crew saw the looseness, so the tool securing is shown as open work', hv['open_work'] == [TOOL] and hv['resolved'] is False)

    # 3 · nobody inspects Hold 2, the Captain makes the radio call → Outer Pelagic
    o = play(br, [('CAPTAIN', 'MF_RADIO'), ('MAREK', 'SEA_CHEST')], S, None, 'OUTER_PELAGIC'); t = '3 nobody inspects ·'; checks(t, o, 'OUTER_PELAGIC'); s = o['state']
    ck(t + ' C internally Hold 2 owes the inspection and the tool securing', s['cores']['HOLD2']['resolved'] is False and s['cores']['HOLD2']['remaining'] == [INS, TOOL] and [x['remaining'] for x in o['open'] if x['id'] == 'HOLD2'] == [[INS, TOOL]])
    hv = [c for c in o['view']['cores'] if c['id'] == 'HOLD2'][0]; pv = json.dumps(o['view'])
    ck(t + ' G the player is owed only the inspection: no securing job, no looseness, no measurement for a defect nobody has seen', hv['open_work'] == [INS] and hv['done'] == [] and o['view']['knowledge']['hold2']['looseness_observed'] is None and 'TOOL_SECURE' not in pv and '6 mm' not in pv and 'LOOSENESS' not in pv, hv)
    ck(t + ' E no appointment appears when none was arranged; the weather log nobody kept does not come back', s['commitments'] == [] and s['daily']['WX_LOG']['outcome'] == 'NOT_DONE' and s['daily']['WX_LOG']['closed'] and 'WX_LOG' not in [x['id'] for x in o['open']])

    # 4 · Marek alone in Hold 2 → Sherrard Sound
    o = play(br, [('MAREK', 'HOLD2'), ('CLAIRE', 'MF_RADIO')], S, None, 'SHERRARD_SOUND'); t = '4 Marek alone ·'; checks(t, o, 'SHERRARD_SOUND'); s = o['state']
    ck(t + ' C Hold 2 resolved; sea-chest never started: both stages carried', s['cores']['HOLD2']['resolved'] is True and o['open'] == [{'id': 'SEA_CHEST', 'core_id': 'C23-SC', 'mandatory_day': 25, 'remaining': ['CLEAN_FILTER', 'CHECK_COOLING_FLOW']}], o['open'])

    # 5 · legacy facilitator world (nothing loose)
    o = play(br, [('SAM', 'HOLD2'), ('MAREK', 'SEA_CHEST'), ('CLAIRE', 'MF_RADIO')], N, None, 'OUTER_PELAGIC'); t = '5 legacy world ·'; checks(t, o, 'OUTER_PELAGIC'); s = o['state']
    ck(t + ' H the no-looseness outcome is carried marked as legacy: neither resolved nor open, not in the lifecycle, not shown to the player as a Core', s['cores']['HOLD2']['compatibility'] == 'LEGACY_NO_LOOSENESS_REPORTED' and s['cores']['HOLD2']['resolved'] is None and s['cores']['HOLD2']['lifecycle'] == 'LEGACY_EXCLUDED' and o['open'] == [] and [c['id'] for c in o['view']['cores']] == ['SEA_CHEST'] and s['gaps'] == ['LEGACY_NO_LOOSENESS_OUTCOME'], [s['cores']['HOLD2']['lifecycle'], o['open']])

    # 6 · invalid sources fail safely; a facilitator jump straight to Day 24 changes nothing and the preview runs
    cx = br.new_context(viewport={'width': 1440, 'height': 900}); pg = cx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL + '?start=d24_outer#en'); pg.wait_for_timeout(500); pg.click('#btn-start'); pg.wait_for_function("!!document.getElementById('linger')", timeout=30000); pg.wait_for_timeout(300)
    b = pg.evaluate("""(() => { const K = VoyageCampaign, before = JSON.stringify([VoyageDays.S.d23, Voyage.persistent]);
      const tries = [K.handoffToDay24(), K.handoffToDay24(null), K.handoffToDay24({}), K.handoffToDay24({ day: { end: {}, route: { id: 'OUTER_PELAGIC' }, ended: true }, persistent: { route_id: 'OUTER_PELAGIC' }, def: null, scene: 'd24_outer' }),
        K.handoffToDay24({ day: { end: {}, route: { id: 'OUTER_PELAGIC' }, ended: true, status: {} }, persistent: { route_id: 'OUTER_PELAGIC' }, def: { crew: 5, tasks: 'x' }, scene: 'd24_outer' }),
        K.handoffToDay24({ day: Object.assign(JSON.parse(JSON.stringify(VoyageDays.S.d23)), { end: {}, ended: true, route: { id: 'OUTER_PELAGIC' } }), def: VoyageDays.DAYS.d23, persistent: { route_id: 'SHERRARD_SOUND' }, meta: VOYAGE_CONTENT.meta, scene: 'd24_outer' })];
      return { tries: tries.map(r => [r.ok, r.activated, r.reason, r.state]), active: K.isActive(), view: K.playerView(), open: K.openCores(), state: K.active(), status: K.handoffStatus(), untouched: before === JSON.stringify([VoyageDays.S.d23, Voyage.persistent]), linger: !!document.getElementById('linger'), scene: Voyage.state.scene }; })()""")
    ck('6 H a jump straight to Day 24 (Day 23 not played): refused, nothing stored, nothing readable', b['status']['last_refusal'] is not None and not b['active'] and b['view'] is None and b['state'] is None and b['open'] == [], b['status'])
    ck('6 H missing, empty, malformed and inconsistent sources are all refused without an exception', [t[:2] for t in b['tries']] == [[False, False]] * 6 and [t[2] for t in b['tries']] == ['DAY23_NOT_SETTLED', 'DAY23_NOT_SETTLED', 'NO_DAY23_STATE', 'NO_DAY23_STATE', 'NO_DAY23_STATE', 'DAY23_SETTLEMENT_INCOMPLETE'] and all(t[3] is None for t in b['tries']), [t[:3] for t in b['tries']])
    pg.wait_for_function("Voyage.log.events.some(e => e.type === 'linger_end')", timeout=20000); pg.wait_for_timeout(1200)
    ck('6 H Day 23 is untouched and the existing preview runs to its end card as before', b['untouched'] and b['linger'] and b['scene'] == 'd24_outer' and 'END OF PLAYTEST PREVIEW' in pg.evaluate("document.getElementById('title').innerText").upper() and not errs, errs)
    cx.close()
    br.close()
print(f'\n{sum(R)}/{len(R)} passed')
