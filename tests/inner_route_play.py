"""Inner V1.4 · Sherrard Sound Days 24–25 played through the real controls (scenes, the shared board, choices, results).

A real Day 23 is played on the board, Sherrard Sound is committed and Day 24 entered by the existing button. Each run then
plays the route to the end of this build (the Captain's log of Day 25) and checks what was SAID (the string ids of the
lines actually shown, in order), what was DONE (the Campaign State's ledger and records) and that nothing shown carries an
unresolved value, a developer code or another route's text.
  A_NORMAL (English)  the straight passage at 16:20; Cape Wren at dusk with the photograph taken; Day 25 board with 25-O2
                      (Sam's optimized stowing left the ledger unsynced); the freshwater plan confirmed; the Day 26 handoff.
  C_RECOVER (English) two waits, the overnight hold, the 07:30 review, the crossing (X0 08:10) and W0 at 08:55 before the
                      dispatch: the Cape is in view on Day 25 but the Day 24 dusk photograph is never offered.
  C_PERSIST (Chinese) held through Day 25: no forecast, the water verification stays incomplete; the log says so.
  DUAL (plan C, Chinese) both repairs open into Day 25: Marek's choice, the overdue sea-chest and the lost prep window.
Not covered: sound, real screens, save and reload inside the route (Save/Load is off by default)."""
import json, pathlib
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
exec(open(HERE / '_helpers.py').read())
_src = (HERE / 'inner_route_state.py').read_text(encoding='utf-8'); exec(_src[_src.index('def play('):_src.index('ROUTE_OPS =')])
R = []
DB = "(() => { const d = document.getElementById('db'); return d && !d.hidden ? d.dataset.mode : null; })()"
SPOKEN = "d => Voyage.log.events.filter(e => e.type === 'line_shown' && e.dialogue === d).map(e => { const l = Voyage.content.dialogues[d][e.line]; return l ? (l.src || l.id) : String(e.line); })"
DEFAULT_PICK = ['proceed', 'confirm', 'keep', 'confirm_wider', 'hold', 'cape', 'mess', 'skip', 'finish', 'look']

