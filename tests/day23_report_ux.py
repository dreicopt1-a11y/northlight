"""Day 23 afternoon: the 14:00 work report, the Hold 2 evidence link and the 14:10 reassignment page [UX 11-23].

Presentation only. Checks that the report shows what each branch really reported (never a finding nobody made), that a
card can be opened and closed without losing the place, the focus or an unconfirmed change, that "new" marks and the
two counts come from one source, that both choices are shown with the same weight, and that the decisions still settle
exactly as the recorded baseline says."""
import json, pathlib
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
exec(open(HERE / '_helpers.py').read())
BASE = json.loads((HERE / 'baseline' / 'day23_settlement.json').read_text())
NO_HOLD2 = [('MAREK', 'SEA_CHEST'), ('CLAIRE', 'MF_RADIO'), ('CAPTAIN', 'WX_LOG')]
def to_report(br, assign, world='LATENT_SLACK', lang='en', h=900):
    cx = br.new_context(viewport={'width': 1440, 'height': h}, reduced_motion='reduce'); pg = cx.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    pg.add_init_script("try { localStorage.setItem('voyage.d23.world', JSON.stringify({ mode: 'fixed', seed: '12345', hold2: '%s' })); } catch (e) {}" % world)
    pg.goto(URL + '?start=d23_brief#' + lang); pg.wait_for_timeout(400); pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); pg.click('#start button')
    until(pg, lambda s: s['scene'] == 'd23_bridge' and not s['busy'] and s['hs'] and not s['dlg'])
    pg.click('.hs[data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500)
    for c, tk in assign:
        pg.click(f'.cb-crew[data-crew="{c}"]'); pg.wait_for_timeout(60); pg.click(f'.cb-slot[data-task="{tk}"].can-drop:not(.is-filled) >> nth=0'); pg.wait_for_timeout(60)
    pg.click('[data-act="run"]'); pg.wait_for_timeout(200)
    if st(pg)['sheet']: pg.click('#cb-confirm [data-go]'); pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'report_mid'); pg.wait_for_timeout(550)
    return cx, pg
# What the board shows, read from the page.
SNAP = """() => { const q = (r, s) => [...r.querySelectorAll(s)], tx = n => (n ? n.innerText.replace(/\\s+/g, ' ').trim() : null), tc = n => (n ? n.textContent.replace(/\\s+/g, ' ').trim() : null), cb = document.getElementById('cb');
  const sec = (card, cls) => q(card, '.rp-secs dd.' + cls + ' .rp-l').map(tx), D = VoyageDays.S.d23;
  const cards = Object.fromEntries(q(cb, '[data-task-card]').map(c => [c.dataset.taskCard, { group: c.closest('.rp-open') ? 'open' : c.closest('.rp-fin') ? 'fin' : null, status: tc(c.querySelector('.cb-status')), kind: c.classList.contains('rp-entry') ? 'entry' : c.classList.contains('rp-row') ? 'row' : 'old',
    found: sec(c, 'is-found'), done: sec(c, 'is-done'), open: sec(c, 'is-open'), flag: q(c, '.rp-l.is-flag').map(tx), none: q(c, '.is-none').map(tx), line: tx(c.querySelector('.rp-line .rp-l')), crew: q(c, '.rp-crew').map(tx), slots: q(c, '.cb-slot').map(tx),
    heads: q(c, '.rp-secs dt').map(tc), ev: q(c, '[data-ev]').map(b => ({ id: b.dataset.ev, title: tc(b.querySelector('.rp-ev-t') || b.querySelector(':scope > span:not(.rp-mark)')), sub: tc(b.querySelector('.rp-ev-s')), mark: tc(b.querySelector('.rp-mark')), unread: b.hasAttribute('data-unread'), big: b.classList.contains('rp-ev') })), text: tx(c) }]));
  const unread = Object.values(VoyageDays.S).reduce((n, d) => n + d.evidence.filter(e => !(d.opened[e.id] || []).some(o => !o.auto)).length, 0);
  return { mode: cb.dataset.mode, cards, groups: q(cb, '.rp-group').map(tc), title: tx(document.getElementById('cb-title')), sub: tx(cb.querySelector('.cb-sub')), text: tx(cb),
    tab: Number((cb.querySelector('.jb-tab[data-act=journal] .cb-count') || {}).textContent || 0), hud: Number((document.querySelector('#hud .cb-count, .cb-count.cb-new') || {}).textContent || 0), unread,
    status: D.status, lines: D.lines, held: D.evidence.map(e => e.id), assign: D.assign, decision: D.revisionDecision, quotaUsed: !!Voyage.persistent.reassignment_used,
    cont: !!cb.querySelector('[data-act=continue]:not([disabled])'), recs: q(cb, '.rp-recs [data-ev], .rp-recs [data-act]').map(b => b.dataset.ev || b.dataset.act), recsH: tc(cb.querySelector('.rp-recs h3')),
    cons: q(cb, '.rp-cons-2 > div').map(d => ({ k: d.dataset.con, h: tx(d.querySelector('b')), p: tx(d.querySelector('p')), w: Math.round(d.getBoundingClientRect().width), css: (s => [s.backgroundColor, s.borderTopColor, s.borderTopWidth, s.color].join('|'))(getComputedStyle(d)), pcss: (s => [s.color, s.fontSize, s.fontWeight].join('|'))(getComputedStyle(d.querySelector('p'))), hcss: (s => [s.color, s.fontSize, s.fontWeight].join('|'))(getComputedStyle(d.querySelector('b'))) })),
    rule: tx(cb.querySelector('.rp-rule')), quota: (cb.querySelector('[data-quota]') || { dataset: {} }).dataset.quota || null, how: tx(cb.querySelector('.rp-how')),
    crewWhere: Object.fromEntries(q(cb, '.jb-right .cb-crew').map(c => [c.dataset.crew, tx(c.querySelector('.cb-crew-where'))])), rules: !!cb.querySelector('.jb-right [data-act=rules]'), btns: q(cb, '.cb-foot-btns [data-act]').map(b => b.dataset.act),
    draft: q(cb, '.cb-slot.is-draft').map(s => [s.dataset.task, s.dataset.draft, tx(s)]), opens: Voyage.log.events.filter(e => e.type === 'evidence_opened').map(e => [e.id, e.where, e.initiated_by]), decisions: Voyage.log.events.filter(e => e.type === 'revision_decision').length }; }"""
