"""Save/Load stage 3: the player's slot (docs/save-load-architecture.md, section 11, group C; section 12.3 storage gate).

Everything here goes through the real storage path: pages opened with ?save=1 publish to northlight.save.A / .B /
.head themselves, and a "reload" is a page that was closed and a new page that boots from those keys. The first part
plays one voyage on a browser profile on disk and closes the WHOLE browser three times.

Game-made state only, for everything that is restored. The storage contents after each publication of that voyage are
kept (the bytes the game wrote); later cases put one of those back into a fresh browser context, which is what a page
closed at that moment leaves behind. Hand-made changes are used only to make a record WRONG (damage, a newer version,
an unknown id), and then its checksum is recomputed here in Python, independently of the game's code.

Failure injection: localStorage's own setItem / getItem are made to throw (or drop, or garble) for one key, a counted
number of times. The game's storage adapter is the only code that touches the slot, so this is what a full or broken
storage does to it. Every read, write and removal of a key is also logged, to show what a page did NOT touch.

This is not a player-facing feature: there is no Save or Continue control. VoyageSave.resume(), .request() and
.newGame({ confirm: true }) are the internal operations stage 4's interface will call.

C1–C10, C12, C15–C18 · O: the run-record outbox, every crash window · R: whole-browser restarts · X: isolation, checksum
V: the corrections after the independent source review (head damage, New Game identity, outbox eligibility, uncertain
   head writes, reconciliation, outbox status, publication validation, world-validator parity)
V8: publication runs the complete restore validation (Day State, cards, Campaign State), the validators are pure, the
    candidate is judged and not the boot record, and nothing can install a state
V9: storage qualification (the protected generation is established before any overwrite, before "nothing changed" and
    before an owed record leaves the page); nothing is published while a New Game of the page is unresolved"""
import json, pathlib, shutil, tempfile, hashlib
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
_src = open(HERE / 'save_load_state.py', encoding='utf-8').read()
exec(_src[:_src.index('with sync_playwright() as p:')])            # the play helpers of the stage 2 suite (to_bridge, decide, …) and its checkpoint observer
A, B_, HEAD, KEPT = 'northlight.save.A', 'northlight.save.B', 'northlight.save.head', 'northlight.save.kept'
PROD = [A, B_, HEAD, KEPT]
SAVEQ = '?save=1'
# Installed before every script of the page: counted reads / writes / removals, and faults for chosen keys.
#   __fault.set[key] = { mode: 'throw' | 'drop' | 'garble', n: how many times (-1: always), skip: let this many through first }
#   __fault.get[key] = { n, skip }   (throws)        '*' stands for every key
FAULT = """(() => { const P = Storage.prototype, s0 = P.setItem, g0 = P.getItem, r0 = P.removeItem;
  const F = window.__fault = { set: {}, get: {} }, L = window.__io = { r: [], w: [], x: [] };
  const hit = (tbl, k) => { const f = tbl[k] || tbl['*']; if (!f) return null; if (f.skip > 0) { f.skip--; return null; } if (f.n === 0) return null; if (f.n > 0) f.n--; return f; };
  const mine = t => { try { return t === window.localStorage; } catch (e) { return false; } };
  P.setItem = function (k, v) { if (mine(this)) { L.w.push(k); const f = hit(F.set, k); if (f) { if (f.mode === 'drop') return; if (f.mode === 'garble') return s0.call(this, k, String(v).slice(0, -9)); throw new DOMException('The quota has been exceeded.', 'QuotaExceededError'); } } return s0.call(this, k, v); };
  P.getItem = function (k) { if (mine(this)) { L.r.push(k); if (hit(F.get, k)) throw new DOMException('The operation is insecure.', 'SecurityError'); } return g0.call(this, k); };
  P.removeItem = function (k) { if (mine(this)) L.x.push(k); return r0.call(this, k); };
  window.__raw = k => g0.call(window.localStorage, k); window.__all = () => { const o = {}; for (let i = 0; i < window.localStorage.length; i++) { const k = window.localStorage.key(i); o[k] = g0.call(window.localStorage, k); } return o; };
  window.__snaps = []; window.__pub = [];
  document.addEventListener('DOMContentLoaded', () => { const arm = () => { if (!window.Voyage || !Voyage.onEvent) return setTimeout(arm, 5);
    Voyage.onEvent(e => { if (e.type === 'save_published') window.__snaps.push({ gen: e.generation, cp: e.cursor.checkpoint, kind: e.cursor.kind, scene: e.cursor.scene, keys: Object.fromEntries(['northlight.save.A', 'northlight.save.B', 'northlight.save.head', 'northlight.save.kept'].map(k => [k, window.__raw(k)])) });
      if (e.type === 'save_published' || e.type === 'save_failed') window.__pub.push(JSON.parse(JSON.stringify(e))); }); }; arm(); });
})();"""
def canon(v): return json.dumps(v, sort_keys=True, separators=(',', ':'), ensure_ascii=False)
def checksum(env):
    c = json.loads(json.dumps(env)); c['meta'].pop('checksum', None); return 'sha256:' + hashlib.sha256(canon(c).encode('utf-8')).hexdigest()
def seal(keys, slot, change=None, head=True):
    """A copy of a storage snapshot with `change` applied to the envelope in `slot` and its checksum made right again (and the head's, when the head names that slot)."""
    k = dict(keys); env = json.loads(k[slot])
    if change: change(env)
    env['meta']['checksum'] = checksum(env); k[slot] = json.dumps(env, separators=(',', ':'), ensure_ascii=False)
    h = json.loads(k[HEAD])
    if head and h.get('current') == slot[-1]: h['checksum'] = env['meta']['checksum']; k[HEAD] = json.dumps(h, separators=(',', ':'))
    return k
def context3(br):
    cx = br.new_context(viewport={'width': 1440, 'height': 900}, reduced_motion='reduce'); cx.add_init_script(FAULT); return cx
def page(cx, q=SAVEQ, lang='en', fault=None, wait=450):
    pg = cx.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    if fault: pg.add_init_script('Object.assign(window.__fault, %s);' % json.dumps(fault))        # runs after FAULT (context script), before any script of the page
    pg.add_init_script(SINK); pg.goto(URL + q + '#' + lang); pg.wait_for_timeout(wait); return pg
def put(cx, keys, extra=None):
    """Make the player's slot exactly `keys` (absent keys removed), from a page that does not use the slot itself."""
    pg = cx.new_page(); pg.goto(URL + '#en'); pg.wait_for_timeout(150)
    pg.evaluate("([keys, names, extra]) => { names.forEach(k => { if (keys[k] == null) localStorage.removeItem(k); else localStorage.setItem(k, keys[k]); }); Object.keys(extra || {}).forEach(k => localStorage.setItem(k, extra[k])); }", [keys, PROD, extra or {}]); pg.close()
def stored(pg): return pg.evaluate("window.__all()")
def prod(pg): s = stored(pg); return {k: s.get(k) for k in PROD}
def boot(pg): return pg.evaluate("JSON.parse(JSON.stringify({ mode: VoyageBoot.mode, reason: VoyageBoot.reason, cls: VoyageBoot.class, production: VoyageBoot.production, saving: VoyageBoot.saving, voyage_id: VoyageBoot.voyage_id, generation: VoyageBoot.generation, slot: VoyageBoot.slot, recovered: VoyageBoot.recovered, head_unreadable: VoyageBoot.head_unreadable, exists: VoyageBoot.exists, refusal: VoyageBoot.refusal, fixture: VoyageBoot.fixture, hasSave: !!VoyageBoot.save }))")
def status(pg): return pg.evaluate("VoyageSave.status()")
def begin(pg):
    # [Save/Load stage 4 · U1] A fresh game is started with Meet Your Crew; on a page whose save was refused the start card
    # now offers New Game and Play Without Saving instead, and Play Without Saving is that same fresh, non-saving start.
    pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); pg.click('[data-sv="nosave"]' if pg.query_selector('.start-card [data-sv="nosave"]') else '#btn-start')
def resume3(pg, settle=900):
    """Continue. The promise of a resume at a marker resolves only when the rest of that scene list has run (the stage 2
    driver), which can be the whole day: such a resume is reported here as running once the state is applied and the
    play session has started without a halt."""
    pg.evaluate("() => { window.__r = 'pending'; VoyageSave.resume().then(r => { window.__r = r; }); }"); pg.wait_for_function("window.__r !== 'pending' || Voyage.state.started === true", timeout=60000); pg.wait_for_timeout(settle)
    r = pg.evaluate("window.__r")
    return r if r != 'pending' else pg.evaluate("({ ok: Voyage.state.started === true && !Voyage.halted(), running: true, recovered: !!VoyageBoot.recovered })")
def saved_gen(pg, n, timeout=20000): pg.wait_for_function("n => VoyageSave.status().generation >= n && VoyageSave.status().state === 'SAVED'", arg=n, timeout=timeout); pg.wait_for_timeout(150)
def settle_rest(pg, timeout=20000):
    """Wait until the coordinator has nothing pending (the last change at rest is published, or there was none)."""
    pg.wait_for_function("!Voyage.ambient.run && !Voyage.title.cur && !Voyage.state.busy", timeout=timeout); pg.wait_for_function("!VoyageSave.status().pending", timeout=timeout); pg.wait_for_timeout(200)
def wheelhouse(pg):
    begin(pg); pg.wait_for_function("!!Voyage.ambient.run", timeout=30000); pg.wait_for_timeout(400); pg.click('#ambient .amb-x')
    pg.wait_for_function("!Voyage.state.busy && !Voyage.ambient.run && document.querySelectorAll('#scene-motion [data-id]').length > 0", timeout=20000); settle_rest(pg)
def logbook(pg): pg.click('#scene-motion [data-id="logbook"]'); until(pg, lambda s: s['scene'] == 'd22_logbook' and not s['busy'] and s['hs'] and not s['dlg']); settle_rest(pg)
def events(pg, *types): return pg.evaluate("ts => Voyage.log.events.filter(e => ts.includes(e.type)).map(e => JSON.parse(JSON.stringify(e)))", list(types))
def env_of(keys, slot=None):
    h = json.loads(keys[HEAD]); s = slot or ('northlight.save.' + h['current']); return json.loads(keys[s])
def snap_at(snaps, cp=None, scene=None, kind=None):
    c = [s for s in snaps if (cp is None or s['cp'] == cp) and (scene is None or s['scene'] == scene) and (kind is None or s['kind'] == kind)]
    return c[-1]['keys'] if c else None
RUNS_JS = "Object.keys(window.__all()).filter(k => k.startsWith('voyage.d23.run.')).sort()"
RESEARCH = {'voyage.session.vg-old-session': json.dumps({'session_id': 'vg-old-session', 'events': [{'type': 'x'}]}), 'voyage.d23.run.vg-old-run': json.dumps({'run_id': 'vg-old-run', 'end': {'cargo': 'OLD'}}),
            'voyage.d23.world': json.dumps({'mode': 'fixed', 'seed': '12345', 'hold2': 'LATENT_SLACK'}), 'voyage.participant': 'P-017', 'voyage.proto.settings': json.dumps({'lang': 'en', 'sound': False})}

