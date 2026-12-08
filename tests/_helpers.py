"""Shared helpers for the Northlight browser tests (loaded with exec by each suite, so HERE is the suite's folder).

st(pg)      what is on screen right now (scene, busy, dialogue, choice, board mode, open sheets, hotspot count)
until(pg,f) keep the game moving (advance dialogue, pick the first reply, close sheets) until f(state) is true
scenario()  play one Day 23 plan from the briefing to the 17:30 report and return everything that was settled
"""
import json, os, pathlib
OUT = pathlib.Path(os.environ.get('NORTHLIGHT_OUT') or '.')   # where suites write screenshots and exports
URL = os.environ.get('NORTHLIGHT_URL') or 'http://127.0.0.1:8765/index.html'
R = []
def ck(n, c, x=''): R.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n + ((' :: ' + str(x)[:500]) if (x != '' and not c) else ''))
ST = """() => { const sh = n => !!(n && !n.hidden && n.getClientRects().length); const b = document.getElementById('cb'); return { scene: Voyage.state.scene, busy: Voyage.state.busy,
  dlg: sh(document.getElementById('dialogue')), choice: sh(document.getElementById('dlg-choices')), board: sh(b) ? b.dataset.mode : null, sheet: [...document.querySelectorAll('.cb-sheet')].filter(sh).map(s => s.id),
  hs: document.querySelectorAll('.hs[data-id]').length }; }"""
def st(pg): return pg.evaluate(ST)
def until(pg, f, n=600):
    for _ in range(n):
        s = st(pg)
        if f(s): return s
        if s['sheet'] and 'cb-confirm' not in s['sheet']:
            b = pg.query_selector(f"#{s['sheet'][0]} .cb-btn.primary, #{s['sheet'][0]} [data-wxgo], #{s['sheet'][0]} [data-close]"); b and b.click(); pg.wait_for_timeout(200)
        elif s['dlg'] and not s['choice']: pg.evaluate("document.activeElement && document.activeElement.blur()"); pg.keyboard.press('Space')
        elif s['choice']: pg.click('.choice'); pg.wait_for_timeout(120)
        pg.wait_for_timeout(60)
    raise RuntimeError('timeout ' + json.dumps(st(pg)))
TXT = "document.getElementById('cb').innerText.replace(/\\s+/g, ' ').trim()"
PLANS = { 'A': [('SAM','HOLD2'),('MAREK','SEA_CHEST'),('CLAIRE','MF_RADIO'),('CAPTAIN','WX_LOG')],
          'B': [('SAM','HOLD2'),('CAPTAIN','HOLD2'),('MAREK','SEA_CHEST'),('CLAIRE','MF_RADIO')],
          'C': [('SAM','HOLD2'),('CLAIRE','MF_RADIO'),('CAPTAIN','WX_LOG')],
          'D': [('SAM','HOLD2'),('CAPTAIN','HOLD2'),('CLAIRE','MF_RADIO')],
          'TEAM': [('SAM','HOLD2'),('MAREK','HOLD2'),('CLAIRE','MF_RADIO'),('CAPTAIN','WX_LOG')] }
def scenario(br, plan, accept, world='LATENT_SLACK', lang='en'):
    cx = br.new_context(viewport={'width': 1440, 'height': 900}); pg = cx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.add_init_script("try { localStorage.setItem('voyage.d23.world', JSON.stringify({ mode: 'fixed', seed: '12345', hold2: '%s' })); } catch (e) {}" % world)
    pg.goto(URL + '?start=d23_brief#' + lang); pg.wait_for_timeout(400); pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); pg.click('#start button')
    until(pg, lambda s: s['scene'] == 'd23_bridge' and not s['busy'] and s['hs'] and not s['dlg'])
    pg.click('.hs[data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500)
    for c, tk in PLANS[plan]:
        pg.click(f'.cb-crew[data-crew="{c}"]'); pg.wait_for_timeout(60); pg.click(f'.cb-slot[data-task="{tk}"].can-drop:not(.is-filled) >> nth=0'); pg.wait_for_timeout(60)
    out = { 'world': pg.evaluate("JSON.parse(localStorage.getItem('voyage.d23.world')).hold2") }
    pg.click('[data-act="run"]'); pg.wait_for_timeout(200)
    if st(pg)['sheet']: out['confirm_run'] = pg.evaluate("document.getElementById('cb-confirm').innerText.replace(/\\s+/g,' ').trim()"); pg.click('#cb-confirm [data-go]'); pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'report_mid'); pg.wait_for_timeout(500); out['report_mid'] = pg.evaluate(TXT)
    pg.click('[data-act="continue"]'); pg.wait_for_timeout(300)
    s = until(pg, lambda s: s['board'] in ('revise', 'report_end') or (s['scene'] in ('d23_1730', 'd23_1800') and not s['busy'] and not s['dlg']))
    out['offered'] = s['board'] == 'revise'
    if out['offered']:
        pg.wait_for_timeout(500); out['revise_open'] = pg.evaluate(TXT)
        if accept:
            pg.click('.cb-crew[data-crew="MAREK"]'); pg.wait_for_timeout(120); pg.click('.cb-slot[data-task="HOLD2"].can-drop >> nth=0'); pg.wait_for_timeout(200)
            out['revise_moved'] = pg.evaluate(TXT); out['quota_notice'] = pg.evaluate("(document.querySelector('#cb [data-quota]') || {dataset:{}}).dataset.quota || null")
            pg.click('[data-act="confirm"]')
        else: pg.click('[data-act="keep"]')
        pg.wait_for_timeout(300)
    s = until(pg, lambda s: s['board'] == 'report_end'); pg.wait_for_timeout(500); out['report_end'] = pg.evaluate(TXT)
    out['crew'] = pg.evaluate("[...document.querySelectorAll('#cb .cb-crew')].map(c => c.innerText.replace(/\\s+/g, ' ').trim())")
    out['flags'] = pg.evaluate("Object.fromEntries(Object.entries(Voyage.state.flags).filter(([k, v]) => v).sort())")
    out['persistent'] = pg.evaluate("Voyage.persistent")
    out['cards'] = pg.evaluate("VoyageCards.snapshot().map(c => c.id)")
    out['morale'] = pg.evaluate("(() => { const m = VoyageMorale; return { value: m.value, events: (m.events || []).map(e => e.id || e.event || e) }; })()")
    # [Save/Load stage 4 · U2] txn, spans_resume and hidden_ms are research metadata added to the event (like t, seq and
    # decide_ms, which were always left out here): they are not part of the decision the baseline records. The same three
    # names are left out in save_load_settlement.py and day23_report_ux.py. The baseline file is unchanged.
    rd = pg.evaluate("Voyage.log.events.filter(e => e.type === 'revision_decision').map(e => { const o = Object.assign({}, e); delete o.txn; delete o.spans_resume; delete o.hidden_ms; delete o.decide_ms; delete o.t; delete o.ms; delete o.at; delete o.n; delete o.seq; delete o.phase; delete o.ship_time; return o; })")
    out['decision'] = rd; out['errs'] = errs
    out['_ctx'] = pg.evaluate("Voyage.log.events.filter(e => e.type === 'decision_context_snapshot')")
    out['journal'] = None
    pg.click('#cb [data-act="continue"]') if False else None
    cx.close(); return out

