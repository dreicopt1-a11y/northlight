"""Stage 5 · focused desktop acceptance of the whole prototype, in a HEADLESS desktop-size browser with the game's REAL
timings (no reduced motion). This is automated evidence; it is not a person at a real screen with speakers.

A · ONE FRESH ORDINARY VOYAGE at the ordinary address (no ?save, no fixed world): Prologue → Day 23 → Outer Pelagic →
    Day 24 → Day 25 → the Captain's log. Recorded on the way: page errors, console errors, failed requests; that the
    ordinary address writes no save (DEFAULT_ON false); scene order; layout at 1440×900, 1920×1080 and 1366×768 (nothing
    wider or taller than the window, the open board / Journal / wall inside it); media playback as the browser reports it;
    load time, long tasks and frame pacing. Numbers are reported in the check details and in tests/.out/stage5_desktop/metrics.json.
B · TWO REAL TABS on one profile with saving asked for (?save=1): the second tab continues the first tab's voyage; the
    first tab is told (a real `storage` event) and stops saving; what document.visibilityState does in this environment
    is recorded as found.
Not covered: real screens, speakers, GPU compositing, a person's reading of timing; phones; the inner route."""
import json, pathlib, shutil, tempfile, time
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
_p = (HERE / 'photography.py').read_text(encoding='utf-8'); exec(_p[_p.index('_s3 = '):_p.index('\nwith sync_playwright() as p:')])
R = []
SHOTS = OUT / 'stage5_desktop'; SHOTS.mkdir(parents=True, exist_ok=True)
METRICS = {}
PROBE = """(() => { const M = window.__m = { long: [], play: { asked: 0, ok: 0, refused: 0 }, progressed: 0, failed: [] };
  try { new PerformanceObserver(l => l.getEntries().forEach(e => M.long.push(Math.round(e.duration)))).observe({ entryTypes: ['longtask'] }); } catch (e) {}
  const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { M.play.asked++; const el = this, r = play.apply(this, arguments);
    if (!el.__seen) { el.__seen = true; el.addEventListener('timeupdate', () => { if (!el.__moved && el.currentTime > 0.05) { el.__moved = true; M.progressed++; } }); el.addEventListener('error', () => M.failed.push(el.currentSrc || el.src)); }
    if (r && r.then) r.then(() => { M.play.ok++; }, () => { M.play.refused++; }); return r; };
  // the game plays through Web Audio: count the buffers it decodes and the sources it starts, and keep the context to read its clock
  M.wa = { decoded: 0, decode_failed: 0, started: 0, state: null, t: 0 };
  try { const AC = window.AudioContext || window.webkitAudioContext, dec = AC.prototype.decodeAudioData; AC.prototype.decodeAudioData = function () { M.ctx = this; const r = dec.apply(this, arguments); if (r && r.then) r.then(() => { M.wa.decoded++; }, () => { M.wa.decode_failed++; }); return r; };
    const st = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function () { M.ctx = this.context; M.wa.started++; return st.apply(this, arguments); };
    window.__wa = () => { if (M.ctx) { M.wa.state = M.ctx.state; M.wa.t = +M.ctx.currentTime.toFixed(2); } return M.wa; }; } catch (e) { window.__wa = () => M.wa; }
  window.__frames = n => new Promise(res => { const t = []; let last = performance.now(); const f = now => { t.push(now - last); last = now; if (t.length >= n) { t.sort((a, b) => a - b); res({ n, median: +t[Math.floor(n / 2)].toFixed(1), p95: +t[Math.floor(n * 0.95)].toFixed(1), max: +t[n - 1].toFixed(1) }); } else requestAnimationFrame(f); }; requestAnimationFrame(f); }); })()"""
FIT = """(() => { const w = innerWidth, h = innerHeight, d = document.documentElement, out = [];
  ['#game', '#stage', '#cb:not([hidden])', '#db:not([hidden])', '#cb-journal:not([hidden])', '#dialogue', '.hud', '#hud'].forEach(q => { const n = document.querySelector(q); if (!n) return; const r = n.getBoundingClientRect(); if (!r.width || !r.height) return;
    if (r.left < -1 || r.top < -1 || r.right > w + 1 || r.bottom > h + 1) out.push([q, Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]); });
  return { w, h, sw: d.scrollWidth, sh: d.scrollHeight, over: d.scrollWidth > w + 1 || d.scrollHeight > h + 1, out }; })()"""
