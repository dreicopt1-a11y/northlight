"""Shared photography from Day 23 · one inventory across the handoff (instruction 2026-11-30).

ONE VOYAGE, PLAYED, WITH REAL SAVES:
  before Day 23 nothing can be photographed; no six-film text or legacy field is left in either language;
  Day 23 08:30, the foredeck: Sam's approved introduction (optional, uses no film); "The Morning Watch" asked first,
  declined (nothing used), then taken on the player's confirmation (sheet 1 of 10, nine left, no morale, no assignment);
  a repeat uses nothing; Sam then reads the live count; an unreadable Day 23 record is refused, never refilled;
  browser closed and continued on Day 23 (nine sheets, the photograph);
  an OLD Day 23 save (legacy `sam_film_remaining: 6`, no photography) continues with ten sheets and no photograph;
  Day 23 played to the end → the handoff copies the inventory ONCE: nine sheets, the Day 23 photograph with its
  transaction id, no new supply; Day 24 wall, Day 24 capture (sheet 2), closed and continued; Day 25 capture
  (sheet 3), the wall with three prints; Day 25 stays the last playable day.
Screenshots: tests/.out/photography_day23/. Not covered: the inner route, photo illustrations (none exist), sound,
real screens, phones."""
import json, pathlib, shutil, tempfile
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
_p = (HERE / 'photography.py').read_text(encoding='utf-8'); exec(_p[_p.index('_s3 = '):_p.index('\nwith sync_playwright() as p:')])
R = []
SHOTS = OUT / 'photography_day23'; SHOTS.mkdir(parents=True, exist_ok=True)
M, F, MIST = 'photo_d23_morning_watch', 'outer_photo_d24_fulmars', 'outer_photo_d25_mist'
FRESH = {'initial': 10, 'remaining': 10, 'photos': []}
ONE = {'initial': 10, 'remaining': 9, 'photos': [{'id': M, 'day': 23, 'route': None, 'sheet': 1}]}
NOW = f"JSON.parse(JSON.stringify({K}.photography()))"
PERS = "JSON.parse(JSON.stringify(Voyage.persistent))"
INTRO_EN = ['I’ve brought the instant camera along, Captain. We’ve got ten sheets for the rest of the voyage, and we’re sharing them.',
            'If you see something worth keeping, look for a chance to take a photograph. One picture, one sheet.',
            'We can put the photographs up in the mess. It’ll be nice to have something to remember this voyage by.']
INTRO_ZH = ['船长，我把即时成像相机带来了。剩下的航程我们一共有十张相纸，一起用。', '要是看到什么值得留念的，就拍张照片吧。每张照片用掉一张相纸。', '拍好的照片可以贴在餐厅里。等这趟航程结束，也能留下一些回忆。']
OLD = r"""(() => { const C = VOYAGE_CONTENT, Z = VOYAGE_I18N.zh, J = JSON.stringify, bad = /Six shots|shows 6|Counter shows|disposable|六张|计数器|一次性|sam_film_remaining/;
  const sam = C.dialogues.ask_sam[0].choice.find(o => o.id === 'camera'), samZ = Z.dialogues.ask_sam[0].choice.camera;
  return { text: [C.inspects.camera, Z.inspects.camera, C.notes.NOTE_CAMERA, Z.notes.NOTE_CAMERA, C.dialogues.ask_sam, Z.dialogues.ask_sam, C.scenes.d23_bridge.hotspots, C.days].map(x => bad.test(J(x))),
    ids: [!!C.notes.NOTE_CAMERA, !!C.inspects.camera, C.scenes.d23_bridge.hotspots.some(h => h.id === 'camera'), !!sam],
    art: /<text[^>]*>6<\/text>/.test(VOYAGE_ART.inspect && VOYAGE_ART.inspect.camera ? VOYAGE_ART.inspect.camera() : 'NOART<text>6</text>'),
    intro: sam.then.map(l => l.text), introZ: samZ.then.map(l => l.text), who: sam.then.every(l => l.who === 'sam'),
    defs: C.photos, cap: [C.prompts.d23_photo_photo_d23_morning_watch, Z.prompts.d23_photo_photo_d23_morning_watch], legacy: 'sam_film_remaining' in Voyage.persistent, has: 'photography' in Voyage.persistent }; })()"""
