/* map */
/* [V2.3 map] The HUD Map: a schematic navigation chart in a large panel under the top bar.
   It is a reading tool. Opening it, selecting a place or highlighting a route changes nothing in the game: no flag, no
   route selection, no clock, no evidence. The only route state it shows is the one the game already holds:
     committed route  ← Voyage.persistent.route_id (written once by the 18:00 confirmation)
     what is known    ← whether the briefing notes (EV_BRIEFING) and the Day 11 log entry (EV_P_LOG_1130) are in the Journal
     where the ship is ← the current scene (the latest established place or leg; never a position computed from the timeline)
   All route wording comes from the Day 23 route data (days.d23.route.options, text.chart_*, text.time_*), the same source
   as the 18:00 comparison. Route ids stay OUTER_PELAGIC and SHERRARD_SOUND. Geography is schematic: no coordinates,
   distances, coastlines or travel times. New log events only: map_open, map_select, map_close. */
(function () {
  'use strict';
  const V = window.Voyage, TX = window.VoyageChartText; if (!V || !TX) return;
  const btn = document.getElementById('btn-map'); if (!btn) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const zh = () => V.settings.lang !== 'en';
  const O = 'OUTER_PELAGIC', I = 'SHERRARD_SOUND';
  const T = {
    en: { title: 'Schematic Navigation Chart', sub: 'M/S Cormorant · not to scale · no distances', close: 'Close', pick: 'Select a route to see what is known about it.', compare: 'You can compare routes here. The final decision comes at Point Meridian.',
      place: 'Place', route: 'Route', terskel: 'Terskel Cove', terskel_1: 'Anchorage on Day 11.', terskel_2: 'You stopped here for about five hours to secure the clinic cargo and seal the vent.',
      pm_1: 'The two routes to Northlight divide here.', pm_2: 'Reached on Day 23 at 18:00 ST. The route is chosen there.', pm_3: 'Route committed here on Day 23 at 18:00 ST: {route}.',
      ns_1: 'Destination. Medical and scientific supplies are due Day 28, 07:30 ST.',
      known: 'What is known', later: 'The crew will go over both routes at the Day 23 briefing.', time: 'Sailing time',
      undecided: 'Not decided. This is only a preview: the route is chosen at Point Meridian.', committed: 'Committed · Day 23, 18:00 ST', not_taken: 'Not taken',
      ship: 'M/S Cormorant', at_terskel: 'Day 11 · at anchor, Terskel Cove', leg: '{day} · on passage to Point Meridian', at_pm: 'Day 23 · at Point Meridian', on_route: '{day} · on the {route}',
      leg_note: 'Marked on the leg, not at an exact position.', from: 'from Day 1', go_decide: 'Back to the route decision', legend_c: 'committed route', legend_p: 'possible route' },
    zh: { title: '示意航海图', sub: 'M/S Cormorant · 不按比例 · 不表示距离', close: '关闭', pick: '点击一条航线，查看目前掌握的信息。', compare: '这里可以比较航线。正式选路要到 Meridian 岬时才决定。',
      place: '地点', route: '航线', terskel: 'Terskel 海湾', terskel_1: '第 11 天的锚地。', terskel_2: '你在这里停了大约五小时，加固医疗物资并封好通风口。',
      pm_1: '去 Northlight 的两条航线在这里分开。', pm_2: '第 23 天船时 18:00 到达，在那里选定航线。', pm_3: '第 23 天船时 18:00 在这里确定了航线：{route}。',
      ns_1: '目的地。医疗与科研物资须在第 28 天 07:30（船时）前送达。',
      known: '目前掌握的信息', later: '第 23 天的晨会上，船员会一起过一遍两条航线。', time: '航行时间',
      undecided: '尚未决定。这里只是预览，正式选路要到 Meridian 岬。', committed: '已确定 · 第 23 天船时 18:00', not_taken: '未选',
      ship: 'M/S Cormorant', at_terskel: '第 11 天 · 在 Terskel 海湾锚泊', leg: '{day} · 驶往 Meridian 岬途中', at_pm: '第 23 天 · 在 Meridian 岬', on_route: '{day} · 在{route}上',
      leg_note: '只标在这一段航程上，不代表准确位置。', from: '自第 1 天', go_decide: '回到选航线的页面', legend_c: '已确定的航线', legend_p: '可选航线' }
  };
  const tx = (k, v) => { let s = (zh() && T.zh[k]) || T.en[k] || ''; if (v) Object.keys(v).forEach(n => { s = s.replace('{' + n + '}', v[n]); }); return s; };
  const has = id => { const c = window.VoyageCards && window.VoyageCards.get(id); return !!(c && c.obtainedAt != null); };

  /* ── What the game already knows ───────────────────────────────────── */
  function status() {
    const id = V.state.scene, sc = V.content.scenes[id] || {}, committed = V.persistent && V.persistent.route_id ? V.persistent.route_id : null;
    const dayTxt = (() => { const zt = zh() && V.i18n && V.i18n[V.settings.lang], z = zt && zt.scenes && zt.scenes[id]; return (z && z.day) || sc.day || ''; })();
    // [12-01] Days 24–25 are played in the route's own scenes (outer_d24_…, outer_d25_…): the ship is on the route on any
    // scene dated after Day 23, not only on the two d24_ opening scenes (it was drawn back at Point Meridian there).
    const dayNo = parseInt((String(sc.day || '').match(/\d+/) || [])[0], 10) || 0;
    let ship;
    if (sc.period === 'memory') ship = { at: 'terskel', label: tx('at_terskel') };
    else if (committed && (/^d24_/.test(id || '') || dayNo >= 24)) ship = { at: committed, label: tx('on_route', { day: dayTxt, route: TX.routeOpt(committed, 'title') }) };
    else if (id === 'd23_1800' || committed) ship = { at: 'pm', label: tx('at_pm') };
    else ship = { at: 'leg', label: tx('leg', { day: dayTxt }), note: tx('leg_note') };
    return { committed, briefed: has('EV_BRIEFING'), terskelKnown: has('EV_P_LOG_1130'), ship, deciding: (() => { const b = document.getElementById('cb'); return !!(b && !b.hidden && b.dataset.mode === 'route'); })() };
  }

  /* ── Drawing (viewBox 1000 × 620, schematic) ───────────────────────── */
  const P = { terskel: [150, 470], pm: [440, 340], ns: [850, 140] };
  const PATH = { [O]: 'M440,340 C430,150 660,70 850,140', [I]: 'M440,340 C620,420 800,360 850,140' };
  const MID = { leg: [295, 405], [O]: [560, 150], [I]: [690, 352] };
  function chart(st, sel) {
    const lab = (id, x, y, anchor) => `<text class="nm-rname nm-on-${id === O ? 'outer' : 'inner'}${st.committed && st.committed !== id ? ' is-other' : ''}" x="${x}" y="${y}" text-anchor="${anchor}">${esc(TX.routeOpt(id, 'title'))}</text><text class="nm-rsub" x="${x}" y="${y + 20}" text-anchor="${anchor}">${esc(TX.routeOpt(id, 'sub'))}</text>`;
    const rt = id => { const c = st.committed === id, other = st.committed && !c, on = sel === id;
      return `<g class="nm-route${c ? ' is-committed' : ''}${other ? ' is-other' : ''}${on ? ' is-sel' : ''} nm-${id === O ? 'outer' : 'inner'}" data-nm-route="${id}" tabindex="0" role="button" aria-pressed="${on}" aria-label="${esc(TX.routeOpt(id, 'title'))}">
        <path class="nm-hit" d="${PATH[id]}"/>${id === I ? `<path class="nm-chan" d="${PATH[id]}"/>` : ''}<path class="nm-line" d="${PATH[id]}"/>${id === O ? lab(O, 470, 62, 'start') : lab(I, 700, 440, 'middle')}</g>`; };
    const place = (k, name, dx, dy, anchor) => `<g class="nm-place${sel === k ? ' is-sel' : ''}" data-nm-place="${k}" tabindex="0" role="button" aria-pressed="${sel === k}" aria-label="${esc(name)}">
      <circle class="nm-hit" cx="${P[k][0]}" cy="${P[k][1]}" r="26"/>${k === 'ns' ? `<rect class="nm-dot nm-dest" x="${P[k][0] - 8}" y="${P[k][1] - 8}" width="16" height="16"/>` : `<circle class="nm-dot" cx="${P[k][0]}" cy="${P[k][1]}" r="${k === 'pm' ? 8 : 6}"/>`}
      <text class="nm-name" x="${P[k][0] + dx}" y="${P[k][1] + dy}" text-anchor="${anchor}">${esc(name)}</text></g>`;
    const onRoute = st.ship.at === O || st.ship.at === I || st.ship.at === 'leg';      // [12-01] under way the label sits under the ship, clear of the line it is on
    const sp = st.ship.at === 'terskel' ? P.terskel : st.ship.at === 'pm' ? P.pm : MID[st.ship.at];
    const grid = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `<line x1="${i * 100}" y1="0" x2="${i * 100}" y2="620"/>`).join('') + [1, 2, 3, 4, 5].map(i => `<line x1="0" y1="${i * 103}" x2="1000" y2="${i * 103}"/>`).join('');
    return `<svg class="nm-svg" viewBox="0 0 1000 620" role="group" aria-label="${esc(tx('title'))}">
      <rect class="nm-paper" x="0" y="0" width="1000" height="620" rx="6"/><g class="nm-grid">${grid}</g><rect class="nm-border" x="14" y="14" width="972" height="592" rx="3"/>
      <g class="nm-rose" transform="translate(120,130)"><circle r="54"/><circle r="40"/><path d="M0,-66 L9,-9 L66,0 L9,9 L0,66 L-9,9 L-66,0 L-9,-9 Z"/><path class="nm-rose-n" d="M0,-66 L9,-9 L0,0 Z"/><text x="0" y="-74" text-anchor="middle">N</text></g>
      <path class="nm-track" d="M40,560 C80,520 110,490 150,470"/><text class="nm-small" x="46" y="586">${esc(tx('from'))}</text>
      <path class="nm-track nm-sailed" d="M150,470 C250,440 350,400 440,340"/>
      ${rt(O)}${rt(I)}
      ${place('terskel', tx('terskel'), 16, 32, 'start')}${place('pm', TX.say('chart_here'), -18, -16, 'end')}${place('ns', TX.say('chart_dest'), 0, -62, 'middle')}
      <text class="nm-small nm-due" x="${P.ns[0]}" y="${P.ns[1] - 42}" text-anchor="middle">${esc(TX.say('chart_due'))}</text>
      <g class="nm-ship" transform="translate(${sp[0]},${sp[1]})"><circle r="17"/><path d="M-10,3 h20 l-4,7 h-12 z M-2,3 v-11 l8,6 z"/></g>
      <text class="nm-shiplab" x="${sp[0] + (onRoute ? 14 : 24)}" y="${sp[1] + (onRoute ? 36 : st.ship.at === 'pm' ? -16 : 5)}">${esc(st.ship.label)}</text>
    </svg>`;
  }
  function info(st, sel) {
    if (!sel) return `<p class="nm-pick">${esc(tx('pick'))}</p>${st.committed ? '' : `<p class="nm-pick">${esc(tx('compare'))}</p>`}<p class="nm-shipline"><b>${esc(tx('ship'))}</b> ${esc(st.ship.label)}${st.ship.note ? `<br><span>${esc(st.ship.note)}</span>` : ''}</p>`;
    if (sel === O || sel === I) {
      const c = st.committed === sel, pts = TX.routeOpt(sel, 'points') || [];
      const state = st.committed ? `<p class="nm-state ${c ? 'is-committed' : 'is-other'}">${esc(tx(c ? 'committed' : 'not_taken'))}</p>` : `<p class="nm-state">${esc(tx('undecided'))}</p>`;
      const known = st.briefed
        ? `<h4>${esc(tx('known'))}</h4><ul>${pts.map(p => `<li>${esc(p)}</li>`).join('')}</ul><h4>${esc(tx('time'))}</h4><p>${esc(TX.say('time_' + sel))}</p>`
        : `<h4>${esc(tx('known'))}</h4><p>${esc(TX.say(sel === O ? 'chart_outer' : 'chart_inner'))}</p><p class="nm-later">${esc(tx('later'))}</p>`;
      return `<p class="nm-kind">${esc(tx('route'))}</p><h3 class="nm-on-${sel === O ? 'outer' : 'inner'}">${esc(TX.routeOpt(sel, 'title'))}</h3><p class="nm-sub">${esc(TX.routeOpt(sel, 'sub'))}</p>${known}${state}`;
    }
    const name = sel === 'terskel' ? tx('terskel') : sel === 'pm' ? TX.say('chart_here') : TX.say('chart_dest');
    const body = sel === 'terskel' ? [tx('terskel_1')].concat(st.terskelKnown ? [tx('terskel_2')] : [])
      : sel === 'pm' ? [tx('pm_1')].concat(st.committed ? [tx('pm_3', { route: TX.routeOpt(st.committed, 'title') })] : st.briefed ? [tx('pm_2')] : [])
      : [tx('ns_1')];
    return `<p class="nm-kind">${esc(tx('place'))}</p><h3>${esc(name)}</h3>${body.map(b => `<p>${esc(b)}</p>`).join('')}`;
  }

  /* ── Panel ─────────────────────────────────────────────────────────── */
  const box = document.createElement('div'); box.id = 'navmap'; box.className = 'navmap'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'navmap-title');
  document.body.appendChild(box);
  let sel = null, openedAt = 0;
  function draw(focus) {
    const st = status(), h = document.getElementById('hud');
    box.style.setProperty('--nm-top', (h ? Math.round(h.getBoundingClientRect().bottom + 8) : 90) + 'px');
    box.innerHTML = `<div class="nm-card"><header class="nm-head"><div><h2 id="navmap-title">${esc(tx('title'))}</h2><p>${esc(tx('sub'))}</p></div><button type="button" class="nm-x" data-nm-close>${esc(tx('close'))} ✕</button></header>
      <div class="nm-body"><div class="nm-chart">${chart(st, sel)}</div><aside class="nm-info" aria-live="polite">${info(st, sel)}${st.deciding ? `<button type="button" class="nm-go" data-nm-close>${esc(tx('go_decide'))}</button>` : ''}</aside></div></div>`;
    if (focus) { const f = box.querySelector(focus); if (f) f.focus({ preventScroll: true }); }
  }
  function open(via) {
    if (!box.hidden || !V.state.started) return;
    if (window.VoyageHud && window.VoyageHud.open) window.VoyageHud.close('switch');
    sel = null; draw('[data-nm-close]'); box.hidden = false; openedAt = V.log.now(); btn.setAttribute('aria-expanded', 'true');
    V.log.log('map_open', { via: via || 'hud', scene: V.state.scene, committed: status().committed });
  }
  function close(how) {
    if (box.hidden) return;
    box.hidden = true; box.innerHTML = ''; btn.setAttribute('aria-expanded', 'false');
    V.log.log('map_close', { how: how || 'button', open_ms: V.log.now() - openedAt });
    btn.focus({ preventScroll: true });
  }
  function pick(kind, id, via) {
    sel = sel === id ? null : id;
    V.log.log('map_select', { kind, id, selected: sel === id, via });
    draw(sel ? `[data-nm-${kind}="${id}"]` : null);
  }
  // The Map button opens the chart (the old placeholder popover is no longer shown).
  btn.addEventListener('click', e => { e.stopImmediatePropagation(); e.preventDefault(); if (box.hidden) open('hud'); else close('toggle'); }, true);
  box.addEventListener('click', e => {
    e.stopPropagation();
    if (e.target === box || e.target.closest('[data-nm-close]')) return close(e.target === box ? 'backdrop' : 'button');
    const r = e.target.closest('[data-nm-route]'); if (r) return pick('route', r.dataset.nmRoute, 'pointer');
    const p = e.target.closest('[data-nm-place]'); if (p) return pick('place', p.dataset.nmPlace, 'pointer');
  });
  ['pointerdown', 'mousedown', 'touchstart'].forEach(ty => box.addEventListener(ty, e => e.stopPropagation()));
  // Keyboard: Escape closes; Enter / Space act on the focused chart item; nothing typed here reaches the dialogue underneath.
  document.addEventListener('keydown', e => {
    if (box.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return close('escape'); }
    if (e.key === ' ' || e.key === 'Enter') {
      const t = e.target, r = t.closest && t.closest('[data-nm-route]'), p = t.closest && t.closest('[data-nm-place]');
      if (r || p) { e.preventDefault(); e.stopPropagation(); return r ? pick('route', r.dataset.nmRoute, 'key') : pick('place', p.dataset.nmPlace, 'key'); }
      if (!(t.closest && t.closest('#navmap'))) { e.preventDefault(); e.stopPropagation(); }
      else e.stopPropagation();
      return;
    }
    if (e.key !== 'Tab') e.stopPropagation();
  }, true);
  new MutationObserver(() => { if (!box.hidden) draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  window.addEventListener('resize', () => { if (!box.hidden) draw(); });
  // [Save/Load stage 2] A recorded voyage was put back: an open map is drawn from it (route, cards, position). Reads only.
  window.addEventListener('voyage:restored', () => { if (!box.hidden) draw(); });
  // { map: 'via' } in content: a scene object (the chart on the desk) opens the same read-only Map as the top-bar button.
  V.registerAction('map', via => { open(typeof via === 'string' ? via : 'scene'); });
  window.VoyageMap = { open, close, get isOpen() { return !box.hidden; }, get selected() { return sel; }, status };
})();