def run(br, plan, scenario, lang, d24, d25, prefer=(), photos=()):
    cx, pg, errs = play(br, plan, 'SHERRARD_SOUND', lang)
    if scenario: pg.evaluate("s => history.replaceState(null, '', location.pathname + '?scenario=' + s + location.hash)", scenario)
    out = {'boards': {}, 'reports': {}, 'choices': [], 'seen': [], 'capeAt': {}, 'hotspots': {}}
    for _ in range(3000):
        if pg.evaluate("Voyage.state.scene") == 'inner_d25_log' and pg.evaluate("!document.getElementById('title').hidden") and not st(pg)['dlg']: break
        s = st(pg); db = pg.evaluate(DB); sid = pg.evaluate("Voyage.state.scene")
        if db == 'plan':
            day = pg.evaluate("VoyageCampaign.active().voyage.day"); pg.wait_for_timeout(600)
            out['boards'][day] = {'cards': pg.evaluate("[...document.querySelectorAll('#db [data-task-card]')].map(n => n.dataset.taskCard)"), 'text': pg.evaluate("document.getElementById('db').innerText.replace(/\\s+/g, ' ')"),
                                  'lock': pg.evaluate("(document.querySelector('#db [data-lock]') || { dataset: {} }).dataset.lock || null"), 'cape': pg.evaluate("VoyageDayFlow.select('cape')"), 'capephoto': pg.evaluate("VoyageDayFlow.select('capephoto')")}
            for c, t in (d24 if day == 24 else d25):
                if pg.query_selector(f'#db [data-choose="{t}"]'): pg.click(f'#db [data-choose="{t}"]'); pg.wait_for_timeout(150); continue
                if pg.evaluate(f"!!document.querySelector('#db .cb-crew[data-crew=\"{c}\"][aria-disabled=\"true\"]')"): continue
                pg.click(f'#db .cb-crew[data-crew="{c}"]'); pg.wait_for_timeout(80); pg.click(f'#db button.cb-slot[data-task="{t}"] >> nth=0'); pg.wait_for_timeout(120)
            pg.click('#db [data-act="confirm"]'); pg.wait_for_timeout(500); continue
        if db in ('report_end', 'report', 'results'):
            pg.wait_for_timeout(600); day = pg.evaluate("VoyageCampaign.active().voyage.day")
            out['reports'][day] = {'text': pg.evaluate("document.getElementById('db').innerText.replace(/\\s+/g, ' ')"), 'rows': pg.evaluate("[...document.querySelectorAll('#db [data-result]')].map(n => [n.dataset.result, n.dataset.outcome])")}
            pg.click('#db [data-act="go"]'); pg.wait_for_timeout(400); continue
        if db == 'wall': pg.click('#db [data-act="go"]'); pg.wait_for_timeout(300); continue
        if s['choice']:
            opts = pg.evaluate("[...document.querySelectorAll('.choice')].map(b => b.dataset.option)")
            pick = next((o for o in list(prefer) + DEFAULT_PICK if o in opts), opts[0]); out['choices'].append([sid, opts, pick])
            pg.click(f'.choice[data-option="{pick}"]'); pg.wait_for_timeout(200); continue
        if s['dlg']:
            t = pg.evaluate("(() => { const d = document.getElementById('dialogue').cloneNode(true); d.querySelectorAll('button, nav, .dlg-tools, .dlg-actions').forEach(n => n.remove()); return d.innerText.trim(); })()")
            if out['seen'] and t.startswith(out['seen'][-1]): out['seen'][-1] = t
            elif not out['seen'] or out['seen'][-1] != t: out['seen'].append(t)
            pg.evaluate("document.activeElement && document.activeElement.blur()"); pg.keyboard.press('Space'); pg.wait_for_timeout(60); continue
        if not s['busy'] and s['hs'] > 0:
            ids = pg.evaluate("[...document.querySelectorAll('.hs[data-id]')].map(h => h.dataset.id)"); out['hotspots'].setdefault(sid, ids)
            spot = next((h for h in photos if h in ids and not out.get('took_' + h)), None)
            if spot: out['took_' + spot] = True; pg.click(f'.hs[data-id="{spot}"]'); pg.wait_for_timeout(300); continue
            if sid in ('inner_d24_walk_bridge', 'inner_d25_walk_bridge') and photos:   # visit the deck once (photo spots)
                door = 'inner_door_deck' if sid == 'inner_d24_walk_bridge' else 'inner_door_deck_d25'
                if not out.get('door_' + door): out['door_' + door] = True; pg.click(f'.hs[data-id="{door}"]'); pg.wait_for_timeout(300); continue
            target = next((i for i in ids if i in ('inner_board_d24', 'inner_board_d25', 'inner_night_log')), None)
            if target: pg.click(f'.hs[data-id="{target}"]'); pg.wait_for_timeout(300); continue
            if pg.query_selector('.hs-back'): pg.click('.hs-back'); pg.wait_for_timeout(300); continue
        pg.wait_for_timeout(80)
    else: raise RuntimeError('stuck ' + json.dumps(st(pg)) + ' ' + pg.evaluate("Voyage.state.scene"))
    pg.wait_for_timeout(600)
    a = pg.evaluate("VoyageCampaign.active()")
    out.update({'errs': errs, 'ledger': [e['id'] for e in a['ledger']], 'state': a, 'title': pg.evaluate("document.getElementById('title').innerText.replace(/\\s+/g, ' ')"),
                'lines': {d: pg.evaluate(SPOKEN, d) for d in pg.evaluate("Object.keys(Voyage.content.dialogues).filter(k => k.startsWith('inner_'))")},
                'visited': pg.evaluate("Voyage.log.events.filter(e => e.type === 'scene_enter').map(e => e.scene).filter((x, i, l) => l.indexOf(x) === i)"),
                'photos': [x['id'] for x in a['shared']['photography']['photos']], 'film': a['shared']['photography']['remaining'],
                'warns': pg.evaluate("(window.__warns || [])")})
    out['bad'] = [t for t in out['seen'] + [b['text'] for b in out['boards'].values()] + [r['text'] for r in out['reports'].values()] if any(x in t for x in ('{{', 'undefined', 'null', 'NaN', '`', 'DEV NOTE', 'outer_', '24-C3', '25-O2 ·'))]
    cx.close()
    (OUT / f'inner_route_play_{plan}_{scenario or "A_NORMAL"}_{lang}.json').write_text(json.dumps({k: v for k, v in out.items() if k != 'state'}, ensure_ascii=False, indent=1), encoding='utf-8')
    return out