def said(pg, n=1): pg.wait_for_timeout(900 * n); return pg.evaluate("document.getElementById('dialogue').innerText")
def talk_sam(pg): pg.click('#scene-motion [data-id="sam_talk"]'); return choice_texts(pg)
def end_talk(pg): go(pg, lambda: not st(pg)['dlg']); pg.wait_for_timeout(300)
def hear(pg, want):
    """Play the spoken lines one by one; return which of `want` appeared in full, in order."""
    got = []
    for line in want:
        try: pg.wait_for_function("t => document.getElementById('dialogue').innerText.includes(t)", arg=line, timeout=9000); got.append(line)
        except Exception: break
        pg.evaluate("document.activeElement && document.activeElement.blur()"); pg.keyboard.press('Space'); pg.wait_for_timeout(250)
    return got
def deck(pg):
    pg.click('.hs[data-id="door_deck"]'); at_rest(pg, 'd23_deck'); pg.wait_for_timeout(600)
    for _ in range(8):                                                        # the first visit points three things out; it needs no input
        if not pg.evaluate("!!document.querySelector('.guide-tip, .guide, [data-guide]') && false"): break
def spots(pg): return pg.evaluate("[...document.querySelectorAll('#scene-motion .hs[data-id]')].map(h => h.dataset.id)")

