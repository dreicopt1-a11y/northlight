import json, pathlib
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
exec(open(HERE / '_helpers.py').read())
R = []
A = "JSON.stringify({ want: VoyageAudio.want(), track: VoyageAudio.track, lv: VoyageAudio.levels(), dec: VoyageAudio.decoded.length, state: Voyage.audio() ? Voyage.audio().ctx.state : null })"
def a(pg): return json.loads(pg.evaluate(A))
# which looping beds the mixer wants on (any level above zero); levels are lowered while a line is spoken, so only on / off is compared
on = lambda s: {k for k, v in s['want'].items() if v > 0}
with sync_playwright() as p:
    br = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required']); pg = br.new_page(viewport={'width': 1440, 'height': 900}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'ERR_' not in m.text else None)
    pg.goto((__import__('os').environ.get('NORTHLIGHT_URL') or 'http://127.0.0.1:8765/index.html') + '#en'); pg.wait_for_timeout(500); pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); pg.click('#start button'); pg.wait_for_timeout(5000)
    s = a(pg); nrec = pg.evaluate("Object.keys(window.VOYAGE_AUDIO_FILES).length"); ck(f'all {nrec} recordings listed in recordings.js decode in the browser', s['dec'] == nrec and nrec >= 44, s); ck('audio context running after Start', s['state'] == 'running', s)
    ck('Day 22 wheelhouse: wheelhouse ambience + main theme (both lowered under the spoken lines)', on(s) == {'amb_wheelhouse', 'bgm_main'} and s['track'] == 'bgm_main' and s['lv']['amb_wheelhouse'] > 0.2 and s['lv']['bgm_main'] > 0.05, s)
    pg.click('#scene-motion [data-id="logbook"]'); pg.wait_for_timeout(1500)
    ck('logbook page turn uses the recording', pg.evaluate("Voyage.log.events.filter(e => e.type === 'sfx' && e.name === 'page').slice(-1)[0].file") is True)
    until(pg, lambda s: s['scene'] == 'd22_logbook' and not s['busy'] and s['hs'] and not s['dlg']); pg.click('#scene-motion [data-id="humidity_strip"]'); pg.wait_for_timeout(500)
    seen_duck = False
    for _ in range(600):
        s0 = st(pg)
        if s0['board']: break
        if s0['dlg']:
            x = a(pg)
            if x['want']['bgm_main'] == 0.4: seen_duck = True
            pg.evaluate("document.activeElement && document.activeElement.blur()"); pg.keyboard.press('Space')
        elif s0['sheet']: pg.query_selector(f"#{s0['sheet'][0]} .cb-btn.primary, #{s0['sheet'][0]} [data-close]").click(); pg.wait_for_timeout(300)
        pg.wait_for_timeout(70)
    pg.wait_for_timeout(1500); s = a(pg)
    ck('Day 11 hold: hold ambience on, wheelhouse ambience off, board music on', s['want']['amb_hold'] == 0.5 and s['want']['amb_wheelhouse'] == 0 and s['track'] == 'bgm_main', s)
    n0 = pg.evaluate("Voyage.log.events.length")
    pg.click('.cb-crew[data-crew="MAREK"]'); pg.click('.cb-slot[data-task="PROTECT_CARGO"][data-slot="1"]'); pg.wait_for_timeout(300); pg.click('#cb [data-act="run"]'); pg.wait_for_timeout(400)
    extra = set(pg.evaluate(f"Voyage.log.events.slice({n0}).map(e => e.type)")) - {'tutorial_assign', 'tutorial_attempt', 'tutorial_run_turn', 'tutorial_chart_close', 'music', 'sfx', 'flag', 'set', 'art_state', 'scene_state', 'tutorial_assignment_attempt', 'tutorial_assignment_attempted', 'tutorial_chart_close', 'tutorial_crew_selected'}
    extra = {x for x in extra if not x.startswith('tutorial_')}   # the practice board's own events
    ck('card placement and Start Work add no event types of their own besides music and sfx', not extra, sorted(extra))
    pg.wait_for_selector('#cb-debrief:not([hidden])', timeout=30000); pg.wait_for_timeout(600); pg.click('#cb-debrief [data-db-go]'); pg.wait_for_timeout(300)   # the Work Debrief covers the top bar while it is up
    pg.click('#btn-sound'); pg.wait_for_timeout(600)
    ck('Sound off silences the master output (music, ambience and effects all route through it)', pg.evaluate("Voyage.settings.sound === false && Voyage.audio().out.gain.value < 0.05"), pg.evaluate("Voyage.audio().out.gain.value"))
    pg.click('#btn-sound'); pg.wait_for_timeout(600); ck('Sound on restores it', pg.evaluate("Voyage.audio().out.gain.value > 0.9"))
    ck('no errors (prologue)', not errs, errs); pg.close()
    # Day 23: decision music on the 14:10 board and the route board; none on the end card or Day 24
    pg = br.new_page(viewport={'width': 1440, 'height': 900}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.add_init_script("try { localStorage.setItem('voyage.d23.world', JSON.stringify({ mode: 'fixed', seed: '12345', hold2: 'LATENT_SLACK' })); } catch (e) {}")
    pg.goto((__import__('os').environ.get('NORTHLIGHT_URL') or 'http://127.0.0.1:8765/index.html') + '?start=d23_brief#en'); pg.wait_for_timeout(400); pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); pg.click('#start button')
    until(pg, lambda s: s['scene'] == 'd23_bridge' and not s['busy'] and s['hs'] and not s['dlg'])
    pg.click('#scene-motion [data-id="door_deck"]'); pg.wait_for_timeout(3000); s = a(pg); ck('Foredeck: deck bed and ocean waves only, no music, no interior ambience', s['track'] is None and on(s) == {'amb_foredeck', 'amb_ocean_waves'} and s['lv']['amb_foredeck'] > 0.3 and s['lv']['amb_ocean_waves'] > 0.3 and s['lv']['amb_wheelhouse'] < 0.1, s)
    pg.click('#scene-motion [data-id="hold2_below"]'); pg.wait_for_timeout(2500); s = a(pg); ck('Hold 2: hold bed only, foredeck bed faded out', s['want']['amb_hold'] == 1 and sum(s['want'].values()) == 1 and s['lv']['amb_hold'] > 0.1 and s['lv']['amb_foredeck'] < 0.15, s)
    pg.click('#scene-motion [data-id="h2_ladder"]'); pg.wait_for_timeout(2200); pg.click('#scene-motion .hs-btn, #scene-motion .hs-back'); pg.wait_for_timeout(1500)
    until(pg, lambda s: s['scene'] == 'd23_bridge' and not s['busy'] and s['hs'])
    pg.click('#scene-motion [data-id="stairs_mess"]'); pg.wait_for_timeout(3000); s = a(pg); ck('Mess: mess bed only', s['want']['amb_mess'] == 1 and sum(s['want'].values()) == 1 and s['lv']['amb_mess'] > 1, s)
    pg.click('#scene-motion [data-id="mess_door_wheelhouse"]'); pg.wait_for_timeout(1500); until(pg, lambda s: s['scene'] == 'd23_bridge' and not s['busy'] and s['hs'])
    pg.wait_for_timeout(2500); s = a(pg); ck('back in the wheelhouse: wheelhouse bed + main theme, mess bed faded out', s['want']['amb_wheelhouse'] == 1 and s['track'] == 'bgm_main' and s['lv']['amb_mess'] < 0.3, s)
    pg.click('#scene-motion [data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500)
    for c, tk in PLANS['A']:
        pg.click(f'.cb-crew[data-crew="{c}"]'); pg.wait_for_timeout(60); pg.click(f'.cb-slot[data-task="{tk}"].can-drop:not(.is-filled) >> nth=0'); pg.wait_for_timeout(60)
    pg.click('[data-act="run"]'); pg.wait_for_timeout(200); pg.click('#cb-confirm [data-go]'); pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'report_mid'); pg.wait_for_timeout(500); pg.click('[data-act="continue"]'); until(pg, lambda s: s['board'] == 'revise'); pg.wait_for_timeout(1200)
    s = a(pg); ck('14:10 decision: decision theme', s['track'] == 'bgm_decision' and s['want']['bgm_main'] == 0, s)
    pg.click('[data-act="keep"]'); until(pg, lambda s: s['board'] == 'report_end'); pg.wait_for_timeout(500); pg.click('#cb [data-act="continue"]'); until(pg, lambda s: s['board'] == 'route', 1500); pg.wait_for_timeout(1200)
    s = a(pg); ck('18:00 route board: decision theme', s['track'] == 'bgm_decision', s)
    pg.click('button[data-route="OUTER_PELAGIC"]'); pg.click('[data-act="route_commit"]'); pg.wait_for_timeout(300); pg.click('#cb-confirm [data-go]')
    for _ in range(400):
        s0 = st(pg)
        if 'cb-recap' in s0['sheet']: break
        if s0['dlg']: pg.keyboard.press('Space')
        pg.wait_for_timeout(80)
    pg.wait_for_timeout(1500); s = a(pg); ck('end card: music and ambience fade out', s['track'] is None and sum(s['want'].values()) == 0, s)
    pg.click('#cb-recap [data-d24]')
    for _ in range(200):
        if pg.query_selector('#linger'): break
        pg.wait_for_timeout(100)
    pg.wait_for_timeout(2500); s = a(pg); ck('Day 24 Outer Pelagic: deck bed and ocean waves, no music', s['track'] is None and on(s) == {'amb_foredeck', 'amb_ocean_waves'}, s)
    ck('no errors (Day 23 → Day 24)', not errs, errs)
print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
