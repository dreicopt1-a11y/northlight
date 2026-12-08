"""Phase 4.2 · the dynamic loop of Days 24–25 (V3.3 contract §2–5): the 10:30 event and Sam's report as two things, the
information-gated noon decision, the reassignment and its handover, time-ordered settlement, the 11:30 radio window,
commitments, Day 25's delayed observation and mandatory assignment, idempotence, and real saves at the new decisions.

PART I · THE RULES, on one real state. A Day 23 game is played on the real board (plan C kept: Sam inspects Hold 2 and
  hand-tightens, files his chalk reference; the sea-chest is never started; the reassignment is unused), Outer Pelagic is
  committed and Day 24 entered. The state the handoff produced is then taken through every branch with
  VoyageCampaign.isolatedController (the same transactions as the live commands, around a copy).
PART II · ONE VOYAGE THROUGH THE REAL CONTROLS, WITH REAL SAVES (?save=1, a browser profile on disk): prologue → Day 23 →
  Day 24: Sam to the swell watch, Marek to the sea-chest → Sam's 10:30 report (the card opened) → noon: the browser is
  CLOSED before answering → Continue → the reassignment is chosen → the browser is CLOSED at the handover → Continue →
  results → Day 25 → the lock → the radio call (Claire) → results → the browser is CLOSED → Continue → evening → the
  Captain's log → the end of this build. Screenshots go to tests/.out/day24_dynamic/.
PART III · THE EVENT NOBODY SAW (no saving): Marek to the sea-chest, Sam left in Reserve (the Reserve passage is an open
  decision and off in production). Nothing on Day 24 shows it. On Day 25 Marek, locked to Hold 2, finds it during his work.
Not covered: sound, real screens, the inner route."""
import json, pathlib, shutil, tempfile, copy
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
_s3 = (HERE / 'save_load_storage.py').read_text(encoding='utf-8'); exec(_s3[:_s3.index('\nwith sync_playwright() as p:')])
_d24 = (HERE / 'day24_loop.py').read_text(encoding='utf-8'); exec(_d24[_d24.index('R = []'):_d24.index('\nwith sync_playwright() as p:')])
R = []
SHOTS = OUT / 'day24_dynamic'; SHOTS.mkdir(parents=True, exist_ok=True)
_saved_cp = saved_cp
def saved_cp(pg, cp, timeout=40000):
    try: _saved_cp(pg, cp, timeout)
    except Exception as e: raise RuntimeError('marker ' + cp + ' not published: ' + json.dumps(pg.evaluate("VoyageSave.status()"))[:900] + ' scene=' + str(pg.evaluate(SCENE)) + ' errs=' + str(pg.errs)) from None
def pick(pg, option): go(pg, lambda: st(pg)['choice'] and pg.evaluate("o => !!document.querySelector('.choice[data-option=\"' + o + '\"]')", option)); pg.wait_for_timeout(250); pg.click(f'.choice[data-option="{option}"]'); pg.wait_for_timeout(150)
def options(pg): go(pg, lambda: st(pg)['choice']); pg.wait_for_timeout(200); return pg.evaluate("[...document.querySelectorAll('.choice')].map(b => b.dataset.option)")
def shown(pg, dlg):
    """Every line of a dialogue that was shown, nested lines included: its string id (or PLACEHOLDER) and speaker."""
    return pg.evaluate("""d => { const find = (lines, path) => { let cur = lines; const p = String(path); let m = /^(\\d+)/.exec(p); if (!m) return null; let ln = cur[Number(m[1])], rest = p.slice(m[1].length);
        while (rest && ln && ln.choice) { const o = ln.choice.find(x => rest.startsWith(x.id + '.')); if (!o) return null; rest = rest.slice(o.id.length + 1); m = /^(\\d+)/.exec(rest); if (!m) return null; ln = (o.then || [])[Number(m[1])]; rest = rest.slice(m[1].length); }
        return ln || null; };
      return Voyage.log.events.filter(e => e.type === 'line_shown' && e.dialogue === d).map(e => { const ln = find(Voyage.content.dialogues[d], e.line); return ln ? [ln.src || 'PLACEHOLDER', ln.who || 'narration'] : ['?' + e.line, e.who]; }); }""", dlg)
ids = lambda rows: [r[0] for r in rows]
# The Journal: open it, read the day groups and rows (record id, ship time, title, "new" flag); pick a record and read its page.
JR_OPEN = """(() => { VoyageDays.openJournal('hud'); const s = document.getElementById('cb-journal'); return { groups: [...s.querySelectorAll('.jr-day')].map(n => n.innerText.trim()),
  rows: [...s.querySelectorAll('.jr-row')].map(b => [b.dataset.jrec, b.querySelector('.jr-time').innerText.trim(), b.querySelector('.jr-title b').innerText.trim(), !!b.querySelector('.is-new')]) }; })()"""
def jr_again(pg): o = pg.evaluate(JR_OPEN.replace("VoyageDays.openJournal('hud'); ", '')); o['ext'] = [r for r in o['rows'] if r[0].startswith('c2') or r[0].startswith('EV_D24') or r[0].startswith('EV_D25')]; return o   # the open Journal, read again
def jr_open(pg): o = pg.evaluate(JR_OPEN); pg.wait_for_timeout(500); o['ext'] = [r for r in o['rows'] if r[0].startswith('c2') or r[0].startswith('EV_D24') or r[0].startswith('EV_D25')]; return o
def jr_pick(pg, rid): pg.click(f'#cb-journal [data-jrec="{rid}"]'); pg.wait_for_timeout(400); return pg.evaluate("document.querySelector('#cb-journal .jr-detail').innerText.replace(/\\s+/g, ' ').trim()")
def jr_close(pg): pg.keyboard.press('Escape'); pg.wait_for_function("document.getElementById('cb-journal').hidden", timeout=8000); pg.wait_for_timeout(300)
def SHIP(o):   # every ship_time recorded in a save envelope (the cursor's)
    return sorted(set(([o['ship_time']] if isinstance(o.get('ship_time'), str) else []) + [t for v in o.values() if isinstance(v, dict) for t in SHIP(v)])) if isinstance(o, dict) else []
JR_DATA = "JSON.stringify(VoyageJournalExt.records())"

