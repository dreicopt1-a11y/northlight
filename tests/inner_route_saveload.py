"""Inner V1.4 · Sherrard Sound: real browser save, close and Continue at the route's risky points.

One voyage with real saves (?save=1, a browser profile on disk; Save/Load stays off by default, DEFAULT_ON=false), played
through the real controls: prologue → Day 23 (plan A) → Sherrard Sound with the recovered-crossing fixture
(?scenario=C_RECOVER_NEXT_DAY: closed channel on Day 24, open at the Day 25 review). The browser is CLOSED and the game
continued with the start card's own Continue:
  1  GULL CUT WAITING     after the first 20-minute wait has been taken (mid-scene, between checkpoints)
  2  OVERNIGHT HOLDING    at the dusk scene at rest, with the ship held at H0 overnight
     DAY 25 REVIEW        with the morning review done and the passage choice open
  3  FRESHWATER PLAN      before confirming (after the settlement), and again after confirming (evening, at rest)
  4  DAY 26 HANDOFF       at the end of Day 25, with the handoff recorded
A save is the state at the last checkpoint (or rest point): a decision taken after it and before the next one is asked
again after Continue, never applied twice. So each check compares the resumed Campaign State byte for byte with the
published one, then plays on and checks that every wait, review, crossing, confirmation and handoff is in the ledger
exactly once, at its own time, with nothing added (no extra waiting time, no second water plan, no second handoff).
SaveGame version 1 and Campaign Schema 6 are checked on every published record. Not covered: sound, real screens."""
import json, pathlib, shutil, tempfile
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
_s3 = (HERE / 'save_load_storage.py').read_text(encoding='utf-8'); exec(_s3[:_s3.index('\nwith sync_playwright() as p:')])
_d24 = (HERE / 'day24_loop.py').read_text(encoding='utf-8'); exec(_d24[_d24.index('R = []'):_d24.index('\nwith sync_playwright() as p:')])
R = []
Q = SAVEQ + '&scenario=C_RECOVER_NEXT_DAY'
LED = lambda c: [e['id'] for e in c['ledger']]
GULL = lambda c: [i for i in LED(c) if ':gull:' in i]
def drive(pg, stop, prefer=(), n=2500):
    """Play on through the real controls until stop() holds: lines, the shared board (the plan below), results, choices."""
    for _ in range(n):
        if stop(): return
        s = st(pg); db = pg.evaluate(DB)
        if db == 'plan':
            day = pg.evaluate(f"{K}.active().voyage.day"); pg.wait_for_timeout(600)
            for c, t in ([['SAM', 'DECK_TIDY'], ['CLAIRE', 'SHORELINE_VIS'], ['CAPTAIN', '24-O1'], ['MAREK', 'HOLD2']] if day == 24 else [['CAPTAIN', 'FRESHWATER_PLAN'], ['SAM', 'COASTAL_RADIO'], ['CLAIRE', '25-O1']]): assign(pg, c, t)
            pg.click('#db [data-act="confirm"]'); pg.wait_for_timeout(500); continue
        if db in ('report_end', 'report', 'results'): pg.wait_for_timeout(600); pg.click('#db [data-act="go"]'); pg.wait_for_timeout(400); continue
        if db == 'wall': pg.click('#db [data-act="go"]'); pg.wait_for_timeout(300); continue
        if s['choice']:
            opts = pg.evaluate("[...document.querySelectorAll('.choice')].map(b => b.dataset.option)")
            pick = next((o for o in list(prefer) + ['hold', 'mess', 'skip', 'finish', 'look'] if o in opts), opts[0])
            pg.click(f'.choice[data-option="{pick}"]'); pg.wait_for_timeout(200); continue
        if s['dlg']: pg.evaluate("document.activeElement && document.activeElement.blur()"); pg.keyboard.press('Space'); pg.wait_for_timeout(60); continue
        if not s['busy'] and s['hs'] > 0:
            ids = pg.evaluate("[...document.querySelectorAll('.hs[data-id]')].map(h => h.dataset.id)")
            target = next((i for i in ids if i in ('inner_board_d24', 'inner_board_d25', 'inner_night_log')), None)
            if target: pg.click(f'.hs[data-id="{target}"]'); pg.wait_for_timeout(300); continue
            if pg.query_selector('.hs-back'): pg.click('.hs-back'); pg.wait_for_timeout(300); continue
        pg.wait_for_timeout(80)
    raise RuntimeError('stuck ' + json.dumps(st(pg)) + ' scene=' + pg.evaluate(SCENE))