snap = lambda pg: pg.evaluate(SNAP)
FLAGS = "Object.fromEntries(Object.entries(Voyage.state.flags).filter(([k, v]) => v).sort())"
DEC = "Voyage.log.events.filter(e => e.type === 'revision_decision').map(e => { const o = Object.assign({}, e); ['decide_ms', 't', 'ms', 'at', 'n', 'seq', 'phase', 'ship_time', 'txn', 'spans_resume', 'hidden_ms'].forEach(k => delete o[k]); return o; })"
def to_revise(pg):
    pg.click('#cb [data-act="continue"]'); pg.wait_for_timeout(300)
    s = until(pg, lambda s: s['board'] in ('revise', 'report_end') or (s['scene'] in ('d23_1730', 'd23_1800') and not s['busy'] and not s['dlg']))
    pg.wait_for_timeout(550); return s['board'] == 'revise'
def move_marek(pg): pg.click('.cb-crew[data-crew="MAREK"]'); pg.wait_for_timeout(120); pg.click('.cb-slot[data-task="HOLD2"].can-drop >> nth=0'); pg.wait_for_timeout(300)
def drag(pg, src, dst, shot_as=None):
    """A real mouse drag from the middle of `src` to the middle of `dst` (two selectors), in steps, as a hand does it."""
    a = pg.locator(src).first.bounding_box(); b = pg.locator(dst).first.bounding_box()
    pg.mouse.move(a['x'] + a['width'] / 2, a['y'] + a['height'] / 2); pg.mouse.down(); pg.mouse.move(a['x'] + a['width'] / 2 + 12, a['y'] + a['height'] / 2 + 8, steps=3)
    pg.mouse.move(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2, steps=10); pg.wait_for_timeout(120)
    if shot_as: pg.screenshot(path=str(OUT / 'day23_report_ux' / shot_as))
    mid = pg.evaluate("({ ghost: !!document.querySelector('.cb-ghost'), can: [...document.querySelectorAll('#cb .cb-slot.can-drop')].map(s => [s.dataset.task, s.classList.contains('is-return')]) })")
    pg.mouse.up(); pg.wait_for_timeout(350); return mid
