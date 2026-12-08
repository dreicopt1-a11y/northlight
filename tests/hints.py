import pathlib
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
exec(open(HERE / '_helpers.py').read())
R = []
ev = lambda pg, t: pg.evaluate("t => Voyage.log.events.filter(e => e.type === t)", t)
HH = "(() => { const t = document.getElementById('hud-hint'); if (t.hidden) return null; const on = document.querySelector('.has-hint'); return { text: t.innerText.trim(), anchor: on ? on.id : null }; })()"
with sync_playwright() as p:
    br = p.chromium.launch()
    for L in ('en', 'zh'):
        pg = br.new_page(viewport={'width': 1440, 'height': 900}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto((__import__('os').environ.get('NORTHLIGHT_URL') or 'http://127.0.0.1:8765/index.html') + '?start=d23_brief#' + L); pg.wait_for_timeout(400); pg.click('#btn-start')
        until(pg, lambda s: s['scene'] == 'd23_bridge' and not s['busy'] and s['hs'] and not s['dlg'], 900); pg.wait_for_timeout(500)
        ck(f'[{L}] overview up, no top-bar hint yet', pg.evaluate("document.querySelectorAll('#scene-motion .is-tour').length") == 4 and pg.evaluate(HH) is None)
        pg.click('#scene-motion [data-id="claire_talk"]'); pg.wait_for_timeout(400)
        for _ in range(40):
            s = st(pg)
            if not s['busy'] and s['hs'] and not s['dlg']: break
            if s.get('choice'): pg.click('#dlg-choices .choice >> nth=0')
            else: pg.keyboard.press('Space')
            pg.wait_for_timeout(250)
        pg.wait_for_timeout(600)
        h0 = pg.evaluate(HH)
        ck(f'[{L}] (this shortcut start files its first evidence at the briefing) the Records & Log hint comes first, one hint at a time', h0 and h0['anchor'] == 'btn-journal', h0)
        pg.click('#btn-journal'); pg.wait_for_selector('#cb-journal:not([hidden])'); pg.wait_for_timeout(300); pg.click('#cb-journal [data-jclose]'); pg.wait_for_timeout(600)
        h = pg.evaluate(HH); lit = pg.evaluate("[...document.querySelectorAll('#scene-motion .is-guide')].map(b => [b.dataset.id, b.classList.contains('is-soft')])")
        ck(f'[{L}] after talking to Claire: Journal softly lit; the Map hint hangs under the Map button', lit == [['chart_table', True]] and h and h['anchor'] == 'btn-map' and h['text'] == ('The two routes are on the Map.' if L == 'en' else '两条航线可以在「航海图」里对比。'), [lit, h])
        if L == 'en': pg.screenshot(path='shots/rev-12-map-hint.png')
        pg.click('#btn-map'); pg.wait_for_timeout(400); pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
        ck(f'[{L}] opening the Map retires its hint', pg.evaluate(HH) is None and [e['how'] for e in ev(pg, 'hint_done') if e['id'] == 'map'] == ['used'])
        box = pg.query_selector('.stage').bounding_box()
        for i in range(3): pg.mouse.click(box['x'] + box['width'] * 0.5, box['y'] + box['height'] * 0.12 + i * 6); pg.wait_for_timeout(250)
        pg.wait_for_timeout(500); h = pg.evaluate(HH)
        ck(f'[{L}] three clicks on empty space in a row bring up the Look Around hint', len(ev(pg, 'empty_click')) >= 3 and h and h['anchor'] == 'btn-look', [len(ev(pg, 'empty_click')), h])
        pg.click('#btn-look'); pg.wait_for_timeout(400)
        ck(f'[{L}] using Look Around retires it for good', pg.evaluate(HH) is None and pg.evaluate("Voyage.state.onboarding['hint:look:used']") is True)
        for i in range(4): pg.mouse.click(box['x'] + box['width'] * 0.5, box['y'] + box['height'] * 0.12 + i * 6); pg.wait_for_timeout(250)
        pg.wait_for_timeout(400); ck(f'[{L}] more empty clicks do not bring it back', pg.evaluate(HH) is None)
        ln = pg.evaluate("(() => { const all = JSON.stringify(window.VOYAGE_CONTENT); const i = all.indexOf('the engine work stays half-done'); return { pull: /Pull me away/.test(all), take: all.indexOf('If you take me off this now, the engine work stays half-done.') >= 0, voice: all.slice(Math.max(0, i - 400), i).indexOf('NL-MAREK-013') >= 0 }; })()")
        ck(f'[{L}] Marek’s phone line no longer says "pull"; the old recording plays with it until the new take is in (11-20 decision)', not ln['pull'] and ln['take'] and ln['voice'], ln)
        ck(f'[{L}] no JavaScript errors', not errs, errs); pg.close()
    br.close()
print(f'\n{sum(R)}/{len(R)} passed')
