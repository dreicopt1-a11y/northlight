/* engine.js */
/* engine.js */
/*
 * Voyage Game — prototype engine
 * Content-agnostic: reads window.VOYAGE_CONTENT (English story and structure),
 * window.VOYAGE_I18N (other languages, same structure) and window.VOYAGE_ART (pictures).
 * No story text lives here. Public API on window.Voyage (see the bottom of this file).
 */
/*
 * SECTIONS, in file order (search for "── <name>"):
 *   Settings (remembered per browser when storage is available)
 *   Language
 *   State
 *   Event log (stable IDs only; English labels kept for readability)
 *   Generic "advance" input: click/tap on the stage, Space, Enter, →
 *   Conditions and actions
 *   Ambient sound (synthesised; no audio files)
 *   HUD
 *   Actors (placeholder crew figures)
 *   Hotspots
 *   Dialogue
 *   [V2] Dialogue delivery
 *   Close-ups, notes, title cards
 *   Document inspector [v0.9]
 *   Transitions
 *   Scenes
 *   Built-in actions
 *   Tutorial prompt banner (operational hints only)
 *   Contextual guidance (onboarding UI, not story)
 *   Idle nudge and "Look around"
 *   Panels: settings, history, test summary
 *   Chapters (combined build): where Start begins
 *   Language switching: redraw what is on screen, keep all state
 *   Wiring
 *   Public API for extension and testing
 */
