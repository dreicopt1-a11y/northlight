import json, pathlib
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
exec(open(HERE / '_helpers.py').read())
R = []
OLD = "document.querySelectorAll('#coach, #coach-marks, .coach-o, #coach-ring, #coach-cue, .co-ok, .co-skip').length"
BTN = "[...document.querySelectorAll('button')].filter(b => b.getClientRects().length && /^(Got it|知道了|Skip tutorial|跳过教程)$/.test(b.textContent.trim())).length"
def run(br, L):
    pg = br.new_page(viewport={'width': 1440, 'height': 900}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'ERR_' not in m.text else None)
    pg.goto((__import__('os').environ.get('NORTHLIGHT_URL') or 'http://127.0.0.1:8765/index.html') + '#' + L); pg.wait_for_timeout(500); pg.click('#start button'); pg.wait_for_function("!!Voyage.ambient.run && Voyage.log.events.some(e => e.type === 'line_shown' && e.dialogue === 'opening')", timeout=30000); pg.wait_for_timeout(700)
    # [11-17c] The opening help ribbon is gone: nothing is explained while the first lines are being spoken.
    ck(f'[{L}] 1 no hint of any kind over the opening lines (no ribbon, nothing lit)', pg.evaluate("document.getElementById('hud-hint').hidden") and pg.evaluate("document.querySelectorAll('#scene-motion .is-guide, #scene-motion .is-tour').length") == 0 and pg.evaluate("!!Voyage.ambient.run"))
    ck(f'[{L}] no old tutorial layer in the page (cards, badges, outlines, Got it, Skip tutorial)', pg.evaluate(OLD) == 0 and pg.evaluate(BTN) == 0)
    ck(f'[{L}] opening lines already playing by themselves; the room is closed until they end or are closed', pg.evaluate("!document.querySelector('#scene-motion .hs')") and pg.evaluate("Voyage.log.events.some(e => e.type === 'line_shown' && e.dialogue === 'opening')"))
    if L == 'en': pg.screenshot(path='shots/final-1-wheelhouse.png')
    pg.click('#scene-motion [data-id="logbook"]'); pg.wait_for_timeout(600)
    until(pg, lambda s: s['scene'] == 'd22_logbook' and not s['busy'] and s['hs'] and not s['dlg']); pg.click('#scene-motion [data-id="humidity_strip"]'); until(pg, lambda s: s['board'] == 'plan', 900); pg.wait_for_timeout(700)
    b = pg.evaluate("""(() => ({ line: document.querySelector('#cb .cb-rp-msg').textContent.trim(), guides: [...document.querySelectorAll('#cb .cb-guide')].map(n => n.dataset.crew || (n.dataset.slot != null ? 'slot' : n.dataset.act || n.className)),
      anim: [...document.querySelectorAll('#cb .cb-guide')].map(n => getComputedStyle(n).animationName), sub: document.querySelector('#cb .jb-right .jb-sub').textContent, run: document.querySelector('#cb [data-act=run]').disabled }))()""")
    ck(f'[{L}] 2 Day 11: one instruction line on the board, in the board’s own text', b['line'] == ('Assign Marek beside Sam. Drag him into the empty slot, or select Marek and then the slot.' if L == 'en' else '把 Marek 分配到 Sam 旁边的空位。可以拖动人物卡，也可以先选人物、再选空位。'), b)
    ck(f'[{L}] 2 only Marek’s card and the empty slot are marked (lit, 11-17 spotlight)', sorted(b['guides']) == ['MAREK', 'slot'] and all(a in ('none', 'spotPulse') for a in b['anim']), b)
    ck(f'[{L}] 4 specialization as one line in the crew column', ('Sam: scientific cargo and instruments · Marek: engineering and repairs' == b['sub']) if L == 'en' else ('Sam：科研货物与仪器 · Marek：轮机与维修' == b['sub']), b['sub'])
    ck(f'[{L}] no overlay on the board; Start Work disabled until Marek is placed', pg.evaluate(OLD) == 0 and pg.evaluate(BTN) == 0 and b['run'])
    if L == 'en': pg.screenshot(path='shots/final-2-day11-before.png')
    if L == 'en':
        a = pg.query_selector('.cb-crew[data-crew="MAREK"]').bounding_box(); z = pg.query_selector('.cb-slot[data-task="PROTECT_CARGO"][data-slot="1"]').bounding_box()
        pg.mouse.move(a['x'] + a['width'] / 2, a['y'] + 40); pg.mouse.down(); pg.mouse.move(a['x'] + 20, a['y'] + 100, steps=4); pg.mouse.move(z['x'] + z['width'] / 2, z['y'] + z['height'] / 2, steps=12); pg.wait_for_timeout(120); pg.mouse.up()
    else:
        pg.click('.cb-crew[data-crew="SAM"]', force=True); pg.wait_for_timeout(150); pg.click('.cb-crew[data-crew="MAREK"]'); pg.wait_for_timeout(150); pg.click('.cb-slot[data-task="PROTECT_CARGO"][data-slot="1"]')
    pg.wait_for_timeout(500)
    a2 = pg.evaluate("""(() => ({ line: document.querySelector('#cb .cb-rp-msg').textContent.trim(), guides: [...document.querySelectorAll('#cb .cb-guide')].map(n => n.dataset.act || n.dataset.crew || 'slot'), run: document.querySelector('#cb [data-act=run]').disabled }))()""")
    ck(f'[{L}] 3 Marek assigned by {"drag" if L == "en" else "tap"}: highlights gone from card and slot, Start Work is the next action, short confirmation', not a2['run'] and a2['guides'] == ['run'] and (a2['line'] == ('Different crew members have different skills. Who you assign affects what gets done and what can be reported.' if L == 'en' else '人不同，活也不同。你派谁去，决定了能做成什么、能报告什么。')), a2)
    if L == 'en': pg.screenshot(path='shots/final-3-day11-after.png')
    pg.click('#cb [data-act="run"]'); until(pg, lambda s: 'cb-debrief' in s['sheet'], 900); pg.wait_for_timeout(600)
    rep = pg.evaluate("document.getElementById('cb-debrief').innerText")
    ck(f'[{L}] 4 Work Debrief: fixed result in one sheet, one button, nothing floating', '48%' in rep and pg.evaluate("document.querySelectorAll('#cb-debrief button').length") == 1 and pg.evaluate(OLD) == 0 and pg.evaluate(BTN) == 0, rep)
    pg.click('#cb-debrief [data-db-go]'); until(pg, lambda s: s['scene'] == 'd22_wheelhouse_return' and not s['busy'] and s['hs'] and not s['dlg'], 900); pg.wait_for_timeout(600)
    hh = pg.evaluate("(() => { const t = document.getElementById('hud-hint'), r = t.getBoundingClientRect(), a = document.getElementById('btn-look').getBoundingClientRect(); return { vis: !t.hidden, text: t.innerText.trim(), under: r.top >= a.bottom && r.top - a.bottom < 24, over: r.left <= a.left + a.width / 2 && r.right >= a.left + a.width / 2, btns: t.querySelectorAll('button').length, lit: document.querySelectorAll('#scene-motion .is-guide').length }; })()")
    ck(f'[{L}] 5 back in the wheelhouse, conversation over: the Look Around hint hangs under its button; nothing to click away; door not lit yet', hh['vis'] and hh['text'] == ('Look Around shows what you can examine here.' if L == 'en' else '「查看周围」会标出这里能查看的东西。') and hh['under'] and hh['over'] and hh['btns'] == 0 and hh['lit'] == 0 and pg.evaluate(OLD) == 0 and pg.evaluate("!!document.querySelector('#btn-journal .cb-count')"), hh)
    if L == 'en': pg.screenshot(path='shots/final-5-wheelhouse-return.png')
    pg.click('#btn-journal'); pg.wait_for_timeout(600)
    j = pg.evaluate("({ sub: document.querySelector('#cb-journal .cb-sub').textContent, rows: document.querySelectorAll('#cb-journal .jr-row').length, open: !!document.querySelector('#cb-journal .jr-open') })")
    ck(f'[{L}] 6 Records & Log: subtitle gives the context, no overlay, no Still Open list', j['sub'] == ('Select a record on the left to review its details and evidence.' if L == 'en' else '选择左侧记录，查看详细内容及相关证据。') and j['rows'] >= 3 and not j['open'] and pg.evaluate(OLD) == 0 and pg.evaluate(BTN) == 0, j)
    if L == 'en': pg.screenshot(path='shots/final-6-records.png')
    pg.click('#cb-journal .jr-row >> nth=1'); pg.wait_for_timeout(200); pg.click('#cb-journal [data-jf="route"]'); pg.wait_for_timeout(200); pg.click('#cb-journal [data-jf="all"]'); pg.wait_for_timeout(200); pg.click('#cb-journal .jb-close'); pg.wait_for_timeout(300)
    ck(f'[{L}] Journal navigation works (record, filter, close)', pg.evaluate("document.getElementById('cb-journal').hidden"))
    pg.click('#btn-settings'); pg.wait_for_timeout(300); pg.click('#panel [data-act="tips"]'); pg.wait_for_timeout(200); pg.keyboard.press('Escape'); pg.wait_for_timeout(700)
    ck(f'[{L}] Show tutorial tips again brings the Look Around hint back', pg.evaluate("!document.getElementById('hud-hint').hidden") and pg.evaluate("document.getElementById('hud-hint').innerText.trim()") == ('Look Around shows what you can examine here.' if L == 'en' else '「查看周围」会标出这里能查看的东西。'))
    ck(f'[{L}] zero tutorial acknowledgements on this run; no game flag carries tutorial state', pg.evaluate("Voyage.log.events.filter(e => e.type === 'coach_done' && e.how === 'ack').length") == 0 and not [k for k in pg.evaluate("Object.keys(Voyage.state.flags)") if 'coach' in k])
    ck(f'[{L}] no JavaScript errors', not errs, errs); pg.close()
with sync_playwright() as p:
    br = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required']); run(br, 'en'); run(br, 'zh')
print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
