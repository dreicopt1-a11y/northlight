import json, pathlib
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
exec(open(HERE / '_helpers.py').read())
R = []
SPY = """(() => { window.__stamps = []; const keyOf = src => { const A = window.VOYAGE_CARD_ART || {}; return Object.keys(A).find(k => (A[k].src || A[k].path) === src || (src || '').endsWith('/' + k + '.webp')) || null; };
  const go = () => new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (!n.classList) return;
    if (n.classList.contains('evidence-reveal-card')) { const d = document.getElementById('evidence-reveal'); setTimeout(() => { const im = n.querySelector('img, image');
      window.__stamps.push({ card: n.dataset.card, cls: 'is-new' + (im ? ' has-art' : ''), art: im ? keyOf(im.getAttribute('src') || im.getAttribute('href')) : null, text: d.innerText.replace(/\\s+/g, ' ').trim(), t: performance.now() }); }, 60); }
    else if (n.classList.contains('stamp')) window.__stamps.push({ card: n.dataset.card, cls: n.className, art: null, text: n.innerText.replace(/\\s+/g, ' ').trim(), t: performance.now() }); }))).observe(document.documentElement, { childList: true, subtree: true });
  if (document.documentElement) go(); else document.addEventListener('DOMContentLoaded', go); })()"""
SPOT = """id => { const b = document.querySelector('#scene-motion [data-id="' + id + '"]'); if (!b) return null; const tip = b.querySelector('.hs-tip'), r = b.getBoundingClientRect(), s = document.querySelector('.stage').getBoundingClientRect(), tr = tip ? tip.getBoundingClientRect() : null;
  const cs = getComputedStyle(b), cx = r.left + r.width / 2, cy = r.top + r.height / 2, top = document.elementFromPoint(cx, cy);
  return { guide: b.classList.contains('is-guide'), dim: !!document.querySelector('#hotspots .hs-shade'), glow: b.classList.contains('is-guide'), tip: tip ? tip.textContent : null,
    tipIn: tr ? (tr.left >= s.left - 1 && tr.right <= s.right + 1 && tr.top >= s.top - 1 && tr.bottom <= s.bottom + 1) : false, gap: tr ? Math.round(Math.min(Math.abs(tr.bottom - r.top), Math.abs(tr.top - r.bottom))) : null,
    rel: [(r.left - s.left) / s.width, (r.top - s.top) / s.height, r.width / s.width, r.height / s.height].map(v => Math.round(v * 1000) / 1000), clickable: !!(top && (top === b || b.contains(top))), guides: document.querySelectorAll('#scene-motion .is-guide').length,
    relWant: (() => { const h = (Voyage.content.scenes[Voyage.state.scene].hotspots || []).find(x => x.id === id); return h && h.rect ? [h.rect[0] / 1600, h.rect[1] / 1000, h.rect[2] / 1600, h.rect[3] / 1000].map(v => Math.round(v * 1000) / 1000) : null; })(),
    tut: getComputedStyle(document.getElementById('tut')).opacity }; }"""
ev = lambda pg, t: pg.evaluate("t => Voyage.log.events.filter(e => e.type === t)", t)
idle = lambda s: not s['busy'] and s['hs'] and not s['dlg'] and not s['board'] and not s['sheet']
def note_close(pg):
    for _ in range(8):
        if pg.evaluate("(() => { const n = document.getElementById('note'); return !!(n && !n.hidden); })()"): pg.keyboard.press('Space'); pg.wait_for_timeout(250)
        else: break
