/* chart.weather.js */
/*
 * 17:45 weather picture: Claire's working papers, built only from the cards the Captain holds
 * Part of the Captain's Journal board (chart.js). Loaded before chart.js; chart.js calls this factory once and hands
 * over what the part needs (K). Everything it receives is fixed for the session.
 */
(window.VoyageChartParts = window.VoyageChartParts || {}).weather = function (K) {
  'use strict';
  const { L, S, V, X23, closeSheet, el, esc, fill, log, note, now, sheet, useDay, zget } = K;

  /* ── [v0.9.2] 17:45 · the weather picture ─────────────────────────────
     After Claire's one-line introduction (one of the six unchanged variants) the picture opens by itself, laid out like
     Claire's working papers on the chart table (content: days.d23.wxboard). It is built only from the cards the Captain
     holds: the pressure log (EV_WX_*) and the radio card (EV_RADIO_*). Readings are the ones printed on that card; a missed
     reading is shown as missed, never filled in (no point, no value, and no line drawn across it).
     [12-01, Xi Hu] THREE LAYERS, each opened by the player (the page read like a handout when everything was shown):
     1  always visible: each document as the crew made it, with its one line (what it shows). Nothing of Claire's.
     2  asked for ("Claire, what does this mean?"): her remark, why it may matter, what it does not tell us. One
        question per document, and one for the open questions of section 3.
     3  inside her answer: the word notes, "Look closer" and the side-by-side comparison.
     No text was removed or reworded; only the three questions are new. Level 3's detail, opened in place: the card as written, the readings, where it comes from, the lines sorted into
     seen / reported / forecast-or-estimate / not known, word notes (hPa, swell, wind force, observation vs forecast) and
     the log and report side by side. Nothing has to be opened. The player leaves with "Continue to Point Meridian";
     Escape closes the last opened detail (or moves focus to Continue) and a click outside does nothing, so the board can
     neither trap the player nor be dismissed by accident. Opening anything never grants a card, sets a flag or touches the
     route; 18:00 still asks for its own confirmation. */
  const WXLOG = ['EV_WX_CLAIRE', 'EV_WX_CAPTAIN', 'EV_WX_SAM'], WXRADIO = ['EV_RADIO_CLAIRE', 'EV_RADIO_CAPTAIN', 'EV_RADIO_SAM'];
  const WXROWS = ['where', 'when', 'pressure', 'sea', 'wind', 'visibility', 'ahead'];
  const WM = () => X23.wxboard;
  const WT = (path, en) => L(['wxboard'].concat(path), en, 'd23');
  const wx = { t0: 0, done: null, via: null, open: [], cmp: false, seen: [], terms: [], stack: [], asked: [] };
  const wxAsked = k => wx.asked.includes(k);
  // The question that opens Claire's note: one wording for our own log, one for somebody else's report, one for section 3.
  const wxAskKey = k => (k === 'unknown' ? 'ask_unknown' : WM().sources[k].logs ? 'ask_log' : 'ask_radio');
  const wxAskBtn = k => `<button type="button" class="wx-ask" data-wxask="${k}" aria-expanded="${wxAsked(k)}" aria-controls="wxa-${k}">${esc(WT([wxAskKey(k)], WM()[wxAskKey(k)]))}</button>`;
  function wxSources() {
    const Dd = S.d23, has = id => !!(Dd && Dd.evidence.some(e => e.id === id));
    return { log: WXLOG.find(has) || null, radio: WXRADIO.find(has) || null };
  }
  // Section 3: what the Captain does not know, given what was (and was not) obtained today.
  function wxUnknown(src) {
    const k = ['timing', 'buoy', 'fog'];
    if (src.radio === 'EV_RADIO_SAM') k.push('later'); else if (src.radio) k.push('ns_here');
    if (!src.log) k.push('no_log');
    if (!src.radio) k.push('no_radio');
    return k;
  }
  const wxS = (id, key) => WT(['sources', id, key], WM().sources[id][key]);
  const wxName = id => wxS(id, 'name');
  const wxLineText = (id, i) => { const z = zget(['wxboard', 'sources', id, 'lines', i], 'd23'); return z != null ? z : WM().sources[id].lines[i].text; };
  const wxCmpText = (id, row) => { const c = WM().sources[id].cmp[row]; if (!c) return null; const z = zget(['wxboard', 'sources', id, 'cmp', row], 'd23'); return { tag: c[0], text: z != null ? z : c[1] }; };
  const wxKind = tag => `<i class="wx-kind k-${tag}">${esc(WT(['tags', tag], WM().tags[tag]))}</i>`;
  const mins = s => { const m = /(\d+):(\d+)/.exec(s); return +m[1] * 60 + +m[2]; };
  // The pressure trend, simply drawn: recorded points only; a stretch across a missed reading is dashed and the missed
  // time is marked, with no value placed there. Humidity is in the readings table (Level 2).
  function wxChart(id) {
    const logs = WM().sources[id].logs, pts = logs.filter(p => !p.missed), hpa = WT(['hpa'], WM().hpa);
    const x0 = 58, x1 = 300, y0 = 30, y1 = 118, X = s => +(x0 + (mins(s) - 540) / 240 * (x1 - x0)).toFixed(1), Y = h => +(y1 - (h - 1013.5) / 2.5 * (y1 - y0)).toFixed(1);
    let s = `<text x="${x0 - 8}" y="16" class="wx-ax" text-anchor="end">${esc(hpa)}</text>`;
    s += [1014, 1015, 1016].map(h => `<line x1="${x0}" y1="${Y(h)}" x2="${x1}" y2="${Y(h)}" class="wx-grid"/><text x="${x0 - 8}" y="${Y(h) + 3.5}" class="wx-ax" text-anchor="end">${h}</text>`).join('');
    s += ['09:00', '11:00', '13:00'].map(t0 => `<text x="${X(t0)}" y="${y1 + 17}" class="wx-ax" text-anchor="middle">${t0}</text>`).join('');
    // Lines join consecutive readings only; across a missed reading there is no line at all (nothing is interpolated).
    let seg = '';
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], gap = logs.some(p => p.missed && mins(p.t) > mins(a.t) && mins(p.t) < mins(b.t));
      if (!gap) seg += `<line x1="${X(a.t)}" y1="${Y(a.hpa)}" x2="${X(b.t)}" y2="${Y(b.hpa)}" class="wx-seg"/>`;
    }
    s += `<g class="wx-trace">${seg}</g>`;
    s += logs.filter(p => p.missed).map(p => `<g class="wx-miss" data-wxmiss="${p.t}"><line x1="${X(p.t)}" y1="${y0 - 4}" x2="${X(p.t)}" y2="${y1}" class="wx-missline"/><text x="${X(p.t)}" y="${y0 - 8}" text-anchor="middle" class="wx-misslab">${esc(p.t + ' · ' + WT(['missed'], WM().missed))}</text></g>`).join('');
    const anc = i => (i === 0 ? ['start', 6] : i === pts.length - 1 ? ['end', -6] : ['middle', 0]);
    s += pts.map((p, i) => `<g class="wx-pt" data-wxpt="${p.t}" data-hpa="${p.hpa}" data-rh="${p.rh}"><circle cx="${X(p.t)}" cy="${Y(p.hpa)}" r="5"/><text x="${X(p.t) + anc(i)[1]}" y="${Y(p.hpa) - 10}" text-anchor="${anc(i)[0]}" class="wx-val">${p.hpa.toFixed(1)}</text>${p.t !== '09:00' && p.t !== '11:00' && p.t !== '13:00' ? `<text x="${X(p.t)}" y="${y1 + 17}" class="wx-ax wx-ax-own" text-anchor="middle">${p.t}</text>` : ''}</g>`).join('');
    const cn = WM().sources[id].chart_note;
    if (cn) s += `<text x="${x1}" y="${y0 - 12}" text-anchor="end" class="wx-cnote">${esc(wxS(id, 'chart_note'))}</text>`;
    const list = logs.map(p => (p.missed ? fill(WT(['chart_missed'], WM().chart_missed), { t: p.t }) : `${p.t} ${p.hpa.toFixed(1)} ${hpa}`)).join('; ');
    return `<svg class="wx-chart" viewBox="0 0 320 146" role="img" aria-label="${esc(fill(WT(['chart_alt'], WM().chart_alt), { list }))}" focusable="false">${s}</svg>`;
  }
  // Level 1 document: the log sheet (chart + what it shows) or the radio slip (what was seen, and the forecast set apart).
  function wxDoc(id) {
    const d = WM().sources[id], key = `<p class="wx-key">${esc(wxS(id, 'key'))}</p>`;
    if (d.logs) return `<figure class="wx-doc wx-logsheet hand-${d.hand || 'ink'}"><figcaption class="wx-doc-h">${esc(wxName(id))}</figcaption>${wxChart(id)}${key}</figure>`;
    const fcTag = id === 'EV_RADIO_SAM' ? WT(['fc_tag_coast'], WM().fc_tag_coast) : WT(['fc_tag'], WM().fc_tag);
    const fc = d.fc ? `<p class="wx-fc"><i class="wx-fc-tag">${esc(fcTag)}</i>${esc(wxS(id, 'fc'))}</p>` : '';
    return `<figure class="wx-doc wx-slip"><figcaption class="wx-doc-h">${esc(wxS(id, 'radio'))}</figcaption>${d.fc_first ? fc + key : key + fc}</figure>`;
  }
  const wxTermOpen = (id, k) => wx.terms.includes(id + ':' + k);
  // Layer 2, asked for: Claire's remark, why it may matter, what it does not tell us. Layer 3 inside it: word notes and
  // "Look closer". Until she is asked, the column holds the question alone.
  function wxNote(id) {
    const d = WM().sources[id], M = WM(), open = wx.open.includes(id);
    if (!wxAsked(id)) return `<div class="wx-aside is-closed">${wxAskBtn(id)}</div>`;
    const terms = (d.terms || []).map(k => { const on = wxTermOpen(id, k); return `<button type="button" class="wx-term" data-wxterm="${k}" data-wxs="${id}" aria-expanded="${on}" aria-controls="wxt-${id}-${k}">${esc(WT(['terms', k, 'label'], M.terms[k].label))}</button>`; }).join('');
    const defs = (d.terms || []).filter(k => wxTermOpen(id, k)).map(k => `<p class="wx-def" id="wxt-${id}-${k}" data-wxdef="${k}"><b>${esc(WT(['terms', k, 'label'], M.terms[k].label))}</b> ${esc(WT(['terms', k, 'text'], M.terms[k].text))}</p>`).join('');
    return `<div class="wx-aside">${wxAskBtn(id)}<div class="wx-answer" id="wxa-${id}"><p class="wx-say"><b class="wx-who">${esc(WT(['claire'], M.claire))}</b>${esc(wxS(id, 'say'))}</p>
      <dl class="wx-mean"><dt>${esc(WT(['why'], M.why))}</dt><dd data-wxwhy>${esc(wxS(id, 'why'))}</dd><dt>${esc(WT(['limit'], M.limit))}</dt><dd data-wxlimit>${esc(wxS(id, 'limit'))}</dd></dl>
      <div class="wx-terms">${terms}</div>${defs}
      <button type="button" class="wx-more" data-wxmore="${id}" aria-expanded="${open}" aria-controls="wxd-${id}">${esc(open ? WT(['less'], M.less) : WT(['more'], M.more))}</button></div></div>`;
  }
  // Level 2, in place: the card as written, readings, where it comes from, and each line sorted by kind.
  function wxDetail(id) {
    const d = WM().sources[id], M = WM(), n = note(id);
    const table = d.logs ? `<h4>${esc(WT(['readings'], M.readings))}</h4><table class="wx-read"><thead><tr><th>${esc(WT(['time'], M.time))}</th><th>${esc(WT(['pressure'], M.pressure))}</th><th>${esc(WT(['humidity'], M.humidity))}</th></tr></thead><tbody>${d.logs.map(p => (p.missed
      ? `<tr class="is-missed" data-wxrow="${p.t}"><td>${p.t}</td><td colspan="2">${esc(WT(['missed'], M.missed))}</td></tr>`
      : `<tr data-wxrow="${p.t}"><td>${p.t}</td><td>${p.hpa.toFixed(1)} ${esc(WT(['hpa'], M.hpa))}</td><td>${p.rh}%</td></tr>`)).join('')}</tbody></table>` : '';
    const lines = d.lines.map((l, i) => `<li data-wxline="${l.tag}"${l.extra ? ' data-wxextra' : ''}>${wxKind(l.tag)}<span>${esc(wxLineText(id, i))}${l.extra ? ` <em class="wx-extra">${esc(WT(['extra'], M.extra))}</em>` : ''}</span></li>`).join('');
    return `<div class="wx-detail" id="wxd-${id}" data-wxdetail="${id}">
      <div class="wx-orig"><h4>${esc(WT(['original'], M.original))}</h4><p class="wx-orig-h">${esc(n.heading || '')}</p><pre>${esc(n.text || '')}</pre></div>
      <div class="wx-more-body">${table}<h4>${esc(WT(['origin_h'], M.origin_h))}</h4><p>${esc(wxS(id, 'origin'))}</p>
        <h4>${esc(WT(['kinds_h'], M.kinds_h))}</h4><ul class="wx-lines">${lines}</ul></div></div>`;
  }
  function wxRow(id) {
    return `<div class="wx-row" data-wxsrc="${id}">${wxDoc(id)}${wxNote(id)}${wxAsked(id) && wx.open.includes(id) ? wxDetail(id) : ''}</div>`;
  }
  const wxEmpty = (k, sayK) => `<div class="wx-row is-empty" data-wxempty="${k}"><div class="wx-blank">${esc(WT([k], WM()[k]))}</div><div class="wx-aside"><p class="wx-say"><b class="wx-who">${esc(WT(['claire'], WM().claire))}</b>${esc(WT([sayK], WM()[sayK]))}</p></div></div>`;
  function wxCompare(src) {
    const rows = WXROWS.filter(r => wxCmpText(src.log, r) || wxCmpText(src.radio, r)).map(r => `<tr><th scope="row">${esc(WT(['rows', r], WM().rows[r]))}</th>${[src.log, src.radio].map(id => { const c = wxCmpText(id, r); return c ? `<td data-k="${c.tag}">${esc(c.text)} <i class="wx-kind k-${c.tag}">${esc(WT(['kshort', c.tag], WM().kshort[c.tag]))}</i></td>` : `<td class="is-none">— <span>${esc(WT(['not_in'], WM().not_in))}</span></td>`; }).join('')}</tr>`).join('');
    return `<div class="wx-cmpbox" id="wx-cmpbox"><h4>${esc(WT(['compare_h'], WM().compare_h))}</h4><div class="cb-scroll"><table class="wx-cmp"><thead><tr><th></th><th scope="col">${esc(wxName(src.log))}</th><th scope="col">${esc(wxName(src.radio))}</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
  }
  function wxHtml() {
    const src = wxSources(), M = WM();
    const s1 = src.log ? wxRow(src.log) : wxEmpty('no_log', 'no_log_say');
    const s2 = src.radio ? wxRow(src.radio) : wxEmpty('no_radio', 'no_radio_say');
    // the comparison belongs to layer 3: offered once Claire has been asked about either document
    const cmp = src.log && src.radio && (wxAsked(src.log) || wxAsked(src.radio)) ? `<div class="wx-cmpline"><button type="button" class="wx-more" data-wxcmp aria-expanded="${wx.cmp}" aria-controls="wx-cmpbox">${esc(wx.cmp ? WT(['compare_off'], M.compare_off) : WT(['compare'], M.compare))}</button></div>${wx.cmp ? wxCompare(src) : ''}` : '';
    const s3 = wxAsked('unknown') ? `<div class="wx-row wx-unknowns"><ul class="wx-unk" id="wxa-unknown">${wxUnknown(src).map(k => `<li data-wxunk="${k}">${esc(WT(['unknown', k], M.unknown[k]))}</li>`).join('')}</ul>
      <div class="wx-aside">${wxAskBtn('unknown')}<div class="wx-answer"><p class="wx-say"><b class="wx-who">${esc(WT(['claire'], M.claire))}</b>${esc(WT(['unknown_say'], M.unknown_say))}</p></div></div></div>`
      : `<div class="wx-row wx-unknowns is-closed">${wxAskBtn('unknown')}</div>`;
    const faxRead = !!(V.state.flags.d23_fax_viewed || S.d23.evidence.some(e => e.id === 'EV_OLD_FAX'));
    return `<header class="wx-head"><div class="wx-kicker">${esc(WT(['kicker'], M.kicker))}</div><h2 id="cb-wx-title" tabindex="-1">${esc(WT(['title'], M.title))} <span class="wx-when">${esc(M.when)}</span></h2>
      <p class="wx-intro">${esc(WT(['intro'], M.intro))}</p></header>
      <section class="wx-sec" data-wxsec="1"><h3><b>1</b> ${esc(WT(['s1'], M.s1))}</h3>${s1}</section>
      <section class="wx-sec" data-wxsec="2"><h3><b>2</b> ${esc(WT(['s2'], M.s2))}</h3>${s2}${cmp}</section>
      <section class="wx-sec${wxAsked('unknown') ? '' : ' is-ask-only'}" data-wxsec="3"><h3><b>3</b> ${esc(WT(['s3'], M.s3))}</h3>${s3}</section>
      ${faxRead ? `<p class="wx-fax">${esc(WT(['fax_note'], M.fax_note))}</p>` : ''}
      <div class="wx-foot"><p class="wx-closing"><b class="wx-who">${esc(WT(['claire'], M.claire))}</b>${esc(WT(['closing'], M.closing))}</p>
        <div class="wx-go"><span class="wx-go-help">${esc(WT(['continue_help'], M.continue_help))}</span><button type="button" class="cb-btn" data-wxgo>${esc(WT(['continue'], M.continue))} →</button></div></div>`;
  }
  function wxToggle(list, key) { const i = list.indexOf(key); if (i >= 0) { list.splice(i, 1); return false; } list.push(key); return true; }
  function drawWx(keep, focusSel) {
    // Redrawing replaces the card: keep the reader's place on the papers.
    const old = el('cb-wx').querySelector('.cb-sheet-card'), top = old ? old.scrollTop : 0, outer = el('cb-wx').scrollTop;
    const s = sheet('cb-wx', wxHtml(), e => {
      const U = S.d23.wxUse; if (!Array.isArray(U.asked)) U.asked = [];   // a day saved before 12-01 has no `asked`
      const ab = e.target.closest('[data-wxask]');
      if (ab) {
        const k = ab.dataset.wxask, on = wxToggle(wx.asked, k);
        if (on) { if (!U.asked.includes(k)) U.asked.push(k); wx.stack.push('a:' + k); }
        log('wx_ask', { source: k, open: on });
        return drawWx(true, `[data-wxask="${k}"]`);
      }
      const tb = e.target.closest('[data-wxterm]');
      if (tb) {
        const id = tb.dataset.wxs, k = tb.dataset.wxterm, on = wxToggle(wx.terms, id + ':' + k);
        if (on) { if (!U.terms.includes(k)) U.terms.push(k); wx.stack.push('t:' + id + ':' + k); }
        log('wx_detail', { kind: 'term', source: id, term: k, open: on });
        return drawWx(true, `[data-wxterm="${k}"][data-wxs="${id}"]`);
      }
      const mb = e.target.closest('[data-wxmore]');
      if (mb) {
        const id = mb.dataset.wxmore, on = wxToggle(wx.open, id);
        if (on) { if (!wx.seen.includes(id)) wx.seen.push(id); if (!U.sources.includes(id)) U.sources.push(id); wx.stack.push('s:' + id); }
        log('wx_detail', { kind: 'source', source: id, open: on });
        return drawWx(true, `[data-wxmore="${id}"]`);
      }
      if (e.target.closest('[data-wxcmp]')) { wx.cmp = !wx.cmp; if (wx.cmp) { U.compared = true; wx.stack.push('c'); } log('wx_compare', { on: wx.cmp }); return drawWx(true, '[data-wxcmp]'); }
      if (e.target.closest('[data-wxgo]')) closeSheet('cb-wx', 'continue');
    }, () => drawWx(true), true);
    // A click outside the papers does nothing here: the board is left only through "Continue to Point Meridian".
    s.onclick = (fn => e => { if (e.target === s) return; fn(e); })(s.onclick);
    s.classList.toggle('is-first', !keep);
    if (keep) { const c = s.querySelector('.cb-sheet-card'); if (c) c.scrollTop = top; s.scrollTop = outer; }
    const f = focusSel ? s.querySelector(focusSel) : null;
    if (f) f.focus({ preventScroll: true });
    else if (!keep) { const h = s.querySelector('#cb-wx-title'); if (h) h.focus({ preventScroll: true }); }
  }
  // Escape: close the detail opened last (focus back on its button); with nothing open, go to "Continue".
  function wxEscape() {
    while (wx.stack.length) {
      const k = wx.stack.pop();
      if (k === 'c' && wx.cmp) { wx.cmp = false; log('wx_compare', { on: false, how: 'escape' }); return drawWx(true, '[data-wxcmp]'); }
      if (k.startsWith('s:') && wx.open.includes(k.slice(2))) { const id = k.slice(2); wxToggle(wx.open, id); log('wx_detail', { kind: 'source', source: id, open: false, how: 'escape' }); return drawWx(true, `[data-wxmore="${id}"]`); }
      if (k.startsWith('a:') && wxAsked(k.slice(2))) { const a = k.slice(2); wxToggle(wx.asked, a); log('wx_ask', { source: a, open: false, how: 'escape' }); return drawWx(true, `[data-wxask="${a}"]`); }
      if (k.startsWith('t:')) { const [, id, term] = k.split(':'); if (wxTermOpen(id, term)) { wxToggle(wx.terms, id + ':' + term); log('wx_detail', { kind: 'term', source: id, term, open: false, how: 'escape' }); return drawWx(true, `[data-wxterm="${term}"][data-wxs="${id}"]`); } }
    }
    const g = el('cb-wx').querySelector('[data-wxgo]'); if (g) g.focus({ preventScroll: true });
  }
  function openWx(via) {
    return new Promise(res => {
      const src = wxSources(), U = S.d23.wxUse;
      wx.open = []; wx.terms = []; wx.cmp = false; wx.seen = []; wx.stack = []; wx.asked = []; wx.t0 = now(); wx.done = res; wx.via = via;
      log('wx_board_open', { via, log: src.log, radio: src.radio, unknown: wxUnknown(src), first: !U.opens });
      U.opens++;
      drawWx(false);
    });
  }
  function wxClosed(how) {
    const ms = now() - wx.t0; S.d23.wxUse.ms += ms;
    log('wx_board_close', { open_ms: ms, asked: (S.d23.wxUse.asked || []).slice(), sources: wx.seen.slice(), terms: S.d23.wxUse.terms.slice(), compared: wx.cmp || S.d23.wxUse.compared, how: how || 'continue' });
    const r = wx.done; wx.done = null; if (r) r();
  }
  // 17:45: the weather picture opens by itself and the scene waits until the player continues to Point Meridian.
  V.registerAction('wxBoard', async () => { useDay('d23'); await openWx('auto'); });

  return { wxClosed, wxEscape, wxSources };
};
