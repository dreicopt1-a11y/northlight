"""Save/Load stage 4 · U2: research instrumentation for sessions that can be continued.

What is checked is what a researcher reads afterwards: the events of each play session, the stored session records
and their export. Everything is driven through the real page (Meet Your Crew, Continue Voyage, the boards); storage
faults are the stage 3 suite's test-only ones. Architecture cases closed here: C13, C14, C18, C19 and the telemetry
parts of C11 / C11b / C11c (their storage and interface parts are in save_load_storage and save_load_ui).

One voyage is played across three play sessions in one browser context:
  session 1  fresh start (code P21 from the address) → Day 23 bridge, the plan board opened and left, saved
  session 2  the wall clock set three hours on, Continue → the plan confirmed (C14) → 14:00 report saved → the 14:10
             decision made while every save write fails (the abandoned attempt of C18)
  session 3  Continue from the 14:00 checkpoint → the same decision made again and published (C18) → the route
             decision with the page hidden for measured stretches (C19) → the day ends

VISIBILITY IS SIMULATED: document.hidden / visibilityState are overridden and `visibilitychange` is dispatched. The
headless browser is never really put in the background; a real browser doing so is not verified here.
The wall clock of session 2 is moved by overriding Date in the page; performance.now() is not touched.
Evidence for the report (event excerpts, no real participant data) is written to tests/.out/save_load_telemetry/.

[U2 corrections] Added after the independent review of 605b6b8:
  R1  a decision that was PUBLISHED and is still not part of the voyage that survives: decision A is published, that
      generation is damaged (the stage 3 suite's truncated-slot fault), the page reopens on the earlier generation and
      decision B is made and published at the same opportunity. Publication is not retention (checks L1–L7).
  R2  research-only events (page_hidden, page_visible, participant_set, session_checkpoint) and the save coordinator:
      at an unchanged published rest point, with a change waiting to be published, with an accepted manual request
      waiting at a point where nothing can be saved, with a publication that has failed, and in the formal mode.
      Each event is caused through its own path (simulated visibility, VoyageTelemetry.flush, the facilitator panel's
      Set button) and the coordinator's status is read in the SAME task, then again after an observation window that is
      longer than the coordinator's own delays (350 ms and 500 ms). C19d is exact about generations for the same reason."""
import json, pathlib, subprocess
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
_src = open(HERE / 'save_load_storage.py', encoding='utf-8').read()
exec(_src[:_src.index('\nwith sync_playwright() as p:')])          # the storage suite's helpers and, through it, the play helpers
EVID = OUT / 'save_load_telemetry'; EVID.mkdir(parents=True, exist_ok=True); EVIDENCE = {}
LATER = "(() => { const D0 = Date, off = 3 * 3600 * 1000; class D extends D0 { constructor(...a) { if (a.length) super(...a); else super(D0.now() + off); } static now() { return D0.now() + off; } } window.Date = D; })();"
VIS = """h => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') }); document.dispatchEvent(new Event('visibilitychange')); return Voyage.log.session ? Voyage.log.now() : null; }"""
def hide(pg): return pg.evaluate(VIS, True)
def show(pg): return pg.evaluate(VIS, False)
def ev(pg, *types): return pg.evaluate("ts => Voyage.log.events.filter(e => !ts.length || ts.includes(e.type))", list(types))
def all_ev(pg): return pg.evaluate("Voyage.log.events")
def rec(pg): return pg.evaluate("VoyageTelemetry.record()")
def skeys(pg): return pg.evaluate("Object.keys(localStorage).filter(k => k.startsWith('voyage.session.')).sort()")
def raw(pg, k): return pg.evaluate("k => window.__raw(k)", k)
def sess(pg): return pg.evaluate("Voyage.log.session")
def stored_now(pg): pg.wait_for_timeout(1800); pg.evaluate("VoyageTelemetry.save('test')"); return raw(pg, 'voyage.session.' + sess(pg))
# A session's record is last written by its own page as it closes (pagehide). `final` reads it afterwards, from the next page.
def final(pg, session): return raw(pg, 'voyage.session.' + session)
# ── [U2 corrections · R2] the save coordinator around one research-only event ──
SVJS = "(() => { const s = VoyageSave.status(); return { state: s.state, reason: s.reason, pending: s.pending, changed: s.changed, generation: s.generation, manual_waiting: s.manual_waiting, failure: s.failure }; })()"
SVREC = "window.__sv = []; window.addEventListener('voyage:save', e => window.__sv.push({ type: e.detail.type, state: e.detail.state, manual: e.detail.manual }));"   # every announcement of the coordinator
FIRE = "what => { const vis = %s; if (what === 'page_hidden') vis(true); else if (what === 'page_visible') vis(false); else if (what === 'session_checkpoint') VoyageTelemetry.flush('test'); else if (what === 'participant_set') { const c = document.querySelector('#pt-code'); c.value = c.value === 'P42' ? 'P43' : 'P42'; document.querySelector('[data-pt=\"set\"]').click(); } else throw new Error(what); return %s; }" % (VIS, SVJS)
LOGS = {'page_hidden': ['page_hidden', 'session_checkpoint'], 'page_visible': ['page_visible'], 'session_checkpoint': ['session_checkpoint'], 'participant_set': ['participant_set']}   # what each one puts in the log (hiding also writes the existing marker)
STATE_CANON = "(() => { const r = Voyage.saveState(); if (!r.ok) return null; const o = {}; ['authority', 'cursor', 'engine', 'persistent', 'world', 'days', 'cards', 'transactions', 'outbox', 'campaign'].forEach(k => { o[k] = r.state[k]; }); return VoyageSave.canonical(o); })()"   # the serialized game without its clock
def svs(pg): return pg.evaluate(SVJS)
def sio(pg): return pg.evaluate("(() => { const n = a => a.filter(k => k.startsWith('northlight.save')).length; return { r: n(window.__io.r), w: n(window.__io.w), x: n(window.__io.x) }; })()")
def fire(pg, what): return pg.evaluate(FIRE, what)        # the event, and the coordinator's status in the same task
def probe(pg, what, window=900):
    """One research-only event: the coordinator before it, in the same task as it, and after `window` ms (longer than the
    coordinator's own 350 ms and 500 ms delays); the reads, writes and removals of the player's save keys in between; what
    the coordinator announced; what was logged."""
    n0 = len(all_ev(pg)); a = svs(pg); i0 = sio(pg); k0 = prod(pg); v0 = pg.evaluate("(window.__sv || []).length"); imm = fire(pg, what); pg.wait_for_timeout(window); b = svs(pg); i1 = sio(pg)
    return {'event': what, 'before': a, 'same_task': imm, 'after_window': b, 'save_key_io': {k: i1[k] - i0[k] for k in 'rwx'}, 'bytes_same': prod(pg) == k0, 'logged': [x['type'] for x in all_ev(pg)[n0:]], 'announced': pg.evaluate("n => (window.__sv || []).slice(n)", v0)}
def untouched(r):
    """The coordinator did nothing because of the event: same status throughout (state, reason, pending, changed, generation,
    manual_waiting, failure), no read, write or removal of a save key, the same bytes, nothing announced, no save event
    logged; and the event itself really was logged."""
    return r['before'] == r['same_task'] == r['after_window'] and r['save_key_io'] == {'r': 0, 'w': 0, 'x': 0} and r['bytes_same'] and r['announced'] == [] and r['logged'] == LOGS[r['event']]
def short(r): return {'event': r['event'], 'before': {k: r['before'][k] for k in ('state', 'pending', 'changed', 'generation', 'manual_waiting')}, 'same_task': {k: r['same_task'][k] for k in ('state', 'pending', 'changed', 'generation', 'manual_waiting')}, 'after_window': {k: r['after_window'][k] for k in ('state', 'pending', 'changed', 'generation', 'manual_waiting')}, 'save_key_io': r['save_key_io'], 'logged': r['logged']}
def finish_take(pg):
    """The second half of the stage 2 helper `take`: close what the hotspot opened and wait for the room to be free."""
    for _ in range(60):
        s = pg.evaluate("({ note: !document.getElementById('note').hidden, di: !(document.getElementById('docinsp') || { hidden: true }).hidden, rev: document.getElementById('evidence-reveal').open, stamp: !!document.querySelector('.stamp'), busy: Voyage.state.busy })")
        if not (s['note'] or s['di'] or s['rev'] or s['stamp'] or s['busy']): break
        if s['di']: pg.keyboard.press('Escape')
        elif s['note']: pg.keyboard.press('Space')
        pg.wait_for_timeout(300)
    else: raise RuntimeError('finish_take: ' + json.dumps(s))
    pg.wait_for_timeout(300)
