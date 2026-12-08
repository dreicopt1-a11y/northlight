"""Phase 4.2 · the playable Day 24 loop on Outer Pelagic, and Day 25 up to its 09:00 dispatch.

Everything is played through the real controls (hotspots, the Today's Work board, its buttons, the keyboard for lines).
  A  ONE VOYAGE WITH REAL SAVES (?save=1, a browser profile on disk): prologue → Day 23 (plan C kept: Hold 2 inspected and
     hand-secured by Sam, sea-chest untouched) → Outer Pelagic → Day 24 opening → handover → free look → board → dispatch
     → the browser is CLOSED → Continue → noon → settlement → results → summary → dusk → night → Day 25 morning → board
     (Marek locked to the sea-chest) → dispatch → end card. Screenshots go to tests/.out/day24_loop/.
  B  A SCHEMA 3 SAVE through the normal path: the generation published at the Day 24 marker is rewritten as a Save/Load V1
     build wrote it (Campaign Schema 3: no ledger, no ops, no day log; checksum made right), the browser is closed, the
     page is opened and Continue pressed; then the voyage is played on to the next publication.
  C  BOTH CORES LEFT OPEN (no saving, ?start=d23_brief): nobody is sent to either Core on Day 24; Day 25 then demands a
     choice for Marek (LOCKED_DUAL_CHOOSE), in Chinese.
Not covered: sound, real screens, the inner route's Day 24 (unchanged preview: tests/day24_opening.py)."""
import json, pathlib, shutil, tempfile, copy
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
_s3 = (HERE / 'save_load_storage.py').read_text(encoding='utf-8'); exec(_s3[:_s3.index('\nwith sync_playwright() as p:')])
R = []
SHOTS = OUT / 'day24_loop'; SHOTS.mkdir(parents=True, exist_ok=True)
DB = "(() => { const d = document.getElementById('db'); return d && !d.hidden ? d.dataset.mode : null; })()"
SCENE = "Voyage.state.scene"
K = "VoyageCampaign"
def shot(pg, name): pg.wait_for_timeout(350); pg.screenshot(path=str(SHOTS / (name + '.png')))
def go(pg, cond, n=700):
    """Advance spoken lines until cond() holds. Two free-look scenes that only wait are left by their own exit when the
    caller wants something beyond them: the Day 24 dusk (End Day) and the Day 25 morning look (the chart table). A
    caller that wants to stay there asks for that scene at rest, which holds before anything is clicked."""
    for _ in range(n):
        if cond(): return
        s = st(pg)
        if s['dlg'] and not s['choice']: pg.evaluate("document.activeElement && document.activeElement.blur()"); pg.keyboard.press('Space')
        elif not s['busy'] and not s['dlg'] and s['hs'] > 0 and pg.evaluate(DB) is None:
            if cond(): return                                     # the scene came to rest between the check above and this look: it may be the place the caller asked for
            sid = pg.evaluate(SCENE)
            if sid == 'outer_d24_dusk' and pg.query_selector('.hs-back'): pg.wait_for_timeout(250); pg.click('.hs-back')
            elif sid == 'outer_d25_walk_bridge' and pg.query_selector('.hs[data-id="outer_board_d25"]'): pg.wait_for_timeout(250); pg.click('.hs[data-id="outer_board_d25"]')
        pg.wait_for_timeout(70)
    raise RuntimeError('stuck ' + json.dumps(st(pg)) + ' db=' + str(pg.evaluate(DB)))
def scene(pg, sid, rest=False): go(pg, lambda: pg.evaluate(SCENE) == sid and (not rest or (not st(pg)['busy'] and st(pg)['hs'] > 0)))
def board(pg, mode='plan'): go(pg, lambda: pg.evaluate(DB) == mode); pg.wait_for_timeout(450)
def assign(pg, crew, task): pg.click(f'#db .cb-crew[data-crew="{crew}"]'); pg.wait_for_timeout(70); pg.click(f'#db button.cb-slot[data-task="{task}"] >> nth=0'); pg.wait_for_timeout(110)
def spoken(pg, dlg):
    """String ids of the lines of a dialogue that were actually shown, in order."""
    return pg.evaluate("d => Voyage.log.events.filter(e => e.type === 'line_shown' && e.dialogue === d).map(e => Voyage.content.dialogues[d][e.line].src)", dlg)