BAD_SEEN = lambda o: not o['bad'] and not o['errs']

with sync_playwright() as p:
    br = p.chromium.launch()
    # ── A_NORMAL, English: the Cape photograph is taken ──
    A = run(br, 'A', '', 'en', [['SAM', 'DECK_TIDY'], ['CLAIRE', 'SHORELINE_VIS'], ['CAPTAIN', '24-O1'], ['MAREK', 'HOLD2']], [['CAPTAIN', 'FRESHWATER_PLAN'], ['SAM', 'COASTAL_RADIO'], ['CLAIRE', '25-O1']],
            prefer=['take'], photos=['inner_spot_cape'])
    L = A['lines']
    ck('A_NORMAL the whole route is played from d24_inner to the end card of Day 25, through every mandatory scene in order; no page error, no unresolved value, developer code or other route\'s text shown',
       [x for x in A['visited'] if x.startswith('inner_') or x == 'd24_inner'][:3] == ['d24_inner', 'inner_d24_dawn', 'inner_d24_handover'] and A['visited'][-1] == 'inner_d25_log'
       and all(x in A['visited'] for x in ('inner_d24_board', 'inner_d24_1400', 'inner_d24_results', 'inner_d24_gull', 'inner_d24_summary', 'inner_d24_dusk', 'inner_d24_night', 'inner_d25_morning', 'inner_d25_board', 'inner_d25_1400', 'inner_d25_results', 'inner_d25_evening_bridge'))
       and 'END OF THIS BUILD' in A['title'].upper() and BAD_SEEN(A), [A['visited'], A['errs'], A['bad'][:3]])
    ck('A_NORMAL the ledger is the voyage: briefing, dispatch, settlement, the passage (arrive, proceed, onward), the night, the 07:10 broadcast and the gazetteer, the 10:40 update, the settlement, the water plan, the Day 26 handoff; the Cape photograph',
       A['ledger'] == ['handoff:24', 'd24:briefing:0745', 'd24:dispatch:morning', 'd24:settle:afternoon', 'd24:gull:arrive', 'd24:gull:proceed', 'd24:gull:onward', 'photo:inner_photo_ss_d24_cape_wren', 'advance:25', 'd25:localradio:e25_local_01', 'd25:localradio:e25_alias', 'd25:dispatch:morning', 'd25:localradio:e25_local_02', 'd25:settle:afternoon', 'd25:water:confirm', 'd25:handoff:d26']
       and A['photos'] == ['inner_photo_ss_d24_cape_wren'], A['ledger'])
    ck('A_NORMAL D24-02 by Day 23 (Hold 2 inspected and open, sea-chest signed): Jonas, the Captain, Jonas, the margin, Jonas leaves; Claire on the quiet radio (DEC-05), Sam on the 6 mm looseness, Marek, Claire on the deck gear; never the "only reassignment" line',
       L['inner_d24_02_jonas'] == ['NL_SS_D24_02_001', 'NL_SS_D24_02_002', 'NL_SS_D24_02_003', 'NL_SS_D24_02_011', 'NL_D24_02_002'] and L['inner_d24_02_crew'] == ['NL_SS_D24_02_004', 'NL_SS_D24_02_006', 'NL_D24_02_007', 'NL_SS_D24_02_010']
       and 'NL_D24_02_010' not in json.dumps(L), [L['inner_d24_02_jonas'], L['inner_d24_02_crew']])
    b24 = A['boards'][24]
    ck('A_NORMAL the Day 24 board is the frozen board: Hold 2, Deck, Shoreline, then 24-O1 and 24-O3 (no 24-O2: no unverified repair parts open; five at most), with the package\'s card titles and no developer code',
       b24['cards'] == ['HOLD2', 'DECK_TIDY', 'SHORELINE_VIS', '24-O1', '24-O3'] and all(x in b24['text'] for x in ('Non-Essential Deck Gear Stowing', 'Shoreline & Local Visibility Log', 'Coastal Observation Gear Check', 'Handover Log Timestamp Audit')) and '(24-' not in b24['text'], b24)
    ck('A_NORMAL D24-05 (14:00): Marek on Hold 2, work in progress only (bracing under way; nothing signed); D24-06 by the settled day: Marek\'s solo sign-off from Sam\'s note (Sam was on deck, never placed in Hold 2), Sam\'s optimized stowing, the shoreline by Claire, 24-O1 by the Captain',
       L['inner_d24_05_progress'] == ['NL_SS_D24_05_007', 'NL_SS_D24_05_009', 'NL_SS_D24_05_010']
       and L['inner_d24_06_results'] == ['NL_SS_D24_06_047', 'NL_SS_D24_06_048', 'NL_D24_08_009', 'NL_SS_D24_06_008', 'NL_SS_D24_06_013', 'NL_SS_D24_06_014', 'NL_SS_OP_D24_O1_INTRO', 'NL_SS_OP_D24_O1_CAP'], [L['inner_d24_05_progress'], L['inner_d24_06_results']])
    ck('A_NORMAL D24-07 Gull Cut at 16:20: the shoreline notes (Claire), the check supports passage, the 20-minute wait is offered, the status line; PROCEED (approach, transit, exit); then W0 at 17:45',
       L['inner_d24_07_arrive'] == ['NL_SS_D24_07_001', 'NL_SS_D24_07_002'] and L['inner_d24_07_status'] == ['NL_SS_D24_07_027', 'NL_SS_D24_07_025', 'NL_SS_D24_07_004'] and ['inner_d24_gull', ['proceed', 'wait1', 'review'], 'proceed'] in A['choices']
       and A['state']['route_state']['SHERRARD_SOUND']['gull']['events'][-1]['end'] == 24 * 1440 + 1065, [L['inner_d24_07_status'], A['choices']])
    ck('A_NORMAL D24-08/09: Claire\'s summary (repairs clear, deck cleared); the way out is Cape Wren at dusk (Day 24 at W0); the lighthouse, Claire, Marek; the photograph is taken by the player\'s own choice (one sheet: 9 left)',
       L['inner_d24_08_summary'] == ['NL_SS_D24_08_001'] and ['inner_d24_summary', ['cape'], 'cape'] in A['choices'] and L['inner_d24_09_cape'] == ['NL_SS_D24_09_001', 'NL_D24_10_002', 'NL_D24_10_003']
       and any(c[0] == 'inner_d24_dusk' and c[2] == 'take' for c in A['choices']) and A['film'] == 9, [L['inner_d24_08_summary'], A['choices'], A['film']])
    b25 = A['boards'][25]
    ck('A_NORMAL Day 25: the night at W0 (the Cape\'s light astern); the briefing with Marek free; the Day 25 board offers 25-O2 because Sam\'s stowing moved gear and left the ledger unsynced; the Cape is still physically in view, but no Day 24 photo opportunity exists on Day 25',
       L['inner_d24_10_jonas'][0] == 'NL_SS_D24_10_001' and L['inner_d25_01_brief'] == ['NL_D25_01_002', 'NL_D25_01_003', 'NL_SS_D25_01_002', 'NL_SS_D25_01_003']
       and b25['cards'] == ['FRESHWATER_PLAN', 'COASTAL_RADIO', '25-O1', '25-O3', '25-O2'] and b25['cape'] is True and b25['capephoto'] is False, b25)
    ck('A_NORMAL D25-05: the Captain\'s verified water (60 h basis: NORMAL 200 L, deferred 260 L, target 120 L, shown as numbers), Sam\'s radio watch with the alias and the 10:40 update, 25-O1 by Claire; the player keeps the normal plan, which closes the Core (no water debited)',
       L['inner_d25_05_results'] == ['NL_SS_D25_05_006', 'NL_SS_D25_05_011', 'NL_SS_D25_05_034', 'NL_SS_D25_05_023', 'NL_SS_D25_05_024', 'NL_SS_OP_D25_O1_INTRO', 'NL_SS_OP_D25_O1_CLA']
       and any('normal: 200 L' in t and 'deferred: 260 L' in t and 'Target: 120 L' in t for t in A['seen']) and ['inner_d25_results', ['keep', 'defer', 'leave'], 'keep'] in A['choices']
       and A['state']['cores']['FRESHWATER_PLAN']['plan']['confirmed'] == {'mode': 'NORMAL', 'version': 1, 'batch_deferred': False, 'actual_debit_l': 0}, L['inner_d25_05_results'])
    ck('A_NORMAL D25-08: the log with every summary filled from the state, the clean-board line (repairs, deck and water signed off, the passage made), the closing line; the Day 26 handoff is recorded once with its obligations',
       L['inner_d25_08_log'] == ['NL_SS_D25_08_001', 'NL_SS_D25_08_002', 'NL_SS_D25_08_003', 'NL_SS_D25_08_004', 'NL_SS_D25_08_005', 'NL_SS_D25_08_006', 'NL_SS_D25_08_011', 'NL_D25_08_011']
       and any('Gull Cut Transit: passed' in t for t in A['seen']) and A['state']['route_state']['SHERRARD_SOUND']['d26']['passage']['node'] == 'W0_CAPE_VIEW', L['inner_d25_08_log'])
    # ── C_RECOVER_NEXT_DAY, English ──
    C = run(br, 'A', 'C_RECOVER_NEXT_DAY', 'en', [['SAM', 'DECK_TIDY'], ['CLAIRE', 'SHORELINE_VIS'], ['CAPTAIN', '24-O1'], ['MAREK', 'HOLD2']], [['CAPTAIN', 'FRESHWATER_PLAN'], ['SAM', 'COASTAL_RADIO'], ['CLAIRE', '25-O1']], prefer=['wait1', 'wait2'])
    L = C['lines']
    ck('C_RECOVER Gull Cut: wait (16:40), wait (17:00), then only review or the overnight hold (no third wait); each wait has Claire\'s "still not enough"; holding names the 07:30 review and the delay; no Cape at dusk (not transited)',
       [c[1:] for c in C['choices'] if c[0] == 'inner_d24_gull'] == [[['wait1', 'review'], 'wait1'], [['wait2', 'review'], 'wait2'], [['review', 'hold'], 'hold']]
       and L['inner_d24_07_decide'] == ['0wait1.0', '0wait1.3', '0wait2.0', '0wait2.3', '0hold.0', '0hold.1'] and L['inner_d24_09_plain'] == ['NL_SS_D24_09_012'] and 'inner_d24_dusk' not in C['visited'] and BAD_SEEN(C), [C['choices'], L.get('inner_d24_09_plain')])
    ck('C_RECOVER Day 25: the held morning, the 07:30 review (both marks visible again), PROCEED: X0 at 08:10, the briefing, W0 at 08:55 before the 09:00 board; the Cape is in view at the board but its Day 24 photograph is not offered on Day 25 and nothing was granted',
       L['inner_d25_01_open'] == ['NL_SS_D25_01_005'] and L['inner_d25_01_review'] == ['NL_SS_D25_01_006', '1proceed.0'] and C['ledger'][C['ledger'].index('advance:25') + 1:C['ledger'].index('d25:dispatch:morning')] == ['d25:localradio:e25_local_01', 'd25:localradio:e25_alias', 'd25:gull:review', 'd25:gull:proceed', 'd25:gull:onward']
       and C['boards'][25]['cape'] is True and C['boards'][25]['capephoto'] is False and C['photos'] == [] and 'photo:inner_photo_ss_d24_cape_wren' not in C['ledger'], [L['inner_d25_01_review'], C['ledger']])
    ck('C_RECOVER water: the forecast from the 08:10 crossing (75.2 h) leaves one workable plan, the wider margin (63.5 / 123.5 L): the summary names it and only it is confirmable; confirming defers the cleaning batch; the log says so',
       L['inner_d25_05_water'] == ['NL_SS_D25_05_031'] and ['inner_d25_results', ['confirm_wider', 'leave'], 'confirm_wider'] in C['choices'] and any('123.5 L' in t and 'wider-margin' in t for t in C['seen'])
       and C['state']['cores']['FRESHWATER_PLAN']['plan']['batch']['status'] == 'DEFERRED_PENDING' and any('cleaning batch deferred' in t for t in C['seen']), [L['inner_d25_05_water'], C['choices']])
    # ── C_PERSIST_NEXT_DAY, Chinese ──
    P = run(br, 'A', 'C_PERSIST_NEXT_DAY', 'zh', [['SAM', 'DECK_TIDY'], ['CLAIRE', 'SHORELINE_VIS'], ['CAPTAIN', '24-O1'], ['MAREK', 'HOLD2']], [['CAPTAIN', 'FRESHWATER_PLAN'], ['SAM', 'COASTAL_RADIO'], ['CLAIRE', '25-O1']])
    L = P['lines']
    ck('C_PERSIST (Chinese): the 07:30 review offers only to stay on hold; the water verification stays incomplete (no forecast: nothing projected, no plan to confirm); the log is the held log (still outside Gull Cut, water open) with its own closing line',
       [c[1:] for c in P['choices'] if c[0] == 'inner_d25_morning'] == [[['hold'], 'hold']] and 'NL_SS_D25_05_022' in L['inner_d25_05_results'] and not L.get('inner_d25_05_water')
       and L['inner_d25_08_log'] == ['NL_SS_D25_08_012', 'NL_SS_D25_08_002', 'NL_SS_D25_08_003', 'NL_SS_D25_08_004', 'NL_SS_D25_08_005', 'NL_SS_D25_08_006', 'NL_SS_D25_08_009', 'NL_SS_D25_08_013']
       and P['state']['route_state']['SHERRARD_SOUND']['d26']['passage']['phase'] == 'HELD' and BAD_SEEN(P) and any('第 26 天 船时 07:30' in t for t in P['seen']), [P['choices'], L['inner_d25_08_log'], P['bad'][:2]])
    # ── plan C: both repairs open, Chinese ──
    D = run(br, 'C', '', 'zh', [['MAREK', '24-O1'], ['SAM', 'DECK_TIDY'], ['CLAIRE', 'SHORELINE_VIS']], [['MAREK', 'HOLD2'], ['CAPTAIN', 'FRESHWATER_PLAN'], ['CLAIRE', 'COASTAL_RADIO'], ['SAM', '25-O1']])
    L = D['lines']
    ck('DUAL (Chinese): Day 24 board Hold 2, sea-chest, Deck, Shoreline and one candidate; Day 25 LOCKED_DUAL_CHOOSE (Marek told both are due); the player chooses Hold 2; the sea-chest is said to be overdue (named) and Day 26 inherits it with the lost prep window',
       D['boards'][24]['cards'] == ['HOLD2', 'SEA_CHEST', 'DECK_TIDY', 'SHORELINE_VIS', '24-O1'] and D['boards'][25]['lock'] == 'dual' and 'NL_D25_01_006' in L['inner_d25_01_brief']
       and 'NL_D25_06_007' in L['inner_d25_05_results'] and any('海底门' in t and '逾期' in t for t in D['seen'])
       and D['state']['route_state']['SHERRARD_SOUND']['d26']['lost_prep_window']['deferred_core'] == 'SEA_CHEST' and BAD_SEEN(D), [D['boards'][25]['lock'], L['inner_d25_05_results'], D['bad'][:2]])
    br.close()
print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