def cont(pg, settle=900): pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); pg.click('[data-sv="continue"]'); pg.wait_for_function("Voyage.state.started === true || !!Voyage.halted()", timeout=60000); pg.wait_for_timeout(settle)
def brief(e, *keys): return {k: e.get(k) for k in ('seq', 't', 'type') + keys if k in e or k in ('seq', 't', 'type')}
def prologue(pg):
    pg.wait_for_function("!!Voyage.ambient.run", timeout=30000); pg.wait_for_timeout(300); pg.click('#ambient .amb-x'); pg.wait_for_function("!Voyage.state.busy && !Voyage.ambient.run", timeout=20000); pg.wait_for_timeout(300)
    logbook(pg); pg.click('#scene-motion [data-id="humidity_strip"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500)
    pg.click('.cb-crew[data-crew="MAREK"]'); pg.click('.cb-slot[data-task="PROTECT_CARGO"][data-slot="1"]'); pg.wait_for_timeout(150); pg.click('[data-act="run"]'); pg.wait_for_timeout(400)
    pg.wait_for_function("!document.getElementById('cb-debrief').hidden", timeout=20000); pg.wait_for_timeout(600); pg.click('#cb-debrief [data-db-go]')
    until(pg, lambda s: s['scene'] == 'd22_wheelhouse_return' and not s['busy'] and s['hs'] and not s['dlg']); pg.wait_for_function("!document.querySelector('.stamp')", timeout=10000); pg.wait_for_timeout(500)
    pg.click('#scene-motion [data-id="wheelhouse_door"]'); until(pg, lambda s: s['scene'].startswith('d23')); to_bridge(pg); pg.wait_for_function("!Voyage.state.busy && !Voyage.ambient.run", timeout=30000); pg.wait_for_timeout(400)
def plan_a(pg):
    pg.click('.hs[data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500)
    for c_, tk in PLANS['A']: pg.click(f'.cb-crew[data-crew="{c_}"]'); pg.wait_for_timeout(60); pg.click(f'.cb-slot[data-task="{tk}"].can-drop:not(.is-filled) >> nth=0'); pg.wait_for_timeout(60)
    pg.click('[data-act="run"]'); pg.wait_for_timeout(250); pg.click('#cb-confirm [data-go]'); pg.wait_for_timeout(300)
COMMIT = ['run_turn', 'resolution', 'revision_decision', 'outcome', 'route_commit', 'slice_end']

with sync_playwright() as p:
    br = p.chromium.launch()
    cx = br.new_context(viewport={'width': 1440, 'height': 900}, reduced_motion='reduce'); cx.add_init_script(FAULT); put(cx, {})
    LEGACY_KEY = 'voyage.session.vg-legacy0-0001'   # a record as an earlier build stored it: none of the U2 fields
    LEGACY = json.dumps({'schema_version': 2, 'session_id': 'vg-legacy0-0001', 'participant_id': 'P00', 'build': 'older', 'started_at': '2026-11-01T10:00:00.000Z', 'saved_at': '2026-11-01T10:20:00.000Z', 'status': 'day23_complete', 'started_via': 'normal', 'scene': 'd23_1800', 'phase': 'day23_end', 'last_seq': 2, 'event_count': 2, 'settings': {}, 'summary': {}, 'world_for_analysis': None,
                         'events': [{'t': 0, 'type': 'session_start', 'scene': None, 'lang': 'en', 'seq': 1, 'phase': 'start_screen'}, {'t': 900, 'type': 'run_turn', 'scene': 'd23_chart', 'lang': 'en', 'seq': 2, 'phase': 'planning', 'planning_ms': 800}]}, separators=(',', ':'))
    # ══ session 1 · a fresh start ══════════════════════════════════════════════════════════════════════════════
    pg = page(cx, q='?save=1&p=P21'); pg.evaluate("([k, v]) => localStorage.setItem(k, v)", [LEGACY_KEY, LEGACY])
    pre = pg.evaluate("({ session: Voyage.log.session, n: Voyage.log.events.length, p: VoyageTelemetry.participant })"); hide(pg); show(pg); pg.wait_for_timeout(100)
    ck('A1 before play there is no play session: the page loaded, the participant code came from the address (?p=P21), the page was hidden and shown: no session id, no event, no stored session record',
       pre == {'session': None, 'n': 0, 'p': 'P21'} and pg.evaluate("Voyage.log.events.length") == 0 and skeys(pg) == [LEGACY_KEY], (pre, skeys(pg)))
    pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); pg.evaluate("() => { const b = document.getElementById('btn-start'); b.click(); b.click(); }"); pg.wait_for_function("!!Voyage.ambient.run", timeout=30000); pg.wait_for_timeout(300)
    e = all_ev(pg); ss = [x for x in e if x['type'] == 'session_start']; ps = [x for x in e if x['type'] == 'participant_set']; S1 = sess(pg); VID = json.loads(prod(pg)[HEAD])['voyage_id']; r = rec(pg)
    ck('A2 Meet Your Crew (pressed twice): exactly one play session: one session_start, the first event (seq 1), with formal_playtest false and the voyage_id the save coordinator created; not resumed',
       len(ss) == 1 and e[0]['type'] == 'session_start' and e[0]['seq'] == 1 and ss[0]['formal_playtest'] is False and ss[0].get('voyage_id') == VID and 'resumed' not in ss[0] and [x['seq'] for x in e] == list(range(1, len(e) + 1)), brief(ss[0], 'formal_playtest', 'voyage_id'))
    ck('A3 the participant code is tied to that session: one participant_set (P21, via before_start), after session_start and among the first events; the session record names the participant, the mode, the voyage and that it was not resumed',
       len(ps) == 1 and ps[0]['participant_id'] == 'P21' and ps[0]['via'] == 'before_start' and 1 < ps[0]['seq'] <= 4 and r['participant_id'] == 'P21' and r['formal_playtest'] is False and r['voyage_id'] == VID and r['resumed'] is False and r['schema_version'] == 2 and pg.evaluate("VoyageTelemetry.valid(VoyageTelemetry.record())"), (ps, {k: r[k] for k in ('participant_id', 'formal_playtest', 'voyage_id', 'resumed')}))
    EVIDENCE['1_fresh_ordinary_session'] = {'record': {k: r[k] for k in ('schema_version', 'session_id', 'participant_id', 'formal_playtest', 'voyage_id', 'resumed', 'status', 'started_via')}, 'first_events': [brief(x, 'formal_playtest', 'voyage_id', 'test_mode', 'participant_id', 'via') for x in e[:4]]}
    prologue(pg); settle_rest(pg)
    e = all_ev(pg); tr = [x for x in e if x['type'] == 'tutorial_run_turn']; tres = [x for x in e if x['type'] in ('tutorial_resolution', 'tutorial_outcome')]; ch = [x for x in e if x['type'] == 'choice_selected']
    ck('B1 the Guided Replay\'s commit events carry their own existing transaction ids (tutorial_run_turn: <day>:plan_commit; its settlement events: <day>:settle:<step>), and its board_ms has timing metadata: same session, nothing hidden',
       len(tr) == 1 and tr[0]['txn'].endswith(':plan_commit') and not tr[0]['txn'].startswith('d23') and tr[0]['spans_resume'] is False and tr[0]['hidden_ms'] == 0 and tr[0]['board_ms'] > 0 and tres and all(':settle:' in x['txn'] and x['txn'].split(':')[0] == tr[0]['txn'].split(':')[0] for x in tres) and set(x['id'] for x in pg.evaluate("VoyageDays.ledger()")) >= {tr[0]['txn']} | {x['txn'] for x in tres}, (brief(tr[0], 'txn', 'board_ms', 'spans_resume', 'hidden_ms') if tr else None, [x['txn'] for x in tres]))
    ck('B2 every dialogue choice of the session (choice_selected, decide_ms) has spans_resume false and hidden_ms 0: shown and taken in one session with the page visible', all(x['spans_resume'] is False and x['hidden_ms'] == 0 and x['decide_ms'] >= 0 for x in ch), [brief(x, 'decide_ms', 'spans_resume', 'hidden_ms') for x in ch][:3])
    # the plan board is opened, a draft is made, and the board is left: a valid checkpoint follows at rest
    pg.click('.hs[data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500); pg.click('.cb-crew[data-crew="SAM"]'); pg.wait_for_timeout(60); pg.click('.cb-slot[data-task="HOLD2"].can-drop:not(.is-filled) >> nth=0'); pg.wait_for_timeout(700)
    drafted = [x for x in all_ev(pg) if x['seq'] > e[-1]['seq']]
    pg.click('[data-act="back"]'); to_bridge(pg); settle_rest(pg); pg.wait_for_timeout(400); K_PLAN = prod(pg); e_plan = env_of(K_PLAN); opened_at = e_plan['days']['d23']['plan']['openedAt']
    ck('B3 actions that commit nothing carry no transaction id: opening the board, choosing a crew member, placing a draft, leaving the board', drafted and not any('txn' in x for x in drafted) and not any(x['type'] in COMMIT for x in drafted), sorted(set(x['type'] for x in drafted)))
    ck('C14a session 1 leaves a save at rest in which the plan board has been opened (plan.openedAt on the voyage clock) and nothing is planned: the draft was not saved', isinstance(opened_at, int) and opened_at > 0 and e_plan['days']['d23']['committed'] is False and all(v == [] for v in e_plan['days']['d23']['assign'].values()) and e_plan['meta']['active_play_ms'] >= opened_at, (opened_at, e_plan['meta']['active_play_ms'], e_plan['days']['d23']['assign']))
    OLD1 = stored_now(pg); o1 = json.loads(OLD1); t_s1 = pg.evaluate("Voyage.log.now()"); started1 = o1['started_at']; pg.close()

    # ══ session 2 · the page was closed for three hours; Continue ══════════════════════════════════════════════
    cx.add_init_script(LATER); pg = page(cx); keys0 = skeys(pg); OLD1 = final(pg, S1); o1 = json.loads(OLD1)
    pg.click('[data-sv="new"]'); pg.wait_for_timeout(100); pg.keyboard.press('Escape'); pg.click('#start-pt-in'); pg.keyboard.press('End'); pg.keyboard.type('x'); pg.keyboard.press('Backspace'); pg.wait_for_timeout(150)
    ck('A4 showing the saved voyage, cancelling New Game and editing the participant field begin no session: no session id, no event, no new stored record', pg.evaluate("Voyage.log.session") is None and pg.evaluate("Voyage.log.events.length") == 0 and skeys(pg) == keys0 and pg.evaluate("VoyageTelemetry.participant") == 'P21', skeys(pg))
    pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); pg.evaluate("() => { const b = document.querySelector('[data-sv=continue]'); b.click(); document.querySelector('[data-sv=continue]').click(); }"); pg.wait_for_function("Voyage.state.started === true", timeout=60000); pg.wait_for_timeout(900)
    e = all_ev(pg); ss = [x for x in e if x['type'] == 'session_start']; sr = [x for x in e if x['type'] == 'session_resume']; ps = [x for x in e if x['type'] == 'participant_set']; S2 = sess(pg); r = rec(pg); hours = (pg.evaluate("Date.parse(Voyage.log.export().started_at)") - pg.evaluate("s => Date.parse(s)", started1)) / 3600000
    ck('C13a Continue (pressed twice): exactly one NEW play session: a new session id, one session_start (resumed, formal_playtest false, the same voyage_id) as seq 1, one session_resume; seq and t start again',
       S2 != S1 and len(ss) == 1 and len(sr) == 1 and e[0]['type'] == 'session_start' and e[0]['seq'] == 1 and e[0]['t'] < 2000 and ss[0]['resumed'] is True and ss[0]['formal_playtest'] is False and ss[0]['voyage_id'] == VID and [x['seq'] for x in e] == list(range(1, len(e) + 1)) and ss[0]['seq'] < sr[0]['seq'], (S1, S2, brief(ss[0], 'resumed', 'voyage_id')))
    ck('C13b session_resume names what was actually restored: the voyage, the generation and checkpoint position of the save, the previous play session, the carried active play time and the real time of the save; not recovered',
       sr[0]['voyage_id'] == VID and sr[0]['generation'] == e_plan['meta']['generation'] and sr[0]['previous_session'] == S1 and sr[0]['active_play_ms'] == e_plan['meta']['active_play_ms'] and sr[0]['saved_at'] == e_plan['meta']['saved_at'] and sr[0]['recovered'] is False and sr[0]['cursor']['scene'] == e_plan['cursor']['scene'], brief(sr[0], 'voyage_id', 'generation', 'previous_session', 'active_play_ms', 'saved_at', 'recovered', 'cursor'))
    ck('C13c the participant code (the stored preference) is tied to the new session: one participant_set, via before_resume, after session_resume; the record says resumed, with the voyage; the earlier session\'s stored record is byte-identical',
       len(ps) == 1 and ps[0] == {**ps[0], 'participant_id': 'P21', 'via': 'before_resume'} and ps[0]['seq'] > sr[0]['seq'] and r['resumed'] is True and r['voyage_id'] == VID and r['participant_id'] == 'P21' and raw(pg, 'voyage.session.' + S1) == OLD1 and not any(x['type'] in COMMIT + ['tutorial_run_turn', 'scene_enter'] for x in e), (ps, raw(pg, 'voyage.session.' + S1) == OLD1))
    EVIDENCE['2_resumed_ordinary_session'] = {'record': {k: r[k] for k in ('session_id', 'participant_id', 'formal_playtest', 'voyage_id', 'resumed')}, 'events': [brief(x, 'resumed', 'formal_playtest', 'voyage_id', 'generation', 'previous_session', 'active_play_ms', 'saved_at', 'recovered', 'cursor', 'participant_id', 'via', 'kind', 'checkpoint') for x in e if x['type'] in ('session_start', 'session_resume', 'scene_restore', 'participant_set')]}
    to_bridge(pg); settle_rest(pg)
    pg.click('.hs[data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500); filled = pg.evaluate("document.querySelectorAll('.cb-slot.is-filled').length"); pg.click('[data-act="back"]'); to_bridge(pg)
    base2 = pg.evaluate("Voyage.voyageNow() - Voyage.log.now()"); plan_a(pg); pg.wait_for_timeout(300); rt = ev(pg, 'run_turn')[0]; t_now = pg.evaluate("Voyage.log.now()")
    ck('C14b the plan is confirmed in session 2. planning_ms keeps its meaning: voyage clock from the plan board\'s first opening (in session 1, as saved) to the commit; the three hours with the page closed are not in it',
       hours > 2.9 and base2 == e_plan['meta']['active_play_ms'] and filled == 0 and abs(rt['planning_ms'] - (base2 + rt['t'] - opened_at)) <= 60 and rt['planning_ms'] < (e_plan['meta']['active_play_ms'] - opened_at) + t_now + 100 and rt['planning_ms'] < 30 * 60 * 1000, (round(hours, 2), rt['planning_ms'], base2, opened_at, rt['t']))
    ck('C14c that run_turn says so: txn d23:plan_commit, spans_resume true (the interval began before this session), and hidden_ms null, not 0: session 1\'s hidden intervals are not available to this session', rt['txn'] == 'd23:plan_commit' and rt['spans_resume'] is True and rt['hidden_ms'] is None and 'hidden_ms' in rt, brief(rt, 'txn', 'planning_ms', 'spans_resume', 'hidden_ms'))
    snap_saved = pg.evaluate("JSON.stringify(Object.keys(VoyageDays.serialize().days.d23.plan.snapshot).sort())")
    ck('C14d the metadata is on the event copy only: the plan snapshot kept in the game state has no txn, spans_resume or hidden_ms', not any(k in json.loads(snap_saved) for k in ('txn', 'spans_resume', 'hidden_ms')), snap_saved)
    EVIDENCE['6_decision_spanning_a_resume__7_hidden_ms_null'] = {'saved_plan_openedAt_voyage_ms': opened_at, 'session2_clock_base_ms': base2, 'hours_page_closed': round(hours, 2), 'event': brief(rt, 'txn', 'planning_ms', 'spans_resume', 'hidden_ms', 'chart_time_ms')}
    report_mid(pg); pg.wait_for_function("VoyageSave.status().saved && VoyageSave.status().saved.checkpoint === 'd23_1400_report'", timeout=30000); pg.wait_for_timeout(300); K_1400 = prod(pg); G_1400 = json.loads(K_1400[HEAD])['generation']
    res = ev(pg, 'resolution')[0]
    ck('B4 the 14:00 settlement event carries d23:settle:mid', res['txn'] == 'd23:settle:mid' and res['phase'] == '14:00', brief(res, 'txn'))
    # C18, first half: the decision is made and applied in the live game, and no save of it can be written
    pg.evaluate("() => { window.__fault.set['northlight.save.A'] = { mode: 'throw', n: -1 }; window.__fault.set['northlight.save.B'] = { mode: 'throw', n: -1 }; }")
    decide(pg, True); pg.wait_for_function("VoyageSave.status().state === 'FAILED'", timeout=15000); pg.wait_for_timeout(300)
    e = all_ev(pg); rd = [x for x in e if x['type'] == 'revision_decision']; dc = [x for x in e if x['type'] == 'decision_context_snapshot']; pubs = [x for x in e if x['type'] == 'save_published']; led = [x['id'] for x in pg.evaluate("VoyageDays.ledger()")]
    ck('C18a the 14:10 decision is made in session 2: revision_decision with txn d23:revision:1410, its context snapshot with the SAME txn and the same timing metadata; begun and finished in this session: spans_resume false, hidden_ms 0',
       len(rd) == 1 and len(dc) == 1 and rd[0]['txn'] == 'd23:revision:1410' and dc[0]['txn'] == rd[0]['txn'] and dc[0]['outcome'] != 'not_offered' and (rd[0]['spans_resume'], rd[0]['hidden_ms']) == (False, 0) == (dc[0]['spans_resume'], dc[0]['hidden_ms']) and rd[0]['decide_ms'] == dc[0]['decide_ms'] > 0, (brief(rd[0], 'txn', 'decide_ms', 'spans_resume', 'hidden_ms'), brief(dc[0], 'txn', 'outcome')))
    ck('C18b … it is in the live game\'s ledger, and it was NOT published: every save write failed, the last save_published of the session is the 14:00 checkpoint and none lists this transaction; storage still holds that checkpoint',
       'd23:revision:1410' in led and pubs and pubs[-1]['generation'] == G_1400 and pubs[-1]['seq'] < rd[0]['seq'] and not any('d23:revision:1410' in (x.get('txns') or []) for x in pubs) and prod(pg) == K_1400 and 'durable' not in rd[0], (pubs[-1]['generation'], pubs[-1].get('txns'), led))
    OLD2 = stored_now(pg); o2 = json.loads(OLD2); pg.close()
    ck('C18c the session log of session 2 was stored by the ordinary research path and holds the decision event', [x['txn'] for x in o2['events'] if x['type'] == 'revision_decision'] == ['d23:revision:1410'] and o2['session_id'] == S2 and o2['voyage_id'] == VID, o2['event_count'])

    # ══ session 3 · Continue from the earlier checkpoint; decide again ══════════════════════════════════════════
    pg = page(cx); OLD2 = final(pg, S2); o2 = json.loads(OLD2); cont(pg, 1200); e = all_ev(pg); sr = [x for x in e if x['type'] == 'session_resume'][0]; S3 = sess(pg)
    ck('C18d a new page continues from the 14:00 checkpoint, the generation actually restored (session_resume: that generation, that checkpoint, previous session = session 2); nothing was decided by the restore: no decision, settlement or commit event',
       sr['generation'] == G_1400 and sr['cursor']['checkpoint'] == 'd23_1400_report' and sr['previous_session'] == S2 and sr['voyage_id'] == VID and not any(x['type'] in COMMIT + ['decision_context_snapshot'] for x in e) and 'd23:revision:1410' not in [x['id'] for x in pg.evaluate("VoyageDays.ledger()")], brief(sr, 'generation', 'cursor', 'previous_session'))
    report_mid(pg); decide(pg, True); pg.wait_for_function("VoyageSave.status().saved && VoyageSave.status().saved.checkpoint === 'd23_1410_decided'", timeout=30000); pg.wait_for_timeout(300)
    e = all_ev(pg); rd3 = [x for x in e if x['type'] == 'revision_decision']; pub = [x for x in e if x['type'] == 'save_published' and 'd23:revision:1410' in (x.get('txns') or [])]; led = [x['id'] for x in pg.evaluate("VoyageDays.ledger()")]; e3 = env_of(prod(pg))
    ck('C18e the same decision opportunity is met again and committed: one revision_decision in session 3 with the SAME txn for the same voyage; this time a save_published lists the transaction, after the decision event',
       len(rd3) == 1 and rd3[0]['txn'] == 'd23:revision:1410' and len(pub) == 1 and pub[0]['seq'] > rd3[0]['seq'] and pub[0]['voyage_id'] == VID and pub[0]['generation'] > G_1400 and (rd3[0]['spans_resume'], rd3[0]['hidden_ms']) == (False, 0), (brief(rd3[0], 'txn', 'spans_resume', 'hidden_ms'), brief(pub[0], 'generation', 'txns')))
    ck('C18f the retained game holds the transaction ONCE (ledger of the live game and of the published save); the earlier session\'s stored log still has its own decision event and is byte-identical; nothing was deleted or merged',
       led.count('d23:revision:1410') == 1 and [t['id'] for t in e3['transactions']].count('d23:revision:1410') == 1 and raw(pg, 'voyage.session.' + S2) == OLD2 and raw(pg, 'voyage.session.' + S1) == OLD1 and len(e3['days']['d23']['changes']) == 1, led)
    last_pub2 = [x for x in o2['events'] if x['type'] == 'save_published'][-1]; d2 = [x for x in o2['events'] if x['type'] == 'revision_decision'][0]
    ck('C18g the evidence tells the two attempts apart without replaying anything: in session 2 the decision comes after that session\'s last save_published (generation g) and session 3 resumed from g: abandoned; in session 3 a later save_published contains the txn: retained',
       d2['seq'] > last_pub2['seq'] and last_pub2['generation'] == sr['generation'] == G_1400 and pub[0]['generation'] > sr['generation'], (last_pub2['generation'], d2['seq'], sr['generation'], pub[0]['generation']))
    EVIDENCE['4_same_transaction_in_two_sessions'] = {'voyage_id': VID, 'session_2_abandoned': {'session_id': S2, 'last_save_published': brief(last_pub2, 'generation', 'txns'), 'decision': brief(d2, 'txn', 'decide_ms', 'spans_resume', 'hidden_ms')},
                                                    'session_3_retained': {'session_id': S3, 'session_resume': brief(sr, 'generation', 'previous_session', 'cursor'), 'decision': brief(rd3[0], 'txn', 'decide_ms', 'spans_resume', 'hidden_ms'), 'save_published': brief(pub[0], 'generation', 'txns')}, 'ledger_count_of_txn': led.count('d23:revision:1410')}
    # ── C19 · the route decision with the page hidden for measured stretches (simulated visibility) ──
    until(pg, lambda s: s['board'] == 'report_end'); pg.wait_for_timeout(600); out = ev(pg, 'outcome')[0]
    g_before = status(pg)['generation']; qa = svs(pg); ia = sio(pg); ka = prod(pg)        # [R2] the coordinator and the save keys before anything is hidden
    h0 = hide(pg); qa_h = svs(pg); pg.evaluate(VIS, True); pg.wait_for_timeout(260); s0 = show(pg); qa_s = svs(pg); pg.evaluate(VIS, False); pg.wait_for_timeout(700); qa2 = svs(pg); ia2 = sio(pg); ka2 = prod(pg)   # hidden and shown BEFORE the decision opens (each notified twice); then 700 ms in which nothing else happens
    h1 = hide(pg); pg.wait_for_timeout(120); pg.evaluate("document.querySelector('#cb [data-act=\"continue\"]').click()"); until(pg, lambda s: s['board'] == 'route'); pg.wait_for_timeout(350); s1 = show(pg)   # the route board opens while hidden: partial overlap
    pg.wait_for_timeout(300); qb = svs(pg); ib = sio(pg); kb = prod(pg); h2 = hide(pg); qb_h = svs(pg); pg.wait_for_timeout(420); s2 = show(pg); qb_s = svs(pg); pg.wait_for_timeout(700); qb2 = svs(pg); ib2 = sio(pg); kb2 = prod(pg)   # one whole interval inside; nothing but visibility changes between qb and qb2
    pg.click('button[data-route="SHERRARD_SOUND"]'); pg.wait_for_timeout(200); pg.click('[data-act="route_commit"]'); pg.wait_for_timeout(300); h3 = hide(pg); pg.wait_for_timeout(310)   # hidden again, and still hidden at the commit
    pg.evaluate("document.querySelector('#cb-confirm [data-go]').click()"); pg.wait_for_timeout(300); rc = ev(pg, 'route_commit')[0]; s3 = show(pg); pg.wait_for_timeout(200)
    vis = ev(pg, 'page_hidden', 'page_visible'); kinds = [x['type'] for x in vis]; start = rc['t'] - rc['decide_ms']
    expect = (s1 - max(h1, start)) + (s2 - h2) + (rc['t'] - h3)
    ck('C19a page_hidden and page_visible are logged in pairs on the session clock, once per real change (a repeated notification adds nothing): four hidden intervals, each page_visible later than its page_hidden and carrying the length of its interval',
       kinds == ['page_hidden', 'page_visible'] * 4 and all(vis[i]['t'] <= vis[i + 1]['t'] for i in range(7)) and all(abs(vis[i + 1]['interval_ms'] - (vis[i + 1]['t'] - vis[i]['t'])) <= 3 for i in range(0, 8, 2)) and [abs(vis[i]['t'] - v) <= 3 for i, v in enumerate([h0, s0, h1, s1, h2, s2, h3, s3])] == [True] * 8, [(x['type'], x['t'], x.get('interval_ms')) for x in vis])
    ck('C19b route_commit: hidden_ms is the hidden time INSIDE its decision window: the part of the interval that was already open when the board opened, the whole interval in the middle, and the one still open at the commit; the interval before the board opened is not in it; no interval is counted twice',
       rc['txn'] == 'd23:route_commit' and rc['spans_resume'] is False and abs(rc['hidden_ms'] - expect) <= 25 and h1 < start < s1 and rc['hidden_ms'] < (s0 - h0) + (s1 - h1) + (s2 - h2) + (rc['t'] - h3) - 50 and 0 <= rc['hidden_ms'] <= rc['decide_ms'], (rc['hidden_ms'], round(expect), rc['decide_ms'], round(start), [h0, s0, h1, s1, h2, s2, h3]))
    ck('C19c decide_ms keeps its meaning (the route board\'s opening to the commit, page open, hidden time included): it is longer than the hidden time and matches the events around it; the existing session_checkpoint marker with reason page_hidden is still written exactly as before, at every hidden notification (five: the four hidings and the one repeated notification), while page_hidden itself is logged four times',
       rc['decide_ms'] > rc['hidden_ms'] and h1 < rc['t'] - rc['decide_ms'] < s1 and len([x for x in ev(pg, 'session_checkpoint') if x['reason'] == 'page_hidden']) == 5 and raw(pg, 'voyage.session.' + S3) is not None, (rc['decide_ms'], rc['hidden_ms'], [x['reason'] for x in ev(pg, 'session_checkpoint')]))
    pubs_v = [x for x in ev(pg, 'save_published') if x['seq'] > vis[0]['seq']]; g_after = status(pg)['generation']
    ck('C19d the visibility events committed nothing: no transaction, no decision, nothing in the ledger', not any('txn' in x for x in vis) and all(x.get('saved_by') in ('auto', 'manual') for x in ev(pg, 'save_published')) and [t for t in [x['id'] for x in pg.evaluate("VoyageDays.ledger()")] if 'hidden' in t or 'visible' in t] == [], None)
    ck('C19d [R2] … and they published nothing, exactly: across each of the two stretches in which ONLY visibility changed (hidden and shown before the route board; hidden and shown inside the decision, 700 ms observed after each) the coordinator\'s whole status is the same before, in the task of each event and afterwards (state, pending, changed, generation, waiting request), no save key was read, written or removed, and the stored bytes are identical',
       qa == qa_h == qa_s == qa2 and ia2 == ia and ka2 == ka and qb == qb_h == qb_s == qb2 and ib2 == ib and kb2 == kb and qa['generation'] == g_before, ({k: qa[k] for k in ('state', 'pending', 'changed', 'generation')}, {k: qa_h[k] for k in ('state', 'pending', 'changed', 'generation')}, {k: v - ia[k] for k, v in ia2.items()}, {k: qb[k] for k in ('state', 'pending', 'changed', 'generation')}, {k: qb_h[k] for k in ('state', 'pending', 'changed', 'generation')}, {k: v - ib[k] for k, v in ib2.items()}))
    ck('C19d [R2] … the generation moved by exactly the game\'s own checkpoints and by nothing else: after the first visibility event there are exactly two publications, each at a checkpoint the game reported (18:00 on the way to the route board, then the route commit), one generation each',
       [x['cursor']['checkpoint'] for x in pubs_v] == ['d23_1800_meridian', 'd23_route_committed'] and all(x['cursor']['kind'] == 'marker' and x['saved_by'] == 'auto' for x in pubs_v) and [x['generation'] for x in pubs_v] == [g_before + 1, g_before + 2] and g_after == g_before + 2 and pubs_v[1]['txns'] == ['d23:route_commit'], ([(x['generation'], x['cursor']['checkpoint'], x['txns']) for x in pubs_v], g_before, g_after))
    EVIDENCE['5_same_session_decision_with_hidden_interval'] = {'visibility_events_SIMULATED': [brief(x, 'interval_ms') for x in vis], 'decision_window_start_t': round(start), 'event': brief(rc, 'txn', 'decide_ms', 'spans_resume', 'hidden_ms'), 'expected_overlap_ms': round(expect)}
    ck('B5 the 17:30 settlement event (outcome) carries d23:settle:end', out['txn'] == 'd23:settle:end' and out['phase'] == '17:30', brief(out, 'txn'))
    to_end_card(pg); pg.wait_for_timeout(900); se = ev(pg, 'slice_end')[0]; runs = pg.evaluate(RUNS_JS); run = json.loads(raw(pg, runs[0])) if runs else {}
    ck('B6 slice_end carries d23:end; the Day 23 run record itself (its own store) has exactly its earlier fields: no txn, written once', se['txn'] == 'd23:end' and len(runs) == 1 and 'txn' not in run and 'spans_resume' not in run and run.get('run_id') == S3 and run.get('voyage_id') == VID, (brief(se, 'txn'), sorted(run.keys())[:6]))
    e = all_ev(pg); mapping = {t: sorted(set(x.get('txn') for x in e if x['type'] == t)) for t in COMMIT}
    ck('B7 session 3, the whole mapping: each commit event has exactly its own existing ledger id, every such id is in the game\'s ledger, and no other event of the session carries a txn except the refusals and the save events that always did',
       mapping == {'run_turn': [], 'resolution': [], 'revision_decision': ['d23:revision:1410'], 'outcome': ['d23:settle:end'], 'route_commit': ['d23:route_commit'], 'slice_end': ['d23:end']} and set(x['type'] for x in e if 'txn' in x) <= set(COMMIT) | {'decision_context_snapshot', 'transaction_refused'} and {'d23:plan_commit', 'd23:settle:mid', 'd23:revision:1410', 'd23:settle:end', 'd23:route_commit', 'd23:end'} <= set(x['id'] for x in pg.evaluate("VoyageDays.ledger()")), mapping)
    ck('A5 session 3 after Continue: later decisions that began and ended in it are not flagged: every timed event has spans_resume false', all(x['spans_resume'] is False for x in e if 'spans_resume' in x) and len([x for x in e if 'spans_resume' in x]) >= 3, [(x['type'], x['spans_resume'], x['hidden_ms']) for x in e if 'spans_resume' in x])
    K_END = prod(pg); stored_now(pg); pg.close()

    # ══ restores that fail ═════════════════════════════════════════════════════════════════════════════════════
    pg = page(cx); OLD3 = final(pg, S3); pg.evaluate("() => { document.getElementById('cb-recap').remove(); }"); keys0 = skeys(pg)
    with pg.expect_navigation(timeout=30000): pg.click('[data-sv="continue"]')
    pg.wait_for_timeout(900); new = [k for k in skeys(pg) if k not in keys0]; lf = json.loads(raw(pg, new[0])) if new else {'events': []}; ty = [x['type'] for x in lf['events']]
    ck('A6 a restore that fails late (after its session began): that session\'s stored log says so: session_start (resumed), session_resume, then session_resume_failed with the reason; it is not left looking like a completed restoration; the page is back at the start card with no session',
       len(new) == 1 and ty[0] == 'session_start' and 'session_resume' in ty and ty.count('session_resume_failed') == 1 and [x for x in lf['events'] if x['type'] == 'session_resume_failed'][0]['reason'].startswith('SCENE_REFUSED') and lf['resumed'] is True and pg.evaluate("Voyage.log.session") is None and boot(pg)['reason'] == 'RESUME_REFUSED' and prod(pg) == K_END, (ty, boot(pg)['reason']))
    pg.close()
    def unledger(en): en['transactions'] = [t for t in en['transactions'] if t['id'] != 'd23:plan_commit']
    cx2 = br.new_context(viewport={'width': 1440, 'height': 900}, reduced_motion='reduce'); cx2.add_init_script(FAULT); put(cx2, seal(K_1400, 'northlight.save.' + json.loads(K_1400[HEAD])['current'], unledger)); pg = page(cx2)
    with pg.expect_navigation(timeout=30000): pg.click('[data-sv="continue"]')
    pg.wait_for_timeout(700)
    ck('A7 a restore refused BEFORE a session begins (the record fails validation at Continue): no play session was created: no stored session record at all, no session id; the page reports the refused save', skeys(pg) == [] and pg.evaluate("Voyage.log.session") is None and boot(pg)['reason'] == 'RESUME_REFUSED', (skeys(pg), boot(pg)['reason']))
    cx2.close()
    cur = 'northlight.save.' + json.loads(K_1400[HEAD])['current']; oth = B_ if cur == A else A; e_old = env_of(K_1400, oth)
    cx2 = br.new_context(viewport={'width': 1440, 'height': 900}, reduced_motion='reduce'); cx2.add_init_script(FAULT); put(cx2, {**K_1400, cur: K_1400[cur][:-40]}); pg = page(cx2); cont(pg, 1000); sr = ev(pg, 'session_resume')[0]
    ck('A8 the published generation is damaged and the earlier one is restored: session_resume names the generation ACTUALLY restored (the earlier one, not the head\'s), its checkpoint position and its save time, and recovered true',
       sr['generation'] == e_old['meta']['generation'] == G_1400 - 1 and json.loads(K_1400[HEAD])['generation'] == G_1400 and sr['recovered'] is True and sr['saved_at'] == e_old['meta']['saved_at'] and sr['active_play_ms'] == e_old['meta']['active_play_ms'] and sr['cursor']['scene'] == e_old['cursor']['scene'], brief(sr, 'generation', 'recovered', 'saved_at', 'cursor'))
    # the session log cannot be stored: play and the player's save go on
    cx2.close(); cx2 = br.new_context(viewport={'width': 1440, 'height': 900}, reduced_motion='reduce'); cx2.add_init_script(FAULT); put(cx2, K_PLAN); pg = page(cx2); cont(pg, 900)
    pg.evaluate("() => { window.__fault.set['voyage.session.' + Voyage.log.session] = { mode: 'throw', n: -1 }; }"); to_bridge(pg); settle_rest(pg); g0 = status(pg)['generation']; take(pg, 'night_log'); settle_rest(pg); pg.wait_for_timeout(1900); s = status(pg)
    ck('E1 the session log cannot be written to its store: the telemetry module reports the failure, the game goes on, and the player\'s save is published as usual (a new generation, state SAVED); the log is still complete in memory for export',
       pg.evaluate("VoyageTelemetry.failed") is True and raw(pg, 'voyage.session.' + sess(pg)) is None and s['state'] == 'SAVED' and s['generation'] == g0 + 1 and st(pg)['hs'] > 0 and pg.evaluate("VoyageTelemetry.valid(VoyageTelemetry.record())") and not pg.errs, (s['state'], s['generation'], pg.errs))
    cx2.close()

    # ══ [U2 corrections · R1] published is not retained: decision A is published, its generation is lost, decision B stands ══
    def ctx_from(keys):
        c = br.new_context(viewport={'width': 1440, 'height': 900}, reduced_motion='reduce'); c.add_init_script(FAULT); c.add_init_script(SVREC); put(c, keys); return c
    TX = 'd23:revision:1410'
    cxr = ctx_from(K_PLAN); pg = page(cxr); cont(pg, 900); RA = sess(pg); to_bridge(pg); settle_rest(pg); plan_a(pg); report_mid(pg)
    pg.wait_for_function("VoyageSave.status().saved && VoyageSave.status().saved.checkpoint === 'd23_1400_report'", timeout=30000); pg.wait_for_timeout(300)
    K_G = prod(pg); G = json.loads(K_G[HEAD])['generation']; e = all_ev(pg); pubG = [x for x in e if x['type'] == 'save_published'][-1]
    ck('L1 a healthy published checkpoint BEFORE the 14:10 decision, reached by real play in this session (plan confirmed, 14:00 settled): no failure, the coordinator\'s last save and the head name generation G at d23_1400_report, that envelope passes its checksum, and nothing has been decided',
       status(pg)['failure'] is None and status(pg)['stale'] is False and status(pg)['saved']['generation'] == G and status(pg)['head'] == 'VERIFIED' and pubG['generation'] == G and pubG['cursor']['checkpoint'] == 'd23_1400_report' and env_of(K_G)['meta']['checksum'] == checksum(env_of(K_G)) and [x['type'] for x in e if x['type'] in ('run_turn', 'resolution')] == ['run_turn', 'resolution'] and not [x for x in e if x['type'] == 'revision_decision'] and TX not in [t['id'] for t in env_of(K_G)['transactions']], (G, pubG['cursor'], pubG['active_play_ms']))
    decide(pg, True); pg.wait_for_function("VoyageSave.status().saved && VoyageSave.status().saved.checkpoint === 'd23_1410_decided'", timeout=30000); pg.wait_for_timeout(300)
    K_A = prod(pg); hA = json.loads(K_A[HEAD]); eA = env_of(K_A); e = all_ev(pg); rdA = [x for x in e if x['type'] == 'revision_decision']; pubA = [x for x in e if x['type'] == 'save_published' and TX in (x.get('txns') or [])]
    ck('L2 decision A (Marek moved to Hold 2) is made and PUBLISHED: one revision_decision with the txn, then a save_published of generation G + 1 at d23_1410_decided that lists it; storage really holds that generation (the head names it, its envelope passes its checksum and has the transaction once, with the move)',
       len(rdA) == 1 and rdA[0]['txn'] == TX and rdA[0]['kept'] is False and rdA[0]['moved'] == 'MAREK' and len(pubA) == 1 and pubA[0]['seq'] > rdA[0]['seq'] and pubA[0]['generation'] == G + 1 == hA['generation'] and pubA[0]['cursor']['checkpoint'] == 'd23_1410_decided' and eA['meta']['checksum'] == checksum(eA) == hA['checksum'] and [t['id'] for t in eA['transactions']].count(TX) == 1 and [c_['kind'] for c_ in eA['days']['d23']['changes']] != ['kept'] and len(eA['days']['d23']['changes']) == 1,
       (brief(rdA[0], 'txn', 'kept', 'moved', 'to') if rdA else None, brief(pubA[0], 'generation', 'txns', 'active_play_ms') if pubA else None, eA['days']['d23']['changes']))
    LOG_A = stored_now(pg); pg.close()
    # the newer generation is damaged while the page is closed: the stage 3 suite's fault (the slot text cut short), as in A8
    curA = 'northlight.save.' + hA['current']; othA = B_ if curA == A else A; put(cxr, {**K_A, curA: K_A[curA][:-40]})
    pg = page(cxr); LOG_A = final(pg, RA); oA = json.loads(LOG_A); bR = boot(pg); cont(pg, 1200); RB = sess(pg); e = all_ev(pg); srB = [x for x in e if x['type'] == 'session_resume'][0]
    ck('L3 the page is reopened: the head still names G + 1, which cannot be loaded; the EARLIER generation G is recovered and continued: session_resume says generation G, recovered true, d23_1400_report, and it is exactly the save the first session published at 14:00 (previous_session, generation and active_play_ms all match that save_published); nothing was decided by the restore and the live ledger has no revision',
       json.loads(prod(pg)[HEAD])['generation'] == G + 1 and bR['recovered'] is True and bR['generation'] == G and RB != RA and srB['generation'] == G and srB['recovered'] is True and srB['cursor']['checkpoint'] == 'd23_1400_report' and srB['previous_session'] == RA and srB['active_play_ms'] == pubG['active_play_ms'] != pubA[0]['active_play_ms'] and srB['voyage_id'] == VID and not any(x['type'] in COMMIT + ['decision_context_snapshot'] for x in e) and TX not in [x['id'] for x in pg.evaluate("VoyageDays.ledger()")] and prod(pg)[othA] == K_G[othA],
       (bR['generation'], brief(srB, 'generation', 'recovered', 'previous_session', 'active_play_ms', 'cursor')))
    report_mid(pg); decide(pg, False); pg.wait_for_function("VoyageSave.status().saved && VoyageSave.status().saved.checkpoint === 'd23_1410_decided'", timeout=30000); pg.wait_for_timeout(300)
    e = all_ev(pg); rdB = [x for x in e if x['type'] == 'revision_decision']; pubB = [x for x in e if x['type'] == 'save_published' and TX in (x.get('txns') or [])]; K_B = prod(pg); hB = json.loads(K_B[HEAD]); eB = env_of(K_B); ledB = [x['id'] for x in pg.evaluate("VoyageDays.ledger()")]
    ck('L4 decision B at the SAME opportunity, with a different outcome (the plan is kept), is made and published: one revision_decision with the same txn, then a save_published that lists it as new: it could only be new to a page that loaded a generation without it',
       len(rdB) == 1 and rdB[0]['txn'] == TX == rdA[0]['txn'] and rdB[0]['kept'] is True and 'moved' not in rdB[0] and rdB[0]['crew_changes'] == [] and len(pubB) == 1 and pubB[0]['seq'] > rdB[0]['seq'] and pubB[0]['generation'] == hB['generation'] and pubB[0]['cursor']['checkpoint'] == 'd23_1410_decided' and eB['meta']['checksum'] == checksum(eB) == hB['checksum'] and status(pg)['failure'] is None and status(pg)['saved']['generation'] == hB['generation'],
       (brief(rdB[0], 'txn', 'kept', 'crew_changes') if rdB else None, brief(pubB[0], 'generation', 'txns', 'active_play_ms') if pubB else None))
    LOG_B = stored_now(pg); oB = json.loads(LOG_B)
    ck('L5 both attempts remain in their own session logs: the first session\'s stored record is byte-identical to what it was when its page closed and holds decision A and its publication; the second session\'s record holds decision B; the same voyage, the same transaction id, two different outcomes; nothing was merged or removed',
       raw(pg, 'voyage.session.' + RA) == LOG_A and [(x['txn'], x['kept']) for x in oA['events'] if x['type'] == 'revision_decision'] == [(TX, False)] and [x['generation'] for x in oA['events'] if x['type'] == 'save_published' and TX in (x.get('txns') or [])] == [G + 1] and [(x['txn'], x['kept']) for x in oB['events'] if x['type'] == 'revision_decision'] == [(TX, True)] and oA['voyage_id'] == oB['voyage_id'] == VID and oA['session_id'] == RA and oB['session_id'] == RB,
       (oA['event_count'], oB['event_count']))
    ck('L6 the surviving game holds that transaction ONCE, and it is decision B: the live ledger and the published envelope each list it once, the day\'s one recorded change is "kept", and Marek is still where the plan put him (decision A\'s move is nowhere in the save)',
       ledB.count(TX) == 1 and [t['id'] for t in eB['transactions']].count(TX) == 1 and [c_['kind'] for c_ in eB['days']['d23']['changes']] == ['kept'] and 'MAREK' in eB['days']['d23']['assign']['SEA_CHEST'] and 'MAREK' not in eB['days']['d23']['assign']['HOLD2'] and 'MAREK' in eA['days']['d23']['assign']['HOLD2'], (ledB, eB['days']['d23']['changes'], eB['days']['d23']['assign']))
    pubG_A = [x for x in oA['events'] if x['type'] == 'save_published' and x['generation'] == srB['generation'] and x['active_play_ms'] == srB['active_play_ms']]; dA = [x for x in oA['events'] if x['type'] == 'revision_decision'][0]
    ck('L7 why the published attempt A is not retained, from the logs alone: the surviving session entered the voyage at ONE publication of the first session (the save_published matching its session_resume by previous_session, generation and active_play_ms: generation G); decision A comes after that publication in its session, and the generation that carried it (G + 1) is later than the one continued from, so it is not an ancestor of the surviving save. Generation numbers do not show this by themselves: the surviving generation is G + 2, numerically after G + 1, and its parent is G',
       len(pubG_A) == 1 and srB['previous_session'] == oA['session_id'] and dA['seq'] > pubG_A[0]['seq'] and pubA[0]['generation'] == G + 1 > srB['generation'] == G and pubB[0]['generation'] == G + 2 and srB['recovered'] is True and TX not in (pubG_A[0].get('txns') or []),
       (G, pubG_A[0]['seq'] if pubG_A else None, dA['seq'], pubA[0]['generation'], srB['generation'], pubB[0]['generation']))
    EVIDENCE['8_published_attempt_not_retained_after_recovery'] = {'voyage_id': VID,
        'session_A_published_then_rolled_back': {'session_id': RA, 'branch_point_save_published': brief(pubG_A[0], 'generation', 'cursor', 'txns', 'active_play_ms') if pubG_A else None, 'decision': brief(dA, 'txn', 'kept', 'moved', 'from', 'to', 'decide_ms', 'spans_resume', 'hidden_ms'), 'save_published_listing_the_txn': brief(pubA[0], 'generation', 'cursor', 'txns', 'active_play_ms')},
        'fault_TEST_ONLY': 'the slot of generation %d cut short by 40 characters while the page was closed; the head still named it' % (G + 1),
        'session_B_surviving': {'session_id': RB, 'session_resume': brief(srB, 'generation', 'recovered', 'previous_session', 'active_play_ms', 'cursor'), 'decision': brief(rdB[0], 'txn', 'kept', 'crew_changes', 'decide_ms', 'spans_resume', 'hidden_ms'), 'save_published_listing_the_txn': brief(pubB[0], 'generation', 'cursor', 'txns', 'active_play_ms')},
        'surviving_save': {'head_generation': hB['generation'], 'ledger_count_of_txn': [t['id'] for t in eB['transactions']].count(TX), 'd23_changes': [c_['kind'] for c_ in eB['days']['d23']['changes']]}}
    cxr.close()

    # ══ [U2 corrections · R2] research-only events and the save coordinator ═══════════════════════════════════════
    SETTLED = "VoyageSave.status().changed === false && !VoyageSave.status().pending"
    # 1 · a healthy, unchanged, published rest point
    cxq = ctx_from(K_PLAN); pg = page(cxq, q='?save=1&p=P41'); cont(pg, 900); to_bridge(pg); settle_rest(pg); pg.wait_for_function(SETTLED, timeout=10000); rest0 = svs(pg)
    P = [probe(pg, w) for w in ('page_hidden', 'page_visible', 'session_checkpoint')]
    # the participant code is changed in the facilitator panel. Opening Settings is an interface event, not a research-only one: the coordinator is left to settle after it
    pg.click('#btn-settings'); pg.wait_for_selector('#panel:not([hidden])'); pg.evaluate("document.querySelector('#panel-body .p-details').open = true"); pg.wait_for_selector('#pt-code'); pg.wait_for_function(SETTLED, timeout=10000); pg.wait_for_timeout(200)
    canon0 = pg.evaluate(STATE_CANON); P.append(probe(pg, 'participant_set')); canon1 = pg.evaluate(STATE_CANON); ps = ev(pg, 'participant_set'); r = rec(pg)
    ck('R2a at an unchanged, published rest point (SAVED, nothing pending, the comparison current: changed false) each research-only event (page_hidden with its session_checkpoint marker, page_visible, session_checkpoint by itself, participant_set from the facilitator panel) leaves the coordinator exactly as it was, in the task of the event and 900 ms later: nothing pending, the comparison still current, the same generation; no save key read, written or removed; nothing announced; each event really logged',
       (rest0['state'], rest0['pending'], rest0['changed'], rest0['manual_waiting'], rest0['failure']) == ('SAVED', False, False, False, None) and all(untouched(x) for x in P) and all(x['before'] == rest0 for x in P) and not ev(pg, 'save_published', 'save_failed'), [short(x) for x in P if not untouched(x)] or [short(P[0])])
    ck('R2a … participant_set changes no serializable game state: the serialized game (every owner the save compares; its clock aside) is identical before and after the code is set', canon0 is not None and canon0 == canon1, (len(canon0 or ''), canon0 == canon1))
    ck('R2a … attribution inside one session: the code from the address is tied to the session at its start (P41, via before_resume) and the change made in the panel is a second participant_set (P42, no `via`), later in the same session; the session record carries the LATEST code only, so events before the change are attributed by the order of the participant_set events, not by the record',
       [(x['participant_id'], x.get('via')) for x in ps] == [('P41', 'before_resume'), ('P42', None)] and ps[0]['seq'] < ps[1]['seq'] and r['participant_id'] == 'P42' and r['session_id'] == sess(pg), ([(x['seq'], x['participant_id'], x.get('via')) for x in ps], r['participant_id']))
    EVIDENCE['9_participant_code_changed_within_a_session'] = {'session_id': sess(pg), 'participant_set_events': [brief(x, 'participant_id', 'via') for x in ps], 'record_participant_id': r['participant_id'], 'events_in_session_before_the_change': ps[1]['seq'] - 1 if len(ps) > 1 else None}
    EVIDENCE['10_research_only_events_and_save_scheduling'] = {'1_unchanged_published_rest_point': [short(x) for x in P]}
    # 2 · a real change of the game is waiting to be published (a document is open: nothing can be saved yet)
    pg.click('#panel-close'); settle_rest(pg); pg.wait_for_function(SETTLED, timeout=10000); g0 = svs(pg)['generation']; n0 = len(all_ev(pg))
    pg.click('#scene-motion [data-id="night_log"]'); pg.wait_for_function("!document.getElementById('note').hidden || !(document.getElementById('docinsp') || { hidden: true }).hidden", timeout=15000); pg.wait_for_function("VoyageSave.status().state === 'DEFERRED'", timeout=10000); pg.wait_for_timeout(300); mid = svs(pg)
    Q = [probe(pg, w, 700) for w in ('page_hidden', 'page_visible', 'session_checkpoint')]; last_research = all_ev(pg)[-1]['seq']
    finish_take(pg); settle_rest(pg); pg.wait_for_function(SETTLED, timeout=10000); after = svs(pg); pubs = [x for x in all_ev(pg)[n0:] if x['type'] == 'save_published']; eC = env_of(prod(pg))
    ck('R2b a real change waiting to be published (the night log is being read: DEFERRED, pending): the research-only events neither publish it early nor drop it: the coordinator is the same before, in the task of each event and 700 ms later (still DEFERRED and pending), with no save key read, written or removed',
       (mid['state'], mid['pending'], mid['generation'], mid['manual_waiting']) == ('DEFERRED', True, g0, False) and all(untouched(x) for x in Q) and all(x['before'] == mid for x in Q), [short(x) for x in Q if not untouched(x)] or short(Q[0]))
    ck('R2b … and the game\'s own obligation is kept: back at rest the change is published exactly once, by the game (one new generation, saved_by auto, after the research-only events), and the card is in that save',
       after['generation'] == g0 + 1 and (after['state'], after['pending'], after['changed']) == ('SAVED', False, False) and len(pubs) == 1 and pubs[0]['generation'] == g0 + 1 and pubs[0]['saved_by'] == 'auto' and pubs[0]['seq'] > last_research and 'EV_NIGHT_LOG' in json.dumps(eC['cards']) and eC['meta']['generation'] == g0 + 1, (g0, after['generation'], [(x['seq'], x['generation']) for x in pubs], last_research))
    EVIDENCE['10_research_only_events_and_save_scheduling']['2_change_waiting_to_be_published'] = [short(x) for x in Q]
    # 3 · a manual request accepted at a point where nothing can be saved (the plan board is open)
    pg.click('.hs[data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_function("VoyageSave.status().state === 'DEFERRED'", timeout=10000); pg.wait_for_timeout(300); g1 = svs(pg)['generation']; v0 = pg.evaluate("window.__sv.length")
    rq = pg.evaluate("VoyageSave.request('manual')"); wait0 = svs(pg); M = [probe(pg, w, 700) for w in ('page_hidden', 'page_visible', 'session_checkpoint')]; said_waiting = pg.evaluate("n => window.__sv.slice(n).filter(x => x.manual)", v0)
    pg.click('[data-act="back"]'); to_bridge(pg); pg.wait_for_function("!VoyageSave.status().manual_waiting", timeout=15000); settle_rest(pg); pg.wait_for_function(SETTLED, timeout=10000); done = svs(pg); said = pg.evaluate("n => window.__sv.slice(n).filter(x => x.manual)", v0)
    ck('R2c a manual request made through the coordinator while the plan board is open is accepted and deferred (outcome DEFERRED, remembered as manual); the research-only events leave it exactly so: still DEFERRED, still pending, still waiting, the same generation, nothing read, written or removed, and no answer announced while it waits',
       rq.get('outcome') == 'DEFERRED' and (wait0['state'], wait0['pending'], wait0['manual_waiting'], wait0['generation']) == ('DEFERRED', True, True, g1) and all(untouched(x) for x in M) and all(x['before'] == wait0 for x in M) and [x['type'] for x in said_waiting] == ['deferred'], (rq, [short(x) for x in M if not untouched(x)] or short(M[0]), said_waiting))
    ck('R2c … and it is answered once, at the next point where the game can be saved: one manual acknowledgment after the deferral (published with one new generation, or unchanged with none), and the request is no longer waiting',
       [x['type'] for x in said][:1] == ['deferred'] and len(said) == 2 and said[1]['type'] in ('published', 'unchanged') and done['generation'] == g1 + (1 if said[1]['type'] == 'published' else 0) and done['manual_waiting'] is False and (done['state'], done['pending'], done['changed']) == ('SAVED', False, False), (said, g1, done['generation']))
    EVIDENCE['10_research_only_events_and_save_scheduling']['3_deferred_manual_request_waiting'] = {'probes': [short(x) for x in M], 'manual_announcements': said}
    cxq.close()
    # 4 · a publication has failed
    cxq = ctx_from(K_PLAN); pg = page(cxq); cont(pg, 900); to_bridge(pg); settle_rest(pg); pg.wait_for_function(SETTLED, timeout=10000); gF = svs(pg)['generation']; K_F = prod(pg)
    pg.evaluate("() => { window.__fault.set['northlight.save.A'] = { mode: 'throw', n: -1 }; window.__fault.set['northlight.save.B'] = { mode: 'throw', n: -1 }; }"); take(pg, 'night_log'); pg.wait_for_function("VoyageSave.status().state === 'FAILED' && !VoyageSave.status().pending", timeout=15000); pg.wait_for_timeout(700)
    f0 = svs(pg); nf = len(ev(pg, 'save_failed')); F = [probe(pg, w) for w in ('page_hidden', 'page_visible', 'session_checkpoint')]
    # Settings is opened for the participant field: an interface event, after which the coordinator tries once more and fails again
    pg.click('#btn-settings'); pg.wait_for_selector('#panel:not([hidden])'); pg.evaluate("document.querySelector('#panel-body .p-details').open = true"); pg.wait_for_selector('#pt-code'); pg.wait_for_function("VoyageSave.status().state === 'FAILED' && !VoyageSave.status().pending && VoyageSave.status().changed === true", timeout=10000); pg.wait_for_timeout(700)
    f1 = svs(pg); F.append(probe(pg, 'participant_set'))
    ck('R2d a publication has failed (every slot write refused): FAILED, the comparison found a real difference (changed true), the earlier save intact. Each research-only event leaves all of that standing, in the task of the event and 900 ms later: the same failure and reason, changed still true, nothing pending, no further write attempt and no read of a save key, no new save_failed, nothing announced; the stored bytes are the save from before the failure',
       (f0['state'], f0['pending'], f0['changed'], f0['generation']) == ('FAILED', False, True, gF) and f0['failure'] is not None and f0['failure']['earlier_intact'] is True and f1 == f0 and all(untouched(x) for x in F) and all(x['before'] == f0 for x in F) and len(ev(pg, 'save_failed')) == nf == 1 and prod(pg) == K_F, [short(x) for x in F if not untouched(x)] or short(F[0]))
    # the fault is gone, and the only things that happen are research-only events: they are not what publishes the game
    pg.evaluate("() => { window.__fault.set = {}; }"); H = [probe(pg, w) for w in ('page_hidden', 'page_visible', 'session_checkpoint')]; f2 = svs(pg)
    ck('R2d … storage works again and only research-only events follow: none of them causes a publication. The failure still stands, the generation is the same, there is no save_published and no write',
       all(untouched(x) for x in H) and f2 == f0 and not ev(pg, 'save_published') and prod(pg) == K_F, [short(x) for x in H if not untouched(x)] or short(H[0]))
    rq = pg.evaluate("VoyageSave.request('manual')"); f3 = svs(pg); eF = env_of(prod(pg))
    ck('R2d … and the obligation was not lost: Save Game (a manual request) then publishes the changed game: outcome PUBLISHED, one new generation, the failure cleared, the card in the save',
       rq.get('outcome') == 'PUBLISHED' and (f3['state'], f3['pending'], f3['changed'], f3['generation'], f3['failure']) == ('SAVED', False, False, gF + 1, None) and 'EV_NIGHT_LOG' in json.dumps(eF['cards']) and [x['saved_by'] for x in ev(pg, 'save_published')] == ['manual'], (rq, f3))
    EVIDENCE['10_research_only_events_and_save_scheduling']['4_publication_failed'] = {'while_writes_fail': [short(x) for x in F], 'after_storage_works_again': [short(x) for x in H], 'then_manual_request': {'outcome': rq.get('outcome'), 'generation': f3['generation']}}
    cxq.close()

    # ══ formal timed playtest · C11, C11b, C11c (telemetry parts) ══════════════════════════════════════════════
    pg = page(cx, q='?save=1&playtest=1&p=P31&start=d23_brief'); b = boot(pg); begin(pg); pg.wait_for_function("Voyage.state.started === true", timeout=30000); to_bridge(pg); pg.wait_for_function("!Voyage.state.busy && !Voyage.ambient.run", timeout=30000); pg.wait_for_timeout(300)
    pg.click('.hs[data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(300); hf = hide(pg); pg.wait_for_timeout(380); sf = show(pg); pg.wait_for_timeout(200)
    for c_, tk in PLANS['A']: pg.click(f'.cb-crew[data-crew="{c_}"]'); pg.wait_for_timeout(60); pg.click(f'.cb-slot[data-task="{tk}"].can-drop:not(.is-filled) >> nth=0'); pg.wait_for_timeout(60)
    pg.click('[data-act="run"]'); pg.wait_for_timeout(250); pg.click('#cb-confirm [data-go]'); pg.wait_for_timeout(400)
    e = all_ev(pg); ss = e[0]; rt = [x for x in e if x['type'] == 'run_turn'][0]; r = rec(pg); ps = [x for x in e if x['type'] == 'participant_set']; iof = pg.evaluate("({ r: window.__io.r.filter(k => k.startsWith('northlight.save')), w: window.__io.w.filter(k => k.startsWith('northlight.save')), x: window.__io.x.filter(k => k.startsWith('northlight.save')) })")
    ck('C11a a formal timed playtest (the boot record says FORMAL_PLAYTEST; here together with a participant code and a facilitator shortcut): session_start has formal_playtest true and no voyage_id; the session record says formal_playtest true, voyage_id null (none is invented), participant P31',
       b['saving'] == {'enabled': False, 'reason': 'FORMAL_PLAYTEST'} and ss['type'] == 'session_start' and ss['formal_playtest'] is True and 'voyage_id' not in ss and r['formal_playtest'] is True and r['voyage_id'] is None and r['participant_id'] == 'P31' and r['resumed'] is False and len(ps) == 1 and ps[0]['via'] == 'before_start', (brief(ss, 'formal_playtest'), {k: r[k] for k in ('formal_playtest', 'voyage_id', 'participant_id')}))
    ck('C11a … the same research timing is collected there: page_hidden / page_visible, and run_turn with txn d23:plan_commit, spans_resume false and hidden_ms equal to the hidden stretch; and the player\'s slot is untouched: no read, write, probe or removal, the existing save byte-identical',
       [x['type'] for x in e if x['type'] in ('page_hidden', 'page_visible')] == ['page_hidden', 'page_visible'] and rt['txn'] == 'd23:plan_commit' and rt['spans_resume'] is False and abs(rt['hidden_ms'] - (sf - hf)) <= 5 and rt['planning_ms'] > rt['hidden_ms'] and iof == {'r': [], 'w': [], 'x': []} and prod(pg) == K_END, (brief(rt, 'txn', 'planning_ms', 'spans_resume', 'hidden_ms'), sf - hf, iof))
    EVIDENCE['3_formal_timed_playtest_session'] = {'record': {k: r[k] for k in ('session_id', 'participant_id', 'formal_playtest', 'voyage_id', 'resumed', 'started_via')}, 'events': [brief(x, 'formal_playtest', 'participant_id', 'via', 'interval_ms', 'txn', 'planning_ms', 'spans_resume', 'hidden_ms') for x in e if x['type'] in ('session_start', 'participant_set', 'page_hidden', 'page_visible', 'run_turn')]}
    fq = svs(pg); fimm = [fire(pg, w) for w in ('page_hidden', 'page_visible', 'session_checkpoint')]; pg.wait_for_timeout(900); fq2 = svs(pg); iof2 = pg.evaluate("({ r: window.__io.r.filter(k => k.startsWith('northlight.save')), w: window.__io.w.filter(k => k.startsWith('northlight.save')), x: window.__io.x.filter(k => k.startsWith('northlight.save')) })")
    ck('R2e formal timed playtest: page_hidden, page_visible and session_checkpoint leave the coordinator exactly as it was (DISABLED, FORMAL_PLAYTEST, nothing pending, no comparison, no generation), in the task of each event and 900 ms later; over the whole life of the page no save key was read, written or removed and the player\'s existing save is byte-identical',
       fq == fq2 and all(x == fq for x in fimm) and (fq['state'], fq['reason'], fq['pending'], fq['changed'], fq['generation'], fq['manual_waiting']) == ('DISABLED', 'FORMAL_PLAYTEST', False, None, None, False) and iof2 == {'r': [], 'w': [], 'x': []} and prod(pg) == K_END, (fq, iof2))
    FKEY = 'voyage.session.' + sess(pg); stored_now(pg); pg.close()
    pg = page(cx, q='?save=1&p=P31&start=d23_brief'); b = boot(pg); begin(pg); pg.wait_for_function("Voyage.state.started === true", timeout=30000); s1 = ev(pg, 'session_start')[0]
    # in the same session: a plan after which no 14:10 revision is offered
    to_bridge(pg); pg.wait_for_function("!Voyage.state.busy && !Voyage.ambient.run", timeout=30000); pg.wait_for_timeout(300); pg.click('.hs[data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(400)
    for c_, tk in PLANS['TEAM']: pg.click(f'.cb-crew[data-crew="{c_}"]'); pg.wait_for_timeout(60); pg.click(f'.cb-slot[data-task="{tk}"].can-drop:not(.is-filled) >> nth=0'); pg.wait_for_timeout(60)
    pg.click('[data-act="run"]'); pg.wait_for_timeout(250)
    if st(pg)['sheet']: pg.click('#cb-confirm [data-go]')
    report_mid(pg); decide(pg, True); pg.wait_for_timeout(400); e = all_ev(pg); no = [x for x in e if x['type'] == 'revision_not_offered' or (x['type'] == 'decision_context_snapshot' and x.get('outcome') == 'not_offered')]
    ck('B8 a 14:10 revision that is NOT offered fabricates no commitment: revision_not_offered and its context snapshot carry no txn; they name the settlement that decided it (settlement_txn d23:settle:mid); there is no revision_decision and d23:revision:1410 is not in the ledger',
       [x['type'] for x in no] == ['revision_not_offered', 'decision_context_snapshot'] and not any('txn' in x for x in no) and all(x['settlement_txn'] == 'd23:settle:mid' for x in no) and not [x for x in e if x['type'] == 'revision_decision'] and 'd23:revision:1410' not in [x['id'] for x in pg.evaluate("VoyageDays.ledger()")] and not any('hidden_ms' in x or 'spans_resume' in x for x in no), [(x['type'], x.get('txn'), x.get('settlement_txn')) for x in no])
    pg.close()
    ck('C11 a facilitator shortcut with a participant code, formal mode off (and the same tab storage as the formal run before it, whose flag belonged to that tab): formal_playtest false: neither the code nor the shortcut makes a session formal', b['saving']['reason'] == 'FACILITATOR_START' and s1['formal_playtest'] is False, (b['saving'], s1['formal_playtest']))
    pg = page(cx, q=''); settings_open = pg.evaluate("() => { Voyage.settings.testMode = true; return Voyage.settings.testMode; }"); pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); hide(pg); pg.evaluate("document.getElementById('btn-start').click()"); pg.wait_for_function("Voyage.state.started === true", timeout=30000); pg.wait_for_timeout(450); s2 = ev(pg, 'session_start')[0]; tv = show(pg); v = ev(pg, 'page_hidden', 'page_visible'); hide(pg); pg.wait_for_timeout(150); S5 = sess(pg); pg.close()
    ck('D1 a session that starts while the page is already hidden: page_hidden is logged at the start of the session (at_session_start), not carried from before it, and the interval runs from the session\'s own start: page_visible reports its length on the session clock',
       [x['type'] for x in v] == ['page_hidden', 'page_visible'] and v[0].get('at_session_start') is True and v[0]['seq'] > s2['seq'] and v[0]['t'] < 200 and abs(v[1]['interval_ms'] - tv) <= 3 and v[1]['t'] == tv, [(x['type'], x['t'], x.get('interval_ms'), x.get('at_session_start')) for x in v])
    pg = page(cx, q=''); closed = json.loads(final(pg, S5)); ty = [x['type'] for x in closed['events'] if x['type'] in ('page_hidden', 'page_visible')]; pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); pg.click('#btn-start'); pg.wait_for_function("Voyage.state.started === true", timeout=30000); pg.wait_for_timeout(200); v6 = ev(pg, 'page_hidden', 'page_visible'); pg.close()
    ck('D2 a page closed while hidden: its stored session ends with an open page_hidden (no page_visible is invented); the next session starts with no hidden interval of its own: nothing is carried over and the time between the pages is neither hidden nor play time', ty == ['page_hidden', 'page_visible', 'page_hidden'] and v6 == [], (ty, v6))
    ck('C11 legacy test mode on, formal mode off: session_start has test_mode true and formal_playtest false', s2['test_mode'] is True and s2['formal_playtest'] is False and 'voyage_id' not in s2, brief(s2, 'test_mode', 'formal_playtest'))
    pg = page(cx, q='?save=1&p=P31'); b = boot(pg); c = pg.evaluate("[...document.querySelectorAll('.sv-actions button')].map(b => b.dataset.sv)")
    ck('C11b / C11c a participant code left in storage and formal mode off, in a tab opened normally after the formal one: Continue is offered (the code disables nothing) and the page is not formal', b['mode'] == 'resume' and b['saving']['enabled'] and c == ['continue', 'new'], (b['saving'], c))
    # ══ export ═════════════════════════════════════════════════════════════════════════════════════════════════
    cont(pg, 1200); allx = pg.evaluate("VoyageTelemetry.exportAll()"); by = {s_['session_id']: s_ for s_ in allx['sessions']}; leg = by.get('vg-legacy0-0001', {})
    ck('E2 Download all: the older record, the three sessions of the voyage, the formal session and the live one are all in one export, schema_version 2; every new record passes the existing validity check and has formal_playtest, voyage_id and resumed',
       allx['schema_version'] == 2 and {'vg-legacy0-0001', S1, S2, S3, FKEY[len('voyage.session.'):], sess(pg)} <= set(by) and all(pg.evaluate("r => VoyageTelemetry.valid(r)", by[k]) for k in (S1, S2, S3, sess(pg))) and [(by[k]['formal_playtest'], by[k]['voyage_id'] == VID, by[k]['resumed']) for k in (S1, S2, S3)] == [(False, True, False), (False, True, True), (False, True, True)] and by[FKEY[len('voyage.session.'):]]['formal_playtest'] is True, sorted(by))
    ck('E3 the older record is exported as it is and stays as it was stored: byte-identical in storage, and the fields it never had are still missing (unknown), not filled in as false or 0', raw(pg, LEGACY_KEY) == LEGACY and not any(k in leg for k in ('formal_playtest', 'voyage_id', 'resumed')) and 'hidden_ms' not in leg['events'][1] and 'txn' not in leg['events'][1] and leg['events'][1]['planning_ms'] == 800, sorted(leg.keys()))
    ck('E4 the stored records of the three earlier sessions are byte-identical after everything that followed (two more continuations, a failed restore, a formal session, an export)', raw(pg, 'voyage.session.' + S1) == OLD1 and raw(pg, 'voyage.session.' + S2) == OLD2 and raw(pg, 'voyage.session.' + S3) == OLD3, None)
    old_fields = {'schema_version', 'session_id', 'participant_id', 'build', 'started_at', 'saved_at', 'status', 'started_via', 'scene', 'phase', 'last_seq', 'event_count', 'settings', 'summary', 'world_for_analysis', 'events'}
    ck('E5 nothing was renamed or removed: a new record has every field an older one has, plus the three new ones; the existing duration fields are all still on their events', old_fields <= set(by[S3]) and set(by[S3]) - old_fields == {'formal_playtest', 'voyage_id', 'resumed'} and all(k in rc for k in ('decide_ms', 'selections', 'route_id')) and all(k in rt for k in ('planning_ms', 'assignments')), sorted(set(by[S3]) - old_fields))
    try: HEAD_SHA = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=str(HERE.parent), capture_output=True, text=True).stdout.strip() or None; DIRTY = bool(subprocess.run(['git', 'status', '--porcelain'], cwd=str(HERE.parent), capture_output=True, text=True).stdout.strip())
    except Exception: HEAD_SHA, DIRTY = None, None
    EVIDENCE = {'0_about': {'evidence_version': 2, 'generated_by': 'tests/save_load_telemetry.py', 'source_head': HEAD_SHA, 'working_tree_had_uncommitted_changes': DIRTY, 'browser': 'headless Chromium (Playwright)', 'visibility': 'SIMULATED: document.hidden / visibilityState overridden and visibilitychange dispatched; a real browser in the background was not exercised', 'participants': 'none: every code is a test value', 'one_run': 'every number in this file comes from the same run'}, **EVIDENCE}
    (EVID / 'evidence.json').write_text(json.dumps(EVIDENCE, indent=1, ensure_ascii=False), encoding='utf-8')
    br.close()

print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
