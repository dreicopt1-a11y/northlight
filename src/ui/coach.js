/* coach */
/* [11-17c] Contextual hints: one short hint per feature, shown at the moment the feature first becomes useful.
   - Each hint hangs under its own top-bar button (Look Around, Journal, Map). Nothing to acknowledge, nothing dimmed.
   - One at a time. Never while lines are spoken, a card is being revealed, a panel is open, or a scene spotlight/overview
     is asking for the player's attention.
   - look     Day 22 back in the wheelhouse, once the conversation is over (content: { hint: 'look' }).
              Goes when the player presses Look Around, uses anything in the room, or leaves.
              Once more on the first visit to the Day 23 foredeck if Look Around was never used ({ hint: 'look_again' }),
              and once if the player clicks empty space three times in a row. Then never again.
   - records  the first evidence card filed in the Journal. Goes when the Journal is opened, something else is used, or the
              player leaves.
   - map      after the Day 23 briefing, once the overview has been dismissed ({ hint: 'map' }). Goes when the Map is
              opened or the player leaves the wheelhouse.
   - The opening help ribbon is gone. { coach: { seq: 'hud', then } } still runs its `then` actions.
   - State: Voyage.state.onboarding 'hint:<id>' = 'pending' | 'done', 'hint:look:n' (times shown), 'hint:look:used',
            'hint:<id>:up' = the scene a hint is showing in (only while it is up).
   - [Save/Load stage 2] A hint that was up when the game state was recorded comes back up after a resume in the same
     scene. That is the same presentation, not a new one: it is not counted again ('hint:look:n') and no hint_shown is
     logged. In a voyage that is not resumed this path is never taken.
   - Telemetry: hint_requested, hint_shown { id }, hint_done { id, how }, coach_reset. */
