/* Northlight — the player's save interface [Save/Load stage 4 · U1]
   Visual source of truth: the U0 design, revision 2 (design/save-load-ui/ on the design branch). This file draws it
   and wires it to what stage 3 already decides. It decides nothing about saving itself:

     what this page is            window.VoyageBoot, the frozen boot record (read once, never re-read from storage)
     Continue                     VoyageSave.resume()                 once; a refusal reloads into the refusal screen
     New Game                     VoyageSave.newGame({ confirm: true }) only from the confirmation sheet's own button
     Play Without Saving          the ordinary Start button of a page whose saving the boot read switched off
     Save Game                    VoyageSave.request('manual')        and its actual result
     what is saved / what failed  VoyageSave.status()                 and the window event `voyage:save`
     may it be saved now          Voyage.saveAvailability()           the engine's own checkpoint rules, read-only
     formal timed playtest        VoyageSave.playtest() / setPlaytest()

   It never reads or writes localStorage or a save key, never installs state, never starts a scene, and logs nothing.
   The words are in content/meta.js (keys sv_*, English and 中文). The styles are in styles/ui-shell.css (sv-).

   On a page that does not use the player's slot and was not refused it (no ?save=1 while the feature is off, a test
   fixture, a facilitator shortcut, test mode) this file shows nothing but the facilitator's playtest row.

   Parts:  1 start card   2 New Game sheet   3 Settings: Progress   4 the indicator on the gear   5 facilitator rows */
