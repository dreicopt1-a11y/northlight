import json, pathlib, sys
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent; PAGE = (__import__('os').environ.get('NORTHLIGHT_URL') or 'http://127.0.0.1:8765/index.html')
R = []
def ck(n, c, x=''): R.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n + ((' :: ' + str(x)[:300]) if (x != '' and not c) else ''))
def st(pg): return pg.evaluate("""() => { const b = document.getElementById('cb'); return { board: b && !b.hidden ? b.dataset.mode : null,
  sheet: [...document.querySelectorAll('.cb-sheet, .jr')].filter(s => !s.hidden).map(s => s.id), choice: !document.getElementById('dlg-choices').hidden,
  busy: Voyage.state.busy, scene: Voyage.state.scene, dlg: !document.getElementById('dialogue').hidden, hs: [...document.querySelectorAll('#scene-motion [data-id]')].map(h => h.dataset.id),
  amb: (() => { const a = document.getElementById('ambient'); return !!(a && !a.hidden); })() }; }""")
def ev(pg, ty): return pg.evaluate("t => Voyage.log.events.filter(e => e.type === t)", ty)
def page(p, q='', lang='en'):
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1440, 'height': 900}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'ERR_' not in m.text else None)
    pg.goto(PAGE + q + '#' + lang); pg.wait_for_timeout(500); pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); return b, pg, errs
def pump(pg, want, limit=500):
    for _ in range(limit):
        s = st(pg)
        if want == 'board' and s['board']: pg.wait_for_timeout(480); return s
        if want == 'idle' and not s['busy'] and s['hs'] and not s['choice'] and not s['dlg']: return s
        if want == 'choice' and s['choice']: return s
        if want == 'debrief' and 'cb-debrief' in s['sheet']: pg.wait_for_timeout(600); return s
        if s['board'] or s['choice'] or s['sheet']: raise RuntimeError(f'stuck for {want}: {s}')
        pg.evaluate("document.activeElement && document.activeElement.blur()"); pg.keyboard.press('Space'); pg.wait_for_timeout(40)
    raise RuntimeError(f'timeout {want}: {st(pg)}')
