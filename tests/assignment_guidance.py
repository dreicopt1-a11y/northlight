import pathlib
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
exec(open(HERE / '_helpers.py').read())
R = []
ev = lambda pg, t: pg.evaluate("t => Voyage.log.events.filter(e => e.type === t)", t)
TX = { 'en': dict(intro='Rules · Choose what matters today.', hint='Drag a crew card onto a task, or select a card and then a task slot.', title='Assigning Your Crew', more='More about work assignments',
                  reserve='Unassigned crew continue their routine duties.', why='Claire can’t do this task. Only Marek does specialist engine maintenance.', you='You can’t do this task. Only Marek does specialist engine maintenance.',
                  now='You can make one reassignment or keep the current plan. Work already completed will be kept.', used='Your one reassignment across Days 23–24 has already been used.',
                  db=['Forward Hold — Cargo Protected', 'Crates moved away from the cold wall and secured.', 'Vent sealed.', 'Crate 04 humidity: 48% (70% this morning).', 'Sam Re-read Crate 04', 'Marek Sealed the vent', 'Sam will check Crate 04 every four hours.'], go='Return to Day 22',
                  hist=['Hold 2 · Inspection Record', 'Day 16 · Sam', 'All fittings tight', 'Sam checked the supports, straps and tensioners. No looseness was found.', 'Rack 3: heavy load. Check tensioners weekly.'], rec='rack 3 heavy — check tensioners weekly'),
       'zh': dict(intro='规则 · 想清楚今天什么最要紧。', hint='把船员卡拖到任务上；也可以先点船员卡，再点任务上的位置。', title='怎样安排船员', more='更多派工说明',
                  reserve='没有任务的船员照常做日常值班。', why='Claire做不了这项任务。 只有 Marek 能做专业的主机维护。', you='你做不了这项任务。 只有 Marek 能做专业的主机维护。',
                  now='可以改派一次，也可以保持原计划。已经完成的工作会保留。', used='第 23–24 天唯一一次改派机会已经用掉。',
                  db=['前货舱 — 货物已保护好', '通风口已封好。', '4 号货箱湿度：48%（上午是 70%）。', 'Sam 重新读了 4 号货箱', 'Marek 封好了通风口', 'Sam 之后每四小时检查一次 4 号货箱。'], go='回到第 22 天',
                  hist=['2 号货舱 · 检查记录', '第 16 天 · Sam', '全部紧固', 'Sam 检查了支架、绑带和紧固器，没有发现松动。', '3 号货架：很重。每周检查紧固器。'], rec='3 号货架很重 — 每周检查紧固器') }
