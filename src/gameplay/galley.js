/* galley.js */
/* galley.js */
/*
 * Voyage Game — "Pouring at Sea": the optional Day 23 coffee corner, and the hidden Steady-Hand Barista record. [v0.9.1]
 *
 * Mechanic: one lightweight timing bar shared by all four drinks. The needle swings with the ship's roll at a fixed speed
 * (nothing random); the player pours when it is in the level band. Where it stops decides the result:
 *   |needle − level| ≤ 0.06 → PERFECT · ≤ 0.22 → ACCEPTABLE · otherwise IMPERFECT (a bit spilled, still a drink).
 * Pointer / touch / pen: the Pour button or a tap on the gauge. Keyboard: Tab to Pour, Enter or Space.
 *
 * [v0.9.2] Input timing. The result is the needle position the player SAW when they acted:
 *   - a pour starts on the earliest event: pointerdown (mouse, touch, pen) or keydown (Enter / Space), not on click;
 *   - every animation frame stores the position it drew (U.shown, 4 decimals, the exact value written to the needle);
 *     a pour freezes and scores that stored value — it never recomputes a later, undrawn position from the clock;
 *   - the animation stops at once and the needle stays where it was scored (the result view shows the frozen gauge);
 *   - one physical activation makes one drink: the click that follows a pointerdown, synthesized clicks, key repeats,
 *     the Space keyup and taps in the first moments after a pour are swallowed;
 *   - a hidden tab pauses the swing and resumes it from the same place (no jump while the tab was throttled);
 *   - the coloured zones are drawn from the same BAND numbers the grade uses.
 * Before v0.9.2 the pour ran on `click` (after the button was released) and re-read the clock, so the needle had moved
 * on by the time it was scored: the main cause of "it was in the green but I got a lower grade".
 * Step by step (default when the system asks for reduced motion; anyone can switch it on): the needle does not move by
 * itself; "Wait for the next roll" moves it one fixed step, so nothing depends on reaction time.
 *
 * Nothing here touches assignments, the clock, flags, cards, morale or risk. Opening the corner counts nothing; each
 * finished pour is one record.
 *
 * Hidden record (persistent state, V.persistent, carried across days like Crew Morale):
 *   pour_total, pour_perfect_count, pour_perfect_days [day keys], pour_by_day { day: { poured, perfect } },
 *   barista_unlocked, barista_unlocked_day, barista_award_pending, barista_awarded
 * STEADY_HAND_BARISTA unlocks exactly once, when PERFECT ≥ 5 on ≥ 3 different days. Unlocking is silent: Player Mode shows
 * no counter, no progress and no achievement. The in-world award (a certificate the crew tapes up in the wheelhouse, then a
 * Memory Card) is PREPARED, NOT PLAYABLE: the action { baristaAward: true } runs it from a later wheelhouse scene, and no
 * Day 22–23 scene calls it. Drinks start on Day 23, so the earliest unlock is Day 25.
 * Facilitators (test mode) see the counters, the rule and a rule check on an isolated test record in the Decision trace.
 *
 * API (window.VoyageGalley): open() · grade(pos) · rule · record(state, day, result) → unlockedNow · fresh() · state()
 */
