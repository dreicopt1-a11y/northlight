/* dayflow.js */
/*
 * Northlight — Days 24–25: what connects the scenes to the Campaign State (Phase 4.2). Shared, route-independent code.
 * Loaded after campaign-state.js and task-lifecycle.js. It holds NO gameplay state: everything it shows is read from
 * VoyageCampaign (playerView / active) and VoyageTasks, and everything it changes goes through one of the module's
 * commands (commitDispatch / commitSettlement / commitAdvance, and the day's fixed moments commitWatch / commitNoon /
 * commitRadio). Rules live there, never here. The one thing kept outside the Campaign State is whether the Captain has
 * OPENED a filed record: a flag `opened_<EVIDENCE>` and the log event day_evidence_opened (filing is not opening).
 *
 * 1. NARRATIVE SELECTORS   Voyage.conditions.state: a line or an action may carry `if: 'state:<name>'` or
 *    `'state:<name>=<value>'` (engine.js, "Conditions and actions"). A fixed table of names over the PLAYER'S view: no
 *    expressions, no hidden world, nothing is changed or triggered by asking. Names (SEL below):
 *      playable            a Campaign State is active and has no legacy-excluded Core (asked before entering the day)
 *      day                 24 | 25
 *      h2 / h2e            Hold 2 now / when today began: NOT_INSPECTED | INSPECTED_UNRESOLVED | TOOL_SECURED_RESOLVED
 *      sc / sce            sea-chest now / when today began: RESOLVED | OPEN
 *      sc1 / sc1e          the filter stage is done now / was done when today began (true when asked without a value)
 *      h2sam               Sam is a recorded performer of the Hold 2 inspection
 *      maint               CLEARED (both inherited Cores resolved) | BACKLOG
 *      eta                 RECONCILED (work done AND an approved window: never today, DEC-02) | LOGGED | OPEN
 *      lock                FREE | LOCKED_SINGLE | LOCKED_DUAL_CHOOSE          lockdue.<TASK>   that Core is due today
 *      dispatched / settled                 today's 09:00 plan is confirmed / today's work is settled
 *      on.<CREW>           the task that person was sent to today, or RESERVE
 *      team.<TASK>         today's team on it, crew ids joined by '+' in roster order (CAPTAIN+SAM), or NONE
 *      res.<TASK>          today's settled outcome for it: RESOLVED | OPEN | DONE | NONE
 *      did.<TASK>.<STAGE>  that stage was done in today's settlement
 *      by.<TASK>           who performed an operational task today (CLAIRE | CAPTAIN | SAM), or NONE
 *      sent.<CREW>         the task the 09:00 dispatch sent that person to, or RESERVE (does not change at noon)
 *      report / obs        Sam's 10:30 report is filed today / where he saw it: SWELL_NEAR_H2 | RESERVE_PASSAGE | NONE
 *      noon / noonchoice / noondec   branch 1B applies (1B | NONE) / its choice is open / KEEP | REASSIGN | NONE
 *      recv / etacall / radioout     who holds the 11:30 radio (CLAIRE | CAPTAIN | NONE) / the arrival estimate at the
 *                          call (DONE_BEFORE_TODAY | STARTED_0900 | NOT_STARTED) / the call's outcome (B1 … | NOT_CONTACTED | NONE)
 *      arr                 what the call arranged: COORDINATION_ACCEPTED | PROVISIONAL_HOLD | NONE, or NO_CALL (no call was made)
 *      lockwas / lockchose the lock the 09:00 dispatch met, and the Core chosen under it (or NONE)
 *      seen.<EVIDENCE>     that record is filed          saw.<TASK>   today's work on it filed an observation
 *      commit.<ID>         that commitment is recorded
 *      film / filmband     sheets left (a number) / SIX_PLUS | TWO_TO_FIVE | ONE | NONE
 *      photo.<id> / photoday.<n> / canphoto.<id>   that photograph was taken / one was taken on day n / it can be taken now
 *      [Schema 6 · Sherrard Sound]  route (OUTER_PELAGIC | SHERRARD_SOUND); gull / gullphase the passage's node and phase
 *                          (NONE before H0); gullcan.<ACTION> offered now; gullmain / gullchange the latest observed check
 *                          supports the main channel / was a material change; gullwaited; transited (X0 or W0 reached);
 *                          cape (the Cape is PHYSICALLY in view: the ship is at W0) and capephoto (the Day 24 dusk photo
 *                          opportunity: W0 reached on Day 24, still Day 24) are two separate things; deck RESOLVED |
 *                          PARTIAL | OPEN | NONE; deckacc OPTIMIZED_REACH | STOWED_STANDARD | NONE; water the freshwater
 *                          plan state (UNASSIGNED … RESOLVED, NONE); waterok.<MODE>; watermode; lradio.<ID> that broadcast
 *                          is in the log; board.<TASK> on today's frozen board; handed26 the Day 26 handoff is recorded;
 *                          stageday.<TASK>.<STAGE> the day that stage was signed (NONE if not done)
 *    None of them can see the hidden world: an event nobody reported has no selector.
 * 2. ACTIONS (scene lists)
 *      { dayBoard: { opportunity: 'morning', when, title, sub, confirm, cards: { TASK: [{ if, title, body }] }, lock: {...} } }
 *                          the Today's Work board. The scene supplies ids of its own texts (content `prompts`); the board
 *                          shows the work VoyageTasks.planningView offers and commits through commitDispatch. If today's
 *                          dispatch is already in the ledger (a resume after it), the action does nothing.
 *      { daySettle: 'afternoon' }           commitSettlement, once
 *      { dayReport: { title, cards: { 'TASK:OUTCOME': promptId }, none, go } }   the day's results, read from the day log
 *      { dayAdvance: true }                 commitAdvance, once
 *      { dayWatch: '<context name>' }       commitWatch, once (10:30). Shows nothing and tells the scene nothing by itself
 *      { dayNoon: 'KEEP' | 'REASSIGN' }     commitNoon, once (the player's answer in branch 1B)
 *      { dayRadio: { first, second } | null }   commitRadio, once (the two answers; null for the silent window)
 *      { dayCard: { evidence, note, where } }   opens a filed record (a content note); refused if it is not filed
 *      { dayPhoto: '<opportunity id>' }     commitPhoto, once: the player's confirmed capture (one sheet). Never called for the player
 *      { dayWall: { title, empty, go } }    the Mess photo wall: the photographs actually taken, nothing else
 *      [Schema 6 · Sherrard Sound] { dayGull: '<ACTION>' } one step of the Gull Cut passage (commitGull; the HUD clock follows
 *      the passage); { dayScenario: true } the QA fixture `?scenario=<name>`; { dayLocalRadio: { until: 'HH:MM' } } the
 *      watch logs the broadcasts actually received up to then; { dayWater: 'NORMAL' | 'WIDER_MARGIN' } the player's
 *      confirmation of a feasible plan; { dayHandoff26: true } the Day 26 handoff record. Live values for the route's texts:
 *      `{{gullClock}}`, `{{currentShipTimeDisplay}}`, `{{gullCut…}}`, `{{water…}}`, `{{…ArrivalReserve…}}`, `{{deckActor}}`,
 *      `{{queuedCoreName}}`, `{{d25…Summary}}`: numbers from the state, words from the route's `_val_<key>` prompts.
 *    Each of the three commands is idempotent in the controller, so a list re-run after a reload repeats nothing.
 * 3. LOG   Additive events only: day_board_open, day_assign, day_unassign, day_refused, day_dispatch (with txn),
 *    day_settle (with txn), day_advance (with txn), day_report_open, day_watch (txn only: it says that 10:30 passed,
 *    never what happened), day_noon_decision, day_radio, day_evidence_opened; [Schema 6] day_gull, day_scenario, day_local_radio,
 *    day_water_plan, day_handoff_d26. No state and no hidden value.
 */