def run(br, L):
    cx = br.new_context(viewport={'width': 1440, 'height': 900}); pg = cx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'ERR_' not in m.text else None)
    pg.add_init_script(SPY); pg.add_init_script("try { localStorage.setItem('voyage.d23.world', JSON.stringify({ mode: 'fixed', seed: '12345', hold2: 'LATENT_SLACK' })); } catch (e) {}")
    pg.goto((__import__('os').environ.get('NORTHLIGHT_URL') or 'http://127.0.0.1:8765/index.html') + '#' + L); pg.wait_for_timeout(500)
    code = 'P07' if L == 'en' else 'T-02'
    pg.click('#start-pt-in'); pg.keyboard.type(code + ' '); pg.wait_for_timeout(200)
    sp = pg.evaluate("({ started: Voyage.state.started, p: VoyageTelemetry.participant, hint: document.querySelector('.start-pt-ok').textContent, stored: localStorage.getItem('voyage.participant') })")
    ck(f'[{L}] P code typed on the opening card before starting: accepted, game not started by typing', not sp['started'] and sp['p'] == code and sp['stored'] == code and code in sp['hint'], sp)
    pg.click('#btn-start')
    pg.wait_for_function("!!Voyage.ambient.run && Voyage.log.events.some(e => e.type === 'line_shown' && e.dialogue === 'opening')", timeout=30000); pg.wait_for_timeout(700)
    ps = pg.evaluate("({ ev: Voyage.log.events.filter(e => e.type === 'participant_set'), rec: VoyageTelemetry.record().participant_id, first: Voyage.log.events.slice(0, 4).map(e => e.type) })")
    ck(f'[{L}] P the session log carries the code from its very first events', ps['rec'] == code and len(ps['ev']) == 1 and ps['ev'][0]['via'] == 'before_start' and ps['ev'][0]['seq'] <= 4, ps)
    pre = pg.evaluate("({ amb: !!Voyage.ambient.run, lit: document.querySelectorAll('#scene-motion .is-guide, #scene-motion .hs-tip').length, live: !!document.querySelector('#scene-motion [data-id=logbook]'), tut: !document.getElementById('tut').hidden && getComputedStyle(document.getElementById('tut')).opacity !== '0' })")
    ck(f'[{L}] A while the opening lines are spoken: nothing lit, no instruction, the room is closed', pre['amb'] and pre['lit'] == 0 and not pre['live'] and not pre['tut'], pre)
    if L == 'en': pg.wait_for_function("Voyage.log.events.some(e => e.type === 'dialogue_end' && e.dialogue === 'opening')", timeout=90000)
    else: pg.click('#ambient .amb-x')
    pg.wait_for_timeout(500); de = pg.evaluate("Voyage.log.events.filter(e => e.type === 'dialogue_end' && e.dialogue === 'opening')[0]")
    ck(f'[{L}] A spotlight comes on when the conversation ' + ('ends by itself' if L == 'en' else 'is closed by the player'), de['how'] == ('end' if L == 'en' else 'dismissed'), de)
    # ── A: spotlight on the Day 22 Journal
    a = pg.evaluate(SPOT, 'logbook')
    ck(f'[{L}] A spotlight: Journal book lit (warm glow), room dimmed around it, one target only', a and a['guide'] and a['dim'] and a['glow'] and a['guides'] == 1, a)
    ck(f'[{L}] A instruction sits beside the target, inside the scene', a['tip'] == ('Open the Captain’s Journal on the desk.' if L == 'en' else '打开桌上的船长手记。') and a['tipIn'] and a['gap'] is not None and a['gap'] <= 30, a)
    ck(f'[{L}] A the lit target sits exactly on the rectangle the scene defines for it, clickable at its centre', a['relWant'] and all(abs(x - y) <= 0.002 for x, y in zip(a['rel'], a['relWant'])) and a['clickable'], a)
    if L == 'en':
        pg.screenshot(path='shots/rev-3-spotlight.png')
        pg.set_viewport_size({'width': 1100, 'height': 700}); pg.wait_for_timeout(400); a2 = pg.evaluate(SPOT, 'logbook')
        ck(f'[{L}] A after resize: still aligned to the same object, tip still inside the scene and beside it, still clickable', a2['rel'] == a['rel'] and a2['tipIn'] and a2['gap'] <= 30 and a2['clickable'] and a2['dim'], a2)
        pg.set_viewport_size({'width': 1440, 'height': 900}); pg.wait_for_timeout(400)
    n_before = len(ev(pg, 'guide_shown')); pg.wait_for_timeout(2500)
    ck(f'[{L}] A not timer-driven: nothing changes while waiting', len(ev(pg, 'guide_shown')) == n_before and pg.evaluate(SPOT, 'logbook')['guide'])
    pg.click('#scene-motion [data-id="logbook"]')
    until(pg, lambda s: s['scene'] == 'd22_logbook' and idle(s))
    ck(f'[{L}] A clicking the lit target opens it; spotlight leaves with the step', pg.evaluate("Voyage.state.scene") == 'd22_logbook' and pg.evaluate("Voyage.state.onboarding['guide:p_logbook']") == 'done')
    st2 = pg.evaluate(SPOT, 'humidity_strip')
    ck(f'[{L}] A the pink strip is the next lit target', st2 and st2['guide'] and st2['dim'] and st2['tipIn'] and st2['clickable'], st2)
    pg.click('#scene-motion [data-id="humidity_strip"]'); until(pg, lambda s: s['board'] == 'plan', 900); pg.wait_for_timeout(900)
    # ── F (first card): Crate 04 humidity acquired in the Day 11 dialogue
    s0 = pg.evaluate("window.__stamps"); c4 = [x for x in s0 if x['card'] == 'EV_P_CRATE04']
    ck(f'[{L}] F Crate 04 humidity: reveal shows its own artwork with "Evidence acquired / Added to the Captain’s Journal"', len(c4) == 1 and c4[0]['art'] == 'crate04_humidity' and (('Evidence acquired' in c4[0]['text'] and 'Added to the Captain’s Journal' in c4[0]['text']) if L == 'en' else ('获得证据卡' in c4[0]['text'] and '已收进船长手记' in c4[0]['text'])), c4)
    # ── B: Start Work by the task
    b = pg.evaluate("""(() => { const run = document.querySelector('#cb [data-act=run]'), task = document.querySelector('#cb .cb-task'), r = run.getBoundingClientRect(), t = task.getBoundingClientRect();
      return { inLeft: !!run.closest('.jb-left'), inRight: !!run.closest('.jb-right'), below: Math.round(r.top - t.bottom), dx: Math.round(r.left - t.left), disabled: run.disabled, n: document.querySelectorAll('#cb [data-act=run]').length,
        dim: !!document.querySelector('#cb.is-replay .cb-guide'), glow: getComputedStyle(document.querySelector('#cb .cb-crew.cb-guide')).boxShadow.indexOf('255, 190, 90') >= 0 }; })()""")
    ck(f'[{L}] B Start Work is on the left page, just under the task (one button)', b['inLeft'] and not b['inRight'] and 0 <= b['below'] <= 90 and b['n'] == 1, b)
    ck(f'[{L}] B validation unchanged: Start Work disabled until Marek is placed; A: Marek’s card is lit', b['disabled'] and b['glow'], b)
    if L == 'en': pg.screenshot(path='shots/rev-4-startwork-before.png')
    pg.click('#cb [data-act=run]', force=True); pg.wait_for_timeout(200); ck(f'[{L}] B clicking the disabled button does nothing', len(ev(pg, 'tutorial_run_turn')) == 0 and st(pg)['board'] == 'plan')
    pg.click('.cb-crew[data-crew="MAREK"]'); pg.wait_for_timeout(150); pg.click('.cb-slot[data-task="PROTECT_CARGO"][data-slot="1"]'); pg.wait_for_timeout(500)
    if L == 'en': pg.screenshot(path='shots/rev-4-startwork.png')
    pg.dblclick('#cb [data-act=run]'); until(pg, lambda s: 'cb-debrief' in s['sheet'], 900); pg.wait_for_timeout(600)
    ck(f'[{L}] B Start Work (double-clicked) starts the work exactly once', len(ev(pg, 'tutorial_run_turn')) == 1, len(ev(pg, 'tutorial_run_turn')))
    # ── C: back in the wheelhouse on Day 22, conversation over (11-17c: Look Around hint first, door lit after exploring)
    pg.click('#cb-debrief [data-db-go]')
    until(pg, lambda s: s['scene'] == 'd22_wheelhouse_return' and idle(s), 900)
    pg.wait_for_function("!document.getElementById('evidence-reveal').open && !document.querySelector('.stamp')", timeout=9000); pg.wait_for_timeout(600)
    HH = "(() => { const t = document.getElementById('hud-hint'); if (t.hidden) return null; const r = t.getBoundingClientRect(), on = document.querySelector('.has-hint'); const a = on ? on.getBoundingClientRect() : null; return { text: t.innerText.trim(), anchor: on ? on.id : null, under: a ? (r.top >= a.bottom && r.top - a.bottom < 24 && r.left <= a.left + a.width / 2 && r.right >= a.left + a.width / 2) : false, btns: t.querySelectorAll('button').length }; })()"
    h1 = pg.evaluate(HH); le = pg.evaluate("Voyage.log.events.filter(e => e.scene === 'd22_wheelhouse_return' && (e.type === 'dialogue_end' || e.type === 'card_obtained')).slice(-1)[0]"); hs = [e for e in ev(pg, 'hint_shown') if e['id'] == 'look']
    ck(f'[{L}] C Look Around hint appears when the conversation is over, under the Look Around button, nothing to click away', h1 and h1['anchor'] == 'btn-look' and h1['under'] and h1['btns'] == 0 and h1['text'] == ('Look Around shows what you can examine here.' if L == 'en' else '「查看周围」会标出这里能查看的东西。') and len(hs) == 1 and hs[0]['t'] >= le['t'], [h1, hs, le])
    ck(f'[{L}] C the door is not lit yet (one thing at a time), and no guidance was shown during the conversation', pg.evaluate("document.querySelectorAll('#scene-motion .is-guide').length") == 0 and not [e for e in ev(pg, 'guide_shown') if e['id'] == 'p_door'] and not [e for e in ev(pg, 'hint_shown') if e['t'] < le['t']])
    if L == 'en': pg.screenshot(path='shots/rev-8-look-hint.png')
    pg.wait_for_timeout(2500); ck(f'[{L}] C not timer-driven: the hint is still there, the door still unlit', pg.evaluate(HH) is not None and pg.evaluate("document.querySelectorAll('#scene-motion .is-guide').length") == 0)
    pg.click('#scene-motion [data-id="sam_checks"]'); pg.wait_for_timeout(500)
    for _ in range(10):
        s = st(pg)
        if idle(s) and not pg.evaluate("(() => { const n = document.getElementById('inspect'); return !!(n && !n.hidden); })()"): break
        pg.keyboard.press('Space'); pg.wait_for_timeout(300)
    pg.wait_for_timeout(600); ch = [x for x in pg.evaluate("window.__stamps") if x['card'] == 'EV_P_CHECKS']
    ck(f'[{L}] F Sam’s clipboard: Crate 04 checks card revealed with its artwork', len(ch) == 1 and ch[0]['art'] == 'crate04_checks', ch)
    pg.wait_for_function("Voyage.log.events.some(e => e.type === 'card_reveal_closed')", timeout=9000)
    order = pg.evaluate("(() => { const E = Voyage.log.events, sh = E.filter(e => e.type === 'card_reveal_shown' && e.card_id === 'EV_P_CHECKS')[0], cl = E.filter(e => e.type === 'card_reveal_closed' && sh && e.seq > sh.seq)[0], g = E.filter(e => e.type === 'guide_shown' && e.id === 'p_door')[0], h = E.filter(e => e.type === 'hint_shown' && e.id === 'records')[0]; return { shown: sh && sh.seq, closed: cl && cl.seq, guide: g && g.seq, hint: h ? h.seq : null }; })()")
    ck(f'[{L}] C the Records hint waits until the new card has been filed (nothing competes with the card)', order['shown'] and order['closed'] and (order['hint'] is None or order['hint'] > order['closed']), order)
    pg.wait_for_function("!document.getElementById('evidence-reveal').open && !document.querySelector('.stamp')", timeout=9000); pg.wait_for_timeout(600)
    c = pg.evaluate(SPOT, 'wheelhouse_door'); h2 = pg.evaluate(HH); hd = [e for e in ev(pg, 'hint_done') if e['id'] == 'look']
    ck(f'[{L}] C after the player has looked at something: the door is lit without dimming the room, with its instruction', c and c['guide'] and not c['dim'] and c['glow'] and c['tip'] == ('When you’re ready, step outside through the wheelhouse door.' if L == 'en' else '准备好了，就从驾驶台的门出去。') and c['tipIn'] and c['clickable'], c)
    ck(f'[{L}] C the Look Around hint retired itself; the Records & Log hint now hangs under the Journal button', len(hd) == 1 and hd[0]['how'] == 'explored' and h2 and h2['anchor'] == 'btn-journal' and h2['under'] and h2['text'] == ('Saved. Find it again in Journal → Records & Log.' if L == 'en' else '已保存。之后可在「船长手记 → 记录与日志」里再看。'), [hd, h2])
    if L == 'en': pg.screenshot(path='shots/rev-9-records-hint-door.png')
    pg.click('#btn-journal'); pg.wait_for_selector('#cb-journal:not([hidden])'); pg.wait_for_timeout(400)
    ck(f'[{L}] C opening the Journal retires the Records & Log hint', pg.evaluate("document.getElementById('hud-hint').hidden") and [e['how'] for e in ev(pg, 'hint_done') if e['id'] == 'records'] == ['used'])
    pg.click('#cb-journal [data-jclose]'); pg.wait_for_timeout(400)
    pg.click('#scene-motion [data-id="wheelhouse_door"]')
    # ── D: Day 23 after the briefing
    until(pg, lambda s: s['scene'] == 'd23_bridge' and idle(s), 1500)
    TOUR = "(() => { const s = document.querySelector('.stage').getBoundingClientRect(); return { chips: Object.fromEntries([...document.querySelectorAll('#scene-motion .is-tour')].map(b => [b.dataset.id, b.querySelector('.hs-chip').textContent])), dim: [...document.querySelectorAll('#scene-motion .is-tour, #scene-motion .is-guide')].some(b => /300vmax|rgba\\(4, 12, 16/.test(getComputedStyle(b).boxShadow)), inside: [...document.querySelectorAll('#scene-motion .hs-chip')].every(c => { const r = c.getBoundingClientRect(); return r.left >= s.left - 1 && r.right <= s.right + 1 && r.top >= s.top - 1 && r.bottom <= s.bottom + 1; }), single: document.querySelectorAll('#scene-motion .is-guide').length, tut: document.getElementById('tut').hidden ? '' : document.getElementById('tut').textContent, hint: !document.getElementById('hud-hint').hidden }; })()"
    d = pg.evaluate(TOUR); lbl = pg.evaluate("Object.fromEntries([...document.querySelectorAll('#scene-motion [data-id]')].map(b => [b.dataset.id, b.getAttribute('aria-label')]))")
    want = {'door_deck': 'Out to the foredeck and Hold 2', 'stairs_mess': 'Down to the mess', 'claire_talk': 'Talk to the crew', 'chart_table': 'Plan today’s work here when you’re ready'} if L == 'en' else {'door_deck': '去前甲板和 2 号货舱', 'stairs_mess': '下到餐厅', 'claire_talk': '可以和船员交谈', 'chart_table': '准备好了，在这里安排今天的工作'}
    ck(f'[{L}] D after the briefing: overview of the room (door, stairs, Claire, Journal) each with its label; the Journal is not the only thing lit', d['chips'] == want and d['single'] == 0, d)
    ck(f'[{L}] D overview: nothing dimmed, labels inside the scene, one sentence on top, no top-bar hint competing', not d['dim'] and d['inside'] and not d['hint'] and d['tut'] == ('Before work starts at nine, you can move around the ship and talk to the crew.' if L == 'en' else '九点开工前，你可以在船上走动，和船员交谈。'), d)
    ck(f'[{L}] D shown at once after the briefing (no idle nudge first)', len([e for e in ev(pg, 'guide_shown') if e['id'] == 'd23_tour']) == 1 and not [e for e in ev(pg, 'idle_nudge') if e['scene'] == 'd23_bridge'])
    ck(f'[{L}] D/6 labels: Journal book, chart, and Jonas’s night watch log are three different objects', lbl.get('chart_table') == ('Captain’s Journal · today’s work' if L == 'en' else '船长手记 · 今天的工作') and lbl.get('desk_chart') == ('Chart · open the Map' if L == 'en' else '海图 · 打开航海图') and lbl.get('night_log') == ('Night Watch Log · Jonas' if L == 'en' else '夜班值班日志 · Jonas'), lbl)
    art = pg.evaluate("document.querySelector('#art').innerHTML"); ck(f'[{L}] D/6 the desk book reads JOURNAL and a separate NIGHT WATCH notebook is drawn', (('JOURNAL' in art and 'NIGHT WATCH' in art) if L == 'en' else ('手记' in art and '夜班' in art)))
    if L == 'en': pg.screenshot(path='shots/rev-11-day23-overview.png')
    # ── E: the chart opens the Map, not the Journal
    pg.click('#scene-motion [data-id="desk_chart"]'); pg.wait_for_timeout(500)
    e1 = pg.evaluate("({ map: VoyageMap.isOpen, board: !document.getElementById('cb').hidden, journal: !!(document.getElementById('cb-journal') && !document.getElementById('cb-journal').hidden) })")
    ck(f'[{L}] E clicking the chart opens the Map (not the Journal)', e1['map'] and not e1['board'] and not e1['journal'] and ev(pg, 'map_open')[-1].get('via') == 'desk_chart', e1)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
    j1 = pg.evaluate(SPOT, 'chart_table'); t1 = pg.evaluate(TOUR)
    ck(f'[{L}] D the overview ends at the first use of anything; then the Journal alone is lit, softly (no dimming), with its instruction', not t1['chips'] and j1['guide'] and not j1['dim'] and j1['glow'] and j1['tip'] == ('When you’re ready, open the Captain’s Journal to plan today’s work.' if L == 'en' else '准备好了，就打开船长手记，安排今天的工作。') and j1['guides'] == 1 and pg.evaluate("Voyage.state.onboarding['guide:d23_tour']") == 'done', [t1, j1])
    ck(f'[{L}] D the Map hint is not needed any more: the player has already opened the Map', pg.evaluate("Voyage.state.onboarding['hint:map']") == 'done' and pg.evaluate("document.getElementById('hud-hint').hidden"))
    ck(f'[{L}] E closing the Map returns to the room; Journal guidance still on the Journal', not pg.evaluate("VoyageMap.isOpen") and pg.evaluate(SPOT, 'chart_table')['guide'] and pg.evaluate("Voyage.state.flags.route_outer || Voyage.state.flags.route_inner || null") is None)
    pg.click('#btn-map'); pg.wait_for_timeout(400); ck(f'[{L}] E the top-bar Map button opens the Map too', pg.evaluate("VoyageMap.isOpen")); pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    # ── F: night watch log, before / acquisition / Journal / enlarge / no duplicate
    pg.click('#btn-journal'); pg.wait_for_selector('#cb-journal:not([hidden])'); pg.wait_for_timeout(400)
    if not pg.query_selector('#cb-journal [data-jview]'): pg.click('#cb-journal [data-jtab="records"]'); pg.wait_for_timeout(300)
    pg.click('#cb-journal [data-jview="cards"]'); pg.wait_for_timeout(300)
    pre = pg.evaluate("[...document.querySelectorAll('#cb-journal .jr-card')].map(b => b.dataset.jrec)")
    ck(f'[{L}] F before it is found, the night watch log card is not in the Journal (cards so far: Day 11/22 only)', 'EV_NIGHT_LOG' not in pre and 'EV_P_CRATE04' in pre and 'EV_P_CHECKS' in pre and not any(x.startswith('MEM_') for x in pre), pre)
    pg.click('#cb-journal [data-jview="list"]'); pg.wait_for_timeout(200)
    ck(f'[{L}] F Memory card stays in the list as its own family (not in the evidence cards)', pg.evaluate("!!document.querySelector('#cb-journal .jr-row[data-jrec=MEM_P_TERSKEL]')"))
    pg.click('#cb-journal [data-jclose]'); pg.wait_for_timeout(300)
    pg.click('#scene-motion [data-id="night_log"]'); pg.wait_for_timeout(500)
    ck(f'[{L}] F/6 the notebook opens the night watch log document (not the Journal)', pg.evaluate("(() => { const n = document.getElementById('note'); return !!(n && !n.hidden) && /Jonas|J\\./.test(n.innerText); })()") and not pg.evaluate("!document.getElementById('cb').hidden"))
    note_close(pg); pg.wait_for_selector('#evidence-reveal[open] .evidence-reveal-card.is-revealed', timeout=5000); pg.wait_for_timeout(700)
    nl = [x for x in pg.evaluate("window.__stamps") if x['card'] == 'EV_NIGHT_LOG']
    ck(f'[{L}] F night watch log: correct artwork revealed on acquisition', len(nl) == 1 and nl[0]['art'] == 'night_log' and 'has-art' in nl[0]['cls'], nl)
    if L == 'en': pg.screenshot(path='shots/rev-1-acquisition.png')
    pg.wait_for_function("!document.getElementById('evidence-reveal').open && !document.querySelector('.stamp')", timeout=9000)
    pg.click('#btn-journal'); pg.wait_for_selector('#cb-journal:not([hidden])'); pg.wait_for_timeout(400)
    if not pg.query_selector('#cb-journal [data-jview]'): pg.click('#cb-journal [data-jtab="records"]'); pg.wait_for_timeout(300)
    pg.click('#cb-journal [data-jview="cards"]'); pg.wait_for_timeout(300)
    f = pg.evaluate("""(() => { const A = window.VOYAGE_CARD_ART, cs = [...document.querySelectorAll('#cb-journal .jr-card')]; return { ids: cs.map(b => b.dataset.jrec),
      arts: Object.fromEntries(cs.map(b => { const im = b.querySelector('img, image'); const src = im ? (im.getAttribute('src') || im.getAttribute('href')) : null; return [b.dataset.jrec, im ? Object.keys(A).find(k => A[k].src === src) : null]; })), loaded: cs.every(b => { const im = b.querySelector('img'); return !im || (im.complete && im.naturalWidth > 0); }) }; })()""")
    ck(f'[{L}] F the Journal shows the acquired card once, with its artwork, images decoded', f['ids'].count('EV_NIGHT_LOG') == 1 and f['arts'].get('EV_NIGHT_LOG') == 'night_log' and f['loaded'] and len(set(f['ids'])) == len(f['ids']), f)
    ck(f'[{L}] F briefing note and Terskel Cove log entry show their own (second-batch) artwork', f['arts'].get('EV_BRIEFING') == 'briefing_note' and f['arts'].get('EV_P_LOG_1130') == 'terskel_log', f['arts'])
    sel_before = len(ev(pg, 'record_selected')); pg.click('#cb-journal .jr-card[data-jrec="EV_NIGHT_LOG"]'); pg.wait_for_timeout(400)
    g = pg.evaluate("({ face: !document.querySelector('#cb-journal .jr-detail img, #cb-journal .jr-detail image') && !!document.querySelector('#cb-journal .jr-zlink[data-jcard=EV_NIGHT_LOG]'), doc: (document.querySelector('#cb-journal .jr-doc') || {}).innerText || '' })")
    ck(f'[{L}] F selecting the card shows its record: no second picture, an Enlarge link, and the full original text (03:10 knocking, nothing concluded)', g['face'] and '03:10' in g['doc'] and '03:40' in g['doc'] and len(ev(pg, 'record_selected')) == sel_before + 1, g)
    if L == 'en': pg.screenshot(path='shots/rev-2-card-in-journal.png')
    pg.click('#cb-journal .jr-zlink'); pg.wait_for_timeout(400)
    z = pg.evaluate("(() => { const b = document.getElementById('card-zoom'), im = b.querySelector('img'); return { open: !b.hidden, w: im ? im.getBoundingClientRect().width : 0, h: im ? im.getBoundingClientRect().height : 0, cap: b.innerText.replace(/\\s+/g, ' ').trim(), close: !!b.querySelector('[data-czx]') }; })()")
    ck(f'[{L}] F enlarge: big card with title and a Close control', z['open'] and z['w'] >= 400 and z['h'] <= 900 and z['close'] and ('Night log, Jonas' in z['cap'] or '夜' in z['cap']), z)
    if L == 'en': pg.screenshot(path='shots/rev-2b-card-enlarged.png')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    ck(f'[{L}] F Escape closes only the enlarged card; the Journal stays where it was', pg.evaluate("document.getElementById('card-zoom').hidden") and pg.evaluate("!document.getElementById('cb-journal').hidden") and pg.evaluate("!!document.querySelector('#cb-journal .jr-card[aria-current=true][data-jrec=EV_NIGHT_LOG]')"))
    pg.click('#cb-journal [data-jview="list"]'); pg.wait_for_timeout(300)
    lv = pg.evaluate("(() => { const sl = document.querySelector('#cb-journal .jr-slip').getBoundingClientRect(), dt = document.querySelector('#cb-journal .jr-detail').getBoundingClientRect(); return { face: !!document.querySelector('#cb-journal .jr-face[data-jcard=EV_NIGHT_LOG] :is(img, image)'), full: Math.abs(sl.left - dt.left) < 3 && Math.abs(sl.right - dt.right) < 3 }; })()")
    ck(f'[{L}] F list view: the card face sits beside the text; My Current Read spans the full page width', lv['face'] and lv['full'], lv)
    pg.click('#cb-journal .jr-face'); pg.wait_for_timeout(300); pg.click('#card-zoom [data-czx]'); pg.wait_for_timeout(300); ck(f'[{L}] F the Close button closes it', pg.evaluate("document.getElementById('card-zoom').hidden"))
    pg.click('#cb-journal [data-jview="cards"]'); pg.wait_for_timeout(300)
    ns = len(pg.evaluate("window.__stamps")); pg.click('#cb-journal [data-jclose]'); pg.wait_for_timeout(300)
    pg.click('#scene-motion [data-id="night_log"]'); pg.wait_for_timeout(400); note_close(pg); pg.wait_for_timeout(1300)
    pg.click('#btn-journal'); pg.wait_for_selector('#cb-journal:not([hidden])'); pg.wait_for_timeout(400)
    ck(f'[{L}] F reading it again / reopening the Journal: no second reveal, no duplicate card or event', len(pg.evaluate("window.__stamps")) == ns and len([e for e in ev(pg, 'card_obtained') if e['card_id'] == 'EV_NIGHT_LOG']) == 1 and pg.evaluate("[...document.querySelectorAll('#cb-journal .jr-card')].filter(b => b.dataset.jrec === 'EV_NIGHT_LOG').length") == 1)
    # ── D2: first time on the foredeck
    pg.click('#cb-journal [data-jclose]'); pg.wait_for_timeout(300)
    pg.click('#scene-motion [data-id="door_deck"]'); until(pg, lambda s: s['scene'] == 'd23_deck' and idle(s), 600); pg.wait_for_timeout(500)
    dk = pg.evaluate(TOUR); wantd = {'hold2_below': 'Go below to Hold 2', 'hold2_hatch': 'Inspection record', 'sam_talk': 'Talk to Sam'} if L == 'en' else {'hold2_below': '下到 2 号货舱', 'hold2_hatch': '检查记录', 'sam_talk': '和 Sam 交谈'}
    ck(f'[{L}] D2 first time on the foredeck: way below, hatch record and Sam are pointed out; nothing dimmed', dk['chips'] == wantd and not dk['dim'] and dk['inside'] and not dk['hint'], dk)
    if L == 'en': pg.screenshot(path='shots/rev-10-deck-overview.png')
    pg.click('#btn-look'); pg.wait_for_timeout(500); dk2 = pg.evaluate(TOUR)
    ck(f'[{L}] D2 pressing Look Around ends the overview; Look Around was used, so its hint is never shown again', not dk2['chips'] and pg.evaluate("Voyage.state.onboarding['hint:look:used']") is True and pg.evaluate("Voyage.state.onboarding['hint:look']") == 'done' and not dk2['hint'], dk2)
    pg.click('#scene-motion [data-id="hold2_below"]'); until(pg, lambda s: s['scene'] == 'd23_hold2' and idle(s), 600); pg.wait_for_timeout(300)
    pg.click('.hs-back'); until(pg, lambda s: s['scene'] == 'd23_deck' and idle(s), 600); pg.wait_for_timeout(400)
    ck(f'[{L}] D2 the foredeck overview is shown only once', not pg.evaluate(TOUR)['chips'] and len([e for e in ev(pg, 'guide_shown') if e['id'] == 'd23_deck_tour']) == 1)
    pg.click('.hs-back'); until(pg, lambda s: s['scene'] == 'd23_bridge' and idle(s), 600); pg.wait_for_timeout(400)
    j2 = pg.evaluate(SPOT, 'chart_table')
    ck(f'[{L}] D back in the wheelhouse after going elsewhere: no overview again, the Journal is lit softly', not pg.evaluate(TOUR)['chips'] and j2['guide'] and not j2['dim'] and j2['guides'] == 1, j2)
    if L == 'en': pg.screenshot(path='shots/rev-5-day23-journal-guidance.png')
    pg.click('#btn-journal'); pg.wait_for_selector('#cb-journal:not([hidden])'); pg.wait_for_timeout(400)
    # ── G: My Current Read
    pg.click('#cb-journal [data-jview="list"]'); pg.wait_for_timeout(300)
    what = pg.evaluate("(document.querySelector('#cb-journal .jr-slip .jr-what') || {}).textContent || ''")
    ck(f'[{L}] G My Current Read explains itself before anything is written', ('Record what you currently think matters' in what and 'earlier versions stay listed' in what) if L == 'en' else ('记下你现在认为重要的事' in what), what)
    def write(w, a, words=None):
        pg.click('#cb-journal [data-jread="edit"]'); pg.wait_for_timeout(250); pg.click(f'#cb-journal [data-jw="{w}"]'); pg.wait_for_timeout(80); pg.click(f'#cb-journal [data-ja="{a}"]'); pg.wait_for_timeout(80)
        if words is not None: pg.fill('#jr-words', words)
        pg.wait_for_timeout(80); pg.click('#cb-journal [data-jread="save"]'); pg.wait_for_timeout(350)
    pg.click('#cb-journal [data-jread="edit"]'); pg.wait_for_timeout(250); eh = pg.evaluate("document.querySelector('#cb-journal .jr-ed').innerText"); pg.click('#cb-journal [data-jread="cancel"]'); pg.wait_for_timeout(200)
    ck(f'[{L}] G editor: purpose sentence and what each question means', ('You can make notes about different events and revisit your interpretation as new information becomes available' in eh and 'Pick the one thing on your mind' in eh and 'How urgent it feels' in eh) if L == 'en' else ('你可以就不同的事情做笔记' in eh and '选一件你此刻最在意的事' in eh), eh[:300])
    write('knock', 'watch'); write('weather', 'soon')
    g1 = pg.evaluate("({ cur: document.querySelector('#cb-journal .jr-read').textContent, earlier: [...document.querySelectorAll('#cb-journal .jr-earlier li')].map(n => n.textContent) })"); rs = ev(pg, 'read_saved')
    ck(f'[{L}] G a note about a second event does not erase the first: the first is kept under the current one', len(g1['earlier']) == 1 and (('Knocking' in g1['earlier'][0] and 'weather' in g1['cur'].lower()) if L == 'en' else ('敲击' in g1['earlier'][0] and '天气' in g1['cur'])) and [r['replaced_same_time'] for r in rs] == [False, False], [g1, rs])
    write('weather', 'wait')
    g2 = pg.evaluate("({ cur: document.querySelector('#cb-journal .jr-read').textContent, earlier: [...document.querySelectorAll('#cb-journal .jr-earlier li')].map(n => n.textContent) })"); rs = ev(pg, 'read_saved')
    ck(f'[{L}] G revising the same concern replaces only that note; the unrelated earlier note is still there', len(g2['earlier']) == 1 and g2['earlier'] == g1['earlier'] and g2['cur'] != g1['cur'] and rs[-1]['replaced_same_time'] is True and rs[-1]['version'] == 2, [g2, rs[-1]])
    pg.click('#cb-journal [data-jclose]'); pg.wait_for_timeout(300)
    # ── D (cont.): the lit Journal opens Today's Work
    pg.click('#scene-motion [data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(600)
    ck(f'[{L}] D clicking the lit Journal opens the Journal (Today’s Work); the step is done', pg.evaluate("document.querySelector('#cb .jb-tab.is-on').textContent") == ('Today’s Work' if L == 'en' else pg.evaluate("document.querySelector('#cb .jb-tab.is-on').textContent")) and pg.evaluate("Voyage.state.onboarding['guide:d23_journal']") == 'done' and not pg.evaluate("VoyageMap.isOpen"))
    # ── H: matching assistance
    for cw, tk in [('CLAIRE', 'MF_RADIO'), ('SAM', 'HOLD2'), ('CAPTAIN', 'WX_LOG')]:
        pg.click(f'.cb-crew[data-crew="{cw}"]'); pg.wait_for_timeout(80)
        if cw == 'CLAIRE': hov = pg.evaluate("[...document.querySelectorAll('#cb .cb-slot')].map(s => s.innerText.replace(/\\s+/g, ' ').trim()).join(' | ')")
        pg.click(f'.cb-slot[data-task="{tk}"].can-drop:not(.is-filled) >> nth=0'); pg.wait_for_timeout(120)
    txt = pg.evaluate(TXT); tags = pg.evaluate("[...document.querySelectorAll('#cb .cb-roletag')].map(n => n.textContent)"); crew = pg.evaluate("[...document.querySelectorAll('#cb .cb-crew')].map(c => c.querySelector('.cb-crew-tags').innerText.replace(/\\s+/g, ' '))")
    ck(f'[{L}] H no "best" anywhere on the Day 23 board (slots, hints, tags)', not any(w in (txt + hov) for w in ['best', 'Best', '最合适']) and all(t_ not in ('best', '最合适') for t_ in tags), [tags, hov])
    ck(f'[{L}] H role words kept (lead / can do); crew specialties still on every card', (('lead' in tags and 'can do' in tags) if L == 'en' else ('负责' in tags and '可以做' in tags)) and len(crew) == 4 and all(len(c) > 3 for c in crew), [tags, crew])
    pg.click('#cb [data-act="rules"]'); pg.wait_for_timeout(300); rules = pg.evaluate("[...document.querySelectorAll('.cb-sheet')].filter(s => !s.hidden).map(s => s.innerText).join(' ')")
    ck(f'[{L}] H the Rules guide: three steps, no eligibility table, no ranking', pg.evaluate("document.querySelectorAll('#cb-rules .rg-steps li').length") == 3 and pg.evaluate("document.querySelectorAll('#cb-rules table').length") == 0 and 'best' not in rules and '最合适' not in rules, rules[:400])
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    h = pg.evaluate("(() => { const run = document.querySelector('#cb [data-act=run]'), ts = document.querySelector('#cb .cb-tasks').getBoundingClientRect(), r = run.getBoundingClientRect(); return { left: !!run.closest('.jb-left'), below: Math.round(r.top - ts.bottom), vis: r.bottom <= innerHeight && r.top >= 0 }; })()")
    ck(f'[{L}] B Day 23: Start the Day’s Work is on the left page under the tasks, on screen', h['left'] and 0 <= h['below'] <= 120 and h['vis'], h)
    # ── I: Reserve (Marek left without a task)
    box = pg.evaluate("document.querySelector('#cb .jb-box').innerText.replace(/\\s+/g, ' ')")
    ck(f'[{L}] I Reserve is named and explained on the board before work starts', (box == 'Reserve Unassigned crew continue their routine duties.') if L == 'en' else (box.startswith('预备') and '照常做日常值班' in box), box)
    if L == 'en': pg.screenshot(path='shots/rev-6-day23-board.png')
    pg.click('#cb [data-act="run"]'); pg.wait_for_timeout(300); conf = pg.evaluate("(document.getElementById('cb-confirm') || {}).innerText || ''")
    ck(f'[{L}] I the confirmation names who goes into reserve', ('In reserve: Marek' in conf) if L == 'en' else ('预备：Marek' in conf), conf)
    pg.click('#cb-confirm [data-go]'); pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'report_mid', 900); pg.wait_for_timeout(500)
    i = pg.evaluate("""(() => { const D = Voyage.state.d23 || {}; const cards = Object.fromEntries([...document.querySelectorAll('#cb .cb-crew')].map(c => [c.dataset.crew, c.querySelector('.cb-crew-where').textContent.trim()]));
      const slots = [...document.querySelectorAll('#cb .cb-slot.is-filled')].map(s => s.innerText); return { cards, marekInSlot: slots.some(s => /Marek/.test(s)), n: Object.keys(cards).length }; })()""")
    ck(f'[{L}] I after work starts Marek’s card reads Reserve and he is on no task (one state per person)', i['cards'].get('MAREK') == ('Reserve' if L == 'en' else '预备') and not i['marekInSlot'] and all(v != ('Reserve' if L == 'en' else '预备') for k, v in i['cards'].items() if k != 'MAREK'), i)
    st_wx = [x for x in pg.evaluate("window.__stamps") if x['card'] in ('EV_WX_CAPTAIN', 'EV_RADIO_CLAIRE', 'EV_HOLD2_FOUND')]
    ck(f'[{L}] F task results reveal their own artwork (pressure log, Northern Star, Hold 2 support with gap)', {x['card']: x['art'] for x in st_wx} == {'EV_WX_CAPTAIN': 'pressure_log', 'EV_RADIO_CLAIRE': 'radio_northern_star', 'EV_HOLD2_FOUND': 'hold2_support_gap'}, st_wx)
    pg.click('[data-act="continue"]'); pg.wait_for_timeout(300)
    s = until(pg, lambda s: s['board'] in ('revise', 'report_end'), 900); pg.wait_for_timeout(500)
    rv = pg.evaluate(TXT)
    ck(f'[{L}] I Reserve gives nothing extra: the existing 14:10 late-assignment offer for Marek is unchanged (one reassignment, same rule)', s['board'] == 'revise' and ('Marek' in rv), rv[:300])
    pg.click('[data-act="keep"]'); pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'report_end', 900); pg.wait_for_timeout(900)
    fl = pg.evaluate("Object.keys(Voyage.state.flags).filter(k => Voyage.state.flags[k]).sort()")
    ck(f'[{L}] H/I consequences as before for this plan (slack found by Sam, Marek not sent, sea-chest not done)', pg.evaluate("VoyageCards.snapshot().map(c => c.id)").count('EV_HOLD2_FOUND') == 1 and 'extra_work_declined' in fl and not any('sea_chest_done' == k for k in fl), fl)
    # ── J: on to the route decision and the end
    pg.click('#cb [data-act="continue"]'); pg.wait_for_timeout(600)
    if st(pg)['board'] == 'report_end' and pg.query_selector('#cb [data-act="continue"]'): pg.click('#cb [data-act="continue"]'); pg.wait_for_timeout(300)
    s = until(pg, lambda s: s['board'] == 'route', 1500); pg.wait_for_timeout(500)
    pg.click('button[data-route="OUTER_PELAGIC"]'); pg.wait_for_timeout(200); pg.click('[data-act="route_commit"]'); pg.wait_for_timeout(300); pg.click('#cb-confirm [data-go]'); pg.wait_for_timeout(400)
    for _ in range(400):
        s = st(pg)
        if 'cb-recap' in s['sheet'] or pg.query_selector('#title [data-d24]'): break
        if s['dlg']: pg.keyboard.press('Space')
        pg.wait_for_timeout(150)
    b_ = pg.query_selector('#cb-recap [data-d24]') or pg.query_selector('#title [data-d24]'); b_ and b_.click(); pg.wait_for_timeout(600)
    for _ in range(60):
        if pg.evaluate("Voyage.state.scene") in ('d24_outer', 'd24_inner') and not st(pg)['busy']: break
        pg.wait_for_timeout(200)
    evs = pg.evaluate("Voyage.log.events.map(e => ({ type: e.type, id: e.card_id || e.id || null, scene: e.scene }))")
    co = [e['id'] for e in evs if e['type'] == 'card_obtained']; rt = [e for e in evs if e['type'] in ('run_turn', 'tutorial_run_turn')]; rc = [e for e in evs if e['type'] == 'route_commit']
    gsn = {}; [gsn.__setitem__(e['id'], gsn.get(e['id'], 0) + 1) for e in evs if e['type'] == 'guide_shown']
    ck(f'[{L}] J reached the Day 24 opening for the committed route (Outer Pelagic: the opening leads on into the day since Phase 4.2)', pg.evaluate("Voyage.state.scene") in ('d24_outer', 'outer_d24_dawn'), pg.evaluate("Voyage.state.scene"))
    ck(f'[{L}] J no duplicate events: each card obtained once, one run per day, one route commit, each guidance step shown once (the soft Journal glow returns when the player comes back to the wheelhouse)', len(co) == len(set(co)) and len(rt) == 2 and len(rc) == 1 and all(v == 1 for k, v in gsn.items() if k != 'd23_journal'), [co, len(rt), len(rc), gsn])
    ck(f'[{L}] J no stale prompt or spotlight left at the end', pg.evaluate("Voyage.state.guide") is None and pg.evaluate("document.querySelectorAll('#scene-motion .is-guide, #scene-motion .hs-tip').length") == 0 and pg.evaluate("document.getElementById('tut').hidden"))
    stamps = pg.evaluate("window.__stamps"); amap = pg.evaluate("VoyageCards.artMap")
    ck(f'[{L}] J every reveal in the run used the artwork mapped to that evidence (or none); Memory card never used evidence styling', all((x['art'] == amap.get(x['card'])) for x in stamps if x['card'].startswith('EV_')) and all(('is-new' not in x['cls'] and x['art'] is None) for x in stamps if x['card'].startswith('MEM_')), stamps)
    ck(f'[{L}] J no JavaScript errors or failed assets in the whole run', not errs, errs)
    cx.close()
