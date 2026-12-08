import json, pathlib
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
exec(open(HERE / '_helpers.py').read())
# The three board parts kept in their own files (chart.hold2.js, chart.weather.js, chart.trace.js): each is opened the
# way a player or facilitator opens it, and what it shows is written to board_parts.json so two builds can be compared.
TXT_OF = "id => { const n = document.getElementById(id); return n && !n.hidden ? n.innerText.replace(/\\s+/g, ' ').trim() : null; }"
dump = {}
with sync_playwright() as p:
    br = p.chromium.launch()
    for L in ('en', 'zh'):
        cx = br.new_context(viewport={'width': 1440, 'height': 900}); pg = cx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.add_init_script("try { localStorage.setItem('voyage.d23.world', JSON.stringify({ mode: 'fixed', seed: '12345', hold2: 'LATENT_SLACK' })); } catch (e) {}")
        pg.goto(URL + '?start=d23_brief#' + L); pg.wait_for_timeout(400); pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); pg.click('#start button')
        until(pg, lambda s: s['scene'] == 'd23_bridge' and not s['busy'] and s['hs'] and not s['dlg'])
        pg.click('.hs[data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500)
        for c, tk in PLANS['A']:
            pg.click(f'.cb-crew[data-crew="{c}"]'); pg.wait_for_timeout(60); pg.click(f'.cb-slot[data-task="{tk}"].can-drop:not(.is-filled) >> nth=0'); pg.wait_for_timeout(60)
        pg.click('[data-act="run"]'); pg.wait_for_timeout(200); pg.click('#cb-confirm [data-go]'); pg.wait_for_timeout(300)
        until(pg, lambda s: s['board'] == 'report_mid'); pg.wait_for_timeout(500)
        # ── Hold 2 schematic, from the inspection card in the Journal
        pg.click('#btn-journal'); pg.wait_for_selector('#cb-journal:not([hidden])'); pg.wait_for_timeout(300)
        if not pg.query_selector('#cb-journal [data-jrec]'): pg.click('#cb-journal [data-jtab="records"]'); pg.wait_for_timeout(300)
        pg.click('#cb-journal [data-jrec="EV_HOLD2_FOUND"]'); pg.wait_for_timeout(300); pg.click('#cb-journal [data-jh2]'); pg.wait_for_timeout(400)
        h0 = pg.evaluate(TXT_OF, 'cb-h2'); parts = pg.evaluate("[...document.querySelectorAll('#cb-h2 button[data-h2part]')].map(b => b.dataset.h2part)")
        ck(f'[{L}] Hold 2 schematic opens from its card and lists its parts', bool(h0) and len(parts) >= 3, [h0 and h0[:120], parts])
        seen = {}
        for part in parts: pg.click(f'#cb-h2 button[data-h2part="{part}"]'); pg.wait_for_timeout(150); seen[part] = pg.evaluate(TXT_OF, 'cb-h2')
        ck(f'[{L}] each part of the schematic can be examined and changes what is shown', len(set(seen.values())) == len(parts), list(seen)[:6])
        pg.click('#cb-h2 [data-close]'); pg.wait_for_timeout(300)
        ck(f'[{L}] closing the schematic returns to the Journal and logs it', pg.evaluate("document.getElementById('cb-h2').hidden && !document.getElementById('cb-journal').hidden") and pg.evaluate("Voyage.log.events.some(e => e.type === 'schematic_close')"))
        dump[f'{L}/h2'] = [h0, seen]
        pg.click('#cb-journal [data-jclose]'); pg.wait_for_timeout(300)
        # ── on to 17:45: the weather picture opens by itself
        pg.click('[data-act="continue"]'); pg.wait_for_timeout(300)
        until(pg, lambda s: s['board'] == 'revise'); pg.wait_for_timeout(500); pg.click('[data-act="keep"]'); pg.wait_for_timeout(300)
        until(pg, lambda s: s['board'] == 'report_end'); pg.wait_for_timeout(600); pg.click('#cb [data-act="continue"]'); pg.wait_for_timeout(400)
        wx = None
        for _ in range(400):
            s = st(pg); wx = pg.evaluate(TXT_OF, 'cb-wx')
            if wx: break
            if s['dlg'] and not s['choice']: pg.keyboard.press('Space')
            pg.wait_for_timeout(120)
        pg.wait_for_timeout(500); wx = pg.evaluate(TXT_OF, 'cb-wx'); pts = pg.evaluate("document.querySelectorAll('#cb-wx [data-wxpt]').length"); terms = pg.evaluate("document.querySelectorAll('#cb-wx [data-wxterm]').length")
        ck(f'[{L}] 17:45 weather picture opens by itself with the pressure readings the Captain logged', bool(wx) and pts >= 2, [wx and wx[:120], pts, terms])
        # [12-01, Xi Hu] three layers: the papers alone; Claire's note when asked; word notes and details inside her answer
        WX = """(() => { const w = document.getElementById('cb-wx'), n = s => w.querySelectorAll(s).length, c = w.querySelector('.cb-sheet-card');
          return { asks: [...w.querySelectorAll('[data-wxask]')].map(b => [b.dataset.wxask, b.getAttribute('aria-expanded')]), says: n('.wx-aside .wx-say'), mean: n('.wx-mean'), terms: n('[data-wxterm]'), more: n('[data-wxmore]'), cmp: n('[data-wxcmp]'), unk: n('[data-wxunk]'), docs: n('.wx-doc'), keys: n('.wx-key'),
            words: w.innerText.trim().split(/\\s+/).length, fits: c.scrollHeight <= c.clientHeight + 12, go: !!w.querySelector('[data-wxgo]:not([disabled])'), focus: (document.activeElement && document.activeElement.dataset.wxask) || null }; })()"""
        w0 = pg.evaluate(WX); ids = [a[0] for a in w0['asks']]
        ck(f'[{L}] layer 1, as it opens: both papers with their one line each, three questions to Claire (closed), and nothing of hers: no remark, no "why it may matter", no word note, no "Look closer", no comparison, no list of open questions; it fits the window without scrolling; Continue is there',
           w0['docs'] == 2 and w0['keys'] == 2 and len(ids) == 3 and ids[2] == 'unknown' and all(a[1] == 'false' for a in w0['asks']) and [w0['says'], w0['mean'], w0['terms'], w0['more'], w0['cmp'], w0['unk']] == [0] * 6 and w0['fits'] and w0['go'], w0)
        pg.click(f'#cb-wx [data-wxask="{ids[0]}"]'); pg.wait_for_timeout(250); w1 = pg.evaluate(WX)
        ck(f'[{L}] layer 2, asked about the first paper: Claire\'s remark with why it may matter and what it does not tell us, for that paper only; layer 3 is offered inside her answer (word notes, "Look closer", the comparison); focus stays on the question',
           w1['asks'][0][1] == 'true' and w1['asks'][1][1] == 'false' and w1['says'] == 1 and w1['mean'] == 1 and w1['terms'] >= 1 and w1['more'] == 1 and w1['cmp'] == 1 and w1['unk'] == 0 and w1['focus'] == ids[0] and w1['words'] > w0['words'], w1)
        terms = w1['terms']; wx = pg.evaluate(TXT_OF, 'cb-wx')
        pg.click('#cb-wx [data-wxterm] >> nth=0'); pg.wait_for_timeout(200)
        wx2 = pg.evaluate(TXT_OF, 'cb-wx'); ck(f'[{L}] layer 3: a word note in the weather picture can be opened', wx2 != wx)
        pg.click('#cb-wx [data-wxask="unknown"]'); pg.wait_for_timeout(250); w2 = pg.evaluate(WX)
        ck(f'[{L}] the open questions are listed when Claire is asked for them, with her one remark', w2['unk'] >= 3 and w2['says'] == 2 and w2['asks'][2][1] == 'true', w2)
        for _ in range(6): pg.keyboard.press('Escape'); pg.wait_for_timeout(120)
        w3 = pg.evaluate(WX); asked = pg.evaluate("[Voyage.log.events.filter(e => e.type === 'wx_ask').map(e => [e.source, e.open, e.how || null]), VoyageDays.S.d23.wxUse.asked, Voyage.log.events.filter(e => e.type === 'wx_detail').length]")
        ck(f'[{L}] Escape closes what was opened, last first, back to the papers alone; each question asked and closed is logged (wx_ask) and remembered for the day; nothing was granted or decided by asking',
           all(a[1] == 'false' for a in w3['asks']) and w3['says'] == 0 and w3['terms'] == 0 and w3['words'] == w0['words'] and asked[0] == [[ids[0], True, None], ['unknown', True, None], ['unknown', False, 'escape'], [ids[0], False, 'escape']] and asked[1] == [ids[0], 'unknown'] and asked[2] >= 2, (w3, asked))
        pg.click(f'#cb-wx [data-wxask="{ids[0]}"]'); pg.wait_for_timeout(200); pg.click('#cb-wx [data-wxterm] >> nth=0'); pg.wait_for_timeout(200); wx2 = pg.evaluate(TXT_OF, 'cb-wx')
        dump[f'{L}/wx'] = [wx, wx2, pts, terms]
        # ── facilitator's Decision trace
        pg.evaluate("Day23.openTrace()"); pg.wait_for_timeout(500); tr = pg.evaluate(TXT_OF, 'cb-trace')
        ck(f'[{L}] Decision trace opens and names this run’s plan and world', bool(tr) and 'Marek' in tr and '12345' in tr, tr and tr[:160])
        dump[f'{L}/trace'] = __import__('re').sub(r'\d+(\.\d+)? ?(s|ms|秒)\b|\d{1,2}:\d{2}(:\d{2})?', '#', tr or '')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
        ck(f'[{L}] no JavaScript errors', not errs, errs); cx.close()
    br.close()
(OUT / 'board_parts.json').write_text(json.dumps(dump, ensure_ascii=False, indent=1, sort_keys=True))
print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
