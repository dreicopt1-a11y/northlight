/* chart.js */
/* chart.js */
/*
 * Voyage Game — Captain's Journal board (shared by every day)
 * One task board used in four modes: plan (assignment + RUN TURN), report_mid (Day 23 14:00),
 * revise (Day 23's single conditional Crew Assignment Revision) and report_end (Day 23 17:30).
 * Day 22 uses plan only. Also: the Captain's Journal record, the facilitator's Decision trace,
 * seeded worlds and saved runs.
 *
 * Reads window.VOYAGE_CONTENT.days.<day> (crew, tasks, rules, cards, resolution). Day 23 may still
 * arrive as VOYAGE_CONTENT.day23. Plugs into the engine through Voyage.registerAction:
 *   { briefingNotes: 'EV_ID' }                                 Day 23: the Captain's briefing notes become an Evidence Card
 *   { evidence: 'EV_ID' }  /  { evidence: 'EV_ID', via: 'task' }  records and reveals an Evidence Card
 *   { memory: 'MEMORY_ID' }                                    records a Memory Card (stamped automatically)
 *   { chart: 'plan' | 'report_mid' | 'revise' | 'report_end', day }  opens the board, resolves when the player is done
 *   { resolve: 'mid' | 'end' | <step>, day }                   runs the day's resolution (Day 23: mid / end; other days: X.resolve(step))
 *   { endDay: 'd23' } · { endCard: { kicker, text, sub } }      the end of the day (its record), then its card; endSlice does both
 * `day` defaults to the current scene's day (scene.dayKey, or a d23_ scene id).
 *
 * Assignment validation is the same every day [CONFIRMED rules]: a card must be assignable (Jonas
 * never is), must not have used today's one Primary Assignment (task.pre = done earlier today, and a
 * finished task never returns the card), must be eligible for the task (task.roles), and must respect
 * task.needsOneOf. Language: English strings below and in the content files; translations in
 * VOYAGE_I18N.<lang>.days.<day>. The log only ever records stable IDs and keys, never displayed text.
 */
