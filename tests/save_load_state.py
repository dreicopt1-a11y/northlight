"""Save/Load stage 2: gameplay state out and back (docs/save-load-architecture.md, section 11, groups A and B).

Every record here is written by the GAME'S OWN serializer (Voyage.saveState(), called at a checkpoint) and only wrapped
by the test in the envelope the stage 1 boot path accepts (format, save_version, origin 'test-fixture'). "Reload" is
always a real one: the page is closed and a new page is opened, so every module variable is lost and only storage
survives. The last part closes the whole browser and starts it again on the same profile.

This is not a player save: the game still cannot write one, and nothing here shows that Save / Continue works for a player.

A  Day 23 and the prologue        B  the handoff and the Campaign State        X  wrong records        R  browser closed
(A15, the nine settlement plans against the recorded baseline, is its own suite: save_load_settlement.)"""
import json, pathlib, shutil, tempfile
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
exec(open(HERE / '_helpers.py').read())
KEY = 'northlight.test.fixture'
RUNP = 'voyage.d23.run.'
# The sink a checkpoint is reported to: the game's serializer is asked for the state, the test adds the envelope and
# keeps it in storage under the checkpoint's id. Window events and morale pulses are counted from the first frame.
SINK = """window.__saves = {}; window.__refused = []; window.__win = []; window.__pulse = 0; window.__rej = [];
  ['voyage:campaign', 'voyage:restored'].forEach(n => window.addEventListener(n, e => window.__win.push([n, e.detail && e.detail.type || null])));
  window.addEventListener('unhandledrejection', e => window.__rej.push(String(e.reason)));
  window.__wrap = st => Object.assign({ format: 'northlight.save', save_version: 1, origin: 'test-fixture' }, st);
  const arm = () => { if (!window.Voyage || !Voyage.onCheckpoint) return setTimeout(arm, 5);
    Voyage.onCheckpoint(c => { const r = Voyage.saveState(); if (!r.ok) return window.__refused.push([c.checkpoint, r.reason, r.why]);
      const rec = window.__wrap(r.state); window.__saves[c.checkpoint] = rec; try { localStorage.setItem('nl.t.' + c.checkpoint, JSON.stringify(rec)); } catch (e) {} }); };
  document.addEventListener('DOMContentLoaded', () => { arm(); const b = document.getElementById('hud-morale'); if (b) new MutationObserver(() => { if (b.classList.contains('is-up') || b.classList.contains('is-down')) window.__pulse++; }).observe(b, { attributes: true, attributeFilter: ['class'] }); });"""
SNAP = """() => { const K = VoyageCampaign, S = Voyage.state, sh = n => !!(n && !n.hidden && n.getClientRects().length), tl = document.getElementById('title');
  return { days: JSON.parse(JSON.stringify(VoyageDays.S)), persistent: JSON.parse(JSON.stringify(Voyage.persistent)), cards: VoyageCards.serialize(), ledger: VoyageDays.ledger().map(e => e.id), outbox: VoyageDays.outbox(),
    world: JSON.parse(JSON.stringify(VoyageWorld)), flags: JSON.parse(JSON.stringify(S.flags)), visited: Object.keys(S.visited).sort(), onboarding: JSON.parse(JSON.stringify(S.onboarding)), docs: JSON.parse(JSON.stringify(S.docs)),
    guide: S.guide ? S.guide.id : null, guideNext: S.guideNext ? S.guideNext.o.id : null, lit: [...document.querySelectorAll('#scene-motion .is-guide, #scene-motion .is-tour')].map(n => n.dataset.id).sort(),
    scene: S.scene, started: S.started, ended: S.ended, busy: S.busy, frames: Voyage.frames().length, halted: Voyage.halted(), session: Voyage.log.session, ev: Voyage.log.events.map(e => e.type),
    campaign: K.handoffStatus().active ? JSON.stringify(K.serialize(K.active())) : null, active: K.handoffStatus().active, morale: [VoyageMorale.value, VoyageMorale.band], pulse: window.__pulse, win: window.__win.slice(),
    reveal: document.getElementById('evidence-reveal').open, stamps: document.querySelectorAll('.stamp').length, count: ((document.querySelector('#btn-journal .cb-count') || {}).textContent || '0').trim(),
    title: sh(tl) ? tl.innerText.replace(/\\s+/g, ' ').trim() : null, d24btn: !!document.querySelector('#title [data-d24]'), recapbtn: !!document.querySelector('#title [data-recap]'), recap: !document.getElementById('cb-recap').hidden,
    runs: Object.keys(localStorage).filter(k => k.startsWith('voyage.d23.run.')).sort(), vnow: Voyage.voyageNow(), lnow: Voyage.log.now(), hs: [...document.querySelectorAll('#scene-motion [data-id]')].map(h => h.dataset.id), rej: window.__rej.slice(),
    dlgs: Voyage.log.events.filter(e => e.type === 'dialogue_start').map(e => e.dialogue), boards: Voyage.log.events.filter(e => e.type === 'chart_open').map(e => e.mode), refused: Voyage.log.events.filter(e => e.type === 'transaction_refused').map(e => [e.txn, e.reason]) }; }"""
GAMEPLAY = {'scene_enter', 'scene_exit', 'run_turn', 'resolution', 'outcome', 'revision_decision', 'revision_shown', 'route_commit', 'slice_end', 'card_obtained', 'evidence_discovered', 'campaign_transaction', 'assign', 'morale_event'}
def newpage(cx, url, sink=True):
    pg = cx.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    if sink: pg.add_init_script(SINK)
    pg.goto(url); pg.wait_for_timeout(450); return pg
def context(br, world='LATENT_SLACK'):
    cx = br.new_context(viewport={'width': 1440, 'height': 900}, reduced_motion='reduce')
    if world: cx.add_init_script("try { if (!localStorage.getItem('voyage.d23.world')) localStorage.setItem('voyage.d23.world', JSON.stringify({ mode: 'fixed', seed: '12345', hold2: '%s' })); } catch (e) {}" % world)
    return cx
def start(cx, q='?start=d23_brief', lang='en'):
    pg = newpage(cx, URL + q + '#' + lang); pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); pg.click('#start button'); return pg
def saved(pg, cp, wait=True):
    if wait: pg.wait_for_function("k => !!window.__saves[k]", arg=cp, timeout=60000)
    return pg.evaluate("k => window.__saves[k] || null", cp)
def rest_save(pg):
    try: pg.wait_for_function("!Voyage.ambient.run && !Voyage.title.cur", timeout=40000)   # spoken lines and passing titles end by themselves; a rest record waits for them
    except Exception: pass
    pg.wait_for_timeout(200); r = pg.evaluate("(() => { const r = Voyage.saveState(); return r.ok ? { ok: true, rec: window.__wrap(r.state) } : r; })()"); return r
def resume(cx, rec, lang='en', call=True, settle=900):
    """The page is closed already: write the record to the fixture key from a plain page, close that, open the resume page."""
    pg = newpage(cx, URL + '#' + lang, sink=False); pg.evaluate("([k, v]) => localStorage.setItem(k, v)", [KEY, json.dumps(rec)]); pg.close()
    pg = newpage(cx, URL + '?fixture=1#' + lang); pg.boot = pg.evaluate("({ mode: VoyageBoot.mode, reason: VoyageBoot.reason })")
    if call: pg.evaluate("() => { window.__r = 'pending'; Voyage.resumeFromBoot().then(r => { window.__r = r; }); }"); pg.wait_for_timeout(settle)
    return pg
def snap(pg): return pg.evaluate(SNAP)
J = lambda o: json.dumps(o, sort_keys=True, ensure_ascii=False)
def days_equal(rec, live, ignore=()):
    a = json.loads(json.dumps(rec['days'])); b = json.loads(json.dumps(live['days']))
    for k in a:
        for f in ignore: a[k].pop(f, None); b[k].pop(f, None)
    return [k + '.' + f for k in a for f in a[k] if J(a[k][f]) != J(b[k].get(f))]
# ── play, in stages that also work when the page was resumed part-way ──
def to_bridge(pg): until(pg, lambda s: s['scene'] == 'd23_bridge' and not s['busy'] and s['hs'] and not s['dlg'])
def plan_and_run(pg, plan):
    pg.click('.hs[data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500)
    for c, tk in plan: pg.click(f'.cb-crew[data-crew="{c}"]'); pg.wait_for_timeout(60); pg.click(f'.cb-slot[data-task="{tk}"].can-drop:not(.is-filled) >> nth=0'); pg.wait_for_timeout(60)
    pg.click('[data-act="run"]'); pg.wait_for_timeout(200)
    if st(pg)['sheet']: pg.click('#cb-confirm [data-go]'); pg.wait_for_timeout(300)
def report_mid(pg): until(pg, lambda s: s['board'] == 'report_mid'); pg.wait_for_timeout(600)
def decide(pg, accept):
    pg.click('[data-act="continue"]'); pg.wait_for_timeout(300)
    s = until(pg, lambda s: s['board'] in ('revise', 'report_end')); offered = s['board'] == 'revise'
    if offered:
        pg.wait_for_timeout(500)
        if accept: pg.click('.cb-crew[data-crew="MAREK"]'); pg.wait_for_timeout(120); pg.click('.cb-slot[data-task="HOLD2"].can-drop >> nth=0'); pg.wait_for_timeout(200); pg.click('[data-act="confirm"]')
        else: pg.click('[data-act="keep"]')
        pg.wait_for_timeout(300)
    return offered
def to_route_board(pg):
    until(pg, lambda s: s['board'] == 'report_end'); pg.wait_for_timeout(600); pg.click('#cb [data-act="continue"]'); pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'route'); pg.wait_for_timeout(600)
def choose_route(pg, route):
    pg.click(f'button[data-route="{route}"]'); pg.wait_for_timeout(200); pg.click('[data-act="route_commit"]'); pg.wait_for_timeout(300); pg.click('#cb-confirm [data-go]')
def to_end_card(pg): until(pg, lambda s: pg.evaluate("Voyage.state.ended === true && !!document.querySelector('#title [data-d24]')")); pg.wait_for_timeout(500)
def to_day24(pg):
    if pg.evaluate("!document.getElementById('cb-recap').hidden"): pg.click('#cb-recap [data-close]'); pg.wait_for_timeout(300)
    pg.click('#title [data-d24]'); pg.wait_for_function("/^d24_/.test(Voyage.state.scene || '')", timeout=60000)
def note_close(pg):
    for _ in range(8):
        if pg.evaluate("(() => { const n = document.getElementById('note'); return !!(n && !n.hidden); })()"): pg.keyboard.press('Space'); pg.wait_for_timeout(250)
        else: break
def take(pg, hotspot):
    """Use a hotspot that shows a document and files a card; close whatever it opened and wait for the room to be free."""
    pg.click(f'#scene-motion [data-id="{hotspot}"]'); pg.wait_for_timeout(500)
    for _ in range(60):
        s = pg.evaluate("({ note: !document.getElementById('note').hidden, di: !(document.getElementById('docinsp') || { hidden: true }).hidden, rev: document.getElementById('evidence-reveal').open, stamp: !!document.querySelector('.stamp'), busy: Voyage.state.busy })")
        if not (s['note'] or s['di'] or s['rev'] or s['stamp'] or s['busy']): break
        if s['di']: pg.keyboard.press('Escape')
        elif s['note']: pg.keyboard.press('Space')
        pg.wait_for_timeout(300)
    else: raise RuntimeError('take ' + hotspot + ': ' + json.dumps(s))
    pg.wait_for_timeout(300)