def resumed_from(r, s):
    """r (read after Continue, while the resumed scene list goes on) is the published s plus only the steps that list takes
    next: everything outside the route's passage record is byte-identical, and the published ledger is an unchanged prefix."""
    strip = lambda c: {k: v for k, v in c.items() if k not in ('ledger', 'route_state')}
    return strip(r) == strip(s) and r['ledger'][:len(s['ledger'])] == s['ledger']
def options(pg):   # advance the lines until the next choice is on screen, then read it (nothing is picked here)
    for _ in range(600):
        s = st(pg)
        if s['choice']: pg.wait_for_timeout(250); return pg.evaluate("[...document.querySelectorAll('.choice')].map(b => b.dataset.option)")
        if s['dlg']: pg.evaluate("document.activeElement && document.activeElement.blur()"); pg.keyboard.press('Space')
        pg.wait_for_timeout(80)
    raise RuntimeError('no choice ' + json.dumps(st(pg)) + ' scene=' + pg.evaluate(SCENE))
def pick(pg, o): options(pg); pg.click(f'.choice[data-option="{o}"]'); pg.wait_for_timeout(250)
def published(pg):
    e = env_of(prod(pg)); return {'save_version': e['save_version'], 'schema': e['campaign']['version'], 'cursor': e['cursor'], 'campaign': e['campaign']}

