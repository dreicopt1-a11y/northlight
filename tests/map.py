import json, pathlib
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
exec(open(HERE / '_helpers.py').read())
R = []
G = "JSON.stringify({ flags: Voyage.state.flags, persistent: Voyage.persistent, cards: VoyageCards.snapshot().map(c => [c.id, c.obtained_ms]), clock: Voyage.shipTime(), scene: Voyage.state.scene, morale: VoyageMorale.value })"
INFO = "document.querySelector('#navmap .nm-info').innerText.replace(/\\s+/g, ' ')"
CLS = "Object.fromEntries([...document.querySelectorAll('#navmap .nm-route')].map(g => [g.dataset.nmRoute, g.getAttribute('class')]))"
# [12-01] chart lettering: every label inside the chart border, no two labels on top of each other, no route line or track
# running through a label (measured in the chart's own coordinates, so the window size does not matter)
LAYOUT = r"""(() => { const svg = document.querySelector('#navmap .nm-svg');
  const T = [...svg.querySelectorAll('text')].filter(t => !t.closest('.nm-rose')).map(t => { const b = t.getBBox(); return { c: t.getAttribute('class'), s: t.textContent, x: b.x, y: b.y, r: b.x + b.width, b: b.y + b.height }; });
  const out = T.filter(t => t.x < 18 || t.y < 18 || t.r > 982 || t.b > 602).map(t => t.s);
  const over = []; T.forEach((a, i) => T.slice(i + 1).forEach(b => { if (a.x < b.r && b.x < a.r && a.y < b.b && b.y < a.b) over.push(a.s + ' / ' + b.s); }));
  const struck = new Set(); [...svg.querySelectorAll('path.nm-line, path.nm-track')].forEach(p => { const n = p.getTotalLength(); for (let d = 0; d <= n; d += 3) { const q = p.getPointAtLength(d); T.forEach(t => { if (q.x > t.x && q.x < t.r && q.y > t.y + 2 && q.y < t.b - 2) struck.add(t.s); }); } });
  return { n: T.length, out, over, struck: [...struck] }; })()"""
def new(br, q, lang='en'):
    pg = br.new_page(viewport={'width': 1440, 'height': 900}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'ERR_' not in m.text else None)
    pg.add_init_script("try { localStorage.setItem('voyage.d23.world', JSON.stringify({ mode: 'fixed', seed: '12345', hold2: 'LATENT_SLACK' })); } catch (e) {}")
    pg.goto((__import__('os').environ.get('NORTHLIGHT_URL') or 'http://127.0.0.1:8765/index.html') + q + '#' + lang); pg.wait_for_timeout(400); pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); pg.click('#start button'); return pg, errs