with sync_playwright() as p:
    # 1 · Day 22 opening: interact without listening
    b, pg, errs = page(p); pg.click('#start button'); 
    pg.wait_for_function("!!Voyage.ambient.run && Voyage.log.events.some(e => e.type === 'line_shown' && e.dialogue === 'opening')", timeout=30000); pg.wait_for_timeout(700); s = st(pg)
    t_ready = pg.evaluate("Voyage.log.now()")
    ck('1 the room is closed while the opening lines play (11-20: no hotspots until they end or are closed)', not s['hs'] and s['amb'] and not s['busy'], s)
    ck('1 logbook is not lit while the opening lines are spoken (11-17b: spotlight comes after the dialogue)', pg.evaluate("!document.querySelector('#scene-motion [data-id=logbook].is-guide')"), s)
    shown0 = len([e for e in ev(pg, 'line_shown')]); pg.screenshot(path='shots/1-open.png')
    ck('1 no blocking dialogue box, no Next needed', not s['dlg'])
    pg.click('#ambient .amb-x'); pg.wait_for_timeout(400)
    pg.click('#scene-motion [data-id="logbook"]'); pg.wait_for_timeout(1200); s = st(pg)
    ck('1 × closes the lines and the logbook then opens (after %d of 5 lines)' % shown0, s['scene'] == 'd22_logbook' and shown0 < 5, s)
    stop = ev(pg, 'ambient_stopped'); ck('1 interrupted lines logged as not shown', stop and len(stop[0]['not_shown']) == 5 - shown0, stop)
    flags = pg.evaluate("document.querySelector('#art svg') ? true : false")
    # continue into Day 11 replay
    s = pump(pg, 'idle'); ck('1 progression continues to the strip', 'humidity_strip' in s['hs'], s)
    hist = pg.evaluate("Voyage.log.events.filter(e=>e.type==='line_shown').map(e=>e.dialogue+':'+e.line+':'+(e.mode||'manual'))")
    pg.click('#scene-motion [data-id="humidity_strip"]'); pg.wait_for_timeout(500)
    # 2 · Day 11 replay
    try:
        for _ in range(8):
            try: s = pump(pg, 'board'); break
            except RuntimeError as e:
                s = st(pg)
                if s['sheet']:
                    sid = s['sheet'][0]; btn = pg.query_selector(f'#{sid} [data-close], #{sid} .cb-btn.primary, #{sid} [data-jclose]'); btn.click(); pg.wait_for_timeout(300)
                elif s['choice']: pg.click('.choice'); pg.wait_for_timeout(200)
                else: raise
        ck('2 replay board opens', s['board'] == 'plan', s)
        who = ev(pg, 'line_shown'); hold = [e for e in who if e.get('dialogue') == 'hold_intro']
        ck('2 hold_intro is two single-speaker lines', [e['who'] for e in hold] == ['sam', 'marek'], hold)
        ck('2 Start Work disabled before Marek is placed', pg.evaluate("document.querySelector('[data-act=run]').disabled"))
        pg.click('.cb-crew[data-crew="MAREK"]'); pg.click('.cb-slot[data-task="PROTECT_CARGO"][data-slot="1"]'); pg.wait_for_timeout(120)
        ck('2 Marek assigned, Start Work enabled', not pg.evaluate("document.querySelector('[data-act=run]').disabled") and pg.evaluate("document.querySelector('[data-act=run]').textContent") == 'Start Work')
        pg.click('[data-act="run"]'); pg.wait_for_timeout(300); s = pump(pg, 'debrief'); ck('2 Start Work advances to the result (Work Debrief over the scene, no full-page report)', s['sheet'] == ['cb-debrief'] and not s['board'], s)
        pg.click('#cb-debrief [data-db-go]'); pg.wait_for_timeout(300)
        for _ in range(6):
            try: s = pump(pg, 'idle'); break
            except RuntimeError:
                s = st(pg)
                if s['sheet']: sid = s['sheet'][0]; pg.query_selector(f'#{sid} [data-close], #{sid} .cb-btn.primary').click(); pg.wait_for_timeout(300)
        ck('2 after the replay the story continues', s['scene'] not in ('d11_cove', None) and not s['board'], s)
        print('   scene after replay:', s['scene'], s['hs'])
    except Exception as e: ck('2 replay path', False, e)
    ck('1+2 no page errors', not errs, errs); b.close()

    # 3–5 · Day 23 briefing
    for lang in ['en', 'zh']:
        b, pg, errs = page(p, '?start=d23_brief', lang); pg.click('#start button'); pg.wait_for_timeout(400)
        lines = []
        for _ in range(200):
            s = st(pg)
            if s['dlg']:
                txt = pg.evaluate("document.getElementById('dlg-text').textContent"); name = pg.evaluate("document.getElementById('dlg-name').textContent")
                ready = pg.evaluate("document.getElementById('dialogue').classList.contains('is-ready')")
                if ready and (not lines or lines[-1][1] != txt):
                    lines.append((name, txt)); pg.wait_for_timeout(2600)   # wait: must NOT advance by itself
                    still = pg.evaluate("document.getElementById('dlg-text').textContent") == txt
                    lines[-1] = (name, txt, still); pg.keyboard.press('Space')
                elif not ready: pg.keyboard.press('Space')
            elif s['scene'] == 'd23_bridge' and not s['busy'] and s['hs']: break
            pg.wait_for_timeout(60)
        ck(f'3 [{lang}] exactly four briefing lines', len(lines) == 4, lines)
        ck(f'3 [{lang}] each waits for the player (no auto-advance in 2.6 s)', all(l[2] for l in lines), lines)
        ck(f'3 [{lang}] one speaker per line', [l[0] for l in lines] == ['Claire', 'Claire', 'Sam', 'Marek'], [l[0] for l in lines])
        print('   ', [l[1] for l in lines])
        ck(f'3 [{lang}] no grouped controls', pg.evaluate("!document.querySelector('.dlg-gctl') || document.querySelector('.dlg-gctl').offsetParent === null"))
        s = st(pg); ck(f'4 [{lang}] hands over to 08:30 exploration', s['scene'] == 'd23_bridge' and 'chart_table' in s['hs'], s)
        topics = [e['topic'] for e in ev(pg, 'briefing_topic')]
        ck(f'4 [{lang}] only spoken topics logged as heard (no weather)', sorted(topics) == ['cargo', 'engine', 'knock', 'priority', 'voyage'], topics)
        ck(f'4 [{lang}] nothing logged as skipped', not ev(pg, 'briefing_topic_skipped'))
        pg.click('#btn-journal'); pg.wait_for_timeout(300)
        det = pg.evaluate("document.querySelector('.jr-detail') ? document.querySelector('.jr-detail').innerText : ''")
        ck(f'4 [{lang}] EV_BRIEFING in Records & Log with the full text', ('Buoy 44-North' in det and 'One primary job each today' in det) if lang == 'en' else ('44-North' in det), det)
        ck(f'4 [{lang}] Records & Log: no Still Open list on the right page; My Current Read still there; list marks kept', not pg.query_selector('#cb-journal .jr-open') and bool(pg.query_selector('#cb-journal .jr-slip [data-jread]')) and pg.evaluate("document.querySelectorAll('#cb-journal .jr-legend span').length") >= 4)
        pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
        # 6 · history
        if pg.query_selector('#btn-history') and pg.evaluate("document.getElementById('btn-history').offsetParent !== null"): pass
        h = pg.evaluate("Voyage.log.events.filter(e=>e.type==='line_shown' && e.dialogue==='briefing').length"); ck(f'6 [{lang}] four briefing lines in the log', h == 4, h)
        # 5 · exploration + Today's Work
        pg.click('#scene-motion [data-id="night_log"]'); pg.wait_for_timeout(300)
        try: pump(pg, 'idle'); ck(f'5 [{lang}] optional night log readable', True)
        except Exception as e: ck(f'5 [{lang}] optional night log readable', False, e)
        pg.click('#scene-motion [data-id="claire_talk"]'); pg.wait_for_timeout(300)
        try:
            s = pump(pg, 'choice'); n = len(pg.query_selector_all('.choice')); pg.wait_for_timeout(1500)
            ck(f'5 [{lang}] optional talk offers choices and waits (no auto-select)', n >= 2 and st(pg)['choice'], n)
            pg.click('.choice'); pump(pg, 'idle') if True else None
        except Exception as e:
            s = st(pg)
            if s['choice']: pg.click('.choice:last-child'); pg.wait_for_timeout(200)
            try: pump(pg, 'idle')
            except Exception as e2: ck(f'5 [{lang}] optional talk', False, e2)
        pg.click('#scene-motion [data-id="chart_table"]'); pg.wait_for_timeout(300)
        try: s = pump(pg, 'board')
        except RuntimeError:
            if st(pg)['choice']: pg.click('.choice'); pg.wait_for_timeout(200)
            s = pump(pg, 'board')
        ck(f'5 [{lang}] Today’s Work opens from the chart table', s['board'] == 'plan', s)
        for c, tk, sl in [('SAM','HOLD2',0),('MAREK','SEA_CHEST',0),('CLAIRE','MF_RADIO',0),('CAPTAIN','WX_LOG',0)]:
            pg.click(f'.cb-crew[data-crew="{c}"]'); pg.click(f'.cb-slot[data-task="{tk}"][data-slot="{sl}"]'); pg.wait_for_timeout(40)
        pg.click('[data-act="run"]'); pg.wait_for_timeout(150); pg.click('#cb-confirm [data-go]'); pg.wait_for_timeout(300)
        s = pump(pg, 'board'); ck(f'5 [{lang}] work runs to the 14:00 report', s['board'] == 'report_mid', s)
        pg.click('[data-act="continue"]'); pg.wait_for_timeout(200); s = pump(pg, 'board'); ck(f'5 [{lang}] 14:10 decision offered', s['board'] == 'revise', s)
        pg.click('[data-act="keep"]'); pg.wait_for_timeout(200); s = pump(pg, 'board'); ck(f'5 [{lang}] 17:30 results', s['board'] == 'report_end', s)
        if lang == 'en':
            # 6 · language switch mid-game
            pg.evaluate("Voyage.setLanguage('zh', 'test')"); pg.wait_for_timeout(200)
            ck('6 language switch redraws the board in Chinese', '任务结果' in pg.evaluate("document.getElementById('cb').innerText"))
            pg.evaluate("Voyage.setLanguage('en', 'test')"); pg.wait_for_timeout(200)
            ck('6 and back to English', 'Task outcomes' in pg.evaluate("document.getElementById('cb').innerText"))
        ck(f'7 [{lang}] no page errors', not errs, errs); b.close()
print('\n%d passed, %d failed' % (sum(R), len(R) - sum(R)))
