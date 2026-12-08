"""Shared photography · Campaign Schema 5 (rules: the shared photography spec §1–2; Outer Pelagic's three approved spots).

PART I · THE RULES on a real Day 24 state (Day 23 played, Outer Pelagic committed), through isolatedController:
  one inventory of ten sheets; one photograph per opportunity and voyage; one sheet per photograph; a repeat uses
  nothing; unknown, other-day and other-route opportunities and an empty pack are refused; a capture changes the
  photography state only; the inventory crosses the day; validate refuses every inconsistent state; a Schema 4 record
  and a Schema 3 record migrate (3 → 4 → 5) to a voyage that has taken no photograph.
PART II · IN PLAY WITH REAL SAVES: Day 24 morning (the fulmars: skipped, then taken; the Mess wall), a browser closed
  before the next marker (the capture is gone with everything else since the marker: nothing half-saved), taken again,
  saved, closed and continued (the photograph and the count persist, nothing can be taken twice); dusk (Sam's line with
  the live count, the sunset, the wall); Day 25 (Sam on yesterday's photograph, the morning mist left alone, the
  evening line by the count). Screenshots: tests/.out/photography/.
Day 23 (Sam's introduction, "The Morning Watch", the handoff) is tests/photography_day23.py. Not covered: the inner route, photo illustrations
(none exist: a print is a framed caption), sound, real screens."""
import json, pathlib, shutil, tempfile
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
_s3 = (HERE / 'save_load_storage.py').read_text(encoding='utf-8'); exec(_s3[:_s3.index('\nwith sync_playwright() as p:')])
_d24 = (HERE / 'day24_loop.py').read_text(encoding='utf-8'); exec(_d24[_d24.index('R = []'):_d24.index('\nwith sync_playwright() as p:')])
_dyn = (HERE / 'day24_dynamic.py').read_text(encoding='utf-8'); exec(_dyn[_dyn.index('_saved_cp = saved_cp'):_dyn.index('ids = lambda rows')])
R = []
ids = lambda rows: [r[0] for r in rows]
SHOTS = OUT / 'photography'; SHOTS.mkdir(parents=True, exist_ok=True)
F, SUN, MIST = 'outer_photo_d24_fulmars', 'outer_photo_d24_sunset', 'outer_photo_d25_mist'
RULES = r"""(() => { const K = VoyageCampaign, J = JSON.stringify, C = o => JSON.parse(J(o)), o = {}, S = K.active(), m = Voyage.content.meta.morale, bounds = { min: m.min, max: m.max };
  const b = r => [r.ok, r.status, r.reason, r.txn], mk = (base, defs) => K.isolatedController(base || S, defs ? { bounds, photo_defs: defs } : { bounds });
  const rest = st => { const x = C(st); delete x.shared.photography; x.ledger = x.ledger.filter(e => e.type !== 'PHOTO'); return J(x); };
  o.base = { version: S.version, ph: S.shared.photography, sheets: K.FILM_SHEETS, defs: Object.keys(Voyage.content.photos).sort(), view: K.playerView().photography, valid: K.validate(S).ok };
  { const c = mk(), s0 = c.read(); o.offer0 = K.photoOffer(s0, 'outer_photo_d24_fulmars');
    const r1 = c.photo('outer_photo_d24_fulmars'), s1 = c.read(), r2 = c.photo('outer_photo_d24_fulmars'), s2 = c.read();
    o.one = { r: b(r1), ph: s1.shared.photography, ledger: s1.ledger.map(e => e.id), restSame: rest(s1) === rest(s0), again: b(r2), same: J(s2) === J(s1), offer: K.photoOffer(s1, 'outer_photo_d24_fulmars'), valid: K.validate(s1).ok,
      sam: s1.crew.SAM.days['24'].primary_used, captain: s1.crew.CAPTAIN.days['24'].primary_used, keys: Object.keys(r1).sort().join() };
    o.refused = [c.photo('outer_photo_d25_mist'), c.photo('outer_photo_nothing'), c.photo(), c.photo({ id: 'outer_photo_d24_sunset' }), c.photo('Outer Photo'), c.photo('toString')].map(b);
    c.photo('outer_photo_d24_sunset'); c.dispatch('morning', { assignments: [{ crew: 'MAREK', task: 'HOLD2' }] }); c.watch('OFFSHORE_ROLL_D24'); c.settle('afternoon'); const s3 = c.read(); c.advance(); const s4 = c.read();
    o.days = { d24: [s3.shared.photography.remaining, s3.shared.photography.photos.map(x => [x.id, x.day, x.route, x.sheet])], d25: s4.shared.photography, sunsetLate: K.photoOffer(s4, 'outer_photo_d24_sunset'), lateTry: b(mk(C(s4)).photo('outer_photo_d24_sunset')), mist: K.photoOffer(s4, 'outer_photo_d25_mist'),
      results: s3.daylog['24'].results.map(x => x.task), morale: s4.shared.morale.value === S.shared.morale.value, allowance: s4.shared.reassignment.used, valid: K.validate(s4).ok };
    const c5 = mk(C(s4)); o.days.mistTaken = [b(c5.photo('outer_photo_d25_mist')), c5.read().shared.photography.remaining, c5.read().shared.photography.photos.map(x => [x.id, x.day, x.sheet])]; }
  { const defs = {}; for (let i = 1; i <= 11; i++) defs['test_only_spot_' + i] = { day: 24, route: 'OUTER_PELAGIC' }; defs.test_only_inner = { day: 24, route: 'SHERRARD_SOUND' }; defs.test_only_bad = { day: 99 };
    const c = mk(S, defs), rs = []; for (let i = 1; i <= 11; i++) rs.push(c.photo('test_only_spot_' + i).reason); const e = c.read();
    o.pack = { reasons: rs, ph: [e.shared.photography.remaining, e.shared.photography.photos.length, e.shared.photography.photos.map(x => x.sheet).join()], offer: K.isolatedController(e, { bounds, photo_defs: defs }) ? null : 'x', valid: K.validate(e).ok,
      inner: b(mk(S, defs).photo('test_only_inner')), bad: b(mk(S, defs).photo('test_only_bad')), liveKnowsNone: b(K.commitPhoto('test_only_spot_1')), liveSame: J(K.active()) === J(S) }; }
  { const c = mk(); c.photo('outer_photo_d24_fulmars'); const a = c.read(), bad = f => { const x = C(a); f(x); return K.validate(x).ok; };
    o.forged = { ok: K.validate(a).ok, count: bad(x => { x.shared.photography.remaining = 10; }), free: bad(x => { x.shared.photography.photos.push({ id: 'outer_photo_d24_sunset', day: 24, route: 'OUTER_PELAGIC', sheet: 2 }); x.shared.photography.remaining = 8; }),
      twice: bad(x => { x.shared.photography.photos.push(C(x.shared.photography.photos[0])); x.shared.photography.remaining = 8; }), noPhoto: bad(x => { x.shared.photography.photos = []; x.shared.photography.remaining = 10; }),
      more: bad(x => { x.shared.photography.initial = 12; x.shared.photography.remaining = 11; }), future: bad(x => { x.shared.photography.photos[0].day = 26; }), route: bad(x => { x.shared.photography.photos[0].route = 'SHERRARD_SOUND'; }),
      early: bad(x => { x.shared.photography.photos[0].day = 22; }), gone: bad(x => { delete x.shared.photography; }), second: bad(x => { x.shared.film = { remaining: 10 }; x.shared.photography.remaining = 9; }) }; }
  { const v4 = C(S); delete v4.shared.photography; v4.version = 4; const t4 = J(v4), m4 = K.migrate(v4), v3 = C(v4); delete v3.ledger; delete v3.ops; delete v3.daylog; v3.version = 3; const m3 = K.migrate(v3);
    const has = C(S); has.version = 4; const five = K.migrate(S), six = C(S); six.version = 7;
    o.mig = { four: [m4.ok, m4.migrated, m4.from, m4.state && m4.state.version, m4.state && m4.state.shared.photography, m4.state && K.validate(m4.state).ok, J(v4) === t4, m4.state && J(Object.assign(C(m4.state), { version: 6 })) === J(S)],
      three: [m3.ok, m3.from, m3.state && m3.state.version, m3.state && m3.state.shared.photography, m3.state && m3.state.ledger.map(e => e.id), m3.state && K.validate(m3.state).ok],
      fourWith: K.migrate(has).ok, five: [five.ok, five.migrated], six: K.migrate(six).ok }; }
  o.liveUntouched = J(K.active()) === J(S);
  return o; })()"""