RULES = r"""(() => { const K = VoyageCampaign, T = VoyageTasks, J = JSON.stringify, C = o => JSON.parse(J(o)), o = {};
  const S = K.active(), m = Voyage.content.meta.morale, bounds = { min: m.min, max: m.max };
  const P = (...pairs) => ({ assignments: pairs.map(([crew, task]) => ({ crew, task })) }), PA = (...pairs) => Object.assign(P(...pairs), { arrangements: ['SAM_RESERVE_PASSAGE'] });
  const mk = (base, log) => K.isolatedController(base || S, { bounds, log: log ? (t, d) => log.push([t, d]) : null });
  const b = r => [r.ok, r.status, r.reason, r.txn];
  const ev = (st, id) => st.knowledge.evidence.filter(e => e.id === id).length;
  const led = st => st.ledger.map(e => e.id);
  const seen = st => { const v = J(K.playerViewOf(st)); return { event: /CRATE_SHIFT/.test(v), note: v.includes('EV_D24_SAM_CARGO_NOTE'), delayed: v.includes('EV_D25_H2_DELAYED_OBSERVATION'), world: /"world"|LATENT_SLACK/.test(v) }; };
  const stage = (st, core, id) => st.cores[core].stages.find(s => s.id === id);
  o.base = { day: S.voyage.day, entry: S.daylog['24'].entry, reference: S.knowledge.hold2.reference, world_events: S.world.events || null, valid: K.validate(S).ok, r: S.shared.reassignment.used };

  // ── 1 · Sam on the swell watch, Marek on the sea-chest: the event AND the report ─────────────────────────────
  { const log = [], c = mk(S, log); o.s1 = {};
    o.s1.early = b(c.watch('OFFSHORE_ROLL_D24'));                                        // before the dispatch: nothing
    c.dispatch('morning', P(['SAM', 'D24-SWELL'], ['MAREK', 'SEA_CHEST'], ['CLAIRE', 'O24-ETA']));
    const before = c.read(), w = c.watch('OFFSHORE_ROLL_D24'), a = c.read();
    o.s1.watch = b(w); o.s1.keys = Object.keys(w).sort(); o.s1.events = a.world.events; o.s1.report = a.daylog['24'].watch; o.s1.note = [ev(a, 'EV_D24_SAM_CARGO_NOTE'), a.knowledge.evidence.find(e => e.id === 'EV_D24_SAM_CARGO_NOTE')];
    o.s1.seen = seen(a); o.s1.swell = a.ops['D24-SWELL'].status; o.s1.crewSame = J(a.crew) === J(before.crew); o.s1.coresSame = J(a.cores) === J(before.cores) && J(a.shared) === J(before.shared);
    o.s1.again = [b(c.watch('OFFSHORE_ROLL_D24')), b(c.watch('OFFSHORE_ROLL_D24')), (c.read().world.events || []).length, ev(c.read(), 'EV_D24_SAM_CARGO_NOTE')];
    o.s1.unknown = [b(c.watch('ANYTHING')), b(c.watch()), b(c.watch({ event: true }))];
    o.s1.noon = K.noonOptions(c.read());
    o.s1.badChoice = [b(c.noon('MAYBE')), b(c.noon()), b(c.noon({ choice: 'REASSIGN' }))];
    const keep = mk(c.read()), kr = keep.noon('KEEP'), ka = keep.read();
    o.s1.keep = { r: b(kr), noon: ka.daylog['24'].noon, allowance: ka.shared.reassignment, marek: ka.crew.MAREK.days['24'], again: [b(keep.noon('KEEP')), b(keep.noon('REASSIGN'))], sameAfter: J(keep.read()) === J(ka), options: K.noonOptions(ka) };
    const ks = keep.settle('afternoon'), kb = keep.read();
    o.s1.keepSettle = { r: b(ks), results: kb.daylog['24'].results.map(x => [x.time, x.task, x.outcome, x.stages]), sc: kb.cores.SEA_CHEST.resolved, h2: kb.cores.HOLD2.resolved, allowance: kb.shared.reassignment.used, lateNoon: b(keep.noon('REASSIGN')) };
    keep.advance(); const k25 = keep.read(); o.s1.keep25 = { lock: T.lockState(k25), entry: k25.daylog['25'].entry };
    o.s1.lockRefused = [keep.dispatch('morning', P(['CLAIRE', 'O25-RECV'])), keep.dispatch('morning', P()), keep.dispatch('morning', P(['MAREK', 'SEA_CHEST']))].map(r => [r.status, r.reason, r.errors]);
    keep.dispatch('morning', P(['MAREK', 'HOLD2'], ['CLAIRE', 'O25-RECV']));
    o.s1.lockNotDone = { h2: keep.read().cores.HOLD2.resolved, tool: stage(keep.read(), 'HOLD2', 'TOOL_SECURE').state };            // dispatched is not done
    o.s1.facts = K.radioFacts(keep.read());
    o.s1.radioBad = [b(keep.radio(null)), b(keep.radio({ first: 'RECEIVING_NOW' })), b(keep.radio({ first: 'A', second: '1' })), b(keep.radio('B1'))];
    const rr = keep.radio({ first: 'RECEIVING_NOW', second: '1' }), ra = keep.read();
    o.s1.radio = { r: b(rr), rec: ra.daylog['25'].radio, commitments: ra.commitments.map(x => [x.id, x.day, x.status, x.source.by, x.with]), op: [ra.ops['O25-RECV'].status, ra.ops['O25-RECV'].result, ra.ops['O25-RECV'].performers],
      again: [b(keep.radio({ first: 'TENTATIVE', second: '2' })), b(keep.radio(null))], after: keep.read().commitments.length };
    keep.settle('afternoon'); const k2 = keep.read();
    o.s1.d25 = { results: k2.daylog['25'].results.map(x => [x.time, x.task, x.outcome, x.observed || null]), h2: k2.cores.HOLD2.resolved, delayed: ev(k2, 'EV_D25_H2_DELAYED_OBSERVATION'), lateRadio: b(mk(k2).radio(null)), boundary: b(keep.advance()), valid: K.validate(k2).ok,
      radioKept: J(k2.daylog['25'].radio) === J(ra.daylog['25'].radio), ledger: led(k2) };
    // the reassignment
    const re = mk(c.read()), r0 = re.read(), r1 = re.noon('REASSIGN'), rs = re.read();
    o.s1.re = { r: b(r1), noon: rs.daylog['24'].noon, allowance: rs.shared.reassignment, allowanceBefore: r0.shared.reassignment, marek: rs.crew.MAREK.days['24'], others: ['SAM', 'CLAIRE', 'CAPTAIN', 'JONAS'].every(k => J(rs.crew[k]) === J(r0.crew[k])), stagesSame: J(rs.cores) === J(r0.cores), moraleSame: J(rs.shared.morale) === J(r0.shared.morale) && J(rs.shared.incidents) === J(r0.shared.incidents),
      again: [b(re.noon('REASSIGN')), b(re.noon('KEEP'))], sameAfter: J(re.read()) === J(rs), options: K.noonOptions(rs), valid: K.validate(rs).ok };
    re.settle('afternoon'); const r2 = re.read();
    o.s1.reSettle = { results: r2.daylog['24'].results.map(x => [x.time, x.task, x.outcome, x.stages, x.performers]), filter: [stage(r2, 'SEA_CHEST', 'CLEAN_FILTER').state, stage(r2, 'SEA_CHEST', 'CLEAN_FILTER').time, stage(r2, 'SEA_CHEST', 'CLEAN_FILTER').performers], flow: stage(r2, 'SEA_CHEST', 'CHECK_COOLING_FLOW').state,
      sc: [r2.cores.SEA_CHEST.resolved, r2.cores.SEA_CHEST.resolution_basis, r2.cores.SEA_CHEST.remaining], h2: [r2.cores.HOLD2.resolved, stage(r2, 'HOLD2', 'TOOL_SECURE').performers, stage(r2, 'HOLD2', 'TOOL_SECURE').time], allowance: r2.shared.reassignment.used, valid: K.validate(r2).ok, ledger: led(r2) };
    re.advance(); o.s1.re25 = { lock: T.lockState(re.read()), entry: re.read().daylog['25'].entry, events: re.read().world.events.length };
    o.s1.log = log.map(x => [x[0], Object.keys(x[1]).sort().join(), x[1].transaction, x[1].txn, x[1].status]); o.s1.logLeak = /SHIFT|CRATE|report|event/i.test(J(log)); }

  // ── 2 · Sam left in Reserve, Marek on the sea-chest: the event, and nobody saw it (production context) ─────────
  { const c = mk(S); c.dispatch('morning', P(['MAREK', 'SEA_CHEST'])); const w = c.watch('OFFSHORE_ROLL_D24'), a = c.read(); o.s2 = {};
    o.s2.watch = b(w); o.s2.keys = Object.keys(w).sort(); o.s2.events = a.world.events; o.s2.rec = a.daylog['24'].watch; o.s2.note = ev(a, 'EV_D24_SAM_CARGO_NOTE'); o.s2.seen = seen(a); o.s2.noon = K.noonOptions(a);
    o.s2.noNoon = [b(c.noon('REASSIGN')), b(c.noon('KEEP'))]; o.s2.marek = c.read().crew.MAREK.days['24'].current_task; o.s2.allowance = c.read().shared.reassignment.used;
    c.settle('afternoon'); const s = c.read(); o.s2.d24 = { results: s.daylog['24'].results.map(x => [x.time, x.task, x.outcome, x.observed || null]), seen: seen(s), log: J(s.daylog['24']).includes('SHIFT') };
    c.advance(); const d25 = c.read(); o.s2.lock = T.lockState(d25);
    c.dispatch('morning', P(['MAREK', 'HOLD2'], ['CAPTAIN', 'O25-RECV'])); o.s2.afterDispatch = [ev(c.read(), 'EV_D25_H2_DELAYED_OBSERVATION'), seen(c.read())];
    c.radio({ first: 'TENTATIVE', second: '2' }); o.s2.radio = [c.read().daylog['25'].radio.outcome, c.read().daylog['25'].radio.actor, c.read().commitments.map(x => x.id), K.radioFacts(c.read()).eta_work];
    const st = c.settle('afternoon'), e = c.read();
    o.s2.d25 = { results: e.daylog['25'].results.map(x => [x.time, x.task, x.outcome, x.observed || null]), returned: (st.results || []).map(x => x.observed || null), note: e.knowledge.evidence.find(x => x.id === 'EV_D25_H2_DELAYED_OBSERVATION'), count: ev(e, 'EV_D25_H2_DELAYED_OBSERVATION'), samNote: ev(e, 'EV_D24_SAM_CARGO_NOTE'),
      seen: seen(e), d24Same: J(e.daylog['24']) === J(Object.assign(C(s.daylog['24']), { closed: true })), events: e.world.events.length, h2: e.cores.HOLD2.resolved, allowance: e.shared.reassignment.used, morale: e.shared.morale.value === S.shared.morale.value, incidents: e.shared.incidents.length,
      measure: /\d\s*mm|damage|"offset"|"displacement"/i.test(J(e.knowledge.evidence.filter(x => /D24_SAM|D25_H2/.test(x.id))) + J(e.world.events)), valid: K.validate(e).ok, again: b(c.settle('afternoon')) }; }

  // ── 3 · the Reserve arrangement (approved 11-30): asked with the plan, only while Sam stays in Reserve ──────────
  { const c = mk(S), before = c.read(); o.s3 = {};
    o.s3.refused = [c.dispatch('morning', PA(['SAM', 'D24-SWELL'], ['MAREK', 'SEA_CHEST'])), c.dispatch('morning', Object.assign(P(['MAREK', 'SEA_CHEST']), { arrangements: ['SAM_ANYWHERE'] })), c.dispatch('morning', Object.assign(P(['MAREK', 'SEA_CHEST']), { arrangements: 'SAM_RESERVE_PASSAGE' })),
      c.dispatch('morning', Object.assign(P(['MAREK', 'SEA_CHEST']), { arrangements: ['SAM_RESERVE_PASSAGE', 'SAM_RESERVE_PASSAGE'] }))].map(r => [r.status, r.reason]);
    o.s3.untouched = J(c.read()) === J(before);
    const d = c.dispatch('morning', PA(['MAREK', 'SEA_CHEST'])), a0 = c.read(); o.s3.dispatch = [b(d), a0.daylog['24'].dispatch.arrangements, a0.daylog['24'].dispatch.reserve.includes('SAM'), a0.crew.SAM.days['24']];
    c.watch('OFFSHORE_ROLL_D24'); const a = c.read();
    o.s3.rec = a.daylog['24'].watch; o.s3.note = [ev(a, 'EV_D24_SAM_CARGO_NOTE'), (a.knowledge.evidence.find(e => e.id === 'EV_D24_SAM_CARGO_NOTE') || {}).source]; o.s3.noon = K.noonOptions(a); o.s3.sam = a.crew.SAM.days['24'];
    o.s3.nothingElse = [a.shared.reassignment.used, a.shared.morale.value === S.shared.morale.value, J(a.cores) === J(before.cores), J(a.ops) === J(a0.ops), a.shared.incidents.length];
    o.s3.offered = [K.arrangementsOn(24).map(x => x.id), K.arrangementsOn(25).map(x => x.id)];
    c.settle('afternoon'); o.s3.settled = [c.read().daylog['24'].results.map(x => [x.task, x.performers]), c.read().ops['D24-SWELL'].status];
    c.advance(); o.s3.d25 = b(c.dispatch('morning', PA(['MAREK', 'HOLD2'])));
    // arranged, but Marek was sent to Hold 2: no event. The passage is on record all the same; there is nothing to report
    const q = mk(S); q.dispatch('morning', PA(['MAREK', 'HOLD2'])); q.watch('OFFSHORE_ROLL_D24'); o.s3.noEvent = [q.read().world.events || null, q.read().daylog['24'].watch, ev(q.read(), 'EV_D24_SAM_CARGO_NOTE')];
    // not arranged (the default): Reserve alone puts Sam nowhere (scenario 2). And a passage nobody arranged is refused by validate
    const f = C(a); delete f.daylog['24'].dispatch.arrangements; o.s3.forged = K.validate(f).ok; }

  // ── 4 · Marek sent to Hold 2 at 09:00 (his tool work has begun): no event, whoever is near ─────────────────────
  { const c = mk(S); c.dispatch('morning', P(['MAREK', 'HOLD2'], ['SAM', 'D24-SWELL'])); const w = c.watch('OFFSHORE_ROLL_D24'), a = c.read();
    o.s4 = { watch: b(w), keys: Object.keys(w).sort(), events: a.world.events || null, rec: a.daylog['24'].watch, note: ev(a, 'EV_D24_SAM_CARGO_NOTE'), noon: K.noonOptions(a), ledger: led(a) }; }

  // ── 5 · Marek in Reserve, Sam on the swell watch: the report is filed, and noon grants nothing ─────────────────
  { const c = mk(S); c.dispatch('morning', P(['SAM', 'D24-SWELL'])); c.watch('OFFSHORE_ROLL_D24'); const a = c.read();
    o.s5 = { report: !!a.daylog['24'].watch.report, noon: K.noonOptions(a), tries: [b(c.noon('REASSIGN')), b(c.noon('KEEP'))], marek: c.read().crew.MAREK.days['24'], allowance: c.read().shared.reassignment.used };
    c.settle('afternoon'); o.s5.after = { h2: c.read().cores.HOLD2.resolved, sc: c.read().cores.SEA_CHEST.resolved, results: c.read().daylog['24'].results.map(x => x.task) }; }

  // ── 6 · [12-01 amendment] the LEGACY used flag, as a save made before the amendment carries it (set on a copy: no
  //        real Day 23 leaves Hold 2 open after a reassignment, see tests/reassignment_events.py). It gates nothing. ─
  { const u = C(S); Object.assign(u.shared.reassignment, { used: true, used_on_day: 23 }); u.daylog['24'].entry.reassignment_available = false; const c = mk(u);
    o.s6 = { made: !!c };
    if (c) { c.dispatch('morning', P(['SAM', 'D24-SWELL'], ['MAREK', 'SEA_CHEST'])); c.watch('OFFSHORE_ROLL_D24'); o.s6.noon = K.noonOptions(c.read()); o.s6.tries = [b(c.noon('REASSIGN')), b(c.noon('KEEP'))]; o.s6.marek = c.read().crew.MAREK.days['24'].current_task; o.s6.legacy = [c.read().shared.reassignment.used, c.read().shared.reassignment.used_on_day, K.validate(c.read()).ok]; } }

  // ── 7 · no Day 23 reference (an older save; a Schema 3 record migrated): nothing is made up ───────────────────
  { const u = C(S); delete u.knowledge.hold2.reference; u.knowledge.evidence = u.knowledge.evidence.filter(e => e.id !== 'EV_D23_H2_CRATE_REFERENCE'); const c = mk(u); o.s7 = { made: !!c };
    if (c) { c.dispatch('morning', P(['SAM', 'D24-SWELL'], ['MAREK', 'SEA_CHEST'])); c.watch('OFFSHORE_ROLL_D24'); const a = c.read(); o.s7.d24 = [a.world.events || null, a.daylog['24'].watch, ev(a, 'EV_D24_SAM_CARGO_NOTE'), K.noonOptions(a).branch, led(a)];
      c.settle('afternoon'); c.advance(); c.dispatch('morning', P(['MAREK', 'HOLD2'])); c.radio(null); c.settle('afternoon'); o.s7.d25 = [ev(c.read(), 'EV_D25_H2_DELAYED_OBSERVATION'), c.read().daylog['25'].results.map(x => x.observed || null), c.read().cores.HOLD2.resolved]; }
    const v3 = C(u); v3.version = 3; delete v3.ledger; delete v3.ops; delete v3.daylog; delete v3.shared.photography; const mg = K.migrate(v3);
    o.s7.migrated = [mg.ok, mg.migrated, mg.state ? mg.state.knowledge.hold2.reference || null : 'x', mg.state ? mg.state.world.events || null : 'x', mg.state ? K.validate(mg.state).ok : null]; }

  // ── 8 · nobody at the radio; the estimate at the call; both Cores due ────────────────────────────────────────
  { const c = mk(S); c.dispatch('morning', P()); c.watch('OFFSHORE_ROLL_D24'); c.settle('afternoon'); c.advance(); const d = c.read(); o.s8 = { lock: T.lockState(d) };
    o.s8.refused = [c.dispatch('morning', P(['CLAIRE', 'O25-RECV'])), c.dispatch('morning', P(['CAPTAIN', 'O24-ETA']))].map(r => [r.status, r.reason, r.errors]);
    const silent = mk(d); silent.dispatch('morning', P(['MAREK', 'SEA_CHEST'], ['CLAIRE', 'O24-ETA']));
    o.s8.facts = K.radioFacts(silent.read()); o.s8.cannot = b(silent.radio({ first: 'RECEIVING_NOW', second: '1' }));
    const sr = silent.radio(null), sa = silent.read(); o.s8.silent = { r: b(sr), rec: sa.daylog['25'].radio, commitments: sa.commitments.length - d.commitments.length, op: sa.ops['O25-RECV'].status, again: b(silent.radio(null)) };
    silent.settle('afternoon'); const se = silent.read();
    o.s8.afterSettle = { eta: [se.ops['O24-ETA'].status, se.ops['O24-ETA'].result], atCall: se.daylog['25'].radio.eta_at_call, sc: se.cores.SEA_CHEST.resolved, h2: se.cores.HOLD2.resolved, h2stages: se.cores.HOLD2.remaining, delayed: ev(se, 'EV_D25_H2_DELAYED_OBSERVATION'), events: (se.world.events || []).length, seen: seen(se),
      results: se.daylog['25'].results.map(x => [x.time, x.task, x.outcome]), morale: se.shared.morale.value === S.shared.morale.value };
    const cap = mk(d); cap.dispatch('morning', P(['MAREK', 'HOLD2'], ['CAPTAIN', 'O25-RECV'], ['CLAIRE', 'O24-ETA'])); o.s8.capFacts = K.radioFacts(cap.read());
    cap.radio({ first: 'RECEIVING_NOW', second: '2' }); o.s8.cap = [cap.read().daylog['25'].radio.actor, cap.read().daylog['25'].radio.route, cap.read().daylog['25'].radio.outcome, cap.read().daylog['25'].radio.eta_at_call, cap.read().commitments.length - d.commitments.length]; }

  // ── 9 · what validate refuses: knowledge of an event that is not on record, and the event named as knowledge ────
  { const c = mk(S); c.dispatch('morning', P(['SAM', 'D24-SWELL'], ['MAREK', 'SEA_CHEST'])); c.watch('OFFSHORE_ROLL_D24'); const a = c.read(), bad = f => { const x = C(a); f(x); return K.validate(x).ok; };
    const h = mk(S); h.dispatch('morning', P(['MAREK', 'SEA_CHEST'])); h.watch('OFFSHORE_ROLL_D24'); const hid = h.read(), badH = f => { const x = C(hid); f(x); return K.validate(x).ok; };
    o.s9 = { ok: K.validate(a).ok, reportNoEvent: bad(x => { x.world.events = []; }), noteTwice: bad(x => { x.knowledge.evidence.push(C(x.knowledge.evidence.find(e => e.id === 'EV_D24_SAM_CARGO_NOTE'))); }),
      eventInKnowledge: bad(x => { x.knowledge.hold2.shift = 'H2_CRATE_SHIFT_D24_1030'; }), eventTwice: bad(x => { x.world.events.push(C(x.world.events[0])); }), eventMeasured: bad(x => { x.world.events[0].offset_mm = 6; }),
      noonNoReport: badH(x => { x.daylog['24'].noon = { time: '12:00', branch: '1B', choice: 'KEEP' }; x.ledger.push({ id: 'd24:noon:decision', type: 'NOON_DECISION', day: 24 }); }),
      reportInvented: badH(x => { x.daylog['24'].watch.report = { evidence: 'EV_D24_SAM_CARGO_NOTE', day: 24, time: '10:30', actor: 'SAM', source: 'RESERVE_PASSAGE', reference: 'EV_D23_H2_CRATE_REFERENCE' }; x.knowledge.evidence.push({ id: 'EV_D24_SAM_CARGO_NOTE' }); }),
      delayedInvented: bad(x => { x.knowledge.evidence.push({ id: 'EV_D25_H2_DELAYED_OBSERVATION' }); }),
      watchNoLedger: bad(x => { x.ledger = x.ledger.filter(e => e.id !== 'd24:watch:1030'); }) }; }
  o.liveUntouched = J(K.active()) === J(S);
  o.leak = /LATENT_SLACK|NOMINAL_TENSION/.test(J(o));
  return o; })()"""

