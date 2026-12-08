import json, pathlib
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent; PAGE = (__import__('os').environ.get('NORTHLIGHT_URL') or 'http://127.0.0.1:8765/index.html')
R = []
def ck(n, c, x=''): R.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n + ((' :: ' + str(x)[:400]) if (x != '' and not c) else ''))
ST = """() => { const sh = n => !!(n && !n.hidden && n.getClientRects().length); const b = document.getElementById('cb'); return { scene: Voyage.state.scene, busy: Voyage.state.busy,
  dlg: sh(document.getElementById('dialogue')), choice: sh(document.getElementById('dlg-choices')), note: sh(document.getElementById('note')), board: sh(b) ? b.dataset.mode : null,
  hs: [...document.querySelectorAll('#scene-motion [data-id]')].map(h => h.dataset.id), labels: [...document.querySelectorAll('#scene-motion [data-id]')].map(h => h.getAttribute('aria-label') || h.textContent.trim()),
  actors: [...document.querySelectorAll('#actors [data-actor], #actors .actor')].map(a => a.dataset.actor || a.dataset.id || a.className), back: sh(document.querySelector('#scene-motion .hs-back, #scene-motion .hs-btn')),
  amb: (() => { const a = document.getElementById('ambient'); return a && !a.hidden ? a.textContent.trim() : ''; })(), time: Voyage.shipTime() }; }"""
GAME = """() => JSON.stringify({ flags: Voyage.state.flags, clock: Voyage.shipTime(), cards: VoyageCards.snapshot().map(c => [c.id, c.obtained_ms]), persistent: Voyage.persistent || null,
  ev: Voyage.log.events.filter(e => /^(assign|run_turn|task_|evidence_obtained|card_obtained|morale|clock|resolve|revision)/.test(e.type)).map(e => e.type) })"""
def st(pg): return pg.evaluate(ST)
def idle(pg, n=200):
    for _ in range(n):
        s = st(pg)
        if not s['busy'] and s['hs'] and not s['dlg'] and not s['note']: return s
        if (s['dlg'] and not s['choice']) or s['note']: pg.evaluate("document.activeElement && document.activeElement.blur()"); pg.keyboard.press('Space')
        pg.wait_for_timeout(70)
    return st(pg)
def hs(pg, id): pg.click(f'#scene-motion [data-id="{id}"]', force=True); pg.wait_for_timeout(250)
def close_note(pg):
    pg.wait_for_timeout(500)
    idle(pg)
def talk_all(pg, who, hot, L):
    got = []
    for i in range(3):
        hs(pg, hot)
        for _ in range(40):
            if st(pg)['choice']: break
            pg.wait_for_timeout(60)
        opts = pg.query_selector_all('#dlg-choices .choice')
        if i >= len(opts): break
        opts[i].click(); pg.wait_for_timeout(200)
        for _ in range(120):
            s = st(pg)
            if not s['dlg'] and not s['busy']: break
            if s['choice']:
                lv = pg.query_selector_all('#dlg-choices .choice'); lv[-1].click(); pg.wait_for_timeout(150); continue
            pg.evaluate("document.activeElement && document.activeElement.blur()"); pg.keyboard.press('Space'); pg.wait_for_timeout(60)
        idle(pg)
    sel = pg.evaluate(f"Voyage.log.events.filter(e => e.type === 'choice_selected' && e.dialogue === '{who}').map(e => e.option)")
    return sorted(set(sel))