(function () {
  'use strict';
  const V = window.Voyage, S = window.VoyageSave, B = window.VoyageBoot || {};
  if (!V || !S || typeof S.status !== 'function') return;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const t = (k, v) => V.ui('sv_' + k, v);
  const zh = () => V.settings.lang !== 'en';

  /* What kind of page the boot read made this (decided once; a page keeps the eligibility it booted with):
       resume    a recorded voyage of the player's can be continued          refused  a save is there and was not loaded
       fresh     saving is on and there is nothing to continue               nostore  the browser keeps nothing
       formal    formal timed playtest                                       booterr  the boot read itself failed
       off       this page has nothing to do with the player's slot */
  const el = B.saving || { enabled: false, reason: 'NO_BOOT_RECORD' };
  const fixturePage = !!B.fixture || el.reason === 'FIXTURE' || /[?&]fixture=1(&|$)/.test(location.search);
  const KIND = el.enabled ? (B.mode === 'resume' && B.production && B.save ? 'resume' : B.class ? 'refused' : 'fresh')
    : el.reason === 'STORAGE_UNAVAILABLE' ? 'nostore' : el.reason === 'FORMAL_PLAYTEST' ? 'formal' : (el.reason === 'BOOT_ERROR' && !fixturePage) ? 'booterr' : 'off';

  const ICON = {
    ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M8 12.3l2.8 2.8L16.2 9.5"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/><path d="M12 7.6v.2" stroke-width="2.4"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5l9.5 16.5h-19z"/><path d="M12 10v4.6"/><path d="M12 17.2v.2" stroke-width="2.4"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.2 12a7.8 7.8 0 1 0 2.5-5.7"/><path d="M3.5 4.2v4h4"/><path d="M12 8v4.3l2.8 1.8"/></svg>',
    off: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M6 18L18 6"/></svg>',
    wait: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5" stroke-dasharray="3.2 3.4"/><path d="M12 7.8V12l2.6 1.7"/></svg>',
    tabs: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="7.5" width="12" height="12" rx="1.5"/><path d="M8.5 7.5v-3h12v12h-5"/></svg>',
    bang: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M12 5v8.5"/><path d="M12 18.6v.2"/></svg>',
    slash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 18L18 6"/></svg>'
  };

  /* The real time of a save, in the reader's own calendar and clock. Ship time is the story's and is never mixed in. */
  function stamp(iso) {
    const d = new Date(iso); if (!iso || isNaN(d.getTime())) return null;
    const loc = zh() ? 'zh-CN' : 'en-GB', now = new Date();
    let date, time;
    try { date = d.toLocaleDateString(loc, { day: 'numeric', month: 'short', year: 'numeric' }); time = d.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit', hour12: false }); }
    catch (_) { date = d.toDateString(); time = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
    const today = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
    return { date, time, when: today ? t('when_today', { time }) : t('when_date', { date, time }) };
  }
  // the committed route's own name, as the route board writes it (shared Day 23 text; the route files are not read)
  const routeName = id => { try { return id && window.VoyageChartText ? (window.VoyageChartText.routeOpt(id, 'title') || null) : null; } catch (_) { return null; } };
  // Only what the player may see of the recorded voyage: day, ship time, committed route, when it was really saved.
  function recorded() {
    const sv = B.save; if (!sv) return null;
    const c = sv.cursor || {}, s = stamp(sv.meta && sv.meta.saved_at) || {};
    return { d: Number.isInteger(c.day) ? c.day : null, t: typeof c.ship_time === 'string' ? c.ship_time : null, r: routeName(c.route), date: s.date || null, time: s.time || null };
  }

  const para = ps => ps.filter(Boolean).map(p => Array.isArray(p) ? `<p class="sv-quiet">${esc(p[0])}</p>` : `<p>${esc(p)}</p>`).join('');
  const notice = (tone, icon, h, ps) => `<div class="sv-notice" data-sv-part data-tone="${tone}" role="status">${ICON[icon]}<div><h2>${esc(h)}</h2>${para(ps)}</div></div>`;
  function keepFocus(root, draw) {
    const a = document.activeElement, key = a && root && root.contains(a) && a.dataset ? a.dataset.sv : null;
    draw();
    if (key) { const n = root.querySelector('[data-sv="' + key + '"]'); if (n) n.focus({ preventScroll: true }); }
  }
  const off = b => !b || b.getAttribute('aria-disabled') === 'true';

  /* ══ 1 · The start card ═══════════════════════════════════════════════════════════════════════════════════
     A first-time player's card is untouched. A returning player's card (approved layout B) keeps the title and the
     captain line, then shows the saved voyage and Continue Voyage / New Game, then the lead and the briefing.
       P.view    plain · resume · refused · uncertain (a confirmed New Game whose outcome is unknown) · changed
       P.note    one transient notice about the last New Game attempt: kept · notwritten · unread
       P.busy    continue · newgame · reload · mode (a formal-playtest switch that is about to reload the page): an action
                 is under way and every start action is off. One at a time: the controller refuses the others too. */
  const card = document.querySelector('#start .start-card'), btnStart = $('btn-start');
  const BASE = KIND === 'resume' ? 'resume' : KIND === 'refused' ? 'refused' : 'plain';
  const P = { view: BASE, note: null, busy: null, still: false };

  // why a save was not loaded, in the player's words; every class and reason of the boot read ends in one of these
  function refusalText() {
    const r = B.reason, c = B.class;
    if (r === 'RESUME_REFUSED') return t('bad_refused');
    if (r === 'HEAD_MISSING' || r === 'HEAD_UNREADABLE') return t('bad_head');
    if (r === 'SAVE_VERSION_NEWER' || c === 'INCOMPATIBLE') return t('bad_newer');
    if (c === 'FOREIGN') return t('bad_foreign');
    if (c === 'INVALID') return t('bad_invalid');
    return t('bad_damaged');
  }
  // a refused restore of this tab: what the restore validation objected to decides between the two approved lines
  const refusedContent = () => B.reason === 'RESUME_REFUSED' && B.refusal && B.refusal.class === 'INCOMPATIBLE';
  const keptCopy = () => B.class === 'INCOMPATIBLE' || B.class === 'INVALID';   // the stage 3 kept-copy contract (save.js, newGame)

  function startHtml() {
    const rec = recorded(), dis = P.busy ? ' aria-disabled="true"' : '';
    const voyage = () => {
      if (!rec) return '';
      const line = [rec.d != null ? t('sum_day', rec) : null, rec.t ? t('sum_time', rec) : null, rec.r ? t('sum_route', rec) : null].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('');
      return `<div class="sv-voyage" data-sv-part><p class="start-h">${esc(t('sum_kicker'))}</p><p class="sv-voyage-line">${line}</p>${rec.date ? `<p class="sv-voyage-when">${esc(t('sum_saved', rec))}</p>` : ''}</div>`;
    };
    const acts = (h, note) => `<div class="sv-actions" data-sv-part>${h}</div>` + (note ? `<p class="sv-choice" data-sv-part>${note}</p>` : '');
    const ghost = (key, label) => `<button type="button" class="btn ghost" data-sv="${key}"${dis}>${esc(t(label))}</button>`;
    let note = '';
    if (P.note === 'kept') note = notice('problem', 'warn', t('ng_kept_failed_h'), [t('ng_kept_failed'), [refusalText()]]);
    else if (P.note === 'notwritten') note = notice('caution', 'info', t('ng_notwritten_h'), [t('ng_notwritten')]);
    else if (P.note === 'unread') note = notice('caution', 'info', t('ng_notwritten_h'), [t('ng_unread')]);
    if (P.view === 'resume') {
      const go = P.busy === 'continue' ? `<button type="button" class="btn-primary sv-busy" data-sv="continue" aria-disabled="true">${esc(t('btn_continuing'))}</button>`
        : `<button type="button" class="btn-primary" data-sv="continue"${dis}>${esc(t('btn_continue'))}</button>`;
      return (note || (B.recovered ? notice('caution', 'back', t('rec_h'), [t('rec_p')]) : '')) + voyage() + acts(go + ghost('new', P.busy === 'reload' ? 'ng_starting' : 'btn_new'));
    }
    if (P.view === 'refused') {
      const kept = B.reason === 'RESUME_REFUSED' ? t('bad_kept_refused') : t('bad_kept');
      return (note || notice('problem', 'warn', t('bad_h'), [refusalText(), refusedContent() ? t('bad_content') : null, [kept]]))
        + acts(ghost('new', P.busy === 'reload' ? 'ng_starting' : 'btn_new') + ghost('nosave', 'btn_nosave'), esc(t('bad_choice_new')) + '<br>' + esc(t('bad_choice_keep')));
    }
    if (P.view === 'uncertain') return notice('caution', 'wait', t('ngu_h'), [t('ngu_p'), t('ngu_p2'), P.still ? [t('ngu_still')] : null])
      + acts(`<button type="button" class="btn-primary" data-sv="check"${dis}>${esc(t(P.busy === 'reload' ? 'ng_starting' : 'ngu_check'))}</button>`);
    if (P.view === 'changed') return notice('caution', 'tabs', t('ng_changed_h'), [t('ng_changed')]) + acts(ghost('reload', 'btn_reload'));
    // plain: the ordinary card, with at most a note above the Start button
    if (KIND === 'nostore') return notice('info', 'off', t('nostore_h'), [t('nostore_p')]);
    if (KIND === 'booterr') return notice('info', 'off', t('boot_h'), [t('boot_p')]);
    return '';
  }
  function drawStart() {
    if (!card || !btnStart || KIND === 'off') return;
    keepFocus(card, () => {
      card.querySelectorAll('[data-sv-part]').forEach(n => n.remove());
      const replaces = P.view !== 'plain';
      card.classList.toggle('sv-returning', replaces);
      btnStart.hidden = replaces;                                   // the Start button itself stays in the page: Play Without Saving presses it
      btnStart.insertAdjacentHTML('beforebegin', startHtml());
      if (KIND === 'formal') { const pt = card.querySelector('.start-pt'); (pt || btnStart).insertAdjacentHTML('afterend', `<p class="sv-pt-note" data-sv-part>${esc(t('pt_note'))}</p>`); }
    });
  }

  function doContinue() {
    if (P.busy || P.view !== 'resume') return;
    P.busy = 'continue'; drawStart();
    // Inside the click: the engine's restore starts the sound itself, as its Start does. Nothing is awaited before it.
    let pr; try { pr = S.resume(); } catch (err) { console.error(err); pr = null; }
    // The promise ends when the restored scene's own list has run, which can be long after play has begun again: nothing
    // waits for it. A refusal reloads the page into the refusal screen (save.js); this page then shows nothing new.
    if (pr && pr.then) pr.then(() => {}, err => { console.error(err); });
  }
  /* The answer of VoyageSave.newGame, in the five ways it can go: verified (the page reloads) · certainly not written ·
     still unknown · another writer changed the save · the save could not be read or the copy could not be made. */
  function afterNewGame(r, wasUncertain) {
    P.note = null; P.still = false;
    if (r && r.ok) { P.busy = 'reload'; drawStart(); return; }             // verified: save.js reloads; nothing is simulated here
    const why = (r && r.reason) || 'ERROR';
    P.busy = null;
    if (why === 'ALREADY_USED') { P.busy = 'reload'; }                     // this page's replacement was verified before; it is reloading
    else if (why === 'NEW_GAME_UNCERTAIN') { P.view = 'uncertain'; P.still = !!wasUncertain; }
    else if (why === 'STALE_WRITER' || why === 'VOYAGE_REPLACED' || why === 'ADVANCED_ELSEWHERE' || why === 'HEAD_CHANGED') P.view = 'changed';
    else if (why === 'KEPT_WRITE_FAILED' || why === 'KEPT_READ_FAILED') { P.view = BASE; P.note = 'kept'; }
    else if (why === 'HEAD_WRITE_FAILED') { P.view = BASE; P.note = 'notwritten'; }
    else { P.view = BASE; P.note = 'unread'; }                             // a read error or another storage failure: nothing was replaced
    drawStart();
    const first = card && card.querySelector('.sv-actions button:not([aria-disabled="true"])'); if (first) first.focus({ preventScroll: true });
  }
  function runNewGame() {
    const wasUncertain = P.view === 'uncertain';
    let r; try { r = S.newGame({ confirm: true }); } catch (err) { console.error(err); r = { ok: false, reason: 'ERROR' }; }
    afterNewGame(r, wasUncertain);
  }
  if (card) card.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-sv]'); if (!b || !card.contains(b)) return;
    e.stopPropagation();
    if (off(b) || P.busy) { e.preventDefault(); return; }
    const k = b.dataset.sv;
    if (k === 'continue') doContinue();
    else if (k === 'new') Sheet.open(b);
    else if (k === 'nosave') { if (P.view === 'refused' && btnStart) btnStart.click(); }   // the existing Start of a page that does not save
    else if (k === 'check') { if (P.view === 'uncertain') { P.busy = 'newgame'; runNewGame(); } }   // the SAME confirmed request, continued (save.js keeps it)
    else if (k === 'reload') { P.busy = 'reload'; drawStart(); try { location.reload(); } catch (_) { /* stays */ } }
  });

  /* ══ 2 · The New Game confirmation sheet ═══════════════════════════════════════════════════════════════════
     Cancel has the focus when it opens. Escape, Cancel and a click outside the card close it and write nothing.
     Only the rust button calls newGame, once. While it is open the page behind it is inert and Tab stays inside. */
  const Sheet = { el: null, from: null, done: false,
    html() {
      const rec = recorded();
      const body = P.view === 'resume' ? [t('ng_body'), rec && rec.d != null && rec.date ? [t(rec.t ? 'ng_body_what' : 'ng_body_what_day', rec)] : null] : [t('ng_body_cannot'), keptCopy() ? [t('ng_body_kept')] : null];
      return `<div class="cb-sheet-card sv-sheet-card"><h2 id="sv-sheet-h">${esc(t('ng_title'))}</h2><div id="sv-sheet-d">${para(body)}</div><div class="cb-sheet-foot"><button type="button" class="cb-btn ghost sv-safe" data-sv="ng-cancel">${esc(t('ng_cancel'))}</button><button type="button" class="sv-danger" data-sv="ng-go">${esc(t('ng_go'))}</button></div></div>`;
    },
    open(from) {
      if (this.el || P.busy || (P.view !== 'resume' && P.view !== 'refused')) return;
      const n = document.createElement('div'); n.className = 'cb-sheet'; n.id = 'sv-sheet';
      n.setAttribute('role', 'dialog'); n.setAttribute('aria-modal', 'true'); n.setAttribute('aria-labelledby', 'sv-sheet-h'); n.setAttribute('aria-describedby', 'sv-sheet-d');
      n.innerHTML = this.html();
      this.el = n; this.from = from || null; this.done = false;
      ['hud', 'frame'].forEach(id => { const x = $(id); if (x) x.inert = true; });
      ($('app') || document.body).appendChild(n);
      n.addEventListener('click', e => {
        e.stopPropagation();
        const b = e.target.closest && e.target.closest('[data-sv]');
        if (!b) { if (e.target === n) this.close(); return; }
        if (b.dataset.sv === 'ng-cancel') this.close();
        else if (b.dataset.sv === 'ng-go') this.confirm();
      });
      ['pointerdown', 'mousedown'].forEach(ty => n.addEventListener(ty, e => e.stopPropagation()));
      window.addEventListener('keydown', this.key, true);
      n.querySelector('[data-sv="ng-cancel"]').focus({ preventScroll: true });
    },
    key(e) {
      const n = Sheet.el; if (!n) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); Sheet.close(); return; }
      if (e.key === 'Tab') {
        const f = [...n.querySelectorAll('button')], i = f.indexOf(document.activeElement);
        e.preventDefault(); e.stopImmediatePropagation();
        f[(i < 0 ? 0 : i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus({ preventScroll: true });
        return;
      }
      if (!n.contains(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); }   // nothing typed here reaches the page behind
      else e.stopPropagation();
    },
    close() {
      const n = this.el; if (!n) return;
      window.removeEventListener('keydown', this.key, true);
      n.remove(); this.el = null;
      ['hud', 'frame'].forEach(id => { const x = $(id); if (x) x.inert = false; });
      const back = this.from && document.contains(this.from) ? this.from : (card && card.querySelector('[data-sv="new"]')); this.from = null;
      if (back) back.focus({ preventScroll: true });
    },
    confirm() {
      if (this.done || !this.el) return;                                    // one confirmation, one request
      this.done = true; P.busy = 'newgame';
      this.close();
      runNewGame();
    },
    redraw() { if (!this.el) return; keepFocus(this.el, () => { this.el.innerHTML = this.html(); }); }
  };

  /* ══ 3 · Settings: the Progress block ═════════════════════════════════════════════════════════════════════
     Three separate things, never inferred from one another:
       may Save Game be used NOW      Voyage.saveAvailability(): the engine's checkpoint rules (an open Settings panel is
                                      not one of them)
       what is established as saved   VoyageSave.status(): the last publication, its failure, a stale or disabled page
       what was last saved            status().saved: from the envelope that was loaded, recovered or published
     Not shown before a voyage is being played. */
  // The engine's reasons, in the approved consolidated wording. Several can hold at once (a board is open AND the scene is
  // busy): the most telling one is named. The reasons themselves are the engine's; nothing is judged here.
  const WHY = [[/^(GUIDED_REPLAY|MEMORY_SCENE)$/, 'why_replay'], [/^SHEET_OPEN$/, 'why_sheet'], [/^BOARD_OPEN$/, 'why_board'], [/^END_CARD$/, 'why_endcard'], [/^CONVERSATION$/, 'why_talk'], [/^(BUSY|LIST_RUNNING|TITLE|NOT_STARTED)$/, 'why_busy']];
  const whyKey = av => { const all = av.all && av.all.length ? av.all : [av.why]; const hit = WHY.find(w => all.some(r => w[0].test(r || ''))); return hit ? hit[1] : 'why_other'; };
  // what a failed publication allows the interface to say (U1 §8D): only what the failure itself established
  const KEEP = /^(KEPT_GENERATION_|KEPT_SLOT_READ_EXCEPTION$|HEAD_MISSING$|HEAD_UNREADABLE$)/, UNSURE = /^(PUBLICATION_UNCERTAIN|HEAD_UNCERTAIN)$/;
  // an unresolved publication: said by the failure reason or by the controller's own head state [U1-5]
  const unsure = st => st.state === 'FAILED' && (UNSURE.test((st.failure && st.failure.reason) || st.reason || '') || st.head === 'UNCERTAIN');
  const stateLine = (icon, tone, head, lines) => `<p class="sv-state" id="sv-state" data-tone="${tone}">${ICON[icon]}<b>${esc(head)}</b>${(lines || []).filter(Boolean).map(l => `<span class="sv-line${l[1] ? ' sv-quiet' : ''}">${esc(l[0])}</span>`).join('')}</p>`;
  function lastLine(sv) {
    if (!sv) return null;
    const s = stamp(sv.saved_at); if (!s) return null;
    return [sv.day != null && sv.ship_time ? t('st_last', { d: sv.day, t: sv.ship_time, when: s.when }) : sv.day != null ? t('st_last_day', { d: sv.day, when: s.when }) : t('st_last_plain', { when: s.when }), true];   // a scene without a clock time (the Day 22 morning) has no ship time to show
  }
  function progressModel() {
    const st = S.status(), av = V.saveAvailability(), last = lastLine(st.saved);
    const o = { disabled: false, why: null, icon: 'ok', tone: 'ok', head: '', lines: [], act: null, help: true };
    if (KIND === 'formal') return Object.assign(o, { disabled: true, tone: 'quiet', icon: 'off', head: t('st_off'), lines: [[t('pt_set')]], help: false });
    if (st.state === 'STALE' || st.stale) return Object.assign(o, { disabled: true, tone: 'problem', icon: 'tabs', head: t('st_stale'), lines: [[t('stale_p')], [t('stale_reload_p')], last], act: 'reload', help: false });
    if (!st.enabled || st.state === 'DISABLED') {
      const r = st.reason || el.reason;
      const line = KIND === 'nostore' ? 'st_off_store' : KIND === 'refused' ? 'st_off_refused' : r === 'EXISTING_SAVE_APPEARED' ? 'st_off_other' : KIND === 'booterr' ? 'boot_p' : 'st_off_plain';
      return Object.assign(o, { disabled: true, tone: 'quiet', icon: 'off', head: t('st_off'), lines: [[t(line)]], help: false });
    }
    if (V.settings.testMode) return Object.assign(o, { disabled: true, tone: 'quiet', icon: 'off', head: t('st_off'), lines: [[t('st_off_test')], last], help: false });
    if (!av.ok) o.why = whyKey(av);
    if (st.state === 'FAILED') {
      const f = st.failure || { reason: st.reason };
      Object.assign(o, { tone: 'problem', icon: 'warn', head: t('st_failed') });
      if (KEEP.test(f.reason || '')) return Object.assign(o, { disabled: true, why: null, lines: [[t('st_failed_keep')], last], act: 'reload', help: false });   // fails closed: nothing is repaired or overwritten
      if (unsure(st)) Object.assign(o, { head: t('st_unconfirmed'), lines: [[t('st_unverified')], last] });        // the outcome is not known: neither "saved" nor "not saved"
      else o.lines = [f.quota ? [t('st_failed_full')] : null, [t(f.earlier_intact && st.saved ? 'st_failed_p' : 'st_failed_p0')], last];
      if (av.ok) o.act = 'retry';
      return o;
    }
    /* No failure. The head states the latest established publication result and what is CURRENTLY known about the game
       since (status().changed), never what an attempt that merely waits might mean [U1-1]:
         changed true    the controller's own comparison has just found a difference        "Changes since the last save"
         changed false   it has just found the game equal to the save                      "Saved"
         changed null    not known now (something was logged since; no checkpoint yet)     "Last save successful"
       A manual request that is really waiting is shown apart, in the acknowledgment line (said()). */
    if (!st.saved) return Object.assign(o, { tone: 'quiet', icon: 'info', head: t('st_unsaved'), lines: [] });
    if (st.changed === true) return Object.assign(o, { tone: 'quiet', icon: 'info', head: t('st_changed'), lines: [last] });
    return Object.assign(o, { head: t(st.changed === false ? 'st_saved' : 'st_last_ok'), lines: [last] });
  }
  /* The acknowledgment of a MANUAL save, for Settings and for the label by the gear alike [U1-2]. Both are driven by
     the controller: `voyage:save` (published / unchanged with manual → done; failed, stale, disabled → withdrawn) and
     status().manual_waiting (a request that is really waiting is shown for as long as it waits, with no timer).
     The two places keep a success for different lengths of time; they never mean different things. */
  const Ack = { at: -Infinity, done() { this.at = Date.now(); }, clear() { this.at = -Infinity; }, shown() { return Date.now() - this.at < ACK_MS; } };
  const ACK_MS = 6000;
  const ackKey = () => { let st; try { st = S.status(); } catch (_) { return null; } return st.manual_waiting ? 'ind_pending' : (Ack.shown() && st.state !== 'FAILED' && st.state !== 'STALE' && st.state !== 'DISABLED' ? 'ind_saved_manual' : null); };
  function progressBody() {
    const o = progressModel(), dis = o.disabled || !!o.why;
    const desc = [o.why ? 'sv-why' : null, dis ? 'sv-state' : null].filter(Boolean).join(' ');
    const act = o.act === 'reload' ? `<button type="button" class="btn ghost" data-sv="reload">${esc(t('stale_reload'))}</button>` : o.act === 'retry' ? `<button type="button" class="btn ghost" data-sv="retry">${esc(t('st_retry'))}</button>` : '';
    return `<div class="p-row"><span class="p-label" id="sv-progress-l">${esc(t('set_progress'))}</span><button type="button" class="btn ghost" data-sv="save"${dis ? ' aria-disabled="true"' : ''}${desc ? ` aria-describedby="${desc}"` : ''}>${esc(t('set_save'))}</button></div>`
      + (o.why ? `<p class="sv-why" id="sv-why">${ICON.wait}<span>${esc(t(o.why))}</span></p>` : '') + stateLine(o.icon, o.tone, o.head, o.lines)
      + (act ? `<div class="sv-notice-act">${act}</div>` : '') + (o.help ? `<p class="p-help">${esc(t('set_auto'))}</p>` : '');
  }
  const inPlay = () => KIND !== 'off' && !!V.state.started && !V.halted();
  const said = () => { const k = ackKey(); return k ? `${ICON[k === 'ind_pending' ? 'wait' : 'ok']}<span>${esc(t(k))}</span>` : ''; };
  function progressHtml() {
    if (!inPlay()) return '';
    return `<div class="sv-save" id="sv-progress" role="group" aria-labelledby="sv-progress-l"><div data-sv-body>${progressBody()}</div><p class="sv-state sv-said" id="sv-said" role="status" data-tone="${ackKey() === 'ind_pending' ? 'quiet' : 'ok'}">${said()}</p></div>`;
  }
  let watch = 0, drawn = '';
  function refreshProgress() {
    const box = $('sv-progress'); if (!box || !document.contains(box)) { if (watch) { clearInterval(watch); watch = 0; } return; }
    const body = box.querySelector('[data-sv-body]'), h = progressBody();
    if (h !== drawn) { drawn = h; keepFocus(box, () => { body.innerHTML = h; }); }
    const sd = $('sv-said'), sh = said(); if (sd && sd.innerHTML !== sh) { sd.dataset.tone = ackKey() === 'ind_pending' ? 'quiet' : 'ok'; sd.innerHTML = sh; }
  }
  function manualSave() {
    let r; try { r = S.request('manual'); } catch (err) { console.error(err); r = { ok: false, outcome: 'FAILED' }; }
    // The outcome has already been announced by the controller (voyage:save) and taken up by Ind.on(): a success is
    // acknowledged there, a waiting request shows through status().manual_waiting. Anything else withdraws an older one.
    const out = r && r.outcome;
    if (out !== 'PUBLISHED' && out !== 'UNCHANGED' && out !== 'DEFERRED') Ack.clear();
    Ind.draw(); refreshProgress();
  }
  function mountProgress(body) {
    const box = body.querySelector('#sv-progress'); if (!box) return;
    drawn = box.querySelector('[data-sv-body]').innerHTML = progressBody();
    box.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-sv]'); if (!b) return;
      if (off(b)) { e.preventDefault(); e.stopPropagation(); return; }      // an unavailable Save Game asks for nothing
      if (b.dataset.sv === 'save' || b.dataset.sv === 'retry') manualSave();
      else if (b.dataset.sv === 'reload') { try { location.reload(); } catch (_) { /* stays */ } }
    });
    box.addEventListener('keydown', e => { const b = e.target.closest && e.target.closest('[data-sv]'); if (b && off(b) && (e.key === 'Enter' || e.key === ' ')) e.preventDefault(); });
    // whether the game is at a checkpoint can change while Settings is open: asked a few times a second, read-only,
    // nothing serialized; the block is redrawn only when what it says would change
    if (watch) clearInterval(watch);
    watch = setInterval(refreshProgress, 400);
  }

  /* ══ 4 · The indicator on the Settings gear ═══════════════════════════════════════════════════════════════
     A standing mark for what the player must not miss (not saved, saving stopped, not saving at all) and a short
     label for a save that succeeded. Presentation only: the two times below decide what is SHOWN, never what or when
     the game publishes.
       BRIEF_MS     how long a success label stays
       QUIET_MS     after a routine autosave label, further routine ones are not shown for this long (a manual save,
                    a waiting manual request, a failure and a stale page are always shown) */
  const BRIEF_MS = 2000, QUIET_MS = 5000;
  const hud = $('hud'), gear = $('btn-settings');
  const Ind = { pill: null, badge: null, timer: 0, brief: null, lastAuto: -Infinity, saidOff: false,
    make() {
      if (this.pill || !hud || !gear) return;
      this.pill = document.createElement('span'); this.pill.className = 'sv-pill'; this.pill.id = 'sv-pill'; this.pill.setAttribute('role', 'status'); this.pill.hidden = true; hud.appendChild(this.pill);
      this.badge = document.createElement('span'); this.badge.className = 'sv-badge'; this.badge.id = 'sv-badge'; this.badge.hidden = true; gear.appendChild(this.badge);
    },
    // what stands as long as it is true
    standing() {
      if (!inPlay() || KIND === 'formal') return null;                      // a formal timed playtest shows no save feedback in the bar
      const st = S.status();
      if (st.state === 'STALE' || st.stale) return { tone: 'problem', icon: 'tabs', mark: 'bang', text: t('st_stale'), pill: true };
      if (!st.enabled || st.state === 'DISABLED') return { tone: 'quiet', icon: 'off', mark: 'slash', text: t('st_off'), pill: false };
      if (st.state === 'FAILED') return { tone: 'problem', icon: 'warn', mark: 'bang', text: t(unsure(st) ? 'st_unconfirmed' : 'st_failed'), pill: true };
      if (st.manual_waiting) return { tone: 'quiet', icon: 'wait', mark: null, text: t('ind_pending'), pill: true };   // a manual request that is really waiting: shown until it is answered
      return null;
    },
    draw() {
      this.make(); if (!this.pill) return;
      const s = this.standing(), b = s && s.pill ? s : (this.brief && (!s || !s.pill) ? this.brief : null);   // a failure or a stale page comes before any passing label
      if (s && s.mark) { this.badge.dataset.tone = s.tone; const h = ICON[s.mark] + `<span class="sv-sr">${esc(s.text)}</span>`; if (this.badge.innerHTML !== h) this.badge.innerHTML = h; this.badge.hidden = false; }
      else { this.badge.hidden = true; this.badge.innerHTML = ''; }
      if (b) { const h = ICON[b.icon] + esc(b.text); this.pill.dataset.tone = b.tone; this.pill.classList.toggle('is-brief', b !== s); if (this.pill.innerHTML !== h) this.pill.innerHTML = h; this.pill.hidden = false; }
      else { this.pill.hidden = true; this.pill.innerHTML = ''; }
    },
    drop() { clearTimeout(this.timer); this.brief = null; },
    flash(tone, icon, key, vars, ms) {
      this.brief = { tone, icon, key, vars, get text() { return t(this.key, this.vars); } };
      clearTimeout(this.timer); this.timer = setTimeout(() => { this.brief = null; this.draw(); }, ms || BRIEF_MS);
      this.draw();
    },
    on(d) {
      if (KIND === 'off' || !d) return;
      let st = null; try { st = S.status(); } catch (_) { st = null; }
      const bad = d.type === 'failed' || d.type === 'stale' || d.type === 'disabled' || (st && (st.state === 'FAILED' || st.state === 'STALE' || st.state === 'DISABLED'));
      if (bad) { Ack.clear(); this.drop(); }                                 // a newer failure, stop or switch-off withdraws any earlier success or passing label, for good
      else if (d.type === 'published' || d.type === 'unchanged') {
        if (d.manual) { Ack.done(); this.flash('ok', 'ok', 'ind_saved_manual', null, BRIEF_MS + 600); }
        else if (d.type === 'published') { const now = performance.now(); if (now - this.lastAuto >= QUIET_MS) { this.lastAuto = now; this.flash('ok', 'ok', 'ind_saved'); } }
      }
      this.draw();
    }
  };
  window.addEventListener('voyage:save', e => { try { Ind.on(e.detail); refreshProgress(); } catch (err) { console.error(err); } });
  // state installation, not a finished restore: the scene's own continuation follows and nothing here covers it
  window.addEventListener('voyage:restored', () => {
    if (KIND !== 'resume') return;
    const rec = recorded() || {};
    setTimeout(() => { Ind.flash('info', 'back', rec.d != null && rec.t ? 'ind_continue' : rec.d != null ? 'ind_continue_day' : 'ind_continue_plain', rec, 4500); }, 0);
  });
  // play has begun on a page that does not save: said once, briefly; the mark on the gear stays
  try { V.onEvent(e => { if (e.type !== 'session_start' || Ind.saidOff) return; Ind.saidOff = true; setTimeout(() => { const s = Ind.standing(); if (s && s.mark === 'slash') Ind.flash('quiet', 'off', 'st_off', null, 4500); else Ind.draw(); }, 700); }); } catch (_) { /* no log: no label */ }

  /* ══ 5 · Facilitator tools ════════════════════════════════════════════════════════════════════════════════
     The formal timed playtest is a mode of the TAB, decided at boot. The row says which it is and offers the switch,
     which reloads the page; only before play starts. The participant code has nothing to do with it.
     The run record is research data: its state is shown here and nowhere else, apart from the player's save. */
  function facilitatorHtml() {
    if (fixturePage || typeof S.playtest !== 'function') return '';
    const pt = S.playtest(), started = !!V.state.started;
    // [U1-3] not while this page has a start-screen operation under way (the controller says which; it refuses too)
    let op = null; try { op = S.operation ? S.operation() : null; } catch (_) { op = null; }
    if (!op && P.busy) op = 'BUSY';
    const locked = started || !!op, why = started ? t('pt_locked') : op === 'NEW_GAME_UNCERTAIN' ? t('pt_busy') : op ? t('pt_wait') : '';
    /* [U1-4] The run record is research data and has nothing to do with whether the PLAYER's save is on: its state is
       shown in every session of a page that has this interface, a formal timed playtest above all. It is the owner's
       own report (VoyageDays.outboxStatus(), through status()); nothing is read from storage here. On a page that
       does not save, a record that is owed is not waiting for a save, and the note does not say so. */
    let rr = '';
    try {
      const ob = started && KIND !== 'off' ? S.status().outbox : null, saves = !!S.gating();
      if (ob) { const k = ob.state === 'FAILED' ? 'rr_failed' : ob.state === 'PENDING' ? (saves ? 'rr_pending' : 'rr_pending_plain') : ob.state === 'WRITTEN' ? 'rr_written' : 'rr_none';
        rr = `<div class="p-row"><span class="p-label">${esc(t('rr_label'))}</span><p class="sv-fac" id="sv-rr" data-state="${esc(ob.state)}"><b>${esc(t(k))}</b>${ob.reason ? ' · ' + esc(ob.reason) : ''}<br>${esc(t(saves ? 'rr_note' : 'rr_note_nosave'))}</p></div>`; }
    } catch (_) { rr = ''; }
    return `<div class="p-row sv-pt-row"><span class="p-label">${esc(t('pt_label'))}</span><span class="sv-pt-ctl"><span class="sv-fac" id="sv-pt-state"><b>${esc(t(pt.on ? 'pt_state_on' : 'pt_state_off'))}</b></span><button type="button" class="btn ghost" data-sv="pt" data-on="${pt.on ? '1' : '0'}" aria-describedby="sv-pt-help"${locked ? ' aria-disabled="true"' : ''}>${esc(t(pt.on ? 'pt_turn_off' : 'pt_turn_on'))}</button></span></div>`
      + `<p class="p-help" id="sv-pt-help">${esc(t('pt_help'))}${why ? ' ' + esc(why) : ''}</p><p class="p-help" id="sv-pt-msg" role="status"></p>` + rr;
  }
  function mountFacilitator(body) {
    const b = body.querySelector('[data-sv="pt"]'); if (!b) return;
    b.addEventListener('click', e => {
      if (off(b) || P.busy) { e.preventDefault(); return; }
      let r; try { r = S.setPlaytest(b.dataset.on !== '1'); } catch (err) { console.error(err); r = { ok: false }; }
      if (r && r.ok) { b.setAttribute('aria-disabled', 'true'); P.busy = 'mode'; drawStart(); return; }   // the page is starting again: every start action is off until it does
      const why = r && r.reason, m = body.querySelector('#sv-pt-msg');
      if (m) m.textContent = t(why === 'PLAY_STARTED' ? 'pt_locked' : (why === 'TAB_FLAG_NOT_CLEARED' || why === 'TAB_FLAG_UNKNOWN') ? 'pt_unconfirmed' : why === 'NEW_GAME_UNCERTAIN' ? 'pt_busy' : /PENDING|RELOADING|RESUMING/.test(why || '') ? 'pt_wait' : 'pt_failed');
    });
    b.addEventListener('keydown', e => { if (off(b) && (e.key === 'Enter' || e.key === ' ')) e.preventDefault(); });
  }

  // a language change redraws what is on screen; it touches no state and asks for no save
  try { new MutationObserver(() => { drawStart(); Sheet.redraw(); Ind.draw(); refreshProgress(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] }); } catch (_) { /* stays in the first language */ }
  drawStart();

  window.VoyageSaveUI = Object.freeze({ kind: KIND, progressHtml, facilitatorHtml, mount: body => { mountProgress(body); mountFacilitator(body); } });
})();