with sync_playwright() as p:
    # ══ PART I · the rules ════════════════════════════════════════════════════════════════════════
    br = p.chromium.launch(); cx = context(br); pg = start(cx); to_bridge(pg); day23(pg, 'C', False, 'OUTER_PELAGIC'); pg.wait_for_timeout(300)
    o = pg.evaluate(RULES); s1, s2 = o['s1'], o['s2']
    REF = 'EV_D23_H2_CRATE_REFERENCE'; SHIFT = [{'id': 'H2_CRATE_SHIFT_D24_1030', 'day': 24, 'time': '10:30'}]; APPLIED = lambda t: [True, 'applied', None, t]; REPEAT = lambda t: [True, 'no_change', 'ALREADY_APPLIED', t]
    ck('I the played state: Day 24, Hold 2 inspected and unresolved by Sam, sea-chest untouched, allowance unused, Sam’s Day 23 chalk reference on record with its provenance; no world event yet',
       o['base']['day'] == 24 and o['base']['entry']['h2'] == 'INSPECTED_UNRESOLVED' and o['base']['entry']['sc_stage1'] is False and o['base']['r'] is False and (o['base']['reference'] or {}).get('evidence') == REF and o['base']['reference']['marked_by'] == 'SAM' and o['base']['world_events'] is None and o['base']['valid'], o['base'])
    ck('I·1 the 10:30 watch cannot run before the dispatch; after it, one transaction d24:watch:1030 whose answer carries nothing about what happened', s1['early'] == [False, 'refused', 'NOT_DISPATCHED', 'd24:watch:1030'] and s1['watch'] == APPLIED('d24:watch:1030') and not any('event' in k or 'report' in k or 'shift' in k for k in s1['keys']), (s1['early'], s1['watch'], s1['keys']))
    ck('I·1 THE EVENT: Hold 2 inspected and unresolved, the reference exists, Marek not sent to Hold 2 → the event is in the hidden world, once, with no measurement', s1['events'] == SHIFT, s1['events'])
    ck('I·1 THE REPORT, separately: Sam was on the swell watch → his report is filed once with its provenance (10:30, Sam, SWELL_NEAR_H2, against his Day 23 reference); his passage is on record',
       s1['report'] == {'time': '10:30', 'passage': {'crew': 'SAM', 'place': 'HOLD2_COMPANIONWAY', 'basis': 'SWELL_NEAR_H2'}, 'report': {'evidence': 'EV_D24_SAM_CARGO_NOTE', 'day': 24, 'time': '10:30', 'actor': 'SAM', 'source': 'SWELL_NEAR_H2', 'reference': REF}}
       and s1['note'][0] == 1 and s1['note'][1]['source'] == 'SWELL_NEAR_H2' and s1['note'][1]['reference'] == REF, s1['report'])
    ck('I·1 the player’s view holds the report and never the event; the swell task is NOT completed at 10:30; no assignment, stage, allowance or morale changed', s1['seen'] == {'event': False, 'note': True, 'delayed': False, 'world': False} and s1['swell'] == 'OPEN' and s1['crewSame'] and s1['coresSame'], (s1['seen'], s1['swell']))
    ck('I·1 idempotent: the watch again (any context) is ALREADY_APPLIED; still one event and one note; unknown or made-up contexts are refused', s1['again'] == [REPEAT('d24:watch:1030'), REPEAT('d24:watch:1030'), 1, 1] and all(u[1] == 'refused' and u[2] == 'UNKNOWN_OPPORTUNITY' for u in s1['unknown']), (s1['again'], s1['unknown']))
    ck('I·1 NOON is gated by the report: branch 1B with an open choice (report filed, Marek on the sea-chest, Hold 2 unresolved, allowance unused); only KEEP or REASSIGN are answers', s1['noon'] == {'branch': '1B', 'choice': True, 'decided': None} and all(x[1] == 'refused' for x in s1['badChoice']), (s1['noon'], s1['badChoice']))
    ck('I·1 KEEP: one decision d24:noon:decision; the allowance is NOT used, Marek stays on the sea-chest; a second answer of either kind is ALREADY_APPLIED and changes nothing',
       s1['keep']['r'] == APPLIED('d24:noon:decision') and s1['keep']['noon'] == {'time': '12:00', 'branch': '1B', 'choice': 'KEEP'} and s1['keep']['allowance']['used'] is False and s1['keep']['marek']['current_task'] == 'SEA_CHEST' and s1['keep']['marek']['interrupted_from'] is None
       and s1['keep']['again'] == [REPEAT('d24:noon:decision')] * 2 and s1['keep']['sameAfter'] and s1['keep']['options'] == {'branch': '1B', 'choice': False, 'decided': 'KEEP'}, s1['keep'])
    ck('I·1 KEEP settled in ship-time order: swell 15:30, the whole sea-chest at 16:15 (resolved), the arrival estimate 16:15; Hold 2 not touched and still open; the allowance still unused; no noon decision after the settlement',
       s1['keepSettle']['results'] == [['15:30', 'D24-SWELL', 'DONE', []], ['16:15', 'SEA_CHEST', 'RESOLVED', ['CLEAN_FILTER', 'CHECK_COOLING_FLOW']], ['16:15', 'O24-ETA', 'DONE', []]] and s1['keepSettle']['sc'] is True and s1['keepSettle']['h2'] is False and s1['keepSettle']['allowance'] is False and s1['keepSettle']['lateNoon'][2] == 'ALREADY_APPLIED', s1['keepSettle'])
    ck('I·1 Day 25 after KEEP: Marek is LOCKED_SINGLE to Hold 2. A plan without him there, or with him elsewhere, is refused at commit (MANDATORY_ASSIGNMENT_REQUIRED); dispatched to it, nothing is completed by the lock',
       s1['keep25']['lock']['state'] == 'LOCKED_SINGLE' and s1['keep25']['lock']['due'] == ['HOLD2'] and all(x[0] == 'refused' and x[1] == 'ILLEGAL_PLAN' and any('MANDATORY_ASSIGNMENT_REQUIRED' in e for e in x[2]) for x in s1['lockRefused']) and s1['lockNotDone'] == {'h2': False, 'tool': 'NOT_DONE'}, (s1['keep25']['lock'], s1['lockRefused']))
    ck('I·1 11:30, Claire holds the radio; the estimate AT THE CALL: reconciled before today, and still no verified window (DEC-02) and no rough one', s1['facts'] == {'owner': 'CLAIRE', 'eta_work': 'DONE_BEFORE_TODAY', 'verified': False, 'window': None, 'rough': False, 'decided': None}, s1['facts'])
    ck('I·1 the call needs both answers from the fixed lists; with an operator, silence is not an answer', all(x[1] == 'refused' and x[2] == 'NO_ANSWER' for x in s1['radioBad']), s1['radioBad'])
    ck('I·1 RECEIVING_NOW without a verified window is route B, never A: outcome B1, a provisional hold, ONE commitment (the Day 26 roster callback, by Claire, pending); the radio task is not closed (only an accepted arrangement closes it)',
       s1['radio']['r'] == APPLIED('d25:radio:1130') and s1['radio']['rec'] == {'time': '11:30', 'actor': 'CLAIRE', 'first': 'RECEIVING_NOW', 'route': 'B', 'outcome': 'B1', 'arrangement': 'PROVISIONAL_HOLD', 'commitments': ['DAY26_ROSTER_CALLBACK'], 'eta_at_call': {'eta_work': 'DONE_BEFORE_TODAY', 'verified': False, 'window': None, 'rough': False}}
       and [c for c in s1['radio']['commitments'] if c[0] == 'DAY26_ROSTER_CALLBACK'] == [['DAY26_ROSTER_CALLBACK', 26, 'PENDING', 'CLAIRE', 'Northlight Station']] and s1['radio']['op'] == ['OPEN', {'contact': 'MADE', 'outcome': 'B1', 'arrangement': 'PROVISIONAL_HOLD'}, []], s1['radio'])
    ck('I·1 the call is made once: a second call or a silent window is ALREADY_APPLIED and adds no commitment', s1['radio']['again'] == [REPEAT('d25:radio:1130')] * 2 and s1['radio']['after'] == len(s1['radio']['commitments']), s1['radio']['again'])
    ck('I·1 Day 25 settled: Marek’s real tool work resolves Hold 2; NO delayed observation, because Sam had reported it on Day 24; the call’s record is unchanged; no radio after the settlement; Day 26 cannot be entered (PROTOTYPE_BOUNDARY)',
       s1['d25']['results'] == [['15:45', 'HOLD2', 'RESOLVED', None]] and s1['d25']['h2'] is True and s1['d25']['delayed'] == 0 and s1['d25']['radioKept'] and s1['d25']['lateRadio'][2] in ('ALREADY_APPLIED', 'DAY_ALREADY_SETTLED') and s1['d25']['boundary'][2] == 'PROTOTYPE_BOUNDARY' and s1['d25']['valid'], s1['d25'])
    ck('I·1 REASSIGN: one decision (Day 24, 12:00, Marek from the sea-chest to Hold 2); [12-01 amendment] it uses no allowance: the legacy record is exactly as before the decision (unused), the decision is in the day log with its handover; Marek’s entry shows the interruption; nobody else, no stage, no morale changes; a second answer is ALREADY_APPLIED',
       s1['re']['r'] == APPLIED('d24:noon:decision') and s1['re']['allowance'] == s1['re']['allowanceBefore'] and s1['re']['allowance']['used'] is False and s1['re']['allowance']['used_on_day'] is None
       and s1['re']['marek']['current_task'] == 'HOLD2' and s1['re']['marek']['interrupted_from'] == 'SEA_CHEST' and s1['re']['marek']['confirmed_task'] == 'SEA_CHEST' and s1['re']['marek']['primary_used'] is True
       and s1['re']['noon']['handover'] == {'crew': 'MAREK', 'from': 'SEA_CHEST', 'to': 'HOLD2', 'stage_signed_at': '14:00', 'transfer_at': '14:10'} and s1['re']['others'] and s1['re']['stagesSame'] and s1['re']['moraleSame'] and s1['re']['again'] == [REPEAT('d24:noon:decision')] * 2 and s1['re']['sameAfter'] and s1['re']['valid'], s1['re'])
    ck('I·1 REASSIGN settled in ship-time order: the filter stage at 14:00 (the sea-chest stays OPEN: cooling flow not checked), swell 15:30, estimate 16:15, Hold 2 tool-secured by Marek at 17:30 (resolved)',
       s1['reSettle']['results'] == [['14:00', 'SEA_CHEST', 'OPEN', ['CLEAN_FILTER'], ['MAREK']], ['15:30', 'D24-SWELL', 'DONE', [], ['SAM']], ['16:15', 'O24-ETA', 'DONE', [], ['CLAIRE']], ['17:30', 'HOLD2', 'RESOLVED', ['TOOL_SECURE'], ['MAREK']]]
       and s1['reSettle']['filter'] == ['DONE', '14:00', ['MAREK']] and s1['reSettle']['flow'] == 'NOT_DONE' and s1['reSettle']['sc'] == [False, 'COOLING_FLOW_NOT_CHECKED', ['CHECK_COOLING_FLOW']] and s1['reSettle']['h2'] == [True, ['MAREK'], '17:30'] and s1['reSettle']['valid']
       and s1['reSettle']['ledger'] == ['handoff:24', 'd24:dispatch:morning', 'd24:watch:1030', 'd24:noon:decision', 'd24:settle:afternoon'], s1['reSettle'])
    ck('I·1 Day 25 after the reassignment: [12-01] the day\'s entry carries no allowance field, Marek is LOCKED_SINGLE to the sea-chest with the filter already done; the event is still one event', s1['re25']['lock']['due'] == ['SEA_CHEST'] and s1['re25']['entry']['sc_stage1'] is True and 'reassignment_available' not in s1['re25']['entry'] and s1['re25']['events'] == 1, s1['re25'])
    ck('I·1 the transaction log says which transactions ran and nothing about the event or the report', not s1['logLeak'] and ['campaign_transaction', 'day,id,reason,status,transaction,txn', 'WATCH', 'd24:watch:1030', 'applied'] in s1['log'], s1['log'][:4])

    ck('I·2 Sam left in Reserve and NOT asked to pass (the default): Reserve alone puts him nowhere. The SAME answer and ledger id as any other watch; the event happened; no passage, no report, no note',
       s2['watch'] == s1['watch'] and s2['keys'] == s1['keys'] and s2['events'] == SHIFT and s2['rec'] == {'time': '10:30', 'passage': None, 'report': None} and s2['note'] == 0, (s2['watch'], s2['rec']))
    ck('I·2 NO PLAYER KNOWLEDGE: the player’s view has no event, no note; noon has no branch 1B and no decision can be committed (no free reassignment, the allowance untouched); the Day 24 results and log say nothing',
       s2['seen'] == {'event': False, 'note': False, 'delayed': False, 'world': False} and s2['noon'] == {'branch': None, 'choice': False, 'decided': None} and all(x[1] == 'refused' and x[2] == 'NO_DECISION_OPEN' for x in s2['noNoon']) and s2['marek'] == 'SEA_CHEST' and s2['allowance'] is False
       and s2['d24']['results'] == [['15:45', 'SEA_CHEST', 'RESOLVED', None]] and s2['d24']['seen']['event'] is False and s2['d24']['log'] is False, (s2['noon'], s2['noNoon'], s2['d24']))
    ck('I·2 Day 25: Marek is locked to Hold 2. Being dispatched there files nothing: the observation exists only after his settled work', s2['lock']['state'] == 'LOCKED_SINGLE' and s2['lock']['due'] == ['HOLD2'] and s2['afterDispatch'][0] == 0 and s2['afterDispatch'][1]['delayed'] is False, s2['afterDispatch'])
    ck('I·2 the Captain alone at the radio, the estimate never started: TENTATIVE then "no check-in promised" = C2, contact made, no commitment', s2['radio'] == ['C2', 'CAPTAIN', [c for c in s2['radio'][2] if not c.startswith('DAY26') and c != 'PROMPT_NOTICE_ON_MATERIAL_SHIFT'], 'NOT_STARTED'], s2['radio'])
    ck('I·2 DELAYED DISCOVERY: Marek’s real tool work files EV_D25_H2_DELAYED_OBSERVATION once, on the Hold 2 result, against Sam’s Day 23 reference (Marek, Day 25, during tool work); the Core is resolved by the work as usual',
       s2['d25']['results'] == [['15:45', 'HOLD2', 'RESOLVED', ['EV_D25_H2_DELAYED_OBSERVATION']]] and s2['d25']['returned'] == [['EV_D25_H2_DELAYED_OBSERVATION']] and s2['d25']['count'] == 1 and s2['d25']['note']['actor'] == 'MAREK' and s2['d25']['note']['day'] == 25 and s2['d25']['note']['source'] == 'H2_TOOL_WORK' and s2['d25']['note']['reference'] == REF and s2['d25']['h2'] is True, s2['d25'])
    ck('I·2 it rewrites nothing: Day 24’s log is as it was (no report, no noon decision), no Sam note appears, the allowance is untouched, still one world event, no morale change, no Incident, no measurement or damage anywhere; the player’s view has the observation and still not the event; settling again does nothing',
       s2['d25']['d24Same'] and s2['d25']['samNote'] == 0 and s2['d25']['allowance'] is False and s2['d25']['events'] == 1 and s2['d25']['morale'] and s2['d25']['incidents'] == 0 and s2['d25']['measure'] is False and s2['d25']['seen'] == {'event': False, 'note': False, 'delayed': True, 'world': False} and s2['d25']['valid'] and s2['d25']['again'][2] == 'ALREADY_APPLIED', s2['d25'])

    s3 = o['s3']; ARR = [{'id': 'SAM_RESERVE_PASSAGE', 'crew': 'SAM', 'place': 'HOLD2_COMPANIONWAY', 'window': 'MORNING'}]
    ck('I·3 the Reserve arrangement cannot be asked of a Sam the plan sends to a task (ARRANGEMENT_NEEDS_RESERVE), nor an unknown one, nor in another shape or twice (UNKNOWN_ARRANGEMENT); a refused plan changes nothing; it is offered on Day 24 only',
       s3['refused'] == [['refused', 'ARRANGEMENT_NEEDS_RESERVE'], ['refused', 'UNKNOWN_ARRANGEMENT'], ['refused', 'UNKNOWN_ARRANGEMENT'], ['refused', 'UNKNOWN_ARRANGEMENT']] and s3['untouched'] and s3['offered'] == [['SAM_RESERVE_PASSAGE'], []] and s3['d25'][1] == 'refused' and s3['d25'][2] == 'UNKNOWN_ARRANGEMENT', (s3['refused'], s3['offered'], s3['d25']))
    ck('I·3 asked with the plan while Sam stays in Reserve: it is kept in the dispatch record; it is NO assignment (primary unused, no task, no confirmed task)', s3['dispatch'][0] == APPLIED('d24:dispatch:morning') and s3['dispatch'][1] == ARR and s3['dispatch'][2] is True and s3['dispatch'][3]['primary_used'] is False and s3['dispatch'][3]['current_task'] is None and s3['dispatch'][3]['confirmed_task'] is None, s3['dispatch'])
    ck('I·3 10:30 with the arrangement: his actual passage is on record, the event happened, and his report is filed with RESERVE_PASSAGE as its provenance; noon is branch 1B',
       s3['rec']['passage'] == {'crew': 'SAM', 'place': 'HOLD2_COMPANIONWAY', 'basis': 'RESERVE_PASSAGE'} and s3['rec']['report']['source'] == 'RESERVE_PASSAGE' and s3['note'] == [1, 'RESERVE_PASSAGE'] and s3['noon'] == {'branch': '1B', 'choice': True, 'decided': None}, (s3['rec'], s3['noon']))
    ck('I·3 it gives nothing else: Sam’s primary assignment still unused, the allowance unused, morale unchanged, no stage done, no operational task touched, no Incident; at settlement Sam did no work and the swell task (nobody sent) is not done',
       s3['sam']['primary_used'] is False and s3['sam']['current_task'] is None and s3['nothingElse'] == [False, True, True, True, 0] and s3['settled'][0] == [['SEA_CHEST', ['MAREK']]] and s3['settled'][1] != 'DONE', (s3['sam'], s3['nothingElse'], s3['settled']))
    ck('I·3 arranged but nothing happened (Marek was sent to Hold 2): the passage is on record, no event, no report. A report by Reserve passage with no arrangement on record is refused by validate',
       s3['noEvent'] == [None, {'time': '10:30', 'passage': {'crew': 'SAM', 'place': 'HOLD2_COMPANIONWAY', 'basis': 'RESERVE_PASSAGE'}, 'report': None}, 0] and s3['forged'] is False, (s3['noEvent'], s3['forged']))
    s4 = o['s4']
    ck('I·4 Marek sent to Hold 2 at 09:00: NO event (his tool work had begun), although Sam was near; the same transaction, answer and ledger id; no report, no branch 1B', s4['watch'] == s1['watch'] and s4['keys'] == s1['keys'] and s4['events'] is None and s4['rec']['report'] is None and s4['rec']['passage']['basis'] == 'SWELL_NEAR_H2' and s4['note'] == 0 and s4['noon']['branch'] is None and s4['ledger'][-1] == 'd24:watch:1030', s4)
    s5 = o['s5']
    ck('I·5 Marek in Reserve with Sam’s report filed: NOT branch 1B. Nothing can be assigned at noon: both answers are refused, Marek’s primary assignment stays unused, the allowance stays unused, and neither Core is worked',
       s5['report'] and s5['noon']['branch'] is None and all(x[2] == 'NO_DECISION_OPEN' for x in s5['tries']) and s5['marek']['primary_used'] is False and s5['marek']['current_task'] is None and s5['allowance'] is False and s5['after'] == {'h2': False, 'sc': False, 'results': ['D24-SWELL']}, s5)
    s6 = o['s6']
    ck('I·6 [12-01 amendment] branch 1B in a state that carries the legacy used flag (Day 23): the choice is open all the same; REASSIGN is applied once (KEEP afterwards: ALREADY_APPLIED), Marek goes to Hold 2; the legacy record is left as it was and the state validates', s6['made'] and s6['noon'] == {'branch': '1B', 'choice': True, 'decided': None} and s6['tries'] == [APPLIED('d24:noon:decision'), REPEAT('d24:noon:decision')] and s6['marek'] == 'HOLD2' and s6['legacy'] == [True, 23, True], s6)
    s7 = o['s7']
    ck('I·7 NO DAY 23 REFERENCE (an older save): no event, no report, no branch 1B on Day 24; no delayed observation on Day 25 though Marek works in Hold 2. A Schema 3 record migrates with no reference and no event: nothing is made up',
       s7['made'] and s7['d24'][0] is None and s7['d24'][1] == {'time': '10:30', 'passage': {'crew': 'SAM', 'place': 'HOLD2_COMPANIONWAY', 'basis': 'SWELL_NEAR_H2'}, 'report': None} and s7['d24'][2] == 0 and s7['d24'][3] is None and s7['d25'] == [0, [None], True] and s7['migrated'] == [True, True, None, None, True], s7)
    s8 = o['s8']
    ck('I·8 both Cores open on Day 25: LOCKED_DUAL_CHOOSE. A plan without Marek on one of them is refused (MANDATORY_CHOICE_REQUIRED)', s8['lock']['state'] == 'LOCKED_DUAL_CHOOSE' and sorted(s8['lock']['due']) == ['HOLD2', 'SEA_CHEST'] and all(x[0] == 'refused' and any('MANDATORY_CHOICE_REQUIRED' in e for e in x[2]) for x in s8['refused']), (s8['lock'], s8['refused']))
    ck('I·8 nobody sent to the radio: no operator; a call cannot be made; the window passes as NOT_CONTACTED with no commitment and the task stays open; once', s8['facts']['owner'] is None and s8['cannot'][2] == 'NO_RADIO_OPERATOR' and s8['silent']['r'] == APPLIED('d25:radio:1130') and s8['silent']['rec']['outcome'] == 'NOT_CONTACTED' and s8['silent']['rec']['actor'] is None and s8['silent']['rec']['commitments'] == [] and s8['silent']['commitments'] == 0 and s8['silent']['op'] == 'OPEN' and s8['silent']['again'][2] == 'ALREADY_APPLIED', s8['silent'])
    ck('I·8 the estimate started at 09:00 is "started" at the call and finished at 16:15: finishing it does not rewrite what was true at 11:30, and it is finished work with NO window', s8['facts']['eta_work'] == 'STARTED_0900' and s8['afterSettle']['eta'] == ['DONE', {'window': None, 'window_status': 'NOT_APPROVED'}] and s8['afterSettle']['atCall'] == {'eta_work': 'STARTED_0900', 'verified': False, 'window': None, 'rough': False}, s8['afterSettle'])
    ck('I·8 the chosen Core (sea-chest) is done by Marek’s work; the unchosen one (Hold 2) is NOT completed, stays open with its tool securing remaining; no delayed observation without Hold 2 work (the event stays hidden); no morale change',
       s8['afterSettle']['sc'] is True and s8['afterSettle']['h2'] is False and s8['afterSettle']['h2stages'] == ['TOOL_SECURE'] and s8['afterSettle']['delayed'] == 0 and s8['afterSettle']['events'] == 1 and s8['afterSettle']['seen']['event'] is False and s8['afterSettle']['seen']['delayed'] is False and s8['afterSettle']['morale'], s8['afterSettle'])
    ck('I·8 the Captain as operator with the estimate started this morning: RECEIVING_NOW → route B, "hold nobody" = B2, no commitment', s8['capFacts']['owner'] == 'CAPTAIN' and s8['cap'] == ['CAPTAIN', 'B', 'B2', {'eta_work': 'STARTED_0900', 'verified': False, 'window': None, 'rough': False}, 0], s8['cap'])
    s9 = o['s9']
    ck('I·9 validate refuses: a report with no event behind it, the note filed twice, the event named in knowledge, the event twice or with a measurement, a noon decision or a report or a delayed observation that nothing on record supports, a watch record without its ledger entry',
       s9['ok'] and not any(s9[k] for k in ('reportNoEvent', 'noteTwice', 'eventInKnowledge', 'eventTwice', 'eventMeasured', 'noonNoReport', 'reportInvented', 'delayedInvented', 'watchNoLedger')), s9)
    ck('I all of this ran on copies: the live state is untouched; no hidden world value in anything returned; no page errors', o['liveUntouched'] and not o['leak'] and not pg.errs, pg.errs)
    cx.close(); br.close()

    # ══ PART II · one voyage through the real controls, with real saves ══════════════════════════════
    NOTE_OPEN = "(() => { const n = document.getElementById('note'); return !!n && !n.hidden; })()"
    NOTE_TEXT = "document.getElementById('note').innerText.replace(/\\s+/g, ' ').trim()"
    def close_note(pg): pg.wait_for_timeout(500); pg.evaluate("document.activeElement && document.activeElement.blur()"); pg.keyboard.press('Space'); pg.wait_for_function("!(" + NOTE_OPEN + ")", timeout=8000); pg.wait_for_timeout(300)
    def enters(pg): return pg.evaluate("Voyage.log.events.filter(e => e.type === 'scene_enter').map(e => e.scene)")
    prof = tempfile.mkdtemp(prefix='northlight-dyn-')
    def launch(): cx = p.chromium.launch_persistent_context(prof, viewport={'width': 1440, 'height': 900}, reduced_motion='reduce'); cx.add_init_script(FAULT); return cx
    def reopen():
        cx = launch(); pg = page(cx); b = boot(pg)
        has = pg.evaluate("!!document.querySelector('.start-card [data-sv=\"continue\"]')")
        if has: pg.click('.start-card [data-sv="continue"]'); pg.wait_for_function("Voyage.state.started === true", timeout=60000); pg.wait_for_timeout(1200)
        return cx, pg, b, has
    cx = launch(); put(cx, {}, {'voyage.d23.world': json.dumps({'mode': 'fixed', 'seed': '12345', 'hold2': 'LATENT_SLACK'})})
    pg = page(cx); prologue_to_day23(pg); day23(pg, 'C', False, 'OUTER_PELAGIC'); saved_cp(pg, 'd24_outer_open')
    scene(pg, 'outer_d24_walk_bridge', rest=True); pg.click('.hs[data-id="outer_board_d24"]'); board(pg)
    for c, t in (('SAM', 'D24-SWELL'), ('MAREK', 'SEA_CHEST'), ('CLAIRE', 'O24-ETA')): assign(pg, c, t)
    pg.click('#db [data-act="confirm"]'); scene(pg, 'outer_d24_1030'); saved_cp(pg, 'outer_d24_1030'); o1 = options(pg); shot(pg, 'II01_d24_1030_report'); c1 = camp(pg)
    ck('II 10:30 after a real dispatch (Sam on the swell watch, Marek on the sea-chest): the 10:30 scene is entered and saved; the narration, Sam’s swell-watch line (not the Reserve one), the Captain; then the two buttons of the script',
       ids(shown(pg, 'outer_d24_05_report')) == ['NL_D24_05_001', 'NL_D24_05_002', 'NL_D24_05_003'] and o1 == ['view', 'dismiss'] and [e['id'] for e in c1['ledger']][-2:] == ['d24:dispatch:morning', 'd24:watch:1030'] and status(pg)['saved']['checkpoint'] == 'outer_d24_1030', (shown(pg, 'outer_d24_05_report'), o1))
    ck('II the report is filed before any button is pressed: the record is in the Campaign State; the Captain has not opened it (a separate fact)', sum(1 for e in c1['knowledge']['evidence'] if e['id'] == 'EV_D24_SAM_CARGO_NOTE') == 1 and not pg.evaluate("!!Voyage.state.flags.opened_EV_D24_SAM_CARGO_NOTE") and events(pg, 'day_evidence_opened') == [], c1['daylog']['24'].get('watch'))
    pick(pg, 'view'); pg.wait_for_function(NOTE_OPEN, timeout=8000); pg.wait_for_timeout(400); nt = pg.evaluate(NOTE_TEXT); shot(pg, 'II02_d24_sam_cargo_note')
    ck('II "View Sam’s Position Sketch" opens his record with the three approved sections; the 6 mm is the support frame’s looseness of Day 23, the crate has no measurement, no damage is claimed; opening it is logged as the player’s act and files nothing more',
       all(x in nt for x in ('OBSERVED', 'Crate H2-01 remains upright, shifted slightly past the earlier deck chalk line; no visible exterior damage.', 'POSSIBLE CONCERN', 'The 6 mm lateral looseness logged in the support frame on Day 23 remains unsecured', 'UNKNOWN', 'Internal condition of the scientific instruments is unknown'))
       and pg.evaluate("Voyage.state.flags.opened_EV_D24_SAM_CARGO_NOTE") is True and [(e['id'], e['where'], e['first']) for e in events(pg, 'day_evidence_opened')] == [('EV_D24_SAM_CARGO_NOTE', 'call', True)] and camp(pg) == c1, nt[:200])
    close_note(pg); scene(pg, 'outer_d24_noon'); saved_cp(pg, 'outer_d24_dispatched'); o2 = options(pg); shot(pg, 'II03_d24_noon_decision'); c2 = camp(pg)
    ck('II noon, branch 1B (because the report is filed): Sam, Marek, the Captain, Marek, Claire’s warning that this is the one switch, then the two answers; the ordinary noon lines are not said; nothing is decided or used yet',
       ids(shown(pg, 'outer_d24_06_1b')) == ['NL_D24_06_016', 'NL_D24_06_017', 'NL_D24_06_018', 'NL_D24_06_019', 'NL_D24_06_020', 'NL_D24_06_021'] and o2 == ['keep', 'reassign'] and shown(pg, 'outer_d24_06_noon') == [] and c2 == c1 and c2['shared']['reassignment']['used'] is False, (shown(pg, 'outer_d24_06_1b'), o2))
    cx.close()                                                                                       # ── closed before answering ──
    cx, pg, b, has = reopen(); c2r = camp(pg)
    ck('II closed at the open decision and continued: the page resumes at noon with the same Campaign State (report filed, no decision, allowance unused); the 10:30 watch is not run again', b['mode'] == 'resume' and has and c2r == c2 and pg.evaluate(SCENE) == 'outer_d24_noon' and not pg.errs, (b['mode'], has, pg.evaluate(SCENE), pg.errs))
    o2b = options(pg); pick(pg, 'reassign'); scene(pg, 'outer_d24_1400'); saved_cp(pg, 'outer_d24_noon_decided'); c3s = env_of(prod(pg))['campaign']; pg.wait_for_function(f"{K}.active().ledger.some(e => e.id === 'd24:handover:1400')", timeout=20000); shot(pg, 'II04_d24_handover'); c3 = camp(pg); said14 = ids(shown(pg, 'outer_d24_07_handover'))
    ck('II the decision is asked again after the resume (it had not been made) and answered once: Marek is moved; the Captain’s, Marek’s and Sam’s lines for that answer; one transaction d24:noon:decision; [12-01] no allowance is used (the legacy record stays unused); the next scene’s marker saves it',
       o2b == ['keep', 'reassign'] and ids(shown(pg, 'outer_d24_06_1b'))[-3:] == ['NL_D24_06_027', 'NL_D24_06_028', 'NL_D24_06_029'] and [e['id'] for e in c3s['ledger']][-1] == 'd24:noon:decision' and [e['id'] for e in c3['ledger']][-2:] == ['d24:noon:decision', 'd24:handover:1400'] and c3['shared']['reassignment']['used'] is False and c3['shared']['reassignment']['used_on_day'] is None
       and c3['crew']['MAREK']['days']['24']['current_task'] == 'HOLD2' and c3['crew']['MAREK']['days']['24']['interrupted_from'] == 'SEA_CHEST' and c3['daylog']['24']['noon']['choice'] == 'REASSIGN' and status(pg)['saved']['checkpoint'] == 'outer_d24_noon_decided'
       and [e['choice'] for e in events(pg, 'day_noon_decision')] == ['REASSIGN'], (c3['daylog']['24'].get('noon'), c3['shared']['reassignment']))
    F3 = next(x for x in c3['cores']['SEA_CHEST']['stages'] if x['id'] == 'CLEAN_FILTER'); F3s = next(x for x in c3s['cores']['SEA_CHEST']['stages'] if x['id'] == 'CLEAN_FILTER'); only = dict(c3, cores=dict(c3['cores'], SEA_CHEST=c3s['cores']['SEA_CHEST']), ledger=c3s['ledger'])
    ck('II R2 [final review] 14:00, the handover: the filter stage is SIGNED when the handover happens, before any line says so (the marker saved just before it still has the stage open). One transaction d24:handover:1400: CLEAN_FILTER done by Marek, Day 24, 14:00; the cooling-flow check NOT done; the sea-chest stays open (COOLING_FLOW_NOT_CHECKED); nothing else changed: the noon decision, the one-use allowance (used once), every assignment, Hold 2, the day’s results (none yet)',
       F3s['state'] == 'NOT_DONE' and F3 == dict(F3s, state='DONE', performers=['MAREK'], participants=['MAREK'], day=24, time='14:00') and [x['state'] for x in c3['cores']['SEA_CHEST']['stages']] == ['DONE', 'NOT_DONE'] and c3['cores']['SEA_CHEST']['remaining'] == ['CHECK_COOLING_FLOW'] and c3['cores']['SEA_CHEST']['resolved'] is not True and c3['cores']['SEA_CHEST']['lifecycle'] == 'OPEN' and c3['cores']['SEA_CHEST']['resolution_basis'] == 'COOLING_FLOW_NOT_CHECKED'
       and only == c3s and c3['daylog']['24']['results'] == [] and c3['daylog']['24']['settled'] is False and c3['shared']['reassignment']['used'] is False and [e['task'] + ':' + e['stage'] + '@' + e['time'] for e in events(pg, 'day_stage_handover')] == ['SEA_CHEST:CLEAN_FILTER@14:00'], (F3s, F3, said14))
    cx.close()                                                                                       # ── closed after the decision ──
    cx, pg, b, has = reopen(); c3r0 = camp(pg) if not pg.evaluate(f"{K}.active().ledger.some(e => e.id === 'd24:handover:1400')") else None; pg.wait_for_function(f"{K}.active().ledger.some(e => e.id === 'd24:handover:1400')", timeout=20000); pg.wait_for_timeout(300); c3r = camp(pg)
    ck('II R2 a save restored at the handover checkpoint: the state comes back as saved (filter stage still open), the 14:00 signing then happens ONCE (one ledger entry, one log entry in this session) and gives exactly the state of the uninterrupted session; asked again it is ALREADY_APPLIED and changes nothing',
       (c3r0 is None or c3r0 == c3s) and c3r == c3 and [e['id'] for e in c3r['ledger']].count('d24:handover:1400') == 1 and len(events(pg, 'day_stage_handover')) == 1 and pg.evaluate(f"(() => {{ const r = {K}.commitStageHandover(); return [r.status, r.reason, r.txn]; }})()") == ['no_change', 'ALREADY_APPLIED', 'd24:handover:1400'] and camp(pg) == c3, (c3r0 is None, c3r == c3))
    rep = pg.evaluate(f"[{K}.commitNoon('KEEP'), {K}.commitNoon('REASSIGN'), {K}.commitWatch('OFFSHORE_ROLL_D24')].map(r => [r.status, r.reason, r.txn])")
    ck('II closed after the decision and continued: the handover scene, the Campaign State identical; the decision stands (either answer again: ALREADY_APPLIED), the allowance is used once, the watch is not repeated',
       b['mode'] == 'resume' and has and c3r == c3 and pg.evaluate(SCENE) == 'outer_d24_1400' and rep == [['no_change', 'ALREADY_APPLIED', 'd24:noon:decision']] * 2 + [['no_change', 'ALREADY_APPLIED', 'd24:watch:1030']] and camp(pg) == c3 and not pg.errs, (b['mode'], pg.evaluate(SCENE), rep, pg.errs))
    scene(pg, 'outer_d24_results'); saved_cp(pg, 'outer_d24_settled'); board(pg, 'report_end'); shot(pg, 'II05_d24_results_after_handover'); c4 = camp(pg); t4 = db_text(pg); hud4 = pg.evaluate("[Voyage.shipTime(), document.getElementById('hud').innerText.replace(/\\s+/g, ' '), document.querySelector('#db .cb-when').innerText]"); e4 = env_of(prod(pg))
    F4 = next(x for x in c4['cores']['SEA_CHEST']['stages'] if x['id'] == 'CLEAN_FILTER'); rows4 = [(r['time'], r['task'], r['stages']) for r in c4['daylog']['24']['results']]
    ck('II R2 the settlement does not settle the filter stage a second time: its record is the 14:00 one, unchanged; the day’s results list it once (14:00); the ledger has one handover and one settlement',
       F4 == F3 and rows4.count(('14:00', 'SEA_CHEST', ['CLEAN_FILTER'])) == 1 and len([r for r in rows4 if r[1] == 'SEA_CHEST']) == 1 and [e['id'] for e in c4['ledger']].count('d24:handover:1400') == 1 and [e['id'] for e in c4['ledger']].count('d24:settle:afternoon') == 1, (F4, rows4))
    ck('II R2 the results page is not shown at a ship time earlier than its latest result: the latest is 17:30 (Hold 2 after the handover), the HUD shows 17:30, the page heading reads "Day 24 · 14:00–17:30 ST", and the saved marker carries ship time 17:30',
       max(r[0] for r in rows4) == '17:30' and hud4[0] == '17:30' and '17:30 ST' in hud4[1] and '15:45' not in hud4[1] and hud4[2].upper() == 'DAY 24 · 14:00–17:30 ST' and SHIP(e4) == ['17:30'] and '{{' not in hud4[2], (hud4, SHIP(e4)))
    ck('II D24-07 and D24-08 after the handover: the two handover beats; Sam (the swell he logged), Sam and Marek for "braced after the reassignment"; the result page in ship-time order (14:00 filter stage, sea-chest still open; 15:30; 16:15; 17:30 Hold 2 resolved) with the red-ink line for the open sea-chest',
       ids(shown(pg, 'outer_d24_07_handover')) == ['NL_D24_07_001', 'NL_D24_07_002'] and ids(shown(pg, 'outer_d24_08_results')) == ['NL_D24_08_029', 'NL_D24_08_030', 'NL_D24_08_034']
       and pg.evaluate("[...document.querySelectorAll('#db [data-result]')].map(n => [n.querySelector('.cb-code').innerText, n.dataset.result, n.dataset.outcome])") == [['14:00', 'SEA_CHEST', 'OPEN'], ['15:30', 'D24-SWELL', 'DONE'], ['16:15', 'O24-ETA', 'DONE'], ['17:30', 'HOLD2', 'RESOLVED']]
       and 'Filter cleaned and reassembled (Stage 1 complete); cooling flow pending.' in t4 and not any(x in t4 for x in ('{{', 'undefined', 'null', 'C23-')), (shown(pg, 'outer_d24_08_results'), t4[:300]))
    pg.click('#db [data-rec="EV_D24_SAM_CARGO_NOTE"]'); pg.wait_for_function(NOTE_OPEN, timeout=8000); again = [(e['where'], e['first']) for e in events(pg, 'day_evidence_opened')]; close_note(pg)
    ck('II Sam’s record stays at hand: the result page lists it under Records and opens it again (logged as a second opening, not a first); the page is still there afterwards', again[-1] == ('report', False) and pg.evaluate(DB) == 'report_end' and camp(pg) == c4, again)
    pg.click('#db [data-act="go"]'); scene(pg, 'outer_d25_morning'); saved_cp(pg, 'outer_d25_open'); board(pg); shot(pg, 'II06_d25_board_locked'); c5 = camp(pg)
    ck('II Day 24 ends with Claire’s line for "backlog remains" and Day 25 opens with Marek locked to the sea-chest (the one Core left open), the filter already done',
       ids(shown(pg, 'outer_d24_09_summary')) == ['NL_D24_09_004'] and pg.evaluate("document.querySelector('#db [data-lock]').dataset.lock") == 'single' and pg.evaluate("document.querySelector('#db [data-task-card=SEA_CHEST] .cb-chip').innerText.trim()") == 'Marek' and c5['daylog']['25']['entry']['sc_stage1'] is True and c5['daylog']['25']['entry']['h2'] == 'TOOL_SECURED_RESOLVED', c5['daylog']['25']['entry'])
    assign(pg, 'CLAIRE', 'O25-RECV'); pg.click('#db [data-act="confirm"]'); scene(pg, 'outer_d25_radio'); saved_cp(pg, 'outer_d25_dispatched'); r1 = options(pg); shot(pg, 'II07_d25_radio_round1'); open_lines = shown(pg, 'outer_d25_04_call')
    ck('II 11:30, Claire holds the radio: the narration, Claire’s call, Northlight Ops; the passage was reviewed yesterday and has no reliable window, so Claire says the line approved for exactly that state; the first answers are "no specific window yet" and "tentative"',
       open_lines == [['NL_D25_04_002', 'narration'], ['NL_D25_04_003', 'claire'], ['NL_D25_04_004', 'northlight_ops'], ['XH_1130_ETA_CONSULT', 'claire']] and pg.evaluate("Voyage.content.dialogues.outer_d25_04_call.find(l => l.src === 'XH_1130_ETA_CONSULT').text") == 'We checked our progress yesterday, but we still don’t have a reliable arrival window to give Northlight.' and r1 == ['receiving_now', 'tentative'] and 'radio' not in camp(pg)['daylog']['25'], (open_lines, r1))
    pick(pg, 'receiving_now'); r2 = options(pg); shot(pg, 'II08_d25_radio_round2'); mid_lines = shown(pg, 'outer_d25_04_call')[4:]
    ck('II route B without a window: Claire states the Day 28 target only (a deadline, not an estimate); Ops cannot confirm a crew without a time; the lines about an unchecked run are not said (the run IS checked); then B1 / B2. Nothing is committed after one answer',
       mid_lines == [['NL_D25_04_025', 'claire'], ['NL_D25_04_060', 'northlight_ops']] and r2 == ['b1', 'b2'] and 'radio' not in camp(pg)['daylog']['25'], (mid_lines, r2))
    pick(pg, 'b1'); scene(pg, 'outer_d25_results'); saved_cp(pg, 'outer_d25_settled'); c6 = camp(pg)
    ck('II B1: Claire asks for a provisional slot, Ops holds it until tomorrow evening; after the call the narration and Claire’s line for a provisional hold. The call is one transaction with its operator, route, outcome and the estimate as it stood; ONE commitment is recorded',
       shown(pg, 'outer_d25_04_call')[6:] == [['NL_D25_04_033', 'claire'], ['NL_D25_04_034', 'northlight_ops']] and shown(pg, 'outer_d25_04_close') == [['NL_D25_04_051', 'narration'], ['NL_D25_04_054', 'claire']]
       and c6['daylog']['25']['radio'] == {'time': '11:30', 'actor': 'CLAIRE', 'first': 'RECEIVING_NOW', 'route': 'B', 'outcome': 'B1', 'arrangement': 'PROVISIONAL_HOLD', 'commitments': ['DAY26_ROSTER_CALLBACK'], 'eta_at_call': {'eta_work': 'DONE_BEFORE_TODAY', 'verified': False, 'window': None, 'rough': False}}
       and [c['id'] for c in c6['commitments'] if c['id'].startswith('DAY26')] == ['DAY26_ROSTER_CALLBACK'] and [e['outcome'] for e in events(pg, 'day_radio')] == ['B1'], (shown(pg, 'outer_d25_04_close'), c6['daylog']['25'].get('radio')))
    cx.close()                                                                                       # ── closed after the call and the settlement ──
    cx, pg, b, has = reopen(); c6r = camp(pg)
    rep = pg.evaluate(f"[{K}.commitRadio({{ first: 'TENTATIVE', second: '2' }}), {K}.commitRadio(null), {K}.commitSettlement('afternoon')].map(r => [r.status, r.reason])")
    ck('II closed and continued on Day 25: the results scene, the Campaign State identical: the call, its commitment and the settled work persist; the call and the settlement cannot be made again',
       b['mode'] == 'resume' and has and c6r == c6 and pg.evaluate(SCENE) == 'outer_d25_results' and rep == [['no_change', 'ALREADY_APPLIED']] * 3 and camp(pg) == c6 and not pg.errs, (b['mode'], pg.evaluate(SCENE), rep, pg.errs))
    board(pg, 'report_end'); shot(pg, 'II09_d25_results'); t6 = db_text(pg)
    ck('II D25-06: Marek’s line for the sea-chest finished with the filter already clean; the result page shows the sea-chest signed off; no delayed observation (Sam reported on Day 24), Sam’s record still listed',
       ids(shown(pg, 'outer_d25_06_results')) == ['NL_D25_06_004'] and pg.evaluate("[...document.querySelectorAll('#db [data-result]')].map(n => [n.dataset.result, n.dataset.outcome])") == [['SEA_CHEST', 'RESOLVED']] and pg.evaluate("[...document.querySelectorAll('#db [data-rec]')].map(n => n.dataset.rec)") == ['EV_D24_SAM_CARGO_NOTE'] and not any(x in t6 for x in ('{{', 'undefined', 'null')), (shown(pg, 'outer_d25_06_results'), t6[:200]))
    # The evening scene is a place at rest: its marker and the rest record that follows may be published as one save (then the
    # published cursor names the scene at rest, not the marker). Either way a newer generation exists here.
    g6 = status(pg)['generation']; pg.click('#db [data-act="go"]'); scene(pg, 'outer_d25_evening_bridge', rest=True)
    pg.wait_for_function("g => VoyageSave.status().state === 'SAVED' && VoyageSave.status().generation > g && [null, 'outer_d25_evening'].includes(VoyageSave.status().saved.checkpoint)", arg=g6, timeout=40000); shot(pg, 'II10_d25_evening')
    hs = pg.evaluate("[...document.querySelectorAll('#scene-motion [data-id]')].map(h => h.dataset.id).filter(x => /^outer_/.test(x))")
    # ── the Journal, after three restores ──
    j = jr_open(pg); shot(pg, 'II10b_journal_after_restore')
    ck('II JOURNAL after three restores: Day 25 and Day 24 above Day 23, each record once, in ship-time order with its time: Day 25 dispatch 09:00, the 11:30 call, its one commitment, the sea-chest result; Day 24: Jonas’s watch report 07:45 [final review R3] (archived, never opened by the player: the only record still "new"), the dispatch, Sam’s note 10:30 (already opened: not "new"), the noon reassignment 12:00, then the results at 14:00, 15:30, 16:15, 17:30',
       j['groups'][:3] == ['Day 25', 'Day 24', 'Day 23'] and [r[:2] for r in j['ext']] == [['c25:dispatch', '09:00'], ['c25:radio', '11:30'], ['c25:com:DAY26_ROSTER_CALLBACK', '11:30'], ['c25:res:SEA_CHEST:15:45', '15:45'],
         ['EV_D24_JONAS_D24', '07:45'], ['c24:dispatch', '09:00'], ['EV_D24_SAM_CARGO_NOTE', '10:30'], ['c24:noon', '12:00'], ['c24:res:SEA_CHEST:14:00', '14:00'], ['c24:res:D24-SWELL:15:30', '15:30'], ['c24:res:O24-ETA:16:15', '16:15'], ['c24:res:HOLD2:17:30', '17:30']]
       and len(set(r[0] for r in j['rows'])) == len(j['rows']) and [r[0] for r in j['ext'] if r[3]] == ['EV_D24_JONAS_D24'] and sum(1 for r in j['rows'] if r[0] == 'EV_D23_H2_CRATE_REFERENCE') == 1, (j['groups'], j['ext']))
    d_note = jr_pick(pg, 'EV_D24_SAM_CARGO_NOTE'); d_noon = jr_pick(pg, 'c24:noon'); d_sc = jr_pick(pg, 'c24:res:SEA_CHEST:14:00'); d_h2 = jr_pick(pg, 'c24:res:HOLD2:17:30'); d_eta = jr_pick(pg, 'c24:res:O24-ETA:16:15'); d_radio = jr_pick(pg, 'c25:radio'); d_com = jr_pick(pg, 'c25:com:DAY26_ROSTER_CALLBACK'); d_dis = jr_pick(pg, 'c25:dispatch'); shot(pg, 'II10c_journal_record')
    ck('II JOURNAL provenance and attribution: Sam’s note says who filed it, when and how he came to see it, with the approved text; the noon decision names the reassignment and points to the note it was decided on; results name who did the work (Marek for the filter stage and for Hold 2)',
       'Filed 10:30 · Sam, seen during the swell watch near Hold 2' in d_note and 'Crate H2-01 remains upright' in d_note and 'Marek leaves the sea-chest after the filter stage (signed 14:00) and goes to Hold 2 (14:10).' in d_noon and 'one reassignment' not in d_noon and 'Sam’s cargo note' in d_noon
       and 'Done by · Marek' in d_sc and 'cooling flow pending' in d_sc and 'Done by · Marek' in d_h2, (d_note[:160], d_noon, d_sc, d_h2))
    ck('II JOURNAL: finished work is not a verified estimate (the approved status, no figure); the call names its operator, what was arranged and the estimate as it stood at the call; the commitment names who promised it; the Day 25 dispatch shows the mandatory assignment',
       'Done by · Claire' in d_eta and 'Passage reviewed · Arrival window unavailable' in d_eta and 'On the radio · Claire' in d_radio and 'Provisional hold only; receiving crew not yet confirmed.' in d_radio and 'Arrival estimate at the call · Passage reviewed · Arrival window unavailable' in d_radio
       and 'Promised by · Claire' in d_com and 'Mandatory assignment · Marek' in d_dis and not any(x in (d_eta + d_radio + d_com + d_dis) for x in ('undefined', 'null', '{{', 'NaN')), (d_eta, d_radio, d_com, d_dis))
    jr_close(pg); ck('II JOURNAL reading changed nothing in the Campaign State and closing returns to the scene at rest', camp(pg) == c6 and st(pg)['hs'] and not pg.errs, pg.errs)
    pg.click('#scene-motion [data-id="outer_jonas_talk"]'); go(pg, lambda: len(shown(pg, 'outer_d25_07_jonas')) == 3 and not st(pg)['dlg'])
    ck('II D25-07: the evening Wheelhouse at rest with Jonas and the night log; Jonas’s two lines and the one for a day Marek spent under a lock', sorted(hs) == ['outer_jonas_talk', 'outer_night_log', 'outer_stairs_mess_eve'] and ids(shown(pg, 'outer_d25_07_jonas')) == ['NL_D25_07_010', 'NL_D25_07_011', 'NL_D25_07_012'], (hs, shown(pg, 'outer_d25_07_jonas')))
    pg.click('#scene-motion [data-id="outer_night_log"]'); scene(pg, 'outer_d25_log'); saved_cp(pg, 'outer_d25_log'); go(pg, lambda: len(shown(pg, 'outer_d25_08_log')) == 4 and not st(pg)['dlg']); pg.wait_for_timeout(1200); shot(pg, 'II11_d25_log_end'); end = pg.evaluate("document.getElementById('title').innerText.replace(/\\s+/g, ' ').trim()")
    ck('II D25-08: the log header, "provisional hold only", the Day 26 note for the roster callback (and not the "no callback promised" note), the closing line; then the end of this build: no arrival, no result; the commitments are still on record and Day 26 cannot be entered',
       ids(shown(pg, 'outer_d25_08_log')) == ['NL_D25_08_001', 'NL_D25_08_004', 'NL_D25_08_008', 'NL_D25_08_011'] and 'end of this build' in end.lower() and 'Day 26 is not part of this build' in end and status(pg)['saved']['checkpoint'] == 'outer_d25_log'
       and [c['id'] for c in camp(pg)['commitments'] if c['id'].startswith('DAY26')] == ['DAY26_ROSTER_CALLBACK'] and pg.evaluate(f"{K}.commitAdvance().reason") == 'PROTOTYPE_BOUNDARY' and not pg.errs, (shown(pg, 'outer_d25_08_log'), end, pg.errs))
    ck('II the whole voyage in the ledger, each transaction once, in order', [e['id'] for e in camp(pg)['ledger']] == ['handoff:24', 'd24:briefing:0745', 'd24:dispatch:morning', 'd24:watch:1030', 'd24:noon:decision', 'd24:handover:1400', 'd24:settle:afternoon', 'advance:25', 'd25:dispatch:morning', 'd25:radio:1130', 'd25:settle:afternoon'], [e['id'] for e in camp(pg)['ledger']])
    cx.close(); shutil.rmtree(prof, ignore_errors=True)

    # ══ PART III · the event nobody saw, in Chinese (no saving) ═════════════════════════════════════
    br = p.chromium.launch(); cx = context(br); pg = start(cx, lang='zh'); to_bridge(pg); day23(pg, 'C', False, 'OUTER_PELAGIC')
    scene(pg, 'outer_d24_walk_bridge', rest=True); pg.click('.hs[data-id="outer_board_d24"]'); board(pg)
    assign(pg, 'MAREK', 'SEA_CHEST'); pg.click('#db [data-act="confirm"]'); scene(pg, 'outer_d24_results'); board(pg, 'report_end'); shot(pg, 'III01_d24_results_zh'); h1 = camp(pg); t7 = db_text(pg)
    hidden = pg.evaluate(f"(() => {{ const a = {K}.active(); return [(a.world.events || []).map(e => e.id), JSON.stringify({K}.playerView()).includes('CRATE_SHIFT')]; }})()")
    said24 = pg.evaluate("Voyage.log.events.filter(e => e.type === 'line_shown' && /^outer_d24/.test(e.dialogue)).map(e => e.dialogue)")
    ck('III Sam left in Reserve, Marek on the sea-chest: the event happened in the hidden world and NOTHING shows it: no 10:30 scene, no 1B dialogue, no choice, the ordinary noon lines (1D), no record on the result page, nothing in the player’s view, the allowance unused',
       hidden == [['H2_CRATE_SHIFT_D24_1030'], False] and 'outer_d24_1030' not in enters(pg) and 'outer_d24_1400' not in enters(pg) and 'outer_d24_05_report' not in said24 and 'outer_d24_06_1b' not in said24 and ids(shown(pg, 'outer_d24_06_noon')) == ['NL_D24_06_035', 'NL_D24_06_036', 'NL_D24_06_038']
       and ids(shown(pg, 'outer_d24_08_results')) == ['NL_D24_08_025'] and pg.evaluate("document.querySelectorAll('#db [data-rec]').length") == 0 and h1['daylog']['24']['watch'] == {'time': '10:30', 'passage': None, 'report': None} and 'noon' not in h1['daylog']['24'] and h1['shared']['reassignment']['used'] is False
       and not any(x in t7 for x in ('H2-01', '粉笔', 'undefined', 'null', '{{')), (hidden, shown(pg, 'outer_d24_06_noon'), shown(pg, 'outer_d24_08_results')))
    jd = pg.evaluate(JR_DATA); jz = json.loads(jd)
    ck('III JOURNAL on Day 24, the event unseen: the records are Jonas’s watch report [final review R3], the dispatch and the sea-chest result only; no cargo note, no noon decision, nothing about the crate, the chalk line or the hold in any of them',
       [r['id'] for r in jz] == ['EV_D24_JONAS_D24', 'c24:dispatch', 'c24:res:SEA_CHEST:15:45'] and not any(x in jd for x in ('H2-01', '粉笔', 'CRATE', 'SHIFT', 'EV_D24_SAM', 'EV_D25', '货箱', 'undefined')), jd[:400])
    pg.click('#db [data-act="go"]'); scene(pg, 'outer_d25_morning'); board(pg); assign(pg, 'CAPTAIN', 'O25-RECV'); pg.click('#db [data-act="confirm"]'); scene(pg, 'outer_d25_radio'); r1 = options(pg); shot(pg, 'III02_d25_radio_captain_zh')
    said = "Voyage.log.events.filter(e => e.type === 'line_shown' && /^outer_d2[45]/.test(e.dialogue)).length"
    ck('III Day 24’s evening and Day 25’s morning say nothing of it either; Marek is locked to Hold 2. At 11:30 the Captain holds the radio alone: the narration, the Captain’s own call, Ops, and the narration for an estimate never started; Claire does not speak',
       ids(shown(pg, 'outer_d24_09_summary')) == ['NL_D24_09_004'] and shown(pg, 'outer_d25_04_call') == [['NL_D25_04_002', 'narration'], ['NL_D25_04_003', 'captain'], ['NL_D25_04_004', 'northlight_ops'], ['NL_D25_04_010', 'narration']] and r1 == ['receiving_now', 'tentative']
       and camp(pg)['daylog']['25']['dispatch']['lock'] == {'state': 'LOCKED_SINGLE', 'due': ['HOLD2'], 'chosen': 'HOLD2'} and 'EV_D25_H2_DELAYED_OBSERVATION' not in json.dumps(camp(pg)), shown(pg, 'outer_d25_04_call'))
    name = pg.evaluate("Voyage.i18n.zh.dialogues.outer_d25_04_call.map(l => l.as || null).slice(0, 4)")
    pick(pg, 'tentative'); r2 = options(pg); pick(pg, 'c2'); scene(pg, 'outer_d25_results'); board(pg, 'report_end'); shot(pg, 'III03_d25_results_delayed_zh'); h2 = camp(pg)
    ck('III TENTATIVE → C; "no check-in promised" = C2: the Captain’s lines only, no commitment; after the call the Captain’s narration for "no arrangement"',
       r2 == ['c1', 'c2'] and shown(pg, 'outer_d25_04_call')[4:] == [['NL_D25_04_043', 'captain'], ['NL_D25_04_044', 'northlight_ops'], ['NL_D25_04_049', 'captain'], ['NL_D25_04_050', 'northlight_ops']] and shown(pg, 'outer_d25_04_close') == [['NL_D25_04_051', 'narration'], ['NL_D25_04_057', 'narration']]
       and h2['daylog']['25']['radio']['outcome'] == 'C2' and h2['daylog']['25']['radio']['actor'] == 'CAPTAIN' and not [c for c in h2['commitments'] if c['id'].startswith('DAY26')] and name == [None, None, '船长', 'Northlight 研究站'], (shown(pg, 'outer_d25_04_call')[4:], shown(pg, 'outer_d25_04_close'), name))
    ck('III DELAYED DISCOVERY in play: after Marek’s real Hold 2 work, his line "H2-01 isn’t quite where Sam marked it" comes first, then his line for Hold 2 braced with the sea-chest behind them; the observation is filed once and listed on the result page; Day 24’s record is unchanged',
       ids(shown(pg, 'outer_d25_06_results')) == ['NL_D25_06_010', 'NL_D25_06_002'] and sum(1 for e in h2['knowledge']['evidence'] if e['id'] == 'EV_D25_H2_DELAYED_OBSERVATION') == 1 and pg.evaluate("[...document.querySelectorAll('#db [data-rec]')].map(n => n.dataset.rec)") == ['EV_D25_H2_DELAYED_OBSERVATION']
       and h2['daylog']['24'] == dict(h1['daylog']['24'], closed=True, settled=True) and h2['cores']['HOLD2']['resolved'] is True, (shown(pg, 'outer_d25_06_results'), h2['daylog']['24'].keys()))
    pg.click('#db [data-rec="EV_D25_H2_DELAYED_OBSERVATION"]'); pg.wait_for_function(NOTE_OPEN, timeout=8000); pg.wait_for_timeout(400); nz = pg.evaluate(NOTE_TEXT); shot(pg, 'III04_d25_delayed_note_zh'); close_note(pg)
    ck('III the record in Chinese says what was seen and no more: not aligned with the Day 23 mark, time of movement unknown, no conclusion about the instruments; no measurement', '实际移动时间未知' in nz and '第 23 天' in nz and '毫米' not in nz and 'mm' not in nz, nz)
    pg.click('#db [data-act="go"]'); scene(pg, 'outer_d25_evening_bridge', rest=True)
    j = jr_open(pg); new0 = [r[0] for r in j['ext'] if r[3]]; dd = jr_pick(pg, 'EV_D25_H2_DELAYED_OBSERVATION'); j2 = jr_again(pg); dh = jr_pick(pg, 'c25:res:HOLD2:15:45'); dr = jr_pick(pg, 'c25:radio'); shot(pg, 'III05_journal_delayed_zh'); jr_close(pg)
    ck('III JOURNAL on Day 25 in Chinese: Marek’s observation is filed under Day 25 at the time of his work (it was opened on the result page, so it is not marked new); Day 24 still has no cargo note and no noon decision (Jonas’s watch report is there, archived and never opened: the only "new" record)',
       j['groups'][:3] == ['第 25 天', '第 24 天', '第 23 天'] and [r[:2] for r in j['ext']] == [['c25:dispatch', '09:00'], ['c25:radio', '11:30'], ['EV_D25_H2_DELAYED_OBSERVATION', '15:45'], ['c25:res:HOLD2:15:45', '15:45'], ['EV_D24_JONAS_D24', '07:45'], ['c24:dispatch', '09:00'], ['c24:res:SEA_CHEST:15:45', '15:45']] and new0 == ['EV_D24_JONAS_D24'], (j['groups'], j['ext'], new0))
    ck('III JOURNAL: the observation names Marek, Day 25 and tool work as its provenance and says the time of movement is unknown; the Hold 2 result names Marek and links the observation; the call was the Captain’s, promised nothing, with the passage never reviewed; no commitment record exists',
       '15:45 归档 · Marek，在 2 号货舱做工具加固时看到' in dd and '实际移动时间未知' in dd and '执行 · Marek' in dh and 'Marek 的观察记录' in dh and '通话人 · Captain' in dr and '航程尚未核对' in dr and not any(r[0].startswith('c25:com:') for r in j['ext']) and j2['ext'] == j['ext'], (dd[:120], dh, dr))
    pg.click('#scene-motion [data-id="outer_night_log"]'); scene(pg, 'outer_d25_log'); go(pg, lambda: len(shown(pg, 'outer_d25_08_log')) == 4 and not st(pg)['dlg'])
    ck('III the log after a call that promised nothing: "contact made, no arrangement" and the note that no callback was promised; no page errors', ids(shown(pg, 'outer_d25_08_log')) == ['NL_D25_08_001', 'NL_D25_08_005', 'NL_D25_08_010', 'NL_D25_08_011'] and not pg.errs, (shown(pg, 'outer_d25_08_log'), pg.errs))
    ap = pg.evaluate("""(() => { const flat = ls => ls.flatMap(l => l.choice ? l.choice.flatMap(o => flat(o.then || [])) : [l]), en = flat(Voyage.content.dialogues.outer_d25_04_call), zh = Voyage.i18n.zh;
      const zflat = ls => ls.flatMap(l => l.choice ? Object.values(l.choice).flatMap(o => zflat(o.then || [])) : [l]), z = zflat(zh.dialogues.outer_d25_04_call);
      return { req: en.filter(l => l.src === 'XH_1130_ETA_REQUEST').map(l => [l.who, (l.if || []).join(' '), l.text]), zreq: en.map((l, i) => l.src === 'XH_1130_ETA_REQUEST' ? z[i].text : null).filter(Boolean), zcon: en.map((l, i) => l.src === 'XH_1130_ETA_CONSULT' ? z[i].text : null).filter(Boolean),
        placeholders: en.filter(l => l.placeholder).length, status: [Voyage.content.prompts.outer_d24_res_eta_logged, zh.prompts.outer_d24_res_eta_logged], digits: /[0-9]/.test(en.filter(l => /^XH_/.test(l.src || '')).map(l => l.text).join('')) }; })()""")
    REQ = 'Northlight, we’ve checked our progress, but we still can’t give you a reliable arrival window. We’d like to request a provisional arrangement for now. Over.'
    ck('III the approved wording for "passage reviewed, no reliable window" (11-30): the provisional request is said by whoever holds the radio, only in that state, in both languages; the Passage Log status reads as approved; no placeholder line is left in the call and none of these lines names a figure',
       ap['req'] == [['claire', 'state:recv=CLAIRE state:etacall=DONE_BEFORE_TODAY', REQ], ['captain', 'state:recv=CAPTAIN state:etacall=DONE_BEFORE_TODAY', REQ]] and ap['zreq'] == ['Northlight，我们已经核对过航程进度，但目前还无法提供可靠的到港时间窗。我们希望先做一个暂定安排。完毕。'] * 2
       and ap['zcon'] == ['昨天我们已经核对过航程了，但目前还是没有一个足够可靠的到港时间窗可以报给 Northlight。'] and ap['placeholders'] == 0 and ap['status'] == ['Passage reviewed · Arrival window unavailable', '航程已核对 · 到港时间窗尚未确定'] and not ap['digits'], ap)
    cx.close()

    # ══ PART IV · the Reserve arrangement through the real board (no saving) ═════════════════════════
    cx = context(br); pg = start(cx); to_bridge(pg); day23(pg, 'C', False, 'OUTER_PELAGIC')
    scene(pg, 'outer_d24_walk_bridge', rest=True); pg.click('.hs[data-id="outer_board_d24"]'); board(pg); assign(pg, 'MAREK', 'SEA_CHEST')
    ARRB = "(() => { const b = document.querySelector('#db [data-arr=\"SAM_RESERVE_PASSAGE\"]'); return b ? [b.getAttribute('aria-pressed'), b.innerText.trim()] : null; })()"
    a0 = pg.evaluate(ARRB); assign(pg, 'SAM', 'D24-SWELL'); a1 = pg.evaluate(ARRB); pg.click('#db [data-remove="SAM"]'); pg.wait_for_timeout(200); a2 = pg.evaluate(ARRB)
    pg.click('#db [data-arr="SAM_RESERVE_PASSAGE"]'); pg.wait_for_timeout(200); a3 = pg.evaluate(ARRB); shot(pg, 'IV01_board_reserve_arrangement')
    ck('IV on the Day 24 board the arrangement is offered under Reserve while Sam is unassigned, NOT selected by default; it disappears when Sam is given a task and comes back unselected; pressing it selects it',
       a0 == ['false', 'Ask Sam to pass the Hold 2 companionway this morning'] and a1 is None and a2 == a0 and a3[0] == 'true', (a0, a1, a2, a3))
    pg.click('#db [data-act="confirm"]'); scene(pg, 'outer_d24_1030'); o1 = options(pg); c = camp(pg)
    ck('IV confirmed with it: Sam stays in Reserve with his primary assignment unused; at 10:30 his passage is on record and he reports with the approved Reserve-passage line (not the swell-watch one)',
       ids(shown(pg, 'outer_d24_05_report')) == ['NL_D24_05_001', 'NL_D24_05_009', 'NL_D24_05_003'] and c['crew']['SAM']['days']['24']['primary_used'] is False and c['daylog']['24']['dispatch']['arrangements'] == ARR and c['daylog']['24']['watch']['passage']['basis'] == 'RESERVE_PASSAGE'
       and c['daylog']['24']['watch']['report']['source'] == 'RESERVE_PASSAGE' and [e['arrangements'] for e in events(pg, 'day_dispatch')] == [['SAM_RESERVE_PASSAGE']], (shown(pg, 'outer_d24_05_report'), c['daylog']['24']['watch']))
    pick(pg, 'dismiss'); scene(pg, 'outer_d24_noon'); o2 = options(pg); pick(pg, 'keep'); scene(pg, 'outer_d24_results'); board(pg, 'report_end'); c2 = camp(pg)
    ck('IV the card was dismissed: it is filed all the same and noon is branch 1B; KEEP: Marek finishes the sea-chest (16:15), the allowance is not used; Sam did no work and the swell task was not done by the passage',
       o2 == ['keep', 'reassign'] and ids(shown(pg, 'outer_d24_06_1b'))[-3:] == ['NL_D24_06_023', 'NL_D24_06_024', 'NL_D24_06_025'] and ids(shown(pg, 'outer_d24_08_results')) == ['NL_D24_08_026', 'NL_D24_08_027', 'NL_D24_08_028']
       and [[r['time'], r['task']] for r in c2['daylog']['24']['results']] == [['16:15', 'SEA_CHEST']] and c2['shared']['reassignment']['used'] is False and c2['ops']['D24-SWELL']['status'] != 'DONE' and c2['shared']['morale'] == c['shared']['morale'], (o2, shown(pg, 'outer_d24_08_results'), c2['daylog']['24']['results']))
    j = jr_open(pg); isnew = [r[3] for r in j['ext'] if r[0] == 'EV_D24_SAM_CARGO_NOTE']; dd = jr_pick(pg, 'c24:dispatch'); dn = jr_pick(pg, 'EV_D24_SAM_CARGO_NOTE'); j2 = jr_again(pg); isnew2 = [r[3] for r in j2['ext'] if r[0] == 'EV_D24_SAM_CARGO_NOTE']; shot(pg, 'IV02_journal_reserve_passage')
    pg.click('#cb-journal [data-jview="cards"]'); pg.wait_for_timeout(700); shot(pg, 'IV02b_journal_card_faces')
    face = pg.evaluate("""(async () => { const a = VoyageCards.art('EV_D24_SAM_CARGO_NOTE'), b = document.querySelector('#cb-journal .jr-card[data-jrec="EV_D24_SAM_CARGO_NOTE"]'), im = new Image(); im.src = a ? a.src : 'x';
      const loaded = await new Promise(r => { im.onload = () => r([im.naturalWidth, im.naturalHeight]); im.onerror = () => r(null); });
      return { art: a, loaded, inGrid: !!b, plain: b ? b.classList.contains('is-plain') : null, shared: VoyageCards.art('EV_HOLD2_TAG').src, none: [VoyageCards.art('EV_D25_H2_DELAYED_OBSERVATION'), VoyageCards.art('EV_D23_H2_CRATE_REFERENCE')] }; })()""")
    ck('IV CARD FACE [11-30]: Sam’s cargo note has the supplied card face (an Outer Pelagic picture under assets/images/route-outer/, 640 × 826, it loads); the Journal’s card view shows it instead of the plain paper card; shared cards keep their own faces; records with no supplied picture stay plain paper',
       face['art'] and face['art']['src'] == 'assets/images/route-outer/sam_cargo_note.webp' and face['loaded'] == [640, 826] and face['inGrid'] and face['plain'] is False and face['shared'] == 'assets/images/evidence/hold2_record.webp' and face['none'] == [None, None], face)
    pg.click('#cb-journal [data-jview="list"]'); pg.wait_for_timeout(300); jr_close(pg)
    ck('IV JOURNAL: the dismissed note is archived and marked new (archived is not opened); the dispatch record shows the arrangement as "not an assignment"; the note’s provenance is the arranged passage; opening it in the Journal is what marks it opened',
       isnew == [True] and 'Sam · Asked while in Reserve: pass the Hold 2 companionway this morning (not an assignment)' in dd and 'Filed 10:30 · Sam, seen while passing the Hold 2 companionway, as asked' in dn and isnew2 == [False]
       and [(e['id'], e['where'], e['first']) for e in events(pg, 'day_evidence_opened')] == [('EV_D24_SAM_CARGO_NOTE', 'journal', True)] and camp(pg) == c2 and not pg.errs, (isnew, dd, dn[:120], isnew2, pg.errs))
    cx.close(); br.close()
print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