(function () {
  'use strict';
  const V = window.Voyage, K = window.VoyageCampaign, T = window.VoyageTasks;
  if (!V || !K || !T) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const zh = () => V.settings.lang !== 'en';
  const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

  /* ── 1 · selectors ─────────────────────────────────────────────────────────────────────────────── */
  const core = (v, id) => (v.cores || []).find(c => c.id === id) || null;
  const log = v => (v.daylog || {})[String(v.day)] || null;
  const entry = v => (log(v) || {}).entry || {};
  const h2 = v => { const c = core(v, 'HOLD2'); return c && c.resolved === true ? 'TOOL_SECURED_RESOLVED' : v.knowledge.hold2.inspected === true ? 'INSPECTED_UNRESOLVED' : 'NOT_INSPECTED'; };
  const scRes = v => { const c = core(v, 'SEA_CHEST'); return !!(c && c.resolved === true); };
  const sc1 = v => { const c = core(v, 'SEA_CHEST'); return !!(c && c.done.some(s => s.id === 'CLEAN_FILTER')); };
  const taskOf = (v, crew) => { const c = v.crew[crew]; if (!c || !c.today) return null; return c.today.current_task || c.today.confirmed_task || null; };
  const team = (v, task) => Object.keys(v.crew).filter(c => taskOf(v, c) === task);
  const result = (v, task) => ((log(v) || {}).results || []).find(r => r.task === task) || null;
  const lockNow = () => { const a = K.active(); return a ? T.lockState(a) : { state: 'FREE', due: [] }; };
  const noonNow = () => K.noonOptions(K.active());      // the rule is the module's; it reads Sam's filed report, never the event
  const radioNow = () => K.radioFacts(K.active());
  const SEL = {
    day: v => String(v.day),
    h2, h2e: v => entry(v).h2 || 'NOT_INSPECTED',
    sc: v => (scRes(v) ? 'RESOLVED' : 'OPEN'), sce: v => (entry(v).sc_resolved ? 'RESOLVED' : 'OPEN'),
    sc1, sc1e: v => !!entry(v).sc_stage1,
    h2sam: v => { const c = core(v, 'HOLD2'); return !!(c && c.done.some(s => s.id === 'INSPECT_SUPPORTS' && s.performers.includes('SAM'))); },
    maint: v => (h2(v) === 'TOOL_SECURED_RESOLVED' && scRes(v) ? 'CLEARED' : 'BACKLOG'),
    eta: v => { const o = (v.ops || {})['O24-ETA']; return !o || o.status !== 'DONE' ? 'OPEN' : o.result && o.result.window != null ? 'RECONCILED' : 'LOGGED'; },
    lock: () => lockNow().state,
    lockdue: (v, a) => lockNow().due.includes(a[0]),
    dispatched: v => !!(log(v) && log(v).dispatch), settled: v => !!(log(v) && log(v).settled),
    on: (v, a) => (log(v) && log(v).dispatch ? (taskOf(v, a[0]) || 'RESERVE') : 'NONE'),
    team: (v, a) => team(v, a[0]).join('+') || 'NONE',
    res: (v, a) => (result(v, a[0]) || { outcome: 'NONE' }).outcome,
    did: (v, a) => !!(result(v, a[0]) && result(v, a[0]).stages.includes(a[1])),
    by: (v, a) => ((result(v, a[0]) || {}).performers || [])[0] || 'NONE',
    sent: (v, a) => { const d = log(v) && log(v).dispatch; return !d ? 'NONE' : (d.assignments.find(x => x.crew === a[0]) || { task: 'RESERVE' }).task; },
    report: v => !!(log(v) && log(v).watch && log(v).watch.report),
    obs: v => (((log(v) || {}).watch || {}).report || { source: 'NONE' }).source,
    noon: () => noonNow().branch || 'NONE', noonchoice: () => noonNow().choice === true, noondec: () => noonNow().decided || 'NONE',
    recv: () => (radioNow() || {}).owner || 'NONE', etacall: () => (radioNow() || {}).eta_work || 'NONE',
    radioout: v => ((log(v) || {}).radio || { outcome: 'NONE' }).outcome,
    arr: v => ((log(v) || {}).radio || {}).actor ? log(v).radio.arrangement : 'NO_CALL',
    lockwas: v => ((((log(v) || {}).dispatch || {}).lock) || { state: 'FREE' }).state, lockchose: v => ((((log(v) || {}).dispatch || {}).lock) || {}).chosen || 'NONE',
    seen: (v, a) => (v.knowledge.evidence || []).some(e => e.id === a[0]),
    saw: (v, a) => !!(result(v, a[0]) && (result(v, a[0]).observed || []).length),
    commit: (v, a) => (v.commitments || []).some(c => c.id === a[0]),
    // [Schema 5] shared photography: the one inventory and the photographs actually taken
    // (these five also answer on Day 23, before a Campaign State exists: the inventory is one, whoever holds it)
    film: v => String((v.photography || {}).remaining), filmband: v => { const n = (v.photography || {}).remaining; return n >= 6 ? 'SIX_PLUS' : n >= 2 ? 'TWO_TO_FIVE' : n === 1 ? 'ONE' : 'NONE'; },
    photo: (v, a) => ((v.photography || {}).photos || []).some(x => x.id === a[0]),
    photoday: (v, a) => ((v.photography || {}).photos || []).some(x => String(x.day) === a[0]),
    canphoto: (v, a) => K.photoOfferNow(a[0]).available === true,
    // [Schema 6 · Sherrard Sound] the committed route, the Gull Cut passage and the route's own work (read-only; the rules are campaign-state.js §11–12)
    route: v => (v.route && v.route.id) || 'NONE',
    gull: () => (gullNow() || { node: 'NONE' }).node,
    gullphase: () => (gullNow() || { phase: 'NONE' }).phase,
    gullcan: (v, a) => K.gullOptions(K.active()).includes(a[0]),
    gullmain: () => !!(lastFact() && lastFact().main), gullchange: () => !!(lastFact() && lastFact().material_change),
    gullwaited: () => !!gullNow() && gullNow().waits > 0,
    transited: () => !!gullNow() && ['X0_EXIT', 'W0_CAPE_VIEW'].includes(gullNow().node),
    cape: () => K.capeView(K.active()), capephoto: () => K.capePhoto(K.active()),
    deck: () => { const D = coreNow('DECK_TIDY'); return !D ? 'NONE' : D.resolved ? 'RESOLVED' : D.stages.some(s => s.state === 'DONE') ? 'PARTIAL' : 'OPEN'; },
    deckacc: () => { const D = coreNow('DECK_TIDY'); return D && D.outcome ? D.outcome.deck_access_state : 'NONE'; },
    water: () => { const F = coreNow('FRESHWATER_PLAN'); return !F ? 'NONE' : F.plan ? F.plan.state : 'UNASSIGNED'; },
    waterok: (v, a) => { const F = coreNow('FRESHWATER_PLAN'); return !!(F && F.plan && F.plan.feasible.includes(a[0])); },
    watermode: () => { const F = coreNow('FRESHWATER_PLAN'); return F && F.plan && F.plan.confirmed ? F.plan.confirmed.mode : 'NONE'; },
    lradio: (v, a) => !!innerNow() && innerNow().radio.received.some(x => x.id === a[0]),
    board: (v, a) => { const B = (log(v) || {}).board; return !!B && B.fixed.concat(B.operational).includes(a[0]); },
    handed26: () => !!(innerNow() && innerNow().d26),
    // the day a Core stage was signed (23 … 25), NONE while it is not done
    stageday: (v, a) => { const c = coreNow(a[0]), st = c ? c.stages.find(x => x.id === a[1]) : null; return !st || st.state !== 'DONE' ? 'NONE' : String(st.day != null ? st.day : 23); }   // a stage signed after the handoff carries its day; one without came from Day 23
  };
  function innerNow() { const a = K.active(); return a && a.route_state ? a.route_state.SHERRARD_SOUND || null : null; }
  function gullNow() { return (innerNow() || {}).gull || null; }
  function lastFact() { const g = gullNow(); return g && g.evidence.length ? g.evidence[g.evidence.length - 1] : null; }
  function coreNow(id) { const a = K.active(); return (a && a.cores[id]) || null; }
  /* `playable`: a Campaign State is active (the handoff succeeded: nobody jumped straight into Day 24) and it is a normal
     game: a legacy-excluded Core (the facilitator-only "nothing loose" world) is outside the Day 24–25 rules, so such a
     voyage keeps the scenic preview and its honest end card. */
  const PHOTO_SEL = ['film', 'filmband', 'photo', 'photoday', 'canphoto'];
  const playable = () => { const a = K.active(); return !!a && !Object.values(a.cores).some(c => c.lifecycle === 'LEGACY_EXCLUDED'); };
  function select(expr) {
    if (expr === 'playable') return playable();
    if (typeof expr !== 'string') return false;
    // Before the handoff only the photography selectors have anything to read (Day 23's own inventory).
    const v = K.playerView() || (PHOTO_SEL.includes(expr.split(/[.=]/)[0]) && K.photography() ? { photography: K.photography() } : null); if (!v) return false;
    const eq = expr.indexOf('='), name = eq < 0 ? expr : expr.slice(0, eq), want = eq < 0 ? null : expr.slice(eq + 1), parts = name.split('.');
    if (!own(SEL, parts[0])) { console.warn('[dayflow] unknown selector', expr); return false; }
    let got; try { got = SEL[parts[0]](v, parts.slice(1)); } catch (x) { return false; }
    return want == null ? got === true : String(got) === want;
  }
  V.conditions.state = select;

  /* ── texts: shared labels here (both languages); a scene's own texts by id from content `prompts` ─── */
  const TXT = {
    en: { tab: 'Today’s Work', crew_h: 'The crew', free: 'Available', reserve: 'Reserve', add: '+ Assign', off_duty: 'Off Duty', off_line: 'asleep after the night watch', take_off: 'Take {name} off this task',
      at_task: '→ {task}', no_one: 'No one on this yet.', room: 'Room for one more.', locked: 'Mandatory today', choose: 'Choose one',
      sel: 'Now choose a task for {name}.', results_h: 'Work results', nothing: 'No work was assigned today.', records_h: 'Records', wall_h: 'Photo wall', wall_left: 'Film left: {n} of {of}', wall_sheet: 'Sheet {n}', wall_close: 'Back',
      jw_h: 'Today’s Work · Day {n}', jw_pre: 'Not dispatched yet. The day’s plan is made at the chart table.', jw_sent: 'Dispatched at {time}. The assignments are confirmed.', jw_done: 'Dispatched at {time}. The day’s results are filed.',
      jw_prog: 'in progress', jw_none: 'not assigned today', jw_open: 'not planned yet', jw_crew: 'Crew today', jw_ro: 'For reading only: the plan is not changed from the Journal.', jw_no_task: 'no primary task',
      jr_day: 'Day {n}', jr_dispatch: 'Today’s work confirmed', jr_reserve: 'Reserve', jr_nobody: 'Nobody', jr_arr_SAM_RESERVE_PASSAGE: 'Asked while in Reserve: pass the Hold 2 companionway this morning (not an assignment)',
      jr_filed: 'Filed {time} · {name}', jr_passage_SWELL_NEAR_H2: 'seen during the swell watch near Hold 2', jr_passage_RESERVE_PASSAGE: 'seen while passing the Hold 2 companionway, as asked', jr_passage_H2_TOOL_WORK: 'seen during tool work in Hold 2', jr_passage_NIGHT_WATCH: 'reported at the morning handover; seen from the wheelhouse on the night watch, about {at}',
      jr_noon_KEEP: 'Noon: the plan is kept', jr_noon_REASSIGN: 'Noon: Marek reassigned to Hold 2', jr_noon_keep_l: 'Marek stays on the sea-chest.', jr_noon_re_l: 'Marek leaves the sea-chest after the filter stage (signed {a}) and goes to Hold 2 ({b}).', jr_noon_basis: 'Decided on',
      jr_out_RESOLVED: 'completed', jr_out_OPEN: 'still open', jr_out_DONE: 'done', jr_by: 'Done by', jr_radio: 'Northlight Station · 11:30 radio window', jr_operator: 'On the radio', jr_eta_at: 'Arrival estimate at the call',
      jr_eta_STARTED_0900: 'Review started at 09:00, not finished at the call', jr_eta_NOT_STARTED: 'Passage not reviewed', jr_made_by: 'Promised by', jr_pending: 'Open', jr_lock: 'Mandatory assignment',
      NOT_QUALIFIED: '{name} is not qualified for this work.', CAPACITY_EXCEEDED: 'This task has no place left.', NEEDS_ONE_OF_UNMET: 'This team cannot start the work: it needs {who}.', SPECIALIST_REQUIRED: 'The work that is left here needs {who}.',
      PRIMARY_ASSIGNMENT_USED: '{name} already has today’s primary task.', MANDATORY_ASSIGNMENT_REQUIRED: 'Marek’s place on this task is fixed today.', MANDATORY_CHOICE_REQUIRED: 'Choose which task Marek takes first.', REFUSED: 'That assignment is not possible.' },
    zh: { tab: '今天的工作', crew_h: '船员', free: '可安排', reserve: '预备', add: '+ 安排', off_duty: '休息中', off_line: '值完夜班在睡觉', take_off: '把 {name} 从这项任务撤下',
      at_task: '→ {task}', no_one: '还没有人去。', room: '还可以再去一个人。', locked: '今天必须安排', choose: '请选一项',
      sel: '现在给 {name} 选一项任务。', results_h: '工作结果', nothing: '今天没有安排工作。', records_h: '记录', wall_h: '照片墙', wall_left: '相纸还剩 {n} 张（共 {of} 张）', wall_sheet: '第 {n} 张', wall_close: '返回',
      jw_h: '今天的工作 · 第 {n} 天', jw_pre: '还没有派工。当天的安排在海图桌上做。', jw_sent: '{time} 已派工。安排已确认。', jw_done: '{time} 已派工。当天的结果已归档。',
      jw_prog: '进行中', jw_none: '今天没有安排人', jw_open: '尚未安排', jw_crew: '今天的船员', jw_ro: '仅供查看：在航海日志里不能改动安排。', jw_no_task: '没有主要任务',
      jr_day: '第 {n} 天', jr_dispatch: '当天工作已确认', jr_reserve: '预备', jr_nobody: '无人', jr_arr_SAM_RESERVE_PASSAGE: '留作预备时受托：上午经过一趟 2 号货舱通道（不是派工）',
      jr_filed: '{time} 归档 · {name}', jr_passage_SWELL_NEAR_H2: '在 2 号货舱附近记录涌浪时看到', jr_passage_RESERVE_PASSAGE: '按安排经过 2 号货舱通道时看到', jr_passage_H2_TOOL_WORK: '在 2 号货舱做工具加固时看到', jr_passage_NIGHT_WATCH: '早晨交班时报告；夜间值班时在驾驶台看到，约 {at}',
      jr_noon_KEEP: '正午：维持原计划', jr_noon_REASSIGN: '正午：改派 Marek 去 2 号货舱', jr_noon_keep_l: 'Marek 继续做海底门。', jr_noon_re_l: 'Marek 做完滤网阶段（{a} 签字）后离开海底门，去 2 号货舱（{b}）。', jr_noon_basis: '依据',
      jr_out_RESOLVED: '已完成', jr_out_OPEN: '仍未完成', jr_out_DONE: '已做', jr_by: '执行', jr_radio: 'Northlight 研究站 · 11:30 通联窗口', jr_operator: '通话人', jr_eta_at: '通话时的到港估算',
      jr_eta_STARTED_0900: '09:00 开始核对，通话时还没做完', jr_eta_NOT_STARTED: '航程尚未核对', jr_made_by: '承诺人', jr_pending: '未了', jr_lock: '强制派工',
      NOT_QUALIFIED: '{name} 做不了这项工作。', CAPACITY_EXCEEDED: '这项任务没有空位了。', NEEDS_ONE_OF_UNMET: '这几个人开不了工：需要 {who}。', SPECIALIST_REQUIRED: '剩下的工作需要 {who}。',
      PRIMARY_ASSIGNMENT_USED: '{name} 今天已经有主要任务了。', MANDATORY_ASSIGNMENT_REQUIRED: 'Marek 今天必须留在这项任务上。', MANDATORY_CHOICE_REQUIRED: '请先选 Marek 今天做哪一项。', REFUSED: '不能这样安排。' }
  };
  const tx = (k, vars) => { let s = (zh() && TXT.zh[k]) || TXT.en[k] || k; Object.keys(vars || {}).forEach(n => { s = s.replace('{' + n + '}', vars[n]); }); return s; };
  // a scene's own text, by its id in content `prompts` (route files own theirs)
  /* [Schema 6] Both routes' files are loaded, so a text found by its ending (`_jr_<key>`, `_photo_<id>`, `_val_<key>`) is
     taken from the COMMITTED route's own prompts; another route's text is never shown. Before a route is committed
     (Day 23) the first match is used, as before. */
  const ROUTE_PREFIX = { OUTER_PELAGIC: 'outer_', SHERRARD_SOUND: 'inner_' };
  const routePrefix = () => { const a = K.active(); return a && a.voyage.route && a.voyage.route.id ? ROUTE_PREFIX[a.voyage.route.id] || null : null; };
  const routeKey = keys => { const p = routePrefix(), other = k => Object.values(ROUTE_PREFIX).some(q => q !== p && k.startsWith(q));
    return (p && keys.find(k => k.startsWith(p))) || keys.find(k => !p || !other(k)) || null; };
  const P = id => { if (!id) return ''; const z = zh() && V.i18n.zh && V.i18n.zh.prompts ? V.i18n.zh.prompts[id] : null; return z || (V.content.prompts || {})[id] || ''; };
  const CREW = () => ((V.content.days || {}).d23 || {}).crew || [];
  const crewDef = id => CREW().find(c => c.id === id) || { id, name: id, color: '#999', role: '' };
  const crewName = id => crewDef(id).name;
  const crewRole = id => { const z = zh() && V.i18n.zh && V.i18n.zh.days && V.i18n.zh.days.d23 && V.i18n.zh.days.d23.crew ? V.i18n.zh.days.d23.crew[id] : null; return (z && z.role) || crewDef(id).role || ''; };
  const glyph = c => `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="14" r="8" fill="${c.color}"/><path d="M5,40 Q6,24 20,23 Q34,24 35,40 Z" fill="${c.color}"/></svg>`;
  const pick = list => (list || []).find(x => !x.if || V.test(x.if)) || null;      // the first variant whose condition holds

  /* ── 2 · the board ─────────────────────────────────────────────────────────────────────────────── */
  let host = null;
  function mount() {
    if (host) return host;
    host = document.createElement('div'); host.className = 'cb db'; host.id = 'db'; host.hidden = true;
    host.setAttribute('role', 'dialog'); host.setAttribute('aria-modal', 'true'); host.setAttribute('aria-labelledby', 'db-title'); host.dataset.paper = '1'; host.dataset.mode = 'plan';
    const cb = document.getElementById('cb'); (cb && cb.parentNode ? cb.parentNode : document.body).appendChild(host);
    return host;
  }
  function place() {
    const h = document.getElementById('hud'), b = h ? Math.max(0, Math.round(h.getBoundingClientRect().bottom + 6)) : 0;
    document.documentElement.style.setProperty('--hud-b', b + 'px'); if (h) h.classList.add('jb-over');
  }
  const unplace = () => { const h = document.getElementById('hud'); if (h && document.getElementById('cb') && document.getElementById('cb').hidden) h.classList.remove('jb-over'); };

  function openBoard(cfg) {
    return new Promise(resolve => {
      const el = mount(), B = { plan: {}, arr: {}, sel: null, msg: null, busy: false, opened: performance.now() };
      const state = () => K.active(), pv = () => T.planningView(state());
      const lock = pv().lock;
      if (lock.state === 'LOCKED_SINGLE') B.plan[lock.crew] = lock.due[0];                 // the assignment is made for the Captain; confirming dispatches it
      const assignments = () => Object.keys(B.plan).map(c => ({ crew: c, task: B.plan[c] }));
      // Reserve arrangements the module offers today AND this scene has texts for. Off until asked; one that needs a
      // person in Reserve is dropped the moment that person is given a task.
      const offered = () => K.arrangementsOn(state().voyage.day).filter(a => (cfg.arrangements || {})[a.id]);
      const arranged = () => offered().filter(a => B.arr[a.id] && !B.plan[a.crew]).map(a => a.id);
      const check = () => T.validatePlan(state(), { day: state().voyage.day, assignments: assignments() });
      const lockedCrew = c => lock.state !== 'FREE' && c === lock.crew;
      const refusal = e => tx(own(TXT.en, e.code) ? e.code : 'REFUSED', { name: e.crew ? crewName(e.crew) : '', who: String(e.detail || '').split(',').map(crewName).join(' / ') });
      function tryAssign(c, task) {
        const prev = B.plan[c]; B.plan[c] = task;
        const v = check(), bad = v.errors.filter(e => (e.crew === c && e.task === task) || (e.crew == null && e.task === task));
        if (bad.length) { if (prev) B.plan[c] = prev; else delete B.plan[c]; B.msg = { task, text: refusal(Object.assign({}, bad[0], { crew: c })) }; V.log.log('day_refused', { crew: c, task, reason: bad[0].code }); return false; }
        B.msg = null; V.log.log('day_assign', { crew: c, task, from: prev || null }); return true;
      }
      function render() {
        const view = pv(), v = check(), cards = cfg.cards || {};
        const chip = (c, fixed) => { const d = crewDef(c); return `<span class="cb-chip${fixed ? ' is-locked' : ''}" style="--c:${d.color}">${glyph(d)}<span>${esc(d.name)}</span>${fixed ? '' : `<button type="button" class="cb-x" data-remove="${c}" aria-label="${esc(tx('take_off', { name: d.name }))}">×</button>`}</span>`; };
        const tasks = view.work.map(w => {
          const card = pick(cards[w.task_id]) || {}, on = Object.keys(B.plan).filter(c => B.plan[c] === w.task_id), cap = w.requirements.capacity, due = lock.due.includes(w.task_id);
          let slots = '';
          for (let i = 0; i < cap; i++) slots += on[i] ? `<div class="cb-slot is-filled${lockedCrew(on[i]) && lock.state === 'LOCKED_SINGLE' ? ' is-locked' : ''}" data-task="${esc(w.task_id)}" data-slot="${i}">${chip(on[i], lockedCrew(on[i]) && lock.state === 'LOCKED_SINGLE')}</div>`
            : `<button type="button" class="cb-slot is-open" data-task="${esc(w.task_id)}" data-slot="${i}" aria-label="${esc(tx('add'))}"><span>${esc(tx('add'))}</span></button>`;
          const note = due ? `<p class="cb-meta db-lock">${esc(tx('locked'))}${lock.state === 'LOCKED_DUAL_CHOOSE' ? ' · ' + esc(tx('choose')) : ''}</p>` : '';
          const why = B.msg && B.msg.task === w.task_id ? `<p class="cb-why" role="status">${esc(B.msg.text)}</p>` : '';
          const count = !on.length ? `<p class="cb-none"><b>${esc(tx('no_one'))}</b></p>` : cap > 1 && on.length < cap ? `<p class="cb-meta">${esc(tx('room'))}</p>` : '';
          return `<article class="cb-task${due ? ' is-target' : ''}" data-task-card="${esc(w.task_id)}">
            <div class="cb-task-top"><div><h3>${esc(P(card.title) || w.task_id)}</h3></div><span class="cb-status ${on.length ? 's-ok' : 's-none'}">${esc(on.length ? (zh() ? '已安排' : 'Assigned') : (zh() ? '未安排' : 'Unassigned'))}</span></div>
            <p class="cb-desc">${esc(P(card.body))}</p>${note}<div class="cb-slots">${slots}</div>${count}${why}</article>`;
        }).join('');
        const L = cfg.lock || {}, notice = lock.state === 'LOCKED_SINGLE' ? `<p class="jb-box db-notice" data-lock="single">${esc(P(L.single))}</p>`
          : lock.state === 'LOCKED_DUAL_CHOOSE' ? `<div class="jb-box db-notice" data-lock="dual"><p>${esc(P(L.dual))}</p><div class="db-choose">${lock.due.map(id => `<button type="button" class="cb-btn${B.plan[lock.crew] === id ? ' primary' : ' ghost'}" data-choose="${esc(id)}" aria-pressed="${B.plan[lock.crew] === id}">${esc(P((L.choose || {})[id]) || id)}</button>`).join('')}</div></div>` : '';
        const crew = view.crew.filter(c => c.assignable).map(c => { const d = crewDef(c.id), at = B.plan[c.id], fixed = lockedCrew(c.id), card = at ? pick(cards[at]) || {} : null;
          const where = at ? tx('at_task', { task: P(card.title) || at }) : tx('free');
          return `<button type="button" class="cb-crew${B.sel === c.id ? ' is-sel' : ''}${fixed ? '' : ' is-movable'}${at ? ' is-placed' : ''} s-${at ? 'plan' : 'avail'}" data-crew="${c.id}" style="--c:${d.color}" ${fixed ? 'aria-disabled="true"' : ''} aria-pressed="${B.sel === c.id}">
            <span class="cb-crew-pic" aria-hidden="true">${glyph(d)}</span><span class="cb-crew-body"><b class="cb-crew-n">${esc(d.name)}</b><span class="cb-crew-tags">${String(crewRole(c.id)).split(/\s*·\s*/).filter(Boolean).map(x => `<i>${esc(x)}</i>`).join('')}</span></span><span class="cb-crew-where">${esc(where)}</span></button>`; }).join('');
        const off = view.crew.filter(c => !c.assignable).map(c => `<p class="jb-off"><b>${esc(crewName(c.id))}</b> · ${esc(tx('off_duty'))} · ${esc(tx('off_line'))}</p>`).join('');
        const first = v.errors[0], foot = B.sel ? tx('sel', { name: crewName(B.sel) }) : first && /^MANDATORY/.test(first.code) ? tx(first.code) : '';
        el.innerHTML = `<div class="jb">
          <nav class="jb-tabs" aria-label="${esc(tx('tab'))}"><button type="button" class="jb-tab is-on" aria-current="page">${esc(tx('tab'))}</button></nav>
          <div class="jb-frame"><div class="jb-paper">
            <section class="jb-left">
              <div class="jb-headrow"><div><p class="cb-when">${esc(P(cfg.when))}</p><h1 id="db-title" tabindex="-1">${esc(P(cfg.title) || tx('tab'))}</h1><p class="cb-sub">${esc(P(cfg.sub))}</p></div></div>
              ${notice}
              <section class="cb-tasks" aria-label="${esc(tx('tab'))}">${tasks}</section>
              <footer class="cb-foot is-left"><p class="cb-msg" aria-live="polite">${esc(foot)}</p><button type="button" class="cb-btn primary" data-act="confirm"${v.ok && !B.busy ? '' : ' disabled'}>${esc(P(cfg.confirm) || 'Confirm')}</button></footer>
            </section>
            <section class="jb-right">
              <h2 class="jb-h">${esc(tx('crew_h'))}</h2>
              <section class="cb-crewbar" aria-label="${esc(tx('crew_h'))}">${crew}</section>
              ${off}
              <div class="jb-box"><h3>${esc(tx('reserve'))}</h3><p>${esc(view.crew.filter(c => c.assignable && !B.plan[c.id]).map(c => crewName(c.id)).join(' · ') || '—')}</p>
                ${offered().filter(a => !B.plan[a.crew]).map(a => { const on = arranged().includes(a.id), t = cfg.arrangements[a.id]; return `<div class="db-arr"><button type="button" class="cb-btn ${on ? 'primary' : 'ghost'}" data-arr="${esc(a.id)}" aria-pressed="${on}">${esc(P(t.label))}</button><p class="cb-meta">${esc(P(t.note))}</p></div>`; }).join('')}</div>
            </section>
          </div></div></div>`;
      }
      function onClick(e) {
        const q = s => e.target.closest(s);
        if (performance.now() - B.opened < 350 || B.busy) return;
        let n;
        if ((n = q('[data-remove]'))) { const c = n.dataset.remove; if (!lockedCrew(c) || lock.state !== 'LOCKED_SINGLE') { V.log.log('day_unassign', { crew: c, task: B.plan[c] }); delete B.plan[c]; B.msg = null; } return render(); }
        if ((n = q('[data-arr]'))) { const a = n.dataset.arr; B.arr[a] = !B.arr[a]; V.log.log('day_arrangement', { id: a, on: !!B.arr[a] }); return render(); }
        if ((n = q('[data-choose]'))) { tryAssign(lock.crew, n.dataset.choose); B.sel = null; return render(); }
        if ((n = q('[data-crew]'))) { const c = n.dataset.crew; if (lockedCrew(c)) return; B.sel = B.sel === c ? null : c; B.msg = null; return render(); }
        if ((n = q('button.cb-slot[data-task]'))) { if (!B.sel) return; if (tryAssign(B.sel, n.dataset.task)) B.sel = null; return render(); }
        if ((n = q('[data-act="confirm"]'))) {
          const v = check(); if (!v.ok) return render();
          B.busy = true;
          const r = K.commitDispatch(cfg.opportunity || 'morning', { assignments: assignments(), arrangements: arranged() });
          if (!r.ok || (r.status !== 'applied' && r.reason !== 'ALREADY_APPLIED')) { B.busy = false; B.msg = null; V.log.log('day_refused', { crew: null, task: null, reason: r.reason }); return render(); }
          V.log.log('day_dispatch', { day: state().voyage.day, opportunity: cfg.opportunity || 'morning', txn: r.txn, assignments: assignments(), reserve: (r.dispatch && r.dispatch.free) || [], arrangements: arranged(), lock: lock.state, board_ms: Math.round(performance.now() - B.opened) });
          el.removeEventListener('click', onClick); el.hidden = true; el.innerHTML = ''; unplace(); resolve(r);
        }
      }
      el.addEventListener('click', onClick);
      place(); render(); el.hidden = false; el.scrollTop = 0;
      const h = el.querySelector('#db-title'); if (h) h.focus({ preventScroll: true });
      V.log.log('day_board_open', { day: state().voyage.day, opportunity: cfg.opportunity || 'morning', lock: lock.state });
    });
  }

  /* ── the day's results: read from the day log, in the order they were settled ────────────────────── */
  function openReport(cfg) {
    return new Promise(resolve => {
      const el = mount(), v = K.playerView(), L = (v.daylog || {})[String(v.day)] || { results: [] }, cards = cfg.cards || {};
      const rows = L.results.map(r => { const d = r.team.map(crewName).join(' · ');
        return `<article class="cb-task" data-result="${esc(r.task)}" data-outcome="${esc(r.outcome)}"><div class="cb-task-top"><div><span class="cb-code">${esc(r.time)}</span><h3>${esc(P((cfg.titles || {})[r.task]) || r.task)}</h3></div><span class="cb-status s-${r.outcome === 'OPEN' ? 'pending' : 'completed'}">${esc(d)}</span></div>
          <p class="cb-desc">${esc(P(cards[r.task + ':' + r.outcome]))}</p></article>`; }).join('');
      // records filed so far that this page may open again (a scene lists them; only the filed ones are shown)
      const recs = (cfg.records || []).filter(r => (v.knowledge.evidence || []).some(e => e.id === r.evidence));
      const recBox = recs.length ? `<div class="jb-box db-recs"><h3>${esc(tx('records_h'))}</h3>${recs.map(r => `<button type="button" class="cb-ev-chip" data-rec="${esc(r.evidence)}">${esc(P(r.label) || r.evidence)}</button>`).join('')}</div>` : '';
      el.dataset.mode = 'report_end';
      el.innerHTML = `<div class="jb"><nav class="jb-tabs"><button type="button" class="jb-tab is-on" aria-current="page">${esc(tx('tab'))}</button></nav>
        <div class="jb-frame"><div class="jb-paper"><section class="jb-left">
          <div class="jb-headrow"><div><p class="cb-when">${esc(fillLive(P(cfg.when)))}</p><h1 id="db-title" tabindex="-1">${esc(P(cfg.title) || tx('results_h'))}</h1></div></div>
          <section class="cb-tasks db-results">${rows || `<p class="cb-none"><b>${esc(P(cfg.none) || tx('nothing'))}</b></p>`}</section>
          <footer class="cb-foot is-left"><p class="cb-msg"></p><button type="button" class="cb-btn primary" data-act="go">${esc(P(cfg.go) || 'Continue')}</button></footer>
        </section><section class="jb-right"><h2 class="jb-h">${esc(tx('reserve'))}</h2><p class="jb-sub">${esc(((L.dispatch || {}).reserve || []).map(crewName).join(' · ') || '—')}</p>${recBox}</section></div></div></div>`;
      const opened = performance.now();
      const onClick = e => { const rb = e.target.closest('[data-rec]'); if (rb && performance.now() - opened >= 350) { const r = recs.find(x => x.evidence === rb.dataset.rec); if (r) openCard({ evidence: r.evidence, note: r.note, where: 'report' }); return; }
        if (!e.target.closest('[data-act="go"]') || performance.now() - opened < 350) return; el.removeEventListener('click', onClick); el.hidden = true; el.innerHTML = ''; el.dataset.mode = 'plan'; unplace(); resolve(); };
      el.addEventListener('click', onClick); place(); el.hidden = false; el.scrollTop = 0;
      const h = el.querySelector('#db-title'); if (h) h.focus({ preventScroll: true });
      V.log.log('day_report_open', { day: v.day, results: L.results.map(r => [r.time, r.task, r.outcome]) });
    });
  }

  /* ── a filed record, opened: the content note that holds its text. Filing is the Campaign State's (the transaction
     that made it); whether the Captain has opened it is the player's own fact, kept as a flag and in the log. ──── */
  async function openCard(o) {
    const v = K.playerView(); if (!v || !o || !o.evidence || !o.note || !(v.knowledge.evidence || []).some(e => e.id === o.evidence)) return false;
    const key = 'opened_' + o.evidence, first = !V.state.flags[key];
    V.state.flags[key] = true;
    V.log.log('day_evidence_opened', { id: o.evidence, where: o.where || 'scene', first, day: v.day });
    const board = host && !host.hidden; if (board) host.style.visibility = 'hidden';       // the note is drawn by the scene layer, under the board
    try { await V.run([{ note: o.note }]); } finally { if (board) host.style.visibility = ''; }
    return true;
  }

  /* ── the Mess photo wall (Schema 5): the photographs in the Campaign State, in the order they were taken. A print
     shows its caption (the route's prompt ending in `_photo_<opportunity id>`), its day and its sheet. PROVISIONAL
     LOOK: no photo illustrations exist yet, so a print is a framed caption. Nothing is shown that was not taken. ──── */
  const PX = key => { const k = routeKey(Object.keys(V.content.prompts || {}).filter(x => x.endsWith('_' + key))); return k ? P(k) : ''; };
  function openWall(cfg) {
    return new Promise(resolve => {
      const el = mount(), v = K.playerView() || { day: 23 }, ph = K.photography() || { photos: [], remaining: 0, initial: 0 };
      // [11-30] A print's picture: the opportunity's own `art` (content `photos: { <id>: { …, art: '<image path>' } }`), a
      // square picture shown in the print's white frame. Until one is supplied the print is the framed caption alone.
      const pic = x => { const a = ((V.content.photos || {})[x.id] || {}).art; return typeof a === 'string' && a ? `<img class="db-print-img" src="${esc(a)}" alt="" width="640" height="640" loading="lazy">` : ''; };
      const prints = ph.photos.map(x => `<article class="cb-task db-print${pic(x) ? ' has-pic' : ''}" data-photo="${esc(x.id)}">${pic(x)}<div class="cb-task-top"><div><span class="cb-code">${esc(tx('jr_day', { n: x.day }))}</span><h3>${esc(PX('photo_' + x.id) || x.id)}</h3></div><span class="cb-status s-completed">${esc(tx('wall_sheet', { n: x.sheet }))}</span></div></article>`).join('');
      el.dataset.mode = 'wall';
      el.innerHTML = `<div class="jb"><nav class="jb-tabs"><button type="button" class="jb-tab is-on" aria-current="page">${esc(tx('wall_h'))}</button></nav>
        <div class="jb-frame"><div class="jb-paper"><section class="jb-left">
          <div class="jb-headrow"><div><p class="cb-when">${esc(tx('wall_left', { n: ph.remaining, of: ph.initial }))}</p><h1 id="db-title" tabindex="-1">${esc(P(cfg.title) || tx('wall_h'))}</h1></div></div>
          <section class="cb-tasks db-results db-wall">${prints || `<p class="cb-none"><b>${esc(P(cfg.empty))}</b></p>`}</section>
          <footer class="cb-foot is-left"><p class="cb-msg"></p><button type="button" class="cb-btn primary" data-act="go">${esc(P(cfg.go) || tx('wall_close'))}</button></footer>
        </section><section class="jb-right"></section></div></div></div>`;
      const opened = performance.now();
      const onClick = e => { if (!e.target.closest('[data-act="go"]') || performance.now() - opened < 350) return; el.removeEventListener('click', onClick); el.hidden = true; el.innerHTML = ''; el.dataset.mode = 'plan'; unplace(); resolve(); };
      el.addEventListener('click', onClick); place(); el.hidden = false; el.scrollTop = 0;
      const h = el.querySelector('#db-title'); if (h) h.focus({ preventScroll: true });
      V.log.log('photo_wall_open', { day: v.day, photos: ph.photos.map(x => x.id), remaining: ph.remaining });
    });
  }

  /* ── the Journal's records for the days after the handoff (chart.js draws them: window.VoyageJournalExt) ──────────
     Built from the PLAYER'S VIEW only, so an event nobody reported cannot appear: there is nothing here to read it
     from. One record per thing on record: the confirmed dispatch, each filed evidence record (with who saw it, when
     and how), the noon decision, each settled result (with who did the work), the 11:30 call, each commitment.
     Nothing is stored here: after a restore the same state gives the same records, each once.
     Texts: the route's prompts ending in `_jr_<key>` and its notes that name an `evidence` id. */
  const PJ = key => { const want = '_jr_' + String(key).toLowerCase().replace(/-/g, '_'), k = routeKey(Object.keys(V.content.prompts || {}).filter(x => x.endsWith(want))); return k ? P(k) : ''; };
  const noteOf = ev => { const N = V.content.notes || {}, id = Object.keys(N).find(k => N[k] && N[k].evidence === ev); if (!id) return null; const z = (zh() && V.i18n.zh && V.i18n.zh.notes && V.i18n.zh.notes[id]) || {}; return Object.assign({ id }, N[id], z); };
  const JCAT = { HOLD2: 'cargo', SEA_CHEST: 'eng', 'O24-ETA': 'route', 'D24-SWELL': 'weather', 'O25-RECV': 'route' };
  const names = list => (list || []).map(crewName).join(zh() ? '、' : ', ');
  /* A report's illustration: the route's art file may bind a picture to a result by what the result IS
     (`report: { task, outcome, stages?, performers? }` on its VOYAGE_ROUTE_CARD_ART entry). It is shown only on a result
     that matches every term given, so a picture never claims a completion, a stage or a person the record does not. */
  const sameList = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => x === b[i]);
  function reportFace(r) {
    const R = window.VOYAGE_ROUTE_CARD_ART || {};
    return Object.keys(R).find(k => { const w = R[k].report; return !!w && w.task === r.task && w.outcome === r.outcome && (!w.stages || sameList(w.stages, r.stages || [])) && (!w.performers || sameList(w.performers, r.performers || [])); }) || null;
  }
  function journalGroups() { const v = K.playerView(); return !v ? [] : Object.keys(v.daylog || {}).map(Number).sort((a, b) => b - a).map(n => ({ key: 'c' + n, label: tx('jr_day', { n }) })); }
  function journalRecords() {
    const v = K.playerView(); if (!v) return [];
    const out = [], evTitle = id => (noteOf(id) || {}).title || id;
    Object.keys(v.daylog || {}).map(Number).sort((a, b) => b - a).forEach(n => {
      const L = v.daylog[n], key = 'c' + n, rs = [], dl = tx('jr_day', { n });
      const push = o => rs.push(Object.assign({ day: key, sec: [], isNew: false }, o, { ext: Object.assign({ day: dl }, o.ext) }));
      const d = L.dispatch;
      if (d) push({ id: key + ':dispatch', kind: 'DECISION', cat: 'crew', ship: d.time, title: tx('jr_dispatch'), ext: { lines: d.assignments.map(a => ({ b: PJ('task_' + a.task) || a.task, t: crewName(a.crew) }))
        .concat([{ b: tx('jr_reserve'), t: names(d.reserve) || '—' }], (d.arrangements || []).map(a => ({ b: crewName(a.crew), t: tx('jr_arr_' + a.id) })), d.lock && d.lock.state !== 'FREE' ? [{ b: tx('jr_lock'), t: 'Marek · ' + (PJ('task_' + d.lock.chosen) || d.lock.chosen) }] : []) } });
      (v.knowledge.evidence || []).filter(e => e.day === n && noteOf(e.id)).forEach(e => { const nt = noteOf(e.id);
        push({ id: e.id, kind: 'EVIDENCE', cat: e.origin === 'WATCH' ? 'weather' : 'cargo', ship: e.time, title: nt.title || e.id, isNew: !V.state.flags['opened_' + e.id],
          ext: { src: tx('jr_filed', { time: e.time, name: crewName(e.actor) }) + (TXT.en['jr_passage_' + e.source] ? (zh() ? '，' : ', ') + tx('jr_passage_' + e.source, { at: e.observed_at || '' }) : ''), doc: { style: nt.style, heading: nt.heading, text: nt.text } } }); });
      if (L.noon) push({ id: key + ':noon', kind: 'DECISION', cat: 'crew', sec: ['cargo', 'eng'], ship: L.noon.time, title: tx('jr_noon_' + L.noon.choice),
        ext: { lines: [{ t: L.noon.choice === 'REASSIGN' ? tx('jr_noon_re_l', { a: L.noon.handover.stage_signed_at, b: L.noon.handover.transfer_at }) : tx('jr_noon_keep_l') }],
          attached: L.watch && L.watch.report ? [{ id: L.watch.report.evidence, title: evTitle(L.watch.report.evidence) }] : [] } });
      if (L.radio) { const R = L.radio, at = R.eta_at_call || {};
        push({ id: key + ':radio', kind: 'REPORT', cat: 'route', ship: R.time, title: tx('jr_radio'), ext: { lines: [{ b: tx('jr_operator'), t: R.actor ? crewName(R.actor) : tx('jr_nobody') }, { t: PJ('radio_' + (R.actor ? R.arrangement : 'NOT_CONTACTED')) },
          { b: tx('jr_eta_at'), t: at.eta_work === 'DONE_BEFORE_TODAY' ? PJ('res_O24-ETA_DONE') : tx('jr_eta_' + at.eta_work) }] } });
        (v.commitments || []).filter(c => c.source && c.source.day === n && PJ('commit_' + c.id)).forEach(c => push({ id: key + ':com:' + c.id, kind: 'COMMIT', cat: 'route', ship: R.time, title: PJ('commit_' + c.id), ext: { lines: [{ b: tx('jr_made_by'), t: crewName(c.source.by) }, { t: tx('jr_pending') }] } })); }
      (L.results || []).forEach(r => push({ id: key + ':res:' + r.task + ':' + r.time, kind: 'REPORT', cat: JCAT[r.task] || null, ship: r.time, title: (PJ('task_' + r.task) || r.task) + ' · ' + tx('jr_out_' + r.outcome),
        ext: { lines: [{ b: tx('jr_by'), t: names(r.performers) || '—' }, { t: PJ('res_' + r.task + '_' + r.outcome + '_d' + n) || PJ('res_' + r.task + '_' + r.outcome) }].filter(l => l.t),
          attached: (r.observed || []).map(id => ({ id, title: evTitle(id) })), face: reportFace(r) } }));
      rs.map((r, i) => [r, i]).sort((a, b) => (a[0].ship < b[0].ship ? -1 : a[0].ship > b[0].ship ? 1 : a[1] - b[1])).forEach(x => out.push(x[0]));
    });
    return out;
  }
  /* The Journal's "Today's Work" page after the handoff: the CURRENT day of the Campaign State, for reading only. Before
     the dispatch: the work on offer, nobody on it. After it: the confirmed assignments (and the noon decision); once
     settled: the results actually filed. It is built from the player's view and the planning view the board itself
     shows; it has no control in it, so it cannot open, repeat or change a dispatch. null before the handoff. */
  function journalWork() {
    const v = K.playerView(), a = K.active(); if (!v || !a) return null;
    const n = v.day, L = (v.daylog || {})[String(n)] || {}, d = L.dispatch || null, res = L.results || [], settled = !!d && res.length > 0 || (!!d && (v.ledger || []).includes('d' + n + ':settle:afternoon'));
    let offered = []; try { offered = T.planningView(a).work.map(w => w.task_id); } catch (x) {}
    const ids = []; offered.concat(d ? d.assignments.map(x => x.task) : [], res.map(r => r.task)).forEach(id => { if (!ids.includes(id)) ids.push(id); });
    const phase = !d ? 'pre' : settled ? 'done' : 'sent', title = id => PJ('task_' + id) || id;
    const rows = ids.map(id => { const on = d ? d.assignments.filter(x => x.task === id).map(x => x.crew) : [], rs = res.filter(r => r.task === id);
      const who = on.length ? names(on) : tx(d ? 'jw_none' : 'jw_open');
      const st = rs.length ? rs.map(r => tx('jr_out_' + r.outcome) + (r.time ? ' (' + r.time + ')' : '')).join(' · ') : on.length ? tx('jw_prog') : '';
      const lines = rs.map(r => PJ('res_' + r.task + '_' + r.outcome + '_d' + n) || PJ('res_' + r.task + '_' + r.outcome)).filter(Boolean);
      return `<li data-jw-task="${esc(id)}"><b>${esc(title(id))}</b><span>${esc(who)}${st ? ' · ' + esc(st) : ''}</span>${lines.map(l => `<span class="jr-small">${esc(l)}</span>`).join('')}</li>`; }).join('');
    const crew = Object.keys(v.crew || {}).filter(id => v.crew[id].assignable).map(id => ({ id })).map(c => { const mine = d ? d.assignments.filter(x => x.crew === c.id).map(x => title(x.task)) : [], arr = d ? (d.arrangements || []).filter(x => x.crew === c.id).map(x => tx('jr_arr_' + x.id)) : [];
      return `<li data-jw-crew="${esc(c.id)}"><b>${esc(crewName(c.id))}</b> ${esc(!d ? tx('jw_open') : mine.length ? mine.join(' · ') : tx('jr_reserve'))}${arr.map(t => `<br><span class="jr-small">${esc(t)}</span>`).join('')}</li>`; }).join('');
    const noon = L.noon ? `<p class="jb-sub" data-jw-noon="${esc(L.noon.choice)}">${esc(tx('jr_noon_' + L.noon.choice))}</p>` : '';
    return { day: n, phase, title: tx('jw_h', { n }),
      left: `<p class="jb-sub" data-jw-phase="${phase}" data-jw-day="${n}">${esc(tx('jw_' + phase, { time: d ? d.time : '' }))}</p><ul class="jr-work">${rows}</ul>${noon}`,
      right: `<h2 class="jb-h">${esc(tx('jw_crew'))}</h2><p class="jb-sub">${esc(tx('jw_ro'))}</p><ul class="jr-plain">${crew}</ul>` };
  }
  window.VoyageJournalExt = { groups: journalGroups, records: journalRecords, work: journalWork,
    // opening a filed record in the Journal is the player's act (flag + log); being shown by default is not
    opened(id, via, auto) { const v = K.playerView(); if (!v || auto || !(v.knowledge.evidence || []).some(e => e.id === id)) return; const key = 'opened_' + id, first = !V.state.flags[key]; V.state.flags[key] = true; V.log.log('day_evidence_opened', { id, where: via || 'journal', first, day: v.day }); } };

  /* ── 3 · actions ───────────────────────────────────────────────────────────────────────────────── */
  const done = id => { const a = K.active(); return !!a && a.ledger.some(e => e.id === id); };
  V.registerAction('dayBoard', async cfg => {
    const a = K.active(); if (!a) { console.warn('[dayflow] no active Campaign State: the board is not opened'); return; }
    if (done(K.txnId(a.voyage.day, 'dispatch', (cfg && cfg.opportunity) || 'morning'))) return;
    await openBoard(cfg || {});
  });
  /* [final review R2] The results page gathers the afternoon's work. The ship time shown with it is never earlier than
     the latest result on it: when a result was signed later than the scene's own time, the HUD clock is moved to that
     result's time (the engine's `clock`, saved with the scene). `{{dayResultsFrom}}` / `{{dayResultsTo}}` are the first
     and last result times of the current day, for the page's own heading and the passing title. */
  const dayTimes = () => { const v = K.playerView(), L = v ? (v.daylog || {})[String(v.day)] : null; return L && Array.isArray(L.results) ? L.results.map(r => r.time).filter(Boolean).sort() : []; };
  V.values.dayResultsFrom = () => dayTimes()[0] || ''; V.values.dayResultsTo = () => { const t = dayTimes(); return t[t.length - 1] || ''; };
  const fillLive = s => String(s == null ? '' : s).replace(/\{\{(\w+)\}\}/g, (m, k) => (typeof V.values[k] === 'function' ? String(V.values[k]()) : m));
  async function resultsClock() { const t = dayTimes(), last = t[t.length - 1], now = V.shipTime ? V.shipTime() : null; if (last && now && last > now) await V.run([{ clock: last }]); }
  V.registerAction('daySettle', async which => {
    if (!K.active()) return;
    const r = K.commitSettlement(which); await resultsClock();
    if (r.status === 'applied') V.log.log('day_settle', { day: K.active().voyage.day, txn: r.txn, results: (r.results || []).map(x => [x.time, x.task, x.outcome]) });
  });
  V.registerAction('dayReport', async cfg => { if (K.active()) { await resultsClock(); await openReport(cfg || {}); } });   // (the clock again: a save made before it existed)
  V.registerAction('dayAdvance', async () => {
    if (!K.active()) return;
    const r = K.commitAdvance();
    if (r.status === 'applied') V.log.log('day_advance', { day: K.active().voyage.day, txn: r.txn });
  });

  // [4.2 dynamic loop] the day's fixed moments. Each command is idempotent in the controller; the log says only that it ran.
  V.registerAction('dayWatch', async name => { if (!K.active()) return; const r = K.commitWatch(name); if (r.status === 'applied') V.log.log('day_watch', { day: K.active().voyage.day, txn: r.txn }); });
  // [final review] the 07:45 morning report (Jonas's watch record; the 06:30 appointment, if this voyage has one) and the
  // 14:00 stage signing of a noon handover. Idempotent in the controller; a scene list run again changes nothing.
  V.registerAction('dayBriefing', async name => { if (!K.active()) return; const before = (K.playerView().commitments || []).filter(c => c.status === 'PENDING').map(c => c.id), r = K.commitBriefing(name);
    if (r.status === 'applied') { const v = K.playerView(); V.log.log('day_briefing', { day: v.day, txn: r.txn, filed: (v.knowledge.evidence || []).filter(e => e.source === 'NIGHT_WATCH').map(e => e.id), appointments_missed: (v.commitments || []).filter(c => c.status === 'MISSED' && before.includes(c.id)).map(c => c.id) }); } });
  V.registerAction('dayHandover', async () => { if (!K.active()) return; const r = K.commitStageHandover(); if (r.status === 'applied') V.log.log('day_stage_handover', { day: K.active().voyage.day, txn: r.txn, task: 'SEA_CHEST', stage: 'CLEAN_FILTER', time: '14:00' }); });
  V.registerAction('dayNoon', async choice => { if (!K.active()) return; const r = K.commitNoon(choice);
    if (r.status === 'applied') V.log.log('day_noon_decision', { day: K.active().voyage.day, txn: r.txn, choice, reassignment_used: choice === 'REASSIGN' });
    else if (r.status === 'refused') V.log.log('day_refused', { crew: null, task: null, reason: r.reason }); });
  V.registerAction('dayRadio', async answers => { if (!K.active()) return; const r = K.commitRadio(answers || null), L = (K.playerView().daylog || {})[String(K.playerView().day)] || {};
    if (r.status === 'applied') V.log.log('day_radio', { day: K.active().voyage.day, txn: r.txn, actor: (L.radio || {}).actor || null, first: (L.radio || {}).first || null, outcome: (L.radio || {}).outcome || null, eta_at_call: (L.radio || {}).eta_at_call || null, commitments: (L.radio || {}).commitments || [] });
    else if (r.status === 'refused') V.log.log('day_refused', { crew: null, task: null, reason: r.reason }); });
  V.registerAction('dayCard', async o => { await openCard(o || {}); });
  // [Schema 5] The confirmed capture. Only a player's own choice carries this action; the command decides everything.
  V.registerAction('dayPhoto', async id => { const r = K.commitPhoto(id), ph = K.photography() || {}, a = K.active();
    if (r.status === 'applied') V.log.log('photo_captured', { id, day: a ? a.voyage.day : 23, txn: r.txn, sheet: (ph.photos || []).length, remaining: ph.remaining });
    else if (r.status === 'refused') V.log.log('photo_refused', { id, reason: r.reason }); });
  V.registerAction('dayWall', async cfg => { await openWall(cfg || {}); });
  V.values.sharedFilmRemaining = () => { const ph = K.photography(); return ph ? ph.remaining : ''; };

  /* ── [Schema 6 · Sherrard Sound] the passage and the route's own moments. Each is one command of the module
     (idempotent: a list run again after a reload repeats nothing). The HUD clock follows the passage's own time. ── */
  const hm = m => String(Math.floor((m % 1440) / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  async function passageClock() { const g = gullNow(), a = K.active(); if (!g || !a || Math.floor(g.minute / 1440) !== a.voyage.day) return; const t = hm(g.minute), now = V.shipTime ? V.shipTime() : null; if (!now || t > now) await V.run([{ clock: t }]); }
  V.registerAction('dayGull', async action => { if (!K.active()) return; const r = K.commitGull(action);
    if (r.status === 'applied') { const g = gullNow(); V.log.log('day_gull', { day: K.active().voyage.day, txn: r.txn, action, node: g.node, minute: g.minute }); }
    else if (r.status === 'refused') V.log.log('day_refused', { crew: null, task: null, reason: r.reason });
    await passageClock(); });
  // A QA fixture of the passage (`?scenario=<name>`, Day 24 before the passage); without it the default scenario is played.
  V.registerAction('dayScenario', async () => { const m = /[?&]scenario=([A-Z_]+)/.exec(location.search); if (!m || !K.active()) return; const r = K.commitInnerScenario(m[1]);
    if (r.status === 'applied') V.log.log('day_scenario', { day: K.active().voyage.day, txn: r.txn, scenario: m[1] }); });
  // The watch logs the local broadcasts that were actually on the air where the ship was, up to the scene's time ({ until: 'HH:MM' }).
  V.registerAction('dayLocalRadio', async cfg => { const a = K.active(); if (!a) return; const until = String((cfg || {}).until || '00:00'), R = K.INNER.radio;
    Object.keys(R).forEach(id => { const x = R[id]; if (x.source !== 'ONBOARD_GAZETTEER' && (x.day !== a.voyage.day || hm(x.minute) > until)) return;
      const r = K.commitLocalRadio(id); if (r.status === 'applied') V.log.log('day_local_radio', { day: a.voyage.day, txn: r.txn, id }); }); });
  V.registerAction('dayWater', async mode => { if (!K.active()) return; const r = K.commitWaterPlan(mode);
    if (r.status === 'applied') V.log.log('day_water_plan', { day: K.active().voyage.day, txn: r.txn, mode });
    else if (r.status === 'refused') V.log.log('day_refused', { crew: null, task: null, reason: r.reason }); });
  V.registerAction('dayHandoff26', async () => { if (!K.active()) return; const r = K.commitDay26Handoff();
    if (r.status === 'applied') V.log.log('day_handoff_d26', { day: K.active().voyage.day, txn: r.txn }); });

  /* Live values of the route's texts. Numbers and ids come from the Campaign State; the words are the committed route's
     prompts ending in `_val_<key>` (with `{name}` fields), the passage's observations `_gull_obs_<evidence>` /
     `_gull_unk_<evidence>`. Nothing is guessed: a missing figure is the route's "not available" text. */
  const PV = (key, vars) => { const t = PX('val_' + key); return !t ? '' : String(t).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? vars[k] : m)); };
  const plan = () => { const F = coreNow('FRESHWATER_PLAN'); return F && F.plan ? F.plan : null; };
  const litres = x => (x == null ? PV('na') : PV('litres', { l: Number.isInteger(x) ? x : x.toFixed(1) }));
  const Wv = V.values;
  Wv.gullClock = () => { const g = gullNow(); return g ? hm(g.minute) : ''; };
  Wv.currentShipTimeDisplay = () => { const g = gullNow(); return g ? PV('ship_time', { day: Math.floor(g.minute / 1440), time: hm(g.minute) }) : ''; };
  const clause = t => String(t || '').replace(/[.。]\s*$/, '');                  // the line around it supplies the full stop
  Wv.gullCutConfirmedConditions = () => { const f = lastFact(); return f ? clause(PX('gull_obs_' + f.id.toLowerCase())) : ''; };
  Wv.gullCutUnknowns = () => { const f = lastFact(); return f ? clause(PX('gull_unk_' + f.id.toLowerCase())) : ''; };
  Wv.gullCutNextInfoSource = () => { const g = gullNow(), a = K.active(), w = K.gullOptions(a).find(o => /^WAIT_/.test(o)); if (!g) return '';
    return w ? PV('gull_next_wait', { time: hm(g.minute + K.INNER.gull.wait) }) : PV('gull_next_review', { day: a.voyage.day + 1, time: hm(K.INNER.gull.review) }); };
  Wv.gullCutWaitDuration = () => (K.gullOptions(K.active()).some(o => /^WAIT_/.test(o)) ? PV('minutes', { n: K.INNER.gull.wait }) : PV('na'));
  Wv.gullCutMainDuration = () => PV('minutes', { n: K.INNER.gull.approach + K.INNER.gull.transit });
  Wv.waterConfirmedReserve = () => { const p = plan(); return p ? PV('water_reserve', { l: p.measured.l, time: hm(p.measured.at) }) : PV('na'); };
  Wv.waterRecentUsage = () => PV('water_usage', { l: K.INNER.water.use_l_per_day, batch: K.INNER.water.batch.l });
  Wv.waterPassageBasis = () => { const p = plan(); return p && p.forecast ? PV('water_basis', { day: Math.floor(p.forecast.arrival / 1440), time: hm(p.forecast.arrival), h: (p.forecast.remaining_minutes / 60).toFixed(p.forecast.remaining_minutes % 60 ? 1 : 0) }) : PV('water_basis_none'); };
  Wv.waterRecheckTriggers = () => PV('water_triggers', { l: K.INNER.water.reserve_l, short: K.INNER.water.review.shortfall_l, h: K.INNER.water.review.later_minutes / 60 });
  Wv.normalArrivalReserve = () => { const p = plan(); return litres(p ? p.normal : null); };
  Wv.deferredArrivalReserve = () => { const p = plan(); return litres(p ? p.wider : null); };
  Wv.arrivalReserveTarget = () => litres(K.INNER.water.reserve_l);
  Wv.waterSinglePlanSummary = () => { const p = plan(); if (!p || p.feasible.length !== 1) return PV('na'); const m = p.feasible[0]; return PV('water_plan_' + m.toLowerCase(), { l: m === 'NORMAL' ? p.normal : p.wider }); };
  Wv.deckActor = () => { const D = coreNow('DECK_TIDY'), s = D ? D.stages.filter(x => x.state === 'DONE').pop() : null; return s ? crewName(s.performers[0]) : ''; };
  Wv.queuedCoreName = () => { const a = K.active(); return a ? ['HOLD2', 'SEA_CHEST'].filter(id => a.cores[id] && a.cores[id].resolved === false && a.cores[id].mandatory_day <= a.voyage.day).map(id => PV('core_' + id.toLowerCase())).join(zh() ? '、' : ', ') : ''; };
  Wv.overdueSingleCoreName = () => { const a = K.active(), L = a ? T.lockState(a) : null; return L && L.state === 'LOCKED_SINGLE' ? PV('core_' + L.due[0].toLowerCase()) : ''; };
  Wv.d25WorkSummary = () => { const a = K.active(); return a ? ['HOLD2', 'SEA_CHEST'].filter(id => a.cores[id]).map(id => { const c = a.cores[id];
    return PV('work_' + id.toLowerCase() + '_' + (c.resolved ? 'done' : 'open'), { stages: c.stages.filter(s => s.state === 'DONE').length, of: c.stages.length }); }).join(' ') : ''; };
  Wv.d25DeckSummary = () => PV('deck_' + String(SEL.deck()).toLowerCase());
  Wv.d25WaterSummary = () => { const p = plan(), st = SEL.water(); return PV('water_sum_' + st.toLowerCase(), { mode: p && p.confirmed ? PV('water_mode_' + p.confirmed.mode.toLowerCase()) : '', deferred: p && p.batch.status === 'DEFERRED_PENDING' ? PV('water_deferred') : '' }); };
  Wv.d25RadioSummary = () => { const a = K.active(), d = a && a.daily.COASTAL_RADIO, n = innerNow() ? innerNow().radio.received.filter(x => x.source !== 'ONBOARD_GAZETTEER').length : 0; return PV(d && d.outcome === 'DONE' ? 'radio_sum_done' : 'radio_sum_none', { n }); };
  Wv.d25GullCutSummary = () => { const g = gullNow(); if (!g) return ''; return SEL.transited() ? PV('gull_sum_passed', { day: Math.floor(g.exit_minute / 1440), time: hm(g.exit_minute) }) : PV('gull_sum_held', { day: Math.floor(g.next_review / 1440), time: hm(g.next_review) }); };

  window.VoyageDayFlow = { select, selectors: Object.keys(SEL), isOpen: () => !!host && !host.hidden };
})();
