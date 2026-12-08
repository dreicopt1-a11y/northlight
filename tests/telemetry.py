import json, pathlib, shutil
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
exec(open(HERE / '_helpers.py').read())
R = []
EV = lambda pg, ty: pg.evaluate("t => Voyage.log.events.filter(e => e.type === t)", ty)
def boot(cx, q='?start=d23_brief', lang='en'):
    pg = cx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'ERR_' not in m.text else None)
    pg.goto((__import__('os').environ.get('NORTHLIGHT_URL') or 'http://127.0.0.1:8765/index.html') + q + '#' + lang); pg.wait_for_timeout(400); pg.click('#start button'); return pg, errs
def facil(pg):
    pg.click('#btn-settings'); pg.wait_for_timeout(300)
    if not pg.evaluate("document.querySelector('#panel details').open"): pg.click('#panel details summary'); pg.wait_for_timeout(200)
with sync_playwright() as p:
    br = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    cx = br.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True)
    cx.add_init_script("try { if (!localStorage.getItem('voyage.d23.world')) localStorage.setItem('voyage.d23.world', JSON.stringify({ mode: 'fixed', seed: '12345', hold2: 'LATENT_SLACK' })); } catch (e) {}")
    # ── participant 1: briefing → exploration → Journal
    pg, errs = boot(cx); until(pg, lambda s: s['scene'] == 'd23_bridge' and not s['busy'] and s['hs'] and not s['dlg'])
    ev = pg.evaluate("Voyage.log.events"); ck('schema: every event has t, type, scene, lang, seq (monotonic) and phase', all(all(k in e for k in ('t', 'type', 'lang', 'seq', 'phase')) for e in ev) and [e['seq'] for e in ev] == list(range(1, len(ev) + 1)), ev[:2])
    ck('schema: phase follows the game (briefing, then exploration) and ship_time is present', {'briefing', 'exploration'} <= set(e['phase'] for e in ev) and any(e.get('ship_time') for e in ev), sorted(set(e['phase'] for e in ev)))
    pg.click('#scene-motion [data-id="night_log"]'); pg.wait_for_timeout(700)
    for _ in range(40):
        if not st(pg)['busy']: break
        pg.keyboard.press('Space'); pg.wait_for_timeout(200)
    pg.wait_for_timeout(300)
    facil(pg); pg.fill('#pt-code', 'p01'); pg.click('[data-pt="set"]'); pg.wait_for_timeout(200); pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    ck('participant code set by the facilitator (anonymous, normalised)', pg.evaluate("VoyageTelemetry.participant") == 'p01' and len(EV(pg, 'participant_set')) == 1)
    # Test A · automatic display
    pg.click('#btn-journal'); pg.wait_for_timeout(600)
    au, se = EV(pg, 'record_auto_displayed'), EV(pg, 'record_selected')
    ck('A default record → record_auto_displayed, not record_selected', len(au) == 1 and len(se) == 0 and au[0]['reason'] == 'default_selection' and au[0]['record_id'], (au, se))
    eo = [e for e in EV(pg, 'evidence_opened') if e['id'] == au[0]['record_id'] and e['where'] == 'journal']
    ck('A no evidence_opened is credited to the player for the default record', all(e['initiated_by'] == 'auto' for e in eo if e['t'] >= au[0]['t']), eo)
    pg.evaluate("Voyage.setLanguage('zh', 'test')"); pg.wait_for_timeout(300); pg.evaluate("Voyage.setLanguage('en', 'test')"); pg.wait_for_timeout(300)
    ck('A redraws (language change) create no extra display or selection events', len(EV(pg, 'record_auto_displayed')) == 1 and len(EV(pg, 'record_selected')) == 0 and len(EV(pg, 'record_view_end')) == 0)
    # Test B · exploration of the Journal
    first = au[0]['record_id']; pg.wait_for_timeout(700)
    other = 'EV_BRIEFING' if first == 'EV_NIGHT_LOG' else 'EV_NIGHT_LOG'
    pg.click(f'#cb-journal [data-jrec="{other}"]'); pg.wait_for_timeout(900); pg.click(f'#cb-journal [data-jrec="{first}"]'); pg.wait_for_timeout(500); pg.click(f'#cb-journal [data-jrec="{other}"]'); pg.wait_for_timeout(400)
    pg.focus(f'#cb-journal [data-jrec="{first}"]'); pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
    pg.click('#cb-journal [data-jf="crew"]'); pg.wait_for_timeout(300); pg.click('#cb-journal [data-jf="all"]'); pg.wait_for_timeout(300)
    pg.click('#cb-journal [data-jread="edit"]'); pg.wait_for_timeout(200); pg.click('[data-jw="knock"]'); pg.click('[data-ja="soon"]'); pg.fill('#jr-words', 'check forward first'); pg.click('[data-jread="save"]'); pg.wait_for_timeout(300)
    pg.click('#cb-journal [data-jread="edit"]'); pg.wait_for_timeout(200); pg.click('[data-jw="hold2"]'); pg.click('[data-jread="save"]'); pg.wait_for_timeout(300)
    pg.click('#cb-journal .jb-close'); pg.wait_for_timeout(400)
    se = EV(pg, 'record_selected'); ve = EV(pg, 'record_view_end'); sm = EV(pg, 'journal_interaction_summary')
    ck('B selections in order with previous record, filter and source', [(e['record_id'], e['previous_record_id'], e['via'], e['repeat_visit']) for e in se] == [(other, first, 'mouse', False), (first, other, 'mouse', False), (other, first, 'mouse', True), (first, other, 'keyboard', True)], se)
    ck('B each view ends with a duration, a reason and who started it', len(ve) >= 5 and ve[0]['initiated_by'] == 'auto' and ve[0]['exit_reason'] == 'another_record' and ve[1]['record_id'] == other and ve[1]['initiated_by'] == 'user' and 700 <= ve[1]['active_ms'] <= 1500 and ve[-1]['exit_reason'] == 'journal_close' and any(v['exit_reason'] == 'read_editor' for v in ve), ve)
    ck('B journal_interaction_summary on close', len(sm) == 1 and sm[0]['records_auto_displayed'] >= 1 and sm[0]['records_user_selected'] == 4 and sm[0]['unique_records_user_selected'] == 2 and sm[0]['record_revisits'] == 2 and sm[0]['filters_used'] == ['crew', 'all'] and sm[0]['my_read_editor_opened'] == 2 and sm[0]['my_read_saved'] == 2, sm)
    rs = EV(pg, 'read_saved')
    ck('B My Current Read: second save at the same ship time keeps the earlier version in the log', len(rs) == 2 and rs[0]['own_words'] == 'check forward first' and rs[0]['decision_stage'] == 'before_assignment' and rs[1]['revised'] is True and rs[1]['replaced_same_time'] is (rs[1]['worry'] == rs[0]['worry']) and rs[1]['previous']['worry'] == 'knock' and rs[1]['previous']['own_words'] == 'check forward first', rs)
    ck('B no comprehension or score labels in the log', not any(k in json.dumps(pg.evaluate("Voyage.log.events")) for k in ['understood', 'comprehension', 'engagement_score', 'learning_score']))
    # Test D · 09:00 snapshot
    pg.click('#scene-motion [data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500)
    for c, tk in [('SAM', 'HOLD2'), ('MAREK', 'SEA_CHEST'), ('CLAIRE', 'WX_LOG'), ('CLAIRE', 'MF_RADIO'), ('CAPTAIN', 'WX_LOG')]:
        pg.click(f'.cb-crew[data-crew="{c}"]'); pg.wait_for_timeout(60); pg.click(f'.cb-slot[data-task="{tk}"].can-drop:not(.is-filled) >> nth=0'); pg.wait_for_timeout(80)
    pg.click('[data-act="run"]'); pg.wait_for_timeout(200); pg.click('#cb-confirm [data-go]'); pg.wait_for_timeout(300)
    rt = EV(pg, 'run_turn')[-1]
    ck('D run_turn snapshot: assignments, changes, opened-by-player vs auto-only evidence, read at commitment', rt['assignments']['HOLD2'] == ['SAM'] and rt['assignments']['MF_RADIO'] == ['CLAIRE'] and rt['assignment_changes'] >= 5 and 'EV_NIGHT_LOG' in rt['evidence_opened_by_player'] and 'EV_BRIEFING' in rt['evidence_opened_by_player'] and 'evidence_auto_displayed_only' in rt and (rt.get('my_read') or {}).get('worry') == 'hold2', {k: rt.get(k) for k in ('assignments', 'assignment_changes', 'evidence_opened_by_player', 'evidence_auto_displayed_only', 'my_read')})
    # Test G · export partway, then refresh
    until(pg, lambda s: s['board'] == 'report_mid'); pg.wait_for_timeout(500)
    sid1 = pg.evaluate("Voyage.log.session")
    facil(pg)
    with pg.expect_download() as dl: pg.click('[data-pt="dl"]')
    f1 = OUT / 'export_p01_partial.json'; dl.value.save_as(str(f1)); d1 = json.loads(f1.read_text()); msg = pg.evaluate("document.querySelector('[data-ptv=msg]').textContent")
    ck('G mid-run download: valid JSON, full event stream, counts agree, participant and session ids present', d1['schema_version'] == 2 and d1['participant_id'] == 'p01' and d1['session_id'] == sid1 and d1['event_count'] == len(d1['events']) and d1['events'][-1]['seq'] == d1['last_seq'] and d1['status'] == 'in_progress' and d1['started_via'] == 'shortcut:d23_brief', {k: d1[k] for k in ('participant_id', 'session_id', 'event_count', 'last_seq', 'status', 'started_via')})
    ck('G download file name carries participant and session; confirmation shows id and count', 'p01' in dl.value.suggested_filename and sid1 in dl.value.suggested_filename and sid1 in msg and str(d1['event_count']) in msg, (dl.value.suggested_filename, msg))
    ck('G export has world data for analysis but no personal data fields', d1['world_for_analysis']['hold2'] == 'LATENT_SLACK' and not any(k in json.dumps(d1).lower() for k in ['email', 'user_agent', 'useragent', '"ip"', 'player_name', 'participant_name']))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300); n_before = pg.evaluate("Voyage.log.events.length")
    pg.reload(); pg.wait_for_timeout(2000)
    rec = pg.evaluate("VoyageTelemetry.stored()")
    ck('G after an unplanned refresh the whole earlier event stream is still on the device', len(rec) == 1 and rec[0]['session_id'] == sid1 and rec[0]['event_count'] >= n_before and rec[0]['participant_id'] == 'p01' and rec[0]['status'] == 'in_progress', [(r['session_id'], r['event_count']) for r in rec])
    pg.close()
    # ── participant 2 on the same device: full Day 23 → Day 24 preview
    pg, errs2 = boot(cx); until(pg, lambda s: s['scene'] == 'd23_bridge' and not s['busy'] and s['hs'] and not s['dlg'])
    facil(pg); pg.fill('#pt-code', 'P02'); pg.click('[data-pt="set"]'); pg.wait_for_timeout(200); pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    sid2 = pg.evaluate("Voyage.log.session"); ck('second participant gets a different session id', sid2 != sid1)
    pg.click('#scene-motion [data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500)
    for c, tk in PLANS['A']:
        pg.click(f'.cb-crew[data-crew="{c}"]'); pg.wait_for_timeout(60); pg.click(f'.cb-slot[data-task="{tk}"].can-drop:not(.is-filled) >> nth=0'); pg.wait_for_timeout(60)
    pg.click('[data-act="run"]'); pg.wait_for_timeout(200); pg.click('#cb-confirm [data-go]'); pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'report_mid'); pg.wait_for_timeout(500); pg.click('[data-act="continue"]'); until(pg, lambda s: s['board'] == 'revise'); pg.wait_for_timeout(500)
    pg.click('.cb-crew[data-crew="MAREK"]'); pg.wait_for_timeout(120); pg.click('.cb-slot[data-task="HOLD2"].can-drop >> nth=0'); pg.wait_for_timeout(200); pg.click('[data-act="confirm"]'); pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'report_end'); pg.wait_for_timeout(500); pg.click('#cb [data-act="continue"]'); until(pg, lambda s: s['board'] == 'route', 1500); pg.wait_for_timeout(700)
    # Test F · preview both, select one, cancel, switch, commit
    pg.hover('button[data-route="OUTER_PELAGIC"]'); pg.wait_for_timeout(700); pg.hover('button[data-route="SHERRARD_SOUND"]'); pg.wait_for_timeout(700)
    pg.click('button[data-route="OUTER_PELAGIC"]'); pg.wait_for_timeout(200); pg.click('[data-act="route_commit"]'); pg.wait_for_timeout(300); pg.click('#cb-confirm [data-back]'); pg.wait_for_timeout(300)
    pg.click('button[data-route="SHERRARD_SOUND"]'); pg.wait_for_timeout(200); pg.click('[data-act="route_commit"]'); pg.wait_for_timeout(300); pg.click('#cb-confirm [data-go]'); pg.wait_for_timeout(400)
    rc = EV(pg, 'route_commit')[-1]
    ck('F committed route is distinct from previews and earlier selection; cancel counted', rc['route_id'] == 'SHERRARD_SOUND' and rc['selections'] == ['OUTER_PELAGIC', 'SHERRARD_SOUND'] and rc['confirm_cancelled'] == 1 and len(rc['focus_sequence']) >= 1 and len(EV(pg, 'route_selected')) == 2 and 'evidence_opened_by_player' in rc and 'my_read' in rc, {k: rc.get(k) for k in ('route_id', 'selections', 'confirm_cancelled', 'focus_sequence')})
    ck('F hidden world sits only in its own field', 'hidden_world_for_analysis' in rc and 'LATENT' not in json.dumps({k: v for k, v in rc.items() if k != 'hidden_world_for_analysis'}))
    dc = EV(pg, 'decision_context_snapshot')[-1]; ck('E 14:10 accepted (Marek interrupted): context snapshot recorded', dc['outcome'] == 'reassignment_accepted' and dc['assignments_before'] != dc['assignments_after'] and dc['new_findings'], dc)
    for _ in range(400):
        s0 = st(pg)
        if 'cb-recap' in s0['sheet']: break
        if s0['dlg']: pg.keyboard.press('Space')
        pg.wait_for_timeout(80)
    pg.wait_for_timeout(500); ck('G Day 23 complete: status and a flushed checkpoint', pg.evaluate("VoyageTelemetry.status") == 'day23_complete' and any(e['reason'] == 'day23_complete' for e in EV(pg, 'session_checkpoint')))
    pg.click('#cb-recap [data-d24]')
    for _ in range(200):
        if pg.query_selector('#linger'): break
        pg.wait_for_timeout(100)
    pg.wait_for_function("Voyage.log.events.some(e => e.type === 'linger_end')", timeout=20000); pg.wait_for_timeout(1500)   # the view moves on by itself (11-20)
    st2 = [r for r in pg.evaluate("VoyageTelemetry.stored()") if r['session_id'] == sid2][0]
    ck('G Day 24 preview events are in the stored session (not lost after the Day 23 save)', st2['status'] == 'preview_complete' and any(e['type'] == 'linger_end' for e in st2['events']) and any(e.get('phase') == 'day24_preview' for e in st2['events']) and any(e['type'] == 'day24_opening_start' for e in st2['events']), st2['status'])
    facil(pg)
    with pg.expect_download() as dl: pg.click('[data-pt="dla"]')
    fa = OUT / 'export_all_sessions.json'; dl.value.save_as(str(fa)); da = json.loads(fa.read_text())
    ids = [s['session_id'] for s in da['sessions']]
    ck('G Download all: both participants, each complete, first run intact', da['session_count'] == 2 and ids == [sid1, sid2] and all(s['event_count'] == len(s['events']) and s['events'][-1]['seq'] == s['last_seq'] for s in da['sessions']) and da['sessions'][0]['participant_id'] == 'p01' and da['sessions'][1]['participant_id'] == 'P02' and da['sessions'][0]['event_count'] >= d1['event_count'], [(s['participant_id'], s['session_id'], s['event_count'], s['status']) for s in da['sessions']])
    with pg.expect_download() as dl: pg.click('[data-pt="dl"]')
    f2 = OUT / 'sample-playtest-export.json'; dl.value.save_as(str(f2)); d2 = json.loads(f2.read_text())
    ck('G full session for participant 2 downloads with every stage in it', d2['status'] == 'preview_complete' and all(any(e['type'] == ty for e in d2['events']) for ty in ['run_turn', 'revision_decision', 'decision_context_snapshot', 'route_commit', 'slice_end', 'session_export']), d2['status'])
    ck('no JavaScript errors in either session; no client_error logged', not errs and not errs2 and not any(e['type'] in ('client_error', 'unhandled_rejection') for e in d2['events']), (errs, errs2))
    pg.click('[data-pt="fresh"]'); pg.wait_for_timeout(1500)
    try: pg.wait_for_function("window.VoyageTelemetry && document.readyState === 'complete' && VoyageTelemetry.stored().length === 2", timeout=15000)
    except Exception: pass
    print('   keys:', pg.evaluate("Object.keys(localStorage)"))
    print('   fresh:', pg.evaluate("[VoyageTelemetry.participant, VoyageTelemetry.stored().length, document.getElementById('start').hidden, Voyage.state.started]"))
    ck('New participant session: page restarts, code cleared, both earlier sessions still stored', pg.evaluate("VoyageTelemetry.participant") == '' and len(pg.evaluate("VoyageTelemetry.stored()")) == 2 and pg.evaluate("!document.getElementById('start').hidden"))
    pg.close(); cx.close()
    # storage unavailable
    cx = br.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True)
    cx.add_init_script("Storage.prototype.setItem = function () { throw new Error('QuotaExceededError'); };")
    pg, errs3 = boot(cx); until(pg, lambda s: s['scene'] == 'd23_bridge' and not s['busy'] and s['hs'] and not s['dlg']); pg.wait_for_timeout(2000)
    facil(pg); txt = pg.evaluate("document.querySelector('[data-ptv=saved]').textContent")
    ck('G storage unavailable: game keeps running, facilitator sees the warning', pg.evaluate("VoyageTelemetry.failed") and 'STORAGE FAILED' in txt and st(pg)['scene'] == 'd23_bridge', txt)
    with pg.expect_download() as dl: pg.click('[data-pt="dl"]')
    f3 = OUT / 'export_nostorage.json'; dl.value.save_as(str(f3)); d3 = json.loads(f3.read_text())
    ck('G storage unavailable: the in-memory session still downloads in full', d3['event_count'] == len(d3['events']) and d3['event_count'] > 20, d3['event_count'])
    # error logging
    pg.keyboard.press('Escape'); pg.evaluate("setTimeout(() => { throw new Error('synthetic test error'); }, 0)"); pg.wait_for_timeout(300)
    ce = EV(pg, 'client_error'); ck('P1 uncaught errors are logged as client_error (message only, no stack or path)', len(ce) == 1 and 'synthetic test error' in ce[0]['message'] and 'stack' not in ce[0] and 'file:' not in json.dumps(ce[0]), ce)
print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