events = lambda pg, t: pg.evaluate("t => Voyage.log.events.filter(e => e.type === t)", t)
MAREK_IN = lambda task: f'#cb [data-task-card="{task}"] .cb-slot.is-grab[data-who="MAREK"]'
def settle(pg): until(pg, lambda s: s['board'] == 'report_end'); pg.wait_for_timeout(400); return { 'flags': pg.evaluate(FLAGS), 'cards': pg.evaluate("VoyageCards.snapshot().map(c => c.id)"), 'persistent': pg.evaluate("Voyage.persistent"), 'decision': pg.evaluate(DEC) }
# [V3.3 bridge] the chalk-reference record is filed after the 14:00 report; it is not part of the recorded settlement (_helpers.py)
SAME = lambda got0, key: (lambda got: all(json.dumps(got[f], sort_keys=True) == json.dumps(recorded(BASE[key])[f], sort_keys=True) for f in ('flags', 'cards', 'persistent')) and [{k: v for k, v in d.items() if k != 'lang'} for d in got['decision']] == [{k: v for k, v in d.items() if k != 'lang'} for d in BASE[key]['decision']])(without_bridge(got0))
with sync_playwright() as p:
    br = p.chromium.launch()
    # ── A · Sam alone found the loose support; Marek on the sea-chest ─────────────────────────────────
    cx, pg = to_report(br, PLANS['A'], h=700); a = snap(pg); H, SC = a['cards']['HOLD2'], a['cards']['SEA_CHEST']
    ck('A1 all four task reports are on the page: unfinished work first (Hold 2, sea-chest), finished work below (radio, weather log)', set(a['cards']) == {'HOLD2', 'SEA_CHEST', 'MF_RADIO', 'WX_LOG'} and [a['cards'][k]['group'] for k in ('HOLD2', 'SEA_CHEST', 'MF_RADIO', 'WX_LOG')] == ['open', 'open', 'fin', 'fin'] and a['groups'] == ['Still open at 14:00 2', 'Finished this morning 2'], (a['groups'], {k: v['group'] for k, v in a['cards'].items()}))
    ck('A2 the groups follow the settled status only (COMPLETED below, everything else above): no new classification', all((v['group'] == 'fin') == (a['status'][k] == 'COMPLETED') for k, v in a['cards'].items()), a['status'])
    ck('A3 Hold 2: found / done / still open / crew, each from the report: the finding, the approved hand-tightening line, "Support not fully secured", Sam as lead', H['heads'] == ['What was found', 'What was done', 'Still open', 'Crew'] and H['found'] == ['Sam found a loose support at 13:50.'] and H['done'] == ['Strap tensioners hand-tightened; the deck fitting still needs tools.'] and H['open'] == ['Support not fully secured'] and H['flag'] == ['Support not fully secured'] and H['crew'] == ['Sam lead'], H)
    ck('A4 Hold 2 status says what is unfinished: "Securing incomplete" (the status value itself is still IN_PROGRESS)', H['status'].lower() == 'securing incomplete' and a['status']['HOLD2'] == 'IN_PROGRESS', (H['status'], a['status']))
    ck('A5 sea-chest: stage 1 under done, stage 2 under still open, Marek as specialist; no risk flag added', SC['done'] == ['Stage 1 · seawater filter: cleaned and refitted.'] and SC['open'] == ['Stage 2 · cooling-flow check: this afternoon.'] and SC['flag'] == [] and SC['crew'] == ['Marek specialist'] and SC['status'].lower() == 'stage 1 done', SC)
    ck('A6 finished work is one line each, with who did it and its own card', a['cards']['MF_RADIO']['kind'] == 'row' and a['cards']['MF_RADIO']['line'] == 'Claire reached F/V Northern Star at 13:10.' and a['cards']['MF_RADIO']['crew'] == ['Claire can do'] and [e['id'] for e in a['cards']['MF_RADIO']['ev']] == ['EV_RADIO_CLAIRE'] and a['cards']['WX_LOG']['line'] == 'Pressure log finished after the 13:00 reading.' and [e['id'] for e in a['cards']['WX_LOG']['ev']] == ['EV_WX_CAPTAIN'], (a['cards']['MF_RADIO'], a['cards']['WX_LOG']))
    e = H['ev'][0] if H['ev'] else {}
    ck('A7 the Hold 2 card has an explicit link to its Evidence Card: existing id, existing title, the card\'s own heading, marked new', len(H['ev']) == 1 and e['id'] == 'EV_HOLD2_FOUND' and e['big'] and e['title'] == 'Hold 2 support check' and e['sub'] == 'Evidence card · Hold 2 · 13:50 · Sam' and e['mark'] == 'new' and e['unread'], H['ev'])
    ck('A8 the measurement stays on the card: no "6 mm" anywhere on the work report', '6 mm' not in a['text'], '')
    ck('A9 one unread count everywhere: the Records & Log tab, the top-bar Journal button and the cards marked new all say 4 (briefing notes, pressure log, radio, Hold 2)', a['tab'] == a['hud'] == a['unread'] == 4 and sum(1 for c in a['cards'].values() for x in c['ev'] if x['unread']) == 3, (a['tab'], a['hud'], a['unread']))
    ck('A10 reading the card is not required: Continue is available with nothing opened', a['cont'] and a['opens'] == [], a['opens'])
    # open the card from the report, look at the schematic, come back
    pg.evaluate("document.querySelector('#cb').scrollTop = 60; window.scrollTo(0, 0)"); sc0 = pg.evaluate("[document.querySelector('#cb').scrollTop, document.querySelector('#cb .jb-left').scrollTop]")
    pg.focus('#cb .rp-ev[data-ev="EV_HOLD2_FOUND"]'); pg.keyboard.press('Enter'); pg.wait_for_timeout(450)
    doc = pg.evaluate("""(() => { const d = document.getElementById('cb-doc'), t = [...d.querySelectorAll('svg text')].find(x => /6 mm/.test(x.textContent)), b = t ? t.getBBox() : null, btn = d.querySelector('[data-h2open]');
      return { open: !d.hidden, text: d.innerText.replace(/\\s+/g, ' '), label: t ? t.textContent : null, fits: b ? b.x >= 0 && b.x + b.width <= 300 : null, btn: btn ? btn.className : null, mode: document.getElementById('cb').dataset.mode }; })()""")
    ck('A11 the link opens the existing card (same record, same sketch); the sketch label is the record\'s own words and is no longer cut off', doc['open'] and 'One support on rack 3 moves about 6 mm side to side' in doc['text'] and doc['label'] == 'about 6 mm side to side' and doc['fits'] is True, doc)
    ck('A12 "Examine the schematic" looks like the button it is, and opens the existing schematic; "Back to the card" returns to the card', 'ghost' in (doc['btn'] or ''), doc['btn'])
    pg.click('#cb-doc [data-h2open]'); pg.wait_for_timeout(500); h2 = pg.evaluate("!document.getElementById('cb-h2').hidden"); pg.click('#cb-h2 [data-close]'); pg.wait_for_timeout(450); back = pg.evaluate("[!document.getElementById('cb-doc').hidden, document.getElementById('cb-h2').hidden]")
    ck('A12b schematic opened and closed back onto the card', h2 and back == [True, True], (h2, back))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(400); b = snap(pg)
    foc = pg.evaluate("(() => { const a = document.activeElement; return a ? [a.className, a.dataset.ev || null] : null; })()"); sc1 = pg.evaluate("[document.querySelector('#cb').scrollTop, document.querySelector('#cb .jb-left').scrollTop]")
    ck('A13 closing the card returns to the same report: same page, same scroll position, focus back on the link that opened it', b['mode'] == 'report_mid' and foc == ['rp-ev', 'EV_HOLD2_FOUND'] and sc1 == sc0 and pg.evaluate("document.getElementById('cb-doc').hidden"), (foc, sc0, sc1))
    ck('A14 the card is now marked opened, in place; the other cards are still new; both counts went from 4 to 3 together', b['cards']['HOLD2']['ev'][0]['mark'] == 'opened' and not b['cards']['HOLD2']['ev'][0]['unread'] and b['cards']['MF_RADIO']['ev'][0]['unread'] and b['tab'] == b['hud'] == b['unread'] == 3, (b['cards']['HOLD2']['ev'], b['tab'], b['hud'], b['unread']))
    ck('A15 opening is logged as before: one evidence_opened, by the user, from the board (the schematic logs nothing as a card opening)', b['opens'] == [['EV_HOLD2_FOUND', 'chart', 'user']], b['opens'])
    # ── the 14:10 page ─────────────────────────────────────────────────────────────────────────────
    ck('A16 the same sequence as before: after the report the conditional lines play and the 14:10 board is offered', to_revise(pg), st(pg))
    r = snap(pg); HR = r['cards']['HOLD2']
    ck('A17 entering the 14:10 page clears nothing: the opened card stays opened, the two unopened cards stay new; Sam’s chalk reference, filed after the report, is the one new record (counts 3 → 4)', HR['ev'][0]['mark'] == 'opened' and r['cards']['MF_RADIO']['ev'][0]['unread'] and r['cards']['WX_LOG']['ev'][0]['unread'] and r['tab'] == r['hud'] == r['unread'] == 4 and r['held'] == a['held'] + [BRIDGE_REF], (r['tab'], r['hud'], r['unread'], r['held']))
    ck('A18 neutral heading; the Rules link and each person\'s real assignment are still there (compact name tags)', r['title'] == 'Review crew reassignment' and r['sub'] == 'Keep the current plan or move Marek to Hold 2.' and r['rules'] and r['crewWhere'] == {'CAPTAIN': 'Assigned · Weather', 'CLAIRE': 'Assigned · Radio', 'MAREK': 'Assigned · Sea chest', 'SAM': 'Assigned · Hold 2'}, (r['title'], r['sub'], r['crewWhere']))
    ck('A19 the Hold 2 evidence is directly at hand on the 14:10 page, beside Records & Log, under a neutral heading', r['recsH'] == 'Available records' and r['recs'] == ['EV_HOLD2_FOUND', BRIDGE_REF, 'journal'] and [x['id'] for x in HR['ev']] == ['EV_HOLD2_FOUND', BRIDGE_REF], (r['recsH'], r['recs']))
    c0, c1 = (r['cons'] + [{}, {}])[:2]
    ck('A20 both choices are stated side by side with the approved wording', [c0.get('k'), c1.get('k')] == ['move', 'keep'] and c0['h'] == 'Move Marek' and c0['p'] == 'Hold 2 securing can continue. Sea-chest Stage 1 is preserved; Stage 2 remains unfinished today.' and c1['h'] == 'Keep the plan' and c1['p'] == 'Marek continues Sea-chest maintenance. The Hold 2 support remains not fully secured today.', r['cons'])
    ck('A21 and with the same weight: same width, same colours, same type for heading and text', c0.get('w') == c1.get('w') and c0.get('css') == c1.get('css') and c0.get('pcss') == c1.get('pcss') and c0.get('hcss') == c1.get('hcss'), r['cons'])
    ck('A22 [12-01 amendment] no allowance line on the 14:10 page: nothing says "only reassignment", before anything is placed', r['rule'] is None and 'only reassignment' not in r['text'] and r['quota'] is None and r['btns'] == ['keep', 'confirm'], (r['rule'], r['quota'], r['btns']))
    move_marek(pg); m = snap(pg)
    ck('A23 a placed card is shown as a proposal: "not confirmed" on the place and on Marek\'s tag; the sea-chest says "If confirmed: interrupted" and "Empty if confirmed"; stage 1 still listed as done', m['draft'] == [['HOLD2', 'not confirmed', 'Marek heavy work']] and m['crewWhere']['MAREK'] == 'Moving to Hold 2 · not confirmed' and m['cards']['SEA_CHEST']['status'].lower() == 'if confirmed: interrupted' and m['cards']['SEA_CHEST']['slots'] == ['Empty if confirmed'] and m['cards']['SEA_CHEST']['done'] == ['Stage 1 · seawater filter: cleaned and refitted.'], (m['draft'], m['crewWhere'], m['cards']['SEA_CHEST']))
    ck('A24 nothing is committed by placing: plan unchanged, no decision, nothing recorded; [12-01] no quota notice appears', m['assign'] == a['assign'] and m['decision'] is None and not m['quotaUsed'] and m['quota'] is None and m['btns'] == ['keep', 'confirm'], (m['assign'], m['decision'], m['quota'], m['btns']))   # [12-01, Xi Hu] the Undo button is gone: the card is dragged back (A27b–A28c)
    pg.evaluate("document.querySelector('#cb').scrollTop = 40"); s0 = pg.evaluate("document.querySelector('#cb').scrollTop")
    pg.click('#cb .rp-recs [data-ev="EV_HOLD2_FOUND"]'); pg.wait_for_timeout(450); op = pg.evaluate("!document.getElementById('cb-doc').hidden"); pg.click('#cb-doc [data-close]'); pg.wait_for_timeout(400); n = snap(pg)
    foc = pg.evaluate("(() => { const a = document.activeElement; return a ? [!!a.closest('.rp-recs'), a.dataset.ev || null] : null; })()")
    ck('A25 the card can be read again with a change pending: it opens, and on closing the proposal, the page, the scroll position and the focus are as they were', op and n['mode'] == 'revise' and n['draft'] == m['draft'] and n['crewWhere'] == m['crewWhere'] and n['assign'] == a['assign'] and n['decision'] is None and foc == [True, 'EV_HOLD2_FOUND'] and pg.evaluate("document.querySelector('#cb').scrollTop") == s0, (op, n['draft'], foc))
    ck('A26 reading it again is logged as a second opening and as nothing else (no decision, no new card)', n['opens'] == [['EV_HOLD2_FOUND', 'chart', 'user']] * 2 and n['decisions'] == 0 and n['held'] == a['held'] + [BRIDGE_REF], n['opens'])
    pg.click('#cb .rp-recs [data-act="journal"]'); pg.wait_for_timeout(600); jo = pg.evaluate("!document.getElementById('cb-journal').hidden"); pg.click('#cb-journal [data-jtab="work"], #cb-journal .jb-tab:not(.is-on)'); pg.wait_for_timeout(600)
    if pg.evaluate("!document.getElementById('cb-journal').hidden"): pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
    j = snap(pg)
    ck('A27 Records & Log can be consulted from the 14:10 page and the proposal is still there afterwards', jo and j['mode'] == 'revise' and j['draft'] == m['draft'] and j['decision'] is None, (jo, j['mode'], j['draft']))
    # [12-01, Xi Hu] no Undo button: the unconfirmed card is dragged back to the task it came from
    (OUT / 'day23_report_ux').mkdir(parents=True, exist_ok=True)
    nb = pg.evaluate("({ undo: !!document.querySelector('#cb [data-act=\"undo\"]'), hint: document.querySelector('#cb .rp-how').innerText, grab: [...document.querySelectorAll('#cb .cb-slot.is-grab')].map(s => [s.dataset.task, s.dataset.who]), ret: [...document.querySelectorAll('#cb .cb-slot.is-return')].map(s => [s.dataset.task, s.getAttribute('aria-label')]) })")
    ck('A27b with the card placed and not confirmed there is no Undo button; the line under the crew says how to take it back; the card that can be picked up is Marek where he was put (Hold 2), and the place he left on the sea-chest is where he goes back',
       nb['undo'] is False and nb['hint'] == 'Not confirmed yet. Drag Marek back to Sea chest to keep the plan.' and nb['grab'] == [['HOLD2', 'MAREK']] and nb['ret'] == [['SEA_CHEST', 'Put Marek back on Sea-chest maintenance']], nb)
    n_undo = len(events(pg, 'revision_undo')); mid = drag(pg, MAREK_IN('HOLD2'), '#cb [data-task-card="SEA_CHEST"] .cb-slot.is-return', 'drag_back.png'); u = snap(pg); ub = events(pg, 'revision_undo')
    ck('A28a dragging him back: while the card is in the hand the only place offered is the one he left; dropped there, one revision_undo is logged (back_via drag) and nothing was decided or spent', mid['ghost'] and mid['can'] == [['SEA_CHEST', True]] and len(ub) == n_undo + 1 and ub[-1]['back_via'] == 'drag' and ub[-1]['crew'] == 'MAREK' and u['decision'] is None and not u['quotaUsed'] and u['assign'] == a['assign'], (mid, ub[-1:]))
    ck('A28 Undo puts the plan back: no proposal, Marek on the sea-chest, plain "Empty" gone, status back to "Stage 1 done"', u['draft'] == [] and u['crewWhere']['MAREK'] == 'Assigned · Sea chest' and u['cards']['SEA_CHEST']['status'].lower() == 'stage 1 done' and u['cards']['SEA_CHEST']['slots'] == ['Marek specialist'] and u['quota'] is None, (u['draft'], u['cards']['SEA_CHEST']))
    # the card in the TASK is what is picked up (not only the one in the crew list), there and back, as often as wanted
    g0 = pg.evaluate("[...document.querySelectorAll('#cb .cb-slot.is-grab')].map(s => [s.dataset.task, s.dataset.who])"); n_mv = len(events(pg, 'revision_move'))
    mid1 = drag(pg, MAREK_IN('SEA_CHEST'), '#cb .cb-slot[data-task="HOLD2"].is-open', 'drag_from_task.png'); d1 = snap(pg); mv = events(pg, 'revision_move')
    ck('A28b Marek is picked up from his card ON the sea-chest task and dropped on Hold 2: the only place offered is the open Hold 2 place; the same proposal as before (not confirmed), one revision_move logged (via drag); nothing committed',
       g0 == [['SEA_CHEST', 'MAREK']] and mid1['ghost'] and mid1['can'] == [['HOLD2', False]] and d1['draft'] == m['draft'] and len(mv) == n_mv + 1 and mv[-1]['via'] == 'drag' and (mv[-1]['crew'], mv[-1]['from'], mv[-1]['to']) == ('MAREK', 'SEA_CHEST', 'HOLD2') and d1['decision'] is None and not d1['quotaUsed'] and d1['assign'] == a['assign'], (g0, mid1, d1['draft']))
    drag(pg, MAREK_IN('HOLD2'), '#cb [data-task-card="SEA_CHEST"] h3'); d2 = snap(pg)
    drag(pg, MAREK_IN('SEA_CHEST'), '#cb .cb-slot[data-task="HOLD2"].is-open'); d3 = snap(pg); pg.click('#cb .cb-slot.is-return'); pg.wait_for_timeout(300); d4 = snap(pg); ub2 = events(pg, 'revision_undo')
    drag(pg, MAREK_IN('SEA_CHEST'), '#cb [data-task-card="WX_LOG"]' if pg.query_selector('#cb [data-task-card="WX_LOG"]') else '#cb h1'); d5 = snap(pg)
    ck('A28c freely there and back: dropped anywhere on the sea-chest card he is back (plan as it was); moved again; a tap on the place he left also brings him back (back_via tap); dropped somewhere that is not Hold 2 nothing happens. Through all of it no decision, the allowance unused, the confirmed plan unchanged',
       d2['draft'] == [] and d2['crewWhere']['MAREK'] == 'Assigned · Sea chest' and d3['draft'] == m['draft'] and d4['draft'] == [] and ub2[-1]['back_via'] == 'tap' and d5['draft'] == [] and all(x['decision'] is None and not x['quotaUsed'] and x['assign'] == a['assign'] for x in (d2, d3, d4, d5)) and not pg.evaluate("VoyageDays.S.d23.persistent ? false : !!Voyage.persistent.reassignment_used"), (d2['draft'], d3['draft'], d4['draft'], d5['draft']))
    move_marek(pg); pg.click('#cb [data-act="confirm"]'); pg.wait_for_timeout(300); got = settle(pg)
    ck('A29 Confirm settles exactly as the recorded baseline (A+): flags, cards, persistent, the one decision record', SAME(got, 'A+') and len(got['decision']) == 1, got['flags'])
    ck('A30 the 17:30 report keeps its own layout (not part of this change)', pg.evaluate("!document.querySelector('#cb .rp-report') && document.getElementById('cb').dataset.mode === 'report_end'"))
    ck('A no page errors', not pg.errs, pg.errs); cx.close()
    # ── A · keep the plan, reading nothing ─────────────────────────────────────────────────────────
    cx, pg = to_report(br, PLANS['A']); to_revise(pg); pg.click('#cb [data-act="keep"]'); pg.wait_for_timeout(300); got = settle(pg)
    ck('K1 Keep Current Plan, with no card opened at all, settles exactly as the baseline (A-): reading is never a condition', SAME(got, 'A-') and pg.evaluate("Voyage.log.events.filter(e => e.type === 'evidence_opened').length") == 0, got['flags']); ck('K no page errors', not pg.errs, pg.errs); cx.close()
    # ── B · the Captain assisted in Hold 2 ─────────────────────────────────────────────────────────
    cx, pg = to_report(br, PLANS['B']); b = snap(pg); H = b['cards']['HOLD2']
    ck('B1 this branch shows its own record: card EV_HOLD2_FOUND_CAPT (Sam and Captain), Sam lead and the Captain assisting; the line approved for Sam alone is not used here', [x['id'] for x in H['ev']] == ['EV_HOLD2_FOUND_CAPT'] and H['ev'][0]['sub'] == 'Evidence card · Hold 2 · 13:50 · Sam and Captain' and H['found'] == ['Sam found a loose support at 13:50.'] and H['done'] == ['Hand-tightened only.'] and H['crew'] == ['Sam lead', 'Captain assist only'] and 'still needs tools' not in b['text'], H)
    ck('B2 an unassigned task is unfinished work and says so plainly (weather log: nobody assigned)', b['cards']['WX_LOG']['group'] == 'open' and b['cards']['WX_LOG']['none'] == ['Nobody assigned.'] and b['cards']['WX_LOG']['ev'] == [], b['cards']['WX_LOG'])
    to_revise(pg); r = snap(pg); c0, c1 = r['cons']
    ck('B3 14:10 with the Captain in Hold 2: the same two work outcomes in two equal columns; [12-01] no allowance line; nothing says "replaces you" or "your place"', c0['w'] == c1['w'] and c0['css'] == c1['css'] and c0['h'] == 'Move Marek' and c0['p'] == 'Hold 2 securing can continue. Sea-chest Stage 1 is preserved; Stage 2 remains unfinished today.' and c1['p'] == 'Marek continues Sea-chest maintenance. The Hold 2 support remains not fully secured today.' and r['rule'] is None and 'only reassignment' not in r['text'] and r['quota'] is None and 'takes your place' not in r['text'] and 'replaces you' not in r['text'], (r['cons'], r['rule']))
    move_marek(pg); m = snap(pg)
    ck('B4 placing Marek: [12-01] no quota notice; the Captain is shown off the task; nothing committed', m['quota'] is None and m['draft'] == [['HOLD2', 'not confirmed', 'Marek heavy work']] and m['decision'] is None and not m['quotaUsed'], (m['quota'], m['draft']))
    ck('B no page errors', not pg.errs, pg.errs); cx.close()
    # ── C · Marek had no task: Late Assignment, no allowance ───────────────────────────────────────
    cx, pg = to_report(br, PLANS['C']); c = snap(pg)
    ck('C1 sea-chest never started: unfinished, "Nobody assigned.", its existing label under still open; no evidence link', c['cards']['SEA_CHEST']['group'] == 'open' and c['cards']['SEA_CHEST']['none'] == ['Nobody assigned.'] and c['cards']['SEA_CHEST']['open'] == ['Engine maintenance outstanding'] and c['cards']['SEA_CHEST']['ev'] == [], c['cards']['SEA_CHEST'])
    to_revise(pg); r = snap(pg); c0, c1 = r['cons']
    ck('C2 Late Assignment keeps its own heading, with the approved texts in the same two equal columns; no allowance line at all', r['title'] == 'Assign Marek to Hold 2?' and c0['w'] == c1['w'] and c0['css'] == c1['css'] and c0['h'] == 'Assign Marek to Hold 2' and c0['p'] == 'Marek works with Sam in Hold 2 this afternoon and securing can continue. This is his one task for today; his routine rounds run late.' and c1['h'] == 'Don’t Send Marek' and c1['p'] == 'Marek stays on routine duties. The Hold 2 support remains not fully secured today.' and r['rule'] is None and 'only reassignment' not in r['text'], (r['title'], r['cons'], r['rule']))
    move_marek(pg); m = snap(pg); pg.click('#cb [data-act="confirm"]'); pg.wait_for_timeout(300); got = settle(pg)
    ck('C3 placing and confirming: no quota notice, allowance NOT used, settles as the baseline (C+)', m['quota'] is None and m['rule'] is None and SAME(got, 'C+') and not got['persistent'].get('reassignment_used'), (m['quota'], got['persistent']))
    ck('C no page errors', not pg.errs, pg.errs); cx.close()
    # ── D · Marek idle, Captain in Hold 2 ──────────────────────────────────────────────────────────
    cx, pg = to_report(br, PLANS['D']); to_revise(pg); r = snap(pg); move_marek(pg); m = snap(pg)
    ck('D1 Marek idle and the Captain in Hold 2: Late Assignment heading, approved texts, and [12-01] no allowance line before or after placing', r['title'] == 'Assign Marek to Hold 2?' and r['cons'][0]['p'] == 'Hold 2 securing can continue. This is Marek’s one task for today; his routine rounds run late.' and r['cons'][1]['p'] == 'Marek stays on routine duties. The Hold 2 support remains not fully secured today.' and r['rule'] is None and 'only reassignment' not in r['text'] and m['quota'] is None and m['decision'] is None and 'takes your place' not in r['text'], (r['title'], r['cons'], r['rule'], m['quota']))
    ck('D no page errors', not pg.errs, pg.errs); cx.close()
    # ── no loose support found (nominal world) ─────────────────────────────────────────────────────
    cx, pg = to_report(br, PLANS['A'], world='NOMINAL_TENSION'); n = snap(pg); H = n['cards']['HOLD2']
    ck('N1 nothing loose was found: Hold 2 is finished work with its own line and its own card (EV_HOLD2_OK); no gap, no "loose support", no "Securing incomplete" anywhere', H['group'] == 'fin' and H['line'] == 'Every support and strap checked. Nothing loose.' and [x['id'] for x in H['ev']] == ['EV_HOLD2_OK'] and H['status'].lower() == 'inspection finished' and '6 mm' not in n['text'] and 'loose support' not in n['text'] and 'securing incomplete' not in n['text'].lower(), H)
    ck('N2 and no 14:10 decision is offered', not to_revise(pg)); ck('N no page errors', not pg.errs, pg.errs); cx.close()
    # ── Sam and Marek together ─────────────────────────────────────────────────────────────────────
    cx, pg = to_report(br, PLANS['TEAM']); t = snap(pg); H = t['cards']['HOLD2']
    ck('T1 the team found and re-secured it: finished work, the team\'s own line and card (EV_HOLD2_TEAM), existing label; no decision offered', H['group'] == 'fin' and H['line'] == 'Sam and Marek found a loose support and re-secured it.' and [x['id'] for x in H['ev']] == ['EV_HOLD2_TEAM'] and 'Loose support re-secured' in H['text'] and not to_revise(pg), H)
    ck('T no page errors', not pg.errs, pg.errs); cx.close()
    # ── nobody inspected Hold 2; and the Journal's own marks ───────────────────────────────────────
    cx, pg = to_report(br, NO_HOLD2); x = snap(pg); H = x['cards']['HOLD2']
    ck('X1 nobody went to Hold 2: no finding is shown and there is no evidence link (no card exists): "Nobody assigned. Hold 2 has not been opened.", "Support condition unknown", "Not inspected"', H['ev'] == [] and H['found'] == [] and H['done'] == [] and H['none'] == ['Nobody assigned. Hold 2 has not been opened.'] and H['open'] == ['Support condition unknown'] and H['status'].lower() == 'not inspected' and not any(i.startswith('EV_HOLD2') for i in x['held']) and '6 mm' not in x['text'] and 'loose' not in x['text'], H)
    n0 = x['unread']; pg.click('#cb .jb-tab[data-act="journal"]'); pg.wait_for_timeout(700)
    j1 = pg.evaluate("""(() => { const J = document.getElementById('cb-journal'); return { news: J.querySelectorAll('.jr-row .jr-new, .jr-row.is-new, .jr-new').length, sel: (J.querySelector('[data-jrec][aria-current=true]') || { dataset: {} }).dataset.jrec || null,
      auto: Voyage.log.events.filter(e => e.type === 'evidence_opened' && e.initiated_by === 'auto').map(e => e.id), user: Voyage.log.events.filter(e => e.type === 'evidence_opened' && e.initiated_by === 'user').length }; })()""")
    y = snap(pg)
    ck('X2 opening Records & Log clears nothing: both counts unchanged, nothing logged as opened by the user', y['unread'] == n0 and y['hud'] == n0 and j1['user'] == 0, (n0, y['unread'], y['hud'], j1))
    CYCLE = """(async () => { const J = document.getElementById('cb-journal'), ks = [...J.querySelectorAll('[data-jf]')].map(b => b.dataset.jf);
      for (const k of ks.concat(['all'])) { const b = J.querySelector('[data-jf="' + k + '"]'); if (b) b.click(); await new Promise(r => setTimeout(r, 120)); }
      return Voyage.log.events.filter(e => e.type === 'evidence_opened').map(e => [e.id, e.initiated_by]); })()"""
    o1 = pg.evaluate(CYCLE); o2 = pg.evaluate(CYCLE); auto = [i for i, by in o1 if by == 'auto']
    ck('X3 records the Journal puts on screen by itself (one per subject filter) are logged as exposure, once each however often the page is redrawn, and stay unread', len(auto) >= 1 and len(auto) == len(set(auto)) and o2 == o1 and all(by == 'auto' for _, by in o1) and snap(pg)['unread'] == n0, (o1, o2))
    rec = pg.evaluate("(() => { const b = [...document.querySelectorAll('#cb-journal [data-jrec]')].find(b => /^EV_/.test(b.dataset.jrec) && b.getAttribute('aria-current') !== 'true'); if (b) b.click(); return b ? b.dataset.jrec : null; })()"); pg.wait_for_timeout(400); z = snap(pg)
    ck('X4 a record the player opens in the Journal becomes read there, on the top bar and on the board underneath, all at once', rec is not None and z['unread'] == n0 - 1 and z['hud'] == n0 - 1 and z['tab'] == n0 - 1, (rec, n0, z['unread'], z['hud'], z['tab']))
    ck('X no page errors', not pg.errs, pg.errs); cx.close()
    # ── Chinese ────────────────────────────────────────────────────────────────────────────────────
    cx, pg = to_report(br, PLANS['A'], lang='zh'); z = snap(pg); H = z['cards']['HOLD2']
    ck('Z1 [zh] same structure, Chinese labels and the approved line', z['groups'] == ['14:00 还没做完的工作 2', '上午已经完成的工作 2'] and H['heads'] == ['发现了什么', '做了什么', '还没做完', '每个人做的'] and H['found'] == ['13:50，Sam 发现一个支架松动。'] and H['done'] == ['绑带紧固器已用手拧紧；甲板固定件还需要工具。'] and H['status'] == '加固未完成' and H['ev'][0]['mark'] == '新' and z['tab'] == z['hud'] == 4, (z['groups'], H))
    to_revise(pg); move_marek(pg); m = snap(pg)
    ck('Z2 [zh] 14:10 page: heading, two columns, [12-01] no allowance line, proposal marks', m['title'] == '重新考虑人员安排' and [c['h'] for c in m['cons']] == ['调 Marek', '保持原计划'] and m['rule'] is None and '唯一' not in m['text'] and m['quota'] is None and m['draft'][0][1] == '尚未确认' and m['cards']['SEA_CHEST']['status'] == '确认后：将被中断' and m['cards']['SEA_CHEST']['slots'] == ['确认后空出'] and m['recsH'] == '可查阅的记录', (m['title'], m['cons'], m['rule'], m['draft']))
    pg.click('#cb [data-act="confirm"]'); pg.wait_for_timeout(300); got = settle(pg)
    ck('Z3 [zh] confirming gives the same settled result as English (flags, cards, persistent)', all(json.dumps(without_bridge(got)[f], sort_keys=True) == json.dumps(recorded(BASE['A+'])[f], sort_keys=True) for f in ('flags', 'cards', 'persistent')), got['flags'])
    ck('Z no page errors', not pg.errs, pg.errs); cx.close()
    br.close()
print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
