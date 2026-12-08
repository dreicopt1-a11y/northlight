/* chart.trace.js */
/*
 * Decision trace (facilitators, test mode): what this player had in front of them, saved runs, seeded worlds
 * Part of the Captain's Journal board (chart.js). Loaded before chart.js; chart.js calls this factory once and hands
 * over what the part needs (K). K.D, K.X, K.curDay are read live because the board reassigns them.
 */
(window.VoyageChartParts = window.VoyageChartParts || {}).trace = function (K) {
  'use strict';
  const { C, CFG_KEY, Cards, DAYS, L, S, V, X23, allItems, cardDay, cargoText, cfg, clearRuns, closeSheet, crewName,
    el, esc, evTitle, exploreFacts, getRuns, hold2, itemId, log, manual, nameList, openTasks, routeOpt, save,
    say, sheet, shortTask, statusText, t, taskF, taskOf, withDay, world, wxSources } = K;

  /* ── Decision trace (facilitators, test mode) ──────────────────────── */
  const itemLabel = id => { const it = allItems().concat(K.X.atmosphere || []).find(x => itemId(x) === id); return L(['items', id], it ? it.label : id); };
  const concernLabel = c => L(['concerns', c.id], c.label);
  // ● read and reopened at the chart · ○ read or heard · – not looked into
  const mark = st => (!st || !st.seen ? '–' : st.at_chart ? '●' : '○');
  const CMP = ['knock', 'cargo', 'weather', 'engine'];
  const secsOf = ms => (ms == null ? t('not_yet') : (ms / 1000).toFixed(1));

  // Day 22: who was placed, swaps and refusals, and world state against what anyone aboard knows.
  function day22Trace() {
    if (!S.d22 || !DAYS.d22) return '';
    return withDay('d22', () => {
      const d = S.d22, snap = d.plan.snapshot, task = openTasks()[0];
      if (!task || (!snap && !d.plan.attempts.length && !d.evidence.length)) return '';   // Day 22 not played this session
      const acc = d.plan.attempts.filter(a => a.result === 'ACCEPTED');
      const swaps = acc.filter(a => a.replaced).length;
      const refused = d.plan.attempts.filter(a => a.result !== 'ACCEPTED').map(a => `${crewName(a.crew)} (${a.result.replace('REJECTED_', '').toLowerCase()})`);
      const crew = snap ? nameList(snap.assignments[task.id]) : t('d22_notyet');
      const kv = (o, f) => Object.keys(o || {}).map(k => f(k, o[k])).join(' · ');
      return `<section><h3>${esc(t('d22_h'))}</h3>
        <p class="cb-kv"><b>${esc(t('d22_crew'))}</b> ${esc(crew)} · <b>${esc(t('d22_placements'))}</b> ${acc.length} · <b>${esc(t('d22_swaps'))}</b> ${swaps} · <b>${esc(t('d22_refused'))}</b> ${esc(refused.join(t('sep')) || t('none'))}</p>
        <p class="cb-kv"><b>${esc(t('d22_world'))}</b> ${esc(kv(d.hidden, (k, v) => k + ' ' + v))} · <b>${esc(t('d22_known'))}</b> ${esc(kv(d.knowledge, (k, v) => k + ' ' + v))}</p></section>`;
    });
  }
  // [opening redesign] Guided Replay: completed or not, time on the board, redirected drops. A tutorial, not a decision.
  function replayTrace() {
    const k = Object.keys(DAYS).find(x => DAYS[x].replay); if (!k || !S[k]) return '';
    const d = S[k];
    return `<section data-trace="replay"><h3>${esc(t('rp_trace_h'))}</h3><p class="cb-kv"><b>${esc(t('rp_trace_done'))}</b> ${esc(d.rpDone ? t('yes') : t('no'))} · <b>${esc(t('rp_trace_time'))}</b> ${d.rpDone ? Math.round(d.rpDone.ms / 1000) + ' s' : '—'} · <b>${esc(t('rp_trace_redirects'))}</b> ${d.rpRedirects || 0}</p></section>`;
  }
  function cardsTrace() {
    if (!Cards) return '';
    const rows = Cards.snapshot().map(c => `<tr><td>${esc(withDay(c.day || K.curDay, () => evTitle(c.id)))}<br><span class="cb-mono">${esc(c.id)}</span></td><td>${esc(c.type)}</td><td>${esc(secsOf(c.available_ms))}${c.available_ship ? ` <span>${esc(c.available_ship)}</span>` : ''}</td><td>${esc(secsOf(c.obtained_ms))}${c.obtained_ship ? ` <span>${esc(c.obtained_ship)}</span>` : ''}${c.obtained_period === 'memory' ? ` <span>${esc(t('in_memory'))}</span>` : ''}</td><td>${esc(secsOf(c.first_viewed_ms))}</td></tr>`).join('');
    return `<section><h3>${esc(t('cards_h'))}</h3><p class="cb-help">${esc(t('cards_help'))}</p>
      ${rows ? `<div class="cb-scroll"><table class="cb-elig cb-cards"><thead><tr><th>${esc(t('th_card'))}</th><th>${esc(t('th_type'))}</th><th>${esc(t('th_avail'))}</th><th>${esc(t('th_obt'))}</th><th>${esc(t('th_view'))}</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="cb-help">${esc(t('none'))}</p>`}</section>`;
  }

  // [v0.9] Documents examined in the document inspector (the weather fax). Kept apart from the card lifecycle on purpose:
  // in the room / inspected / lines examined / collected / opened in the Journal are five different facts.
  function docsTrace() {
    const docs = V.state.docs || {}, snap = Cards ? Cards.snapshot() : [];
    const ids = Object.keys(C.notes).filter(id => C.notes[id].inspect && C.notes[id].inspect.regions && (cardDay(id) === K.curDay || docs[id]));
    if (!ids.length) return '';
    const zl = (id, rid) => { const z = V.settings.lang !== 'en' && V.i18n[V.settings.lang] && V.i18n[V.settings.lang].notes && V.i18n[V.settings.lang].notes[id]; const zr = z && z.inspect && z.inspect.regions && z.inspect.regions[rid]; const r = C.notes[id].inspect.regions.find(x => x.id === rid) || {}; return (zr && zr.label) || r.label || rid; };
    const rows = ids.map(id => {
      const c = snap.find(x => x.id === id) || {}, rec = docs[id] || { opened: 0, regions: {} };
      const lines = Object.keys(rec.regions).map(rid => zl(id, rid) + (rec.regions[rid] > 1 ? ' ' + t('times', { n: rec.regions[rid] }) : '')).join(t('sep'));
      return `<tr><td>${esc(evTitle(id))}<br><span class="cb-mono">${esc(id)}</span></td><td>${esc(secsOf(c.available_ms))}</td><td>${rec.opened ? esc(t('times', { n: rec.opened })) : esc(t('not_yet'))}</td><td>${esc(lines || t('not_yet'))}</td><td>${esc(secsOf(c.obtained_ms))}</td><td>${esc(secsOf(c.first_viewed_ms))}</td></tr>`;
    }).join('');
    return `<section><h3>${esc(t('docs_h'))}</h3><p class="cb-help">${esc(t('docs_help'))}</p>
      <div class="cb-scroll"><table class="cb-elig cb-cards"><thead><tr><th>${esc(t('th_doc'))}</th><th>${esc(t('th_env'))}</th><th>${esc(t('th_insp'))}</th><th>${esc(t('th_lines'))}</th><th>${esc(t('th_col'))}</th><th>${esc(t('th_jr'))}</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
  }

  // [v0.9.1] 17:45 weather picture use (facilitators only): what was opened, inspected and compared. Not a learning score.
  function wxTrace() {
    const Dd = S.d23; if (!Dd || !X23 || !X23.wxboard) return '';
    const U = Dd.wxUse, src = wxSources();
    return `<section data-trace="wx"><h3>${esc(t('wx_h'))}</h3><p class="cb-help">${esc(t('wx_help'))}</p>
      <p class="cb-kv"><b>${esc(t('wx_sources'))}</b> ${esc([src.log, src.radio].filter(Boolean).join(' · ') || '—')} · <b>${esc(t('wx_opened'))}</b> ${U.opens} · <b>${esc(t('wx_inspected'))}</b> ${esc(U.sources.join(' · ') || '—')} · <b>${esc(t('wx_terms'))}</b> ${esc((U.terms || []).join(' · ') || '—')} · <b>${esc(t('wx_compared'))}</b> ${esc(U.compared ? t('yes') : t('no'))} · <b>${esc(t('wx_time'))}</b> ${Math.round(U.ms / 1000)} s</p></section>`;
  }
  const traceHooks = [];

  // Crew morale: numbers and event IDs for facilitators only. [v0.8]
  function moraleTrace() {
    const M = window.VoyageMorale; if (!M) return '';
    const snap = M.snapshot(), applied = V.persistent.morale_events || [];
    const lab = id => { const e = M.config.events[id] || {}; return (V.settings.lang === 'zh' && e.label_zh) || e.label || id; };
    const byId = Object.fromEntries(snap.events.map(e => [e.id, e]));
    const rows = applied.map(id => { const e = byId[id] || {}; const d = (M.config.events[id] || {}).delta || 0;
      return `<tr><td>${esc(lab(id))}<br><span class="cb-mono">${esc(id)}</span></td><td>${d > 0 ? '+' : ''}${d}${e.before != null ? ` <span>(${e.before} → ${e.after})</span>` : ''}</td><td>${esc(e.ship_time || '—')}</td></tr>`; }).join('');
    return `<section><h3>${esc(t('morale_h'))}</h3><p class="cb-help">${esc(t('morale_help'))}</p>
      <p class="cb-kv"><b>${esc(t('morale_now'))}</b> ${snap.value} · <b>${esc(t('morale_start'))}</b> ${snap.start} · <b>${esc(t('morale_range'))}</b> ${snap.min}–${snap.max}</p>
      ${rows ? `<div class="cb-scroll"><table class="cb-elig"><thead><tr><th>${esc(t('th_event'))}</th><th>${esc(t('th_change'))}</th><th>${esc(t('th_when'))}</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="cb-help">${esc(t('morale_none'))}</p>`}</section>`;
  }

  function openTrace(silent) {
    if (!X23) return;
    if (!silent) log('trace_open', {});
    const extra = moraleTrace() + replayTrace() + day22Trace() + docsTrace() + wxTrace() + traceHooks.map(f => { try { return f() || ''; } catch (_) { return ''; } }).join('') + cardsTrace();
    withDay('d23', () => {
      const s = K.D.plan.snapshot || exploreFacts();
      const A = (K.D.plan.snapshot || {}).assignments || K.D.assign;
      const concernRows = K.X.concerns.map(c => {
        const st = s.concerns[c.id] || {};
        const items = c.items.length ? c.items.map(it => {
          const v = st[itemId(it)] || {}, n = it.note ? L(['itemNotes', itemId(it)], it.note) : '';
          return `<li class="${v.seen ? 'is-seen' : ''}"><span class="cb-mark">${mark(v)}</span>${esc(itemLabel(itemId(it)))}${n ? ` <i>(${esc(n)})</i>` : ''}</li>`;
        }).join('') : `<li><span class="cb-mark">·</span>${esc(t('no_further'))}</li>`;
        const tasks = c.tasks.length ? c.tasks.map(k => t('task_crew', { task: shortTask(k), crew: nameList(A[k]) })).join(' · ') : c.id === 'knock' ? t('no_task') : '—';
        return `<tr><td>${esc(concernLabel(c))}</td><td><ul class="cb-items">${items}</ul></td><td>${esc(tasks)}</td></tr>`;
      }).join('');
      const before = Object.entries(s.items_seen_before_assigning || {}).map(([k, ids]) => `<li><b>${esc(shortTask(k))}</b> ${esc(ids.length ? ids.map(itemLabel).join(t('sep')) : t('nothing_beyond'))}</li>`).join('');
      const assignRows = K.X.tasks.map(task => `<tr><td>${esc(taskF(task.id, 'title'))}</td><td>${esc(nameList(A[task.id]))}</td><td>${esc(K.D.mid ? statusText(K.D.mid.status[task.id]) : '—')}</td><td>${esc(K.D.end ? statusText(K.D.end.status[task.id]) : '—')}</td></tr>`).join('');
      const dec = K.D.revisionDecision, ex = dec && dec.kind === 'EXTRA_WORK';
      const rev = K.D.mid ? (K.D.mid.revision.available ? (dec ? (dec.kept ? t(ex ? 'rev_extra_no' : 'rev_kept') : t(ex ? 'rev_extra_yes' : 'rev_moved') + (dec.displaced ? t('rev_replaced') : '')) : t('rev_undecided')) : t('rev_not', { reason: say('reason_' + K.D.mid.revision.reason) })) : t('rev_notyet');
      const topics = s.briefing_topics_presented || [];
      const runs = getRuns();
      const groups = {};
      runs.forEach((r, i) => { (groups[r.world.hold2] = groups[r.world.hold2] || []).push(Object.assign({ n: i + 1 }, r)); });
      const cell = (r, cid) => {
        const st = ((r.exploration || {}).concerns || {})[cid] || {};
        return K.X.concerns.find(x => x.id === cid).items.map(it => mark(st[itemId(it)])).join(' ');
      };
      const marekAt = r => { const k = Object.keys(r.assignments || {}).find(x => (r.assignments[x] || []).includes('MAREK')); return k ? shortTask(k) : t('routine_short'); };
      const cmp = Object.entries(groups).map(([h2, rs]) => `<tr class="cb-grp"><th colspan="${7 + CMP.length}">${esc(t('hold2'))} ${esc(h2)} · ${esc(rs.length > 1 ? t('runs_n', { n: rs.length }) : t('runs_1', { n: 1 }))}</th></tr>` + rs.map(r => {
        const first = (r.order || [])[0];
        return `<tr><td>#${r.n}</td><td>${esc(r.world.seed)}</td>${CMP.map(cid => `<td class="cb-marks">${r.exploration && r.exploration.concerns ? cell(r, cid) : '?'}</td>`).join('')}<td>${esc(nameList((r.assignments || {}).HOLD2))}</td><td>${esc(marekAt(r))}</td><td>${esc(first ? shortTask(first) : '—')}</td><td>${esc(r.mid && r.mid.revision.available ? (r.revision && !r.revision.kept ? t('moved') : t('kept')) : t('rev_none'))}</td><td title="${esc(r.end ? cargoText(r.end.cargo) : '')}">${esc(r.end ? r.end.cargo : '—')}</td></tr>`;
      }).join('')).join('');
      const legend = CMP.map(cid => `${t('cmp_' + cid)}: ${K.X.concerns.find(x => x.id === cid).items.map(it => itemLabel(itemId(it))).join(' · ')}`).join('. ');
      const sec = n => t('secs', { n });
      sheet('cb-trace', `<h2 id="cb-trace-title">${esc(t('trace_title'))}</h2>
        <p class="cb-help">${esc(t('trace_help'))}</p>
        ${extra}
        <section><h3>${esc(t('world_h'))}</h3><p class="cb-kv"><b>${esc(t('hold2'))}</b> ${esc(world.hold2)} <span>(${esc(world.source === 'manual' ? t('set_by_hand') : t('from_seed', { roll: world.roll, chance: K.X.slackChance }))})</span> · <b>${esc(t('seed'))}</b> ${world.seed}${world.seedFixed ? ' ' + esc(t('fixed')) : ''} · <b>${esc(t('knocking'))}</b> ${esc(t('knock_same'))}</p></section>
        <section><h3>${esc(t('concerns_h'))}</h3>
          <p class="cb-help">${esc(t('concerns_help', { a: topics.length, n: K.X.concerns.length }))}</p>
          <div class="cb-scroll"><table class="cb-elig cb-concerns"><thead><tr><th>${esc(t('th_concern'))}</th><th>${esc(t('th_further'))}</th><th>${esc(t('th_related'))}</th></tr></thead><tbody>${concernRows}</tbody></table></div>
          <p class="cb-kv"><b>${esc(t('notes_reopened'))}</b> ${esc(s.briefing_notes_reopened_at_chart ? t('yes') : t('no'))} · <b>${esc(t('atmosphere'))}</b> ${esc((s.atmosphere_seen || []).map(itemLabel).join(t('sep')) || t('none'))}</p></section>
        <section><h3>${esc(t('prio_h'))}</h3>
          <p class="cb-kv"><b>${esc(t('order'))}</b> ${esc((s.assignment_order || []).map(shortTask).join(' → ') || '—')} · <b>${esc(t('planning'))}</b> ${s.planning_ms != null ? esc(sec(Math.round(s.planning_ms / 1000))) : '—'} · <b>${esc(t('changes_n'))}</b> ${s.assignment_changes != null ? s.assignment_changes : K.D.plan.changes} · <b>${esc(t('refused'))}</b> ${s.invalid_drops != null ? s.invalid_drops : K.D.plan.invalid}</p>
          <p class="cb-kv"><b>${esc(t('visits'))}</b> ${s.chart_visits || 0} · <b>${esc(t('chart_time'))}</b> ${esc(sec(Math.round((s.chart_time_ms || 0) / 1000)))} · <b>${esc(t('after_first'))}</b> ${esc((s.items_looked_into_after_first_chart_visit || []).map(itemLabel).join(t('sep')) || t('none'))}</p>
          ${before ? `<p class="cb-kv"><b>${esc(t('before_h'))}</b></p><ul class="cb-plain cb-before">${before}</ul>` : ''}
          <p class="cb-kv"><b>${esc(t('unassigned_l'))}</b> ${esc((s.unassigned_tasks || K.X.tasks.filter(x => !K.D.assign[x.id].length).map(x => x.id)).map(shortTask).join(t('sep')) || t('none'))} · <b>${esc(t('routine_l'))}</b> ${esc(nameList(s.idle_crew || K.X.crew.filter(c => c.assignable && !taskOf(c.id)).map(c => c.id)))}</p></section>
        <section><h3>${esc(t('results_h'))}</h3><div class="cb-scroll"><table class="cb-elig"><thead><tr><th>${esc(t('task'))}</th><th>${esc(t('th_0900'))}</th><th>14:00</th><th>17:30</th></tr></thead><tbody>${assignRows}</tbody></table></div>
          <p class="cb-kv"><b>${esc(t('revision'))}</b> ${esc(rev)}</p>${K.D.end ? `<p class="cb-kv"><b>${esc(t('hold2_result'))}</b> ${esc(cargoText(K.D.end.cargo))}</p>` : ''}<p class="cb-kv"><b>${esc(t('route_l'))}</b> ${esc(K.D.route ? routeOpt(K.D.route.id, 'title') : t('route_none'))}</p></section>
        <section><h3>${esc(t('compare_h'))} <span class="cb-count">${runs.length}</span></h3>
          <p class="cb-help">${esc(t('compare_help', { legend }))}</p>
          ${runs.length ? `<div class="cb-scroll"><table class="cb-elig cb-cmp"><thead><tr><th>${esc(t('th_run'))}</th><th>${esc(t('seed'))}</th>${CMP.map(cid => `<th>${esc(t('cmp_' + cid))}</th>`).join('')}<th>${esc(t('th_h2crew'))}</th><th>${esc(t('th_marek'))}</th><th>${esc(t('th_first'))}</th><th>${esc(t('revision'))}</th><th>${esc(t('th_h2end'))}</th></tr></thead><tbody>${cmp}</tbody></table></div>` : `<p class="cb-help">${esc(t('no_runs'))}</p>`}
          <div class="cb-row-btns"><button type="button" class="cb-btn ghost" data-copy>${esc(t('copy'))}</button><button type="button" class="cb-btn ghost" data-clear>${esc(t('clear'))}</button></div>
          <textarea class="cb-out" id="cb-out" rows="6" readonly hidden></textarea></section>
        <section><h3>${esc(t('next_h'))}</h3>
          <div class="cb-form">
            <label for="tw-mode">${esc(t('world_l'))}</label>
            <select id="tw-mode"><option value="new"${cfg.mode !== 'fixed' ? ' selected' : ''}>${esc(t('new_seed'))}</option><option value="fixed"${cfg.mode === 'fixed' ? ' selected' : ''}>${esc(t('fixed_seed'))}</option></select>
            <label for="tw-seed">${esc(t('seed'))}</label><input id="tw-seed" inputmode="numeric" pattern="[0-9]*" maxlength="9" value="${esc(cfg.seed || world.seed)}">
            <label for="tw-hold2">${esc(t('hold2_state'))}</label>
            <select id="tw-hold2"><option value="seed"${!manual ? ' selected' : ''}>${esc(t('seed_opt'))}</option><option value="LATENT_SLACK"${cfg.hold2 === 'LATENT_SLACK' ? ' selected' : ''}>LATENT_SLACK</option><option value="NOMINAL_TENSION"${cfg.hold2 === 'NOMINAL_TENSION' ? ' selected' : ''}>NOMINAL_TENSION</option></select>
          </div>
          <div class="cb-row-btns"><button type="button" class="cb-btn ghost" data-replay>${esc(t('replay'))}</button><button type="button" class="cb-btn primary" data-apply>${esc(t('apply'))}</button></div></section>
        <div class="cb-sheet-foot"><button type="button" class="cb-btn ghost" data-close>${esc(t('close'))}</button></div>`, e => {
        if (e.target.closest('[data-close]')) return closeSheet('cb-trace');
        if (e.target.closest('[data-clear]')) { clearRuns(); log('runs_cleared', {}); return openTrace(true); }
        if (e.target.closest('[data-copy]')) {
          const text = JSON.stringify({ runs: getRuns(), current: { world, persistent: V.persistent, days: Object.fromEntries(Object.keys(S).map(k => [k, { assign: S[k].assign, evidence: S[k].evidence, hidden: S[k].hidden, knowledge: S[k].knowledge, revision: S[k].revisionDecision }])), cards: Cards ? Cards.snapshot() : null, log: V.log.export() } }, null, 2);
          const out = el('cb-out'), b = e.target.closest('[data-copy]');
          const fallback = () => { out.hidden = false; out.value = text; out.focus(); out.select(); };
          try { navigator.clipboard.writeText(text).then(() => { b.textContent = t('copied'); }, fallback); } catch (_) { fallback(); }
          return;
        }
        if (e.target.closest('[data-replay]')) { save(CFG_KEY, { mode: 'fixed', seed: String(world.seed), hold2: manual ? hold2 : 'seed' }); log('world_replay', world); return location.reload(); }
        if (e.target.closest('[data-apply]')) {
          const mode = el('tw-mode').value, sd = el('tw-seed').value.replace(/\D/g, '').slice(0, 9), h = el('tw-hold2').value;
          save(CFG_KEY, { mode, seed: sd, hold2: h }); log('world_config', { mode, seed: sd, hold2: h });
          return location.reload();
        }
      }, () => openTrace(true), silent);
    });
  }

  return { openTrace, traceHooks };
};