with sync_playwright() as p:
    br = p.chromium.launch()
    for L in ('en', 'zh'):
        try: run(br, L)
        except Exception as e: ck(f'[{L}] run completed', False, repr(e)[:700])
    # static checks on the mapping
    pg = br.new_page(); pg.goto((__import__('os').environ.get('NORTHLIGHT_URL') or 'http://127.0.0.1:8765/index.html')); pg.wait_for_timeout(500)
    m = pg.evaluate("""(() => { const A = window.VOYAGE_CARD_ART, M = VoyageCards.artMap, C = window.VOYAGE_CONTENT; const ev = Object.assign({}, C.days.d23.evidence, C.days.prologue.evidence);
      return { keys: Object.keys(A), unusedArt: Object.keys(A).filter(k => !Object.values(M).includes(k)), badIds: Object.keys(M).filter(id => !ev[id]), badKeys: Object.values(M).filter(k => !A[k]),
        noArt: Object.keys(ev).filter(id => /^EV_/.test(id) && !M[id]), okGap: ['EV_HOLD2_OK', 'EV_HOLD2_OK_CAPT', 'EV_HOLD2_OK_TEAM', 'EV_HOLD2_OK_MAREK'].every(id => /^hold2_ok_/.test((VoyageCards.art(id) || {}).key || '')) && new Set(['EV_HOLD2_OK', 'EV_HOLD2_OK_CAPT', 'EV_HOLD2_OK_TEAM', 'EV_HOLD2_OK_MAREK'].map(id => VoyageCards.art(id).key)).size === 4, mem: VoyageCards.art('MEM_P_TERSKEL') }; })()""")
    # [V3.3 bridge] Sam's chalk reference (EV_D23_H2_CRATE_REFERENCE) has no supplied card face yet: it shows as a plain paper card (never another card's art). Known and listed for the art pass.
    ck('mapping: all 16 supplied images are embedded and each is used; every mapped id is real evidence; nothing left without art except the new chalk reference (plain card, no art supplied yet)', m['noArt'] == ['EV_D23_H2_CRATE_REFERENCE'] and len(m['keys']) == 16 and not m['unusedArt'] and not m['badIds'] and not m['badKeys'], m)
    ck('mapping: nothing-moving Hold 2 results use the four "No loose movement" cards (one each), never the gap drawing; Memory card has no evidence art', m['okGap'] and m['mem'] is None, m)
    print('NO ARTWORK:', m['noArt'])
    br.close()
print(f'\n{sum(R)}/{len(R)} passed')