(function () {
  'use strict';
  const V = window.Voyage; if (!V) return;
  const $ = id => document.getElementById(id);
  const shown = n => !!(n && !n.hidden && n.getClientRects().length);
  const ob = () => V.state.onboarding;
  const zh = () => V.settings.lang !== 'en';
  const T = {
    en: { look: 'Look Around shows what you can examine here.', records: 'Saved. Find it again in Journal → Records & Log.', map: 'The two routes are on the Map.', tips: 'Show tutorial tips again', tips_done: 'Tips will show again' },
    zh: { look: '「查看周围」会标出这里能查看的东西。', records: '已保存。之后可在「船长手记 → 记录与日志」里再看。', map: '两条航线可以在「航海图」里对比。', tips: '重新显示教程提示', tips_done: '提示会重新出现' }
  };
  const tx = k => (zh() && T.zh[k]) || T.en[k] || '';
  const ANCHOR = { look: 'btn-look', records: 'btn-journal', map: 'btn-map' }, ORDER = ['look', 'records', 'map'];

  const tip = document.createElement('div'); tip.id = 'hud-hint'; tip.hidden = true; tip.setAttribute('role', 'note');
  tip.innerHTML = '<span class="hh-t"></span>';
  document.body.appendChild(tip);
  const elT = tip.querySelector('.hh-t');
  let cur = null, home = null, misses = 0;

  const blocked = () => ['cb', 'cb-journal', 'navmap', 'panel', 'docinsp', 'cb-galley', 'start', 'hud-voyage', 'title', 'note', 'inspect', 'card-zoom'].some(id => shown($(id))) || [...document.querySelectorAll('.cb-sheet')].some(shown);
  const quiet = () => V.state.busy || !!V.ambient.run || !!document.querySelector('.stamp') || shown($('dlg'));
  // a dimming spotlight or an overview owns the screen; a softly lit target does not
  const sceneBusy = () => { const g = V.state.guide; return !!(g && g.scene === V.state.scene && (g.tour || !g.soft)); };
  function hide() { tip.hidden = true; const a = cur && $(ANCHOR[cur]); if (a) a.classList.remove('has-hint'); }
  function end(how) { if (!cur) return; const id = cur; ob()['hint:' + id] = 'done'; delete ob()['hint:' + id + ':up']; hide(); cur = null; home = null; V.log.log('hint_done', { id, how }); }
  function request(id) {
    if (!ANCHOR[id] || ob()['hint:' + id] === 'pending' || cur === id) return;
    if (id !== 'look' && ob()['hint:' + id] === 'done') return;
    if (id === 'look' && (ob()['hint:look:used'] || (ob()['hint:look:n'] || 0) >= 3)) return;
    ob()['hint:' + id] = 'pending'; V.log.log('hint_requested', { id });
  }
  function place() {
    const a = $(ANCHOR[cur]); if (!a || !shown(a)) return false;
    const r = a.getBoundingClientRect(); tip.hidden = false;
    const w = tip.offsetWidth, x = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2));
    tip.style.left = Math.round(x) + 'px'; tip.style.top = Math.round(r.bottom + 12) + 'px';
    tip.style.setProperty('--ax', Math.round(r.left + r.width / 2 - x) + 'px');
    a.classList.add('has-hint'); return true;
  }
  function tick() {
    if (!V.state.started || V.state.ended) { hide(); return; }
    if (cur) {
      if (V.state.scene !== home) return end('moved_on');
      if (blocked() || quiet() || sceneBusy()) return hide();
      elT.textContent = tx(cur); if (!place()) hide();
      return;
    }
    // A pending hint the recorded state says is already up (this module's own `cur` was lost with the page): take it
    // up again where it was, or let it end as it would have when the player has since moved on. Not a new presentation.
    const was = ORDER.find(k => ob()['hint:' + k] === 'pending' && ob()['hint:' + k + ':up']);
    if (was) { cur = was; home = ob()['hint:' + was + ':up']; return tick(); }
    if (blocked() || quiet() || sceneBusy() || !document.querySelector('#scene-motion button[data-id]:not([hidden])')) return;
    const id = ORDER.find(k => ob()['hint:' + k] === 'pending'); if (!id) return;
    cur = id; home = V.state.scene; elT.textContent = tx(id);
    if (!place()) { cur = null; home = null; return; }
    if (id === 'look') ob()['hint:look:n'] = (ob()['hint:look:n'] || 0) + 1;
    ob()['hint:' + id + ':up'] = home;
    V.log.log('hint_shown', { id, scene: home });
  }
  V.onEvent(e => {
    if (e.type === 'look_around') { ob()['hint:look:used'] = true; misses = 0; if (ob()['hint:look'] === 'pending' && cur !== 'look') ob()['hint:look'] = 'done'; }
    if (e.type === 'empty_click') { if (++misses >= 3) { misses = 0; request('look'); } }
    if (e.type === 'hotspot_click') misses = 0;
    if (e.type === 'card_obtained' && e.card_type === 'EVIDENCE') request('records');
    if (e.type === 'journal_open' && ob()['hint:records'] === 'pending' && cur !== 'records') ob()['hint:records'] = 'done';
    if (e.type === 'map_open' && ob()['hint:map'] === 'pending' && cur !== 'map') ob()['hint:map'] = 'done';
    if (!cur) return;
    if (cur === 'look' && /^(look_around|hotspot_click)$/.test(e.type)) end(e.type === 'look_around' ? 'used' : 'explored');
    else if (cur === 'records' && /^(journal_open|hotspot_click)$/.test(e.type)) end(e.type === 'journal_open' ? 'used' : 'moved_on');
    else if (cur === 'map' && e.type === 'map_open') end('used');
    else if (/^(journal_open|map_open|look_around)$/.test(e.type)) end('moved_on');   // the player went to use another top-bar tool
  });
  setInterval(tick, 200);
  ['click', 'keyup', 'resize'].forEach(ty => window.addEventListener(ty, () => setTimeout(tick, 0), true));
  new MutationObserver(tick).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  V.registerAction('hint', id => { if (id === 'look_again') { if (!ob()['hint:look:used']) request('look'); } else request(id); });
  // kept for the content that still asks for the old opening ribbon: nothing is shown, the scene simply carries on
  V.registerAction('coach', o => { o = o || {}; if (o.then) return V.run(o.then, {}); });
  window.VoyageCoach = {
    label: k => tx(k), request,
    reset() { Object.keys(ob()).filter(k => /^(coach|hint):/.test(k)).forEach(k => delete ob()[k]); hide(); cur = null; home = null; request('look'); V.log.log('coach_reset', {}); },
    get active() { return tip.hidden || !cur ? null : { id: cur, visible: true }; }
  };
})();