TXT_NOW = "document.querySelector('#dialogue, #dlg, .dlg') ? document.body.innerText : document.body.innerText"
def wall(pg, hid):
    pg.click(f'.hs[data-id="{hid}"]'); board(pg, 'wall'); o = pg.evaluate("({ prints: [...document.querySelectorAll('#db [data-photo]')].map(n => [n.dataset.photo, n.textContent.replace(/\\s+/g, ' ').trim()]), text: document.getElementById('db').textContent.replace(/\\s+/g, ' ').trim() })")   # textContent: the words as written (the page shows some in capitals)
    return o
def wall_close(pg): pg.click('#db [data-act="go"]'); pg.wait_for_function("document.getElementById('db').hidden", timeout=8000); pg.wait_for_timeout(300)
def choice_texts(pg): go(pg, lambda: st(pg)['choice']); pg.wait_for_timeout(250); return pg.evaluate("[...document.querySelectorAll('.choice')].map(b => [b.dataset.option, b.querySelector('.choice-label').innerText.trim()])")
def pick(pg, option): pg.click(f'.choice[data-option="{option}"]'); pg.wait_for_timeout(350)
def saved_here(pg, g0):
    """A place at rest: its marker and the rest record that follows may be published as one save. Wait for a newer generation."""
    pg.wait_for_function("g => VoyageSave.status().state === 'SAVED' && VoyageSave.status().generation > g && !VoyageSave.status().pending", arg=g0, timeout=40000); pg.wait_for_timeout(300)
