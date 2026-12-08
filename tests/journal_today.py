"""The Journal's "Today's Work" tab on Days 24–25 (instruction 2026-11-30: it used to open Day 23's page).

ONE VOYAGE, PLAYED: on Day 23 the tab is Day 23's own (no Campaign page exists yet). After the handoff the tab shows
the CURRENT day of the Campaign State, for reading only:
  Day 24 before the dispatch (the work on offer, nobody on it); after the dispatch (the confirmed assignment, in
  progress; no control, no second dispatch, the ledger untouched); after the settlement (the results actually filed);
  Day 25 before and after its day (Day 25's tasks, not Day 24's or Day 23's); in Chinese as well.
  The Records tab keeps the chronological records of all days (newest day first, Day 23 still there).
Screenshots: tests/.out/journal_today/. Not covered: the inner route (scenic preview only), phones, real screens."""
import json, pathlib, shutil, tempfile
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
_p = (HERE / 'photography.py').read_text(encoding='utf-8'); exec(_p[_p.index('_s3 = '):_p.index('\nwith sync_playwright() as p:')])
R = []
SHOTS = OUT / 'journal_today'; SHOTS.mkdir(parents=True, exist_ok=True)
WORK = """(() => { const s = document.getElementById('cb-journal'), tab = s.querySelector('[data-jtab="work"]'); if (!tab.classList.contains('is-on')) tab.click();
  const p = s.querySelector('.jb-paper'), ph = p.querySelector('[data-jw-phase]');
  return { on: s.querySelector('.jb-tab.is-on').dataset.jtab, title: (p.querySelector('h1') || {}).innerText, phase: ph ? ph.dataset.jwPhase : null, day: ph ? ph.dataset.jwDay : null, sub: ph ? ph.innerText.trim() : null,
    tasks: [...p.querySelectorAll('[data-jw-task]')].map(n => [n.dataset.jwTask, n.innerText.replace(/\\s+/g, ' ').trim()]), crew: [...p.querySelectorAll('[data-jw-crew]')].map(n => [n.dataset.jwCrew, n.innerText.replace(/\\s+/g, ' ').trim()]),
    noon: (p.querySelector('[data-jw-noon]') || { dataset: {} }).dataset.jwNoon || null, controls: p.querySelectorAll('button, input, select, [data-crew], .cb-slot, [data-act]').length, d23page: !!p.querySelector('.cb-crewbar'), text: p.innerText.replace(/\\s+/g, ' ').trim() }; })()"""
def work(pg): pg.evaluate("VoyageDays.openJournal('hud')"); pg.wait_for_timeout(450); o = pg.evaluate(WORK); pg.wait_for_timeout(300); return o
def records(pg): pg.click('#cb-journal [data-jtab="records"]'); pg.wait_for_timeout(400); return pg.evaluate("({ groups: [...document.querySelectorAll('#cb-journal .jr-day')].map(n => n.innerText.trim()), rows: [...document.querySelectorAll('#cb-journal .jr-row')].map(b => b.dataset.jrec) })")
def jclose(pg): pg.keyboard.press('Escape'); pg.wait_for_function("document.getElementById('cb-journal').hidden", timeout=8000); pg.wait_for_timeout(300)
LED = f"{K}.active().ledger.map(e => e.id)"
T = lambda o: [x[0] for x in o['tasks']]
def row(o, task): return next((x[1] for x in o['tasks'] if x[0] == task), '')
def who(o, crew): return next((x[1] for x in o['crew'] if x[0] == crew), '')