def journal_read(pg, card, worry, att, words):
    pg.click('#btn-journal'); pg.wait_for_selector('#cb-journal:not([hidden])'); pg.wait_for_timeout(400)
    if not pg.query_selector('#cb-journal [data-jrec]'): pg.click('#cb-journal [data-jtab="records"]'); pg.wait_for_timeout(300)
    pg.click(f'#cb-journal [data-jrec="{card}"]'); pg.wait_for_timeout(300)
    pg.click('#cb-journal [data-jread="edit"]'); pg.wait_for_timeout(250); pg.click(f'#cb-journal [data-jw="{worry}"]'); pg.wait_for_timeout(80); pg.click(f'#cb-journal [data-ja="{att}"]'); pg.wait_for_timeout(80)
    pg.fill('#jr-words', words); pg.wait_for_timeout(80); pg.click('#cb-journal [data-jread="save"]'); pg.wait_for_timeout(350)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    if pg.evaluate("!document.getElementById('cb-journal').hidden"): pg.click('#cb-journal [data-close], #cb-journal [data-jclose]'); pg.wait_for_timeout(300)
def play_day23(cx, plan='A', accept=True, route='SHERRARD_SOUND', lang='en', day24=True):
    """One uninterrupted Day 23 (to the Day 24 opening). Every marker it passes leaves its record in storage."""
    pg = start(cx, lang=lang); to_bridge(pg); plan_and_run(pg, PLANS[plan]); report_mid(pg); offered = decide(pg, accept); to_route_board(pg); choose_route(pg, route); to_end_card(pg)
    if day24: to_day24(pg); pg.wait_for_function("k => !!window.__saves[k]", arg='d24_inner_open' if route == 'SHERRARD_SOUND' else 'd24_outer_open', timeout=30000); pg.wait_for_timeout(300)
    return pg, offered

