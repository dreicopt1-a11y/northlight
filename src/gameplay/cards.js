/* cards.js */
/*
 * Voyage Game — card lifecycle and presentation (shared by every day)
 *
 * The game has exactly three card types [CONFIRMED]: Crew Cards (chart.js), Evidence Cards and
 * Memory Cards. This file keeps the record for Evidence and Memory Cards:
 *   availableAt    when the player could first have found it (its hotspot first appeared; task
 *                  results become available when the task produces them)
 *   obtainedAt     when it went into the Journal (always automatic)
 *   firstViewedAt  when the player first opened it in the Journal or on the board (null until then)
 * Times are ms from session start, plus ship time. Logged as card_available, card_obtained and
 * card_first_viewed. New evidence stays on screen until dismissed. Memory cards play a short
 * stamp by the Journal. Viewing an old card again does not replay either presentation.
 *
 * API (window.VoyageCards): obtain(id, { type, day, via, title }) → Promise · viewed(id, where)
 *   available(id, data) · snapshot() · unseen() · seenAll() · onChange(fn)
 */
(function () {
  'use strict';
  const V = window.Voyage, C = window.VOYAGE_CONTENT;
  if (!V) return;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const UI = { card_MEMORY: 'Memory card', card_EVIDENCE: 'Evidence card', card_recorded: 'In the Journal',
    card_new: 'Evidence acquired', card_continue: 'Added to the Captain’s Journal',
    card_close: 'Close', card_enlarge: 'Enlarge card', card_noart: 'No card artwork supplied' };
  const UI_ZH = { card_new: '获得证据卡', card_continue: '已收进船长手记',
    card_close: '关闭', card_enlarge: '放大卡片', card_noart: '这张证据暂无卡面图' };
  const ui = k => { const z = V.settings.lang !== 'en' && V.i18n[V.settings.lang]; return (z && z.ui && z.ui[k]) || (V.settings.lang !== 'en' && UI_ZH[k]) || UI[k]; };

  /* [Evidence Card artwork] Team-supplied card faces, mapped by what each card shows to the evidence it belongs to.
     Evidence with no entry has no artwork and shows a plain paper card instead (never another card's art).
     - hold2_support_gap draws a measured gap, so it is used only for the four results that found movement; the four
       "nothing moving" results have their own "No loose movement" cards.
     - radio_northern_star (replaced 11-17 by the team's corrected card, "Contact time: 13:10") fits both versions of the
       13:10 contact, Claire's and the Captain's. */
  const ARTMAP = {
    EV_P_CRATE04: 'crate04_humidity', EV_P_OPTIONS: 'two_options', EV_P_CHECKS: 'crate04_checks',
    EV_P_LOG_1130: 'terskel_log', EV_BRIEFING: 'briefing_note',
    // four "no loose movement" cards, one per version of the nothing-moving Hold 2 result (which picture goes with which
    // version was not specified by the team; the one showing a single inspector is Sam's solo check)
    EV_HOLD2_OK: 'hold2_ok_b', EV_HOLD2_OK_CAPT: 'hold2_ok_c', EV_HOLD2_OK_TEAM: 'hold2_ok_a', EV_HOLD2_OK_MAREK: 'hold2_ok_d',
    EV_NIGHT_LOG: 'night_log', EV_HOLD2_TAG: 'hold2_record', EV_OLD_FAX: 'weather_fax',
    EV_WX_CLAIRE: 'pressure_log', EV_WX_CAPTAIN: 'pressure_log', EV_WX_SAM: 'pressure_log',
    EV_RADIO_CLAIRE: 'radio_northern_star', EV_RADIO_CAPTAIN: 'radio_northern_star', EV_RADIO_SAM: 'radio_coast',
    EV_HOLD2_FOUND: 'hold2_support_gap', EV_HOLD2_FOUND_CAPT: 'hold2_support_gap', EV_HOLD2_MAREK: 'hold2_support_gap', EV_HOLD2_TEAM: 'hold2_support_gap'
  };
  const ARTS = window.VOYAGE_CARD_ART || {};
  // [11-30] A route's own card faces: its art file lists them in window.VOYAGE_ROUTE_CARD_ART, each naming the evidence
  // ids it is the face of ({ src, w, h, previewBox, evidence: [ids] }). The shared map above always wins.
  const routeArt = id => { const R = window.VOYAGE_ROUTE_CARD_ART || {}, k = Object.keys(R).find(n => Array.isArray(R[n].evidence) && R[n].evidence.includes(id)); return k ? [k, R[k]] : null; };
  const art = id => { const k = ARTMAP[id], a = k && ARTS[k]; if (a) return { key: k, src: a.src, w: a.w, h: a.h, previewBox: a.previewBox };
    const R = window.VOYAGE_ROUTE_CARD_ART || {}, r = Object.prototype.hasOwnProperty.call(R, id) ? [id, R[id]] : routeArt(id);   // a route face by its own name (a report's illustration), or by the evidence it is the face of
    return r ? { key: r[0], src: r[1].src, w: r[1].w, h: r[1].h, previewBox: r[1].previewBox } : null; };

  const cards = {}, order = [], listeners = [];
  let seenUpTo = 0;
  const rec = id => cards[id] || (cards[id] = { id, type: null, day: null, via: null,
    availableAt: null, availableShip: null, obtainedAt: null, obtainedShip: null, obtainedScene: null, obtainedPeriod: null,
    firstViewedAt: null, firstViewedWhere: null, views: 0, stampPlayed: false });
  // Where the player was when it happened. In a memory scene the ship time is the remembered day's time, not the present.
  // [Save/Load stage 2 · voyage clock] The three stored card times (availableAt, obtainedAt, firstViewedAt) are voyage
  // time, so they stay in order across a reload. Equal to the session time in a voyage that was never resumed.
  const vnow = () => (V.voyageNow ? V.voyageNow() : V.log.now());
  // The log's card fields (card_obtained.available_ms, and available_ms / obtained_ms / first_viewed_ms in snapshot(),
  // which run_turn, route_commit and the run record carry) have always been ms from the start of the play session. They
  // keep that meaning [stage 2 review, fix 4]: a stored voyage time is put back on this session's clock for the log. A
  // time from an EARLIER play session has no place on it: it is logged as null and the record says `prior_session`
  // (never a negative or a voyage-clock number under a session-clock name). In a voyage that was never resumed nothing
  // changes: same numbers, no extra field.
  const sessionBase = () => vnow() - V.log.now();
  const sessionMs = v => (v == null ? null : v - sessionBase() >= 0 ? v - sessionBase() : null);
  const prior = v => v != null && v - sessionBase() < 0;
  const here = () => { const id = V.state.scene, sc = (id && C.scenes[id]) || {}; return { scene: id || null, period: sc.period || 'present' }; };
  const notify = () => listeners.forEach(fn => { try { fn(); } catch (_) { /* never stop the game */ } });

  // [v0.9.1] 'card:ID' conditions in content (engine.js test): true once the card is in the Journal.
  if (V.conditions) V.conditions.card = id => !!(cards[id] && cards[id].obtainedAt != null);

  function available(id, data) {
    const r = rec(id);
    if (r.availableAt != null) return;
    r.availableAt = vnow(); r.availableShip = V.shipTime();
    V.log.log('card_available', Object.assign({ card_id: id, ship_time: r.availableShip, period: here().period }, data || {}));
  }

  function obtain(id, o) {
    o = o || {};
    const r = rec(id);
    if (r.obtainedAt != null) return Promise.resolve(false);
    r.type = o.type || 'EVIDENCE'; r.day = o.day || null; r.via = o.via || null;
    if (r.availableAt == null) { r.availableAt = vnow(); r.availableShip = V.shipTime(); }
    r.obtainedAt = vnow(); r.obtainedShip = V.shipTime();
    const h = here(); r.obtainedScene = h.scene; r.obtainedPeriod = h.period;
    order.push(id);
    V.log.log('card_obtained', Object.assign({ card_id: id, card_type: r.type, day: r.day, via: r.via, auto_recorded: true, ship_time: r.obtainedShip, period: h.period, available_ms: sessionMs(r.availableAt) }, prior(r.availableAt) ? { available_prior_session: true } : {}));
    notify();
    const title = typeof o.title === 'function' ? o.title() : (o.title || id);
    return r.type === 'EVIDENCE' ? revealEvidence(r, title) : stamp(r, title);
  }

  function viewed(id, where) {
    const r = cards[id]; if (!r || r.obtainedAt == null) return;
    r.views++;
    if (r.firstViewedAt != null) return;
    r.firstViewedAt = vnow(); r.firstViewedWhere = where;
    V.log.log('card_first_viewed', { card_id: id, card_type: r.type, where, after_obtained_ms: r.firstViewedAt - r.obtainedAt });
    notify();
  }

  // Cards obtained since the player last opened the Journal (drives the small count on the Journal button).
  const unseen = () => Math.max(0, order.length - seenUpTo);
  function seenAll() { if (seenUpTo !== order.length) { seenUpTo = order.length; notify(); } }

  /* ── The full record, out and back [Save/Load stage 2 · §4 `cards`, G1 / G4] ─────────────────────────────────
     serialize() is everything this module keeps: the order cards went into the Journal, how far the player has seen
     (`seen_up_to`), and every record with every field (snapshot() above is a summary for the log and leaves two out).
     bootProblems() / bootRestore() take nothing: they read the record src/core/boot.js froze (VoyageBoot.save.cards).
     Restoring puts the records back directly. It does not go through obtain(): no reveal, no stamp, no card_obtained,
     no view counted. Once per page, before the session starts. */
  const FIELDS = ['type', 'day', 'via', 'availableAt', 'availableShip', 'obtainedAt', 'obtainedShip', 'obtainedScene', 'obtainedPeriod', 'firstViewedAt', 'firstViewedWhere', 'views', 'stampPlayed'];
  const BOOT = window.VoyageBoot && window.VoyageBoot.mode === 'resume' && window.VoyageBoot.save ? window.VoyageBoot.save : null;
  const isPlain = o => !!o && typeof o === 'object' && !Array.isArray(o);
  const serialize = () => JSON.parse(JSON.stringify({ order, seen_up_to: seenUpTo,
    records: Object.fromEntries(Object.keys(cards).map(id => [id, Object.fromEntries(FIELDS.map(f => [f, cards[id][f]]))])) }));
  /* What is wrong with the card block of a RECORD. Read-only [stage 3 review, fix 7]: it reads the record it is given
     and the content; it changes neither the record nor any card of the page, obtains nothing and logs nothing.
       bootProblems()            the record the boot barrier froze (restoration; bootRestore() below asks it)
       recordProblems(record)    a record about to be published (the save coordinator, through the engine)
     Only bootRestore() puts cards back, and it takes no record. */
  function recordProblems(rec) {
    const errs = [], bad = m => { if (errs.length < 24) errs.push('cards: ' + m); }, b = isPlain(rec) ? rec.cards : null;
    if (arguments.length !== 1 || !isPlain(rec)) return ['cards: not a record'];
    if (!isPlain(b) || !Array.isArray(b.order) || !isPlain(b.records)) return ['cards: not a card block'];
    const days = C.days || {}, known = {}; Object.keys(days).forEach(k => Object.keys(days[k].evidence || {}).forEach(id => { known[id] = k; }));
    const ms = v => v === null || (typeof v === 'number' && Number.isFinite(v) && v >= 0), str = v => v === null || typeof v === 'string';
    if (new Set(b.order).size !== b.order.length) bad('an id twice in the order');
    if (!Number.isInteger(b.seen_up_to) || b.seen_up_to < 0 || b.seen_up_to > b.order.length) bad('seen_up_to');
    b.order.forEach(id => { if (typeof id !== 'string' || !isPlain(b.records[id])) bad('order names a card with no record: ' + String(id)); });
    Object.keys(b.records).forEach(id => {
      const r = b.records[id];
      if (!known[id]) return bad('unknown card ' + id);
      if (!isPlain(r) || Object.keys(r).sort().join() !== FIELDS.slice().sort().join()) return bad(id + ': fields');
      const got = r.obtainedAt !== null;
      if (got !== b.order.includes(id)) bad(id + ': obtained and order disagree');
      if (![r.availableAt, r.obtainedAt, r.firstViewedAt].every(ms)) bad(id + ': a time');
      if (![r.availableShip, r.obtainedShip, r.obtainedPeriod, r.firstViewedWhere, r.via].every(str)) bad(id + ': a text field');
      if (got ? (r.type !== 'EVIDENCE' && r.type !== 'MEMORY') || !days[r.day] || known[id] !== r.day && !(days[r.day].evidence || {})[id] : r.type !== null) bad(id + ': type or day');
      if (r.obtainedScene !== null && !C.scenes[r.obtainedScene]) bad(id + ': unknown scene ' + String(r.obtainedScene));
      if (!Number.isInteger(r.views) || r.views < 0 || (r.views > 0) !== (r.firstViewedAt !== null) || (r.firstViewedAt !== null && !got)) bad(id + ': views');
      if (typeof r.stampPlayed !== 'boolean' || (r.stampPlayed && !got)) bad(id + ': stampPlayed');
      if (got && (r.availableAt === null || r.availableAt > r.obtainedAt || (r.firstViewedAt !== null && r.firstViewedAt < r.obtainedAt))) bad(id + ': times out of order');
    });
    return errs;
  }
  function bootProblems() { return BOOT ? recordProblems(BOOT) : ['cards: no boot record']; }
  let bootRestored = false;
  function bootRestore() {
    const no = (reason, errors) => ({ ok: false, reason, errors: errors || [] });
    if (!BOOT) return no('NO_BOOT_RECORD');
    if (V.state.started) return no('SESSION_STARTED');
    if (bootRestored) return no('ALREADY_RESTORED');
    const errs = bootProblems(); if (errs.length) return no('INVALID_CARDS', errs);
    bootRestored = true;
    const b = JSON.parse(JSON.stringify(BOOT.cards));
    Object.keys(cards).forEach(id => { delete cards[id]; }); order.length = 0;
    Object.keys(b.records).forEach(id => { cards[id] = Object.assign({ id }, b.records[id]); });
    b.order.forEach(id => order.push(id)); seenUpTo = b.seen_up_to;
    notify();   // the Journal count redraws; nothing is revealed or logged
    return { ok: true, reason: null, errors: [] };
  }

  const snapshot = () => order.concat(Object.keys(cards).filter(id => !order.includes(id))).map(id => {
    const r = cards[id];
    return Object.assign({ id, type: r.type, day: r.day, via: r.via, available_ms: sessionMs(r.availableAt), available_ship: r.availableShip,
      obtained_ms: sessionMs(r.obtainedAt), obtained_ship: r.obtainedShip, obtained_scene: r.obtainedScene, obtained_period: r.obtainedPeriod, first_viewed_ms: sessionMs(r.firstViewedAt), first_viewed_where: r.firstViewedWhere, views: r.views },
      [r.availableAt, r.obtainedAt, r.firstViewedAt].some(prior) ? { prior_session: true } : {});
  });

  const reveal = document.createElement('dialog');
  reveal.id = 'evidence-reveal';
  reveal.setAttribute('autofocus', '');
  reveal.setAttribute('aria-labelledby', 'evidence-reveal-heading');
  reveal.setAttribute('aria-describedby', 'evidence-reveal-help');
  reveal.innerHTML = `<div class="evidence-reveal-content">
    <h2 id="evidence-reveal-heading"></h2>
    <div class="evidence-reveal-cards" role="list"></div>
    <p id="evidence-reveal-help"></p>
  </div>`;
  document.body.appendChild(reveal);
  const revealHeading = reveal.querySelector('#evidence-reveal-heading');
  const revealCards = reveal.querySelector('.evidence-reveal-cards');
  const revealHelp = reveal.querySelector('#evidence-reveal-help');
  const pendingEvidence = [], shownEvidence = [];
  // The reveal needs no input: it files itself after a short look (a little longer for several cards at once). Any click,
  // Escape, Space or Enter files it sooner.
  let revealTimer = 0;
  const revealMs = n => Math.min(4800, 2600 + 600 * Math.max(0, n - 1));

  function revealEvidence(r, title) {
    return new Promise(resolve => {
      pendingEvidence.push({ r, title, resolve });
      if (pendingEvidence.length === 1) queueMicrotask(showEvidence);
    });
  }

  function revealArt(a) {
    const box = a.previewBox || `0 0 ${a.w} ${a.h}`;
    const [x, y, width, height] = box.split(' ');
    // Clip the original image to its card face before fitting it into the shared display area.
    return `<svg class="evidence-reveal-art" viewBox="${box}" aria-hidden="true">
      <svg x="${x}" y="${y}" width="${width}" height="${height}" viewBox="${box}" overflow="hidden">
        <image href="${a.src}" width="${a.w}" height="${a.h}"/>
      </svg>
    </svg>`;
  }

  function showEvidence() {
    // A task resolution may record several findings in a single turn. Lay out the whole batch before animating.
    const batch = pendingEvidence.splice(0);
    const first = revealCards.children.length;
    const center = (first + batch.length - 1) / 2;
    const artwork = [];
    const entering = [];
    batch.forEach(({ r, title, resolve }, i) => {
      const a = art(r.id);
      const card = document.createElement('article');
      card.className = 'evidence-reveal-card';
      card.dataset.card = r.id;
      card.setAttribute('role', 'listitem');
      card.style.setProperty('--reveal-delay', `${i * 100}ms`);
      card.style.setProperty('--reveal-offset', center - first - i);
      const caption = `<b class="evidence-reveal-card-title">${esc(title)}</b>`;
      const paper = `<div class="evidence-reveal-art evidence-reveal-paper">${caption}</div>`;
      card.innerHTML = a ? revealArt(a) + caption : paper;
      const image = card.querySelector('image');
      if (image) artwork.push(new Promise(resolve => {
        image.addEventListener('load', resolve, { once: true });
        image.addEventListener('error', () => { card.innerHTML = paper; resolve(); }, { once: true });
      }));
      revealCards.appendChild(card);
      entering.push(card);
      r.stampPlayed = true;
      shownEvidence.push(resolve);
      V.log.log('card_reveal_shown', { card_id: r.id, card_type: r.type, artwork: a ? a.key : null });
    });
    if (!reveal.open) {
      revealHeading.textContent = ui('card_new');
      revealHelp.textContent = ui('card_continue');
      reveal.showModal();
      if (window.VoyageSfx) window.VoyageSfx.play('stamp');
    }
    // Start the batch together after its artwork loads, while bounding the wait on slow connections.
    Promise.race([Promise.all(artwork), sleep(450)]).then(() => {
      for (const card of entering) if (card.isConnected) card.classList.add('is-revealed');
    });
    clearTimeout(revealTimer);
    revealTimer = setTimeout(() => { if (reveal.open) dismissEvidence('auto'); }, revealMs(revealCards.children.length));
  }

  function dismissEvidence(how) {
    clearTimeout(revealTimer);
    V.log.log('card_reveal_closed', { how: how || 'input', cards: revealCards.children.length });
    reveal.close();
    revealCards.replaceChildren();
    shownEvidence.splice(0).forEach(resolve => resolve(true));
    journalFeedback();
  }

  reveal.addEventListener('click', e => {
    e.stopPropagation();
    dismissEvidence('click');
  });
  reveal.addEventListener('cancel', e => { e.preventDefault(); dismissEvidence('escape'); });
  window.addEventListener('keydown', e => {
    if (!reveal.open) return;
    // Game shortcuts listen globally, outside the inert game UI.
    e.stopImmediatePropagation();
    if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') { e.preventDefault(); dismissEvidence('key'); }
  }, true);

  function journalFeedback() {
    if (V.guideRefresh) V.guideRefresh();
    const b = document.getElementById('btn-journal');
    if (b && !reduce) { b.classList.remove('is-bump'); void b.offsetWidth; b.classList.add('is-bump'); }
  }

  /* ── Memory cards stamp in by the Journal button ── */
  const host = document.createElement('div');
  host.className = 'stamp-host'; host.setAttribute('aria-live', 'polite');
  document.body.appendChild(host);
  let queue = Promise.resolve();
  function stamp(r, title) {
    const p = queue.then(() => play(r, title));
    queue = p.catch(() => {});
    return p;
  }
  async function play(r, title) {
    r.stampPlayed = true;
    const n = document.createElement('div');
    n.className = 'stamp is-memory';
    n.setAttribute('role', 'status'); n.dataset.card = r.id;
    n.innerHTML = `<span class="stamp-kind">${esc(ui('card_' + r.type))}</span><b class="stamp-title">${esc(title)}</b><span class="stamp-mark" aria-hidden="true">${esc(ui('card_recorded'))}</span>`;
    // Drop in just under the Journal button, so the card visibly goes "into" it.
    const jb = document.getElementById('btn-journal'), w = Math.min(280, innerWidth - 32);
    const rr = jb ? jb.getBoundingClientRect() : { left: innerWidth - w - 16, width: w, bottom: 48 };
    host.style.top = Math.round(rr.bottom + 8) + 'px';
    host.style.left = Math.round(Math.max(16, Math.min(innerWidth - w - 16, rr.left + rr.width / 2 - w / 2))) + 'px';
    host.appendChild(n);
    if (window.VoyageSfx) window.VoyageSfx.play('stamp');
    V.log.log('card_reveal_shown', { card_id: r.id, card_type: r.type, artwork: null });
    await sleep(reduce ? 900 : 1050);
    n.remove();
    journalFeedback();
    return true;
  }

  /* Enlarged card: the card face (or a plain paper card when no artwork was supplied) with the record's own title and
     source line. Opened only by the player from the Journal; closing returns to exactly where they were. */
  const zoomBox = document.createElement('div');
  zoomBox.id = 'card-zoom'; zoomBox.hidden = true; zoomBox.setAttribute('role', 'dialog'); zoomBox.setAttribute('aria-modal', 'true');
  document.body.appendChild(zoomBox);
  let zoomBack = null, zoomId = null, zoomAt = 0;
  function zoom(id, o) {
    o = o || {};
    const a = o.art ? art(o.art) : art(id); zoomBack = document.activeElement; zoomId = id; zoomAt = V.log.now();   // o.art: the illustration of a record that is not an evidence card (the id stays the record's)
    zoomBox.innerHTML = `<div class="cz-inner"><button type="button" class="cz-x" data-czx>${esc(ui('card_close'))} ✕</button>
      ${a ? `<img class="cz-img" src="${a.src}" width="${a.w}" height="${a.h}" alt="${esc(o.title || '')}">` : `<div class="cz-plain"><span>${esc(ui('card_EVIDENCE'))}</span><b>${esc(o.title || id)}</b><i>${esc(ui('card_noart'))}</i></div>`}
      <p class="cz-cap"><b>${esc(o.title || '')}</b>${o.source ? `<span>${esc(o.source)}</span>` : ''}</p></div>`;
    zoomBox.setAttribute('aria-label', o.title || ui('card_EVIDENCE'));
    zoomBox.hidden = false;
    zoomBox.querySelector('[data-czx]').focus({ preventScroll: true });
    V.log.log('card_zoom_open', { card_id: id, artwork: a ? a.key : null, via: o.via || 'journal' });
  }
  function unzoom(how) {
    if (zoomBox.hidden) return;
    zoomBox.hidden = true; zoomBox.innerHTML = '';
    V.log.log('card_zoom_close', { card_id: zoomId, how: how || 'button', open_ms: V.log.now() - zoomAt });
    if (zoomBack && zoomBack.isConnected && zoomBack.focus) zoomBack.focus({ preventScroll: true });
    zoomBack = null; zoomId = null;
  }
  zoomBox.addEventListener('click', e => { e.stopPropagation(); if (e.target === zoomBox || e.target.closest('[data-czx]')) unzoom(e.target === zoomBox ? 'backdrop' : 'button'); });
  // Escape closes only the enlarged card, not the Journal underneath it.
  window.addEventListener('keydown', e => { if (!zoomBox.hidden && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); unzoom('escape'); } }, true);
  ['pointerdown', 'mousedown', 'keyup'].forEach(ty => zoomBox.addEventListener(ty, e => e.stopPropagation()));

  // A card becomes "available" the first time a hotspot that grants it is on screen.
  V.onEvent(e => {
    if (e.type !== 'hotspot_available') return;
    const sc = C.scenes[e.scene]; if (!sc) return;
    (sc.hotspots || []).filter(h => h.id === e.id).forEach(h => (h.onClick || []).forEach(a => {
      const id = a.evidence || a.memory;
      if (id && !(a.evidence && a.via === 'task')) available(id, { hotspot: h.id });
    }));
  });

  window.VoyageCards = { art, zoom, unzoom, get zoomOpen() { return !zoomBox.hidden; }, artMap: ARTMAP, label: ui, obtain, viewed, available, snapshot, serialize, bootProblems, recordProblems: function (record) { try { return arguments.length === 1 ? recordProblems(record) : ['cards: not a record']; } catch (x) { return ['cards: could not be checked (' + String(x && x.message || x) + ')']; } }, bootRestore, unseen, seenAll, onChange: fn => listeners.push(fn), get: id => cards[id] || null };
})();