sp = lambda s: ' '.join(s.split())
def d23(br, L, flags=''):
    pg = br.new_page(viewport={'width': 1440, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.add_init_script("try { localStorage.setItem('voyage.d23.world', JSON.stringify({ mode: 'fixed', seed: '12345', hold2: 'LATENT_SLACK' })); } catch (e) {}")
    pg.goto(URL + '?start=d23_brief#' + L); pg.wait_for_timeout(400); pg.evaluate("Voyage.state.onboarding['coach:off'] = true; " + flags); pg.click('#btn-start')
    until(pg, lambda s: s['scene'] == 'd23_bridge' and not s['busy'] and s['hs'] and not s['dlg'])
    pg.click('.hs[data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(600); return pg, errs
put = lambda pg, c, tk: (pg.click(f'.cb-crew[data-crew="{c}"]'), pg.wait_for_timeout(80), pg.click(f'.cb-slot[data-task="{tk}"]:not(.is-filled) >> nth=0', force=True), pg.wait_for_timeout(200))
hint = lambda pg: pg.evaluate("(() => { const n = document.querySelector('#cb .jb-hint'); return n ? n.textContent : null; })()")
with sync_playwright() as p:
    br = p.chromium.launch()
    for L in ('en', 'zh'):
        T = TX[L]
        # ── Day 23 board, entered without the Day 11 replay
        pg, errs = d23(br, L)
        b = pg.evaluate("""(() => { const sub = document.querySelector('#cb .jb-right .jb-sub'), link = sub.querySelector('[data-act=rules]'), bar = document.querySelector('#cb .cb-crewbar'), h = document.querySelector('#cb .jb-hint');
          return { intro: sub.innerText.trim(), link: !!link && sub.firstElementChild === link, links: document.querySelectorAll('#cb [data-act=rules]').length, tools: !!document.querySelector('#cb .jb-tools [data-act=rules]'),
            reserve: document.querySelector('#cb .jb-box p').textContent, hintAbove: !!h && h.getBoundingClientRect().bottom <= bar.getBoundingClientRect().top + 1, hintBtns: h ? h.querySelectorAll('button').length : -1, sheets: [...document.querySelectorAll('.cb-sheet')].filter(s => !s.hidden).length }; })()""")
        ck(f'[{L}] crew intro: Rules is the first thing in the sentence, the only Rules link, and the old one is gone', b['intro'] == T['intro'] and b['link'] and b['links'] == 1 and not b['tools'], b)
        ck(f'[{L}] Reserve note is one short sentence', b['reserve'] == T['reserve'], b['reserve'])
        ck(f'[{L}] first-use hint above the crew cards: right text, no button, nothing opened, board usable', hint(pg) == T['hint'] and b['hintAbove'] and b['hintBtns'] == 0 and b['sheets'] == 0 and len(ev(pg, 'assign_hint_shown')) == 1, [hint(pg), b])
        # Rules guide
        pg.click('#cb [data-act=rules]'); pg.wait_for_timeout(300)
        r = pg.evaluate("""(() => { const c = document.querySelector('#cb-rules .cb-sheet-card'), m = c.querySelector('.rg-more'); return { title: c.querySelector('h2').textContent, steps: [...c.querySelectorAll('.rg-steps li')].map(li => li.innerText.replace(/\\s+/g, ' ').trim()), icons: c.querySelectorAll('.rg-steps svg').length,
          more: m.textContent, tag: m.tagName, exp: m.getAttribute('aria-expanded'), hidden: c.querySelector('#rg-list').hidden, tables: c.querySelectorAll('table').length, text: c.innerText, fits: c.getBoundingClientRect().bottom <= innerHeight && c.scrollHeight <= c.clientHeight + 1 }; })()""")
        ck(f'[{L}] Rules opens the compact guide: title, three illustrated steps, fits the screen', r['title'] == T['title'] and len(r['steps']) == 3 and r['icons'] == 3 and r['fits'] and len(ev(pg, 'rules_open')) == 1, r)
        if L == 'en': ck('the three steps read as written', r['steps'] == ['Assign crew Drag a crew card onto a task. Some tasks need two people.', 'Choose your priorities Each person can take one main task today. You don’t have to assign every task.', 'Start the day’s work When you’re ready, select Start the Day’s Work.'], r['steps'])
        ck(f'[{L}] more rules are collapsed by default behind a real button; no eligibility table', r['hidden'] and r['exp'] == 'false' and r['tag'] == 'BUTTON' and r['more'] == T['more'] and r['tables'] == 0 and 'Who can do what' not in r['text'] and '谁能做什么' not in r['text'], r)
        pg.click('#cb-rules [data-rg-more]'); pg.wait_for_timeout(200)
        m = pg.evaluate("(() => { const c = document.querySelector('#cb-rules .cb-sheet-card'); return { items: [...c.querySelectorAll('#rg-list li')].map(n => n.textContent), exp: c.querySelector('.rg-more').getAttribute('aria-expanded'), vis: c.querySelector('#rg-list').getBoundingClientRect().height > 40, fits: c.getBoundingClientRect().bottom <= innerHeight }; })()")
        ck(f'[{L}] expanded: four more lines, readable, still on screen', len(m['items']) == 4 and m['exp'] == 'true' and m['vis'] and m['fits'] and (L != 'en' or m['items'] == ['Finishing early doesn’t give someone another main task.', 'If work is interrupted, completed stages are kept.', 'Assignments can change only when an in-game event allows it.', 'Unassigned crew continue their routine duties.']), m)
        pg.click('#cb-rules [data-close]'); pg.wait_for_timeout(200)
        # invalid assignment: tap, then drag
        put(pg, 'CLAIRE', 'SEA_CHEST')
        w = pg.evaluate("(() => { const n = document.querySelectorAll('#cb .cb-why'); return { n: n.length, text: n[0] ? n[0].innerText.replace(/\\s+/g, ' ').trim() : '', on: n[0] ? n[0].closest('[data-task-card]').dataset.taskCard : '', foot: document.querySelector('#cb .cb-foot .cb-msg').textContent, placed: document.querySelectorAll('#cb .cb-slot.is-filled').length }; })()")
        ck(f'[{L}] tap: a refused assignment is explained on that task, built from who was tried and the task’s own rule; nothing placed, not repeated in the footer', w['n'] == 1 and sp(w['text']) == sp(T['why']) and w['on'] == 'SEA_CHEST' and w['placed'] == 0 and T['why'].split('. ')[-1][:8] not in w['foot'], w)
        ck(f'[{L}] the hint stays after a refused attempt', hint(pg) == T['hint'])
        put(pg, 'CAPTAIN', 'SEA_CHEST')
        ck(f'[{L}] the Captain is addressed as you', sp(pg.evaluate("document.querySelector('#cb .cb-why').innerText")) == sp(T['you']))
        c = pg.query_selector('.cb-crew[data-crew="CLAIRE"]').bounding_box(); s_ = pg.query_selector('.cb-slot[data-task="HOLD2"]').bounding_box()
        pg.mouse.move(c['x'] + c['width'] / 2, c['y'] + 40); pg.mouse.down(); pg.mouse.move(c['x'] + c['width'] / 2 - 60, c['y'] + 80, steps=6); pg.mouse.move(s_['x'] + s_['width'] / 2, s_['y'] + s_['height'] / 2, steps=12); pg.mouse.up(); pg.wait_for_timeout(300)
        w = pg.evaluate("(() => { const n = document.querySelectorAll('#cb .cb-why'); return { n: n.length, on: n[0] ? n[0].closest('[data-task-card]').dataset.taskCard : '', text: n[0] ? n[0].innerText : '' }; })()")
        inv = ev(pg, 'invalid_drop')
        ck(f'[{L}] drag: the same feedback, on the task the card was dropped on; logged as before', w['n'] == 1 and w['on'] == 'HOLD2' and 'Claire' in w['text'] and len(inv) == 3 and inv[-1]['reason'] == 'HOLD2' and inv[-1]['crew'] == 'CLAIRE', [w, inv[-1:]])
        # valid assignment clears it and retires the hint
        put(pg, 'CLAIRE', 'MF_RADIO')
        a = pg.evaluate("({ why: document.querySelectorAll('#cb .cb-why').length, on: Voyage.log.events.filter(e => e.type === 'assign').map(e => [e.crew, e.task]) })")
        ck(f'[{L}] a valid assignment works as before and clears the message', a['why'] == 0 and a['on'] == [['CLAIRE', 'MF_RADIO']], a)
        ck(f'[{L}] the hint goes with the first successful assignment, by itself', hint(pg) is None and len(ev(pg, 'assign_hint_done')) == 1)
        pg.click('#cb .cb-chip[data-chip="CLAIRE"] [data-remove]'); pg.wait_for_timeout(200); pg.click('#cb [data-act=back]'); pg.wait_for_timeout(600)
        until(pg, lambda s: s['scene'] == 'd23_bridge' and not s['busy'] and s['hs'] and not s['board']); pg.click('.hs[data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500)
        ck(f'[{L}] it does not come back: card taken off, board left and reopened', hint(pg) is None and len(ev(pg, 'assign_hint_shown')) == 1)
        # run to 14:10
        for cw, tk in PLANS['B']: put(pg, cw, tk)
        pg.click('[data-act="run"]'); pg.wait_for_timeout(200); pg.click('#cb-confirm [data-go]'); pg.wait_for_timeout(300)
        ck(f'[{L}] no extra tutorial click was needed to begin work', pg.evaluate("Voyage.log.events.filter(e => /^tutorial_shown|coach_/.test(e.type)).length") == 0 and len(ev(pg, 'plan_committed') or ev(pg, 'run_turn') or [1]) >= 1)
        until(pg, lambda s: s['board'] == 'report_mid'); pg.wait_for_timeout(500)
        ck(f'[{L}] no reassignment line on the 14:00 report', T['now'] not in pg.evaluate("document.getElementById('cb').innerText"))
        pg.click('[data-act="continue"]'); pg.wait_for_timeout(300); until(pg, lambda s: s['board'] == 'revise'); pg.wait_for_timeout(600)
        v = pg.evaluate("(() => { const sub = document.querySelector('#cb .jb-right .jb-sub'); return { sub: sub.innerText.replace(/\\s+/g, ' ').trim(), all: document.getElementById('cb').innerText }; })()")
        ck(f'[{L}] 14:10: one merged line says what can be done now; the old sentence is not shown as well', T['now'] in v['sub'] and 'One reassignment is possible' not in v['all'] and '可以改派一次。也可以保持原计划。' not in v['all'], v['sub'])
        pg.evaluate("Voyage.persistent.reassignment_used = true"); pg.click('.cb-crew[data-crew="MAREK"]'); pg.wait_for_timeout(200)
        v2 = pg.evaluate("document.querySelector('#cb .jb-right .jb-sub').innerText")
        ck(f'[{L}] [12-01 amendment] the legacy used flag (set by hand, as an older save might carry it) changes nothing: the line still says what can be done now, and no "already used" text exists', T['now'] in v2 and T['used'] not in v2 and '改派机会' not in v2, v2)
        pg.evaluate("Voyage.persistent.reassignment_used = false"); pg.click('.cb-crew[data-crew="MAREK"]'); pg.wait_for_timeout(200)
        ck(f'[{L}] no JavaScript errors (Day 23 board)', not errs, errs); pg.close()
        # ── a player who did the Day 11 replay never sees the hint
        pg, errs = d23(br, L, "Voyage.state.flags.d11_replay_committed = true;")
        ck(f'[{L}] Day 11 replay done in this playthrough: no hint on Day 23', hint(pg) is None and len(ev(pg, 'assign_hint_shown')) == 0); pg.close()
        # ── Work Debrief
        pg = br.new_page(viewport={'width': 1440, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(URL + '?start=d11_cove#' + L); pg.wait_for_timeout(400); pg.click('#btn-start'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(600)
        ck(f'[{L}] the Day 11 replay board has no first-use hint (it has its own instruction)', hint(pg) is None)
        pg.click('.cb-crew[data-crew="MAREK"]'); pg.wait_for_timeout(150); pg.click('.cb-slot[data-task="PROTECT_CARGO"][data-slot="1"]'); pg.wait_for_timeout(400)
        st0 = pg.evaluate("JSON.stringify(Voyage.state.flags)"); pg.click('#cb [data-act=run]')
        until(pg, lambda s: 'cb-debrief' in s['sheet'], 900); pg.wait_for_timeout(300)
        d = pg.evaluate("""(() => { const s = document.getElementById('cb-debrief'), c = s.querySelector('.cb-sheet-card'), r = c.getBoundingClientRect(); return { board: !document.getElementById('cb').hidden, text: c.innerText.replace(/\\s+/g, ' '), stamp: c.querySelector('.db-stamp').textContent,
          done: [...c.querySelectorAll('.db-done li')].map(n => n.textContent), crew: [...c.querySelectorAll('.db-crew li')].map(n => n.innerText.replace(/\\s+/g, ' ').trim()), buttons: [...c.querySelectorAll('button')].map(b => b.textContent), fits: r.top >= 0 && r.bottom <= innerHeight && c.scrollHeight <= c.clientHeight + 1, h: Math.round(r.height), focus: document.activeElement.tagName }; })()""")
        ck(f'[{L}] work done → a Work Debrief over the scene; the full-page report is not shown', not d['board'] and d['fits'] and d['h'] < 520, d)
        ck(f'[{L}] it shows status, what was done, who did what and the follow-up plan, and one button', all(sp(x) in sp(d['text']) for x in T['db']) and d['stamp'] in ('Completed', '已完成') and len(d['done']) == 3 and len(d['crew']) == 2 and d['buttons'] == [T['go']], d)
        ck(f'[{L}] it does not repeat the assignment view (no task description, no skill tags, no crew cards)', 'Check the crates' not in d['text'] and 'carpentry' not in d['text'] and '检查货箱，把' not in d['text'] and pg.evaluate("document.querySelectorAll('#cb-debrief .cb-crew, #cb-debrief .cb-slot').length") == 0)
        ck(f'[{L}] opened and logged as the report it replaces, phase tutorial_report', [(e['mode'], e.get('view'), e['phase']) for e in ev(pg, 'tutorial_chart_open') if e['mode'] == 'report_end'] == [('report_end', 'debrief', 'tutorial_report')], ev(pg, 'tutorial_chart_open')[-1:])
        pg.keyboard.press('Space'); pg.keyboard.press('Escape'); pg.mouse.click(40, 500); pg.wait_for_timeout(300)
        ck(f'[{L}] stray Space, Escape or a click beside it do not close it', pg.evaluate("!document.getElementById('cb-debrief').hidden") and d['focus'] != 'BUTTON')
        pg.wait_for_timeout(400); pg.click('#cb-debrief [data-db-go]')
        s = until(pg, lambda s: s['scene'] == 'd22_wheelhouse_return' and not s['busy'] and not s['dlg'] and s['hs'], 900)
        cc = [e for e in ev(pg, 'tutorial_chart_continue') if e['mode'] == 'report_end']
        ck(f'[{L}] the one button returns to Day 22; the report is not shown a second time', s['scene'] == 'd22_wheelhouse_return' and not s['board'] and not s['sheet'] and len(cc) == 1 and pg.evaluate("Voyage.state.flags.cove_done === true") and len([e for e in ev(pg, 'tutorial_chart_open') if e['mode'] == 'report_end']) == 1, [s, cc])
        r = pg.evaluate("(() => { const d = JSON.parse(JSON.stringify(Voyage.log.events.filter(e => e.type === 'tutorial_turn_resolved' || e.type === 'turn_resolved').slice(-1)[0] || {})); return d; })()")
        ck(f'[{L}] no JavaScript errors (Day 11)', not errs, errs); pg.close()
        # ── historical evidence card
        pg = br.new_page(viewport={'width': 1440, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(URL + '?start=d23_deck#' + L); pg.wait_for_timeout(400); pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); pg.click('#btn-start')
        until(pg, lambda s: s['scene'] == 'd23_deck' and not s['busy'] and s['hs'] and not s['dlg']); pg.wait_for_timeout(500)
        pg.click('.hs[data-id="hold2_hatch"]'); pg.wait_for_selector('#note .note-hist', timeout=20000); pg.wait_for_timeout(500)
        h = pg.evaluate("""(() => { const c = document.querySelector('#note .note-hist'), r = c.getBoundingClientRect(), q = s => c.querySelector(s), img = q('.hist-fig image'), old = document.createElement('div');
          return { parts: [q('.hist-kick').textContent, q('.hist-src').textContent, q('.hist-find').textContent, q('.hist-det').textContent, q('.hist-hand').textContent], w: Math.round(r.width), h: Math.round(r.height), fits: r.top >= 0 && r.bottom <= innerHeight,
            findFont: getComputedStyle(q('.hist-find')).fontFamily, handFont: getComputedStyle(q('.hist-hand')).fontFamily, detFont: getComputedStyle(q('.hist-det')).fontFamily,
            fig: { href: img.getAttribute('href'), alt: q('.hist-fig').getAttribute('aria-label'), role: q('.hist-fig').getAttribute('role'), w: Math.round(q('.hist-fig').getBoundingClientRect().width) }, go: q('.hist-go').textContent, text: c.innerText }; })()""")
        ck(f'[{L}] Hold 2 record opens as a card: source and date, found at the time, supporting detail, pencil note', h['parts'] == T['hist'], h['parts'])
        ck(f'[{L}] much smaller than the handwritten sheet, on screen; handwriting only for the pencil note', h['w'] <= 560 and h['h'] < 520 and h['fits'] and (L != 'en' or 'Kalam' in h['handFont']) and h['handFont'] != h['findFont'] and h['handFont'] != h['detFont'], [h['w'], h['h'], h['handFont']])
        ck(f'[{L}] the drawing is the one already on the evidence card, small, with a text alternative', h['fig']['href'] == 'assets/images/evidence/hold2_record.webp' and h['fig']['role'] == 'img' and len(h['fig']['alt']) > 15 and 120 <= h['fig']['w'] <= 180, h['fig'])
        ck(f'[{L}] it does not say anything about Hold 2 today (no “safe”, “now”, “still”)', not any(k in h['text'].lower() for k in ('safe', 'unsafe', ' now', 'still ', 'today', '安全', '现在', '目前', '仍然')), h['text'])
        ns = ev(pg, 'note_shown')
        pg.keyboard.press('Space'); pg.wait_for_timeout(500)
        for _ in range(60):
            if pg.evaluate("document.getElementById('evidence-reveal').open"): pg.keyboard.press('Escape')
            if pg.evaluate("document.getElementById('note').hidden && VoyageCards.snapshot().some(c => c.id === 'EV_HOLD2_TAG' && c.obtained_ms != null)"): break
            pg.wait_for_timeout(100)
        ck(f'[{L}] Continue works as before: note closed, the evidence card is filed', pg.evaluate("document.getElementById('note').hidden") and pg.evaluate("VoyageCards.snapshot().some(c => c.id === 'EV_HOLD2_TAG' && c.obtained_ms != null)") and ns[-1]['id'] == 'EV_HOLD2_TAG' and len(ev(pg, 'note_closed')) == 1, ns)
        until(pg, lambda s: s['scene'] == 'd23_deck' and not s['busy'] and s['hs'] and not s['dlg']); pg.wait_for_timeout(300)
        pg.click('#btn-journal'); pg.wait_for_selector('#cb-journal:not([hidden])'); pg.wait_for_timeout(400)
        if not pg.query_selector('#cb-journal .jr-row[data-jrec="EV_HOLD2_TAG"]'): pg.click('#cb-journal [data-jtab="records"]'); pg.wait_for_timeout(300)
        pg.click('#cb-journal .jr-row[data-jrec="EV_HOLD2_TAG"]'); pg.wait_for_timeout(300); doc = pg.evaluate("document.querySelector('#cb-journal .jr-doc').innerText")
        ck(f'[{L}] Records & Log keeps the complete original record', T['rec'] in doc and ('Supports, straps and tensioners checked. All tight.' in doc if L == 'en' else '已检查支架、绑带和紧固器。全部紧固。' in doc), doc[:300])
        ck(f'[{L}] no JavaScript errors (deck)', not errs, errs); pg.close()
    # other notes are untouched
    pg = br.new_page(viewport={'width': 1440, 'height': 900}); pg.goto(URL + '?start=d23_brief#en'); pg.wait_for_timeout(400); pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); pg.click('#btn-start')
    until(pg, lambda s: s['scene'] == 'd23_bridge' and not s['busy'] and s['hs'] and not s['dlg']); pg.click('.hs[data-id="night_log"]') if pg.query_selector('.hs[data-id="night_log"]') else pg.evaluate("Voyage.run([{ note: 'EV_NIGHT_LOG' }])")
    pg.wait_for_selector('#note .note-card', timeout=20000); pg.wait_for_timeout(300)
    ck('other notes still open as the handwritten sheet', pg.evaluate("!document.querySelector('#note .note-hist') && !!document.querySelector('#note .note-text')")); pg.close()
    br.close()
print(f'\n{sum(R)}/{len(R)} passed')