with sync_playwright() as p:
    br = p.chromium.launch()
    # ══ A18 · static rules over the content ══════════════════════════════════════════════════════════
    cx = context(br); pg = newpage(cx, URL + '#en')
    stat = pg.evaluate("""() => { const C = Voyage.content, cps = Voyage.checkpoints(), out = { found: cps.found, problems: cps.problems, afterGoto: [], gotoAndEnter: [], twoDecisions: [], decisionsNoMarker: [] };
      const marker = a => a && typeof a.checkpoint === 'string' && Object.keys(a).every(k => k === 'checkpoint' || k === 'if');
      const decision = a => a && (a.chart === 'plan' || a.chart === 'revise' || a.chart === 'route');
      const excl = (a, b) => { const A = [].concat(a.if || []), B = [].concat(b.if || []); return A.some(x => B.includes(x[0] === '!' ? x.slice(1) : '!' + x)); };
      Object.keys(C.scenes).forEach(id => { const sc = C.scenes[id];
        ['onFirstEnter', 'onEnter'].forEach(n => { const L = sc[n] || []; let since = 0;
          L.forEach((a, i) => { if ('goto' in a) L.slice(i + 1).forEach(b => { if (!excl(a, b)) out.afterGoto.push(id + '.' + n); });
            if (marker(a)) since = 0; if (decision(a)) { since++; if (since > 1) out.twoDecisions.push(id + '.' + n); } }); });
        if ((sc.onFirstEnter || []).some(a => 'goto' in a) && (sc.onEnter || []).length) out.gotoAndEnter.push(id);
        (sc.hotspots || []).forEach(h => (h.onClick || []).forEach((a, i) => { if ('goto' in a && (h.onClick || []).slice(i + 1).some(b => !excl(a, b))) out.afterGoto.push(id + '#' + h.id); })); });
      return out; }""")
    ids = [x['id'] for x in stat['found']]
    ck('A18 static: ten checkpoint ids and, since Phase 4.2, eighteen more for Outer Pelagic Days 24–25 and, since inner V1.4, eighteen for Sherrard Sound\'s, all different, each a standalone marker at the top level of a scene entry list (no problem reported by the game\'s own scan)', len(ids) == 46 and len(set(ids)) == 46 and len([i for i in ids if i.startswith('outer_')]) == 18 and len([i for i in ids if i.startswith('inner_')]) == 18 and stat['problems'] == [] and all(x['list'] == 'onFirstEnter' for x in stat['found']), stat)
    ck('A18 static: nothing can run after a goto in any scene entry list or hotspot list (only actions whose condition excludes the goto\'s follow one), and no scene that leaves by goto from onFirstEnter also has an onEnter', stat['afterGoto'] == [] and stat['gotoAndEnter'] == [], (stat['afterGoto'], stat['gotoAndEnter']))
    ck('A18 static: no scene entry list lets the player take two decisions (plan, 14:10, route) without a marker between them', stat['twoDecisions'] == [], stat['twoDecisions'])
    pg.close(); cx.close()

    # ══ A1 · Day 23 at rest: evidence found and read, a Journal note written (Scenario A) ══════════════════
    cx = context(br); pg = start(cx); to_bridge(pg)
    s0 = rest_save(pg)
    take(pg, 'night_log'); take(pg, 'weather_fax')
    journal_read(pg, 'EV_NIGHT_LOG', 'knock', 'watch', 'Jonas heard it twice. Ask Sam before noon.')
    pg.click('.hs[data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500)
    pg.click('.cb-crew[data-crew="SAM"]'); pg.wait_for_timeout(60); pg.click('.cb-slot[data-task="HOLD2"].can-drop:not(.is-filled) >> nth=0'); pg.wait_for_timeout(100)
    blocked = pg.evaluate("Voyage.saveState()"); draft_live = pg.evaluate("VoyageDays.S.d23.assign.HOLD2.slice()")
    pg.click('[data-act="back"]'); to_bridge(pg); pg.wait_for_timeout(300)
    r1 = rest_save(pg); before = snap(pg); rec = r1.get('rec')
    ck('A1 the serializer answers at rest (kind rest, the room, authority DAY23, no Campaign State) and refuses while the planning board is open', (s0.get('ok') or s0.get('reason') == 'NOT_AT_CHECKPOINT') and bool(r1.get('ok')) and rec['cursor'] == {'kind': 'rest', 'scene': 'd23_bridge'} and rec['authority'] == 'DAY23' and rec['campaign'] is None and blocked.get('ok') is False and blocked.get('reason') == 'NOT_AT_CHECKPOINT', (r1.get('reason'), blocked))
    txt = json.dumps(rec, ensure_ascii=False)
    ck('A1 what is written: the five-field world, both days, persistent, the full card records (order, seen_up_to, stampPlayed), the note the player typed; NOT the unconfirmed plan (Sam was on the board, the record has nobody placed), the event log, a board, or any narrative text or image',
       sorted(rec['world']) == ['hold2', 'roll', 'seed', 'seedFixed', 'source'] and sorted(rec['days']) == ['d23', 'prologue'] and rec['cards']['order'][-2:] == ['EV_NIGHT_LOG', 'EV_OLD_FAX'] and 'seen_up_to' in rec['cards'] and rec['cards']['records']['EV_NIGHT_LOG']['stampPlayed'] is True
       and rec['days']['d23']['reads'][-1]['words'] == 'Jonas heard it twice. Ask Sam before noon.' and draft_live == ['SAM'] and rec['days']['d23']['assign']['HOLD2'] == [] and rec['days']['d23']['plan']['visits'] == 1
       and 'events' not in rec and 'log' not in rec and 'Night Watch Log' not in txt and 'data:image' not in txt and '.png' not in txt and rec['transactions'] == [] and rec['outbox'] == [], (rec['cards']['order'], rec['days']['d23']['assign']))
    pg.close()
    pg = resume(cx, rec); a = snap(pg); r = pg.evaluate("window.__r")
    again = rest_save(pg); st2 = again.get('rec') or {}
    same_state = {k: J(st2.get(k)) == J(rec[k]) for k in rec if k not in ('clock',)}
    ck('A1 after a real reload the page is in the same room at rest, and the state the serializer writes there is identical to the record it was restored from, block by block (cursor, engine, persistent, world, days, cards, transactions, outbox); only the play clock has moved on',
       r and r['ok'] and r['authority'] == 'DAY23' and a['scene'] == 'd23_bridge' and not a['busy'] and a['frames'] == 0 and again.get('ok') and all(same_state.values()) and st2['clock']['active_play_ms'] >= rec['clock']['active_play_ms'], (r, same_state))
    ck('A1 evidence, Journal and guidance are back as they were: the same cards in the same order with their view counts, the unread count on the Journal button, the note, the hotspots, the same guidance step',
       a['cards'] == before['cards'] and a['count'] == before['count'] and a['days']['d23']['reads'] == before['days']['d23']['reads'] and a['days']['d23']['opened'] == before['days']['d23']['opened'] and sorted(a['hs']) == sorted(before['hs']) and a['guide'] == before['guide'] and a['guideNext'] == before['guideNext'] and a['lit'] == before['lit'], (a['count'], before['count'], a['guide'], before['guide'], a['lit'], before['lit']))
    ck('A1 nothing was awarded, played or counted again: no reveal, no stamp, no card_obtained / evidence_discovered / card_first_viewed, no scene_enter, no decision event; the new session starts with session_start (resumed), then session_resume and scene_restore; no morale pulse',
       not a['reveal'] and a['stamps'] == 0 and not (set(a['ev']) & (GAMEPLAY | {'card_first_viewed', 'card_reveal_shown'})) and a['ev'][0] == 'session_start' and [e for e in a['ev'] if e in ('session_resume', 'scene_restore', 'campaign_restore')] == ['session_resume', 'scene_restore'] and a['pulse'] == 0 and a['win'] == [['voyage:restored', None]] and not pg.errs, (a['ev'], a['pulse'], pg.errs))
    ck('A1 the hidden world is the recorded one in every consumer and was not rolled again (hidden_state marks it restored)', J(a['world']) == J(before['world']) and a['days']['d23']['hidden'] == before['days']['d23']['hidden'] and pg.evaluate("Voyage.log.events.find(e => e.type === 'hidden_state').restored === true") and pg.evaluate("JSON.stringify(Day23.world) === JSON.stringify(VoyageWorld)"), a['world'])
    # play carries on: a card already held is not given again, a new one goes to the end, the Journal shows the note
    take(pg, 'night_log'); n_after_old = pg.evaluate("Voyage.log.events.filter(e => e.type === 'card_obtained').length"); c = snap(pg)
    ck('A1 play carries on from there: the room\'s hotspots work, and opening the night log again awards nothing (no second card_obtained, order and view counts as they were)', n_after_old == 0 and c['cards']['order'] == before['cards']['order'] and J(c['cards']['records']) == J(before['cards']['records']) and 'note_shown' in c['ev'], (n_after_old, c['ev']))
    # the voyage clock: the plan board was first opened before the reload; it is confirmed now
    plan_and_run(pg, PLANS['A']); report_mid(pg); d = snap(pg); snp = d['days']['d23']['plan']['snapshot']
    stamps = [e['t'] for e in d['days']['d23']['evidence']]
    ck('A1 voyage clock: stored times carry on from the recorded play time (they do not restart with the session), so the planning time taken across the reload is positive and no longer than the play time, new stamps are later than every old one, and the order of evidence by time is unchanged',
       d['vnow'] >= rec['clock']['active_play_ms'] + d['lnow'] - 5 and 0 < snp['planning_ms'] <= d['vnow'] and d['days']['d23']['plan']['committedAt'] > rec['clock']['active_play_ms'] and stamps == sorted(stamps) and d['days']['d23']['midT'] > max(stamps[:len(rec['days']['d23']['evidence'])]) and d['days']['d23']['plan']['committedAt'] > d['lnow'], (snp['planning_ms'], d['vnow'], d['lnow'], rec['clock']))
    ck('A1 the plan visit counted before the reload is kept (two visits in all) and the 14:00 settlement ran once', d['days']['d23']['plan']['visits'] == 2 and d['ledger'] == ['d23:plan_commit', 'd23:settle:mid'] and d['ev'].count('resolution') == 1, (d['days']['d23']['plan']['visits'], d['ledger']))
    pg.close(); cx.close()

    # ══ One uninterrupted Day 23 per branch gives a record at every marker it passes ═════════════════════
    RUNS = {}
    def run(tag, **kw):
        cx = context(br); pg, offered = play_day23(cx, **kw); recs = pg.evaluate("window.__saves"); fin = snap(pg); ref = pg.evaluate("window.__refused"); errs = pg.errs; pg.close()
        RUNS[tag] = dict(cx=cx, recs=recs, fin=fin, offered=offered, refused=ref, errs=errs, kw=kw); return RUNS[tag]
    M = run('moved', plan='A', accept=True, route='SHERRARD_SOUND')
    K_ = run('kept', plan='A', accept=False, route='OUTER_PELAGIC')
    D23 = ['d23_brief_open', 'd23_1400_report', 'd23_1410_decided', 'd23_1730_results', 'd23_1800_meridian', 'd23_route_committed', 'd23_ended']
    ck('A reachability: an ordinary Day 23 passes every Day 23 marker and its route\'s Day 24 marker, in order, each accepted by the serializer (none refused); no page error',
       list(M['recs']) == D23 + ['d24_inner_open'] and list(K_['recs'])[:len(D23) + 1] == D23 + ['d24_outer_open'] and M['refused'] == [] and K_['refused'] == [] and not M['errs'] and not K_['errs'], (list(M['recs']), list(K_['recs']), M['refused'], M['errs']))
    ck('A each record names its marker and its authority: DAY23 without a Campaign State up to the end card, CAMPAIGN with the serialized Campaign State at the Day 24 opening; a marker record carries no guidance step',
       all(M['recs'][k]['cursor'] == {'kind': 'marker', 'scene': M['recs'][k]['cursor']['scene'], 'list': 'onFirstEnter', 'checkpoint': k} and M['recs'][k]['authority'] == 'DAY23' and M['recs'][k]['campaign'] is None and M['recs'][k]['engine']['guide'] is None for k in D23)
       and M['recs']['d24_inner_open']['authority'] == 'CAMPAIGN' and M['recs']['d24_inner_open']['campaign']['version'] == 6, {k: (v['authority'], v['cursor'], v['engine']['guide'], (v['campaign'] or {}).get('schema')) for k, v in M['recs'].items()})
    LED = {'d23_brief_open': [], 'd23_1400_report': ['d23:plan_commit', 'd23:settle:mid'], 'd23_1410_decided': ['d23:plan_commit', 'd23:settle:mid', 'd23:revision:1410'],
           'd23_1730_results': ['d23:plan_commit', 'd23:settle:mid', 'd23:revision:1410', 'd23:settle:end'], 'd23_1800_meridian': ['d23:plan_commit', 'd23:settle:mid', 'd23:revision:1410', 'd23:settle:end'],
           'd23_route_committed': ['d23:plan_commit', 'd23:settle:mid', 'd23:revision:1410', 'd23:settle:end', 'd23:route_commit'], 'd23_ended': ['d23:plan_commit', 'd23:settle:mid', 'd23:revision:1410', 'd23:settle:end', 'd23:route_commit', 'd23:end']}
    ck('A the ledger in each record is exactly what was committed before that marker (stable ids named after the decision opportunity), and the run record is owed (outbox) only in the d23_ended record',
       all([e['id'] for e in M['recs'][k]['transactions']] == LED[k] for k in D23) and all(len(M['recs'][k]['outbox']) == (1 if k == 'd23_ended' else 0) for k in D23) and M['recs']['d24_inner_open']['outbox'] == [], {k: [e['id'] for e in M['recs'][k]['transactions']] for k in D23})
    ck('A an uninterrupted voyage is unchanged: one run record written, one slice_end, each decision event once, the settlement run twice (14:00, 17:30), one handoff',
       len(M['fin']['runs']) == 1 and all(M['fin']['ev'].count(t) == 1 for t in ('slice_end', 'run_turn', 'revision_decision', 'route_commit', 'resolution', 'outcome')) and M['fin']['win'].count(['voyage:campaign', 'DAY_HANDOFF']) == 1 and M['fin']['refused'] == [] and M['fin']['outbox'] == [] and M['fin']['days']['d23']['saved'] is True, (M['fin']['runs'], M['fin']['refused']))

    def back(tag, cp, lang='en', settle=900):
        R_ = RUNS[tag]; pg = resume(R_['cx'], R_['recs'][cp], lang=lang, settle=settle); return pg, R_['recs'][cp]
    # ══ A4 · the 14:00 report ════════════════════════════════════════════════════════════════════════
    pg, rec = back('moved', 'd23_1400_report'); report_mid(pg); a = snap(pg)
    ck('A4 d23_1400_report: the 14:00 report is shown again; the settlement is NOT run again (no resolution, no evidence award, commitments unchanged, mid record identical); no decision is repeated',
       a['boards'] == ['report_mid'] and not (set(a['ev']) & GAMEPLAY) and J(a['days']['d23']['mid']) == J(rec['days']['d23']['mid']) and a['days']['d23']['commitments'] == rec['days']['d23']['commitments'] and a['cards']['order'] == rec['cards']['order'] and a['ledger'] == LED['d23_1400_report'] and not a['reveal'] and not pg.errs, (a['boards'], a['ev'][:14], pg.errs))
    offered = decide(pg, False); pg.wait_for_function("VoyageDays.S.d23.revisionDecision !== null", timeout=20000); b = snap(pg)
    ck('A4 the 14:10 decision is then asked for the first time in this timeline and taken once (here: keep)', offered and b['days']['d23']['revisionDecision']['kept'] is True and b['ev'].count('revision_decision') == 1 and b['persistent'].get('reassignment_used') in (None, False), b['days']['d23']['revisionDecision'])
    pg.close()
    # ══ A5 / A6 / A7 · after the 14:10 decision (Scenario B) ═════════════════════════════════════════
    for tag, line, used in (('moved', 'rev_moved', True), ('kept', 'rev_kept', False)):
        pg, rec = back(tag, 'd23_1410_decided', settle=1200); a = snap(pg)
        ck(f'A5/A6 d23_1410_decided ({tag}): the board is not offered again; the line that follows is the one this decision selects ({line}); the decision, the assignments, who was dispatched and the allowance ({"used" if used else "unused"}) are the recorded ones; no revision_shown / revision_decision in the new session',
           a['dlgs'][:1] == [line] and 'revise' not in a['boards'] and J(a['days']['d23']['revisionDecision']) == J(rec['days']['d23']['revisionDecision']) and J(a['days']['d23']['assign']) == J(rec['days']['d23']['assign']) and a['days']['d23']['dispatched'] == rec['days']['d23']['dispatched']
           and bool(a['persistent'].get('reassignment_used')) is used and bool(a['flags'].get('reassignment_used')) is used and not (set(a['ev']) & GAMEPLAY) and a['pulse'] == 0 and not pg.errs, (a['dlgs'], a['boards'], a['persistent'], a['ev'][:12], pg.errs))
        if tag == 'moved':
            before = snap(pg)
            again = pg.evaluate("""(async () => { const C = VoyageDays.commands, o = { a: C.decideRevision(true), b: C.decideRevision(false), c: C.commit() }; const n0 = Voyage.log.events.length;
              await Voyage.run([{ chart: 'revise', day: 'd23' }]); await Voyage.run([{ chart: 'plan', day: 'd23' }]); await Voyage.run([{ resolve: 'mid', day: 'd23' }]);
              o.board = !document.getElementById('cb').hidden; o.added = Voyage.log.events.slice(n0).map(e => e.type); return o; })()""")
            after = snap(pg)
            ck('A7 the same decisions asked for again by script (decideRevision either way, commit, the revise and plan boards, the 14:00 settlement): each answers ALREADY_APPLIED with the same id, no board opens, only transaction_refused is logged, and days, persistent, flags, cards and ledger are identical before and after',
               again['a'] == {'ok': False, 'reason': 'ALREADY_APPLIED', 'txn': 'd23:revision:1410'} and again['b'] == again['a'] and again['c'] == {'ok': False, 'reason': 'ALREADY_APPLIED', 'txn': 'd23:plan_commit'} and again['board'] is False and set(again['added']) == {'transaction_refused'} and len(again['added']) == 3
               and all(J(before[k]) == J(after[k]) for k in ('days', 'persistent', 'flags', 'cards', 'ledger')), again)
        # A8 / A9: carry on to 17:30 from here; the final settlement runs for the first time in this timeline
        to_route_board(pg); c = snap(pg); fin = RUNS[tag]['fin']
        ck(f'A8 ({tag}) carried on to 17:30 after the reload: the final settlement runs once, and its result (statuses, results, cargo, commitments, flags it sets) equals the uninterrupted run of the same plan',
           c['ev'].count('outcome') == 1 and J(c['days']['d23']['end']) == J(fin['days']['d23']['end']) and c['days']['d23']['cargo'] == fin['days']['d23']['cargo'] and {k: v for k, v in c['flags'].items() if not k.startswith('route_')} == {k: v for k, v in fin['flags'].items() if not k.startswith('route_')}, (c['days']['d23']['end'], fin['days']['d23']['end']))
        pg.close()
    pg, rec = back('moved', 'd23_1730_results'); until(pg, lambda s: s['board'] == 'report_end'); pg.wait_for_timeout(500); a = snap(pg)
    ck('A9 d23_1730_results: the results are shown; the 17:30 settlement is not run again (no outcome event); end record, cargo and results equal the recorded ones', 'outcome' not in a['ev'] and 'resolution' not in a['ev'] and J(a['days']['d23']['end']) == J(rec['days']['d23']['end']) and a['days']['d23']['cargo'] == rec['days']['d23']['cargo'] and a['boards'] == ['report_end'] and not pg.errs, (a['ev'][:12], pg.errs)); pg.close()
    # ══ A10 · the route is committed ═════════════════════════════════════════════════════════════════
    for tag, route, line in (('moved', 'SHERRARD_SOUND', 'route_go_inner'), ('kept', 'OUTER_PELAGIC', 'route_go_outer')):
        pg, rec = back(tag, 'd23_route_committed', settle=1200); a = snap(pg)
        r2 = pg.evaluate("VoyageDays.commands.commitRoute()")
        ck(f'A10 d23_route_committed ({route}): the route board is not shown again; the closing line is the one for this route ({line}); route, persistent.route_id and the route flags are the recorded ones; a second commitRoute() is refused (ALREADY_APPLIED); no route_commit in the new session',
           a['dlgs'][:1] == [line] and 'route' not in a['boards'] and a['days']['d23']['route']['id'] == route and a['persistent']['route_id'] == route and bool(a['flags'].get('route_inner')) == (route == 'SHERRARD_SOUND') and bool(a['flags'].get('route_outer')) == (route == 'OUTER_PELAGIC')
           and r2 == {'ok': False, 'reason': 'ALREADY_APPLIED', 'txn': 'd23:route_commit'} and 'route_commit' not in a['ev'] and not pg.errs, (a['dlgs'], a['boards'], r2, pg.errs))
        pg.close()
    # ══ A11 / A12 / A13 · the Day 23 end card (Scenario C) ═══════════════════════════════════════════
    for tag, route, scene, cp24 in (('moved', 'SHERRARD_SOUND', 'd24_inner', 'd24_inner_open'), ('kept', 'OUTER_PELAGIC', 'd24_outer', 'd24_outer_open')):
        cx = RUNS[tag]['cx']; rec = RUNS[tag]['recs']['d23_ended']; fin = RUNS[tag]['fin']
        runs0 = fin['runs']; pg0 = newpage(cx, URL + '#en', sink=False); body0 = pg0.evaluate("k => localStorage.getItem(k)", runs0[0]); pg0.close()
        seen = []
        for n in (1, 2):
            pg = resume(cx, rec, settle=1500); to_end_card(pg); a = snap(pg); seen.append(a)
            if n == 1: pg.close()
        ck(f'A11 d23_ended ({route}), resumed twice: the end card is back with both buttons and the recap opens; the day is ended and nothing is re-run: no outcome, no route_commit, no slice_end, no handoff in either new session',
           all(x['ended'] and x['d24btn'] and x['recapbtn'] and x['recap'] and x['days']['d23']['ended'] is True and not (set(x['ev']) & GAMEPLAY) and x['win'] == [['voyage:restored', None]] and not x['active'] for x in seen) and ('SHERRARD' if route == 'SHERRARD_SOUND' else 'OUTER') in (seen[0]['title'] or '').upper(), (seen[0]['title'], seen[0]['ev']))
        body1 = pg.evaluate("k => localStorage.getItem(k)", runs0[0])
        ck(f'A11 ({route}) exactly one Day 23 run record exists for the voyage after both resumes, under the play session that ended the day, byte-identical to the one first written; the outbox is empty and Day 23 is marked saved',
           seen[1]['runs'] == runs0 and len(runs0) == 1 and body1 == body0 and seen[1]['outbox'] == [] and seen[1]['days']['d23']['saved'] is True and J(json.loads(body0)['end']) == J(rec['days']['d23']['end']), (seen[1]['runs'], runs0))
        ck(f'A ({route}) the end card restored from d23_ended is not itself a place the serializer will write (an end card is up): the next record comes from the Day 24 marker', pg.evaluate("Voyage.saveState()") == {'ok': False, 'reason': 'NOT_AT_CHECKPOINT', 'why': 'END_CARD'}, pg.evaluate("Voyage.saveState()"))
        # A12: on to Day 24 from the restored card
        to_day24(pg); r24 = saved(pg, cp24); pg.wait_for_timeout(400); b = snap(pg)
        ck(f'A12 ({route}) the Day 24 button on the restored card leads to the right opening ({scene}) through ONE handoff; the Campaign State is active; the record the game writes at {cp24} has authority CAMPAIGN; still one run record and no second slice_end',
           b['scene'] == scene and b['active'] and b['win'].count(['voyage:campaign', 'DAY_HANDOFF']) == 1 and r24 and r24['authority'] == 'CAMPAIGN' and r24['campaign']['voyage']['route']['id'] == route and b['runs'] == runs0 and 'slice_end' not in b['ev'] and b['ev'].count('scene_enter') == 1 and not pg.errs, (b['scene'], b['win'], pg.errs))
        ck(f'A12 ({route}) the Campaign State handed off after the reload is identical to the one of the uninterrupted voyage', b['campaign'] == fin['campaign'], '')
        # double click on the Day 24 button cannot hand off twice (existing guard), and a second handoff call is refused
        ck(f'A12 ({route}) a second handoff is refused (ALREADY_ACTIVE)', pg.evaluate("VoyageCampaign.handoffToDay24().reason") == 'ALREADY_ACTIVE'); pg.close()
    # A13: the page was closed after the day ended but before the run record reached storage
    cx = RUNS['moved']['cx']; rec = RUNS['moved']['recs']['d23_ended']; pg0 = newpage(cx, URL + '#en', sink=False); key = RUNS['moved']['fin']['runs'][0]; pg0.evaluate("k => localStorage.removeItem(k)", key); gone = pg0.evaluate("Object.keys(localStorage).filter(k => k.startsWith('voyage.d23.run.')).length"); pg0.close()
    pg = resume(cx, rec, settle=1500); to_end_card(pg); a = snap(pg); body = pg.evaluate("k => localStorage.getItem(k)", key); pg.close()
    pg = resume(cx, rec, settle=1500); to_end_card(pg); a2 = snap(pg); pg.close()
    ck('A13 run record missing from storage (the write never happened): the record owed in the outbox is written on resume, once, under the same id and with the recorded content; a further resume does not write another',
       gone == 0 and a['runs'] == [key] and J(json.loads(body)) == J(rec['outbox'][0]['record']) and a['outbox'] == [] and a2['runs'] == [key] and 'slice_end' not in a['ev'] + a2['ev'], (gone, a['runs'], a2['runs']))

    # ══ B · the Campaign State after the handoff (Scenario E) ════════════════════════════════════════
    for tag, cp24, scene, lang in (('moved', 'd24_inner_open', 'd24_inner', 'en'), ('kept', 'd24_outer_open', 'd24_outer', 'en'), ('moved', 'd24_inner_open', 'd24_inner', 'zh')):
        rec = RUNS[tag]['recs'][cp24]; fin = RUNS[tag]['fin']; shots = []
        N = 3 if lang == 'en' and tag == 'moved' else 1
        for n in range(N):
            pg = resume(RUNS[tag]['cx'], rec, lang=lang, settle=1500)
            # [Phase 4.2] Outer Pelagic's opening leads on into the playable day: its list ends in a goto and the day waits at its first line, so the resume is judged there
            # [inner V1.4] so does Sherrard Sound's
            dawn = 'outer_d24_dawn' if scene == 'd24_outer' else 'inner_d24_dawn'
            pg.wait_for_function("d => Voyage.state.scene === d && !document.getElementById('dialogue').hidden", arg=dawn, timeout=40000)
            pg.wait_for_timeout(500); shots.append(snap(pg))
            if n < N - 1: pg.close()
        a = shots[0]
        ck(f'B1 [{scene} {lang}] Day 24 opening: the Campaign State is active and byte-identical to the recorded one (and to the uninterrupted voyage); the scene is the route\'s; the opening plays again to its end card; one RESTORE announcement; no DAY_HANDOFF, no scene_enter, no decision event; morale comes from the Campaign State without a pulse',
           a['active'] and a['campaign'] == json.dumps(rec['campaign'], separators=(',', ':'), ensure_ascii=False) and a['campaign'] == fin['campaign'] and a['win'] == [['voyage:campaign', 'RESTORE'], ['voyage:restored', None]]
           and (a['scene'] == ('outer_d24_dawn' if scene == 'd24_outer' else 'inner_d24_dawn') and not (set(a['ev']) & (GAMEPLAY - {'scene_enter', 'scene_exit'})) and a['ev'].count('scene_enter') == 1)   # [4.2, inner V1.4] the opening goes on into the day: one scene change, no decision, nothing dispatched
           and a['morale'] == fin['morale'] and a['pulse'] == 0 and not pg.errs, (a['win'], a['ev'], a['title'], pg.errs))
        if len(shots) == 3: ck('B2 three reloads of the same record give the same Campaign State, days, cards and world each time', all(x['campaign'] == a['campaign'] and J(x['days']) == J(a['days']) and J(x['cards']) == J(a['cards']) and J(x['world']) == J(a['world']) for x in shots), '')
        if lang == 'en' and tag == 'moved':
            ck('B9 the restore is recorded in the new session in this order, from seq 1: session_start (resumed), hidden_state (restored world), session_resume, campaign_restore, scene_restore; none of the decision or handoff events',
               [e for e in a['ev'] if e in ('session_start', 'hidden_state', 'session_resume', 'campaign_restore', 'scene_restore')] == ['session_start', 'hidden_state', 'session_resume', 'campaign_restore', 'scene_restore'] and pg.evaluate("Voyage.log.events[0].seq === 1 && Voyage.log.events[0].resumed === true"), a['ev'])
            ck('B3 a handoff asked for after the restore answers ALREADY_ACTIVE and the state does not move', pg.evaluate("VoyageCampaign.handoffToDay24().reason") == 'ALREADY_ACTIVE' and snap(pg)['campaign'] == a['campaign'])
            before = snap(pg)
            out = pg.evaluate("""(async () => { const C = VoyageDays.commands, o = { commit: C.commit(), revise: C.decideRevision(true), route: C.commitRoute(), end: C.endDay(), morale: VoyageMorale.apply('D23_GOOD_COFFEE') };
              const n0 = Voyage.log.events.length; await Voyage.run([{ resolve: 'mid', day: 'd23' }, { resolve: 'end', day: 'd23' }, { chart: 'plan', day: 'd23' }, { chart: 'revise', day: 'd23' }, { chart: 'route', day: 'd23' }, { evidence: 'EV_HOLD2_TAG', via: 'task', day: 'd23' }, { endSlice: {} }]);
              o.added = Voyage.log.events.slice(n0).map(e => e.type + (e.reason ? ':' + e.reason : '')); o.board = !document.getElementById('cb').hidden; return o; })()""")
            after = snap(pg)
            ck('B7 after the handoff every Day 23 mutator is refused for CAMPAIGN_AUTHORITY (plan, 14:10, route, end of day, both settlements, the three decision boards, recording a card, endSlice) and VoyageMorale.apply() is refused: each leaves a refusal in the log, no board opens, and the Day 23 block, Voyage.persistent, flags, cards, ledger, morale and the Campaign State are byte-identical before and after',
               all(out[k].get('reason') == 'CAMPAIGN_AUTHORITY' and out[k]['ok'] is False for k in ('commit', 'revise', 'route', 'end')) and not (out['morale'] or {}).get('ok', False) and out['board'] is False and all(x == 'transaction_refused:CAMPAIGN_AUTHORITY' for x in out['added']) and len(out['added']) == 8
               and all(J(before[k]) == J(after[k]) for k in ('days', 'persistent', 'flags', 'cards', 'ledger', 'campaign', 'morale', 'runs')), (out, [k for k in ('days', 'persistent', 'flags', 'cards', 'ledger', 'campaign', 'morale', 'runs') if J(before[k]) != J(after[k])]))
        pg.close()

    # ══ A14 · language (same state, texts in the current language) ═══════════════════════════════════
    pg, rec = back('moved', 'd23_1410_decided', lang='zh', settle=1200); a = snap(pg); line = pg.evaluate("document.getElementById('dialogue').innerText")
    ck('A14 recorded in English, resumed in Chinese: the same decision line plays (rev_moved), shown in Chinese; days, persistent, cards and ledger are the recorded ones; the record itself holds no text in either language',
       a['dlgs'][:1] == ['rev_moved'] and any('一' <= ch <= '鿿' for ch in line) and days_equal(rec, a) == [] and J(a['persistent']) == J(rec['persistent']) and J(a['cards']) == J(rec['cards']) and not pg.errs, (line[:60], days_equal(rec, a), pg.errs)); pg.close()
    Z = run('zh', plan='A', accept=True, route='SHERRARD_SOUND', lang='zh')
    strip = lambda r: {k: (r[k] if k not in ('clock', 'transactions', 'days', 'cards', 'persistent', 'engine', 'campaign', 'outbox') else None) for k in r}
    shape = lambda r: (r['cursor'], r['authority'], [e['id'] for e in r['transactions']], r['cards']['order'], J(r['days']['d23']['revisionDecision']), J(r['days']['d23']['end']), r['persistent'].get('route_id'), sorted(k for k, v in r['engine']['flags'].items() if v))
    ck('A14 a voyage played in Chinese writes the same state at every marker as the same voyage in English (cursor, authority, ledger, card order, decision, final settlement, route, flags)', list(Z['recs']) == list(M['recs']) and all(shape(Z['recs'][k]) == shape(M['recs'][k]) for k in M['recs']) and not Z['errs'], [k for k in M['recs'] if k in Z['recs'] and shape(Z['recs'][k]) != shape(M['recs'][k])])
    for cp, want in (('d23_1410_decided', 'rev_moved'), ('d23_route_committed', 'route_go_inner')):
        pg, rec = back('zh', cp, lang='zh', settle=1200); a = snap(pg)
        ck(f'A14 [zh] {cp}: resumes in Chinese with the same line ({want}), no board again, nothing re-run', a['dlgs'][:1] == [want] and not (set(a['boards']) & {'revise', 'route'}) and not (set(a['ev']) & GAMEPLAY) and not pg.errs, (a['dlgs'], a['boards'], pg.errs)); pg.close()
    pg, rec = back('zh', 'd24_inner_open', lang='en', settle=1500); pg.wait_for_timeout(1500); a = snap(pg)
    ck('A14 recorded in Chinese, resumed in English at the Day 24 opening: Campaign State byte-identical, English end card', a['campaign'] == json.dumps(rec['campaign'], separators=(',', ':'), ensure_ascii=False) and a['active'] and not pg.errs, pg.errs); pg.close()

    # ══ X · wrong records made from a game-written one are refused before anything is applied ════════
    base = M['recs']['d23_1410_decided']; cxx = context(br)
    def bad(change, rec=base):
        fx = json.loads(json.dumps(rec)); change(fx); pg = resume(cxx, fx, settle=500); r = pg.evaluate("window.__r"); s = snap(pg); e = pg.errs; pg.close(); return r, s, e
    def d(f): return lambda x: f(x['days']['d23'])
    CASES = {
      'unknown scene in the cursor': lambda x: x['cursor'].__setitem__('scene', 'd23_nowhere'), 'unknown checkpoint id': lambda x: x['cursor'].__setitem__('checkpoint', 'd23_not_a_marker'), 'cursor in a memory scene': lambda x: (x.__setitem__('cursor', {'kind': 'rest', 'scene': 'd11_cove'}), x['engine']['visited'].__setitem__('d11_cove', True)),
      'unknown task in the assignments': d(lambda D: D['assign'].__setitem__('NO_SUCH_TASK', [])), 'unknown crew in the assignments': d(lambda D: D['assign']['HOLD2'].append('NOBODY')), 'unknown crew in the decision': d(lambda D: D['revisionDecision'].__setitem__('moved', 'NOBODY')),
      'unknown task in the decision': d(lambda D: D['revisionDecision'].__setitem__('to', 'NO_SUCH_TASK')), 'unknown evidence in the day': d(lambda D: D['evidence'].append({'id': 'EV_NOPE', 'type': 'EVIDENCE', 't': 1, 'phase': 'turn', 'place': '', 'origin': 'x'})),
      'unknown card in the card records': lambda x: x['cards']['records'].__setitem__('EV_NOPE', dict(x['cards']['records']['EV_BRIEFING'])), 'card order names a card the days do not list': lambda x: x['cards']['order'].append('EV_HOLD2_TAG'),
      'card order changed': lambda x: x['cards']['order'].reverse(), 'a card record without its fields': lambda x: x['cards']['records']['EV_BRIEFING'].pop('stampPlayed'), 'seen_up_to beyond the cards': lambda x: x['cards'].__setitem__('seen_up_to', 99),
      'unknown scene in visited': lambda x: x['engine']['visited'].__setitem__('d23_nowhere', True), 'unknown scene in areas': d(lambda D: D['areas'].append('d23_nowhere')), 'a read naming unknown evidence': d(lambda D: D['reads'].append({'v': 1, 'ship': '09:00', 't': 1, 'worry': 'x', 'attention': 'y', 'based': ['EV_NOPE'], 'words': ''})),
      'ledger entry removed': lambda x: x['transactions'].pop(), 'ledger entry added': lambda x: x['transactions'].append({'id': 'd23:route_commit', 'at_ms': 5}), 'ledger entry twice': lambda x: x['transactions'].append(dict(x['transactions'][0])), 'ledger entry of an unknown kind': lambda x: x['transactions'].append({'id': 'd23:dispatch:morning', 'at_ms': 5}),
      'decision without the 14:00 settlement': d(lambda D: D.__setitem__('mid', None)), 'allowance used but the decision says kept': d(lambda D: D['revisionDecision'].update({'kept': True})), 'allowance flag disagrees': lambda x: x['persistent'].__setitem__('reassignment_used', False),
      'committed flag disagrees': lambda x: x['engine']['flags'].__setitem__('plan_committed', False), 'route without the final settlement': d(lambda D: D.__setitem__('route', {'id': 'SHERRARD_SOUND'})), 'a run record owed before the day ended': lambda x: x['outbox'].append(dict(M['recs']['d23_ended']['outbox'][0])),
      'authority CAMPAIGN on a Day 23 scene': lambda x: x.__setitem__('authority', 'CAMPAIGN'), 'Campaign State under the Day 23 authority': lambda x: x.__setitem__('campaign', M['recs']['d24_inner_open']['campaign']), 'a guidance step with a marker cursor': lambda x: x['engine'].__setitem__('guide', {'id': 'd23_tour', 'target': None, 'soft': False, 'tour': ['chart_table'], 'next': None, 'scene': 'd23_1400'}),
      'clock negative': lambda x: x['clock'].__setitem__('active_play_ms', -5), 'evidence without its flag': lambda x: x['engine']['flags'].pop('seen_EV_BRIEFING') }
    out = {}
    for name, ch in CASES.items(): out[name] = bad(ch)
    wrong = {k: (v[0], v[1]['scene'], v[2]) for k, v in out.items() if not (v[0] and v[0]['ok'] is False and v[0]['reason'] == 'INVALID_RECORD' and v[0]['discard'] is False and v[0]['errors'] and not v[1]['started'] and v[1]['session'] is None and v[1]['ev'] == [] and v[1]['halted'] == 'INVALID_RECORD' and v[1]['ledger'] == [] and v[1]['cards']['order'] == [] and not v[2])}
    ck(f'X {len(CASES)} wrong records, each made from a game-written record by one change (unknown task, crew, scene, evidence, card or checkpoint id; a cursor in a memory scene; ledger, cards, flags or allowance that disagree with the results; a wrong authority): every one is refused as INVALID_RECORD before anything is applied (no session, no event, no card or ledger put in), the page halts, and no other scene is shown or entered', not wrong, wrong)
    ck('X the refusal says what is wrong', 'unknown scene' in J(out['unknown scene in the cursor'][0]['errors']) and 'unknown checkpoint' in J(out['unknown checkpoint id'][0]['errors']) and 'NOBODY' in J(out['unknown crew in the assignments'][0]['errors']) and 'EV_NOPE' in J(out['unknown card in the card records'][0]['errors']) and 'ledger' in J(out['ledger entry removed'][0]['errors']) and 'memory scene' in J(out['cursor in a memory scene'][0]['errors']), {k: v[0]['errors'][:1] for k, v in out.items()})
    draft = json.loads(json.dumps(M['recs']['d23_brief_open'])); r_d, s_d, e_d = bad(lambda x: x['days']['d23']['assign']['HOLD2'].append('SAM'), rec=draft)
    ck('X a record holding an unconfirmed plan is refused (the serializer never writes one)', r_d['reason'] == 'INVALID_RECORD' and 'unconfirmed plan' in J(r_d['errors']), r_d)
    cxx.close()

    # ══ Review corrections (counted separately at the end) ═══════════════════════════════════════════
    N0 = len(R); cxr = context(br)
    def refuse(rec, change, pre=None):
        fx = json.loads(json.dumps(rec)); change(fx)
        pg = newpage(cxr, URL + '#en', sink=False); pg.evaluate("([k, v]) => localStorage.setItem(k, v)", [KEY, json.dumps(fx)])
        if pre: pg.evaluate(pre)
        pg.close(); pg = newpage(cxr, URL + '?fixture=1#en'); s0 = snap(pg)
        pg.evaluate("() => { window.__r = 'pending'; Voyage.resumeFromBoot().then(r => { window.__r = r; }); }"); pg.wait_for_timeout(500); r = pg.evaluate("window.__r"); s1 = snap(pg); e = pg.errs; pg.close(); return r, s0, s1, e
    UNTOUCHED = lambda s0, s1: all(J(s0[k]) == J(s1[k]) for k in ('days', 'persistent', 'cards', 'ledger', 'outbox', 'flags', 'visited', 'onboarding', 'world', 'campaign', 'runs', 'scene')) and not s1['started'] and s1['session'] is None and s1['ev'] == [] and s1['win'] == []
    # Fix 1 · each required owner block missing, under each authority
    res = {}
    for auth, rec in (('DAY23', M['recs']['d23_1410_decided']), ('CAMPAIGN', M['recs']['d24_inner_open'])):
        for blk in ('cards', 'transactions', 'outbox', 'clock'):
            res[(auth, blk, 'absent')] = refuse(rec, lambda x, b=blk: x.pop(b)); res[(auth, blk, 'null')] = refuse(rec, lambda x, b=blk: x.__setitem__(b, None))
    wrongb = {str(k): (v[0], v[3]) for k, v in res.items() if not (v[0] and v[0] != 'pending' and v[0]['ok'] is False and v[0]['reason'] == 'INVALID_RECORD' and v[0]['discard'] is False and (k[1] + ': missing') in J(v[0]['errors']) and UNTOUCHED(v[1], v[2]) and v[2]['halted'] == 'INVALID_RECORD' and not v[2]['active'] and not v[3])}
    ck('Fix 1 a record without its cards, its ledger (transactions), its outbox or its play clock is refused as INVALID_RECORD naming the missing block, under the Day 23 authority and under the Campaign State, whether the block is absent or null (16 records); in every case the days, persistent, cards, ledger, flags, world and Campaign State of the page are identical before and after, no session starts and nothing is announced', len(res) == 16 and not wrongb, wrongb)
    ck('Fix 1 nothing is rebuilt for a missing block: the page that refused holds no ledger entry, no card and no Campaign State, and its play clock was not moved', all(v[2]['ledger'] == [] and v[2]['cards']['order'] == [] and v[2]['campaign'] is None and abs(v[2]['vnow'] - v[2]['lnow']) <= 1 for v in res.values()), '')
    # Fix 3 · an owed run record that is not the record of the saved Day 23
    E = M['recs']['d23_ended']
    def ob(f): return lambda x: f(x['outbox'][0]['record'])
    OB = { 'final settlement altered': ob(lambda r: r['end'].__setitem__('cargo', 'SOMETHING_ELSE')), 'another route': ob(lambda r: r['route'].__setitem__('id', 'OUTER_PELAGIC')), '14:10 decision altered': ob(lambda r: r['revision'].__setitem__('kept', True)),
           '14:00 settlement altered': ob(lambda r: r['mid'].__setitem__('cargo', 'SOMETHING_ELSE')), 'another world': ob(lambda r: r['world'].__setitem__('hold2', 'NOMINAL_TENSION')), 'another seed': ob(lambda r: r['world'].__setitem__('seed', 7)), 'allowance differs': ob(lambda r: r.__setitem__('reassignment_used', False)),
           'assignments differ': ob(lambda r: r['assignments']['HOLD2'].append('CLAIRE')), 'run id malformed': ob(lambda r: r.__setitem__('run_id', 'someone-else')), 'another transaction': lambda x: x['outbox'][0].__setitem__('txn', 'd23:route_commit'),
           'owed twice': lambda x: x['outbox'].append(json.loads(json.dumps(x['outbox'][0]))), 'Day 23 marked saved while owed': lambda x: x['days']['d23'].__setitem__('saved', True), 'nothing owed but Day 23 not saved': lambda x: x['outbox'].clear() }
    ores = {k: refuse(E, ch) for k, ch in OB.items()}
    wrongo = {k: (v[0], v[2]['runs'], v[3]) for k, v in ores.items() if not (v[0] and v[0] != 'pending' and v[0]['reason'] == 'INVALID_RECORD' and v[0]['discard'] is False and 'outbox' in J(v[0]['errors']) and UNTOUCHED(v[1], v[2]) and v[2]['runs'] == v[1]['runs'] and not v[3])}
    ck(f'Fix 3 {len(OB)} records whose owed run record is not the record of the saved Day 23 (final or 14:00 settlement, 14:10 decision, route, world, seed, allowance or assignments altered; a malformed id; another transaction; owed twice; Day 23 marked saved while owed, or not saved with nothing owed) are each refused before anything is applied, and nothing is written to the run-record store', not wrongo, wrongo)
    # a resume that fails at the scene step, after the state was applied, has written no run record
    WIPE = "Object.keys(localStorage).filter(k => k.startsWith('voyage.d23.run.')).forEach(k => localStorage.removeItem(k))"
    pg = newpage(cxr, URL + '#en', sink=False); pg.evaluate("([k, v]) => localStorage.setItem(k, v)", [KEY, json.dumps(E)]); pg.evaluate(WIPE); pg.close()
    pg = newpage(cxr, URL + '?fixture=1#en'); pg.evaluate("() => { Voyage.registerAction('title', () => { throw new Error('test: the end card could not be shown'); }); window.__r = 'pending'; Voyage.resumeFromBoot().then(r => { window.__r = r; }); }"); pg.wait_for_timeout(900)
    r = pg.evaluate("window.__r"); a = snap(pg); errs_f = pg.errs; pg.close()
    pg = newpage(cxr, URL + '#en', sink=False); pg.evaluate(WIPE); pg.close()
    pg = resume(cxr, E, settle=1500); to_end_card(pg); c = snap(pg); pg.close()
    ck('Fix 3 a resume that fails while bringing the scene back (here: the end card cannot be shown) publishes nothing: no run record is in storage, the record is still owed in the outbox, Day 23 is still not marked saved, the page halts, no unhandled rejection; the same record with the card working writes it exactly once, after the card is up (control)',
       r and r != 'pending' and r['ok'] is False and r['reason'] == 'SCENE_REFUSED: ERROR' and r['halted'] is True and a['runs'] == [] and len(a['outbox']) == 1 and a['days']['d23']['saved'] is False and a['rej'] == [] and not errs_f and len(c['runs']) == 1 and c['outbox'] == [] and c['days']['d23']['saved'] is True and c['ended'], (r, a['runs'], len(a['outbox']), errs_f, c['runs']))
    # Fix 4 · a card that became available in one play session and is obtained in the next
    cx4 = context(br); pg = start(cx4); to_bridge(pg); take(pg, 'night_log'); r4 = rest_save(pg); rec4 = r4['rec']
    one = pg.evaluate("""(() => { const ob = Voyage.log.events.find(e => e.type === 'card_obtained' && e.card_id === 'EV_NIGHT_LOG'), sn = VoyageCards.snapshot().find(c => c.id === 'EV_NIGHT_LOG'), r = VoyageCards.serialize().records;
      return { logged: ob.available_ms, has_flag: 'available_prior_session' in ob, stored: r.EV_NIGHT_LOG.availableAt, snap: [sn.available_ms, sn.obtained_ms, 'prior_session' in sn], stored_ob: r.EV_NIGHT_LOG.obtainedAt, fax_available: (r.EV_OLD_FAX || {}).availableAt, fax_obtained: (r.EV_OLD_FAX || {}).obtainedAt, base: Voyage.voyageNow() - Voyage.log.now() }; })()""")
    pg.close(); pg = resume(cx4, rec4); take(pg, 'weather_fax')
    two = pg.evaluate("""(() => { const ob = Voyage.log.events.find(e => e.type === 'card_obtained' && e.card_id === 'EV_OLD_FAX'), S = VoyageCards.snapshot(), r = VoyageCards.serialize().records, fax = S.find(c => c.id === 'EV_OLD_FAX'), nl = S.find(c => c.id === 'EV_NIGHT_LOG');
      return { logged: ob.available_ms, flag: ob.available_prior_session === true, stored_av: r.EV_OLD_FAX.availableAt, stored_ob: r.EV_OLD_FAX.obtainedAt, fax: [fax.available_ms, fax.obtained_ms, fax.prior_session === true], nl: [nl.available_ms, nl.obtained_ms, nl.prior_session === true], nl_stored: [r.EV_NIGHT_LOG.availableAt, r.EV_NIGHT_LOG.obtainedAt], base: Voyage.voyageNow() - Voyage.log.now(), lnow: Voyage.log.now() }; })()""")
    ck('Fix 4 within one play session nothing changes: card_obtained.available_ms and the snapshot available_ms / obtained_ms are the session times they always were (equal to the stored voyage times, the voyage never having been resumed), with no extra field',
       one['base'] == 0 and one['logged'] == one['stored'] and one['logged'] >= 0 and not one['has_flag'] and one['snap'] == [one['stored'], one['stored_ob'], False] and one['fax_available'] is not None and one['fax_obtained'] is None, one)
    ck('Fix 4 a card made available before the reload and obtained after it: the stored record keeps its voyage times (availableAt as recorded, earlier than obtainedAt); the log does NOT put a voyage-clock number under the session-clock name: card_obtained.available_ms is null with available_prior_session, and the snapshot gives null for the earlier-session time, the time of this session for the new one, and prior_session; a card obtained entirely before the reload is logged the same way',
       two['base'] == rec4['clock']['active_play_ms'] and two['stored_av'] == one['fax_available'] and two['stored_ob'] > two['stored_av'] and two['stored_ob'] >= two['base'] and two['logged'] is None and two['flag'] and two['fax'][0] is None and two['fax'][2] and 0 <= two['fax'][1] <= two['lnow'] and two['fax'][1] == two['stored_ob'] - two['base']
       and two['nl'] == [None, None, True] and two['nl_stored'] == [one['stored'], one['stored_ob']] and not pg.errs, (one, two, pg.errs)); pg.close(); cx4.close()
    # A2b / A3 under the Day 23 authority · the recorded hidden world is not overridden and not rolled again
    cxw = br.new_context(viewport={'width': 1440, 'height': 900}, reduced_motion='reduce')
    pg = newpage(cxw, URL + '#en', sink=False); pg.evaluate("localStorage.setItem('voyage.d23.world', JSON.stringify({ mode: 'fixed', seed: '424242', hold2: 'seed' }))"); pg.close()
    pg = start(cxw); to_bridge(pg); recw = rest_save(pg)['rec']; w0 = pg.evaluate("({ world: JSON.parse(JSON.stringify(VoyageWorld)), d23: JSON.parse(JSON.stringify(Day23.world)), hidden: VoyageDays.S.d23.hidden.hold2, chance: VOYAGE_CONTENT.days.d23.slackChance })"); pg.close()
    pg = newpage(cxw, URL + '#en', sink=False); pg.evaluate("localStorage.setItem('voyage.d23.world', JSON.stringify({ mode: 'fixed', seed: '1', hold2: 'NOMINAL_TENSION' }))"); cfg = pg.evaluate("localStorage.getItem('voyage.d23.world')"); pg.close()
    pg = resume(cxw, recw); a = snap(pg); w1 = pg.evaluate("({ world: JSON.parse(JSON.stringify(VoyageWorld)), d23: JSON.parse(JSON.stringify(Day23.world)), hidden: VoyageDays.S.d23.hidden.hold2, hs: Voyage.log.events.find(e => e.type === 'hidden_state'), cfg: localStorage.getItem('voyage.d23.world') })")
    ck('A2b (Day 23 authority) a world decided by its seed (source seed, seed 424242) is recorded; the facilitator configuration is then changed to a fixed seed 1 and the other Hold 2 state; the resumed page has the recorded world in every consumer (VoyageWorld with its derived hidden and key, Day23.world, the Day 23 state, the hidden_state log line marked restored), source still seed, and the changed configuration is neither applied, rewritten nor deleted',
       w0['world']['source'] == 'seed' and w0['world']['seed'] == 424242 and pg.evaluate("window.__r").get('ok') and J(w1['world']) == J(w0['world']) and J(w1['d23']) == J(w0['d23']) and w1['hidden'] == w0['hidden'] and w1['world']['hidden'] == {'hold2': w0['world']['hold2']} and w1['world']['key'] == 'Hold 2 ' + w0['world']['hold2']
       and w1['hs']['restored'] is True and w1['hs']['seed'] == 424242 and w1['hs']['hold2'] == w0['world']['hold2'] and w1['hs']['source'] == 'seed' and w1['cfg'] == cfg and J(a['days']['d23']['hidden']) == J(recw['days']['d23']['hidden']) and not pg.errs, (w0, w1, pg.errs)); pg.close()
    # A3: the same record, opened in a test build whose slack chance would give the OTHER outcome for the recorded roll
    other = 0.0 if w0['world']['hold2'] == 'LATENT_SLACK' else 1.0
    def build(route): resp = route.fetch(); route.fulfill(response=resp, body=resp.text() + "\n;(function () { try { window.VOYAGE_CONTENT.days.d23.slackChance = %s; } catch (e) { window.__patch_failed = String(e); } })();" % other)
    cxw.route('**/content/day23.js', build)
    pg = resume(cxw, recw); w3 = pg.evaluate("({ world: JSON.parse(JSON.stringify(VoyageWorld)), hidden: VoyageDays.S.d23.hidden.hold2, chance: VOYAGE_CONTENT.days.d23.slackChance, hs: Voyage.log.events.find(e => e.type === 'hidden_state'), failed: window.__patch_failed || null })")
    would = 'LATENT_SLACK' if w0['world']['roll'] < other else 'NOMINAL_TENSION'
    ck('A3 (Day 23 authority) the same record opened in a test build whose slack chance gives the other outcome for the recorded roll (the build really is changed: the game reports the new chance): the outcome is the recorded one, not rolled or computed again; seed, roll, source and the derived values are unchanged',
       w3['failed'] is None and w3['chance'] == other and w3['chance'] != w0['chance'] and would != w0['world']['hold2'] and pg.evaluate("window.__r").get('ok') and J(w3['world']) == J(w0['world']) and w3['hidden'] == w0['world']['hold2'] and w3['hs']['slack_chance'] == other and w3['hs']['restored'] is True and w3['hs']['hold2'] == w0['world']['hold2'] and not pg.errs, (w0['world'], w3, would, pg.errs)); pg.close()
    cxw.unroute('**/content/day23.js'); cxw.close(); cxr.close()
    FIX = R[N0:]

    # ══ Final restore-safety correction: the end card, its recap and the owed run record ═════════════
    N1 = len(R); cxe = context(br); EV = M['recs']['d23_ended']; WIPE = "Object.keys(localStorage).filter(k => k.startsWith('voyage.d23.run.')).forEach(k => localStorage.removeItem(k))"
    RUNS_NOW = "Object.keys(localStorage).filter(k => k.startsWith('voyage.d23.run.')).sort()"
    def put_record(rec, wipe=True):
        pg = newpage(cxe, URL + '#en', sink=False); pg.evaluate("([k, v]) => localStorage.setItem(k, v)", [KEY, json.dumps(rec)])
        if wipe: pg.evaluate(WIPE)
        pg.close()
    # A · malformed recap: refused in the preflight
    RC = { 'recap is a string': lambda r: 'done', 'done is not a list': lambda r: dict(r, done='rc_wx'), 'open missing': lambda r: {k: v for k, v in r.items() if k != 'open'}, 'missing is null': lambda r: dict(r, missing=None), 'an entry is not a text key': lambda r: dict(r, done=r['done'] + [7]),
           'an unknown text key': lambda r: dict(r, open=r['open'] + ['ro_not_a_key']), 'an entry twice': lambda r: dict(r, missing=r['missing'] + r['missing'][:1]), 'an extra collection': lambda r: dict(r, verdict=['rc_wx']), 'recap removed although a route is committed': lambda r: None }
    bad_recap = {}
    for name, f in RC.items():
        fx = json.loads(json.dumps(EV)); new = f(fx['days']['d23']['recap']); fx['days']['d23']['recap'] = new; fx['outbox'][0]['record']['recap'] = new   # the owed record agrees with it: only the recap's own shape is wrong
        put_record(fx); pg = newpage(cxe, URL + '?fixture=1#en'); s0 = snap(pg)
        pg.evaluate("() => { window.__r = 'pending'; Voyage.resumeFromBoot().then(r => { window.__r = r; }); }"); pg.wait_for_timeout(500); bad_recap[name] = (pg.evaluate("window.__r"), s0, snap(pg), pg.errs); pg.close()
    wrongr = {k: (v[0], v[2]['runs'], v[3]) for k, v in bad_recap.items() if not (v[0] and v[0] != 'pending' and v[0]['ok'] is False and v[0]['reason'] == 'INVALID_RECORD' and v[0]['discard'] is False and 'recap' in J(v[0]['errors']) and UNTOUCHED(v[1], v[2]) and v[2]['runs'] == [] and v[2]['title'] is None and not v[2]['recap'] and v[2]['rej'] == [] and not v[3])}
    ck(f'Final A {len(RC)} records with a malformed recap (not an object; done / open / missing absent, null or not a list; an entry that is not a known text key; an entry twice; an extra collection; no recap although a route is committed) are refused in the preflight as INVALID_RECORD naming the recap: no live state is applied, no card or recap is shown, no exception, and no run record is written', not wrongr, wrongr)
    fx = json.loads(json.dumps(EV)); fx['outbox'][0]['record']['recap'] = dict(fx['outbox'][0]['record']['recap'], done=[])
    put_record(fx); pg = newpage(cxe, URL + '?fixture=1#en'); pg.evaluate("() => { window.__r = 'pending'; Voyage.resumeFromBoot().then(r => { window.__r = r; }); }"); pg.wait_for_timeout(500); r = pg.evaluate("window.__r"); n = pg.evaluate(RUNS_NOW); pg.close()
    ck('Final A an owed run record whose recap differs from the saved Day 23 recap is refused before anything is applied or written', r and r != 'pending' and r['reason'] == 'INVALID_RECORD' and 'recap' in J(r['errors']) and 'outbox' in J(r['errors']) and n == [], (r, n))
    # B · the valid record; the end card comes up, then rebuilding the recap fails (its sheet is gone from the page)
    put_record(EV); pg = newpage(cxe, URL + '?fixture=1#en')
    pg.evaluate("() => { document.getElementById('cb-recap').remove(); window.__r = 'pending'; Voyage.resumeFromBoot().then(r => { window.__r = r; }); }"); pg.wait_for_timeout(1500)
    b = pg.evaluate("""(() => { const tl = document.getElementById('title'); return { r: window.__r, title: tl && !tl.hidden ? tl.innerText.replace(/\\s+/g, ' ').trim() : null, ended: Voyage.state.ended, ev: Voyage.log.events.map(e => e.type), runs: """ + RUNS_NOW + """,
      outbox: VoyageDays.outbox().length, saved: VoyageDays.S.d23.saved, halted: Voyage.halted(), rej: window.__rej.slice(), busy: Voyage.state.busy, frames: Voyage.frames().length }; })()""")
    ck('Final B a failure AFTER the end card is up and while the recap is being rebuilt (the record passed the preflight, the card was shown, recap_open was reached): the resume answers SCENE_REFUSED: ERROR and halts, and the run record has NOT been written: nothing in the run-record store, the record still owed, Day 23 still not marked saved; no unhandled rejection, no busy flag or frame left',
       b['r'] and b['r'] != 'pending' and b['r']['ok'] is False and b['r']['reason'] == 'SCENE_REFUSED: ERROR' and b['r']['halted'] is True and 'SHERRARD' in (b['title'] or '').upper() and b['ended'] is True and 'title_shown' in b['ev'] and 'recap_open' in b['ev'] and b['runs'] == [] and b['outbox'] == 1 and b['saved'] is False and b['halted'] and b['rej'] == [] and not b['busy'] and b['frames'] == 0 and not pg.errs, (b, pg.errs)); pg.close()
    # C · the same record on an unbroken page: card, recap, and the record written exactly once
    put_record(EV); pg = resume(cxe, EV, settle=1500); to_end_card(pg); c = snap(pg); key = c['runs'][0] if c['runs'] else None; body = pg.evaluate("k => localStorage.getItem(k)", key) if key else None; pg.close()
    ck('Final C the same valid record restores: the end card with both buttons, the recap open, and the owed run record written exactly once, with the recorded content, only after the whole scene is back; nothing owed afterwards and Day 23 marked saved',
       c['ended'] and c['d24btn'] and c['recapbtn'] and c['recap'] and len(c['runs']) == 1 and body is not None and J(json.loads(body)) == J(EV['outbox'][0]['record']) and c['outbox'] == [] and c['days']['d23']['saved'] is True and 'slice_end' not in c['ev'] and c['halted'] is None, (c['runs'], c['outbox'], c['ev']))
    # E · two more resumes of it
    more = []
    for _ in range(2): pg = resume(cxe, EV, settle=1500); to_end_card(pg); x = snap(pg); more.append((x, pg.evaluate("k => localStorage.getItem(k)", key))); pg.close()
    ck('Final E two further resumes of that record: still exactly one run record, byte-identical to the one first written; no slice_end, no settlement, no route commit and no handoff in either session; the card and recap come back each time',
       all(x['runs'] == [key] and bd == body and not (set(x['ev']) & GAMEPLAY) and x['ended'] and x['recap'] and x['outbox'] == [] and x['days']['d23']['saved'] is True for x, bd in more), [(x['runs'], x['ev']) for x, _ in more])
    cxe.close()
    # D · an ordinary fresh game is unchanged: its run record is written when the end card comes up, as before
    cxf = context(br); pg = start(cxf); to_bridge(pg); plan_and_run(pg, PLANS['A']); report_mid(pg); decide(pg, True); to_route_board(pg); choose_route(pg, 'SHERRARD_SOUND'); to_end_card(pg)
    f = pg.evaluate("""(() => { const ev = Voyage.log.events, i = n => ev.findIndex(e => e.type === n), ks = """ + RUNS_NOW + """, rec = ks.length ? JSON.parse(localStorage.getItem(ks[0])) : null, se = ev.find(e => e.type === 'slice_end'), D = VoyageDays.S.d23, same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
      return { runs: ks.length, run_id: rec && rec.run_id === Voyage.log.session, order: [i('slice_end'), i('checkpoint_reached') >= 0, ev.filter(e => e.type === 'slice_end').length], saved: D.saved, outbox: VoyageDays.outbox().length, recap: !document.getElementById('cb-recap').hidden,
        fields: rec && ['build', 'saved_at', 'world', 'assignments', 'mid', 'revision', 'reassignment_used', 'end', 'route', 'recap', 'crew_morale', 'cards', 'total_s'].filter(k => !(k in rec)), agrees: rec && same(rec.end, D.end) && same(rec.mid, D.mid) && same(rec.revision, D.revisionDecision) && same(rec.route, D.route) && same(rec.recap, D.recap),
        as_logged: rec && se && ['run_id', 'end', 'route', 'recap', 'mid', 'revision', 'assignments', 'total_s'].every(k => same(rec[k], se[k])), refused: ev.filter(e => e.type === 'transaction_refused').length }; })()""")
    ck('Final D an ordinary fresh game is unchanged: one Day 23 run record, written when the end card comes up, under this play session, with every field of the existing format, equal to the day\'s settlements, decision, route and recap and to what slice_end logged; slice_end once; Day 23 marked saved, nothing owed, the recap open, no refusal (the nine settlement plans are compared with the baseline in save_load_settlement and day23_settlement)',
       f['runs'] == 1 and f['run_id'] and f['order'][2] == 1 and f['saved'] is True and f['outbox'] == 0 and f['recap'] and f['fields'] == [] and f['agrees'] and f['as_logged'] and f['refused'] == 0 and not pg.errs, (f, pg.errs)); pg.close(); cxf.close()
    FINAL = R[N1:]

    # ══ A16 / A17 · the prologue (Scenario D) ════════════════════════════════════════════════════════
    cx = context(br, world=None); pg = start(cx, q=''); P = {}
    pg.wait_for_function("!!Voyage.ambient.run", timeout=30000); pg.wait_for_timeout(500); P['during_lines'] = pg.evaluate("Voyage.saveState()")
    pg.click('#ambient .amb-x'); pg.wait_for_function("!Voyage.state.busy && !Voyage.ambient.run && document.querySelectorAll('#scene-motion [data-id]').length > 0", timeout=20000); pg.wait_for_timeout(400)
    P['wheelhouse'] = rest_save(pg); P['wheelhouse_snap'] = snap(pg)
    pg.click('#scene-motion [data-id="logbook"]'); until(pg, lambda s: s['scene'] == 'd22_logbook' and not s['busy'] and s['hs'] and not s['dlg']); pg.wait_for_timeout(400)
    P['logbook'] = rest_save(pg); P['logbook_snap'] = snap(pg)
    pg.click('#scene-motion [data-id="humidity_strip"]'); pg.wait_for_timeout(600); P['replay_1'] = pg.evaluate("Voyage.saveState()")
    until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500); P['replay_board'] = pg.evaluate("Voyage.saveState()"); P['replay_scene'] = pg.evaluate("Voyage.state.scene")
    pg.click('.cb-crew[data-crew="MAREK"]'); pg.click('.cb-slot[data-task="PROTECT_CARGO"][data-slot="1"]'); pg.wait_for_timeout(150); pg.click('[data-act="run"]'); pg.wait_for_timeout(400)
    pg.wait_for_function("!document.getElementById('cb-debrief').hidden", timeout=20000); pg.wait_for_timeout(600); P['replay_debrief'] = pg.evaluate("Voyage.saveState()"); P['markers_in_replay'] = pg.evaluate("Object.keys(window.__saves)")
    pg.click('#cb-debrief [data-db-go]'); P['replay_done'] = saved(pg, 'p_replay_done')
    until(pg, lambda s: s['scene'] == 'd22_wheelhouse_return' and not s['busy'] and s['hs'] and not s['dlg']); pg.wait_for_function("!document.querySelector('.stamp')", timeout=10000); pg.wait_for_timeout(500)
    pg.wait_for_function("!!(window.VoyageCoach.active && window.VoyageCoach.active.id === 'look')", timeout=20000); pg.wait_for_timeout(300)   # the Look Around hint is up when the record is taken
    P['return'] = rest_save(pg); P['return_snap'] = snap(pg); P['return_hint'] = pg.evaluate("({ n: Voyage.state.onboarding['hint:look:n'], st: Voyage.state.onboarding['hint:look'], up: Voyage.state.onboarding['hint:look:up'], shown: Voyage.log.events.filter(e => e.type === 'hint_shown').length })")
    pg.click('#scene-motion [data-id="wheelhouse_door"]'); until(pg, lambda s: pg.evaluate("!!window.__saves.d23_brief_open")); P['brief'] = saved(pg, 'd23_brief_open'); to_bridge(pg); P['end_snap'] = snap(pg); P['errs'] = pg.errs; pg.close()
    ck('A17 an unfinished Guided Replay is never written: the serializer refuses during the opening lines, in the Day 11 scenes, with the replay board open and over its debrief, and no marker fires between the logbook and the end of the replay',
       P['during_lines'].get('why') == 'CONVERSATION' and all(P[k]['ok'] is False and P[k]['reason'] == 'NOT_AT_CHECKPOINT' for k in ('replay_1', 'replay_board', 'replay_debrief')) and P['replay_scene'] == 'd11_cove' and P['markers_in_replay'] == [], (P['during_lines'], P['replay_1'], P['replay_board'], P['replay_debrief'], P['markers_in_replay']))
    ck('A16 the prologue offers its three rest places (wheelhouse, logbook, wheelhouse after the replay) and its two markers (p_replay_done, d23_brief_open), all reached in ordinary play and all accepted; no page error',
       all(P[k].get('ok') for k in ('wheelhouse', 'logbook', 'return')) and P['replay_done']['cursor']['checkpoint'] == 'p_replay_done' and P['brief']['cursor']['checkpoint'] == 'd23_brief_open' and not P['errs'], ([P[k].get('why') for k in ('wheelhouse', 'logbook', 'return')], P['errs']))
    for name, hot, nxt in (('wheelhouse', 'logbook', 'd22_logbook'), ('logbook', 'humidity_strip', 'd11_hold'), ('return', 'wheelhouse_door', 'd22_deck')):
        rec = P[name]['rec']; b4 = P[name + '_snap']; pg = resume(cx, rec); a = snap(pg)
        if name == 'return':
            pg.wait_for_timeout(700); a = snap(pg); h = pg.evaluate("({ n: Voyage.state.onboarding['hint:look:n'], st: Voyage.state.onboarding['hint:look'], up: Voyage.state.onboarding['hint:look:up'], active: window.VoyageCoach.active, shown: Voyage.log.events.filter(e => e.type === 'hint_shown').length, text: document.getElementById('hud-hint').innerText })")
            ck('A16 the Look Around hint that was up when the record was taken is up again after the reload as the SAME presentation: shown, still pending, counted once in all (hint:look:n unchanged), no hint_shown logged in the new session; the whole onboarding block, hint entries included, equals the record',
               P['return_hint'] == {'n': 1, 'st': 'pending', 'up': 'd22_wheelhouse_return', 'shown': 1} and h['n'] == 1 and h['st'] == 'pending' and h['up'] == 'd22_wheelhouse_return' and h['active'] == {'id': 'look', 'visible': True} and h['shown'] == 0 and bool(h['text']) and J(a['onboarding']) == J(rec['engine']['onboarding']), (P['return_hint'], h))
        ok_state = days_equal(rec, a) == [] and J(a['flags']) == J(rec['engine']['flags']) and J(a['onboarding']) == J(rec['engine']['onboarding']) and J(a['cards']) == J(rec['cards'])
        ck(f'A16 rest in {rec["cursor"]["scene"]}: same room at rest, same flags, tutorial progress, prologue state and cards; the guidance step that was showing is showing again with the same target lit ({b4["guide"] or b4["guideNext"] or "none"}); nothing replayed or re-awarded',
           pg.evaluate("window.__r").get('ok') and a['scene'] == rec['cursor']['scene'] and not a['busy'] and ok_state and a['guide'] == b4['guide'] and a['guideNext'] == b4['guideNext'] and a['lit'] == b4['lit'] and sorted(a['hs']) == sorted(b4['hs']) and not (set(a['ev']) & GAMEPLAY) and 'guide_shown' not in a['ev'] and a['stamps'] == 0 and not pg.errs, (a['guide'], b4['guide'], a['guideNext'], b4['guideNext'], a['lit'], b4['lit'], a['ev'], days_equal(rec, a), [k for k in set(a['onboarding']) | set(rec['engine']['onboarding']) if a['onboarding'].get(k) != rec['engine']['onboarding'].get(k)], [k for k in set(a['flags']) | set(rec['engine']['flags']) if a['flags'].get(k) != rec['engine']['flags'].get(k)], sorted(a['hs']), sorted(b4['hs']), pg.errs))
        pg.click(f'#scene-motion [data-id="{hot}"]'); pg.wait_for_function("id => Voyage.log.events.some(e => e.type === 'scene_enter' && e.scene === id)", arg=nxt, timeout=30000)
        ck(f'A16 and play carries on from it ({hot} leads to {nxt})', pg.evaluate("id => Voyage.log.events.filter(e => e.type === 'scene_enter').map(e => e.scene).includes(id)", nxt) and not pg.errs, pg.errs); pg.close()
    pg = resume(cx, P['replay_done'], settle=1500); until(pg, lambda s: s['scene'] == 'd22_wheelhouse_return' and not s['busy'] and s['hs'] and not s['dlg']); pg.wait_for_function("!document.querySelector('.stamp')", timeout=10000); pg.wait_for_timeout(400); a = snap(pg)
    ck('A16 p_replay_done: the Guided Replay is complete and stays complete (its board is not opened again, its plan and result are the recorded ones, no tutorial_run_turn), the scene after it plays from its first line and comes to rest with the same state as the uninterrupted voyage at that point',
       'plan' not in a['boards'] and 'tutorial_run_turn' not in a['ev'] and J(a['days']['prologue']['assign']) == J(P['replay_done']['days']['prologue']['assign']) and a['days']['prologue']['committed'] is True and J(a['days']['prologue']['end']) == J(P['replay_done']['days']['prologue']['end']) and a['dlgs'][:1] == ['reflection']
       and J(a['flags']) == J(P['return_snap']['flags']) and a['cards']['order'] == P['return_snap']['cards']['order'] and a['ledger'] == P['return_snap']['ledger'] and not pg.errs, (a['boards'], a['dlgs'], a['ledger'], pg.errs)); pg.close()
    pg = resume(cx, P['brief'], settle=1500); to_bridge(pg); a = snap(pg)
    ck('A16 d23_brief_open: Day 23 starts from its briefing after the reload; the prologue is not played again (its scenes are not entered, its state is the recorded one); the briefing note is awarded once, here, and the wheelhouse is reached with the same cards and flags as the uninterrupted voyage',
       a['scene'] == 'd23_bridge' and a['dlgs'][:1] == ['briefing'] and J(a['days']['prologue']) == J(P['brief']['days']['prologue']) and a['ev'].count('card_obtained') == 1 and a['cards']['order'] == P['end_snap']['cards']['order'] and J(a['flags']) == J(P['end_snap']['flags']) and not pg.errs, (a['dlgs'], a['cards']['order'], pg.errs)); pg.close(); cx.close()
    for R_ in RUNS.values(): R_['cx'].close()
    br.close()

    # ══ R · the whole browser closed and started again on the same profile ═══════════════════════════
    prof = tempfile.mkdtemp(prefix='northlight-s2-')
    def launch():
        cx = p.chromium.launch_persistent_context(prof, viewport={'width': 1440, 'height': 900}, reduced_motion='reduce'); return cx
    cx = launch(); pg = start(cx); to_bridge(pg); take(pg, 'night_log'); r = rest_save(pg); rest_rec = r['rec']; rest_b4 = snap(pg)
    plan_and_run(pg, PLANS['B']); report_mid(pg); decide(pg, True); cp_rec = saved(pg, 'd23_1410_decided'); b4 = snap(pg)
    cx.close()                                                    # browser closed completely
    cx = launch(); pg = resume(cx, rest_rec); a = snap(pg)
    ck('R (browser closed and restarted) a rest record written during Day 23 exploration resumes in the same room with the same cards, Journal count, world and guidance', pg.evaluate("window.__r").get('ok') and a['scene'] == 'd23_bridge' and J(a['cards']) == J(rest_b4['cards']) and a['count'] == rest_b4['count'] and J(a['world']) == J(rest_b4['world']) and a['guide'] == rest_b4['guide'] and not pg.errs, pg.errs)
    cx.close()
    cx = launch(); pg = resume(cx, cp_rec, settle=1200); a = snap(pg)
    ck('R (browser closed and restarted) after the 14:10 decision of plan B (Marek replaces the Captain): the decision is not asked again, the displaced-Captain line follows, the allowance is used', a['dlgs'][:1] == ['rev_moved_capt'] and 'revise' not in a['boards'] and a['persistent']['reassignment_used'] is True and J(a['days']['d23']['revisionDecision']) == J(b4['days']['d23']['revisionDecision']) and not pg.errs, (a['dlgs'], pg.errs))
    to_route_board(pg); choose_route(pg, 'OUTER_PELAGIC'); to_end_card(pg); end_rec = saved(pg, 'd23_ended'); runs = snap(pg)['runs']
    cx.close()
    cx = launch(); pg = resume(cx, end_rec, settle=1500); to_end_card(pg); a = snap(pg)
    ck('R (browser closed and restarted) the Day 23 end card: card, recap and Day 24 button are back; one run record; no second slice_end', a['ended'] and a['d24btn'] and a['recap'] and a['runs'] == runs and len(runs) == 1 and 'slice_end' not in a['ev'] and not pg.errs, (a['runs'], pg.errs))
    to_day24(pg); d24_rec = saved(pg, 'd24_outer_open'); pg.wait_for_timeout(300); camp = snap(pg)['campaign']
    cx.close()
    cx = launch(); pg = resume(cx, d24_rec, settle=2500); a = snap(pg)
    ck('R (browser closed and restarted) the Day 24 opening on Outer Pelagic: Campaign State byte-identical to the one handed off before the browser was closed, no second handoff, no scene_enter', a['active'] and a['campaign'] == camp and a['scene'] == 'd24_outer' and a['win'] == [['voyage:campaign', 'RESTORE'], ['voyage:restored', None]] and 'scene_enter' not in a['ev'] and not pg.errs, (a['win'], pg.errs))
    cx.close(); shutil.rmtree(prof, ignore_errors=True)
print(f'\nreview-correction checks: {sum(FIX)} passed, {len(FIX) - sum(FIX)} failed (plus the A16 hint check in the prologue part)   ·   final restore-safety checks: {sum(FINAL)} passed, {len(FINAL) - sum(FINAL)} failed')
print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
