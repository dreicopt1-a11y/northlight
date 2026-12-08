"""Targeted probe for save_load_storage V9-D, third case ("ANOTHER writer replaces the head meanwhile").
Runs the exact fault sequence N times and records, per attempt: every storage read/write between arming the fault and
the end of New Game, the save status before arming, n1/rq/n2/n3, and the storage afterwards.
SETTLE is the wait after resume (the suite uses 900 ms). Usage: _exec.py v9d_probe.py   (env N, SETTLE, TAG)"""
import json, os, pathlib, sys, time
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(os.environ['NORTHLIGHT_TESTS'])
__file__ = str(HERE / 'v9d_probe.py')   # the suites' helpers find each other through __file__
_s = (HERE / 'save_load_storage.py').read_text(encoding='utf-8'); _s = _s.replace('HERE = pathlib.Path(__file__).parent', 'HERE = pathlib.Path(os.environ["NORTHLIGHT_TESTS"])'); exec(_s[:_s.index('\nwith sync_playwright() as p:')])
N = int(os.environ.get('N', '20')); SETTLE = int(os.environ.get('SETTLE', '900')); TAG = os.environ.get('TAG', 'run')
elsewhere = json.dumps({'voyage_id': 'nv-4444444444444444', 'current': None, 'generation': 0, 'checksum': None, 'save_version': 1, 'saved_at': '2026-01-01T00:00:00.000Z', 'writer': 'w-elsewhere'})
rows = []
with sync_playwright() as p:
    br = p.chromium.launch()
    cx = context3(br); put(cx, {}); pg = page(cx); wheelhouse(pg); saved_gen(pg, 1); logbook(pg); saved_gen(pg, 2); S2 = dict(prod(pg)); cx.close()
    pw = lambda pg: len([k for k in pg.evaluate("window.__io.w") if k in PROD])
    for i in range(N):
        cx = context3(br); put(cx, S2); pg = page(cx); t0 = time.time(); r = resume3(pg, SETTLE)
        pre = pg.evaluate("({ st: VoyageSave.status(), r: window.__io.r.length, w: window.__io.w.length })")
        pg.evaluate("() => { window.__mark = [window.__io.r.length, window.__io.w.length]; if (%s) window.__fault.get['northlight.save.head'] = { n: 1, skip: 1 }; }" % ('false' if os.environ.get('MODE') == 'same' else 'true'))
        gap = pg.evaluate("({ r: window.__io.r.slice(window.__mark[0]), w: window.__io.w.slice(window.__mark[1]), fault: JSON.parse(JSON.stringify(window.__fault.get)), st: VoyageSave.status() })")
        if os.environ.get('MODE') == 'same':   # the corrected arming: fault and New Game in one page task (the fault armed above is replaced)
            n1 = pg.evaluate("() => { window.__mark = [window.__io.r.length, window.__io.w.length]; window.__fault.get['northlight.save.head'] = { n: 1, skip: 1 }; return VoyageSave.newGame({ confirm: true, reload: false }); }")
        else: n1 = pg.evaluate("VoyageSave.newGame({ confirm: true, reload: false })")
        after_ng = pg.evaluate("({ r: window.__io.r.slice(window.__mark[0]), w: window.__io.w.slice(window.__mark[1]), fault: JSON.parse(JSON.stringify(window.__fault.get)) })"); head_ng = prod(pg)[HEAD]
        pg.evaluate("([hk, hv]) => { localStorage.setItem(hk, hv); Voyage.state.flags.meanwhile = true; }", [HEAD, elsewhere]); w0 = pw(pg)
        rq = pg.evaluate("VoyageSave.request('manual')"); n2 = pg.evaluate("VoyageSave.newGame({ confirm: true, reload: false })"); n3 = pg.evaluate("VoyageSave.newGame({ confirm: true, reload: false })")
        k = prod(pg)
        terms = {'n1_uncertain': n1.get('reason') == 'NEW_GAME_UNCERTAIN', 'rq_refused': rq['ok'] is False, 'n2_refused': n2['ok'] is False, 'n3_refused': n3['ok'] is False, 'no_write': pw(pg) == w0, 'other_head_stands': k[HEAD] == elsewhere, 'slotA_same': k[A] == S2[A], 'slotB_same': k[B_] == S2[B_]}
        row = {'i': i, 'ok': all(terms.values()), 'terms': terms, 'resume': r, 'pre': pre, 'gap': gap, 'n1': n1, 'head_after_ng_is_own_new': head_ng != S2[HEAD], 'after_ng_reads': after_ng['r'], 'after_ng_writes': after_ng['w'], 'rq': rq, 'n2': n2, 'n3': n3, 'pubs': pg.evaluate("window.__pub.map(e => [e.type, e.generation || null, e.reason || null])"), 'errs': pg.errs}
        rows.append(row); cx.close()
        print(('PASS ' if row['ok'] else 'FAIL ') + f"{TAG} #{i} settle={SETTLE} gap_reads={gap['r']} n1={n1.get('reason')}/{n1.get('detail')} rq={rq.get('reason')} n2={n2.get('reason')} bad={[t for t, v in terms.items() if not v]}", flush=True)
    br.close()
pathlib.Path(f'/tmp/v9d_{TAG}.json').write_text(json.dumps(rows, indent=1))
print(f"{TAG}: {sum(r['ok'] for r in rows)} of {len(rows)} ok")