# [V3.3 bridge, 11-30] After a Hold 2 inspection by Sam, Day 23 also files his chalk reference for crate H2-01
# (EV_D23_H2_CRATE_REFERENCE): one more record, no change to any outcome. tests/baseline/day23_settlement.json records
# the settlement and is unchanged. Suites that compare with it first take the new record's own traces out of the
# FRESH result: its id among the cards, its seen_ flag, its link wherever a page lists records, and the one it adds to
# the Journal count on pages drawn after it was filed. Everything else is compared as before, so any other difference
# still fails. That the record is there exactly when it should be is checked in tests/day23_bridge.py.
import re as _re
BRIDGE_REF = 'EV_D23_H2_CRATE_REFERENCE'
_REF_LINK = _re.compile(r' (?:Hold 2 crate position mark(?: Evidence card · Hold 2 · Day 23 · Sam)?(?: NEW)?|2 号货舱箱位标记(?: 证据卡 · 2 号货舱 · 第 23 天 · Sam)?(?: 新)?)')
_REF_COUNT = _re.compile(r'^(Today’s Work Records & Log|今天的工作 记录与日志) (\d+) ')
# [Shared photography, 11-30] The six-film setting was retired: `persistent.sam_film_remaining: 6` no longer exists
# in the game. The protected baseline was recorded with it and stays byte-identical on disk; for the comparison the
# RECORDED side is read without that one retired field (only when it is exactly the recorded 6). The live side is not
# touched: a build that still produced the field would differ and fail. Every other field is compared as before.
# [12-01, design amendment: reassignment without a shared quota] Two more things on the RECORDED side are obsolete and
# are read without, by the same method; the file stays byte-identical:
#   - the sentence of the 14:10 page that announced the allowance ("This is your only reassignment for Days 23–24." and
#     its Chinese), inside the recorded screen texts `revise_open` / `revise_moved`;
#   - `quota_notice`, which named that sentence's variant (quota_a / quota_b / quota_d): read as "no notice".
# Nothing else of those texts is touched, and every PROTECTED outcome is compared as before: reports, crew statuses,
# flags (reassignment_used among them: it is now a record of an interruption, not a counter), cards, morale,
# persistent, the decision with its crew changes. A build that still showed the sentence would differ and fail.
_QUOTA_LINES = (' This is your only reassignment for Days 23–24.', ' 这是第 23–24 天唯一的一次改派机会。')
def recorded(entry):
    if not isinstance(entry, dict): return entry
    o = dict(entry); p = o.get('persistent')
    if isinstance(p, dict) and p.get('sam_film_remaining') == 6: o['persistent'] = {k: v for k, v in p.items() if k != 'sam_film_remaining'}
    for f in ('revise_open', 'revise_moved'):
        if isinstance(o.get(f), str):
            for q in _QUOTA_LINES: o[f] = o[f].replace(q, '')
    if o.get('quota_notice') in ('quota_a', 'quota_b', 'quota_d'): o['quota_notice'] = None
    return o
def without_bridge(n):
    if BRIDGE_REF not in (n.get('cards') or []): return n
    o = dict(n); o['cards'] = [c for c in n['cards'] if c != BRIDGE_REF]; o['flags'] = {f: v for f, v in n['flags'].items() if f != 'seen_' + BRIDGE_REF}
    for f in ('revise_open', 'revise_moved', 'report_end'):
        if isinstance(o.get(f), str) and _REF_LINK.search(o[f]):
            o[f] = _REF_COUNT.sub(lambda m: m.group(1) + (' %d ' % (int(m.group(2)) - 1) if int(m.group(2)) > 1 else ' '), _REF_LINK.sub('', o[f]))
    return o