with sync_playwright() as p:
    prof = tempfile.mkdtemp(prefix='northlight-ph23-')
    def launch(): cx = p.chromium.launch_persistent_context(prof, viewport={'width': 1440, 'height': 900}, reduced_motion='reduce'); cx.add_init_script(FAULT); return cx
    def reopen():
        cx = launch(); pg = page(cx); b = boot(pg); has = pg.evaluate("!!document.querySelector('.start-card [data-sv=\"continue\"]')")
        if has: pg.click('.start-card [data-sv="continue"]'); pg.wait_for_function("Voyage.state.started === true", timeout=60000); pg.wait_for_timeout(1200)
        return cx, pg, b, has
    WORLD = {'voyage.d23.world': json.dumps({'mode': 'fixed', 'seed': '12345', 'hold2': 'LATENT_SLACK'})}
    cx = launch(); put(cx, {}, WORLD); pg = page(cx)
    o = pg.evaluate(OLD); early = pg.evaluate(f"[{K}.commitPhoto('{M}'), {K}.photoOfferNow('{M}')].map(r => [r.status || r.available, r.reason])")
    ck('1 no six-film wording is left in the Prologue close-up, the Day 23 note, Sam’s topic, the hotspots or the day definitions (English and Chinese); the stable ids NOTE_CAMERA, inspect camera, hotspot camera and ask_sam:camera are kept; the prop shows no number; the legacy field is not created',
       o['text'] == [False] * 8 and o['ids'] == [True] * 4 and o['art'] is False and o['legacy'] is False and o['has'] is False, o)
    ck('1 Sam’s introduction is the approved wording, word for word, in both languages, spoken by Sam', o['intro'] == INTRO_EN and o['introZ'] == INTRO_ZH and o['who'], (o['intro'], o['introZ']))
    ck('1 exactly one opportunity was added: Day 23, no route ("The Morning Watch" / "清晨的甲板"); the three Outer Pelagic ones keep their ids and days; [inner V1.4] Sherrard Sound declares its own three',
       o['defs'] == {M: {'day': 23, 'route': None}, F: {'day': 24, 'route': 'OUTER_PELAGIC', 'spot': 1}, 'outer_photo_d24_sunset': {'day': 24, 'route': 'OUTER_PELAGIC', 'spot': 2}, MIST: {'day': 25, 'route': 'OUTER_PELAGIC', 'spot': 3},
                    'inner_photo_ss_d24_shore_cabin': {'day': 24, 'route': 'SHERRARD_SOUND', 'spot': 1}, 'inner_photo_ss_d24_cape_wren': {'day': 24, 'route': 'SHERRARD_SOUND', 'spot': 2}, 'inner_photo_ss_d25_channel_mist': {'day': 25, 'route': 'SHERRARD_SOUND', 'spot': 3}} and o['cap'] == ['The Morning Watch', '清晨的甲板'], (o['defs'], o['cap']))
    ck('1 before Day 23 (the start card) the opportunity is not on offer and the command refuses it: NOT_TODAY', early == [['refused', 'NOT_TODAY'], [False, 'NOT_TODAY']], early)
    prologue_to_day23(pg); p0 = pg.evaluate(NOW); m0 = pg.evaluate("Voyage.persistent.crew_morale")
    ck('2 Day 23 opens with the one inventory: ten sheets, no photograph; nothing is stored until a photograph is taken', p0 == FRESH and 'photography' not in pg.evaluate(PERS) and 'sam_film_remaining' not in pg.evaluate(PERS) and pg.evaluate(f"{K}.active()") is None, (p0, pg.evaluate(PERS)))
    pg.click('.hs[data-id="stairs_mess"]'); at_rest(pg, 'd23_mess'); pers0 = pg.evaluate(PERS); w0 = wall(pg, 'd23_wall'); shot(pg, '00_d23_wall_empty'); wall_close(pg); back(pg, 'd23_bridge')
    ck('2w Day 23, the Mess: the photo wall is there before the handoff. Empty: no print, the board with its pushpins, "Film left: 10 of 10". Looking at it stores nothing and logs no capture',
       w0['prints'] == [] and 'empty pushpins' in w0['text'] and 'Film left: 10 of 10' in w0['text'] and pg.evaluate(PERS) == pers0 and 'photography' not in pers0 and events(pg, 'photo_captured') == [] and [e['remaining'] for e in events(pg, 'photo_wall_open')] == [10], (w0, events(pg, 'photo_wall_open')))
    deck(pg); tl = talk_sam(pg); n_lines = pg.evaluate("Voyage.log.events.filter(e => e.type === 'line_shown').length"); st_before = pg.evaluate(PERS); pg.screenshot(path=str(SHOTS / '00b_sam_menu_leave.png')); pick(pg, 'leave'); pg.wait_for_timeout(900)
    lv = pg.evaluate("({ choice: !!document.querySelector('.choice'), lines: Voyage.log.events.filter(e => e.type === 'line_shown').length, sel: Voyage.log.events.filter(e => e.type === 'choice_selected').slice(-1).map(e => [e.dialogue, e.option, e.kind]), type: null })")
    ck('2x [12-01] a way out of a crew conversation: Sam’s menu ends with "Leave it for now" (marked as ending the conversation). Picking it closes the menu, Sam says nothing, nothing is stored, and the scene is free again; the choice itself is logged',
       tl[-1] == ['leave', 'Leave it for now'] and lv['choice'] is False and lv['lines'] == n_lines and lv['sel'] == [['ask_sam', 'leave', 'optional']] and pg.evaluate(PERS) == st_before and not st(pg)['dlg'] and not st(pg)['busy'] and 'sam_talk' in pg.evaluate("[...document.querySelectorAll('#scene-motion [data-id]')].map(h => h.dataset.id)"), (tl, lv))
    hs0 = spots(pg); t0 = talk_sam(pg); shot(pg, '01_sam_topics'); pick(pg, 'camera'); l1 = hear(pg, INTRO_EN); end_talk(pg)
    lines = pg.evaluate("Voyage.log.events.filter(e => e.type === 'dialogue_line' || e.type === 'line').map(e => e.text || e.line || '')")
    ck('2 the foredeck at 08:30: the photo spot is one more optional hotspot; asking Sam about the camera is one optional topic. He says the approved lines; it uses no film and logs no capture',
       'd23_spot_morning_watch' in hs0 and [x[0] for x in t0] == ['hold2', 'knock', 'camera', 'leave'] and l1 == INTRO_EN and pg.evaluate(NOW) == FRESH and events(pg, 'photo_captured') == [], (hs0, t0, l1))
    pg.click('.hs[data-id="d23_spot_morning_watch"]'); t1 = choice_texts(pg); shot(pg, '02_morning_watch_choice'); pick(pg, 'skip'); pg.wait_for_timeout(400)
    ck('3 the photo spot asks first: "Take a Photo (Shared film left: 10)" with the live count, or skip. Declined: nothing is used, nothing stored, the spot stays',
       t1 == [['take', 'Take a Photo (Shared film left: 10)'], ['skip', 'Skip Photo, Return to Deck']] and pg.evaluate(NOW) == FRESH and 'photography' not in pg.evaluate(PERS) and 'd23_spot_morning_watch' in spots(pg) and events(pg, 'photo_captured') == [], (t1, pg.evaluate(NOW)))
    BEFORE = "JSON.stringify({ assign: VoyageDays.S.d23.assign, status: VoyageDays.S.d23.status, committed: VoyageDays.S.d23.committed, persistent: Object.fromEntries(Object.entries(Voyage.persistent).filter(e => e[0] !== 'photography')), flags: Object.fromEntries(Object.entries(Voyage.state.flags).filter(e => !/morning_watch|d23_photo/.test(e[0]))) })"
    pre = json.loads(pg.evaluate(BEFORE))                                                        # the actual state before the capture
    pg.click('.hs[data-id="d23_spot_morning_watch"]'); choice_texts(pg); pick(pg, 'take'); pg.wait_for_timeout(600); p1 = pg.evaluate(NOW); ev = events(pg, 'photo_captured'); shot(pg, '03_morning_watch_taken'); post = json.loads(pg.evaluate(BEFORE))
    ck('3 taken on the player’s confirmation: sheet 1, nine left, Day 23, no route; one log entry; the spot is gone; morale, the day’s assignments and the reassignment are untouched',
       p1 == ONE and pg.evaluate(PERS)['photography'] == ONE and [(e['id'], e['day'], e['sheet'], e['remaining'], e['txn']) for e in ev] == [(M, 23, 1, 9, 'photo:' + M)] and 'd23_spot_morning_watch' not in spots(pg)
       and pg.evaluate("Voyage.persistent.crew_morale") == m0 and not pg.evaluate("!!Voyage.persistent.reassignment_used"), (p1, ev))
    ck('3 compared with the snapshot taken immediately before the capture: Day 23’s assignments, task statuses, the committed flag, every persistent value other than the photography record (morale, morale events, reassignment, route) and every flag are identical; the only thing that changed is the photography record',
       post == pre and isinstance(pre['assign'], dict) and len(pre['assign']) >= 4 and 'crew_morale' in pre['persistent'], ([k for k in pre if pre[k] != post[k]], list(pre['assign'])))
    rep = pg.evaluate(f"[{K}.commitPhoto('{M}'), {K}.commitPhoto('{M}'), {K}.commitPhoto('{F}'), {K}.commitPhoto('nothing_here'), {K}.commitPhoto()].map(r => [r.status, r.reason])")
    ck('3 a repeat is ALREADY_APPLIED and uses nothing; another day’s opportunity, an unknown one and no id are refused; still nine', rep == [['no_change', 'ALREADY_APPLIED']] * 2 + [['refused', 'NOT_TODAY'], ['refused', 'UNKNOWN_OPPORTUNITY'], ['refused', 'UNKNOWN_OPPORTUNITY']] and pg.evaluate(NOW) == ONE, rep)
    t2 = talk_sam(pg); pick(pg, 'camera_left'); pg.wait_for_function("document.getElementById('dialogue').innerText.includes('sheets left')", timeout=9000); l2 = said(pg); shot(pg, '04_sam_live_count'); end_talk(pg)
    ck('4 after a capture Sam no longer says "ten sheets": the topic reads the inventory ("9 of the ten sheets left")', [x[0] for x in t2] == ['hold2', 'knock', 'camera_left', 'leave'] and '9 of the ten sheets left' in l2 and '{{' not in l2, (t2, l2[:120]))
    bad = pg.evaluate(f"""(() => {{ const keep = Voyage.persistent.photography, o = {{}}; Voyage.persistent.photography = {{ initial: 10, remaining: 10, photos: keep.photos }};
      o.now = {K}.photography(); o.take = [{K}.commitPhoto('{M}').reason, {K}.commitPhoto('test_x').reason]; o.gaps = {K}.snapshotNow().gaps; o.film = VoyageDayFlow.select('film=10');
      Voyage.persistent.photography = keep; o.back = {K}.photography().remaining; o.gaps2 = {K}.snapshotNow().gaps; o.snap = {K}.snapshotNow().shared.photography; o.valid = {K}.validate({K}.snapshotNow()).ok; return o; }})()""")
    ck('4 a Day 23 record that contradicts itself (ten sheets and a photograph) is unreadable: no count is shown, no capture is accepted, the snapshot names the gap, and no new ten-sheet supply is put in its place. The sound record snapshots as it is (nine, the photograph) and validates',
       bad['now'] is None and bad['take'][0] == 'INVALID_STATE' and 'DAY23_PHOTOGRAPHY_UNREADABLE' in bad['gaps'] and bad['film'] is False and bad['back'] == 9 and 'DAY23_PHOTOGRAPHY_UNREADABLE' not in bad['gaps2'] and bad['snap'] == ONE and bad['valid'], bad)
    back(pg, 'd23_bridge'); pg.click('.hs[data-id="stairs_mess"]'); at_rest(pg, 'd23_mess'); w1 = wall(pg, 'd23_wall'); shot(pg, '04b_d23_wall_one_print'); wall_close(pg); w1b = wall(pg, 'd23_wall'); wall_close(pg); w1_d23 = w1
    ck('4w Day 23, the Mess wall after the capture: the photograph actually taken (caption, Day 23, Sheet 1) and "Film left: 9 of 10", from Day 23’s own record (no Campaign State exists yet); opened again it shows the same; opening it uses no film',
       [x[0] for x in w1['prints']] == [M] and all(s in w1['prints'][0][1] for s in ('The Morning Watch', 'Day 23', 'Sheet 1')) and 'Film left: 9 of 10' in w1['text'] and w1b == w1 and pg.evaluate(NOW) == ONE and pg.evaluate(f"{K}.active()") is None, (w1, w1b == w1))
    g0 = status(pg)['generation']; back(pg, 'd23_bridge'); saved_here(pg, g0); k23 = prod(pg); e23 = env_of(k23); cx.close()
    ck('5 the Day 23 save holds the inventory once, with Day 23’s own state (no Campaign State yet): nine sheets, the photograph; SaveGame version 1', e23['persistent'].get('photography') == ONE and e23.get('campaign') in (None, {}) and e23['save_version'] == 1 and 'sam_film_remaining' not in e23['persistent'], (e23['persistent'], e23.get('save_version')))
    cx, pg, b, has = reopen(); at_rest(pg, pg.evaluate(SCENE)); p2 = pg.evaluate(NOW)
    if pg.evaluate(SCENE) != 'd23_bridge': back(pg, 'd23_bridge')
    pg.click('.hs[data-id="stairs_mess"]'); at_rest(pg, 'd23_mess'); w2 = wall(pg, 'd23_wall'); wall_close(pg); back(pg, 'd23_bridge')
    ck('5w after that resume the Day 23 wall shows the same print and the same count', w2 == w1_d23, w2)
    ck('5 closed and continued on Day 23: nine sheets and the photograph are restored; it cannot be taken again', b['mode'] == 'resume' and has and p2 == ONE and pg.evaluate(f"{K}.commitPhoto('{M}').reason") == 'ALREADY_APPLIED' and pg.evaluate("VoyageDayFlow.select('photo." + M + "')") is True and not pg.errs, (b, p2, pg.errs))
    cx.close()
    # ── an old Day 23 save: the legacy field, no photography ──
    slot = 'northlight.save.' + json.loads(k23[HEAD])['current']
    def old(env): env['persistent'].pop('photography', None); env['persistent']['sam_film_remaining'] = 6
    kold = seal(k23, slot, old); prof2 = tempfile.mkdtemp(prefix='northlight-ph23old-')
    cx = p.chromium.launch_persistent_context(prof2, viewport={'width': 1440, 'height': 900}, reduced_motion='reduce'); cx.add_init_script(FAULT); put(cx, kold, WORLD); pg = page(cx); b = boot(pg)
    pg.click('.start-card [data-sv="continue"]'); pg.wait_for_function("Voyage.state.started === true", timeout=60000); pg.wait_for_timeout(1200); at_rest(pg, pg.evaluate(SCENE))
    deck(pg); pg.click('.hs[data-id="d23_spot_morning_watch"]'); told = choice_texts(pg); pick(pg, 'skip')
    ck('6 an old Day 23 save (legacy `sam_film_remaining: 6`, no photography) continues: the old number is read by nothing. The voyage has ten sheets and no photograph, and the Day 23 opportunity is on offer with the count 10',
       b['mode'] == 'resume' and pg.evaluate(NOW) == FRESH and told[0] == ['take', 'Take a Photo (Shared film left: 10)'] and not pg.errs, (b, pg.evaluate(NOW), told, pg.errs))
    cx.close(); shutil.rmtree(prof2, ignore_errors=True)
    # ── the same voyage on: Day 23 to its end, the handoff ──
    cx, pg, b, has = reopen(); at_rest(pg, pg.evaluate(SCENE))
    if pg.evaluate(SCENE) != 'd23_bridge': back(pg, 'd23_bridge')
    day23(pg, 'C', False, 'OUTER_PELAGIC'); saved_cp(pg, 'd24_outer_open'); c = camp(pg); e24 = env_of(prod(pg))
    ck('7 the handoff copies the inventory once: the Campaign State (Schema 5) holds NINE sheets and the Day 23 photograph (Day 23, no route, sheet 1); the ledger is [handoff:24, photo:photo_d23_morning_watch]; no new ten-sheet supply; the state validates; morale is what Day 23 left',
       c['version'] == 6 and c['shared']['photography'] == ONE and [e['id'] for e in c['ledger']] == ['handoff:24', 'photo:' + M] and c['ledger'][1] == {'id': 'photo:' + M, 'type': 'PHOTO', 'day': 23} and pg.evaluate(f"{K}.validate({K}.active()).ok") and c['shared']['morale']['value'] == pg.evaluate("Voyage.persistent.crew_morale") and 'DAY23_PHOTOGRAPHY_UNREADABLE' not in c['gaps'], (c['shared']['photography'], c['ledger'], c['gaps']))
    ck('7 the Day 24 marker saves it: Campaign Schema 6 with nine sheets, SaveGame version 1', e24['campaign']['version'] == 6 and e24['campaign']['shared']['photography'] == ONE and e24['save_version'] == 1, e24['campaign']['shared']['photography'])
    after = pg.evaluate(f"""(() => {{ const r = [{K}.commitPhoto('{M}'), {K}.commitPhoto('{M}')].map(x => [x.status, x.reason]); Voyage.persistent.photography = {{ initial: 10, remaining: 10, photos: [] }};
      const h = {K}.handoffToDay24(); return {{ r, again: [h.activated, h.reason], now: {K}.photography(), view: {K}.playerView().photography }}; }})()""")
    ck('7 after the handoff the Campaign State is the only authority: the Day 23 opportunity is ALREADY_APPLIED; a second handoff call activates nothing; a forged full pack in Day 23’s old place changes nothing (still nine)',
       after['r'] == [['no_change', 'ALREADY_APPLIED']] * 2 and after['again'] == [False, 'ALREADY_ACTIVE'] and after['now'] == ONE and after['view'] == ONE, after)
    pg.evaluate(f"Voyage.persistent.photography = {json.dumps(ONE)}")
    at_rest(pg, 'outer_d24_walk_bridge'); hop(pg, 'outer_stairs_mess', 'outer_d24_walk_mess'); w1 = wall(pg, 'outer_wall_d24'); shot(pg, '05_wall_day24_morning_watch'); wall_close(pg); back(pg, 'outer_d24_walk_bridge')
    ck('8 after the handoff the wall shows exactly what the Day 23 wall showed: the same print (id, caption, day, sheet) and the same count', w1['prints'] == w1_d23['prints'] and ('Film left: 9 of 10' in w1['text']) == ('Film left: 9 of 10' in w1_d23['text']), (w1['prints'], w1_d23['prints']))
    ck('8 Day 24, the Mess wall: the Day 23 photograph is there with its caption, day and sheet, and nine of ten sheets are left', [x[0] for x in w1['prints']] == [M] and all(s in w1['prints'][0][1] for s in ('The Morning Watch', 'Day 23', 'Sheet 1')) and 'Film left: 9 of 10' in w1['text'], w1)
    hop(pg, 'outer_door_deck', 'outer_d24_walk_deck'); pg.click('.hs[data-id="outer_spot_fulmars"]'); t3 = choice_texts(pg); pick(pg, 'take'); pg.wait_for_timeout(500); back(pg, 'outer_d24_walk_bridge'); TWO = photog(pg)
    ck('8 Day 24 capture: the button reads 9; the photograph is sheet 2 and eight are left', t3[0] == ['take', 'Take a Photo (Shared film left: 9)'] and TWO == {'initial': 10, 'remaining': 8, 'photos': ONE['photos'] + [{'id': F, 'day': 24, 'route': 'OUTER_PELAGIC', 'sheet': 2}]}, (t3, TWO))
    pg.click('.hs[data-id="outer_board_d24"]'); board(pg); saved_cp(pg, 'outer_d24_board'); cx.close()
    cx, pg, b, has = reopen(); p3 = photog(pg); led = [e['id'] for e in camp(pg)['ledger'] if e['type'] == 'PHOTO']
    ck('8 closed after the Day 24 board marker and continued: both photographs and eight sheets are restored; neither can be taken again', b['mode'] == 'resume' and has and p3 == TWO and led == ['photo:' + M, 'photo:' + F] and pg.evaluate(f"[{K}.commitPhoto('{M}').reason, {K}.commitPhoto('{F}').reason]") == ['ALREADY_APPLIED'] * 2 and not pg.errs, (p3, led, pg.errs))
    board(pg); assign(pg, 'MAREK', 'HOLD2'); pg.click('#db [data-act="confirm"]'); scene(pg, 'outer_d24_results'); board(pg, 'report_end'); pg.click('#db [data-act="go"]'); at_rest(pg, 'outer_d24_dusk')
    pg.click('.hs-back'); scene(pg, 'outer_d25_morning'); saved_cp(pg, 'outer_d25_open'); at_rest(pg, 'outer_d25_walk_bridge')
    hop(pg, 'outer_door_deck_d25', 'outer_d25_walk_deck'); pg.click('.hs[data-id="outer_spot_mist"]'); t4 = choice_texts(pg); pick(pg, 'take'); pg.wait_for_timeout(500); back(pg, 'outer_d25_walk_bridge')
    hop(pg, 'outer_stairs_mess_d25', 'outer_d25_walk_mess'); go(pg, lambda: not st(pg)['dlg'] and not st(pg)['busy']); w2 = wall(pg, 'outer_wall_d25'); shot(pg, '06_wall_day25_three_prints'); wall_close(pg); p4 = photog(pg)
    ck('9 Day 25 capture: the button reads 8; the photograph is sheet 3; seven are left. The wall has the three prints in the order taken: Day 23, Day 24, Day 25',
       t4[0] == ['take', 'Take a Photo (Shared film left: 8)'] and p4['remaining'] == 7 and [(x['id'], x['day'], x['sheet']) for x in p4['photos']] == [(M, 23, 1), (F, 24, 2), (MIST, 25, 3)] and [x[0] for x in w2['prints']] == [M, F, MIST] and 'Film left: 7 of 10' in w2['text'], (t4, p4, w2))
    # a print's picture, when one is supplied (TEST ONLY: a generated picture is put on the Day 23 opportunity for this look, then taken off)
    PIC = "data:image/svg+xml;utf8," + "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' fill='%23a9bcc6'/><rect y='36' width='64' height='28' fill='%234f6f80'/><circle cx='44' cy='18' r='7' fill='%23f3efe0'/></svg>"
    pg.evaluate("([id, src]) => { Voyage.content.photos[id].art = src; }", [M, PIC]); pg.click('.hs[data-id="outer_wall_d25"]'); board(pg, 'wall'); pg.wait_for_timeout(500)
    pic = pg.evaluate("[...document.querySelectorAll('#db [data-photo]')].map(n => { const im = n.querySelector('img.db-print-img'); return [n.dataset.photo, !!im, im ? im.naturalWidth > 0 : null, im ? Math.round(im.getBoundingClientRect().width) : 0, im ? Math.round(im.getBoundingClientRect().height) : 0, n.innerText.replace(/\\s+/g, ' ').trim()]; })")
    shot(pg, '07_wall_print_with_picture'); wall_close(pg); pg.evaluate("id => { delete Voyage.content.photos[id].art; }", M); after_pic = photog(pg)
    ck('9p a print shows its picture when the opportunity has one (content `photos.<id>.art`): a square picture in the print frame beside the same caption, day and sheet; prints without a picture stay framed captions; showing a picture changes nothing in the inventory',
       [x[:3] for x in pic] == [[M, True, True], [F, False, None], [MIST, False, None]] and pic[0][3] == pic[0][4] and pic[0][3] >= 120 and all(s in pic[0][5].lower() for s in ('the morning watch', 'day 23', 'sheet 1')) and after_pic == p4, pic)
    lim = pg.evaluate(f"({{ last: {K}.LAST_PLAYABLE_DAY, day: {K}.active().voyage.day, valid: {K}.validate({K}.active()).ok }})")
    ck('9 Day 25 is still the last playable day; the state validates; no page error', lim == {'last': 25, 'day': 25, 'valid': True} and not pg.errs, (lim, pg.errs))
    cx.close(); shutil.rmtree(prof, ignore_errors=True)
print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
