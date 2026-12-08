/* hud.js */
/* hud.js */
/*
 * Northlight UI shell (V2.2, style guide Phase 1): the two top-bar panels that are new with the shell.
 *
 *   Voyage   the delivery deadline (as written in the Day 23 content), crew morale (word + bar) and cargo (check status),
 *            read from the game state. No arrival estimate (the game has none: "nobody aboard has a reliable estimate").
 *   Cargo    [user decision 2026-11-16] top-bar status of what has been checked: "Partially checked" until the player has
 *            been shown a Hold 2 result, then "Checked" or "Problem found" (meta.cargoStatus), with the game's own result
 *            sentence in the tooltip. Reads chart.js D.cargo (the reported state), never the hidden world. Hidden in
 *            memory scenes. The arrival levels and loss icons (docs/cargo-status-spec.md) wait for the ending.
 *   Map      not built yet (style guide Phase 2). The button says so; it never commits or previews a route.
 *
 * Read-only: nothing here changes rules, state, tasks or the route. Opening a panel is logged as `hud_panel` (new, additive).
 * While a panel is open, grouped conversations and ambient subtitles wait (engine.js overlayOpen()).
 */
(function () {
  'use strict';
  const V = window.Voyage;
  if (!V) return;
  const $ = id => document.getElementById(id);
  const btnVoyage = $('btn-voyage'), btnMap = $('btn-map'), popVoyage = $('hud-voyage'), popMap = $('hud-map');
  if (!btnVoyage || !popVoyage) return;

  // Strings: engine.js UI_EN (English) and content/meta.js (中文), keys hp_*.
  const t = k => V.ui('hp_' + k);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function moraleRow() {
    const M = window.VoyageMorale;
    if (!M) return '';
    const cfg = M.config, v = M.value, d = v - M.start, b = M.band;
    const pct = ((Math.max(cfg.min, Math.min(cfg.max, v)) - cfg.min) / (cfg.max - cfg.min) * 100).toFixed(1);
    const says = V.ui(d > 0 ? 'morale_tip_up' : d < 0 ? 'morale_tip_down' : 'morale_tip_same');
    return `<div class="hp-row"><dt>${esc(t('v_morale'))}</dt>
      <dd data-band="${b}"><i class="hs-dot" aria-hidden="true"></i>${esc(V.ui('morale_' + b))}<span class="hm-track hp-track" aria-hidden="true"><span class="hm-fill" style="width:${pct}%"></span></span></dd>
      <p class="hp-note">${esc(says)}</p></div>`;
  }

  /* ── Cargo: what has been checked so far ─────────────────────────── */
  const CS = Object.assign({ checked: [], problem: [] }, (V.content.meta && V.content.meta.cargoStatus) || {});
  function cargoState() {
    const D = window.Day23 && window.Day23.D, k = D && D.cargo;
    const id = k && CS.checked.includes(k) ? 'checked' : k && CS.problem.includes(k) ? 'problem' : 'partial';
    let body = V.ui('cargo_tip_partial');
    if (id !== 'partial') {
      const zh = V.settings.lang === 'zh' && V.i18n.zh, zd = zh && ((zh.days && zh.days.d23) || zh.day23);
      const txt = (zd && zd.cargo && zd.cargo[k]) || ((V.content.days.d23 || {}).cargo || {})[k] || k;
      body = V.ui('cargo_hold2', { t: txt });
    }
    return { id, key: k || null, label: V.ui('cargo_' + id), body };
  }
  const slot = $('hud-status');
  let cargoBtn = null, lastCargo = null;
  if (slot) {
    cargoBtn = document.createElement('button');
    cargoBtn.type = 'button'; cargoBtn.id = 'hud-cargo'; cargoBtn.className = 'hud-stat hud-cargo'; cargoBtn.setAttribute('aria-describedby', 'tip-cargo');
    cargoBtn.innerHTML = '<svg class="hs-icon" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M16 3l12 6v14l-12 6-12-6V9z"/><path d="M4 9l12 6 12-6M16 15v14"/><path d="M10 6l12 6" opacity=".7"/></svg>'
      + '<span class="hs-text"><span class="hs-k" data-k></span><span class="hs-v"><i class="hs-dot" aria-hidden="true"></i><span data-v></span></span></span>'
      + '<span class="hud-tip" role="tooltip" id="tip-cargo"><b class="tip-h" data-th></b><span class="tip-p" data-tb></span></span>';
    slot.appendChild(cargoBtn);
  }
  function drawCargo() {
    if (!cargoBtn) return;
    const c = cargoState();
    cargoBtn.dataset.state = c.id;
    cargoBtn.querySelector('[data-k]').textContent = V.ui('hud_cargo');
    cargoBtn.querySelector('[data-v]').textContent = c.label;
    cargoBtn.querySelector('[data-th]').textContent = c.label;
    cargoBtn.querySelector('[data-tb]').textContent = c.body;
    cargoBtn.setAttribute('aria-label', V.ui('hud_cargo') + ': ' + c.label);
    if (lastCargo !== null && lastCargo !== c.id) V.log.log('hud_cargo_status', { from: lastCargo, to: c.id, cargo: c.key });
    lastCargo = c.id;
  }
  function cargoRow() {
    const c = cargoState();
    return `<div class="hp-row"><dt>${esc(V.ui('hud_cargo'))}</dt><dd data-state="${c.id}"><i class="hs-dot" aria-hidden="true"></i>${esc(c.label)}</dd><p class="hp-note">${esc(c.body)}</p></div>`;
  }

  const draw = {
    voyage() {
      popVoyage.innerHTML = `<div class="hp-head"><h2 id="hud-voyage-h">${esc(t('v_title'))}</h2><button type="button" class="hp-x" data-close aria-label="${esc(t('close'))}">×</button></div>
        <dl>
          <div class="hp-row"><dt>${esc(t('v_deadline'))}</dt><dd>${esc(V.ui('tl_due'))} <span class="hp-fixed">${esc(t('v_fixed'))}</span></dd></div>
          ${moraleRow()}
          ${document.getElementById('hud').classList.contains('is-memory') ? '' : cargoRow()}
        </dl>
        <p class="hp-foot">${esc(t('v_journal'))}</p>`;
    },
    map() {
      popMap.innerHTML = `<div class="hp-head"><h2 id="hud-map-h">${esc(t('m_title'))}</h2><button type="button" class="hp-x" data-close aria-label="${esc(t('close'))}">×</button></div>
        <p class="hp-body">${esc(t('m_body'))}</p>`;
    }
  };
  const pops = { voyage: [btnVoyage, popVoyage], map: [btnMap, popMap] };
  let open = null;

  function close(how) {
    if (!open) return;
    const [b, p] = pops[open];
    p.hidden = true; b.setAttribute('aria-expanded', 'false');
    V.log.log('hud_panel_close', { panel: open, how: how || 'button' });
    open = null;
  }
  function show(name, via) {
    const was = open;
    close(via === 'toggle' ? 'toggle' : 'switch');
    if (was === name) return;
    const [b, p] = pops[name];
    draw[name]();
    p.hidden = false; b.setAttribute('aria-expanded', 'true');
    open = name;
    V.log.log('hud_panel', { panel: name, scene: V.state.scene });
    const x = p.querySelector('[data-close]'); if (x) x.focus({ preventScroll: true });
  }

  btnVoyage.addEventListener('click', e => { e.stopPropagation(); show('voyage', 'toggle'); });
  if (btnMap && popMap) btnMap.addEventListener('click', e => { e.stopPropagation(); show('map', 'toggle'); });
  for (const name of Object.keys(pops)) {
    const p = pops[name][1]; if (!p) continue;
    p.addEventListener('click', e => {
      e.stopPropagation();
      if (e.target.closest('[data-close]')) { const b = pops[name][0]; close('button'); b.focus({ preventScroll: true }); }
    });
  }
  document.addEventListener('pointerdown', e => {
    if (!open) return;
    const [b, p] = pops[open];
    if (!p.contains(e.target) && !b.contains(e.target)) close('outside');
  }, true);
  document.addEventListener('keydown', e => {
    if (!open || e.key !== 'Escape') return;
    e.preventDefault();
    const b = pops[open][0]; close('escape'); b.focus({ preventScroll: true });
  });
  // Icon-only buttons (narrow bars, sound, settings) get a tooltip with their label, kept in step with the label.
  const hudEl = document.getElementById('hud');
  function syncTitles() {
    hudEl.querySelectorAll('.chip.nav').forEach(b => {
      const l = b.querySelector('.nav-l'); const txt = (b.getAttribute('aria-label') || (l ? l.textContent : '')).trim();
      if (txt && b.title !== txt) b.title = txt;
    });
  }
  syncTitles();
  new MutationObserver(syncTitles).observe(hudEl, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-label'] });
  // The status buttons open the Voyage panel (as in the design preview).
  [document.getElementById('hud-morale'), cargoBtn].forEach(b => { if (b && b.tagName === 'BUTTON') b.addEventListener('click', e => { e.stopPropagation(); show('voyage', 'toggle'); }); });
  // Cargo follows the reported Hold 2 result (14:00 report, 17:30 result), each scene change and the language.
  drawCargo();
  V.log.on(e => { if (e.type === 'resolution' || e.type === 'outcome' || e.type === 'scene_enter' || e.type === 'session_start') drawCargo(); });
  new MutationObserver(drawCargo).observe(document.getElementById('hud-when'), { childList: true, characterData: true, subtree: true });
  // Redraw in the other language, and keep the morale row current while the panel is open.
  new MutationObserver(() => { drawCargo(); if (open) draw[open](); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  // [3C.1] The Campaign State changed or took over: the open panel shows the same morale as the top bar.
  window.addEventListener('voyage:campaign', () => { if (open) draw[open](); });
  // [Save/Load stage 2] A recorded voyage was put back: the cargo status and an open panel are drawn from it. Reads only.
  window.addEventListener('voyage:restored', () => { drawCargo(); if (open) draw[open](); });
  window.VoyageHud = { show, close, get open() { return open; } };
})();