with sync_playwright() as p:
    br = p.chromium.launch()
    for L in ['en', 'zh']:
        pg = br.new_page(viewport={'width': 1440, 'height': 900}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'ERR_' not in m.text else None)
        pg.goto(PAGE + '?start=d23_brief#' + L); pg.wait_for_timeout(400); pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); pg.click('#start button'); pg.wait_for_timeout(2500)
        s = idle(pg, 400); ck(f'[{L}] briefing → wheelhouse exploration', s['scene'] == 'd23_bridge' and 'door_deck' in s['hs'] and 'stairs_mess' in s['hs'], s)
        g0 = json.loads(pg.evaluate(GAME))
        # ── Foredeck
        hs(pg, 'door_deck'); pg.wait_for_timeout(2200); s = idle(pg)
        ck(f'[{L}] Foredeck opens from the wheelhouse door', s['scene'] == 'd23_deck', s)
        ck(f'[{L}] Foredeck hotspots: horizon, hatch record, go below, Sam (no Marek); [photography 11-30] plus the one optional photo spot, "The Morning Watch"', sorted(s['hs']) == ['d23_spot_morning_watch', 'hold2_below', 'hold2_hatch', 'horizon', 'sam_talk'], s['hs'])
        acts = pg.evaluate("[...document.querySelectorAll('#actors .actor:not(.is-hidden) .actor-name')].map(a => a.textContent.toLowerCase())")
        ck(f'[{L}] Sam on the foredeck, Marek absent', any('sam' in a for a in acts) and not any('marek' in a for a in acts), acts)
        print('   labels', s['labels'])
        want = ['Go below to Hold 2', 'Look out at the horizon'] if L == 'en' else ['下到 2 号货舱', '眺望海平线']
        ck(f'[{L}] new foredeck labels localized', all(any(w in l for l in s['labels']) for w in want), s['labels'])
        pg.screenshot(path=f'shots/env-deck-{L}.png')
        gh = json.loads(pg.evaluate(GAME)); hs(pg, 'horizon'); pg.wait_for_timeout(900); s = st(pg)
        ck(f'[{L}] horizon: gentle zoom with one line', pg.evaluate("document.getElementById('scene-motion').classList.contains('is-gazing')") and len(s['amb']) > 10, s)
        # [12-01] playtest: the lean has to be seen. Measured once the move has had time to finish.
        pg.wait_for_timeout(900); zoom = pg.evaluate("new DOMMatrix(getComputedStyle(document.getElementById('scene-motion')).transform).a")
        ck(f'[{L}] horizon: the view is pushed in clearly (scale >= 1.4)', zoom >= 1.4, zoom); pg.screenshot(path=f'shots/env-horizon-{L}.png')
        pg.mouse.click(700, 500); pg.wait_for_timeout(1100); s = idle(pg)
        ck(f'[{L}] horizon ends on a click; nothing gained', s['scene'] == 'd23_deck' and json.loads(pg.evaluate(GAME)) == gh and not pg.evaluate("document.getElementById('scene-motion').classList.contains('is-gazing')"), s)
        topics = talk_all(pg, 'ask_sam', 'sam_talk', L); ck(f'[{L}] Sam: all three topics work', topics == ['camera', 'hold2', 'knock'], topics)
        g1 = json.loads(pg.evaluate(GAME))
        # go below BEFORE reading the record
        hs(pg, 'hold2_below'); pg.wait_for_timeout(1500); s = idle(pg)
        ck(f'[{L}] Go below opens Hold 2 (not the record)', s['scene'] == 'd23_hold2' and not s['note'], s)
        ck(f'[{L}] Hold 2 hotspots (record not yet acquired → pouch)', sorted(s['hs']) == ['h2_ladder', 'h2_pouch', 'h2_racks', 'h2_supports'], s['hs'])
        pg.screenshot(path=f'shots/env-hold2-{L}.png')
        for h in ['h2_racks', 'h2_supports', 'h2_pouch']:
            hs(pg, h); pg.wait_for_timeout(500); s = st(pg); ck(f'[{L}] {h}: one short line, no document', len(s['amb']) > 8 and not s['note'] and not s['dlg'], s); idle(pg)
        g2 = json.loads(pg.evaluate(GAME))
        ck(f'[{L}] Hold 2: no card, flag, clock, task or morale change', g2 == g1, (g1, g2))
        ck(f'[{L}] Hold 2 art takes no state (cannot show hidden condition)', pg.evaluate("VOYAGE_ART.scenes.hold2.length === 0 && VOYAGE_ART.scenes.hold2() === VOYAGE_ART.scenes.hold2()"))
        hs(pg, 'h2_ladder'); pg.wait_for_timeout(1500); s = idle(pg); ck(f'[{L}] ladder returns to the foredeck', s['scene'] == 'd23_deck', s)
        # hatch record
        hs(pg, 'hold2_hatch'); pg.wait_for_timeout(600); s = st(pg); ck(f'[{L}] hatch opens the inspection record', s['note'], s); close_note(pg); idle(pg)
        c1 = [c for c in json.loads(pg.evaluate(GAME))['cards'] if c[0] == 'EV_HOLD2_TAG']; ck(f'[{L}] EV_HOLD2_TAG acquired once at the hatch', len(c1) == 1, c1)
        hs(pg, 'hold2_below'); pg.wait_for_timeout(1500); s = idle(pg)
        ck(f'[{L}] with the record known, the pouch re-opens it', 'h2_record' in s['hs'] and 'h2_pouch' not in s['hs'], s['hs'])
        hs(pg, 'h2_record'); pg.wait_for_timeout(600); s = st(pg); ck(f'[{L}] record readable below deck', s['note'], s); close_note(pg); idle(pg)
        c2 = [c for c in json.loads(pg.evaluate(GAME))['cards'] if c[0] == 'EV_HOLD2_TAG']; ck(f'[{L}] no duplicate card, same timestamp', c2 == c1, (c1, c2))
        pg.click('#scene-motion .hs-btn, #scene-motion .hs-back', force=True); pg.wait_for_timeout(1500); s = idle(pg); ck(f'[{L}] Back control returns to the foredeck', s['scene'] == 'd23_deck', s)
        pg.click('#scene-motion .hs-btn, #scene-motion .hs-back', force=True); pg.wait_for_timeout(1200); s = idle(pg); ck(f'[{L}] foredeck Back returns to the wheelhouse', s['scene'] == 'd23_bridge', s)
        # ── Mess
        hs(pg, 'stairs_mess'); pg.wait_for_timeout(1200); s = idle(pg)
        ck(f'[{L}] Mess opens; Marek, thermos, coffee corner, door; [photography 11-30] plus the photo wall', sorted(s['hs']) == ['d23_wall', 'marek_talk', 'mess_coffee_corner', 'mess_door_wheelhouse', 'mess_thermos'], s['hs'])
        acts = pg.evaluate("[...document.querySelectorAll('#actors .actor:not(.is-hidden) .actor-name')].map(a => a.textContent.toLowerCase())"); ck(f'[{L}] Marek present in the mess', any('marek' in a for a in acts), acts)
        ov = pg.evaluate("""() => { const r = id => document.querySelector('#scene-motion [data-id="' + id + '"]').getBoundingClientRect(); const a = r('marek_talk'), b = r('mess_coffee_corner'); return !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom); }""")
        ck(f'[{L}] Marek does not overlap the coffee corner', not ov)
        pg.screenshot(path=f'shots/env-mess-{L}.png')
        topics = talk_all(pg, 'ask_marek', 'marek_talk', L); ck(f'[{L}] Marek: all three topics work in the mess', topics == ['knock', 'peaches', 'strainers'], topics)
        hs(pg, 'mess_thermos'); pg.wait_for_timeout(500); s = st(pg); ck(f'[{L}] thermos: one short line', len(s['amb']) > 5 and not s['note'], s); idle(pg)
        hs(pg, 'mess_coffee_corner'); pg.wait_for_timeout(700)
        ck(f'[{L}] coffee corner opens', pg.evaluate("!document.getElementById('cb-galley').hidden"))
        d = pg.query_selector('#cb-galley [data-drink]'); d and d.click(); pg.wait_for_timeout(500)
        pb = pg.query_selector('#cb-galley [data-gl="pour"]')
        if pb: pb.click(); pg.wait_for_timeout(1500); pb2 = pg.query_selector('#cb-galley [data-gl="pour"]'); pb2 and pb2.click(); pg.wait_for_timeout(2500)
        ck(f'[{L}] coffee minigame: a drink can be poured', pg.evaluate("Voyage.log.events.some(e => e.type === 'drink_poured')"), pg.evaluate("[...new Set(Voyage.log.events.filter(e => /^galley/.test(e.type)).map(e => e.type))]"))
        for _ in range(6):
            if pg.evaluate("document.getElementById('cb-galley').hidden"): break
            bk = pg.query_selector('#cb-galley [data-gl="back"], #cb-galley [data-gl="leave"], #cb-galley [data-gl="done"], #cb-galley [data-close]'); (bk.click() if bk else pg.keyboard.press('Escape')); pg.wait_for_timeout(400)
        ck(f'[{L}] coffee corner closes', pg.evaluate("document.getElementById('cb-galley').hidden"))
        s = idle(pg); hs(pg, 'mess_door_wheelhouse'); pg.wait_for_timeout(1200); s = idle(pg); ck(f'[{L}] mess door returns to the wheelhouse', s['scene'] == 'd23_bridge', s)
        g3 = json.loads(pg.evaluate(GAME))
        ck(f'[{L}] after all exploration: clock still 08:30, only EV_HOLD2_TAG added, no task event', g3['clock'] == g0['clock'] and [c[0] for c in g3['cards'] if c[0] not in [x[0] for x in g0['cards']]] == ['EV_HOLD2_TAG'] and g3['ev'] == g0['ev'] + [e for e in g3['ev'][len(g0['ev']):] if 'obtained' in e], (g0['ev'], g3['ev'], g3['clock']))
        # ── Today's Work still fine: Marek assignable although he was in the mess
        hs(pg, 'chart_table'); pg.wait_for_timeout(800)
        for _ in range(60):
            s = st(pg)
            if s['board']: break
            if s['dlg']: pg.keyboard.press('Space')
            pg.wait_for_timeout(100)
        pg.wait_for_timeout(500)
        ck(f'[{L}] Today’s Work opens', s['board'] == 'plan', s)
        ck(f'[{L}] Marek is Available for 09:00', pg.evaluate("document.querySelector('#cb .cb-crew[data-crew=MAREK]').classList.contains('s-avail')"))
        pg.click('.cb-crew[data-crew="MAREK"]'); pg.wait_for_timeout(150); pg.click('.cb-slot[data-task="HOLD2"].can-drop'); pg.wait_for_timeout(250)
        ck(f'[{L}] Marek can be assigned to Hold 2', len(pg.evaluate("Voyage.log.events.filter(e => e.type === 'assign' && e.crew === 'MAREK' && e.task === 'HOLD2')")) == 1)
        ck(f'[{L}] no JavaScript errors', not errs, errs); pg.close()
    # Day 22 deck (same art) still reads correctly
    pg = br.new_page(viewport={'width': 1440, 'height': 900}); pg.goto(PAGE + '?start=d22_deck#en'); pg.wait_for_timeout(300); pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); pg.click('#start button'); pg.wait_for_timeout(1800); pg.screenshot(path='shots/env-d22deck.png'); pg.close()
print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