SIZES = [(1440, 900), (1920, 1080), (1366, 768)]
LAY = []
def layout(pg, where):
    """The same screen at the three desktop sizes: nothing wider or taller than the window, the main panels inside it."""
    for w, h in SIZES:
        pg.set_viewport_size({'width': w, 'height': h}); pg.wait_for_timeout(350); f = pg.evaluate(FIT); LAY.append({'where': where, 'size': f'{w}x{h}', 'ok': not f['over'] and not f['out'], 'fit': f})
        if (w, h) != (1440, 900) and where in ('d23_board', 'd24_board', 'journal_d24', 'wall_d24', 'd23_bridge'): pg.screenshot(path=str(SHOTS / f'{where}_{w}x{h}.png'))
    pg.set_viewport_size({'width': 1440, 'height': 900}); pg.wait_for_timeout(250)
def frames(pg, where): METRICS.setdefault('frames', {})[where] = pg.evaluate("window.__frames(120)")
SAVEKEYS = "Object.keys(window.__all()).filter(k => k.startsWith('northlight.save'))"

with sync_playwright() as p:
    # ══ A · the ordinary voyage ══════════════════════════════════════════════════════════════════
    prof = tempfile.mkdtemp(prefix='northlight-s5-')
    cx = p.chromium.launch_persistent_context(prof, viewport={'width': 1440, 'height': 900}); cx.add_init_script(FAULT); cx.add_init_script(PROBE)
    bad_req = []; console_err = []
    pg = cx.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e))); pg.on('console', lambda m: console_err.append(m.text) if m.type == 'error' else None)
    ext_req = []   # requests to other hosts (the web fonts): this environment has no outside network, so they fail here and say nothing about the game
    local = lambda u: u.startswith(URL.rsplit('/', 1)[0])
    pg.on('requestfailed', lambda r: (bad_req if local(r.url) else ext_req).append(['failed', r.url.split('/')[-1][:60]])); pg.on('response', lambda r: (bad_req if local(r.url) else ext_req).append([r.status, r.url.split('/')[-1][:60]]) if r.status >= 400 else None)
    pg.add_init_script(SINK); t0 = time.time(); pg.goto(URL + '#en'); pg.wait_for_load_state('load'); pg.wait_for_timeout(600)
    nav = pg.evaluate("(() => { const n = performance.getEntriesByType('navigation')[0], r = performance.getEntriesByType('resource'); return { dcl_ms: Math.round(n.domContentLoadedEventEnd), load_ms: Math.round(n.loadEventEnd), resources: r.length, bytes: r.reduce((a, x) => a + (x.transferSize || 0), 0), reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, save: VoyageSave.status().enabled, mode: VoyageBoot.mode }; })()")
    METRICS['load'] = nav; shot(pg, 'A00_start_card'); layout(pg, 'start_card')
    ck('A the ordinary address loads with real motion (no reduced-motion setting), saving is off by default and nothing is stored for a save; no page error, no console error, no failed request',
       nav['reduced'] is False and nav['save'] is False and pg.evaluate(SAVEKEYS) == [] and not pg.errs and not console_err and not bad_req, (nav, pg.errs, console_err[:3], bad_req[:5], {'outside_requests_not_reachable_here': len(ext_req)}))
    METRICS['outside_requests_failed_here'] = ext_req
    prologue_to_day23(pg); layout(pg, 'd23_bridge'); frames(pg, 'd23_bridge'); shot(pg, 'A01_d23_bridge')
    world = pg.evaluate("(() => { try { const w = VoyageDays.world ? VoyageDays.world() : null; return w ? { mode: w.mode || w.source || null } : null; } catch (e) { return null; } })()")
    pg.click('.hs[data-id="door_deck"]'); at_rest(pg, 'd23_deck'); frames(pg, 'd23_deck'); layout(pg, 'd23_deck')
    pg.click('.hs[data-id="d23_spot_morning_watch"]'); choice_texts(pg); pick(pg, 'take'); pg.wait_for_timeout(600); back(pg, 'd23_bridge')
    pg.click('.hs[data-id="stairs_mess"]'); at_rest(pg, 'd23_mess'); wd = wall(pg, 'd23_wall'); layout(pg, 'wall_d23'); wall_close(pg); back(pg, 'd23_bridge')
    pg.click('.hs[data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(700); layout(pg, 'd23_board'); frames(pg, 'd23_board'); shot(pg, 'A01b_d23_board')
    for c, tk in PLANS['C']: pg.click(f'.cb-crew[data-crew="{c}"]'); pg.wait_for_timeout(120); pg.click(f'.cb-slot[data-task="{tk}"].can-drop:not(.is-filled) >> nth=0'); pg.wait_for_timeout(120)
    pg.click('[data-act="run"]'); pg.wait_for_timeout(400)
    if st(pg)['sheet']: pg.click('#cb-confirm [data-go]'); pg.wait_for_timeout(300)
    report_mid(pg); layout(pg, 'd23_report_mid'); decide(pg, False); to_route_board(pg); layout(pg, 'd23_route_board'); choose_route(pg, 'OUTER_PELAGIC'); to_end_card(pg); layout(pg, 'd23_end_card'); to_day24(pg); playable = pg.evaluate("VoyageDayFlow.select('playable')"); hidden = pg.evaluate(f"(({K}.active() || {{ world: {{}} }}).world.hidden || {{}})")
    ck('A Day 23 played at real speed with a randomly generated world (plan C, the 14:10 offer declined, Outer Pelagic): one photograph on the foredeck, the Day 23 wall shows it; the handoff happened and Days 24–25 are playable',
       [x[0] for x in wd['prints']] == ['photo_d23_morning_watch'] and playable is True and pg.evaluate(f"{K}.active().voyage.route.id") == 'OUTER_PELAGIC' and photog(pg)['remaining'] == 9, (playable, wd['prints']))
    at_rest(pg, 'outer_d24_walk_bridge'); layout(pg, 'd24_walk_bridge'); frames(pg, 'd24_walk_bridge'); shot(pg, 'A02_d24_walk_bridge')
    hop(pg, 'outer_stairs_mess', 'outer_d24_walk_mess'); frames(pg, 'd24_mess'); w24 = wall(pg, 'outer_wall_d24'); layout(pg, 'wall_d24'); wall_close(pg); back(pg, 'outer_d24_walk_bridge')
    pg.evaluate("VoyageDays.openJournal('hud')"); pg.wait_for_timeout(600); pg.click('#cb-journal [data-jtab="work"]'); pg.wait_for_timeout(400); layout(pg, 'journal_d24'); frames(pg, 'journal_d24'); jt = pg.evaluate("document.querySelector('#cb-journal h1').innerText"); shot(pg, 'A03_journal_d24'); pg.keyboard.press('Escape'); pg.wait_for_function("document.getElementById('cb-journal').hidden", timeout=8000)
    pg.click('.hs[data-id="outer_board_d24"]'); board(pg); layout(pg, 'd24_board'); frames(pg, 'd24_board'); shot(pg, 'A04_d24_board')
    assign(pg, 'MAREK', 'SEA_CHEST'); assign(pg, 'SAM', 'D24-SWELL'); assign(pg, 'CLAIRE', 'O24-ETA'); pg.click('#db [data-act="confirm"]')
    go(pg, lambda: st(pg)['choice'] or pg.evaluate(SCENE) == 'outer_d24_results'); seen_note = None
    while pg.evaluate(SCENE) != 'outer_d24_results':                       # whatever the day asks (Sam's note, the noon decision): the first option each time
        opts = pg.evaluate("[...document.querySelectorAll('.choice')].map(b => b.dataset.option)"); layout(pg, 'choice_' + pg.evaluate(SCENE)) if pg.evaluate(SCENE) == 'outer_d24_noon' else None
        pg.click(f'.choice[data-option="{"reassign" if "reassign" in opts else opts[0]}"]'); pg.wait_for_timeout(500)
        if pg.evaluate("document.querySelector('#db:not([hidden])') && document.getElementById('db').dataset.mode === 'card'"): seen_note = True; pg.click('#db [data-act="go"]'); pg.wait_for_timeout(400)
        go(pg, lambda: st(pg)['choice'] or pg.evaluate(SCENE) == 'outer_d24_results')
    board(pg, 'report_end'); layout(pg, 'd24_results'); shot(pg, 'A05_d24_results'); pg.click('#db [data-act="go"]'); at_rest(pg, 'outer_d24_dusk'); layout(pg, 'd24_dusk'); c24 = camp(pg)
    ck('A Day 24 at real speed: three people dispatched (Marek sea-chest, Sam swell watch, Claire passage), the 10:30 watch ran, the day settled with real results and came to rest at dusk',
       'd24:dispatch:morning' in LEDGER(c24) and 'd24:watch:1030' in LEDGER(c24) and 'd24:settle:afternoon' in LEDGER(c24) and len(c24['daylog']['24']['results']) >= 2 and w24['prints'][0][0] == 'photo_d23_morning_watch' and jt == 'Today’s Work · Day 24', (LEDGER(c24), [(r['task'], r['outcome']) for r in c24['daylog']['24']['results']], (c24['daylog']['24'].get('noon') or {}).get('choice')))
    pg.click('.hs-back'); scene(pg, 'outer_d25_morning'); at_rest(pg, 'outer_d25_walk_bridge'); layout(pg, 'd25_walk_bridge'); lock = pg.evaluate(f"VoyageTasks.lockState({K}.active()).state")
    pg.click('.hs[data-id="outer_board_d25"]'); board(pg); layout(pg, 'd25_board'); shot(pg, 'A06_d25_board'); v = pg.evaluate(f"VoyageTasks.planningView({K}.active()).work.map(w => w.task_id)")
    if 'O25-RECV' in v and pg.query_selector('#db .cb-crew[data-crew="CLAIRE"]'): assign(pg, 'CLAIRE', 'O25-RECV')
    pg.click('#db [data-act="confirm"]'); go(pg, lambda: st(pg)['choice'] or pg.evaluate(SCENE) == 'outer_d25_results')
    while pg.evaluate(SCENE) != 'outer_d25_results':
        opts = pg.evaluate("[...document.querySelectorAll('.choice')].map(b => b.dataset.option)"); layout(pg, 'choice_d25_radio') if pg.evaluate(SCENE) == 'outer_d25_radio' else None
        pg.click(f'.choice[data-option="{opts[0]}"]'); pg.wait_for_timeout(500)
        if pg.evaluate("document.querySelector('#db:not([hidden])') && document.getElementById('db').dataset.mode === 'card'"): pg.click('#db [data-act="go"]'); pg.wait_for_timeout(400)
        go(pg, lambda: st(pg)['choice'] or pg.evaluate(SCENE) == 'outer_d25_results')
    board(pg, 'report_end'); pg.click('#db [data-act="go"]'); at_rest(pg, 'outer_d25_evening_bridge'); c25 = camp(pg); layout(pg, 'd25_evening'); shot(pg, 'A07_d25_evening')
    radio = c25['daylog']['25'].get('radio') or {}
    ck('A Day 25 at real speed: the mandatory assignment state was ' + str(lock) + ', the day was dispatched, the 11:30 radio window was held and recorded, the day settled; Day 25 stays the last playable day; no arrival window is recorded or shown (DEC-02)',
       'd25:dispatch:morning' in LEDGER(c25) and 'd25:radio:1130' in LEDGER(c25) and 'd25:settle:afternoon' in LEDGER(c25) and c25['voyage']['day'] == 25 and pg.evaluate(f"{K}.commitAdvance().ok") is False and 'window' not in json.dumps(radio.get('eta_at_call') or {}).replace('"window": null', ''), (LEDGER(c25), radio.get('outcome'), radio.get('commitments')))
    enters = pg.evaluate("Voyage.log.events.filter(e => e.type === 'scene_enter').map(e => e.scene)"); wa1 = pg.evaluate("window.__wa()"); pg.wait_for_timeout(1200); wa2 = dict(pg.evaluate("window.__wa()")); m = pg.evaluate("(() => { const o = Object.assign({}, window.__m); delete o.ctx; return o; })()")
    METRICS.update({'media': {'play_asked': m['play']['asked'], 'play_ok': m['play']['ok'], 'play_refused': m['play']['refused'], 'elements_that_advanced': m['progressed'], 'media_errors': m['failed'], 'web_audio': wa2, 'web_audio_clock_advanced_s': round(wa2['t'] - wa1['t'], 2)}, 'long_tasks_ms': {'count': len(m['long']), 'max': max(m['long'] or [0]), 'over_200': len([x for x in m['long'] if x > 200])},
                    'heap_mb': pg.evaluate("performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null"), 'scenes': enters, 'play_seconds': round(time.time() - t0), 'world_hidden': hidden, 'layout': LAY})
    ck('A the whole voyage ran without a page error, console error or failed request, the scenes followed in order from the Prologue to the Day 25 evening, and the ordinary address still stored no save',
       not pg.errs and not console_err and not bad_req and enters.index('d23_bridge') < enters.index('d24_outer') < enters.index('outer_d24_dusk') < enters.index('outer_d25_evening_bridge') and pg.evaluate(SAVEKEYS) == [], (pg.errs, console_err[:3], bad_req[:5], len(enters)))
    badlay = [(x['where'], x['size'], x['fit']['out'], x['fit']['sw'], x['fit']['sh']) for x in LAY if not x['ok']]
    ck(f'A layout at 1440×900, 1920×1080 and 1366×768 on {len(set(x["where"] for x in LAY))} screens (start card, scenes, boards, the Journal, the wall, results, choices): the page is never wider or taller than the window and the open panels stay inside it', not badlay, badlay[:6])
    ck('A sound, as the browser reports it (nobody heard it: this machine has no speakers): the audio context is running and its clock advances, recordings were decoded with no decode failure, sources were started (ambience, effects, voice), and no media element failed',
       wa2['state'] == 'running' and wa2['t'] > wa1['t'] and wa2['decoded'] >= 5 and wa2['decode_failed'] == 0 and wa2['started'] >= 5 and m['failed'] == [] and m['play']['refused'] == 0, METRICS['media'])
    fr = METRICS['frames']
    ck('A performance in this headless browser (software rendering): frame pacing sampled on ' + str(len(fr)) + ' screens has a median under 34 ms everywhere; no single long task above 1 s', all(x['median'] < 34 for x in fr.values()) and METRICS['long_tasks_ms']['max'] < 1000, (fr, METRICS['long_tasks_ms'], nav))
    cx.close(); shutil.rmtree(prof, ignore_errors=True)

    # ══ B · two real tabs, saving asked for ═══════════════════════════════════════════════════════════
    prof = tempfile.mkdtemp(prefix='northlight-s5b-'); cx = p.chromium.launch_persistent_context(prof, viewport={'width': 1440, 'height': 900}, reduced_motion='reduce'); cx.add_init_script(FAULT)
    t1 = page(cx); wheelhouse(t1); saved_gen(t1, 1); logbook(t1); saved_gen(t1, 2); s1 = status(t1); vis0 = t1.evaluate("[document.visibilityState, document.hasFocus()]")
    t2 = page(cx); b2 = boot(t2); t2.bring_to_front(); t2.wait_for_timeout(500); vis1 = t1.evaluate("[document.visibilityState, document.hasFocus()]")
    t2.click('.start-card [data-sv="continue"]'); t2.wait_for_function("Voyage.state.started === true", timeout=60000); t2.wait_for_timeout(1500); t2.evaluate("() => { Voyage.state.flags.second_tab = true; }"); rq2 = t2.evaluate("VoyageSave.request('manual')"); t1.wait_for_timeout(800)
    s1b = status(t1); t1.evaluate("() => { Voyage.state.flags.first_tab_later = true; }"); before = prod(t1); rq1 = t1.evaluate("VoyageSave.request('manual')"); after = prod(t1); notice = t1.evaluate("(document.querySelector('.sv-stale, [data-sv-stale], .save-chip, #save-chip') || { innerText: '' }).innerText")
    METRICS['tabs'] = {'visibility_first_tab_alone': vis0, 'visibility_first_tab_after_second_in_front': vis1, 'second_tab_boot': b2['mode'], 'first_tab_after': {'state': s1b['state'], 'stale': s1b['stale'], 'reason': s1b['reason']}, 'first_tab_notice': notice}
    ck('B two real tabs on one profile: the second tab is offered the first tab’s voyage and continues it; when it saves, the first tab hears of it through a real storage event and becomes a stale writer; a save asked for in the first tab is refused and writes nothing (storage byte-identical); the second tab’s save stands',
       s1['generation'] == 2 and b2['mode'] == 'resume' and rq2['ok'] and s1b['stale'] is True and rq1['ok'] is False and after == before and json.loads(after[HEAD])['generation'] == rq2['generation'] and not t1.errs and not t2.errs, (b2['mode'], rq2, s1b['state'], s1b['reason'], rq1))
    ck('B visibility in this environment, recorded as found (not asserted as a real hidden tab): the first tab reports ' + str(vis0) + ' alone and ' + str(vis1) + ' with the second tab in front', isinstance(vis1, list), (vis0, vis1))
    shot(t1, 'B01_first_tab_stale'); cx.close(); shutil.rmtree(prof, ignore_errors=True)
(SHOTS / 'metrics.json').write_text(json.dumps(METRICS, indent=1, ensure_ascii=False))
print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
