"""Save/Load stage 4 · U1: the player's save interface, through the controls a player uses.

Every case opens the real page and presses the real buttons: Meet Your Crew, Continue Voyage, New Game and its sheet,
Play Without Saving, Check and Finish Request, the Settings gear, Save Game, Try again, Reload, the facilitator's
playtest switch. VoyageSave is called directly only to READ (status) and never to make something happen.

Saves are game-made: one voyage is played here from the start card to the Day 24 opening and the bytes after each
publication are kept; later cases put one of those back into a fresh browser context, which is what a page closed at
that moment leaves behind. Hand-made changes only make a record WRONG (damage, a newer version, a foreign voyage),
with the checksum recomputed in Python. Storage faults are the stage 3 suite's (setItem / getItem made to throw, drop).

The clock of the browser is fixed to Asia/Shanghai so that the date and time of a save can be worked out here, in
Python, independently of the page.

G  start card and feature gating        P  one played voyage: Settings, Save Game, the indicator
C  Continue                             N  New Game            R  refused saves, Play Without Saving
S  failure, uncertainty, stale writer   F  formal timed playtest and isolation     D  desktop sizes, both languages
X  the review corrections U1-1 … U1-5: publication status and comparison evidence, one feedback lifecycle,
   one start-screen operation at a time, the research record in a formal playtest, unconfirmed saves
Not covered here: real fonts (no network in the test browser), other browsers than Chromium, phones, sound."""
import json, pathlib, datetime, zoneinfo
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
_src = open(HERE / 'save_load_storage.py', encoding='utf-8').read()
exec(_src[:_src.index('\nwith sync_playwright() as p:')])          # the storage suite's helpers (faults, put, prod, seal, …) and, through it, the play helpers
TZ = 'Asia/Shanghai'
SHOTS = OUT / 'save_load_ui'; SHOTS.mkdir(parents=True, exist_ok=True)
# what the page shows -------------------------------------------------------------------------------------------
CARD = """(() => { const c = document.querySelector('.start-card'), vis = n => !!(n && !n.hidden && n.getClientRects().length), tx = n => n.innerText.replace(/\\s+/g, ' ').trim();
  return { order: [...c.children].filter(vis).map(n => n.className.split(' ')[0]), returning: c.classList.contains('sv-returning'), notice: [...c.querySelectorAll('.sv-notice')].map(tx), tone: [...c.querySelectorAll('.sv-notice')].map(n => n.dataset.tone),
    acts: [...c.querySelectorAll('.sv-actions button')].map(b => b.dataset.sv + (b.getAttribute('aria-disabled') === 'true' ? '[off]' : '')), labels: [...c.querySelectorAll('.sv-actions button')].map(tx), start: vis(document.getElementById('btn-start')), startText: document.getElementById('btn-start').textContent,
    voyage: c.querySelector('.sv-voyage') ? [...c.querySelectorAll('.sv-voyage-line span')].map(tx) : null, when: (c.querySelector('.sv-voyage-when') || {}).innerText || null, choice: (c.querySelector('.sv-choice') || {}).innerText || null, note: (c.querySelector('.sv-pt-note') || {}).innerText || null,
    date: c.querySelector('.start-when').textContent, mission: c.querySelector('[data-i18n=start_mission]').textContent, text: tx(c), quiet: document.getElementById('app').classList.contains('sv-starthud'), up: vis(document.getElementById('start')) }; })()"""
HUD = """(() => { const vis = n => !!(n && n.getClientRects().length); return { quiet: document.getElementById('app').classList.contains('sv-starthud'), buttons: [...document.querySelectorAll('#hud button')].filter(vis).map(b => b.id),
  parts: ['.hud-place', '.hud-timeline', '.hud-status', '#hud-navset', '.hud-brand'].filter(s => vis(document.querySelector('#hud ' + s))), when: document.getElementById('hud-when').textContent }; })()"""
PROG = """(() => { const b = document.getElementById('sv-progress'); if (!b) return null; const q = s => b.querySelector(s), btn = q('[data-sv=save]'), tx = n => n.innerText.replace(/\\s+/g, ' ').trim();
  return { off: btn.getAttribute('aria-disabled') === 'true', label: tx(btn), desc: (btn.getAttribute('aria-describedby') || '').split(' ').filter(Boolean).map(id => document.getElementById(id) ? tx(document.getElementById(id)) : null), why: q('.sv-why') ? tx(q('.sv-why')) : null,
    head: tx(q('#sv-state b')), tone: q('#sv-state').dataset.tone, lines: [...b.querySelectorAll('#sv-state .sv-line')].map(tx), acts: [...b.querySelectorAll('.sv-notice-act [data-sv]')].map(n => n.dataset.sv + ':' + tx(n)), said: tx(q('#sv-said')), help: !!q('[data-sv-body] .p-help'), first: document.getElementById('panel-body').firstElementChild === b }; })()"""
IND = "(() => { const p = document.getElementById('sv-pill'), g = document.getElementById('sv-badge'); return { pill: p && !p.hidden ? p.innerText.trim() : null, tone: p && !p.hidden ? p.dataset.tone : null, badge: g && !g.hidden ? g.innerText.trim() : null, mark: g && !g.hidden ? g.dataset.tone : null }; })()"
# every time the label under the gear shows a new text, and every head text this page tried to write
WATCH = """(() => { window.__pills = []; window.__headw = []; const s0 = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'northlight.save.head') window.__headw.push(String(v)); return s0.call(this, k, v); };
  document.addEventListener('DOMContentLoaded', () => { const arm = () => { const p = document.getElementById('sv-pill'); if (!p) return setTimeout(arm, 30); let last = null; new MutationObserver(() => { const v = p.hidden ? null : p.innerText.trim(); if (v !== last) { last = v; if (v) window.__pills.push([Math.round(performance.now()), v]); } }).observe(p, { attributes: true, childList: true, subtree: true, characterData: true }); }; arm(); }); })();"""
def ctx(br, w=1440, h=900):
    cx = br.new_context(viewport={'width': w, 'height': h}, reduced_motion='reduce', timezone_id=TZ); cx.add_init_script(FAULT); cx.add_init_script(WATCH); return cx
def from_keys(br, keys, **kw): cx = ctx(br, **kw); put(cx, keys); return cx
def card(pg): return pg.evaluate(CARD)
def hud(pg): return pg.evaluate(HUD)
def ind(pg): return pg.evaluate(IND)
def sv(pg, key): pg.click(f'[data-sv="{key}"]')
def settings(pg): pg.click('#btn-settings'); pg.wait_for_selector('#panel:not([hidden])'); pg.wait_for_timeout(150)
def unsettings(pg): pg.click('#panel-close'); pg.wait_for_timeout(120)
def prog(pg, wait=500): pg.wait_for_timeout(wait); return pg.evaluate(PROG)
def panel(pg): settings(pg); r = prog(pg); unsettings(pg); return r
# ── [stage 4 · U2 corrections, R3] TEST-ONLY synchronization with the Progress block ─────────────────────────────
# The block is redrawn from the coordinator's status by its own 400 ms timer (and at once when the coordinator
# announces something). Reading it after a fixed delay races that timer against the coordinator's 350 ms delay.
# `redrawn` counts the block's own computations instead: each one asks Voyage.saveAvailability() exactly once, in the
# task that then writes the block. The wrapper only counts and hands back the engine's answer unchanged; nothing in
# the product is slowed, delayed or altered, and no production code knows about it.
DRAWS = "(() => { if (!window.__draws) { const f = Voyage.saveAvailability; window.__draws = { n: 0 }; Voyage.saveAvailability = function () { window.__draws.n++; return f.apply(this, arguments); }; } return window.__draws.n; })()"
def redrawn(pg, timeout=10000):
    """Back once the block has been computed and written anew, entirely after this call."""
    n = pg.evaluate(DRAWS); pg.wait_for_function("n => window.__draws.n > n", arg=n, timeout=timeout)
def panel_when(pg, changed):
    """[R3a] Open Settings; wait until the coordinator's comparison evidence IS `changed` (true / false / null) with no
    attempt pending; then read the block from a redraw made after that, together with the status it was drawn from."""
    settings(pg); pg.wait_for_function("c => { const s = VoyageSave.status(); return s.changed === c && !s.pending; }", arg=changed, timeout=10000); redrawn(pg)
    r = pg.evaluate("(() => { const s = VoyageSave.status(); return { prog: %s, changed: s.changed, pending: s.pending, state: s.state }; })()" % PROG); unsettings(pg); return r
# [R3b] TEST-ONLY fault injection. A manual request is deferred only when the game stops being at rest between the last
# drawing of Save Game (available) and the press. Setting the engine's busy flag and THEN clicking through the browser
# raced the block's 400 ms redraw: once the block had noticed the busy flag the control was unavailable and the click
# never happened. Here the two are one task: the control is checked to be drawn available with the engine at rest,
# the busy flag is set, and the press is dispatched, with no redraw possible in between. A control that is already
# unavailable is NOT pressed by this (it reports pressed: false); that case has its own checks.
PRESS_BUSY = """() => { const b = document.querySelector('#sv-progress [data-sv="save"]'), av = Voyage.saveAvailability();
  if (!window.__manual) { window.__manual = []; window.addEventListener('voyage:save', e => { if (e.detail.manual) window.__manual.push(e.detail.type); }); }
  const drawn = { available: !!b && b.getAttribute('aria-disabled') !== 'true', engine_at_rest: av.ok === true };
  if (!drawn.available || !drawn.engine_at_rest) return { drawn, pressed: false };
  Voyage.state.busy = true;                                  /* TEST-ONLY: the game leaves its rest point now */
  b.click(); const s = VoyageSave.status(); return { drawn, pressed: true, manual_waiting: s.manual_waiting, state: s.state, announced: window.__manual.slice() }; }"""
SAVE_DRAWN = "(off => { const b = document.querySelector('#sv-progress [data-sv=\"save\"]'); return !!b && (b.getAttribute('aria-disabled') === 'true') === off; })"
def press_as_game_gets_busy(pg):
    pg.wait_for_function(SAVE_DRAWN + "(false) && Voyage.saveAvailability().ok", timeout=10000); return pg.evaluate(PRESS_BUSY)
DEFERRED_PRESS = {'drawn': {'available': True, 'engine_at_rest': True}, 'pressed': True, 'manual_waiting': True, 'state': 'DEFERRED'}
def deferred(pb): return {k: pb.get(k) for k in DEFERRED_PRESS} == DEFERRED_PRESS and pb.get('announced', [])[-1:] == ['deferred']
def tools(pg):
    settings(pg)
    if not pg.evaluate("document.querySelector('#panel-body .p-details').open"): pg.click('#panel-body .p-details > summary'); pg.wait_for_timeout(100)
def io(pg): return pg.evaluate("({ r: window.__io.r.filter(k => k.startsWith('northlight.save')), w: window.__io.w.filter(k => k.startsWith('northlight.save')), x: window.__io.x.filter(k => k.startsWith('northlight.save')) })")
def ui(pg, key, vars=None): return pg.evaluate("([k, v]) => Voyage.ui('sv_' + k, v || undefined)", [key, vars])
def cont(pg, settle=900):
    """Continue Voyage, through its button; back when the recorded state is installed and play is running again."""
    pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); sv(pg, 'continue'); pg.wait_for_function("Voyage.state.started === true || !!Voyage.halted()", timeout=60000); pg.wait_for_timeout(settle)
def local(iso, zh=False):
    d = datetime.datetime.fromisoformat(iso.replace('Z', '+00:00')).astimezone(zoneinfo.ZoneInfo(TZ)); mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.month - 1]
    return {'date': f'{d.year}年{d.month}月{d.day}日' if zh else f'{d.day} {mon} {d.year}', 'time': d.strftime('%H:%M'), 'today': d.date() == datetime.datetime.now(zoneinfo.ZoneInfo(TZ)).date()}
def cur_slot(keys): return 'northlight.save.' + json.loads(keys[HEAD])['current']
def other_slot(keys): return B_ if cur_slot(keys) == A else A
def close_recap(pg):
    # the Day 23 recap sheet opens over the end card and covers the top bar; the end card itself leaves the gear free
    if pg.evaluate("!document.getElementById('cb-recap').hidden"): pg.click('#cb-recap [data-close]'); pg.wait_for_timeout(300)
def shot(pg, name): pg.screenshot(path=str(SHOTS / (name + '.png')))
INTERNAL = ['nv-', 'sha256', 'generation', 'checksum', 'LATENT', 'NOMINAL', 'northlight.save']

