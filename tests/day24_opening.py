import json, pathlib
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
exec(open(HERE / '_helpers.py').read())
R = []
VOICE = []
SNAP = """() => JSON.stringify({ flags: Voyage.state.flags, persistent: Voyage.persistent, cards: VoyageCards.snapshot().map(c => [c.id, c.obtained_ms]), morale: [VoyageMorale.value, (VoyageMorale.events || []).length],
  assign: Voyage.log.events.filter(e => /^(assign|unassign|run_turn|revision_decision|route_commit|slice_end|task_|morale)/.test(e.type)).length })"""
def day24(br, route, lang='en', reduced=False, full=True):
    cx = br.new_context(viewport={'width': 1440, 'height': 900}, reduced_motion='reduce' if reduced else 'no-preference'); pg = cx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'ERR_' not in m.text else None)
    pg.add_init_script("try { localStorage.setItem('voyage.d23.world', JSON.stringify({ mode: 'fixed', seed: '12345', hold2: 'LATENT_SLACK' })); } catch (e) {}")
    L = f'[{route[:5]} {lang}{" reduced" if reduced else ""}]'
    pg.goto((__import__('os').environ.get('NORTHLIGHT_URL') or 'http://127.0.0.1:8765/index.html') + '?start=d23_brief#' + lang); pg.wait_for_timeout(400); pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); pg.click('#start button')
    until(pg, lambda s: s['scene'] == 'd23_bridge' and not s['busy'] and s['hs'] and not s['dlg'])
    pg.click('#scene-motion [data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500)
    for c, tk in PLANS['A']:
        pg.click(f'.cb-crew[data-crew="{c}"]'); pg.wait_for_timeout(60); pg.click(f'.cb-slot[data-task="{tk}"].can-drop:not(.is-filled) >> nth=0'); pg.wait_for_timeout(60)
    pg.click('[data-act="run"]'); pg.wait_for_timeout(200); pg.click('#cb-confirm [data-go]'); pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'report_mid'); pg.wait_for_timeout(500); pg.click('[data-act="continue"]'); pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'revise'); pg.wait_for_timeout(500); pg.click('[data-act="keep"]'); pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'report_end'); pg.wait_for_timeout(500); pg.click('#cb [data-act="continue"]'); pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'route', 1500); pg.wait_for_timeout(600)
    other = 'SHERRARD_SOUND' if route == 'OUTER_PELAGIC' else 'OUTER_PELAGIC'
    # select the OTHER route first, then hover it again after choosing the real one: only the committed route may count
    pg.click(f'button[data-route="{other}"]'); pg.wait_for_timeout(200); pg.click(f'button[data-route="{route}"]'); pg.wait_for_timeout(200); pg.hover(f'button[data-route="{other}"]'); pg.wait_for_timeout(200)
    pg.click('[data-act="route_commit"]'); pg.wait_for_timeout(300); pg.click('#cb-confirm [data-go]'); pg.wait_for_timeout(400)
    ck(f'{L} Day 23 route commits normally', pg.evaluate("Voyage.persistent.route_id") == route and len(pg.evaluate("Voyage.log.events.filter(e => /route_commit/.test(e.type))")) >= 1)
    for _ in range(400):
        s = st(pg)
        if 'cb-recap' in s['sheet'] or pg.query_selector('#title [data-d24]'): break
        if s['dlg']: pg.evaluate("document.activeElement && document.activeElement.blur()"); pg.keyboard.press('Space')
        pg.wait_for_timeout(80)
    pg.wait_for_timeout(600); s = st(pg)
    ck(f'{L} Day 23 ends as before: run saved (slice_end), recap opens', len(pg.evaluate("Voyage.log.events.filter(e => e.type === 'slice_end')")) == 1 and 'cb-recap' in s['sheet'], s)
    card = pg.evaluate("document.getElementById('title').innerText")
    ck(f'{L} end card no longer says Day 24 is not part of the prototype', 'not part of this prototype' not in card and '不在本原型' not in card, card)
    ck(f'{L} recap offers the Day 24 opening', bool(pg.query_selector('#cb-recap [data-d24]')))
    pg.click('#cb-recap [data-close]'); pg.wait_for_timeout(300)
    btn = pg.query_selector('#title [data-d24]'); ck(f'{L} end card has "Continue to Day 24 opening"', bool(btn), card)
    before = pg.evaluate(SNAP); btn.click()
    want = 'd24_outer' if route == 'OUTER_PELAGIC' else 'd24_inner'
    for _ in range(200):
        if pg.query_selector('#linger'): break
        pg.wait_for_timeout(100)
    s = st(pg); ck(f'{L} committed route → {want} (not the route selected or hovered earlier)', s['scene'] == want, s)
    ck(f'{L} scenery matches the route', pg.evaluate("!!document.querySelector('#art .mv-land-near')") == (route == 'SHERRARD_SOUND'))
    cap = pg.evaluate("document.querySelector('#linger .linger-cap').textContent")
    ck(f'{L} one short caption, right for the route and language', (('No land' in cap) if route == 'OUTER_PELAGIC' else ('coastline' in cap)) if lang == 'en' else (('看不到陆地' in cap) if route == 'OUTER_PELAGIC' else ('海岸线' in cap)), cap)
    v = pg.evaluate("({ btn: document.querySelectorAll('#linger button').length, title: document.getElementById('title').innerText.replace(/\\s+/g, ' ').trim(), pass: document.getElementById('title').classList.contains('is-pass'), ptr: getComputedStyle(document.getElementById('title')).pointerEvents })")
    ck(f'{L} no button on the view; the morning title is a passing title (scene in view, no input)', v['btn'] == 0 and v['pass'] and v['ptr'] == 'none' and ('MORNING' in v['title'].upper() or '早晨' in v['title']), v)
    anim = pg.evaluate("getComputedStyle(document.querySelector('#art .mv-sea-near')).animationName")
    ck(f'{L} movement: ' + ('none with reduced motion' if reduced else 'slow loops running'), (anim == 'none') if reduced else (anim != 'none'), anim)
    hud = pg.evaluate("document.getElementById('hud').innerText"); pg.screenshot(path=f'shots/d24-{want}-{lang}.png')
    pg.click('#btn-sound'); pg.wait_for_timeout(200); off = pg.evaluate("Voyage.settings.sound"); pg.click('#btn-sound'); pg.wait_for_timeout(200)
    ck(f'{L} sound preference still toggles in the scene', off is False and pg.evaluate("Voyage.settings.sound") is True)
    pg.click('#btn-journal'); pg.wait_for_timeout(400); jr = pg.evaluate("!document.getElementById('cb-journal').hidden"); pg.click('#cb-journal .jb-close') if jr else None; pg.wait_for_timeout(300)
    ck(f'{L} Journal still opens over the view', jr)
    pg.wait_for_function("Voyage.log.events.some(e => e.type === 'linger_end')", timeout=15000); pg.wait_for_timeout(1300)
    le = pg.evaluate("Voyage.log.events.filter(e => e.type === 'linger_end')")
    ck(f'{L} the line stays long enough to read (3–4.5 s), then the view moves on by itself' + (' (same with reduced motion)' if reduced else ''), len(le) == 1 and le[0].get('how') == 'auto' and 3000 <= le[0]['ms'] <= 4700 and not pg.query_selector('#linger'), le)
    end = pg.evaluate("document.getElementById('title').innerText")
    tc = pg.evaluate("({ gentle: document.getElementById('title').classList.contains('is-gentle'), sea: !!document.querySelector('#art .mv-sea-near'), scene: Voyage.state.scene })")
    # [Phase 4.2] Outer Pelagic's Day 24 is played: the opening leads into the day (tests/day24_loop.py). [inner V1.4] So does
    # Sherrard Sound's (tests/inner_route_play.py). The preview end card is left only for a voyage that cannot be played.
    OUTER = True; dawn = 'outer_d24_dawn' if route == 'OUTER_PELAGIC' else 'inner_d24_dawn'
    if OUTER:
        ck(f'{L} [4.2] {route}: no end card; after the line the day begins in the wheelhouse at 06:15 with its first narration', tc['scene'] == dawn and not tc['gentle'] and st(pg)['dlg'] and pg.evaluate("Voyage.state.ended") is False, (tc, st(pg)))
        pg.wait_for_timeout(1500)
        n_end = pg.evaluate("[Voyage.log.events.filter(e => e.type === 'linger_end').length, Voyage.log.events.filter(e => e.type === 'title_shown' && e.text === 'DAY 24').length, Voyage.log.events.filter(e => e.type === 'chapter_begin').length]")
        ck(f'{L} [4.2] the sea line was shown once, no "DAY 24" end card exists, and play was taken up once after the Day 23 end card', n_end == [1, 0, 1], n_end)
    else:
        ck(f'{L} the end card fades in gently with the Day 24 sea still behind it', tc['gentle'] and tc['sea'] and tc['scene'] == want, tc)
        pg.wait_for_timeout(4500)
        n_end = pg.evaluate("[Voyage.log.events.filter(e => e.type === 'linger_end').length, Voyage.log.events.filter(e => e.type === 'title_shown' && e.text === 'DAY 24').length, !document.getElementById('title').hidden]")
        ck(f'{L} the end card comes once and stays', n_end == [1, 1, True], n_end)
        ck(f'{L} honest end card', ('End of playtest preview'.upper() in end.upper() and 'not part of this build' in end) if lang == 'en' else ('试玩预览到此结束' in end), end)
    after = pg.evaluate(SNAP); ck(f'{L} opening changed no flag, card, morale, quota, assignment or outcome', before == after, (before[:300], after[:300]))
    evs = pg.evaluate("[...new Set(Voyage.log.events.slice(Voyage.log.events.findIndex(e => e.type === 'day24_opening_start')).map(e => e.type))]")
    ck(f'{L} only presentation events after the opening starts (no Day 24 task, check-in, report or state)', all(e in ('day24_opening_start', 'title_shown', 'title_skipped', 'scene_exit', 'scene_enter', 'linger_shown', 'linger_end', 'sound', 'sound_toggle', 'setting', 'journal_open', 'journal_close', 'dialogue_end', 'ambient_stopped', 'hud_pop', 'audio', 'checkpoint_reached', 'chapter_begin', 'music', 'dialogue_start', 'line_shown', 'guide_shown', 'hotspot_available') or e.startswith('journal') or e.startswith('sound') or e.startswith('setting') or e.startswith('record_') or e.startswith('session_') for e in evs), evs)
    ck(f'{L} no JavaScript errors, no deadlock', not errs and (st(pg)['dlg'] if OUTER else not st(pg)['busy']), errs)
    VOICE.append(pg.evaluate("Voyage.log.events.filter(e => e.type === 'voice_play').map(e => e.key)"))
    cx.close()
with sync_playwright() as p:
    br = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    day24(br, 'OUTER_PELAGIC', 'en'); day24(br, 'SHERRARD_SOUND', 'en'); day24(br, 'SHERRARD_SOUND', 'zh'); day24(br, 'OUTER_PELAGIC', 'zh', reduced=True)
ck('voice: briefing, task replies, 14:00 finding, route lines, in order (Marek’s phone line plays its old take until the new one is recorded, 11-20)', all(v == ['NL-CLAIRE-005', 'NL-CLAIRE-006', 'NL-SAM-007', 'NL-MAREK-004', 'NL-SAM-029', 'NL-MAREK-021', 'NL-CLAIRE-025', 'NL-SAM-013', 'NL-MAREK-013', 'NL-CLAIRE-021', 'NL-CLAIRE-022', 'NL-MAREK-017'] for v in VOICE), VOICE)
print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
