/* morale.js */
/* morale.js */
/*
 * Voyage Game — Crew Morale (v0.8): one shared value, changed only by a few story events.
 *
 * Design [SPEC §4, §11; team directive 2026-10-25]: morale is an outcome of what the crew lives through and of the
 * Captain's decisions, not a score. Players see a bar in the HUD that grows or shrinks; never a number, a percentage,
 * a "+1" or a verdict. Numbers, event IDs and the adjustment log are for facilitators (Decision trace, event log).
 *
 *   Action  { morale: 'EVENT_ID' }   applies the event defined in content/meta.js → meta.morale.events, at most once per run.
 *   State   V.persistent.crew_morale (number) and V.persistent.morale_events (IDs applied, in order): carried across
 *           chapters with the rest of the persistent state, read by the route snapshot (chart.js).
 *   API     window.VoyageMorale: value, start, events (log), snapshot(), apply(id)
 *   Retired An event marked `retired: true` in meta.morale.events is never applied (value and history stay as they are;
 *           the log gets `morale_retired_ignored`). Its definition stays only so older records can be read.
 * Authority [Phase 3C.1]. Until Day 23 is handed off to Day 24 the value is V.persistent.crew_morale, as before. After
 *   the handoff the Campaign State is the authority (VoyageCampaign.morale()): value, band, snapshot() and everything
 *   drawn here read that, and V.persistent.crew_morale is only the record of where Day 23 ended. apply() is the legacy
 *   story-event path: after the handoff it changes nothing and is refused (`morale_legacy_refused`), so the two can never
 *   disagree. The display redraws on the window event `voyage:campaign`. `events` / snapshot().events stay the legacy
 *   story-event history; Incidents are not morale events and are never listed there.
 * Range, start value and step sizes are PROVISIONAL (meta.morale.provisional); the spec has not set them yet.
 *
 * [V2.2 · user decision 2026-11-16] With the UI shell the top bar shows a word with a coloured dot (Cohesive / Strained /
 * Divided, bands in meta.morale.bands: 6–10 / 3–5 / 0–2) and the bar only on hover or keyboard focus. Still no number,
 * percentage or "+1" anywhere a player can read.
 */
