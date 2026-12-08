"""Save/Load stage 2, A15: the nine Day 23 settlement plans, each interrupted by a real reload.

Every plan is played to just after the 14:10 decision (the marker d23_1410_decided, or the same point when no decision
is offered). The record the game's own serializer wrote there is put in the test fixture key, the page is closed, a new
page resumes from it and is played on to the 17:30 report. What was settled is compared, field by field, with the SAME
recorded baseline the uninterrupted suite uses (tests/baseline/day23_settlement.json). This suite never writes it.

The fields seen before the reload (the confirmation, the 14:00 report, the offer, the decision event) come from the first
page; the ones settled after it (17:30 report, crew statuses, flags, persistent, cards, morale) from the resumed page."""
import json, pathlib
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
exec(open(HERE / '_helpers.py').read())
KEY = 'northlight.test.fixture'
SINK = """window.__saves = {}; const arm = () => { if (!window.Voyage || !Voyage.onCheckpoint) return setTimeout(arm, 5);
    Voyage.onCheckpoint(c => { const r = Voyage.saveState(); if (r.ok) window.__saves[c.checkpoint] = Object.assign({ format: 'northlight.save', save_version: 1, origin: 'test-fixture' }, r.state); else window.__saves['!' + c.checkpoint] = r; }); };
  document.addEventListener('DOMContentLoaded', arm);"""
def resumed_scenario(br, plan, accept, world='LATENT_SLACK', lang='en'):
    cx = br.new_context(viewport={'width': 1440, 'height': 900}); errs = []
    cx.add_init_script("try { localStorage.setItem('voyage.d23.world', JSON.stringify({ mode: 'fixed', seed: '12345', hold2: '%s' })); } catch (e) {}" % world)
    pg = cx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.add_init_script(SINK)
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
    s = until(pg, lambda s: s['board'] == 'revise' or pg.evaluate("!!window.__saves.d23_1410_decided"))
    out['offered'] = s['board'] == 'revise'
    if out['offered']:
        pg.wait_for_timeout(500); out['revise_open'] = pg.evaluate(TXT)
        if accept:
            pg.click('.cb-crew[data-crew="MAREK"]'); pg.wait_for_timeout(120); pg.click('.cb-slot[data-task="HOLD2"].can-drop >> nth=0'); pg.wait_for_timeout(200)
            out['revise_moved'] = pg.evaluate(TXT); out['quota_notice'] = pg.evaluate("(document.querySelector('#cb [data-quota]') || {dataset:{}}).dataset.quota || null")
            pg.click('[data-act="confirm"]')
        else: pg.click('[data-act="keep"]')
    pg.wait_for_function("!!window.__saves.d23_1410_decided", timeout=30000)
    rec = pg.evaluate("window.__saves.d23_1410_decided")
    out['decision'] = pg.evaluate("Voyage.log.events.filter(e => e.type === 'revision_decision').map(e => { const o = Object.assign({}, e); delete o.txn; delete o.spans_resume; delete o.hidden_ms; delete o.decide_ms; delete o.t; delete o.ms; delete o.at; delete o.n; delete o.seq; delete o.phase; delete o.ship_time; return o; })")
    meta = { 'ended_before': pg.evaluate("VoyageDays.S.d23.end !== null"), 'session1': pg.evaluate("Voyage.log.session") }
    pg.evaluate("([k, v]) => localStorage.setItem(k, v)", [KEY, json.dumps(rec)])
    pg.close()                                                                     # ── the page is closed here ──
    pg = cx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto(URL + '?fixture=1#' + lang); pg.wait_for_timeout(400)
    meta['boot'] = pg.evaluate("VoyageBoot.mode"); meta['end_in_record'] = rec['days']['d23']['end'] is not None
    pg.evaluate("() => { window.__r = 'pending'; Voyage.resumeFromBoot().then(r => { window.__r = r; }); }"); pg.wait_for_timeout(600)
    s = until(pg, lambda s: s['board'] == 'report_end'); pg.wait_for_timeout(500); out['report_end'] = pg.evaluate(TXT)
    out['crew'] = pg.evaluate("[...document.querySelectorAll('#cb .cb-crew')].map(c => c.innerText.replace(/\\s+/g, ' ').trim())")
    out['flags'] = pg.evaluate("Object.fromEntries(Object.entries(Voyage.state.flags).filter(([k, v]) => v).sort())")
    out['persistent'] = pg.evaluate("Voyage.persistent")
    out['cards'] = pg.evaluate("VoyageCards.snapshot().map(c => c.id)")
    out['morale'] = pg.evaluate("(() => { const m = VoyageMorale; return { value: m.value, events: (m.events || []).map(e => e.id || e.event || e) }; })()")
    out['journal'] = None
    meta.update(pg.evaluate("({ session2: Voyage.log.session, ev: Voyage.log.events.map(e => e.type), ledger: VoyageDays.ledger().map(e => e.id), resumed: Voyage.log.events[0].resumed === true })"))
    out['errs'] = errs; out['_meta'] = meta
    cx.close(); return out

with sync_playwright() as p:
    br = p.chromium.launch()
    cases = [('A', True), ('A', False), ('B', True), ('B', False), ('C', True), ('C', False), ('D', True), ('D', False), ('TEAM', False)]
    BASE = HERE / 'baseline' / 'day23_settlement.json'; raw = BASE.read_bytes(); base = json.loads(raw)
    KEEP = lambda o: {f: v for f, v in o.items() if f not in ('errs', '_ctx', '_meta')}
    NJ = lambda v: json.dumps(v, sort_keys=True, ensure_ascii=False)
    def same(k, n):
        n = without_bridge(n)   # [V3.3 bridge] the new chalk-reference record is not part of the recorded settlement (_helpers.py)
        want = recorded(base.get(k)) if base.get(k) is not None else None   # [11-30] without the retired six-film field (_helpers.py recorded)
        if want is None: return ck(f'{k} has a recorded baseline to compare with', False, 'missing')
        diff = [f for f in set(KEEP(n)) | set(want) if NJ(n.get(f)) != NJ(want.get(f))]
        ck(f'{k} closed and resumed after the 14:10 decision: identical to the recorded baseline (reports, crew statuses, flags, cards, morale, persistent, quota, decision)', not diff, [(f, n.get(f), want.get(f)) for f in diff][:2])
    runs = [(pl + ('+' if acc else '-'), pl, acc, 'LATENT_SLACK', 'en') for pl, acc in cases] + [('A/nominal', 'A', False, 'NOMINAL_TENSION', 'en'), ('A+ [zh]', 'A', True, 'LATENT_SLACK', 'zh')]
    for k, pl, acc, world, lang in runs:
        try: n = resumed_scenario(br, pl, acc, world=world, lang=lang)
        except Exception as e: ck(f'{k} ran', False, e); continue
        same(k, n); m = n['_meta']
        ck(f'{k} it really was interrupted: the record held no final settlement, a new page resumed from it in a new play session, the 17:30 settlement ran once there and no decision was taken again; no page error',
           m['boot'] == 'resume' and not m['end_in_record'] and m['resumed'] and m['session2'] != m['session1'] and m['ev'].count('outcome') == 1 and not (set(m['ev']) & {'run_turn', 'resolution', 'revision_decision', 'revision_shown', 'scene_enter_d23_1400'}) and m['ledger'][-1] == 'd23:settle:end' and not n['errs'], (m, n['errs']))
    ck('the baseline file was not written by this suite (byte-identical before and after)', BASE.read_bytes() == raw)
    br.close()
print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