with sync_playwright() as p:
    # ══ R · one voyage on a profile on disk; the whole browser is closed three times ═══════════════════
    prof = tempfile.mkdtemp(prefix='northlight-s3-'); SNAPS = []; FAILS = []
    def launch(): cx = p.chromium.launch_persistent_context(prof, viewport={'width': 1440, 'height': 900}, reduced_motion='reduce'); cx.add_init_script(FAULT); return cx
    def keep(pg): SNAPS.extend(pg.evaluate("window.__snaps")); FAILS.extend(x for x in pg.evaluate("window.__pub") if x['type'] == 'save_failed')
    cx = launch(); put(cx, {}, RESEARCH)
    pg = page(cx); b0 = boot(pg); s0 = status(pg); io0 = pg.evaluate("window.__io")
    ck('boot on an empty slot: fresh, NO_SAVE, saving enabled; the availability probe used only its own key and no generation, head or kept save was written; no voyage exists before play starts',
       b0['mode'] == 'fresh' and b0['reason'] == 'NO_SAVE' and b0['saving'] == {'enabled': True, 'reason': None} and not b0['exists'] and s0['state'] == 'UNSAVED' and s0['voyage_id'] is None
       and [k for k in io0['w'] if k.startswith('northlight.')] == ['northlight.save.probe'] and [k for k in io0['x'] if k.startswith('northlight.')] == ['northlight.save.probe'] and prod(pg) == {k: None for k in PROD}, (b0, s0, io0['w']))
    begin(pg); pg.wait_for_function("!!Voyage.ambient.run", timeout=30000); pg.wait_for_timeout(400)
    h0 = json.loads(prod(pg)[HEAD]); ss = events(pg, 'session_start')[0]; rq = pg.evaluate("VoyageSave.request('manual')"); st_lines = status(pg)
    ck('New Game from a fresh boot: pressing Start creates the voyage once: a head with a new voyage_id, current null, generation 0; session_start carries that voyage_id; nothing in either slot yet',
       h0['current'] is None and h0['generation'] == 0 and h0['checksum'] is None and h0['save_version'] == 1 and h0['voyage_id'].startswith('nv-') and ss.get('voyage_id') == h0['voyage_id'] and h0['writer'] == st_lines['writer'] and prod(pg)[A] is None and prod(pg)[B_] is None, (h0, ss.get('voyage_id')))
    ck('C12 a save asked for during the opening lines is not taken: DEFERRED with the reason CONVERSATION, nothing written, the request stays pending', rq == {'ok': False, 'state': 'DEFERRED', 'reason': 'CONVERSATION', 'outcome': 'DEFERRED'} and st_lines['state'] == 'DEFERRED' and st_lines['pending'] and prod(pg)[A] is None, (rq, st_lines))
    VID = h0['voyage_id']
    pg.click('#ambient .amb-x'); saved_gen(pg, 1); k1 = prod(pg); e1 = env_of(k1); pub1 = pg.evaluate("window.__pub")
    ck('C12 … and is honoured at the next checkpoint without being asked again: generation 1 is published at rest in the wheelhouse (slot A, head naming it, checksum matching), and save_published is logged once with the voyage, generation and cursor',
       json.loads(k1[HEAD])['current'] == 'A' and json.loads(k1[HEAD])['generation'] == 1 and e1['meta']['generation'] == 1 and e1['cursor']['kind'] == 'rest' and e1['cursor']['scene'] == 'd22_wheelhouse' and json.loads(k1[HEAD])['checksum'] == e1['meta']['checksum'] and k1[B_] is None
       and [x['type'] for x in pub1] == ['save_published'] and pub1[0]['voyage_id'] == VID and pub1[0]['generation'] == 1 and pub1[0]['cursor']['scene'] == 'd22_wheelhouse', (json.loads(k1[HEAD]), pub1))
    ck('the envelope is the approved SaveGame V1 form: format, save_version 1, content (build, campaign schema), meta (voyage, generation, saved_at, saved_by, play session, active_play_ms, language, checksum), cursor with its display fields, authority, and every owner block; the play clock is in meta.active_play_ms and there is NO clock block; the world is the five canonical fields',
       sorted(e1) == sorted(['format', 'save_version', 'content', 'meta', 'cursor', 'authority', 'engine', 'persistent', 'world', 'days', 'cards', 'transactions', 'outbox', 'campaign']) and e1['format'] == 'northlight.save' and e1['save_version'] == 1 and e1['content'] == {'build': pg.evaluate("Voyage.content.meta.build"), 'campaign_schema': 6}
       and sorted(e1['meta']) == sorted(['voyage_id', 'generation', 'saved_at', 'saved_by', 'play_session', 'active_play_ms', 'lang_at_save', 'checksum']) and isinstance(e1['meta']['active_play_ms'], int) and e1['meta']['saved_by'] == 'auto' and e1['meta']['lang_at_save'] == 'en' and e1['meta']['play_session'] == pg.evaluate("Voyage.log.session")
       and 'clock' not in e1 and sorted(e1['world']) == ['hold2', 'roll', 'seed', 'seedFixed', 'source'] and e1['cursor']['day'] == 22 and e1['authority'] == 'DAY23' and e1['campaign'] is None, (sorted(e1), e1['meta'], e1['cursor']))
    ck('checksum: recomputed here in Python (SHA-256 of the canonical JSON without meta.checksum) it equals the one the game stored; the game gives the same canonical text for the same object with its keys in another order, the same checksum every time, and a different one when a single character of a value changes',
       checksum(e1) == e1['meta']['checksum'] and pg.evaluate("raw => { const e = JSON.parse(raw), rev = o => o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.keys(o).reverse().map(k => [k, rev(o[k])])) : Array.isArray(o) ? o.map(rev) : o, r = rev(e), alt = JSON.parse(raw); alt.engine.flags.zz_changed = true; return VoyageSave.canonical(e) === VoyageSave.canonical(r) && JSON.stringify(e) !== JSON.stringify(r) && VoyageSave.checksum(e) === e.meta.checksum && VoyageSave.checksum(r) === e.meta.checksum && VoyageSave.checksum(e) === VoyageSave.checksum(e) && VoyageSave.checksum(alt) !== e.meta.checksum; }", k1[A])
       and pg.evaluate("VoyageSave.sha256('abc')") == hashlib.sha256(b'abc').hexdigest() and pg.evaluate("VoyageSave.sha256('航程 Northlight é 😀')") == hashlib.sha256('航程 Northlight é 😀'.encode()).hexdigest(), e1['meta']['checksum'])
    pg.click('#scene-motion [data-id="logbook"]'); pg.wait_for_timeout(700); rq2 = pg.evaluate("VoyageSave.request('manual')"); g_during = status(pg)['generation']
    until(pg, lambda s: s['scene'] == 'd22_logbook' and not s['busy'] and s['hs'] and not s['dlg']); saved_gen(pg, 2); k2 = prod(pg); S2 = dict(k2)
    ck('C12 a save asked for while a line of dialogue is up is deferred (the scene list is running) and nothing is written until the scene is at rest; then generation 2 goes into the OTHER slot and generation 1 stays where it was, byte for byte',
       rq2['ok'] is False and rq2['state'] == 'DEFERRED' and rq2['reason'] in ('BUSY', 'LIST_RUNNING', 'TITLE') and g_during == 1 and json.loads(k2[HEAD])['current'] == 'B' and json.loads(k2[HEAD])['generation'] == 2 and k2[A] == k1[A] and env_of(k2)['cursor']['scene'] == 'd22_logbook', (rq2, json.loads(k2[HEAD])))
    # the Guided Replay: nothing is published while it is unfinished
    pg.click('#scene-motion [data-id="humidity_strip"]'); pg.wait_for_timeout(700); rq3 = pg.evaluate("VoyageSave.request('manual')")
    until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500); rq4 = pg.evaluate("VoyageSave.request('manual')")
    pg.click('.cb-crew[data-crew="MAREK"]'); pg.click('.cb-slot[data-task="PROTECT_CARGO"][data-slot="1"]'); pg.wait_for_timeout(150); pg.click('[data-act="run"]'); pg.wait_for_timeout(400)
    pg.wait_for_function("!document.getElementById('cb-debrief').hidden", timeout=20000); pg.wait_for_timeout(600); rq5 = pg.evaluate("VoyageSave.request('manual')"); k_replay = prod(pg)
    ck('C12 during the Guided Replay (memory scene, its board, its debrief) every request is deferred and the slot is byte-identical to what it was before the replay began', all(x['ok'] is False and x['state'] == 'DEFERRED' for x in (rq3, rq4, rq5)) and k_replay == k2, (rq3, rq4, rq5))
    pg.click('#cb-debrief [data-db-go]'); pg.wait_for_function("VoyageSave.status().saved && VoyageSave.status().saved.checkpoint === 'p_replay_done'", timeout=30000); k3 = prod(pg)
    ck('the marker p_replay_done is published the moment it is reached (generation 3, marker cursor, the replay settled in its ledger), and the stage 2 checkpoint observer set by this test was called for the same marker: the two coexist',
       env_of(k3)['cursor'] == {'kind': 'marker', 'scene': 'd22_wheelhouse_return', 'list': 'onFirstEnter', 'checkpoint': 'p_replay_done', 'day': 22, 'ship_time': env_of(k3)['cursor']['ship_time'], 'route': None} and env_of(k3)['meta']['generation'] == 3 and 'prologue:plan_commit' in [t['id'] for t in env_of(k3)['transactions']] and pg.evaluate("!!window.__saves.p_replay_done"), env_of(k3)['cursor'])
    until(pg, lambda s: s['scene'] == 'd22_wheelhouse_return' and not s['busy'] and s['hs'] and not s['dlg']); pg.wait_for_function("!document.querySelector('.stamp')", timeout=10000); settle_rest(pg)
    pg.click('#scene-motion [data-id="wheelhouse_door"]'); until(pg, lambda s: pg.evaluate("!!window.__saves.d23_brief_open")); to_bridge(pg); settle_rest(pg)
    take(pg, 'night_log'); settle_rest(pg); g_a = status(pg)['generation']
    journal_read(pg, 'EV_NIGHT_LOG', 'knock', 'watch', 'Ask Sam about the knock.'); settle_rest(pg); g_b = status(pg)['generation']; e_j = env_of(prod(pg))
    ck('at rest the coordinator publishes after a completed action that changed saved state, whoever owns it: taking a card (evidence) and writing a Journal note each advance the generation, and the note is in the published envelope',
       g_b > g_a and e_j['days']['d23']['reads'][-1]['words'] == 'Ask Sam about the knock.' and 'EV_NIGHT_LOG' in e_j['cards']['order'] and e_j['cursor'] == {'kind': 'rest', 'scene': 'd23_bridge', 'day': 23, 'ship_time': e_j['cursor']['ship_time'], 'route': None}, (g_a, g_b))
    pg.wait_for_timeout(1500); g_idle = status(pg)['generation']; pg.evaluate("() => { Voyage.log.log('audio', { test: true }); Voyage.log.log('hud_pop', { test: true }); }"); pg.wait_for_timeout(1500)
    ck('nothing is published when nothing that is saved has changed: idle time, and events that only concern sound or presentation, leave the generation where it is', status(pg)['generation'] == g_idle and g_idle == g_b and status(pg)['state'] == 'SAVED', (g_b, g_idle, status(pg)))
    pg.click('.hs[data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500)
    pg.click('.cb-crew[data-crew="SAM"]'); pg.wait_for_timeout(60); pg.click('.cb-slot[data-task="HOLD2"].can-drop:not(.is-filled) >> nth=0'); pg.wait_for_timeout(120)
    rq6 = pg.evaluate("VoyageSave.request('manual')"); g_board = status(pg)['generation']; pg.click('[data-act="back"]'); to_bridge(pg); settle_rest(pg); e_d = env_of(prod(pg))
    ck('C12 with the planning board open and a crew member placed, a save is deferred; after the board is closed the next save exists and the unconfirmed plan is NOT in it (nobody placed, plan not committed)',
       rq6['ok'] is False and rq6['state'] == 'DEFERRED' and status(pg)['generation'] > g_board and e_d['days']['d23']['assign']['HOLD2'] == [] and e_d['days']['d23']['committed'] is False and e_d['transactions'] == [t for t in e_d['transactions'] if not t['id'].startswith('d23:')], (rq6, e_d['days']['d23']['assign']))
    pg.click('.hs[data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500)
    for c, tk in PLANS['A']: pg.click(f'.cb-crew[data-crew="{c}"]'); pg.wait_for_timeout(60); pg.click(f'.cb-slot[data-task="{tk}"].can-drop:not(.is-filled) >> nth=0'); pg.wait_for_timeout(60)
    pg.click('[data-act="run"]'); pg.wait_for_timeout(250); rq7 = pg.evaluate("VoyageSave.request('manual')") if st(pg)['sheet'] else None
    if st(pg)['sheet']: pg.click('#cb-confirm [data-go]'); pg.wait_for_timeout(300)
    ck('C12 with a confirmation open (run the turn) a save is deferred', rq7 is not None and rq7['ok'] is False and rq7['state'] == 'DEFERRED', rq7)
    report_mid(pg); decide(pg, True); pg.wait_for_function("VoyageSave.status().saved && VoyageSave.status().saved.checkpoint === 'd23_1410_decided'", timeout=30000)
    k_dec = prod(pg); live_dec = snap(pg); sess1 = pg.evaluate("Voyage.log.session"); keep(pg)
    cx.close()                                                                                       # ── browser closed (1) ──
    cx = launch(); pg = page(cx); b = boot(pg); pre = prod(pg)
    ck('R1 (browser restarted) boot finds the published generation of this voyage: resume, production, the slot and generation the head names, the world of the save; nothing in the slot was written by the boot read',
       b['mode'] == 'resume' and b['production'] and not b['fixture'] and b['voyage_id'] == VID and b['generation'] == json.loads(k_dec[HEAD])['generation'] and b['slot'] == json.loads(k_dec[HEAD])['current'] and not b['recovered'] and pre == k_dec
       and pg.evaluate("JSON.stringify(VoyageWorld) === JSON.stringify(Object.assign({}, VoyageBoot.save.world, { hidden: { hold2: VoyageBoot.save.world.hold2 }, key: 'Hold 2 ' + VoyageBoot.save.world.hold2 }))") and pg.evaluate("document.getElementById('btn-start').disabled"), b)
    ck('clock normalization: the restore driver is given clock.active_play_ms equal to the envelope\'s meta.active_play_ms (derived at the storage boundary, on a frozen copy), and the stored envelope still has no clock block',
       pg.evaluate("VoyageBoot.save.clock.active_play_ms === VoyageBoot.save.meta.active_play_ms && Object.isFrozen(VoyageBoot.save) && Object.isFrozen(VoyageBoot.save.days) && VoyageBoot.save.origin === 'production'") and 'clock' not in env_of(pre) and 'origin' not in env_of(pre), env_of(pre)['meta'])
    r = resume3(pg, 1300); a = snap(pg); ev = a['ev']; sr = events(pg, 'session_resume', 'session_start')
    ck('R1 production restore after the 14:10 decision: the decision is not asked again, the line it selects follows, the Day 23 state, cards and ledger are the published ones; the new play session opens with session_start (resumed, voyage_id) and session_resume naming the voyage, the generation and the previous play session',
       r and r['ok'] and a['dlgs'][:1] == ['rev_moved'] and 'revise' not in a['boards'] and J(a['days']['d23']['revisionDecision']) == J(live_dec['days']['d23']['revisionDecision']) and a['ledger'] == live_dec['ledger'] and J(a['cards']) == J(live_dec['cards']) and not (set(ev) & GAMEPLAY)
       and sr[0]['type'] == 'session_start' and sr[0]['resumed'] is True and sr[0]['voyage_id'] == VID and sr[1]['voyage_id'] == VID and sr[1]['generation'] == b['generation'] and sr[1]['previous_session'] == sess1 and sr[1]['origin'] == 'production' and not pg.errs, (r, a['dlgs'], sr, pg.errs))
    ck('R1 the play clock carries on from the published value and the page writes nothing merely by resuming (same generation, slot byte-identical until something changes)', a['vnow'] >= env_of(k_dec)['meta']['active_play_ms'] and status(pg)['generation'] == b['generation'] and prod(pg) == k_dec, (a['vnow'], status(pg)))
    to_route_board(pg); live_end = snap(pg); choose_route(pg, 'SHERRARD_SOUND'); to_end_card(pg); pg.wait_for_timeout(600)
    c = snap(pg); runs = pg.evaluate(RUNS_JS); mine = [k for k in runs if k != 'voyage.d23.run.vg-old-run']; rec = json.loads(stored(pg)[mine[0]]) if mine else {}; sess2 = pg.evaluate("Voyage.log.session"); pubs = pg.evaluate("window.__pub")
    order = pg.evaluate("(() => { const w = window.__io.w, i = w.lastIndexOf('northlight.save.head'), j = w.findIndex(k => k.startsWith('voyage.d23.run.vg-') && k !== 'voyage.d23.run.vg-old-run'); return [i, j]; })()")
    ck('O (resume from an earlier marker, then Day 23 is completed in the new session) the day ends once; its run record is written exactly once, AFTER the generation that owes it was published (the head write comes first), under this play session, carrying the voyage_id; Day 23 is marked saved and nothing is owed; the old run record already in the store is untouched',
       len(mine) == 1 and rec.get('voyage_id') == VID and rec.get('run_id') == sess2 and mine[0] == 'voyage.d23.run.' + sess2 and 0 <= order[0] < order[1], (mine, order))
    last_pub = [x for x in pubs if x['type'] == 'save_published' and x['cursor']['checkpoint'] == 'd23_ended']
    ck('O the publication at d23_ended names the transaction it newly contains (d23:end) and the record it owes; the envelope published there holds the run record in its outbox; the record in the store is that record; slice_end was logged once',
       len(last_pub) == 1 and last_pub[0]['txns'] == ['d23:end'] and last_pub[0]['outbox'] == ['d23:end'] and c['ev'].count('slice_end') == 1 and c['days']['d23']['saved'] is True and c['outbox'] == [] and stored(pg)['voyage.d23.run.vg-old-run'] == RESEARCH['voyage.d23.run.vg-old-run']
       and J(env_of(prod(pg))['outbox'][0]['record']) == J(rec), (last_pub, c['outbox']))
    k_end = prod(pg); keep(pg); body_end = stored(pg)[mine[0]]
    cx.close()                                                                                       # ── browser closed (2) ──
    cx = launch(); pg = page(cx); r = resume3(pg, 1500); to_end_card(pg); a = snap(pg)
    ck('R2 (browser restarted) the Day 23 end card: restored from the published generation with card, recap and Day 24 button; the obligation it carries was already written, so no second record appears (deduplicated by voyage) and the one in the store is byte-identical; no slice_end, no settlement, no handoff',
       r and r['ok'] and a['ended'] and a['d24btn'] and a['recap'] and pg.evaluate(RUNS_JS) == runs and stored(pg)[mine[0]] == body_end and a['outbox'] == [] and a['days']['d23']['saved'] is True and not (set(a['ev']) & GAMEPLAY) and not a['active'] and not pg.errs, (r, pg.evaluate(RUNS_JS), a['ev'], pg.errs))
    dbl = pg.evaluate("(async () => { if (!document.getElementById('cb-recap').hidden) document.querySelector('#cb-recap [data-close]').click(); const b = document.querySelector('#title [data-d24]'); b.click(); b.click(); await new Promise(r => setTimeout(r, 50)); return true; })()")
    pg.wait_for_function("/^d24_/.test(Voyage.state.scene || '')", timeout=60000); pg.wait_for_function("VoyageSave.status().saved && VoyageSave.status().saved.checkpoint === 'd24_inner_open'", timeout=30000); pg.wait_for_timeout(300)
    d = snap(pg); k24 = prod(pg); e24 = env_of(k24); camp = d['campaign']; keep(pg)
    ck('C15 the Day 24 button pressed twice after the resume hands off once; the generation published at the Day 24 marker has authority CAMPAIGN, the Campaign State (schema 5: 4 = Phase 4.2, 5 = shared photography), an empty outbox, and the same voyage; one run record still',
       d['win'].count(['voyage:campaign', 'DAY_HANDOFF']) == 1 and d['ev'].count('scene_enter') == 1 and e24['authority'] == 'CAMPAIGN' and e24['campaign']['version'] == 6 and e24['content']['campaign_schema'] == 6 and e24['outbox'] == [] and e24['meta']['voyage_id'] == VID and pg.evaluate(RUNS_JS) == runs, (d['win'], e24['authority']))
    cx.close()                                                                                       # ── browser closed (3) ──
    cx = launch(); pg = page(cx); r = resume3(pg, 2500); a = snap(pg)
    ck('R3 (browser restarted) the Day 24 opening under the Campaign State: the active state is byte-identical to the one handed off before the browser was closed; one RESTORE announcement, no second handoff, no scene_enter; nothing republished by resuming',
       r['ok'] and a['active'] and a['campaign'] == camp and a['scene'] == 'd24_inner' and a['win'] == [['voyage:campaign', 'RESTORE'], ['voyage:restored', None]] and 'scene_enter' not in a['ev'] and prod(pg) == k24 and not pg.errs, (a['win'], pg.errs))
    research_ok = all(stored(pg).get(k) == v for k, v in RESEARCH.items())
    ck('across the whole voyage the other keys of the browser were never rewritten or removed: the old session log, the old run record, the facilitator world configuration, the participant code and the settings are byte-identical; a participant code did not switch saving off', research_ok and status(pg)['enabled'], [k for k, v in RESEARCH.items() if stored(pg).get(k) != v])
    cx.close(); shutil.rmtree(prof, ignore_errors=True)
    S_DEC = snap_at(SNAPS, cp='d23_1410_decided'); S_REP = snap_at(SNAPS, cp='d23_1400_report'); S_ROUTE = snap_at(SNAPS, cp='d23_route_committed'); S_END = snap_at(SNAPS, cp='d23_ended'); S_D24 = snap_at(SNAPS, cp='d24_inner_open'); S_MER = snap_at(SNAPS, cp='d23_1800_meridian')
    ck('the voyage left a published generation at every marker it passed (kept, as bytes, for the cases below)', all(x is not None for x in (S_REP, S_DEC, S_MER, S_ROUTE, S_END, S_D24)) and [s['gen'] for s in SNAPS] == sorted(set(s['gen'] for s in SNAPS)), [(s['gen'], s['cp'] or s['scene']) for s in SNAPS])

    ck('in that whole voyage (prologue, Day 23, Day 24, three restarts) no publication failed: the read-only restore validation asked before every write objected to nothing the game itself produced', FAILS == [], FAILS)
    br = p.chromium.launch()
    touched_any = lambda pg: [k for k in pg.evaluate("window.__io.r.concat(window.__io.w, window.__io.x)") if k.startswith('northlight.save')]
    def fresh_from(keys, extra=None): cx = context3(br); put(cx, keys, extra); return cx
    other = lambda s: B_ if s == A else A
    cur_slot = lambda keys: 'northlight.save.' + json.loads(keys[HEAD])['current']
    def boot_only(keys, **kw):
        cx = fresh_from(keys); pg = page(cx, **kw); b = boot(pg); s = status(pg); after = prod(pg); errs = pg.errs
        return cx, pg, b, s, after, errs
    def playable(pg):
        """A fresh game can be played on this page: Start works and the opening scene is reached."""
        begin(pg); pg.wait_for_function("Voyage.state.started === true && !!Voyage.ambient.run", timeout=30000); return pg.evaluate("Voyage.state.scene")
    # ══ C1 · the current generation is damaged; the earlier one of the same voyage stands in ═══════════
    cur = cur_slot(S2); raw = S2[cur]
    DAMAGE = {'not JSON': 'xx{' + raw[5:], 'truncated': raw[:len(raw) // 2], 'checksum broken (one character of a value changed)': raw.replace('"d22_logbook"', '"d22_logbooK"', 1), 'key missing': None, 'an empty object': '{}'}
    for name, bad in DAMAGE.items():
        keys = dict(S2); keys[cur] = bad
        cx, pg, b, s, after, errs = boot_only(keys)
        r = resume3(pg); a = snap(pg); sr = events(pg, 'session_resume')
        ck(f'C1 [{name}] boot falls back to the earlier generation of the same voyage (generation 1, the other slot, marked recovered), and that one resumes in the wheelhouse; the damaged slot and the head are left exactly as they were found; session_resume says it was a recovery',
           b['mode'] == 'resume' and b['generation'] == 1 and 'northlight.save.' + b['slot'] == other(cur) and b['recovered'] is True and b['voyage_id'] == VID and after == keys and r and r['ok'] and r['recovered'] is True and a['scene'] == 'd22_wheelhouse' and sr and sr[0]['recovered'] is True and sr[0]['generation'] == 1 and prod(pg) == keys and not errs and not pg.errs, (b, r, errs))
        if name == 'not JSON':
            # recovery, then another publication: it must go into the DAMAGED slot, not over the only good generation
            logbook(pg); pg.wait_for_function("VoyageSave.status().state === 'SAVED' && VoyageSave.status().generation === 3", timeout=20000); k = prod(pg); h = json.loads(k[HEAD])
            ck('C1 recovery followed by a publication: the new generation is numbered above the damaged one (3) and written into the damaged slot; the generation that was recovered from is byte-identical and is now the earlier copy; the head names the new one. The write target comes from what was actually loaded, not from the damaged head pointer',
               h['generation'] == 3 and 'northlight.save.' + h['current'] == cur and k[other(cur)] == S2[other(cur)] and env_of(k)['meta']['generation'] == 3 and env_of(k)['meta']['voyage_id'] == VID and checksum(env_of(k)) == h['checksum'], (h, cur))
            pg.close(); pg = page(cx); b2 = boot(pg); r2 = resume3(pg); a2 = snap(pg)
            ck('C1 … and that new generation is what the next boot resumes (not recovered, logbook)', b2['mode'] == 'resume' and b2['generation'] == 3 and not b2['recovered'] and r2['ok'] and a2['scene'] == 'd22_logbook' and not pg.errs, (b2, r2))
        cx.close()
    # ══ C2 · both slots damaged ═══════════════════════════════════════════════════════════════════════
    keys = dict(S2); keys[A] = keys[A][:300]; keys[B_] = 'not a save'
    cx, pg, b, s, after, errs = boot_only(keys); sc = playable(pg); pg.wait_for_timeout(600); pg.click('#ambient .amb-x'); pg.wait_for_function("!Voyage.ambient.run", timeout=20000); pg.wait_for_timeout(1500)
    ck('C2 both generations damaged: boot is fresh with class DAMAGE (nothing usable), nothing of the save is applied, there is no page error; a fresh game is playable on that page, but saving is off for it (a save is there and was refused: it is not replaced without a confirmed New Game), and the slot stays byte-identical through play',
       b['mode'] == 'fresh' and b['cls'] == 'DAMAGE' and b['reason'] == 'NO_USABLE_GENERATION' and b['exists'] and not b['hasSave'] and s['state'] == 'DISABLED' and s['reason'] == 'EXISTING_SAVE_UNUSABLE' and sc == 'd22_wheelhouse' and prod(pg) == keys and status(pg)['state'] == 'DISABLED' and 'voyage_id' not in events(pg, 'session_start')[0] and not errs and not pg.errs, (b, s, errs))
    ng = pg.evaluate("VoyageSave.newGame({ confirm: true, reload: false })"); k = prod(pg)
    ck('C2 New Game is available there: confirmed, it replaces the head by a new voyage with no generation; the damaged data in the slots is not deleted and is not kept as a "kept save" (it is not a usable record)', ng['ok'] and ng['voyage_id'] != VID and json.loads(k[HEAD]) == dict(json.loads(k[HEAD]), voyage_id=ng['voyage_id'], current=None, generation=0, checksum=None) and k[A] == keys[A] and k[B_] == keys[B_] and k[KEPT] is None and ng['kept'] is False, ng); cx.close()
    # ══ C3 / C8 · interrupted and failed publications ════════════════════════════════════════════════
    # C8: the slot write itself fails (quota)
    cx = fresh_from({}, RESEARCH); pg = page(cx); wheelhouse(pg); saved_gen(pg, 1); k_1 = prod(pg); rest0 = stored(pg)
    pg.evaluate("() => { window.__fault.set['northlight.save.A'] = { mode: 'throw', n: -1 }; window.__fault.set['northlight.save.B'] = { mode: 'throw', n: -1 }; }")
    logbook(pg); pg.wait_for_timeout(1200); s = status(pg); fails = [x for x in pg.evaluate("window.__pub") if x['type'] == 'save_failed']; sc = st(pg)
    ck('C8 setItem throws for the slot (quota): play continues (the logbook scene is at rest and usable); the previous generation and its head are byte-identical; the status is FAILED with the reason; save_failed is logged ONCE; nothing was removed from storage to make room and the session log, run record, world configuration, participant code and settings are byte-identical',
       sc['scene'] == 'd22_logbook' and not sc['busy'] and prod(pg) == k_1 and s['state'] == 'FAILED' and s['reason'] == 'SLOT_WRITE_EXCEPTION' and s['generation'] == 1 and len(fails) == 1 and fails[0]['reason'] == 'SLOT_WRITE_EXCEPTION' and fails[0]['voyage_id'] == json.loads(k_1[HEAD])['voyage_id']
       and [k for k in pg.evaluate("window.__io.x") if k != 'northlight.save.probe'] == [] and all(stored(pg).get(k) == v for k, v in RESEARCH.items()) and not pg.errs, (s, fails, pg.evaluate("window.__io.x")))
    pg.evaluate("() => { VoyageSave.request('manual'); VoyageSave.request('manual'); }"); pg.wait_for_timeout(300)
    ck('C8 repeated attempts while the fault lasts stay FAILED, write nothing and do not log the same failure again', status(pg)['state'] == 'FAILED' and prod(pg) == k_1 and len([x for x in pg.evaluate("window.__pub") if x['type'] == 'save_failed']) == 1, status(pg))
    pg.evaluate("() => { window.__fault.set = {}; }"); rq = pg.evaluate("VoyageSave.request('manual')"); k_2 = prod(pg)
    ck('C8 when storage works again the next request at a checkpoint publishes (generation 2, saved_by manual), and the earlier generation is kept as the other copy', rq['ok'] and rq['generation'] == 2 and env_of(k_2)['meta']['saved_by'] == 'manual' and env_of(k_2)['cursor']['scene'] == 'd22_logbook' and k_2[A] == k_1[A] and status(pg)['state'] == 'SAVED', rq); cx.close()
    # C3: the slot is written, the head is not
    cx = fresh_from({}); pg = page(cx); wheelhouse(pg); saved_gen(pg, 1); k_1 = prod(pg)
    pg.evaluate("() => { window.__fault.set['northlight.save.head'] = { mode: 'throw', n: -1 }; }"); logbook(pg); pg.wait_for_timeout(1200); k_i = prod(pg); s = status(pg)
    ck('C3 slot written, head write fails: the head still names generation 1; the other slot holds a complete, intact generation 2 that was never published; the status is FAILED (not saved) and no save_published was logged for it',
       k_i[HEAD] == k_1[HEAD] and k_i[A] == k_1[A] and k_i[B_] is not None and json.loads(k_i[B_])['meta']['generation'] == 2 and checksum(json.loads(k_i[B_])) == json.loads(k_i[B_])['meta']['checksum'] and s['state'] == 'FAILED' and s['reason'] == 'HEAD_WRITE_EXCEPTION' and s['generation'] == 1
       and [x['generation'] for x in pg.evaluate("window.__pub") if x['type'] == 'save_published'] == [1], (s, json.loads(k_i[HEAD])))
    pg.close(); pg = page(cx); b = boot(pg); r = resume3(pg); a = snap(pg)
    ck('C3 after a reload generation 1 loads (the wheelhouse); the unpublished, higher generation 2 is NOT promoted although it is intact and newer', b['mode'] == 'resume' and b['generation'] == 1 and b['slot'] == 'A' and not b['recovered'] and r['ok'] and a['scene'] == 'd22_wheelhouse' and prod(pg) == k_i, (b, r))
    logbook(pg); saved_gen(pg, 2); k_n = prod(pg)
    ck('C3 the next save overwrites the orphan: a new generation 2 in that slot, published by the head, with this session\'s identity; generation 1 untouched', json.loads(k_n[HEAD])['generation'] == 2 and json.loads(k_n[HEAD])['current'] == 'B' and k_n[B_] != k_i[B_] and k_n[A] == k_1[A] and env_of(k_n)['meta']['play_session'] == pg.evaluate("Voyage.log.session"), json.loads(k_n[HEAD])); cx.close()
    # the slot is written but does not read back as written; the head write is not confirmed
    for label, fault, want in (('the slot reads back garbled', "window.__fault.set['northlight.save.B'] = { mode: 'garble', n: 1 }", 'SLOT_READBACK_MISMATCH'), ('the slot write is silently dropped', "window.__fault.set['northlight.save.B'] = { mode: 'drop', n: 1 }", 'SLOT_READBACK_MISMATCH'),
                               ('the head write is silently dropped', "window.__fault.set['northlight.save.head'] = { mode: 'drop', n: 1 }", 'HEAD_READBACK_MISMATCH')):
        cx = fresh_from({}); pg = page(cx); wheelhouse(pg); saved_gen(pg, 1); k_1 = prod(pg); pg.evaluate("() => { %s; }" % fault); logbook(pg); pg.wait_for_timeout(1200); s = status(pg); k = prod(pg)
        ck(f'publication fault [{label}]: detected by the read-back, reported as {want}, generation 1 and its head stand, nothing is reported as saved', s['state'] == 'FAILED' and s['reason'] == want and s['generation'] == 1 and k[HEAD] == k_1[HEAD] and k[A] == k_1[A], (s,))
        rq = pg.evaluate("VoyageSave.request('manual')")
        ck(f'publication fault [{label}]: the next attempt publishes generation 2 over whatever was left in that slot', rq['ok'] and rq['generation'] == 2 and json.loads(prod(pg)[HEAD])['generation'] == 2 and prod(pg)[A] == k_1[A], rq); cx.close()
    cx = fresh_from({}); pg = page(cx); wheelhouse(pg); saved_gen(pg, 1); k_1 = prod(pg)
    pg.evaluate("() => { window.__fault.get['northlight.save.head'] = { n: 1, skip: 1 }; }"); logbook(pg); pg.wait_for_timeout(1200); s = status(pg); k_u = prod(pg)
    ck('head written but its confirmation cannot be read: the outcome is treated as UNCERTAIN (status FAILED, PUBLICATION_UNCERTAIN), not as a success and not as a failure to be retried blindly; no save_published is logged',
       s['state'] == 'FAILED' and s['reason'] == 'PUBLICATION_UNCERTAIN' and s['generation'] == 1 and [x['generation'] for x in pg.evaluate("window.__pub") if x['type'] == 'save_published'] == [1] and json.loads(k_u[HEAD])['generation'] == 2, s)
    pg.evaluate("() => { Voyage.state.flags.test_changed_after = true; }"); rq = pg.evaluate("VoyageSave.request('manual')"); k_r = prod(pg); pubs = [x for x in pg.evaluate("window.__pub") if x['type'] == 'save_published']
    ck('… before the next publication it is reconciled from storage: the head is this page\'s generation 2 and its slot verifies, so generation 2 is adopted as published (logged now); the new state then goes out as generation 3 into the OTHER slot, and generation 2 is not overwritten',
       rq['ok'] and rq['generation'] == 3 and [x['generation'] for x in pubs] == [1, 2, 3] and json.loads(k_r[HEAD])['generation'] == 3 and json.loads(k_r[HEAD])['current'] == 'A' and k_r[B_] == k_u[B_] and json.loads(k_r[B_])['meta']['generation'] == 2, (rq, [x['generation'] for x in pubs])); cx.close()
    # ══ C4 / C5 / C15 · New Game ═════════════════════════════════════════════════════════════════════
    cx = fresh_from(S2, RESEARCH); pg = page(cx); before = stored(pg)
    n0 = [pg.evaluate("VoyageSave.newGame()"), pg.evaluate("VoyageSave.newGame({})"), pg.evaluate("VoyageSave.newGame({ confirm: false })"), pg.evaluate("VoyageSave.newGame({ confirm: 'yes' })")]
    ck('C5 New Game without the confirmation (no argument, an empty object, confirm false, confirm that is not exactly true) is refused as NOT_CONFIRMED and changes nothing: every key of the browser is byte-identical, and the page can still resume the voyage', all(x == {'ok': False, 'reason': 'NOT_CONFIRMED'} for x in n0) and stored(pg) == before and boot(pg)['mode'] == 'resume', n0)
    n1 = pg.evaluate("VoyageSave.newGame({ confirm: true, reload: false })"); n2 = pg.evaluate("VoyageSave.newGame({ confirm: true, reload: false })"); k = prod(pg); h = json.loads(k[HEAD]); s = status(pg)
    ck('C5 / C15 confirmed: one new voyage: a new voyage_id, current null, generation 0; a healthy save that is replaced is not kept; asked a second time on the same page it is refused (ALREADY_USED) and the head is not replaced again; this page, built around the old world, stops saving',
       n1['ok'] and n1['voyage_id'] != VID and n1['kept'] is False and h['voyage_id'] == n1['voyage_id'] and h['current'] is None and h['generation'] == 0 and n2 == {'ok': False, 'reason': 'ALREADY_USED'} and k[KEPT] is None and k[A] == S2[A] and k[B_] == S2[B_] and s['state'] == 'STALE' and s['stale'], (n1, n2, h))
    NEWV = n1['voyage_id']; rr = resume3(pg, 300)
    pg.close(); pg = page(cx); b = boot(pg); pg.close(); pg = page(cx); b2 = boot(pg)
    ck('C4 (no save yet) after the confirmed New Game the old voyage is in both slots, intact, and is never loaded: boot is fresh (NEW_VOYAGE) for the new voyage, twice in a row; Start is enabled; nothing was resumed', b['mode'] == 'fresh' and b['reason'] == 'NEW_VOYAGE' and b['voyage_id'] == NEWV and not b['hasSave'] and b2 == b and not pg.evaluate("document.getElementById('btn-start').disabled") and prod(pg)[A] == S2[A], b)
    wheelhouse(pg); saved_gen(pg, 1); k_n1 = prod(pg); ss = events(pg, 'session_start')[0]
    ck('C4 (first save written) the new voyage publishes its own generation 1 over one of the old slots; the session and the envelope carry the new voyage_id', json.loads(k_n1[HEAD])['voyage_id'] == NEWV and env_of(k_n1)['meta']['voyage_id'] == NEWV and env_of(k_n1)['meta']['generation'] == 1 and ss['voyage_id'] == NEWV and json.loads(k_n1[other(cur_slot(k_n1))])['meta']['voyage_id'] == VID, json.loads(k_n1[HEAD]))
    pg.close(); pg = page(cx); b = boot(pg); r = resume3(pg); a = snap(pg)
    ck('C4 … and a reload resumes the NEW voyage\'s generation 1 only', b['mode'] == 'resume' and b['voyage_id'] == NEWV and b['generation'] == 1 and r['ok'] and a['scene'] == 'd22_wheelhouse', b); pg.close()
    keys = dict(k_n1); keys[cur_slot(k_n1)] = keys[cur_slot(k_n1)][:400]; put(cx, keys); pg = page(cx); b = boot(pg)
    ck('C4 (first save damaged) the other slot holds an intact, HIGHER-numbered generation of the OLD voyage: it is foreign and is not used in any role; boot is fresh with class DAMAGE; the page does not resume', b['mode'] == 'fresh' and b['cls'] == 'DAMAGE' and not b['hasSave'] and b['voyage_id'] == NEWV and json.loads(keys[other(cur_slot(k_n1))])['meta']['voyage_id'] == VID and json.loads(keys[other(cur_slot(k_n1))])['meta']['generation'] == 2 and prod(pg) == keys, b); cx.close()
    # a head that points at a slot of another voyage
    keys = dict(S2); hh = json.loads(keys[HEAD]); hh['voyage_id'] = 'nv-0000000000000000'; keys[HEAD] = json.dumps(hh); cx, pg, b, s, after, errs = boot_only(keys)
    ck('FOREIGN: the slot the head names is intact but belongs to another voyage than the head: it is not loaded and nothing else is tried', b['mode'] == 'fresh' and b['cls'] == 'FOREIGN' and b['reason'] == 'FOREIGN_GENERATION' and not b['hasSave'] and after == keys and not errs, b); cx.close()
    # ══ unreadable head ═════════════════════════════════════════════════════════════════════════════
    # (the three cases that expected the higher intact generation to be RECOVERED when the head is missing or unreadable were
    #  removed with that behaviour [stage 3 review, fix 1]; the contract that replaces it is checked in V1 below)
    keys = dict(S2); keys[HEAD] = 'garbage'; keys[A] = seal(S2, A, lambda e: e['meta'].__setitem__('voyage_id', 'nv-1111111111111111'), head=False)[A]; cx, pg, b, s, after, errs = boot_only(keys)
    ck('unreadable head, the two slots belong to DIFFERENT voyages: refused (class DAMAGE, HEAD_UNREADABLE), nothing loaded, nothing rewritten', b['mode'] == 'fresh' and b['cls'] == 'DAMAGE' and b['reason'] == 'HEAD_UNREADABLE' and after == keys and not errs, b); cx.close()
    keys = dict(S2); keys[HEAD] = 'garbage'; keys[A] = None; cx, pg, b, s, after, errs = boot_only(keys)
    ck('unreadable head and only one slot present: refused; one slot alone is not evidence of which voyage is current', b['mode'] == 'fresh' and b['cls'] == 'DAMAGE' and b['reason'] == 'HEAD_UNREADABLE' and after == keys, b); cx.close()
    # ══ C6 · a newer version than this build reads ═══════════════════════════════════════════════════
    def v2(e): e['save_version'] = 2
    keys = seal(S2, cur_slot(S2), v2); cx, pg, b, s, after, errs = boot_only(keys)
    ck('C6 save_version 2 in the current generation (intact, its checksum right): refused as INCOMPATIBLE; there is NO fallback to the other slot although it holds an intact generation 1 of the same voyage; the save is byte-identical; saving is off on that page', b['mode'] == 'fresh' and b['cls'] == 'INCOMPATIBLE' and b['reason'] == 'SAVE_VERSION_NEWER' and not b['hasSave'] and after == keys and s['state'] == 'DISABLED' and not errs, b)
    ng = pg.evaluate("VoyageSave.newGame({ confirm: true, reload: false })"); k = prod(pg); kept = json.loads(k[KEPT]) if k[KEPT] else {}
    ck('C6 / 7.5 a confirmed New Game over a refused incompatible save first sets it aside: northlight.save.kept holds the refused generation byte for byte, its head, the class and reason, and the date; then the head is replaced', ng['ok'] and ng['kept'] is True and kept.get('save') == keys[cur_slot(S2)] and kept.get('head') == keys[HEAD] and kept.get('class') == 'INCOMPATIBLE' and kept.get('voyage_id') == VID and 'kept_at' in kept and json.loads(k[HEAD])['voyage_id'] == ng['voyage_id'], (ng, {x: kept.get(x) for x in ('class', 'reason', 'voyage_id')})); cx.close()
    keys = dict(S2); hh = json.loads(keys[HEAD]); hh['save_version'] = 3; keys[HEAD] = json.dumps(hh); cx, pg, b, s, after, errs = boot_only(keys)
    ck('C6 a head that says save_version 3: refused as INCOMPATIBLE before any slot is judged; no fallback; byte-identical', b['mode'] == 'fresh' and b['cls'] == 'INCOMPATIBLE' and after == keys and not errs, b)
    pg.evaluate("() => { window.__fault.set['northlight.save.kept'] = { mode: 'throw', n: -1 }; }"); ng = pg.evaluate("VoyageSave.newGame({ confirm: true, reload: false })")
    ck('7.5 if the kept copy cannot be written, the old save is NOT given up: New Game answers KEPT_WRITE_FAILED and the head and both slots are byte-identical', ng['ok'] is False and ng['reason'] == 'KEPT_WRITE_FAILED' and prod(pg) == keys, ng); cx.close()
    def camp99(e): e['campaign']['version'] = 99
    keys = seal(S_D24, cur_slot(S_D24), camp99); cx = fresh_from(keys); pg = page(cx); b = boot(pg)
    with pg.expect_navigation(timeout=30000): r = pg.evaluate("VoyageSave.resume()")
    pg.wait_for_timeout(500); b2 = boot(pg); a = snap(pg); s = status(pg)
    ck('C6 a Campaign State version newer than this build (99): the boot read cannot know (the Campaign module is not loaded yet) and offers it; the full validation refuses it before anything is applied; the page reloads once into a fresh boot that says RESUME_REFUSED, class INCOMPATIBLE; nothing was applied, no other generation was tried, the save is byte-identical, saving is off',
       b['mode'] == 'resume' and r['ok'] is False and r['class'] == 'INCOMPATIBLE' and r['reloading'] and b2['mode'] == 'fresh' and b2['reason'] == 'RESUME_REFUSED' and b2['cls'] == 'INCOMPATIBLE' and b2['refusal']['voyage_id'] == VID and not a['started'] and a['ev'] == [] and not a['active'] and prod(pg) == keys and s['state'] == 'DISABLED' and not pg.errs, (r, b2))
    pg.reload(); pg.wait_for_timeout(500); b3 = boot(pg)
    ck('no reload loop: the fresh page stays put (nothing resumes by itself); a further manual reload simply offers the unchanged save again', b3['mode'] == 'resume' and prod(pg) == keys and pg.evaluate("Voyage.state.started") is False, b3); cx.close()
    # ══ C7 · ids the content does not have ═══════════════════════════════════════════════════════════
    def unknown_crew(e): e['days']['d23']['assign']['HOLD2'].append('NOBODY')
    def unknown_ev(e): e['days']['d23']['evidence'].append({'id': 'EV_NOPE', 'type': 'EVIDENCE', 't': 1, 'phase': 'turn', 'place': '', 'origin': 'x'})
    C7 = {'cursor scene': lambda e: e['cursor'].__setitem__('scene', 'd23_nowhere'), 'checkpoint id': lambda e: e['cursor'].__setitem__('checkpoint', 'd23_not_a_marker'), 'evidence id': unknown_ev, 'crew id': unknown_crew}
    for name, ch in C7.items():
        keys = seal(S_DEC, cur_slot(S_DEC), ch); cx = fresh_from(keys); pg = page(cx); b = boot(pg)
        with pg.expect_navigation(timeout=30000): r = pg.evaluate("VoyageSave.resume()")
        pg.wait_for_timeout(500); b2 = boot(pg); a = snap(pg)
        ck(f'C7 [{name} replaced by an unknown id] the checksum is right, so the boot read offers it; Continue is refused at validation with nothing applied (no session, no event, no card, no ledger entry); NO other scene is shown or entered: the page reloads to the start card; the save is kept, byte-identical',
           b['mode'] == 'resume' and r['ok'] is False and r['reason'] == 'INVALID_RECORD' and b2['mode'] == 'fresh' and b2['reason'] == 'RESUME_REFUSED' and not a['started'] and a['ev'] == [] and a['ledger'] == [] and a['cards']['order'] == [] and a['scene'] != 'd23_1400' and pg.evaluate("!document.getElementById('start').hidden") and prod(pg) == keys and not pg.errs, (r, b2, a['scene']))
        if name == 'crew id':
            ng = pg.evaluate("VoyageSave.newGame({ confirm: true, reload: false })"); k = prod(pg); kept = json.loads(k[KEPT]) if k[KEPT] else {}
            ck('C7 after a confirmed New Game the refused save is in northlight.save.kept, byte for byte, with its class and reason', ng['ok'] and ng['kept'] and kept.get('save') == keys[cur_slot(S_DEC)] and kept.get('class') in ('INCOMPATIBLE', 'INVALID') and kept.get('reason') == 'INVALID_RECORD', (ng, kept.get('class')))
        cx.close()
    # ══ C16 · every invalid world ════════════════════════════════════════════════════════════════════
    def w(f): return lambda e: f(e['world'])
    WORLDS = {'missing': lambda e: e.pop('world'), 'hold2 X': w(lambda x: x.__setitem__('hold2', 'X')), 'seed -1': w(lambda x: x.__setitem__('seed', -1)), 'seed "abc"': w(lambda x: x.__setitem__('seed', 'abc')), 'roll 2': w(lambda x: x.__setitem__('roll', 2)),
              'roll 0.12345': w(lambda x: x.__setitem__('roll', 0.12345)), 'source x': w(lambda x: x.__setitem__('source', 'x')), 'a field missing': w(lambda x: x.pop('seedFixed')), 'an extra hidden': w(lambda x: x.__setitem__('hidden', {'hold2': x['hold2']})),
              'an extra key (the seven-field object)': w(lambda x: x.update({'hidden': {'hold2': x['hold2']}, 'key': 'Hold 2 ' + x['hold2']})), 'an array': lambda e: e.__setitem__('world', [1, 2, 3]), 'seedFixed "yes"': w(lambda x: x.__setitem__('seedFixed', 'yes')), 'null': lambda e: e.__setitem__('world', None)}
    bad = {}
    for name, ch in WORLDS.items():
        keys = seal(S_DEC, cur_slot(S_DEC), ch); cx, pg, b, s, after, errs = boot_only(keys)
        okb = b['mode'] == 'fresh' and b['reason'] == 'WORLD_INVALID' and b['cls'] == 'INVALID' and not b['hasSave'] and after == keys and s['state'] == 'DISABLED' and not errs and pg.evaluate("!document.getElementById('start').hidden && !document.getElementById('btn-start').disabled")
        if name in ('missing', 'roll 2'): sc = playable(pg); okb = okb and sc == 'd22_wheelhouse' and prod(pg) == keys and not pg.errs
        if not okb: bad[name] = (b, errs, pg.errs)
        cx.close()
    ck(f'C16 {len(WORLDS)} invalid world blocks in an otherwise intact, correctly checksummed current generation: each loads with no page error, the start card showing, mode fresh with reason WORLD_INVALID; there is no fallback to the other (valid) generation; the save is byte-identical; a fresh game is playable on that page', not bad, bad)
    def with_clock(e): e['clock'] = {'active_play_ms': 5}
    keys = seal(S_DEC, cur_slot(S_DEC), with_clock); cx, pg, b, s, after, errs = boot_only(keys)
    ck('an envelope that carries a second clock value (a `clock` block beside meta.active_play_ms) is refused as INVALID: there is one play clock, in one place', b['mode'] == 'fresh' and b['cls'] == 'INVALID' and b['reason'] == 'ENVELOPE_CLOCK_BLOCK' and after == keys, b); cx.close()
    # ══ C9 / C17 · storage that cannot be used at boot ═══════════════════════════════════════════════
    for label, fault, want in (('every write throws', {'set': {'*': {'mode': 'throw', 'n': -1}}}, 'STORAGE_UNAVAILABLE'), ('writes are silently dropped', {'set': {'northlight.save.probe': {'mode': 'drop', 'n': -1}}}, 'STORAGE_UNAVAILABLE')):
        cx = fresh_from(S2); pg = page(cx, fault=fault); b = boot(pg); s = status(pg); io = pg.evaluate("window.__io"); sc = playable(pg); pg.wait_for_timeout(500)
        ck(f'C9 storage unavailable at boot [{label}]: no page error; boot is fresh with reason {want}; the existing generations and head were not even read; the game is playable; saving is DISABLED with that reason and a confirmed New Game is refused',
           b['mode'] == 'fresh' and b['reason'] == want and b['saving'] == {'enabled': False, 'reason': want} and s['state'] == 'DISABLED' and s['reason'] == want and [k for k in io['r'] if k in PROD] == [] and sc == 'd22_wheelhouse' and pg.evaluate("VoyageSave.newGame({ confirm: true })")['ok'] is False and not pg.errs, (b, s, pg.errs)); cx.close()
    for label, fault, want in (('reading the head throws', {'get': {HEAD: {'n': -1}}}, 'BOOT_ERROR'), ('reading a slot throws', {'get': {cur_slot(S2): {'n': -1}}}, 'BOOT_ERROR'), ('every read throws: the probe cannot read its own value back', {'get': {'*': {'n': -1}}}, 'STORAGE_UNAVAILABLE')):
        cx = fresh_from(S2); pg = page(cx, fault=fault); b = boot(pg); s = status(pg); sc = playable(pg); pg.wait_for_timeout(500)
        ck(f'C17 the storage getter raises during the boot read [{label}]: no page error; mode fresh, reason {want}; nothing resumed; the game is playable; saving is off for the page and nothing was written to the slot',
           b['mode'] == 'fresh' and b['reason'] == want and not b['hasSave'] and s['state'] == 'DISABLED' and sc == 'd22_wheelhouse' and [k for k in pg.evaluate("window.__io.w") if k in PROD] == [] and not pg.errs, (b, s, pg.errs)); cx.close()
    cx = fresh_from({}); pg = page(cx, fault={'get': {HEAD: {'n': -1, 'skip': 1}}}); b = boot(pg); wheelhouse(pg); pg.wait_for_timeout(800); s = status(pg); vid = events(pg, 'session_start')[0].get('voyage_id')
    ck('storage getter raising DURING PLAY (from Start on the head cannot be read): play continues; the voyage has its identity but neither the head nor a slot is written while it is not known what the head holds; the status is FAILED with the reason, and save_failed is logged', b['mode'] == 'fresh' and s['state'] == 'FAILED' and s['reason'] == 'HEAD_READ_READ_EXCEPTION' and s['voyage_id'] == vid and vid and prod(pg) == {k: None for k in PROD} and len(events(pg, 'save_failed')) == 1 and [k for k in pg.evaluate("window.__io.w") if k in (A, B_)] == [] and st(pg)['scene'] == 'd22_wheelhouse' and not pg.errs, (b, s)); cx.close()
    # ══ C10 · two pages on one voyage ════════════════════════════════════════════════════════════════
    cx = fresh_from(S2); p1 = page(cx); p2 = page(cx); r1 = resume3(p1); r2 = resume3(p2)
    p1.evaluate("() => { Voyage.state.flags.page_one = true; }"); q1 = p1.evaluate("VoyageSave.request('manual')"); k_p1 = prod(p1); p2.wait_for_timeout(500); s_evt = status(p2)
    p2.evaluate("() => { Voyage.state.flags.page_two = true; }"); q2 = p2.evaluate("VoyageSave.request('manual')"); q2b = p2.evaluate("VoyageSave.request('manual')"); s2 = status(p2); w2 = [k for k in p2.evaluate("window.__io.w") if k in PROD]
    ck('C10 two pages resumed the same generation; page 1 publishes generation 3; page 2 learns of it from the storage event and is a stale writer before it even tries; its requests are refused (STALE, ADVANCED_ELSEWHERE), it never writes a slot or the head, and stays stale for the rest of the page; page 1\'s save is intact',
       r1['ok'] and r2['ok'] and q1['ok'] and q1['generation'] == 3 and s_evt['state'] == 'STALE' and q2 == {'ok': False, 'state': 'STALE', 'reason': 'ADVANCED_ELSEWHERE', 'outcome': 'STALE'} and q2b == q2 and s2['stale'] and w2 == [] and prod(p2) == k_p1 and 'page_two' not in env_of(prod(p1))['engine']['flags'] and env_of(prod(p1))['engine']['flags'].get('page_one') is True, (q1, s_evt, q2, w2))
    cx2 = fresh_from(prod(p1)); p4 = page(cx2); r4 = resume3(p4); put(cx2, dict(prod(p1)))          # a page in ANOTHER context gets no storage event: the check before publishing is what stops it
    k_adv = dict(prod(p4)); hh = json.loads(k_adv[HEAD]); nxt = seal(k_adv, cur_slot(k_adv), lambda e: e['meta'].__setitem__('generation', hh['generation'] + 1), head=False); hh['generation'] += 1; hh['writer'] = 'w-someoneelse'; hh['checksum'] = json.loads(nxt[cur_slot(k_adv)])['meta']['checksum']
    p4.evaluate("([k, v, hk, hv]) => { localStorage.setItem(k, v); localStorage.setItem(hk, hv); }", [cur_slot(k_adv), nxt[cur_slot(k_adv)], HEAD, json.dumps(hh)])
    before4 = prod(p4); p4.evaluate("() => { Voyage.state.flags.page_four = true; }"); q4 = p4.evaluate("VoyageSave.request('manual')")
    ck('C10 without any storage event (the head advanced under the page): the check made before every publication finds a generation other than the one this page expects and refuses; nothing is written; the page is a stale writer for good', q4 == {'ok': False, 'state': 'STALE', 'reason': 'ADVANCED_ELSEWHERE', 'outcome': 'STALE'} and prod(p4) == before4 and status(p4)['stale'] and p4.evaluate("VoyageSave.request('manual')")['state'] == 'STALE', q4)
    hh2 = dict(hh, voyage_id='nv-2222222222222222', current=None, generation=0, checksum=None)
    cx3 = fresh_from(S2); p5 = page(cx3); r5 = resume3(p5); p5.evaluate("([hk, hv]) => { localStorage.setItem(hk, hv); }", [HEAD, json.dumps(hh2)]); p5.evaluate("() => { Voyage.state.flags.page_five = true; }"); q5 = p5.evaluate("VoyageSave.request('manual')")
    ck('C10 the voyage was REPLACED under the page (a New Game elsewhere): refused as VOYAGE_REPLACED; this page writes neither slot nor head', q5 == {'ok': False, 'state': 'STALE', 'reason': 'VOYAGE_REPLACED', 'outcome': 'STALE'} and json.loads(prod(p5)[HEAD]) == hh2 and prod(p5)[A] == S2[A] and prod(p5)[B_] == S2[B_], q5)
    cx.close(); cx2.close(); cx3.close()
    # ══ C15 · single-use operations ══════════════════════════════════════════════════════════════════
    cx = fresh_from(S2); pg = page(cx)
    two = pg.evaluate("(async () => { const a = VoyageSave.resume(), b = VoyageSave.resume(); return [await a, await b, await VoyageSave.resume('x'), await Voyage.resumeFromBoot()]; })()"); a = snap(pg)
    ck('C15 Continue asked twice at once: one restore (one play session, one session_start, one session_resume, one scene_restore); the second call answers ALREADY_USED; a call with an argument is refused; the engine\'s own driver refuses a further call', two[0]['ok'] and two[1] == {'ok': False, 'reason': 'ALREADY_USED'} and two[2]['ok'] is False and two[3]['ok'] is False and a['ev'].count('session_start') == 1 and a['ev'].count('session_resume') == 1 and a['ev'].count('scene_restore') == 1 and not pg.errs, two); cx.close()
    # ══ C18 · a decision that never reached a published checkpoint ═══════════════════════════════════
    cx = fresh_from(S_REP); pg = page(cx); r = resume3(pg, 1200); report_mid(pg)
    pg.evaluate("() => { window.__fault.set['northlight.save.A'] = { mode: 'throw', n: -1 }; window.__fault.set['northlight.save.B'] = { mode: 'throw', n: -1 }; }")
    decide(pg, True); pg.wait_for_function("VoyageDays.S.d23.revisionDecision !== null", timeout=20000); pg.wait_for_timeout(800)
    s = status(pg); sA = pg.evaluate("Voyage.log.session"); evA = pg.evaluate("Voyage.log.events.map(e => e.type)"); decA = snap(pg)['days']['d23']['revisionDecision']; kA = prod(pg)
    pg.evaluate("() => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('pagehide')); }"); pg.wait_for_timeout(900); logA = json.loads(stored(pg).get('voyage.session.' + sA) or '{}'); pg.close()
    types = [e['type'] for e in logA.get('events', [])]; last_pub = max([i for i, t in enumerate(types) if t == 'save_published'] or [-1]); i_dec = types.index('revision_decision') if 'revision_decision' in types else -1
    ck('C18 the 14:10 decision is made (Marek moved) while the slot cannot be written: the decision is applied in memory and play goes on; the publication at its marker fails (save_failed, status FAILED); the slot still holds the generation of the 14:00 report; the play session\'s stored log has the decision event AFTER its last save_published (there is none after it)',
       r['ok'] and decA['kept'] is False and s['state'] == 'FAILED' and s['reason'] == 'SLOT_WRITE_EXCEPTION' and kA == S_REP and 'save_failed' in evA and i_dec >= 0 and i_dec > last_pub and 'save_published' not in types[i_dec:], (s, i_dec, last_pub))
    pg = page(cx); b = boot(pg); r = resume3(pg, 1200); report_mid(pg); a0 = snap(pg)
    offered = decide(pg, False); pg.wait_for_function("VoyageSave.status().saved && VoyageSave.status().saved.checkpoint === 'd23_1410_decided'", timeout=30000); a = snap(pg); pubs = [x for x in pg.evaluate("window.__pub") if x['type'] == 'save_published']; e = env_of(prod(pg))
    ck('C18 after the reload the voyage is where it was published: the 14:00 report, no decision in the state or its ledger; the decision is asked again and made (this time: keep); it is applied once: the ledger holds d23:revision:1410 once, the published envelope holds this session\'s answer, and exactly one save_published of this session lists that transaction id as newly published; the allowance is unused, as the durable decision says',
       b['generation'] == json.loads(S_REP[HEAD])['generation'] and a0['days']['d23']['revisionDecision'] is None and 'd23:revision:1410' not in a0['ledger'] and offered and a['ledger'].count('d23:revision:1410') == 1 and a['ev'].count('revision_decision') == 1 and e['days']['d23']['revisionDecision']['kept'] is True
       and [t['id'] for t in e['transactions']].count('d23:revision:1410') == 1 and sum(1 for x in pubs if 'd23:revision:1410' in x['txns']) == 1 and not a['persistent'].get('reassignment_used') and pg.evaluate("Voyage.log.session") != sA and not pg.errs, (a['ledger'], [x['txns'] for x in pubs], pg.errs))
    again = pg.evaluate("VoyageDays.commands.decideRevision(true)")
    ck('C18 the same transaction id answers ALREADY_APPLIED when asked once more', again == {'ok': False, 'reason': 'ALREADY_APPLIED', 'txn': 'd23:revision:1410'}, again); cx.close()
    # ══ O · the Day 23 run record: every window between "day ended" and "record in its store" ════════
    def to_end(pg, route='SHERRARD_SOUND'):
        until(pg, lambda s: pg.evaluate("Voyage.state.ended === true && !!document.querySelector('#title [data-d24]')")); pg.wait_for_timeout(500)
    def at_route(keys, fault_js=None, extra=None):
        """Resume the published generation of d23_route_committed and let the day end, optionally with a fault armed first."""
        cx = fresh_from(keys, extra); pg = page(cx)
        if fault_js: pg.evaluate("() => { %s }" % fault_js)
        r = resume3(pg, 1200); to_end(pg); return cx, pg, r
    NO_SLOT = "window.__fault.set['northlight.save.A'] = { mode: 'throw', n: -1 }; window.__fault.set['northlight.save.B'] = { mode: 'throw', n: -1 };"
    # O1 failure before the slot write
    cx, pg, r = at_route(S_ROUTE, NO_SLOT); a = snap(pg); s = status(pg)
    ck('O1 publication at d23_ended fails BEFORE the slot write: the day has ended in memory and the end card is up, but the run record has NOT been written: no record in the store, the obligation still in the outbox, Day 23 not marked saved, status FAILED; the slot is byte-identical to the last published generation',
       r['ok'] and a['ended'] and a['recap'] and a['runs'] == [] and len(a['outbox']) == 1 and a['days']['d23']['saved'] is False and s['state'] == 'FAILED' and prod(pg) == S_ROUTE and a['ev'].count('slice_end') == 1 and not pg.errs, (a['runs'], s, pg.errs))
    pg.evaluate("() => { window.__fault.set = {}; }"); to_day24(pg); pg.wait_for_function("VoyageSave.status().saved && VoyageSave.status().saved.checkpoint === 'd24_inner_open'", timeout=30000); pg.wait_for_timeout(400); b_ = snap(pg); recs = [json.loads(stored(pg)[k]) for k in b_['runs']]
    ck('O1 … the obligation was not lost and not regenerated: at the next checkpoint that publishes (the Day 24 marker) the envelope carries the SAME record in its outbox, and only then is it written, once; the settlement did not run again and slice_end was not logged again',
       len(recs) == 1 and J(recs[0]) == J(a['outbox'][0]['record']) and recs[0]['voyage_id'] == VID and b_['outbox'] == [] and b_['days']['d23']['saved'] is True and b_['ev'].count('slice_end') == 1 and b_['ev'].count('outcome') == 0 and b_['active'], (b_['runs'], b_['outbox'])); cx.close()
    # O2 slot written, head not; then a reload: the transaction is repeated, once
    cx, pg, r = at_route(S_ROUTE, "window.__fault.set['northlight.save.head'] = { mode: 'throw', n: -1 };"); a = snap(pg); k = prod(pg); recA = a['outbox'][0]['record'] if a['outbox'] else {}; pg.close()
    ck('O2 publication fails AFTER the slot write and before the head: an unpublished generation holding the outbox is in the other slot, the head still names the route marker, and no run record was written', a['runs'] == [] and len(a['outbox']) == 1 and k[HEAD] == S_ROUTE[HEAD] and k[other(cur_slot(S_ROUTE))] != S_ROUTE[other(cur_slot(S_ROUTE))] and json.loads(k[other(cur_slot(S_ROUTE))])['outbox'][0]['txn'] == 'd23:end', (a['runs'], json.loads(k[HEAD])['generation']))
    pg = page(cx); b = boot(pg); r = resume3(pg, 1200); to_end(pg); pg.wait_for_timeout(500); c = snap(pg); recs = [json.loads(stored(pg)[x]) for x in c['runs']]
    ck('O2 … after the reload the voyage resumes at the route marker (the orphan is not promoted); the end of the day, which never became durable, happens again in this session, once (a transaction repeated after a failed publication), and ONE run record exists, this session\'s, written after its own publication',
       b['generation'] == json.loads(S_ROUTE[HEAD])['generation'] and c['ev'].count('slice_end') == 1 and c['ledger'].count('d23:end') == 1 and len(recs) == 1 and recs[0]['run_id'] == pg.evaluate("Voyage.log.session") and recs[0]['run_id'] != recA.get('run_id') and recs[0]['voyage_id'] == VID and c['outbox'] == [] and c['days']['d23']['saved'] is True and not pg.errs, (c['runs'], pg.errs)); cx.close()
    # O3 published, but the record's own store refuses it
    cx = fresh_from(S_ROUTE); pg = page(cx); r = resume3(pg, 1200)
    pg.evaluate("() => { const P = Storage.prototype, s = P.setItem; window.__runFault = true; P.setItem = function (k, v) { if (window.__runFault && String(k).startsWith('voyage.d23.run.')) throw new DOMException('quota', 'QuotaExceededError'); return s.call(this, k, v); }; }")
    to_end(pg); pg.wait_for_timeout(500); a = snap(pg); s = status(pg); k = prod(pg)
    ck('O3 the generation is published (head committed, save_published logged, status naming that generation) but the run-record store refuses the write: the obligation STAYS in the outbox and Day 23 is not marked saved; nothing is retried by rerunning anything; the published envelope owes the record',
       s['saved']['checkpoint'] == 'd23_ended' and s['generation'] == json.loads(k[HEAD])['generation'] and s['state'] in ('SAVED', 'DEFERRED') and [x['cursor']['checkpoint'] for x in pg.evaluate("window.__pub") if x['type'] == 'save_published'][-1] == 'd23_ended' and a['runs'] == [] and len(a['outbox']) == 1 and a['days']['d23']['saved'] is False and env_of(k)['cursor'].get('checkpoint') == 'd23_ended' and len(env_of(k)['outbox']) == 1 and a['ev'].count('slice_end') == 1, (s, a['runs']))
    owed = a['outbox'][0]['record']; pg.close()
    seen = []
    for n in range(3):
        pg = page(cx); r = resume3(pg, 1500); to_end(pg); pg.wait_for_timeout(400); x = snap(pg); seen.append((x['runs'], [stored(pg)[q] for q in x['runs']], x['outbox'], x['ev'].count('slice_end'), x['days']['d23']['saved'])); pg.close()
    ck('O3 / O4 a reload then writes the owed record, exactly once and exactly as recorded (same payload, same play-session id as when the day ended); two further resumes of the same published obligation write nothing more: one record, byte-identical, no slice_end in any of the three sessions',
       all(len(x[0]) == 1 and x[2] == [] and x[3] == 0 and x[4] is True for x in seen) and len({x[1][0] for x in seen}) == 1 and J(json.loads(seen[0][1][0])) == J(owed), [x[0] for x in seen]); cx.close()
    # O4 written, but the cleared outbox was never published
    cx = fresh_from(S_END, {'voyage.d23.run.' + json.loads(S_END[cur_slot(S_END)])['outbox'][0]['record']['run_id']: json.dumps(json.loads(S_END[cur_slot(S_END)])['outbox'][0]['record'])})
    pg = page(cx); pre_runs = pg.evaluate(RUNS_JS); r = resume3(pg, 1500); to_end(pg); pg.wait_for_timeout(400); a = snap(pg)
    ck('O4 the record is in its store but the save that says so was never published (the page closed right after the write): the published generation still lists it as owed; on resume it is found by its voyage and NOT written again; the in-memory outbox is cleared and Day 23 marked saved', pre_runs == a['runs'] and len(a['runs']) == 1 and a['outbox'] == [] and a['days']['d23']['saved'] is True and len(env_of(prod(pg))['outbox']) == 1, (pre_runs, a['runs']))
    moved = json.loads(S_END[cur_slot(S_END)])['outbox'][0]['record']; cx.close()
    cx = fresh_from(S_END, {'voyage.d23.run.vg-some-other-session': json.dumps(dict(moved, run_id='vg-some-other-session'))}); pg = page(cx); r = resume3(pg, 1500); to_end(pg); pg.wait_for_timeout(400); a = snap(pg)
    ck('deduplication is by VOYAGE, not by the play-session key: a run record of this voyage stored under another session id is enough for the owed one not to be written again; that existing record is not edited', a['runs'] == ['voyage.d23.run.vg-some-other-session'] and json.loads(stored(pg)[a['runs'][0]])['run_id'] == 'vg-some-other-session' and a['outbox'] == [], a['runs']); cx.close()
    # published; the page closes before the record is written
    cx = fresh_from(S_END); pg = page(cx); pre_runs = pg.evaluate(RUNS_JS); r = resume3(pg, 1500); to_end(pg); pg.wait_for_timeout(400); a = snap(pg); recs = [json.loads(stored(pg)[x]) for x in a['runs']]
    ck('O (closed after the head was published and before the record was written) the published generation owes the record and none is in the store; the resume writes it once, AFTER the restoration has succeeded, exactly as recorded when the day ended (same payload and play-session id, this voyage); no settlement, no slice_end',
       pre_runs == [] and r['ok'] and len(recs) == 1 and J(recs[0]) == J(moved) and recs[0]['voyage_id'] == VID and recs[0]['run_id'] != pg.evaluate("Voyage.log.session") and a['outbox'] == [] and a['days']['d23']['saved'] is True and 'slice_end' not in a['ev'] and not (set(a['ev']) & GAMEPLAY) and not pg.errs, (pre_runs, a['runs'], pg.errs)); cx.close()
    def other_voyage(e): e['outbox'][0]['record']['voyage_id'] = 'nv-3333333333333333'
    keys = seal(S_END, cur_slot(S_END), other_voyage); cx = fresh_from(keys); pg = page(cx)
    with pg.expect_navigation(timeout=30000): r = pg.evaluate("VoyageSave.resume()")
    pg.wait_for_timeout(500)
    ck('an owed record that names ANOTHER voyage than the save it is in (checksum right): the save is refused at validation, nothing is applied and no run record is written', r['ok'] is False and r['reason'] == 'INVALID_RECORD' and pg.evaluate(RUNS_JS) == [] and boot(pg)['reason'] == 'RESUME_REFUSED' and prod(pg) == keys and not pg.errs, r); cx.close()
    # O5 the restore fails after the end card is up
    cx = fresh_from(S_END); pg = page(cx); pg.evaluate("() => { document.getElementById('cb-recap').remove(); }")
    with pg.expect_navigation(timeout=30000): r = pg.evaluate("VoyageSave.resume()")
    pg.wait_for_timeout(500); b2 = boot(pg); runs_now = pg.evaluate(RUNS_JS)
    ck('O5 production restore that fails AFTER the end card is displayed (the recap cannot be rebuilt): no run record is written; the page reloads once into a fresh boot (RESUME_REFUSED); the published generation, with its obligation, is byte-identical', r['ok'] is False and r['reason'] == 'SCENE_REFUSED: ERROR' and r['reloading'] and runs_now == [] and b2['mode'] == 'fresh' and b2['reason'] == 'RESUME_REFUSED' and prod(pg) == S_END and not pg.errs, (r, runs_now, b2)); cx.close()
    # O6 a stale writer neither publishes nor flushes
    cx = fresh_from(S_ROUTE); pg = page(cx); r = resume3(pg, 1200)
    hh = json.loads(S_ROUTE[HEAD]); hh['generation'] += 5; hh['writer'] = 'w-elsewhere'; pg.evaluate("([hk, hv]) => { localStorage.setItem(hk, hv); }", [HEAD, json.dumps(hh)])
    to_end(pg); pg.wait_for_timeout(500); a = snap(pg); s = status(pg); fl = pg.evaluate("(() => { VoyageDays.flushDurable(); return " + RUNS_JS + "; })()")
    ck('O6 a stale writer (the head advanced elsewhere) reaches the end of the day: it publishes nothing and writes no run record, also when the flush is asked for directly; the obligation stays in its own memory only', s['state'] == 'STALE' and a['runs'] == [] and fl == [] and len(a['outbox']) == 1 and json.loads(prod(pg)[HEAD]) == hh and prod(pg)[A] == S_ROUTE[A] and prod(pg)[B_] == S_ROUTE[B_], (s, a['runs'])); cx.close()
    # the facilitator's "Run saved" notice (test mode; such a page never uses the player's slot)
    fx = dict(env_of(S_ROUTE)); fx['origin'] = 'test-fixture'; fx['clock'] = {'active_play_ms': fx['meta']['active_play_ms']}; fx.pop('meta'); fx.pop('content')
    cx = fresh_from({}, {'northlight.test.fixture': json.dumps(fx)}); pg = page(cx, q='?fixture=1', lang='test')
    pg.evaluate("() => { const P = Storage.prototype, s = P.setItem; window.__runFault = true; P.setItem = function (k, v) { if (window.__runFault && String(k).startsWith('voyage.d23.run.')) throw new DOMException('quota', 'QuotaExceededError'); return s.call(this, k, v); }; window.__toasts = []; const n = document.getElementById('cb-toast'); new MutationObserver(() => { if (!n.hidden && n.textContent) window.__toasts.push(n.textContent); }).observe(n, { childList: true, characterData: true, subtree: true, attributes: true }); }")
    pg.evaluate("() => { Voyage.resumeFromBoot(); }"); to_end(pg); pg.wait_for_timeout(700); a = snap(pg); t1 = pg.evaluate("window.__toasts"); tm = pg.evaluate("Voyage.settings.testMode"); said = 'Run saved for comparison'
    pg.evaluate("() => { window.__runFault = false; VoyageDays.flushOutbox(); }"); pg.wait_for_timeout(300); b_ = snap(pg); t2 = pg.evaluate("window.__toasts")
    ck('the test-mode "Run saved" notice never precedes the write: while the run-record store refuses the record the notice is not shown, the record is owed and Day 23 is not marked saved; when the write succeeds the notice appears, once the record IS in the store. (A test-mode page does not use the player\'s slot: the record is written as it always was, and carries no voyage_id)',
       tm is True and said not in t1 and a['runs'] == [] and len(a['outbox']) == 1 and a['days']['d23']['saved'] is False and said in t2 and len(b_['runs']) == 1 and 'voyage_id' not in json.loads(stored(pg)[b_['runs'][0]]) and b_['outbox'] == [] and b_['days']['d23']['saved'] is True and touched_any(pg) == [], (tm, t1, t2, a['runs'], b_['runs'])); cx.close()
    # ══ outcomes are unchanged by a production restore; languages ════════════════════════════════════
    cx = fresh_from(S_DEC); pg = page(cx, lang='zh'); r = resume3(pg, 1300); a = snap(pg); line = pg.evaluate("document.getElementById('dialogue').innerText")
    to_route_board(pg); z = snap(pg)
    ck('published in English, resumed in Chinese from the player\'s slot: the same decision line (rev_moved) in Chinese; carried on to 17:30 the final settlement equals the one of the uninterrupted English voyage (statuses, results, cargo, commitments): a production restore changes no Day 23 outcome',
       r['ok'] and a['dlgs'][:1] == ['rev_moved'] and any('一' <= ch <= '鿿' for ch in line) and J(z['days']['d23']['end']) == J(live_end['days']['d23']['end']) and z['days']['d23']['cargo'] == live_end['days']['d23']['cargo'] and env_of(prod(pg))['meta']['lang_at_save'] == 'zh' and not pg.errs, (line[:40], pg.errs)); cx.close()
    cx = fresh_from({}); pg = page(cx, lang='zh'); wheelhouse(pg); saved_gen(pg, 1); kz = prod(pg); pg.close(); pg = page(cx, lang='en'); r = resume3(pg); a = snap(pg)
    ck('published in Chinese, resumed in English: the same room and state; the envelope holds no text in either language (ids only), lang_at_save is informational', env_of(kz)['meta']['lang_at_save'] == 'zh' and r['ok'] and a['scene'] == 'd22_wheelhouse' and not any('一' <= ch <= '鿿' for ch in kz[cur_slot(kz)]) and not pg.errs, pg.errs); cx.close()
    # ══ X · isolation: pages that must never touch the player's slot ═════════════════════════════════
    touched = lambda pg: [k for k in pg.evaluate("window.__io.r.concat(window.__io.w, window.__io.x)") if k.startswith('northlight.save')]
    ISO = [('an ordinary page (no ?save=1): production saving is not switched on in stage 3', '', 'NOT_ENABLED'), ('?fixture=1 (the stage 1 / 2 test fixture), even with ?save=1', '?fixture=1&save=1', 'FIXTURE'), ('a facilitator shortcut ?start=', '?start=d22_logbook&save=1', 'FACILITATOR_START'),
           ('a formal timed playtest ?playtest=1', '?playtest=1&save=1', 'FORMAL_PLAYTEST')]
    for label, q, why in ISO:
        cx = fresh_from(S2); pg = page(cx, q=q); b = boot(pg); s = status(pg)
        begin(pg); pg.wait_for_function("Voyage.state.started === true", timeout=20000); pg.wait_for_timeout(1500)
        rq = pg.evaluate("VoyageSave.request('manual')"); ng = pg.evaluate("VoyageSave.newGame({ confirm: true })"); rs = pg.evaluate("VoyageSave.resume()"); t = touched(pg)
        ck(f'X [{label}] saving is DISABLED ({why}); the page does not resume the player\'s voyage although a valid one is in the slot; through boot, start, play, a save request, a confirmed New Game and a resume call it never reads, writes or removes any key of the slot (not even the probe); the slot is byte-identical',
           b['saving'] == {'enabled': False, 'reason': why} and not b['production'] and s['state'] == 'DISABLED' and s['reason'] == why and rq['ok'] is False and rq['state'] == 'DISABLED' and ng['ok'] is False and rs['ok'] is False and t == [] and prod(pg) == S2 and 'voyage_id' not in events(pg, 'session_start')[0] and not pg.errs, (b['saving'], t, pg.errs))
        if why == 'FORMAL_PLAYTEST':
            pg.goto(URL + SAVEQ + '#en'); pg.wait_for_timeout(450); b2 = boot(pg); t2 = touched(pg)
            ck('X the formal-playtest switch belongs to the tab: the same tab opened again WITHOUT ?playtest=1 is still in that mode and still does not touch the slot', b2['saving'] == {'enabled': False, 'reason': 'FORMAL_PLAYTEST'} and t2 == [] and prod(pg) == S2, b2)
            pg2 = page(cx); b3 = boot(pg2)
            ck('X … and a NEW tab of the same browser is an ordinary one: saving is on and the voyage in the slot is offered', b3['saving']['enabled'] is True and b3['mode'] == 'resume' and b3['voyage_id'] == VID, b3)
        cx.close()
    cx = fresh_from(S2); pg = page(cx, q=SAVEQ, lang='test'); b = boot(pg)
    ck('X test mode (#test): saving is DISABLED (TEST_MODE) and the slot is not read', b['saving'] == {'enabled': False, 'reason': 'TEST_MODE'} and touched(pg) == [] and prod(pg) == S2, b); cx.close()
    cx = fresh_from(S2, {'voyage.participant': 'P-042'}); pg = page(cx); b = boot(pg)
    ck('X a participant code left in storage does not switch saving off: the voyage is offered as usual', b['saving']['enabled'] is True and b['mode'] == 'resume', b['saving']); cx.close()
    # a fixture page with a production save present: the fixture path works and the slot is untouched
    fx = dict(env_of(S_DEC)); fx['origin'] = 'test-fixture'; fx['clock'] = {'active_play_ms': fx['meta']['active_play_ms']}; fx.pop('meta'); fx.pop('content')
    cx = fresh_from(S2, {'northlight.test.fixture': json.dumps(fx)}); pg = page(cx, q='?fixture=1'); b = boot(pg)
    pg.evaluate("() => { window.__r = 'pending'; Voyage.resumeFromBoot().then(r => { window.__r = r; }); }"); pg.wait_for_timeout(1200); r = pg.evaluate("window.__r"); a = snap(pg)
    ck('X the stage 1 / 2 fixture path is intact beside a production save: a fixture record (here made from a game-written state) resumes through ?fixture=1 as before; that page publishes nothing, has no voyage identity, and the player\'s slot is neither read nor changed',
       b['mode'] == 'resume' and b['fixture'] and not b['production'] and a['dlgs'][:1] == ['rev_moved'] and status(pg)['state'] == 'DISABLED' and touched(pg) == [] and prod(pg) == S2 and 'voyage_id' not in events(pg, 'session_start')[0] and not pg.errs, (b['mode'], pg.errs)); cx.close()
    # a production envelope cannot be fed to the fixture path, and a fixture cannot be fed to the production path
    cx = fresh_from(S2, {'northlight.test.fixture': S2[cur_slot(S2)]}); pg = page(cx, q='?fixture=1'); b = boot(pg)
    ck('X a production envelope placed in the fixture key is not a fixture (no origin mark): the fixture page stays fresh', b['mode'] == 'fresh' and b['reason'] == 'NOT_A_FIXTURE', b); cx.close()
    keys = dict(S2); keys[cur_slot(S2)] = json.dumps(dict(json.loads(S2[cur_slot(S2)]), origin='test-fixture')); cx, pg, b, s, after, errs = boot_only(keys)
    ck('X an envelope with anything added to it (here an origin mark) fails its checksum: damage, and the earlier generation stands in', b['mode'] == 'resume' and b['recovered'] and b['generation'] == 1, b); cx.close()
    # ══ V · corrections after the independent source review of stage 3 ═══════════════════════════════════════
    okd = "(r => r === true || !!(r && r.ok === true))"
    RUNFAULT = "() => { const P = Storage.prototype, s = P.setItem; window.__runFault = true; P.setItem = function (k, v) { if (window.__runFault && String(k).startsWith('voyage.d23.run.')) throw new DOMException('quota', 'QuotaExceededError'); return s.call(this, k, v); }; }"
    pubs_of = lambda pg: [x['generation'] for x in pg.evaluate("window.__pub") if x['type'] == 'save_published']
    wrote = lambda pg, key: len([k for k in pg.evaluate("window.__io.w") if k == key])
    # ── V1 · the head cannot establish what was published: no automatic recovery ─────────────────────────────
    for label, hv, want in (('missing', None, 'HEAD_MISSING'), ('not JSON', '{"voyage_id":', 'HEAD_UNREADABLE'), ('wrong shape', json.dumps({'voyage_id': VID, 'current': 'C', 'generation': 2}), 'HEAD_UNREADABLE')):
        keys = dict(S2); keys[HEAD] = hv; cx, pg, b, s, after, errs = boot_only(keys); rs = pg.evaluate("VoyageSave.resume()")
        ck(f'V1 head {label}, two valid generations of one voyage in the slots: automatic recovery is REFUSED (fresh, class DAMAGE, reason {want}); no generation is chosen from the slot contents, nothing is offered to resume, the slot bytes are untouched, saving is off for the page',
           b['mode'] == 'fresh' and b['cls'] == 'DAMAGE' and b['reason'] == want and b['head_unreadable'] and not b['hasSave'] and b['generation'] is None and not b['production'] and after == keys and s['state'] == 'DISABLED' and rs['ok'] is False and not errs, (b, rs))
        sc = playable(pg); pg.wait_for_timeout(700); k_play = prod(pg)
        ng = pg.evaluate("VoyageSave.newGame({ confirm: true, reload: false })"); k = prod(pg); h = json.loads(k[HEAD]) if k[HEAD] else {}
        ck(f'V1 head {label}: a fresh game is playable there without touching the slot; an explicit, confirmed New Game is still available: it publishes a new voyage with no generation and leaves both old slots byte-identical',
           sc == 'd22_wheelhouse' and k_play == keys and ng['ok'] and h.get('voyage_id') == ng['voyage_id'] != VID and h.get('current') is None and h.get('generation') == 0 and k[A] == keys[A] and k[B_] == keys[B_] and not pg.errs, (ng, h)); cx.close()
    cx = fresh_from({}); pg = page(cx); wheelhouse(pg); saved_gen(pg, 1); k_1 = prod(pg)
    pg.evaluate("() => { window.__fault.set['northlight.save.head'] = { mode: 'throw', n: -1 }; }"); logbook(pg); pg.wait_for_timeout(1200); k_o = prod(pg); pg.close()
    orphan = json.loads(k_o[B_]); keys = dict(k_o); keys[HEAD] = None; put(cx, keys); pg = page(cx); b = boot(pg)
    ck('V1 an unpublished higher generation (slot written, head never named it) followed by loss of the head: the orphan is NOT promoted and nothing else is guessed: refused with HEAD_MISSING, slots byte-identical',
       json.loads(k_o[HEAD])['generation'] == 1 and orphan['meta']['generation'] == 2 and checksum(orphan) == orphan['meta']['checksum'] and b['mode'] == 'fresh' and b['reason'] == 'HEAD_MISSING' and b['cls'] == 'DAMAGE' and not b['hasSave'] and prod(pg) == keys and not pg.errs, b); cx.close()
    for label, dmg in (('missing', None), ('unreadable', 'x{')):
        cx = fresh_from(S2); pg = page(cx); ng = pg.evaluate("VoyageSave.newGame({ confirm: true, reload: false })"); k_y = prod(pg); pg.close()
        keys = dict(k_y); keys[HEAD] = dmg; put(cx, keys); pg = page(cx); b = boot(pg); rs = pg.evaluate("VoyageSave.resume()")
        ck(f'V1 a confirmed New Game replaced voyage X (both slots still hold X); before the new voyage\'s first save its head goes {label}: the replaced voyage is NOT resurrected: fresh, class DAMAGE, nothing to resume, slots byte-identical',
           ng['ok'] and json.loads(k_y[HEAD])['voyage_id'] != VID and json.loads(k_y[A])['meta']['voyage_id'] == VID and b['mode'] == 'fresh' and b['cls'] == 'DAMAGE' and b['reason'] in ('HEAD_MISSING', 'HEAD_UNREADABLE') and not b['hasSave'] and b['voyage_id'] is None and rs['ok'] is False and prod(pg) == keys and pg.evaluate("Voyage.state.started") is False, (b, rs)); cx.close()
    keys = {HEAD: 'garbage'}; cx, pg, b, s, after, errs = boot_only(keys)
    ck('V1 an unreadable head with nothing in either slot is still not "no save": refused (HEAD_UNREADABLE), nothing rewritten', b['mode'] == 'fresh' and b['reason'] == 'HEAD_UNREADABLE' and b['cls'] == 'DAMAGE' and after == {A: None, B_: None, HEAD: 'garbage', KEPT: None} and s['state'] == 'DISABLED', b); cx.close()
    keys = dict(S2); keys[cur_slot(S2)] = keys[cur_slot(S2)][:500]; cx, pg, b, s, after, errs = boot_only(keys)
    ck('V1 the readable-head fallback is unchanged: head intact, its generation truncated, the earlier generation of the same voyage stands in', b['mode'] == 'resume' and b['recovered'] and b['generation'] == 1 and b['voyage_id'] == VID and after == keys, b); cx.close()
    # ── V2 · New Game replaces only the head this page was authorized to replace ───────────────────────────────
    cx = fresh_from(S2); pa = page(cx); pb = page(cx); ra = resume3(pa); rb = resume3(pb)
    na = pa.evaluate("VoyageSave.newGame({ confirm: true, reload: false })"); pa.close(); pa = page(cx); wheelhouse(pa); saved_gen(pa, 1); k_y = prod(pa); all_y = stored(pa)
    nb = pb.evaluate("VoyageSave.newGame({ confirm: true, reload: false })"); nb2 = pb.evaluate("VoyageSave.newGame({ confirm: true, reload: false })")
    ck('V2 page A replaces voyage X by a confirmed New Game and saves voyage Y; page B, still showing X, then confirms a New Game: REFUSED (it is a stale writer); it writes nothing and voyage Y, its head and its generation are byte-identical; asked again, refused again',
       na['ok'] and json.loads(k_y[HEAD])['voyage_id'] == na['voyage_id'] and json.loads(k_y[HEAD])['generation'] == 1 and nb['ok'] is False and nb['reason'] in ('STALE_WRITER', 'VOYAGE_REPLACED') and nb2['ok'] is False and prod(pb) == k_y and [k for k in pb.evaluate("window.__io.w") if k in PROD] == [], (na, nb, nb2)); cx.close()
    cx = fresh_from(S2); pb = page(cx); rb = resume3(pb)
    pb.evaluate("([keys, names]) => { names.forEach(k => { if (keys[k] == null) localStorage.removeItem(k); else localStorage.setItem(k, keys[k]); }); }", [k_y, PROD]); w0 = len(pb.evaluate("window.__io.w")); sb = status(pb)
    nb = pb.evaluate("VoyageSave.newGame({ confirm: true, reload: false })")
    ck('V2 the same without any storage event delivered (page B does not yet know it is stale): the head it would replace is not the head it was showing: refused as VOYAGE_REPLACED; nothing written; voyage Y byte-identical',
       sb['stale'] is False and nb['ok'] is False and nb['reason'] == 'VOYAGE_REPLACED' and prod(pb) == k_y and len(pb.evaluate("window.__io.w")) == w0, (sb, nb)); cx.close()
    cx = fresh_from(S2); p1 = page(cx); r1 = resume3(p1); p1.evaluate("() => { Voyage.state.flags.adv = true; }"); q1 = p1.evaluate("VoyageSave.request('manual')"); k_3 = prod(p1); cx.close()
    cx = fresh_from(S2); pb = page(cx); rb = resume3(pb); pb.evaluate("([keys, names]) => { names.forEach(k => { if (keys[k] == null) localStorage.removeItem(k); else localStorage.setItem(k, keys[k]); }); }", [k_3, PROD]); w0 = len(pb.evaluate("window.__io.w"))
    nb = pb.evaluate("VoyageSave.newGame({ confirm: true, reload: false })")
    ck('V2 another page advanced the SAME voyage (generation 3) before the confirmed replacement: refused as ADVANCED_ELSEWHERE: the confirmation was given for generation 2; the newer save is byte-identical',
       q1['ok'] and json.loads(k_3[HEAD])['generation'] == 3 and nb['ok'] is False and nb['reason'] == 'ADVANCED_ELSEWHERE' and prod(pb) == k_3 and len(pb.evaluate("window.__io.w")) == w0, nb); cx.close()
    cx = fresh_from(S2); pg = page(cx); pg.evaluate("() => { window.__fault.get['northlight.save.head'] = { n: -1 }; }"); w0 = len(pg.evaluate("window.__io.w"))
    n1 = pg.evaluate("VoyageSave.newGame({ confirm: true, reload: false })"); w1 = len(pg.evaluate("window.__io.w")); pg.evaluate("() => { window.__fault.get = {}; }"); k_mid = prod(pg)
    n2 = pg.evaluate("VoyageSave.newGame({ confirm: true, reload: false })"); n3 = pg.evaluate("VoyageSave.newGame({ confirm: true, reload: false })")
    ck('V2 the head cannot be read when the replacement is asked for: that is not permission: refused with the read error, nothing written, the save byte-identical; the refusal did not use up the operation: once storage reads again the same page\'s confirmed New Game succeeds, and only then is it single-use',
       n1['ok'] is False and n1['reason'] == 'HEAD_READ_READ_EXCEPTION' and w1 == w0 and k_mid == S2 and n2['ok'] and n3 == {'ok': False, 'reason': 'ALREADY_USED'} and json.loads(prod(pg)[HEAD])['voyage_id'] == n2['voyage_id'], (n1, n2, n3)); cx.close()
    keys = seal(S2, cur_slot(S2), lambda e: e.__setitem__('save_version', 2)); cx = fresh_from(keys); pg = page(cx); b = boot(pg)
    elsewhere = json.dumps({'voyage_id': 'nv-4444444444444444', 'current': None, 'generation': 0, 'checksum': None, 'save_version': 1, 'saved_at': '2026-01-01T00:00:00.000Z', 'writer': 'w-elsewhere'})
    pg.evaluate("([kk, hk, hv]) => { const P = Storage.prototype, s = P.setItem; P.setItem = function (k, v) { const r = s.call(this, k, v); if (k === kk) s.call(this, hk, hv); return r; }; }", [KEPT, HEAD, elsewhere])
    ng = pg.evaluate("VoyageSave.newGame({ confirm: true, reload: false })"); k = prod(pg)
    ck('V2 a kept copy is needed (the save was refused as incompatible) and the head changes while that copy is written: the head is checked AGAIN before the replacement is published: refused; the other writer\'s head stands',
       b['cls'] == 'INCOMPATIBLE' and ng['ok'] is False and ng['reason'] in ('VOYAGE_REPLACED', 'HEAD_CHANGED') and k[HEAD] == elsewhere and k[A] == keys[A] and k[B_] == keys[B_], ng); cx.close()
    # ── V4 · a head whose write could not be confirmed is neither "written" nor "another voyage" ───────────────
    cx = fresh_from({}); pg = page(cx, fault={'get': {HEAD: {'n': 1, 'skip': 2}}}); begin(pg); pg.wait_for_function("!!Voyage.ambient.run", timeout=30000); pg.wait_for_timeout(300)
    s_a = status(pg); h_a = prod(pg)[HEAD]; vid = events(pg, 'session_start')[0].get('voyage_id')
    pg.click('#ambient .amb-x'); pg.wait_for_function("VoyageSave.status().generation >= 1 || VoyageSave.status().stale", timeout=20000); pg.wait_for_timeout(300); s_b = status(pg); k = prod(pg)
    ck('V4 Start: the generation-zero head is written but its confirmation read fails: reported as uncertain (FAILED, HEAD_UNCERTAIN), not as written and not as failed; the head in storage is this page\'s own',
       s_a['state'] == 'FAILED' and s_a['reason'] == 'HEAD_UNCERTAIN' and h_a is not None and json.loads(h_a)['voyage_id'] == vid and json.loads(h_a)['writer'] == s_a['writer'] and json.loads(h_a)['generation'] == 0, (s_a, h_a))
    ck('V4 … at the first publication the uncertain head is reconciled from storage: it IS this writer\'s own head, so the page is not made a stale writer by its own write: generation 1 of the same voyage is published',
       s_b['state'] == 'SAVED' and s_b['stale'] is False and s_b['generation'] == 1 and json.loads(k[HEAD])['voyage_id'] == vid and env_of(k)['meta']['voyage_id'] == vid and pubs_of(pg) == [1] and not pg.errs, (s_b, pg.errs)); cx.close()
    cx = fresh_from({}); pg = page(cx, fault={'set': {HEAD: {'mode': 'throw', 'n': 1}}}); begin(pg); pg.wait_for_function("!!Voyage.ambient.run", timeout=30000); pg.wait_for_timeout(300); s_a = status(pg); h_a = prod(pg)[HEAD]
    pg.click('#ambient .amb-x'); pg.wait_for_function("VoyageSave.status().generation >= 1 || VoyageSave.status().stale", timeout=20000); pg.wait_for_timeout(300); s_b = status(pg)
    ck('V4 Start: the head write definitely failed (setItem threw and the head reads back absent): reported as not written; the first publication writes slot and head; generation 1 is published', s_a['state'] == 'FAILED' and s_a['reason'] == 'HEAD_WRITE_EXCEPTION' and h_a is None and s_b['state'] == 'SAVED' and s_b['generation'] == 1 and not s_b['stale'], (s_a, s_b)); cx.close()
    cx = fresh_from({}); pg = page(cx, fault={'get': {HEAD: {'n': 1, 'skip': 2}}}); begin(pg); pg.wait_for_function("!!Voyage.ambient.run", timeout=30000); pg.wait_for_timeout(300)
    pg.evaluate("([hk, hv]) => { localStorage.setItem(hk, hv); }", [HEAD, elsewhere]); pg.click('#ambient .amb-x'); pg.wait_for_function("VoyageSave.status().generation >= 1 || VoyageSave.status().stale", timeout=20000); s_b = status(pg)
    ck('V4 Start uncertain, and by the first publication the head belongs to ANOTHER voyage: then, and only then, the page is a stale writer (VOYAGE_REPLACED); nothing is written', s_b['stale'] and s_b['reason'] == 'VOYAGE_REPLACED' and prod(pg) == {A: None, B_: None, HEAD: elsewhere, KEPT: None}, s_b); cx.close()
    cx = fresh_from(S2); pg = page(cx); pg.evaluate("() => { window.__fault.get['northlight.save.head'] = { n: 1, skip: 1 }; }")
    n1 = pg.evaluate("VoyageSave.newGame({ confirm: true, reload: false })"); h1 = prod(pg)[HEAD]; n2 = pg.evaluate("VoyageSave.newGame({ confirm: true, reload: false })"); h2 = prod(pg)[HEAD]; n3 = pg.evaluate("VoyageSave.newGame({ confirm: true, reload: false })")
    ck('V4 confirmed New Game: the replacement head is written but its confirmation read fails: the answer is NEW_GAME_UNCERTAIN (not a failure); asked again, storage is read first: the replacement IS there, so it is confirmed with the SAME voyage id and NO second replacement is issued (the head key was written once); then single-use',
       n1['ok'] is False and n1['reason'] == 'NEW_GAME_UNCERTAIN' and h1 is not None and json.loads(h1)['voyage_id'] != VID and n2['ok'] and n2['voyage_id'] == json.loads(h1)['voyage_id'] and h2 == h1 and wrote(pg, HEAD) == 1 and n3 == {'ok': False, 'reason': 'ALREADY_USED'}, (n1, n2, wrote(pg, HEAD))); cx.close()
    cx = fresh_from(S2); pg = page(cx); pg.evaluate("() => { window.__fault.get['northlight.save.head'] = { n: 1, skip: 1 }; window.__fault.set['northlight.save.head'] = { mode: 'drop', n: 1 }; }")
    n1 = pg.evaluate("VoyageSave.newGame({ confirm: true, reload: false })"); h1 = prod(pg)[HEAD]; n2 = pg.evaluate("VoyageSave.newGame({ confirm: true, reload: false })"); h2 = prod(pg)[HEAD]
    ck('V4 confirmed New Game uncertain, and in fact NOT written (the old head still stands): asked again it is found not written and the same replacement is written once; one new voyage', n1['ok'] is False and n1['reason'] == 'NEW_GAME_UNCERTAIN' and h1 == S2[HEAD] and n2['ok'] and json.loads(h2)['voyage_id'] == n2['voyage_id'] and prod(pg)[A] == S2[A] and prod(pg)[B_] == S2[B_], (n1, n2)); cx.close()
    cx = fresh_from(S2); pg = page(cx); pg.evaluate("() => { window.__fault.get['northlight.save.head'] = { n: 1, skip: 1 }; }")
    n1 = pg.evaluate("VoyageSave.newGame({ confirm: true, reload: false })"); pg.evaluate("([hk, hv]) => { localStorage.setItem(hk, hv); }", [HEAD, elsewhere]); n2 = pg.evaluate("VoyageSave.newGame({ confirm: true, reload: false })")
    ck('V4 confirmed New Game uncertain, and meanwhile ANOTHER writer replaced the head: refused; no second replacement over the other voyage', n1['reason'] == 'NEW_GAME_UNCERTAIN' and n2['ok'] is False and prod(pg)[HEAD] == elsewhere, (n1, n2)); cx.close()
    # ── V5 · an uncertain publication is settled against the head AND the slot before anything else ────────────
    def uncertain_page():
        cx = fresh_from({}); pg = page(cx); wheelhouse(pg); saved_gen(pg, 1); k_1 = prod(pg)
        pg.evaluate("() => { window.__fault.get['northlight.save.head'] = { n: 1, skip: 1 }; }"); logbook(pg); pg.wait_for_timeout(1200)
        return cx, pg, k_1, prod(pg), status(pg)
    cx, pg, k_1, k_u, s = uncertain_page(); rq = pg.evaluate("VoyageSave.request('manual')"); s2 = status(pg)
    ck('V5 head written, confirmation unread (PUBLICATION_UNCERTAIN); retry with UNCHANGED gameplay state: storage is read, head and slot agree with the uncertain publication (voyage, generation, checksum, writer, bytes, envelope), generation 2 is adopted and logged once, and NOTHING further is written: the unchanged state is not published a second time as generation 3',
       s['state'] == 'FAILED' and s['reason'] == 'PUBLICATION_UNCERTAIN' and rq['ok'] and pubs_of(pg) == [1, 2] and s2['state'] == 'SAVED' and s2['generation'] == 2 and prod(pg) == k_u, (rq, pubs_of(pg), s2)); cx.close()
    cx, pg, k_1, k_u, s = uncertain_page(); pg.evaluate("() => { Voyage.state.flags.later = true; }"); rq = pg.evaluate("VoyageSave.request('manual')"); k = prod(pg)
    ck('V5 retry after further gameplay changes: generation 2 is adopted first, then the new state is published as generation 3 into the other slot; generation 2 is not overwritten', rq['ok'] and rq['generation'] == 3 and pubs_of(pg) == [1, 2, 3] and k[B_] == k_u[B_] and json.loads(k[HEAD])['current'] == 'A', (rq, pubs_of(pg))); cx.close()
    cx, pg, k_1, k_u, s = uncertain_page()
    swapped = seal(k_u, B_, lambda e: e['engine']['flags'].__setitem__('not_what_was_published', True), head=False)[B_]
    pg.evaluate("([k, v]) => { localStorage.setItem(k, v); }", [B_, swapped]); pg.evaluate("() => { Voyage.state.flags.later = true; }"); rq = pg.evaluate("VoyageSave.request('manual')"); k = prod(pg); od = pg.evaluate("VoyageSave.status()")
    ck('V5 the target slot no longer holds what was published (an intact envelope of the same voyage and generation, other content): generation 2 is NOT adopted from the in-memory envelope (no save_published for it); the only healthy generation (1, slot A) is byte-identical; the new state is published as generation 3 into the mismatched slot',
       rq['ok'] and pubs_of(pg) == [1, 3] and k[A] == k_1[A] and json.loads(k[HEAD])['generation'] == 3 and json.loads(k[HEAD])['current'] == 'B' and env_of(k)['engine']['flags'].get('later') is True and 'not_what_was_published' not in env_of(k)['engine']['flags'], (rq, pubs_of(pg))); cx.close()
    for label, hv, want in (('advanced the same voyage', lambda h: dict(h, generation=h['generation'] + 3, writer='w-elsewhere'), 'ADVANCED_ELSEWHERE'), ('replaced the voyage', lambda h: json.loads(elsewhere), 'VOYAGE_REPLACED')):
        cx, pg, k_1, k_u, s = uncertain_page(); nh = json.dumps(hv(json.loads(k_u[HEAD]))); pg.evaluate("([hk, hv]) => { localStorage.setItem(hk, hv); }", [HEAD, nh]); w0 = len(pg.evaluate("window.__io.w"))
        pg.evaluate("() => { Voyage.state.flags.later = true; }"); rq = pg.evaluate("VoyageSave.request('manual')"); k = prod(pg)
        ck(f'V5 uncertain, and another writer {label} meanwhile: the page becomes a stale writer ({want}); it adopts nothing and writes nothing; both slots byte-identical', rq['ok'] is False and rq['state'] == 'STALE' and rq['reason'] == want and pubs_of(pg) == [1] and k[HEAD] == nh and k[A] == k_u[A] and k[B_] == k_u[B_] and len(pg.evaluate("window.__io.w")) == w0, rq); cx.close()
    cx = fresh_from({}); pg = page(cx); wheelhouse(pg); saved_gen(pg, 1)
    pg.evaluate("() => { window.__fault.get['northlight.save.head'] = { n: 1, skip: 1 }; Voyage.state.flags.blip = true; }"); r1 = pg.evaluate("VoyageSave.request('manual')")
    pg.evaluate("() => { delete Voyage.state.flags.blip; }"); r2 = pg.evaluate("VoyageSave.request('manual')"); k = prod(pg); s = status(pg)
    ck('V5 the unchanged-state shortcut cannot hide an unsettled publication: generation 2 (with a change) is uncertain, the game then returns to exactly the state of generation 1; the request does NOT answer "unchanged, saved": it settles generation 2 first and then publishes the current state as generation 3; head, status and game agree',
       r1['ok'] is False and r1['reason'] == 'PUBLICATION_UNCERTAIN' and r2['ok'] and pubs_of(pg) == [1, 2, 3] and s['generation'] == 3 and json.loads(k[HEAD])['generation'] == 3 and 'blip' not in env_of(k)['engine']['flags'], (r1, r2, pubs_of(pg))); cx.close()
    # ── V7 · nothing is published that the restore contract would refuse ───────────────────────────────────────
    cx = fresh_from({}); pg = page(cx); wheelhouse(pg); saved_gen(pg, 1); k_1 = prod(pg)
    pg.evaluate("() => { Voyage.state.visited['d99_nowhere'] = true; }"); rq = pg.evaluate("VoyageSave.request('manual')"); s = status(pg); k_bad = prod(pg); fl = events(pg, 'save_failed')
    pg.evaluate("() => { delete Voyage.state.visited['d99_nowhere']; Voyage.state.flags.fine = true; }"); rq2 = pg.evaluate("VoyageSave.request('manual')")
    ck('V7 the game state names a scene the content does not have (the serializer writes it; the restore validation would refuse the record): publication is refused BEFORE any write (FAILED, VALIDATION, the reason logged), the slot and head are byte-identical; once the state is restorable again it is published',
       rq['ok'] is False and rq['reason'] == 'VALIDATION' and s['state'] == 'FAILED' and k_bad == k_1 and len(fl) == 1 and fl[0]['reason'] == 'VALIDATION' and 'unknown scene' in ' '.join(fl[0].get('errors', [])) and rq2['ok'] and rq2['generation'] == 2, (rq, s, fl)); cx.close()
    cx = fresh_from({}); pg = page(cx); wheelhouse(pg); saved_gen(pg, 1); k_1 = prod(pg)
    pg.evaluate("() => { Voyage.state.guide = { id: 'no_such_prompt', scene: 'd22_wheelhouse', target: null }; }"); rq = pg.evaluate("VoyageSave.request('manual')")
    ck('V7 the same for a guidance step that names no prompt of the content: refused before any write', rq['ok'] is False and rq['reason'] == 'VALIDATION' and prod(pg) == k_1, rq); cx.close()
    # ── the two world validators agree ─────────────────────────────────────────────────────────────────────────
    cx = fresh_from({}); pg = page(cx)
    par = pg.evaluate("""() => { const ok = { hold2: 'LATENT_SLACK', roll: 0.123, seed: 42, seedFixed: false, source: 'seed' }, w = (o) => Object.assign({}, ok, o), del = k => { const x = w({}); delete x[k]; return x; };
      const list = [ok, w({ hold2: 'NOMINAL_TENSION', roll: 1, seed: 0, seedFixed: true, source: 'manual' }), w({ roll: 0 }), w({ seed: 999999999 }), null, undefined, [], 'x', 5, {}, w({ hold2: 'X' }), w({ seed: -1 }), w({ seed: 1.5 }), w({ seed: '1' }), w({ seed: 1000000000 }), w({ roll: 2 }), w({ roll: -0.1 }), w({ roll: 0.12345 }), w({ roll: NaN }), w({ roll: '0.1' }),
        w({ source: 'x' }), w({ seedFixed: 'yes' }), del('hold2'), del('roll'), del('seed'), del('seedFixed'), del('source'), w({ hidden: { hold2: 'LATENT_SLACK' } }), w({ key: 'Hold 2 LATENT_SLACK' })];
      const a = list.map(x => VoyageBoot.checkWorld(x)), b = list.map(x => VoyageSave.checkWorld(x)); return { same: JSON.stringify(a) === JSON.stringify(b), valid: a.slice(0, 4), invalid: a.slice(4).filter(x => x === null).length, n: list.length }; }""")
    ck(f'the two world validators (boot.js, used by the fixture path and the restore driver; save.js, used by the boot read and every publication) give the same verdict on {par["n"]} world blocks, 4 valid and {par["n"] - 4} invalid', par['same'] and par['valid'] == [None] * 4 and par['invalid'] == 0, par); cx.close()
    # ── V3 / V6 · the run record leaves the page only when its publication is established NOW ─────────────────────
    def owed_page(extra_js=None):
        """Day 23 ends on a page resumed from the route marker; d23_ended is published; the run-record store refuses the record."""
        cx = fresh_from(S_ROUTE); pg = page(cx); r = resume3(pg, 1200); pg.evaluate(RUNFAULT)
        if extra_js: pg.evaluate(extra_js)
        to_end(pg); pg.wait_for_timeout(500); return cx, pg
    cx, pg = owed_page(); a = snap(pg); s = status(pg); ob = s.get('outbox') or {}
    ck('V6 the save is published (save_published at d23_ended, status naming that generation) while the run record could not be written: the two are reported separately: status().outbox says FAILED with the reason RUN_RECORD_WRITE_FAILED and lists the obligation; it is not hidden behind the checkpoint status',
       s['saved']['checkpoint'] == 'd23_ended' and a['runs'] == [] and len(a['outbox']) == 1 and ob.get('state') == 'FAILED' and ob.get('reason') == 'RUN_RECORD_WRITE_FAILED' and [o['txn'] for o in ob.get('owed', [])] == ['d23:end'] and a['days']['d23']['saved'] is False, (s,))
    pg.evaluate("() => { window.__runFault = false; }"); rq = pg.evaluate("VoyageSave.request('manual')"); b_ = snap(pg); s = status(pg); ob = s.get('outbox') or {}
    ck('V6 … a later request retries the owed record (the save itself is not republished: nothing of the game changed): it is written once, verified, and the outbox status says WRITTEN; the obligation is cleared and Day 23 marked saved',
       len(b_['runs']) == 1 and b_['outbox'] == [] and b_['days']['d23']['saved'] is True and ob.get('state') == 'WRITTEN' and (ob.get('last') or {}).get('result') == 'WRITTEN' and json.loads(stored(pg)[b_['runs'][0]])['voyage_id'] == VID, (rq, ob)); cx.close()
    for label, mk, want in (('another page REPLACED the voyage', lambda h: json.loads(elsewhere), 'VOYAGE_REPLACED'), ('another page ADVANCED the same voyage', lambda h: dict(h, generation=h['generation'] + 2, writer='w-elsewhere'), 'ADVANCED_ELSEWHERE')):
        cx, pg = owed_page(); k_e = prod(pg); nh = json.dumps(mk(json.loads(k_e[HEAD]))); pg.evaluate("([hk, hv]) => { localStorage.setItem(hk, hv); window.__runFault = false; }", [HEAD, nh]); s0 = status(pg)
        fl = pg.evaluate("(() => { VoyageDays.flushDurable(); return " + RUNS_JS + "; })()"); pg.evaluate("VoyageSave.request('manual')"); a = snap(pg); s = status(pg); ob = s.get('outbox') or {}
        ck(f'V3 after the publication that owes the record, {label}; no storage event has reached this page (it does not know it is stale): the flush reads the head before writing, finds it is no longer the head this page published, and writes NO run record; the obligation is kept, the page is a stale writer ({want}), the outbox status says why',
           s0['stale'] is False and fl == [] and a['runs'] == [] and len(a['outbox']) == 1 and s['stale'] and s['reason'] == want and ob.get('state') == 'FAILED' and ob.get('reason') == 'STALE_WRITER' and prod(pg)[HEAD] == nh, (s0['stale'], fl, s, ob)); cx.close()
    owed_rec = json.loads(S_END[cur_slot(S_END)])['outbox'][0]['record']; rk = 'voyage.d23.run.' + owed_rec['run_id']; rbody = json.dumps(owed_rec)
    cx = fresh_from(S_END, {rk: rbody}); pg = page(cx); pg.evaluate("k => { window.__fault.get[k] = { n: -1 }; }", rk); r = resume3(pg, 1500); to_end(pg); pg.wait_for_timeout(500); a = snap(pg); ob = status(pg).get('outbox') or {}
    ck('V3 the run record of this voyage is ALREADY in its store but reading it throws: an unreadable record is not an absent one: nothing is written (the record key is never written), the obligation is kept, the outbox status says FAILED, RUN_RECORD_EXISTENCE_UNKNOWN; the original record is byte-identical',
       r['ok'] and wrote(pg, rk) == 0 and len(a['outbox']) == 1 and a['days']['d23']['saved'] is False and ob.get('state') == 'FAILED' and ob.get('reason') == 'RUN_RECORD_EXISTENCE_UNKNOWN' and stored(pg)[rk] == rbody, (wrote(pg, rk), ob))
    pg.evaluate("() => { window.__fault.get = {}; }"); pg.evaluate("VoyageSave.request('manual')"); b_ = snap(pg); ob = status(pg).get('outbox') or {}
    ck('V3 … once storage reads again the record is found and the obligation is cleared by deduplication WITHOUT rewriting it: still never written by this page, byte-identical', wrote(pg, rk) == 0 and b_['outbox'] == [] and b_['days']['d23']['saved'] is True and (ob.get('last') or {}).get('result') == 'DEDUPLICATED' and stored(pg)[rk] == rbody and pg.evaluate(RUNS_JS) == [rk], (ob,)); cx.close()
    ok_ = 'voyage.d23.run.vg-some-other-session'; obody = json.dumps(dict(owed_rec, run_id='vg-some-other-session'))
    cx = fresh_from(S_END, {ok_: obody}); pg = page(cx); pg.evaluate("() => { const k0 = Object.keys; window.__enumFault = true; Object.keys = function (o) { if (window.__enumFault && o === window.localStorage) throw new DOMException('insecure', 'SecurityError'); return k0(o); }; }")
    r = resume3(pg, 1500); to_end(pg); pg.wait_for_timeout(500); pg.evaluate("() => { window.__enumFault = false; }"); a = snap(pg); ob = status(pg).get('outbox') or {}; runs1 = pg.evaluate(RUNS_JS)   # (the fault is lifted only for this test's own look at the page; nothing is flushed until the request below)
    ck('V3 the record of this voyage is stored under another play-session key and the enumeration of the store fails: the voyage-identity check is UNKNOWN, not "absent": no second record is written, the obligation is kept and the reason exposed',
       runs1 == [ok_] and len(a['outbox']) == 1 and ob.get('state') == 'FAILED' and ob.get('reason') == 'RUN_RECORD_EXISTENCE_UNKNOWN' and stored(pg)[ok_] == obody, (runs1, ob))
    pg.evaluate("VoyageSave.request('manual')"); b_ = snap(pg)
    ck('V3 … when the store can be enumerated again the existing record deduplicates the obligation; nothing was rewritten', pg.evaluate(RUNS_JS) == [ok_] and b_['outbox'] == [] and stored(pg)[ok_] == obody and wrote(pg, ok_) == 0, pg.evaluate(RUNS_JS))
    d_same = pg.evaluate(okd + "(VoyageSave.durable({ kind: 'd23_run_record', txn: 'd23:end', record: " + json.dumps(owed_rec) + " }))")
    d_new = pg.evaluate(okd + "(VoyageSave.durable({ kind: 'd23_run_record', txn: 'd23:end', record: " + json.dumps(dict(owed_rec, run_id='vg-a-new-session', cargo='SOMETHING_ELSE')) + " }))")
    d_raw = pg.evaluate("VoyageSave.durable({ kind: 'd23_run_record', txn: 'd23:end', record: " + json.dumps(dict(owed_rec, run_id='vg-a-new-session')) + " })")
    ck('V3 a NEWLY created obligation is not authorized merely because the published save contains the same transaction id: the published obligation itself is eligible; another record under that id (same voyage, another play session) is refused as OBLIGATION_MISMATCH',
       d_same is True and d_new is False and isinstance(d_raw, dict) and d_raw.get('reason') == 'OBLIGATION_MISMATCH', (d_same, d_new, d_raw)); cx.close()
    cx = fresh_from(S_END); pg = page(cx); r = resume3(pg, 1500); to_end(pg); pg.wait_for_timeout(400); pg.evaluate("k => { window.__fault.get[k] = { n: -1 }; }", cur_slot(S_END))
    d_unk = pg.evaluate("VoyageSave.durable({ kind: 'd23_run_record', txn: 'd23:end', record: " + json.dumps(owed_rec) + " })")
    ck('V3 eligibility is refused when the published generation cannot be read (unknown storage state is not permission)', isinstance(d_unk, dict) and d_unk.get('ok') is False and 'SLOT_READ' in str(d_unk.get('reason')), d_unk); cx.close()
    # ── V8 · fix 7 completed: publication runs the complete restore validation, the owners' part included ────────────
    S_BR = snap_at(SNAPS, scene='d23_bridge', kind='rest')
    CAND = "(() => { const e = JSON.parse(window.__raw('northlight.save.' + JSON.parse(window.__raw('northlight.save.head')).current)); return Object.assign(e, { origin: 'production', clock: { active_play_ms: e.meta.active_play_ms } }); })"
    def refused(pg, do, undo):
        """Make the game state (or what an owner serializes) invalid, ask for a save, put it right again. What was asked, answered, and written."""
        before = prod(pg); w0 = len([k for k in pg.evaluate("window.__io.w") if k in PROD]); n0 = len(pubs_of(pg))
        pg.evaluate("() => { %s }" % do); rq = pg.evaluate("VoyageSave.request('manual')"); st_ = status(pg); boots = pg.evaluate("[VoyageDays.bootProblems().length, VoyageCards.bootProblems().length]"); pg.evaluate("() => { %s }" % undo)
        clean = rq.get('ok') is False and rq.get('reason') == 'VALIDATION' and prod(pg) == before and len([k for k in pg.evaluate("window.__io.w") if k in PROD]) == w0 and len(pubs_of(pg)) == n0 and st_['state'] == 'FAILED' and boots == [0, 0]
        return clean, ' | '.join(rq.get('errors') or []), rq
    cx = fresh_from(S_BR); pg = page(cx); r = resume3(pg, 1200); gen0 = status(pg)['generation']
    KEEP = "window.__d23 = JSON.stringify(VoyageDays.S.d23);"; BACK = "const o = JSON.parse(window.__d23), d = VoyageDays.S.d23; Object.keys(d).forEach(k => { delete d[k]; }); Object.assign(d, o);"
    DAYS_BAD = [('an unknown evidence id in the Day 23 evidence list', "VoyageDays.S.d23.evidence.push({ id: 'EV_NOPE', type: 'EVIDENCE', t: 1, phase: 'turn', place: '', origin: 'x' });", 'unknown evidence EV_NOPE'),
                ('an unknown crew id among those used today', "VoyageDays.S.d23.usedToday.push('NOBODY');", 'unknown crew NOBODY'),
                ('an unknown task id in the status list', "VoyageDays.S.d23.status.NO_SUCH_TASK = 'OK';", 'unknown task NO_SUCH_TASK'),
                ('a ledger inconsistency: the plan is marked committed and the ledger holds no plan commit', "VoyageDays.S.d23.committed = true;", 'transactions:'),
                ('a route the content does not have', "VoyageDays.S.d23.route = { id: 'NO_SUCH_ROUTE' };", 'route')]
    badA = {}
    for label, do, want in DAYS_BAD:
        clean, errs, rq = refused(pg, KEEP + do, BACK)
        if not (clean and want in errs): badA[label] = (clean, errs, rq)
    ck(f'V8-A invalid Day State ({len(DAYS_BAD)} cases: ' + '; '.join(x[0] for x in DAYS_BAD) + '): the serializer writes each of them and its checksum would be right, but publication is REFUSED before any write: VALIDATION with the Day owner\'s own reason, no slot or head write, the published generation and its recovery copy byte-identical',
       r['ok'] and not badA, badA)
    ck('V8-E candidate isolation: this page was RESUMED from a valid record, and the frozen boot record stays valid throughout (bootProblems() of days and cards: nothing) while each invalid candidate is refused: the candidate is judged, not the boot record',
       r['ok'] and pg.evaluate("VoyageBoot.mode") == 'resume' and not badA and pg.evaluate("[VoyageDays.bootProblems().length, VoyageCards.bootProblems().length, Voyage.publishProblems(" + CAND + "()).length]") == [0, 0, 0], badA)
    SER = "window.__cs = window.__cs || VoyageCards.serialize; VoyageCards.serialize = function () { const b = window.__cs.apply(VoyageCards, arguments), id = b.order[0], r = b.records[id]; %s return b; };"; UNSER = "VoyageCards.serialize = window.__cs;"
    CARDS_BAD = [('an unknown card id', "b.records.EV_NOPE = JSON.parse(JSON.stringify(r));", 'unknown card EV_NOPE'), ('a card twice in the acquisition order', "b.order.push(id);", 'twice in the order'), ('a card obtained before it was available', "r.availableAt = r.obtainedAt + 5;", 'times out of order'),
                 ('a card record with a field missing', "delete r.views;", 'fields'), ('a card viewed that was never obtained', "const u = Object.keys(b.records).find(k => !b.order.includes(k)); b.records[u].views = 2; b.records[u].firstViewedAt = 9;", 'views')]
    badB = {}
    for label, do, want in CARDS_BAD:
        clean, errs, rq = refused(pg, SER % do, UNSER)
        if not (clean and 'cards: ' in errs and want in errs): badB[label] = (clean, errs, rq)
    ck(f'V8-B invalid Card State ({len(CARDS_BAD)} cases, made by a test wrapper on what the card owner serializes: ' + '; '.join(x[0] for x in CARDS_BAD) + '): publication is refused before any write with the card owner\'s own reason; slot, head and recovery copy byte-identical',
       len(pg.evaluate("VoyageCards.serialize().order")) > 0 and not badB, badB)
    pg.evaluate("() => { Voyage.state.flags.sound_again = true; }"); rq = pg.evaluate("VoyageSave.request('manual')")
    ck('V8 once the state is sound again the same page publishes normally (the refusals changed nothing of the game and left no latch behind)', rq['ok'] and rq['generation'] == gen0 + 1 and status(pg)['state'] == 'SAVED' and status(pg)['errors'] is None, rq); cx.close()
    # Campaign State: the real publication path at the Day 24 marker, with the candidate's Campaign State malformed by a test wrapper
    CSER = "const K = VoyageCampaign; window.__ks = window.__ks || K.serialize; K.serialize = function () { const st = window.__ks.apply(K, arguments); %s return st; };"
    CAMP_BAD = [('an unknown crew member', "st.crew.NOBODY = JSON.parse(JSON.stringify(st.crew.SAM));", None), ('morale outside the content\'s bounds', "st.shared.morale.value = 99;", None),
                ('a route that is not the route Day 23 committed', "st.voyage.route.id = st.voyage.route.id === 'SHERRARD_SOUND' ? 'OUTER_PELAGIC' : 'SHERRARD_SOUND'; Object.keys(st.cores).forEach(k => { if (st.cores[k].route) delete st.cores[k]; }); Object.keys(st.daily).forEach(k => { if (st.daily[k].route) delete st.daily[k]; }); st.ops = {}; Object.values(st.daylog).forEach(L => { delete L.board; }); st.route_state = {};", 'ROUTE_MISMATCH'), ('a hidden Hold 2 state that is not the world\'s', "st.world.hidden.hold2 = st.world.hidden.hold2 === 'LATENT_SLACK' ? 'NOMINAL_TENSION' : 'LATENT_SLACK';", 'WORLD_MISMATCH')]
    badC = {}
    for label, do, want in CAMP_BAD:
        cx = fresh_from(S_END, {rk: rbody}); pg = page(cx); r = resume3(pg, 1500); to_end(pg); pg.wait_for_timeout(300); before = prod(pg); w0 = len([k for k in pg.evaluate("window.__io.w") if k in PROD])
        pg.evaluate("() => { %s }" % (CSER % do)); to_day24(pg); pg.wait_for_function("VoyageSave.status().state === 'FAILED' || (VoyageSave.status().saved && /^d24_/.test(VoyageSave.status().saved.checkpoint || ''))", timeout=40000); pg.wait_for_timeout(300)
        s = status(pg); errs = ' | '.join(s.get('errors') or []); act = pg.evaluate("(() => { const a = VoyageCampaign.active(); return [VoyageCampaign.handoffStatus().active, a.shared.morale.value, a.voyage.route.id, Object.keys(a.crew).length]; })()")
        if not (s['state'] == 'FAILED' and s['reason'] == 'VALIDATION' and 'campaign: ' in errs and (want is None or want in errs) and prod(pg) == before and len([k for k in pg.evaluate("window.__io.w") if k in PROD]) == w0 and act == [True, 6, 'SHERRARD_SOUND', 5] and not pg.errs): badC[label] = (s, errs, act, pg.errs)
        cx.close()
    ck(f'V8-C invalid Campaign State after a legitimate handoff ({len(CAMP_BAD)} cases: ' + '; '.join(x[0] for x in CAMP_BAD) + '): the publication at the Day 24 marker is refused before any write with the Campaign owner\'s own reason; the Day 23 end generation and its recovery copy are byte-identical; the live Campaign State (the real one) is untouched and play goes on',
       not badC, badC)
    # purity, and the installation boundary, on a page where the Campaign State is ACTIVE
    cx = fresh_from(S_D24); pg = page(cx); r = resume3(pg, 2500)
    pure = pg.evaluate("""() => { const K = VoyageCampaign, cand = %s, J = JSON.stringify, clone = o => JSON.parse(J(o)), freeze = o => { if (o && typeof o === 'object') { Object.freeze(o); Object.keys(o).forEach(k => freeze(o[k])); } return o; };
      const look = () => J({ days: VoyageDays.S, persistent: Voyage.persistent, cards: VoyageCards.serialize(), active: K.active(), hs: K.handoffStatus(), ev: Voyage.log.events.length, win: (window.__win || []).length, store: window.__all(), started: Voyage.state.started, ledger: VoyageDays.ledger(), outbox: VoyageDays.outbox(), st: VoyageSave.status() });
      const good = freeze(cand()), text = J(good), before = look(), vnow0 = Voyage.voyageNow();
      const mk = f => { const c = clone(good); f(c); return freeze(c); };
      const bad = { days: mk(c => { c.days.d23.assign.HOLD2.push('NOBODY'); }), ledger: mk(c => { c.transactions.pop(); }), cards: mk(c => { c.cards.order.push(c.cards.order[0]); }), crew: mk(c => { c.campaign.shared.morale.value = 99; }), route: mk(c => { const st = c.campaign; st.voyage.route.id = 'OUTER_PELAGIC'; Object.keys(st.cores).forEach(k => { if (st.cores[k].route) delete st.cores[k]; }); Object.keys(st.daily).forEach(k => { if (st.daily[k].route) delete st.daily[k]; }); st.ops = {}; Object.values(st.daylog).forEach(L => { delete L.board; }); st.route_state = {}; /* [Schema 6] without the inner route's own work */ }), world: mk(c => { c.campaign.world.hidden.hold2 = c.campaign.world.hidden.hold2 === 'LATENT_SLACK' ? 'NOMINAL_TENSION' : 'LATENT_SLACK'; }), none: mk(c => { c.campaign = null; }), schema: mk(c => { c.campaign.version = 7; }) };
      const texts = Object.fromEntries(Object.keys(bad).map(k => [k, J(bad[k])]));
      const out = { good: [VoyageDays.recordProblems(good), VoyageCards.recordProblems(good), K.recordProblem(good), Voyage.publishProblems(good)], bad: {} };
      Object.keys(bad).forEach(k => { out.bad[k] = { days: VoyageDays.recordProblems(bad[k]).length, cards: VoyageCards.recordProblems(bad[k]).length, camp: (K.recordProblem(bad[k]) || {}).reason || null, all: Voyage.publishProblems(bad[k]) }; });
      out.same = look() === before; out.candSame = J(good) === text && Object.keys(bad).every(k => J(bad[k]) === texts[k]); out.clock = Voyage.voyageNow() >= vnow0;
      out.noArgs = [VoyageDays.recordProblems(), VoyageCards.recordProblems(), K.recordProblem(), Voyage.publishProblems(), VoyageDays.recordProblems(null), K.recordProblem(good, good)];
      const act0 = J(K.active()); out.install = [K.restoreAtBoot(), K.restoreAtBoot(clone(bad.crew.campaign)), K.restoreAtBoot.length, VoyageDays.bootRestore(), VoyageCards.bootRestore(), VoyageDays.bootRestore.length, VoyageCards.bootRestore.length].map(x => x && x.reason !== undefined ? x.reason : x); out.actSame = J(K.active()) === act0;
      out.names = Object.keys(K).concat(Object.keys(VoyageDays), Object.keys(VoyageCards), Object.keys(Voyage), Object.keys(VoyageSave)).filter(n => /install|replace|setActive|restoreFrom|loadState|importState|applyRecord|setState/i.test(n));
      out.arity = [VoyageDays.bootProblems.length, VoyageCards.bootProblems.length, K.bootProblem.length]; out.boot = [VoyageDays.bootProblems().length, VoyageCards.bootProblems().length, K.bootProblem()];
      return out; }""" % CAND)
    b = pure['bad']
    ck('V8-D validation purity, on a page whose Campaign State is ACTIVE: the three owner validators and the engine\'s publication check are called with a valid candidate and eight invalid ones, every one deep-FROZEN: the valid one has no problem anywhere; nothing they were given changed (bytes identical), and nothing of the page changed: days, persistent, cards, ledger, outbox, the ACTIVE Campaign State, the handoff status and last refusal, the event log, the window events, every key of the browser\'s storage, the save status',
       r['ok'] and pure['good'] == [[], [], None, []] and pure['same'] and pure['candSame'] and pure['clock'] and not pg.errs, (pure['good'], pure['same'], pure['candSame'], pg.errs))
    ck('V8-C / D each invalid candidate is refused by the owner it concerns, with that owner\'s reason: Day State (unknown crew; a ledger entry missing), cards (order), Campaign State (morale bounds → INVALID_STATE, route → ROUTE_MISMATCH, world → WORLD_MISMATCH, missing → NO_CAMPAIGN_STATE, a newer schema version, 7 → INCOMPATIBLE); and the engine\'s check reports each of them',
       b['days']['days'] > 0 and b['ledger']['days'] > 0 and b['cards']['cards'] > 0 and b['crew']['camp'] == 'INVALID_STATE' and b['route']['camp'] == 'ROUTE_MISMATCH' and b['world']['camp'] == 'WORLD_MISMATCH' and b['none']['camp'] == 'NO_CAMPAIGN_STATE' and b['schema']['camp'] == 'INCOMPATIBLE' and all(len(b[k]['all']) > 0 for k in b)
       and any('campaign: ROUTE_MISMATCH' in e for e in b['route']['all']) and any('unknown crew NOBODY' in e for e in b['days']['all']) and any(e.startswith('cards: ') for e in b['cards']['all']), b)
    ck('V8-F the installation boundary is where it was: a validator called without a record, with null or with two arguments only answers "not a record"; restoreAtBoot() still takes no parameter, refuses a supplied Campaign State (NO_ARGUMENTS_ACCEPTED) and refuses again on an active state (ALREADY_ACTIVE), the day and card restorers are one-shot and take none, and the ACTIVE state is byte-identical after those calls; the boot wrappers take no argument and still judge the frozen boot record (sound); no install / replace / set-state entry exists on any of the five objects',
       pure['noArgs'][0] == ['days: not a record'] and pure['noArgs'][1] == ['cards: not a record'] and pure['noArgs'][2]['reason'] == 'NOT_A_RECORD' and pure['noArgs'][3] == ['not a record'] and pure['noArgs'][4] == ['days: not a record'] and pure['noArgs'][5]['reason'] == 'NOT_A_RECORD'
       and pure['install'][0] == 'ALREADY_ACTIVE' and pure['install'][1] == 'NO_ARGUMENTS_ACCEPTED' and pure['install'][2] == 0 and pure['install'][3] in ('SESSION_STARTED', 'ALREADY_RESTORED') and pure['install'][4] in ('SESSION_STARTED', 'ALREADY_RESTORED') and pure['install'][5:] == [0, 0] and pure['actSame'] and pure['names'] == [] and pure['arity'] == [0, 0, 0] and pure['boot'] == [0, 0, None], (pure['noArgs'], pure['install'], pure['names'], pure['boot'])); cx.close()
    cx = fresh_from({}); pg = page(cx, q='')
    plain = pg.evaluate("(() => { const K = VoyageCampaign, c = " + json.dumps(dict(env_of(S_D24), origin='production', clock={'active_play_ms': 1})) + ", h0 = JSON.stringify(K.handoffStatus()); const a = [K.recordProblem(c), VoyageDays.recordProblems(c).length > 0, VoyageCards.recordProblems(c)]; return { a, same: JSON.stringify(K.handoffStatus()) === h0, active: K.active(), boot: K.restoreAtBoot().reason }; })()")
    ck('V8-D on an ordinary page (nothing to resume, saving off) the Campaign validator can be asked about a record without that being an activation: the record is sound, nothing becomes active, the handoff status and last refusal are unchanged and restoreAtBoot() still answers NOT_RESUMING; the Day validator, asked about a record made in ANOTHER world than this page\'s, may object (it keeps its page-world check)',
       plain['a'][0] is None and plain['a'][2] == [] and plain['same'] and plain['active'] is None and plain['boot'] == 'NOT_RESUMING', plain); cx.close()
    # healthy publication on the OTHER route, through Day 24, and back
    cx = fresh_from(S_MER); pg = page(cx); r = resume3(pg, 1200); until(pg, lambda s: s['board'] == 'route'); pg.wait_for_timeout(600); choose_route(pg, 'OUTER_PELAGIC'); to_end_card(pg); pg.wait_for_timeout(500); to_day24(pg)
    pg.wait_for_function("VoyageSave.status().saved && VoyageSave.status().saved.checkpoint === 'd24_outer_open'", timeout=40000); pg.wait_for_timeout(300); fl = events(pg, 'save_failed'); k_o = prod(pg); cps = [x['cursor']['checkpoint'] for x in pg.evaluate("window.__pub") if x['type'] == 'save_published' and x['cursor']['checkpoint']]; pg.close()
    pg = page(cx); b = boot(pg); r2 = resume3(pg, 2500); a = snap(pg)
    ck('V8-G healthy publication on the other route: resumed at 18:00, Outer Pelagic chosen, the day ended and handed off: every marker on the way is published with the complete validation objecting to nothing (route commit, end of Day 23, the Day 24 opening under Campaign authority), no publication failed, and the Day 24 generation resumes with the Campaign State active on that route',
       r['ok'] and fl == [] and cps == ['d23_route_committed', 'd23_ended', 'd24_outer_open'] and env_of(k_o)['authority'] == 'CAMPAIGN' and env_of(k_o)['campaign']['voyage']['route']['id'] == 'OUTER_PELAGIC' and b['mode'] == 'resume' and r2['ok'] and a['active'] and a['scene'] == 'd24_outer' and not pg.errs, (fl, cps, pg.errs)); cx.close()
    # ── V9 · final storage-qualification corrections (second source review) ─────────────────────────────────────────
    SETK = "([keys, names]) => { names.forEach(k => { if (keys[k] == null) localStorage.removeItem(k); else localStorage.setItem(k, keys[k]); }); }"
    pwrites = lambda pg: len([k for k in pg.evaluate("window.__io.w") if k in PROD])
    def two_gen_page():
        """A page that has published generation 1 (wheelhouse, slot A) and generation 2 (logbook, slot B) and is at rest in the logbook."""
        cx = fresh_from({}); pg = page(cx); wheelhouse(pg); saved_gen(pg, 1); logbook(pg); saved_gen(pg, 2); return cx, pg, prod(pg)
    # ── V9-A · the generation being protected must still be the one this page loaded or published
    cx, pg, k2 = two_gen_page()
    pg.evaluate("([k, v]) => { localStorage.setItem(k, v); window.__fault.set['northlight.save.head'] = { mode: 'throw', n: -1 }; Voyage.state.flags.after_damage = true; }", [B_, k2[B_][:len(k2[B_]) // 2]])
    before = prod(pg); w0 = pwrites(pg); rq = pg.evaluate("VoyageSave.request('manual')"); after = prod(pg); s = status(pg)
    ck('V9-A the current generation (2, slot B) is damaged during play; the next save would overwrite the only healthy generation (1, slot A) and its head write then fails: the save is REFUSED before any write (KEPT_GENERATION_DAMAGED): slot A, slot B and the head are byte-identical to what they were immediately before the request; generation 1 survives',
       rq['ok'] is False and rq['reason'] == 'KEPT_GENERATION_DAMAGED' and after == before and after[A] == k2[A] and pwrites(pg) == w0 and s['state'] == 'FAILED' and s['generation'] == 2, (rq, after[A] == k2[A], pwrites(pg) - w0))
    pg.evaluate("() => { window.__fault.set = {}; }"); rq2 = pg.evaluate("VoyageSave.request('manual')")
    ck('V9-A … and the same with storage writable again: still refused, still nothing written (no automatic repair in the session over the remaining healthy copy)', rq2['ok'] is False and rq2['reason'] == 'KEPT_GENERATION_DAMAGED' and prod(pg) == before and pwrites(pg) == w0, rq2); pg.close()
    pg = page(cx); b = boot(pg); r = resume3(pg); a = snap(pg); pg.evaluate("() => { Voyage.state.flags.after_reload = true; }"); rq = pg.evaluate("VoyageSave.request('manual')"); k = prod(pg)
    ck('V9-A after a reload the ordinary readable-head fallback recovers generation 1 (wheelhouse), and the next publication goes into the DAMAGED slot as generation 3 without touching the generation it recovered from',
       b['mode'] == 'resume' and b['recovered'] and b['generation'] == 1 and r['ok'] and a['scene'] == 'd22_wheelhouse' and rq['ok'] and rq.get('generation') == 3 and rq.get('slot') == 'B' and k[A] == k2[A] and json.loads(k[HEAD])['current'] == 'B', (b, rq)); pg.close()
    pg = page(cx); b = boot(pg); ck('V9-A … and that generation 3 is what the next boot offers (not recovered)', b['mode'] == 'resume' and b['generation'] == 3 and not b['recovered'], b); cx.close()
    cx, pg, k2 = two_gen_page(); pg.evaluate("k => { window.__fault.get[k] = { n: -1 }; Voyage.state.flags.x = true; }", B_); w0 = pwrites(pg); rq = pg.evaluate("VoyageSave.request('manual')"); pg.evaluate("() => { window.__fault.get = {}; }")
    ck('V9-A the current generation cannot be READ (the getter throws): unknown is not permission: refused (KEPT_SLOT_READ_EXCEPTION), nothing written, everything byte-identical', rq['ok'] is False and rq['reason'] == 'KEPT_SLOT_READ_EXCEPTION' and prod(pg) == k2 and pwrites(pg) == w0, rq)
    rq = pg.evaluate("VoyageSave.request('manual')"); ck('V9-A … when it reads again and is intact the same page publishes generation 3 into slot A (the earlier copy), as before', rq['ok'] and rq.get('generation') == 3 and rq.get('slot') == 'A' and prod(pg)[B_] == k2[B_], rq); cx.close()
    cx, pg, k2 = two_gen_page(); sub = seal(k2, B_, lambda e: e['engine']['flags'].__setitem__('substituted', True), head=False)[B_]
    pg.evaluate("([k, v]) => { localStorage.setItem(k, v); Voyage.state.flags.x = true; }", [B_, sub]); before = prod(pg); w0 = pwrites(pg); rq = pg.evaluate("VoyageSave.request('manual')")
    ck('V9-A the current generation is replaced by ANOTHER internally valid envelope of the same voyage and generation (its own checksum right): it is not the generation this page published: refused (KEPT_GENERATION_SUBSTITUTED), nothing written', rq['ok'] is False and rq['reason'] == 'KEPT_GENERATION_SUBSTITUTED' and prod(pg) == before and pwrites(pg) == w0, rq); cx.close()
    # ── V9-C · "nothing changed" is an answer only after storage has been checked
    cx, pg, k2 = two_gen_page(); w0 = pwrites(pg); n0 = pubs_of(pg); rq = pg.evaluate("VoyageSave.request('manual')")
    ck('V9-C a healthy unchanged state: head and protected generation are read and found as published; the answer is success, unchanged; no new generation and no write', rq['ok'] and rq.get('unchanged') is True and status(pg)['state'] == 'SAVED' and pubs_of(pg) == n0 and pwrites(pg) == w0 and prod(pg) == k2, rq); cx.close()
    UNCH = [('the head ADVANCED by another writer, no storage event', lambda k: {HEAD: json.dumps(dict(json.loads(k[HEAD]), generation=json.loads(k[HEAD])['generation'] + 2, writer='w-elsewhere'))}, None, 'STALE', 'ADVANCED_ELSEWHERE'),
            ('the head REPLACED by another voyage, no storage event', lambda k: {HEAD: elsewhere}, None, 'STALE', 'VOYAGE_REPLACED'),
            ('the head deleted', lambda k: {HEAD: None}, None, 'FAILED', 'HEAD_MISSING'),
            ('the head malformed', lambda k: {HEAD: '{"voyage_id":'}, None, 'FAILED', 'HEAD_UNREADABLE'),
            ('the head cannot be read', lambda k: {}, "window.__fault.get['northlight.save.head'] = { n: -1 };", 'FAILED', 'HEAD_READ_READ_EXCEPTION'),
            ('the current slot damaged', lambda k: {B_: k[B_][:400]}, None, 'FAILED', 'KEPT_GENERATION_DAMAGED'),
            ('the current slot substituted by another internally valid envelope', lambda k: {B_: seal(k, B_, lambda e: e['engine']['flags'].__setitem__('substituted', True), head=False)[B_]}, None, 'FAILED', 'KEPT_GENERATION_SUBSTITUTED')]
    badU = {}
    for label, change, js, wstate, wreason in UNCH:
        cx, pg, k2 = two_gen_page(); ch = change(k2)
        pg.evaluate("ch => { Object.keys(ch).forEach(k => { if (ch[k] == null) localStorage.removeItem(k); else localStorage.setItem(k, ch[k]); }); }", ch)
        if js: pg.evaluate("() => { %s }" % js)
        want = dict(k2, **ch); w0 = pwrites(pg); n0 = pubs_of(pg); rq = pg.evaluate("VoyageSave.request('manual')"); rq2 = pg.evaluate("VoyageSave.request('manual')"); s = status(pg)
        if js: pg.evaluate("() => { window.__fault.get = {}; }")
        if not (rq['ok'] is False and rq['state'] == wstate and rq['reason'] == wreason and rq2['ok'] is False and s['state'] == wstate and s['state'] != 'SAVED' and prod(pg) == want and pwrites(pg) == w0 and pubs_of(pg) == n0): badU[label] = (rq, rq2, s['state'], pwrites(pg) - w0)
        cx.close()
    ck(f'V9-C the game state is UNCHANGED since generation 2 was published, and ({len(UNCH)} cases, one page each) ' + '; '.join(x[0] for x in UNCH) + ': a save request does NOT answer "unchanged, saved": each is refused with its own reason (stale writer, or FAILED), the status is not SAVED, asked again it is refused again, and nothing is written',
       not badU, badU)
    cx = fresh_from({}); pg = page(cx); wheelhouse(pg); saved_gen(pg, 1); k_1 = prod(pg)
    pg.evaluate("() => { window.__fault.get['northlight.save.head'] = { n: 1, skip: 1 }; Voyage.state.flags.blip = true; }"); r1 = pg.evaluate("VoyageSave.request('manual')"); k_u = prod(pg)
    swapped = seal(k_u, B_, lambda e: e['engine']['flags'].__setitem__('not_what_was_published', True), head=False)[B_]
    pg.evaluate("([k, v]) => { localStorage.setItem(k, v); delete Voyage.state.flags.blip; }", [B_, swapped]); r2 = pg.evaluate("VoyageSave.request('manual')"); k = prod(pg); s = status(pg)
    ck('V9-C the uncertain-slot-mismatch path: generation 2 was uncertain, its head IS this page\'s but its slot holds something else, and the game is back at exactly the state of generation 1: the request does not report a healthy publication because the game equals the last adopted state: the head names a generation that is not there, so the current state is PUBLISHED as generation 3 into the mismatched slot; generation 1 is byte-identical; afterwards head, slot and status agree',
       r1['reason'] == 'PUBLICATION_UNCERTAIN' and r2['ok'] and r2.get('unchanged') is not True and r2.get('generation') == 3 and r2.get('slot') == 'B' and k[A] == k_1[A] and json.loads(k[HEAD])['generation'] == 3 and checksum(env_of(k)) == json.loads(k[HEAD])['checksum'] and pubs_of(pg) == [1, 3] and s['state'] == 'SAVED', (r1, r2, pubs_of(pg))); cx.close()
    # ── V9-D · while a New Game of this page is unresolved nothing else is published
    # [11-30, V9-D investigation] The counted read fault ("let one head read through, fail the next") is armed in the SAME
    # page task as the New Game it is meant for. Armed in a task of its own, a pending automatic save of the resumed
    # session could run in between, read the head and use up the count; New Game then met the failure on its FIRST read
    # and answered HEAD_READ_READ_EXCEPTION (writing nothing) instead of NEW_GAME_UNCERTAIN. Reproduced with a probe;
    # docs/v9d-investigation.md. No assertion is changed.
    ARM_NG = "() => { %s return VoyageSave.newGame({ confirm: true, reload: false }); }"
    cx = fresh_from(S2); pg = page(cx); r = resume3(pg)
    n1 = pg.evaluate(ARM_NG % "window.__fault.get['northlight.save.head'] = { n: 1, skip: 1 };"); h1 = prod(pg)[HEAD]; k_n = prod(pg); w0 = pwrites(pg)
    pg.evaluate("() => { Voyage.state.flags.meanwhile = true; Voyage.log.log('hud_pop', { test: true }); }"); pg.wait_for_timeout(1200); s_auto = status(pg); rq = pg.evaluate("VoyageSave.request('manual')"); s_m = status(pg)
    n2 = pg.evaluate("VoyageSave.newGame({ confirm: true, reload: false })")
    ck('V9-D New Game: the replacement head IS written, its confirmation read fails (NEW_GAME_UNCERTAIN); before that is settled an automatic save comes due and a manual save is asked for: both are refused with NEW_GAME_UNCERTAIN and write nothing; the page is NOT made a stale writer by its own replacement head; New Game asked again then recognizes its own head: confirmed with the ORIGINAL voyage id, the head written once in all',
       r['ok'] and n1['reason'] == 'NEW_GAME_UNCERTAIN' and json.loads(h1)['voyage_id'] != VID and s_auto['stale'] is False and rq['ok'] is False and rq['reason'] == 'NEW_GAME_UNCERTAIN' and s_m['stale'] is False and pwrites(pg) == w0 and prod(pg) == k_n and n2['ok'] and n2['voyage_id'] == json.loads(h1)['voyage_id'] and wrote(pg, HEAD) == 1 and wrote(pg, A) == 0 and wrote(pg, B_) == 0, (n1, s_auto['state'], rq, n2)); cx.close()
    cx = fresh_from(S2); pg = page(cx); r = resume3(pg)
    n1 = pg.evaluate(ARM_NG % "window.__fault.get['northlight.save.head'] = { n: 1, skip: 1 }; window.__fault.set['northlight.save.head'] = { mode: 'drop', n: 1 };"); w0 = pwrites(pg); pg.evaluate("() => { Voyage.state.flags.meanwhile = true; }"); rq = pg.evaluate("VoyageSave.request('manual')"); k_mid = prod(pg); w_mid = pwrites(pg)
    n2 = pg.evaluate("VoyageSave.newGame({ confirm: true, reload: false })"); k = prod(pg)
    ck('V9-D New Game uncertain and in fact NOT written (the old head still stands): a save asked for meanwhile is refused (NEW_GAME_UNCERTAIN): the old voyage is NOT published further (no generation 3 of it, no slot write); New Game asked again writes that same replacement once; both old slots byte-identical',
       n1['reason'] == 'NEW_GAME_UNCERTAIN' and rq['ok'] is False and rq['reason'] == 'NEW_GAME_UNCERTAIN' and k_mid == S2 and w_mid == w0 and n2['ok'] and json.loads(k[HEAD])['voyage_id'] == n2['voyage_id'] and json.loads(k[HEAD])['generation'] == 0 and k[A] == S2[A] and k[B_] == S2[B_], (n1, rq, n2)); cx.close()
    cx = fresh_from(S2); pg = page(cx); r = resume3(pg)
    n1 = pg.evaluate(ARM_NG % "window.__fault.get['northlight.save.head'] = { n: 1, skip: 1 };"); pg.evaluate("([hk, hv]) => { localStorage.setItem(hk, hv); Voyage.state.flags.meanwhile = true; }", [HEAD, elsewhere]); w0 = pwrites(pg)
    rq = pg.evaluate("VoyageSave.request('manual')"); n2 = pg.evaluate("VoyageSave.newGame({ confirm: true, reload: false })"); n3 = pg.evaluate("VoyageSave.newGame({ confirm: true, reload: false })")
    ck('V9-D New Game uncertain, and ANOTHER writer replaces the head meanwhile: the save is refused, New Game is refused, asked once more it is refused again; nothing is written; the other voyage\'s head stands: no second replacement and no publication of the old voyage',
       n1['reason'] == 'NEW_GAME_UNCERTAIN' and rq['ok'] is False and n2['ok'] is False and n3['ok'] is False and pwrites(pg) == w0 and prod(pg)[HEAD] == elsewhere and prod(pg)[A] == S2[A] and prod(pg)[B_] == S2[B_], (rq, n2, n3, {'n1': n1, 'writes_before': w0, 'writes_after': pwrites(pg), 'head_is_other': prod(pg)[HEAD] == elsewhere, 'slots_same': [prod(pg)[A] == S2[A], prod(pg)[B_] == S2[B_]], 'resume': r})); cx.close()   # [11-30] the detail names every term: this check failed once in a full run without showing which
    # ── V9-B · an owed record leaves the page only for the exact generation this page published or loaded
    cx, pg = owed_page(); k_e = prod(pg); cur = cur_slot(k_e); sub = seal(k_e, cur, lambda e: e['engine']['flags'].__setitem__('substituted', True), head=False)[cur]
    same_ob = canon(json.loads(sub)['outbox']) == canon(json.loads(k_e[cur])['outbox'])
    pg.evaluate("([k, v]) => { localStorage.setItem(k, v); window.__runFault = false; }", [cur, sub]); fl = pg.evaluate("(() => { VoyageDays.flushDurable(); return " + RUNS_JS + "; })()"); a = snap(pg); ob = status(pg).get('outbox') or {}
    ck('V9-B the published generation that owes the run record is replaced by another envelope of the same voyage and generation with a recalculated, valid checksum and the SAME owed record; the head is unchanged: that envelope is not the one this page published, so the record is NOT written; it stays owed and the outbox status says why (KEPT_GENERATION_SUBSTITUTED)',
       same_ob and prod(pg)[HEAD] == k_e[HEAD] and fl == [] and a['runs'] == [] and len(a['outbox']) == 1 and ob.get('state') == 'FAILED' and ob.get('reason') == 'KEPT_GENERATION_SUBSTITUTED' and status(pg)['stale'] is False, (fl, ob))
    pg.evaluate("([k, v]) => { localStorage.setItem(k, v); }", [cur, k_e[cur]]); pg.evaluate("VoyageDays.flushDurable()"); b_ = snap(pg); ob = status(pg).get('outbox') or {}
    ck('V9-B … with the originally published envelope back in its slot the same obligation is eligible: written once, outbox status WRITTEN', len(b_['runs']) == 1 and b_['outbox'] == [] and ob.get('state') == 'WRITTEN' and json.loads(stored(pg)[b_['runs'][0]])['voyage_id'] == VID, ob); cx.close()
    cx, pg = owed_page(); pg.evaluate("k => { window.__runFault = false; window.__fault.get[k] = { n: -1 }; }", cur_slot(prod(pg))); pg.evaluate("VoyageDays.flushDurable()"); a = snap(pg); ob = status(pg).get('outbox') or {}
    ck('V9-B the published generation cannot be read: the record is not written and stays owed (KEPT_SLOT_READ_EXCEPTION)', a['runs'] == [] and len(a['outbox']) == 1 and ob.get('reason') == 'KEPT_SLOT_READ_EXCEPTION', ob); cx.close()
    cx, pg = owed_page(); to_day24(pg); pg.wait_for_function("VoyageSave.status().saved && VoyageSave.status().saved.checkpoint === 'd24_inner_open'", timeout=40000); pg.wait_for_timeout(300); k_d = prod(pg); a0 = snap(pg); pg.close()
    cur = cur_slot(k_d); alt = other(cur); owes = [len(json.loads(k_d[cur])['outbox']), len(json.loads(k_d[alt])['outbox'])]; keys = dict(k_d); keys[cur] = keys[cur][:600]; put(cx, keys)
    pg = page(cx); b = boot(pg); r = resume3(pg, 1500); to_end(pg); pg.wait_for_timeout(500); a = snap(pg); ob = status(pg).get('outbox') or {}; recs = [json.loads(stored(pg)[x]) for x in a['runs']]
    ck('V9-B an obligation in a legitimately RECOVERED earlier generation stays eligible: the Day 24 generation (which still owed the record) is damaged, the head is readable and unchanged, the boot falls back to the Day 23 end generation of the same voyage, which owes the same record; after the restoration it is written once, exactly as recorded; the damaged slot and the head are byte-identical',
       a0['runs'] == [] and owes == [1, 1] and b['mode'] == 'resume' and b['recovered'] and b['generation'] == json.loads(k_d[alt])['meta']['generation'] and r['ok'] and len(recs) == 1 and J(recs[0]) == J(json.loads(k_d[alt])['outbox'][0]['record']) and a['outbox'] == [] and ob.get('state') == 'WRITTEN' and prod(pg) == keys and not pg.errs, (b, a['runs'], ob, pg.errs)); cx.close()
    cx, pg = owed_page(); pg.evaluate("() => { window.__fault.get['northlight.save.head'] = { n: 1, skip: 1 }; }"); n1 = pg.evaluate("VoyageSave.newGame({ confirm: true, reload: false })")
    pg.evaluate("() => { window.__runFault = false; }"); fl = pg.evaluate("(() => { VoyageDays.flushDurable(); return " + RUNS_JS + "; })()"); ob = status(pg).get('outbox') or {}; st_ = status(pg); n2 = pg.evaluate("VoyageSave.newGame({ confirm: true, reload: false })")
    ck('V9-D the same with an owed run record: while the New Game is unresolved a flush writes NO record (NEW_GAME_UNCERTAIN) and does not make the page stale; New Game asked again is then confirmed with its original voyage id',
       n1['reason'] == 'NEW_GAME_UNCERTAIN' and fl == [] and ob.get('reason') == 'NEW_GAME_UNCERTAIN' and st_['stale'] is False and n2['ok'] and n2['voyage_id'] == json.loads(prod(pg)[HEAD])['voyage_id'] and pg.evaluate(RUNS_JS) == [], (n1, fl, ob, n2)); cx.close()
    cx, pg = owed_page(); s = status(pg); pg.evaluate("VoyageSave.request('manual')"); s2 = status(pg)
    ck('V9-C an unresolved run-record failure stays visible through a save request: the outbox status is FAILED (RUN_RECORD_WRITE_FAILED) before and after; the request does not clear it', (s.get('outbox') or {}).get('state') == 'FAILED' and (s2.get('outbox') or {}).get('state') == 'FAILED' and (s2.get('outbox') or {}).get('reason') == 'RUN_RECORD_WRITE_FAILED', (s.get('outbox'), s2.get('outbox'))); cx.close()
    br.close()
print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
