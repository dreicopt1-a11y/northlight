import json, pathlib
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
exec(open(HERE / '_helpers.py').read())
R = []
VK = "Voyage.log.events.filter(e => e.type === 'voice_play').map(e => e.key)"
with sync_playwright() as p:
    br = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required']); pg = br.new_page(viewport={'width': 1440, 'height': 900}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'ERR_' not in m.text else None)
    pg.goto((__import__('os').environ.get('NORTHLIGHT_URL') or 'http://127.0.0.1:8765/index.html') + '#en'); pg.wait_for_timeout(500)
    pg.click('#start button'); pg.wait_for_timeout(2500); ck('every recording listed in recordings.js decoded', pg.evaluate("VoyageAudio.decoded.length === Object.keys(window.VOYAGE_AUDIO_FILES).length"), pg.evaluate("VoyageAudio.decoded.length"))
    t0 = pg.evaluate("Voyage.log.now()")
    for _ in range(400):
        if len(pg.evaluate("Voyage.log.events.filter(e => e.type === 'dialogue_end' && e.dialogue === 'opening')")): break
        pg.wait_for_timeout(100)
    keys = pg.evaluate(VK); ck('Day 22 opening: five voiced lines in order', keys == ['NL-SAM-001', 'NL-SAM-002', 'NL-MAREK-001', 'NL-CLAIRE-001', 'NL-CLAIRE-002'], keys)
    ts = pg.evaluate("Voyage.log.events.filter(e => e.type === 'voice_play').map(e => [e.key, e.ms, e.t || e.ms_since || null])"); lines = pg.evaluate("Voyage.log.events.filter(e => e.type === 'line_shown' && e.dialogue === 'opening').map(e => e.t)")
    gaps = [round(lines[i + 1] - lines[i]) for i in range(len(lines) - 1)] if lines and lines[0] is not None else None
    print('   opening line gaps (ms):', gaps, 'voice ms:', [x[1] for x in ts])
    ck('each subtitle waits for its recording before the next one', gaps is None or all(g >= ts[i][1] for i, g in enumerate(gaps)), (gaps, ts))
    ck('"blue" removed from the subtitle', 'blue' not in pg.evaluate("Voyage.content.dialogues.opening[0].text"))
    ck('logbook still usable during the voiced lines (it was never blocked)', 'logbook' in pg.evaluate("[...document.querySelectorAll('#scene-motion [data-id]')].map(h => h.dataset.id)"))
    pg.click('#scene-motion [data-id="logbook"]'); until(pg, lambda s: s['scene'] == 'd22_logbook' and not s['busy'] and s['hs'] and not s['dlg']); pg.click('#scene-motion [data-id="humidity_strip"]')
    until(pg, lambda s: s['board'] == 'plan', 900)
    keys = pg.evaluate(VK)[5:]; ck('Day 11 hold: Sam then Marek voiced', keys == ['NL-SAM-004', 'NL-MAREK-002'], keys)
    pg.wait_for_timeout(700); pg.click('.cb-crew[data-crew="MAREK"]'); pg.click('.cb-slot[data-task="PROTECT_CARGO"][data-slot="1"]'); pg.wait_for_timeout(300); pg.click('#cb [data-act="run"]'); until(pg, lambda s: 'cb-debrief' in s['sheet'], 900); pg.wait_for_timeout(600); pg.click('#cb-debrief [data-db-go]')
    until(pg, lambda s: s['scene'] == 'd22_wheelhouse_return' and not s['busy'] and s['hs'] and not s['dlg'], 900)
    keys = pg.evaluate(VK)[7:]; ck('Day 22 looking back: Marek, Sam, Claire voiced in order', keys == ['NL-MAREK-003', 'NL-SAM-005', 'NL-CLAIRE-003'], keys)
    ck('no errors', not errs, errs); pg.close()
    # interrupting: leave during the opening → voice stops, later lines never play
    pg = br.new_page(viewport={'width': 1440, 'height': 900}); pg.goto((__import__('os').environ.get('NORTHLIGHT_URL') or 'http://127.0.0.1:8765/index.html') + '#en'); pg.wait_for_timeout(500); pg.click('#start button'); pg.wait_for_timeout(2500)
    for _ in range(100):
        if len(pg.evaluate(VK)) >= 1: break
        pg.wait_for_timeout(100)
    pg.click('#ambient .amb-x'); pg.wait_for_timeout(300); pg.click('#scene-motion [data-id="logbook"]'); pg.wait_for_timeout(4000); keys = pg.evaluate(VK)
    ck('opening closed with × and the logbook opened: no further voice lines play', len(keys) <= 2 and all(k.startswith('NL-SAM-00') for k in keys), keys)
    # sound off → no voice
    pg.close(); pg = br.new_page(viewport={'width': 1440, 'height': 900}); pg.goto((__import__('os').environ.get('NORTHLIGHT_URL') or 'http://127.0.0.1:8765/index.html') + '?start=d23_brief#en'); pg.wait_for_timeout(500); pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); pg.click('#start button'); pg.wait_for_timeout(600); pg.click('#btn-sound')
    until(pg, lambda s: s['scene'] == 'd23_bridge' and not s['busy'] and s['hs'] and not s['dlg']); ck('Sound off: briefing shows as text only, no voice played', pg.evaluate(VK) == [], pg.evaluate(VK))
    # zh
    pg.close(); pg = br.new_page(viewport={'width': 1440, 'height': 900}); pg.goto((__import__('os').environ.get('NORTHLIGHT_URL') or 'http://127.0.0.1:8765/index.html') + '?start=d23_brief#zh'); pg.wait_for_timeout(500); pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); pg.click('#start button')
    until(pg, lambda s: s['scene'] == 'd23_bridge' and not s['busy'] and s['hs'] and not s['dlg']); print('   zh briefing voice keys:', pg.evaluate(VK))
print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
