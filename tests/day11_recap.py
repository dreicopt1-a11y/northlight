import pathlib
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
exec(open(HERE / '_helpers.py').read())
R = []
ev = lambda pg, t: pg.evaluate("t => Voyage.log.events.filter(e => e.type === t)", t)
def to_history(pg):
    pg.wait_for_function("!!Voyage.ambient.run", timeout=30000); pg.click('#ambient .amb-x')   # the room is closed while the opening lines run
    pg.wait_for_selector('.hs[data-id="logbook"]', timeout=30000); pg.click('.hs[data-id="logbook"]')
    until(pg, lambda s: s['scene'] == 'd22_logbook' and not s['busy'] and s['hs'] and not s['dlg'], 900)
    pg.click('.hs[data-id="humidity_strip"]')
    for _ in range(1500):
        if pg.evaluate("!document.getElementById('cb-history').hidden"): return True
        s = st(pg)
        if s['dlg'] and not s['choice']: pg.keyboard.press('Space')
        pg.wait_for_timeout(80)
    return False
with sync_playwright() as p:
    br = p.chromium.launch()
    for L in ('en', 'zh'):
        pg = br.new_page(viewport={'width': 1440, 'height': 900}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(URL + '#' + L); pg.wait_for_timeout(500); pg.click('#btn-start')
        ck(f'[{L}] the Day 11 recap opens', to_history(pg)); pg.wait_for_timeout(700)
        d = pg.evaluate("""(() => { const c = document.querySelector('#cb-history .cb-sheet-card'), r = c.getBoundingClientRect(), q = s => c.querySelector(s);
          return { when: q('.snap-when').textContent, ways: c.querySelectorAll('.snap-way').length, h2: q('h2').textContent, sub: q('.cb-help').textContent, snaps: c.querySelectorAll('.snap').length, old: c.querySelectorAll('.cb-hist-card, .note-card').length,
            decision: q('.snap-decision').textContent, sum: q('.snap-sum').textContent, note: q('.snap-note').textContent, out: [...c.querySelectorAll('.snap-out li')].map(n => n.textContent.trim()), icons: c.querySelectorAll('.snap-out svg').length,
            map: { role: q('.snap-map').getAttribute('role'), alt: q('.snap-map').getAttribute('aria-label'), w: Math.round(q('.snap-map').getBoundingClientRect().width), labels: [...c.querySelectorAll('.snap-map text')].map(n => n.textContent), clickable: c.querySelectorAll('.snap-map a, .snap-map button, .snap-map [onclick], .snap-map [tabindex]').length,
              on: getComputedStyle(q('.snap-way.is-on')).strokeDasharray, not: getComputedStyle(q('.snap-way.is-not')).strokeDasharray },
            more: { tag: q('.snap-more').tagName, text: q('.snap-more').textContent, exp: q('.snap-more').getAttribute('aria-expanded'), ctl: q('.snap-more').getAttribute('aria-controls') }, detailsHidden: q('#snap-details').hidden,
            height: Math.round(r.height), fits: r.top >= 0 && r.bottom <= innerHeight && c.scrollHeight <= c.clientHeight + 1, go: q('[data-close]').textContent, buttons: c.querySelectorAll('button').length }; })()""")
        en = L == 'en'
        ck(f'[{L}] one Decision Snapshot; the two long panels are not shown', d['snaps'] == 1 and d['old'] == 0, d)
        ck(f'[{L}] heading and supporting text', d['h2'] == ('Day 11 · A Decision Made' if en else '第 11 天 · 已经作出的决定') and d['sub'] == ('From your captain’s log.' if en else '来自你的船长日志。'), [d['h2'], d['sub']])
        ck(f'[{L}] the line above the heading says this is earlier in the voyage', d['when'] == ('Earlier in the voyage' if en else '航程早些时候'), d['when'])
        ck(f'[{L}] decision, one-sentence summary, context note', d['decision'] == ('Diverted to Terskel Cove' if en else '改道 Terskel 海湾') and d['sum'] == ('You stopped to move the clinic crates away from the cold wall and seal the vent before crossing open water.' if en else '你决定停船，把诊所物资箱从冷壁旁挪开，封好通风口，再驶入开阔海面。') and d['note'] == ('No spare clinic supplies were available.' if en else '当时没有备用的诊所物资。'), d)
        ck(f'[{L}] three outcome indicators with icons', d['out'] == (['Delayed ~5 hours', 'Extra fuel used', 'Crates secured at Terskel'] if en else ['延误约 5 小时', '多耗了燃油', '货箱已在 Terskel 固定好']) and d['icons'] == 3, d['out'])
        ck(f'[{L}] route sketch: the chosen route is one solid line, the other dashed; labelled, no cost repeated in it, text alternative, nothing clickable', d['ways'] == 2 and not any('5' in t or 'fuel' in t for t in d['map']['labels']) and d['map']['on'] == 'none' and d['map']['not'] != 'none' and d['map']['role'] == 'img' and len(d['map']['alt']) > 40 and d['map']['clickable'] == 0 and d['map']['w'] >= 200 and ('Terskel Cove' if en else 'Terskel 海湾') in d['map']['labels'], d['map'])
        ck(f'[{L}] details start collapsed behind a real button with expanded state', d['detailsHidden'] and d['more'] == {'tag': 'BUTTON', 'text': 'View the original options' if en else '查看当时的两个方案', 'exp': 'false', 'ctl': 'snap-details'}, d['more'])
        ck(f'[{L}] collapsed view fits a laptop screen without scrolling (1440×900), height {d["height"]} px', d['fits'] and d['height'] < 620, d['height'])
        if en:
            words = len((d['sum'] + ' ' + d['note']).split()); ck(f'primary explanatory text is {words} English words (target 30–40 max)', words <= 40, words)
            pg.set_viewport_size({'width': 1280, 'height': 720}); pg.wait_for_timeout(300)
            f2 = pg.evaluate("(() => { const c = document.querySelector('#cb-history .cb-sheet-card'), r = c.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && c.scrollHeight <= c.clientHeight + 1; })()")
            ck('collapsed view also fits 1280×720 without scrolling', f2); pg.set_viewport_size({'width': 1440, 'height': 900}); pg.wait_for_timeout(300)
        flags0 = pg.evaluate("JSON.stringify([Voyage.state.flags, VoyageCards.snapshot().map(c => [c.id, c.obtained_ms != null])])")
        pg.click('.snap-more'); pg.wait_for_timeout(300)
        x = pg.evaluate("""(() => { const c = document.querySelector('#cb-history .cb-sheet-card'), b = c.querySelector('.snap-more'); return { hidden: c.querySelector('#snap-details').hidden, exp: b.getAttribute('aria-expanded'), text: b.textContent,
          opts: [...c.querySelectorAll('.snap-opt')].map(o => ({ h: o.querySelector('h4').childNodes[0].textContent, tag: o.querySelector('.snap-tag').textContent, p: o.querySelector('p').textContent, chosen: o.classList.contains('is-chosen'), interactive: o.querySelectorAll('button, a, input, [tabindex]').length })),
          open: !document.getElementById('cb-history').hidden, go: !!c.querySelector('[data-close]') && c.querySelector('[data-close]').getBoundingClientRect().height > 0 }; })()""")
        ck(f'[{L}] expand: both original options shown in place, label switches, modal stays open, Continue still there', not x['hidden'] and x['exp'] == 'true' and x['text'] == ('Hide original options' if en else '收起当时的方案') and len(x['opts']) == 2 and x['open'] and x['go'], x)
        ck(f'[{L}] option 2 marked Chosen, option 1 not; neither is interactive', [o['chosen'] for o in x['opts']] == [False, True] and ('Chosen' if en else '已选') in x['opts'][1]['tag'] and all(o['interactive'] == 0 for o in x['opts']) and x['opts'][1]['p'] == ('Move the crates away from the cold wall and seal the vent in sheltered water. Costs about five hours, extra fuel and good sailing weather.' if en else x['opts'][1]['p']), x['opts'])
        pg.click('.snap-opt.is-chosen'); pg.click('.snap-opt:not(.is-chosen)'); pg.click('.snap-map'); pg.wait_for_timeout(200)
        ck(f'[{L}] clicking the options or the sketch changes nothing (history, not a choice)', pg.evaluate("JSON.stringify([Voyage.state.flags, VoyageCards.snapshot().map(c => [c.id, c.obtained_ms != null])])") == flags0 and pg.evaluate("!document.getElementById('cb-history').hidden"))
        pg.click('.snap-more'); pg.wait_for_timeout(200)
        ck(f'[{L}] collapse again', pg.evaluate("document.getElementById('snap-details').hidden") and pg.evaluate("document.querySelector('.snap-more').getAttribute('aria-expanded')") == 'false' and [e['open'] for e in ev(pg, 'history_details')] == [True, False])
        pg.focus('.snap-more'); pg.keyboard.press('Enter'); pg.wait_for_timeout(200); ck(f'[{L}] keyboard: Enter on the control expands it', not pg.evaluate("document.getElementById('snap-details').hidden")); pg.keyboard.press('Enter'); pg.wait_for_timeout(150)
        # records untouched
        rec = pg.evaluate("""(() => { const C = window.VOYAGE_CONTENT.days.prologue, Z = (window.VOYAGE_I18N.zh.days || {}).prologue || {}; return { opt: C.notes ? null : null,
          cards: VoyageCards.snapshot().filter(c => ['EV_P_OPTIONS', 'EV_P_LOG_1130', 'EV_P_CRATE04'].includes(c.id)).map(c => [c.id, c.obtained_ms != null, c.first_viewed_where]) }; })()""")
        ck(f'[{L}] both records (and the humidity card) are filed and marked read from the Journal, as before', sorted(rec['cards']) == [['EV_P_CRATE04', True, None], ['EV_P_LOG_1130', True, 'journal'], ['EV_P_OPTIONS', True, 'journal']] or all(c[1] for c in rec['cards']) and len(rec['cards']) == 3, rec)
        ho = ev(pg, 'history_open'); pg.click('#cb-history [data-close]'); pg.wait_for_timeout(400)
        hc = ev(pg, 'history_close')
        ck(f'[{L}] Continue closes the recap with the same events as before (history_open / history_close, same cards)', len(ho) == 1 and ho[0]['cards'] == ['EV_P_OPTIONS', 'EV_P_LOG_1130'] and len(hc) == 1 and hc[0]['how'] == 'button' and hc[0]['cards'] == ['EV_P_OPTIONS', 'EV_P_LOG_1130'], [ho, hc])
        s = until(pg, lambda s: s['board'] == 'plan', 900)
        ck(f'[{L}] the story carries on to the Day 11 board exactly as before', s['board'] == 'plan' and pg.evaluate("document.querySelector('#cb').classList.contains('is-replay')"))
        # Records & Log still has the full original text
        pg.click('.cb-crew[data-crew="MAREK"]'); pg.wait_for_timeout(150); pg.click('.cb-slot[data-task="PROTECT_CARGO"][data-slot="1"]'); pg.wait_for_timeout(500); pg.click('#cb [data-act=run]')
        until(pg, lambda s: 'cb-debrief' in s['sheet'], 900); pg.wait_for_timeout(700); pg.click('#cb-debrief [data-db-go]')
        until(pg, lambda s: s['scene'] == 'd22_wheelhouse_return' and not s['busy'] and s['hs'] and not s['dlg'] and not s['board'], 900); pg.wait_for_timeout(3500)
        pg.click('#btn-journal'); pg.wait_for_selector('#cb-journal:not([hidden])'); pg.wait_for_timeout(400)
        if not pg.query_selector('#cb-journal [data-jview]'): pg.click('#cb-journal [data-jtab="records"]'); pg.wait_for_timeout(300)
        docs = {}
        for id_ in ('EV_P_OPTIONS', 'EV_P_LOG_1130'):
            pg.click(f'#cb-journal .jr-row[data-jrec="{id_}"]'); pg.wait_for_timeout(300); docs[id_] = pg.evaluate("document.querySelector('#cb-journal .jr-doc').innerText")
        ck(f'[{L}] Records & Log still shows the full original evidence and log entry', (('Stay on course' in docs['EV_P_OPTIONS'] and 'Two days to the next sheltered stop' in docs['EV_P_OPTIONS'] and 'Context' in docs['EV_P_OPTIONS'] and '11:30' in docs['EV_P_LOG_1130'] and 'Altered course for Terskel Cove' in docs['EV_P_LOG_1130']) if en else (len(docs['EV_P_OPTIONS']) > 60 and '11:30' in docs['EV_P_LOG_1130'])), docs)
        ck(f'[{L}] no JavaScript errors', not errs, errs); pg.close()
    br.close()
print(f'\n{sum(R)}/{len(R)} passed')