with sync_playwright() as p:
    br = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    for L in ['en', 'zh']:
        # Day 22, before anything is known
        pg, errs = new(br, '', L); until(pg, lambda s: s['scene'] == 'd22_wheelhouse' and not s['busy'] and s['hs'])
        g0 = pg.evaluate(G); pg.click('#btn-map'); pg.wait_for_timeout(400)
        ck(f'[{L}] Map button opens the chart (placeholder popover gone)', pg.evaluate("VoyageMap.isOpen && document.getElementById('hud-map').hidden"))
        box = pg.evaluate("(() => { const c = document.querySelector('#navmap .nm-svg').getBoundingClientRect(), h = document.getElementById('hud').getBoundingClientRect(); return { w: c.width, h: c.height, below: c.top >= h.bottom }; })()")
        ck(f'[{L}] chart is large and sits under the HUD', box['w'] > 700 and box['h'] > 400 and box['below'], box)
        c = pg.evaluate(CLS); ck(f'[{L}] Day 22: both routes visible, neither committed', len(c) == 2 and all('is-committed' not in v and 'is-other' not in v for v in c.values()), c)
        ck(f'[{L}] five places and routes present: Terskel Cove, Point Meridian, Northlight, two routes', pg.evaluate("document.querySelectorAll('#navmap .nm-place').length") == 3)
        ship = pg.evaluate("document.querySelector('#navmap .nm-shiplab').textContent"); ck(f'[{L}] ship shown on the leg to Point Meridian (not from the timeline %)', ('on passage to Point Meridian' in ship) if L == 'en' else ('驶往 Meridian 岬途中' in ship), ship)
        pg.click('#navmap [data-nm-route="OUTER_PELAGIC"] .nm-rname'); pg.wait_for_timeout(200); i1 = pg.evaluate(INFO)
        ck(f'[{L}] Outer Pelagic: preview only, general character, no briefing detail yet', (('open sea' in i1 and 'Not decided' in i1 and 'Rougher seas' not in i1) if L == 'en' else ('开阔海域' in i1 and '尚未决定' in i1 and '大浪' not in i1)), i1)
        pt = pg.evaluate("(() => { const l = document.querySelector('#navmap [data-nm-route=SHERRARD_SOUND] .nm-line'), q = l.getPointAtLength(l.getTotalLength() * 0.45), m = l.getScreenCTM(); return [q.x * m.a + m.e, q.y * m.d + m.f]; })()")
        pg.mouse.click(pt[0], pt[1]); pg.wait_for_timeout(200)   # a point on the Sherrard Sound line itself
        ck(f'[{L}] clicking the route line itself highlights Sherrard Sound', pg.evaluate("VoyageMap.selected") == 'SHERRARD_SOUND', pg.evaluate("VoyageMap.selected"))
        pg.click('#navmap [data-nm-place="terskel"] .nm-name'); pg.wait_for_timeout(200); it = pg.evaluate(INFO)
        ck(f'[{L}] Terskel Cove before the memory: anchorage only, no log detail', (('Day 11' in it and 'five hours' not in it) if L == 'en' else ('第 11 天' in it and '五小时' not in it)), it)
        pg.click('#navmap [data-nm-place="ns"] .nm-name'); pg.wait_for_timeout(200); ck(f'[{L}] Northlight: destination and deadline', 'Day 28' in pg.evaluate(INFO) or '第 28 天' in pg.evaluate(INFO))
        pg.focus('#navmap [data-nm-route="OUTER_PELAGIC"]'); pg.keyboard.press('Enter'); pg.wait_for_timeout(200); ck(f'[{L}] keyboard: Enter on a focused route highlights it', pg.evaluate("VoyageMap.selected") == 'OUTER_PELAGIC')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(200); ck(f'[{L}] Escape closes the Map', not pg.evaluate("VoyageMap.isOpen"))
        pg.click('#btn-map'); pg.wait_for_timeout(200); pg.mouse.click(20, 880); pg.wait_for_timeout(200); ck(f'[{L}] clicking outside closes it', not pg.evaluate("VoyageMap.isOpen"))
        pg.click('#btn-map'); pg.wait_for_timeout(200); pg.click('#btn-map'); pg.wait_for_timeout(200); ck(f'[{L}] Map button toggles it shut', not pg.evaluate("VoyageMap.isOpen"))
        ck(f'[{L}] Day 22: map use changed no flag, route, card, clock, scene or morale', pg.evaluate(G) == g0, (g0, pg.evaluate(G)))
        s = st(pg); ck(f'[{L}] back in the scene, hotspots live', not s['busy'] and s['hs'] > 0, s); ck(f'[{L}] no errors (Day 22)', not errs, errs); pg.close()
        # During a blocking line: the map does not let keys through
        pg, errs = new(br, '?start=d23_brief', L)
        for _ in range(100):
            if st(pg)['dlg'] and pg.evaluate("document.getElementById('dialogue').classList.contains('is-ready')"): break
            pg.wait_for_timeout(100)
        line = pg.evaluate("document.getElementById('dlg-text').textContent"); pg.click('#btn-map'); pg.wait_for_timeout(300); pg.keyboard.press('Space'); pg.keyboard.press('Enter'); pg.wait_for_timeout(400)
        ck(f'[{L}] Map over a dialogue line: Space/Enter do not advance the line underneath', pg.evaluate("document.getElementById('dlg-text').textContent") == line and pg.evaluate("VoyageMap.isOpen"))
        pg.keyboard.press('Escape'); pg.wait_for_timeout(200); ck(f'[{L}] closing returns to the same line', pg.evaluate("document.getElementById('dlg-text').textContent") == line and st(pg)['dlg'])
        until(pg, lambda s: s['scene'] == 'd23_bridge' and not s['busy'] and s['hs'] and not s['dlg'])
        pg.click('#btn-map'); pg.wait_for_timeout(300); pg.click('#navmap [data-nm-route="SHERRARD_SOUND"] .nm-rname'); pg.wait_for_timeout(200); i2 = pg.evaluate(INFO)
        ck(f'[{L}] after the briefing: Sherrard Sound shows the three known points and sailing time', (all(x in i2 for x in ['More sheltered water', 'Fog possible', 'Engine readiness matters', 'Slower than the open sea'])) if L == 'en' else all(x in i2 for x in ['水面更有遮蔽', '可能有雾', '主机状态很关键']), i2)
        pg.click('#navmap [data-nm-route="OUTER_PELAGIC"] .nm-rname'); pg.wait_for_timeout(200); i3 = pg.evaluate(INFO)
        ck(f'[{L}] after the briefing: Outer Pelagic shows faster / exposed', (all(x in i3 for x in ['Rougher seas possible', 'Cargo protection matters', 'Faster than the inner channel'])) if L == 'en' else all(x in i3 for x in ['可能遇上大浪', '货物防护很关键']), i3)
        ck(f'[{L}] no forecast, outcome or Day 24 wording anywhere on the chart', not any(w in pg.evaluate("document.getElementById('navmap').innerText") for w in ['Day 24', '第 24 天', 'storm', 'W0', 'W2', 'water-mark']))
        pg.click('#navmap [data-nm-place="pm"] .nm-name'); pg.wait_for_timeout(200); ck(f'[{L}] Point Meridian after the briefing: reached 18:00, route chosen there', ('18:00' in pg.evaluate(INFO)))
        pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
        # run the day to the route board
        pg.click('#scene-motion [data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500)
        pg.click('.cb-crew[data-crew="SAM"]'); pg.wait_for_timeout(60); pg.click('.cb-slot[data-task="HOLD2"].can-drop:not(.is-filled) >> nth=0'); pg.wait_for_timeout(100)
        pg.click('#btn-map'); pg.wait_for_timeout(300); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
        ck(f'[{L}] Map over Today’s Work: board and draft assignment intact afterwards', st(pg)['board'] == 'plan' and pg.evaluate("document.querySelectorAll('#cb .cb-slot.is-filled').length") == 1)
        for c, tk in [('MAREK', 'SEA_CHEST'), ('CLAIRE', 'MF_RADIO'), ('CAPTAIN', 'WX_LOG')]:
            pg.click(f'.cb-crew[data-crew="{c}"]'); pg.wait_for_timeout(60); pg.click(f'.cb-slot[data-task="{tk}"].can-drop:not(.is-filled) >> nth=0'); pg.wait_for_timeout(60)
        pg.click('[data-act="run"]'); pg.wait_for_timeout(200); pg.click('#cb-confirm [data-go]'); pg.wait_for_timeout(300)
        until(pg, lambda s: s['board'] == 'report_mid'); pg.wait_for_timeout(500); pg.click('[data-act="continue"]'); until(pg, lambda s: s['board'] == 'revise'); pg.wait_for_timeout(500); pg.click('[data-act="keep"]')
        until(pg, lambda s: s['board'] == 'report_end'); pg.wait_for_timeout(500); pg.click('#cb [data-act="continue"]'); until(pg, lambda s: s['board'] == 'route', 1500); pg.wait_for_timeout(700)
        pg.click('button[data-route="SHERRARD_SOUND"]'); pg.wait_for_timeout(200)     # selected on the decision screen, NOT committed
        pg.click('#btn-map'); pg.wait_for_timeout(300); c = pg.evaluate(CLS)
        ck(f'[{L}] 18:00, a route selected but not confirmed: Map still shows neither as committed', all('is-committed' not in v for v in c.values()), c)
        ck(f'[{L}] ship at Point Meridian; link back to the decision screen offered', (('at Point Meridian' in pg.evaluate("document.querySelector('#navmap .nm-shiplab').textContent")) if L == 'en' else ('在 Meridian 岬' in pg.evaluate("document.querySelector('#navmap .nm-shiplab').textContent"))) and bool(pg.query_selector('#navmap .nm-go')))
        pg.click('#navmap [data-nm-route="OUTER_PELAGIC"] .nm-rname'); pg.wait_for_timeout(200); pg.click('#navmap .nm-go'); pg.wait_for_timeout(300)
        ck(f'[{L}] highlighting the other route on the Map did not change the decision screen selection or commit anything', pg.evaluate("document.querySelector('#cb button[data-route][aria-pressed=true]').dataset.route") == 'SHERRARD_SOUND' and not pg.evaluate("Voyage.persistent.route_id || null") and st(pg)['board'] == 'route')
        pg.click('[data-act="route_commit"]'); pg.wait_for_timeout(300); ck(f'[{L}] the original confirmation step is still required', 'cb-confirm' in st(pg)['sheet']); pg.click('#cb-confirm [data-go]'); pg.wait_for_timeout(400)
        for _ in range(400):
            s0 = st(pg)
            if 'cb-recap' in s0['sheet']: break
            if s0['dlg']: pg.keyboard.press('Space')
            pg.wait_for_timeout(80)
        pg.click('#cb-recap [data-close]'); pg.wait_for_timeout(300)
        g1 = pg.evaluate(G); pg.click('#btn-map'); pg.wait_for_timeout(300); c = pg.evaluate(CLS)
        ck(f'[{L}] after commitment: Sherrard Sound marked committed, Outer Pelagic still visible as not taken', 'is-committed' in c['SHERRARD_SOUND'] and 'is-other' in c['OUTER_PELAGIC'] and pg.evaluate("Voyage.persistent.route_id") == 'SHERRARD_SOUND', c)
        pg.click('#navmap [data-nm-route="OUTER_PELAGIC"] .nm-rname'); pg.wait_for_timeout(200); io = pg.evaluate(INFO)
        ck(f'[{L}] the Map cannot change the committed route', pg.evaluate("Voyage.persistent.route_id") == 'SHERRARD_SOUND' and (('Not taken' in io) if L == 'en' else ('未选' in io)) and 'is-committed' in pg.evaluate(CLS)['SHERRARD_SOUND'], io)
        pg.click('#navmap [data-nm-route="SHERRARD_SOUND"] .nm-rname'); pg.wait_for_timeout(200); ck(f'[{L}] committed route reads "Committed · Day 23, 18:00"', ('Committed' in pg.evaluate(INFO)) if L == 'en' else ('已确定' in pg.evaluate(INFO)), pg.evaluate(INFO))
        pg.screenshot(path=f'shots/map-committed-{L}.png'); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
        ck(f'[{L}] after commitment: map use changed nothing', pg.evaluate(G) == g1)
        # [12-01] lettering in every ship position the chart can draw, both routes; the scene and route are set for the drawing
        # only, on a page that is closed straight after (nothing is played from here)
        for R_, sc_ in [(None, 'd22_wheelhouse'), (None, 'd23_deck'), ('OUTER_PELAGIC', 'd23_1800'), ('SHERRARD_SOUND', 'd24_inner'), ('OUTER_PELAGIC', 'outer_d24_dawn'), ('OUTER_PELAGIC', 'outer_d25_morning')]:
            pg.evaluate("([r, sc]) => { if (r) Voyage.persistent.route_id = r; else delete Voyage.persistent.route_id; Voyage.state.scene = sc; VoyageMap.close('test'); VoyageMap.open('hud'); }", [R_, sc_]); pg.wait_for_timeout(250)
            lay = pg.evaluate(LAYOUT); ck(f'[{L}] chart lettering, {sc_} / {R_}: nothing outside the border, overlapping or struck through', lay['n'] >= 10 and not lay['out'] and not lay['over'] and not lay['struck'], lay)
            if sc_.startswith('outer_d2'):
                at = pg.evaluate("VoyageMap.status().ship"); ck(f'[{L}] {sc_}: the ship is drawn on the committed route, dated that day (it was drawn back at Point Meridian)', at['at'] == 'OUTER_PELAGIC' and sc_[7:9] in at['label'], at)
                pg.locator('#navmap').screenshot(path=f'shots/map-{sc_}-{L}.png')
        ck(f'[{L}] no errors (Day 23)', not errs, errs); pg.close()
print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