with sync_playwright() as p:
    br = p.chromium.launch()

    # ══ G · the start card and feature gating ══════════════════════════════════════════════════════════════════
    cx = ctx(br); put(cx, {}); pg = page(cx, q=''); c = card(pg); h = hud(pg); b = boot(pg)
    ck('G ordinary page (no ?save=1): the feature is off (NOT_ENABLED); the card is the first-time card with Meet Your Crew and nothing of the save interface; no player save key was read, written or removed',
       b['saving'] == {'enabled': False, 'reason': 'NOT_ENABLED'} and c['start'] and c['startText'] == 'Meet Your Crew' and not c['returning'] and c['notice'] == [] and c['acts'] == [] and c['voyage'] is None and io(pg) == {'r': [], 'w': [], 'x': []} and pg.evaluate("VoyageSaveUI.kind") == 'off', (b['saving'], c['acts'], io(pg)))
    ck('G approved wording [en]: the date line is "July 1998" and the mission sentence says the story begins on Day 22', c['date'] == 'July 1998' and c['mission'] == 'Your story begins on Day 22 of the voyage. Your mission is to deliver medical and scientific supplies to Northlight Research Station by Day 28, 07:30 ST.' and c['order'][:5] == ['start-when', 'start-title', 'start-sub', 'start-lead', 'start-brief'], (c['date'], c['mission'], c['order']))
    ck('G while the start card is up the top bar shows the name plate, Sound and Settings and nothing of a voyage: no day, ship time, place, timeline, morale, cargo, Map, Journal, Voyage or Look', h['quiet'] and h['buttons'] == ['btn-sound', 'btn-settings'] and h['parts'] == ['.hud-brand'], h)
    tabbed = []
    for _ in range(14): pg.keyboard.press('Tab'); tabbed.append(pg.evaluate("document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : null"))
    hidden_ids = ['btn-map', 'btn-journal', 'btn-voyage', 'btn-look']
    poke = pg.evaluate("ids => { ids.forEach(id => { const b = document.getElementById(id); if (b) { b.focus(); b.click(); b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); } }); const sh = n => !!(n && !n.hidden && n.getClientRects().length); return { focus: ids.includes((document.activeElement || {}).id), pops: ['hud-voyage', 'hud-map', 'cb-journal', 'navmap'].filter(id => sh(document.getElementById(id))), started: Voyage.state.started, events: Voyage.log.events.length, expanded: ids.map(id => (document.getElementById(id) || { getAttribute() {} }).getAttribute('aria-expanded')).filter(x => x === 'true') }; }", hidden_ids)
    ck('G the hidden voyage controls cannot be reached: Tab never lands on them, they cannot take focus, and a click or Enter sent straight to them opens nothing and logs nothing', not (set(tabbed) & set(hidden_ids)) and 'btn-sound' in tabbed and 'btn-settings' in tabbed and 'btn-start' in tabbed and poke == {'focus': False, 'pops': [], 'started': False, 'events': 0, 'expanded': []}, (tabbed, poke))
    s0 = pg.evaluate("document.getElementById('btn-sound').getAttribute('aria-pressed')"); pg.click('#btn-sound'); s1 = pg.evaluate("document.getElementById('btn-sound').getAttribute('aria-pressed')"); pg.click('#btn-sound')
    settings(pg); nop = pg.evaluate(PROG); pg.click('#panel-body [data-set="lang"][data-val="zh"]'); pg.wait_for_timeout(250); zc = card(pg); zp = pg.evaluate("document.getElementById('panel-title').textContent"); unsettings(pg)
    ck('G Sound and Settings work on the start screen; Settings opened there has no Progress block; the language is changed there before starting', s0 != s1 and nop is None and zp == '设置' and pg.evaluate("document.documentElement.lang") == 'zh-Hans', (s0, s1, nop, zp))
    ck('G approved wording [zh]: 1998 年 7 月, and the mission sentence', zc['date'] == '1998 年 7 月' and zc['mission'] == '故事从航程第 22 天开始。你的任务是在第 28 天船时 07:30 前，将医疗与科研物资送达 Northlight 研究站。' and zc['startText'] == '认识你的船员', (zc['date'], zc['mission']))
    pg.evaluate("Voyage.setLanguage('en')"); begin(pg); pg.wait_for_function("!!Voyage.ambient.run", timeout=30000); pg.wait_for_timeout(500); h = hud(pg); st0 = status(pg)
    ck('G Meet Your Crew starts the game as before and the ordinary top bar is back: place, timeline, status and the voyage controls, with the day of the scene', not h['quiet'] and set(['btn-map', 'btn-journal', 'btn-voyage', 'btn-look', 'btn-sound', 'btn-settings']) <= set(h['buttons']) and {'.hud-place', '.hud-timeline', '.hud-status', '#hud-navset'} <= set(h['parts']) and 'Day 22' in h['when'] and pg.evaluate("Voyage.state.started") and not pg.errs, (h, pg.errs))
    pg.click('#ambient .amb-x'); pg.wait_for_timeout(1500); i = ind(pg); pr = panel(pg)
    ck('G with the feature off nothing of it appears in play either: no label, no mark on the gear, no Progress block; still no player save key touched', st0['state'] == 'DISABLED' and i == {'pill': None, 'tone': None, 'badge': None, 'mark': None} and pr is None and io(pg) == {'r': [], 'w': [], 'x': []}, (st0['reason'], i, pr, io(pg)))
    cx.close()

    # ══ P · one voyage, played from the start card with saving on ══════════════════════════════════════════════
    SNAPS = []
    def keep(pg): SNAPS.extend(pg.evaluate("window.__snaps"))
    cx = ctx(br); put(cx, {}); pg = page(cx); c = card(pg); h = hud(pg)
    ck('P enabled, nothing saved yet: the first-time card (no Continue, no New Game, no notice), Meet Your Crew, quiet top bar', boot(pg)['reason'] == 'NO_SAVE' and c['start'] and c['acts'] == [] and c['notice'] == [] and not c['returning'] and h['quiet'] and pg.evaluate("VoyageSaveUI.kind") == 'fresh', (c['acts'], c['notice']))
    begin(pg); pg.wait_for_function("!!Voyage.ambient.run", timeout=30000); pg.wait_for_timeout(400)
    settings(pg); a = prog(pg); av = pg.evaluate("Voyage.saveAvailability()"); w0 = len(io(pg)['w']); g0 = status(pg)['generation']
    pg.evaluate("() => { const b = document.querySelector('[data-sv=save]'); b.click(); b.focus(); }"); pg.keyboard.press('Enter'); pg.keyboard.press('Space'); pg.wait_for_timeout(250); s = status(pg); a2 = pg.evaluate(PROG)
    ck('P during the opening lines Settings has the Progress block first; Save Game is unavailable (aria-disabled, still focusable) with the reason "Wait until the conversation finishes." tied to it for assistive technology; nothing is claimed as saved',
       a and a['first'] and a['off'] and a['label'] == 'Save Game' and av['ok'] is False and 'CONVERSATION' in av['all'] and a['why'] == 'Wait until the conversation finishes.' and a['desc'][0] == a['why'] and a['head'] == 'Not saved yet' and a['lines'] == [] and a['said'] == '', (a, av))
    ck('P an unavailable Save Game asks for nothing: clicked, and pressed with Enter and Space, no request is made (no manual request waiting, nothing written, same generation) and nothing is acknowledged', s['manual_waiting'] is False and len(io(pg)['w']) == w0 and s['generation'] == g0 and a2['said'] == '' and prod(pg)[A] is None, (s, a2))
    unsettings(pg); VID = json.loads(prod(pg)[HEAD])['voyage_id']
    pg.click('#ambient .amb-x'); saved_gen(pg, 1); pg.wait_for_timeout(250); i1 = ind(pg); shot(pg, 'autosave_saved_en_1440'); pills1 = pg.evaluate("window.__pills"); e1 = env_of(prod(pg))
    ck('P the first automatic save (at rest in the wheelhouse) shows the brief label "Saved" by the gear, with no mark on the gear', i1['pill'] == 'Saved' and i1['tone'] == 'ok' and i1['badge'] is None and [x[1] for x in pills1] == ['Saved'], (i1, pills1))
    pg.wait_for_timeout(2300); i1b = ind(pg)
    ck('P … and the label goes by itself after about two seconds; nothing had to be pressed', i1b['pill'] is None, i1b)
    settings(pg); a = prog(pg); shot(pg, 'settings_rest_en_1440'); av = pg.evaluate("Voyage.saveAvailability()"); lt = local(e1['meta']['saved_at'])
    ck('P at rest, with Settings OPEN, Save Game is available (an open Settings panel is not a reason), the status is "Saved", and the last save is the published envelope\'s own day and real local time (the Day 22 morning has no clock time, so no ship time is invented)',
       av == {'ok': True, 'why': None, 'all': []} and not a['off'] and a['why'] is None and a['desc'] == [] and a['head'] == 'Saved' and a['tone'] == 'ok' and a['lines'] == [f"Last saved: Day 22 · Today, {lt['time']}"] and a['help'] and e1['cursor']['day'] == 22 and e1['cursor']['ship_time'] is None, (a, av, lt))
    k_before = prod(pg); w0 = len(io(pg)['w']); sv(pg, 'save'); pg.wait_for_timeout(250); a = pg.evaluate(PROG); s = status(pg); i = ind(pg)
    ck('P Save Game pressed when nothing has changed: "Progress saved" is acknowledged (in the block and by the gear) after storage qualified, and NO new generation is written: the slot and the head are byte-identical',
       a['said'] == 'Progress saved' and a['head'] == 'Saved' and i['pill'] == 'Progress saved' and prod(pg) == k_before and len(io(pg)['w']) == w0 and s['generation'] == 1 and s['state'] == 'SAVED', (a, i, s['generation']))
    pg.click('#panel-body [data-set="lang"][data-val="zh"]'); pg.wait_for_timeout(700); az = pg.evaluate(PROG); s = status(pg)
    ck('P changing the language with Settings open redraws the block in Chinese and claims no new unsaved progress: still 已保存, the same last save, no new generation, the voyage unchanged',
       az['label'] == '保存进度' and az['head'] == '已保存' and az['lines'] == [f"上次保存：第 22 天 · 今天 {lt['time']}"] and not az['off'] and s['generation'] == 1 and s['voyage_id'] == VID and s['changed'] is not True and prod(pg) == k_before, (az, s))
    pg.click('#panel-body [data-set="lang"][data-val="en"]'); pg.wait_for_timeout(300); unsettings(pg); settle_rest(pg)
    logbook(pg); saved_gen(pg, 2)
    # the Guided Replay (a memory scene): Save Game is unavailable there
    pg.click('#scene-motion [data-id="humidity_strip"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500)
    a = panel(pg); k_replay = prod(pg)
    ck('P in the Guided Replay (memory scene, its board open) Save Game is unavailable with "Finish the current part of the replay first."', a['off'] and a['why'] == 'Finish the current part of the replay first.' and a['head'] in ('Saved', 'Last save successful') and a['lines'][-1].startswith('Last saved: Day 22'), a)
    pg.click('.cb-crew[data-crew="MAREK"]'); pg.click('.cb-slot[data-task="PROTECT_CARGO"][data-slot="1"]'); pg.wait_for_timeout(150); pg.click('[data-act="run"]'); pg.wait_for_timeout(400)
    pg.wait_for_function("!document.getElementById('cb-debrief').hidden", timeout=20000); pg.wait_for_timeout(600)
    pg.click('#cb-debrief [data-db-go]'); pg.wait_for_function("VoyageSave.status().saved && VoyageSave.status().saved.checkpoint === 'p_replay_done'", timeout=30000)
    until(pg, lambda s: s['scene'] == 'd22_wheelhouse_return' and not s['busy'] and s['hs'] and not s['dlg']); pg.wait_for_function("!document.querySelector('.stamp')", timeout=10000); settle_rest(pg)
    pg.click('#scene-motion [data-id="wheelhouse_door"]'); until(pg, lambda s: pg.evaluate("!!window.__saves.d23_brief_open")); to_bridge(pg); settle_rest(pg)
    # two saved changes one after the other: two publications, one label; then a manual save inside the quiet time
    pg.wait_for_timeout(5200); n0 = len(pg.evaluate("window.__pills")); g0 = status(pg)['generation']; t0 = pg.evaluate("performance.now()")
    take(pg, 'night_log'); settle_rest(pg); journal_read(pg, 'EV_NIGHT_LOG', 'knock', 'watch', 'Ask Sam about the knock.'); settle_rest(pg)
    pubs = [x for x in pg.evaluate("window.__pub") if x['type'] == 'save_published' and x['generation'] > g0]; new_pills = pg.evaluate("window.__pills")[n0:]; quick = pg.evaluate("performance.now()") - t0 < 9000 and (new_pills and pg.evaluate("performance.now()") - new_pills[0][0] < 5000)
    ck('P two saved changes close together (a card taken, a Journal note): the game publishes both (two generations, as before) and the gear says "Saved" once, not twice', len(pubs) == 2 and [x[1] for x in new_pills] == ['Saved'] and quick, (len(pubs), new_pills, quick))
    settings(pg); pg.wait_for_timeout(300); sv(pg, 'save'); pg.wait_for_timeout(200); a = pg.evaluate(PROG); manual_pills = pg.evaluate("window.__pills")[n0:]; unsettings(pg)
    ck('P a manual save inside that quiet time is NOT suppressed: "Progress saved" is shown by the gear and in the block', a['said'] == 'Progress saved' and [x[1] for x in manual_pills] == ['Saved', 'Progress saved'] and manual_pills[1][0] - manual_pills[0][0] < 5000, (a['said'], manual_pills))
    # the planning board, open, with an unconfirmed plan
    pg.click('.hs[data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500)
    pg.click('.cb-crew[data-crew="SAM"]'); pg.wait_for_timeout(60); pg.click('.cb-slot[data-task="HOLD2"].can-drop:not(.is-filled) >> nth=0'); pg.wait_for_timeout(150)
    settings(pg); a = prog(pg); av = pg.evaluate("Voyage.saveAvailability()"); k_b = prod(pg); w0 = len(io(pg)['w']); pg.evaluate("document.querySelector('[data-sv=save]').click()"); pg.wait_for_timeout(200); s = status(pg); unsettings(pg)
    ck('P with the planning board open and Sam placed, Save Game is unavailable with "Unconfirmed plans are not saved." (the engine reports BOARD_OPEN); pressing it asks for nothing', a['off'] and 'BOARD_OPEN' in av['all'] and a['why'] == 'Unconfirmed plans are not saved.' and a['desc'][0] == a['why'] and s['manual_waiting'] is False and prod(pg) == k_b and len(io(pg)['w']) == w0, (a, av))
    pg.click('[data-act="back"]'); to_bridge(pg); settle_rest(pg); settings(pg); a = prog(pg); sv(pg, 'save'); pg.wait_for_timeout(250); a2 = pg.evaluate(PROG); e_d = env_of(prod(pg)); unsettings(pg)
    ck('P back at rest Save Game is available again and saves; the unconfirmed plan is NOT in the save (nobody placed, plan not committed)', not a['off'] and a2['said'] == 'Progress saved' and e_d['days']['d23']['assign']['HOLD2'] == [] and e_d['days']['d23']['committed'] is False and status(pg)['state'] == 'SAVED', (a, a2['said'], e_d['days']['d23']['assign']))
    # a manual request that is genuinely deferred: Save Game was available when drawn and the game is no longer at rest when it is pressed
    settings(pg); a = prog(pg); g0 = status(pg)['generation']; pb = press_as_game_gets_busy(pg); pg.wait_for_timeout(150); a2 = pg.evaluate(PROG); s = status(pg); i = ind(pg)
    ck('P a deferred manual request (the game left its rest point between the drawing of the button and the press): accepted, remembered as manual, and answered accurately with "Will try to save at the next checkpoint", not with "saved"',
       not a['off'] and deferred(pb) and s['manual_waiting'] is True and s['state'] == 'DEFERRED' and a2['said'] == 'Will try to save at the next checkpoint' and i['pill'] == 'Will try to save at the next checkpoint' and s['generation'] == g0, (pb, a2, s, i))
    a3 = prog(pg, 600)
    ck('P … and while it waits the block claims no unsaved progress: the controller\'s own comparison had just found the game equal to the save, so it still says "Saved"; Save Game is unavailable with its reason and the waiting request is named', a3['off'] and a3['head'] == 'Saved' and s['changed'] is False and a3['why'] == 'Wait until the current scene or interaction finishes.' and a3['said'] == 'Will try to save at the next checkpoint' and 'Changes since the last save' not in json.dumps(a3), (a3, s['changed']))
    pg.evaluate("Voyage.state.busy = false"); pg.wait_for_function("!VoyageSave.status().manual_waiting", timeout=10000); pg.wait_for_timeout(200); s = status(pg); i = ind(pg); unsettings(pg)
    ck('P … and when the checkpoint comes the waiting manual request is answered as a manual one ("Progress saved"), although the delayed attempt itself runs as an automatic one', i['pill'] == 'Progress saved' and s['state'] == 'SAVED' and s['manual_waiting'] is False, (i, s['state']))
    # a confirmation sheet
    pg.click('.hs[data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500)
    for c_, tk in PLANS['A']: pg.click(f'.cb-crew[data-crew="{c_}"]'); pg.wait_for_timeout(60); pg.click(f'.cb-slot[data-task="{tk}"].can-drop:not(.is-filled) >> nth=0'); pg.wait_for_timeout(60)
    pg.click('[data-act="run"]'); pg.wait_for_timeout(250); av = pg.evaluate("Voyage.saveAvailability()"); why_sheet = pg.evaluate("(() => { const all = Voyage.saveAvailability().all; return all; })()")
    ck('P with the run-the-turn confirmation open the engine reports a blocking sheet (the gear is under it; the reason is the one Settings would show)', st(pg)['sheet'] == ['cb-confirm'] and av['ok'] is False and ('SHEET_OPEN' in av['all'] or 'BOARD_OPEN' in av['all']), av)
    pg.click('#cb-confirm [data-go]'); pg.wait_for_timeout(300)
    report_mid(pg); decide(pg, True); pg.wait_for_function("VoyageSave.status().saved && VoyageSave.status().saved.checkpoint === 'd23_1410_decided'", timeout=30000)
    until(pg, lambda s: s['dlg']); settings(pg); a = prog(pg); shot(pg, 'settings_dialogue_en_1440'); unsettings(pg)
    ck('P while a line of dialogue is up Save Game is unavailable with "Wait until the current scene or interaction finishes."; the last save shown is the 14:10 checkpoint just published (Day 23)', a['off'] and a['why'] == 'Wait until the current scene or interaction finishes.' and a['lines'][-1].startswith('Last saved: Day 23 · '), a)
    to_route_board(pg); choose_route(pg, 'SHERRARD_SOUND'); to_end_card(pg); pg.wait_for_timeout(700); recap_all = pg.evaluate("Voyage.saveAvailability().all"); close_recap(pg); s = status(pg); a = panel(pg); i = ind(pg); e_end = env_of(prod(pg))
    ck('P on the Day 23 end card Save Game is unavailable with "The day has ended. Manual saving is unavailable at this point."; what is shown as saved is what the controller established: the end-of-day checkpoint it published, with that envelope\'s time',
       a['off'] and 'END_CARD' in recap_all and a['why'] == 'The day has ended. Manual saving is unavailable at this point.' and s['saved']['checkpoint'] == 'd23_ended' and a['lines'][-1] == f"Last saved: Day 23 · {e_end['cursor']['ship_time']} ST · Today, {local(e_end['meta']['saved_at'])['time']}" and i['badge'] is None, (a, s['saved']))
    shot(pg, 'endcard_en_1440')
    keep(pg); to_day24(pg); pg.wait_for_function("VoyageSave.status().saved && VoyageSave.status().saved.checkpoint === 'd24_inner_open'", timeout=30000); pg.wait_for_timeout(400); keep(pg); i = ind(pg); CAMP_LIVE = snap(pg)['campaign']
    ck('P the Day 24 opening is saved as it begins; the label by the gear does not sit on a control: it takes no pointer events and lies below the bar', pg.evaluate("(() => { const p = document.getElementById('sv-pill'), h = document.getElementById('hud').getBoundingClientRect(); p.hidden = false; const r = p.getBoundingClientRect(), pe = getComputedStyle(p).pointerEvents; p.hidden = true; return pe === 'none' && r.top >= h.bottom - 1 && r.right <= innerWidth; })()") and not pg.errs, (i, pg.errs))
    SNAPS = sorted({s['gen']: s for s in SNAPS}.values(), key=lambda s: s['gen'])
    S_REST = snap_at(SNAPS, scene='d23_bridge', kind='rest'); S_DEC = snap_at(SNAPS, cp='d23_1410_decided'); S_ROUTE = snap_at(SNAPS, cp='d23_route_committed'); S_END = snap_at(SNAPS, cp='d23_ended'); S_D24 = snap_at(SNAPS, cp='d24_inner_open'); S_MER = snap_at(SNAPS, cp='d23_1800_meridian')
    ck('P the voyage left a published generation at every checkpoint used below (kept as bytes)', all(x is not None for x in (S_REST, S_DEC, S_MER, S_ROUTE, S_END, S_D24)), [(s['gen'], s['cp'] or s['scene']) for s in SNAPS])
    cx.close()

    # ══ C · Continue ════════════════════════════════════════════════════════════════════════════════════════════
    cx = from_keys(br, S_ROUTE); pg = page(cx); c = card(pg); h = hud(pg); e = env_of(S_ROUTE); lt = local(e['meta']['saved_at']); b = boot(pg)
    ck('C a valid save: the returning player\'s card (layout B): title and captain line, the saved voyage, Continue Voyage (primary) and New Game, then the lead and the briefing; Meet Your Crew is not offered',
       b['mode'] == 'resume' and c['returning'] and c['acts'] == ['continue', 'new'] and c['labels'] == ['Continue Voyage', 'New Game'] and not c['start'] and c['notice'] == [] and pg.evaluate("(() => { const y = s => document.querySelector('.start-card ' + s).getBoundingClientRect().top; return y('.start-sub') < y('.sv-voyage') && y('.sv-voyage') < y('.sv-actions') && y('.sv-actions') < y('.start-lead') && y('.start-lead') < y('.start-brief') && document.querySelector('[data-sv=continue]').classList.contains('btn-primary'); })()"), (c['order'], c['acts']))
    ck('C its metadata is the frozen boot record\'s and only the approved four: saved day, ship time, committed route, and the real local date and time of the save; no id, generation, checksum or hidden-world word anywhere on the card',
       c['voyage'] == ['Day 23', f"{e['cursor']['ship_time']} ST", 'Route: Sherrard Sound'] and c['when'] == f"Last saved {lt['date']}, {lt['time']}" and e['cursor']['route'] == 'SHERRARD_SOUND' and not any(w in c['text'] for w in INTERNAL), (c['voyage'], c['when'], lt))
    ck('C the top bar is quiet on this page too: the saved voyage is not installed to fill it (nothing started, opening scene behind the card)', h['quiet'] and h['buttons'] == ['btn-sound', 'btn-settings'] and not pg.evaluate("Voyage.state.started") and pg.evaluate("Voyage.persistent.route_id == null"), h)
    settings(pg); pg.click('#panel-body [data-set="lang"][data-val="zh"]'); pg.wait_for_timeout(250); unsettings(pg); cz = card(pg); ltz = local(e['meta']['saved_at'], True)
    ck('C the language is changed before continuing: the same save in Chinese (第 23 天, 船时, the route\'s Chinese name, 上次保存 with the Chinese date); nothing was written by it', cz['labels'] == ['继续航程', '开始新航程'] and cz['voyage'][0] == '第 23 天' and cz['voyage'][1] == f"船时 {e['cursor']['ship_time']}" and cz['voyage'][2].startswith('航线：') and 'Sherrard' in cz['voyage'][2] and cz['when'] == f"上次保存：{ltz['date']} {ltz['time']}" and prod(pg) == S_ROUTE, (cz['voyage'], cz['when']))
    shot(pg, 'continue_zh_1440')
    pg.evaluate("Voyage.state.onboarding['coach:off'] = true")
    busy = pg.evaluate("(() => { const b = document.querySelector('[data-sv=continue]'); b.click(); const c1 = document.querySelector('[data-sv=continue]'), n = document.querySelector('[data-sv=new]'); const r = { text: c1.innerText, off: c1.getAttribute('aria-disabled'), newOff: n.getAttribute('aria-disabled') }; c1.click(); n.click(); c1.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return r; })()")
    pg.wait_for_function("Voyage.state.started === true", timeout=60000); pg.wait_for_timeout(900); a = snap(pg); sr = events(pg, 'session_resume', 'session_start'); i = ind(pg); h = hud(pg)
    ck('C Continue Voyage pressed (and pressed again, and New Game pressed after it): one restore. The button says "正在打开航程…" and every start action is off at once; one session_start (resumed) and one session_resume; no sheet opened',
       busy == {'text': '正在打开航程…', 'off': 'true', 'newOff': 'true'} and [x['type'] for x in sr] == ['session_start', 'session_resume'] and sr[0]['resumed'] is True and not pg.query_selector('#sv-sheet') and not pg.errs, (busy, [x['type'] for x in sr], pg.errs))
    ck('C an English save continued in Chinese: the scene, checkpoint, world, ledger and route are the saved ones; the bar is live again with the saved day; "从第 23 天 · 船时 … 继续" is shown without covering anything',
       a['scene'] == e['cursor']['scene'] and sr[1]['cursor']['checkpoint'] == 'd23_route_committed' and pg.evaluate("VoyageWorld.hold2") == e['world']['hold2'] and a['ledger'] == [t['id'] for t in e['transactions']] and pg.evaluate("Voyage.persistent.route_id") == 'SHERRARD_SOUND' and not a['active']
       and not h['quiet'] and '第 23 天' in h['when'] and i['pill'] == f"从第 23 天 · 船时 {e['cursor']['ship_time']} 继续" and i['tone'] == 'info' and pg.evaluate("getComputedStyle(document.getElementById('sv-pill')).pointerEvents") == 'none' and pg.evaluate("document.getElementById('start').hidden"), (a['scene'], i, h['when']))
    to_end_card(pg); a = snap(pg)
    ck('C the continuation is not blocked: the lines that follow the checkpoint are played through to the Day 23 end card with the label up; the day ends once', a['ended'] and a['ev'].count('slice_end') == 1 and not pg.errs, (a['ev'].count('slice_end'), pg.errs))
    cx.close()
    cx = from_keys(br, S_D24); pg = page(cx); c = card(pg); e = env_of(S_D24); cont(pg, 1500); a = snap(pg)
    ck('C a Day 24 save: the card says Day 24 with the route; Continue restores under the Campaign State (active, the saved state, the Day 24 scene), announced once as a restore, with no second handoff',
       c['voyage'][0] == 'Day 24' and c['voyage'][-1] == 'Route: Sherrard Sound' and a['active'] and a['scene'] == 'd24_inner' and a['campaign'] == CAMP_LIVE and e['authority'] == 'CAMPAIGN' and a['win'] == [['voyage:campaign', 'RESTORE'], ['voyage:restored', None]] and 'scene_enter' not in a['ev'] and prod(pg) == S_D24 and not pg.errs, (c['voyage'], a['win'], a['active'], a['scene'], a['campaign'] == CAMP_LIVE, prod(pg) == S_D24, pg.errs))
    cx.close()
    # a Chinese-made save continued in English
    cx = ctx(br); put(cx, {}); pg = page(cx, lang='zh'); wheelhouse(pg); saved_gen(pg, 1); K_ZH = prod(pg); cx.close()
    cx = from_keys(br, K_ZH); pg = page(cx); c = card(pg); cont(pg); settle_rest(pg)
    # [R3a] Opening Settings is itself a logged event: the comparison evidence becomes unknown (changed null) until the
    # coordinator has compared again, about 350 ms later; the block is redrawn by its own 400 ms timer. Reading the block
    # a fixed time after opening raced those two timers. It is now read from a redraw made AFTER the coordinator's state
    # has been verified (changed false, nothing pending): that state must say "Saved". The other half of the distinction
    # (changed null with a successful save behind it: "Last save successful") is checked where that state is stable, in
    # X1 below (the plan board open), and is not accepted here.
    w = panel_when(pg, False); a = w['prog']
    ck('C a Chinese-made save continued in English: offered and restored in English (the save keeps no text); Settings shows it as saved with its own day (read once the coordinator has compared the game with the save: changed false, nothing pending: "Saved")', env_of(K_ZH)['meta']['lang_at_save'] == 'zh' and c['voyage'][0] == 'Day 22' and c['labels'][0] == 'Continue Voyage' and pg.evaluate("Voyage.state.scene") == 'd22_wheelhouse' and (w['changed'], w['pending'], w['state']) == (False, False, 'SAVED') and a['head'] == 'Saved' and a['lines'][0].startswith('Last saved: Day 22 · ') and prod(pg) == K_ZH and not pg.errs, (c['voyage'], w))
    cx.close()
    # a restore that fails late (after the end card is up): back to the refusal screen, not to another scene
    cx = from_keys(br, S_END); pg = page(cx); pg.evaluate("() => { document.getElementById('cb-recap').remove(); }"); navs = []; pg.on('framenavigated', lambda f: navs.append(f.url) if f == pg.main_frame else None)
    with pg.expect_navigation(timeout=30000): sv(pg, 'continue')
    pg.wait_for_timeout(1200); b = boot(pg); c = card(pg); h = hud(pg)
    ck('C a restore refused late: the existing refusal-and-reload brings the page back to the start card as a refused save (RESUME_REFUSED): the notice, New Game and Play Without Saving, NO Continue, quiet bar, nothing started, and the page reloaded once, not in a loop',
       b['mode'] == 'fresh' and b['reason'] == 'RESUME_REFUSED' and c['acts'] == ['new', 'nosave'] and 'continue' not in json.dumps(c['acts']) and c['notice'] and c['notice'][0].startswith('This saved voyage cannot be continued Continue Voyage did not work: the save could not be restored.') and h['quiet'] and not pg.evaluate("Voyage.state.started") and len(navs) == 1 and prod(pg) == S_END, (b['reason'], c['acts'], c['notice'], navs))
    ck('C … and it does not promise that nothing was changed: it says only what the boot read established, that the save is still on the device', 'Nothing was changed' not in c['text'] and 'The save is still on this device. It has not been deleted.' in c['notice'][0], c['notice'])
    cx.close()

    # ══ N · New Game ════════════════════════════════════════════════════════════════════════════════════════════
    cx = from_keys(br, S_ROUTE); pg = page(cx); e = env_of(S_ROUTE); lt = local(e['meta']['saved_at']); w0 = io(pg)['w']
    pg.focus('[data-sv=new]'); pg.keyboard.press('Enter'); pg.wait_for_timeout(150)
    sh = pg.evaluate("(() => { const s = document.getElementById('sv-sheet'); return { role: s.getAttribute('role'), modal: s.getAttribute('aria-modal'), title: document.getElementById(s.getAttribute('aria-labelledby')).innerText, body: document.getElementById(s.getAttribute('aria-describedby')).innerText.replace(/\\s+/g, ' '), focus: document.activeElement.dataset.sv, buttons: [...s.querySelectorAll('button')].map(b => b.innerText), inert: [document.getElementById('hud').inert, document.getElementById('frame').inert] }; })()")
    ck('N New Game opens the confirmation sheet (a modal dialog): it names the voyage that would be replaced (day, ship time, real save time), and Cancel has the focus',
       sh['role'] == 'dialog' and sh['modal'] == 'true' and sh['title'] == 'Start a new voyage?' and sh['body'] == f"Your saved voyage will be replaced. This cannot be undone. Replaces: Day 23 · {e['cursor']['ship_time']} ST · last saved {lt['date']}, {lt['time']}" and sh['focus'] == 'ng-cancel' and sh['buttons'] == ['Cancel', 'Replace and start new'] and sh['inert'] == [True, True], sh)
    seq = []
    for k in ('Tab', 'Tab', 'Shift+Tab', 'Tab', 'Tab'): pg.keyboard.press(k); seq.append(pg.evaluate("document.activeElement.dataset.sv || document.activeElement.id || document.activeElement.tagName"))
    ck('N focus stays inside the sheet: Tab and Shift+Tab move between its two buttons only', seq == ['ng-go', 'ng-cancel', 'ng-go', 'ng-cancel', 'ng-go'], seq)
    shot(pg, 'newgame_sheet_en_1440')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(120); after_esc = pg.evaluate("({ sheet: !!document.getElementById('sv-sheet'), focus: document.activeElement.dataset.sv, inert: [document.getElementById('hud').inert, document.getElementById('frame').inert], panel: !document.getElementById('panel').hidden })")
    sv(pg, 'new'); pg.wait_for_timeout(100); sv(pg, 'ng-cancel'); pg.wait_for_timeout(100); after_cancel = pg.evaluate("({ sheet: !!document.getElementById('sv-sheet'), focus: document.activeElement.dataset.sv })")
    ck('N Escape and Cancel close the sheet, give the focus back to New Game, and write no save key: the slot and the head are byte-identical and Continue is still offered', after_esc == {'sheet': False, 'focus': 'new', 'inert': [False, False], 'panel': False} and after_cancel == {'sheet': False, 'focus': 'new'} and prod(pg) == S_ROUTE and io(pg)['w'] == w0 and card(pg)['acts'] == ['continue', 'new'], (after_esc, after_cancel, io(pg)['w']))
    sv(pg, 'new'); pg.wait_for_timeout(100)
    with pg.expect_navigation(timeout=30000): pg.evaluate("() => { const b = document.querySelector('[data-sv=ng-go]'); b.click(); b.click(); b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); window.__after = { heads: window.__headw.slice(), sheet: !!document.getElementById('sv-sheet'), acts: [...document.querySelectorAll('.sv-actions button')].map(x => x.dataset.sv + ':' + x.getAttribute('aria-disabled')) }; try { sessionStorage.setItem('t.after', JSON.stringify(window.__after)); } catch (e) {} }")
    pg.wait_for_timeout(700); aft = json.loads(pg.evaluate("sessionStorage.getItem('t.after')")); k = prod(pg); hd = json.loads(k[HEAD]); b = boot(pg); c = card(pg)
    ck('N the destructive button pressed twice: ONE replacement (one head written, a new voyage with no generation), the start actions off while the page starts again; the page then reloads into a first-time card with Meet Your Crew and no Continue',
       len(aft['heads']) == 1 and not aft['sheet'] and aft['acts'] == ['continue:true', 'new:true'] and hd['voyage_id'] != VID and hd['voyage_id'] == json.loads(aft['heads'][0])['voyage_id'] and hd['generation'] == 0 and hd['current'] is None and b['reason'] == 'NEW_VOYAGE' and c['start'] and c['acts'] == [] and not c['returning'], (aft, hd, b['reason']))
    pg.reload(); pg.wait_for_timeout(500); c2 = card(pg)
    ck('N the replaced voyage is not brought back: its bytes are still in the slots but nothing offers them, also after another reload; a healthy save leaves no kept copy', c2['start'] and c2['acts'] == [] and k[A] == S_ROUTE[A] and k[B_] == S_ROUTE[B_] and k[KEPT] is None and boot(pg)['mode'] == 'fresh', (c2['acts'], k[KEPT]))
    begin(pg); pg.wait_for_function("!!Voyage.ambient.run", timeout=30000); pg.wait_for_timeout(300); pg.click('#ambient .amb-x'); saved_gen(pg, 1); e2 = env_of(prod(pg))
    ck('N the new voyage is played and saved under its own identity, from Day 22', e2['meta']['voyage_id'] == hd['voyage_id'] and e2['meta']['generation'] == 1 and e2['cursor']['day'] == 22, e2['meta'])
    cx.close()
    # the kept-copy contract
    def newer(en): en['save_version'] = 2
    def badworld(en): en['world']['hold2'] = 'NOPE'
    K_NEW = seal(S_ROUTE, cur_slot(S_ROUTE), newer); K_INV = seal(S_ROUTE, cur_slot(S_ROUTE), badworld)
    for label, keys, cls, line in (('a newer version', K_NEW, 'INCOMPATIBLE', 'This voyage was saved by a newer version of Northlight. This version cannot restore it.'), ('an invalid save', K_INV, 'INVALID', 'The save did not pass this version’s checks, so it was not restored.')):
        cx = from_keys(br, keys); pg = page(cx); b = boot(pg); c = card(pg); sv(pg, 'new'); pg.wait_for_timeout(100); body = pg.evaluate("document.getElementById('sv-sheet-d').innerText.replace(/\\s+/g, ' ')")
        with pg.expect_navigation(timeout=30000): sv(pg, 'ng-go')
        pg.wait_for_timeout(600); k = prod(pg); kept = json.loads(k[KEPT] or '{}')
        ck(f'N {label} ({cls}): the notice says why, the sheet explains that a copy is set aside first and that nothing is replaced if the copy cannot be made; confirming keeps the refused save byte for byte and only then replaces the head',
           b['cls'] == cls and c['acts'] == ['new', 'nosave'] and line in c['notice'][0] and 'a copy of the existing save is set aside on this device. If the copy cannot be made, nothing is replaced. The copy cannot be opened from the game.' in body and 'This version of Northlight cannot safely restore the existing save.' in body
           and kept.get('save') == keys[cur_slot(keys)] and kept.get('head') == keys[HEAD] and kept.get('class') == cls and json.loads(k[HEAD])['generation'] == 0 and boot(pg)['reason'] == 'NEW_VOYAGE' and card(pg)['start'], (b['cls'], c['notice'], body, kept.get('class')))
        cx.close()
    cx = from_keys(br, K_NEW); pg = page(cx); sv(pg, 'new'); pg.evaluate("() => { window.__fault.set['northlight.save.kept'] = { mode: 'throw', n: -1 }; }"); sv(pg, 'ng-go'); pg.wait_for_timeout(300); c = card(pg)
    ck('N if the kept copy cannot be made nothing is replaced: "Nothing was replaced", the reason the save cannot be continued, New Game and Play Without Saving again, no Continue; the head and both slots are byte-identical and the page did not reload',
       c['notice'] and c['notice'][0].startswith('Nothing was replaced A copy of the existing save could not be set aside on this device, so the save was left exactly as it was.') and 'newer version' in c['notice'][0] and c['acts'] == ['new', 'nosave'] and prod(pg) == K_NEW and boot(pg)['cls'] == 'INCOMPATIBLE' and pg.evaluate("document.activeElement.dataset.sv") == 'new', (c['notice'], c['acts']))
    shot(pg, 'kept_failed_en_1440'); cx.close()
    # another page changed the save after this one opened
    cx = from_keys(br, S_ROUTE); pg = page(cx); pg2 = page(cx); sv(pg2, 'new')
    with pg2.expect_navigation(timeout=30000): sv(pg2, 'ng-go')
    pg2.wait_for_timeout(400); k_other = prod(pg2); sv(pg, 'new'); pg.wait_for_timeout(100); sv(pg, 'ng-go'); pg.wait_for_timeout(300); c = card(pg)
    ck('N the save was replaced in another tab after this page opened: this page\'s confirmed New Game is refused ("This save has changed … Nothing was replaced"), only Reload is offered (no Continue, no New Game, no Play Without Saving), and the other tab\'s voyage is untouched',
       c['notice'][0].startswith('This save has changed The saved voyage was changed in another tab or window after this page opened. Nothing was replaced.') and c['acts'] == ['reload'] and c['tone'] == ['caution'] and prod(pg) == k_other and not c['start'], (c['notice'], c['acts']))
    with pg.expect_navigation(timeout=30000): sv(pg, 'reload')
    pg.wait_for_timeout(500); ck('N … Reload shows the start screen for what is there now (the other tab\'s new voyage: a first-time card)', boot(pg)['reason'] == 'NEW_VOYAGE' and card(pg)['start'] and card(pg)['acts'] == [], boot(pg)['reason'])
    cx.close()
    # a replacement whose outcome cannot be read back
    for label, fault in (('the head was written but could not be read back', "window.__fault.get['northlight.save.head'] = { n: 2, skip: 1 }"), ('the head was not written and could not be read back', "window.__fault.set['northlight.save.head'] = { mode: 'drop', n: 1 }; window.__fault.get['northlight.save.head'] = { n: 2, skip: 1 }")):
        cx = from_keys(br, S_ROUTE); pg = page(cx); sv(pg, 'new'); pg.evaluate("() => { %s; }" % fault); sv(pg, 'ng-go'); pg.wait_for_timeout(300); c = card(pg); shot(pg, 'uncertain_newgame_en_1440'); s = status(pg); w_unc = pg.evaluate("window.__io.w.slice()"); runs0 = pg.evaluate(RUNS_JS); foc = pg.evaluate("document.activeElement.dataset.sv"); settings(pg); nop = pg.evaluate(PROG); unsettings(pg)
        ck(f'N uncertain replacement [{label}]: the pending notice ("The new voyage could not be confirmed"), and ONLY Check and Finish Request: no Continue, no New Game, no Play Without Saving, no Meet Your Crew; the bar stays quiet',
           c['notice'][0].startswith('The new voyage could not be confirmed You confirmed a new voyage.') and c['acts'] == ['check'] and c['labels'] == ['Check and Finish Request'] and not c['start'] and c['tone'] == ['caution'] and s['head'] == 'UNCERTAIN' and hud(pg)['quiet'] and nop is None and foc == 'check', (c['acts'], c['start'], c['tone'], s['head'], nop, foc))
        sv(pg, 'check'); pg.wait_for_timeout(250); c2 = card(pg)
        ck(f'N uncertain replacement [{label}]: still unreadable: it says so ("It still could not be checked") and still offers only the one action; nothing was written meanwhile and no run record left the page', c2['acts'] == ['check'] and 'It still could not be checked. Try again in a moment.' in c2['notice'][0] and pg.evaluate("window.__io.w.slice()") == w_unc and pg.evaluate(RUNS_JS) == runs0 and status(pg)['head'] == 'UNCERTAIN', (c2['notice'], c2['acts']))
        pg.evaluate("() => { try { sessionStorage.setItem('t.heads', JSON.stringify(window.__headw)); } catch (e) {} }")
        with pg.expect_navigation(timeout=30000): pg.evaluate("() => { const b = document.querySelector('[data-sv=check]'); const n = window.__headw.length; b.click(); try { sessionStorage.setItem('t.heads', JSON.stringify(window.__headw)); } catch (e) {} b.click(); }")
        pg.wait_for_timeout(600); heads = json.loads(pg.evaluate("sessionStorage.getItem('t.heads')")); hd = json.loads(prod(pg)[HEAD])
        ck(f'N uncertain replacement [{label}]: Check and Finish Request finishes the SAME request: every head text this page wrote is the same one (one voyage identity), that voyage is the one now in storage, and the page reloads into a first-time card',
           len(set(heads)) == 1 and len(heads) == (1 if 'was written' in label else 2) and json.loads(heads[0])['voyage_id'] == hd['voyage_id'] and hd['generation'] == 0 and boot(pg)['reason'] == 'NEW_VOYAGE' and card(pg)['start'] and card(pg)['acts'] == [], (len(heads), hd['voyage_id']))
        cx.close()
    cx = from_keys(br, S_ROUTE); pg = page(cx); sv(pg, 'new'); pg.evaluate("() => { window.__fault.set['northlight.save.head'] = { mode: 'drop', n: 1 }; }"); sv(pg, 'ng-go'); pg.wait_for_timeout(300); c = card(pg)
    ck('N a replacement that was certainly NOT written: "The new voyage was not started. Nothing was replaced. You can try again.", the save byte-identical, and the ordinary choices (Continue Voyage, New Game) are back', c['notice'][0] == 'The new voyage was not started Nothing was replaced. You can try again.' and c['acts'] == ['continue', 'new'] and prod(pg) == S_ROUTE and status(pg)['head'] == 'VERIFIED', (c['notice'], c['acts']))
    cx.close()

    # ══ R · refused saves, and Play Without Saving ══════════════════════════════════════════════════════════════
    cur, oth = cur_slot(S_ROUTE), other_slot(S_ROUTE)
    def foreign(en): en['meta']['voyage_id'] = 'nv-' + 'z' * 16
    hbad = dict(S_ROUTE); hbad[HEAD] = '{"voyage_id":'
    REF = [('damaged, no earlier generation', {**S_ROUTE, cur: S_ROUTE[cur][:-40], oth: None}, 'DAMAGE', 'NO_USABLE_GENERATION', 'This version of Northlight cannot safely restore the save on this device: the save data is damaged.'),
           ('the head is missing', {**S_ROUTE, HEAD: None}, 'DAMAGE', 'HEAD_MISSING', 'Save data was found on this device, but the record of which voyage is current is missing or unreadable.'),
           ('the head is unreadable', hbad, 'DAMAGE', 'HEAD_UNREADABLE', 'Save data was found on this device, but the record of which voyage is current is missing or unreadable.'),
           ('a newer version', K_NEW, 'INCOMPATIBLE', 'SAVE_VERSION_NEWER', 'This voyage was saved by a newer version of Northlight.'),
           ('an invalid world', K_INV, 'INVALID', 'WORLD_INVALID', 'The save did not pass this version’s checks, so it was not restored.'),
           ('a foreign generation', seal(S_ROUTE, cur, foreign), 'FOREIGN', 'FOREIGN_GENERATION', 'The save data on this device does not belong to the voyage recorded as current, so it was not loaded.')]
    for label, keys, cls, reason, line in REF:
        cx = from_keys(br, keys); pg = page(cx); b = boot(pg); c = card(pg)
        ck(f'R {label} ({cls} / {reason}): the approved notice with the reason, then New Game and Play Without Saving with what each does; no Continue, no Meet Your Crew; the save is byte-identical',
           b['cls'] == cls and b['reason'] == reason and c['returning'] and c['acts'] == ['new', 'nosave'] and c['labels'] == ['New Game', 'Play Without Saving'] and not c['start'] and c['tone'] == ['problem'] and c['notice'][0].startswith('This saved voyage cannot be continued ' + line) and c['notice'][0].endswith('The existing save has not been deleted or changed.')
           and c['choice'] == 'New Game replaces the existing save, after you confirm.\nPlay Without Saving keeps the existing save. Progress in that session is not saved.' and prod(pg) == keys and not pg.errs, (b['cls'], b['reason'], c['notice'], c['acts'], pg.errs))
        if cls == 'DAMAGE' and reason == 'NO_USABLE_GENERATION':
            sv(pg, 'new'); pg.wait_for_timeout(100); body = pg.evaluate("document.getElementById('sv-sheet-d').innerText.replace(/\\s+/g, ' ')"); pg.keyboard.press('Escape')
            ck('R … for damaged data the sheet promises no kept copy (the contract keeps one only for an incompatible or invalid save)', 'copy' not in body and body.startswith('This version of Northlight cannot safely restore the existing save.'), body)
            shot(pg, 'refused_damaged_en_1440')
        if reason == 'HEAD_MISSING':
            pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); w0 = io(pg)['w']; sv(pg, 'nosave'); pg.wait_for_function("!!Voyage.ambient.run", timeout=30000); pg.wait_for_timeout(1000); i = ind(pg); s = status(pg)
            ck('R Play Without Saving starts the ordinary fresh game on that page (the existing Start), with saving off: the bar is live, "Not saving" is said once by the gear and the gear carries a standing mark with the same words',
               pg.evaluate("Voyage.state.started") and pg.evaluate("Voyage.state.scene") == 'd22_wheelhouse' and s['state'] == 'DISABLED' and s['enabled'] is False and i['pill'] == 'Not saving' and i['badge'] == 'Not saving' and i['mark'] == 'quiet' and not hud(pg)['quiet'], (s['state'], s['reason'], i))
            pg.click('#ambient .amb-x'); pg.wait_for_function("!Voyage.state.busy && !Voyage.ambient.run", timeout=20000); pg.wait_for_timeout(5200); i2 = ind(pg); settings(pg); a = prog(pg); pg.evaluate("document.querySelector('[data-sv=save]').click()"); pg.wait_for_timeout(200); unsettings(pg)
            ck('R … Settings says so too: "Not saving. You chose to play without saving. The existing save is kept as it was; progress on this page is not saved."; Save Game is unavailable and asks for nothing; the label has gone, the mark stays',
               a['off'] and a['head'] == 'Not saving' and a['lines'] == ['You chose to play without saving. The existing save is kept as it was; progress on this page is not saved.'] and not a['help'] and a['why'] is None and i2['pill'] is None and i2['badge'] == 'Not saving', (a, i2))
            logbook_ok = True
            try: pg.click('#scene-motion [data-id="logbook"]'); until(pg, lambda s: s['scene'] == 'd22_logbook' and not s['busy'] and s['hs'] and not s['dlg']); pg.wait_for_timeout(900)
            except Exception as ex: logbook_ok = str(ex)[:120]
            s2 = status(pg)
            ck('R … and the session never starts saving later: after more play the status is still disabled, no save key was written by this page, and the historical save keys are byte-identical', logbook_ok is True and s2['state'] == 'DISABLED' and s2['voyage_id'] is None and io(pg)['w'] == w0 and prod(pg) == keys and ind(pg)['pill'] is None, (logbook_ok, s2['state'], io(pg)['w']))
            shot(pg, 'not_saving_en_1440')
        cx.close()
    def camp99(en): en['campaign']['version'] = 99
    keys = seal(S_D24, cur_slot(S_D24), camp99); cx = from_keys(br, keys); pg = page(cx); c0 = card(pg)
    with pg.expect_navigation(timeout=30000): sv(pg, 'continue')
    pg.wait_for_timeout(900); b = boot(pg); c = card(pg)
    ck('R a save whose content this build does not have (found only by the full validation at Continue): offered, refused before anything is applied, and the page comes back as a refused save saying so; nothing started; byte-identical',
       c0['acts'] == ['continue', 'new'] and b['reason'] == 'RESUME_REFUSED' and b['cls'] == 'INCOMPATIBLE' and c['acts'] == ['new', 'nosave'] and 'The save refers to something this version of the game does not have, so it was not restored.' in c['notice'][0] and not pg.evaluate("Voyage.state.started") and prod(pg) == keys, (b['reason'], b['cls'], c['notice']))
    cx.close()
    cx = from_keys(br, {**S_ROUTE, cur: S_ROUTE[cur][:-40]}); pg = page(cx); b = boot(pg); c = card(pg); e_old = env_of(S_ROUTE, oth); lt = local(e_old['meta']['saved_at'])
    ck('R the published generation is damaged and an earlier one of the same voyage is whole: the recovery notice, and the card shows the RECOVERED save point (its own day, ship time and save time), with Continue and New Game; no slot or generation is named',
       b['mode'] == 'resume' and b['recovered'] and c['notice'] == ['The latest save point could not be loaded An earlier save point of the same voyage is available. Progress made after it is not included in the recovered save.'] and c['tone'] == ['caution'] and c['acts'] == ['continue', 'new']
       and c['voyage'][:2] == [f"Day {e_old['cursor']['day']}", f"{e_old['cursor']['ship_time']} ST"] and c['when'] == f"Last saved {lt['date']}, {lt['time']}" and not any(w in c['text'] for w in INTERNAL + ['slot']), (c['notice'], c['voyage'], c['when']))
    shot(pg, 'recovered_en_1440'); cont(pg, 1200); s = status(pg); a = panel(pg)
    ck('R … continued: the last save shown in Settings is the recovered generation\'s (not the damaged one the head names), and the damaged slot was not repaired by continuing', s['saved']['generation'] == e_old['meta']['generation'] and s['saved']['recovered'] is True and s['saved']['saved_at'] == e_old['meta']['saved_at'] and a['lines'][-1].startswith(f"Last saved: Day {e_old['cursor']['day']} · {e_old['cursor']['ship_time']} ST · ") and prod(pg)[oth] == S_ROUTE[oth], (s['saved'], a['lines']))
    cx.close()
    cx = ctx(br); pg = page(cx, fault={'set': {'northlight.save.probe': {'mode': 'throw', 'n': -1}}}); b = boot(pg); c = card(pg)
    ck('R the browser keeps nothing: a calm note above the ordinary Meet Your Crew (no modal, no Continue, no New Game); the game can be played', b['reason'] == 'STORAGE_UNAVAILABLE' and c['start'] and c['acts'] == [] and c['tone'] == ['info'] and c['notice'][0].startswith('Progress cannot be saved right now This browser is not letting the game store anything') and not c['returning'], (b['reason'], c['notice']))
    begin(pg); pg.wait_for_function("!!Voyage.ambient.run", timeout=30000); pg.wait_for_timeout(400); pg.click('#ambient .amb-x'); pg.wait_for_function("!Voyage.state.busy && !Voyage.ambient.run", timeout=20000); a = panel(pg); i = ind(pg)
    ck('R … in play: "Not saving. This browser is not letting the game store anything. Progress on this page is not saved."; Save Game unavailable; a mark on the gear; nothing blocks the game', a['off'] and a['head'] == 'Not saving' and a['lines'] == ['This browser is not letting the game store anything. Progress on this page is not saved.'] and i['badge'] == 'Not saving' and st(pg)['hs'] > 0 and not pg.errs, (a, i))
    cx.close()

    cx = from_keys(br, S_ROUTE); pg = page(cx, fault={'get': {'northlight.save.head': {'n': -1, 'skip': 0}}}); b = boot(pg); c = card(pg)
    ck('R the boot read itself fails (storage cannot be read): generic, accurate words ("Saved progress is unavailable … could not check this device for a saved voyage"), nothing said about what a save contains, no Continue and no New Game, Meet Your Crew works; the save is byte-identical',
       b['reason'] == 'BOOT_ERROR' and b['saving'] == {'enabled': False, 'reason': 'BOOT_ERROR'} and c['start'] and c['acts'] == [] and c['voyage'] is None and c['notice'] == ['Saved progress is unavailable The game could not check this device for a saved voyage. You can still play; progress on this page is not saved.'] and prod(pg) == S_ROUTE and io(pg)['w'] == ['northlight.save.probe'], (b['reason'], c['notice'], io(pg)['w']))
    cx.close()

    # ══ S · failure, uncertainty and the stale writer ═══════════════════════════════════════════════════════════
    e_rest = env_of(S_REST); lt = local(e_rest['meta']['saved_at']); LAST = f"Last saved: Day 23 · {e_rest['cursor']['ship_time']} ST · " + (f"Today, {lt['time']}" if lt['today'] else f"{lt['date']}, {lt['time']}")
    def rest_page(keys=None, **kw):
        cx = from_keys(br, keys or S_REST, **kw); pg = page(cx); cont(pg); to_bridge(pg); settle_rest(pg); pg.wait_for_timeout(4700); return cx, pg      # the "Continuing from …" label has gone
    cx, pg = rest_page(); g0 = status(pg)['generation']; n0 = len(pg.evaluate("window.__pills"))
    pg.evaluate("() => { window.__fault.set['northlight.save.A'] = { mode: 'throw', n: -1 }; window.__fault.set['northlight.save.B'] = { mode: 'throw', n: -1 }; }"); take(pg, 'night_log'); pg.wait_for_timeout(1300); s = status(pg); i = ind(pg); a = panel(pg)
    ck('S a save that fails (the browser refuses the write and says it is out of room): "Progress not saved" stands by the gear with a mark on it, and no success is shown at any point', s['state'] == 'FAILED' and i['pill'] == 'Progress not saved' and i['tone'] == 'problem' and i['badge'] == 'Progress not saved' and i['mark'] == 'problem' and 'Saved' not in [x[1] for x in pg.evaluate("window.__pills")[n0:]], (s['reason'], i))
    ck('S … Settings: "Progress not saved", that the browser reported no room (it did), that the earlier save is still there (the failed attempt had just found it whole and wrote nothing over it), and the last save: still the one loaded, not advanced; Try again is offered',
       a['head'] == 'Progress not saved' and a['tone'] == 'problem' and a['lines'] == ['The browser reported that it has no room left for the save.', 'The last save did not succeed. Your earlier save is still there.', LAST] and a['acts'] == ['retry:Try again'] and not a['off'] and s['failure'] == {'reason': 'SLOT_WRITE_EXCEPTION', 'earlier_intact': True, 'quota': True} and s['saved']['generation'] == g0 and prod(pg) == S_REST, (a, s['failure'], s['saved']))
    pg.wait_for_timeout(2500); i2 = ind(pg); shot(pg, 'failed_en_1440')
    ck('S … the warning does not go away by itself', i2['pill'] == 'Progress not saved' and i2['badge'] == 'Progress not saved', i2)
    settings(pg); pg.wait_for_timeout(300); shot(pg, 'failed_settings_en_1440'); pg.evaluate("() => { window.__fault.set = {}; }"); sv(pg, 'retry'); pg.wait_for_timeout(300); a = pg.evaluate(PROG); s = status(pg); i = ind(pg); unsettings(pg)
    ck('S Try again, once storage works: the save is published (a new generation), acknowledged with "Progress saved", and the warning and the mark are gone', s['state'] == 'SAVED' and s['generation'] == g0 + 1 and a['said'] == 'Progress saved' and a['head'] == 'Saved' and a['acts'] == [] and i['badge'] is None and i['pill'] == 'Progress saved', (s['state'], a, i))
    cx.close()
    cx, pg = rest_page(); pg.evaluate("() => { const o = window.__fault.set; o['northlight.save.A'] = { mode: 'drop', n: -1 }; o['northlight.save.B'] = { mode: 'drop', n: -1 }; }"); take(pg, 'night_log'); pg.wait_for_timeout(1300); s = status(pg); a = panel(pg)
    ck('S a write that fails without a stated reason (it simply did not hold): no claim about room; "The last save did not succeed. Your earlier save is still there."', s['state'] == 'FAILED' and s['failure']['quota'] is False and a['lines'] == ['The last save did not succeed. Your earlier save is still there.', LAST], (s['failure'], a['lines']))
    cx.close()
    cx, pg = rest_page(); g0 = status(pg)['generation']; n0 = len(pg.evaluate("window.__pills")); pg.evaluate("() => { window.__fault.get['northlight.save.head'] = { n: -1, skip: 1 }; }"); take(pg, 'night_log'); pg.wait_for_timeout(1300); s = status(pg); i = ind(pg); a = panel(pg)   # the head stays unreadable for now: every later attempt finds the outcome still unknown
    ck('S the head was written but could not be read back (PUBLICATION_UNCERTAIN): presented as unverified: "Save not confirmed … could not confirm whether the last save was written", NOT as saved, NOT as not saved and NOT as "the earlier save is still there"; the last save shown is not advanced',
       s['state'] == 'FAILED' and s['reason'] == 'PUBLICATION_UNCERTAIN' and s['head'] == 'UNCERTAIN' and i['pill'] == 'Save not confirmed' and a['head'] == 'Save not confirmed' and a['lines'] == ['The game could not confirm whether the last save was written. It checks again the next time it saves.', LAST] and 'still there' not in json.dumps(a) and s['saved']['generation'] == g0 and 'Saved' not in [x[1] for x in pg.evaluate("window.__pills")[n0:]], (s['reason'], a, i))
    pg.evaluate("() => { window.__fault.get = {}; }"); settings(pg); pg.wait_for_timeout(200); sv(pg, 'save'); pg.wait_for_timeout(300); a = pg.evaluate(PROG); s = status(pg); unsettings(pg)
    ck('S … Save Game then reconciles it from storage: the generation that had in fact been written is adopted (not written twice) and the last save moves to that envelope', s['state'] == 'SAVED' and s['generation'] == g0 + 1 and json.loads(prod(pg)[HEAD])['generation'] == g0 + 1 and a['head'] == 'Saved' and s['saved']['saved_at'] == env_of(prod(pg))['meta']['saved_at'] and len([x for x in pg.evaluate("window.__pub") if x['type'] == 'save_published' and x['generation'] == g0 + 1]) == 1 and ind(pg)['badge'] is None, (s['state'], s['generation'], a))
    cx.close()
    # the generation this page protects is damaged while it plays
    cx, pg = rest_page(); kcur = cur_slot(S_REST); pg.evaluate("([k, v]) => { Storage.prototype.setItem.call(localStorage, k, v); }", [kcur, S_REST[kcur][:-30]]); k_dmg = prod(pg); take(pg, 'night_log'); pg.wait_for_timeout(1300); s = status(pg); a = panel(pg); i = ind(pg)
    ck('S the save on the device is damaged during play: saving fails closed (nothing is written, the remaining earlier copy is untouched); Settings says the save could not be checked and that nothing was written over it, offers the reload that says what is lost, and no retry',
       s['state'] == 'FAILED' and s['reason'].startswith('KEPT_GENERATION') and prod(pg) == k_dmg and a['head'] == 'Progress not saved' and a['off'] and a['lines'][0] == 'The save on this device could not be checked, so nothing was written over it. Reloading returns to the start screen and whatever save can still be restored; progress since then is lost.' and a['acts'] == ['reload:Reload and lose unsaved progress'] and 'still there' not in json.dumps(a) and i['badge'] == 'Progress not saved', (s['reason'], a))
    cx.close()
    # a research record that cannot be written does not make the player's save look failed
    cx = from_keys(br, S_ROUTE); pg = page(cx); cont(pg); pg.evaluate("() => { window.__fault.set['voyage.d23.run.' + Voyage.log.session] = { mode: 'throw', n: -1 }; }"); to_end_card(pg); pg.wait_for_timeout(900); close_recap(pg); s = status(pg); i = ind(pg); tools(pg); a = prog(pg, 300); rr = pg.evaluate("(() => { const n = document.getElementById('sv-rr'); return n ? { state: n.dataset.state, text: n.innerText.replace(/\\s+/g, ' ') } : null; })()"); unsettings(pg)
    ck('S the Day 23 run record (research data) cannot be written while the save itself is published: the player\'s side shows no failure: the end-of-day save is the last save, no warning, no mark; only the facilitator tools say that the run record was not written, with its reason, and that the player\'s save is not affected',
       s['state'] != 'FAILED' and s['failure'] is None and s['saved']['checkpoint'] == 'd23_ended' and s['outbox']['state'] == 'FAILED' and a['head'] == 'Last save successful' and a['tone'] == 'ok' and 'not saved' not in json.dumps(a).lower() and i['badge'] is None and i['pill'] != 'Progress not saved' and rr and rr['state'] == 'FAILED' and rr['text'].startswith('not written · ') and rr['text'].endswith('The player’s save is not affected.'), (s['state'], s['outbox'], a['head'], rr))
    cx.close()
    # the end card does not mean that the day was saved
    cx = from_keys(br, S_ROUTE); pg = page(cx); cont(pg); pg.evaluate("() => { window.__fault.set['northlight.save.A'] = { mode: 'throw', n: -1 }; window.__fault.set['northlight.save.B'] = { mode: 'throw', n: -1 }; }"); to_end_card(pg); pg.wait_for_timeout(900); close_recap(pg); s = status(pg); i = ind(pg); settings(pg); a = prog(pg); shot(pg, 'endcard_failed_settings_en_1440'); unsettings(pg); e = env_of(S_ROUTE); lt2 = local(e['meta']['saved_at'])
    ck('S the Day 23 end card with a save that failed: the card is up and the end of the day is NOT shown as saved: "Progress not saved" by the gear and in Settings, manual saving unavailable there, and the last save is still the route checkpoint that was loaded',
       pg.evaluate("Voyage.state.ended") and s['state'] == 'FAILED' and s['saved']['checkpoint'] == 'd23_route_committed' and i['pill'] == 'Progress not saved' and a['head'] == 'Progress not saved' and a['off'] and a['why'] == 'The day has ended. Manual saving is unavailable at this point.' and a['lines'][-1].startswith(f"Last saved: Day 23 · {e['cursor']['ship_time']} ST · ") and a['acts'] == [] and prod(pg) == S_ROUTE, (s['state'], s['saved'], a))
    shot(pg, 'endcard_failed_en_1440'); cx.close()
    # two pages on one voyage
    cx, pg = rest_page(); pg2 = page(cx); cont(pg2); to_bridge(pg2); settle_rest(pg2); take(pg2, 'night_log'); settle_rest(pg2); pg.wait_for_timeout(600); k_two = prod(pg2); s = status(pg); i = ind(pg); settings(pg); a = prog(pg); w0 = io(pg)['w']; pg.evaluate("document.querySelector('[data-sv=save]').click()"); pg.wait_for_timeout(200); s2 = status(pg)
    ck('S the voyage is advanced in another tab: this page becomes a stale writer: "Saving has stopped" stands by the gear with a mark; Settings explains it, Save Game is unavailable (and asks for nothing), no retry is offered, and the reload button says that unsaved progress is lost',
       s['state'] == 'STALE' and i['pill'] == 'Saving has stopped' and i['badge'] == 'Saving has stopped' and a['off'] and a['head'] == 'Saving has stopped' and a['lines'][0] == 'This page can no longer save: the saved voyage was advanced or replaced in another tab or window.'
       and a['lines'][1] == 'Reloading returns to the start screen and the saved voyage available there. It does not guarantee that the other page’s voyage can be restored. Unsaved progress from this page will be lost.' and a['acts'] == ['reload:Reload and lose unsaved progress'] and io(pg)['w'] == w0 and s2['state'] == 'STALE' and prod(pg) == k_two, (s['state'], i, a))
    shot(pg, 'stale_settings_en_1440')
    with pg.expect_navigation(timeout=30000): sv(pg, 'reload')
    pg.wait_for_timeout(500); c = card(pg)
    ck('S … the reload goes to the start screen and offers what is saved there now (the other tab\'s later generation); nothing is resumed by itself', boot(pg)['generation'] == json.loads(k_two[HEAD])['generation'] and c['acts'] == ['continue', 'new'] and not pg.evaluate("Voyage.state.started"), (boot(pg)['generation'], c['acts']))
    cx.close()

    # ══ F · the formal timed playtest, and isolation ════════════════════════════════════════════════════════════
    cx = from_keys(br, S_ROUTE); pg = page(cx); tools(pg); f = pg.evaluate("({ state: document.getElementById('sv-pt-state').innerText, btn: document.querySelector('[data-sv=pt]').innerText, off: document.querySelector('[data-sv=pt]').getAttribute('aria-disabled'), help: document.getElementById('sv-pt-help').innerText, desc: document.querySelector('[data-sv=pt]').getAttribute('aria-describedby'), inside: !!document.querySelector('.p-details [data-sv=pt]') })")
    ck('F the switch is in Settings → Facilitator tools: "Formal timed playtest · off in this tab · Turn on and reload", with the explanation before it is used: this tab only, the page reloads, voyage progress is not saved while research collection stays on, the participant code does not turn it on',
       f['inside'] and f['state'] == 'off in this tab' and f['btn'] == 'Turn on and reload' and f['off'] is None and f['desc'] == 'sv-pt-help' and 'The page reloads' in f['help'] and 'voyage progress is not saved' in f['help'] and 'Research collection (the session log and the run record) stays on.' in f['help'] and 'The participant code does not turn it on.' in f['help'] and 'nothing is saved' not in f['help'], f)
    shot(pg, 'facilitator_off_en_1440')
    with pg.expect_navigation(timeout=30000): sv(pg, 'pt')
    pg.wait_for_timeout(600); b = boot(pg); c = card(pg); ioF = io(pg)
    ck('F turned on: the page starts again in the formal mode of this tab (flag in the tab\'s own storage, address unchanged): a first-time card, no Continue, no New Game, and the note that voyage progress is not saved while research collection stays on',
       b['saving'] == {'enabled': False, 'reason': 'FORMAL_PLAYTEST'} and b['mode'] == 'fresh' and pg.evaluate("sessionStorage.getItem('northlight.playtest')") == '1' and pg.url.endswith('?save=1#en') and c['start'] and c['acts'] == [] and c['voyage'] is None and not c['returning']
       and c['note'] == 'Formal timed playtest · this tab only. Voyage progress is not saved and Continue Voyage is off; research collection stays on. A saved voyage on this device is not read or changed.', (b['saving'], c['note'], pg.url))
    ck('F in that mode the player\'s slot is not touched at all: no read, no write, no probe, no removal of any player save key; the existing save is byte-identical', ioF == {'r': [], 'w': [], 'x': []} and prod(pg) == S_ROUTE, ioF)
    shot(pg, 'formal_start_en_1440')
    pg2 = page(cx); b2 = boot(pg2); c2 = card(pg2)
    ck('F the mode belongs to the tab: another tab opened normally on the same browser is an ordinary page and offers the saved voyage', b2['mode'] == 'resume' and b2['saving']['enabled'] and c2['acts'] == ['continue', 'new'], (b2['saving'], c2['acts'])); pg2.close()
    begin(pg); pg.wait_for_function("!!Voyage.ambient.run", timeout=30000); pg.wait_for_timeout(400); pg.click('#ambient .amb-x'); pg.wait_for_function("!Voyage.state.busy && !Voyage.ambient.run", timeout=20000); pg.wait_for_timeout(1200)
    i = ind(pg); tools(pg); a = prog(pg, 300); f = pg.evaluate("({ btn: document.querySelector('[data-sv=pt]').innerText, off: document.querySelector('[data-sv=pt]').getAttribute('aria-disabled'), help: document.getElementById('sv-pt-help').innerText, state: document.getElementById('sv-pt-state').innerText })"); url0 = pg.url
    pg.evaluate("document.querySelector('[data-sv=pt]').click()"); pg.wait_for_timeout(400); still = pg.evaluate("Voyage.state.started") and pg.url == url0 and pg.evaluate("sessionStorage.getItem('northlight.playtest')") == '1'; unsettings(pg)
    ck('F played in formal mode: no save label and no mark by the gear; Settings says "Not saving. Formal timed playtest: voyage progress is not saved in this session. Research collection stays on."; the slot is still untouched',
       i == {'pill': None, 'tone': None, 'badge': None, 'mark': None} and a['off'] and a['head'] == 'Not saving' and a['lines'] == ['Formal timed playtest: voyage progress is not saved in this session. Research collection stays on.'] and io(pg) == {'r': [], 'w': [], 'x': []} and prod(pg) == S_ROUTE and 'saving nothing' not in json.dumps(a), (i, a, io(pg)))
    ck('F once play has started the switch cannot be used (unavailable, with "This can only be changed before play starts."); pressing it does not reload or change the mode', f['state'] == 'on in this tab' and f['off'] == 'true' and f['help'].endswith('This can only be changed before play starts.') and still, (f, still))
    pg.evaluate("Voyage.log.log('test_marker', {})"); pg.wait_for_timeout(2600); sess = pg.evaluate("Object.keys(window.__all()).filter(k => k.startsWith('voyage.session.'))")
    ck('F research records are not switched off with the player\'s save: the session log of this play session is written to its own key', pg.evaluate("'voyage.session.' + Voyage.log.session") in sess, sess)
    cx.close()
    cx = from_keys(br, S_ROUTE); pg = page(cx, q='?save=1&playtest=1&p=P07'); b = boot(pg); tools(pg); f = pg.evaluate("({ state: document.getElementById('sv-pt-state').innerText, btn: document.querySelector('[data-sv=pt]').innerText })")
    with pg.expect_navigation(timeout=30000): sv(pg, 'pt')
    pg.wait_for_timeout(600); b2 = boot(pg)
    ck('F entered by the address (?playtest=1): on; turned off from the same switch: the flag is cleared AND ?playtest=1 is taken out of the address, the other parameters and the language stay, and the page is an ordinary one again that offers the saved voyage',
       b['saving']['reason'] == 'FORMAL_PLAYTEST' and f == {'state': 'on in this tab', 'btn': 'Turn off and reload'} and pg.url.endswith('/index.html?save=1&p=P07#en') and pg.evaluate("sessionStorage.getItem('northlight.playtest')") is None and b2['mode'] == 'resume' and b2['saving']['enabled'] and card(pg)['acts'] == ['continue', 'new'] and pg.evaluate("localStorage.getItem('voyage.participant')") == 'P07', (b['saving'], f, pg.url, b2['saving']))
    cx.close()
    cx = from_keys(br, S_ROUTE); pg = page(cx, q='?save=1&p=P01'); b = boot(pg); c = card(pg)
    ck('F a participant code alone decides nothing: with ?p=P01 the page saves and offers Continue as usual', b['saving']['enabled'] and b['mode'] == 'resume' and c['acts'] == ['continue', 'new'] and c['note'] is None, b['saving'])
    cx.close()
    cx = from_keys(br, S_ROUTE); pg = page(cx, q='?save=1&start=d23_brief'); b = boot(pg); c = card(pg); kind = pg.evaluate("VoyageSaveUI.kind")
    ck('F a facilitator shortcut (?start=…) stays apart: no save interface on the card, the player\'s slot is not read, the save is byte-identical', b['saving']['reason'] == 'FACILITATOR_START' and kind == 'off' and c['start'] and c['acts'] == [] and c['notice'] == [] and io(pg) == {'r': [], 'w': [], 'x': []} and prod(pg) == S_ROUTE, (b['saving'], kind))
    cx.close()
    cx = from_keys(br, S_ROUTE); pg = page(cx, q='?fixture=1'); b = boot(pg); c = card(pg); tools(pg); row = pg.evaluate("!!document.querySelector('[data-sv=pt]')"); unsettings(pg)
    ck('F a test-fixture page stays apart: no save interface, no playtest switch, the player\'s slot is not read', b['saving']['reason'] == 'FIXTURE' and pg.evaluate("VoyageSaveUI.kind") == 'off' and c['acts'] == [] and c['notice'] == [] and not row and io(pg) == {'r': [], 'w': [], 'x': []}, (b['saving'], row))
    cx.close()

    # ══ X · review corrections (state synchronization), U1-1 … U1-5 ════════════════════════════════════════════
    SAID = "(() => { const n = document.getElementById('sv-said'); return n ? n.innerText.replace(/\\s+/g, ' ').trim() : null; })()"
    def gens(pg): return [x['generation'] for x in pg.evaluate("window.__pub") if x['type'] == 'save_published']
    def plan_and_run(pg):
        pg.click('.hs[data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500)
        for c_, tk in PLANS['A']: pg.click(f'.cb-crew[data-crew="{c_}"]'); pg.wait_for_timeout(60); pg.click(f'.cb-slot[data-task="{tk}"].can-drop:not(.is-filled) >> nth=0'); pg.wait_for_timeout(60)
        pg.click('[data-act="run"]'); pg.wait_for_timeout(250); pg.click('#cb-confirm [data-go]'); pg.wait_for_timeout(300)
    def day23(pg):
        to_bridge(pg); pg.wait_for_function("!Voyage.state.busy && !Voyage.ambient.run", timeout=30000); pg.wait_for_timeout(400); plan_and_run(pg); report_mid(pg); decide(pg, True); to_route_board(pg); choose_route(pg, 'SHERRARD_SOUND'); to_end_card(pg); pg.wait_for_timeout(900); close_recap(pg)
    # U1-1 · the publication status and what is known about the game since
    cx = from_keys(br, S_ROUTE); pg = page(cx); cont(pg); to_end_card(pg); pg.wait_for_timeout(900); close_recap(pg); s0 = status(pg); k0 = prod(pg); g0 = gens(pg); e_end = env_of(k0); lt = local(e_end['meta']['saved_at'])
    settings(pg); a = prog(pg); shot(pg, 'x_endcard_saved_settings_en_1440'); unsettings(pg)
    ck('X1 the Day 23 end card, its save published, Settings opened: Save Game is unavailable for the end-card reason, and the last successful publication is still stated as that ("Last save successful" with the end-of-day envelope\'s day, ship time and real time); nothing says waiting, changed or not saved',
       s0['saved']['checkpoint'] == 'd23_ended' and a['off'] and a['why'] == 'The day has ended. Manual saving is unavailable at this point.' and a['head'] == 'Last save successful' and a['tone'] == 'ok' and a['lines'] == [f"Last saved: Day 23 · {e_end['cursor']['ship_time']} ST · Today, {lt['time']}"] and not any(w in json.dumps(a) for w in ('Waiting', 'Changes since', 'not saved', 'Will try')), a)
    for _ in range(3): settings(pg); pg.wait_for_timeout(450); unsettings(pg); pg.wait_for_timeout(250)
    s1 = status(pg); settings(pg); pg.click('#panel-body [data-set="lang"][data-val="zh"]'); pg.wait_for_timeout(500); az = pg.evaluate(PROG); pg.click('#panel-body [data-set="lang"][data-val="en"]'); pg.wait_for_timeout(200); unsettings(pg)
    ck('X1 Settings opened and closed three more times on the end card: no generation is made for it (same generation, same bytes, no publication event); the status is unchanged; in Chinese: 上次保存成功', s1['generation'] == s0['generation'] and prod(pg) == k0 and gens(pg) == g0 and s1['state'] != 'FAILED' and az['head'] == '上次保存成功' and az['why'] == '当天的航程已结束，当前无法手动保存。', (s1['state'], s1['generation'], az))
    cx.close()
    cx, pg = rest_page(); c0 = status(pg)['changed']; settings(pg); a0 = prog(pg); unsettings(pg)
    pg.click('.hs[data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(700); c1 = status(pg)['changed']; a1 = panel(pg)
    ck('X1 comparison evidence is current or unknown, FALSE case: at rest the controller has compared the game with the save (changed false: "Saved"); the board is opened (events, no checkpoint): the evidence is no longer current (changed null) and the block says "Last save successful", not "Saved" and not "Waiting"',
       c0 is False and a0['head'] == 'Saved' and c1 is None and a1['head'] == 'Last save successful' and a1['why'] == 'Unconfirmed plans are not saved.' and a1['lines'][-1] == LAST, (c0, a0['head'], c1, a1))
    pg.click('[data-act="back"]'); to_bridge(pg); settle_rest(pg); c2 = status(pg)['changed']
    pg.evaluate("() => { window.__fault.set['northlight.save.A'] = { mode: 'throw', n: -1 }; window.__fault.set['northlight.save.B'] = { mode: 'throw', n: -1 }; }"); take(pg, 'night_log'); pg.wait_for_timeout(1300); s3 = status(pg)
    pg.click('.hs[data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(700); s4 = status(pg); a4 = panel(pg)
    ck('X1 TRUE case: back at rest the comparison is made again (false); a card is taken and the save fails: the controller\'s comparison found a real difference (changed true, FAILED); the board is opened: that observation is no longer current (changed null) while the failure itself still stands',
       c2 is False and s3['state'] == 'FAILED' and s3['changed'] is True and s4['changed'] is None and s4['state'] == 'FAILED' and a4['head'] == 'Progress not saved' and 'Changes since' not in json.dumps(a4), (c2, s3['changed'], s4['changed'], a4['head']))
    cx.close()
    # U1-2 · one lifecycle for the acknowledgment in Settings and the label by the gear
    cx, pg = rest_page(); g0 = status(pg)['generation']; settings(pg); a = prog(pg); k_x = prod(pg); pb = press_as_game_gets_busy(pg); pg.wait_for_timeout(300); sd0 = pg.evaluate(SAID)
    # the block then notices that the game is not at rest and draws Save Game unavailable: pressing THAT asks for nothing more
    pg.wait_for_function(SAVE_DRAWN + "(true)", timeout=10000); w_x = len(io(pg)['w']); pg.evaluate("document.querySelector('#sv-progress [data-sv=\"save\"]').click()"); pg.wait_for_timeout(200); again = pg.evaluate("({ announced: window.__manual.slice(), waiting: VoyageSave.status().manual_waiting, off: document.querySelector('#sv-progress [data-sv=\"save\"]').getAttribute('aria-disabled') })"); sd_again = pg.evaluate(SAID)
    ck('X2 [R3b] the request was made with Save Game drawn available and the engine at rest, and the game became busy in the task of the press: accepted, DEFERRED, remembered as manual, announced once ("deferred"). Save Game is then drawn unavailable, and pressing it in that state issues no request: still one announcement, the same waiting line, nothing written',
       deferred(pb) and pb['announced'] == ['deferred'] and again == {'announced': ['deferred'], 'waiting': True, 'off': 'true'} and sd_again == sd0 and len(io(pg)['w']) == w_x and prod(pg) == k_x, (pb, again, sd_again))
    pg.wait_for_timeout(6800); s = status(pg); sd1 = pg.evaluate(SAID); i1 = ind(pg)
    ck('X2 an accepted deferred manual request stays visible for as long as it is really waiting (seven seconds on): in Settings and by the gear, "Will try to save at the next checkpoint"; the publication status beside it is unchanged',
       not a['off'] and s['manual_waiting'] is True and sd0 == 'Will try to save at the next checkpoint' and sd1 == sd0 and i1['pill'] == sd0 and pg.evaluate(PROG)['head'] in ('Saved', 'Last save successful') and s['generation'] == g0, (sd0, sd1, i1, s['manual_waiting']))
    shot(pg, 'x_manual_waiting_en_1440')
    pg.evaluate("Voyage.state.busy = false"); pg.wait_for_function("!VoyageSave.status().manual_waiting", timeout=10000); pg.wait_for_timeout(250); sd2 = pg.evaluate(SAID); i2 = ind(pg); shot(pg, 'x_manual_saved_en_1440'); pg.wait_for_timeout(600); a2 = pg.evaluate(PROG); mv = pg.evaluate("window.__manual.slice()")
    ck('X2 … the checkpoint comes with Settings still open: BOTH places now say "Progress saved" (the waiting line is gone); no generation was skipped or added for the acknowledgment; the one request was answered exactly once (deferred, then unchanged: the game was the published save)', sd2 == 'Progress saved' and i2['pill'] == 'Progress saved' and a2['head'] == 'Saved' and 'Will try' not in json.dumps(a2) and status(pg)['generation'] == g0 and mv == ['deferred', 'unchanged'], (sd2, i2, a2, mv))
    unsettings(pg)
    # manual success, then a newer automatic failure while the old acknowledgment would still be up
    settings(pg); pg.wait_for_timeout(450); sv(pg, 'save'); pg.wait_for_timeout(150); sd = pg.evaluate(SAID); unsettings(pg); t0 = pg.evaluate("performance.now()")
    pg.evaluate("() => { window.__fault.set['northlight.save.A'] = { mode: 'throw', n: -1 }; window.__fault.set['northlight.save.B'] = { mode: 'throw', n: -1 }; }"); take(pg, 'night_log'); pg.wait_for_function("VoyageSave.status().state === 'FAILED'", timeout=10000); settings(pg); pg.wait_for_timeout(200); el_ms = pg.evaluate("performance.now()") - t0; a = pg.evaluate(PROG); i = ind(pg)
    ck('X2 a manual save is acknowledged, then an automatic save fails within the time the acknowledgment used to stay: Settings shows the failure and NO success beside it; the gear shows the failure', sd == 'Progress saved' and el_ms < 5500 and a['head'] == 'Progress not saved' and a['said'] == '' and i['pill'] == 'Progress not saved', (sd, round(el_ms), a['head'], a['said'], i))
    n0 = len(pg.evaluate("window.__pills")); pg.evaluate("() => { window.__fault.set = {}; }"); sv(pg, 'retry'); pg.wait_for_timeout(300); unsettings(pg); pg.wait_for_timeout(5300); n1 = len(pg.evaluate("window.__pills")); gA = status(pg)['generation']
    journal_read(pg, 'EV_NIGHT_LOG', 'knock', 'watch', 'Ask Sam about the knock.'); settle_rest(pg); pg.wait_for_timeout(300); later = [x[1] for x in pg.evaluate("window.__pills")[n1:]]; ap = panel(pg)
    ck('X2 after the failure is cleared by a retry, a later routine autosave shows only its own "Saved": no older "Progress saved" or waiting line comes back, in the bar or in Settings; the publication count is the game\'s own (one more generation)', later == ['Saved'] and ap['said'] == '' and ap['head'] == 'Saved' and status(pg)['generation'] == gA + 1, (later, ap['said'], gA, status(pg)['generation']))
    cx.close()
    # a waiting manual request that ends in a failure
    cx, pg = rest_page(); settings(pg); prog(pg); pb = press_as_game_gets_busy(pg); pg.wait_for_timeout(200); sd0 = pg.evaluate(SAID)
    pg.evaluate("() => { window.__fault.get['northlight.save.head'] = { n: -1, skip: 0 }; Voyage.state.busy = false; }"); pg.wait_for_function("VoyageSave.status().state === 'FAILED'", timeout=10000); pg.wait_for_timeout(300); a = pg.evaluate(PROG); i = ind(pg); s = status(pg)
    ck('X2 a waiting manual request that ends in a FAILURE: the waiting line is gone from both places and the failure is what they show; no success is shown', deferred(pb) and sd0 == 'Will try to save at the next checkpoint' and s['manual_waiting'] is False and a['said'] == '' and a['head'] == 'Progress not saved' and i['pill'] == 'Progress not saved' and 'Progress saved' not in [x[1] for x in pg.evaluate("window.__pills")], (sd0, a['head'], a['said'], i))
    cx.close()
    # … in a stale writer
    cx, pg = rest_page(); settings(pg); prog(pg); pb = press_as_game_gets_busy(pg); pg.wait_for_timeout(200)
    pg2 = page(cx); cont(pg2); to_bridge(pg2); settle_rest(pg2); take(pg2, 'night_log'); settle_rest(pg2); pg.wait_for_function("VoyageSave.status().state === 'STALE'", timeout=10000); pg.wait_for_timeout(300); a = pg.evaluate(PROG); i = ind(pg); s = status(pg); pg.evaluate("Voyage.state.busy = false"); pg.wait_for_timeout(900); a2 = pg.evaluate(PROG)
    ck('X2 a waiting manual request on a page that becomes a STALE writer: the waiting line is gone from both places; "Saving has stopped" stands; the request is not answered later', deferred(pb) and s['manual_waiting'] is False and a['said'] == '' and a['head'] == 'Saving has stopped' and i['pill'] == 'Saving has stopped' and a2['said'] == '' and prod(pg) == prod(pg2), (a['said'], a['head'], i))
    cx.close()
    # … on a page whose saving is switched off (test mode turned on while the request waits)
    cx, pg = rest_page(); k0 = prod(pg); tools(pg); prog(pg); pb = press_as_game_gets_busy(pg); pg.wait_for_timeout(200); sd0 = pg.evaluate(SAID)
    pg.click('#panel-body [data-set="testMode"][data-val="true"]'); pg.wait_for_timeout(200); pg.evaluate("Voyage.state.busy = false"); pg.wait_for_timeout(1500); s = status(pg); a = pg.evaluate(PROG); i = ind(pg)
    ck('X2 a waiting manual request when saving is switched off for the page (test mode turned on): the request is dropped, not left waiting for ever; neither place shows waiting or success; Settings says why the page is not saving; nothing was written', deferred(pb) and sd0 == 'Will try to save at the next checkpoint' and s['manual_waiting'] is False and a['said'] == '' and a['head'] == 'Not saving' and a['lines'][0] == 'Test mode is on. While it is on, this page writes no save.' and i['pill'] in (None, 'Not saving') and prod(pg) == k0, (s['manual_waiting'], a, i))
    cx.close()

    # U1-3 · one start-screen operation at a time
    for label, fault in (('head written', "window.__fault.get['northlight.save.head'] = { n: 1, skip: 1 }"), ('head not written', "window.__fault.set['northlight.save.head'] = { mode: 'drop', n: 1 }; window.__fault.get['northlight.save.head'] = { n: 1, skip: 1 }")):
        cx = from_keys(br, S_ROUTE); pg = page(cx); sv(pg, 'new'); pg.evaluate("() => { %s; window.__mark = 1; }" % fault); sv(pg, 'ng-go'); pg.wait_for_timeout(300); c = card(pg); k_u = prod(pg); h_u = pg.evaluate("window.__headw.slice()"); url0 = pg.url
        try:
            tools(pg); f = pg.evaluate("({ off: document.querySelector('[data-sv=pt]').getAttribute('aria-disabled'), help: document.getElementById('sv-pt-help').innerText })")
            pg.evaluate("() => { const b = document.querySelector('[data-sv=pt]'); b.click(); b.focus(); }"); pg.keyboard.press('Enter'); direct = pg.evaluate("VoyageSave.setPlaytest(true)"); pg.wait_for_timeout(700); unsettings(pg)
            same = pg.evaluate("window.__mark === 1") and pg.url == url0 and pg.evaluate("sessionStorage.getItem('northlight.playtest')") is None and prod(pg) == k_u and pg.evaluate("window.__headw.slice()") == h_u and status(pg)['head'] == 'UNCERTAIN' and card(pg)['acts'] == ['check']
            ck(f'X3 uncertain New Game [{label}]: the formal-playtest switch is unavailable in Settings and says why; pressing it, and asking the controller directly, changes nothing: no reload, no tab flag, no further head write, the same pending request',
               c['acts'] == ['check'] and f['off'] == 'true' and f['help'].endswith('Finish the request on the start screen first.') and direct == {'ok': False, 'reason': 'NEW_GAME_UNCERTAIN'} and same, (f, direct, same))
            with pg.expect_navigation(timeout=30000): sv(pg, 'check')
            pg.wait_for_timeout(600); hd = json.loads(prod(pg)[HEAD])
            ck(f'X3 uncertain New Game [{label}]: the original request is then finished from the start card: the same voyage identity, an ordinary page (not formal mode), a first-time card', boot(pg)['reason'] == 'NEW_VOYAGE' and boot(pg)['saving']['enabled'] and hd['generation'] == 0 and hd['voyage_id'] == json.loads(h_u[0])['voyage_id'] and card(pg)['start'], (boot(pg)['reason'], hd['voyage_id']))
        except Exception as ex: ck(f'X3 uncertain New Game [{label}]: the switch must not act while the request is unresolved (the page navigated or the step failed)', False, str(ex)[:160])
        cx.close()
    cx = from_keys(br, S_ROUTE); pg = page(cx); tools(pg)
    with pg.expect_navigation(timeout=30000):
        pg.evaluate("""async () => { const pt = document.querySelector('[data-sv=pt]'); pt.click(); pt.click(); const out = { again: VoyageSave.setPlaytest(true) };
          document.querySelector('[data-sv=continue]').click(); document.querySelector('[data-sv=new]').click(); document.getElementById('btn-start').click();
          out.resume = await Promise.race([VoyageSave.resume(), new Promise(r => setTimeout(() => r('PENDING'), 0))]); out.newgame = VoyageSave.newGame({ confirm: true });
          out.started = Voyage.state.started; out.sheet = !!document.getElementById('sv-sheet'); out.acts = [...document.querySelectorAll('.sv-actions button')].map(b => b.getAttribute('aria-disabled')); out.heads = window.__headw.length; out.events = Voyage.log.events.map(e => e.type);
          try { sessionStorage.setItem('t.mode', JSON.stringify(out)); } catch (e) {} }""")
    pg.wait_for_timeout(600); o = json.loads(pg.evaluate("sessionStorage.getItem('t.mode')")); b = boot(pg)
    ck('X3 a mode change is accepted (the page is about to start again): Continue, New Game, Meet Your Crew and a second mode change pressed straight after it do nothing: nothing starts, no sheet opens, the controller refuses resume and newGame (MODE_CHANGE_PENDING), no head is written; only the mode change takes effect and the save is byte-identical',
       o['again'] == {'ok': False, 'reason': 'MODE_CHANGE_PENDING'} and o['resume'] == {'ok': False, 'reason': 'MODE_CHANGE_PENDING'} and o['newgame'] == {'ok': False, 'reason': 'MODE_CHANGE_PENDING'} and o['started'] is False and o['sheet'] is False and o['acts'] == ['true', 'true'] and o['heads'] == 0 and 'session_start' not in o['events'] and b['saving']['reason'] == 'FORMAL_PLAYTEST' and prod(pg) == S_ROUTE, (o, b['saving']))
    cx.close()
    cx = ctx(br); put(cx, {}); pg = page(cx); tools(pg)
    with pg.expect_navigation(timeout=30000): pg.evaluate("() => { document.querySelector('[data-sv=pt]').click(); document.getElementById('btn-start').click(); try { sessionStorage.setItem('t.s', JSON.stringify({ started: Voyage.state.started, ev: Voyage.log.events.filter(e => e.type === 'session_start').length, head: localStorage.getItem('northlight.save.head') })); } catch (e) {} }")
    pg.wait_for_timeout(500); o = json.loads(pg.evaluate("sessionStorage.getItem('t.s')"))
    ck('X3 … the same on a first-time page: Meet Your Crew pressed after an accepted mode change starts nothing (no session, no voyage identity written)', o == {'started': False, 'ev': 0, 'head': None} and boot(pg)['saving']['reason'] == 'FORMAL_PLAYTEST', o)
    cx.close()
    for label, js, why in (('the flag cannot be removed', "() => { const r0 = Storage.prototype.removeItem; Storage.prototype.removeItem = function (k) { if (k === 'northlight.playtest') return; return r0.call(this, k); }; window.__mark = 1; }", 'TAB_FLAG_NOT_CLEARED'),
                           ('the flag cannot be read back', "() => { const g0 = Storage.prototype.getItem; window.__g0 = g0; Storage.prototype.getItem = function (k) { if (k === 'northlight.playtest') throw new DOMException('no', 'SecurityError'); return g0.call(this, k); }; window.__mark = 1; }", 'TAB_FLAG_UNKNOWN')):
        cx = from_keys(br, S_ROUTE); pg = page(cx, q='?save=1&playtest=1'); url0 = pg.url; tools(pg); pg.evaluate(js); sv(pg, 'pt'); pg.wait_for_timeout(900)
        m = pg.evaluate("({ msg: document.getElementById('sv-pt-msg').innerText, off: document.querySelector('[data-sv=pt]').getAttribute('aria-disabled'), mark: window.__mark === 1 })"); raw = pg.evaluate("(() => { try { if (window.__g0) Storage.prototype.getItem = window.__g0; return sessionStorage.getItem('northlight.playtest'); } catch (e) { return 'ERR'; } })()"); direct = pg.evaluate("(() => { const r = VoyageSave.operation(); return r; })()")
        ck(f'X3 turning the mode OFF when {label}: no success is reported and the page is not reloaded as if it had worked: it says that the mode could not be confirmed off; the address and the mode are as they were',
           m['mark'] and pg.url == url0 and m['msg'] == 'This tab could not confirm that the mode is off, so the page was not reloaded. Closing this tab ends the mode.' and boot(pg)['saving']['reason'] == 'FORMAL_PLAYTEST' and raw in ('1', None) and direct is None and m['off'] is None, (m, raw, direct, pg.url))
        cx.close()

    # U1-4 · the research record in a formal timed playtest
    cx = from_keys(br, S_ROUTE); pg = page(cx, q='?save=1&playtest=1&p=P11'); b = boot(pg); begin(pg); pg.wait_for_function("!!Voyage.ambient.run", timeout=30000); pg.wait_for_timeout(300); pg.click('#ambient .amb-x'); pg.wait_for_function("!Voyage.state.busy && !Voyage.ambient.run", timeout=20000); pg.wait_for_timeout(300)
    logbook(pg); pg.click('#scene-motion [data-id="humidity_strip"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500)
    pg.click('.cb-crew[data-crew="MAREK"]'); pg.click('.cb-slot[data-task="PROTECT_CARGO"][data-slot="1"]'); pg.wait_for_timeout(150); pg.click('[data-act="run"]'); pg.wait_for_timeout(400)
    pg.wait_for_function("!document.getElementById('cb-debrief').hidden", timeout=20000); pg.wait_for_timeout(600); pg.click('#cb-debrief [data-db-go]')
    until(pg, lambda s: s['scene'] == 'd22_wheelhouse_return' and not s['busy'] and s['hs'] and not s['dlg']); pg.wait_for_function("!document.querySelector('.stamp')", timeout=10000); pg.wait_for_timeout(500)
    pg.click('#scene-motion [data-id="wheelhouse_door"]'); until(pg, lambda s: s['scene'].startswith('d23')); day23(pg); pg.wait_for_timeout(2600)
    runs = pg.evaluate(RUNS_JS); sess = pg.evaluate("'voyage.session.' + Voyage.log.session"); allk = pg.evaluate("Object.keys(window.__all())"); i = ind(pg); tools(pg); a = prog(pg, 300)
    rr = pg.evaluate("(() => { const n = document.getElementById('sv-rr'); return n ? { state: n.dataset.state, text: n.innerText.replace(/\\s+/g, ' ') } : null; })()"); shot(pg, 'x_formal_runrecord_en_1440'); unsettings(pg)
    ck('X4 a formal timed playtest played from the start card through Day 23: the session log is in its store and the Day 23 run record is written exactly once, by the research path', b['saving']['reason'] == 'FORMAL_PLAYTEST' and pg.evaluate("Voyage.state.ended") and sess in allk and len(runs) == 1 and 'SHERRARD_SOUND' in pg.evaluate("k => localStorage.getItem(k)", runs[0]) and events(pg, 'slice_end').__len__() == 1, (runs, sess in allk, pg.evaluate("Voyage.state.ended"), len(events(pg, 'slice_end'))))
    ck('X4 … and the facilitator tools say so in that session: "Run record · written"; the player\'s side still shows only that voyage progress is not saved, with no mark', rr == {'state': 'WRITTEN', 'text': 'written The player’s save is not involved: this session does not save voyage progress.'} and a['head'] == 'Not saving' and i['badge'] is None and i['pill'] is None, (rr, a['head'], i))
    ck('X4 … with no player-save operation at all: no read, write, probe or removal of a player save key, and the existing save byte-identical', io(pg) == {'r': [], 'w': [], 'x': []} and prod(pg) == S_ROUTE, io(pg))
    cx.close()
    cx = from_keys(br, S_ROUTE); pg = page(cx, q='?save=1&playtest=1&start=d23_brief'); b = boot(pg); begin(pg); pg.wait_for_function("Voyage.state.started === true", timeout=30000); pg.evaluate("() => { window.__fault.set['voyage.d23.run.' + Voyage.log.session] = { mode: 'throw', n: -1 }; }"); day23(pg)
    runs = pg.evaluate(RUNS_JS); i = ind(pg); tools(pg); a = prog(pg, 300); rr = pg.evaluate("(() => { const n = document.getElementById('sv-rr'); return n ? { state: n.dataset.state, text: n.innerText.replace(/\\s+/g, ' ') } : null; })()"); unsettings(pg)
    ck('X4 the run record cannot be written in a formal session: the facilitator tools report it ("not written" with the owner\'s reason); the player\'s side reports no failed save (still only "Not saving", no warning, no mark)',
       b['saving']['reason'] == 'FORMAL_PLAYTEST' and runs == [] and rr and rr['state'] == 'FAILED' and rr['text'].startswith('not written · RUN_RECORD_WRITE_FAILED') and a['head'] == 'Not saving' and a['tone'] == 'quiet' and 'not saved' not in a['head'].lower() and i['badge'] is None and i['pill'] is None, (rr, a, i))
    to_day24(pg); pg.wait_for_timeout(600)
    ck('X4 … play goes on (the Day 24 opening is reached) and nothing touches the player\'s slot to make up for it', pg.evaluate("Voyage.state.scene").startswith('d24') and io(pg) == {'r': [], 'w': [], 'x': []} and prod(pg) == S_ROUTE and not pg.errs, (pg.evaluate("Voyage.state.scene"), io(pg), pg.errs))
    cx.close()

    # U1-5 · an outcome that is not known is not called "not saved"
    cx, pg = rest_page(); g0 = status(pg)['generation']; n0 = len(pg.evaluate("window.__pills")); pg.evaluate("() => { window.__fault.get['northlight.save.head'] = { n: -1, skip: 1 }; }"); take(pg, 'night_log'); pg.wait_for_timeout(1300); s = status(pg); i = ind(pg); settings(pg); a = prog(pg); shot(pg, 'x_unconfirmed_settings_en_1440')
    ck('X5 the head was written but could not be read back: "Save not confirmed" in Settings AND by the gear (with the warning treatment), not "Progress not saved"; no success; nothing about an earlier save being intact',
       s['reason'] == 'PUBLICATION_UNCERTAIN' and s['head'] == 'UNCERTAIN' and a['head'] == 'Save not confirmed' and a['tone'] == 'problem' and i['pill'] == 'Save not confirmed' and i['badge'] == 'Save not confirmed' and i['tone'] == 'problem' and a['lines'] == ['The game could not confirm whether the last save was written. It checks again the next time it saves.', LAST] and not any(w in json.dumps([a, i]) for w in ('not saved', 'still there', 'Progress saved')) and 'Saved' not in [x[1] for x in pg.evaluate("window.__pills")[n0:]], (a, i))
    pg.click('#panel-body [data-set="lang"][data-val="zh"]'); pg.wait_for_timeout(500); az = pg.evaluate(PROG); iz = ind(pg); pg.click('#panel-body [data-set="lang"][data-val="en"]'); pg.wait_for_timeout(300)
    ck('X5 … in Chinese: 保存尚未确认, in both places', az['head'] == '保存尚未确认' and iz['pill'] == '保存尚未确认' and iz['badge'] == '保存尚未确认', (az['head'], iz))
    pg.evaluate("() => { window.__fault.get = {}; }"); sv(pg, 'save'); pg.wait_for_timeout(400); a = pg.evaluate(PROG); s = status(pg); i = ind(pg); unsettings(pg)
    ck('X5 … reconciled once the head can be read: the status is "Saved", the last save is the adopted envelope\'s, and the warning is gone', s['state'] == 'SAVED' and s['generation'] == g0 + 1 and a['head'] == 'Saved' and s['saved']['saved_at'] == env_of(prod(pg))['meta']['saved_at'] and i['badge'] is None, (s['state'], a['head'], i))
    pg.evaluate("() => { window.__fault.set['northlight.save.A'] = { mode: 'throw', n: -1 }; window.__fault.set['northlight.save.B'] = { mode: 'throw', n: -1 }; }"); journal_read(pg, 'EV_NIGHT_LOG', 'knock', 'watch', 'Ask Sam about the knock.'); pg.wait_for_function("VoyageSave.status().state === 'FAILED'", timeout=10000); pg.wait_for_timeout(300); i = ind(pg); settings(pg); a = prog(pg); pg.click('#panel-body [data-set="lang"][data-val="zh"]'); pg.wait_for_timeout(500); az = pg.evaluate(PROG); iz = ind(pg); unsettings(pg)
    ck('X5 a write that definitely failed keeps the ordinary wording: "Progress not saved" / 进度未保存, in both places', status(pg)['head'] == 'VERIFIED' and a['head'] == 'Progress not saved' and i['pill'] == 'Progress not saved' and az['head'] == '进度未保存' and iz['pill'] == '进度未保存', (a['head'], i, az['head'], iz))
    cx.close()
    cx = from_keys(br, S_ROUTE); pg = page(cx, q='?save=1&playtest=1'); c = card(pg); tools(pg); hp = pg.evaluate("document.getElementById('sv-pt-help').innerText"); unsettings(pg)
    ck('X5 the formal-playtest lines say that research collection stays ON, not that every record is certain to be written', 'research collection stays on' in c['note'] and 'Research collection (the session log and the run record) stays on.' in hp and 'still written' not in c['note'] + hp, (c['note'], hp))
    cx.close()

    # ══ D · desktop sizes, both languages ═══════════════════════════════════════════════════════════════════════
    FIT = """(() => { const st = document.getElementById('stage').getBoundingClientRect(), v = n => n && !n.hidden && n.getClientRects().length, inside = n => { const r = n.getBoundingClientRect(); return r.top >= st.top - 1 && r.bottom <= Math.min(innerHeight, st.bottom) + 1 && r.left >= 0 && r.right <= innerWidth; };
      const parts = [...document.querySelectorAll('.start-card .sv-notice, .start-card .sv-voyage, .start-card .sv-actions button, .start-card .start-brief, #btn-start')].filter(v);
      const rs = parts.map(n => n.getBoundingClientRect()), over = rs.some((a, i) => rs.some((b, j) => j > i && !parts[i].contains(parts[j]) && !parts[j].contains(parts[i]) && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1));
      return { fit: parts.every(inside), over, scroll: document.documentElement.scrollWidth > innerWidth + 1, n: parts.length }; })()"""
    for w, hgt in ((1440, 900), (1366, 768), (1920, 1080)):
        for L in ('en', 'zh'):
            res = {}
            for name, keys in (('first', {}), ('saved', S_ROUTE), ('refused', K_NEW), ('recovered', {**S_ROUTE, cur: S_ROUTE[cur][:-40]})):
                cx = from_keys(br, keys, w=w, h=hgt); pg = page(cx, lang=L, wait=350); res[name] = pg.evaluate(FIT); shot(pg, f'start_{name}_{L}_{w}')
                if name == 'saved':
                    sv(pg, 'new'); pg.wait_for_timeout(120); res['sheet'] = pg.evaluate("(() => { const r = document.querySelector('#sv-sheet .cb-sheet-card').getBoundingClientRect(); return { fit: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth, over: false, scroll: false, n: 1 }; })()"); shot(pg, f'sheet_{L}_{w}'); pg.keyboard.press('Escape')
                cx.close()
            ck(f'D {w}×{hgt} [{L}]: on the first-time, saved, refused and recovered start cards every part and action is on screen inside the stage, nothing overlaps, the page does not scroll sideways; the New Game sheet fits', all(r['fit'] and not r['over'] and not r['scroll'] and r['n'] >= 1 for r in res.values()), res)
    for w, hgt in ((1366, 768), (1920, 1080)):
        cx = from_keys(br, S_REST, w=w, h=hgt); pg = page(cx, lang='zh'); cont(pg); to_bridge(pg); settle_rest(pg); settings(pg); pg.wait_for_timeout(500)
        fit = pg.evaluate("(() => { const c = document.querySelector('#panel .panel-card').getBoundingClientRect(), b = document.getElementById('sv-progress').getBoundingClientRect(); return c.top >= 0 && c.left >= 0 && c.right <= innerWidth && b.top >= c.top && b.bottom <= innerHeight && document.documentElement.scrollWidth <= innerWidth + 1; })()"); shot(pg, f'settings_saved_zh_{w}'); a = pg.evaluate(PROG)
        ck(f'D {w}×{hgt} [zh]: Settings in play: the Progress block (航程进度 · 保存进度 · 已保存) is first and fully on screen', fit and a['first'] and a['label'] == '保存进度' and a['head'] == '已保存', (fit, a)); cx.close()
    br.close()

print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