(function () {
  'use strict';

  const C = window.VOYAGE_CONTENT;
  const ART = window.VOYAGE_ART;
  const I18N = window.VOYAGE_I18N || {};
  if (!C || !ART) {
    document.body.insertAdjacentHTML('afterbegin', '<p style="padding:16px;color:#fff">The content or art file did not load. Check that the content/ folder and art.js sit next to index.html.</p>');
    return;
  }

  const SW = 1600, SH = 1000;
  const ACTOR_W = 200, ACTOR_H = 400;
  // [V2.2 UI shell] Choice-type icons (talk / document / leave), from the UI style guide preview.
  const CHOICE_ICON = {
    talk: '<svg class="choice-kind" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 5h16v11H10l-4 3.5V16H4z"/></svg>',
    inspect: '<svg class="choice-kind" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h7M9 16h7"/></svg>',
    leave: '<svg class="choice-kind" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M14 6l-6 6 6 6"/></svg>'
  };
  const reduceMotion = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const D = ms => (reduceMotion ? Math.min(ms, 60) : ms);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const $ = s => document.querySelector(s);
  const pct = (v, total) => (v / total * 100).toFixed(3) + '%';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fill = (s, vars) => String(s).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? vars[k] : m));
  const cfg = Object.assign({ beginDayMode: 'auto', idleNudgeMs: 20000 }, (C.meta && C.meta.config) || {});

  const dom = {
    hud: $('#hud'), hudPeriod: $('#hud-period'), hudWhere: $('#hud-where'), hudWhen: $('#hud-when'),
    tl: $('#hud-timeline'), tlDone: $('#tl-done'), tlShip: $('#tl-ship'), tlNow: $('#tl-now'), tlFirst: $('#tl-first'), tlLast: $('#tl-last'),
    frame: $('#frame'), stage: $('#stage'), motion: $('#scene-motion'), world: $('#world'), art: $('#art'),
    fg: $('#fg'), actors: $('#actors'), markers: $('#markers'), tut: $('#tut'),
    stageTag: $('#stage-tag'), hotspots: $('#hotspots'), inspect: $('#inspect'), note: $('#note'), title: $('#title'),
    veil: $('#veil'), start: $('#start'), btnStart: $('#btn-start'), startLang: $('#start-lang'),
    dlg: $('#dialogue'), dlgName: $('#dlg-name'), dlgTag: $('#dlg-tag'), dlgNote: $('#dlg-note'), dlgText: $('#dlg-text'), dlgSr: $('#dlg-sr'),
    dlgChoices: $('#dlg-choices'), dlgHint: $('#dlg-hint'), btnHistory: $('#btn-history'), btnAuto: $('#btn-auto'),
    btnLook: $('#btn-look'), btnSound: $('#btn-sound'), btnSettings: $('#btn-settings'), btnTest: $('#btn-test'),
    panel: $('#panel'), panelTitle: $('#panel-title'), panelBody: $('#panel-body'), panelClose: $('#panel-close')
  };

  /* ── Settings (remembered per browser when storage is available) ─────── */
  const Settings = { lang: 'en', speed: 'normal', auto: false, sound: true, outlines: 'breathing', placeholders: true, testMode: false, chapter: '' };
  try { Object.assign(Settings, JSON.parse(localStorage.getItem('voyage.proto.settings') || '{}')); } catch (_) { /* storage unavailable */ }
  if (Settings.outlines !== 'static') Settings.outlines = 'breathing';
  if (location.hash === '#test') Settings.testMode = true;
  if (location.hash === '#zh') Settings.lang = 'zh';
  if (location.hash === '#en') Settings.lang = 'en';
  if (Settings.lang !== 'en' && !I18N[Settings.lang]) Settings.lang = 'en';
  const saveSettings = () => { try { localStorage.setItem('voyage.proto.settings', JSON.stringify(Settings)); } catch (_) { /* ignore */ } };
  const SPEED_MS = { slow: 38, normal: 22, fast: 9, instant: 0 };

  /* ── Language ───────────────────────────────────────────────────────── */
  const UI_EN = {
    now: 'Now', memory: 'Memory', memory_tag: 'Memory · {where}',
    look: 'Look around', sound_on: 'Sound on', sound_off: 'Sound off', settings: 'Settings', test_data: 'Test data',
    start_kicker: 'Voyage Game · Low-fi prototype', start_title: 'Prologue',
    start_help: 'Click or tap things in the room to look closer. Click, tap or press Space to move dialogue on. “Look around” shows what you can interact with.',
    start: 'Start', rotate_tip: 'Tip: turn your phone sideways for a larger view',
    history: 'History', auto: 'Auto', continue: 'Continue ▸', placeholder: 'Placeholder', close: 'Close', back: 'Back',
    you_said: 'You: “{t}”', you: 'You', your_reply: 'Your reply', choose_reply: 'Choose a reply.',
    language: 'Language', text_speed: 'Text speed', slow: 'Slow', normal: 'Normal', fast: 'Fast', instant: 'Instant',
    auto_advance: 'Auto-advance', off: 'Off', on: 'On', sound: 'Sound', outlines: 'Hotspot outlines', breathing: 'Breathing', static: 'Static',
    fullscreen: 'Fullscreen', fullscreen_enter: 'Enter fullscreen', fullscreen_exit: 'Exit fullscreen',
    fullscreen_unavailable: 'Fullscreen is unavailable in this view. Try opening the game in a browser tab.',
    fullscreen_failed: 'The browser could not change fullscreen mode.',
    facilitator: 'Facilitator tools', test_mode: 'Test mode',
    test_off_help: 'Test mode adds a “Test data” button with session counts and the event log. Leave it off when a player is testing. Adding {code} to the page address also turns it on.',
    test_on_help: '{n} events recorded in this session. The log lives only in this tab; copy it before reloading.',
    test_data_btn: 'Test data', copy_log: 'Copy log (JSON)', recent_events: 'Recent events', restart: 'Restart prologue', copied: 'Copied',
    copy_blocked: 'Copying was blocked here. Select the text below and copy it.',
    history_title: 'Dialogue so far', history_empty: 'Nothing has been said yet.',
    sum_title: 'Test data', sum_finished: 'Prologue finished.', sum_running: 'Prologue still in progress.',
    sum_note: 'These counts describe what this player did. They are not a measure of learning, and opening more hotspots is not a better result.',
    playtime: 'Total playtime', target: 'design target about 2–4 min', required: 'Required interactions', design_min: 'design minimum {n}',
    optional: 'Optional hotspots', none_opened: 'None opened', dialogue: 'Dialogue', lines_adv: '{n} lines advanced', early: '{n} finished early', median: 'median {s} s on screen', auto_n: '{n} automatic',
    reply: 'Reply chosen', hints: 'Hints', look_n: 'Look around ×{n}', nudge_n: 'idle nudges ×{n}', back_btn: 'Back button', empty_clicks: 'Clicks on empty spots', lang_used: 'Language used',
    scene: 'Scene', time: 'Time', not_started: 'Not started',
    g_pause: 'Pause', g_resume: 'Resume', g_replay: 'Replay', g_skip: 'Skip', g_progress: '{i} / {n}', hide_subtitles: 'Hide subtitles', next_line: 'Next line', not_shown: '(not shown)',
    hud_map: 'Map', hud_voyage: 'Voyage', tl_day: 'Day {d}', tl_due: 'Day 28, 07:30 ST',
    tl_label: '{day} of the voyage. Delivery deadline: {due}. This shows time passed, not distance travelled.',
    k_talk: 'Conversation', k_inspect: 'Opens a document', k_leave: 'Ends the conversation', choose_hint: 'Choose a reply. Number keys work too.',
    hp_v_title: 'Voyage', hp_v_deadline: 'Delivery deadline', hp_v_fixed: 'fixed', hp_v_morale: 'Crew morale',
    hp_v_journal: 'Reports on the ship and the cargo are in the Captain’s Journal.',
    hp_m_title: 'Map', hp_m_body: 'The navigation chart is not in this version yet. Opening it will never commit a route.', hp_close: 'Close',
    clock_fmt: '{t} ST', start_from: 'Start from', start_from_help: 'Facilitators only. Applies the next time Start is pressed (use Restart if a session is already running).'
  };
  const LANG_NAMES = { en: 'English', zh: (I18N.zh && I18N.zh.label) || '简体中文' };
  const Z = () => (Settings.lang !== 'en' ? I18N[Settings.lang] : null);
  // Content can override English UI strings (meta.ui), e.g. the start card of a different day.
  const UI_OVR = (C.meta && C.meta.ui) || {};
  const ui = (key, vars) => { const z = Z(); const v = z && z.ui && z.ui[key] != null ? z.ui[key] : (UI_OVR[key] != null ? UI_OVR[key] : UI_EN[key]); return vars ? fill(v, vars) : (v != null ? v : key); };
  const at = (path) => { let o = Z(); for (const k of path) { if (o == null) return undefined; o = o[k]; } return o; };
  // Pick a field from the translated node when it exists, otherwise from the English one.
  /* [Schema 5] Live values inside a text: `{{name}}` is replaced by a value a feature registered (Voyage.values.name, a
     function). Used for the film count; a token nobody registered is left as written, so it shows up in review. */
  const VALUES = {};
  // [12-07] the echo of a picked reply ("You: …") keeps the live values as they were when it was picked, in both languages
  const saidNow = (opt, path) => { const zo = I18N.zh ? (() => { let o = I18N.zh; for (const k of path) { if (o == null) return undefined; o = o[k]; } return o; })() : undefined; return { en: fillValues(opt.text), zh: fillValues(zo && zo.text ? zo.text : opt.text) }; };
  const fillValues = s => (typeof s !== 'string' || s.indexOf('{{') < 0 ? s : s.replace(/\{\{(\w+)\}\}/g, (m, k) => (typeof VALUES[k] === 'function' ? String(VALUES[k]()) : m)));
  const pick = (en, zh, field) => (zh && zh[field] != null ? zh[field] : (en ? en[field] : undefined));
  const sceneText = (id, field) => { const sc = C.scenes[id] || {}; const z = at(['scenes', id]); return pick(sc, z, field); };
  const hotspotLabel = (sceneId, h) => { const z = at(['scenes', sceneId, 'hotspots', h.lkey || h.id]); return z != null ? z : h.label; };

  /* ── State ──────────────────────────────────────────────────────────── */
  const newStats = () => ({ required: [], optional: {}, optionalClicks: 0, advances: 0, autoAdvances: 0, early: 0, looks: 0, nudges: 0, backs: 0, misses: 0, choices: [], dwell: {}, langs: {} });
  const State = {
    scene: null, flags: {}, visited: {}, busy: true, started: false, ended: false, sceneT: 0, lastRect: null,
    artPatch: {}, actorPatch: {}, clock: {}, availSeen: {}, prompt: null, stats: newStats(),
    // UI-only onboarding state (never read by story conditions): which guidance steps are done, which tutorials were shown.
    onboarding: {}, guide: null,
    // [v0.9] Documents examined in the document inspector: { id: { opened, regions: { regionId: count } } }.
    // A record of what the player looked at; never read by a story condition and never proof of interpretation.
    docs: {}
  };

  /* ── Event log (stable IDs only; English labels kept for readability) ── */
  const Log = {
    session: null, t0: performance.now(), startedAt: null, events: [], listeners: [], seq: 0, ctx: null,
    start() { this.session = 'vg-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6); this.t0 = performance.now(); this.startedAt = new Date().toISOString(); this.events = []; this.seq = 0; },
    now() { return Math.round(performance.now() - this.t0); },
    log(type, data) {
      // [telemetry v2] seq is a monotonic event number; ctx (telemetry.js) adds phase and ship_time. The event's own data wins.
      let cx = null; if (this.ctx) { try { cx = this.ctx(); } catch (_) { cx = null; } }
      const e = Object.assign({ t: this.now(), type, scene: State.scene, lang: Settings.lang, seq: ++this.seq }, cx, data || {});
      this.events.push(e);
      for (const fn of this.listeners) { try { fn(e); } catch (_) { /* listener errors never stop the game */ } }
      return e;
    },
    on(fn) { this.listeners.push(fn); },
    export() { return { session: this.session, started_at: this.startedAt, build: C.meta.build, script: C.meta.script, config: cfg, settings: Object.assign({}, Settings), summary: summaryData(), events: this.events }; }
  };

  /* ── The voyage clock [Save/Load stage 2 · §2.4, §10.8] ────────────────────────────────────────────────────
     Log.now() restarts with every play session. A time that is STORED in the game state (when a card was found, when
     the plan was confirmed, when a read was saved) must stay comparable after the page has been closed and opened
     again, so those are taken from voyageNow(): the active play time of the voyage. It is the play time carried in the
     recorded state (`base`, 0 in a fresh voyage) plus the time of this session. Time with the page closed is never in
     it, it never runs backwards across a resume, and in a fresh voyage it equals Log.now() exactly. The log's own clock
     is not touched: an event's `t` stays relative to its session. voyageAt(t) puts a log time of THIS session on it. */
  const VClock = { base: 0 };
  /* [Save/Load stage 4 · U2] Research metadata only; nothing in the game reads either.
     FORMAL        this page booted as a formal timed playtest. Taken from the frozen boot record's eligibility and from
                   nothing else: not from a participant code, not from test mode, not from a shortcut or a fixture.
     timedMeta()   for an event that reports a measured interval: { spans_resume, hidden_ms } from the telemetry
                   module, which owns the session's visibility intervals. null / null when it cannot say. */
  const FORMAL = (() => { try { return ((window.VoyageBoot || {}).saving || {}).reason === 'FORMAL_PLAYTEST'; } catch (_) { return false; } })();
  const timedMeta = (key, start, end) => { try { const T = window.VoyageTelemetry; if (T && typeof T.interval === 'function') return T.interval(key, start, end); } catch (_) { /* instrumentation never stops the game */ } return { spans_resume: null, hidden_ms: null }; };
  const voyageNow = () => VClock.base + Log.now();
  const voyageAt = t => VClock.base + t;

  /* ── Generic "advance" input: click/tap on the stage, Space, Enter, → ── */
  const Input = {
    stack: [],
    push(fn) { const h = { fn, at: performance.now() }; this.stack.push(h); return h; },
    pop(h) { const i = this.stack.indexOf(h); if (i >= 0) this.stack.splice(i, 1); },
    fire(src) {
      const h = this.stack[this.stack.length - 1];
      if (!h) return false;
      if (performance.now() - h.at < 180) return true; // swallow accidental double taps
      h.fn(src); return true;
    }
  };
  function waitAdvance() {
    let h;
    const p = new Promise(res => { h = Input.push(src => res(src || 'input')); });
    p.cancel = () => Input.pop(h);
    p.then(() => Input.pop(h));
    return p;
  }

  /* ── Conditions and actions ─────────────────────────────────────────── */
  // A condition is a flag name, or 'card:ID' (the Captain holds that card; see cards.js), optionally negated with '!'.
  // [v0.9.1] card conditions let lines name the crew member's actual report (e.g. card:EV_RADIO_CLAIRE).
  // [4.2] 'state:NAME' or 'state:NAME=VALUE' asks a named, read-only selector over the player's view of the Campaign State
  // (src/gameplay/dayflow.js; a fixed table of names, no expressions). Until that script sets it, every such condition is false.
  const Conditions = { card: () => false, state: () => false };
  const holds = c => (c.startsWith('card:') ? !!Conditions.card(c.slice(5)) : c.startsWith('state:') ? !!Conditions.state(c.slice(6)) : !!State.flags[c]);
  function test(cond) {
    if (!cond) return true;
    return [].concat(cond).every(c => (c[0] === '!' ? !holds(c.slice(1)) : holds(c)));
  }
  const Actions = {};
  function registerAction(name, fn) { Actions[name] = fn; }
  /* ── Frames: which action lists are running [Save/Load stage 1 · docs/save-load-architecture.md §5] ──
     Every list being run is a frame. Only a scene's own entry list (onFirstEnter / onEnter) has an identity that
     survives a reload (scene id + list name), so only there may a { checkpoint } stand, and only from there can a
     list be resumed (`from`: the index to start at). `goto` ends its list: the lists of the scenes before it are
     still on the stack when the next scene runs, and on a resume they no longer exist, so nothing may follow it. */
  const Frames = { open: [], sink: null, marking: null };   // marking: the cursor of the marker being reported right now (saveState reads it)
  /* ── Fail closed [Save/Load stage 1 review] ────────────────────────────────────────────────────────────
     A page that src/core/boot.js initialized from a record holds that record's hidden world. Such a page may resume
     that voyage and do nothing else: it never starts a new one (the Start control is off from the first frame), and if
     the resume is refused, at whatever step, the page halts: no scene can be entered, nothing can be restored, and the
     start card says so. Only a reload gets out of it. Decided here, not left to whoever called resumeFromBoot(). */
  const RESUME_PAGE = !!(window.VoyageBoot && window.VoyageBoot.mode === 'resume');
  /* ── The top bar before a voyage is running [Save/Load stage 4 · U1-A] ───────────────────────────────────
     While the start card is up, the bar shows the name plate, Sound and Settings and nothing of a voyage: the day, ship
     time, place, timeline, morale, cargo and the Map / Voyage / Look controls describe a voyage that is not being
     played yet (the opening scene behind the card is scenery; on a page that may resume, the recorded voyage is not
     installed until Continue). The parts are not displayed (styles/shared-ui.css, .sv-starthud), which also takes
     them out of the keyboard order, and a click that reaches one of them by any other way is stopped here.
     Off at the moment a voyage is live: the start card has gone (Start) or the recorded state is installed (resume). */
  const StartBar = { on: false, app: document.getElementById('app'),
    set(on) { this.on = !!on; try { if (this.app) this.app.classList.toggle('sv-starthud', this.on); } catch (_) { /* presentation only */ } } };
  dom.hud.addEventListener('click', e => {
    if (!StartBar.on) return;
    const t = e.target && e.target.closest ? e.target : null;
    if (t && t.closest('#btn-sound, #btn-settings, #btn-test')) return;
    e.stopImmediatePropagation(); e.preventDefault();
  }, true);
  const Halt = { reason: null,
    now(reason) {
      if (this.reason) return; this.reason = reason || 'HALTED';
      try {
        document.documentElement.dataset.halted = this.reason;
        dom.btnStart.disabled = true; dom.btnStart.setAttribute('aria-disabled', 'true');
        dom.start.hidden = false; dom.start.classList.remove('is-gone'); StartBar.set(true);
        const card = dom.start.querySelector('.start-card') || dom.start, n = document.createElement('p');
        n.id = 'resume-halt'; n.setAttribute('role', 'alert'); n.style.cssText = 'margin:14px 0 0;padding:10px 12px;border:2px solid currentColor;border-radius:4px;font-weight:700';
        n.textContent = Settings.lang === 'en' ? 'This page could not resume the recorded voyage. Reload the page to start again.' : '本页无法继续已记录的航程。请重新加载页面后再开始。';
        card.appendChild(n);
      } catch (_) { /* the flag above is what matters */ }
    } };
  async function run(list, ctx, frame) {
    const f = { kind: (frame && frame.kind) || 'list', scene: (frame && frame.scene) || null, list: (frame && frame.list) || null };
    Frames.open.push(f);
    try {
      const L = list || [];
      for (let i = (frame && frame.from) || 0; i < L.length; i++) {
        const a = L[i];
        if (a.if && !test(a.if)) continue;
        const key = Object.keys(a).find(k => k !== 'if' && Actions[k]);
        if (!key) { console.warn('[voyage] unknown action', a); continue; }
        await Actions[key](a[key], a, ctx || {}, f);
        if (key === 'goto') break;
      }
    } finally { const i = Frames.open.indexOf(f); if (i >= 0) Frames.open.splice(i, 1); }
  }
  // { checkpoint: '<id>' }: everything before it in this entry list is complete. Tells the injected sink where a save
  // could resume ({ kind: 'marker', scene, list, checkpoint }). Anywhere else it does nothing and says so in the log.
  /* The ONE definition of a checkpoint marker: a plain action object that is nothing but the marker, { checkpoint: '<id>' }
     with a nonempty string id, optionally with an `if`. run() executes one action key per object, so an object that also
     carries another key ({ set: …, checkpoint: … }) is some other action or half of two, never a marker. Used by the
     static scan, by the cursor checks (Scene.cursorProblem, the boot preflight), by Scene.restore and by the action. */
  const isMarker = a => !!a && typeof a === 'object' && !Array.isArray(a) && typeof a.checkpoint === 'string' && a.checkpoint !== '' && Object.keys(a).every(k => k === 'checkpoint' || k === 'if');
  const markerIs = (a, id) => isMarker(a) && a.checkpoint === id;
  const SCAN_DEPTH = 12;   // how far the static scan follows nested data; anything deeper is reported, not skipped
  registerAction('checkpoint', (id, a, ctx, f) => {
    const why = typeof id !== 'string' || !id ? 'NO_ID' : !isMarker(a) ? 'MIXED_ACTION' : !f || f.kind !== 'entry' ? 'NOT_IN_ENTRY_LIST' : f.scene !== State.scene ? 'NOT_CURRENT_SCENE' : null;
    if (why) { console.warn('[voyage] checkpoint ignored', id, why); Log.log('checkpoint_ignored', { id: typeof id === 'string' ? id : null, reason: why }); return; }
    const cursor = { kind: 'marker', scene: f.scene, list: f.list, checkpoint: id };
    Log.log('checkpoint_reached', { id, list: f.list });
    // [Save/Load stage 3] Two listeners, independent of each other: the save coordinator (src/core/save.js: publishes
    // here when this page uses the player's slot, does nothing otherwise) and the one observer onCheckpoint() may have
    // set (the stage 1 / 2 tests). Each reads the state through Voyage.saveState() while `marking` names this marker.
    Frames.marking = cursor;
    try { if (window.VoyageSave && typeof window.VoyageSave.atMarker === 'function') window.VoyageSave.atMarker(); } catch (err) { console.error(err); }
    try { if (Frames.sink) Frames.sink(Object.assign({}, cursor)); } catch (err) { console.error(err); }
    Frames.marking = null;
  });
  // Every { checkpoint } in the content with where it stands. `problems` lists ids used twice, markers outside the
  // top level of a scene entry list (hotspots, dialogue lines, nested lists), objects that mix a checkpoint with another
  // action (MIXED_ACTION) and data nested too deep to be checked (TOO_DEEP). Read-only; used by the tests and, later, by the loader.
  function checkpoints() {
    const found = [], problems = [], seen = {};
    // Anything that carries a `checkpoint` key anywhere inside `v` is a marker in the wrong place: inside a hotspot, a
    // dialogue line, or a list handed to another action ({ someAction: [ … { checkpoint } … ] }). Plain data is walked
    // as it is; no action is interpreted.
    const deep = (v, where, depth) => { if (!v || typeof v !== 'object') return;
      if (depth > SCAN_DEPTH) { problems.push({ id: null, where, problem: 'TOO_DEEP' }); return; }   // not checked below here: say so
      if (!Array.isArray(v) && 'checkpoint' in v) problems.push({ id: v.checkpoint, where, problem: 'NOT_IN_ENTRY_LIST' });
      (Array.isArray(v) ? v : Object.keys(v).map(k => v[k])).forEach(x => deep(x, where, depth + 1)); };
    Object.keys(C.scenes || {}).forEach(sid => { const sc = C.scenes[sid] || {};
      Object.keys(sc).forEach(n => {
        if (n !== 'onFirstEnter' && n !== 'onEnter') return deep(sc[n], n === 'hotspots' ? { scene: sid, hotspots: true } : { scene: sid, field: n }, 0);
        const where = { scene: sid, list: n };
        (Array.isArray(sc[n]) ? sc[n] : []).forEach((a, i) => { if (!a || typeof a !== 'object') return;
          if ('checkpoint' in a) { const id = a.checkpoint;
            if (Object.keys(a).some(k => k !== 'checkpoint' && k !== 'if')) problems.push({ id, where: Object.assign({ index: i }, where), problem: 'MIXED_ACTION' });
            else if (!isMarker(a)) problems.push({ id, where, problem: 'NO_ID' });
            else { if (seen[id]) problems.push({ id, where, problem: 'DUPLICATE_ID' }); seen[id] = true; found.push({ id, scene: sid, list: n, index: i }); } }
          Object.keys(a).forEach(k => { if (k !== 'checkpoint') deep(a[k], { scene: sid, list: n, index: i, inside: k }, 0); }); }); }); });
    Object.keys(C.dialogues || {}).forEach(did => deep(C.dialogues[did], { dialogue: did }, 0));
    return { found, problems };
  }

  /* ── Ambient sound (synthesised; no audio files) ────────────────────── */
  const Sound = {
    ctx: null, out: null, filt: null, beds: {}, ok: false, last: null,
    BASE: { engine: 0.2, sea: 0.34, wind: 0.3 },
    start() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
      try {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        const ctx = new AC(); this.ctx = ctx;
        this.out = ctx.createGain(); this.out.gain.value = Settings.sound ? 1 : 0;
        this.filt = ctx.createBiquadFilter(); this.filt.type = 'lowpass'; this.filt.frequency.value = 16000;
        this.filt.connect(this.out); this.out.connect(ctx.destination);
        this.beds.engine = this.engine();
        this.beds.sea = this.noiseBed('brown', 'lowpass', 520, 0.09, 0.7);
        this.beds.wind = this.noiseBed('white', 'bandpass', 1100, 0.06, 0.6);
        this.ok = true;
        if (this.last) this.scene(this.last);
      } catch (_) { this.ctx = null; this.ok = false; }
    },
    buffer(kind) {
      const ctx = this.ctx, n = ctx.sampleRate * 4, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
      let last = 0;
      for (let i = 0; i < n; i++) {
        const w = Math.random() * 2 - 1;
        if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w * 0.5;
      }
      return b;
    },
    lfo(rate, depth, target) {
      const o = this.ctx.createOscillator(); o.frequency.value = rate;
      const g = this.ctx.createGain(); g.gain.value = depth;
      o.connect(g); g.connect(target); o.start();
    },
    noiseBed(kind, type, freq, rate, depth) {
      const ctx = this.ctx, src = ctx.createBufferSource(); src.buffer = this.buffer(kind); src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = type === 'bandpass' ? 0.6 : 0.7;
      const swell = ctx.createGain(); swell.gain.value = 1 - depth / 2; this.lfo(rate, depth / 2, swell.gain);
      const level = ctx.createGain(); level.gain.value = 0;
      src.connect(f); f.connect(swell); swell.connect(level); level.connect(this.filt); src.start();
      return level;
    },
    engine() {
      const ctx = this.ctx;
      const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 55;
      const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = 110;
      const g2 = ctx.createGain(); g2.gain.value = 0.35;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320; lp.Q.value = 1.5;
      const thrum = ctx.createGain(); thrum.gain.value = 0.6; this.lfo(3.1, 0.38, thrum.gain);
      const level = ctx.createGain(); level.gain.value = 0;
      o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(thrum); thrum.connect(level); level.connect(this.filt);
      o1.start(); o2.start();
      return level;
    },
    scene(spec) {
      this.last = spec || {};
      if (!this.ok) return;
      const t = this.ctx.currentTime, s = this.last;
      for (const k of ['engine', 'sea', 'wind']) this.beds[k].gain.setTargetAtTime((s[k] || 0) * this.BASE[k], t, 0.6);
      this.filt.frequency.setTargetAtTime(s.muffle ? 700 : 16000, t, 0.4);
    },
    setOn(on) { if (on) this.start(); if (this.ok) this.out.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.08); }
  };

  /* ── HUD ─────────────────────────────────────────────────────────────── */
  const HUD = {
    set(id) {
      const sc = C.scenes[id]; if (!sc) return;
      const mem = sc.period === 'memory';
      dom.hud.classList.toggle('is-memory', mem);
      dom.frame.classList.toggle('is-memory', mem);
      dom.hudPeriod.textContent = mem ? ui('memory') : ui('now');
      const clock = State.clock[id];
      const field = f => (f === 'time' && clock ? ui('clock_fmt', { t: clock }) : sceneText(id, f));
      const where = ['day', 'place', 'time'].map(field).filter(Boolean).join(' · ');
      // [V2.2 UI shell] Two lines: "Day 23 · 08:30 ST" over the place. Without the shell markup, the old single line.
      if (dom.hudWhen) {
        dom.hudWhen.textContent = ['day', 'time'].map(field).filter(Boolean).join(' · ');
        dom.hudWhere.textContent = field('place') || '';
      } else dom.hudWhere.textContent = where;
      dom.stageTag.textContent = mem ? ui('memory_tag', { where }) : '';
      this.timeline(sceneText(id, 'day'));
    },
    // [V2.2 UI shell] Voyage timeline: time elapsed (Day 1 → the delivery day), not distance. The ship sits at the day the
    // scene is on (Day 11 in the Prologue memory). Read-only: it shows the scene's own day text and changes nothing.
    timeline(dayText) {
      if (!dom.tl) return;
      const last = (C.meta && C.meta.voyage && C.meta.voyage.deadlineDay) || 28;
      const m = String(dayText || '').match(/\d+/), d = m ? Math.min(last, Math.max(1, +m[0])) : null;
      dom.tl.hidden = d == null;
      if (d == null) return;
      const pct = ((d - 1) / (last - 1) * 100).toFixed(2) + '%';
      dom.tlDone.style.width = pct; dom.tlShip.style.left = pct;
      dom.tlNow.textContent = dayText;
      dom.tlFirst.textContent = ui('tl_day', { d: 1 }); dom.tlLast.textContent = ui('tl_day', { d: last });
      const label = ui('tl_label', { day: dayText, due: ui('tl_due') });
      dom.tl.setAttribute('aria-label', label); dom.tl.title = label;
    }
  };

  /* ── Actors (placeholder crew figures) ──────────────────────────────── */
  const Actors = {
    nodes: {}, specs: {}, exitTimers: new WeakMap(),
    render(list) {
      dom.actors.innerHTML = ''; this.nodes = {}; this.specs = {};
      const patch = State.actorPatch[State.scene] || {};
      for (const base of list || []) {
        const a = Object.assign({}, base, patch[base.id] || {});
        const ch = C.characters[a.id]; if (!ch) continue;
        const wPct = a.h * SH / SW * ACTOR_W / ACTOR_H;
        const n = document.createElement('div');
        n.className = 'actor' + (a.hidden ? ' is-hidden' : '');
        n.style.left = (a.x - wPct / 2) + '%';
        n.style.width = wPct + '%';
        n.style.height = a.h + '%';
        n.style.bottom = (a.bottom || 0) + '%';
        n.style.setProperty('--c', ch.color);
        n.innerHTML = ART.actor(a.id, ch, a) + `<span class="actor-name">${esc(ch.name)}</span>`;
        n.addEventListener('animationend', e => {
          if (e.target !== n) return;
          if (e.animationName === 'enterUp') n.classList.remove('enter-up');
          if (e.animationName === 'fadeIn') n.classList.remove('enter-fade');
        });
        dom.actors.appendChild(n);
        this.nodes[a.id] = n; this.specs[a.id] = a;
      }
    },
    stageRect(id, rect) {
      const a = this.specs[id], [x, y, w, h] = rect;
      const scale = SH * a.h / 100 / ACTOR_H;
      const left = SW * a.x / 100 - ACTOR_W * scale / 2;
      const top = SH * (100 - (a.bottom || 0) - a.h) / 100;
      return [left + x * scale, top + y * scale, w * scale, h * scale];
    },
    speaking(id) {
      const onStage = id && this.nodes[id] && !this.nodes[id].classList.contains('is-hidden');
      for (const [k, n] of Object.entries(this.nodes)) {
        n.classList.toggle('is-speaking', k === id && !!onStage);
        n.classList.toggle('is-dim', !!onStage && k !== id);
      }
    },
    remember(id, change) {
      const s = State.scene; if (!s) return;
      State.actorPatch[s] = State.actorPatch[s] || {};
      State.actorPatch[s][id] = Object.assign({}, State.actorPatch[s][id], change);
    },
    update(o) {
      const n = this.nodes[o.id]; if (!n) return;
      if ('prop' in o) {
        const spec = Object.assign({}, this.specs[o.id], { prop: o.prop });
        this.specs[o.id] = spec;
        const svgEl = n.querySelector(':scope > svg');
        if (svgEl) svgEl.outerHTML = ART.actor(o.id, C.characters[o.id], spec);
        n.querySelectorAll('[data-actor-prop]').forEach(button => { button.hidden = button.dataset.actorProp !== spec.prop; });
        this.remember(o.id, { prop: o.prop });
      }
      if (o.show || o.hide) {
        clearTimeout(this.exitTimers.get(n));
        this.exitTimers.delete(n);
      }
      if (o.show) {
        n.classList.remove('is-hidden', 'exit-down', 'exit-fade');
        n.classList.add('enter-' + (o.enter || 'fade'));
        this.remember(o.id, { hidden: false });
      }
      if (o.hide) {
        n.classList.remove('enter-up', 'enter-fade');
        n.classList.add('exit-' + (o.exit || 'fade'));
        this.exitTimers.set(n, setTimeout(() => {
          n.classList.add('is-hidden');
          this.exitTimers.delete(n);
        }, D(650)));
        this.remember(o.id, { hidden: true });
      }
    }
  };

  const Markers = {
    show(o) {
      const m = document.createElement('div'); m.className = 'marker';
      m.style.left = pct(o.x, SW); m.style.top = pct(o.y, SH);
      if (o.who && C.characters[o.who]) m.style.setProperty('--c', C.characters[o.who].color);
      dom.markers.appendChild(m);
    },
    clear() { dom.markers.innerHTML = ''; }
  };

  /* ── Hotspots ───────────────────────────────────────────────────────── */
  const ICONS = {
    log: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 4.5h6.5a2 2 0 0 1 2 2V20a1.6 1.6 0 0 0-1.6-1.6H4z M20 4.5h-6.5a2 2 0 0 0-2 2V20a1.6 1.6 0 0 1 1.6-1.6H20z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>'
  };
  function hotspotPath(id) {
    const outline = ART.hotspotOutlines?.[id];
    if (!outline) return '';
    const [path, transform] = outline;
    return `<path d="${path}"${transform ? ` transform="${transform}"` : ''}/>`;
  }
  function spotlightLayer(path) {
    return `<svg class="hs-shade" viewBox="0 0 ${SW} ${SH}" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <mask id="hs-spotlight-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="${SW}" height="${SH}">
        <rect width="${SW}" height="${SH}" fill="white"/>
        <g fill="black" stroke="black" stroke-width="22" stroke-linejoin="round">${path}</g>
      </mask>
      <rect width="${SW}" height="${SH}" mask="url(#hs-spotlight-mask)"/>
    </svg>`;
  }
  function spotlightContains(path, x, y) {
    const transform = path.getScreenCTM();
    if (!transform) return false;
    const point = new DOMPoint(x, y).matrixTransform(transform.inverse());
    return path.isPointInFill(point) || path.isPointInStroke(point);
  }
  const Hotspots = {
    clear() {
      dom.hotspots.innerHTML = '';
      dom.actors.querySelectorAll('.hs').forEach(button => button.remove());
      dom.motion.classList.remove('is-revealed', 'has-spot');
    },
    render() {
      this.clear();
      if (!State.started || State.busy || State.ended) return;
      // Subtitles played with { hold: true } keep the room closed until they end or the player closes them (×).
      if (Ambient.run && Ambient.run.hold) return;
      const sc = C.scenes[State.scene]; if (!sc) return;
      const available = (sc.hotspots || []).filter(h => test(h.when));
      const target = available.find(h => Guide.isTarget(h));
      const guideId = State.guide?.id;
      const tip = target ? ((Settings.lang !== 'en' && at(['prompts', guideId])) || C.prompts?.[guideId] || '') : '';
      const spotlight = tip && target.rect && !target.actor && target.type !== 'button' && !State.guide.soft ? hotspotPath(target.id) : '';
      let opening = null, shipHotspots = null;
      for (const h of available) {
        // A hard spotlight hides and disables the objects outside the guide, including for keyboard navigation.
        if (spotlight && h !== target) continue;
        const actor = h.actor ? Actors.nodes[h.actor] : null;
        if (h.actor && !actor) continue;
        const stageRect = actor ? Actors.stageRect(h.actor, h.rect) : h.rect;
        const kind = h.kind || 'optional';
        const avKey = State.scene + ':' + h.id;
        if (!State.availSeen[avKey]) { State.availSeen[avKey] = true; Log.log('hotspot_available', { id: h.id, kind }); }
        const label = hotspotLabel(State.scene, h);
        const b = document.createElement('button');
        b.type = 'button'; b.dataset.kind = kind; b.dataset.id = h.id;
        if (h.actorProp) {
          b.dataset.actorProp = h.actorProp;
          b.hidden = Actors.specs[h.actor].prop !== h.actorProp;
        }
        let path = '';
        if (h.type === 'button') {
          b.className = 'hs-btn';
          b.innerHTML = `${h.icon && ICONS[h.icon] ? ICONS[h.icon] : ''}<span>${esc(label)}</span>`;
        } else {
          const [x, y, w, hh] = h.rect;
          b.className = 'hs';
          const width = actor ? ACTOR_W : SW, height = actor ? ACTOR_H : SH;
          b.style.left = pct(x, width); b.style.top = pct(y, height); b.style.width = pct(w, width); b.style.height = pct(hh, height);
          const [sx, sy, sw] = stageRect;
          if (sy < 140) b.classList.add('label-below');
          if (sx + sw / 2 < 240) b.classList.add('label-left');
          else if (sx + sw / 2 > SW - 240) b.classList.add('label-right');
          b.setAttribute('aria-label', label);
          path = hotspotPath(h.id);
          const outline = path ? `<svg class="hs-outline" viewBox="${h.rect.join(' ')}" preserveAspectRatio="none" aria-hidden="true" focusable="false">${path}</svg>` : '';
          b.innerHTML = outline + `<span class="hs-label">${esc(label)}</span>`;
        }
        // Contextual guidance gives the relevant object a stronger outline and a nearby hint.
        if (h === target) {
          b.classList.add('is-guide'); if (dom.tut) b.setAttribute('aria-describedby', 'tut');
          if (tip && stageRect) {
            const [gx, gy, gw, gh] = stageRect, cx = gx + gw / 2;
            const sp = document.createElement('span');
            sp.className = 'hs-tip ' + (gy + gh / 2 > SH * 0.5 ? 'is-above' : 'is-below') + (cx < SW * 0.3 ? ' is-left' : cx > SW * 0.7 ? ' is-right' : '');
            sp.textContent = tip; b.appendChild(sp); b.classList.add('has-tip');
            if (State.guide.soft || actor) b.classList.add('is-soft');
            dom.motion.classList.add('has-spot');
          }
        }
        // [11-17c] Overview ("tour"): several places lit at once, each with a short label, nothing dimmed, nothing required.
        const chip = Guide.tourTip(h);
        if (chip && stageRect) {
          const [gx, gy, gw, gh] = stageRect, cx = gx + gw / 2;
          const sp = document.createElement('span');
          sp.className = 'hs-chip ' + (gy + gh / 2 > SH * 0.5 ? 'is-above' : 'is-below') + (cx < SW * 0.3 ? ' is-left' : cx > SW * 0.7 ? ' is-right' : '');
          sp.textContent = chip; b.appendChild(sp); b.classList.add('is-tour');
        }
        b.addEventListener('click', e => {
          e.stopPropagation();
          // The rectangular button stays keyboard accessible; pointer input must land in the lit silhouette.
          if (opening && e.detail > 0 && !spotlightContains(opening, e.clientX, e.clientY)) return;
          onHotspot(h);
        });
        if (h.shipMotion && !shipHotspots) {
          shipHotspots = document.createElement('div');
          shipHotspots.className = 'ship-hotspots';
          dom.hotspots.appendChild(shipHotspots);
        }
        (actor || (h.shipMotion ? shipHotspots : dom.hotspots)).appendChild(b);
      }
      if (spotlight) {
        dom.hotspots.insertAdjacentHTML('afterbegin', spotlightLayer(spotlight));
        opening = dom.hotspots.querySelector('.hs-shade mask path');
      }
      if (sc.back) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'hs-back'; b.dataset.kind = 'nav';
        const label = at(['scenes', State.scene, 'back']) || sc.back.label || ui('back');
        b.innerHTML = `<span aria-hidden="true">←</span><span>${esc(label)}</span>`;
        b.addEventListener('click', e => { e.stopPropagation(); goBack(sc.back); });
        dom.hotspots.appendChild(b);
      }
    }
  };

  async function onHotspot(h) {
    if (State.busy || State.ended) return;
    State.busy = true; Hotspots.clear(); Nudge.stop();
    // (compared directly, so that using the target while it is not lit yet, e.g. during spoken lines, still completes the step)
    if (State.guide && State.guide.target === h.id && State.guide.scene === State.scene) Guide.done('target_used');
    else Guide.used(h.id);
    const kind = h.kind || 'optional';
    State.lastRect = (h.actor ? Actors.stageRect(h.actor, h.rect) : h.rect) || null;
    let repeat = false;
    if (kind === 'required') State.stats.required.push({ id: h.id, step: h.step || null, t: Log.now() });
    else { State.stats.optional[h.id] = (State.stats.optional[h.id] || 0) + 1; State.stats.optionalClicks++; repeat = State.stats.optional[h.id] > 1; }
    Log.log('hotspot_click', { id: h.id, kind, label: h.label, step: h.step || null, repeat, as: h.type === 'button' ? 'button' : 'object' });
    try { await run(h.onClick, { hotspot: h }, { kind: 'hotspot', scene: State.scene }); } catch (err) { console.error(err); }
    State.busy = false; Guide.flush(); Hotspots.render(); Nudge.start();
  }

  async function goBack(back) {
    if (State.busy) return;
    State.busy = true; Hotspots.clear();
    State.stats.backs++;
    Log.log('back_click', { to: back.to });
    await Scene.go(back.to, back.transition || 'fade');
  }

  /* ── Dialogue ───────────────────────────────────────────────────────── */
  const Dialogue = {
    history: [], state: null, line: null, choiceCtx: null, raf: 0, autoT: 0, shownAt: 0, doneAt: 0,
    open() { dom.dlg.hidden = false; dom.frame.classList.add('has-dialogue'); },
    close() {
      dom.dlg.hidden = true; dom.frame.classList.remove('has-dialogue');
      if (dom.dlgHint) dom.dlgHint.hidden = true;
      Actors.speaking(null); Markers.clear();
      this.state = null; this.line = null; this.choiceCtx = null; clearTimeout(this.autoT);
    },
    // `tp` is the path to the same lines in the language files (looked up live,
    // so switching language mid-line re-draws the current line).
    async play(lines, id, tp) {
      await Ambient.stop('dialogue');
      this.open();
      Log.log('dialogue_start', { dialogue: id, lines: (lines || []).length });
      const h = Input.push(src => this.advance(src));
      try { await this.sequence(lines || [], id, '', tp || ['dialogues', id]); }
      finally { Input.pop(h); this.close(); Log.log('dialogue_end', { dialogue: id }); }
    },
    async sequence(lines, id, prefix, tp) {
      for (let i = 0; i < lines.length; i++) {
        const ln = lines[i];
        const tl = tp.concat(i);
        const idx = prefix + i;
        if (ln.choice) {
          const opt = await this.choose(ln, tl, id, idx);
          if (!opt) continue; // every option was unavailable: nothing to say, the dialogue simply moves on
          const optPath = tl.concat('choice', opt.id);
          const said = saidNow(opt, optPath);   // the reply as it read when it was picked (a live value in it may change with the option's own actions)
          if (opt.do) await run(opt.do);     // [4.2] an option may carry actions of its own (run once, when it is picked, before its lines)
          const then = (opt.then || []).map((l, j) => (j === 0 ? Object.assign({ saidFrom: { opt, path: optPath, said } }, l) : l));
          await this.sequence(then, id, idx + opt.id + '.', optPath.concat('then'));
          continue;
        }
        if (ln.if && !test(ln.if)) continue;     // [v0.9.1] a line may depend on a flag or a held card
        Markers.clear();
        if (ln.do) await run(ln.do);
        await this.show(ln, tl, id, idx);
      }
    },
    resolveLine(ln, tl) {
      // [V2] A grouped exchange: several short speaker lines shown together, advanced with one click.
      // Data: { group: [{ who, as, note, text }, …], do }. Translations: same path + 'group', index.
      if (ln.group) {
        const parts = ln.group.map((p, j) => {
          const zp = Settings.lang !== 'en' && tl ? at(tl.concat('group', j)) : undefined;
          const ch = p.who ? C.characters[p.who] : null;
          return { who: p.who || null, ch, name: ch ? (pick(p, zp, 'as') || ch.name) : '', note: pick(p, zp, 'note') || '', text: pick(p, zp, 'text') || '' };
        });
        return { group: parts, ch: null, name: '', note: '', text: parts.map(p => (p.name ? p.name + ': ' : '') + p.text).join('\n') };
      }
      const z = Settings.lang !== 'en' && tl ? at(tl) : undefined;
      const ch = ln.who ? C.characters[ln.who] : null;
      const name = ch ? (pick(ln, z, 'as') || ch.name) : '';
      let note = pick(ln, z, 'note') || '';
      if (ln.saidFrom) {
        const zo = Settings.lang !== 'en' ? at(ln.saidFrom.path) : undefined;
        note = ui('you_said', { t: ln.saidFrom.said ? ln.saidFrom.said[zo && zo.text ? 'zh' : 'en'] : (zo && zo.text ? zo.text : ln.saidFrom.opt.text) });
      }
      return { ch, name, note, text: fillValues(pick(ln, z, 'text') || '') };
    },
    render(r, ln) {
      if (r.group) {
        dom.dlg.dataset.kind = 'group';
        dom.dlg.style.setProperty('--speaker', r.group[0] && r.group[0].ch ? r.group[0].ch.color : 'var(--muted)');
        dom.dlgName.hidden = true; dom.dlgNote.hidden = true; dom.dlgTag.hidden = true;
        dom.dlgText.innerHTML = r.group.map(p => `<span class="dlg-part"${p.ch ? ` style="--c:${esc(p.ch.color)}"` : ''}>${p.name ? `<b class="dlg-part-name">${esc(p.name)}</b>` : ''}${p.note ? `<i class="dlg-part-note">${esc(p.note)}</i>` : ''}<span class="dlg-part-text">${esc(p.text)}</span></span>`).join('');
        dom.dlgSr.textContent = r.text;
        return;
      }
      dom.dlg.dataset.kind = r.ch ? 'speech' : 'narration';
      dom.dlg.style.setProperty('--speaker', r.ch ? r.ch.color : 'var(--muted)');
      dom.dlgName.textContent = r.name;
      dom.dlgName.hidden = !r.ch;
      dom.dlgNote.textContent = r.note;
      dom.dlgNote.hidden = !r.note;
      dom.dlgNote.classList.toggle('is-said', !!ln.saidFrom);
      dom.dlgTag.textContent = ui('placeholder');
      dom.dlgTag.hidden = !(ln.placeholder && Settings.placeholders);
      dom.dlgSr.textContent = (r.name ? r.name + ': ' : '') + r.text;
    },
    show(ln, tl, id, idx) {
      return new Promise(resolve => {
        const r = this.resolveLine(ln, tl);
        dom.dlgChoices.innerHTML = ''; dom.dlgChoices.hidden = true;
        dom.dlgText.hidden = false;
        this.render(r, ln);
        Actors.speaking(ln.group ? null : (ln.who || null));
        this.history.push({ ln, tl, memory: dom.frame.classList.contains('is-memory') });
        this.line = { ln, tl, id, idx, resolve, text: r.text, group: !!r.group };
        this.shownAt = performance.now();
        Log.log('line_shown', { dialogue: id, line: idx, who: r.group ? r.group.map(p => p.who || 'narration').join('+') : (ln.who || 'narration'), chars: r.text.length });
        Voice.play(ln);   // [V2.3 audio] recorded line, if there is one; it never advances the dialogue (the player does)
        // A grouped exchange appears whole (no typewriter); the player still advances it.
        if (r.group) { cancelAnimationFrame(this.raf); clearTimeout(this.autoT); this.state = 'typing'; this.finish(); }
        else this.type(r.text);
      });
    },
    type(full) {
      cancelAnimationFrame(this.raf); clearTimeout(this.autoT);
      this.state = 'typing'; dom.dlg.classList.remove('is-ready');
      const ms = SPEED_MS[Settings.speed];
      if (!ms) { dom.dlgText.textContent = full; this.finish(); return; }
      const t0 = performance.now(); let shown = -1;
      const step = () => {
        if (this.state !== 'typing') return;
        const n = Math.min(full.length, Math.floor((performance.now() - t0) / ms) + 1);
        if (n !== shown) { shown = n; dom.dlgText.textContent = full.slice(0, n); }
        if (n < full.length) this.raf = requestAnimationFrame(step); else this.finish();
      };
      step();
    },
    finish() {
      cancelAnimationFrame(this.raf);
      if (this.line && !this.line.group) dom.dlgText.textContent = this.line.text;
      this.state = 'waiting'; this.doneAt = performance.now();
      dom.dlg.classList.add('is-ready');
      this.scheduleAuto();
    },
    scheduleAuto() {
      clearTimeout(this.autoT);
      if (!Settings.auto || this.state !== 'waiting' || !this.line) return;
      const perChar = Settings.lang === 'zh' ? 110 : 38; // Chinese packs more meaning per character
      const len = this.line.text.length;
      this.autoT = setTimeout(() => { if (Panel.open) { this.scheduleAuto(); return; } this.advance('auto'); }, 1100 + len * perChar);
    },
    advance(src) {
      if (this.state === 'typing') {
        if (src === 'auto') return;
        State.stats.early++;
        Log.log('line_completed_early', { dialogue: this.line.id, line: this.line.idx, after_ms: Math.round(performance.now() - this.shownAt) });
        this.finish(); return;
      }
      if (this.state !== 'waiting' || !this.line) return;
      clearTimeout(this.autoT);
      const { id, idx, resolve } = this.line;
      Voice.stop();   // moving on cuts the recording
      State.stats.advances++; if (src === 'auto') State.stats.autoAdvances++;
      Log.log('line_advanced', { dialogue: id, line: idx, via: src, on_screen_ms: Math.round(performance.now() - this.shownAt), after_complete_ms: Math.round(performance.now() - this.doneAt) });
      this.state = null; this.line = null; dom.dlg.classList.remove('is-ready');
      resolve();
    },
    // Re-draw whatever is on screen in the current language, without moving the story on.
    relocalize() {
      if (this.line) {
        const r = this.resolveLine(this.line.ln, this.line.tl);
        this.line.text = r.text;
        this.render(r, this.line.ln);
        if (this.state === 'typing') { cancelAnimationFrame(this.raf); this.finish(); }
        else if (!r.group) dom.dlgText.textContent = r.text;
      }
      if (this.choiceCtx) this.choiceCtx.draw();
      if (this.g) this.gControlsDraw();
      Ambient.relocalize();
      dom.btnHistory.textContent = ui('history');
      dom.btnAuto.textContent = ui('auto');
      const nx = dom.dlg.querySelector('.dlg-next'); if (nx) nx.textContent = ui('continue');
    },
    choose(ln, tl, id, idx) {
      return new Promise(resolve => {
        this.state = 'choosing'; clearTimeout(this.autoT);
        dom.dlg.dataset.kind = 'choice';
        dom.dlg.style.setProperty('--speaker', 'var(--signal)');
        dom.dlgNote.hidden = true; dom.dlgTag.hidden = true;
        dom.dlgText.hidden = true; dom.dlgText.textContent = '';
        dom.dlg.classList.remove('is-ready');
        Actors.speaking(null);
        dom.dlgChoices.hidden = false;
        const shown = performance.now(), shownV = voyageNow();   // shownV [U2]: the same moment on the voyage clock, for the hidden-time overlap only
        const kind = ln.kind || 'required';
        const key = ln.id || ('choice:' + id + ':' + idx);
        // Options may carry `when` (player-observation flags). Unavailable options are left out entirely:
        // numbering, number keys and clicks all refer to the visible list; option IDs stay stable.
        const avail = ln.choice.filter(o => test(o.when));
        const locked = ln.choice.filter(o => !test(o.when)).map(o => o.id);
        if (!avail.length) {
          Log.log('choice_skipped', { dialogue: id, choice: key, unavailable: locked });
          this.state = null; dom.dlgChoices.hidden = true;
          resolve(null); return;
        }
        const optText = opt => { const z = Settings.lang !== 'en' ? at(tl.concat('choice', opt.id)) : null; return z && z.text ? z.text : opt.text; };
        const onKey = e => {
          if (Panel.open) return;
          const n = parseInt(e.key, 10);
          if (n >= 1 && n <= avail.length) { e.preventDefault(); pick(avail[n - 1], 'key'); }
        };
        const pick = (opt, via) => {
          document.removeEventListener('keydown', onKey);
          State.stats.choices.push({ id: key, option: opt.id });
          if (kind === 'required') State.stats.required.push({ id: key, step: ln.step || null, t: Log.now() });
          Log.log('choice_selected', { dialogue: id, choice: key, option: opt.id, text: opt.text, kind, step: ln.step || null, decide_ms: Math.round(performance.now() - shown), via,
            ...timedMeta(null, shownV, voyageNow()) });   // [U2] a choice is shown and taken in one session: spans_resume false, hidden_ms the hidden time inside it
          this.history.push({ you: true, opt, tl, memory: false, said: saidNow(opt, tl.concat('choice', opt.id)) });
          dom.dlgChoices.innerHTML = ''; dom.dlgChoices.hidden = true; this.state = null; this.choiceCtx = null;
          if (dom.dlgHint) dom.dlgHint.hidden = true;
          resolve(opt);
        };
        const draw = () => {
          dom.dlgName.textContent = (Settings.lang !== 'en' && at(tl.concat('prompt'))) || ln.prompt || ui('your_reply');
          dom.dlgName.hidden = false;
          dom.dlgSr.textContent = ui('choose_reply');
          if (dom.dlgHint) { dom.dlgHint.textContent = ui('choose_hint'); dom.dlgHint.hidden = false; }
          dom.dlgChoices.innerHTML = '';
          avail.forEach((opt, i) => {
            const b = document.createElement('button');
            b.type = 'button'; b.className = 'choice'; b.dataset.option = opt.id;
            // [V2.2 UI shell] Each option says what it does: a conversation (default), a document (`type: 'inspect'`) or
            // leaving (`type: 'leave'`). Icon + short label; the number is the existing keyboard shortcut.
            const k = CHOICE_ICON[opt.type] ? opt.type : 'talk';
            b.dataset.type = k;
            b.innerHTML = `${CHOICE_ICON[k]}<span class="choice-label">${esc(fillValues(optText(opt)))}</span><span class="choice-what"><span class="choice-key" aria-hidden="true">${i + 1}</span>${esc(ui('k_' + k))}</span>`;
            b.addEventListener('click', e => { e.stopPropagation(); pick(opt, 'click'); });
            dom.dlgChoices.appendChild(b);
          });
        };
        this.choiceCtx = { draw };
        draw();
        document.addEventListener('keydown', onKey);
        Log.log('choice_shown', Object.assign({ dialogue: id, choice: key, options: avail.map(o => o.id) }, locked.length ? { unavailable: locked } : {}));
      });
    }
  };


  /* ── [V2] Dialogue delivery ───────────────────────────────────────────
     How story text reaches the player. Content picks it per dialogue: { dialogue: id, mode: 'ambient' | 'grouped' }.
       ambient   short, non-blocking subtitles; no Next; the player keeps exploring (Ambient below)
       grouped   one short conversation that plays by itself, with pause / replay / skip (Dialogue.playGrouped); the action
                 list (and so any scene change after it) waits until it has finished or been skipped
       focused   choices, notes and boards: the game waits for the player (choose(), Note, chart.js) — unchanged; a choice
                 inside a grouped sequence is always shown and waited for
       classic   (no mode) the existing line-by-line dialogue, for scenes not migrated yet
     Inspectable detail (notes, Evidence Cards, the Captain's Journal) is unchanged.
     One voice at a time: a blocking dialogue, a note, a close-up or a scene change stops ambient lines, and a new voice
     line stops the one before. Skipping or leaving never drops state: for lines that were not shown, `do` actions that
     change state (STATE_ACTIONS) still run, presentational ones (sound, pointer, roll, guide) are dropped, and analytics
     `log` actions are recorded as <type>_skipped, so a briefing topic that was skipped is never counted as presented.
     Lines that were not shown still go into the History panel, marked as not shown. */
  const STATE_ACTIONS = ['actor', 'artState', 'set', 'evidence', 'memory', 'clock', 'morale', 'briefingNotes'];
  async function relocateActions(list, via) {
    for (const a of list || []) {
      if (a.if && !test(a.if)) continue;
      const key = Object.keys(a).find(k => k !== 'if' && Actions[k]);
      if (!key) continue;
      if (key === 'log') { Log.log((a.log.type || 'custom') + '_skipped', Object.assign({ via }, a.log.data)); continue; }
      if (!STATE_ACTIONS.includes(key)) continue;
      if (key === 'artState') { const id = State.scene; if (id) { State.artPatch[id] = Object.assign({}, State.artPatch[id], a.artState); Scene.paintArt(id); } continue; }
      try { await Actions[key](a[key], a, {}); } catch (err) { console.error(err); }
    }
  }
  // Reading time when there is no recorded voice: a base plus time per character (Chinese packs more meaning per character),
  // scaled by the Text speed setting. Never shorter than READ.min.
  const READ = { base: 1300, en: 52, zh: 150, min: 2200, gap: 160 };
  const READ_SPEED = { slow: 1.35, normal: 1, fast: 0.8, instant: 0.8 };
  const readMs = text => Math.max(READ.min, Math.round((READ.base + String(text || '').length * (Settings.lang === 'zh' ? READ.zh : READ.en)) * (READ_SPEED[Settings.speed] || 1)));
  // Something on top that the player is reading or using: timed delivery waits while it is open.
  const overlayOpen = () => !!(Panel.open || document.querySelector('#evidence-reveal[open], .cb-sheet:not([hidden]), #cb:not([hidden]), #docinsp:not([hidden]), .hud-pop:not([hidden])'));

  /* Recorded voice (optional): a line may name `voice: 'key'`; the file is C.voice[key] (or the language file's voice[key]).
     When it loads and sound is on, the line lasts as long as the recording; otherwise the reading-time fallback applies. */
  const Voice = {
    cur: null,
    url(ln) { const k = ln && ln.voice; if (!k) return null; const z = Z(); return (z && z.voice && z.voice[k]) || (C.voice && C.voice[k]) || null; },
    play(ln) {
      this.stop();
      // [V2.3 audio] Embedded recordings (audio.js) are keyed by ln.voice and played through Web Audio.
      const ext = ln && ln.voice && Settings.sound && window.VoyageAudio && window.VoyageAudio.voice ? window.VoyageAudio.voice(ln.voice) : null;
      if (ext) { this.cur = ext; Log.log('voice_play', { key: ln.voice, ms: ext.ms }); return Promise.resolve(ext.ms); }
      const src = this.url(ln);
      if (!src || !Settings.sound) return Promise.resolve(null);
      return new Promise(res => {
        const a = new Audio(); this.cur = a; let done = false;
        const fin = v => { if (!done) { done = true; res(v); } };
        a.addEventListener('loadedmetadata', () => {
          const ms = isFinite(a.duration) && a.duration > 0 ? Math.round(a.duration * 1000) + 350 : null;
          if (this.cur === a) { const p = a.play(); if (p && p.catch) p.catch(() => {}); }
          Log.log('voice_play', { key: ln.voice, ms });
          fin(ms);
        });
        a.addEventListener('error', () => fin(null));
        setTimeout(() => fin(null), 1500);
        a.src = src; a.load();
      });
    },
    pause() { if (this.cur) try { this.cur.pause(); } catch (_) { /* ignore */ } },
    resume() { if (this.cur && this.cur.paused) { const p = this.cur.play(); if (p && p.catch) p.catch(() => {}); } },
    stop() { if (this.cur) { try { this.cur.pause(); } catch (_) { /* ignore */ } this.cur = null; } }
  };

  /* AMBIENT: subtitles over the scene, one line after another, no Next and no input captured. Hotspots stay live, unless
     the content asks for { hold: true }: then the scene's hotspots are not offered until the lines end or are closed. */
  const Ambient = {
    el: null, run: null,
    node() {
      if (this.el) return this.el;
      const n = document.createElement('div');
      n.id = 'ambient'; n.className = 'ambient'; n.hidden = true;
      n.innerHTML = '<p class="amb-line" role="status" aria-live="polite"></p><button type="button" class="amb-next"><span aria-hidden="true">›</span></button><button type="button" class="amb-x"><span aria-hidden="true">×</span></button>';
      n.querySelector('.amb-x').addEventListener('click', e => { e.stopPropagation(); this.stop('dismissed'); });
      // Move the current line on early: the Next button or a click on the subtitle itself (never a click on the scene).
      n.querySelector('.amb-next').addEventListener('click', e => { e.stopPropagation(); this.skipLine('button'); });
      n.querySelector('.amb-line').addEventListener('click', e => { e.stopPropagation(); this.skipLine('click'); });
      // In the frame next to the tutorial prompt, like it: over the bottom of the stage, below the stage on an upright phone.
      dom.frame.insertBefore(n, dom.dlg);
      return (this.el = n);
    },
    play(lines, id, tp, opt) {
      const prev = this.stop('replaced');
      const r = { id, tp, hold: !!(opt && opt.hold), scene: State.scene, items: (lines || []).map((ln, i) => ({ ln, tl: tp.concat(i), idx: String(i) })), i: 0, timer: 0, cur: null, gen: 0, key: null };
      this.run = r;
      r.key = Input.push(() => this.skipLine('key'));   // Space, Enter or → while the subtitles are running
      Log.log('dialogue_start', { dialogue: id, lines: r.items.length, mode: 'ambient', ...(r.hold ? { hold: true } : {}) });
      if (r.hold) Hotspots.render();
      Promise.resolve(prev).then(() => this.next(r));
    },
    // The player moves the current line on before its voice or reading time is up. The rest still plays by itself.
    skipLine(src) {
      const r = this.run; if (!r || !r.cur || Dialogue.blocking() || overlayOpen()) return;
      clearTimeout(r.timer); Voice.stop(); r.gen++;
      Log.log('ambient_line_skipped', { dialogue: r.id, line: r.cur.idx, input: src });
      r.i = r.items.indexOf(r.cur) + 1; this.next(r);
    },
    async next(r) {
      if (this.run !== r) return;
      const gen = r.gen;
      if (Dialogue.blocking() || overlayOpen()) { r.timer = setTimeout(() => this.next(r), 400); return; }   // never over a blocking line
      if (r.i >= r.items.length) return this.finish(r, 'end');
      const it = r.items[r.i];
      if (it.ln.if && !test(it.ln.if)) { r.i++; return this.next(r); }
      it.shown = true;
      Markers.clear();
      if (it.ln.do) await run(it.ln.do);
      if (this.run !== r || r.gen !== gen) return;
      const text = this.draw(it);
      Actors.speaking(it.ln.who || null);
      Dialogue.history.push({ ln: it.ln, tl: it.tl, memory: dom.frame.classList.contains('is-memory'), mode: 'ambient' });
      Log.log('line_shown', { dialogue: r.id, line: it.idx, who: it.ln.who || 'narration', chars: text.length, mode: 'ambient' });
      const v = await Voice.play(it.ln);
      if (this.run !== r || r.gen !== gen) return;
      r.timer = setTimeout(() => { if (this.run !== r || r.gen !== gen) return; r.i++; this.next(r); }, (v || readMs(text)) + READ.gap);
    },
    draw(it) {
      const r = this.run; if (!r) return '';
      r.cur = it;
      const res = Dialogue.resolveLine(it.ln, it.tl), n = this.node();
      const parts = res.group || [res];
      n.querySelector('.amb-line').innerHTML = parts.map(p => `<span class="amb-part"${p.ch ? ` style="--c:${esc(p.ch.color)}"` : ''}>${p.name ? `<b class="amb-name">${esc(p.name)}</b>` : ''}<span class="amb-text">${esc(p.text)}</span></span>`).join('');
      const x = n.querySelector('.amb-x'); x.setAttribute('aria-label', ui('hide_subtitles')); x.title = ui('hide_subtitles');
      const nx = n.querySelector('.amb-next'); nx.setAttribute('aria-label', ui('next_line')); nx.title = ui('next_line');
      if (n.hidden) { n.hidden = false; void n.offsetWidth; }
      n.classList.add('is-on');
      return res.text;
    },
    relocalize() { if (this.run && this.run.cur) this.draw(this.run.cur); },
    finish(r, how) {
      if (this.run !== r) return;
      clearTimeout(r.timer); this.run = null; this.hide(); Input.pop(r.key);
      Log.log('dialogue_end', { dialogue: r.id, mode: 'ambient', how });
      if (r.hold) Hotspots.render();
      Guide.afterAmbient();
    },
    hide() { const n = this.el; if (n) { n.classList.remove('is-on'); n.hidden = true; } Actors.speaking(null); Markers.clear(); },
    // Stop now (a blocking line, a note, a scene change, the player's ×). Lines not shown yet keep their state actions.
    async stop(reason) {
      const r = this.run; if (!r) return;
      this.run = null; clearTimeout(r.timer); Voice.stop(); this.hide(); Input.pop(r.key);
      const rest = r.items.slice(r.cur ? r.items.indexOf(r.cur) + 1 : r.i).filter(it => !it.shown && !(it.ln.if && !test(it.ln.if)));
      for (const it of rest) Dialogue.history.push({ ln: it.ln, tl: it.tl, memory: dom.frame.classList.contains('is-memory'), mode: 'ambient', skipped: true });
      Log.log('ambient_stopped', { dialogue: r.id, reason, shown: r.items.filter(it => it.shown).map(it => it.idx), not_shown: rest.map(it => it.idx) });
      Log.log('dialogue_end', { dialogue: r.id, mode: 'ambient', how: reason });
      if (State.scene === r.scene) for (const it of rest) await relocateActions(it.ln.do, 'ambient_' + reason);
      if (r.hold) Hotspots.render();
      Guide.afterAmbient();
    }
  };

  /* GROUPED: Dialogue.playGrouped(lines, id, tp). Each line stays for its voice or reading time, then the next one comes.
     Controls: Pause / Resume (P), Replay from the start (R), Skip the rest (S or Escape). Click, Space, Enter or → move to
     the next line sooner. A choice inside the sequence is shown and waited for; Skip stops at it. */
  Object.assign(Dialogue, {
    g: null,
    blocking() { return !!(this.line || this.state === 'choosing' || this.g); },
    async playGrouped(lines, id, tp) {
      await Ambient.stop('grouped');
      this.open();
      dom.dlg.classList.add('is-grouped');
      const g = this.g = { id, items: (lines || []).map((ln, i) => ({ ln, tl: tp.concat(i), idx: String(i) })), i: 0, paused: false, timer: 0, left: 0, t0: 0, wake: null, ran: new Set(), replays: 0, dur: 0 };
      this.gControls(true);
      Log.log('dialogue_start', { dialogue: id, lines: g.items.length, mode: 'grouped' });
      const h = Input.push(src => this.gSignal('next', src));
      let how = 'end';
      try {
        while (g.i < g.items.length) {
          const it = g.items[g.i];
          if (it.ln.choice) {
            const opt = await this.choose(it.ln, it.tl, id, it.idx);
            if (opt) {
              const optPath = it.tl.concat('choice', opt.id);
              const said = saidNow(opt, optPath);
              if (opt.do) await run(opt.do); // [4.2] as in sequence(): the option's own actions, when it is picked
              const then = (opt.then || []).map((l, j) => ({ ln: j === 0 ? Object.assign({ saidFrom: { opt, path: optPath, said } }, l) : l, tl: optPath.concat('then', j), idx: it.idx + opt.id + '.' + j }));
              g.items.splice(g.i + 1, 0, ...then);
            }
            g.ran.add(it); g.i++; continue;
          }
          if (it.ln.if && !test(it.ln.if)) { g.i++; continue; }
          Markers.clear();
          if (it.ln.do && !g.ran.has(it)) { g.ran.add(it); await run(it.ln.do); }
          g.ran.add(it);
          const r = this.resolveLine(it.ln, it.tl);
          dom.dlgChoices.innerHTML = ''; dom.dlgChoices.hidden = true; dom.dlgText.hidden = false;
          this.render(r, it.ln);
          if (!r.group) dom.dlgText.textContent = r.text;
          Actors.speaking(it.ln.group ? null : (it.ln.who || null));
          this.history.push({ ln: it.ln, tl: it.tl, memory: dom.frame.classList.contains('is-memory'), mode: 'grouped' });
          this.line = { ln: it.ln, tl: it.tl, id, idx: it.idx, resolve: () => {}, text: r.text, group: !!r.group, grouped: true };
          this.state = 'waiting'; dom.dlg.classList.add('is-ready');
          this.shownAt = performance.now();
          Log.log('line_shown', { dialogue: id, line: it.idx, who: r.group ? r.group.map(p => p.who || 'narration').join('+') : (it.ln.who || 'narration'), chars: r.text.length, mode: 'grouped' });
          const v = await Voice.play(it.ln);
          const sig = await this.gWait((v || readMs(r.text)) + READ.gap);
          if (sig === 'skip') { const stop = await this.gSkip(); if (stop == null) { how = 'skipped'; break; } g.i = stop; continue; }
          if (sig === 'replay') { g.replays++; Voice.stop(); Log.log('grouped_replay', { dialogue: id, from_line: it.idx, replays: g.replays }); g.i = 0; continue; }
          State.stats.advances++; if (sig === 'timer') State.stats.autoAdvances++;
          Log.log('line_advanced', { dialogue: id, line: it.idx, via: sig === 'timer' ? 'auto' : (g.via || sig), on_screen_ms: Math.round(performance.now() - this.shownAt), mode: 'grouped' });
          g.via = null;
          Voice.stop();
          g.i++;
        }
      } finally {
        Input.pop(h); Voice.stop(); clearTimeout(g.timer);
        this.gControls(false); this.g = null;
        dom.dlg.classList.remove('is-grouped', 'is-paused');
        this.close();
        Log.log('dialogue_end', { dialogue: id, mode: 'grouped', how });
      }
    },
    gWait(ms) {
      const g = this.g;
      return new Promise(res => { g.wake = sig => { clearTimeout(g.timer); g.wake = null; res(sig); }; g.left = ms; g.dur = ms; this.gArm(true); });
    },
    gArm(fresh) {
      const g = this.g; if (!g || g.paused || !g.wake) return;
      clearTimeout(g.timer); g.t0 = performance.now();
      this.gBar(fresh);
      g.timer = setTimeout(() => {
        if (!this.g || !g.wake) return;
        if (overlayOpen()) { g.left = 700; return this.gArm(); }      // the player opened History, the Journal or a card
        g.wake('timer');
      }, g.left);
    },
    gSignal(sig, via) {
      const g = this.g; if (!g) return;
      if (sig === 'pause') {
        if (g.paused) return this.gSignal('resume', via);
        g.paused = true; clearTimeout(g.timer); g.left = Math.max(400, g.left - (performance.now() - g.t0));
        Voice.pause(); dom.dlg.classList.add('is-paused'); this.gBar(false);
        Log.log('grouped_pause', { dialogue: g.id, line: (g.items[g.i] || {}).idx, via });
        return this.gControlsDraw();
      }
      if (sig === 'resume') {
        if (!g.paused) return;
        g.paused = false; dom.dlg.classList.remove('is-paused'); Voice.resume();
        Log.log('grouped_resume', { dialogue: g.id, line: (g.items[g.i] || {}).idx, via });
        this.gControlsDraw(); return this.gArm();
      }
      if (['next', 'skip', 'replay'].includes(sig) && g.wake) {
        if (g.paused) { g.paused = false; dom.dlg.classList.remove('is-paused'); this.gControlsDraw(); }
        if (sig !== 'next') Log.log('grouped_' + sig + '_pressed', { dialogue: g.id, line: (g.items[g.i] || {}).idx, via });
        g.via = via; g.wake(sig);
      }
    },
    // Skip the rest (up to a choice, which is still shown). Returns the index to continue at, or null when finished.
    async gSkip() {
      const g = this.g; Voice.stop();
      let stop = g.items.findIndex((it, k) => k > g.i && it.ln.choice);
      if (stop < 0) stop = null;
      const rest = g.items.slice(g.i + 1, stop == null ? undefined : stop).filter(it => !g.ran.has(it) && !(it.ln.if && !test(it.ln.if)));
      Log.log('grouped_skip', { dialogue: g.id, from_line: (g.items[g.i] || {}).idx, not_shown: rest.map(it => it.idx), to_choice: stop != null });
      for (const it of rest) {
        g.ran.add(it);
        this.history.push({ ln: it.ln, tl: it.tl, memory: dom.frame.classList.contains('is-memory'), mode: 'grouped', skipped: true });
        await relocateActions(it.ln.do, 'grouped_skip');
      }
      return stop;
    },
    gControls(on) {
      let c = dom.dlg.querySelector('.dlg-gctl');
      if (!on) { if (c) c.remove(); return; }
      if (!c) {
        c = document.createElement('div'); c.className = 'dlg-gctl';
        c.innerHTML = '<span class="dlg-gprog" aria-hidden="true"><i></i></span><span class="dlg-gcount"></span><button type="button" class="mini" data-g="pause"></button><button type="button" class="mini" data-g="replay"></button><button type="button" class="mini" data-g="skip"></button>';
        c.addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (!b) return; e.stopPropagation(); this.gSignal(b.dataset.g, 'button'); b.blur(); });
        dom.dlg.querySelector('.dlg-foot').prepend(c);
      }
      this.gControlsDraw();
    },
    gControlsDraw() {
      const g = this.g, c = dom.dlg.querySelector('.dlg-gctl'); if (!g || !c) return;
      const b = k => c.querySelector('[data-g="' + k + '"]');
      b('pause').textContent = g.paused ? ui('g_resume') : ui('g_pause');
      b('pause').setAttribute('aria-pressed', String(g.paused));
      b('pause').setAttribute('aria-keyshortcuts', 'P');
      b('replay').textContent = ui('g_replay'); b('replay').setAttribute('aria-keyshortcuts', 'R');
      b('skip').textContent = ui('g_skip'); b('skip').setAttribute('aria-keyshortcuts', 'S Escape');
      const shown = g.items.slice(0, g.i + 1).filter(it => !(it.ln.if && !test(it.ln.if)) && !it.ln.choice).length;
      const total = g.items.filter(it => !(it.ln.if && !test(it.ln.if)) && !it.ln.choice).length;
      c.querySelector('.dlg-gcount').textContent = ui('g_progress', { i: Math.min(shown, total), n: total });
    },
    gBar(fresh) {
      const g = this.g, bar = dom.dlg.querySelector('.dlg-gprog i'); if (!g || !bar) return;
      this.gControlsDraw();
      const done = g.dur ? 1 - g.left / g.dur : 0;
      bar.style.transition = 'none'; bar.style.width = (fresh ? 0 : done * 100).toFixed(1) + '%'; void bar.offsetWidth;
      if (!g.paused && !reduceMotion) { bar.style.transition = `width ${g.left}ms linear`; bar.style.width = '100%'; }
    }
  });
  document.addEventListener('keydown', e => {
    if (!Dialogue.g || Panel.open || e.metaKey || e.ctrlKey || e.altKey) return;
    if (overlayOpen()) return;
    const t = e.target; if (t && t.closest && t.closest('input, select, textarea')) return;
    const k = e.key.toLowerCase();
    if (k === 'p') { e.preventDefault(); Dialogue.gSignal('pause', 'key'); }
    else if (k === 'r') { e.preventDefault(); Dialogue.gSignal('replay', 'key'); }
    else if (k === 's' || e.key === 'Escape') { e.preventDefault(); Dialogue.gSignal('skip', 'key'); }
  });

  /* ── Close-ups, notes, title cards ──────────────────────────────────── */
  const Inspect = {
    cur: null,
    draw() {
      const id = this.cur, d = C.inspects[id]; if (!d) return;
      const z = at(['inspects', id]);
      const art = ART.inspect[d.art];
      const title = pick(d, z, 'title'), alt = pick(d, z, 'alt') || title;
      const card = dom.inspect.querySelector('.insp-card');
      const html = `<figcaption class="insp-label">${esc(title)}</figcaption><div class="insp-art" role="img" aria-label="${esc(alt)}">${art ? art() : ''}</div>`;
      if (card) card.innerHTML = html; else dom.inspect.innerHTML = `<figure class="insp-card">${html}</figure>`;
      const hint = dom.inspect.querySelector('.tap-hint'); if (hint) hint.textContent = ui('continue');
      return alt;
    },
    async open(id) {
      const d = C.inspects[id]; if (!d) { console.warn('[voyage] missing inspect', id); return; }
      await Ambient.stop('inspect');
      this.cur = id; dom.inspect.innerHTML = '';
      const alt = this.draw();
      dom.inspect.hidden = false; void dom.inspect.offsetWidth; dom.inspect.classList.add('is-open');
      dom.dlgSr.textContent = alt;
      const t = Log.now();
      Log.log('inspect_open', { id });
      if (d.lines && d.lines.length) await Dialogue.play(d.lines, 'inspect:' + id, ['inspects', id, 'lines']);
      else { dom.inspect.insertAdjacentHTML('beforeend', `<p class="tap-hint">${esc(ui('continue'))}</p>`); await waitAdvance(); }
      dom.inspect.classList.remove('is-open'); await sleep(D(200));
      dom.inspect.hidden = true; dom.inspect.innerHTML = ''; this.cur = null;
      Log.log('inspect_close', { id, open_ms: Log.now() - t });
    }
  };

  const Note = {
    cur: null,
    draw() {
      const n = C.notes[this.cur]; if (!n) return '';
      const z = at(['notes', this.cur]);
      const heading = pick(n, z, 'heading') || '', text = pick(n, z, 'text') || '';
      /* Historical evidence card (content: notes.<id>.card): the same record laid out as date and source → what was
         found at the time → any note on it. Presentation only: `text` above stays the full record (Journal, Records &
         Log, the log's `chars`), and the card must not say more than that text does. */
      const k = pick(n, z, 'card');
      if (k) {
        const art = n.card && n.card.art, src = art && window.VOYAGE_CARD_ART && window.VOYAGE_CARD_ART[art.key];
        const fig = src ? `<svg class="hist-fig" viewBox="${art.crop.join(' ')}" role="img" aria-label="${esc(k.artAlt || '')}"><image href="${esc(src.src)}" width="${src.w}" height="${src.h}"/></svg>` : '';
        dom.note.innerHTML = `<div class="note-card note-hist" role="note"><div class="hist-paper">
          <p class="hist-kick">${esc(k.kicker)}</p><span class="hist-src">${esc(k.source)}</span>
          <div class="hist-body${fig ? '' : ' no-fig'}"><div><p class="hist-lab">${esc(k.foundLabel)}</p><h2 class="hist-find">${esc(k.finding)}</h2><p class="hist-det">${esc(k.detail)}</p></div>${fig}</div>
          ${k.pencil ? `<div class="hist-pencil"><p class="hist-lab">${esc(k.pencilLabel)}</p><p class="hist-hand">${esc(k.pencil)}</p></div>` : ''}
        </div><div class="hist-foot"><span class="hist-go">${esc(ui('continue'))}</span></div></div>`;
        return [k.kicker, k.source, k.finding, k.detail, k.pencil].filter(Boolean).join('. ');
      }
      dom.note.innerHTML = `<div class="note-card note--${esc(n.style || 'pencil')}" role="note"><div class="note-head">${esc(heading)}</div><p class="note-text">${esc(text)}</p><div class="note-foot">${esc(ui('continue'))}</div></div>`;
      return (heading ? heading + '. ' : '') + text;
    },
    async show(id) {
      const n = C.notes[id]; if (!n) { console.warn('[voyage] missing note', id); return; }
      await Ambient.stop('note');
      if (n.inspect && n.inspect.regions) return DocInspect.show(id);   // [v0.9] documents the player can examine
      this.cur = id;
      dom.dlgSr.textContent = this.draw();
      dom.note.hidden = false; void dom.note.offsetWidth; dom.note.classList.add('is-open');
      const t = Log.now();
      Log.log('note_shown', { id, chars: n.text.length, ...(n.card ? { view: 'card' } : {}) });
      await waitAdvance();
      Log.log('note_closed', { id, read_ms: Log.now() - t });
      dom.note.classList.remove('is-open'); await sleep(D(220));
      dom.note.hidden = true; dom.note.innerHTML = ''; this.cur = null;
    }
  };

  /* ── Document inspector [v0.9] ─────────────────────────────────────
     A note whose content has `inspect.regions` (the weather fax) opens full-screen as the physical document, and the
     player can examine it line by line. It is still the `note` action: the action list waits until it is closed, so
     anything set after it (d23_fax_viewed) means "opened and put back". Region notes only restate what is printed or
     what the Captain already knows; they never judge the document, and nothing is highlighted before it is examined.
     Logged: note_shown / document_inspect_open / document_region_inspected / document_inspect_close / note_closed. */
  const DocInspect = {
    cur: null, sel: null, seenNow: null, el: null,
    node() {
      if (this.el) return this.el;
      const n = document.createElement('div');
      n.id = 'docinsp'; n.className = 'docinsp'; n.hidden = true;
      n.setAttribute('role', 'dialog'); n.setAttribute('aria-modal', 'true'); n.setAttribute('aria-labelledby', 'docinsp-title');
      (document.getElementById('app') || document.body).appendChild(n);
      n.addEventListener('click', e => {
        const r = e.target.closest('[data-reg]');
        if (r) { this.select(r.dataset.reg, e.detail === 0 ? 'key' : 'pointer'); return; }
        if (e.target.closest('[data-close]')) { this.finish('close'); return; }
        if (e.target === n) this.finish('backdrop');         // the dimmed backdrop puts it back
      });
      n.addEventListener('keydown', e => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.finish('escape'); return; }
        const regs = Array.from(n.querySelectorAll('[data-reg]'));
        const i = regs.indexOf(document.activeElement);
        if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && regs.length) {
          e.preventDefault();
          const j = i < 0 ? 0 : (i + (e.key === 'ArrowDown' ? 1 : regs.length - 1)) % regs.length;
          regs[j].focus();
        }
        if (e.key === 'Tab') {                               // keep focus inside the dialog
          const f = Array.from(n.querySelectorAll('button'));
          if (!f.length) return;
          if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
          else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
        }
      });
      return (this.el = n);
    },
    // An explicit close (button, Escape, backdrop) resolves at once; Space / Enter elsewhere still advance as for any note.
    finish(how) { if (this.done) { const d = this.done; this.done = null; d(how); } },
    rz(rid) { return at(['notes', this.cur, 'inspect', 'regions', rid]) || null; },
    draw() {
      const id = this.cur, n = C.notes[id], z = at(['notes', id]) || null;
      const heading = pick(n, z, 'heading') || '', text = pick(n, z, 'text') || '';
      const I = n.inspect, IZ = (z && z.inspect) || null;
      const lines = text.split('\n'), byLine = {};
      I.regions.forEach(r => r.lines.forEach(k => { byLine[k] = r; }));
      let sheet = '';
      for (let i = 0; i < lines.length;) {
        const r = byLine[i];
        if (!r) { sheet += `<div class="doc-line">${esc(lines[i]) || '&nbsp;'}</div>`; i++; continue; }
        const grp = [];
        while (i < lines.length && byLine[i] === r) { grp.push(lines[i]); i++; }
        const lab = pick(r, this.rz(r.id), 'label') || r.id, on = this.sel === r.id;
        sheet += `<button type="button" class="doc-reg${on ? ' is-sel' : ''}" data-reg="${esc(r.id)}" aria-pressed="${on}" aria-label="${esc(lab + ': ' + grp.join(' '))}">${grp.map(esc).join('<br>')}</button>`;
      }
      const s = this.sel ? I.regions.find(r => r.id === this.sel) : null;
      const loupe = s
        ? `<div class="doc-loupe-k">${esc(pick(s, this.rz(s.id), 'label') || s.id)}</div><div class="doc-zoom" aria-hidden="true">${s.lines.map(k => esc(lines[k])).join('<br>')}</div><p class="doc-note">${esc(pick(s, this.rz(s.id), 'note') || '')}</p>`
        : `<p class="doc-hint">${esc(pick(I, IZ, 'hint') || '')}</p>`;
      this.node().innerHTML = `<div class="doc-card">
        <div class="doc-head" id="docinsp-title">${esc(heading)}</div>
        <div class="doc-body">
          <div class="doc-paper note--${esc(n.style || 'pencil')}"><span class="doc-tape l" aria-hidden="true"></span><span class="doc-tape r" aria-hidden="true"></span><div class="doc-sheet">${sheet}</div></div>
          <aside class="doc-loupe${s ? ' is-on' : ''}" aria-live="polite">${loupe}</aside>
        </div>
        <div class="doc-foot"><button type="button" class="doc-close" data-close>${esc(pick(I, IZ, 'close') || ui('close'))}</button></div>
      </div>`;
      return (heading ? heading + '. ' : '') + text;
    },
    select(rid, via) {
      const rec = State.docs[this.cur]; if (!rec) return;
      const first = !rec.regions[rid];
      rec.regions[rid] = (rec.regions[rid] || 0) + 1;
      if (!this.seenNow.includes(rid)) this.seenNow.push(rid);
      this.sel = rid;
      Log.log('document_region_inspected', { id: this.cur, region: rid, first, via });
      this.draw();
      const b = this.node().querySelector('[data-reg="' + rid + '"]'); if (b) b.focus({ preventScroll: true });
    },
    async show(id) {
      const n = C.notes[id];
      this.cur = id; this.sel = null; this.seenNow = [];
      const rec = State.docs[id] = State.docs[id] || { opened: 0, regions: {} };
      rec.opened++;
      const back = document.activeElement;
      const el = this.node();
      dom.dlgSr.textContent = this.draw();
      el.hidden = false; void el.offsetWidth; el.classList.add('is-open');
      const t = Log.now();
      Log.log('note_shown', { id, chars: n.text.length, inspector: true });
      Log.log('document_inspect_open', { id, first: rec.opened === 1, opened: rec.opened });
      const f = el.querySelector('[data-reg]'); if (f) f.focus({ preventScroll: true });
      const w = waitAdvance();
      const how = await Promise.race([w, new Promise(r => { this.done = r; })]);
      w.cancel(); this.done = null;
      Log.log('document_inspect_close', { id, open_ms: Log.now() - t, regions: this.seenNow.slice(), regions_ever: Object.keys(rec.regions), how: typeof how === 'string' ? how : 'input' });
      Log.log('note_closed', { id, read_ms: Log.now() - t });
      el.classList.remove('is-open'); await sleep(D(200));
      el.hidden = true; el.innerHTML = ''; this.cur = null; this.sel = null;
      if (back && back.isConnected && back.focus) back.focus({ preventScroll: true });
    }
  };

  /* Title: the large centred lettering. Three uses, each with its own behaviour:
       chapter title   { title: { kicker, text, sub, ms } }            covers the scene, waits for its time or a click
       passing title   { title: { ..., pass: true, wait } }            [11-20] time passing or a new stage of the day: the
                       same lettering with only a soft shade behind the words; the scene stays in view, it takes no
                       input, and the action list goes on at once (or after `wait` ms, for a title that a full-page
                       board would otherwise hide). Its time on screen is reading time and is not shortened by reduced motion.
       persistent card { title: { ..., persist: true, fade } }          the end cards; stays until hidden. */
  const Title = {
    cur: null, gen: 0,
    draw() {
      const o = this.cur; if (!o) return;
      const z = Settings.lang !== 'en' && o.i18n ? at(o.i18n) : undefined;
      const zo = typeof z === 'string' ? { text: z } : z;
      const kicker = pick(o, zo, 'kicker'), text = fillValues(pick(o, zo, 'text')), sub = pick(o, zo, 'sub');   // text: a live value may stand in it ({{name}}), e.g. the time of the day's last result
      const extra = typeof o.extra === 'function' ? o.extra() : '';   // e.g. the end card's recap button (chart.js), redrawn with the language
      dom.title.innerHTML = `<div class="title-card">${kicker ? `<div class="t-kicker">${esc(kicker)}</div>` : ''}<div class="t-main">${esc(text)}</div>${sub ? `<div class="t-sub">${esc(sub)}</div>` : ''}${extra ? `<div class="t-extra">${extra}</div>` : ''}</div>`;
      dom.dlgSr.textContent = [kicker, text, sub].filter(Boolean).join('. ');
    },
    async show(o) {
      const gen = ++this.gen;
      this.cur = o;
      dom.title.className = 'layer title' + (o.size === 'small' ? ' is-small' : '') + (o.prompt ? ' is-prompt' : '') + (o.pass ? ' is-pass' : '') + (o.fade ? ' is-gentle' : '');
      this.draw();
      dom.title.hidden = false; void dom.title.offsetWidth; dom.title.classList.add('is-open');
      Log.log('title_shown', Object.assign({ text: fillValues(o.text) }, o.pass ? { pass: true } : {}));
      if (o.persist) return;
      if (o.pass) {
        // Goes by itself; a later title (or the end card) simply takes its place.
        setTimeout(() => { if (this.gen !== gen) return; dom.title.classList.remove('is-open');
          setTimeout(() => { if (this.gen !== gen) return; dom.title.hidden = true; dom.title.innerHTML = ''; this.cur = null; }, 380); }, o.ms || 1200);
        if (o.wait) await sleep(D(o.wait));
        return;
      }
      const w = waitAdvance();
      const r = await Promise.race([sleep(o.ms || 2400).then(() => 'timer'), w]);
      w.cancel();
      if (r !== 'timer') Log.log('title_skipped', { text: fillValues(o.text) });
      if (this.gen !== gen) return;
      dom.title.classList.remove('is-open'); await sleep(D(350));
      if (this.gen !== gen) return;
      dom.title.hidden = true; dom.title.innerHTML = ''; this.cur = null;
    },
    // Take down a persistent card (the end card) so another scene can follow it.
    async hide() { if (!this.cur) return; ++this.gen; dom.title.classList.remove('is-open'); await sleep(D(350)); dom.title.hidden = true; dom.title.innerHTML = ''; this.cur = null; }
  };

  /* ── Transitions ────────────────────────────────────────────────────── */
  const veil = (cls, on) => { dom.veil.className = 'veil ' + cls + (on ? ' on' : ''); };
  // A frozen copy of the outgoing scene, faded out over the incoming one (cross-fade).
  const Ghost = {
    el: null,
    make(ownDefs) {
      this.clear();
      const g = dom.world.cloneNode(true);
      g.id = ''; g.className = 'scene-ghost';
      g.style.filter = getComputedStyle(dom.world).filter;
      g.querySelectorAll('.hs').forEach(button => button.remove());
      g.querySelectorAll('#art, #actors, #fg').forEach(n => n.removeAttribute('id'));
      // ownDefs: give the copy's SVG gradients their own ids, so the frozen picture keeps its own colours while the
      // repainted scene underneath (same art, same ids) changes. Used by the artState cross-fade only.
      if (ownDefs) {
        const map = {};
        g.querySelectorAll('svg [id]').forEach(n => { map[n.id] = n.id + '-gh'; n.id = map[n.id]; });
        g.querySelectorAll('svg *').forEach(n => ['fill', 'stroke', 'style', 'filter', 'clip-path', 'mask'].forEach(k => {
          const v = n.getAttribute(k); if (v && v.includes('url(#')) n.setAttribute(k, v.replace(/url\(#([^)]+)\)/g, (m, id) => map[id] ? 'url(#' + map[id] + ')' : m));
        }));
      }
      dom.world.after(g); this.el = g;
    },
    async fade(ms) {
      const g = this.el; if (!g) return;
      g.style.transition = `opacity ${D(ms)}ms ease`; void g.offsetWidth; g.style.opacity = '0';
      await sleep(D(ms)); this.clear();
    },
    clear() { if (this.el) { this.el.remove(); this.el = null; } }
  };
  const Transition = {
    fade: { async out() { veil('v-dark', true); await sleep(D(320)); }, async in() { veil('v-dark', false); await sleep(D(320)); } },
    cut: { async out() { veil('v-dark fast', true); await sleep(D(150)); }, async in() { veil('v-dark fast', false); await sleep(D(160)); } },
    zoom: {
      async out() {
        const r = State.lastRect;
        if (r) dom.motion.style.transformOrigin = `${((r[0] + r[2] / 2) / SW * 100).toFixed(2)}% ${((r[1] + r[3] / 2) / SH * 100).toFixed(2)}%`;
        dom.motion.classList.add('is-zooming'); veil('v-dark slow', true); await sleep(D(560));
      },
      async in() { veil('v-dark', false); await sleep(D(320)); }
    },
    // Warm, slightly desaturated cross-fade into the memory (sound muffles with it).
    'memory-in': {
      async out() { dom.frame.classList.add('is-remembering'); await sleep(D(520)); Ghost.make(); },
      async in() { dom.frame.classList.remove('is-remembering'); veil('v-warm half', true); await Ghost.fade(1500); veil('v-warm slow', false); await sleep(D(600)); }
    },
    'memory-out': {
      async out() { Ghost.make(); },
      async in() { veil('v-warm half', true); await Ghost.fade(1400); veil('v-warm slow', false); await sleep(D(500)); }
    },
    light: { async out() { veil('v-light slow', true); await sleep(D(720)); }, async in() { veil('v-light slow', false); await sleep(D(900)); } },
    // [V2.3 environments] Down the ladder into a hold, and back up: the view sinks (or rises) as it goes dark. No loading screen.
    down: { async out() { dom.motion.classList.add('is-descending'); veil('v-dark', true); await sleep(D(460)); }, async in() { veil('v-dark', false); await sleep(D(380)); } },
    up: { async out() { dom.motion.classList.add('is-ascending'); veil('v-dark', true); await sleep(D(460)); }, async in() { veil('v-light', false); veil('v-dark', false); await sleep(D(380)); } },
    // Unhurried fade through dark, for hours passing within a day (Day 22 morning → evening).
    later: { async out() { veil('v-dark slow', true); await sleep(D(900)); await sleep(D(500)); }, async in() { veil('v-dark slow', false); await sleep(D(800)); } },
    // [11-20] Into the evening light (17:30 → 18:00 Point Meridian): a true cross-fade, the scene is never dark.
    evening: { async out() { Ghost.make(true); }, async in() { await Ghost.fade(900); } },
    // [11-20] A night at sea in one movement (Day 23 → Day 24): dusk sinks into night, then lifts through a warm first
    // light into the morning. Shorter than `night` and without a black hold; the day's title rides on the lift.
    overnight: { async out() { veil('v-night dusk', true); await sleep(D(1000)); await sleep(D(400)); }, async in() { veil('v-night daybreak', false); await sleep(D(900)); } },
    // Overnight jump (Day 22 → Day 23): a long, quiet fade through deep night blue, then a slow fade up into ordinary
    // morning light. [v0.9.1] was a fade to black and a quick fade back.
    night: { async out() { veil('v-night night', true); await sleep(D(2400)); await sleep(D(900)); }, async in() { veil('v-night dawn', false); await sleep(D(1600)); } }
  };

  /* ── Scenes ─────────────────────────────────────────────────────────── */
  const Scene = {
    artState(id) { const sc = C.scenes[id] || {}; return Object.assign({}, sc.artState, State.artPatch[id]); },
    paintArt(id) {
      const sc = C.scenes[id]; if (!sc) return;
      const draw = ART.scenes[sc.art];
      const st = this.artState(id);
      dom.art.innerHTML = draw ? draw(st, State.flags) : '';
      // Optional foreground (drawn over the crew, e.g. a table they sit behind).
      const fg = ART.fg && ART.fg[sc.art];
      if (dom.fg) dom.fg.innerHTML = fg ? fg(st, State.flags) : '';
    },
    paint(id) {
      const sc = C.scenes[id];
      dom.motion.classList.add('snap');
      dom.world.classList.add('snap');
      dom.motion.classList.remove('is-zooming', 'is-rolling', 'is-descending', 'is-ascending', 'is-gazing');
      dom.motion.style.transformOrigin = '';
      dom.stage.classList.toggle('is-sea-view', sc.art === 'vista' || sc.art === 'seaview');
      this.paintArt(id);
      Actors.render(sc.actors);
      Markers.clear();
      HUD.set(id);
      void dom.motion.offsetWidth;
      dom.motion.classList.remove('snap');
      dom.world.classList.remove('snap');
    },
    async go(id, transition) {
      const sc = C.scenes[id];
      if (!sc) { console.error('[voyage] missing scene', id); return; }
      if (Halt.reason) { console.warn('[voyage] page halted: scene not entered', id, Halt.reason); return; }
      if (RESUME_PAGE && !State.started) { console.warn('[voyage] resume page: no scene is entered before the resume', id); return; }
      this.entered = true;
      State.busy = true; Hotspots.clear(); Nudge.stop();
      await Ambient.stop('scene_change');       // [V2] ambient lines belong to their scene; their state actions stay there
      if (State.guide && State.guide.scene !== id) Guide.clear('scene_change');
      State.guideNext = null;
      const tr = Transition[transition] || Transition.fade;
      await tr.out(sc);
      if (State.scene) {
        const dwell = Log.now() - State.sceneT;
        State.stats.dwell[State.scene] = (State.stats.dwell[State.scene] || 0) + dwell;
        Log.log('scene_exit', { dwell_ms: dwell, to: id });
      }
      const first = !State.visited[id];
      State.visited[id] = true;
      State.scene = id; State.sceneT = Log.now();
      this.paint(id);
      Sound.scene(sc.audio);
      Log.log('scene_enter', { first, period: sc.period || 'present', transition: transition || 'fade' });
      await tr.in(sc);
      await this.continueEntry(id, first && sc.onFirstEnter ? 'onFirstEnter' : 'onEnter', 0);
      State.busy = false; Hotspots.render(); Nudge.start();
    },
    // The entry lists of scene `id`, from position `from` of `list`. ONE definition for an ordinary entry (go: from the
    // top) and for a resume at a checkpoint (restore: from the action after it), so the two cannot differ: the rest of
    // onFirstEnter, then onEnter. onEnter runs after onFirstEnter even when that list ended in a goto and another scene
    // is on screen by then: that is how an entry has always continued (the list is the entered scene's own).
    async continueEntry(id, list, from) {
      const sc = C.scenes[id];
      if (list === 'onFirstEnter') await run(sc.onFirstEnter || [], null, { kind: 'entry', scene: id, list: 'onFirstEnter', from });
      if (sc.onEnter) await run(sc.onEnter, null, { kind: 'entry', scene: id, list: 'onEnter', from: list === 'onEnter' ? from : 0 });
    },
    /* Bring a scene back from a save, without entering it [Save/Load stage 1 · §5.6]. Once per page, after the session
       has started and before any scene has been entered. A refused cursor changes nothing.
         { kind: 'rest', scene }                      the scene as it stands: nothing is run
         { kind: 'marker', scene, list, checkpoint }  the named entry list from the action after that checkpoint, then
                                                      onEnter if the list was onFirstEnter, exactly as go() continues
       Logs scene_restore, never scene_enter: nothing that listens for a scene being entered (the Day 24 handoff, the
       exploration record) reacts. No transition, no dwell time; `visited` is left as the save has it. */
    entered: false, restored: false,
    cursorProblem(cur) {
      if (!cur || typeof cur !== 'object') return 'NO_CURSOR';
      if (cur.kind !== 'rest' && cur.kind !== 'marker') return 'UNKNOWN_KIND';
      const sc = typeof cur.scene === 'string' ? C.scenes[cur.scene] : null;
      if (!sc) return 'UNKNOWN_SCENE';
      if (State.visited[cur.scene] !== true) return 'SCENE_NOT_VISITED';
      if (cur.kind === 'marker') {
        if (cur.list !== 'onFirstEnter' && cur.list !== 'onEnter') return 'UNKNOWN_LIST';
        const n = (sc[cur.list] || []).filter(a => markerIs(a, cur.checkpoint)).length;
        if (typeof cur.checkpoint !== 'string' || !cur.checkpoint || n === 0) return 'UNKNOWN_CHECKPOINT';
        if (n > 1) return 'DUPLICATE_CHECKPOINT';
      }
      return null;
    },
    async restore(cur) {
      const no = reason => ({ ok: false, reason });
      if (Halt.reason) return no('PAGE_HALTED');
      if (!State.started) return no('SESSION_NOT_STARTED');
      if (this.restored) return no('ALREADY_RESTORED');
      if (this.entered || State.ended) return no('SCENE_ALREADY_ENTERED');
      const bad = this.cursorProblem(cur); if (bad) return no(bad);
      this.restored = true;
      const id = cur.scene, sc = C.scenes[id];
      State.busy = true; Hotspots.clear(); Nudge.stop();
      State.scene = id; State.sceneT = Log.now();
      this.paint(id);
      Sound.scene(sc.audio);
      Log.log('scene_restore', { kind: cur.kind, list: cur.kind === 'marker' ? cur.list : null, checkpoint: cur.kind === 'marker' ? cur.checkpoint : null, period: sc.period || 'present' });
      // An action that throws must not leave the engine busy for good or reject into nothing: the error is reported in
      // the answer, the frames are already closed (run), and the busy flag is always cleared.
      let failed = null;
      try {
        if (cur.kind === 'marker') await this.continueEntry(id, cur.list, sc[cur.list].findIndex(a => markerIs(a, cur.checkpoint)) + 1);
      } catch (err) { failed = err; console.error('[voyage] scene restore failed', err); }
      State.busy = false;
      if (failed) return { ok: false, reason: 'ERROR', error: String(failed && failed.message || failed) };
      if (cur.kind === 'rest' && State.guide && State.guide.scene === id) Tut.show(State.guide.id);   // its banner; the target is lit by render below
      Hotspots.render(); Nudge.start();
      return { ok: true, reason: null, scene: State.scene };
    }
  };

  /* ── Built-in actions ───────────────────────────────────────────────── */
  // [V2] { dialogue: id, mode: 'ambient' } returns at once; { mode: 'grouped' } waits until the conversation ends or is skipped.
  registerAction('dialogue', (id, a) => (a && a.mode === 'ambient' ? Ambient.play(C.dialogues[id], id, ['dialogues', id], { hold: a.hold })
    : a && a.mode === 'grouped' ? Dialogue.playGrouped(C.dialogues[id], id, ['dialogues', id])
    : Dialogue.play(C.dialogues[id], id, ['dialogues', id])));
  registerAction('inspect', id => Inspect.open(id));
  registerAction('note', id => Note.show(id));
  registerAction('goto', (id, a) => Scene.go(id, a.transition));
  // [V2.3 · Day 24 opening] { linger: { id, caption, button, i18n } }: one caption over the scene and one button. It stays
  // until the player presses the button (no timer, no countdown); the scene keeps moving behind it. Logs linger_shown / linger_end.
  // [11-20] { linger: { ..., auto: ms } }: no button; the caption stays for `ms` (reading time, not shortened by reduced
  // motion), fades, and the list goes on. It can end only once.
  registerAction('linger', o => new Promise(res => {
    o = o || {};
    const n = document.createElement('div'); n.className = 'linger'; n.id = 'linger'; n.setAttribute('role', 'status');
    const t0 = Log.now();
    const draw = () => { const z = Settings.lang !== 'en' && o.i18n ? at(o.i18n) : undefined;
      n.innerHTML = `<p class="linger-cap">${esc(pick(o, z, 'caption') || '')}</p>${o.auto ? '' : `<button type="button" class="btn linger-go">${esc(pick(o, z, 'button') || ui('continue'))}</button>`}`; };
    draw();
    const mo = new MutationObserver(draw); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    let over = false;
    const end = how => { if (over) return; over = true; mo.disconnect(); n.remove(); Log.log('linger_end', Object.assign({ id: o.id || null, ms: Log.now() - t0 }, o.auto ? { how } : {})); res(); };
    if (o.auto) { n.classList.add('is-auto'); setTimeout(() => { if (over) return; n.classList.add('is-leaving'); setTimeout(() => end('auto'), 500); }, o.auto); }
    n.addEventListener('click', e => { if (!e.target.closest('.linger-go')) return; e.stopPropagation(); end('button'); });
    ['pointerdown', 'mousedown', 'keydown'].forEach(ty => n.addEventListener(ty, e => e.stopPropagation()));
    dom.frame.appendChild(n); Log.log('linger_shown', { id: o.id || null });
  }));
  // [V2.3 environments] { gaze: { id, rect, dialogue } }: lean toward part of the view (a gentle zoom), with one optional
  // ambient line. It ends on the player's next press or key, or by itself after a few seconds. Atmosphere only: it sets
  // no flag, card, clock or evidence; it logs one 'gaze' event.
  registerAction('gaze', async o => {
    o = o || {}; const r = o.rect || [0, 0, SW, SH];
    dom.motion.style.transformOrigin = `${((r[0] + r[2] / 2) / SW * 100).toFixed(2)}% ${((r[1] + r[3] / 2) / SH * 100).toFixed(2)}%`;
    dom.motion.classList.add('is-gazing');
    Log.log('gaze', { id: o.id || null });
    if (o.dialogue && C.dialogues[o.dialogue]) Ambient.play(C.dialogues[o.dialogue], o.dialogue, ['dialogues', o.dialogue]);
    await new Promise(res => {
      const t0 = performance.now(); let t = 0;
      const end = () => { removeEventListener('pointerdown', h, true); removeEventListener('keydown', h, true); clearTimeout(t); res(); };
      const h = () => { if (performance.now() - t0 > 700) end(); };
      addEventListener('pointerdown', h, true); addEventListener('keydown', h, true); t = setTimeout(end, D(6500));
    });
    dom.motion.classList.remove('is-gazing'); await sleep(D(700));
    dom.motion.style.transformOrigin = '';
  });
  registerAction('set', obj => { Object.assign(State.flags, obj); Log.log('flag_set', { flags: obj }); });
  registerAction('title', o => Title.show(Object.assign({ i18n: ['scenes', State.scene, 'title'] }, o)));
  registerAction('actor', o => Actors.update(o));
  registerAction('artState', async (patch, a) => {
    const id = State.scene; if (!id) return;
    State.artPatch[id] = Object.assign({}, State.artPatch[id], patch);
    // Optional gentle cross-fade (e.g. a lamp turned down): freeze the old picture over the new one and fade it out.
    const ms = a && a.fade ? D(a.fade) : 0;
    if (ms > 80) Ghost.make(true);
    Scene.paintArt(id);
    if (ms > 80) await Ghost.fade(a.fade);
  });
  registerAction('effect', name => {
    Log.log('effect', { name });
    if (name === 'roll' && !reduceMotion) {
      dom.motion.classList.remove('is-rolling');
      void dom.motion.offsetWidth;
      dom.motion.classList.add('is-rolling');
    }
  });
  registerAction('point', o => Markers.show(o));
  registerAction('wait', ms => sleep(D(ms)));
  registerAction('log', o => { Log.log(o.type || 'custom', o.data); });
  // Ship time shown in the HUD for the current scene, e.g. { clock: '20:35' }.
  registerAction('clock', v => { if (!State.scene) return; State.clock[State.scene] = v; HUD.set(State.scene); Log.log('clock', { ship_time: v }); });
  // Light tutorial prompt at the top of the stage: { prompt: 'key' } shows C.prompts[key]; { prompt: null } clears it.
  registerAction('prompt', key => Tut.show(key));
  registerAction('beginDay', async o => {
    await sleep(D(o.lingerMs || 3000));
    const prompt = { text: o.label || '[ BEGIN DAY 22 ]', i18n: ['scenes', State.scene, 'begin'], persist: true, prompt: true };
    if (cfg.beginDayMode === 'button') {
      await new Promise(res => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'begin-btn';
        const z = Settings.lang !== 'en' ? at(prompt.i18n) : null;
        b.textContent = z || prompt.text;
        b.addEventListener('click', e => {
          e.stopPropagation();
          State.stats.required.push({ id: 'begin_day', step: 8, t: Log.now() });
          Log.log('hotspot_click', { id: 'begin_day', kind: 'required', label: prompt.text, step: 8 });
          b.remove(); res();
        });
        dom.hotspots.appendChild(b);
      });
    }
    if (o.chain) {
      // Combined build: show the prompt for a moment, then let the content move on (next action is usually a goto).
      await Title.show(Object.assign({}, prompt, { persist: false, ms: o.holdMs || 2600 }));
      Log.log('prologue_end', summaryData());
      return;
    }
    await Title.show(prompt);
    State.ended = true;
    if (State.scene) State.stats.dwell[State.scene] = (State.stats.dwell[State.scene] || 0) + (Log.now() - State.sceneT);
    State.sceneT = Log.now();
    Log.log('prologue_end', summaryData());
    dom.btnTest.classList.add('is-ready');
  });

  /* ── Tutorial prompt banner (operational hints only) ───────────────── */
  const Tut = {
    draw() {
      if (!dom.tut) return;
      const key = State.prompt;
      const en = key && C.prompts ? C.prompts[key] : null;
      const zh = key ? at(['prompts', key]) : null;
      const text = (Settings.lang !== 'en' && zh) || en || '';
      dom.tut.textContent = text;
      dom.tut.hidden = !text;
      // With a spotlight target the same sentence is shown beside the target; the banner stays for screen readers only.
      dom.tut.classList.toggle('is-sr', !!(State.guide && State.guide.target && key === State.guide.id));
      if (State.guide && key === State.guide.id && Guide.quiet()) dom.tut.hidden = true;   // not during spoken lines or a card reveal
    },
    show(key) {
      const prev = State.prompt;
      State.prompt = key || null;
      if (prev && prev !== State.prompt) Log.log('prompt_hidden', { prompt: prev });
      if (State.prompt) Log.log('prompt_shown', { prompt: State.prompt });
      if (dom.tut) { dom.tut.classList.remove('is-in'); void dom.tut.offsetWidth; dom.tut.classList.add('is-in'); }
      this.draw();
    }
  };

  /* ── Contextual guidance (onboarding UI, not story) ───────────────────
     { guide: { id, target } } shows C.prompts[id] in the tutorial banner and highlights one hotspot in the
     current scene. Using that hotspot completes the step (it is never shown again in this run); leaving the
     scene clears it without completing it. Nothing here sets a story flag, opens a note or grants a card. */
  const Guide = {
    /* o.target  one lit target with its instruction beside it (o.soft: lit without dimming the room)
       o.tour    [hotspot ids]: an overview; each gets a short label (prompts['<id>:<hotspot>']), nothing dims; it ends the
                 moment the player uses anything in the room or presses Look Around
       o.after   'explore': wait until the player has used something in this room (or Look Around) before showing
       o.next    a guide to show (in the same room) once this one is over */
    show(o) {
      if (!o || !o.id) return;
      if (State.onboarding['guide:' + o.id] === 'done') { if (o.next) this.show(o.next); return; }
      if (o.after === 'explore' && !o._ready) { State.guideNext = { o: Object.assign({}, o, { _ready: true }), scene: State.scene, armed: false }; return; }
      State.guide = { id: o.id, target: o.target || null, soft: !!o.soft, tour: o.tour || null, next: o.next || null, scene: State.scene };
      Log.log('guide_shown', { id: o.id, target: o.target || null, tour: o.tour || undefined, soft: o.soft || undefined });
      Tut.show(o.id);
      if (!State.busy) { Hotspots.render(); Nudge.start(); }
    },
    // [revision 11-17b] While ambient lines are still being spoken the target is not lit yet: the spotlight comes on when
    // the conversation ends (or the player closes it). The object itself stays usable throughout.
    isTarget(h) { const g = State.guide; return !!(g && g.target && h && g.scene === State.scene && g.target === h.id && !this.quiet()); },
    afterAmbient() { if (State.guide && State.started && !State.busy && !State.ended) { Hotspots.render(); Tut.draw(); } },
    // Nothing is lit while lines are being spoken or a new card is being shown; it comes on when they are over.
    quiet() { return !!Ambient.run || !!document.querySelector('.stamp'); },
    tourTip(h) {
      const g = State.guide; if (!g || !g.tour || !h || g.scene !== State.scene || g.tour.indexOf(h.id) < 0 || this.quiet()) return '';
      const k = g.id + ':' + h.id; return (Settings.lang !== 'en' && at(['prompts', k])) || (C.prompts && C.prompts[k]) || '';
    },
    // The player used something in the room (id) or pressed Look Around (null).
    used(id) {
      const g = State.guide;
      if (g && g.tour && g.scene === State.scene) {
        State.onboarding['guide:' + g.id] = 'done';
        const nx = g.next; this.clear(id ? 'used:' + id : 'look_around', true);
        if (nx) { if (id && nx.target === id) State.onboarding['guide:' + nx.id] = 'done'; else State.guideNext = { o: Object.assign({}, nx, { _ready: true }), scene: State.scene, armed: true }; }
      } else if (State.guideNext && State.guideNext.scene === State.scene) {
        if (id && State.guideNext.o.target === id) { State.onboarding['guide:' + State.guideNext.o.id] = 'done'; State.guideNext = null; }
        else State.guideNext.armed = true;   // the player has started exploring this room
      }
    },
    // Show a waiting guide once the player is free again in the room it belongs to. Returns true if one was shown.
    flush() {
      const n = State.guideNext; if (!n || !n.armed || State.guide) return false;
      if (n.scene !== State.scene) { State.guideNext = null; return false; }
      State.guideNext = null; const b = State.busy; State.busy = true; this.show(n.o); State.busy = b; return !!State.guide;
    },
    done(reason) {
      const g = State.guide; if (!g) return;
      State.onboarding['guide:' + g.id] = 'done';
      this.clear(reason || 'done', true);
    },
    clear(reason, done) {
      const g = State.guide; if (!g) return;
      State.guide = null;
      Log.log(done ? 'guide_done' : 'guide_cleared', { id: g.id, reason });
      if (State.prompt === g.id) Tut.show(null);
      dom.motion.querySelectorAll('.hs.is-guide, .hs-btn.is-guide').forEach(n => { n.classList.remove('is-guide', 'has-tip', 'is-soft'); n.removeAttribute('aria-describedby'); const tp = n.querySelector('.hs-tip'); if (tp) tp.remove(); });
      dom.motion.querySelectorAll('.hs.is-tour').forEach(n => { n.classList.remove('is-tour'); const tp = n.querySelector('.hs-chip'); if (tp) tp.remove(); });
      const spotlight = dom.hotspots.querySelector('.hs-shade');
      spotlight?.remove();
      dom.motion.classList.remove('has-spot');
      if (spotlight && !State.busy) Hotspots.render();
    }
  };
  registerAction('guide', o => Guide.show(o));

  // End of a chapter in the combined build: let the scene breathe, then record the chapter's summary.
  // No prompt is shown; the next chapter's own title card says where and when the story picks up.
  // [4.2] { chapterBegin: '<id>' }: play goes on after a chapter's end card (Day 23's end card leaves the game "ended": no
  // hotspots, no idle hints, no save at rest). A scene that continues the voyage says so once, in its entry list.
  registerAction('chapterBegin', id => { if (!State.ended) return; State.ended = false; State.sceneT = Log.now(); Log.log('chapter_begin', { id: typeof id === 'string' ? id : null }); });
  registerAction('chapterEnd', async o => {
    o = o || {};
    await sleep(D(o.lingerMs || 3000));
    if (State.scene) { State.stats.dwell[State.scene] = (State.stats.dwell[State.scene] || 0) + (Log.now() - State.sceneT); State.sceneT = Log.now(); }
    const sum = summaryData();
    Log.log('chapter_end', { chapter: o.id || null });
    if (o.id === 'prologue') Log.log('prologue_end', sum); // kept for older analysis scripts
  });

  /* ── Idle nudge and "Look around" ───────────────────────────────────── */
  const Nudge = {
    timer: 0,
    delay() { const sc = C.scenes[State.scene] || {}; return sc.nudgeMs != null ? sc.nudgeMs : cfg.idleNudgeMs; },
    start() {
      this.stop();
      const ms = this.delay();
      if (!ms || !State.started || State.ended) return;
      this.timer = setTimeout(() => this.fire(), ms);
    },
    stop() { clearTimeout(this.timer); dom.motion.querySelectorAll('.is-nudge').forEach(n => n.classList.remove('is-nudge')); },
    fire() {
      if (State.busy || Panel.open) return;
      // While a contextual hint is up, the nudge reinforces that one target instead of every required hotspot.
      const g = State.guide;
      let req = g && g.target && g.scene === State.scene ? dom.motion.querySelectorAll('button[data-id="' + String(g.target).replace(/"/g, '') + '"]') : null;
      if (!req || !req.length) req = dom.motion.querySelectorAll('button[data-kind="required"]');
      if (!req.length) return;
      req.forEach(n => n.classList.add('is-nudge'));
      State.stats.nudges++;
      Log.log('idle_nudge', { targets: Array.from(new Set(Array.from(req).map(n => n.dataset.id))) });
    },
    poke() { if (State.started && !State.busy && !State.ended) this.start(); }
  };

  function lookAround() {
    if (!State.started || State.busy || State.ended) return;
    const n = dom.motion.querySelectorAll('.hs:not([hidden]), .hs-btn').length;
    dom.motion.classList.add('is-revealed'); dom.actors.classList.add('show-names');
    State.stats.looks++;
    Log.log('look_around', { visible: n });
    Guide.used(null); if (Guide.flush()) { Hotspots.render(); dom.motion.classList.add('is-revealed'); }
    clearTimeout(lookAround.t);
    lookAround.t = setTimeout(() => { dom.motion.classList.remove('is-revealed'); dom.actors.classList.remove('show-names'); }, 2600);
  }

  /* ── Panels: settings, history, test summary ────────────────────────── */
  const Panel = {
    open: null, title: null, render: null,
    show(kind, render) {
      const first = this.open !== kind;
      this.open = kind; this.render = render;
      dom.panel.dataset.kind = kind;
      this.redraw();
      dom.panel.hidden = false;
      if (first) { dom.panelClose.focus({ preventScroll: true }); Log.log('panel_open', { panel: kind }); }
    },
    redraw() {
      if (!this.render) return;
      const { title, html, mount } = this.render();
      dom.panelTitle.textContent = title;
      dom.panelClose.textContent = ui('close');
      dom.panelBody.innerHTML = html;
      if (mount) mount(dom.panelBody);
    },
    hide() {
      if (!this.open) return;
      Log.log('panel_close', { panel: this.open });
      this.open = null; this.render = null; dom.panel.hidden = true; dom.panelBody.innerHTML = '';
      Dialogue.scheduleAuto();
    }
  };

  const seg = (name, value, options) => `<div class="p-row"><span class="p-label">${esc(name)}</span><div class="seg" role="group" aria-label="${esc(name)}">${options.map(([v, label, lang]) => `<button type="button" data-set="${esc(value)}" data-val="${esc(v)}"${lang ? ` lang="${lang}"` : ''} aria-pressed="${String(Settings[value]) === String(v)}">${esc(label)}</button>`).join('')}</div></div>`;
  const langOptions = () => [['en', LANG_NAMES.en, 'en']].concat(Object.keys(I18N).filter(k => I18N[k]).map(k => [k, LANG_NAMES[k] || I18N[k].label || k, k === 'zh' ? 'zh-Hans' : k]));

  let fullscreenPending = false;
  const fullscreenAction = () => ui(document.fullscreenElement ? 'fullscreen_exit' : 'fullscreen_enter');
  function syncFullscreenButton() {
    const button = dom.panelBody.querySelector('[data-fullscreen]');
    if (button) button.textContent = fullscreenAction();
  }
  async function toggleFullscreen() {
    if (fullscreenPending) return;
    const previousMessage = dom.panelBody.querySelector('[data-fullscreen-status]');
    if (previousMessage) previousMessage.hidden = true;
    fullscreenPending = true;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch (_) {
      const message = dom.panelBody.querySelector('[data-fullscreen-status]');
      if (message) {
        message.hidden = false;
        message.textContent = ui('fullscreen_failed');
      }
    } finally {
      fullscreenPending = false;
      syncFullscreenButton();
    }
  }
  function fullscreenRow() {
    const available = document.fullscreenEnabled && typeof document.documentElement.requestFullscreen === 'function'
      && typeof document.exitFullscreen === 'function';
    const control = available
      ? `<button type="button" class="btn ghost" data-fullscreen>${esc(fullscreenAction())}</button>`
      : `<span class="p-help">${esc(ui('fullscreen_unavailable'))}</span>`;
    return `<div class="p-row"><span class="p-label">${esc(ui('fullscreen'))}</span>${control}</div>
      <p class="p-help" data-fullscreen-status role="status" hidden></p>`;
  }

  function wireSettingButtons(body) {
    body.querySelectorAll('[data-set]').forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.set; let v = b.dataset.val;
      if (v === 'true') v = true; else if (v === 'false') v = false;
      if (k === 'lang') { setLanguage(v, 'settings'); return; }
      Settings[k] = v; saveSettings(); applySettings();
      Log.log('setting_changed', { setting: k, value: v });
      if (k === 'testMode' || k === 'chapter') { Panel.redraw(); if (!State.started) Scene.paint(startScene()); return; }
      b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    }));
    const fullscreen = body.querySelector('[data-fullscreen]');
    if (fullscreen) fullscreen.addEventListener('click', toggleFullscreen);
  }

  function settingsView() {
    const player = [
      langOptions().length > 1 ? seg(ui('language'), 'lang', langOptions()) : '',
      seg(ui('text_speed'), 'speed', [['slow', ui('slow')], ['normal', ui('normal')], ['fast', ui('fast')], ['instant', ui('instant')]]),
      seg(ui('auto_advance'), 'auto', [[false, ui('off')], [true, ui('on')]]),
      seg(ui('sound'), 'sound', [[true, ui('on')], [false, ui('off')]]),
      fullscreenRow(),
      seg(ui('outlines'), 'outlines', [['breathing', ui('breathing')], ['static', ui('static')]]),
      window.VoyageCoach ? `<div class="p-actions"><button type="button" class="btn ghost" data-act="tips">${esc(window.VoyageCoach.label('tips'))}</button></div>` : ''
    ].join('');
    const tools = Settings.testMode
      ? `<p class="p-help">${esc(ui('test_on_help', { n: Log.events.length }))}</p>
         <div class="p-actions"><button type="button" class="btn" data-act="summary">${esc(ui('test_data_btn'))}</button><button type="button" class="btn ghost" data-act="copy">${esc(ui('copy_log'))}</button><button type="button" class="btn ghost" data-act="events">${esc(ui('recent_events'))}</button><button type="button" class="btn ghost" data-act="restart">${esc(ui('restart'))}</button></div>
         <div class="p-out" hidden></div>`
      : `<p class="p-help">${esc(ui('test_off_help')).replace('{code}', '<code>#test</code>')}</p>`;
    const chapters = (C.meta && C.meta.chapters) || [];
    const chapterRow = Settings.testMode && chapters.length > 1
      ? seg(ui('start_from'), 'chapter', chapters.map(ch => [ch.id, chapterLabel(ch)])) + `<p class="p-help">${esc(ui('start_from_help'))}</p>` : '';
    const facilitator = `<details class="p-details"${Settings.testMode ? ' open' : ''}><summary>${esc(ui('facilitator'))}</summary>${seg(ui('test_mode'), 'testMode', [[false, ui('off')], [true, ui('on')]])}${chapterRow}${tools}</details>`;
    const pt = window.VoyageTelemetry ? window.VoyageTelemetry.panelHtml() : '';
    // [Save/Load stage 4 · U1-D, U1-G] The save interface (src/ui/save-ui.js) adds its own parts: the Progress block
    // above the settings (only once a voyage is being played) and its rows inside the facilitator tools. It draws and
    // wires them itself; this view only gives them their place.
    const SV = window.VoyageSaveUI || null, part = fn => { try { return SV && typeof SV[fn] === 'function' ? (SV[fn]() || '') : ''; } catch (err) { console.error(err); return ''; } };
    return { title: ui('settings'), html: part('progressHtml') + player + facilitator.replace('</summary>', '</summary>' + part('facilitatorHtml')).replace('</details>', pt + '</details>'),
      mount: body => { wireSettingButtons(body); wireLogButtons(body); if (window.VoyageTelemetry) window.VoyageTelemetry.mount(body); try { if (SV && SV.mount) SV.mount(body); } catch (err) { console.error(err); } } };
  }
  function openSettings() { Panel.show('settings', settingsView); }

  /* ── Chapters (combined build): where Start begins ──────────────────── */
  const chapterLabel = ch => { const z = at(['chapters', ch.id]); return (Settings.lang !== 'en' && z) || ch.label || ch.id; };
  function startScene() {
    // ?start=<scene id> always wins (handy for local testing); otherwise the facilitator's chapter in test mode.
    let q = null;
    try { q = new URLSearchParams(location.search).get('start'); } catch (_) { /* ignore */ }
    if (q && C.scenes[q]) return q;
    const ch = ((C.meta && C.meta.chapters) || []).find(c => c.id === Settings.chapter);
    if (Settings.testMode && ch && C.scenes[ch.scene]) return ch.scene;
    return C.meta.start;
  }

  function wireLogButtons(body) {
    const out = body.querySelector('.p-out');
    body.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => {
      const act = b.dataset.act;
      if (act === 'copy') copyLog(b, out);
      if (act === 'summary') Panel.show('summary', summaryView);
      if (act === 'events') {
        out.hidden = false;
        out.innerHTML = `<pre class="events">${esc(Log.events.slice(-60).map(e => JSON.stringify(e)).join('\n'))}</pre>`;
      }
      if (act === 'restart') { Log.log('restart'); location.reload(); }
      if (act === 'tips' && window.VoyageCoach) { window.VoyageCoach.reset(); b.textContent = window.VoyageCoach.label('tips_done'); b.disabled = true; }
    }));
  }

  function copyLog(btn, out) {
    const text = JSON.stringify(Log.export(), null, 2);
    const fallback = () => {
      out.hidden = false;
      out.innerHTML = `<p class="p-help">${esc(ui('copy_blocked'))}</p><textarea class="events" id="log-raw" rows="8" readonly></textarea>`;
      const ta = out.querySelector('textarea'); ta.value = text; ta.focus(); ta.select();
    };
    try {
      navigator.clipboard.writeText(text).then(() => { btn.textContent = ui('copied'); Log.log('log_copied', { events: Log.events.length }); }, fallback);
    } catch (_) { fallback(); }
  }

  function historyView() {
    const items = Dialogue.history.map(h => {
      if (h.you) {
        const z = Settings.lang !== 'en' ? at(h.tl.concat('choice', h.opt.id)) : null;
        return `<li><b style="color:var(--signal)">${esc(ui('you'))}</b> <span>${esc(h.said ? h.said[z && z.text ? 'zh' : 'en'] : (z && z.text ? z.text : h.opt.text))}</span></li>`;
      }
      const r = Dialogue.resolveLine(h.ln, h.tl);
      const cls = (h.memory ? 'is-memory' : '') + (h.skipped ? ' is-skipped' : '');
      const tag = h.skipped ? ` <small class="h-skipped">${esc(ui('not_shown'))}</small>` : '';
      if (h.skipped && !r.group) return `<li class="${cls}">${r.ch ? `<b style="color:${esc(r.ch.color)}">${esc(r.name)}</b> ` : ''}<span class="${r.ch ? '' : 'narr'}">${esc(r.text)}</span>${tag}</li>`;
      if (r.group) return r.group.map(p => `<li class="${cls}">${p.ch ? `<b style="color:${esc(p.ch.color)}">${esc(p.name)}</b> ` : ''}<span class="${p.ch ? '' : 'narr'}">${esc(p.text)}</span></li>`).join('');
      return `<li class="${h.memory ? 'is-memory' : ''}">${r.ch ? `<b style="color:${esc(r.ch.color)}">${esc(r.name)}</b> ` : ''}<span class="${r.ch ? '' : 'narr'}">${esc(r.text)}</span></li>`;
    }).join('');
    return {
      title: ui('history_title'),
      html: items ? `<ol class="history">${items}</ol>` : `<p class="p-help">${esc(ui('history_empty'))}</p>`,
      mount: body => { const list = body.querySelector('.history'); if (list) list.scrollTop = list.scrollHeight; }
    };
  }
  function openHistory() { Panel.show('history', historyView); }

  function designCounts() {
    const req = new Set(), opt = new Map();
    for (const [sid, sc] of Object.entries(C.scenes)) for (const h of sc.hotspots || []) {
      if ((h.kind || 'optional') === 'required') req.add(h.id); else if (!opt.has(h.id)) opt.set(h.id, { sid, h });
    }
    let choices = 0;
    const walk = lines => (lines || []).forEach(l => { if (l.choice) { if ((l.kind || 'required') === 'required') choices++; l.choice.forEach(o => walk(o.then)); } });
    Object.values(C.dialogues).forEach(walk);
    return { requiredMin: req.size + choices + (cfg.beginDayMode === 'button' ? 1 : 0), optional: opt };
  }

  function median(xs) { if (!xs.length) return 0; const s = xs.slice().sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }

  function summaryData() {
    const d = designCounts(), st = State.stats;
    const live = Object.assign({}, st.dwell);
    if (State.scene && !State.ended) live[State.scene] = (live[State.scene] || 0) + (Log.now() - State.sceneT);
    const onScreen = Log.events.filter(e => e.type === 'line_advanced').map(e => e.on_screen_ms);
    const langs = Array.from(new Set(Log.events.map(e => e.lang)));
    return {
      total_ms: Log.now(),
      ended: State.ended,
      languages: langs,
      required_interactions: st.required.length,
      required_design_minimum: d.requiredMin,
      required_sequence: st.required.map(r => r.id),
      optional_opened: st.optional,
      optional_clicks_incl_repeats: st.optionalClicks,
      line_advances: st.advances,
      auto_advances: st.autoAdvances,
      lines_completed_early: st.early,
      median_line_on_screen_ms: Math.round(median(onScreen)),
      look_around_used: st.looks,
      idle_nudges: st.nudges,
      back_clicks: st.backs,
      empty_spot_clicks: st.misses,
      choices: st.choices,
      dwell_ms: live
    };
  }

  const fmt = ms => { const s = Math.round(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  function summaryView() {
    const s = summaryData(), d = designCounts();
    const opened = Object.entries(s.optional_opened).map(([id, n]) => {
      const o = d.optional.get(id); const label = o ? hotspotLabel(o.sid, o.h) : id;
      return `${label}${n > 1 ? ` ×${n}` : ''}`;
    });
    const dwell = Object.entries(s.dwell_ms).map(([id, ms]) => `<tr><td>${esc([sceneText(id, 'day'), sceneText(id, 'place')].filter(Boolean).join(' · ') || id)}</td><td>${fmt(ms)}</td></tr>`).join('');
    const choice = s.choices.map(c => c.option).join(', ') || '—';
    const html = `
      <p class="p-help">${esc(s.ended ? ui('sum_finished') : ui('sum_running'))} ${esc(ui('sum_note'))}</p>
      <dl class="stats">
        <dt>${esc(ui('playtime'))}</dt><dd>${fmt(s.total_ms)} <small>${esc(ui('target'))}</small></dd>
        <dt>${esc(ui('required'))}</dt><dd>${s.required_interactions} <small>${esc(ui('design_min', { n: s.required_design_minimum }))}</small></dd>
        <dt>${esc(ui('optional'))}</dt><dd>${opened.length ? esc(opened.join(', ')) : esc(ui('none_opened'))}</dd>
        <dt>${esc(ui('dialogue'))}</dt><dd>${esc(ui('lines_adv', { n: s.line_advances }))} <small>${esc(ui('early', { n: s.lines_completed_early }))} · ${esc(ui('median', { s: (s.median_line_on_screen_ms / 1000).toFixed(1) }))}${s.auto_advances ? ' · ' + esc(ui('auto_n', { n: s.auto_advances })) : ''}</small></dd>
        <dt>${esc(ui('reply'))}</dt><dd>${esc(choice)}</dd>
        <dt>${esc(ui('hints'))}</dt><dd>${esc(ui('look_n', { n: s.look_around_used }))} <small>${esc(ui('nudge_n', { n: s.idle_nudges }))}</small></dd>
        <dt>${esc(ui('back_btn'))}</dt><dd>${s.back_clicks}</dd>
        <dt>${esc(ui('empty_clicks'))}</dt><dd>${s.empty_spot_clicks}</dd>
        <dt>${esc(ui('lang_used'))}</dt><dd>${esc(s.languages.map(l => LANG_NAMES[l] || l).join(', '))}</dd>
      </dl>
      <table class="dwell"><thead><tr><th>${esc(ui('scene'))}</th><th>${esc(ui('time'))}</th></tr></thead><tbody>${dwell || `<tr><td>${esc(ui('not_started'))}</td><td>—</td></tr>`}</tbody></table>
      <div class="p-actions"><button type="button" class="btn" data-act="copy">${esc(ui('copy_log'))}</button><button type="button" class="btn ghost" data-act="restart">${esc(ui('restart'))}</button></div>
      <div class="p-out" hidden></div>`;
    return { title: ui('sum_title'), html, mount: wireLogButtons };
  }

  /* ── Language switching: redraw what is on screen, keep all state ───── */
  function applyStaticText() {
    document.documentElement.lang = Settings.lang === 'zh' ? 'zh-Hans' : 'en';
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = ui(el.dataset.i18n); });
    (dom.btnSound.querySelector('.nav-l') || dom.btnSound).textContent = Settings.sound ? ui('sound_on') : ui('sound_off'); dom.btnSound.setAttribute('aria-label', Settings.sound ? ui('sound_on') : ui('sound_off'));
    if (dom.startLang) dom.startLang.querySelectorAll('[data-val]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.val === Settings.lang)));
    const z = Z();
    ART.setLang && ART.setLang(Settings.lang, z ? z.art : null);
  }

  function setLanguage(lang, from) {
    if (lang === Settings.lang || (lang !== 'en' && !I18N[lang])) return;
    const prev = Settings.lang;
    Settings.lang = lang; saveSettings();
    applyStaticText();
    // Redraw the scene in place: art (state-preserving), HUD, hotspot labels.
    const sceneId = State.scene || startScene();
    Scene.paintArt(sceneId);
    HUD.set(sceneId);
    if (State.started && !State.busy && !State.ended) Hotspots.render();
    Dialogue.relocalize();
    if (Title.cur) Title.draw();
    Tut.draw();
    if (Note.cur) Note.draw();
    if (DocInspect.cur) DocInspect.draw();
    if (Inspect.cur) Inspect.draw();
    if (Panel.open) Panel.redraw();
    if (State.started) Log.log('language_changed', { from: prev, to: lang, via: from || 'settings' });
  }

  function applySettings() {
    dom.motion.classList.toggle('outlines-static', Settings.outlines === 'static');
    dom.btnAuto.setAttribute('aria-pressed', String(!!Settings.auto));
    dom.btnSound.setAttribute('aria-pressed', String(!!Settings.sound));
    (dom.btnSound.querySelector('.nav-l') || dom.btnSound).textContent = Settings.sound ? ui('sound_on') : ui('sound_off'); dom.btnSound.setAttribute('aria-label', Settings.sound ? ui('sound_on') : ui('sound_off'));
    dom.btnTest.hidden = !Settings.testMode;
    if (Dialogue.line) dom.dlgTag.hidden = !(Dialogue.line.ln.placeholder && Settings.placeholders);
    if (State.started) Sound.setOn(!!Settings.sound);
    Dialogue.scheduleAuto();
  }

  /* ── Wiring ─────────────────────────────────────────────────────────── */
  dom.motion.addEventListener('animationend', e => {
    if (e.target === dom.motion && e.animationName === 'roll') dom.motion.classList.remove('is-rolling');
  });
  document.addEventListener('fullscreenchange', syncFullscreenButton);
  dom.frame.addEventListener('click', e => {
    if (!State.started) return;
    if (e.target.closest('button, a, textarea')) return;
    Input.fire('click');
  });
  dom.stage.addEventListener('click', e => {
    if (!State.started || State.busy || State.ended) return;
    if (e.target.closest('button')) return;
    const r = dom.stage.getBoundingClientRect();
    State.stats.misses++;
    Log.log('empty_click', { x: Math.round((e.clientX - r.left) / r.width * SW), y: Math.round((e.clientY - r.top) / r.height * SH) });
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && Panel.open) { Panel.hide(); return; }
    if (Panel.open || !State.started) return;
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
      const t = e.target;
      if (t && t.closest && t.closest('button, input, select, textarea, a, summary')) return;
      if (Input.fire('key')) e.preventDefault();
    }
  });
  ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => Nudge.poke(), true));
  window.addEventListener('hashchange', () => {
    if (location.hash === '#test' && !Settings.testMode) { Settings.testMode = true; saveSettings(); applySettings(); }
    if (location.hash === '#zh') setLanguage('zh', 'hash');
    if (location.hash === '#en') setLanguage('en', 'hash');
  });

  dom.btnAuto.addEventListener('click', e => {
    e.stopPropagation();
    Settings.auto = !Settings.auto; saveSettings(); applySettings();
    Log.log('setting_changed', { setting: 'auto', value: Settings.auto, from: 'dialogue' });
    dom.btnAuto.blur();
  });
  dom.btnSound.addEventListener('click', () => {
    Settings.sound = !Settings.sound; saveSettings(); applySettings();
    Log.log('setting_changed', { setting: 'sound', value: Settings.sound, from: 'hud' });
  });
  dom.btnHistory.addEventListener('click', e => { e.stopPropagation(); openHistory(); dom.btnHistory.blur(); });
  dom.btnLook.addEventListener('click', lookAround);
  dom.btnSettings.addEventListener('click', openSettings);
  dom.btnTest.addEventListener('click', () => Panel.show('summary', summaryView));
  dom.panelClose.addEventListener('click', () => Panel.hide());
  dom.panel.addEventListener('click', e => { if (e.target === dom.panel) Panel.hide(); });
  if (dom.startLang) dom.startLang.addEventListener('click', e => {
    const b = e.target.closest('[data-val]'); if (!b) return;
    e.stopPropagation(); setLanguage(b.dataset.val, 'start');
  });

  dom.btnStart.addEventListener('click', async e => {
    e.stopPropagation();
    if (State.started) return;
    if (RESUME_PAGE || Halt.reason) return;   // a page initialized from a record never starts a new voyage (see Halt)
    // [Save/Load stage 4 · U1-3] not while this page has another start-screen operation under way (a mode change about
    // to reload it, an unresolved or just-verified New Game): the save coordinator says which
    try { if (window.VoyageSave && window.VoyageSave.operation && window.VoyageSave.operation()) return; } catch (_) { /* no coordinator: nothing is pending */ }
    Log.start(); State.stats = newStats(); State.started = true;
    if (Settings.sound) Sound.start();
    // [Save/Load stage 3] The voyage's identity, where this page uses the player's slot (null everywhere else, and the
    // event is then exactly what it was). Created once, here; never from Math.random.
    let voyageId = null; try { voyageId = window.VoyageSave ? window.VoyageSave.begin() : null; } catch (_) { voyageId = null; }
    Log.log('session_start', Object.assign({
      build: C.meta.build, viewport: innerWidth + 'x' + innerHeight,
      touch: !!(window.matchMedia && matchMedia('(hover: none)').matches),
      reduced_motion: reduceMotion, test_mode: !!Settings.testMode, settings: Object.assign({}, Settings), config: cfg,
      formal_playtest: FORMAL
    }, voyageId ? { voyage_id: voyageId } : {}));
    dom.start.classList.add('is-gone');
    await sleep(D(260));
    dom.start.hidden = true; StartBar.set(false);
    const first = startScene();
    if (first !== C.meta.start) Log.log('start_from', { scene: first });
    await Scene.go(first, 'fade');
  });

  /* ── Resume from the boot record [Save/Load stage 1 · docs/save-load-architecture.md §6.2] ──────────────────
     Takes nothing from its caller: the record is the one src/core/boot.js read and froze (window.VoyageBoot.save). Once
     per page, before the session starts. Order:
       1  check everything that can be checked without changing anything (envelope, authority, cursor, engine block,
          the days, the Campaign State). Any problem: stop, nothing has been touched;
       2  put back the engine block, then the day states and Voyage.persistent (chart.js), then the Campaign State
          (campaign-state.js). Silently: the session that would hold a log does not exist yet;
       3  start the play session and record the restore IN it: session_start (resumed), session_resume,
          campaign_restore; then the two window events that make the top bar redraw without animation;
       4  Scene.restore(cursor), which logs scene_restore.
     A restore is not a decision: it produces no scene_enter, no handoff and no gameplay event.
     STAGE 1 accepts the test fixture only (origin 'test-fixture', authority 'CAMPAIGN'); there is no player save yet.
     If step 2 is refused part-way the page is no longer usable and says so (`discard`); step 1 exists so that this
     does not happen for a record that is merely wrong. */
  const ENGINE_KEYS = ['flags', 'visited', 'clock', 'artPatch', 'actorPatch', 'availSeen', 'docs', 'onboarding'];
  const plain = o => !!o && typeof o === 'object' && !Array.isArray(o);
  const dayOfScene = id => { const m = /(\d+)/.exec(String((C.scenes[id] || {}).day || '')); return m ? Number(m[1]) : null; };

  /* ── The writing side: the game state at a checkpoint [Save/Load stage 2 · §4, §5.1, G1] ─────────────────────
     Voyage.saveState() takes nothing and returns { ok, state } or { ok: false, reason, why }. It answers only AT a
     checkpoint, and decides which one by itself:
       marker  while the checkpoint action is reporting a marker to its sink (Frames.marking);
       rest    when nothing at all is going on: session started, not busy, no end card, no list running, no ambient
               conversation, no title up, and nothing another module says is open (addSaveBlocker: a board, a sheet, a
               card reveal).
     Never in a memory scene: an unfinished Guided Replay is not saved. Each owner writes its own part (engine block
     here; VoyageDays.serialize(); VoyageCards.serialize(); VoyageCampaign.serialize()). The result is the game-state
     half of a SaveGame V1 record: no envelope, no checksum, no storage. Nothing here writes anywhere, and there is
     still no player save. What is NOT in it: the log, stats, busy / started / ended, the current prompt and dialogue,
     open panels and boards, plan drafts, timers, sound, language, texts and pictures. */
  const SaveBlockers = [];
  // Every reason the game is not at rest, in the order they are judged. restProblem() is the first of them, as before;
  // the whole list only lets the Save control name the most telling one (U1-D). One set of rules, here.
  function restProblems() {
    const out = [];
    if (!State.started) out.push('NOT_STARTED');
    if (State.busy) out.push('BUSY');
    if (State.ended) out.push('END_CARD');
    if (Frames.open.length) out.push('LIST_RUNNING');
    if (Ambient.run) out.push('CONVERSATION');
    if (Title.cur) out.push('TITLE');
    for (const fn of SaveBlockers) { let w = null; try { w = fn(); } catch (_) { w = 'BLOCKER_ERROR'; } if (w) out.push(String(w)); }
    return out;
  }
  function restProblem() { const all = restProblems(); return all.length ? all[0] : null; }
  const memoryScene = id => (C.scenes[id].period || 'present') !== 'present';
  /* [Save/Load stage 4 · U1-D] Could the state be saved at a rest point NOW? { ok } or { ok: false, why, all }.
     Read-only and cheap (nothing is serialized): the SAME checks saveState() below makes before it serializes, in the
     same order (the halt, the session, restProblems() with the modules' save blockers, the memory scene), so the Save
     control can never show a rule of its own. `why` is the reason saveState() would give; `all` every reason that
     holds. It does not promise that a save succeeds: the serializer, the validation and storage still decide that. */
  function saveAvailability() {
    if (Halt.reason) return { ok: false, why: 'PAGE_HALTED', all: ['PAGE_HALTED'] };
    if (!State.started || !State.scene || !C.scenes[State.scene]) return { ok: false, why: 'NOT_STARTED', all: ['NOT_STARTED'] };
    const all = restProblems(); if (memoryScene(State.scene)) all.push('MEMORY_SCENE');
    return all.length ? { ok: false, why: all[0], all } : { ok: true, why: null, all };
  }
  function saveState() {
    const no = (reason, why) => ({ ok: false, reason, why: why || null });
    if (arguments.length) return no('NO_ARGUMENTS_ACCEPTED');
    if (Halt.reason) return no('PAGE_HALTED');
    if (!State.started || !State.scene || !C.scenes[State.scene]) return no('NOT_AT_CHECKPOINT', 'NOT_STARTED');
    let cursor;
    if (Frames.marking) cursor = { kind: 'marker', scene: Frames.marking.scene, list: Frames.marking.list, checkpoint: Frames.marking.checkpoint };
    else { const why = restProblem(); if (why) return no('NOT_AT_CHECKPOINT', why); cursor = { kind: 'rest', scene: State.scene }; }
    if (memoryScene(cursor.scene)) return no('NOT_AT_CHECKPOINT', 'MEMORY_SCENE');
    const VD = window.VoyageDays, VC = window.VoyageCards, K = window.VoyageCampaign;
    if (!VD || typeof VD.serialize !== 'function' || !VC || typeof VC.serialize !== 'function') return no('NO_SERIALIZER');
    try {
      const copy = o => JSON.parse(JSON.stringify(o)), active = !!(K && K.handoffStatus().active), day = dayOfScene(cursor.scene);
      // the authority is what the game says it is; a cursor on the wrong side of the handoff is never written
      if (day == null || (active ? day < 24 : day >= 24)) return no('AUTHORITY_CURSOR_MISMATCH', (active ? 'CAMPAIGN' : 'DAY23') + ' at ' + cursor.scene);
      const d = VD.serialize(), rest = cursor.kind === 'rest';
      const engine = {}; ENGINE_KEYS.forEach(k => { engine[k] = copy(State[k]); });
      engine.guide = rest && State.guide ? copy(State.guide) : null;            // a guidance step that is showing: rest only (§5.6)
      engine.guideNext = rest && State.guideNext ? copy(State.guideNext) : null;
      return { ok: true, state: Object.assign({ authority: active ? 'CAMPAIGN' : 'DAY23', cursor, engine }, d, { cards: VC.serialize(), campaign: active ? copy(K.serialize(K.active())) : null, clock: { active_play_ms: voyageNow() } }) };
    } catch (x) { return no('ERROR', String(x && x.message || x)); }
  }
  // `forPublication` [stage 3 review, fix 7]: the same list, asked of a record that is about to be PUBLISHED. The
  // rules are the same on both paths; only the way each owner is handed the record differs. Restoring, the owners
  // read the frozen boot record themselves (bootProblems / bootProblem take nothing). Publishing, they are given THIS
  // candidate (recordProblems / recordProblem: read-only, the very functions the boot wrappers delegate to). A
  // candidate is never judged by the boot record, and nothing here installs anything.
  function resumeProblems(B, forPublication) {
    const errs = [], bad = m => { if (errs.length < 24) errs.push(m); }, sv = B.save;
    if (sv.format !== 'northlight.save' || sv.save_version !== 1) bad('envelope');
    // Two records can be resumed, both frozen by src/core/boot.js and both checked in full below: the test fixture,
    // and [stage 3] the player's published save as the boot read normalized it. There is no other way in.
    if (!((sv.origin === 'test-fixture' && B.fixture === true) || (sv.origin === 'production' && B.production === true && B.fixture === false))) bad('origin: not a record this page may resume');
    if (sv.origin === 'production') {   // the envelope's own identity must be the one the boot read chose, and its one clock value the one in meta
      if (!plain(sv.meta) || sv.meta.voyage_id !== B.voyage_id || sv.meta.generation !== B.generation) bad('meta: not the generation the boot read chose');
      else if (!plain(sv.clock) || sv.clock.active_play_ms !== sv.meta.active_play_ms) bad('clock: differs from meta.active_play_ms');
    }
    if (sv.authority !== 'CAMPAIGN' && sv.authority !== 'DAY23') bad('authority: ' + String(sv.authority));
    if (sv.authority === 'DAY23' && sv.campaign != null) bad('authority: DAY23 with a Campaign State');
    if (B.checkWorld(sv.world)) bad('world');
    const W = window.VoyageWorld || {};
    if (plain(sv.world) && ['seed', 'seedFixed', 'roll', 'hold2', 'source'].some(k => W[k] !== sv.world[k])) bad('world: not the world this page was initialized with');
    if (!plain(sv.engine)) bad('engine: not an object');
    else { ENGINE_KEYS.forEach(k => { if (!plain(sv.engine[k])) bad('engine.' + k + ': not an object'); });
      // a guidance step comes back only with a rest cursor, in the scene it was showing in, naming things that exist
      const hot = (scene, id) => id == null || ((C.scenes[scene] || {}).hotspots || []).some(h => h.id === id) || ((C.scenes[scene] || {}).actors || []).some(a => a.id === id || a.hotspot === id);
      const okGuide = g => plain(g) && typeof g.id === 'string' && C.prompts && C.prompts[g.id] != null && (g.target == null || typeof g.target === 'string') && (g.tour == null || (Array.isArray(g.tour) && g.tour.every(x => typeof x === 'string')));
      const okTour = g => g.tour == null || g.tour.every(x => hot(g.scene, x));
      const g = sv.engine.guide, gn = sv.engine.guideNext, cs = plain(sv.cursor) ? sv.cursor : {};
      if (g != null && !(okGuide(g) && typeof g.scene === 'string' && C.scenes[g.scene] && hot(g.scene, g.target) && okTour(g))) bad('engine.guide');
      if (gn != null && !(plain(gn) && okGuide(gn.o) && typeof gn.scene === 'string' && C.scenes[gn.scene] && typeof gn.armed === 'boolean')) bad('engine.guideNext');
      if ((g != null || gn != null) && cs.kind !== 'rest') bad('engine.guide: only with a rest cursor');
      if (g != null && g.scene !== cs.scene) bad('engine.guide: another scene than the cursor');
      // ids the engine block names must exist: unknown scenes are refused, never dropped
      if (plain(sv.engine.visited)) Object.keys(sv.engine.visited).forEach(id => { if (!C.scenes[id]) bad('engine.visited: unknown scene ' + id); });
      ['clock', 'artPatch', 'actorPatch'].forEach(k => { if (plain(sv.engine[k])) Object.keys(sv.engine[k]).forEach(id => { if (!C.scenes[id]) bad('engine.' + k + ': unknown scene ' + id); }); }); }
    const cur = sv.cursor;
    if (!plain(cur) || (cur.kind !== 'rest' && cur.kind !== 'marker')) bad('cursor: kind');
    else if (typeof cur.scene !== 'string' || !C.scenes[cur.scene]) bad('cursor: unknown scene');
    else {
      if (!plain(sv.engine) || !plain(sv.engine.visited) || sv.engine.visited[cur.scene] !== true) bad('cursor: scene not visited');
      const day = dayOfScene(cur.scene);
      if (sv.authority === 'CAMPAIGN' && !(day != null && day >= 24)) bad('cursor: a prologue or Day 23 scene cannot be resumed under the Campaign State');
      if (sv.authority === 'DAY23' && !(day != null && day < 24)) bad('cursor: a later-day scene cannot be resumed under the Day 23 authority');
      if ((C.scenes[cur.scene].period || 'present') !== 'present') bad('cursor: a memory scene is never a checkpoint');
      if (cur.kind === 'marker') { const l = (cur.list === 'onFirstEnter' || cur.list === 'onEnter') ? (C.scenes[cur.scene][cur.list] || []) : null;
        if (!l || l.filter(a => markerIs(a, cur.checkpoint)).length !== 1 || typeof cur.checkpoint !== 'string' || !cur.checkpoint) bad('cursor: unknown checkpoint'); }
    }
    const VD = window.VoyageDays, K = window.VoyageCampaign;
    if (!VD || typeof VD.bootProblems !== 'function' || typeof VD.recordProblems !== 'function') bad('days: no reader'); else (forPublication ? VD.recordProblems(sv) : VD.bootProblems()).forEach(bad);
    // Every owner block is REQUIRED [stage 2 review, fix 1]: a record without its cards, its ledger, its outbox or its
    // play clock is incomplete and is refused. Nothing is rebuilt, assumed empty or reset to zero for a missing block.
    // (The ledger and the outbox are checked with the days, in VoyageDays.bootProblems above.)
    if (sv.clock === undefined || sv.clock === null) bad('clock: missing');
    else if (!(plain(sv.clock) && Number.isInteger(sv.clock.active_play_ms) && sv.clock.active_play_ms >= 0)) bad('clock');
    const VC = window.VoyageCards;
    if (sv.cards === undefined || sv.cards === null) bad('cards: missing');
    else if (!VC || typeof VC.bootProblems !== 'function' || typeof VC.recordProblems !== 'function') bad('cards: no reader'); else (forPublication ? VC.recordProblems(sv) : VC.bootProblems()).forEach(bad);
    if (sv.authority === 'CAMPAIGN') {
      const m = (C.meta && C.meta.morale) || {}, c = sv.campaign;
      // Every invariant the Campaign State's activation demands of the record is asked of the module itself, here,
      // before anything is applied: the same read-only list restoreAtBoot() runs (VoyageCampaign.bootProblem).
      if (!K || typeof K.restoreAtBoot !== 'function' || typeof K.bootProblem !== 'function' || typeof K.recordProblem !== 'function') bad('campaign: no reader');
      else { const cp = forPublication ? K.recordProblem(sv) : K.bootProblem(); if (cp) bad('campaign: ' + cp.reason + (cp.errors && cp.errors.length ? ' (' + cp.errors.slice(0, 4).join('; ') + ')' : '')); }
    }
    return errs;
  }
  let resumeUsed = false;
  async function resumeFromBoot() {
    // `applied`: something of the record has been put into the page. Any refusal on a resume page halts it (Halt).
    const B = window.VoyageBoot, no = (reason, errors, applied) => {
      // [U2] a restore that fails AFTER its play session began leaves that in the session's own log, so the session is
      // never read as a completed restoration (session_start and session_resume are already in it)
      if (State.started && Log.session) { try { Log.log('session_resume_failed', { reason: String(reason).slice(0, 120) }); } catch (_) { /* never stops the halt */ } }
      if (RESUME_PAGE) Halt.now(reason); return { ok: false, reason, errors: (errors || []).slice(0, 24), discard: !!applied, halted: !!Halt.reason }; };
    if (arguments.length) return { ok: false, reason: 'NO_ARGUMENTS_ACCEPTED', errors: [], discard: false, halted: !!Halt.reason };
    if (!B || B.mode !== 'resume' || !B.save) return { ok: false, reason: 'NOT_RESUMING', errors: [], discard: false, halted: !!Halt.reason };
    if (Halt.reason) return { ok: false, reason: 'PAGE_HALTED', errors: [], discard: false, halted: true };
    if (State.started) return { ok: false, reason: 'SESSION_STARTED', errors: [], discard: false, halted: false };
    if (resumeUsed) return no('ALREADY_USED');
    resumeUsed = true;
    const sv = B.save;
    let errs; try { errs = resumeProblems(B); } catch (x) { errs = ['could not be checked: ' + String(x && x.message || x)]; }
    if (errs.length) return no('INVALID_RECORD', errs);
    // 2 · put back (in place: other modules hold these objects through Voyage.state)
    const copy = o => JSON.parse(JSON.stringify(o));
    ENGINE_KEYS.forEach(k => { const into = State[k]; Object.keys(into).forEach(f => { delete into[f]; }); Object.assign(into, copy(sv.engine[k])); });
    State.guide = sv.engine.guide ? copy(sv.engine.guide) : null; State.guideNext = sv.engine.guideNext ? copy(sv.engine.guideNext) : null;
    VClock.base = sv.clock.active_play_ms;   // stored times carry on from here once Log.start() has run (step 3)
    const dr = window.VoyageDays.bootRestore(); if (!dr.ok) return no('DAYS_REFUSED: ' + dr.reason, dr.errors, true);
    { const kr = window.VoyageCards.bootRestore(); if (!kr.ok) return no('CARDS_REFUSED: ' + kr.reason, kr.errors, true); }
    let cr = null;
    if (sv.authority === 'CAMPAIGN') { cr = window.VoyageCampaign.restoreAtBoot(); if (!cr.ok) return no('CAMPAIGN_REFUSED: ' + cr.reason, cr.errors, true); }
    // 3 · the new play session, and the restore recorded in it
    Log.start(); State.stats = newStats(); State.started = true;
    if (Settings.sound) Sound.start();
    Log.log('session_start', Object.assign({
      build: C.meta.build, viewport: innerWidth + 'x' + innerHeight,
      touch: !!(window.matchMedia && matchMedia('(hover: none)').matches),
      reduced_motion: reduceMotion, test_mode: !!Settings.testMode, settings: Object.assign({}, Settings), config: cfg, resumed: true,
      formal_playtest: FORMAL
    }, sv.origin === 'production' ? { voyage_id: sv.meta.voyage_id } : {}));
    // [stage 3] which generation of which voyage this play session carries on from (additive; the fixture has none of it)
    Log.log('session_resume', Object.assign({ origin: sv.origin, authority: sv.authority, save_version: sv.save_version, cursor: { kind: sv.cursor.kind, scene: sv.cursor.scene, checkpoint: sv.cursor.checkpoint || null } },
      sv.origin === 'production' ? { voyage_id: sv.meta.voyage_id, generation: sv.meta.generation, previous_session: sv.meta.play_session, active_play_ms: sv.meta.active_play_ms, saved_at: sv.meta.saved_at, recovered: !!B.recovered } : {}));
    if (cr) Log.log('campaign_restore', { day: cr.day, status: 'restored', reason: null });
    try {
      if (cr) window.dispatchEvent(new CustomEvent('voyage:campaign', { detail: { type: 'RESTORE', day: cr.day, morale_changed: false } }));
      window.dispatchEvent(new CustomEvent('voyage:restored', { detail: { authority: sv.authority } }));
    } catch (_) { /* a listener's error never stops the resume */ }
    dom.start.classList.add('is-gone'); dom.start.hidden = true; StartBar.set(false);
    // 4 · the scene
    const sr = await Scene.restore(copy(sv.cursor));
    if (!sr.ok) return no('SCENE_REFUSED: ' + sr.reason, sr.error ? [sr.error] : [], true);
    // 5 · records the restored state still owes to other stores (the Day 23 run record, §5.5). Only now: a resume that
    // failed at any earlier step, the scene included, has written nothing outside the page. (At d23_ended the end card
    // writes it itself, after it is up; this covers a record that could not be written then and is still owed.)
    try { if (typeof window.VoyageDays.flushOutbox === 'function') window.VoyageDays.flushOutbox(); } catch (_) { /* never undoes a resume that succeeded */ }
    return { ok: true, reason: null, errors: [], discard: false, halted: false, authority: sv.authority, scene: sr.scene };
  }

  if (RESUME_PAGE) { dom.btnStart.disabled = true; dom.btnStart.setAttribute('aria-disabled', 'true'); }   // this page resumes or nothing (see Halt)

  // First frame: the opening scene sits behind the start card.
  StartBar.set(true);
  applyStaticText();
  Scene.paint(startScene());
  applySettings();

  /* ── Public API for extension and testing ───────────────────────────── */
  window.Voyage = {
    content: C, i18n: I18N, art: ART, state: State, settings: Settings, log: Log, guide: Guide, guideRefresh: () => Guide.afterAmbient(), docInspect: DocInspect, conditions: Conditions,
    run: (list, ctx) => run(list, ctx), registerAction, test, setLanguage, values: VALUES,
    // [Save/Load stage 1] Read-only views of the running lists and the content's checkpoints; the sink a checkpoint is
    // reported to (one at a time; the function returned removes it); and the one entry that brings a scene back.
    frames: () => Frames.open.map(f => ({ kind: f.kind, scene: f.scene, list: f.list })),
    checkpoints,
    onCheckpoint: fn => { Frames.sink = typeof fn === 'function' ? fn : null; return () => { if (Frames.sink === fn) Frames.sink = null; }; },
    restoreScene: cur => Scene.restore(cur),
    // [Save/Load stage 2] The game state at a checkpoint (no arguments; refuses anywhere else), and a way for a module
    // to say that something of its own is open (the function returns a reason, or nothing).
    saveState: function () { return saveState.apply(null, arguments); },
    saveAvailability: function () { return saveAvailability(); },
    // [stage 3] Read-only: what the restore validation above would object to in this record (a production record as
    // the boot read hands it over), the owners' part included: days, cards and, under Campaign authority, the Campaign
    // State. Applies nothing, keeps nothing; the save coordinator asks before it writes a slot.
    publishProblems: function (rec) { try { if (arguments.length !== 1 || !plain(rec) || !plain(rec.meta)) return ['not a record']; return resumeProblems({ save: rec, fixture: false, production: true, voyage_id: rec.meta.voyage_id, generation: rec.meta.generation, checkWorld: (window.VoyageBoot || {}).checkWorld || (() => 'no validator') }, true); } catch (x) { return ['could not be checked: ' + String(x && x.message || x)]; } },
    voyageNow, voyageAt,
    addSaveBlocker: fn => { if (typeof fn === 'function') SaveBlockers.push(fn); },
    resumeFromBoot: function () { return resumeFromBoot.apply(null, arguments); },
    halted: () => Halt.reason, ambient: Ambient, voice: Voice, readMs, title: Title,
    go: (id, transition) => Scene.go(id, transition),
    onEvent: fn => Log.on(fn),
    summary: summaryData,
    ui,
    // Web Audio context and master output for sound effects (null until sound has started).
    audio: () => (Sound.ok ? { ctx: Sound.ctx, out: Sound.out } : null),
    // Current ship time as "HH:MM" (clock override, else parsed from the scene's time), or null.
    shipTime: () => {
      const id = State.scene; if (!id) return null;
      if (State.clock[id]) return State.clock[id];
      const m = /(\d{1,2}:\d{2})/.exec(String((C.scenes[id] || {}).time || ''));
      return m ? m[1] : null;
    },
    day: () => { const sc = C.scenes[State.scene] || {}; return sc.day || null; }
  };
  // [Save/Load stage 3] The save coordinator starts listening now that the engine exists. On a page that does not use
  // the player's slot this sets its status to DISABLED and does nothing else.
  try { if (window.VoyageSave && typeof window.VoyageSave.attach === 'function') window.VoyageSave.attach(); } catch (err) { console.error(err); }
})();
