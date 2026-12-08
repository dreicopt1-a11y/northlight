/* chart.hold2.js */
/*
 * Hold 2 support schematic, opened from a Hold 2 inspection card
 * Part of the Captain's Journal board (chart.js). Loaded before chart.js; chart.js calls this factory once and hands
 * over what the part needs (K). Everything it receives is fixed for the session.
 */
(window.VoyageChartParts = window.VoyageChartParts || {}).hold2 = function (K) {
  'use strict';
  const { L, S, X23, closeSheet, el, esc, fill, log, note, now, sheet } = K;

  /* ── [v0.9] Hold 2 support schematic ──────────────────────────────────
     Opened from a Hold 2 inspection card (the "Examine the schematic" button). What it shows is decided only by the card
     the player holds (which inspection, and what it reported) and by the reported afternoon situation (the 14:10 decision,
     then the 17:30 confirmed result). The hidden world is never read here: with no Hold 2 inspection card there is no
     schematic at all, a "nothing loose" card never shows a loose support, and Marek's cards never describe the
     instruments he did not inspect. Schematic, not to scale: the only dimension is the reported "about 6 mm". */
  const H2CARDS = {
    EV_HOLD2_FOUND: { slack: true, fixed: false, lashing: false, crates: 'seen', fitting: 'loose', straps: 'hand', hand: true },
    EV_HOLD2_FOUND_CAPT: { slack: true, fixed: false, lashing: true, crates: 'seen', fitting: 'loose', straps: 'hand', hand: true },
    EV_HOLD2_MAREK: { slack: true, fixed: true, lashing: false, crates: 'closed', fitting: 'fixed', straps: 'tight' },
    EV_HOLD2_TEAM: { slack: true, fixed: true, lashing: true, crates: 'seen', fitting: 'fixed', straps: 'tight' },
    EV_HOLD2_OK: { slack: false, fixed: false, lashing: false, crates: 'seen', fitting: 'unreported', straps: 'normal' },
    EV_HOLD2_OK_CAPT: { slack: false, fixed: false, lashing: false, crates: 'seen', fitting: 'unreported', straps: 'normal' },
    EV_HOLD2_OK_TEAM: { slack: false, fixed: false, lashing: false, crates: 'seen', fitting: 'tight', straps: 'normal' },
    EV_HOLD2_OK_MAREK: { slack: false, fixed: false, lashing: false, crates: 'closed', fitting: 'tight', straps: 'normal' }
  };
  const H2PARTS = ['support', 'straps', 'fitting', 'crates'];
  const H2SECS = ['observed', 'done', 'open', 'possible', 'unknown'];
  function h2State(card) {
    const Dd = S.d23, base = H2CARDS[card];
    if (!Dd || !base || !X23 || !X23.h2model || !Dd.evidence.some(e => e.id === card)) return null;
    let after = null;
    if (base.hand) {
      const dec = Dd.revisionDecision, moved = !!(dec && dec.moved === 'MAREK');
      // The repair counts only once the 17:30 confirmed result says so (D.end and the reported cargo state).
      if (moved) after = Dd.end && Dd.cargo === 'RESECURED' ? 'reinforced' : 'pending';
      else if (Dd.end) after = 'still_open';
      else if (dec) after = 'kept';
    }
    const st = Object.assign({ card, after }, base);
    if (after === 'reinforced') Object.assign(st, { fixed: true, lashing: true, fitting: 'fixed', straps: 'tight' });
    return st;
  }
  const h2 = { card: null, view: 'side', part: null, seen: [], t0: 0, where: null };
  const HT = (path, en) => L(['h2model'].concat(path), en, 'd23');
  const HM = () => X23.h2model;
  function h2Svg(st) {
    const sel = h2.part, cls = p => `h2p${sel === p ? ' is-sel' : ''}`;
    const lab = p => esc(HT(['parts', p], HM().parts[p]));
    const g = (p, inner) => `<g class="${cls(p)}" data-h2part="${p}" tabindex="0" role="button" aria-pressed="${sel === p}" aria-label="${lab(p)}">${inner}</g>`;
    const move = st.slack ? esc(HT([st.fixed ? 'move_before' : 'move_seen'], HM()[st.fixed ? 'move_before' : 'move_seen'])) : '';
    const rock = st.slack && !st.fixed ? ' h2-rock' : '';
    if (h2.view === 'side') {
      const hatch = Array.from({ length: 20 }, (_, i) => `<line x1="${26 + i * 20}" y1="214" x2="${16 + i * 20}" y2="226" class="h2-hatch"/>`).join('');
      const strap = x => `<line x1="${x}" y1="58" x2="${x}" y2="198" class="h2-strap${st.straps === 'hand' ? ' is-hand' : ''}"/>`;
      const tens = x => `<rect x="${x - 7}" y="196" width="14" height="12" rx="2" class="h2-tens${st.straps === 'hand' ? ' is-hand' : ''}"/>`;
      return `<svg viewBox="0 0 440 250" class="h2-svg${sel ? ' has-sel' : ''}" aria-hidden="false" focusable="false">
        <line x1="16" y1="214" x2="424" y2="214" class="h2-deck"/>${hatch}
        ${g('crates', `<rect x="176" y="118" width="196" height="92" class="h2-crate${st.crates === 'closed' ? ' is-closed' : ''}"/><rect x="186" y="60" width="176" height="58" class="h2-crate${st.crates === 'closed' ? ' is-closed' : ''}"/><text x="281" y="168" class="h2-t" text-anchor="middle">${lab('crates')}</text>`)}
        ${g('straps', `${strap(212)}${strap(350)}${tens(212)}${tens(350)}${st.lashing ? `<line x1="150" y1="62" x2="404" y2="212" class="h2-lash"/><text x="408" y="200" class="h2-t" text-anchor="end">${esc(HT(['lashing'], HM().lashing))}</text>` : ''}<text x="350" y="242" class="h2-t" text-anchor="middle">${lab('straps')}</text>`)}
        ${g('support', `${st.slack ? `<rect x="${130 + 10}" y="52" width="20" height="158" class="h2-ghost"/>` : ''}<g class="h2-postg${rock}"><rect x="130" y="52" width="20" height="158" class="h2-post"/><line x1="150" y1="98" x2="186" y2="98" class="h2-post-bar"/></g>
          ${st.slack ? `<line x1="126" y1="36" x2="164" y2="36" class="h2-arrow"/><path d="M126,36 l6,-4 M126,36 l6,4 M164,36 l-6,-4 M164,36 l-6,4" class="h2-arrow"/><text x="170" y="40" class="h2-t h2-move">${move}</text>` : ''}<text x="124" y="70" class="h2-t" text-anchor="end">${lab('support')}</text>`)}
        ${g('fitting', `<g class="h2-fit${st.fitting === 'loose' ? ' is-loose' : ''}"><rect x="112" y="${st.fitting === 'loose' ? 203 : 206}" width="56" height="8" class="h2-plate"/>${[120, 160].map(x => `<line x1="${x}" y1="${st.fitting === 'loose' ? 198 : 202}" x2="${x}" y2="${st.fitting === 'loose' ? 214 : 212}" class="h2-bolt"/>`).join('')}</g><text x="106" y="232" class="h2-t" text-anchor="end">${lab('fitting')}</text>`)}
        <text x="16" y="18" class="h2-t h2-stamp">${esc(HT(['stamp'], HM().stamp))}</text></svg>`;
    }
    // Three-quarter view: a simple isometric sketch (x along the rack, y across it, z up). Not to scale.
    const s = 21, ox = 204, oy = 150;
    const P = (x, y, z) => [ox + (x - y) * 0.866 * s, oy + (x + y) * 0.5 * s - z * s];
    const pts = a => a.map(p => P(...p).map(v => v.toFixed(1)).join(',')).join(' ');
    const box = (x0, x1, y0, y1, z0, z1, c) => `<polygon points="${pts([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]])}" class="${c} f1"/><polygon points="${pts([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]])}" class="${c} f2"/><polygon points="${pts([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]])}" class="${c} f3"/>`;
    const line = (a, b, c) => { const p = P(...a), q = P(...b); return `<line x1="${p[0].toFixed(1)}" y1="${p[1].toFixed(1)}" x2="${q[0].toFixed(1)}" y2="${q[1].toFixed(1)}" class="${c}"/>`; };
    const at = (x, y, z, txt, anchor) => { const p = P(x, y, z); return `<text x="${p[0].toFixed(1)}" y="${p[1].toFixed(1)}" class="h2-t" text-anchor="${anchor || 'start'}">${txt}</text>`; };
    const H = 3.4, dx = st.slack ? 0.42 : 0;
    const strapPath = x => { const a = P(x, 3.02, 0.25), b = P(x, 3.02, H), c = P(x, 0, H); return `<path d="M${a[0]},${a[1]} L${b[0]},${b[1]} L${c[0]},${c[1]}" class="h2-strap${st.straps === 'hand' ? ' is-hand' : ''}"/>`; };
    const deck = `<polygon points="${pts([[-2.2, -0.6, 0], [7.4, -0.6, 0], [7.4, 4.6, 0], [-2.2, 4.6, 0]])}" class="h2-deckp"/>`;
    return `<svg viewBox="0 0 440 300" class="h2-svg${sel ? ' has-sel' : ''}" focusable="false">${deck}
      ${g('fitting', `<g class="h2-fit${st.fitting === 'loose' ? ' is-loose' : ''}">${box(-1.25, 0.15, 2.85, 4.25, st.fitting === 'loose' ? 0.12 : 0, st.fitting === 'loose' ? 0.3 : 0.18, 'h2-plate')}</g>${at(-0.6, 4.9, -0.2, lab('fitting'), 'middle')}`)}
      ${g('crates', `${box(0.4, 6.4, 0, 3, 0, H, 'h2-crate' + (st.crates === 'closed' ? ' is-closed' : ''))}${at(5.6, 0.2, H + 0.25, lab('crates'), 'start')}`)}
      ${g('straps', `${strapPath(2.2)}${strapPath(4.8)}${[2.2, 4.8].map(x => box(x - 0.18, x + 0.18, 3.02, 3.35, 0, 0.45, 'h2-tens' + (st.straps === 'hand' ? ' is-hand' : ''))).join('')}${st.lashing ? line([-0.3, 3.4, H + 0.3], [6.6, 3.6, 0], 'h2-lash') : ''}${at(3.5, 3.9, -0.7, lab('straps'), 'middle')}`)}
      ${g('support', `${st.slack ? `<g class="h2-ghostg">${box(-0.75 + dx, -0.15 + dx, 3.15, 3.75, 0.18, H + 0.6, 'h2-ghost')}</g>` : ''}<g class="h2-postg${rock}">${box(-0.75, -0.15, 3.15, 3.75, 0.18, H + 0.6, 'h2-post')}</g>
        ${st.slack ? `${line([-1.1, 3.45, H + 1.25], [0.5, 3.45, H + 1.25], 'h2-arrow')}${at(-1.6, 3.45, H + 2.0, move)}` : ''}${at(-1.2, 3.45, H + 0.4, lab('support'), 'end')}`)}
      <text x="16" y="18" class="h2-t h2-stamp">${esc(HT(['stamp'], HM().stamp))}</text></svg>`;
  }
  function h2Html(st) {
    const M = HM(), card = st.card, cz = ['cards', card];
    const views = ['side', 'iso'].map(v => `<button type="button" class="cb-btn small${h2.view === v ? ' on' : ''}" data-h2view="${v}" aria-pressed="${h2.view === v}">${esc(HT(['views', v], M.views[v]))}</button>`).join('');
    const parts = H2PARTS.map(p => `<button type="button" class="cb-btn small h2-pbtn${h2.part === p ? ' on' : ''}" data-h2part="${p}" aria-pressed="${h2.part === p}">${esc(HT(['parts', p], M.parts[p]))}</button>`).join('');
    const P = h2.part, txt = P ? (M.cards[card] || {})[P] || {} : null;
    const info = P ? `<h3>${esc(HT(['parts', P], M.parts[P]))}</h3>${H2SECS.filter(k => txt[k]).map(k => `<div class="h2-sec h2-${k}"><b>${esc(HT(['heads', k], M.heads[k]))}</b><span>${esc(HT(cz.concat(P, k), txt[k]))}</span></div>`).join('')}`
      : `<p class="cb-help">${esc(HT(['hint'], M.hint))}</p>`;
    // [v0.9.1] Status strip: inspection finding, reported securing, crates — three separate lines. The securing line uses the
    // reported cargo state (D.cargo, set from the 14:00 report and the 17:30 confirmed result), never the hidden world.
    const cargo = S.d23 && S.d23.cargo, sec = M.secure && M.secure[cargo];
    const strip = M.status ? `<dl class="h2-status"><div><dt>${esc(HT(['status', 'inspection'], M.status.inspection))}</dt><dd>${esc(HT(['insp', card], M.insp[card]))}</dd></div>${sec ? `<div><dt>${esc(HT(['status', 'securing'], M.status.securing))}</dt><dd data-cargo="${esc(cargo)}">${esc(HT(['secure', cargo], sec))}</dd></div>` : ''}<div><dt>${esc(HT(['status', 'crates'], M.status.crates))}</dt><dd>${esc(HT(['crates', card], M.crates[card]))}</dd></div></dl>` : '';
    const after = st.after ? `<div class="h2-sec h2-after"><b>${esc(HT(['heads', 'after'], M.heads.after))}</b><span>${esc(HT(['after', st.after], M.after[st.after]))}</span></div>` : '';
    return `<h2 id="cb-h2-title">${esc(HT(['title'], M.title))}</h2>
      <p class="cb-help">${esc(fill(HT(['source'], M.source), { card: note(card).heading }))} · ${esc(HT(['stamp'], M.stamp))}</p>
      ${M.context ? `<p class="h2-context">${esc(HT(['context'], M.context))}</p>` : ''}${strip}
      <div class="h2-views" role="group" aria-label="${esc(HT(['stamp'], M.stamp))}">${views}</div>
      <figure class="h2-fig" role="group" aria-label="${esc(HT(['title'], M.title) + ' · ' + HT(['stamp'], M.stamp))}">${h2Svg(st)}</figure>
      <div class="h2-parts" role="group">${parts}</div>
      <div class="h2-info" aria-live="polite">${info}${after}</div>
      <div class="cb-sheet-foot"><button type="button" class="cb-btn ghost" data-close>${esc(h2.where === 'route' ? HT(['back_route'], M.back_route) : HT(['back'], M.back))}</button></div>`;
  }
  function openH2(card, where, redraw, focusSel) {
    const st = h2State(card); if (!st) return;
    if (!redraw) {
      Object.assign(h2, { card, part: null, seen: [], t0: now(), where: where || null });
      log('schematic_open', { card, view: h2.view, after: st.after, where: where || null });
    }
    const onClick = e => {
      const v = e.target.closest('[data-h2view]');
      if (v) { if (h2.view !== v.dataset.h2view) { h2.view = v.dataset.h2view; log('schematic_view', { card, view: h2.view }); } return openH2(card, where, true, '[data-h2view="' + h2.view + '"]'); }
      const p = e.target.closest('[data-h2part]');
      if (p) return h2Part(p.dataset.h2part, p.tagName === 'BUTTON' ? 'button' : 'figure');
      if (e.target.closest('[data-close]')) closeSheet('cb-h2');
    };
    sheet('cb-h2', h2Html(st), onClick, () => openH2(card, where, true), !!redraw);
    if (focusSel) { const f = el('cb-h2').querySelector(focusSel); if (f) f.focus({ preventScroll: true }); }
  }
  function h2Part(part, via) {
    const first = !h2.seen.includes(part);
    if (first) h2.seen.push(part);
    h2.part = part;
    const st = h2State(h2.card);
    log('schematic_part', { card: h2.card, part, first, via, view: h2.view, after: st ? st.after : null });
    openH2(h2.card, h2.where, true, (via === 'button' ? 'button' : 'g') + '[data-h2part="' + part + '"]');
  }
  function h2Closed() {
    if (!h2.card) return;
    log('schematic_close', { card: h2.card, parts: h2.seen.slice(), open_ms: now() - h2.t0 });
    h2.card = null;
  }

  return { H2CARDS, h2Closed, h2Part, h2State, openH2 };
};