(function () {
  'use strict';
  const V = window.Voyage, C = window.VOYAGE_CONTENT;
  if (!V || !C || !C.galley) return;
  const G = C.galley;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fill = (s, v) => String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m));
  const log = (type, data) => V.log.log(type, data);
  const dig = (o, path) => { for (const k of path) { if (o == null) return undefined; o = o[k]; } return o; };
  const zg = () => { const l = V.settings.lang; return l !== 'en' && V.i18n[l] ? V.i18n[l].galley : null; };
  const T = (...path) => { const z = dig(zg(), path), e = dig(G, path); return typeof z === 'string' ? z : e; };
  const reduce = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ── The mechanic (deterministic) ─────────────────────────────────── */
  const DRINKS = ['coffee', 'tea', 'juice', 'water'];
  const SWEEP = { coffee: 1400, tea: 1550, juice: 1200, water: 1300 };   // ms for one side-to-side swing, per drink
  const BAND = { perfect: 0.06, acceptable: 0.22 };
  const STEP = 0.08;                                                    // step-by-step mode: one roll moves the needle this far
  // [v0.9.2] Graded on the displayed position (already rounded to 4 decimals when drawn); the distance is compared exactly
  // (v0.9.1 rounded it to 3 decimals first, which could move a needle drawn just outside a zone edge inside it, or back).
  const q4 = x => Math.round(x * 10000) / 10000;
  const grade = pos => { const d = q4(Math.abs(q4(pos) - 0.5)); return d <= BAND.perfect ? 'PERFECT' : d <= BAND.acceptable ? 'ACCEPTABLE' : 'IMPERFECT'; };
  // Zone widths for the gauge, from the same numbers: port IMPERFECT · ACCEPTABLE · PERFECT · ACCEPTABLE · starboard IMPERFECT
  const ZONES = [0.5 - BAND.acceptable, BAND.acceptable - BAND.perfect, 2 * BAND.perfect, BAND.acceptable - BAND.perfect, 0.5 - BAND.acceptable];
  const swing = (ms, sweep) => { const p = (ms / sweep) % 2; return p <= 1 ? p : 2 - p; };

  /* ── The hidden record ────────────────────────────────────────────── */
  const RULE = { id: 'STEADY_HAND_BARISTA', perfect: 5, days: 3 };
  const FIELDS = () => ({ pour_total: 0, pour_perfect_count: 0, pour_perfect_days: [], pour_by_day: {}, barista_unlocked: false, barista_unlocked_day: null, barista_award_pending: false, barista_awarded: false });
  const fresh = () => FIELDS();
  function ensure(st) { const f = FIELDS(); Object.keys(f).forEach(k => { if (st[k] == null) st[k] = f[k]; }); return st; }
  // Count one finished pour on `day` into `st` (V.persistent, or an isolated test object). Returns true only on the pour
  // that unlocks; afterwards the record never unlocks again.
  function record(st, day, result) {
    ensure(st);
    st.pour_total++;
    const d = st.pour_by_day[day] || (st.pour_by_day[day] = { poured: 0, perfect: 0 });
    d.poured++;
    if (result === 'PERFECT') { st.pour_perfect_count++; d.perfect++; if (!st.pour_perfect_days.includes(day)) st.pour_perfect_days.push(day); }
    if (!st.barista_unlocked && st.pour_perfect_count >= RULE.perfect && st.pour_perfect_days.length >= RULE.days) {
      st.barista_unlocked = true; st.barista_unlocked_day = day; st.barista_award_pending = true;
      return true;
    }
    return false;
  }
  const P = () => V.persistent || (V.persistent = {});
  const dayKey = () => (window.VoyageDays && window.VoyageDays.day) || 'd23';
  const dayName = k => { const n = parseInt(String(k).replace(/\D+/g, ''), 10); return isNaN(n) ? k : (V.settings.lang === 'zh' ? '第 ' + n + ' 天' : 'Day ' + n); };

  /* ── The corner (a sheet over the mess) ───────────────────────────── */
  const box = document.createElement('div');
  box.className = 'cb-sheet gl-sheet'; box.id = 'cb-galley'; box.hidden = true;
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'gl-title');
  document.body.appendChild(box);
  const U = { phase: 'pick', drink: null, t0: 0, raf: 0, pos: 0, shown: 0, dir: 1, step: false, result: null, opened: 0, pours: 0, back: null, done: null, first: false,
    guard: 0, hiddenAt: null, frames: 0 };
  const GUARD_MS = 350;   // after a pour, clicks / taps / keys are ignored this long (one physical activation = one drink)
  const now = () => performance.now();

  const DRINK_COL = { coffee: '#3b2516', tea: '#a8672a', juice: '#e8913a', water: '#9cc6d6' };
  // Small mug for the drink buttons.
  const mug = drink => {
    const col = DRINK_COL[drink] || DRINK_COL.water;
    return `<svg class="gl-mug" viewBox="0 0 90 80" aria-hidden="true" focusable="false"><path d="M16,14 L64,14 L60,70 Q60,74 56,74 L24,74 Q20,74 20,70 Z" fill="#eef1ee" stroke="#3f6fb5" stroke-width="3"/><path d="M18.4,24 L61.6,24 L60,70 Q60,72 56,72 L24,72 Q20,72 20,70 Z" fill="${col}"/><path d="M64,26 q16,2 14,18 q-2,12 -16,12" stroke="#3f6fb5" stroke-width="5" fill="none"/></svg>`;
  };
  // [v0.9.2] Result scene: the mug on the mess counter. PERFECT: full to the line, counter dry (hot drinks steam).
  // GOOD: mostly full, one drip down the side and two drops. SPILLED: half full, a small puddle beside it. Same mug, same
  // counter; the difference is in the drawing, not only the colour.
  const scene = (drink, result) => {
    const col = DRINK_COL[drink] || DRINK_COL.water, hot = drink === 'coffee' || drink === 'tea';
    const lvl = result === 'PERFECT' ? 0.94 : result === 'ACCEPTABLE' ? 0.78 : 0.48;
    const x0 = 70, x1 = 150, y0 = 38, y1 = 142, top = y1 - (y1 - y0 - 6) * lvl;
    const inset = t => 4 * (t - y0) / (y1 - y0);   // the mug narrows a little towards the base
    let g = `<rect x="0" y="146" width="240" height="34" fill="#b8a283"/><rect x="0" y="146" width="240" height="4" fill="#cdb995"/><line x1="0" y1="176" x2="240" y2="176" stroke="#b08a45" stroke-width="3"/>`;
    if (result === 'IMPERFECT') g += `<path d="M150,152 q18,-5 40,-1 q22,4 26,10 q-6,7 -30,6 q-20,0 -36,-5 q-8,-4 0,-10 Z" fill="${col}" opacity=".85"/><circle cx="214" cy="152" r="3.5" fill="${col}"/><circle cx="58" cy="155" r="2.5" fill="${col}"/>`;
    if (result === 'ACCEPTABLE') g += `<circle cx="160" cy="155" r="3.2" fill="${col}"/><circle cx="172" cy="158" r="2.2" fill="${col}"/>`;
    g += `<path d="M${x0},${y0} L${x1},${y0} L${x1 - 4},${y1 - 6} Q${x1 - 4},${y1} ${x1 - 10},${y1} L${x0 + 10},${y1} Q${x0 + 4},${y1} ${x0 + 4},${y1 - 6} Z" fill="#eef1ee" stroke="#3f6fb5" stroke-width="4" stroke-linejoin="round"/>`;
    g += `<path d="M${(x0 + 2 + inset(top)).toFixed(1)},${top.toFixed(1)} L${(x1 - 2 - inset(top)).toFixed(1)},${top.toFixed(1)} L${x1 - 6},${y1 - 6} Q${x1 - 6},${y1 - 2} ${x1 - 11},${y1 - 2} L${x0 + 11},${y1 - 2} Q${x0 + 6},${y1 - 2} ${x0 + 6},${y1 - 6} Z" fill="${col}"/>`;
    g += `<rect x="${x0 - 2}" y="${y0 - 3}" width="${x1 - x0 + 4}" height="7" rx="3" fill="#3f6fb5"/>`;
    g += `<path d="M${x1 - 1},${y0 + 18} q30,2 27,30 q-3,22 -30,22" stroke="#3f6fb5" stroke-width="8" fill="none" stroke-linecap="round"/>`;
    if (result === 'PERFECT') g += `<line x1="${x0 + 10}" y1="${top + 4}" x2="${x1 - 10}" y2="${top + 4}" stroke="#ffffff" stroke-width="2" opacity=".35"/>`;
    if (result === 'ACCEPTABLE') g += `<path d="M${x1 - 2},${y0 + 4} q4,10 1,22 q-2,8 3,14" stroke="${col}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    if (hot && result !== 'IMPERFECT') g += `<g class="gl-steam" stroke="#9aa4a8" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"><path d="M96,28 q-8,-10 0,-18 q7,-7 0,-14"/><path d="M118,28 q-8,-10 0,-18 q7,-7 0,-14"/></g>`;
    return `<svg class="gl-scene" viewBox="0 0 240 180" aria-hidden="true" focusable="false">${g}</svg>`;
  };
  // The gauge. Zones come from ZONES (= the grading bands). When frozen, the needle stays where the pour was scored.
  function gaugeHtml(frozen) {
    const pct = (U.shown * 100).toFixed(2);
    const cols = ZONES.map(w => (w * 100).toFixed(2) + '%').join(' ');
    return `<div class="gl-gauge${frozen ? ' is-frozen' : ''}" data-gauge role="group" aria-label="${esc(T('gauge', 'label'))}">
      <div class="gl-zones" aria-hidden="true" style="grid-template-columns:${cols}"><span class="z-imp"></span><span class="z-acc"></span><span class="z-per"></span><span class="z-acc"></span><span class="z-imp"></span></div>
      <div class="gl-needle" style="left:${pct}%" aria-hidden="true">${frozen ? `<i class="gl-stopped${U.shown < 0.16 ? ' at-l' : U.shown > 0.84 ? ' at-r' : ''}">${esc(T('gauge', 'stopped'))}</i>` : ''}</div>
      <div class="gl-ticks" aria-hidden="true"><span>${esc(T('gauge', 'port'))}</span><span>${esc(T('gauge', 'level'))}</span><span>${esc(T('gauge', 'starboard'))}</span></div>
    </div>`;
  }
  function html() {
    const first = U.first;
    // The description shows once per session (then a short line); the one-line instruction stays while aiming.
    const head = `<div class="gl-kicker">${esc(T('kicker'))}</div><h2 id="gl-title">${esc(T('title'))}</h2>`
      + (U.phase === 'pick' ? `<p class="gl-intro">${esc(first ? T('intro') : T('again'))}</p>` : '')
      + (U.phase === 'aim' || (U.phase === 'pick' && first) ? `<p class="gl-how">${esc(T('how'))}</p>` : '');
    if (U.phase === 'pick') {
      return `${head}<p class="gl-q">${esc(T('pick'))}</p><div class="gl-drinks">${DRINKS.map(d => `<button type="button" class="gl-drink" data-drink="${d}">${mug(d)}<b>${esc(T('drinks', d, 'name'))}</b></button>`).join('')}</div>
        <div class="cb-sheet-foot"><button type="button" class="cb-btn ghost" data-gl="back">${esc(T('back'))}</button></div>`;
    }
    const d = U.drink;
    if (U.phase === 'aim') {
      return `${head}<p class="gl-q"><b>${esc(T('drinks', d, 'name'))}</b> · ${esc(T('drinks', d, 'from'))}</p>${gaugeHtml(false)}
        <label class="gl-step"><input type="checkbox" data-gl="step" ${U.step ? 'checked' : ''}> ${esc(T('step'))}</label>${U.step ? `<p class="gl-help">${esc(T('step_help'))}</p>` : ''}
        <div class="cb-sheet-foot">${U.step ? `<button type="button" class="cb-btn ghost" data-gl="wait">${esc(T('wait'))}</button>` : ''}<button type="button" class="cb-btn" data-gl="pour">${esc(T('pour'))}</button><button type="button" class="cb-btn ghost" data-gl="back">${esc(T('back'))}</button></div>`;
    }
    // [v0.9.2] Result: the frozen gauge (where the pour was scored), then the mug and a large mark you can read at a glance:
    // PERFECT is a hand-inked stamp (short stamp-down unless reduced motion), GOOD and SPILLED are pencilled words.
    // The status line (role=status) announces the result and the sentence for screen readers.
    const r = U.result, k = r.toLowerCase();
    return `${head}${gaugeHtml(true)}<div class="gl-result r-${k}" data-result="${r}">
        ${scene(d, r)}<div class="gl-verdict"><b class="gl-tier t-${k}${r === 'PERFECT' ? ' gl-stamp' : ' gl-pencil'}" aria-hidden="true">${esc(T('marks', r))}</b>
        <p class="gl-fb">${esc(T('feedback', d, r))}</p></div></div>
      <div class="cb-sheet-foot"><button type="button" class="cb-btn" data-gl="again">${esc(T('another'))}</button><button type="button" class="cb-btn ghost" data-gl="pick">${esc(T('other'))}</button><button type="button" class="cb-btn ghost" data-gl="back">${esc(T('back'))}</button></div>`;
  }
  // One live region that survives redraws, so the result is announced once.
  const live = document.createElement('p'); live.className = 'sr'; live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite'); live.id = 'gl-live';
  function draw(focusSel) {
    box.innerHTML = `<div class="cb-sheet-card gl-card">${html()}</div>`;
    box.appendChild(live);
    const f = (focusSel && box.querySelector(focusSel)) || box.querySelector(U.phase === 'aim' ? '[data-gl="pour"]' : U.phase === 'done' ? '[data-gl="again"]' : '[data-drink]');
    if (f) f.focus({ preventScroll: true });
  }
  const needle = () => box.querySelector('.gl-needle');
  // Draw one frame. U.shown is exactly what the needle shows from this frame on; a pour scores U.shown.
  function show(p) { U.shown = q4(p); const n = needle(); if (n) n.style.left = (U.shown * 100).toFixed(2) + '%'; }
  function tick() {
    if (U.phase !== 'aim' || U.step || U.hiddenAt != null) return;
    show(swing(now() - U.t0, SWEEP[U.drink])); U.frames++;
    U.raf = requestAnimationFrame(tick);
  }
  function aim(drink) {
    cancelAnimationFrame(U.raf);
    U.drink = drink; U.phase = 'aim'; U.result = null; U.pos = 0; U.shown = 0; U.dir = 1; U.frames = 0; U.hiddenAt = null;
    draw();
    if (!U.step) { U.t0 = now(); U.raf = requestAnimationFrame(tick); }
  }
  function wait() {
    let p = Math.round((U.pos + U.dir * STEP) * 1000) / 1000;
    if (p >= 1) { p = 1; U.dir = -1; } else if (p <= 0) { p = 0; U.dir = 1; }
    U.pos = p; show(p);
  }
  // Freeze and score what is on screen. `via`: pointer type ('mouse' / 'touch' / 'pen'), 'key' or 'click' (assistive tech).
  function pour(via, target) {
    if (U.phase !== 'aim') return;
    cancelAnimationFrame(U.raf); U.raf = 0;
    const pos = U.shown;                                       // the position drawn on screen when the player acted
    const result = grade(pos), day = dayKey(), st = P();
    const unlocked = record(st, day, result);
    U.result = result; U.phase = 'done'; U.pours++; U.guard = now() + GUARD_MS;
    log('drink_poured', { drink: U.drink, result, day, needle: pos, mode: U.step ? 'step' : 'moving', via, target: target || 'button', frames: U.frames });
    if (unlocked) log('achievement_unlocked', { id: RULE.id, day, perfect: st.pour_perfect_count, days: st.pour_perfect_days.slice(), shown: false });
    live.textContent = '';
    draw();
    setTimeout(() => { if (U.phase === 'done' && U.result === result) live.textContent = T('results', result) + '. ' + T('feedback', U.drink, result); }, 60);
    if (result === 'PERFECT' && window.VoyageSfx) window.VoyageSfx.play('stamp');
  }
  const guarded = () => now() < U.guard;
  const pourTarget = t => (t.closest('[data-gl="pour"]') ? 'button' : t.closest('[data-gauge]') ? 'gauge' : null);
  // Pointer: pour on pointerdown (primary button / any touch or pen contact).
  function onPointerDown(e) {
    if (U.phase === 'done' && guarded()) { e.preventDefault(); return; }
    if (U.phase !== 'aim' || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const tg = pourTarget(e.target);
    if (!tg || (tg === 'gauge' && U.step)) return;
    e.preventDefault();
    pour(e.pointerType || 'mouse', tg);
  }
  function onClick(e) {
    // The click that follows a pointerdown pour (or a quick second tap) lands on the redrawn sheet: ignore it.
    if (guarded()) { e.preventDefault(); e.stopPropagation(); return; }
    if (e.target === box) return close('backdrop');
    const dk = e.target.closest('[data-drink]'); if (dk) return aim(dk.dataset.drink);
    const tg = U.phase === 'aim' ? pourTarget(e.target) : null;
    // A click with no pointerdown before it (screen readers, element.click()): still one drink.
    if (tg && !(tg === 'gauge' && U.step)) return pour('click', tg);
    const b = e.target.closest('[data-gl]'); if (!b) return;
    const a = b.dataset.gl;
    if (a === 'wait') wait();
    else if (a === 'again') aim(U.drink);
    else if (a === 'pick') { U.phase = 'pick'; draw(); }
    else if (a === 'back') close('button');
  }
  function onChange(e) {
    if (e.target.dataset.gl !== 'step') return;
    U.step = e.target.checked;
    log('galley_mode', { step: U.step });
    aim(U.drink);
    const c = box.querySelector('[data-gl="step"]'); if (c) c.focus({ preventScroll: true });
  }
  function onKey(e) {
    if (box.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return close('escape'); }
    if (e.key === 'Tab') {
      const f = [...box.querySelectorAll('button, input')].filter(n => !n.disabled);
      if (!f.length) return;
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      return;
    }
    if (U.phase === 'aim' && U.step && e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); wait(); return; }
    const act = e.key === 'Enter' || e.key === ' ';
    // Keyboard pour on keydown (Enter / Space on the Pour button); no click follows, repeats are ignored.
    if (act && U.phase === 'aim' && document.activeElement && document.activeElement.dataset && document.activeElement.dataset.gl === 'pour') {
      e.preventDefault(); e.stopPropagation();
      if (!e.repeat) pour('key', 'button');
      return;
    }
    // Just after a pour, a held or repeated key must not press "Pour another" (focus moves there).
    if (act && (e.repeat || guarded())) { e.preventDefault(); e.stopPropagation(); return; }
    // Keep the story's keys (Space to advance, J for the Journal, number keys) away from the scene underneath.
    if ([' ', 'Enter', 'ArrowRight', 'j', 'J'].includes(e.key) || /^[0-9]$/.test(e.key)) e.stopPropagation();
  }
  box.addEventListener('pointerdown', onPointerDown);
  box.addEventListener('click', onClick, true);
  box.addEventListener('change', onChange);
  document.addEventListener('keydown', onKey, true);
  // Space activates a focused button on keyup: swallow it right after a pour (focus is now on "Pour another").
  document.addEventListener('keyup', e => { if (!box.hidden && (e.key === ' ' || e.key === 'Enter') && guarded()) { e.preventDefault(); e.stopPropagation(); } }, true);
  // A hidden (throttled) tab pauses the swing and resumes it from the same place.
  document.addEventListener('visibilitychange', () => {
    if (box.hidden || U.phase !== 'aim' || U.step) return;
    if (document.hidden) { U.hiddenAt = now(); cancelAnimationFrame(U.raf); }
    else if (U.hiddenAt != null) { U.t0 += now() - U.hiddenAt; U.hiddenAt = null; U.raf = requestAnimationFrame(tick); }
  });

  function open(hotspotId) {
    return new Promise(res => {
      const ob = V.state.onboarding || (V.state.onboarding = {});
      U.first = !ob.galley_intro; ob.galley_intro = true;
      U.phase = 'pick'; U.drink = null; U.result = null; U.pours = 0; U.opened = performance.now(); U.done = res;
      U.step = reduce() || !!U.stepPref;
      U.back = document.activeElement; U.backId = hotspotId || null;
      log('galley_open', { first: U.first, day: dayKey(), step: U.step });
      box.hidden = false; draw();
    });
  }
  function close(how) {
    if (box.hidden) return;
    cancelAnimationFrame(U.raf);
    U.stepPref = U.step && !reduce();
    box.hidden = true; box.innerHTML = '';
    log('galley_close', { open_ms: Math.round(performance.now() - U.opened), poured: U.pours, how });
    const r = U.done, back = U.back, id = U.backId || (back && back.dataset && back.dataset.id);
    U.done = null;
    if (r) r();
    // The scene redraws its hotspots after the action ends: put focus back on the corner (keyboard users stay in place).
    const refocus = () => { const h = id ? document.querySelector('#hotspots [data-id="' + id + '"]') : (back && back.isConnected ? back : null); if (h && h.focus && document.activeElement !== h) h.focus({ preventScroll: true }); };
    refocus(); setTimeout(refocus, 60); setTimeout(refocus, 250);
  }
  // Redraw in the new language (the start card, Settings or #zh change <html lang>).
  new MutationObserver(() => { if (!box.hidden) draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  V.registerAction('galley', (v, a, ctx) => open(ctx && ctx.hotspot ? ctx.hotspot.id : null));

  // [v0.9.2] Discoverability: the first time the coffee corner's hotspot appears in a run, its outline and label show for a
  // few seconds (no pulsing, no icon), then it behaves like any optional hotspot. Nothing is required or blocked.
  const CUE_ID = 'mess_coffee_corner', CUE_MS = 3600;
  const hsLayer = document.getElementById('hotspots');
  if (hsLayer) new MutationObserver(() => {
    const ob = V.state.onboarding || (V.state.onboarding = {});
    if (ob.galley_cue) return;
    const h = hsLayer.querySelector('[data-id="' + CUE_ID + '"]'); if (!h) return;
    ob.galley_cue = true;
    h.classList.add('is-cue');
    log('hotspot_cue', { id: CUE_ID, ms: CUE_MS });
    setTimeout(() => { const n = hsLayer.querySelector('[data-id="' + CUE_ID + '"]'); if (n) n.classList.remove('is-cue'); }, CUE_MS);
  }).observe(hsLayer, { childList: true });

  /* ── PREPARED, NOT PLAYABLE: the in-world award ────────────────────── */
  // For a later wheelhouse scene: { baristaAward: true } in its onEnter. Runs at most once, and only when the record says the
  // award is due. The certificate then stays on the wheelhouse corkboard (art.js reads persistent.barista_awarded) and a
  // Memory Card records the moment. No morale change, no Achievement Card. Not called anywhere in Day 22–23.
  V.registerAction('baristaAward', async () => {
    const st = P();
    if (!st.barista_unlocked || !st.barista_award_pending || st.barista_awarded) return;
    const F = G.future, z = (zg() || {}).future || {};
    C.dialogues.barista_award = [{ text: F.setup }].concat(F.lines);
    C.notes.NOTE_BARISTA_CERT = { style: 'ink', heading: F.memory.title, text: F.certificate + '\n\n' + F.certificate_note };
    const zh = V.i18n.zh;
    if (zh) {
      zh.dialogues.barista_award = [{ text: z.setup }].concat(z.lines || []);
      zh.notes.NOTE_BARISTA_CERT = { heading: z.memory && z.memory.title, text: (z.certificate || '') + '\n\n' + (z.certificate_note || '') };
    }
    const k = dayKey(), days = window.VoyageDays && window.VoyageDays.DAYS;
    if (days && days[k]) days[k].evidence.MEM_STEADY_HAND_BARISTA = { title: F.memory.title, type: 'MEMORY', origin: 'galley' };
    C.notes.MEM_STEADY_HAND_BARISTA = { style: 'pencil', heading: F.memory.title, text: F.memory.text };
    if (zh) zh.notes.MEM_STEADY_HAND_BARISTA = { heading: z.memory && z.memory.title, text: z.memory && z.memory.text };
    st.barista_awarded = true; st.barista_award_pending = false;
    if (V.state.scene) V.run([{ artState: { barista: true } }]);
    log('achievement_celebrated', { id: RULE.id, day: k, unlocked_day: st.barista_unlocked_day });
    await V.run([{ dialogue: 'barista_award' }, { note: 'NOTE_BARISTA_CERT' }, { memory: 'MEM_STEADY_HAND_BARISTA' }]);
  });

  /* ── Facilitators: Decision trace section (test mode only) ────────── */
  function cases() {
    const run = list => { const s = fresh(); let n = 0, first = null; list.forEach(([day, r]) => { if (record(s, day, r)) { n++; if (!first) first = day; } }); return { s, n, first }; };
    const five = days => days.map(d => [d, 'PERFECT']);
    const out = {
      one: run([['d23', 'PERFECT']]),
      two_days: run(five(['d23', 'd23', 'd23', 'd24', 'd24'])),
      three_days: run(five(['d23', 'd23', 'd24', 'd24', 'd25'])),
      repeat: run(five(['d23', 'd23', 'd24', 'd24', 'd25']).concat(five(['d26', 'd26', 'd26'])))
    };
    return out;
  }
  function traceHtml() {
    const st = ensure(Object.assign({}, P()));
    const tr = k => T('trace', k);
    const res = c => (c.n === 0 ? tr('res_locked') : c.s.pour_perfect_count > 5 ? tr('res_once') : fill(tr('res_unlocked'), { day: dayName(c.first) }));
    const cs = cases();
    const award = st.barista_awarded ? tr('award_done') : st.barista_award_pending ? tr('award_pending') : tr('award_none');
    const F = G.future, zf = (zg() || {}).future || {};
    return `<section data-trace="galley"><h3>${esc(tr('h'))}</h3><p class="cb-help">${esc(tr('help'))}</p>
      <p class="cb-kv"><b>${esc(tr('made'))}</b> <span data-k="made">${st.pour_total}</span> · <b>${esc(tr('perfect'))}</b> <span data-k="perfect">${st.pour_perfect_count}</span> · <b>${esc(tr('days'))}</b> <span data-k="days">${esc(st.pour_perfect_days.map(dayName).join(', ') || '—')}</span></p>
      <p class="cb-kv"><b>${esc(tr('unlocked'))}</b> <span data-k="unlocked">${esc(st.barista_unlocked ? fill(tr('unlocked_on'), { day: dayName(st.barista_unlocked_day) }) : tr('locked'))}</span> · <b>${esc(tr('award'))}</b> <span data-k="award">${esc(award)}</span></p>
      <p class="cb-help">${esc(tr('rule'))}</p>
      <h4>${esc(tr('check_h'))}</h4><div class="cb-scroll"><table class="cb-elig"><thead><tr><th>${esc(tr('th_case'))}</th><th>${esc(tr('th_result'))}</th></tr></thead><tbody>
      ${['one', 'two_days', 'three_days', 'repeat'].map(k => `<tr data-case="${k}" data-unlocks="${cs[k].n}"><td>${esc(T('trace', 'cases', k))}</td><td>${esc(res(cs[k]))}</td></tr>`).join('')}</tbody></table></div>
      <h4>${esc(tr('preview_h'))}</h4><pre class="gl-cert">${esc((V.settings.lang === 'zh' && zf.certificate) || F.certificate)}</pre></section>`;
  }
  if (window.VoyageDays && window.VoyageDays.addTrace) window.VoyageDays.addTrace(traceHtml);

  window.VoyageGalley = { open, grade, swing, zones: ZONES.slice(), shown: () => (U.phase === 'pick' ? null : U.shown), phase: () => U.phase, rule: Object.assign({}, RULE, { band: Object.assign({}, BAND), sweep: Object.assign({}, SWEEP), step: STEP, guard_ms: GUARD_MS }), record, fresh, state: () => { const p = P(), out = {}; Object.keys(FIELDS()).forEach(k => { out[k] = p[k] != null ? JSON.parse(JSON.stringify(p[k])) : FIELDS()[k]; }); return out; }, cases };
})();