with sync_playwright() as p:
    prof = tempfile.mkdtemp(prefix='northlight-inner-sl-')
    def launch(): cx = p.chromium.launch_persistent_context(prof, viewport={'width': 1440, 'height': 900}, reduced_motion='reduce'); cx.add_init_script(FAULT); return cx
    def reopen():
        cx = launch(); pg = page(cx, q=Q); b = boot(pg); has = pg.evaluate("!!document.querySelector('.start-card [data-sv=\"continue\"]')")
        if has: pg.click('.start-card [data-sv="continue"]'); pg.wait_for_function("Voyage.state.started === true", timeout=60000); pg.wait_for_timeout(1500)
        return cx, pg, b, has
    cx = launch(); put(cx, {}, {'voyage.d23.world': json.dumps({'mode': 'fixed', 'seed': '12345', 'hold2': 'LATENT_SLACK'})})
    pg = page(cx, q=Q); prologue_to_day23(pg); day23(pg, 'A', False, 'SHERRARD_SOUND'); saved_cp(pg, 'd24_inner_open')
    ck('0 Save/Load is used only because this page asks for it (?save=1): the build default stays off', pg.evaluate("VoyageSave.status().enabled") is True and 'const DEFAULT_ON = false;' in (HERE.parent / 'src/core/save.js').read_text(encoding='utf-8'), status(pg))

    # ── 1 · during the Gull Cut waits ───────────────────────────────────────────────────────────────────
    drive(pg, lambda: pg.evaluate(SCENE) == 'inner_d24_gull' and st(pg)['choice'])
    saved_cp(pg, 'inner_d24_gull'); s1 = published(pg)
    pick(pg, 'wait1'); pg.wait_for_function(f"{K}.active().ledger.some(e => e.id === 'd24:gull:wait_1')", timeout=20000); options(pg); before1 = camp(pg)
    ck('1 Gull Cut: the record published at the scene\'s checkpoint is SaveGame 1 / Campaign Schema 6, cursor at the marker inner_d24_gull, the Day 24 work settled and no passage step yet; the first wait (16:20 → 16:40) is then taken on screen',
       s1['save_version'] == 1 and s1['schema'] == 6 and s1['cursor']['checkpoint'] == 'inner_d24_gull' and LED(s1['campaign'])[-1] == 'd24:settle:afternoon' and GULL(s1['campaign']) == []
       and GULL(before1) == ['d24:gull:arrive', 'd24:gull:wait_1'] and before1['route_state']['SHERRARD_SOUND']['gull']['minute'] == 24 * 1440 + 1000, [s1['cursor'], GULL(before1)])
    cx.close()                                                                            # ── closed while waiting ──
    cx, pg, b, has = reopen(); r1 = camp(pg)
    ck('1 closed while waiting, then Continue: the Campaign State is the published one (history, evidence, task stages, commitments, day log byte-identical; the resumed scene goes on with the arrival at H0 only); the wait taken after the checkpoint is not in it, so nothing is counted twice',
       b['mode'] == 'resume' and has and resumed_from(r1, s1['campaign']) and GULL(r1) in ([], ['d24:gull:arrive']) and not pg.errs, (b['mode'], has, GULL(r1), pg.errs))
    o = options(pg); pick(pg, 'wait1'); o2 = options(pg); pick(pg, 'wait2'); o3 = options(pg); pick(pg, 'hold')
    pg.wait_for_function(f"{K}.active().ledger.some(e => e.id === 'd24:gull:hold')", timeout=20000); g = camp(pg)['route_state']['SHERRARD_SOUND']['gull']
    ck('1 after Continue the passage is decided again from the same state: arrival once, each wait once (16:40, 17:00, never a third 20 minutes), the overnight hold once; the ship at H0 with the review set for Day 25 07:30; three bridge checks recorded once each',
       o == ['wait1', 'review'] and o2 == ['wait2', 'review'] and o3 == ['review', 'hold'] and GULL(camp(pg)) == ['d24:gull:arrive', 'd24:gull:wait_1', 'd24:gull:wait_2', 'd24:gull:hold']
       and g['minute'] == 24 * 1440 + 1020 and g['waits'] == 2 and g['phase'] == 'HELD' and g['node'] == 'H0_HOLDING' and g['next_review'] == 25 * 1440 + 450 and len(g['evidence']) == 3, [o, o2, o3, GULL(camp(pg)), g['minute']])

    # ── 2 · overnight holding (dusk, at rest) and the Day 25 morning review ────────────────────────────────
    drive(pg, lambda: pg.evaluate(SCENE) == 'inner_d24_dusk_plain' and not st(pg)['busy'] and not st(pg)['dlg'] and st(pg)['hs'] > 0)
    settle_rest(pg); s2 = published(pg); cx.close()                                       # ── closed at dusk, held at H0 ──
    cx, pg, b, has = reopen(); r2 = camp(pg)
    ck('2 closed at dusk while held overnight, then Continue: back in the same dusk scene, the Campaign State identical to the published one (H0, phase HELD, 17:00, next review Day 25 07:30; Day 24 still open)',
       b['mode'] == 'resume' and r2 == s2['campaign'] and pg.evaluate(SCENE) == 'inner_d24_dusk_plain' and s2['campaign']['route_state']['SHERRARD_SOUND']['gull']['phase'] == 'HELD' and s2['campaign']['voyage']['day'] == 24 and not pg.errs, (pg.evaluate(SCENE), pg.errs))
    drive(pg, lambda: pg.evaluate(SCENE) == 'inner_d25_morning' and st(pg)['choice'])
    s3 = published(pg); o = options(pg); before3 = camp(pg)
    ck('2 Day 25: the night was entered once (advance:25); the morning record is published at its checkpoint before the review; on screen the 07:10 broadcast is logged, the review is done (07:30) and the passage choice is open',
       LED(s3['campaign']).count('advance:25') == 1 and s3['cursor']['checkpoint'] == 'inner_d25_open' and 'd25:gull:review' not in LED(s3['campaign']) and 'd25:gull:review' in LED(before3) and o == ['proceed', 'hold'], [s3['cursor'], o])
    cx.close()                                                                            # ── closed at the open passage choice ──
    cx, pg, b, has = reopen(); r3 = camp(pg); pick(pg, 'proceed')
    drive(pg, lambda: pg.evaluate(SCENE) == 'inner_d25_walk_bridge')
    c4 = camp(pg); g = c4['route_state']['SHERRARD_SOUND']['gull']
    ck('2 closed at the review and continued: the state is the published morning state; the review, the 07:10 broadcast and the gazetteer are recorded once each; PROCEED once (X0 08:10); nothing of Day 24 is repeated',
       resumed_from(r3, s3['campaign']) and [i for i in LED(c4) if i.startswith('d25:')] == ['d25:localradio:e25_local_01', 'd25:localradio:e25_alias', 'd25:gull:review', 'd25:gull:proceed'] and g['exit_minute'] == 25 * 1440 + 490 and not pg.errs, LED(c4))

    # ── 3 · freshwater plan: before and after the confirmation ─────────────────────────────────────────────
    drive(pg, lambda: pg.evaluate(SCENE) == 'inner_d25_results' and st(pg)['choice'])
    saved_cp(pg, 'inner_d25_settled'); s5 = published(pg); F5 = s5['campaign']['cores']['FRESHWATER_PLAN']['plan']; o = options(pg); cx.close()   # ── closed before confirming ──
    cx, pg, b, has = reopen(); r5 = camp(pg)
    ck('3 closed before confirming, then Continue: the published settlement is the state (W0 at 08:55 before the board, settled once, the plan verified with one feasible plan, nothing confirmed, no water debited); the settlement is not run again',
       r5 == s5['campaign'] and LED(r5).count('d25:settle:afternoon') == 1 and 'd25:gull:onward' in LED(r5) and F5['state'] == 'VERIFIED_SINGLE_PLAN' and F5['feasible'] == ['WIDER_MARGIN'] and F5['confirmed'] is None and o == ['confirm_wider', 'leave'] and not pg.errs, [F5['state'], o])
    pick(pg, 'confirm_wider'); drive(pg, lambda: pg.evaluate(SCENE) == 'inner_d25_evening_bridge' and not st(pg)['busy'] and not st(pg)['dlg'] and st(pg)['hs'] > 0)
    settle_rest(pg); s6 = published(pg); cx.close()                                        # ── closed after confirming ──
    cx, pg, b, has = reopen(); r6 = camp(pg); F6 = r6['cores']['FRESHWATER_PLAN']
    ck('3 closed after confirming (evening, at rest), then Continue: confirmed once (WIDER_MARGIN, version 1, the cleaning batch deferred and still pending, actual debit 0), the Core resolved, not asked again',
       r6 == s6['campaign'] and LED(r6).count('d25:water:confirm') == 1 and F6['resolved'] is True and F6['plan']['confirmed'] == {'mode': 'WIDER_MARGIN', 'version': 1, 'batch_deferred': True, 'actual_debit_l': 0} and F6['plan']['batch']['status'] == 'DEFERRED_PENDING'
       and pg.evaluate(SCENE) == 'inner_d25_evening_bridge' and not pg.errs, F6['plan']['confirmed'])

    # ── 4 · Day 25 completion and the Day 26 handoff ─────────────────────────────────────────────────────
    drive(pg, lambda: pg.evaluate(SCENE) == 'inner_d25_log' and pg.evaluate(f"{K}.active().ledger.some(e => e.id === 'd25:handoff:d26')") and not st(pg)['dlg'] and pg.evaluate("!document.getElementById('title').hidden"))
    saved_cp(pg, 'inner_d25_log'); s7 = published(pg); d26a = camp(pg)['route_state']['SHERRARD_SOUND']['d26']; cx.close()   # ── closed at the end of Day 25 ──
    cx, pg, b, has = reopen(); r7 = camp(pg)
    drive(pg, lambda: pg.evaluate(f"{K}.active().ledger.some(e => e.id === 'd25:handoff:d26')") and pg.evaluate("!document.getElementById('title').hidden") and not st(pg)['dlg'])
    c8 = camp(pg); d26b = c8['route_state']['SHERRARD_SOUND']['d26']
    ck('4 closed at the end of Day 25, then Continue: the resumed state is the one published at the log\'s checkpoint; the handoff is recorded once (d25:handoff:d26), with the same Day 26 obligations as before the close (passage, deferred cleaning, deck, water; no lost prep window on this voyage, no delay applied)',
       resumed_from(r7, s7['campaign']) and LED(c8).count('d25:handoff:d26') == 1 and d26b == d26a and d26b['water']['batch'] == 'DEFERRED_PENDING' and d26b['lost_prep_window'] is None and d26b['passage']['node'] == 'W0_CAPE_VIEW' and not pg.errs, d26b)
    ck('4 across the whole voyage every one-time step is in the ledger once and in order; SaveGame 1 and Campaign Schema 6 on every published record',
       len(LED(c8)) == len(set(LED(c8))) and all(x['save_version'] == 1 and x['schema'] == 6 for x in (s1, s2, s3, s5, s6, s7)), LED(c8))
    cx.close(); shutil.rmtree(prof, ignore_errors=True)
print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