(function () {
  'use strict';
  const V = window.Voyage, C = window.VOYAGE_CONTENT;
  if (!V) return;
  const M = Object.assign({ min: 0, max: 10, start: 6, events: {} }, (C.meta && C.meta.morale) || {});
  V.persistent = V.persistent || {};
  if (V.persistent.crew_morale == null) V.persistent.crew_morale = M.start;
  if (!Array.isArray(V.persistent.morale_events)) V.persistent.morale_events = [];
  const history = [];
  const clamp = v => Math.max(M.min, Math.min(M.max, v));
  const reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const frac = v => (clamp(v) - M.min) / (M.max - M.min);
  // Who holds the value now. campaign-state.js loads after this file, so it is looked up when needed, never at load.
  const campaign = () => { const K = window.VoyageCampaign; return K && typeof K.isActive === 'function' && typeof K.morale === 'function' && K.isActive() ? K : null; };
  const current = () => { const K = campaign(), m = K && K.morale(); return m && Number.isInteger(m.value) ? m.value : V.persistent.crew_morale; };

  /* ── HUD: no numbers anywhere a player can see or hear ── */
  const hud = document.getElementById('hud');
  const slot = document.getElementById('hud-status');
  const BANDS = Object.assign({ cohesive: 6, strained: 3 }, M.bands || {});
  const band = v => (v >= BANDS.cohesive ? 'cohesive' : v >= BANDS.strained ? 'strained' : 'divided');
  const box = document.createElement(slot ? 'button' : 'div');
  box.className = 'hud-morale' + (slot ? ' hud-stat' : ''); box.id = 'hud-morale';
  if (slot) {
    // [V2.2 UI shell] Status slot: crew icon, "Crew morale", dot + word. The bar sits in the tooltip (hover / focus).
    box.type = 'button'; box.setAttribute('aria-describedby', 'tip-morale');
    box.innerHTML = '<svg class="hs-icon" viewBox="0 0 36 28" fill="currentColor" aria-hidden="true"><circle cx="18" cy="8" r="5"/><path d="M8 27c0-7 4.5-11 10-11s10 4 10 11z"/><circle cx="6.5" cy="11" r="3.6" opacity=".75"/><path d="M0 26c0-5 2.6-8 6.5-8 1 0 1.9.2 2.7.6C7 20.8 6 23.5 5.8 26z" opacity=".75"/><circle cx="29.5" cy="11" r="3.6" opacity=".75"/><path d="M36 26c0-5-2.6-8-6.5-8-1 0-1.9.2-2.7.6 2.2 2.2 3.2 4.9 3.4 7.4z" opacity=".75"/></svg>'
      + '<span class="hs-text"><span class="hm-label hs-k"></span><span class="hs-v"><i class="hs-dot" aria-hidden="true"></i><span class="hm-word"></span></span></span>'
      + '<span class="hud-tip" role="tooltip" id="tip-morale"><b class="tip-h hm-tip-h"></b><span class="hm-track" aria-hidden="true"><span class="hm-fill"></span></span><span class="tip-p hm-tip-p"></span></span>';
    slot.prepend(box);
  } else {
    box.setAttribute('role', 'img');
    box.innerHTML = '<span class="hm-label"></span><span class="hm-track" aria-hidden="true"><span class="hm-fill"></span></span>';
    if (hud) hud.insertBefore(box, hud.querySelector('.hud-actions'));
  }
  const fill = box.querySelector('.hm-fill'), label = box.querySelector('.hm-label');
  function describe() {
    const d = current() - M.start;
    return V.ui(d > 0 ? 'morale_up' : d < 0 ? 'morale_down' : 'morale_same');
  }
  function draw() {
    label.textContent = V.ui('morale_label');
    const now = current();
    fill.style.width = (frac(now) * 100).toFixed(1) + '%';
    if (!slot) { box.setAttribute('aria-label', describe()); return; }
    const b = band(now), d = now - M.start;
    box.dataset.band = b;
    box.querySelector('.hm-word').textContent = V.ui('morale_' + b);
    box.querySelector('.hm-tip-h').textContent = V.ui('morale_label');
    box.querySelector('.hm-tip-p').textContent = V.ui(d > 0 ? 'morale_tip_up' : d < 0 ? 'morale_tip_down' : 'morale_tip_same');
    box.setAttribute('aria-label', V.ui('morale_label') + ': ' + V.ui('morale_' + b));
  }
  draw();
  new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  let pulseT = 0;
  function pulse(dir) {
    if (reduce) return;
    box.classList.remove('is-up', 'is-down'); void box.offsetWidth;
    box.classList.add(dir > 0 ? 'is-up' : 'is-down');
    clearTimeout(pulseT); pulseT = setTimeout(() => box.classList.remove('is-up', 'is-down'), 1100);
  }

  // The Campaign State changed, or took over: show its value. The bar pulses only if the value itself moved.
  let shown = current();
  // A value that was restored from a record did not move: it is shown as it is, without the pulse. [Save/Load stage 1]
  window.addEventListener('voyage:campaign', e => { const now = current(), restored = !!(e && e.detail && e.detail.type === 'RESTORE'); draw(); if (!restored && now !== shown) pulse(now - shown); shown = now; });
  window.addEventListener('voyage:restored', () => { draw(); shown = current(); });

  /* ── Events ───────────────────────────────────────────────────────── */
  function apply(id) {
    const def = M.events[id];
    if (!def) { console.warn('[morale] unknown event', id); V.log.log('morale_unknown', { id }); return false; }
    if (def.retired) { V.log.log('morale_retired_ignored', { id }); return false; }
    // After the handoff this legacy path must not move a value nobody reads any more. Nothing is changed anywhere.
    if (campaign()) { V.log.log('morale_legacy_refused', { id, reason: 'CAMPAIGN_STATE_ACTIVE' }); return false; }
    if (V.persistent.morale_events.includes(id)) { V.log.log('morale_repeat_ignored', { id }); return false; }
    const before = V.persistent.crew_morale, after = clamp(before + def.delta);
    V.persistent.crew_morale = after;
    V.persistent.morale_events.push(id);
    const rec = { id, delta: def.delta, before, after, ship_time: V.shipTime(), scene: V.state.scene, t: V.log.now() };
    history.push(rec);
    V.log.log('morale_event', rec);
    draw(); shown = after;
    if (after !== before) pulse(after - before);
    return true;
  }
  // Waits for the bar to finish moving (about 0.9 s) so the change is seen before the story moves on.
  V.registerAction('morale', async id => { if (apply(id)) await sleep(reduce ? 0 : 900); });

  window.VoyageMorale = {
    config: M, apply, draw,
    get value() { return current(); },
    get authority() { return campaign() ? 'CAMPAIGN' : 'LEGACY'; },
    get start() { return M.start; },
    get events() { return history.slice(); },
    get band() { return band(current()); },
    // `value` is the current value from whoever holds it (`authority`); `events` is the legacy story-event history only.
    snapshot: () => ({ value: current(), authority: campaign() ? 'CAMPAIGN' : 'LEGACY', start: M.start, min: M.min, max: M.max, provisional: !!M.provisional,
      events: history.map(h => ({ id: h.id, delta: h.delta, before: h.before, after: h.after, ship_time: h.ship_time, scene: h.scene })) })
  };
})();