def photog(pg): return camp(pg)['shared']['photography']
def at_rest(pg, sid): scene(pg, sid, rest=True); pg.wait_for_timeout(350)
def hop(pg, hid, sid): pg.click(f'.hs[data-id="{hid}"]'); at_rest(pg, sid)
def back(pg, sid): pg.click('.hs-back'); at_rest(pg, sid)

with sync_playwright() as p:
    br = p.chromium.launch(); cx = context(br); pg = start(cx); to_bridge(pg); day23(pg, 'C', False, 'OUTER_PELAGIC'); pg.wait_for_timeout(300)
    o = pg.evaluate(RULES); FRESH = {'initial': 10, 'remaining': 10, 'photos': []}; AP = lambda t: [True, 'applied', None, t]
    ck('I Schema 5: the handoff gives one inventory of ten sheets and no photograph; the content declares the three Outer Pelagic spots, since 11-30 the one shared Day 23 spot (photo_d23_morning_watch) and, since inner V1.4, the three Sherrard Sound spots, and nothing else; the player’s view shows the same inventory',
       o['base'] == {'version': 6, 'ph': FRESH, 'sheets': 10, 'defs': ['inner_photo_ss_d24_cape_wren', 'inner_photo_ss_d24_shore_cabin', 'inner_photo_ss_d25_channel_mist', F, SUN, MIST, 'photo_d23_morning_watch'], 'view': FRESH, 'valid': True} and o['offer0'] == {'known': True, 'captured': False, 'available': True, 'reason': None, 'remaining': 10}, o['base'])
    one = o['one']
    ck('I one capture: one transaction photo:<id>, one sheet, one record with its provenance (opportunity, day, route, sheet 1); nothing else in the state changes; no assignment is used; the answer carries no state',
       one['r'] == AP('photo:' + F) and one['ph'] == {'initial': 10, 'remaining': 9, 'photos': [{'id': F, 'day': 24, 'route': 'OUTER_PELAGIC', 'sheet': 1}]} and one['ledger'] == ['handoff:24', 'photo:' + F] and one['restSame'] and one['sam'] is False and one['captain'] is False and one['valid'] and 'state' not in one['keys'], one)
    ck('I idempotent: the same capture again is ALREADY_APPLIED, the state is identical (still nine sheets, one photograph); the offer now says it is taken', one['again'] == [True, 'no_change', 'ALREADY_APPLIED', 'photo:' + F] and one['same'] and one['offer']['captured'] is True and one['offer']['available'] is False and one['offer']['reason'] == 'ALREADY_CAPTURED', (one['again'], one['offer']))
    ck('I refused without using film: another day’s spot (NOT_TODAY), an unknown id, no id, an object, a malformed id, an inherited name', [r[1:3] for r in o['refused']] == [['refused', 'NOT_TODAY']] + [['refused', 'UNKNOWN_OPPORTUNITY']] * 5, o['refused'])
    d = o['days']
    ck('I the inventory is the voyage’s: after a second photograph, a dispatch, the 10:30 watch, the settlement and the step into Day 25 it is still eight sheets and the same two photographs; work, morale and the allowance never moved because of it',
       d['d24'] == [8, [[F, 24, 'OUTER_PELAGIC', 1], [SUN, 24, 'OUTER_PELAGIC', 2]]] and d['d25'] == {'initial': 10, 'remaining': 8, 'photos': [{'id': F, 'day': 24, 'route': 'OUTER_PELAGIC', 'sheet': 1}, {'id': SUN, 'day': 24, 'route': 'OUTER_PELAGIC', 'sheet': 2}]} and d['results'] == ['HOLD2'] and d['morale'] and d['allowance'] is False and d['valid'], d)
    ck('I on Day 25 a Day 24 spot cannot be taken late; the Day 25 spot can, once, as sheet 3', o['one']['valid'] and d['lateTry'][1:3] == ['no_change', 'ALREADY_APPLIED'] and d['mist']['available'] is True and d['mistTaken'] == [AP('photo:' + MIST), 7, [[F, 24, 1], [SUN, 24, 2], [MIST, 25, 3]]], (d['lateTry'], d['mist'], d['mistTaken']))
    pk = o['pack']
    ck('I ten sheets and no more (test-only spots): ten captures use sheets 1–10, the eleventh is refused NO_FILM and nothing is replenished; another route’s spot and a malformed definition are refused; the live command knows only the content’s spots',
       pk['reasons'] == [None] * 10 + ['NO_FILM'] and pk['ph'] == [0, 10, '1,2,3,4,5,6,7,8,9,10'] and pk['valid'] and pk['inner'][1:3] == ['refused', 'OTHER_ROUTE'] and pk['bad'][1:3] == ['refused', 'UNKNOWN_OPPORTUNITY'] and pk['liveKnowsNone'][1:3] == ['refused', 'UNKNOWN_OPPORTUNITY'] and pk['liveSame'], pk)
    fg = o['forged']
    ck('I validate refuses: a count that does not match, a photograph without its transaction, the same one twice, a transaction without its photograph, more than ten sheets, a photograph from the future, from before Day 23 or from the other route, no photography state, a second inventory beside it',
       fg['ok'] and not any(fg[k] for k in ('count', 'free', 'twice', 'noPhoto', 'more', 'future', 'route', 'early', 'gone')), fg)
    mg = o['mig']
    ck('I MIGRATION 4 → 5 → 6: a Schema 4 state gets the inventory of a voyage with no photograph (ten of ten), on a copy, valid, and otherwise identical; a record that calls itself 4 but has photography is refused; the current schema is left alone; a newer schema is refused',
       mg['four'] == [True, True, 4, 6, FRESH, True, True, True] and mg['fourWith'] is False and mg['five'] == [True, False] and mg['six'] is False, mg)
    ck('I MIGRATION 3 → 4 → 5 → 6 in one pass: the ledger its state proves, and the same untouched inventory; no photograph is invented', mg['three'] == [True, 3, 6, FRESH, ['handoff:24'], True], mg['three'])
    ck('I all of this ran on copies; no page errors', o['liveUntouched'] and not pg.errs, pg.errs)
    cx.close(); br.close()

    # ══ PART II · in play, with real saves ═════════════════════════════════════════════════════════
    prof = tempfile.mkdtemp(prefix='northlight-photo-')
    def launch(): cx = p.chromium.launch_persistent_context(prof, viewport={'width': 1440, 'height': 900}, reduced_motion='reduce'); cx.add_init_script(FAULT); return cx
    def reopen():
        cx = launch(); pg = page(cx); b = boot(pg); has = pg.evaluate("!!document.querySelector('.start-card [data-sv=\"continue\"]')")
        if has: pg.click('.start-card [data-sv="continue"]'); pg.wait_for_function("Voyage.state.started === true", timeout=60000); pg.wait_for_timeout(1200)
        return cx, pg, b, has
    cx = launch(); put(cx, {}, {'voyage.d23.world': json.dumps({'mode': 'fixed', 'seed': '12345', 'hold2': 'LATENT_SLACK'})})
    pg = page(cx); prologue_to_day23(pg); day23(pg, 'C', False, 'OUTER_PELAGIC'); saved_cp(pg, 'd24_outer_open'); g0 = status(pg)['generation']; at_rest(pg, 'outer_d24_walk_bridge'); saved_here(pg, g0)
    hop(pg, 'outer_door_deck', 'outer_d24_walk_deck'); pg.click('.hs[data-id="outer_spot_fulmars"]'); t1 = choice_texts(pg); shot(pg, '01_fulmars_choice'); pick(pg, 'skip'); pg.wait_for_timeout(400); p0 = photog(pg)
    ck('II Day 24 morning, the foredeck: the photo spot asks first. "Take a Photo (Shared film left: 10)" shows the live count; skipping uses nothing and nothing is logged as taken',
       t1 == [['take', 'Take a Photo (Shared film left: 10)'], ['skip', 'Skip Photo, Return to Deck']] and p0 == FRESH and events(pg, 'photo_captured') == [], (t1, p0))
    pg.click('.hs[data-id="outer_spot_fulmars"]'); choice_texts(pg); pick(pg, 'take'); pg.wait_for_timeout(500); p1 = photog(pg)
    ck('II taken on the player’s own confirmation: one sheet, one photograph (Day 24, sheet 1), one log entry with what is left', p1 == {'initial': 10, 'remaining': 9, 'photos': [{'id': F, 'day': 24, 'route': 'OUTER_PELAGIC', 'sheet': 1}]} and [(e['id'], e['sheet'], e['remaining']) for e in events(pg, 'photo_captured')] == [(F, 1, 9)], p1)
    back(pg, 'outer_d24_walk_bridge'); hop(pg, 'outer_stairs_mess', 'outer_d24_walk_mess'); w = wall(pg, 'outer_wall_d24'); shot(pg, '02_wall_one_print'); wall_close(pg)
    ck('II the Mess wall shows the photograph actually taken and only that: its caption, its day, its sheet, and the film left', [x[0] for x in w['prints']] == [F] and 'Fulmars off the foredeck' in w['prints'][0][1] and 'Day 24' in w['prints'][0][1] and 'Sheet 1' in w['prints'][0][1] and 'Film left: 9 of 10' in w['text'], w)
    g1 = status(pg)['generation']; saved1 = status(pg)['saved']; cx.close()                              # ── closed in the middle of the free look ──
    cx, pg, b, has = reopen(); p2 = photog(pg); led2 = [e['id'] for e in camp(pg)['ledger']]; kept = p2 == p1
    ck('II closed in the middle of the free look and continued: whatever the last published save was, the inventory and the ledger agree with each other (either the photograph with its sheet and its transaction, or none of the three): nothing half-saved, no sheet lost or doubled',
       b['mode'] == 'resume' and has and ((p2 == p1 and 'photo:' + F in led2) or (p2 == FRESH and 'photo:' + F not in led2)) and pg.evaluate(f"{K}.validate({K}.active()).ok") and not pg.errs, (b['mode'], p2, led2, pg.errs))
    at_rest(pg, pg.evaluate(SCENE))
    if pg.evaluate(SCENE) != 'outer_d24_walk_bridge': back(pg, 'outer_d24_walk_bridge')
    hop(pg, 'outer_stairs_mess', 'outer_d24_walk_mess'); w0 = wall(pg, 'outer_wall_d24'); wall_close(pg); back(pg, 'outer_d24_walk_bridge')
    ck('II after that resume the wall shows exactly what the restored state holds' + (' (the print)' if kept else ' (the empty board: pushpins and an old routing note)'), ([x[0] for x in w0['prints']] == [F]) if kept else (w0['prints'] == [] and 'empty pushpins' in w0['text']), w0)
    if not kept: hop(pg, 'outer_door_deck', 'outer_d24_walk_deck'); pg.click('.hs[data-id="outer_spot_fulmars"]'); choice_texts(pg); pick(pg, 'take'); pg.wait_for_timeout(500); back(pg, 'outer_d24_walk_bridge')
    pg.click('.hs[data-id="outer_board_d24"]'); board(pg); saved_cp(pg, 'outer_d24_board'); p3 = photog(pg)
    ck('II the photograph is held once (taken again only if the resume had not kept it) and the board’s marker saves it', p3 == p1 and status(pg)['saved']['checkpoint'] == 'outer_d24_board', p3)
    cx.close()                                                                                       # ── closed after the marker ──
    cx, pg, b, has = reopen(); p4 = photog(pg); rep = pg.evaluate(f"[{K}.commitPhoto('{F}'), {K}.commitPhoto('{F}')].map(r => [r.status, r.reason])")
    ck('II closed after the marker and continued: nine sheets and the one photograph are restored exactly; taking it again is ALREADY_APPLIED and uses nothing', b['mode'] == 'resume' and has and p4 == p1 and rep == [['no_change', 'ALREADY_APPLIED']] * 2 and photog(pg) == p1 and not pg.errs, (p4, rep, pg.errs))
    board(pg); assign(pg, 'MAREK', 'HOLD2'); pg.click('#db [data-act="confirm"]'); scene(pg, 'outer_d24_results'); board(pg, 'report_end'); g2 = status(pg)['generation']; pg.click('#db [data-act="go"]'); at_rest(pg, 'outer_d24_dusk'); saved_here(pg, g2)
    hs = sorted(pg.evaluate("[...document.querySelectorAll('#scene-motion [data-id]')].map(h => h.dataset.id).filter(x => /^outer_/.test(x))"))
    pg.click('#scene-motion [data-id="outer_sam_camera"]'); go(pg, lambda: st(pg)['dlg']); pg.wait_for_timeout(1500); said = pg.evaluate("document.getElementById('dialogue').innerText"); shot(pg, '03_dusk_sam_film'); go(pg, lambda: len(shown(pg, 'outer_d24_10_sam')) == 2 and not st(pg)['dlg'])
    ck('II dusk is a place to stay: the sunset, Sam with the camera and the way to the wall; the day does not end by itself. Sam’s line gives the live count ("9 sheets") and then his line for the hold braced today',
       hs == ['outer_sam_camera', 'outer_spot_sunset', 'outer_wall_dusk'] and '9 sheets' in said and '{{' not in said and ids(shown(pg, 'outer_d24_10_sam')) == ['NL_D24_10_007', 'NL_D24_10_011'] and pg.evaluate("Voyage.state.flags.outer_sam_photo_talk_d24") is True, (hs, said[:160], shown(pg, 'outer_d24_10_sam')))
    pg.click('.hs[data-id="outer_spot_sunset"]'); t2 = choice_texts(pg); pick(pg, 'take'); pg.wait_for_timeout(500); w2 = wall(pg, 'outer_wall_dusk'); shot(pg, '04_wall_two_prints'); wall_close(pg); p5 = photog(pg)
    ck('II the sunset: the count on the button is 9, the photograph is sheet 2, the wall has both prints in the order taken and eight sheets are left', t2[0] == ['take', 'Take a Photo (Shared film left: 9)'] and t2[1][0] == 'skip' and [x[0] for x in w2['prints']] == [F, SUN] and p5['remaining'] == 8 and [x['sheet'] for x in p5['photos']] == [1, 2] and 'Film left: 8 of 10' in w2['text'], (t2, w2))
    pg.click('.hs-back'); scene(pg, 'outer_d25_morning'); saved_cp(pg, 'outer_d25_open'); at_rest(pg, 'outer_d25_walk_bridge')
    hop(pg, 'outer_stairs_mess_d25', 'outer_d25_walk_mess'); go(pg, lambda: len(shown(pg, 'outer_d25_02_mess')) == 2 and not st(pg)['dlg']); w3 = wall(pg, 'outer_wall_d25'); wall_close(pg); back(pg, 'outer_d25_walk_bridge')
    hop(pg, 'outer_door_deck_d25', 'outer_d25_walk_deck'); pg.click('.hs[data-id="outer_spot_mist"]'); t3 = choice_texts(pg); pick(pg, 'skip'); pg.wait_for_timeout(300); back(pg, 'outer_d25_walk_bridge')
    ck('II Day 25: "End Day" ended Day 24; the inventory crossed the night (eight). In the Mess Sam speaks of yesterday’s photograph because one was taken on Day 24, then Marek’s line for a locked morning; the wall still has the two prints. The morning mist is offered with the count 8 and left alone: nothing is used',
       ids(shown(pg, 'outer_d25_02_mess')) == ['NL_D25_02_002', 'NL_D25_02_005'] and [x[0] for x in w3['prints']] == [F, SUN] and t3 == [['take', 'Take a Photo (Shared film left: 8)'], ['skip', 'Skip Photo, Return']] and photog(pg) == p5 and camp(pg)['voyage']['day'] == 25, (shown(pg, 'outer_d25_02_mess'), t3))
    pg.click('.hs[data-id="outer_board_d25"]'); board(pg); pg.click('#db [data-act="confirm"]'); scene(pg, 'outer_d25_results'); board(pg, 'report_end'); pg.click('#db [data-act="go"]'); at_rest(pg, 'outer_d25_evening_bridge')
    hop(pg, 'outer_stairs_mess_eve', 'outer_d25_evening_mess'); pg.click('#scene-motion [data-id="outer_sam_film"]'); go(pg, lambda: st(pg)['dlg']); pg.wait_for_timeout(2500); said2 = pg.evaluate("document.getElementById('dialogue').innerText"); go(pg, lambda: len(shown(pg, 'outer_d25_07_sam')) == 1 and not st(pg)['dlg']); shot(pg, '05_d25_evening_mess')
    ck('II Day 25 evening in the Mess: Sam’s line for six or more sheets after the two of you talked film at sunset, with the live count 8; a full day of work, a radio window and a settlement changed nothing in the inventory',
       ids(shown(pg, 'outer_d25_07_sam')) == ['NL_D25_07_003'] and '8 sheets' in said2 and photog(pg) == p5 and [e['id'] for e in camp(pg)['ledger'] if e['type'] == 'PHOTO'] == ['photo:' + F, 'photo:' + SUN] and not pg.errs, (shown(pg, 'outer_d25_07_sam'), said2[:160], pg.errs))
    cx.close(); shutil.rmtree(prof, ignore_errors=True)
print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