with sync_playwright() as p:
    prof = tempfile.mkdtemp(prefix='northlight-jt-')
    cx = p.chromium.launch_persistent_context(prof, viewport={'width': 1440, 'height': 900}, reduced_motion='reduce'); cx.add_init_script(FAULT)
    put(cx, {}, {'voyage.d23.world': json.dumps({'mode': 'fixed', 'seed': '12345', 'hold2': 'LATENT_SLACK'})})
    pg = page(cx); prologue_to_day23(pg)
    ck('1 Day 23: there is no Campaign page before the handoff (the tab stays Day 23’s own, as before)', pg.evaluate("VoyageJournalExt.work()") is None)
    day23(pg, 'C', False, 'OUTER_PELAGIC'); saved_cp(pg, 'd24_outer_open'); at_rest(pg, 'outer_d24_walk_bridge'); led0 = pg.evaluate(LED)
    snap0 = pg.evaluate(f"JSON.stringify({K}.active())"); a = work(pg); shot(pg, '01_d24_before_dispatch'); r0 = records(pg); jclose(pg); same0 = pg.evaluate(f"JSON.stringify({K}.active())") == snap0
    ck('2 Day 24, before the dispatch: the tab is "Today’s Work · Day 24", not Day 23’s page. It lists the work on offer today, nobody on it, and says the plan is made at the chart table',
       a['on'] == 'work' and a['title'] == 'Today’s Work · Day 24' and a['phase'] == 'pre' and a['day'] == '24' and not a['d23page'] and T(a) == ['HOLD2', 'SEA_CHEST', 'O24-ETA', 'D24-SWELL'] and all('not planned yet' in x[1] for x in a['tasks']) and 'chart table' in a['sub'] and 'Weather' not in a['text'], a)
    ck('2 it is for reading only: no button, slot or crew card in the page; the board did not open; nothing was dispatched (ledger unchanged)', a['controls'] == 0 and pg.evaluate(DB) is None and led0 == ['handoff:24', 'd24:briefing:0745'] and pg.evaluate(LED) == led0 and same0 and pg.evaluate(SCENE) == 'outer_d24_walk_bridge', (a['controls'], pg.evaluate(DB), led0, same0))
    ck('2 the Records tab: Day 24 has filed one record so far, Jonas’s night watch report from the 07:45 handover [final review R3]; Day 23’s records are all there below it', r0['groups'][0].startswith('Day 24') and r0['groups'][1].startswith('Day 23') and [x for x in r0['rows'] if x.startswith('c24') or x.startswith('EV_D24')] == ['EV_D24_JONAS_D24'] and len(r0['rows']) > 4, (r0['groups'], r0['rows'][:3]))
    pg.click('.hs[data-id="outer_board_d24"]'); board(pg); assign(pg, 'MAREK', 'HOLD2'); assign(pg, 'CLAIRE', 'O24-ETA'); pg.click('#db [data-act="confirm"]'); pg.wait_for_function(f"{K}.active().ledger.some(e => e.id === 'd24:dispatch:morning')", timeout=20000)
    pg.wait_for_function("document.getElementById('db').hidden", timeout=20000)
    # the day goes on by itself to the 10:30 scene and then waits for the player at a spoken line: from here nothing but the player (or the Journal, if it could) changes the state
    go(pg, lambda: pg.evaluate(f"{K}.active().ledger.some(e => e.id === 'd24:watch:1030')")); go(pg, lambda: st(pg)['dlg']); pg.wait_for_timeout(700); at = pg.evaluate(SCENE)
    led1 = pg.evaluate(LED); snap1 = pg.evaluate(f"JSON.stringify({K}.active())")
    b = work(pg); shot(pg, '02_d24_after_dispatch'); rb = records(pg); led_open = pg.evaluate(LED); same_open = pg.evaluate(f"JSON.stringify({K}.active())") == snap1
    again = pg.evaluate(f"(() => {{ const before = JSON.stringify({K}.active()), r = {K}.commitDispatch('morning', {{ assignments: [{{ crew: 'SAM', task: 'HOLD2' }}] }}); return [r.status, r.reason, JSON.stringify({K}.active()) === before]; }})()"); jclose(pg); led2 = pg.evaluate(LED)
    ck('3 Day 24, after the dispatch: the confirmed assignment is shown (Marek on Hold 2, in progress; the others in Reserve); the tasks nobody took say so',
       b['phase'] == 'sent' and b['day'] == '24' and 'Marek' in row(b, 'HOLD2') and 'in progress' in row(b, 'HOLD2') and 'not assigned today' in row(b, 'SEA_CHEST') and 'Hold 2' in who(b, 'MAREK') and 'Reserve' in who(b, 'SAM') and 'Dispatched at 09:00' in b['sub'], b)
    ck('3 after the dispatch the Journal does not reopen the board or offer a second dispatch: no control in the page, the board stays closed, the ledger is the same, and a second dispatch is ALREADY_APPLIED',
       b['controls'] == 0 and pg.evaluate(DB) is None and again == ['no_change', 'ALREADY_APPLIED', True], (b['controls'], pg.evaluate(DB), again))
    ck('3 the ledger is preserved, checked on its own: it is exactly [handoff:24, d24:briefing:0745 (the morning report, final review), d24:dispatch:morning, d24:watch:1030] before the Journal is opened, while the page is open, and after it is closed (one dispatch entry, nothing added, nothing removed, same order); the whole Campaign State is byte-identical while the page is open',
       led1 == ['handoff:24', 'd24:briefing:0745', 'd24:dispatch:morning', 'd24:watch:1030'] and led_open == led1 and led2 == led1 and led1.count('d24:dispatch:morning') == 1 and same_open, (led1, led_open, led2, same_open, at))
    ck('3 Records after the dispatch: Day 24 comes first with its confirmed dispatch, Day 23 follows', rb['groups'][0].startswith('Day 24') and rb['groups'][1].startswith('Day 23') and 'c24:dispatch' in rb['rows'], rb['groups'])
    scene(pg, 'outer_d24_results'); board(pg, 'report_end'); pg.click('#db [data-act="go"]'); at_rest(pg, 'outer_d24_dusk'); res = camp(pg)['daylog']['24']['results']
    led3 = pg.evaluate(LED); snap3 = pg.evaluate(f"JSON.stringify({K}.active())"); c = work(pg); shot(pg, '03_d24_after_settlement'); jclose(pg)
    ck('4 the ledger and the whole Campaign State are the same before and after reading the settled day in the Journal; the day has one dispatch and one settlement', pg.evaluate(LED) == led3 and pg.evaluate(f"JSON.stringify({K}.active())") == snap3 and led3.count('d24:dispatch:morning') == 1 and led3.count('d24:settle:afternoon') == 1, led3)
    ck('4 Day 24, after the settlement: the page shows the results actually filed for each task worked (outcome and time from the day log), nothing else',
       c['phase'] == 'done' and len(res) >= 1 and all((('completed' if r['outcome'] == 'RESOLVED' else 'still open' if r['outcome'] == 'OPEN' else 'done') in row(c, r['task'])) and r['time'] in row(c, r['task']) for r in res) and 'in progress' not in row(c, 'HOLD2') and c['controls'] == 0, (c, res))
    # ── a work report's illustration (11-30): the passage review, on its own finished result and nowhere else ──
    FACE = """id => { const b = document.querySelector('#cb-journal [data-jrec="' + id + '"]'); b.click(); const d = document.querySelector('#cb-journal .jr-detail'), f = d.querySelector('.jr-face image');
      return { kind: d.querySelector('.jr-kind').innerText, face: f ? f.getAttribute('href') : null, text: d.innerText.replace(/\\s+/g, ' ').trim() }; }"""
    pg.evaluate("VoyageDays.openJournal('hud')"); pg.wait_for_timeout(500); rr = records(pg); eta_id = next(x for x in rr['rows'] if x.startswith('c24:res:O24-ETA')); h2_id = next(x for x in rr['rows'] if x.startswith('c24:res:HOLD2'))
    f_eta = pg.evaluate(FACE, eta_id); shot(pg, '03b_report_illustration'); f_h2 = pg.evaluate(FACE, h2_id); f_dis = pg.evaluate(FACE, 'c24:dispatch')
    pg.click('#cb-journal [data-jview="cards"]'); pg.wait_for_timeout(400); grid = pg.evaluate("[...document.querySelectorAll('#cb-journal .jr-card')].map(b => b.dataset.jrec)"); pg.click('#cb-journal [data-jview="list"]'); pg.wait_for_timeout(300)
    n_cards = pg.evaluate("VoyageCards.snapshot().length"); pg.evaluate(FACE, eta_id); pg.click('#cb-journal .jr-face'); pg.wait_for_timeout(400); z = pg.evaluate("({ open: VoyageCards.zoomOpen, src: (document.querySelector('#card-zoom img') || {}).getAttribute ? document.querySelector('#card-zoom img').getAttribute('src') : null })"); pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    zev = [e for e in pg.evaluate("Voyage.log.events.filter(e => e.type === 'card_zoom_open').map(e => ({ card_id: e.card_id, artwork: e.artwork, via: e.via }))")]
    if pg.evaluate("VoyageCards.zoomOpen"): pg.evaluate("VoyageCards.unzoom()")
    jclose(pg); eta_res = next(r for r in res if r['task'] == 'O24-ETA')
    ck('4a ILLUSTRATION: the finished passage review ("Passage reviewed · Arrival window unavailable", outcome DONE, done by Claire) shows the supplied picture beside its text, as a Work report; the Hold 2 result and the dispatch decision, which have no picture, stay text only',
       eta_res['outcome'] == 'DONE' and f_eta['face'] == 'assets/images/route-outer/passage_review.webp' and 'Arrival window unavailable' in f_eta['text'] and 'Claire' in f_eta['text'] and f_h2['face'] is None and f_dis['face'] is None and f_eta['kind'] == f_h2['kind'] and f_eta['kind'] != 'EVIDENCE', (f_eta, f_h2['face'], f_dis['face']))
    ck('4a the report is not an evidence card: it is not in the Evidence cards view, the card collection did not grow, enlarging it logs the record’s own id with the artwork name, and nothing in the Campaign State changed',
       eta_id not in grid and all(not g.startswith('c2') for g in grid) and pg.evaluate("VoyageCards.snapshot().length") == n_cards and z['open'] and z['src'] == 'assets/images/route-outer/passage_review.webp' and zev[-1] == {'card_id': eta_id, 'artwork': 'outer_passage_review', 'via': 'journal'} and pg.evaluate(f"JSON.stringify({K}.active())") == snap3, (grid, z, zev[-1:]))
    bind = pg.evaluate("""(() => { const R = { test_a: { report: { task: 'SEA_CHEST', outcome: 'OPEN', stages: ['CLEAN_FILTER'], performers: ['MAREK'] } } }, keep = window.VOYAGE_ROUTE_CARD_ART; window.VOYAGE_ROUTE_CARD_ART = R;
      const rows = () => VoyageJournalExt.records().filter(r => /:res:/.test(r.id)).map(r => [r.id.split(':')[2], r.ext.face]); const none = rows(); window.VOYAGE_ROUTE_CARD_ART = keep; return { none, back: rows() }; })()""")
    ck('4a a picture is bound by what the result IS: a binding for "sea-chest, still open, filter stage, by Marek" matches no result of this day (TEST ONLY binding, removed again); the real binding matches the finished passage review only',
       all(x[1] is None for x in bind['none']) and sorted(x for x in bind['back'] if x[1]) == [['O24-ETA', 'outer_passage_review']], bind)
    pg.click('.hs-back'); scene(pg, 'outer_d25_morning'); saved_cp(pg, 'outer_d25_open'); at_rest(pg, 'outer_d25_walk_bridge')
    d = work(pg); shot(pg, '04_d25_before_dispatch'); r1 = records(pg); jclose(pg); view = pg.evaluate(f"VoyageTasks.planningView({K}.active()).work.map(w => w.task_id)")
    ck('5 Day 25, before the dispatch: "Today’s Work · Day 25" lists Day 25’s work (what the board offers today), nobody on it; yesterday’s assignment and results are not shown as today’s',
       d['title'] == 'Today’s Work · Day 25' and d['phase'] == 'pre' and d['day'] == '25' and T(d) == view and 'O25-RECV' in T(d) and 'D24-SWELL' not in T(d) and all('not planned yet' in x[1] for x in d['tasks']) and 'Marek' not in ' '.join(x[1] for x in d['tasks']) and d['controls'] == 0, (d, view))
    ck('5 Records on the Day 25 morning: Day 24 with its dispatch and results, then Day 23 (Day 25 has filed nothing yet)', [g[:6] for g in r1['groups']][:2] == ['Day 24', 'Day 23'] and len([x for x in r1['rows'] if x.startswith('c24:')]) >= 2, r1['groups'])
    pg.click('.hs[data-id="outer_board_d25"]'); board(pg); pg.click('#db [data-act="confirm"]'); scene(pg, 'outer_d25_results'); board(pg, 'report_end'); pg.click('#db [data-act="go"]'); at_rest(pg, 'outer_d25_evening_bridge')
    res25 = camp(pg)['daylog']['25']; e = work(pg); shot(pg, '05_d25_after_settlement'); jclose(pg)
    ck('6 Day 25, after its day: the mandatory assignment that was confirmed and the results filed on Day 25', e['phase'] == 'done' and e['day'] == '25' and all(r['task'] in T(e) and r['time'] in row(e, r['task']) for r in res25['results']) and len(res25['results']) >= 1 and all(crewn in row(e, x['task']) for x in res25['dispatch']['assignments'] for crewn in [x['crew'].title()]) and e['controls'] == 0, (e, res25['dispatch']))
    pg.evaluate("location.hash = '#zh'"); pg.wait_for_timeout(900); z = work(pg); shot(pg, '06_d25_zh'); jclose(pg)
    ck('6 in Chinese the same page: "今天的工作 · 第 25 天", the same tasks, no English label left in the fixed texts', z['title'] == '今天的工作 · 第 25 天' and T(z) == T(e) and z['phase'] == 'done' and '已派工' in z['sub'] and 'Dispatched' not in z['text'] and 'Crew today' not in z['text'], z)
    ck('no page error', not pg.errs, pg.errs)
    cx.close(); shutil.rmtree(prof, ignore_errors=True)
print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