(function () {
  'use strict';
  const V = window.Voyage, C = window.VOYAGE_CONTENT;
  const DAYS = C && (C.days && Object.keys(C.days).length ? C.days : (C.day23 ? { d23: C.day23 } : null));
  if (!V || !DAYS) { console.warn('[chart] engine or day content missing'); return; }
  // A day may be journal-only (the prologue has cards but no crew tasks): fill in empty lists so every day
  // goes through the same code. `order` sorts the Journal (newest first); by default it is the day number.
  Object.keys(DAYS).forEach(k => {
    const x = DAYS[k];
    ['crew', 'tasks', 'concerns', 'atmosphere', 'rules'].forEach(f => { if (!Array.isArray(x[f])) x[f] = []; });
    if (!x.evidence) x.evidence = {};
    if (x.order == null) { const n = parseFloat(String(k).replace(/^\D+/, '')); x.order = isNaN(n) ? 0 : n; }
  });
  const Cards = window.VoyageCards || null;
  V.persistent = V.persistent || {};

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uniq = a => Array.from(new Set(a));
  // [opening redesign] While the Guided Replay board (a day with `replay: true`) is open, its events are logged as
  // tutorial_<type> with guided: true and the day, so tutorial input never mixes with Day 23 decision data.
  let guided = false;
  const log = (type, data) => (guided ? V.log.log('tutorial_' + type, Object.assign({ guided: true, day: curDay }, data)) : V.log.log(type, data));
  /* [Save/Load stage 2 · voyage clock] Every time this file STORES in a day state or the ledger is voyage time
     (Voyage.voyageNow(): active play time of the voyage, the same as the session time in a voyage that was never
     resumed): evidence[].t, opened[][].t, talk[].t, rulesT, rpOpenedAt, plan.openedAt / visitStart / committedAt /
     lastAssign / attempts[].t, midT, revision.shownAt, changes[].t, route.t, reads[].t, transactions[].at_ms. Durations
     taken between two of them (planning_ms, decide_ms, chart_time_ms, board_ms) are therefore active play time and
     cannot go negative after a reload. Only where a time is compared with the log's own event times is the session
     clock used (snow, B.routeAtS). */
  const now = () => (V.voyageNow ? V.voyageNow() : V.log.now());
  /* [Save/Load stage 4 · U2] Research metadata on the events that record a commit. Instrumentation only: it is put on
     the EVENT COPY, never into a day state, a snapshot that is stored, the ledger, the outbox or a run record, and
     nothing in the game reads it.
       txn            the committing action's own ledger id (TXN below): the same id the gate and the ledger use.
       spans_resume   did the measured interval begin before this play session?   } from the telemetry module, which
       hidden_ms      time the page was hidden inside the interval, or null        } owns the session's hidden intervals
     began(key) tells the telemetry module that an interval's origin was stamped in THIS session; an origin found in a
     restored state was not, and that (not a comparison of clock values) is what makes spans_resume true. */
  const began = key => { try { const T = window.VoyageTelemetry; if (T && typeof T.intervalBegan === 'function') T.intervalBegan(key); } catch (_) { /* instrumentation never stops the game */ } };
  const timed = (key, start, end) => { try { const T = window.VoyageTelemetry; if (T && typeof T.interval === 'function') return T.interval(key, start, end); } catch (_) { /* as above */ } return { spans_resume: null, hidden_ms: null }; };
  const voyageId = () => { try { return (window.VoyageSave && window.VoyageSave.voyageId()) || null; } catch (_) { return null; } };
  const snow = () => V.log.now();
  const atVoyage = t => (V.voyageAt ? V.voyageAt(t) : t);

  /* ── Interface text (English) → src/gameplay/chart.text.js ── */
  const UI = window.VOYAGE_CHART_TEXT;

  /* ── Days ───────────────────────────────────────────────────────────── */
  const X23 = DAYS.d23 || null;
  const S = {};
  let curDay = null, X = null, D = null, crewById = {}, taskById = {};
  function useDay(k) {
    if (!k || !DAYS[k]) k = X23 ? 'd23' : Object.keys(DAYS)[0];
    if (k === curDay) return;
    curDay = k; X = DAYS[k]; D = S[k];
    crewById = Object.fromEntries(X.crew.map(c => [c.id, c]));
    taskById = Object.fromEntries(X.tasks.map(x => [x.id, x]));
  }
  // Run fn with another day's data in place (synchronous only), then put the current day back.
  function withDay(k, fn) { const p = curDay; useDay(k); try { return fn(); } finally { useDay(p); } }
  const dayOf = id => { const sc = (id && C.scenes[id]) || {}; if (sc.dayKey && DAYS[sc.dayKey]) return sc.dayKey; return /^d23_/.test(id || '') && X23 ? 'd23' : null; };
  // Which day an action belongs to: an explicit `day` on the action, else the current scene's day.
  // A scene with no day would otherwise inherit whatever day was used last, so that case is logged, never silent.
  function actionDay(a) {
    if (a && a.day && DAYS[a.day]) return a.day;
    const k = dayOf(V.state.scene);
    if (k) return k;
    console.warn('[chart] scene has no dayKey; using', curDay, 'for', V.state.scene);
    log('day_context_missing', { fallback: curDay });
    return curDay;
  }
  const sceneDay = () => actionDay(null);
  const openTasks = () => X.tasks.filter(x => !x.pre);
  const usedToday = id => D.usedToday.includes(id);
  const assignableNow = () => X.crew.filter(c => c.assignable && !usedToday(c.id));
  const dayLabel = k => L(['label'], DAYS[k].label || k, k);
  const cardDay = id => Object.keys(DAYS).find(k => DAYS[k].evidence && DAYS[k].evidence[id]) || null;

  /* ── Language ──────────────────────────────────────────────────────── */
  const ZL = () => { const l = V.settings.lang; return l !== 'en' && V.i18n[l] ? V.i18n[l] : null; };
  const ZD = k => { const z = ZL(); if (!z) return null; return (z.days && z.days[k]) || (k === 'd23' ? z.day23 : null) || null; };
  const fill = (s, v) => String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m));
  // Current day's translation → this day's English text → shared translation (Day 23) → English default.
  const t = (key, v) => {
    const z = ZD(curDay), zc = ZD('d23'), xu = X && X.ui;
    let s;
    if (z && z.ui && z.ui[key] != null) s = z.ui[key];
    else if (xu && xu[key] != null) s = xu[key];
    else if (zc && zc.ui && zc.ui[key] != null) s = zc.ui[key];
    else s = UI[key];
    return fill(s != null ? s : key, v);
  };
  const dig = (o, path) => { for (const k of path) { if (o == null) return undefined; o = o[k]; } return o; };
  const zget = (path, k) => dig(ZD(k || curDay), path);
  const L = (path, en, k) => { const z = zget(path, k); return z != null ? z : en; };
  const crewName = id => L(['crew', id, 'name'], crewById[id] ? crewById[id].name : id);
  const crewRole = id => L(['crew', id, 'role'], crewById[id].role);
  const crewNote = id => L(['crew', id, 'note'], crewById[id].note);
  const taskF = (id, f) => L(['tasks', id, f], taskById[id][f]);
  // [revision 11-17] The board no longer ranks crew: where the task data says 'best', the board shows the same neutral
  // "can do" as for anyone else who may take the task. Data, eligibility and results are untouched (display only).
  const roleLabel = (taskId, crewId) => { const raw = taskById[taskId].roles[crewId]; return raw === 'best' ? t('role_can') : L(['tasks', taskId, 'roles', crewId], raw); };
  const refusal = code => L(['refusals', code], (X.refusals || {})[code]);
  const cargoText = k => L(['cargo', k], (X.cargo || {})[k]);
  const revText = (f, k) => (k ? L(['revision', f, k], X.revision[f][k]) : L(['revision', f], X.revision[f]));
  const say = k => (k && String(k).startsWith('cargo.') ? cargoText(k.slice(6)) : L(['text', k], X.text && X.text[k] != null ? X.text[k] : k));
  const sayAll = k => [].concat(k || []).map(say).join(' ');
  const statusText = st => t('st_' + st);
  // v0.8: task-specific status word (e.g. "Inspection finished") and a separate risk label. Internal statuses are unchanged.
  const taskStatus = (taskId, st) => { const k = typeof X.statusKey === 'function' ? X.statusKey(taskId, st, D) : null; return k ? say(k) : statusText(st); };
  const riskOf = (taskId, phase) => (typeof X.riskOf === 'function' ? X.riskOf(taskId, D, phase) : null);
  const riskHtml = rk => (rk ? `<p class="cb-risk r-${rk.tone}"><i aria-hidden="true"></i>${esc(say(rk.key))}</p>` : '');
  const taskTitleOf = id => (id && taskById[id] ? taskF(id, 'title') : '—');
  const shortTask = id => t('short_' + id);
  const nameList = a => (a && a.length ? a.map(crewName).join(' + ') : '—');
  const note = id => {
    const n = C.notes[id] || {}, l = V.settings.lang, z = l !== 'en' && V.i18n[l] && V.i18n[l].notes ? V.i18n[l].notes[id] : null;
    return { style: n.style, heading: (z && z.heading) || n.heading, text: (z && z.text) || n.text };
  };

  /* ── Storage (per browser; never required for play) ────────────────── */
  // Each finished run is stored under its own key, so two tabs (or a stale read) can never overwrite each other's runs.
  const CFG_KEY = 'voyage.d23.world', RUN_PREFIX = 'voyage.d23.run.';
  function load(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (_) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (_) { return false; } }
  const memoryRuns = [];
  function getRuns() {
    const runs = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(RUN_PREFIX)) { const r = load(k, null); if (r && r.run_id) runs[r.run_id] = r; }
      }
    } catch (_) { /* storage unavailable: memory only */ }
    memoryRuns.forEach(r => { if (!runs[r.run_id]) runs[r.run_id] = r; });
    return Object.values(runs).sort((a, b) => String(a.saved_at).localeCompare(String(b.saved_at)));
  }
  function addRun(rec) { memoryRuns.push(rec); return save(RUN_PREFIX + rec.run_id, rec); }
  function clearRuns() {
    memoryRuns.length = 0;
    try { Object.keys(localStorage).filter(k => k.startsWith(RUN_PREFIX)).forEach(k => localStorage.removeItem(k)); } catch (_) { /* ignore */ }
  }

  /* ── World: Day 23 seed and hidden state (facilitators can fix both) ── */
  const cfg = Object.assign({ mode: 'new', seed: '', hold2: 'seed' }, load(CFG_KEY, {}));
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let q = Math.imul(a ^ a >>> 15, 1 | a); q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q; return ((q ^ q >>> 14) >>> 0) / 4294967296; }; }
  // [Save/Load stage 1 · docs/save-load-architecture.md §6.1] When this page resumes a recorded voyage (src/core/boot.js
  // has read and checked its world before this file runs), the five recorded values are used as they are: nothing is
  // rolled, the facilitator's stored configuration is not consulted, and the slack chance is not applied to the roll
  // again. The recorded outcome is the world. A fresh voyage is made exactly as before.
  const BOOT = window.VoyageBoot && window.VoyageBoot.mode === 'resume' && window.VoyageBoot.save ? window.VoyageBoot.save : null, saved = BOOT ? BOOT.world : null;
  const seedFixed = saved ? saved.seedFixed : cfg.mode === 'fixed' && /^\d{1,9}$/.test(String(cfg.seed));
  const seed = saved ? saved.seed : seedFixed ? Number(cfg.seed) : Math.floor(Math.random() * 1e9);
  const roll = saved ? saved.roll : mulberry32(seed)();
  const manual = saved ? saved.source === 'manual' : cfg.hold2 === 'LATENT_SLACK' || cfg.hold2 === 'NOMINAL_TENSION';
  const hold2 = X23 ? (saved ? saved.hold2 : manual ? cfg.hold2 : (roll < X23.slackChance ? 'LATENT_SLACK' : 'NOMINAL_TENSION')) : null;
  // The hidden world is everything the player cannot see. On Day 23 that is only the Hold 2 state;
  // the briefing, Jonas's report, the night log and every other document are identical in every world.
  // `hidden` and `key` are derived from `hold2` here, for a fresh and a resumed world alike; they are never stored.
  const world = window.VoyageWorld = { seed, seedFixed, roll: Math.round(roll * 1000) / 1000, hold2, source: manual ? 'manual' : 'seed', hidden: { hold2 }, key: 'Hold 2 ' + hold2 };

  /* ── Day state ─────────────────────────────────────────────────────── */
  // hidden = world state (true physical condition); knowledge = what anyone aboard has actually established.
  function newDayState(k, x) {
    const pre = x.tasks.filter(task => task.pre);
    const st = {
      key: k, hidden: Object.assign({}, x.hidden), knowledge: Object.assign({}, x.knowledge),
      // task.fixed [V2]: crew already on the task when the board first opens, and locked there (Guided Replay: Sam).
      assign: Object.fromEntries(x.tasks.map(task => [task.id, task.pre ? task.pre.crew.slice() : (task.fixed || []).slice()])),
      status: Object.fromEntries(x.tasks.map(task => [task.id, task.pre ? (task.pre.status || 'COMPLETED') : 'PENDING'])),
      usedToday: uniq([].concat(...pre.map(task => task.pre.crew))),
      midStatus: null, lines: {}, results: {}, cargo: 'UNCHANGED', commitments: [], changes: [],
      evidence: [], opened: {}, committed: false, revision: { available: false }, revisionDecision: null,
      areas: [], talk: [], docs: [], briefingTopics: [], briefingDone: !!x.noBriefing, rulesT: null,
      wxUse: { opens: 0, sources: [], terms: [], compared: false, ms: 0, asked: [] },   // [12-01] asked: which of Claire's notes were opened
      plan: { openedAt: null, committedAt: null, visits: 0, visitStart: null, chartMs: 0, changes: 0, invalid: 0, chartOpened: [], order: [], lastAssign: {}, snapshot: null, attempts: [] },
      barks: {}, mid: null, end: null, ended: false, saved: false, dispatched: [], reads: []
    };
    if (k === 'd23' && hold2) { st.hidden.hold2 = hold2; st.knowledge.hold2 = 'UNINSPECTED'; }
    if (x.persistent) Object.keys(x.persistent).forEach(p => { if (V.persistent[p] == null) V.persistent[p] = x.persistent[p]; });
    return st;
  }
  Object.keys(DAYS).forEach(k => { S[k] = newDayState(k, DAYS[k]); });
  // The shape of a freshly built day, for checking a recorded one against it (bootProblems). Builds a throwaway state
  // and puts back anything newDayState wrote to Voyage.persistent meanwhile: looking must not change anything.
  function newDayStateShape(k, x) { const keep = JSON.stringify(V.persistent), st = newDayState(k, x), now = JSON.parse(keep); Object.keys(V.persistent).forEach(p => { if (!(p in now)) delete V.persistent[p]; }); return st; }
  useDay(X23 ? 'd23' : Object.keys(DAYS)[0]);
  /* ── Transaction ledger [Save/Load stage 2 · §8.1, G2] ─────────────────────────────────────────────────────
     One entry per committing action that has been applied, named after its decision opportunity, never after a count,
     a click or a moment:  <day>:plan_commit · <day>:settle:<step> · <day>:revision:1410 · <day>:route_commit · <day>:end.
     The results in the day state are the record of WHAT was decided; the ledger says THAT it was, so a second click, a
     second call or a list entered twice can be refused, and so a recorded state can be cross-checked when it is read
     back (bootProblems). Private: nothing outside this file can add to it. */
  const LEDGER = [];
  const TXN = { plan: k => k + ':plan_commit', settle: (k, step) => k + ':settle:' + step, revision: k => k + ':revision:1410', route: k => k + ':route_commit', end: k => k + ':end' };
  const applied = id => LEDGER.some(e => e.id === id);
  const record = id => { if (!applied(id)) LEDGER.push({ id, at_ms: now() }); };
  /* Every committing action asks gate(id) before it does anything [K8, §3.8, G2 / G5]:
       CAMPAIGN_AUTHORITY  the Day 24 handoff has happened: the Campaign State is the authority and the Day 23 block is
                           history. No Day 23 mutator may write to it, to Voyage.persistent or to the flags again;
       ALREADY_APPLIED     this decision opportunity has been taken (second click, second call, a list entered twice).
     A refusal changes nothing, uses nothing and repeats no decision event; it leaves one `transaction_refused` line. */
  const campaignActive = () => { try { const K = window.VoyageCampaign; return !!(K && K.handoffStatus().active); } catch (_) { return false; } };
  const txnRefused = (id, reason) => { V.log.log('transaction_refused', { txn: id, reason, day: curDay }); return { ok: false, reason, txn: id }; };
  const gate = id => (campaignActive() ? txnRefused(id, 'CAMPAIGN_AUTHORITY') : applied(id) ? txnRefused(id, 'ALREADY_APPLIED') : null);
  /* Records owed to other stores [§5.5]: state first, records second. A finished record waits here, inside the saved
     state, until it has been written to its own store. Today: the Day 23 run record, written by flushOutbox() once the
     checkpoint that follows the end of the day has been reported and the end card is up.
     WHAT STAGE 2 GUARANTEES, AND WHAT IT DOES NOT. Guaranteed here: the record is built once (endDay is a transaction);
     it is in the state the game serializes at d23_ended; it is written after that checkpoint was REPORTED; a record
     already in storage under its id is never written again, whichever session or reload asks (the id is the play
     session that ended the day, `run_id`); a resume that fails writes nothing. NOT guaranteed until stage 3: that the
     state holding the outbox entry was durably PUBLISHED before the record is written. Stage 2 has no storage and no
     commit coordinator: "reported" means the checkpoint sink was called, nothing more. The rule "published state
     precedes the external write" (K9) becomes real only when the stage 3 coordinator publishes at the marker and
     flushes the outbox after the head pointer is written; and the idempotence key becomes the voyage id then. */
  const OUTBOX = [];
  // What a day state proves has been applied (Day 23 in full; another day only its confirmed plan: its settlement steps
  // are named by its own content and cannot be read back from the result).
  function provenLedger(days) {
    const out = [];
    Object.keys(days).forEach(k => { const d = days[k] || {};
      if (d.committed) out.push(TXN.plan(k));
      if (k !== 'd23') return;
      if (d.mid) out.push(TXN.settle(k, 'mid'));
      if (d.revisionDecision) out.push(TXN.revision(k));
      if (d.end) out.push(TXN.settle(k, 'end'));
      if (d.route) out.push(TXN.route(k));
      if (d.ended) out.push(TXN.end(k)); });
    return out;
  }
  const phaseOf = d => (d.committed ? 'turn' : d.briefingDone ? 'explore' : 'briefing');
  const phase = () => phaseOf(D);

  // Track exploration from engine events (stable ids only), per day.
  V.onEvent(e => {
    const k = dayOf(e.scene); if (!k) return;
    const d = S[k];
    if (d.committed) return;
    if (e.type === 'scene_enter' && e.scene && !d.areas.includes(e.scene)) d.areas.push(e.scene);
    if (e.type === 'dialogue_start' && e.dialogue && !String(e.dialogue).startsWith('inspect:')) d.talk.push({ key: e.dialogue, t: atVoyage(e.t) });
    if (e.type === 'choice_selected' && e.choice) d.talk.push({ key: e.choice + ':' + e.option, t: atVoyage(e.t) });
    if (e.type === 'note_shown' && e.id) d.docs.push(e.id);
    if (e.type === 'briefing_topic' && e.topic) d.briefingTopics.push(e.topic);
  });
  V.onEvent(e => { if (e.type === 'setting_changed' || e.type === 'session_start') syncHud(); });
  // [Save/Load stage 2] A recorded voyage was put back: the Journal count and any open board or Journal are drawn from
  // the restored days and cards. Drawing only: no record is opened, no card is granted, nothing is logged.
  window.addEventListener('voyage:restored', () => { syncHud(); if (!board.hidden) render(); if (!el('cb-journal').hidden) renderJournal(); });

  /* ── Evidence and Memory Cards ─────────────────────────────────────── */
  const hasEv = id => D.evidence.some(e => e.id === id);
  // [telemetry v2] `auto` marks a record the Journal put on screen by itself (default selection): exposure, not a player action.
  function markOpened(id, where, auto) {
    const k = cardDay(id) || curDay, d = S[k];
    const atChart = B.mode === 'plan', ph = phaseOf(d);
    (d.opened[id] = d.opened[id] || []).push({ where, t: now(), phase: ph, plan: atChart, auto: !!auto });
    log('evidence_opened', { id, where, phase: ph, at_chart: atChart, day: k, initiated_by: auto ? 'auto' : 'user' });
    if (atChart) d.plan.chartOpened.push(id);
    if (Cards && (where === 'journal' || where === 'chart')) Cards.viewed(id, where);
    refreshUnread();
  }
  // [UX 11-23] A card is unread until the PLAYER opens it. Being given a card, opening a board, and a record the
  // Journal put on screen by itself (`auto`) leave it unread. One source for every "new" mark and every count.
  const playerOpened = (d, id) => (d.opened[id] || []).some(o => !o.auto);
  const unreadCount = () => Object.keys(S).reduce((n, k) => n + S[k].evidence.filter(e => !playerOpened(S[k], e.id)).length, 0);
  // Brings the marks and counts on screen in line with the records, in place. Nothing is redrawn, so an unconfirmed
  // change on the board, the scroll position and the focus stay exactly where they are.
  function refreshUnread() {
    syncHud();
    if (board.hidden) return;
    const n = unreadCount();
    board.querySelectorAll('.jb-tab[data-act="journal"]').forEach(b => {
      let c = b.querySelector('.cb-count');
      if (!n) { if (c) c.remove(); return; }
      if (!c) { b.insertAdjacentHTML('beforeend', ' <span class="cb-count"></span>'); c = b.querySelector('.cb-count'); }
      c.textContent = n;
    });
    board.querySelectorAll('[data-ev][data-unread]').forEach(b => {
      const d = S[cardDay(b.dataset.ev) || curDay]; if (!d || !playerOpened(d, b.dataset.ev)) return;
      b.removeAttribute('data-unread'); b.classList.remove('is-new');
      const m = b.querySelector('.rp-mark'); if (m) { m.className = 'rp-mark is-seen'; m.textContent = t('ev_opened'); }
      const i = b.querySelector(':scope > i'); if (i) i.remove();
    });
  }
  // Records a card for the current day. New cards return a promise for the end of their presentation.
  function discover(id, via) {
    if (hasEv(id)) return false;
    if (campaignActive()) { V.log.log('transaction_refused', { txn: curDay + ':evidence:' + id, reason: 'CAMPAIGN_AUTHORITY', day: curDay }); return false; }
    const def = X.evidence[id] || {};
    const scene = V.state.scene, place = (C.scenes[scene] || {}).place || '';
    const type = def.type === 'MEMORY' ? 'MEMORY' : 'EVIDENCE';
    D.evidence.push({ id, type, phase: phase(), t: now(), place, origin: def.origin || via });
    V.state.flags['seen_' + id] = true;
    log('evidence_discovered', { id, card_type: type, concern: def.concern, role: def.role, origin: def.origin, via, phase: phase(), day: curDay });
    return Cards ? Cards.obtain(id, { type, day: curDay, via, title: () => withDay(cardDay(id) || curDay, () => evTitle(id)) }) : true;
  }
  const settle = p => (p && p.then ? p : null);
  // { evidence: id } after reading a document (counts as opened); { evidence: id, via: 'task' | 'dialogue' } when the
  // information came from a task result or a conversation instead.
  V.registerAction('evidence', async (id, a) => {
    useDay(actionDay(a));
    if (a && a.via) { await settle(discover(id, a.via)); return; }
    const fresh = discover(id, 'exploration');
    markOpened(id, 'discovery');
    await settle(fresh);
  });
  /* [V3.3 bridge, contract §1] { h2Reference: { dialogue, evidence } }: Sam's chalk reference for crate H2-01.
     Runs once, and only when the day's own records show a Hold 2 inspection Sam carried out: the 14:00 resolution has
     run, Sam was on the Hold 2 team confirmed at 09:00, and one of HIS inspection records is filed. Being assigned is
     not enough (before 14:00 nothing is filed), and an inspection by Marek alone files a different record. It adds one
     line and one record; it reads the settlement and changes none of it. A second run finds the record and does nothing. */
  const SAM_H2_RECORDS = ['EV_HOLD2_FOUND', 'EV_HOLD2_FOUND_CAPT', 'EV_HOLD2_TEAM', 'EV_HOLD2_OK', 'EV_HOLD2_OK_CAPT', 'EV_HOLD2_OK_TEAM'];
  V.registerAction('h2Reference', async (o, a) => {
    useDay(actionDay(a));
    if (!o || !o.evidence || !X.evidence[o.evidence] || hasEv(o.evidence) || campaignActive()) return;
    const team = (D.plan && D.plan.snapshot && D.plan.snapshot.assignments && D.plan.snapshot.assignments.HOLD2) || [];
    if (!D.mid || !team.includes('SAM') || !SAM_H2_RECORDS.some(hasEv)) return;
    if (o.dialogue) await V.run([{ dialogue: o.dialogue }]);
    await settle(discover(o.evidence, 'task'));
  });
  V.registerAction('memory', async (id, a) => { useDay(actionDay(a)); await settle(discover(id, (a && a.via) || 'exploration')); });
  // After the mandatory briefing: the Captain's notes go into the Journal for every player.
  V.registerAction('briefingNotes', async (id, a) => {
    useDay(actionDay(a));
    const p = discover(id, 'briefing');
    D.briefingDone = true;
    const topics = uniq(D.briefingTopics);
    log('briefing_complete', { topics, all_presented: (X.concerns || []).every(c => topics.includes(c.id)) });
    await settle(p);
  });

  /* ── DOM scaffolding ───────────────────────────────────────────────── */
  const root = document.createElement('div');
  root.innerHTML = `
    <div class="cb" id="cb" hidden role="dialog" aria-modal="true" aria-labelledby="cb-title"></div>
    <div class="cb-sheet" id="cb-doc" hidden role="dialog" aria-modal="true"></div>
    <div class="cb-sheet cb-h2-sheet" id="cb-h2" hidden role="dialog" aria-modal="true" aria-labelledby="cb-h2-title"></div>
    <div class="jr" id="cb-journal" hidden role="dialog" aria-modal="true" aria-labelledby="cb-journal-title"></div>
    <div class="cb-sheet" id="cb-rules" hidden role="dialog" aria-modal="true" aria-labelledby="cb-rules-title"></div>
    <div class="cb-sheet" id="cb-confirm" hidden role="dialog" aria-modal="true" aria-labelledby="cb-confirm-title"></div>
    <div class="cb-sheet cb-trace-sheet" id="cb-trace" hidden role="dialog" aria-modal="true" aria-labelledby="cb-trace-title"></div>
    <div class="cb-sheet" id="cb-recap" hidden role="dialog" aria-modal="true" aria-labelledby="cb-recap-title"></div>
    <div class="cb-sheet cb-tut-sheet" id="cb-tut" hidden role="dialog" aria-modal="true" aria-labelledby="cb-tut-title"></div>
    <div class="cb-sheet cb-wx-sheet" id="cb-wx" hidden role="dialog" aria-modal="true" aria-labelledby="cb-wx-title"></div>
    <div class="cb-sheet" id="cb-history" hidden role="dialog" aria-modal="true" aria-labelledby="cb-history-title"></div>
    <div class="cb-sheet" id="cb-debrief" hidden role="dialog" aria-modal="true" aria-labelledby="cb-debrief-title"></div>
    <div class="cb-toast" id="cb-toast" role="status" aria-live="polite" hidden></div>`;
  document.body.appendChild(root);
  const el = id => document.getElementById(id);
  const board = el('cb');

  // HUD buttons: Journal for players, Decision trace for facilitators in test mode.
  const hud = document.querySelector('.hud-actions');
  const btnJournal = document.createElement('button');
  btnJournal.type = 'button'; btnJournal.className = 'chip'; btnJournal.id = 'btn-journal';
  // [V2.2 UI shell] With the shell's top bar the Journal sits in the nav set (after Map), with its book icon.
  const navset = document.getElementById('hud-navset');
  const JOURNAL_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M2 5.5c3-1.4 6-1.4 9.2.4v14C8 18.3 5 18.3 2 19.6zM22 5.5c-3-1.4-6-1.4-9.2.4v14c3.2-1.6 6.2-1.6 9.2-.3z"/></svg>';
  if (navset) btnJournal.className = 'chip nav';
  const btnTrace = document.createElement('button');
  btnTrace.type = 'button'; btnTrace.className = 'chip chip-test'; btnTrace.id = 'btn-trace'; btnTrace.hidden = true;
  if (navset) { navset.insertBefore(btnJournal, navset.children[1] || null); if (hud) hud.appendChild(btnTrace); }
  else if (hud) { hud.insertBefore(btnJournal, hud.firstChild); hud.appendChild(btnTrace); }
  // [V2] The Captain's Journal is the record (notes, Evidence and Memory Cards, past results). J and the HUD Journal button
  // always open it. The assignment board ("Today's Assignments" / the replay's "Work Plan") opens only from the scene.
  function journalShortcut(from) { openJournal(from); }
  btnJournal.addEventListener('click', () => journalShortcut('hud'));
  btnTrace.addEventListener('click', () => openTrace());
  function syncHud() {
    btnTrace.hidden = !V.settings.testMode;
    const n = unreadCount();   // [UX 11-23] cards the player has not opened yet (the same count as the Records & Log tab)
    btnJournal.innerHTML = `${navset ? JOURNAL_ICON + '<span class="nav-l">' : ''}${esc(t('btn_journal'))}${navset ? '</span>' : ''}${n ? ` <span class="cb-count cb-new" aria-label="${n}">${n}</span>` : ''}`;
    btnTrace.textContent = t('btn_trace');
  }
  syncHud();
  if (Cards) Cards.onChange(() => syncHud());
  window.addEventListener('hashchange', () => setTimeout(syncHud, 0));
  document.addEventListener('keydown', e => {
    if (e.key !== 'j' && e.key !== 'J') return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tg = e.target; if (tg && tg.closest && tg.closest('input, select, textarea')) return;
    if (!V.state.started || (!board.hidden && (B.mode === 'route' || replay())) || SHEETS.some(id => id !== 'cb-journal' && !el(id).hidden) || !document.getElementById('panel').hidden) return;
    const di = document.getElementById('docinsp'); if (di && !di.hidden) return;   // [v0.9] not over the document inspector
    const gl = document.getElementById('cb-galley'); if (gl && !gl.hidden) return;   // [v0.9.1] not over the coffee corner
    e.preventDefault(); journalShortcut('key');
  });

  let toastT = 0;
  function toast(msg) { const n = el('cb-toast'); n.textContent = msg; n.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { n.hidden = true; }, 2600); }

  // A sheet keeps a redraw function so it can be re-rendered in place when the language changes.
  const redraws = {};
  function sheet(id, html, onClick, redraw, keepFocus) {
    const s = el(id); s.innerHTML = `<div class="cb-sheet-card">${html}</div>`; s.hidden = false;
    redraws[id] = redraw || null;
    if (!keepFocus) { const f = s.querySelector('button'); if (f) f.focus({ preventScroll: true }); }
    s.onclick = e => { if (e.target === s) closeSheet(id, 'backdrop'); else if (onClick) onClick(e); };
    return s;
  }
  function closeSheet(id, how) {
    const s = el(id); if (s.hidden) return;
    s.hidden = true; s.innerHTML = ''; redraws[id] = null;
    if (id === 'cb-doc') { log('document_closed', {}); if (docFrom && docFrom.isConnected && !docFrom.closest('[hidden]')) docFrom.focus({ preventScroll: true }); }
    if (id === 'cb-journal') {
      jViewEnd('journal_close');
      const open_ms = now() - (journalOpenedAt || now());
      log('journal_close', { open_ms });
      if (JS) { log('journal_interaction_summary', { active_ms: Math.max(0, open_ms - JS.hidden), records_auto_displayed: JS.auto, records_user_selected: JS.selected, unique_records_user_selected: Object.keys(JS.ids).length,
        record_revisits: JS.revisits, filters_used: JS.filters.slice(), tab_switches: JS.tabs, attachments_opened: JS.attachments, my_read_editor_opened: JS.editor, my_read_saved: JS.saved }); JS = null; }
    }
    if (id === 'cb-tut') afterTutorial();
    if (id === 'cb-h2') h2Closed();
    if (id === 'cb-wx') wxClosed(how);
    if (id === 'cb-history') historyClosed(how);
  }
  const SHEETS = ['cb-h2', 'cb-doc', 'cb-rules', 'cb-confirm', 'cb-journal', 'cb-trace', 'cb-recap', 'cb-tut', 'cb-wx', 'cb-history'];
  document.addEventListener('keydown', e => {
    // The Work Debrief closes only by its own button: Escape and stray dialogue keys do nothing while it is up.
    if (!el('cb-debrief').hidden) { if (['Escape', ' ', 'ArrowRight'].includes(e.key) || (e.key === 'Enter' && !(e.target.closest && e.target.closest('[data-db-go]')))) { e.stopPropagation(); if (e.key !== 'Enter') e.preventDefault(); } return; }
    const open = SHEETS.filter(id => !el(id).hidden);
    if (e.key === 'Escape') { if (open.length) { if (open[0] === 'cb-wx') wxEscape(); else closeSheet(open[0], 'escape'); e.stopPropagation(); } return; }
    if ((open.length || !board.hidden) && [' ', 'Enter', 'ArrowRight'].includes(e.key)) e.stopPropagation();
  }, true);

  // Language changes (start card, Settings or #zh): relabel the HUD and redraw whatever is open. Nothing is logged twice.
  new MutationObserver(() => {
    syncHud();
    if (!board.hidden && B.mode) render();
    SHEETS.forEach(id => { if (!el(id).hidden && redraws[id]) redraws[id](); });
    if (!el('cb-debrief').hidden && redraws['cb-debrief']) redraws['cb-debrief']();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  /* ── Documents and cards (same look as the scene notes) ─────────────── */
  const evDef = id => { const k = cardDay(id); return (k && DAYS[k].evidence[id]) || {}; };
  // Card title in the current language. Translations may be a plain string or { title, header }.
  const evTitle = id => {
    const z = zget(['evidence', id]);
    const zt = typeof z === 'string' ? z : z && z.title;
    return zt || (X.evidence[id] || {}).title || note(id).heading || id;
  };
  const evHeader = id => { const z = zget(['evidence', id]); return (z && typeof z === 'object' && z.header) || (X.evidence[id] || {}).header || ''; };
  // Hold 2 sketch [v0.8 I1]: drawn only on the cards of an inspection that found the movement. Schematic, not to scale.
  function figureHtml(kind) {
    if (kind !== 'support_gap') return '';
    return `<figure class="note-fig" role="img" aria-label="${esc(say('fig_support') + ': ' + say('fig_gap'))}"><svg viewBox="0 0 300 132" aria-hidden="true" focusable="false">
      <line x1="10" y1="104" x2="290" y2="104" class="nf-deck"/>${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map(i => `<line x1="${16 + i * 20}" y1="104" x2="${8 + i * 20}" y2="114" class="nf-hatch"/>`).join('')}
      <rect x="128" y="34" width="22" height="64" class="nf-ghost"/><rect x="134" y="34" width="22" height="64" class="nf-post"/>
      <rect x="120" y="96" width="50" height="9" class="nf-fit"/><circle cx="127" cy="100.5" r="2.2" class="nf-bolt"/><circle cx="163" cy="100.5" r="2.2" class="nf-bolt"/>
      <line x1="122" y1="22" x2="164" y2="22" class="nf-arrow"/><path d="M122,22 l6,-4 M122,22 l6,4 M164,22 l-6,-4 M164,22 l-6,4" class="nf-arrow"/>
      <text x="143" y="12" text-anchor="middle" class="nf-t">${esc(say('fig_gap'))}</text>
      <text x="166" y="66" class="nf-t">← ${esc(say('fig_support'))}</text>
      <text x="176" y="96" class="nf-t">← ${esc(say('fig_fitting'))}</text>
      <text x="10" y="128" class="nf-t nf-s">${esc(say('fig_note'))}</text></svg></figure>`;
  }
  // [UX 11-23] Closing a card puts the focus back on the control that opened it (the board underneath is not redrawn).
  let docFrom = null, docFromNext = null;
  function openDoc(id, where, silent) {
    if (!C.notes[id]) return;
    const k = cardDay(id) || curDay;
    if (!silent) { docFrom = docFromNext || document.activeElement; docFromNext = null; markOpened(id, where); }
    withDay(k, () => {
      const n = note(id), def = X.evidence[id] || {}, titled = !!def.header;
      sheet('cb-doc', `<div class="note-card note--${esc(n.style || 'pencil')} cb-note" role="document" aria-label="${esc(t('doc'))}">${titled ? `<div class="note-kind">${esc(t('kind_' + (def.type === 'MEMORY' ? 'MEMORY' : 'EVIDENCE')))}</div><h3 class="note-title">${esc(evTitle(id))}</h3>` : ''}<div class="note-head">${esc(n.heading)}</div>${figureHtml(def.figure)}<p class="note-text">${esc(n.text)}</p></div>
        <div class="cb-sheet-foot">${h2State(id) ? `<button type="button" class="cb-btn ghost" data-h2open>${esc(L(['h2model', 'open'], X23.h2model.open, 'd23'))}</button>` : ''}<button type="button" class="cb-btn ghost" data-close>${esc(t('close'))}</button></div>`,
      e => { if (e.target.closest('[data-h2open]')) return openH2(id, where); if (e.target.closest('[data-close]')) closeSheet('cb-doc'); }, () => openDoc(id, where, true), silent);
    });
  }

  /* ── Hold 2 support schematic, opened from a Hold 2 inspection card → src/gameplay/chart.hold2.js ── */
  const { H2CARDS, h2Closed, h2Part, h2State, openH2 } = window.VoyageChartParts.hold2({
    L, S, X23, closeSheet, el, esc, fill, log, note, now, sheet
  });

  /* ── 17:45 weather picture: Claire's working papers, built only from the cards the Captain holds → src/gameplay/chart.weather.js ── */
  const { wxClosed, wxEscape, wxSources } = window.VoyageChartParts.weather({
    L, S, V, X23, closeSheet, el, esc, fill, log, note, now, sheet, useDay, zget
  });

  /* ── [V2] A day's history in the Captain's Journal ───────────────────────
     Reveal any accompanying discoveries with the existing cards. Then show the records in full as a Journal page the
     player reads at their own pace, then closes ("Continue", Escape or the backdrop). The Prologue uses it for the Day 11
     record: the 11:00 route comparison (EV_P_OPTIONS) and the 11:30 decision (EV_P_LOG_1130), shown as already decided. */
  let historyDone = null, historyAt = 0, historyCards = [];
  // One block per paragraph with a little air between them; a short lead-in before a colon ("Stay on course:") is set bold.
  const histParas = text => String(text || '').split('\n').map(p => { const m = /^([^\d\s][^:：]{1,30}[:：])\s*(.*)$/.exec(p);
    return `<span class="hist-p">${m ? `<b>${esc(m[1])}</b> ${esc(m[2])}` : esc(p)}</span>`; }).join('');
  /* Day 11 recap as one Decision Snapshot (content: { history: { ..., snapshot: true } }). Presentation only: the two
     records are discovered, filed and marked opened exactly as in the long form, and stay in Records & Log in full.
     Nothing here can be chosen: the route sketch and the two options are a picture of a decision already made. */
  const SNAP_ICON = {
    delay: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
    fuel: '<path d="M7 20V6.5A1.5 1.5 0 0 1 8.5 5h5A1.5 1.5 0 0 1 15 6.5V20M5.5 20h11M8.5 9.5h5M15 11h1.5a1.5 1.5 0 0 1 1.5 1.5V16a1.2 1.2 0 0 0 2.4 0V9.5L18 7"/>',
    cargo: '<path d="M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9"/>'
  };
  function snapshotHtml() {
    const ic = k => `<svg class="snap-ic" viewBox="0 0 24 24" aria-hidden="true">${SNAP_ICON[k]}</svg>`;
    const map = `<svg class="snap-map" viewBox="0 0 340 170" role="img" aria-label="${esc(t('snap_map_alt'))}">
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">
        <path class="snap-way is-not" d="M34 122 H306"/>
        <path class="snap-way is-on" d="M34 122 C 86 122, 112 62, 170 56 C 232 60, 262 118, 306 122"/>
      </g>
      <circle class="snap-pt" cx="34" cy="122" r="5"/>
      <g class="snap-cove"><circle cx="170" cy="56" r="9"/><path d="M170 50v11M165.5 58.5a4.5 4.5 0 0 0 9 0M167 52.5h6" fill="none"/></g>
      <text class="snap-lb is-on" x="170" y="32" text-anchor="middle">${esc(t('snap_map_cove'))}</text>
      <text class="snap-lb is-not" x="170" y="142" text-anchor="middle">${esc(t('snap_map_stay'))}</text>
      <text class="snap-lb is-fine" x="336" y="164" text-anchor="end">${esc(t('snap_map_note'))}</text>
    </svg>`;
    const opt = (k, on) => `<li class="snap-opt${on ? ' is-chosen' : ''}"><h4>${esc(t('snap_' + k + '_h'))}<span class="snap-tag">${on ? '✓ ' : ''}${esc(t(on ? 'snap_chosen' : 'snap_not'))}</span></h4><p>${esc(t('snap_' + k))}</p></li>`;
    return `<p class="snap-when">${esc(t('snap_when'))}</p><h2 id="cb-history-title">${esc(t('snap_h'))}</h2><p class="cb-help">${esc(t('snap_sub'))}</p>
      <article class="snap" data-hist-snapshot>
        <div class="snap-top">
          <div class="snap-say"><h3 class="snap-decision">${esc(t('snap_decision'))}</h3><p class="snap-sum">${esc(t('snap_sum'))}</p><p class="snap-note">${esc(t('snap_note'))}</p></div>
          ${map}
        </div>
        <ul class="snap-out"><li>${ic('delay')}${esc(t('snap_delay'))}</li><li>${ic('fuel')}${esc(t('snap_fuel'))}</li><li>${ic('cargo')}${esc(t('snap_cargo'))}</li></ul>
        <button type="button" class="snap-more" data-snap-toggle aria-expanded="false" aria-controls="snap-details">${esc(t('snap_more'))}</button>
        <ul class="snap-details" id="snap-details" hidden>${opt('o1', false)}${opt('o2', true)}</ul>
      </article>
      <div class="cb-sheet-foot"><button type="button" class="cb-btn primary" data-close>${esc(t('history_go'))}</button></div>`;
  }
  let historySnap = false;
  function historyHtml() {
    if (historySnap) return snapshotHtml();
    const items = historyCards.map(id => { const n = note(id), def = X.evidence[id] || {};
      return `<article class="note-card note--${esc(n.style || 'pencil')} cb-note cb-hist-card" data-hist="${esc(id)}"><div class="note-kind">${esc(t('kind_' + (def.histKind || (def.type === 'MEMORY' ? 'MEMORY' : 'EVIDENCE'))))}</div><h3 class="note-title">${esc(evTitle(id))}</h3><div class="note-head">${esc(n.heading)}</div><p class="note-text">${histParas(n.text)}</p></article>`; }).join('');
    return `<h2 id="cb-history-title">${esc(t('history_h'))}</h2><p class="cb-help">${esc(t('history_sub'))}</p>${items}
      <div class="cb-sheet-foot"><button type="button" class="cb-btn primary" data-close>${esc(t('history_go'))}</button></div>`;
  }
  function historyClosed(how) {
    log('history_close', { day: curDay, cards: historyCards.slice(), read_ms: now() - historyAt, how: how || 'button' });
    const d = historyDone; historyDone = null; if (d) d();
  }
  V.registerAction('history', async (o, a) => {
    useDay((o && o.day) || actionDay(a));
    const ids = ((o && o.cards) || []).filter(id => X.evidence[id]);
    const findings = [...((o && o.discoveries) || []), ...ids.map(id => ({ id, via: 'record' }))];
    await Promise.all(findings.map(({ id, via }) => discover(id, via)));
    historyCards = ids; historyAt = now(); historySnap = !!(o && o.snapshot);
    log('history_open', { day: curDay, cards: ids, view: historySnap ? 'snapshot' : 'records' });
    await new Promise(res => {
      historyDone = res;
      const onClick = e => {
        const tg = e.target.closest('[data-snap-toggle]');
        if (tg) {   // show / hide the original options in place; nothing else changes
          const box = document.getElementById('snap-details'), open = box.hidden;
          box.hidden = !open; tg.setAttribute('aria-expanded', String(open)); tg.textContent = t(open ? 'snap_less' : 'snap_more');
          log('history_details', { day: curDay, open });
          return;
        }
        if (e.target.closest('[data-close]')) closeSheet('cb-history', 'button');
      };
      sheet('cb-history', historyHtml(), onClick, () => withDay(dayOf(V.state.scene) || curDay, () => sheet('cb-history', historyHtml(), onClick, null, true)));
      ids.forEach(id => markOpened(id, 'journal'));
    });
  });

  /* ── Board ─────────────────────────────────────────────────────────── */
  const B = { mode: null, sel: null, done: null, drag: null, draft: null, move: null, msg: null };
  const taskOf = (crewId, A = D.assign) => Object.keys(A).find(k => A[k].includes(crewId)) || null;
  const foundWhere = e => (evHeader(e.id) ? evHeader(e.id) : e.phase === 'briefing' ? t('from_briefing') : e.phase !== 'explore' ? t('from_work')
    : UI['found_' + e.place] ? t('found_' + e.place) : t('found_aboard'));
  // Messages are kept as keys so they redraw in the current language.
  const msgText = m => (!m ? '' : m.refusal ? refusal(m.refusal) || (m.refusal === 'DAILY_LIMIT' ? t('daily_limit') : t('cant_go')) : t(m.ui, m.vars));
  const msgBark = m => (m && m.bark && X.refuseBarks && X.refuseBarks[m.bark]
    ? `<span class="cb-msg-bark" style="--c:${crewById[m.bark].color}"><b>${esc(crewName(m.bark))}</b> “${esc(L(['refuseBarks', m.bark], X.refuseBarks[m.bark]))}”</span>` : '');

  /* A refused assignment is explained on the task it was tried on (drag or tap, same path: assign() → refuse()). The
     sentence is built from the rules as they are: who was tried, and the task's own eligibility line (content
     `refusals`). It never says who would be best, only who can. */
  const onCard = m => !!(m && m.refusal && m.task && taskById[m.task]);
  function whyHtml(taskId) {
    const m = B.msg; if (B.mode !== 'plan' || replay() || !onCard(m) || m.task !== taskId) return '';
    const lead = m.refusal === taskId && m.crew ? (m.crew === 'CAPTAIN' ? t('cant_task_you') : t('cant_task', { name: crewName(m.crew) })) : '';
    return `<p class="cb-why" role="status" data-why="${esc(m.refusal)}">${lead ? `<b>${esc(lead)}</b> ` : ''}${esc(msgText(m))}${msgBark(m)}</p>`;
  }
  /* First-use hint above the crew cards (Day 23 board). Shown only to a player who has not done the Day 11 replay in
     this playthrough (they learned the gesture there), until the first successful assignment; never again after that.
     It blocks nothing and asks for no click. */
  const replayDone = () => Object.values(V.content.days || {}).some(d => d.replay && V.state.flags[d.committedFlag]);
  const hintDue = () => B.mode === 'plan' && !replay() && curDay === 'd23' && !replayDone() && !onboarding()['assign_hint'];
  function hintHtml() {
    if (!hintDue()) return '';
    if (!onboarding()['assign_hint:shown']) { onboarding()['assign_hint:shown'] = true; log('assign_hint_shown', { day: curDay }); }
    return `<p class="jb-hint" role="note">${esc(t('assign_hint'))}</p>`;
  }
  // 14:10: what can be done now, in one line.
  const revNow = () => (extraKind() ? t('only_marek') : revText('now'));
  const extraKind = () => !!(D.revision && D.revision.kind === 'EXTRA_WORK');
  /* ── [opening redesign] Guided Replay (a day with `replay: true`, the Prologue) ──────────────────
     Same board, same drag and tap-then-tap. The day lists fixed steps (crew → task); only the current step's crew card
     can be picked up and only its task accepts it, so exactly one action is highlighted at a time: the crew card, then
     (once that card is selected) its task, then RUN TURN. A wrong drop just repeats the instruction (no refusal is
     counted). No confirmation sheet, no Rules or Journal buttons, no decision snapshot. */
  const replay = () => !!(X && X.replay);
  const rpStep = () => (X.replaySteps || []).find(st => !(D.assign[st.task] || []).includes(st.crew)) || null;
  const rpMsg = () => { const st = rpStep(); return st ? (B.sel === st.crew ? t('rp_slot', { task: taskF(st.task, 'title') }) : t('rp_' + st.crew)) : t('rp_run'); };
  const isFixed = crewId => X.tasks.some(x => (x.fixed || []).includes(crewId));
  function rpWrong(crewId, taskId) {
    const st = rpStep(); if (!st) return render();
    D.rpRedirects = (D.rpRedirects || 0) + 1;
    B.msg = crewId && isFixed(crewId) ? { ui: 'rp_fixed', vars: { name: crewName(crewId) } } : { ui: 'rp_wrong', vars: { name: crewName(st.crew), task: taskF(st.task, 'title') } };
    log('replay_redirect', { crew: crewId || null, task: taskId || null, step: st.crew + '>' + st.task });
    render();
  }
  function head() {
    if (B.mode === 'revise') return extraKind() ? [t('when_mid'), revText('extra', 'header'), revText('extra', 'prompt')] : [t('when_mid'), revText('header'), X.revision.sub ? revText('sub') : ''];
    if (B.mode === 'route') return [t('when_route'), routeT('header'), routeT('prompt')];
    const k = { plan: 'plan', report_mid: 'mid', report_end: 'end' }[B.mode];
    return [t('when_' + k), t('h_' + k), t('sub_' + k)];
  }

  function glyph(c) {
    return `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="14" r="8" fill="${c.color}"/><path d="M5,40 Q6,24 20,23 Q34,24 35,40 Z" fill="${c.color}"/></svg>`;
  }
  function chip(crewId, removable, locked) {
    const c = crewById[crewId];
    return `<span class="cb-chip${locked ? ' is-locked' : ''}" style="--c:${c.color}"${locked ? '' : ` data-chip="${crewId}"`}>${glyph(c)}<span>${esc(crewName(crewId))}</span>${removable ? `<button type="button" class="cb-x" data-remove="${crewId}" aria-label="${esc(t('take_off', { name: crewName(crewId) }))}">×</button>` : ''}</span>`;
  }
  // Internal task codes only in test mode (facilitators, logs and tests keep the IDs). [v0.8 E]
  const codeOf = task => (V.settings.testMode ? task.code.replace(/^TASK_D\d+_/, '') : '');

  // A task finished earlier today: read-only, its crew card stays used.
  function doneTaskHtml(task) {
    const when = taskF(task.id, 'when') || t('earlier_today');
    return `<article class="cb-task is-done" data-task-card="${task.id}">
      <div class="cb-task-top"><span class="cb-code">${esc(codeOf(task))}</span><span class="cb-status s-completed">${esc(statusText(D.status[task.id]))}</span></div>
      <h3>${esc(taskF(task.id, 'title'))}</h3>
      <div class="cb-slots"><div class="cb-slot is-filled is-locked" data-task="${task.id}" data-slot="0">${task.pre.crew.map(id => chip(id, false, true)).join('')}<span class="cb-donewhen">${esc(when)}</span></div></div>
    </article>`;
  }

  function taskHtml(task) {
    if (task.pre) return doneTaskHtml(task);
    const m = B.mode, A = m === 'revise' && B.draft ? B.draft : D.assign, list = A[task.id];
    const plan = m === 'plan', revise = m === 'revise';
    const rp = plan && replay(), rst = rp ? rpStep() : null, rpOpen = !!(rst && rst.task === task.id);
    const target = revise && task.id === D.revision.target, source = revise && task.id === D.revision.from;
    const title = taskF(task.id, 'title');
    let slots = '';
    for (let i = 0; i < task.cap; i++) {
      const who = list[i];
      const open = rp ? rpOpen && !who : plan || (target && (!who || who === 'CAPTAIN'));
      const label = who ? t('slot_on', { name: crewName(who), task: title }) : t('slot_assign', { task: title, n: i + 1 });
      const swap = open && !plan && who === 'CAPTAIN';
      const fixedTag = rp && (task.fixed || []).includes(who) ? `<span class="cb-donewhen cb-fixed">${esc(t('rp_fixed_tag'))}</span>` : '';
      const draft = revise && target && B.move && B.move.crew === who;   // placed on the board, not confirmed yet
      // [12-01, Xi Hu] On the 14:00 board the person who may be moved is picked up from the card in the task itself: from
      // the task they are on, and, once placed and not yet confirmed, from where they were put (to bring them back).
      const grab = revise && !!who && (D.revision.movable || []).includes(who) && (B.move ? draft : true);
      const back = revise && !who && source && B.move && i === list.length;   // the place they left: putting them back needs no Undo button
      if (who) slots += `<div class="cb-slot is-filled${open ? ' is-open' : ''}${swap ? ' is-swap' : ''}${fixedTag ? ' is-locked' : ''}${draft ? ' is-draft' : ''}${grab ? ' is-grab' : ''}${grab && B.sel === who ? ' is-sel' : ''}"${draft ? ` data-draft="${esc(t('draft_tag'))}"` : ''}${grab ? ` data-who="${who}" title="${esc(t(draft ? 'grab_back' : 'grab_move', { name: crewName(who) }))}"` : ''} data-task="${task.id}" data-slot="${i}">${chip(who, plan && !rp, rp)}${task.roles[who] ? `<span class="cb-roletag">${esc(roleLabel(task.id, who))}</span>` : ''}${fixedTag}${swap ? `<span class="cb-swap">${esc(t('swap_hint'))}</span>` : ''}${open && !plan ? `<button type="button" class="cb-slot-hit" data-task="${task.id}" data-slot="${i}" aria-label="${esc(swap ? t('swap_aria') : label)}"></button>` : ''}</div>`;
      else if (back) slots += `<button type="button" class="cb-slot is-return" data-task="${task.id}" data-slot="${i}" data-return="${B.move.crew}" aria-label="${esc(t('put_back', { name: crewName(B.move.crew), task: title }))}"><span>${esc(t('empty_if'))}</span></button>`;
      else slots += `<button type="button" class="cb-slot${open ? ' is-open' : ''}${rpOpen ? ' cb-guide' : ''}" data-task="${task.id}" data-slot="${i}" ${open ? '' : 'disabled'} aria-label="${esc(label)}"><span>${esc(plan || open ? t('add') : revise && source && B.move ? t('empty_if') : t('empty'))}</span></button>`;
    }
    const roles = Object.keys(task.roles).map(id => `<li><b>${esc(crewName(id))}</b> ${esc(roleLabel(task.id, id))}</li>`).join('');
    let status = '';
    if (plan) status = `<span class="cb-status ${list.length ? 's-ok' : 's-none'}">${esc(list.length ? t('assigned') : t('unassigned'))}</span>`;
    else {
      let st = D.status[task.id];
      if (revise && source && B.move) st = 'INTERRUPTED';
      status = `<span class="cb-status s-${st.toLowerCase()}">${esc(revise && source && B.move ? t('will_interrupt') : taskStatus(task.id, st))}</span>`;
    }
    const risk = plan ? '' : riskHtml(riskOf(task.id, m === 'report_end' ? 'end' : 'mid'));
    // Who is in the slot: what they bring (slot note) and what they say on being placed (bark). Never how they will do it.
    let voice = '';
    if (plan && list.length) {
      voice = list.map(who => {
        const sn = task.slotNotes && task.slotNotes[who], bk = task.barks && task.barks[who] && D.barks[task.id] === who;
        return `${sn ? `<p class="cb-slotnote">${esc(L(['tasks', task.id, 'slotNotes', who], sn))}</p>` : ''}${bk ? `<p class="cb-bark" style="--c:${crewById[who].color}"><b>${esc(crewName(who))}</b> “${esc(L(['tasks', task.id, 'barks', who], task.barks[who]))}”</p>` : ''}`;
      }).join('');
    }
    let report = '';
    if (!plan) {
      const lines = m === 'report_end' ? '' : (D.lines[task.id] || []).map(k => `<li>${esc(say(k))}</li>`).join('');
      const evs = D.evidence.filter(e => e.origin === task.id).map(e => { const un = !playerOpened(D, e.id); return `<button type="button" class="cb-ev-chip${un ? ' is-new' : ''}" data-ev="${e.id}"${un ? ' data-unread' : ''}>${esc(evTitle(e.id))}${un ? ` <i>${esc(t('new'))}</i>` : ''}</button>`; }).join('');
      const rs = m === 'report_end' ? [].concat(D.results[task.id] || []) : [];
      const res = rs.length ? `<p class="cb-result"><b>${esc(t('confirmed'))}</b> ${rs.map(k => esc(say(k))).join('<br>')}</p>` : '';
      report = `<div class="cb-report">${lines ? `<ul class="cb-lines">${lines}</ul>` : ''}${evs ? `<div class="cb-evs">${evs}</div>` : ''}${res}</div>`;
    }
    const dim = revise && !target && !source ? ' is-dim' : '';
    if (reportLayout()) return reportTaskHtml(task, { slots, status, dim, target, source, list });
    const wide = '';
    const where = task.where ? `<span class="cb-where">${esc(taskF(task.id, 'where'))}</span>` : '';
    const full = taskF(task.id, 'desc'), short = taskF(task.id, 'cardDesc') || full;
    // [V2.3] One short line under the card while planning: nobody yet (with what that means), or room for one more.
    let count = '';
    if (plan && !rp) count = !list.length ? `<p class="cb-none"><b>${esc(t('no_one_yet'))}</b> ${esc(t('if_none', { text: taskF(task.id, 'ifNone') }))}</p>`
      : (task.cap > 1 && list.length < task.cap ? `<p class="cb-meta">${esc(t('room_one'))}</p>` : '');
    const code = codeOf(task);
    return `<article class="cb-task${target ? ' is-target' : ''}${source ? ' is-source' : ''}${dim}${wide}" data-task-card="${task.id}">
      <div class="cb-task-top"><div>${code || where ? `<span class="cb-code">${esc(code)}${where}</span>` : ''}<h3>${esc(title)}</h3></div>${status}</div>
      ${risk}
      <p class="cb-desc"${short !== full ? ` title="${esc(full)}"` : ''}>${esc(short)}</p>
      <div class="cb-slots">${slots}</div>
      ${voice}
      ${count}
      ${whyHtml(task.id)}
      ${report}
    </article>`;
  }

  /* ── 14:00 report and 14:10 board: the work report layout [UX 11-23] ──────────────────────────────
     Unfinished work first, each task under the same four headings (found · done · still open · crew), finished work as
     one line each. Presentation only: every line is one the resolution reported (D.lines) or a shorter form of it
     (content: day.report); status, risk label, crew and cards are read exactly as before. Slots stay on the two tasks a
     reassignment can touch, so dragging and the draft work as they did. */
  const reportLayout = () => (B.mode === 'report_mid' || B.mode === 'revise') && !!X.report && !replay();
  const CARD_ICON = '<svg class="rp-ic" viewBox="0 0 26 20" aria-hidden="true"><path d="M1.5 3.5h17l6 5v10h-23z"/><path d="M18.5 3.5v5h6M5 9h9M5 12.5h14M5 15.5h11"/></svg>';
  function reportParts(task) {
    const R = X.report, out = { found: [], done: [], open: [], none: [] };
    (D.lines[task.id] || []).forEach(k => {
      const sp = R.split && R.split[k] ? R.split[k](D) : null;
      if (sp) return ['found', 'done', 'open'].forEach(f => (sp[f] || []).forEach(x => out[f].push(x)));
      out[['found', 'open', 'none'].find(f => (R[f] || []).includes(k)) || 'done'].push(k);
    });
    return out;
  }
  const evMark = e => { const un = !playerOpened(D, e.id); return { un, attr: `data-ev="${e.id}"${un ? ' data-unread' : ''}`, mark: `<span class="rp-mark ${un ? 'is-new' : 'is-seen'}">${esc(t(un ? 'new' : 'ev_opened'))}</span>` }; };
  const evMini = (e, bare) => { const m = evMark(e); return `<button type="button" class="rp-mini" ${m.attr}>${CARD_ICON}<span>${esc(evTitle(e.id))}</span>${bare ? '' : m.mark}</button>`; };
  function reportTaskHtml(task, o) {
    const P = reportParts(task), rk = riskOf(task.id, 'mid'), openRisk = rk && (rk.tone === 'risk' || rk.tone === 'unknown');
    const evs = D.evidence.filter(e => e.origin === task.id), title = taskF(task.id, 'title');
    const crew = o.list.map(who => `<span class="rp-crew" style="--c:${crewById[who].color}"><b>${esc(crewName(who))}</b>${task.roles[who] ? ' ' + esc(roleLabel(task.id, who)) : ''}</span>`).join('');
    if (D.status[task.id] === 'COMPLETED') {
      const lines = P.found.concat(P.done, P.open), none = P.none;
      return `<article class="cb-task rp-row${o.dim}" data-task-card="${task.id}"><h3>${esc(title)}</h3>${o.status}
        <div class="rp-line"><span class="rp-l ${lines.length ? 'is-done' : 'is-none'}">${(lines.length ? lines : none).map(k => esc(say(k))).join(' ')}</span>${rk && !openRisk ? riskHtml(rk) : ''}${crew}${evs.map(e => evMini(e)).join('')}</div></article>`;
    }
    const sec = (label, cls, keys) => (keys.length ? `<div><dt>${esc(t(label))}</dt><dd class="${cls}">${keys.map(k => `<span class="rp-l">${esc(say(k))}</span>`).join('')}</dd></div>` : '');
    const still = (openRisk || P.open.length) ? `<div><dt>${esc(t('rs_open'))}</dt><dd class="is-open">${openRisk ? `<span class="rp-l is-flag">${esc(say(rk.key))}</span>` : ''}${P.open.map(k => `<span class="rp-l">${esc(say(k))}</span>`).join('')}</dd></div>` : '';
    const withSlots = B.mode === 'revise' && (o.target || o.source);
    const full = taskF(task.id, 'desc'), short = taskF(task.id, 'cardDesc') || full;
    return `<article class="cb-task rp-entry${o.target ? ' is-target' : ''}${o.source ? ' is-source' : ''}${o.dim}${evs.length ? '' : ' no-ev'}" data-task-card="${task.id}">
      <div class="cb-task-top"><div><h3>${esc(title)}</h3></div>${o.status}</div>
      <p class="cb-desc"${short !== full ? ` title="${esc(full)}"` : ''}>${esc(short)}</p>
      ${withSlots ? `<div class="cb-slots">${o.slots}</div>` : ''}
      <dl class="rp-secs">${sec('rs_found', 'is-found', P.found)}${sec('rs_done', 'is-done', P.done)}${P.none.length ? `<div class="is-solo"><dd class="is-none">${P.none.map(k => esc(say(k))).join(' ')}</dd></div>` : ''}${still}${!withSlots && crew ? `<div><dt>${esc(t('rs_crew'))}</dt><dd class="is-crew">${crew}</dd></div>` : ''}</dl>
      ${evs.map(e => { const m = evMark(e), h = (note(e.id) || {}).heading; return `<button type="button" class="rp-ev" ${m.attr}>${CARD_ICON}<span><span class="rp-ev-t">${esc(evTitle(e.id))}</span><span class="rp-ev-s">${esc(t('ev_card'))}${h ? ' · ' + esc(h) : ''}</span></span>${m.mark}</button>`; }).join('')}
    </article>`;
  }
  function tasksHtml(tasks) {
    if (!reportLayout()) return `<section class="cb-tasks" aria-label="${esc(t('tasks'))}">${tasks.map(taskHtml).join('')}</section>`;
    const fin = tasks.filter(x => x.pre || D.status[x.id] === 'COMPLETED'), open = tasks.filter(x => !fin.includes(x));
    const grp = (k, list, cls) => (list.length ? `<h2 class="rp-group">${esc(t(k))} <b>${list.length}</b></h2><div class="${cls}">${list.map(taskHtml).join('')}</div>` : '');
    return `<section class="cb-tasks rp-report" aria-label="${esc(t('tasks'))}">${grp('rg_open', open, 'rp-open')}${grp('rg_done', fin, 'rp-fin')}</section>`;
  }
  // The records the decision can be checked against, beside the decision. Opening one changes nothing on the board.
  function recordsHtml() {
    const evs = D.evidence.filter(e => e.origin === D.revision.target);
    return `<div class="rp-recs"><h3>${esc(t('recs_h'))}</h3><div class="rp-recs-l">${evs.map(e => evMini(e, true)).join('')}<button type="button" class="rp-mini" data-act="journal">${CARD_ICON}<span>${esc(t('tab_records'))}</span></button></div><p>${esc(t('recs_note'))}</p></div>`;
  }

  function crewHtml(c) {
    if (!c.assignable) return '';   // [V2.3] Off Duty crew are a line under the cards, not a card
    const m = B.mode, A = m === 'revise' && B.draft ? B.draft : D.assign, at = taskOf(c.id, A);
    const used = usedToday(c.id);
    const rst = m === 'plan' && replay() ? rpStep() : null;
    const movable = m === 'plan' ? (replay() ? !!(rst && rst.crew === c.id) : (c.assignable && !used)) : (m === 'revise' && (D.revision.movable || []).includes(c.id) && !B.move);
    // Visible states [confirmed 2026-11-16]: Available (planning) · Assigned (after the plan is confirmed) · Routine Duties
    // (Day 23, confirmed plan, no primary task) · Off Duty. A card placed but not yet confirmed keeps "→ task".
    let where, st;
    if (used) { const done = X.tasks.find(x => x.pre && x.pre.crew.includes(c.id)); where = t('done_today', { task: done ? (taskF(done.id, 'short') || taskF(done.id, 'title')) : '' }); st = 'done'; }
    else if (m === 'plan') { where = at ? t('at_task', { task: taskF(at, 'title') }) : t('free'); st = at ? 'plan' : 'avail'; }
    else { where = at ? t('st_assigned', { short: UI['short_' + at] ? shortTask(at) : taskF(at, 'title') }) : t('routine'); st = at ? 'on' : 'routine'; }
    const moving = m === 'revise' && reportLayout() && B.move && B.move.crew === c.id && at;   // on the board, not confirmed
    if (moving) where = t('st_moving', { short: UI['short_' + at] ? shortTask(at) : taskF(at, 'title') });
    const cls = `${moving ? ' is-moving' : ''}${rst && rst.crew === c.id && B.sel !== c.id ? ' cb-guide' : ''}${B.sel === c.id ? ' is-sel' : ''}${movable ? ' is-movable' : ''}${at && !used ? ' is-placed' : ''}${used ? ' is-done' : ''} s-${st}`;
    const tags = String(crewRole(c.id)).split(/\s*·\s*/).filter(Boolean).map(x => `<i>${esc(x)}</i>`).join('');
    return `<button type="button" class="cb-crew${cls}" data-crew="${c.id}" style="--c:${c.color}" ${movable ? '' : 'aria-disabled="true"'} aria-pressed="${B.sel === c.id}">
      <span class="cb-crew-pic" aria-hidden="true">${glyph(c)}</span><span class="cb-crew-body"><b class="cb-crew-n">${esc(crewName(c.id))}</b>${c.id === 'CAPTAIN' ? `<span class="cb-crew-you">${esc(t('you'))}</span>` : ''}<span class="cb-crew-tags">${tags}</span></span><span class="cb-crew-where">${esc(where)}</span></button>`;
  }

  // One card in a list. Days whose cards carry a header (source · how · time) also show the card type.
  function cardItem(e) {
    const kind = e.type === 'MEMORY' ? 'MEMORY' : 'EVIDENCE', typed = !!evHeader(e.id);
    return `<li><button type="button" class="cb-ev${kind === 'MEMORY' ? ' is-memory' : ''}" data-ev="${e.id}">${typed ? `<i class="cb-kind">${esc(t('kind_' + kind))}</i>` : ''}<b>${esc(evTitle(e.id))}</b><span>${esc(foundWhere(e))}</span></button></li>`;
  }
  function evidenceTray() {
    const items = D.evidence.slice().sort((a, b) => a.t - b.t).map(cardItem).join('');
    return `<aside class="cb-tray" aria-label="${esc(t('tray'))}"><h2>${esc(t('tray'))}</h2>
      ${items ? `<ul>${items}</ul>` : `<p class="cb-empty">${esc(t('tray_empty'))}</p>`}</aside>`;
  }

  const planReady = () => (replay() ? !rpStep() : !X.requireAll || openTasks().every(x => D.assign[x.id].length));
  function footHtml() {
    const m = B.mode;
    if (m === 'plan') {
      const avail = assignableNow(), placed = avail.filter(c => taskOf(c.id)).length;
      const none = openTasks().filter(x => !D.assign[x.id].length).length;
      let msg;
      if (replay()) {
        const ready = !rpStep();
        return `<p class="cb-msg cb-rp-msg" aria-live="polite">${B.msg ? esc(msgText(B.msg)) + ' ' : ''}${esc(rpMsg())}</p><button type="button" class="cb-btn primary${ready ? ' cb-guide' : ''}" data-act="run"${ready ? '' : ' disabled'}>${esc(t('run'))}</button>`;
      }
      if (B.msg && !onCard(B.msg)) msg = esc(msgText(B.msg)) + msgBark(B.msg);
      else if (X.ui && X.ui.plan_empty) msg = esc(none ? t('plan_empty') : t('plan_ready'));
      else msg = esc(t('assigned_n', { a: placed, n: avail.length }) + (none ? (none > 1 ? t('none_many', { n: none }) : t('none_one')) : ''));
      return `<p class="cb-msg" aria-live="polite">${msg}</p><button type="button" class="cb-btn primary" data-act="run"${planReady() ? '' : ' disabled'}>${esc(t('run'))}</button>`;
    }
    if (m === 'route') {
      const opt = B.route ? routeOpt(B.route, 'title') : '';
      return `<p class="cb-msg" aria-live="polite">${esc(B.route ? routeT('ready', { route: opt }) : routeT('none'))}</p><button type="button" class="cb-btn primary" data-act="route_commit"${B.route ? '' : ' disabled'}>${esc(routeT('commit'))}</button>`;
    }
    if (m === 'revise') {
      // Decision board: what the player commits to, and what stays unresolved if not. The finding itself is in the dialogue and card. [v0.8 C]
      const extra = extraKind();
      const capt = (D.assign[D.revision.target] || []).includes('CAPTAIN') && D.assign[D.revision.target].length >= taskById[D.revision.target].cap;
      const how = extra ? revText('extra', capt ? 'how_capt' : 'how') : t(capt ? 'how_capt' : 'how_free');
      // [UX 11-23] Both choices side by side, with the same weight, before and after a card is placed. What each one
      // leaves done and undone (content: revision.cons). [12-01] No allowance line: a reassignment answers this
      // event and is not a resource. The earlier texts (consequence.*, keep, extra.consequence, extra.keep)
      // were removed from content [11-23, Xi Hu].
      const moveTxt = revText('cons', extra ? (capt ? 'extra_capt_move' : 'extra_move') : 'move'), keepTxt2 = revText('cons', extra ? 'extra_keep' : 'keep');
      const moveH = extra ? revText('extra', 'confirm') : revText('cons', 'move_h'), keepH = extra ? revText('extra', 'not') : revText('cons', 'keep_h');
      const guide = B.move ? t('rev_back_hint', { name: crewName(B.move.crew), short: shortTask(B.move.from) }) : (B.msg ? msgText(B.msg) : how);
      return `<div class="cb-msgs"><p class="cb-msg rp-how" aria-live="polite">${esc(guide)}</p><div class="rp-cons"><h3>${esc(t('cons_h'))}</h3><div class="rp-cons-2"><div data-con="move"><b>${esc(moveH)}</b><p>${esc(moveTxt)}</p></div><div data-con="keep"><b>${esc(keepH)}</b><p class="cb-msg-keep">${esc(keepTxt2)}</p></div></div></div></div><div class="cb-foot-btns"><button type="button" class="cb-btn ghost" data-act="keep">${esc(extra ? revText('extra', 'not') : t('keep'))}</button><button type="button" class="cb-btn primary" data-act="confirm" ${B.move ? '' : 'disabled'}>${esc(extra ? revText('extra', 'confirm') : t('confirm'))}</button></div>`;
    }
    return `<p class="cb-msg">${m === 'report_end' && D.commitments.length ? esc(t('commitment', { text: D.commitments.map(say).join(' ') })) : ''}</p><button type="button" class="cb-btn primary" data-act="continue">${esc(t('continue'))}</button>`;
  }

  function render() {
    const [when, title, sub] = head();
    const a = document.activeElement, keep = a && board.contains(a) ? focusKey(a) : null;
    board.dataset.mode = B.mode;
    board.dataset.day = curDay;
    board.classList.toggle('is-replay', replay());
    // Active tasks first, then the ones finished earlier today.
    const tasks = openTasks().concat(X.tasks.filter(x => x.pre));
    const paper = B.mode !== 'route';
    board.dataset.paper = paper ? '1' : '';
    placeBook(board);
    if (paper) {
      const m = B.mode, rp = replay(), plan = m === 'plan';
      const n = assignableNow().length, off = rp ? [] : X.crew.filter(c => !c.assignable);
      const csub = plan ? t('crew_sub', { n }) : m === 'revise' ? (rp ? '' : revNow()) : m === 'report_end' ? t('crew_end') : '';
      const unseen = unreadCount();
      board.innerHTML = `<div class="jb">
        <nav class="jb-tabs" aria-label="${esc(t('btn_journal'))}"><button type="button" class="jb-tab is-on" aria-current="page">${esc(curDay === 'd23' ? t('tab_work') : t('h_plan'))}</button>${rp ? '' : `<button type="button" class="jb-tab" data-act="journal">${esc(t('tab_records'))}${unseen ? ` <span class="cb-count">${unseen}</span>` : ''}</button>`}${plan && !rp ? `<button type="button" class="jb-close" data-act="back">${esc(t('close'))} ✕</button>` : ''}</nav>
        <div class="jb-frame"><div class="jb-paper">
          <section class="jb-left">
            ${plan && !rp ? `<div><button type="button" class="cb-back" data-act="back">${esc(t('back_explore'))}</button></div>` : ''}
            <div class="jb-headrow"><div><p class="cb-when">${esc(when)}</p><h1 id="cb-title">${esc(title)}</h1><p class="cb-sub">${esc(sub)}</p></div>${plan && !rp && UI.hand_note && curDay === 'd23' ? `<p class="jb-hand">${esc(t('hand_note'))}</p>` : ''}</div>
            ${tasksHtml(tasks)}
            ${plan ? `<footer class="cb-foot is-left">${footHtml()}</footer>` : ''}
          </section>
          <section class="jb-right">
            <h2 class="jb-h">${esc(t('crew_h'))}</h2>${csub || !rp ? `<p class="jb-sub">${rp ? '' : `<button type="button" class="jb-link" data-act="rules">${esc(t('rules'))}</button>${csub ? ' · ' : ''}`}${esc(csub)}</p>` : ''}
            ${hintHtml()}
            <section class="cb-crewbar" aria-label="${esc(t('crew_cards'))}">${X.crew.map(crewHtml).join('')}</section>
            ${off.map(c => `<p class="jb-off"><b>${esc(crewName(c.id))}</b> · ${esc(t('off_duty'))} · ${esc(t('off_line'))}</p>`).join('')}
            ${rp || (m === 'revise' && reportLayout()) ? '' : `<div class="jb-box"><h3>${esc(t('routine'))}</h3><p>${esc(t(plan ? 'routine_pre' : 'routine_post'))}</p></div>`}
            ${m === 'revise' && reportLayout() ? recordsHtml() : ''}
            ${plan ? '' : `<footer class="cb-foot">${footHtml()}</footer>`}
            <div class="jb-tools">${V.settings.testMode ? `<button type="button" class="cb-btn ghost test" data-act="trace">${esc(t('trace'))}</button>` : ''}</div>
          </section>
        </div></div></div>`;
    } else board.innerHTML = `<div class="cb-inner">
      <header class="cb-head">
        <div>${B.mode === 'plan' && !replay() ? `<button type="button" class="cb-back" data-act="back">${esc(t('back_explore'))}</button>` : ''}<p class="cb-when">${esc(when)}</p><h1 id="cb-title">${esc(title)}</h1><p class="cb-sub">${esc(sub)}</p></div>
        <div class="cb-tools">${replay() ? '' : `<button type="button" class="cb-btn ghost" data-act="rules">${esc(t('rules'))}</button><button type="button" class="cb-btn ghost" data-act="journal">${esc(t('journal'))} <span class="cb-count">${D.evidence.length}</span></button>`}${V.settings.testMode ? `<button type="button" class="cb-btn ghost test" data-act="trace">${esc(t('trace'))}</button>` : ''}</div>
      </header>
      <div class="cb-main">${B.mode === 'route' ? routeHtml() : `<section class="cb-tasks" aria-label="${esc(t('tasks'))}">${tasks.map(taskHtml).join('')}</section>`}${evidenceTray()}</div>
      <div class="cb-dock">
        ${B.mode === 'plan' || B.mode === 'revise' ? `<section class="cb-crewbar" aria-label="${esc(t('crew_cards'))}">${X.crew.map(crewHtml).join('')}</section>` : ''}
        <footer class="cb-foot">${footHtml()}</footer>
      </div></div>`;
    if (B.sel) markTargets(B.sel);
    if (keep) { const n = board.querySelector(keep); if (n) n.focus({ preventScroll: true }); }
  }
  function focusKey(n) {
    if (n.id === 'cb-title') return '#cb-title';
    for (const k of ['crew', 'act', 'ev', 'remove']) if (n.dataset[k]) return `[data-${k}="${n.dataset[k]}"]`;
    if (n.dataset.task) return `.cb-slot[data-task="${n.dataset.task}"][data-slot="${n.dataset.slot}"], .cb-slot-hit[data-task="${n.dataset.task}"][data-slot="${n.dataset.slot}"]`;
    return null;
  }

  // [V2.3] The top bar stays visible and usable: the book starts just under it.
  function placeBook(node) {
    const h = document.getElementById('hud');
    const b = h ? Math.max(0, Math.round(h.getBoundingClientRect().bottom + 6)) : 0;
    document.documentElement.style.setProperty('--hud-b', b + 'px');
    if (h) h.classList.add('jb-over');
    return node;
  }
  window.addEventListener('resize', () => { if (!board.hidden || !el('cb-journal').hidden) placeBook(); });
  function openBoard(mode) {
    return new Promise(res => {
      B.mode = mode; B.sel = null; B.msg = null; B.done = res; B.move = null;
      guided = replay() && (mode === 'plan' || mode === 'report_end');
      if (guided && mode === 'plan' && D.rpOpenedAt == null) { D.rpOpenedAt = now(); began('replay:' + curDay); }
      B.draft = mode === 'revise' ? JSON.parse(JSON.stringify(D.assign)) : null;
      if (mode === 'route') { B.route = null; B.routeSel = []; B.routeAt = now(); began('route:' + curDay); B.routeAtS = snow(); B.preview = null; B.routeFocus = []; B.ptrHome = lastPtr && lastPtr.slice(); B.ptrStill = true; }
      if (mode === 'plan') { if (D.plan.openedAt == null) { D.plan.openedAt = now(); began('plan:' + curDay); } D.plan.visits++; D.plan.visitStart = now(); }
      render(); board.hidden = false; board.scrollTop = 0; B.openedAt = performance.now();
      if (Cards) Cards.seenAll();
      log('chart_open', mode === 'plan' ? { mode, visit: D.plan.visits, day: curDay } : { mode, day: curDay });
      if (mode === 'revise') log('revision_shown', { kind: D.revision.kind || 'INTERRUPT', movable: D.revision.movable, from: D.revision.from, target: D.revision.target, conditions: D.revision.conditions });
      // Focus the heading, not a button: a player still tapping Space or clicking through dialogue
      // must not skip a report or run the turn by accident.
      const h = board.querySelector('#cb-title'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
    });
  }
  function closeBoard(result) { board.hidden = true; const d = B.done; B.done = null; B.mode = null; guided = false; if (d) d(result); }

  /* ── Assignment rules (plan) ───────────────────────────────────────── */
  const ATTEMPT = { JONAS: 'REJECTED_NOT_ASSIGNABLE', DAILY_LIMIT: 'REJECTED_DAILY_LIMIT', TASK_DONE: 'REJECTED_TASK_DONE' };
  function attempt(crewId, taskId, result, extra) {
    const rec = Object.assign({ task: taskId, crew: crewId, result, t: now(), day: curDay }, extra || {});
    D.plan.attempts.push(rec);
    log('assignment_attempt', rec);
  }
  function refuse(code, crewId, taskId) {
    D.plan.invalid += B.mode === 'plan' ? 1 : 0;
    B.msg = { refusal: code, crew: crewId, task: taskId, bark: code === 'DAILY_LIMIT' && X.refuseBarks && X.refuseBarks[crewId] ? crewId : null };
    log('invalid_drop', { crew: crewId, task: taskId, reason: code, mode: B.mode });
    if (B.mode === 'plan') attempt(crewId, taskId, ATTEMPT[code] || (/_CAPTAIN_ALONE$/.test(code) ? 'REJECTED_NEEDS_LEAD' : 'REJECTED_NOT_ELIGIBLE'));
    render();
  }
  // [V2.3] The one eligibility check while planning. assign() acts on it and markTargets() labels the places from it, so a
  // place never lights up for a card the drop would refuse. Returns { code } when refused, else { next, occupant, from }.
  function canPlace(crewId, taskId, slot) {
    const c = crewById[crewId], task = taskById[taskId];
    if (!c || !task) return { code: 'NONE' };
    if (!c.assignable) return { code: 'JONAS' };
    if (usedToday(crewId)) return { code: 'DAILY_LIMIT' };
    if (task.pre) return { code: 'TASK_DONE' };
    if (!task.roles[crewId]) return { code: taskId };
    const next = D.assign[taskId].filter(x => x !== crewId);
    const occupant = D.assign[taskId][slot] && D.assign[taskId][slot] !== crewId ? D.assign[taskId][slot] : null;
    if (occupant) next.splice(next.indexOf(occupant), 1);
    next.splice(Math.min(slot, next.length), 0, crewId);
    if (task.needsOneOf && !next.some(x => task.needsOneOf.includes(x))) return { code: taskId + '_CAPTAIN_ALONE' };
    const from = taskOf(crewId);
    return { code: null, next, occupant, from: from && from !== taskId ? from : null };
  }
  function assign(crewId, taskId, slot, via) {
    const c = crewById[crewId], task = taskById[taskId];
    if (!c || !task) return;
    if (replay()) { const st = rpStep(); if (!st || st.crew !== crewId || st.task !== taskId) return rpWrong(crewId, taskId); slot = D.assign[taskId].length; }
    const chk = canPlace(crewId, taskId, slot);
    if (chk.code) return refuse(chk.code, crewId, taskId);
    const next = chk.next, occupant = chk.occupant;
    const prev = taskOf(crewId);
    if (prev && prev !== taskId) removeFrom(crewId, prev, 'moved');
    D.assign[taskId] = next;
    D.plan.changes++;
    if (!D.plan.order.includes(taskId)) D.plan.order.push(taskId);
    D.plan.lastAssign[taskId] = now();
    if (task.barks && task.barks[crewId]) D.barks[taskId] = crewId;
    B.msg = null; B.sel = null;
    if (hintDue()) { onboarding()['assign_hint'] = 'done'; log('assign_hint_done', { day: curDay, via }); }
    log('assign', { crew: crewId, task: taskId, slot, via, from: prev && prev !== taskId ? prev : null, replaced: occupant });
    attempt(crewId, taskId, 'ACCEPTED', { replaced: occupant, via });
    if (occupant) log('unassign', { crew: occupant, task: taskId, reason: 'replaced' });
    render();
  }
  function removeFrom(crewId, taskId, reason) {
    D.assign[taskId] = D.assign[taskId].filter(x => x !== crewId);
    log('unassign', { crew: crewId, task: taskId, reason });
    const task = taskById[taskId];
    if (task.needsOneOf && D.assign[taskId].length && !D.assign[taskId].some(x => task.needsOneOf.includes(x))) {
      const left = D.assign[taskId].slice(); D.assign[taskId] = [];
      left.forEach(x => log('unassign', { crew: x, task: taskId, reason: 'no_lead' }));
      B.msg = { refusal: 'HOLD2_CAPTAIN_ALONE' };
    }
  }

  /* ── Revision (same grammar, one move: Marek into Hold 2) ──────────── */
  function reviseMove(crewId, taskId, slot, via) {
    const R = D.revision;
    if (!(R.movable || []).includes(crewId)) { B.msg = { ui: 'only_marek' }; log('invalid_drop', { crew: crewId, task: taskId, reason: 'not_movable', mode: 'revise' }); return render(); }
    if (taskId !== R.target) { B.msg = { ui: 'only_hold2' }; log('invalid_drop', { crew: crewId, task: taskId, reason: 'not_target', mode: 'revise' }); return render(); }
    const list = B.draft[taskId], occ = list[slot];
    if (occ && occ !== 'CAPTAIN') { B.msg = { ui: 'sam_stays' }; return render(); }
    const from = taskOf(crewId, B.draft);
    if (from) B.draft[from] = B.draft[from].filter(x => x !== crewId);
    if (occ === 'CAPTAIN') B.draft[taskId] = list.map(x => (x === 'CAPTAIN' ? crewId : x));
    else B.draft[taskId] = list.concat(crewId);
    B.move = { crew: crewId, from, to: taskId, displaced: occ === 'CAPTAIN' ? 'CAPTAIN' : null, via };
    B.sel = null;
    log('revision_move', B.move);
    render();
  }

  // The unconfirmed move is taken back: the card is dragged (or tapped) back to the task it came from. Nothing was committed,
  // so nothing is undone in the rules: the draft simply equals the confirmed plan again.
  function reviseBack(via) {
    if (B.mode !== 'revise' || !B.move) return;
    log('revision_undo', Object.assign({}, B.move, { back_via: via }));
    B.draft = JSON.parse(JSON.stringify(D.assign)); B.move = null; B.sel = null; B.msg = null; render();
  }

  /* ── One-time assignment tutorial (Day 22 board) ───────────────────────
     Shown the first time the player picks up a crew card on a board whose day defines `tutorial` (Day 22 only).
     Onboarding UI state (V.state.onboarding), not a story flag: it changes no rule, assignment or outcome.
     A tap keeps the card selected underneath; a first drag is held as a selection instead of being placed,
     so the explanation comes before anything is assigned. */
  const onboarding = () => (V.state.onboarding = V.state.onboarding || {});
  const tutorialDue = () => B.mode === 'plan' && !!(X && X.tutorial) && !onboarding()[X.tutorial.id];
  function showTutorial(crewId, via) {
    if (!tutorialDue()) return false;
    const T = X.tutorial;
    onboarding()[T.id] = 'shown';
    log('tutorial_shown', { id: T.id, day: curDay, crew: crewId || null, via });
    const html = () => {
      const body = [].concat(L(['tutorial', 'body'], T.body) || []);
      return `<h2 id="cb-tut-title">${esc(L(['tutorial', 'title'], T.title))}</h2>${body.map(p => `<p class="cb-tut-p">${esc(p)}</p>`).join('')}
        <div class="cb-sheet-foot"><button type="button" class="cb-btn primary" data-ok>${esc(L(['tutorial', 'button'], T.button))}</button></div>`;
    };
    const onClick = e => { if (e.target.closest('[data-ok]')) closeSheet('cb-tut'); };
    sheet('cb-tut', html(), onClick, () => sheet('cb-tut', html(), onClick, null, true));
    return true;
  }
  function afterTutorial() {
    log('tutorial_dismissed', { id: X && X.tutorial ? X.tutorial.id : null, day: curDay, selected: B.sel || null });
    if (board.hidden) return;
    const c = B.sel ? board.querySelector(`.cb-crew[data-crew="${B.sel}"]`) : null;
    const f = c || board.querySelector('#cb-title');
    if (f) f.focus({ preventScroll: true });
  }

  /* ── Pointer: drag a card (or a placed chip) onto a slot; tap works too ── */
  // While planning every crew card can be picked up; the rules decide on the drop (a refused card snaps back).
  // [v0.9] Route comparison: pointing at or focusing a route (map line, column or its button) previews it.
  const routeAt = t => { const n = t && t.closest && t.closest('[data-route], [data-col]'); return n ? (n.dataset.route || n.dataset.col) : null; };
  // [v0.9.1] A mouse resting where the player last clicked (e.g. on "go" at 17:45) can sit over a route column when the
  // comparison opens. That is not looking at a route, so pointer previews (and route_focus) start only once the pointer
  // has actually moved after the board opened. Keyboard focus and taps are unaffected.
  let lastPtr = null;
  window.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') lastPtr = [e.clientX, e.clientY]; }, { capture: true, passive: true });
  window.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') lastPtr = [e.clientX, e.clientY]; }, { capture: true, passive: true });
  const ptrResting = e => B.ptrStill && (!B.ptrHome || (Math.abs(e.clientX - B.ptrHome[0]) < 3 && Math.abs(e.clientY - B.ptrHome[1]) < 3));
  board.addEventListener('pointermove', e => {
    if (B.mode !== 'route' || e.pointerType === 'touch' || !B.ptrStill) return;
    if (!B.ptrHome) { B.ptrHome = [e.clientX, e.clientY]; return; }
    if (ptrResting(e)) return;
    B.ptrStill = false;
    const id = routeAt(e.target); if (id) setRoutePreview(id, 'pointer');
  });
  board.addEventListener('pointerover', e => { if (B.mode === 'route' && e.pointerType !== 'touch' && !ptrResting(e)) { const id = routeAt(e.target); if (id) setRoutePreview(id, 'pointer'); } });
  board.addEventListener('pointerout', e => { if (B.mode === 'route' && e.pointerType !== 'touch' && routeAt(e.target) && !routeAt(e.relatedTarget)) setRoutePreview(null); });
  board.addEventListener('focusin', e => { if (B.mode === 'route' && e.target.matches && e.target.matches(':focus-visible')) setRoutePreview(routeAt(e.target), 'keyboard'); });
  // [v0.9] Hold 2 schematic: parts drawn in the figure are focusable; Enter / Space examines them. Registered on window in
  // the capture phase because the sheet key guard (document, capture) stops Space / Enter from reaching the sheet.
  window.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const p = e.target && e.target.closest && e.target.closest('#cb-h2 g[data-h2part]');
    if (!p || el('cb-h2').hidden) return;
    e.preventDefault(); e.stopPropagation(); h2Part(p.dataset.h2part, 'key');
  }, true);
  board.addEventListener('pointerdown', e => {
    if (!['plan', 'revise'].includes(B.mode) || e.target.closest('.cb-x')) return;
    const src = B.mode === 'plan' && !replay() ? e.target.closest('.cb-crew, .cb-chip[data-chip]') : (e.target.closest('.cb-crew.is-movable') || (B.mode === 'revise' && !e.target.closest('.cb-slot-hit') ? e.target.closest('.cb-slot.is-grab') : null));
    if (!src) return;
    const crewId = src.dataset.crew || src.dataset.chip || src.dataset.who;
    B.drag = { crewId, x: e.clientX, y: e.clientY, active: false, src, id: e.pointerId };
  });
  window.addEventListener('pointermove', e => {
    const d = B.drag; if (!d || d.id !== e.pointerId) return;
    if (!d.active && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) {
      d.active = true;
      const c = crewById[d.crewId];
      d.ghost = document.createElement('div'); d.ghost.className = 'cb-ghost'; d.ghost.style.setProperty('--c', c.color);
      d.ghost.innerHTML = `${glyph(c)}<b>${esc(crewName(d.crewId))}</b>`; document.body.appendChild(d.ghost);
      markTargets(d.crewId);
    }
    if (d.active) {
      d.ghost.style.transform = `translate(${e.clientX - 40}px, ${e.clientY - 22}px)`;
      const over = document.elementFromPoint(e.clientX, e.clientY);
      board.querySelectorAll('.cb-slot.is-over').forEach(s => s.classList.remove('is-over'));
      const slot = over && over.closest('.cb-slot'); if (slot) slot.classList.add('is-over');
    }
  });
  window.addEventListener('pointerup', e => {
    const d = B.drag; if (!d || d.id !== e.pointerId) return;
    B.drag = null;
    if (!d.active) return; // a tap; handled by click
    d.ghost.remove(); clearTargets();
    B.suppress = true; setTimeout(() => { B.suppress = false; }, 0);
    const over = document.elementFromPoint(e.clientX, e.clientY);
    // [12-01] the unconfirmed card dragged back: onto the task it came from (anywhere on that card) or onto the crew list
    if (B.mode === 'revise' && B.move && B.move.crew === d.crewId) {
      const home = over && over.closest(`[data-task-card="${B.move.from}"], .cb-crewbar, .cb-crewlist, .cb-side`);
      if (home) return reviseBack('drag');
      if (!(over && over.closest(`[data-task-card="${B.move.to}"]`))) { B.msg = null; }
      return render();
    }
    const slot = over && over.closest('.cb-slot, .cb-slot-hit');
    if (slot && slot.dataset.task) {
      // First pick-up on a board with a tutorial: hold the card as a selection (nothing is placed yet) and explain first.
      // A card the rules refuse anyway (Jonas, someone already used today) keeps its refusal message under the sheet.
      if (tutorialDue()) {
        const c = crewById[d.crewId];
        if (c && c.assignable && !usedToday(d.crewId)) { B.sel = d.crewId; B.msg = null; render(); }
        else drop(d.crewId, slot.dataset.task, +slot.dataset.slot, 'drag');
        showTutorial(d.crewId, 'drag'); return;
      }
      return drop(d.crewId, slot.dataset.task, +slot.dataset.slot, 'drag');
    }
    if (B.mode === 'plan' && !replay() && over && over.closest('.cb-crewbar')) { const k = taskOf(d.crewId); if (k && !taskById[k].pre) { removeFrom(d.crewId, k, 'dragged_off'); D.plan.changes++; render(); } }
  });
  function drop(crewId, taskId, slot, via) { if (B.mode === 'plan') assign(crewId, taskId, slot, via); else if (B.mode === 'revise') reviseMove(crewId, taskId, slot, via); }
  function markTargets(crewId) {
    const c = crewById[crewId];
    board.querySelectorAll('.cb-slot').forEach(s => {
      const task = taskById[s.dataset.task]; if (!task) return;
      let ok, tag = '';
      if (B.mode === 'plan' && replay()) ok = !task.pre && !!task.roles[crewId] && c && c.assignable && !usedToday(crewId) && !s.classList.contains('is-filled');
      else if (B.mode === 'plan') {
        const chk = canPlace(crewId, task.id, +s.dataset.slot);
        ok = !chk.code;
        if (D.assign[task.id][+s.dataset.slot] === crewId) { ok = false; tag = ''; }
        else if (ok) tag = chk.occupant ? t('tag_replaces', { occupant: crewName(chk.occupant) }) : chk.from ? t('tag_moves', { short: UI['short_' + chk.from] ? shortTask(chk.from) : taskF(chk.from, 'title') }) : t('tag_role', { name: crewName(crewId), role: roleLabel(task.id, crewId) });
        else if (/_CAPTAIN_ALONE$/.test(chk.code)) tag = t('tag_lead');
        else if (chk.code === task.id) tag = t('tag_cant');
      } else ok = B.move ? s.classList.contains('is-return') : (s.dataset.task === D.revision.target && s.classList.contains('is-open'));
      s.classList.add(ok ? 'can-drop' : 'no-drop');
      if (tag) s.dataset.tag = tag; else delete s.dataset.tag;
      if (ok && !s.classList.contains('is-filled')) { const sp = s.querySelector('span'); if (sp && B.mode === 'plan' && !replay()) sp.textContent = t('drop_here', { name: crewName(crewId) }); }
    });
  }
  function clearTargets() { board.querySelectorAll('.cb-slot').forEach(s => { s.classList.remove('can-drop', 'no-drop', 'is-over'); delete s.dataset.tag; if (!s.classList.contains('is-filled') && B.mode === 'plan' && !replay()) { const sp = s.querySelector('span'); if (sp) sp.textContent = t('add'); } }); }

  board.addEventListener('click', e => {
    if (B.suppress) return;
    const act = e.target.closest('[data-act]');
    if (act) { if (performance.now() - B.openedAt < 450) return; return onAct(act.dataset.act); }
    const hc = e.target.closest('[data-h2card]');
    if (hc) return openH2(hc.dataset.h2card, 'route');
    const rt = e.target.closest('[data-route]');
    if (rt && B.mode === 'route') { if (performance.now() - B.openedAt < 450) return; return selectRoute(rt.dataset.route); }
    const rc = e.target.closest('[data-col]');
    if (rc && B.mode === 'route' && !e.target.closest('button')) { if (performance.now() - B.openedAt < 450) return; return selectRoute(rc.dataset.col); }
    const ev = e.target.closest('[data-ev]');
    if (ev) { docFromNext = ev; return openDoc(ev.dataset.ev, 'chart'); }
    const rm = e.target.closest('[data-remove]');
    if (rm && B.mode === 'plan') { const crew = rm.dataset.remove, k = taskOf(crew); if (k) { removeFrom(crew, k, 'removed'); D.plan.changes++; B.sel = null; render(); } return; }
    const card = e.target.closest('.cb-crew');
    if (card) {
      if (!card.classList.contains('is-movable')) {
        if (B.mode === 'plan' && replay()) return rpWrong(card.dataset.crew, null);
        const c = crewById[card.dataset.crew];
        if (B.mode === 'plan' && c && !c.assignable) refuse('JONAS', c.id, null);
        else if (B.mode === 'plan' && c && usedToday(c.id)) refuse('DAILY_LIMIT', c.id, null);
        else if (B.mode === 'revise') { B.msg = { ui: 'only_marek' }; render(); }
        showTutorial(card.dataset.crew, 'tap');
        return;
      }
      B.sel = B.sel === card.dataset.crew ? null : card.dataset.crew; B.msg = null;
      if (B.sel) log('crew_selected', { crew: B.sel, mode: B.mode });
      render();
      showTutorial(card.dataset.crew, 'tap');
      return;
    }
    // [12-01] 14:00 board without dragging: the place the card left puts it back; the card in its task selects it (then tap Hold 2)
    const ret = B.mode === 'revise' ? e.target.closest('.cb-slot.is-return') : null;
    if (ret) return reviseBack('tap');
    const grabEl = B.mode === 'revise' && !e.target.closest('.cb-slot-hit') ? e.target.closest('.cb-slot.is-grab') : null;
    if (grabEl && !B.move) { B.sel = B.sel === grabEl.dataset.who ? null : grabEl.dataset.who; B.msg = null; if (B.sel) log('crew_selected', { crew: B.sel, mode: B.mode, from: 'task' }); return render(); }
    if (grabEl && B.move) return;
    const slot = e.target.closest('.cb-slot, .cb-slot-hit');
    const chipEl = e.target.closest('.cb-chip[data-chip]');
    if (slot && B.sel && !(chipEl && chipEl.dataset.chip === B.sel)) return drop(B.sel, slot.dataset.task, +slot.dataset.slot, 'tap');
    if (chipEl && B.mode === 'plan') { B.sel = B.sel === chipEl.dataset.chip ? null : chipEl.dataset.chip; B.msg = null; render(); showTutorial(chipEl.dataset.chip, 'tap'); return; }
    if (slot && !B.sel && B.mode === 'plan' && replay()) return rpWrong(null, slot.dataset.task);
    if (slot && !B.sel && B.mode === 'plan' && !slot.classList.contains('is-locked')) { B.msg = { ui: 'pick_first' }; render(); }
  });

  function onAct(a) {
    if (a === 'rules') return openRules();
    if (a === 'journal') return openJournal('chart');
    if (a === 'trace') return openTrace();
    if (a === 'run') return planReady() ? (replay() ? commit() : confirmRun()) : null;
    if (a === 'back') return leavePlan();
    if (a === 'continue') { log('chart_continue', { mode: B.mode }); return closeBoard(); }
    if (a === 'undo') return reviseBack('button');   // (no button draws this any more; kept for an older test hook)
    if (a === 'keep') return decideRevision(false);
    if (a === 'confirm') return decideRevision(true);
    if (a === 'route_commit') return B.route ? confirmRoute() : null;
  }

  /* Rules: three steps (how to assign, what to choose, how to start) and, behind a control, four more lines. No
     eligibility table: each task card says who can do it. Presentation only; the rules themselves are in content. */
  const RG_ICON = [
    '<rect class="d" x="25" y="13" width="15" height="19" rx="2"/><rect class="f" x="4" y="10" width="15" height="19" rx="2"/><rect x="4" y="10" width="15" height="19" rx="2"/><circle cx="11.5" cy="16.5" r="2.6"/><path d="M7.5 24.5c.6-3 7.4-3 8 0"/><path class="r" d="M21 35h9M27 32l3 3-3 3"/>',
    '<rect class="f" x="7" y="8" width="30" height="8" rx="1.5"/><rect x="7" y="8" width="30" height="8" rx="1.5"/><rect x="7" y="19" width="30" height="8" rx="1.5"/><rect class="d" x="7" y="30" width="30" height="8" rx="1.5"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="23" r="1.6"/>',
    '<path class="f" d="M12 28c0-9 3-15 10-15s10 6 10 15z"/><path d="M12 28c0-9 3-15 10-15s10 6 10 15zM9 28h26M22 13V8M19 8h6"/><circle cx="22" cy="33" r="2.2"/><path class="r" d="M6 16l-2-2M38 16l2-2M5 22H2M39 22h3"/>'
  ];
  let rulesMore = false;
  function openRules(silent) {
    if (!silent) {
      if (!D.committed && D.rulesT == null) D.rulesT = now();
      rulesMore = false;
      log('rules_open', { mode: B.mode, day: curDay });
    }
    const step = i => `<li><svg class="rg-ic" viewBox="0 0 44 44" aria-hidden="true">${RG_ICON[i - 1]}</svg><div><b>${esc(t('rg_s' + i + '_h'))}</b><span>${esc(t('rg_s' + i))}</span></div></li>`;
    sheet('cb-rules', `<h2 id="cb-rules-title" class="rg-title">${esc(t('rules_title'))}</h2><ol class="rg-steps">${step(1)}${step(2)}${step(3)}</ol>
      <button type="button" class="rg-more" data-rg-more aria-expanded="${rulesMore}" aria-controls="rg-list">${esc(t('rg_more'))}</button>
      <ul class="rg-list" id="rg-list"${rulesMore ? '' : ' hidden'}>${[1, 2, 3, 4].map(i => `<li>${esc(t('rg_m' + i))}</li>`).join('')}</ul>
      <div class="cb-sheet-foot"><button type="button" class="cb-btn ghost" data-close>${esc(t('close'))}</button></div>`,
    e => {
      const tg = e.target.closest('[data-rg-more]');
      if (tg) { rulesMore = !rulesMore; el('rg-list').hidden = !rulesMore; tg.setAttribute('aria-expanded', String(rulesMore)); log('rules_more', { open: rulesMore, day: curDay }); return; }
      if (e.target.closest('[data-close]')) closeSheet('cb-rules');
    }, () => openRules(true), silent);
    if (!silent) { const c = el('cb-rules').querySelector('[data-close]'); if (c) c.focus({ preventScroll: true }); }
  }

  // Leave the board to keep exploring. Draft assignments stay on the board for the next visit.
  function leavePlan() {
    const ms = now() - (D.plan.visitStart || now());
    D.plan.chartMs += ms;
    log('chart_leave', { visit: D.plan.visits, visit_ms: ms, crew_placed: assignableNow().filter(c => taskOf(c.id)).length,
      tasks_staffed: openTasks().filter(x => D.assign[x.id].length).map(x => x.id), day: curDay });
    closeBoard('back');
  }

  /* ── 18:00 route commitment (Day 23): two trade-offs, one irreversible choice ── */
  // Built from the day's `route` block. The "what you know" panel only uses reported results (X.routeContext).
  const routeT = (k, v) => fill(L(['route', k], (X.route || {})[k]) || '', v);
  window.VoyageChartText = { say: k => (X23 ? withDay('d23', () => say(k)) : k), routeOpt: (id, f) => (X23 ? withDay('d23', () => routeOpt(id, f)) : null) };
  const routeOpt = (id, f) => { const o = ((X.route || {}).options || []).find(x => x.id === id) || {}; return L(['route', 'options', id, f], o[f]); };
  const routeOther = id => (((X.route || {}).options || []).find(x => x.id !== id) || {}).id;
  // v0.8 D: a schematic of the fork (two layouts: wide and tall), each route's arrival in words only, and what today's
  // work means for that route. No distances, bearings, hours or invented coastline: those are not in the specification.
  const ROUTE_SHARED = ['ctx_weather', 'ctx_radio'];   // cargo and engine now sit on the route they matter to
  const routeShared = () => (typeof X.routeContext === 'function' ? X.routeContext(D) : []).filter(([l]) => ROUTE_SHARED.includes(l));
  const routeImps = () => (typeof X.routeImplications === 'function' ? X.routeImplications(D) : []);
  const svgT = (x, y, txt, cls, anchor) => `<text x="${x}" y="${y}" class="${cls}"${anchor ? ` text-anchor="${anchor}"` : ''}>${esc(txt)}</text>`;
  const splitDot = k => say(k).split(/\s*·\s*/);
  // Long names break at the space nearest the middle ("Northlight" / "Research Station")
  const twoLines = str => {
    if (str.length <= 16) return [str];
    const sp = [...str].map((ch, i) => (ch === ' ' ? i : -1)).filter(i => i > 0);
    if (!sp.length) return [str];
    const i = sp.reduce((a, b) => (Math.abs(b - str.length / 2) < Math.abs(a - str.length / 2) ? b : a));
    return [str.slice(0, i), str.slice(i + 1)];
  };
  function routeMap() {
    const sel = B.route || '', O = 'OUTER_PELAGIC', I = 'SHERRARD_SOUND';
    const nO = routeOpt(O, 'title'), nI = routeOpt(I, 'title');
    const g = (id, d) => `<g class="rt-path${sel === id ? ' is-sel' : ''}${sel && sel !== id ? ' is-other' : ''} rt-${id === O ? 'outer' : 'inner'}" data-route="${id}"><path class="rt-hit" d="${d}"/><path class="rt-line" d="${d}"/></g>`;
    const dest = twoLines(say('chart_dest'));
    // Wide: left → right. Labels above and below the two curves; node labels beside the nodes.
    const wide = `<svg class="rt-map rt-map--wide" viewBox="0 0 640 236" aria-hidden="true" focusable="false">
      ${g(O, 'M130,118 C190,22 410,22 470,118')}${g(I, 'M130,118 C190,214 410,214 470,118')}
      <circle class="rt-node" cx="130" cy="118" r="6"/><rect class="rt-node rt-dest" x="464" y="112" width="12" height="12"/>
      ${svgT(114, 114, say('chart_here'), 'rt-t rt-b', 'end')}${svgT(114, 131, say('chart_now'), 'rt-t rt-s', 'end')}
      ${dest.map((l, i) => svgT(486, 104 + i * 16, l, 'rt-t rt-b')).join('')}${svgT(486, 104 + dest.length * 16 + 2, say('chart_due'), 'rt-t rt-s')}
      ${svgT(300, 18, nO, 'rt-t rt-b rt-on-outer', 'middle')}${svgT(300, 36, say('chart_outer'), 'rt-t rt-s', 'middle')}
      ${svgT(300, 214, nI, 'rt-t rt-b rt-on-inner', 'middle')}${svgT(300, 231, say('chart_inner'), 'rt-t rt-s', 'middle')}
    </svg>`;
    // Tall (phones): top → bottom, route labels inside the space between the two curves.
    const so = splitDot('chart_outer'), si = splitDot('chart_inner');
    const tall = `<svg class="rt-map rt-map--tall" viewBox="0 0 320 344" aria-hidden="true" focusable="false">
      ${g(O, 'M160,58 C30,110 30,230 160,282')}${g(I, 'M160,58 C290,110 290,230 160,282')}
      <circle class="rt-node" cx="160" cy="58" r="6"/><rect class="rt-node rt-dest" x="154" y="276" width="12" height="12"/>
      ${svgT(160, 24, say('chart_here'), 'rt-t rt-b', 'middle')}${svgT(160, 41, say('chart_now'), 'rt-t rt-s', 'middle')}
      ${svgT(160, 310, say('chart_dest'), 'rt-t rt-b', 'middle')}${svgT(160, 327, say('chart_due'), 'rt-t rt-s', 'middle')}
      <line class="rt-key rt-key--outer" x1="96" y1="112" x2="112" y2="112"/>${svgT(118, 116, nO, 'rt-t rt-b rt-on-outer', 'start')}${so.map((l, i) => svgT(96, 133 + i * 15, l, 'rt-t rt-s', 'start')).join('')}
      <line class="rt-key rt-key--inner" x1="204" y1="192" x2="220" y2="192"/>${svgT(198, 196, nI, 'rt-t rt-b rt-on-inner', 'end')}${si.map((l, i) => svgT(220, 212 + i * 14, l, 'rt-t rt-s', 'end')).join('')}
    </svg>`;
    const alt = `${say('chart_here')} (${say('chart_now')}) → ${say('chart_dest')} (${say('chart_due')}). ${nO}: ${say('chart_outer')}. ${nI}: ${say('chart_inner')}.`;
    return `<figure class="cb-task is-wide cb-route-map" role="img" aria-label="${esc(alt)}">${wide}${tall}<figcaption>${esc(say('chart_note'))}</figcaption></figure>`;
  }
  // [v0.9] One comparison grid instead of two separate cards: the same rows for both routes, so the contrast reads at a
  // glance and nothing has to be remembered from one card to the other. Pointing at, focusing or tapping a route only
  // emphasises it (its line on the map and its column); choosing is still not committing, and only the confirmation
  // writes the route. Every cell is an existing, reported text: possibilities are labelled as such, unknowns stay unknown.
  const h2Card = () => (S.d23 ? S.d23.evidence.map(e => e.id).filter(id => H2CARDS[id]).pop() : null) || null;
  function routeHtml() {
    const imps = routeImps(), opts = (X.route || {}).options || [], focus = B.preview || B.route || '';
    const col = (id, inner, extra) => `<div class="rt-cell${extra ? ' ' + extra : ''}" data-col="${id}">${inner}</div>`;
    const lab = (k, tag) => `<div class="rt-lab">${esc(say(k))}${tag ? ` <span class="rt-tag rt-tag--${tag}">${esc(say('tag_' + tag))}</span>` : ''}</div>`;
    const head = opts.map(o => {
      const sel = B.route === o.id;
      return col(o.id, `<div class="cb-task-top"><span class="cb-code">${esc(routeOpt(o.id, 'sub'))}</span>${sel ? `<span class="cb-status s-sel">${esc(routeT('selected'))}</span>` : ''}</div>
        <h3>${esc(routeOpt(o.id, 'title'))}</h3>
        <button type="button" class="cb-btn${sel ? ' primary' : ' ghost'}" data-route="${o.id}" aria-pressed="${sel}">${esc(sel ? routeT('selected') : routeT('select'))}</button>`, 'rt-head cb-route' + (sel ? ' is-target' : ''));
    }).join('');
    const possible = opts.map(o => col(o.id, `<ul class="cb-lines">${(routeOpt(o.id, 'points') || []).map(p => `<li>${esc(p)}</li>`).join('')}</ul>`)).join('');
    const arrival = opts.map(o => col(o.id, esc(say('time_' + o.id)))).join('');
    const h2 = h2Card();
    const today = opts.map(o => { const imp = imps.find(x => x.route === o.id);
      return col(o.id, imp ? `<div class="cb-risk r-${imp.tone}"><i aria-hidden="true"></i>${esc(say(imp.key))}</div>${o.id === 'OUTER_PELAGIC' && h2 ? `<button type="button" class="cb-link" data-h2card="${h2}">${esc(say('cmp_h2'))}</button>` : ''}` : '—', 'rt-imp'); }).join('');
    const shared = routeShared().map(([l, v]) => `${lab(l)}<div class="rt-cell rt-both">${esc(say(v))}</div>`).join('');
    return `<section class="cb-tasks cb-routes" aria-label="${esc(routeT('header'))}" data-focus="${focus}">${routeMap()}
      <article class="cb-task is-wide rt-cmp-wrap"><h3 class="rt-cmp-h">${esc(say('cmp_h'))}</h3><p class="cb-help">${esc(say('cmp_help'))}</p>
        <div class="rt-cmp" data-focus="${focus}" role="group" aria-label="${esc(say('cmp_h'))}">
          <div class="rt-lab rt-lab--head" aria-hidden="true"></div>${head}
          ${lab('cmp_possible', 'possible')}${possible}
          ${lab('time_h')}${arrival}
          ${lab('imp_h', 'known')}${today}
          ${shared ? `<div class="rt-group">${esc(say('cmp_both'))} · ${esc(routeT('context_h'))}</div>${shared}` : ''}
          ${lab('cmp_unknown', 'unknown')}<div class="rt-cell rt-both">${esc(say('time_note'))}</div>
        </div></article></section>`;
  }
  // Pointing at or focusing a route previews it; the preview is logged once it has lasted a moment (route_focus).
  function setRoutePreview(id, via) {
    if (B.mode !== 'route' || B.preview === id) return;
    B.preview = id || null;
    const f = B.preview || B.route || '';
    board.querySelectorAll('.cb-routes, .rt-cmp').forEach(n => { n.dataset.focus = f; });
    clearTimeout(B.previewT);
    if (id) B.previewT = setTimeout(() => { if (B.preview === id) { B.routeFocus.push({ route: id, via, t: now() }); log('route_focus', { route: id, via, n: B.routeFocus.length, selected: B.route || null }); } }, 350);
  }
  function selectRoute(id) {
    if (B.route === id) return;
    B.route = id; B.routeSel.push({ route: id, t: now() });
    log('route_selected', { route: id, n: B.routeSel.length });
    render();
  }
  function confirmRoute(silent) {
    const id = B.route, name = routeOpt(id, 'title'), other = routeOpt(routeOther(id), 'title');
    if (!silent) log('route_confirm_shown', { route: id });
    sheet('cb-confirm', `<h2 id="cb-confirm-title">${esc(routeT('confirm_title', { route: name }))}</h2>
      <p class="cb-help">${esc(routeT('confirm_help', { other }))}</p>
      <div class="cb-sheet-foot"><button type="button" class="cb-btn ghost" data-back>${esc(t('back_chart'))}</button><button type="button" class="cb-btn primary" data-go>${esc(routeT('confirm_go'))}</button></div>`, e => {
      if (e.target.closest('[data-back]')) { log('route_confirm_cancel', { route: id }); closeSheet('cb-confirm'); }
      if (e.target.closest('[data-go]')) { closeSheet('cb-confirm'); commitRoute(); }
    }, () => confirmRoute(true), silent);
  }
  // Decision-time snapshot [SPEC §11, §12.2]: what the Captain knew and had looked at, kept apart from the hidden world.
  function commitRoute() {
    const txn = TXN.route(curDay), g = gate(txn); if (g) return g;
    if (B.mode !== 'route' || !((X.route || {}).options || []).some(o => o.id === B.route)) return txnRefused(txn, 'NO_OPEN_DECISION');
    const id = B.route, ctx = typeof X.routeContext === 'function' ? X.routeContext(D) : [];
    const M = window.VoyageMorale;
    const snapshot = {
      route_id: id, day: curDay, ship_time: V.shipTime(), decide_ms: now() - (B.routeAt || now()), selections: B.routeSel.map(x => x.route),
      focus_sequence: (B.routeFocus || []).map(x => x.route),   // [v0.9] routes looked at (pointer / keyboard); not a choice
      context_shown: routeShared().map(([l, v]) => ({ label: l, value: v })),
      route_cards_shown: ((X.route || {}).options || []).map(o => ({ route: o.id, timing: 'time_' + o.id, implication: (routeImps().find(x => x.route === o.id) || {}).key || null, tone: (routeImps().find(x => x.route === o.id) || {}).tone || null })),
      context_all: ctx.map(([l, v]) => ({ label: l, value: v })),
      crew_morale: M ? M.snapshot() : null,
      known: { cargo: D.cargo, knowledge: Object.assign({}, D.knowledge), status: Object.assign({}, D.status), commitments: D.commitments.slice(),
        revision: D.revisionDecision, assignments_0900: (D.plan.snapshot || {}).assignments || null, assignments_final: JSON.parse(JSON.stringify(D.assign)) },
      evidence: D.evidence.map(e => ({ id: e.id, origin: e.origin, opened: !!D.opened[e.id] })),
      cards: Cards ? Cards.snapshot() : null,
      hidden_world_for_analysis: Object.assign({}, D.hidden),
      // [telemetry v2] added fields
      evidence_opened_by_player: openedByPlayer(D), my_read: readCopy(),
      confirm_cancelled: V.log.events.filter(x => x.type === 'route_confirm_cancel' && x.t >= (B.routeAtS || 0)).length,
      journal_opens_during_route: V.log.events.filter(x => x.type === 'journal_open' && x.t >= (B.routeAtS || 0)).length,
      schematic_opens_during_route: V.log.events.filter(x => x.type === 'schematic_open' && x.t >= (B.routeAtS || 0)).length
    };
    D.route = { id, decide_ms: snapshot.decide_ms, selections: snapshot.selections, t: now(), read: readCopy() };
    record(TXN.route(curDay));
    D.recap = typeof X.recap === 'function' ? X.recap(D) : null;
    V.persistent.route_id = id;
    Object.assign(V.state.flags, { route_outer: id === 'OUTER_PELAGIC', route_inner: id === 'SHERRARD_SOUND' });
    log('route_commit', Object.assign({}, snapshot, { txn }, timed('route:' + curDay, B.routeAt, D.route.t)));   // [U2] on the event copy; decide_ms is unchanged
    closeBoard('route');
    return { ok: true, reason: null, txn };
  }

  /* ── RUN TURN: confirm, then commit ────────────────────────────────── */
  const idleCrew = () => assignableNow().filter(c => !taskOf(c.id)).map(c => c.id);
  function confirmRun(silent) {
    const rows = openTasks().map(task => `<li><b>${esc(taskF(task.id, 'title'))}</b><span>${D.assign[task.id].length ? esc(nameList(D.assign[task.id])) : esc(t('nobody_then', { text: taskF(task.id, 'ifNone') }))}</span></li>`).join('');
    const idle = idleCrew();
    if (!silent) log('run_turn_confirm_shown', { assignments: D.assign, idle, day: curDay });
    sheet('cb-confirm', `<h2 id="cb-confirm-title">${esc(t('confirm_title'))}</h2><ul class="cb-confirm-list">${rows}</ul>
      ${idle.length ? `<p class="cb-help">${esc(t('routine_only', { names: idle.map(crewName).join(t('sep')) }))}</p>` : ''}
      <p class="cb-help">${esc(t('confirm_help'))}</p>
      <div class="cb-sheet-foot"><button type="button" class="cb-btn ghost" data-back>${esc(t('back_chart'))}</button><button type="button" class="cb-btn primary" data-go>${esc(t('run'))}</button></div>`, e => {
      if (e.target.closest('[data-back]')) { log('run_turn_cancel', {}); closeSheet('cb-confirm'); }
      if (e.target.closest('[data-go]')) { closeSheet('cb-confirm'); commit(); }
    }, () => confirmRun(true), silent);
  }

  /* What the player looked into, per known concern. `cutoff` limits it to things done before a moment. */
  const itemId = it => it.doc || it.talk || 'rules';
  const allItems = () => [].concat(...(X.concerns || []).map(c => c.items));
  function itemSeen(it, cutoff) {
    const ok = x => cutoff == null || x <= cutoff;
    if (it.doc) { const o = (D.opened[it.doc] || []).filter(x => ok(x.t) && x.phase !== 'turn'); return { seen: o.length > 0, at_chart: o.some(x => x.plan) }; }
    if (it.talk) return { seen: D.talk.some(x => x.key === it.talk && ok(x.t)), at_chart: false };
    if (it.rules) return { seen: D.rulesT != null && ok(D.rulesT), at_chart: false };
    return { seen: false, at_chart: false };
  }
  function concernFacts(cutoff) {
    return Object.fromEntries((X.concerns || []).map(c => [c.id, Object.fromEntries(c.items.map(it => [itemId(it), itemSeen(it, cutoff)]))]));
  }
  function exploreFacts() {
    const cutoff = D.plan.committedAt;
    const discoverable = Object.keys(X.evidence).filter(k => X.evidence[k].origin === 'exploration');
    const available = D.evidence.filter(e => e.phase === 'explore').map(e => e.id);
    const viewed = Object.keys(D.opened).filter(id => D.opened[id].some(o => o.phase === 'explore'));
    const talk = uniq(D.talk.map(x => x.key));
    const before = {};
    openTasks().forEach(task => {
      const at = D.plan.lastAssign[task.id];
      if (D.assign[task.id].length && at != null) before[task.id] = allItems().filter(it => itemSeen(it, at).seen).map(itemId);
    });
    const briefOpen = (D.opened.EV_BRIEFING || []).filter(o => o.phase !== 'turn');
    const firstSeen = it => {
      if (it.doc) { const o = (D.opened[it.doc] || []).filter(x => x.phase !== 'turn'); return o.length ? Math.min(...o.map(x => x.t)) : null; }
      if (it.talk) { const o = D.talk.filter(x => x.key === it.talk); return o.length ? Math.min(...o.map(x => x.t)) : null; }
      return null;
    };
    const first = D.plan.openedAt;
    const after = first == null ? [] : allItems().filter(it => !it.rules && firstSeen(it) != null && firstSeen(it) > first && (cutoff == null || firstSeen(it) <= cutoff)).map(itemId);
    return {
      chart_visits: D.plan.visits, chart_time_ms: D.plan.chartMs + (D.committed || D.plan.visitStart == null || B.mode !== 'plan' ? 0 : now() - D.plan.visitStart),
      returned_to_explore: D.plan.visits > 1,
      items_looked_into_after_first_chart_visit: after,
      briefing_topics_presented: uniq(D.briefingTopics),
      briefing_notes_reopened: briefOpen.length > 0, briefing_notes_reopened_at_chart: briefOpen.some(o => o.plan),
      concerns: concernFacts(cutoff),
      items_seen_before_assigning: before,
      assignment_order: D.plan.order.filter(k => D.assign[k].length),
      areas_visited: D.areas.slice(),
      conversations_heard: talk,
      relevant_conversations_heard: allItems().filter(it => it.talk && talk.includes(it.talk)).map(it => it.talk),
      atmosphere_seen: (X.atmosphere || []).filter(it => (it.doc ? D.docs.includes(it.doc) : talk.includes(it.talk))).map(itemId),
      documents_opened: uniq(D.docs),
      // [v0.9] what was examined in the document inspector (a record of looking, not of interpretation)
      documents_inspected: JSON.parse(JSON.stringify(V.state.docs || {})),
      evidence_discoverable: discoverable,
      evidence_available_before_assignment: available,
      evidence_not_found: discoverable.filter(id => !available.includes(id)),
      evidence_viewed_before_assignment: viewed,
      evidence_viewed_at_chart: uniq(D.plan.chartOpened),
      evidence_concerns: Object.fromEntries(available.map(id => [id, (X.evidence[id] || {}).concern + ' · ' + (X.evidence[id] || {}).role]))
    };
  }

  function commit() {
    const txn = TXN.plan(curDay), g = gate(txn); if (g) return g;
    if (B.mode !== 'plan' || D.committed) return txnRefused(txn, 'NO_OPEN_DECISION');
    if (replay()) {
      D.plan.committedAt = now(); D.committed = true; record(TXN.plan(curDay));
      V.state.flags[X.committedFlag || 'plan_committed'] = true;
      openTasks().forEach(task => { if (D.assign[task.id].length) D.status[task.id] = 'IN_PROGRESS'; });
      D.rpDone = { ms: now() - (D.rpOpenedAt || now()), redirects: D.rpRedirects || 0 };
      log('run_turn', Object.assign({ assignments: JSON.parse(JSON.stringify(D.assign)), board_ms: D.rpDone.ms, redirects: D.rpDone.redirects, txn }, timed('replay:' + curDay, D.rpOpenedAt, D.plan.committedAt)));   // [U2] txn and the timing of board_ms
      closeBoard('run');
      return { ok: true, reason: null, txn };
    }
    D.plan.committedAt = now();
    D.plan.chartMs += now() - (D.plan.visitStart || now());
    const facts = exploreFacts();
    D.committed = true; record(TXN.plan(curDay));
    V.state.flags[X.committedFlag || 'plan_committed'] = true;
    // Decision-time snapshot: what was assigned, what else was possible, and what the player had seen.
    const alternatives = Object.fromEntries(openTasks().map(task => [task.id, Object.keys(task.roles).filter(id => crewById[id] && crewById[id].assignable && !usedToday(id))]));
    D.plan.read = readCopy();   // [V2.3] the read standing when work started, copied beside the decision
    D.dispatched = uniq(D.dispatched.concat(...openTasks().map(x => D.assign[x.id])));   // who has used today's primary assignment
    D.plan.snapshot = Object.assign({ day: curDay, my_read: D.plan.read, assignments: JSON.parse(JSON.stringify(D.assign)),
      idle_crew: idleCrew(),
      unassigned_tasks: openTasks().filter(x => !D.assign[x.id].length).map(x => x.id),
      used_earlier_today: D.usedToday.slice(), available_alternatives: alternatives,
      planning_ms: now() - (D.plan.openedAt || now()), assignment_changes: D.plan.changes, invalid_drops: D.plan.invalid,
      cards: Cards ? Cards.snapshot() : null }, facts);
    openTasks().forEach(task => { if (D.assign[task.id].length) D.status[task.id] = 'IN_PROGRESS'; });
    D.plan.snapshot.evidence_opened_by_player = openedByPlayer(D); D.plan.snapshot.evidence_auto_displayed_only = openedAny(D).filter(id => !openedByPlayer(D).includes(id));
    // [U2] txn and the timing metadata of planning_ms (first opening of the plan board to this commit) go on the event
    // copy; D.plan.snapshot is stored state and is not touched. hidden_ms here is NOT a correction to chart_time_ms.
    log('run_turn', Object.assign({}, D.plan.snapshot, { txn }, timed('plan:' + curDay, D.plan.openedAt, D.plan.committedAt)));
    closeBoard('run');
    return { ok: true, reason: null, txn };
  }

  // [12-01, design amendment] There is no reassignment allowance. The 14:10 decision is the answer to this day's event:
  // offered by the reports, committed once (the transaction below), limiting nothing on a later day. What is still
  // RECORDED, exactly as before, is whether the decision took anyone off work that was already confirmed (variants A, B
  // and D) or was a first assignment that changed nobody else's work (variant C): `reassignment_quota_used` in the
  // decision and its log event, `persistent.reassignment_used` and its flag. The names are kept for older saves and
  // for the playtest analysis; they are a record of what happened, read by no rule.
  function moveEffects(before, after) {
    return X.crew.map(c => c.id).map(id => { const a = taskOf(id, before), b = taskOf(id, after);
      return a === b ? null : { crew: id, from: a || null, to: b || null, change: a ? 'left_confirmed_work' : 'first_assignment', dispatch_used_today: true }; }).filter(Boolean);
  }
  const needsQuota = fx => fx.some(e => e.from);
  function decideRevision(changed) {
    const txn = TXN.revision(curDay), g = gate(txn); if (g) return g;
    if (B.mode !== 'revise' || !D.revision || D.revision.available !== true) return txnRefused(txn, 'NO_OPEN_DECISION');
    const R = D.revision, decidedAt = now(), decide_ms = decidedAt - (R.shownAt || decidedAt);
    const meta = Object.assign({ txn }, timed('revise:' + curDay, R.shownAt, decidedAt));   // [U2] the same for both events of this one decision
    // v0.8: the decision keeps its v0.7 shape (kept / moved / from / to / displaced) and adds the revision kind.
    // EXTRA_WORK starts from an unassigned Marek, so `from` is null there; nothing below looks up a task for it.
    const rkind = R.kind || 'INTERRUPT';
    if (changed && B.move) {
      const fx = moveEffects(D.assign, B.draft), need = needsQuota(fx);
      D.assign = B.draft;
      D.revisionDecision = { kept: false, moved: B.move.crew, from: B.move.from, to: B.move.to, displaced: B.move.displaced, kind: rkind };
      if (rkind === 'EXTRA_WORK') D.revisionDecision.extra_work_requested = true;
      // Added fields (the ones above are unchanged): was the cross-day Reassignment used, and what changed for each crew member.
      Object.assign(D.revisionDecision, { reassignment_quota_used: need, crew_changes: fx, commitments_changed: fx.filter(e => e.from).map(e => ({ crew: e.crew, from: e.from })) });
      if (need) { V.persistent.reassignment_used = true; V.state.flags.reassignment_used = true; }
      fx.forEach(e => { if (!D.dispatched.includes(e.crew)) D.dispatched.push(e.crew); });   // a replaced Captain stays used
      D.changes.push({ kind: 'moved', from: B.move.from, to: B.move.to, displaced: B.move.displaced, rkind, t: now(), fx, quota: need, read: readCopy() });
    } else {
      D.revisionDecision = { kept: true, kind: rkind, reassignment_quota_used: false, crew_changes: [], commitments_changed: [] };
      if (rkind === 'EXTRA_WORK') D.revisionDecision.extra_work_requested = false;
      D.changes.push({ kind: 'kept', rkind, t: now(), read: readCopy() });
    }
    record(TXN.revision(curDay));
    log('revision_decision', Object.assign({ decide_ms }, D.revisionDecision, meta));
    // [telemetry v2] What stood at the 14:10 decision, in one place (linked to revision_decision by decide_ms and seq order).
    // Player-visible information only; the hidden world is not in here. Accepting is not treated as the "right" answer.
    log('decision_context_snapshot', { stage: 'revision_1410', offer_kind: rkind,
      outcome: D.revisionDecision.kept ? 'declined' : (D.revisionDecision.reassignment_quota_used ? 'reassignment_accepted' : 'late_assignment_accepted'),
      new_findings: ((D.mid || {}).evidence_new || []).slice(), evidence_available: D.evidence.map(x => x.id), evidence_opened_by_player: openedByPlayer(D), evidence_auto_displayed_only: openedAny(D).filter(id => !openedByPlayer(D).includes(id)),
      assignments_before: (D.plan.snapshot || {}).assignments || null, assignments_after: JSON.parse(JSON.stringify(D.assign)),
      proposed_change: D.revisionDecision.kept ? null : { crew: D.revisionDecision.moved, from: D.revisionDecision.from || null, to: D.revisionDecision.to, displaced: D.revisionDecision.displaced || null },
      reassignment_quota_used: !!D.revisionDecision.reassignment_quota_used, commitments_interrupted: D.revisionDecision.commitments_changed || [], my_read: readCopy(), decide_ms, ...meta });
    Object.assign(V.state.flags, { revision_kept: !!D.revisionDecision.kept, revision_moved: !D.revisionDecision.kept,
      revision_displaced: !!D.revisionDecision.displaced, extra_work_requested: rkind === 'EXTRA_WORK' && !D.revisionDecision.kept });
    closeBoard();
    return { ok: true, reason: null, txn };
  }
  const changeText = c => (c.rkind === 'EXTRA_WORK' ? t(c.kind === 'kept' ? 'change_extra_kept' : c.displaced ? 'change_extra_capt' : 'change_extra')
    : c.kind === 'kept' ? t('change_kept')
    : t(c.displaced ? 'change_moved_capt' : 'change_moved', { from: taskTitleOf(c.from), to: taskTitleOf(c.to) }));

  /* ── Work Debrief ──────────────────────────────────────────────────────
     The end-of-work results as one compact sheet over the scene, in place of the full-page report:
       content   { chart: 'report_end', day, view: 'debrief' }  and the day's  debrief: { kicker, where, go, tasks: { <task>: { title, lines, crew } } }
     Everything shown is read from what the resolution reported (D.status, D.results, D.assign, D.commitments); the day
     only supplies shorter wording for lines it already reports (`lines`: result key → text key) and one line per person
     (`crew`). One entry per task that has results, so a day with several tasks stacks them in the same sheet.
     Logged exactly like the report it replaces (chart_open / chart_continue with mode 'report_end'), plus view: 'debrief'. */
  function debriefHtml() {
    const cfg = X.debrief, items = openTasks().filter(k => (D.results[k.id] || []).length || D.status[k.id]).map(task => {
      const c = (cfg.tasks || {})[task.id] || {}, st = D.status[task.id] || 'PENDING';
      const lines = [].concat(D.results[task.id] || []), order = c.order ? c.order.filter(k => lines.includes(k)).concat(lines.filter(k => !c.order.includes(k))) : lines;
      const crew = (D.assign[task.id] || []).filter(id => c.crew && c.crew[id]);
      return `<article class="db-item"><div class="db-top"><p class="db-kick">${esc(say(cfg.kicker))}</p><span class="db-stamp s-${st.toLowerCase()}">${esc(taskStatus(task.id, st))}</span></div>
        <h2 id="cb-debrief-title" tabindex="-1">${esc(c.title ? say(c.title) : taskF(task.id, 'title'))}</h2>${cfg.where ? `<p class="db-where">${esc(say(cfg.where))}</p>` : ''}
        ${order.length ? `<div class="db-sec"><p class="db-lab">${esc(t('db_done'))}</p><ul class="db-done">${order.map(k => `<li>${esc(say((c.lines && c.lines[k]) || k))}</li>`).join('')}</ul></div>` : ''}
        ${crew.length ? `<div class="db-sec"><p class="db-lab">${esc(t('db_crew'))}</p><ul class="db-crew">${crew.map(id => `<li style="--c:${crewById[id].color}"><b>${esc(crewName(id))}</b> ${esc(say(c.crew[id]))}</li>`).join('')}</ul></div>` : ''}
      </article>`; }).join('');
    const follow = D.commitments.length ? `<div class="db-sec db-follow"><p class="db-lab">${esc(t('db_follow'))}</p>${D.commitments.map(k => `<p>${esc(say(k))}</p>`).join('')}</div>` : '';
    return `<div class="db-paper">${items}${follow}</div><div class="cb-sheet-foot"><button type="button" class="cb-btn primary" data-db-go>${esc(cfg.go ? say(cfg.go) : t('continue'))}</button></div>`;
  }
  function openDebrief() {
    return new Promise(res => {
      guided = replay();
      const s = el('cb-debrief'), draw = () => { s.innerHTML = `<div class="cb-sheet-card db">${debriefHtml()}</div>`; };
      draw(); s.hidden = false; redraws['cb-debrief'] = () => withDay(dayOf(V.state.scene) || curDay, draw);
      const at = performance.now();
      if (Cards) Cards.seenAll();
      log('chart_open', { mode: 'report_end', day: curDay, view: 'debrief' });
      // Focus the heading, not the button, and ignore the first half second: a player still tapping through dialogue must not skip it.
      const h = s.querySelector('h2'); if (h) h.focus({ preventScroll: true });
      s.onclick = e => {
        if (!e.target.closest('[data-db-go]') || performance.now() - at < 450) return;
        log('chart_continue', { mode: 'report_end', view: 'debrief' });
        s.hidden = true; s.innerHTML = ''; s.onclick = null; redraws['cb-debrief'] = null; guided = false; res();
      };
    });
  }

  /* ── Resolution ────────────────────────────────────────────────────── */
  V.registerAction('chart', async (mode, a) => {
    useDay((a && a.day) || sceneDay());
    if (mode === 'report_end' && a && a.view === 'debrief' && X.debrief) return openDebrief();
    const txn = mode === 'plan' ? TXN.plan(curDay) : mode === 'revise' ? TXN.revision(curDay) : mode === 'route' ? TXN.route(curDay) : null;
    if (txn && gate(txn)) return;
    if (mode === 'revise') { D.revision.shownAt = now(); began('revise:' + curDay); }
    await openBoard(mode);
  });
  V.registerAction('resolve', async (which, a) => {
    useDay((a && a.day) || sceneDay());
    if (gate(TXN.settle(curDay, String(which)))) return;   // a settlement runs once
    if (curDay === 'd23' && which === 'mid') {
      const r = X.resolveMid(D);
      D.midT = now();
      D.midStatus = Object.assign({}, r.status); D.status = Object.assign({}, r.status);
      D.lines = r.lines; D.cargo = r.cargo; Object.assign(D.knowledge, r.knowledge);
      const findings = r.evidence.map(id => discover(id, X.evidence[id] ? X.evidence[id].origin : 'task'));
      D.commitments.push(...r.commitments);
      Object.assign(V.state.flags, r.flags);
      D.revision = r.revision;
      record(TXN.settle(curDay, 'mid'));
      D.mid = { status: D.midStatus, evidence_new: r.evidence, knowledge: Object.assign({}, D.knowledge), cargo: D.cargo, revision: { available: r.revision.available, reason: r.revision.reason || null, conditions: r.revision.conditions } };
      log('resolution', Object.assign({ phase: '14:00' }, D.mid, { txn: TXN.settle(curDay, 'mid') }));
      // [U2] No revision was offered, so there is no revision transaction and none is named: these two events carry
      // settlement_txn, the settlement that decided it, and no txn.
      if (!r.revision.available) { log('revision_not_offered', { reason: r.revision.reason, conditions: r.revision.conditions, settlement_txn: TXN.settle(curDay, 'mid') });
        log('decision_context_snapshot', { stage: 'revision_1410', outcome: 'not_offered', settlement_txn: TXN.settle(curDay, 'mid'), reason: r.revision.reason, new_findings: r.evidence.slice(), evidence_available: D.evidence.map(x => x.id), evidence_opened_by_player: openedByPlayer(D),
          assignments_before: (D.plan.snapshot || {}).assignments || null, assignments_after: JSON.parse(JSON.stringify(D.assign)), my_read: readCopy() }); }
      await Promise.all(findings);
      return;
    }
    if (curDay === 'd23' && which === 'end') {
      const r = X.resolveEnd(D);
      D.status = r.status; D.results = r.results; D.cargo = r.cargo;
      if (r.flags) Object.assign(V.state.flags, r.flags);   // dialogue gating at 17:30 and 18:00
      D.end = { status: Object.assign({}, r.status), cargo: D.cargo, results: r.results, commitments: D.commitments.slice() };
      record(TXN.settle(curDay, 'end'));
      log('outcome', Object.assign({ phase: '17:30' }, D.end, { txn: TXN.settle(curDay, 'end') }));
      return;
    }
    // Any other day: the day's own resolve(step, D) returns what changed. World state (hidden) and
    // knowledge are updated separately, so a card can only report what someone actually established.
    if (typeof X.resolve !== 'function') return;
    const r = X.resolve(which, D) || {};
    record(TXN.settle(curDay, String(which)));
    const lg = X.replay ? (ty, d) => V.log.log('tutorial_' + ty, Object.assign({ guided: true }, d)) : log;
    if (r.commitments) D.commitments.push(...r.commitments);
    if (r.status) Object.assign(D.status, r.status);
    if (r.results) Object.assign(D.results, r.results);
    if (r.hidden) Object.assign(D.hidden, r.hidden);
    if (r.knowledge) Object.assign(D.knowledge, r.knowledge);
    if (r.flags) Object.assign(V.state.flags, r.flags);
    if (r.persistent) Object.assign(V.persistent, r.persistent);
    lg('resolution', { day: curDay, step: which, status: Object.assign({}, D.status), hidden: Object.assign({}, D.hidden), knowledge: Object.assign({}, D.knowledge), flags: r.flags || {}, persistent: Object.assign({}, V.persistent), txn: TXN.settle(curDay, String(which)) });
    if (r.end) {
      D.end = { status: Object.assign({}, D.status), results: Object.assign({}, D.results), hidden: Object.assign({}, D.hidden), knowledge: Object.assign({}, D.knowledge) };
      lg('outcome', Object.assign({ day: curDay }, D.end, { txn: TXN.settle(curDay, String(which)) }));
    }
    await Promise.all((r.evidence || []).map(id => discover(id, 'task')));
  });
  /* The end of Day 23, in two halves [§5.9, G2]:
       endDay   the transaction `d23:end`: the day is over, slice_end is logged and the finished run record is put in
                the outbox. No presentation. Refused when it has been applied.
       endCard  presentation only: writes what the outbox owes, then the persistent end card with its two buttons and
                the recap. Changes no result and repeats no record, so it can be shown again after a resume.
     Content runs  endDay → checkpoint → endCard . `endSlice` stays registered for anything that still calls it and
     does both in that order. */
  /* [Save/Load stage 3] WHEN an owed record may leave the page. Each entry is judged by itself:
       - a record the restored state already owed waits until the whole restore has succeeded (resumeUnsettled);
       - on a page that publishes to the player's slot (VoyageSave.gating()), a record leaves only when the save
         coordinator says its obligation is DURABLE: it is in the generation this page loaded or last published, of this
         voyage, and this page is not a stale writer. An obligation made after the last publication waits for the next
         one. If that publication fails, nothing is written here and the obligation stays in the state;
       - on any other page (test fixture, facilitator shortcut, test mode, formal playtest, saving not enabled or not
         possible) nothing publishes, and the research record is written when the end card comes up, as it always was.
     Written once per VOYAGE where the voyage has an identity (the record carries `voyage_id`): before writing, the
     run-record store is read for one of that voyage. Without an identity the key of the play session decides, as before.
     Run records are never edited or deleted here. */
  const saveCtl = () => { try { const sv = window.VoyageSave; return sv && sv.gating() ? sv : null; } catch (_) { return null; } };
  const owedByRecord = e => !!(BOOT && Array.isArray(BOOT.outbox) && BOOT.outbox.some(o => o && o.txn === e.txn && o.record && o.record.run_id === e.record.run_id));
  /* Is a run record already in its store? EXISTS, ABSENT or UNKNOWN [stage 3 review, fix 3]. A read that throws, an
     enumeration that throws and a stored record that cannot be read are UNKNOWN, never "absent": a record is written
     only when its absence has been established, and an existing record is never rewritten or removed. */
  const runState = id => { try { return localStorage.getItem(RUN_PREFIX + id) != null ? 'EXISTS' : 'ABSENT'; } catch (_) { return 'UNKNOWN'; } };
  const voyageRunState = id => {
    let keys; try { keys = Object.keys(localStorage).filter(k => k.startsWith(RUN_PREFIX)); } catch (_) { return 'UNKNOWN'; }
    let unknown = false;
    for (let i = 0; i < keys.length; i++) {
      let raw; try { raw = localStorage.getItem(keys[i]); } catch (_) { unknown = true; continue; }
      if (raw == null) continue;
      let r; try { r = JSON.parse(raw); } catch (_) { unknown = true; continue; }
      if (!r || typeof r !== 'object') { unknown = true; continue; }
      if (r.voyage_id === id) return 'EXISTS';
    }
    return unknown ? 'UNKNOWN' : 'ABSENT';
  };
  /* What became of each owed record at the last attempt, apart from the SaveGame's own status [fix 6]:
       PENDING  not tried, held while a recorded voyage is being brought back (RESTORE_UNSETTLED), or waiting for the
                generation that owes it to be published (NOT_PUBLISHED)
       FAILED   could not be written, or may not be: the reason says which (RUN_RECORD_WRITE_FAILED,
                RUN_RECORD_EXISTENCE_UNKNOWN, STALE_WRITER, a storage read error, OBLIGATION_MISMATCH …)
     and for the last one that left the outbox: WRITTEN (written and read back) or DEDUPLICATED (it was there already). */
  const OBSTAT = {}; let OBLAST = null;
  function outboxStatus() {
    const owed = OUTBOX.map(e => Object.assign({ txn: e.txn, kind: e.kind }, OBSTAT[e.txn] || { state: 'PENDING', reason: null })), bad = owed.find(o => o.state === 'FAILED');
    return { state: owed.length ? (bad ? 'FAILED' : 'PENDING') : (OBLAST ? 'WRITTEN' : 'NONE'), reason: bad ? bad.reason : (owed.length ? owed[0].reason : null), owed, last: OBLAST ? Object.assign({}, OBLAST) : null };
  }
  function flushOutbox() {
    const ctl = saveCtl();
    for (let i = OUTBOX.length - 1; i >= 0; i--) { const e = OUTBOX[i]; if (e.kind !== 'd23_run_record') continue;
      const mark = (state, reason) => { OBSTAT[e.txn] = { state, reason }; };
      if (resumeUnsettled && owedByRecord(e)) { mark('PENDING', 'RESTORE_UNSETTLED'); continue; }
      // a page that publishes: only when the publication that owes this very record is established now, from storage
      if (ctl) { let el; try { el = ctl.durable(e); } catch (_) { el = null; } if (!el || el.ok !== true) { mark(el && el.awaiting ? 'PENDING' : 'FAILED', (el && el.reason) || 'ELIGIBILITY_UNKNOWN'); continue; } }
      const listed = memoryRuns.some(r => r.run_id === e.record.run_id);
      let there = runState(e.record.run_id);
      if (there === 'ABSENT' && e.record.voyage_id) there = voyageRunState(e.record.voyage_id);
      if (there === 'UNKNOWN') { if (!ctl && !listed) memoryRuns.push(e.record); S.d23.saved = false; mark('FAILED', 'RUN_RECORD_EXISTENCE_UNKNOWN'); continue; }   // kept owed; nothing is written over what may be there
      if (!listed) memoryRuns.push(e.record);                                                  // listed for the comparison view either way
      let ok = there === 'EXISTS', result = 'DEDUPLICATED';                                    // already written (by this voyage, before a reload): never rewritten
      if (!ok) { const text = JSON.stringify(e.record); result = 'WRITTEN';
        try { localStorage.setItem(RUN_PREFIX + e.record.run_id, text); ok = localStorage.getItem(RUN_PREFIX + e.record.run_id) === text; } catch (_) { ok = false; } }
      S.d23.saved = !!ok;
      if (!ok) { mark('FAILED', 'RUN_RECORD_WRITE_FAILED'); continue; }
      OUTBOX.splice(i, 1); delete OBSTAT[e.txn]; OBLAST = { txn: e.txn, kind: e.kind, result };
      if (V.settings.testMode) { toast(t('toast_saved')); btnTrace.classList.add('is-ready'); } }   // "Saved" is said when the record IS in its store; one that could not be written stays owed
  }
  function endDay() {
    useDay('d23');
    const txn = TXN.end('d23'), g = gate(txn); if (g) return g;
    if (!D.route || !D.end) return txnRefused(txn, 'NO_OPEN_DECISION');
    D.ended = true; record(txn);
    const rec = runRecord();
    log('slice_end', Object.assign({}, rec, { txn }));   // [U2] on the event copy only: the run record in the outbox keeps its exact shape
    OUTBOX.push({ kind: 'd23_run_record', txn, record: rec });
    return { ok: true, reason: null, txn };
  }
  async function endCard(o) {
    useDay('d23');
    if (!D.ended || campaignActive()) { V.log.log('transaction_refused', { txn: 'd23:end_card', reason: campaignActive() ? 'CAMPAIGN_AUTHORITY' : 'DAY_NOT_ENDED', day: 'd23' }); return; }   // the card of a day that has ended, and only until the next day has begun
    await V.run([{ title: Object.assign({ persist: true, prompt: false, extra: () => withDay('d23', () => (D.recap ? `<button type="button" class="t-btn" data-recap>${esc(say('recap_h'))}</button>` : '') + (d24Scene() ? `<button type="button" class="t-btn t-btn-go" data-d24>${esc(say('d24_go'))}</button>` : '')) }, o) }]);
    V.state.ended = true;
    // The owed run record may be written here, once the card is up (the order it was always written in). Whether it
    // IS written now is decided entry by entry in flushOutbox(): not while a recorded voyage is being brought back (the
    // recap below can still fail; the resume driver writes it after the whole scene is back), and not before the state
    // that owes it is published where this page saves to the player's slot.
    flushOutbox();
    if (D.recap) openRecap('end');
  }
  V.registerAction('endDay', async () => { endDay(); });
  V.registerAction('endCard', async o => { await endCard(o); });
  V.registerAction('endSlice', async o => { endDay(); await endCard(o); });

  /* ── 18:00 recap (v0.8 D4): what stood when the route was chosen. A record, not a verdict; no Day 24 outcome. ── */
  function openRecap(from, silent) {
    withDay('d23', () => {
      const R = D.recap; if (!R) return;
      if (!silent) log('recap_open', { from, done: R.done, open: R.open, missing: R.missing });
      const list = (h, keys, cls) => `<h3>${esc(say(h))}</h3><ul class="cb-plain cb-recap-list ${cls}">${(keys.length ? keys : ['rm_none']).map(k => `<li>${esc(say(k))}</li>`).join('')}</ul>`;
      sheet('cb-recap', `<h2 id="cb-recap-title">${esc(say('recap_h'))}</h2>
        <p class="cb-kv"><b>${esc(say('recap_route'))}</b> ${esc(D.route ? routeOpt(D.route.id, 'title') : '—')}</p>
        ${list('recap_done', R.done, 'is-done')}${list('recap_open', R.open, 'is-open')}${list('recap_missing', R.missing, 'is-missing')}
        <p class="cb-help">${esc(say('recap_note'))}</p>
        <div class="cb-sheet-foot"><button type="button" class="cb-btn ghost" data-journal>${esc(t('journal'))}</button>${d24Scene() && !d24Going ? `<button type="button" class="cb-btn ghost" data-d24>${esc(say('d24_go'))}</button>` : ''}<button type="button" class="cb-btn primary" data-close>${esc(t('close'))}</button></div>`, e => {
        if (e.target.closest('[data-close]')) return closeSheet('cb-recap');
        if (e.target.closest('[data-journal]')) { closeSheet('cb-recap'); openJournal('recap'); }
      }, () => openRecap(from, true), silent);
    });
  }
  document.addEventListener('click', e => { if (e.target.closest('[data-recap]')) { e.stopPropagation(); openRecap('title'); } }, true);
  // [V2.3 · Day 24 opening] After the Day 23 end card and recap: a view of the next morning on the route that was COMMITTED
  // (V.persistent.route_id, written once at commit; never the hovered or previewed route). Scenery and one caption only:
  // nothing of Day 24's work, checks or outcomes runs. The Day 23 run is already saved (slice_end) before this can start.
  let d24Going = false;
  const d24Scene = () => { const id = { OUTER_PELAGIC: 'd24_outer', SHERRARD_SOUND: 'd24_inner' }[V.persistent.route_id]; return id && C.scenes[id] ? id : null; };
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-d24]')) return;
    e.stopPropagation(); const id = d24Scene(); if (!id || d24Going) return;
    d24Going = true;
    if (!el('cb-recap').hidden) closeSheet('cb-recap');
    V.log.log('day24_opening_start', { route: V.persistent.route_id });
    V.title.hide().then(() => V.go(id, 'overnight'));
  }, true);

  function runRecord() {
    return withDay('d23', () => {
      const s = D.plan.snapshot || {};
      const d22 = S.d22;
      return {
        run_id: V.log.session, saved_at: new Date().toISOString(), build: C.meta.build, lang: V.settings.lang,
        ...(voyageId() ? { voyage_id: voyageId() } : {}),   // [stage 3] additive: which voyage this run belongs to (only where the voyage has an identity)
        world: { seed: world.seed, hold2: world.hold2, source: world.source, key: world.key },
        briefing: { topics: s.briefing_topics_presented, notes_reopened_at_chart: s.briefing_notes_reopened_at_chart },
        exploration: { concerns: s.concerns, areas: s.areas_visited, conversations: s.relevant_conversations_heard, documents: s.documents_opened,
          found: s.evidence_available_before_assignment, viewed_at_chart: s.evidence_viewed_at_chart, before_assigning: s.items_seen_before_assigning },
        assignments: s.assignments, order: s.assignment_order, idle: s.idle_crew, planning_s: Math.round((s.planning_ms || 0) / 1000),
        chart_visits: s.chart_visits, chart_s: Math.round((s.chart_time_ms || 0) / 1000), looked_after_first_visit: s.items_looked_into_after_first_chart_visit,
        mid: D.mid, revision: D.revisionDecision, reassignment_used: !!V.persistent.reassignment_used, dispatched_today: D.dispatched.slice(), my_reads: (D.reads || []).slice(), end: D.end, route: D.route || null, recap: D.recap || null, total_s: Math.round(now() / 1000),
        crew_morale: window.VoyageMorale ? window.VoyageMorale.snapshot() : null,
        day22: d22 && d22.plan.snapshot ? { assignments: d22.plan.snapshot.assignments, attempts: d22.plan.attempts.map(a => a.crew + ':' + a.result), outcome: V.persistent.day22_tapedeck_outcome || null, hidden: d22.hidden, knowledge: d22.knowledge } : null,
        cards: Cards ? Cards.snapshot() : null
      };
    });
  }

  /* ── Journal (the record: every day's cards, task status and changes) ─ */
  let journalOpenedAt = null;
  /* ── [V2.3] Captain's Journal · Records & Log (second tab), Still Open, My Current Read ──────────────
     One record list built from what the days already hold (cards, 14:00 / 17:30 reports, commitments, decisions).
     Sorted by when a record was first filed; a record's own time stays in its text. Nothing here reads D.hidden.
     My Current Read is the player's own note: saving it changes no task, result, hidden state or morale. */
  const J = { tab: 'records', filter: 'all', sel: null, edit: null, from: null, view: 'list' };
  const CATS = ['weather', 'crew', 'cargo', 'route', 'eng'];
  const svgI = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICON = {
    weather: svgI('<path d="M7 18h10a4 4 0 000-8 6 6 0 00-11.5 1.5A3.5 3.5 0 007 18z"/>'),
    crew: svgI('<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.5 2.5-6 6-6s6 2.500 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M16.500 14.200c2.700.300 4.500 2.400 4.500 5.800"/>'),
    cargo: svgI('<path d="M12 3l8 4.500v9L12 21l-8-4.500v-9z"/><path d="M4 7.500l8 4.500 8-4.500M12 12v9"/>'),
    route: svgI('<circle cx="12" cy="12" r="9"/><path d="M15.500 8.500l-2 5-5 2 2-5z"/>'),
    eng: svgI('<path d="M14.500 6.500a4 4 0 005 5L11 20a2.100 2.100 0 01-3-3l8.500-8.500a4 4 0 00-2-2z"/>')
  };
  const EV_CAT = { EV_BRIEFING: [null, CATS], EV_NIGHT_LOG: ['crew', ['weather']], EV_HOLD2_TAG: ['cargo'], EV_OLD_FAX: ['weather'],
    EV_P_CRATE04: ['cargo'], EV_P_OPTIONS: ['route'], EV_P_LOG_1130: ['route'], EV_P_CHECKS: ['cargo'], MEM_P_TERSKEL: ['crew'] };
  const TASK_CAT = { MF_RADIO: 'weather', WX_LOG: 'weather', HOLD2: 'cargo', SEA_CHEST: 'eng' };
  function evCat(id) {
    if (EV_CAT[id]) return { cat: EV_CAT[id][0], sec: EV_CAT[id][1] || [] };
    if (/^EV_(WX|RADIO)_/.test(id)) return { cat: 'weather', sec: [] };
    if (/^EV_HOLD2_/.test(id)) return { cat: 'cargo', sec: /MAREK|TEAM/.test(id) ? ['eng'] : [] };
    return { cat: null, sec: [] };
  }
  const catTag = (k, sec) => `<span class="jr-tag k-${k}${sec ? ' is-sec' : ''}" style="--k:var(--cat-${k})">${ICON[k]}${esc(sec ? t('also_cat', { cat: t('cat_' + k) }) : t('cat_' + k))}</span>`;
  const kindTag = r => `<span class="jr-tag">${esc(r.id === 'EV_BRIEFING' ? t('cat_briefing') : t('rk_' + r.kind))}</span>`;
  const jDays = () => Object.keys(DAYS).sort((a, b) => DAYS[b].order - DAYS[a].order);

  // My Current Read lives with Day 23 (the day it is about). One current read; earlier versions are kept.
  const readsOf = () => (S.d23 ? (S.d23.reads = S.d23.reads || []) : []);
  const curRead = () => { const r = readsOf(); return r.length ? r[r.length - 1] : null; };
  const openedByPlayer = d => Object.keys(d.opened).filter(id => d.opened[id].some(o => !o.auto));
  const openedAny = d => Object.keys(d.opened);
  const readCopy = () => { const r = curRead(); return r ? JSON.parse(JSON.stringify(r)) : null; };
  const readText = r => (!r ? '' : r.worry === 'else' ? r.words : t('read_fmt', { worry: t('rw_' + r.worry), attention: t('ra_' + r.attention) }));
  const readOpen = () => !!(S.d23 && S.d23.briefingDone);
  const WORRIES = () => ['hold2', 'weather', 'knock', 'engine', 'delivery'].concat(S.d23 && ['CHECKED_FITTINGS', 'FITTINGS_RESECURED'].includes(S.d23.cargo) ? ['instr'] : [], ['else']);
  const ATTN = ['watch', 'soon', 'wait', 'unsure'];
  const basisCards = () => [].concat(...jDays().map(k => S[k].evidence.filter(e => e.type !== 'MEMORY').map(e => e.id)));

  function recordsOf(k) {
    return withDay(k, () => {
      const out = [];
      // Cards produced by the day's work are filed with the 14:00 report (the scene clock still reads 09:00 while the work resolves).
      const shipOf = e => { if (k === 'd23' && e.phase === 'turn') return '14:00'; const c = Cards && Cards.get ? Cards.get(e.id) : null; return (c && c.obtainedShip) || ''; };
      D.evidence.forEach(e => { const c = evCat(e.id); out.push({ id: e.id, day: k, kind: e.type === 'MEMORY' ? 'MEMORY' : 'EVIDENCE', cat: c.cat, sec: c.sec, t: e.t, ship: shipOf(e), title: evTitle(e.id), isNew: !playerOpened(D, e.id) }); });
      if (X.replay) return out.sort((a, b) => a.t - b.t);
      if (D.committed && D.plan.snapshot) out.push({ id: k + ':start', day: k, kind: 'DECISION', cat: 'crew', sec: [], t: D.plan.committedAt || 0, ship: '09:00', title: t('rec_start') });
      if (D.mid) openTasks().forEach(task => {
        const sec = task.id === 'HOLD2' && (D.assign.HOLD2 || []).includes('MAREK') ? ['eng'] : task.id === 'SEA_CHEST' && D.revisionDecision && D.revisionDecision.from === 'SEA_CHEST' && !D.revisionDecision.kept ? ['cargo'] : [];
        out.push({ id: k + ':rep:' + task.id, day: k, kind: 'REPORT', cat: TASK_CAT[task.id] || null, sec, t: (D.midT || 0) + .1, ship: '14:00', task: task.id,
          title: t('rec_report', { short: UI['short_' + task.id] ? shortTask(task.id) : taskF(task.id, 'title'), status: taskStatus(task.id, D.status[task.id]) }), updated: D.end ? '17:30' : null });
      });
      D.commitments.forEach(cid => out.push({ id: k + ':com:' + cid, day: k, kind: 'COMMIT', cat: 'weather', sec: [], t: (D.midT || 0) + .2, ship: '14:00', commit: cid, title: UI['rec_' + cid] ? t('rec_' + cid) : say(cid) }));
      D.changes.forEach((c, i) => out.push({ id: k + ':chg:' + i, day: k, kind: 'DECISION', cat: 'crew', sec: c.kind === 'moved' ? ['cargo', 'eng'] : [], t: c.t || (D.midT || 0) + 1, ship: '14:10', change: c, title: changeText(c).replace(/^14:10\s*·\s*/, '') }));
      if (D.route) out.push({ id: k + ':route', day: k, kind: 'DECISION', cat: 'route', sec: [], t: D.route.t || Infinity, ship: '18:00', title: t('rec_route', { route: routeOpt(D.route.id, 'title') }) });
      return out.sort((a, b) => a.t - b.t);
    });
  }
  /* [4.2 Journal] Days after the handoff have no day content here: their records come from the Campaign State's
     player view, built by dayflow.js (window.VoyageJournalExt: groups(), records(), opened(id, via, auto)). Such a
     record carries `ext` (what to show) and a day key no content day has; it is drawn with the same parts as the
     others. Nothing here reads the Campaign State, and the provider never sees the hidden world. */
  const EXT = () => (window.VoyageJournalExt && S.d23 ? window.VoyageJournalExt : null);
  const extGroups = () => { const x = EXT(); return x ? x.groups() : []; };          // newest day first, like jDays()
  const extRecords = () => { const x = EXT(); return x ? x.records() : []; };
  const jGroups = () => extGroups().map(g => ({ key: g.key, label: g.label })).concat(jDays().map(k => ({ key: k, label: UI['grp_' + k] && !(k === 'd23' && extGroups().length) ? t('grp_' + k) : dayLabel(k) })));
  const allRecords = () => extRecords().concat(...jDays().map(recordsOf));
  const recMatch = r => J.filter === 'all' || r.cat === J.filter || (r.sec || []).includes(J.filter);

  /* Still Open: what is known to be unsettled, from reported results only. The knocking is never closed by a Hold 2 result. */
  function stillOpen() {
    if (!readOpen()) return [];
    return withDay('d23', () => {
      const out = [], risk = (id, ph) => { const r = riskOf(id, ph); return r ? say(r.key) : ''; };
      const ph = D.end ? 'end' : 'mid';
      out.push({ k: 'knock', st: 'unknown', title: t('rw_knock'), text: '' });
      let h;
      if (!D.committed) h = { st: 'unknown', text: t('so_h2_pre'), link: true };
      else if (!D.mid) h = { st: 'unknown', text: D.assign.HOLD2.length ? t('so_h2_on') : taskF('HOLD2', 'ifNone') };
      else if (D.cargo === 'UNCHANGED') h = { st: 'unknown', text: risk('HOLD2', ph) };
      else if (D.cargo === 'HAND_TIGHTENED' || D.cargo === 'HAND_TIGHTENED_LASHED') h = { st: 'unresolved', text: risk('HOLD2', ph) };
      else h = { st: 'resolved', text: risk('HOLD2', ph) };
      out.push(Object.assign({ k: 'hold2', title: t('rw_hold2') }, h));
      if (D.mid && (D.cargo === 'CHECKED_FITTINGS' || D.cargo === 'FITTINGS_RESECURED')) out.push({ k: 'instr', st: 'unknown', title: t('rw_instr'), text: say('rm_instr') });
      let e;
      const rd = D.revisionDecision, pulled = rd && !rd.kept && rd.from === 'SEA_CHEST';
      if (!D.mid) e = { st: 'unresolved', text: t('so_eng_pre') };
      else if (D.end) e = D.status.SEA_CHEST === 'COMPLETED' ? { st: 'resolved', text: risk('SEA_CHEST', 'end') } : { st: 'unresolved', text: D.status.SEA_CHEST === 'INTERRUPTED' ? say('ro_sc') : risk('SEA_CHEST', 'end') };
      else if (pulled) e = { st: 'unresolved', text: say('ro_sc') };
      else if (D.status.SEA_CHEST === 'IN_PROGRESS') e = { st: 'follow', when: t('so_when_pm'), text: say('sc_mid_2') };
      else e = { st: 'unresolved', text: risk('SEA_CHEST', 'mid') };
      out.push(Object.assign({ k: 'engine', title: t('rw_engine') }, e));
      out.push({ k: 'weather', st: 'unknown', title: t('rw_weather'), text: say('rm_storm') });
      if (D.commitments.includes('commit_radio')) out.push({ k: 'radio', st: 'follow', when: t('so_when_radio'), title: t('so_radio'), text: '' });
      out.push(D.route ? { k: 'route', st: 'resolved', title: t('so_route_h'), text: t('rec_route', { route: routeOpt(D.route.id, 'title') }) } : { k: 'route', st: 'follow', when: '18:00', title: t('so_route_h'), text: t('so_route') });
      return out;
    });
  }
  const SO_MARK = { unknown: 'm-unknown', unresolved: 'm-unresolved', follow: 'm-follow', resolved: 'm-resolved' };
  const soWord = o => (o.st === 'follow' ? t('so_follow', { when: o.when }) : t('so_' + o.st));
  // [V2.3] No longer shown on the Records & Log page: the page is for sources and evidence, and the list keeps its small
  // marks. Only this rendering is unused; the concern, risk, evidence and recap state behind it is untouched.
  function stillOpenHtml() {
    if (!readOpen()) return '';
    const items = stillOpen(), open = items.filter(o => o.st !== 'resolved').length;
    return `<div><h3 class="jr-bh">${esc(L(['h2model', 'heads', 'open'], 'Still open', 'd23'))}</h3>${items.length && open ? '' : `<p class="jr-empty">${esc(t('so_none'))}</p>`}
      <ul class="jr-open">${items.map(o => `<li class="${o.st === 'resolved' ? 'is-resolved' : ''}"><span class="jr-mk ${SO_MARK[o.st]}" aria-hidden="true"></span><span><b>${esc(o.title)}</b><span class="jr-st">${esc(soWord(o))}${o.text ? ' · ' + esc(o.text) : ''}</span>${o.link ? ` <button type="button" class="jb-link" data-jgo="work">${esc(t('go_work'))}</button>` : ''}</span></li>`).join('')}</ul></div>`;
  }
  function slipHtml() {
    if (!readOpen()) return '';
    const r = curRead(), all = readsOf();
    if (!r) return `<aside class="jr-slip"><h3>✎ ${esc(t('read_h'))}</h3><p class="jr-what">${esc(t('read_what'))}</p><p class="jr-small">${esc(t('read_none'))}</p><div class="jr-sliprow"><span></span><button type="button" class="cb-btn primary" data-jread="edit">${esc(t('read_write'))}</button></div></aside>`;
    const based = (r.based || []).map(id => withDay(cardDay(id) || 'd23', () => evTitle(id)));
    const earlier = all.slice(0, -1).reverse();
    return `<aside class="jr-slip"><h3>✎ ${esc(t('read_h'))}</h3><p class="jr-what">${esc(t('read_what'))}</p><p class="jr-read">${esc(readText(r))}</p>${r.words && r.worry !== 'else' ? `<p class="jr-words">${esc(r.words)}</p>` : ''}
      ${based.length ? `<p class="jr-small">${esc(t('read_based', { titles: based.join(t('sep')) }))}</p>` : ''}
      <div class="jr-sliprow"><span class="jr-small">${esc(t('read_pencil', { time: r.ship || '' }))}</span><button type="button" class="cb-btn primary" data-jread="edit">${esc(t('read_change'))}</button></div>
      ${earlier.length ? `<ul class="jr-earlier">${earlier.map(v => `<li>${esc(t('earlier_today'))} · ${esc(v.ship || '')} · ${esc(readText(v))}</li>`).join('')}</ul>` : ''}</aside>`;
  }
  const inkRead = r => (r ? `<p class="jr-ink"><span>${esc(t('read_then'))}</span>${esc(readText(r))}</p>` : '');

  // Fit the visible artwork in a common frame. The enlarge action still opens the full image.
  function journalPreview(art) {
    const box = art.previewBox || `0 0 ${art.w} ${art.h}`;
    return `<svg class="jr-preview" viewBox="${box}" aria-hidden="true"><image href="${art.src}" width="${art.w}" height="${art.h}"/></svg>`;
  }

  function detailHtml(r) {
    if (!r) return `<p class="jr-empty">${esc(t('jr_pick'))}</p>`;
    if (r.ext) {   // [4.2 Journal] a record of a later day: same head, stamp and bodies; its text is the provider's
      const x = r.ext, tags = `<div class="jr-tags">${r.cat ? catTag(r.cat) : kindTag(r)}${(r.cat ? r.sec || [] : []).map(k => catTag(k, true)).join('')}</div>`;
      const stamp = `<div class="jr-stamp">${esc(t('card_stamp'))}<br>${esc(x.day)}${r.ship ? ', ' + esc(r.ship) : ''}</div>`;
      const head = `<div class="jr-dhead"><div><p class="jr-kind">${esc(t('rk_' + r.kind))}</p><h2 class="jb-h" id="cb-journal-title" tabindex="-1">${esc(r.title)}</h2>${x.src ? `<p class="jr-src">${esc(x.src)}</p>` : ''}${tags}</div>${stamp}</div>`;
      const doc = x.doc ? `<h3 class="jr-bh">${esc(t('jr_says'))}</h3><div class="jr-doc note--${esc(x.doc.style || 'log')}"><div class="note-head">${esc(x.doc.heading || '')}</div><p class="note-text">${esc(x.doc.text || '')}</p></div>` : '';
      const lines = (x.lines || []).length ? `<ul class="jr-plain">${x.lines.map(l => `<li>${l.b ? `<b>${esc(l.b)}</b>` + (l.t ? ' · ' : '') : ''}${esc(l.t || '')}</li>`).join('')}</ul>` : '';
      const att = (x.attached || []).length ? `<h3 class="jr-bh">${esc(t('jr_attached'))}</h3><div class="jr-att">${x.attached.map(a => `<button type="button" class="cb-ev-chip" data-jrec="${esc(a.id)}">${esc(a.title)}</button>`).join('')}</div>` : '';
      // [11-30] The record's picture, with the Journal's own card-face part. Evidence: its card face (list view; in the
      // card view it is already selected on the left). A work report or a communication record: the illustration the
      // provider bound to THIS record (x.face), never shown among the evidence cards.
      const a = Cards ? (x.face ? Cards.art(x.face) : r.kind === 'EVIDENCE' ? Cards.art(r.id) : null) : null, inGrid = J.view === 'cards' && r.kind === 'EVIDENCE';
      const face = a && !inGrid ? `<button type="button" class="jr-face" data-jcard="${esc(r.id)}" aria-label="${esc(t('jr_enlarge'))}: ${esc(r.title)}">${journalPreview(a)}<span>${esc(t('jr_enlarge'))}</span></button>` : '';
      return face ? `${head}<div class="jr-evrow">${face}<div class="jr-evtext">${doc}${lines}${att}</div></div>` : head + doc + lines + att;
    }
    return withDay(r.day, () => {
      const tags = `<div class="jr-tags">${r.cat ? catTag(r.cat) : kindTag(r)}${(r.cat ? r.sec || [] : []).map(k => catTag(k, true)).join('')}</div>`;
      const stamp = `<div class="jr-stamp">${esc(t('card_stamp'))}<br>${esc(dayLabel(r.day).split(' · ')[0])}${r.ship ? ', ' + esc(r.ship) : ''}</div>`;
      const head = (src) => `<div class="jr-dhead"><div><p class="jr-kind">${esc(t('rk_' + r.kind))}</p><h2 class="jb-h" id="cb-journal-title" tabindex="-1">${esc(r.title)}</h2>${src ? `<p class="jr-src">${esc(src)}</p>` : ''}${tags}</div>${stamp}</div>`;
      if (r.kind === 'EVIDENCE' || r.kind === 'MEMORY') {
        const e = D.evidence.find(x => x.id === r.id), n = note(r.id), def = X.evidence[r.id] || {};
        const a = r.kind === 'EVIDENCE' && Cards ? Cards.art(r.id) : null;
        // List view: the card face sits beside the text. Evidence-cards view: the face is already selected on the left
        // page, so the record shows only an "Enlarge card" link in the heading row (no second copy of the picture).
        const inGrid = J.view === 'cards';
        const face = a && !inGrid ? `<button type="button" class="jr-face" data-jcard="${r.id}" aria-label="${esc(t('jr_enlarge'))}: ${esc(r.title)}">${journalPreview(a)}<span>${esc(t('jr_enlarge'))}</span></button>` : '';
        const zlink = a && inGrid ? `<button type="button" class="jr-zlink" data-jcard="${r.id}">${esc(t('jr_enlarge'))}</button>` : '';
        return `${head(e ? foundWhere(e) : '')}${face ? `<div class="jr-evrow">${face}<div class="jr-evtext">` : ''}<h3 class="jr-bh${zlink ? ' has-link' : ''}">${esc(t('jr_says'))}${zlink}</h3>
          <div class="jr-doc note--${esc(n.style || 'pencil')}"><div class="note-head">${esc(n.heading || '')}</div>${figureHtml(def.figure)}<p class="note-text">${esc(n.text || '')}</p></div>
          ${h2State(r.id) ? `<h3 class="jr-bh">${esc(t('jr_attached'))}</h3><div class="jr-att"><button type="button" class="cb-btn ghost" data-jh2="${r.id}">${esc(L(['h2model', 'open'], X23.h2model.open, 'd23'))}</button></div>` : ''}${face ? '</div></div>' : ''}`;
      }
      if (r.kind === 'REPORT') {
        const id = r.task, ph = D.end ? 'end' : 'mid', who = D.assign[id] || [], rd = D.revisionDecision;
        const on = who.length ? t('on_it', { names: who.map(crewName).join(t('sep')) }) + (id === 'HOLD2' && rd && rd.displaced ? ' ' + t('on_it_until', { name: crewName(rd.displaced), time: '14:10' }) : '') : say('nobody');
        const lines = D.end ? [].concat(D.end.results[id] || []) : (D.lines[id] || []);
        const evs = D.evidence.filter(e => e.origin === id);
        return `${head(r.updated ? t('rep_times_end') : t('rep_times_mid'))}<h3 class="jr-bh">${esc(D.end ? t('results') : t('task_status'))}</h3>
          <ul class="jr-plain"><li><b>${esc(taskStatus(id, D.status[id]))}</b>${riskHtml(riskOf(id, ph))}</li><li>${esc(on)}</li>${lines.map(k => `<li>${esc(say(k))}</li>`).join('')}</ul>
          ${evs.length ? `<h3 class="jr-bh">${esc(t('jr_attached'))}</h3><div class="jr-att">${evs.map(e => `<button type="button" class="cb-ev-chip" data-jrec="${e.id}">${esc(evTitle(e.id))}</button>`).join('')}</div>` : ''}`;
      }
      if (r.kind === 'COMMIT') return `${head('')}<ul class="jr-plain"><li>${esc(say(r.commit))}</li></ul>`;
      if (r.id.endsWith(':start')) {
        const A = D.plan.snapshot.assignments, idle = D.plan.snapshot.idle_crew || [];
        return `${head('')}<ul class="jr-plain">${openTasks().map(task => `<li><b>${esc(taskF(task.id, 'title'))}</b> · ${(A[task.id] || []).length ? esc(nameList(A[task.id])) : esc(t('nobody_then', { text: taskF(task.id, 'ifNone') }))}</li>`).join('')}${idle.length ? `<li>${esc(t('routine_only', { names: idle.map(crewName).join(t('sep')) }))}</li>` : ''}</ul>${inkRead(D.plan.read)}`;
      }
      if (r.change) {
        const c = r.change, fx = c.fx || [];
        return `${head('')}<ul class="jr-plain"><li>${esc(changeText(c))}</li>${fx.map(e => `<li>${esc(t('fx_line', { name: crewName(e.crew), from: e.from ? taskF(e.from, 'title') : t('routine'), to: e.to ? taskF(e.to, 'title') : t('routine') }))}</li>`).join('')}</ul>${inkRead(c.read)}`;
      }
      return `${head('')}<ul class="jr-plain"><li>${esc(r.title)}</li></ul>${inkRead(D.route && D.route.read)}`;
    });
  }
  function editorHtml() {
    const d = J.edit, ok = d.worry && d.attention && (d.worry !== 'else' || (d.words || '').trim());
    const prev = d.worry && d.attention ? readText(d) : '';
    const cards = basisCards();
    const back = J.sel ? (allRecords().find(r => r.id === J.sel) || {}).title : null;
    return `${back ? `<div><button type="button" class="cb-back" data-jread="cancel">← ${esc(t('read_back', { title: back }))}</button></div>` : ''}
      <div class="jr-ed"><h2 id="cb-journal-title" tabindex="-1">✎ ${esc(t('read_h'))}</h2><p class="jb-sub">${esc(t('read_help'))}</p>
      <h4>${esc(t('read_q1'))} <small>${esc(t('read_q1h'))}</small></h4><div class="jr-opts">${WORRIES().map(w => `<button type="button" class="jr-opt" data-jw="${w}" aria-pressed="${d.worry === w}">${esc(t('rw_' + w))}</button>`).join('')}</div>
      <h4>${esc(t('read_q2'))} <small>${esc(t('read_q2h'))}</small></h4><div class="jr-opts">${ATTN.map(a => `<button type="button" class="jr-opt" data-ja="${a}" aria-pressed="${d.attention === a}">${esc(t('ra_' + a))}</button>`).join('')}</div>
      <h4>${esc(t('read_q3'))} <small>${esc(t('read_q3s'))}</small></h4><div class="jr-opts">${cards.length ? cards.map(id => `<button type="button" class="jr-opt is-card" data-jb="${id}" aria-pressed="${(d.based || []).includes(id)}">${esc(withDay(cardDay(id) || 'd23', () => evTitle(id)))}</button>`).join('') : `<span class="jr-small">${esc(t('read_nocards'))}</span>`}</div>
      <h4><label for="jr-words">${esc(t('read_q4'))}</label> <small>${esc(t(d.worry === 'else' ? 'read_q4need' : 'read_q4s'))}</small></h4><input class="jr-in" id="jr-words" type="text" maxlength="140" autocomplete="off" value="${esc(d.words || '')}">
      <div class="jr-edfoot"><div class="jr-preview"><small>${esc(t('read_preview'))}</small><b id="jr-prev">${esc(prev)}</b></div>
        <div>${ok ? '' : `<p class="jr-hint" id="jr-hint">${esc(t('read_hint'))}</p>`}<div class="jr-edbtns"><button type="button" class="cb-btn ghost" data-jread="cancel">${esc(t('read_cancel'))}</button><button type="button" class="cb-btn primary" data-jread="save"${ok ? '' : ' disabled'}>${esc(t('read_save'))}</button></div></div></div>
      <p class="jr-small">${esc(t('read_foot'))}</p></div>`;
  }
  // [V2.3 fix] Today's Work reached from the HUD Journal. While the day's plan is still open (the chart table is live in the
  // current scene), the tab opens the real assignment board, exactly as the chart table does (same hotspot, same actions and
  // log). Anywhere else the tab shows a read-only page: the tasks on the left and the crew cards on the right, not editable.
  function openPlanFromJournal() {
    const hs = document.querySelector('#hotspots [data-id="chart_table"]');
    if (!hs || V.state.busy || V.state.ended || (S.d23 && S.d23.committed)) return false;
    log('journal_tab', { tab: 'work', opens: 'plan' });
    closeSheet('cb-journal'); hs.click();
    return true;
  }
  function crewRoHtml() {
    const keep = B.mode; B.mode = D.committed ? 'report_mid' : 'plan';
    const cards = X.crew.map(crewHtml).join('').replace(/ is-movable/g, '').replace(/<button type="button" class="cb-crew/g, '<div class="cb-crew').replace(/<\/button>/g, '</div>');
    B.mode = keep;
    const off = X.crew.filter(c => !c.assignable);
    return `<h2 class="jb-h">${esc(t('crew_h'))}</h2><p class="jb-sub">${esc(t('work_ro'))}</p><section class="cb-crewbar is-ro">${cards}</section>${off.length && UI.off_line ? '' : ''}`;
  }
  function workRoHtml() {
    // [4.2] After the handoff "Today's Work" is the current day of the Campaign State (dayflow.js builds the page from
    // the player's view; read-only, no control in it). Day 23's page below is only for Day 23.
    const x = EXT(), w = x && x.work ? x.work() : null;
    if (w) return `<section class="jb-left"><div class="jb-headrow"><div><h1 id="cb-journal-title" tabindex="-1">${esc(w.title)}</h1></div></div>${w.left}</section><section class="jb-right">${w.right}</section>`;
    return withDay('d23', () => `<section class="jb-left"><div class="jb-headrow"><div><h1 id="cb-journal-title" tabindex="-1">${esc(t('tab_work'))}</h1></div></div>
      <ul class="jr-work">${openTasks().map(task => `<li><b>${esc(taskF(task.id, 'title'))}</b><span>${D.assign[task.id].length ? esc(nameList(D.assign[task.id])) : esc(t('no_one_yet'))}${D.committed ? ' · ' + esc(taskStatus(task.id, D.status[task.id])) : ''}</span></li>`).join('')}</ul></section><section class="jb-right">${crewRoHtml()}</section>`);
  }
  function renderJournal(focus) {
    const s = el('cb-journal'); placeBook(s);
    const boardUnder = !board.hidden && B.mode && B.mode !== 'route';
    const recs = allRecords(), cardView = J.view === 'cards', shown = recs.filter(recMatch).filter(r => !cardView || r.kind === 'EVIDENCE');
    if (!J.edit && (!J.sel || !shown.some(r => r.id === J.sel))) { const top = shown.filter(r => r.day === (jGroups().find(g => shown.some(x => x.day === g.key)) || {}).key); J.sel = top.length ? top[top.length - 1].id : null; J.selBy = 'auto'; }
    const sel = recs.find(r => r.id === J.sel) || null;
    // The record shown by default is logged once as exposure (auto). It stays "new" until the player opens it. [UX 11-23]
    if (sel && sel.ext) { if (sel.isNew && sel.kind === 'EVIDENCE' && !J.edit && J.tab === 'records' && J.selBy !== 'user') EXT().opened(sel.id, 'journal', true); }
    else if (sel && sel.isNew && !J.edit && J.tab === 'records' && J.selBy !== 'user' && !(S[sel.day].opened[sel.id] || []).length) withDay(sel.day, () => markOpened(sel.id, 'journal', true));
    jView(J.tab === 'records' && !J.edit && sel ? sel : null);
    const filters = `<div class="jr-filters" role="group" aria-label="${esc(t('jr_filter'))}"><button type="button" class="jr-f is-all" data-jf="all" aria-pressed="${J.filter === 'all'}">${esc(t('cat_all'))}</button>${CATS.map(k => `<button type="button" class="jr-f k-${k}" style="--k:var(--cat-${k})" data-jf="${k}" aria-pressed="${J.filter === k}">${ICON[k]}${esc(t('cat_' + k))}</button>`).join('')}</div>`;
    const list = jGroups().map(g => { const k = g.key, rs = shown.filter(r => r.day === k); if (!rs.length) return '';
      return `<li><div class="jr-day"><span>${esc(g.label)}</span></div><ul class="jr-list">${rs.map(r => `<li><button type="button" class="jr-row" data-jrec="${r.id}" aria-current="${r.id === J.sel && !J.edit}"><span class="jr-time">${esc(r.ship || '')}</span><span class="jr-title"><b>${esc(r.title)}</b>${r.isNew ? `<span class="jr-flag is-new">${esc(t('new'))}</span>` : r.updated ? `<span class="jr-flag">${esc(t('jr_updated', { time: r.updated }))}</span>` : ''}</span>${r.cat ? catTag(r.cat) : kindTag(r)}</button></li>`).join('')}</ul></li>`; }).join('');
    const nEv = recs.filter(r => r.kind === 'EVIDENCE').length;
    const viewSw = `<div class="jr-view" role="group" aria-label="${esc(t('jr_view'))}"><button type="button" class="jr-v" data-jview="list" aria-pressed="${!cardView}">${esc(t('jr_view_list'))}</button><button type="button" class="jr-v" data-jview="cards" aria-pressed="${cardView}">${esc(t('jr_view_cards'))}<span class="jr-vn">${nEv}</span></button></div>`;
    // Evidence cards as a collection: the card faces the team supplied; evidence without artwork is a plain paper card.
    // A card here is the same record as its row in the list (same selection, same "new" mark, same log events).
    const grid = cardView ? `<ul class="jr-cards">${shown.map(r => { const a = Cards && Cards.art(r.id);
      return `<li><button type="button" class="jr-card${a ? '' : ' is-plain'}" data-jrec="${r.id}" aria-current="${r.id === J.sel && !J.edit}">${a ? journalPreview(a) : `<span class="jr-card-plain"><i>${esc(t('jr_plain'))}</i><b>${esc(r.title)}</b></span>`}<span class="jr-card-t">${esc(r.title)}</span>${r.isNew ? `<span class="jr-flag is-new">${esc(t('new'))}</span>` : ''}</button></li>`; }).join('')}</ul>` : '';
    const left = `<section class="jb-left"><h1>${esc(t('journal_title'))}</h1><p class="cb-sub">${esc(t('jr_sub'))}</p>${filters}${viewSw}
      ${cardView ? (shown.length ? grid : `<p class="jr-empty">${esc(t('jr_cards_none'))}</p>`) : recs.length ? (list ? `<ul class="jr-list">${list}</ul>` : `<p class="jr-empty">${esc(t('jr_none_cat', { category: t('cat_' + J.filter) }))}</p>`) : `<p class="jr-empty">${esc(t('journal_empty'))}</p>`}</section>`;
    const right = `<section class="jb-right">${J.edit ? editorHtml() : `<div class="jr-detail">${detailHtml(sel)}</div><div class="jr-bottom is-solo">${slipHtml()}</div>
      <div class="jr-legend"><span><i></i>${esc(t('lg_ink'))}</span><span><i class="l-clip"></i>${esc(t('lg_clip'))}</span><span><span class="jr-mk m-unresolved"></span>${esc(t('lg_open'))}</span><span><span class="jr-mk m-unknown"></span>${esc(t('lg_unknown'))}</span><span><i class="l-pencil"></i>${esc(t('lg_pencil'))}</span></div>`}</section>`;
    s.innerHTML = `<div class="jb"><nav class="jb-tabs" aria-label="${esc(t('btn_journal'))}"><button type="button" class="jb-tab${J.tab === 'work' ? ' is-on' : ''}" data-jtab="work">${esc(t('tab_work'))}</button><button type="button" class="jb-tab${J.tab === 'records' ? ' is-on' : ''}" data-jtab="records">${esc(t('tab_records'))}${J.tab !== 'records' && Cards && Cards.unseen() ? ` <span class="cb-count">${Cards.unseen()}</span>` : ''}</button><button type="button" class="jb-close" data-jclose>${esc(t('close'))} ✕</button></nav>
      <div class="jb-frame"><div class="jb-paper">${J.tab === 'work' && !boardUnder ? workRoHtml() : left + right}</div></div></div>`;
    s.hidden = false;
    if (focus) { const f = s.querySelector(focus); if (f) f.focus({ preventScroll: true }); }
  }
  /* [telemetry v2] Record-level Journal behaviour. Three different things, never merged:
       record_auto_displayed  the Journal showed a record by itself (exposure)
       record_selected        the player picked a record (action)
       record_view_end        that record left the page: how long it was on screen (not proof it was read)
     and journal_interaction_summary when the Journal closes. Time while the browser tab is hidden is not counted as active. */
  const JV = { id: null, kind: null, by: null, t: 0, hidden: 0, hidAt: 0 };
  let JS = null;
  const jStats = () => (JS = { auto: 0, selected: 0, ids: {}, revisits: 0, filters: [], tabs: 0, attachments: 0, editor: 0, saved: 0, hidden: 0 });
  document.addEventListener('visibilitychange', () => { if (document.hidden) JV.hidAt = now(); else if (JV.hidAt) { const d = now() - JV.hidAt; JV.hidAt = 0; if (JV.id) JV.hidden += d; if (JS) JS.hidden += d; } });
  function jViewEnd(reason) {
    if (!JV.id) return;
    const total = now() - JV.t, hid = JV.hidden + (JV.hidAt ? now() - JV.hidAt : 0);
    log('record_view_end', { record_id: JV.id, record_kind: JV.kind, active_ms: Math.max(0, total - hid), total_visible_ms: total, exit_reason: reason, initiated_by: JV.by });
    JV.id = null;
  }
  function jView(rec) {   // called on every Journal draw; only a change of record starts or ends a view
    const id = rec ? rec.id : null; if (id === JV.id) return;
    jViewEnd(J.exit || (id ? 'another_record' : 'left_record_page')); J.exit = null;
    if (!rec) return;
    JV.id = id; JV.kind = rec.kind; JV.by = J.selBy === 'user' ? 'user' : 'auto'; JV.t = now(); JV.hidden = 0;
    if (JV.by === 'auto') { if (JS) JS.auto++; log('record_auto_displayed', { record_id: id, record_kind: rec.kind, tab: J.tab, reason: 'default_selection', category_filter: J.filter }); }
  }
  function selectRecord(id, via) {
    const r = allRecords().find(x => x.id === id); if (!r) return;
    const prev = J.sel, seen = JS ? JS.ids[id] || 0 : 0;
    if (JS) { JS.selected++; JS.ids[id] = seen + 1; if (seen) JS.revisits++; }
    log('record_selected', { record_id: id, record_kind: r.kind, previous_record_id: prev || null, category_filter: J.filter, via: via || 'mouse', repeat_visit: seen > 0 });
    J.selBy = 'user'; J.exit = 'another_record';
    if (JV.id === id) jViewEnd('reselected_by_user');   // the player picks the record already on the page: from here it is their view
    J.sel = id; J.edit = null;
    if (r.ext) { if (r.kind === 'EVIDENCE') EXT().opened(id, 'journal', false); else log('record_opened', { id, kind: r.kind }); }
    else if (r.kind === 'EVIDENCE' || r.kind === 'MEMORY') withDay(r.day, () => markOpened(id, 'journal')); else log('record_opened', { id, kind: r.kind });
    renderJournal('#cb-journal-title');
  }
  function saveRead() {
    const d = J.edit; if (!d || !d.worry || !d.attention || (d.worry === 'else' && !(d.words || '').trim())) return;
    const reads = readsOf(), ship = V.shipTime() || '', last = reads[reads.length - 1];
    const rec = { v: reads.length + 1, ship, t: now(), worry: d.worry, attention: d.attention, based: (d.based || []).slice(), words: (d.words || '').trim() };
    // Saving again at the same ship time: a rewrite of the SAME concern replaces the earlier wording (as before); a read
    // about a DIFFERENT concern is a new entry, so the earlier one stays in the list below. [revision 11-17, narrows the
    // pending same-time rule so that a note about one thing never erases a note about another]
    const replaced = !!(last && last.ship === ship && last.worry === d.worry);
    if (replaced) { rec.v = last.v; reads[reads.length - 1] = rec; } else reads.push(rec);
    if (JS) JS.saved++;
    log('read_saved', { version: rec.v, ship_time: ship, worry: rec.worry, attention: rec.attention, based_on: rec.based, has_own_words: !!rec.words, replaced_same_time: replaced,
      own_words: rec.words || null, revised: !!last, previous_version: last ? last.v : null, previous: last ? { v: last.v, ship: last.ship, worry: last.worry, attention: last.attention, based_on: (last.based || []).slice(), own_words: last.words || null } : null,
      decision_stage: D.route ? 'after_route' : D.revisionDecision ? 'before_route' : D.committed ? 'before_revision' : 'before_assignment' });
    J.edit = null; renderJournal('[data-jread="edit"]'); toast(t('read_saved'));
  }
  function journalClick(e) {
    const q = sel => e.target.closest(sel);
    if (e.target === el('cb-journal') || q('[data-jclose]')) return closeSheet('cb-journal');
    let n;
    if ((n = q('[data-jtab]'))) {
      const boardUnder = !board.hidden && B.mode && B.mode !== 'route';
      if (n.dataset.jtab === 'work' && boardUnder) return closeSheet('cb-journal');
      if (n.dataset.jtab === 'work' && openPlanFromJournal()) return;
      J.tab = n.dataset.jtab; J.edit = null; J.exit = 'tab_change'; if (JS) JS.tabs++; log('journal_tab', { tab: J.tab }); return renderJournal('.jb-tab.is-on');
    }
    if (q('[data-jgo]')) { const boardUnder = !board.hidden && B.mode; if (boardUnder) return closeSheet('cb-journal'); if (openPlanFromJournal()) return; J.tab = 'work'; return renderJournal('.jb-tab.is-on'); }
    if ((n = q('[data-jf]'))) { J.filter = n.dataset.jf; J.edit = null; J.exit = 'filter_change'; if (JS && !JS.filters.includes(J.filter)) JS.filters.push(J.filter); log('journal_filter', { category: J.filter }); return renderJournal(`[data-jf="${J.filter}"]`); }
    if ((n = q('[data-jview]'))) { J.view = n.dataset.jview === 'cards' ? 'cards' : 'list'; J.edit = null; J.exit = 'view_change'; log('journal_view', { view: J.view }); return renderJournal(`[data-jview="${J.view}"]`); }
    if ((n = q('[data-jcard]'))) { const id = n.dataset.jcard, rec = allRecords().find(x => x.id === id);
      const src = rec && !rec.ext ? withDay(rec.day, () => { const ev = D.evidence.find(x => x.id === id); return ev ? foundWhere(ev) : ''; }) : '';
      if (JS) JS.attachments++; return Cards.zoom(id, { title: rec ? rec.title : id, source: src, via: 'journal', art: rec && rec.ext && rec.ext.face ? rec.ext.face : null }); }
    if ((n = q('[data-jh2]'))) { if (JS) JS.attachments++; return openH2(n.dataset.jh2, 'journal'); }
    if ((n = q('[data-jrec]'))) return selectRecord(n.dataset.jrec, e.detail === 0 ? 'keyboard' : (e.pointerType === 'touch' || e.pointerType === 'pen') ? e.pointerType : 'mouse');
    if ((n = q('[data-jread]'))) {
      const a = n.dataset.jread;
      if (a === 'edit') { const r = curRead(), selRec = allRecords().find(x => x.id === J.sel);
        J.edit = r ? { worry: r.worry, attention: r.attention, based: (r.based || []).slice(), words: r.words || '' } : { worry: null, attention: null, based: selRec && selRec.kind === 'EVIDENCE' ? [selRec.id] : [], words: '' };
        J.exit = 'read_editor'; if (JS) JS.editor++; log('read_editor_open', { has_read: !!r }); return renderJournal('#cb-journal-title'); }
      if (a === 'cancel') { J.edit = null; log('read_editor_cancel', {}); return renderJournal('[data-jread="edit"]'); }
      if (a === 'save') return saveRead();
    }
    if (J.edit) {
      if ((n = q('[data-jw]'))) { J.edit.worry = n.dataset.jw; return renderJournal(`[data-jw="${n.dataset.jw}"]`); }
      if ((n = q('[data-ja]'))) { J.edit.attention = n.dataset.ja; return renderJournal(`[data-ja="${n.dataset.ja}"]`); }
      if ((n = q('[data-jb]'))) { const id = n.dataset.jb, b = J.edit.based = J.edit.based || [], i = b.indexOf(id); if (i >= 0) b.splice(i, 1); else b.push(id); return renderJournal(`[data-jb="${id}"]`); }
    }
  }
  el('cb-journal').addEventListener('click', journalClick);
  el('cb-journal').addEventListener('input', e => {
    if (!J.edit || e.target.id !== 'jr-words') return;
    J.edit.words = e.target.value;
    const d = J.edit, ok = d.worry && d.attention && (d.worry !== 'else' || d.words.trim());
    const pv = el('jr-prev'); if (pv && d.worry && d.attention) pv.textContent = readText(d);
    const sv = el('cb-journal').querySelector('[data-jread="save"]'); if (sv) sv.disabled = !ok;
  });
  function openJournal(from, silent) {
    if (!silent) {
      if (!el('cb-journal').hidden) return closeSheet('cb-journal');
      log('journal_open', { from, day: curDay }); journalOpenedAt = now(); if (Cards) Cards.seenAll();
      J.from = from; J.tab = 'records'; J.edit = null; J.sel = null; J.selBy = null; J.exit = null; jStats();
    }
    redraws['cb-journal'] = () => openJournal(from, true);
    renderJournal(silent ? null : '.jb-tab.is-on');
  }

  /* ── Decision trace (facilitators, test mode): what this player had in front of them, saved runs, seeded worlds → src/gameplay/chart.trace.js ── */
  const { openTrace, traceHooks } = window.VoyageChartParts.trace({
    C, CFG_KEY, Cards, DAYS, L, S, V, X23, allItems, cardDay, cargoText, cfg, clearRuns, closeSheet, crewName,
    el, esc, evTitle, exploreFacts, getRuns, hold2, itemId, log, manual, nameList, openTasks, routeOpt, save,
    say, sheet, shortTask, statusText, t, taskF, taskOf, withDay, world, wxSources,
    get D() { return D; }, get X() { return X; }, get curDay() { return curDay; }
  });

  // Record the hidden worlds once the session starts (facilitator data; never shown to players).
  V.onEvent(e => {
    if (e.type !== 'session_start') return;
    if (X23) log('hidden_state', Object.assign({ seed: world.seed, seed_fixed: world.seedFixed, roll: world.roll, slack_chance: X23.slackChance, hold2: world.hold2, source: world.source, knock_independent_of_hold2: !!X23.knockIndependentOfHold2 }, saved ? { restored: true } : {}));   // `restored`: the world was recorded earlier; the roll is not to be read against today's slack chance
    Object.keys(S).filter(k => k !== 'd23' && Object.keys(S[k].hidden).length).forEach(k => log('hidden_state', { day: k, hidden: S[k].hidden, knowledge: S[k].knowledge }));
  });

  window.Day23 = { get D() { return S.d23; }, world, X: X23, openTrace, openJournal, t };
  /* ── Reading side of a resume: the day states and Voyage.persistent [Save/Load stage 1 · §8.4 MRF-3] ──────────
     Neither function takes anything from its caller: what is restored is the record src/core/boot.js read and froze
     (window.VoyageBoot.save.days / .persistent). bootProblems() only looks; bootRestore() applies, once, before the
     session starts, and only if bootProblems() found nothing. The day objects are filled IN PLACE: `D`, the board and
     every listener hold the object in S[k], so replacing it would leave them on the freshly built day. No rule is run,
     nothing is logged, no card is revealed, and the hidden Hold 2 state must be the one this page was initialized with.
     Not restored here: cards, the Journal's own view state and every board (stage 2). */
  let bootRestored = false;
  let resumeUnsettled = false;   // true from bootRestore() until the resume driver reports the scene restored (flushOutbox below)
  const isPlain = o => !!o && typeof o === 'object' && !Array.isArray(o);
  /* ── Writing side [Save/Load stage 2 · §4, G1] ─────────────────────────────────────────────────────────────
     serialize() takes nothing and returns copies of what this file owns: Voyage.persistent, the hidden world in its
     canonical five fields (`hidden` and `key` are derived and never stored), every day state, and the ledger.
     A plan that has not been confirmed is a draft and is not written: such a day goes out with nobody placed (the
     counters that describe the planning so far stay, they are a record of what the player did). Nothing here is text
     in a language, a picture, a board, a timer or the log. */
  const copyOf = o => JSON.parse(JSON.stringify(o));
  const initialAssign = k => Object.fromEntries(DAYS[k].tasks.map(task => [task.id, task.pre ? task.pre.crew.slice() : (task.fixed || []).slice()]));
  function serialize() {
    const days = copyOf(S);
    Object.keys(days).forEach(k => { const d = days[k]; if (!d.committed) { d.assign = initialAssign(k); d.plan.order = []; d.plan.lastAssign = {}; d.barks = {}; } });
    return { persistent: copyOf(V.persistent), world: { seed: world.seed, seedFixed: world.seedFixed, roll: world.roll, hold2: world.hold2, source: world.source }, days, transactions: copyOf(LEDGER), outbox: copyOf(OUTBOX) };
  }
  if (V.addSaveBlocker) V.addSaveBlocker(() => (!board.hidden ? 'BOARD_OPEN' : SHEETS.some(id => !el(id).hidden) ? 'SHEET_OPEN' : guided ? 'GUIDED_REPLAY' : null));
  /* Structural checks of a recorded Day 23 and prologue [G1]: the order in which things can have happened, the ids
     the record names, agreement with the flags, the ledger and the cards recorded beside it, and (once the 17:30
     settlement is in it) the same consistency the handoff demands. Reads only. */
  function structureProblems(sv, bad) {
    const flags = isPlain(sv.engine) && isPlain(sv.engine.flags) ? sv.engine.flags : {}, P = sv.persistent;
    const allEv = {}; Object.keys(DAYS).forEach(k => Object.keys(DAYS[k].evidence || {}).forEach(id => { allEv[id] = k; }));
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    Object.keys(S).forEach(k => {
      const d = sv.days[k], x = DAYS[k]; if (!isPlain(d)) return;
      const tasks = x.tasks.map(t => t.id), crew = x.crew.map(c => c.id), isTask = v => tasks.includes(v), isCrew = v => crew.includes(v);
      const keys = (o, ok, what) => { if (isPlain(o)) Object.keys(o).forEach(v => { if (!ok(v)) bad(k + ': unknown ' + what + ' ' + v); }); };
      keys(d.lines, isTask, 'task in lines'); keys(d.results, isTask, 'task in results'); keys(d.midStatus, isTask, 'task in midStatus'); keys(d.barks, isTask, 'task in barks');
      if (isPlain(d.barks)) Object.values(d.barks).forEach(v => { if (!isCrew(v)) bad(k + ': unknown crew in barks ' + String(v)); });
      (Array.isArray(d.areas) ? d.areas : []).forEach(v => { if (!C.scenes[v]) bad(k + ': unknown scene ' + String(v)); });
      (Array.isArray(d.commitments) ? d.commitments : []).forEach(v => { if (typeof v !== 'string') bad(k + ': commitment is not an id'); });
      const ids = (Array.isArray(d.evidence) ? d.evidence : []).map(e => e && e.id);
      if (new Set(ids).size !== ids.length) bad(k + ': evidence listed twice');
      (Array.isArray(d.evidence) ? d.evidence : []).forEach(e => { if (isPlain(e) && (typeof e.t !== 'number' || !(e.type === 'EVIDENCE' || e.type === 'MEMORY'))) bad(k + ': evidence record ' + String(e.id)); if (isPlain(e) && flags['seen_' + e.id] !== true) bad(k + ': evidence ' + e.id + ' without its flag'); });
      if (isPlain(d.opened)) Object.keys(d.opened).forEach(id => { if (!Array.isArray(d.opened[id]) || d.opened[id].some(o => !isPlain(o) || typeof o.t !== 'number')) bad(k + ': opened record of ' + id); });
      (Array.isArray(d.reads) ? d.reads : []).forEach(r => { if (!isPlain(r) || typeof r.words !== 'string' || !Array.isArray(r.based)) return bad(k + ': read record'); r.based.forEach(id => { if (!allEv[id]) bad(k + ': read names unknown evidence ' + String(id)); }); });
      if (!!flags[x.committedFlag || 'plan_committed'] !== !!d.committed) bad(k + ': committed and its flag disagree');
      if (!d.committed) { if (isPlain(d.assign) && !same(d.assign, initialAssign(k))) bad(k + ': an unconfirmed plan is in the record'); if (d.mid || d.end || d.revisionDecision || d.route || d.ended) bad(k + ': results without a confirmed plan'); }
      const snap = isPlain(d.plan) ? d.plan.snapshot : null;
      if (d.committed && !x.replay && !(isPlain(snap) && isPlain(snap.assignments))) bad(k + ': confirmed plan without its snapshot');
      if (isPlain(snap) && isPlain(snap.assignments)) { keys(snap.assignments, isTask, 'task in the plan snapshot'); Object.values(snap.assignments).forEach(l => (Array.isArray(l) ? l : []).forEach(v => { if (!isCrew(v)) bad(k + ': unknown crew in the plan snapshot ' + String(v)); })); }
    });
    const d = sv.days.d23;
    if (isPlain(d) && X23) {
      const tasks = X23.tasks.map(t => t.id), crew = X23.crew.map(c => c.id);
      if (d.end && !d.mid) bad('d23: final settlement without the 14:00 settlement');
      if (d.revisionDecision && !d.mid) bad('d23: a 14:10 decision without the 14:00 settlement');
      if (d.route && !d.end) bad('d23: a route without the final settlement');
      if (d.ended && !d.route) bad('d23: ended without a route');
      if (d.mid) { if (!isPlain(d.mid) || !isPlain(d.mid.status) || !isPlain(d.midStatus) || !isPlain(d.revision) || !Array.isArray(d.mid.evidence_new)) bad('d23: 14:00 settlement record');
        else { d.mid.evidence_new.forEach(id => { if (!(X23.evidence || {})[id]) bad('d23: unknown evidence in the 14:00 settlement ' + String(id)); }); tasks.forEach(t => { if (typeof d.midStatus[t] !== 'string') bad('d23: 14:00 status of ' + t); }); } }
      const R = d.revisionDecision;
      if (R) { if (!isPlain(R) || typeof R.kept !== 'boolean') bad('d23: 14:10 decision record');
        else {
          if (!isPlain(d.revision) || d.revision.available !== true) bad('d23: a 14:10 decision that was never offered');
          if (!R.kept && (!crew.includes(R.moved) || !tasks.includes(R.to) || (R.from != null && !tasks.includes(R.from)) || (R.displaced != null && !crew.includes(R.displaced)))) bad('d23: 14:10 decision names an unknown crew member or task');
          if (!!flags.revision_kept !== R.kept || !!flags.revision_moved !== !R.kept) bad('d23: 14:10 decision and its flags disagree');
          if (!!R.reassignment_quota_used !== !!P.reassignment_used) bad('d23: reassignment allowance and the 14:10 decision disagree');
          if (!Array.isArray(d.changes) || d.changes.length !== 1) bad('d23: 14:10 decision without exactly one change record'); } }
      else { if (flags.revision_kept || flags.revision_moved) bad('d23: revision flags without a decision'); if (P.reassignment_used) bad('d23: reassignment allowance used without a decision'); if (Array.isArray(d.changes) && d.changes.length) bad('d23: change records without a decision'); }
      if (!!flags.reassignment_used !== !!P.reassignment_used) bad('d23: reassignment allowance and its flag disagree');
      const rid = d.route && d.route.id;
      if (!!flags.route_outer !== (rid === 'OUTER_PELAGIC') || !!flags.route_inner !== (rid === 'SHERRARD_SOUND')) bad('d23: route and its flags disagree');
      // the recap shown on the end card: { done, open, missing }, each a list of this day's text keys, nothing else.
      // Checked here so that a wrong one is refused, not met as an exception while the card is being rebuilt.
      if (!d.route) { if (d.recap != null) bad('d23: a recap without a committed route'); }
      else if (typeof X23.recap === 'function') { const RC = d.recap, parts = ['done', 'open', 'missing'];
        if (!isPlain(RC) || Object.keys(RC).sort().join() !== parts.slice().sort().join() || parts.some(p => !Array.isArray(RC[p]))) bad('d23: recap is not { done, open, missing }');
        else parts.forEach(p => { if (RC[p].some(k => typeof k !== 'string' || !k || !(X23.text && X23.text[k] != null))) bad('d23: recap.' + p + ' names something that is not a text key of the day'); if (new Set(RC[p]).size !== RC[p].length) bad('d23: recap.' + p + ' lists an entry twice'); }); }
      if (d.end) { const E = d.end;
        if (!isPlain(E) || !isPlain(E.status) || !isPlain(E.results) || !Array.isArray(E.commitments) || typeof E.cargo !== 'string') bad('d23: final settlement record');
        else { tasks.forEach(t => { if (typeof E.status[t] !== 'string' || E.status[t] !== (d.status || {})[t]) bad('d23: final status of ' + t + ' differs from the live status'); if (E.results[t] == null) bad('d23: no final result for ' + t); });
          if (E.cargo !== d.cargo) bad('d23: final cargo differs from the reported state');
          if (!same(E.results, d.results) || !same(E.commitments, d.commitments) || new Set(d.commitments).size !== d.commitments.length) bad('d23: final results or commitments differ from the live ones'); } }
    }
    // the ledger: only known entries, each once, and exactly what the results prove (Day 23) / allow (another day)
    const proven = provenLedger(sv.days), T = sv.transactions;
    {
      if (!Array.isArray(T) || T.some(e => !isPlain(e) || typeof e.id !== 'string' || typeof e.at_ms !== 'number' || !Number.isFinite(e.at_ms) || e.at_ms < 0)) bad('transactions: not a ledger');
      else { const got = T.map(e => e.id);
        if (new Set(got).size !== got.length) bad('transactions: an entry twice');
        proven.forEach(id => { if (!got.includes(id)) bad('transactions: ' + id + ' is in the results but not in the ledger'); });
        got.forEach(id => { if (proven.includes(id)) return; const m = /^([a-z0-9]+):settle:([A-Za-z0-9_]+)$/.exec(id);
          if (!m || m[1] === 'd23' || !sv.days[m[1]] || !sv.days[m[1]].committed) bad('transactions: ' + id + ' is in the ledger but not in the results'); });
        Object.keys(sv.days).forEach(k => { if (k !== 'd23' && isPlain(sv.days[k]) && sv.days[k].end && !got.some(id => id.indexOf(k + ':settle:') === 0)) bad('transactions: ' + k + ' is settled but no settlement is in the ledger'); }); }
    }
    // records still owed: only the Day 23 run record, only once the day has ended, at most one
    // and each owed record must be the record OF the saved Day 23: same outcome, decisions, route and world, with its
    // transaction in the ledger. Day 23 is `saved` exactly when it has ended and nothing is owed any more.
    const O = sv.outbox, d23 = sv.days.d23;
    if (!Array.isArray(O) || O.length > 1 || O.some(e => !isPlain(e) || e.kind !== 'd23_run_record' || e.txn !== TXN.end('d23') || !isPlain(e.record) || typeof e.record.run_id !== 'string' || !/^vg-[a-z0-9]+-[a-z0-9]+$/.test(e.record.run_id))) bad('outbox: not a list of owed records');
    else if (isPlain(d23)) {
      if (O.length && d23.ended !== true) bad('outbox: a run record is owed but Day 23 has not ended');
      if (!!d23.saved !== (d23.ended === true && O.length === 0)) bad('outbox: Day 23 is marked ' + (d23.saved ? 'saved' : 'not saved') + ' but ' + (O.length ? 'its run record is still owed' : 'no run record is owed'));
      if (O.length && d23.ended === true) { const r = O[0].record, W = isPlain(sv.world) ? sv.world : {};
        if (!Array.isArray(T) || !T.some(e => e && e.id === O[0].txn)) bad('outbox: the run record\'s transaction is not in the ledger');
        if (!same(r.end, d23.end)) bad('outbox: the run record\'s final settlement differs from Day 23');
        if (!same(r.mid, d23.mid)) bad('outbox: the run record\'s 14:00 settlement differs from Day 23');
        if (!same(r.revision, d23.revisionDecision)) bad('outbox: the run record\'s 14:10 decision differs from Day 23');
        if (!isPlain(r.route) || !isPlain(d23.route) || r.route.id !== d23.route.id || r.route.id !== sv.persistent.route_id) bad('outbox: the run record\'s route differs from Day 23');
        if (r.reassignment_used !== !!sv.persistent.reassignment_used) bad('outbox: the run record\'s reassignment allowance differs from the saved one');
        if (!isPlain(r.world) || r.world.hold2 !== W.hold2 || r.world.seed !== W.seed || r.world.source !== W.source) bad('outbox: the run record\'s world differs from the saved world');
        if (!same(r.assignments, ((d23.plan || {}).snapshot || {}).assignments)) bad('outbox: the run record\'s assignments differ from the confirmed plan');
        if (!same(r.recap, d23.recap)) bad('outbox: the run record\'s recap differs from the Day 23 recap');
        if (isPlain(sv.meta) ? r.voyage_id !== sv.meta.voyage_id : r.voyage_id !== undefined) bad('outbox: the run record belongs to another voyage than the save'); }
    }
    // the cards recorded beside the days: the same cards, in the same order within each day
    const K = sv.cards;
    if (isPlain(K) && Array.isArray(K.order)) {
      const listed = [].concat(...Object.keys(sv.days).map(k => (Array.isArray((sv.days[k] || {}).evidence) ? sv.days[k].evidence : []).map(e => e && e.id)));
      if (listed.slice().sort().join() !== K.order.slice().sort().join()) bad('cards: not the cards the days list');
      else Object.keys(sv.days).forEach(k => { const mine = sv.days[k].evidence.map(e => e.id); if (!same(mine, K.order.filter(id => mine.includes(id)))) bad('cards: order differs from ' + k); });
    }
  }
  /* Everything this module requires of a RECORD (days, persistent, ledger, outbox, and the cards beside the days),
     as a list of what is wrong with it. Read-only [stage 3 review, fix 7]: it reads the record it is given, the
     content, and the world this page was initialized with; it changes neither the record nor anything of the page,
     installs nothing, and logs nothing. Two callers, one list of rules:
       bootProblems()            the record the boot barrier froze (restoration; bootRestore() below asks it)
       recordProblems(record)    a record about to be PUBLISHED (the save coordinator, through the engine)
     Only bootRestore() applies a record, and it takes none: it reads the frozen boot record and nothing else. */
  function recordProblems(sv) {
    const errs = [], bad = m => { if (errs.length < 24) errs.push(m); };
    if (arguments.length !== 1 || !isPlain(sv)) return ['days: not a record'];
    if (!isPlain(sv.days)) return ['days: not an object'];
    if (!isPlain(sv.persistent)) return ['persistent: not an object'];
    // required owner blocks [stage 2 review, fix 1]: the ledger and the outbox are part of every record. A missing one
    // is refused; the ledger is never rebuilt from the results and a missing outbox is never read as "nothing owed".
    if (!Array.isArray(sv.transactions)) bad('transactions: missing');
    if (!Array.isArray(sv.outbox)) bad('outbox: missing');
    const have = Object.keys(sv.days).sort(), want = Object.keys(S).sort();
    if (JSON.stringify(have) !== JSON.stringify(want)) bad('days: expected ' + want.join(', ') + ', found ' + have.join(', '));
    want.forEach(k => {
      const d = sv.days[k], x = DAYS[k]; if (!isPlain(d)) return bad(k + ': not an object');
      // every field a freshly built day has, with the same kind of value (a null in the template may hold anything)
      const tpl = newDayStateShape(k, x);
      Object.keys(tpl).forEach(f => { const a = tpl[f], b = d[f];
        if (!(f in d)) return bad(k + '.' + f + ': missing');
        if (a === null) return;
        if (Array.isArray(a) ? !Array.isArray(b) : isPlain(a) ? !isPlain(b) : typeof a !== typeof b) bad(k + '.' + f + ': wrong kind'); });
      if (d.key !== k) bad(k + '.key');
      const tasks = x.tasks.map(t => t.id), crew = x.crew.map(c => c.id), evs = Object.keys(x.evidence || {});
      const all = (list, ok, what) => (Array.isArray(list) ? list : []).forEach(v => { if (!ok.includes(v)) bad(k + ': unknown ' + what + ' ' + String(v)); });
      if (isPlain(d.assign)) { all(Object.keys(d.assign), tasks, 'task'); if (JSON.stringify(Object.keys(d.assign).sort()) !== JSON.stringify(tasks.slice().sort())) bad(k + '.assign: tasks'); Object.values(d.assign).forEach(l => all(l, crew, 'crew')); }
      if (isPlain(d.status)) all(Object.keys(d.status), tasks, 'task');
      all(d.dispatched, crew, 'crew'); all(d.usedToday, crew, 'crew');
      (Array.isArray(d.evidence) ? d.evidence : []).forEach(e => { if (!isPlain(e) || !evs.includes(e.id) || !C.notes[e.id]) bad(k + ': unknown evidence ' + String(e && e.id)); });
      if (isPlain(d.opened)) Object.keys(d.opened).forEach(id => { if (!evs.includes(id)) bad(k + ': opened unknown evidence ' + id); });
    });
    const d23 = sv.days.d23;
    if (isPlain(d23)) {
      if (!isPlain(d23.hidden) || d23.hidden.hold2 !== world.hold2) bad('d23.hidden.hold2 differs from the world this page was initialized with');
      if (d23.route != null && (!isPlain(d23.route) || !X23.route || !(X23.route.options || []).some(o => o.id === d23.route.id))) bad('d23.route: unknown route');
      if ((sv.persistent.route_id || null) !== ((d23.route && d23.route.id) || null)) bad('persistent.route_id differs from d23.route');
    }
    if (!errs.length) { try { structureProblems(sv, bad); } catch (x) { bad('days: could not be checked (' + String(x && x.message || x) + ')'); } }
    return errs;
  }
  function bootProblems() { return BOOT ? recordProblems(BOOT) : ['no boot record']; }
  function bootRestore() {
    const no = (reason, errors) => ({ ok: false, reason, errors: errors || [] });
    if (!BOOT) return no('NO_BOOT_RECORD');
    if (V.state.started) return no('SESSION_STARTED');
    if (bootRestored) return no('ALREADY_RESTORED');
    const errs = bootProblems(); if (errs.length) return no('INVALID_DAYS', errs);
    bootRestored = true;
    const fill = (into, from) => { Object.keys(into).forEach(f => { delete into[f]; }); Object.assign(into, JSON.parse(JSON.stringify(from))); };
    Object.keys(S).forEach(k => fill(S[k], BOOT.days[k]));
    fill(V.persistent, BOOT.persistent);
    // the ledger and the outbox exactly as recorded (bootProblems has refused a record without them)
    LEDGER.length = 0; copyOf(BOOT.transactions).forEach(e => LEDGER.push({ id: e.id, at_ms: e.at_ms }));
    OUTBOX.length = 0; copyOf(BOOT.outbox).forEach(e => OUTBOX.push(e));
    resumeUnsettled = true;
    syncHud();
    return { ok: true, reason: null, errors: [] };
  }
  window.VoyageDays = { S, DAYS, useDay, withDay, openJournal, openTrace, addTrace: fn => traceHooks.push(fn), get day() { return curDay; }, bootProblems, recordProblems: function (record) { try { return arguments.length === 1 ? recordProblems(record) : ['days: not a record']; } catch (x) { return ['days: could not be checked (' + String(x && x.message || x) + ')']; } }, bootRestore,
    serialize: function () { return arguments.length ? null : serialize(); }, ledger: () => copyOf(LEDGER), outbox: () => copyOf(OUTBOX),
    // Writes what the outbox owes (the resume driver calls it once the restored session has started). Takes nothing.
    flushOutbox: function () { if (arguments.length) return; resumeUnsettled = false; flushOutbox(); },
    // [stage 3] The save coordinator calls this after a publication: obligations that publication made durable may go.
    // Unlike the line above it does not end the hold of a restore that is still under way.
    flushDurable: function () { if (!arguments.length) flushOutbox(); },
    // [stage 3 review, fix 6] read-only: what is still owed outside the save and what became of the last attempt
    outboxStatus: function () { return outboxStatus(); },
    // The committing actions as the boards call them. Each needs its own decision to be open and not yet taken, so a
    // call from anywhere else can do no more than a click could: it is refused (and says why) or it is that click.
    commands: Object.freeze({ commit: () => commit(), decideRevision: changed => decideRevision(changed === true), commitRoute: () => commitRoute(), endDay: () => endDay() }) };
})();