def camp(pg): return pg.evaluate(f"(() => {{ const a = {K}.active(); return a ? JSON.parse(JSON.stringify({K}.serialize(a))) : null; }})()")
def saved_cp(pg, cp, timeout=40000): pg.wait_for_function("c => VoyageSave.status().saved && VoyageSave.status().saved.checkpoint === c", arg=cp, timeout=timeout); pg.wait_for_timeout(200)
def db_text(pg): return pg.evaluate("document.getElementById('db').innerText.replace(/\\s+/g, ' ').trim()")
def prologue_to_day23(pg):
    wheelhouse(pg); logbook(pg)
    pg.click('#scene-motion [data-id="humidity_strip"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500)
    pg.click('.cb-crew[data-crew="MAREK"]'); pg.click('.cb-slot[data-task="PROTECT_CARGO"][data-slot="1"]'); pg.wait_for_timeout(150); pg.click('[data-act="run"]'); pg.wait_for_timeout(400)
    pg.wait_for_function("!document.getElementById('cb-debrief').hidden", timeout=20000); pg.wait_for_timeout(600); pg.click('#cb-debrief [data-db-go]')
    until(pg, lambda s: s['scene'] == 'd22_wheelhouse_return' and not s['busy'] and s['hs'] and not s['dlg']); pg.wait_for_function("!document.querySelector('.stamp')", timeout=10000); settle_rest(pg)
    pg.click('#scene-motion [data-id="wheelhouse_door"]'); until(pg, lambda s: pg.evaluate("!!window.__saves.d23_brief_open")); to_bridge(pg)
def day23(pg, plan, accept, route):
    plan_and_run(pg, PLANS[plan]); report_mid(pg); decide(pg, accept); to_route_board(pg); choose_route(pg, route); to_end_card(pg); to_day24(pg)
LEDGER = lambda c: [e['id'] for e in c['ledger']]
FREE = {'primary_used': False, 'confirmed_task': None, 'current_task': None, 'draft_task': None, 'interrupted_from': None, 'late_assignment': False, 'qualified_for': []}

with sync_playwright() as p:
    # ══ A · one voyage with real saves ════════════════════════════════════════════════════════════
    prof = tempfile.mkdtemp(prefix='northlight-d24-')
    def launch(): cx = p.chromium.launch_persistent_context(prof, viewport={'width': 1440, 'height': 900}, reduced_motion='reduce'); cx.add_init_script(FAULT); return cx
    cx = launch(); put(cx, {}, {'voyage.d23.world': json.dumps({'mode': 'fixed', 'seed': '12345', 'hold2': 'LATENT_SLACK'})})
    pg = page(cx); prologue_to_day23(pg); day23(pg, 'C', False, 'OUTER_PELAGIC')
    saved_cp(pg, 'd24_outer_open'); k24 = prod(pg); e24 = env_of(k24)
    ck('A the Day 24 marker is published as before: authority CAMPAIGN, Campaign Schema 4, ledger [handoff:24]; the day opens with its approved tasks (O24-ETA, D24-SWELL open; O25-RECV not yet) and an entry snapshot: Hold 2 inspected and unresolved (by Sam), sea-chest untouched, [12-01] no allowance field',
       e24['authority'] == 'CAMPAIGN' and e24['campaign']['version'] == 6 and LEDGER(e24['campaign']) == ['handoff:24'] and sorted(e24['campaign']['ops']) == ['D24-SWELL', 'O24-ETA'] and all(o['status'] == 'OPEN' for o in e24['campaign']['ops'].values())
       and e24['campaign']['daylog']['24']['entry'] == {'h2': 'INSPECTED_UNRESOLVED', 'h2_legacy': False, 'h2_inspected_by_sam': True, 'sc_stage1': False, 'sc_resolved': False, 'eta_done': False}, e24['campaign']['daylog'])
    scene(pg, 'outer_d24_handover'); shot(pg, 'A01_d24_handover')
    scene(pg, 'outer_d24_walk_bridge', rest=True); shot(pg, 'A02_d24_free_look')
    ck('A the game goes on after the Day 23 end card: Day 24 is played, not previewed (no end card; the wheelhouse is at rest with its hotspots: board, door, stairs)',
       pg.evaluate("Voyage.state.ended") is False and pg.evaluate("[...document.querySelectorAll('.hs[data-id]')].map(h => h.dataset.id)") == ['outer_board_d24', 'outer_door_deck', 'outer_stairs_mess'] and pg.evaluate("document.getElementById('title').hidden !== false || !/End of/.test(document.getElementById('title').innerText)"), st(pg))
    ck('A D24-00 and D24-02 as the state has it: the dawn narration; Jonas; Claire on the quiet channel (no Northern Star report exists: DEC-05); Hold 2 inspected-unresolved × sea-chest open → Marek, Sam, Marek, then Claire "both hit day three tomorrow"; the common closing line. No line of another state',
       spoken(pg, 'outer_d24_00_open') == ['NL_D24_00_001'] and spoken(pg, 'outer_d24_02_jonas') == ['NL_D24_02_001', 'NL_D24_02_002'] and spoken(pg, 'outer_d24_02_crew') == ['NL_D24_02_003', 'NL_D24_02_015', 'NL_D24_02_016', 'NL_D24_02_017', 'NL_D24_02_014', 'NL_D24_02_018'], spoken(pg, 'outer_d24_02_crew'))
    # the free look is optional and costs nothing
    pg.click('.hs[data-id="outer_door_deck"]'); scene(pg, 'outer_d24_walk_deck', rest=True); pg.click('#scene-motion [data-id="outer_claire_sketchbook"]'); go(pg, lambda: len(spoken(pg, 'outer_d24_03_sketchbook')) == 4 and not st(pg)['dlg']); shot(pg, 'A03_d24_foredeck')
    pg.click('.hs-back'); scene(pg, 'outer_d24_walk_bridge', rest=True)
    before_board = camp(pg)
    pg.click('.hs[data-id="outer_board_d24"]'); board(pg); shot(pg, 'A04_d24_board_open'); t0 = db_text(pg)
    ck('A the board shows the work the planner offers, with this route\'s approved card texts: Hold 2 (tool-secure; two places), the sea-chest (both stages; one place), the arrival estimate and the swell comparison (one place each); no developer code or stage id; the four day crew as cards, Jonas off duty; nothing is assigned and Confirm is available (leaving work unassigned is legal)',
       pg.evaluate("[...document.querySelectorAll('#db [data-task-card]')].map(n => [n.dataset.taskCard, n.querySelectorAll('.cb-slot').length])") == [['HOLD2', 2], ['SEA_CHEST', 1], ['O24-ETA', 1], ['D24-SWELL', 1]]
       and all(x in t0 for x in ('Hold 2: Tool-Secure Support Frame', 'Sea-Chest Maintenance', 'Requires both filter cleaning/reassembly and cooling-flow check', 'Reconcile Passage & Arrival Estimate', 'Compare Offshore Swell Observations (Today Only)', 'Confirm Assignments & Advance', 'Jonas · Off Duty'))
       and not any(x in t0 for x in ('C23-', 'O24-ETA', 'D24-SWELL', 'TEMPORARY_SECURE', 'Core', '`', '{{')) and pg.evaluate("[...document.querySelectorAll('#db .cb-crew')].map(n => n.dataset.crew)") == ['CAPTAIN', 'CLAIRE', 'MAREK', 'SAM'] and pg.evaluate("!document.querySelector('#db [data-act=confirm]').disabled"), t0[:300])
    assign(pg, 'SAM', 'SEA_CHEST'); why1 = pg.evaluate("(document.querySelector('#db .cb-why') || {}).innerText || ''"); pg.click('#db .cb-crew[data-crew="SAM"]'); pg.wait_for_timeout(80)
    assign(pg, 'SAM', 'HOLD2'); why2 = pg.evaluate("(document.querySelector('#db .cb-why') || {}).innerText || ''"); shot(pg, 'A05_d24_board_refused'); pg.click('#db .cb-crew[data-crew="SAM"]'); pg.wait_for_timeout(80)
    ck('A an assignment the rules refuse is not placed and the reason is said on the task: Sam is not qualified for the sea-chest; Sam alone cannot do what is left in Hold 2 (it needs Marek); nothing is stored',
       'not qualified' in why1 and 'Marek' in why2 and pg.evaluate("document.querySelectorAll('#db .cb-chip').length") == 0 and camp(pg) == before_board, (why1, why2))
    for c, t in (('MAREK', 'HOLD2'), ('SAM', 'HOLD2'), ('CLAIRE', 'O24-ETA'), ('CAPTAIN', 'D24-SWELL')): assign(pg, c, t)
    shot(pg, 'A06_d24_board_planned')
    ck('A a plan on the board is a draft: four people placed, the Campaign State unchanged and nothing in the ledger until Confirm', pg.evaluate("document.querySelectorAll('#db .cb-chip').length") == 4 and camp(pg) == before_board, None)
    g0 = status(pg)['generation']; pg.click('#db [data-act="confirm"]'); scene(pg, 'outer_d24_noon'); saved_cp(pg, 'outer_d24_dispatched'); shot(pg, 'A07_d24_noon'); kd = prod(pg); ed = env_of(kd); c1 = camp(pg)
    ck('A Confirm is the actual dispatch: one transaction d24:dispatch:morning (followed by the day\'s 10:30 watch, which changes nothing a player can see here); the four people have today\'s primary assignment used on their tasks; the day log holds the plan (nobody in Reserve, no lock on Day 24); morale, Cores and the allowance untouched',
       LEDGER(c1) == ['handoff:24', 'd24:briefing:0745', 'd24:dispatch:morning', 'd24:watch:1030'] and {k: v['days']['24']['current_task'] for k, v in c1['crew'].items()} == {'CAPTAIN': 'D24-SWELL', 'CLAIRE': 'O24-ETA', 'MAREK': 'HOLD2', 'SAM': 'HOLD2', 'JONAS': None}
       and all(c1['crew'][k]['days']['24']['primary_used'] for k in ('CAPTAIN', 'CLAIRE', 'MAREK', 'SAM')) and c1['daylog']['24']['dispatch']['reserve'] == [] and c1['daylog']['24']['dispatch']['lock'] == {'state': 'FREE', 'due': [], 'chosen': None}
       and c1['cores'] == before_board['cores'] and c1['shared'] == before_board['shared'] and c1['daylog']['24']['settled'] is False, c1['daylog']['24'])
    ck('A a normal gameplay save: the work scene\'s marker outer_d24_dispatched is published by the coordinator (a new generation in the other slot, authority CAMPAIGN, cursor at the noon scene) and holds the dispatch and its ledger entry together',
       status(pg)['saved']['checkpoint'] == 'outer_d24_dispatched' and ed['meta']['generation'] > g0 and ed['cursor']['scene'] == 'outer_d24_noon' and ed['cursor']['checkpoint'] == 'outer_d24_dispatched' and ed['cursor']['day'] == 24 and ed['authority'] == 'CAMPAIGN' and json.loads(json.dumps(ed['campaign'])) == c1 and not pg.errs, (status(pg), ed['cursor'], pg.errs))
    ev_d = events(pg, 'day_dispatch', 'campaign_transaction')
    ck('A telemetry (additive): day_dispatch carries the day, the opportunity, the ledger id txn, who was sent where and the lock; campaign_transaction is logged once for the applied dispatch; no state and no hidden value in either',
       [e for e in ev_d if e['type'] == 'day_dispatch'][0]['txn'] == 'd24:dispatch:morning' and len([e for e in ev_d if e['type'] == 'campaign_transaction' and e.get('status') == 'applied' and e.get('transaction') == 'DISPATCH']) == 1 and 'LATENT_SLACK' not in json.dumps(ev_d), ev_d[:1])
    cx.close()                                                                                       # ── the browser is closed ──
    cx = launch(); pg = page(cx); b = boot(pg); shot(pg, 'A08_reopened_start_card')
    has_continue = pg.evaluate("!!document.querySelector('.start-card [data-sv=\"continue\"]')")
    if has_continue: pg.click('.start-card [data-sv="continue"]'); pg.wait_for_function("Voyage.state.started === true", timeout=60000); pg.wait_for_timeout(1200)
    else: resume3(pg, 1500)
    c2 = camp(pg)
    ck('A close and reopen, then Continue (the start card\'s own control): the page resumes in the Day 24 noon scene with the Campaign State byte-identical to the one published (dispatch, ledger, day log); the game goes on (not "ended")',
       b['mode'] == 'resume' and has_continue and c2 == c1 and pg.evaluate(SCENE) == 'outer_d24_noon' and pg.evaluate("Voyage.state.ended") is False and not pg.errs, (b['mode'], has_continue, pg.evaluate(SCENE), pg.errs))
    rep = pg.evaluate(f"(() => {{ const r = {K}.commitDispatch('morning', {{ assignments: [{{ crew: 'MAREK', task: 'SEA_CHEST' }}] }}); return [r.ok, r.status, r.reason, r.txn]; }})()")
    ck('A after the resume the confirmed dispatch stands: asking for the morning dispatch again answers ALREADY_APPLIED with the same id and changes nothing', rep == [True, 'no_change', 'ALREADY_APPLIED', 'd24:dispatch:morning'] and camp(pg) == c1, rep)
    scene(pg, 'outer_d24_results'); saved_cp(pg, 'outer_d24_settled'); shot(pg, 'A09_d24_results_lines'); c3 = camp(pg)
    ck('A D24-06 at noon, by the dispatch (both Cores open, Marek on Hold 2 = branch 1C): Claire, Marek, the Captain; no 10:30 scene, no report and no reassignment offer: Marek was sent to Hold 2 at 09:00, so nothing happened at 10:30 (the Day 23 chalk reference exists in this voyage)',
       spoken(pg, 'outer_d24_06_noon') == ['NL_D24_06_032', 'NL_D24_06_033', 'NL_D24_06_034'] and c3['shared']['reassignment'] == c1['shared']['reassignment'] and 'events' not in pg.evaluate(f"{K}.active().world") and c3['daylog']['24']['watch']['report'] is None and 'noon' not in c3['daylog']['24'], spoken(pg, 'outer_d24_06_noon'))
    H = c3['cores']['HOLD2']; tool = [s for s in H['stages'] if s['id'] == 'TOOL_SECURE'][0]; res = c3['daylog']['24']['results']
    clk = pg.evaluate("({ ship: Voyage.shipTime(), hud: document.getElementById('hud').innerText.replace(/\\s+/g, ' '), titles: Voyage.log.events.filter(e => e.type === 'title_shown').map(e => e.text).slice(-1), saved: VoyageSave.status().saved })")
    ck('A [final review R2] the results are not shown at a ship time earlier than the latest of them: the latest result here is 16:15 (the arrival estimate), so the passing title reads "16:15 ST", the HUD shows 16:15 and the saved marker carries 16:15 (the scene’s own 15:45 is no longer shown over a 16:15 result)',
       max(r['time'] for r in res) == '16:15' and clk['ship'] == '16:15' and '16:15 ST' in clk['hud'] and '15:45' not in clk['hud'] and clk['titles'] == ['16:15 ST'] and (clk['saved'] or {}).get('ship_time', '16:15') == '16:15', clk)
    ck('A the afternoon is settled once, in ship-time order (15:30 swell, 15:45 Hold 2, 16:15 arrival estimate): Hold 2\'s tool securing is done by Marek alone (Sam a participant) and the Core is resolved; the swell comparison is done by the Captain; the reconciliation is logged by Claire with NO arrival window (DEC-02 not approved); the sea-chest nobody worked on is untouched; morale unchanged',
       LEDGER(c3) == ['handoff:24', 'd24:briefing:0745', 'd24:dispatch:morning', 'd24:watch:1030', 'd24:settle:afternoon'] and [[r['time'], r['task'], r['outcome']] for r in res] == [['15:30', 'D24-SWELL', 'DONE'], ['15:45', 'HOLD2', 'RESOLVED'], ['16:15', 'O24-ETA', 'DONE']]
       and tool['state'] == 'DONE' and tool['performers'] == ['MAREK'] and tool['participants'] == ['MAREK', 'SAM'] and H['resolved'] is True and H['lifecycle'] == 'RESOLVED' and H['remaining'] == []
       and c3['ops']['D24-SWELL']['performers'] == ['CAPTAIN'] and c3['ops']['O24-ETA']['status'] == 'DONE' and c3['ops']['O24-ETA']['result'] == {'window': None, 'window_status': 'NOT_APPROVED'}
       and c3['cores']['SEA_CHEST'] == c1['cores']['SEA_CHEST'] and c3['shared'] == c1['shared'] and c3['knowledge']['hold2']['tool_secured'] is True, res)
    board(pg, 'report_end'); shot(pg, 'A10_d24_work_results'); t1 = db_text(pg)
    ck('A D24-08: the crew\'s own lines for what was really done (Hold 2 braced, Sam having inspected it: six lines; the Captain\'s swell log), then the result page in settlement order with the approved result card for Hold 2; the arrival estimate shows the approved status (reviewed, window unavailable); nothing about the sea-chest; no placeholder or code on the page',
       spoken(pg, 'outer_d24_08_results') == ['NL_D24_08_001', 'NL_D24_08_002', 'NL_D24_08_003', 'NL_D24_08_004', 'NL_D24_08_005', 'NL_D24_08_006', 'NL_D24_08_033']
       and pg.evaluate("[...document.querySelectorAll('#db [data-result]')].map(n => [n.dataset.result, n.dataset.outcome])") == [['D24-SWELL', 'DONE'], ['HOLD2', 'RESOLVED'], ['O24-ETA', 'DONE']]
       and 'Completed — Hold 2 has been tool-secured' in t1 and 'Passage reviewed · Arrival window unavailable' in t1 and 'Sea-Chest' not in t1 and not any(x in t1 for x in ('{{', 'C23-', 'undefined', 'null')), t1[:400])
    pg.click('#db [data-act="go"]'); scene(pg, 'outer_d24_dusk'); shot(pg, 'A11_d24_dusk'); scene(pg, 'outer_d24_night'); shot(pg, 'A12_d24_evening_handover')
    scene(pg, 'outer_d25_morning'); saved_cp(pg, 'outer_d25_open'); shot(pg, 'A13_d25_morning'); c4 = camp(pg)
    ck('A D24-09 to D24-11: Claire\'s line for "backlog remains, estimate not reconciled"; the dusk opening on the Foredeck; Jonas with the line for work still open',
       spoken(pg, 'outer_d24_09_summary') == ['NL_D24_09_004'] and spoken(pg, 'outer_d24_10_sunset') == ['NL_D24_10_001', 'NL_D24_10_002', 'NL_D24_10_003'] and spoken(pg, 'outer_d24_11_jonas') == ['NL_D24_11_001', 'NL_D24_11_002'], spoken(pg, 'outer_d24_09_summary'))
    ck('A the step into Day 25 is one transaction (advance:25): the day is 25, Day 24\'s log is closed and unchanged, everyone has a new empty day, the swell task is history, O25-RECV opens, the finished reconciliation is not offered again; Day 25\'s entry snapshot: Hold 2 resolved, sea-chest open; the reassignment window is over',
       LEDGER(c4) == ['handoff:24', 'd24:briefing:0745', 'd24:dispatch:morning', 'd24:watch:1030', 'd24:settle:afternoon', 'advance:25'] and c4['voyage']['day'] == 25 and c4['daylog']['24'] == dict(c3['daylog']['24'], closed=True) and all(c4['crew'][k]['days']['25'] == FREE for k in c4['crew'])
       and {k: v['status'] for k, v in c4['ops'].items()} == {'D24-SWELL': 'DONE', 'O24-ETA': 'DONE', 'O25-RECV': 'OPEN'} and c4['daylog']['25']['entry']['h2'] == 'TOOL_SECURED_RESOLVED' and c4['daylog']['25']['entry']['sc_resolved'] is False and 'reassignment_available' not in c4['daylog']['25']['entry']
       and c4['cores'] == c3['cores'] and c4['shared'] == c3['shared'] and pg.evaluate("document.getElementById('hud').innerText").find('Day 25') >= 0, (LEDGER(c4), c4['daylog']['25']))
    board(pg); shot(pg, 'A14_d25_board_locked'); t2 = db_text(pg)
    ck('A D25-01: the opening, Jonas, then Marek\'s line for ONE Core due (the sea-chest, by name; no placeholder) and Claire\'s radio-window line; no arrival-estimate line is said, because neither "reconciled with a window" nor "not reconciled" is true',
       spoken(pg, 'outer_d25_01_open') == ['NL_D25_01_001', 'NL_D25_01_002'] and spoken(pg, 'outer_d25_01_state') == ['NL_D25_01_005'] and pg.evaluate("Voyage.log.events.filter(e => e.type === 'line_shown' && e.dialogue === 'outer_d25_01_state').map(e => Voyage.content.dialogues.outer_d25_01_state[e.line].text)[0]").startswith('The sea-chest is into day three now') and spoken(pg, 'outer_d25_01_radio_window') == ['NL_D25_01_009'], spoken(pg, 'outer_d25_01_state'))
    ck('A D25-03 LOCKED_SINGLE: the approved notice; Marek is already on the sea-chest and cannot be taken off or moved (no remove control, his card is not selectable); the receiving-coordination task is offered and the finished reconciliation is not; Confirm is available',
       pg.evaluate("document.querySelector('#db [data-lock]').dataset.lock") == 'single' and 'This inherited maintenance task has entered its mandatory shift today' in t2 and pg.evaluate("[...document.querySelectorAll('#db [data-task-card]')].map(n => n.dataset.taskCard)") == ['SEA_CHEST', 'O25-RECV']
       and pg.evaluate("document.querySelector('#db [data-task-card=SEA_CHEST] .cb-chip').innerText.trim()") == 'Marek' and pg.evaluate("document.querySelectorAll('#db [data-task-card=SEA_CHEST] [data-remove]').length") == 0 and pg.evaluate("document.querySelector('#db .cb-crew[data-crew=MAREK]').getAttribute('aria-disabled')") == 'true'
       and pg.evaluate("!document.querySelector('#db [data-act=confirm]').disabled"), t2[:300])
    pg.evaluate("document.querySelector('#db .cb-crew[data-crew=MAREK]').click()"); pg.wait_for_timeout(450); pg.evaluate("document.querySelector('#db .cb-crew[data-crew=MAREK]').click()"); pg.wait_for_timeout(100); sel = pg.evaluate("document.querySelectorAll('#db .cb-crew.is-sel').length")
    bypass = pg.evaluate(f"[{K}.commitDispatch('morning', {{ assignments: [] }}), {K}.commitDispatch('morning', {{ assignments: [{{ crew: 'CLAIRE', task: 'O25-RECV' }}] }})].map(r => [r.status, r.reason, r.errors])")
    ck('A the lock is a rule of the dispatch itself, not of the screen: a plan without Marek on the due Core is refused at commit (MANDATORY_ASSIGNMENT_REQUIRED) and nothing is stored', sel == 0 and bypass == [['refused', 'ILLEGAL_PLAN', ['MANDATORY_ASSIGNMENT_REQUIRED:MAREK:SEA_CHEST']]] * 2 and camp(pg) == c4, bypass)
    assign(pg, 'CLAIRE', 'O25-RECV'); pg.click('#db [data-act="confirm"]'); scene(pg, 'outer_d25_radio'); saved_cp(pg, 'outer_d25_dispatched'); pg.wait_for_timeout(900); shot(pg, 'A15_d25_radio_window'); c5 = camp(pg)
    ck('A the Day 25 dispatch: d25:dispatch:morning; Marek on the sea-chest and Claire on the radio have their assignment used; the day log records the lock it met (LOCKED_SINGLE, sea-chest); being dispatched completes nothing: the sea-chest is exactly as it was, still open',
       LEDGER(c5)[-1] == 'd25:dispatch:morning' and c5['crew']['MAREK']['days']['25']['current_task'] == 'SEA_CHEST' and c5['crew']['CLAIRE']['days']['25']['current_task'] == 'O25-RECV' and c5['daylog']['25']['dispatch']['lock'] == {'state': 'LOCKED_SINGLE', 'due': ['SEA_CHEST'], 'chosen': 'SEA_CHEST'}
       and c5['cores'] == c4['cores'] and c5['ops']['O25-RECV']['status'] == 'OPEN' and c5['daylog']['25']['settled'] is False, c5['daylog']['25'])
    ck('A after the Day 25 dispatch the day goes on to the 11:30 radio window (its scene\'s marker is the published save); a day after Day 25 cannot be entered (PROTOTYPE_BOUNDARY). The rest of Day 25 is played in tests/day24_dynamic.py',
       status(pg)['saved']['checkpoint'] == 'outer_d25_dispatched' and pg.evaluate(SCENE) == 'outer_d25_radio' and pg.evaluate(f"{K}.commitAdvance().reason") == 'PROTOTYPE_BOUNDARY' and not pg.errs, (pg.evaluate(SCENE), pg.errs))
    cx.close()

    # ══ B · a Schema 3 save, through publication and Continue ═════════════════════════════════════
    # A Save/Load V1 build wrote Campaign Schema 3 and knew no chalk reference: neither the reference nor its record is in such a state.
    REF = 'EV_D23_H2_CRATE_REFERENCE'
    def no_ref(c): c['knowledge']['hold2'].pop('reference', None); c['knowledge']['evidence'] = [e for e in c['knowledge']['evidence'] if e['id'] != REF]; return c
    def to_v3(env): c = env['campaign']; [c.pop(k) for k in ('ledger', 'ops', 'daylog')]; c['shared'].pop('photography', None); no_ref(c); c['version'] = 3; env['content']['campaign_schema'] = 3
    slot24 = 'northlight.save.' + json.loads(k24[HEAD])['current']; k3 = seal(k24, slot24, to_v3); e3 = env_of(k3)
    shutil.rmtree(prof, ignore_errors=True); prof = tempfile.mkdtemp(prefix='northlight-d24b-')
    cx = launch(); put(cx, k3, {'voyage.d23.world': json.dumps({'mode': 'fixed', 'seed': '12345', 'hold2': 'LATENT_SLACK'})})
    pg = page(cx); b = boot(pg); stored0 = prod(pg)
    ck('B the stored save is a Save/Load V1 record: Campaign Schema 3, no ledger, no ops, no day log, a valid checksum; the page offers to continue it', e3['campaign']['version'] == 3 and not any(k in e3['campaign'] for k in ('ledger', 'ops', 'daylog')) and checksum(e3) == e3['meta']['checksum'] and b['mode'] == 'resume' and pg.evaluate("!!document.querySelector('.start-card [data-sv=\"continue\"]')"), (b, e3['campaign']['version']))
    pg.click('.start-card [data-sv="continue"]'); pg.wait_for_function("Voyage.state.started === true", timeout=60000); pg.wait_for_timeout(800); m = camp(pg)
    want = no_ref(copy.deepcopy(e24['campaign']))
    ck('B Continue: the Schema 3 state is migrated on a copy, validated and only then activated. The active state is Schema 4 and equals what a Schema 4 build recorded at that marker: ledger [handoff:24] (the one fact the state proves), the day\'s task definitions and entry snapshot, and NO dispatch, result, evidence, chalk reference or completed work that the save did not record; the stored save is byte-identical after the load',
       m is not None and m['version'] == 6 and m == want and LEDGER(m) == ['handoff:24'] and m['daylog']['24']['dispatch'] is None and m['daylog']['24']['results'] == [] and prod(pg) == stored0 and not pg.errs, (m and m['version'], prod(pg) == stored0, pg.errs))
    saved_cp(pg, 'outer_d24_dawn'); k1st = prod(pg); e1st = env_of(k1st); other = [s for s in (A, B_) if s != slot24][0]
    ck('B the first legitimate publication after the migration (the next marker) is a Schema 4 generation written to the OTHER slot; the original Schema 3 generation is still in its own slot, byte for byte, as the protected earlier generation',
       e1st['campaign']['version'] == 6 and e1st['content']['campaign_schema'] == 6 and e1st['meta']['generation'] == e3['meta']['generation'] + 1 and json.loads(k1st[HEAD])['current'] == other.split('.')[-1] and k1st[slot24] == k3[slot24] and not pg.errs, (json.loads(k1st[HEAD]), pg.errs))
    scene(pg, 'outer_d24_walk_bridge', rest=True); pg.click('.hs[data-id="outer_board_d24"]'); board(pg); assign(pg, 'MAREK', 'SEA_CHEST'); assign(pg, 'SAM', 'D24-SWELL'); pg.click('#db [data-act="confirm"]')
    scene(pg, 'outer_d24_noon'); saved_cp(pg, 'outer_d24_dispatched'); kb = prod(pg); eb = env_of(kb)
    ck('B the migrated voyage is played on and published normally: the generation at the work scene is Schema 4 with [handoff:24, d24:dispatch:morning]',
       eb['campaign']['version'] == 6 and LEDGER(eb['campaign']) == ['handoff:24', 'd24:briefing:0745', 'd24:dispatch:morning', 'd24:watch:1030'] and eb['cursor']['checkpoint'] == 'outer_d24_dispatched' and not pg.errs, (eb['cursor'], pg.errs))
    ck('B an older save has no Day 23 chalk reference and none is made up: with Marek on the sea-chest and Sam on the swell watch (the plan that gives a 10:30 report in a new voyage) NOTHING happens at 10:30: no world event, no report, no 10:30 scene; noon is branch 1D: the narration, Claire, and Marek\'s line "Hold 2 will have to wait"', (scene(pg, 'outer_d24_results') or True) and spoken(pg, 'outer_d24_06_noon') == ['NL_D24_06_035', 'NL_D24_06_036', 'NL_D24_06_038'] and 'events' not in pg.evaluate(f"{K}.active().world") and camp(pg)['daylog']['24']['watch']['report'] is None and not any(e['id'] == 'EV_D24_SAM_CARGO_NOTE' for e in camp(pg)['knowledge']['evidence']) and spoken(pg, 'outer_d24_05_report') == [], spoken(pg, 'outer_d24_06_noon'))
    cx.close()
    # a newer schema is refused and kept; a migration that cannot be made activates nothing
    for label, change, want_reason in (('a newer Campaign Schema (7)', lambda env: env['campaign'].__setitem__('version', 7), 'INCOMPATIBLE'), ('a "Schema 3" record that already carries a ledger', lambda env: (to_v3(env), env['campaign'].__setitem__('ledger', [])), 'MIGRATION_FAILED')):
        kx = seal(k24, slot24, change); cx = context3(br := p.chromium.launch()); put(cx, kx); pg = page(cx); bx = boot(pg)
        prob = pg.evaluate(f"(() => {{ const r = {K}.bootProblem(); return r ? r.reason : null; }})()")
        ck(f'B {label}: the Campaign owner refuses it ({want_reason}); no Campaign State is active on the page and the stored save is kept byte-identical', prob == want_reason and pg.evaluate(f"{K}.isActive()") is False and prod(pg) == kx, (bx['mode'], bx.get('reason'), prob))
        cx.close(); br.close()

    # ══ C · both Cores left open: Day 25 demands a choice (Chinese) ═══════════════════════════════
    br = p.chromium.launch(); cx = context(br); pg = start(cx, lang='zh'); to_bridge(pg); day23(pg, 'C', False, 'OUTER_PELAGIC')
    scene(pg, 'outer_d24_walk_bridge', rest=True); pg.click('.hs[data-id="outer_board_d24"]'); board(pg); tz = db_text(pg); shot(pg, 'C01_d24_board_zh')
    ck('C the Day 24 board in Chinese: the approved card texts with the game\'s names (2 号货舱, 海底门), no developer code, no English leftovers of the labels',
       all(x in tz for x in ('今天的工作', '2 号货舱：支架工具加固', '海底门维护', '确认派工，推进航程', '休息中', '联系 Northlight 研究站')) and not any(x in tz for x in ('C23-', 'O24-ETA', 'TEMPORARY_SECURE', 'Assign', 'Today', '{{', '二号货舱', '海底阀箱', '北光')), tz[:260])
    assign(pg, 'CLAIRE', 'O24-ETA'); pg.click('#db [data-act="confirm"]'); scene(pg, 'outer_d24_results'); board(pg, 'report_end'); pg.click('#db [data-act="go"]')
    cz = camp(pg)
    ck('C Day 24 with nobody on either Core (Marek, Sam and the Captain in Reserve): legal; noon is branch 1D with Marek\'s Reserve line; the settlement completes only what was worked (the reconciliation); both Cores are exactly as Day 23 left them',
       spoken(pg, 'outer_d24_06_noon') == ['NL_D24_06_035', 'NL_D24_06_036', 'NL_D24_06_039'] and cz['daylog']['24']['dispatch']['reserve'] == ['CAPTAIN', 'MAREK', 'SAM'] and [[r['task'], r['outcome']] for r in cz['daylog']['24']['results']] == [['O24-ETA', 'DONE']]
       and cz['cores']['HOLD2']['resolved'] is False and cz['cores']['SEA_CHEST']['resolved'] is False and cz['ops']['D24-SWELL']['status'] == 'OPEN', cz['daylog']['24'])
    board(pg); shot(pg, 'C02_d25_board_choose_zh'); cb = camp(pg)
    ck('C Day 25, both Cores due: Marek says so (NL_D25_01_006); the swell task nobody did has expired; the board shows the approved prompt with two buttons and NO default: Marek is on neither task and Confirm is not available',
       spoken(pg, 'outer_d25_01_state')[:1] == ['NL_D25_01_006'] and cb['ops']['D24-SWELL']['status'] == 'EXPIRED' and pg.evaluate("document.querySelector('#db [data-lock]').dataset.lock") == 'dual' and pg.evaluate("[...document.querySelectorAll('#db [data-choose]')].map(b => [b.dataset.choose, b.getAttribute('aria-pressed')])") == [['HOLD2', 'false'], ['SEA_CHEST', 'false']]
       and pg.evaluate("document.querySelectorAll('#db .cb-chip').length") == 0 and pg.evaluate("document.querySelector('#db [data-act=confirm]').disabled") is True, db_text(pg)[:200])
    none = pg.evaluate(f"(() => {{ const r = {K}.commitDispatch('morning', {{ assignments: [] }}); return [r.status, r.reason, r.errors]; }})()")
    pg.click('#db [data-choose="HOLD2"]'); pg.wait_for_timeout(150); a1 = pg.evaluate("[document.querySelector('#db [data-task-card=HOLD2] .cb-chip') !== null, document.querySelector('#db [data-task-card=SEA_CHEST] .cb-chip') !== null, document.querySelector('#db [data-act=confirm]').disabled]")
    pg.click('#db [data-choose="SEA_CHEST"]'); pg.wait_for_timeout(150); a2 = pg.evaluate("[document.querySelector('#db [data-task-card=HOLD2] .cb-chip') !== null, document.querySelector('#db [data-task-card=SEA_CHEST] .cb-chip') !== null, document.querySelector('#db [data-act=confirm]').disabled]")
    shot(pg, 'C03_d25_board_chosen_zh')
    ck('C the choice is the Captain\'s: without it the dispatch is refused at commit (MANDATORY_CHOICE_REQUIRED); choosing Hold 2 places Marek there, choosing the sea-chest instead moves him (never both); Confirm becomes available', none == ['refused', 'ILLEGAL_PLAN', ['MANDATORY_CHOICE_REQUIRED:MAREK:']] and a1 == [True, False, False] and a2 == [False, True, False] and camp(pg) == cb, (none, a1, a2))
    pg.click('#db [data-act="confirm"]'); scene(pg, 'outer_d25_radio'); pg.wait_for_timeout(600); ce = camp(pg)
    ck('C dispatched to the chosen Core only: the day log records LOCKED_DUAL_CHOOSE with both due and the sea-chest chosen; Hold 2 is not staffed, not repaired and still open and overdue; nothing was completed, no morale moved, no Incident exists; no page errors',
       ce['daylog']['25']['dispatch']['lock'] == {'state': 'LOCKED_DUAL_CHOOSE', 'due': ['HOLD2', 'SEA_CHEST'], 'chosen': 'SEA_CHEST'} and ce['crew']['MAREK']['days']['25']['current_task'] == 'SEA_CHEST' and ce['cores'] == cb['cores'] and ce['shared'] == cb['shared'] and ce['shared']['incidents'] == [] and not pg.errs, (ce['daylog']['25']['dispatch'], pg.errs))
    cx.close(); br.close()
    shutil.rmtree(prof, ignore_errors=True)
print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
