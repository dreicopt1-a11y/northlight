"""Final source review corrections (2026-11-30): R1 the Northern Star appointment is closed, R2 the 14:00 filter-stage
signing, R3 Jonas's watch record.

PART I · ONE VOYAGE, PLAYED, WITH REAL SAVES (plan C on Day 23: Claire made the 06:30 appointment; Outer Pelagic):
  the Day 24 marker still has the appointment PENDING; the browser is closed during Jonas's report and continued; when
  the report has been given, his record is filed once and the appointment is MISSED (its window passed, nothing was
  received); Day 23's own state is untouched; the Journal has the record (archived, not opened; then opened by the
  player); closed and continued again: all of it is restored and nothing happens twice.
PART II · THE RULES, on copies of that voyage's state (isolated controllers; the live state is never touched):
  R1/R3 a voyage WITHOUT the appointment gets none; another route, another day, an unknown name are refused; the
  transaction's scope; R2 the stage signing and the settlement settle the filter stage exactly once, whether the
  signing ran (new) or the state was saved before it existed (settled directly); KEEP and "no noon decision" have no
  handover; the stage is never signed after the settlement.
The played 14:00 handover with a save restored at its checkpoint, the results page and its ship time are in
tests/day24_dynamic.py (Part II, "R2"). Not covered: the inner route, sound, real screens."""
import json, pathlib, shutil, tempfile
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
_p = (HERE / 'photography.py').read_text(encoding='utf-8'); exec(_p[_p.index('_s3 = '):_p.index('\nwith sync_playwright() as p:')])
R = []
SHOTS = OUT / 'final_review'; SHOTS.mkdir(parents=True, exist_ok=True)
JN, APPT = 'EV_D24_JONAS_D24', 'commit_radio'
D23 = "JSON.stringify({ d23: VoyageDays.S.d23, persistent: Voyage.persistent })"
def appt(c): return next((x for x in c['commitments'] if x['id'] == APPT), None)
def jon(c): return [e for e in c['knowledge']['evidence'] if e['id'] == JN]
JREC = """(() => { VoyageDays.openJournal('hud'); const s = document.getElementById('cb-journal'); if (!s.querySelector('[data-jtab="records"]').classList.contains('is-on')) s.querySelector('[data-jtab="records"]').click();
  return { rows: [...s.querySelectorAll('.jr-row')].map(b => [b.dataset.jrec, b.querySelector('.jr-time').innerText.trim(), !!b.querySelector('.is-new')]), groups: [...s.querySelectorAll('.jr-day')].map(n => n.innerText.trim()) }; })()"""
PICK = """id => { document.querySelector('#cb-journal [data-jrec="' + id + '"]').click(); const d = document.querySelector('#cb-journal .jr-detail'), f = d.querySelector('.jr-face image');
  return { kind: d.querySelector('.jr-kind').innerText, face: f ? f.getAttribute('href') : null, text: d.innerText.replace(/\\s+/g, ' ').trim() }; }"""
def jclose(pg): pg.keyboard.press('Escape'); pg.wait_for_function("document.getElementById('cb-journal').hidden", timeout=8000); pg.wait_for_timeout(300)
RULES = r"""(() => { const K = VoyageCampaign, J = JSON.stringify, C = o => JSON.parse(J(o)), o = {};
  const S = K.active(), m = Voyage.content.meta.morale, bounds = { min: m.min, max: m.max }, mk = base => K.isolatedController(base, { bounds });
  const b = r => [r.ok, r.status, r.reason, r.txn], led = st => st.ledger.map(e => e.id), P = (...pairs) => ({ assignments: pairs.map(([crew, task]) => ({ crew, task })) });
  // the state as it was handed off, before the morning report (this voyage's live state already has it: take it out again on a copy)
  const base = C(S); base.ledger = base.ledger.filter(e => e.id === 'handoff:24' || e.type === 'PHOTO'); base.knowledge.evidence = base.knowledge.evidence.filter(e => e.id !== 'EV_D24_JONAS_D24');
  base.commitments.forEach(c => { if (c.id === 'commit_radio') { c.status = 'PENDING'; delete c.closed; } });
  Object.keys(base.crew).forEach(k => { const d = base.crew[k].days['24']; Object.assign(d, { current_task: null, primary_used: false }); delete d.interrupted_from; });
  base.daylog['24'] = Object.assign(C(S.daylog['24']), { dispatch: null, results: [], settled: false }); delete base.daylog['24'].watch; delete base.daylog['24'].noon; delete base.world.events;
  base.cores = C(S0.cores); base.ops = C(S0.ops); base.shared = C(S0.shared); base.knowledge = Object.assign(C(S0.knowledge), { evidence: S0.knowledge.evidence.filter(e => e.id !== 'EV_D24_JONAS_D24') });
  o.baseValid = K.validate(base, { bounds }); o.basePending = base.commitments.map(c => [c.id, c.status]);
  // R1 + R3 with the appointment
  { const c = mk(base), r = c.briefing('OUTER_D24_0745'), a = c.read(), again = c.briefing('OUTER_D24_0745');
    const rest = x => { const y = C(x); y.commitments = null; y.knowledge.evidence = null; y.ledger = null; return J(y); };
    o.with = { r: b(r), again: b(again), led: led(a), appt: a.commitments.find(x => x.id === 'commit_radio'), before: base.commitments.find(x => x.id === 'commit_radio'), ev: a.knowledge.evidence.filter(e => !base.knowledge.evidence.some(x => x.id === e.id)),
      restSame: rest(a) === rest(base), valid: K.validate(a, { bounds }).ok, sameAfter: J(c.read()) === J(a), d24: J(a.daylog['24']) === J(base.daylog['24']), view: J(c.playerView().commitments.find(x => x.id === 'commit_radio')) }; }
  // a voyage that never made the appointment
  { const n = C(base); n.commitments = []; const c = mk(n), r = c.briefing('OUTER_D24_0745'), a = c.read();
    o.without = { r: b(r), commitments: a.commitments, jonas: a.knowledge.evidence.filter(e => e.id === 'EV_D24_JONAS_D24').length, valid: K.validate(a, { bounds }).ok }; }
  // an appointment that is not this one (another day): left alone
  { const n = C(base); n.commitments.forEach(c => { c.day = 25; }); const c = mk(n); c.briefing('OUTER_D24_0745'); o.otherDay = c.read().commitments.map(x => [x.id, x.status, 'closed' in x]); }
  // refusals
  { const c = mk(base); o.unknown = [b(c.briefing('NOPE')), b(c.briefing()), b(c.briefing({ day: 24 }))]; o.unknownSame = J(c.read()) === J(base);
    const inner = C(base); inner.voyage.route.id = 'SHERRARD_SOUND'; const ci = K.validate(inner, { bounds }).ok ? mk(inner) : null; o.inner = ci ? [b(ci.briefing('OUTER_D24_0745')), J(ci.read()) === J(inner)] : 'state-not-valid'; }
  // forged states
  { const bad = f => { const x = C(base); f(x); return K.validate(x, { bounds }).ok; };
    o.forged = { missedNoTxn: bad(x => { x.commitments[0].status = 'MISSED'; }), kept: bad(x => { x.commitments[0].status = 'KEPT'; }), jonasNoTxn: bad(x => { x.knowledge.evidence.push({ id: 'EV_D24_JONAS_D24', type: 'EVIDENCE', origin: 'WATCH', phase: null, place: 'WHEELHOUSE', t: null, day: 24, time: '07:45', actor: 'JONAS', source: 'NIGHT_WATCH', reference: null, observed_at: '03:00' }); }),
      txnNoJonas: bad(x => { x.ledger.push({ id: 'd24:briefing:0745', type: 'BRIEFING', day: 24 }); }), handoverDay25: bad(x => { x.ledger.push({ id: 'd25:handover:1400', type: 'STAGE_HANDOVER', day: 24 }); }) }; }
  // R2: branch 1B, the reassignment
  { const run = sign => { const c = mk(base); c.briefing('OUTER_D24_0745'); const d = c.dispatch('morning', P(['SAM', 'D24-SWELL'], ['MAREK', 'SEA_CHEST'])); const w = c.watch('OFFSHORE_ROLL_D24'); const n = c.noon('REASSIGN');
      const pre = c.read(), hs = sign ? [b(c.stageHandover()), b(c.stageHandover())] : null, mid = c.read(), s = c.settle('afternoon'), late = b(c.stageHandover()), a = c.read();
      return { d: b(d), w: b(w), n: b(n), hs, late, pre, mid, a, s: b(s) }; };
    const A = run(true), B = run(false), f = st => st.cores.SEA_CHEST.stages.find(x => x.id === 'CLEAN_FILTER'), g = st => st.cores.SEA_CHEST.stages.find(x => x.id === 'CHECK_COOLING_FLOW');
    const but = (x, keys) => { const y = C(x); keys.forEach(k => { const p = k.split('.'); let t = y; p.slice(0, -1).forEach(q => { t = t[q]; }); t[p[p.length - 1]] = null; }); return J(y); };
    o.r2 = { setup: [A.d, A.w, A.n], hs: A.hs, preFilter: f(A.pre).state, midFilter: f(A.mid), midCooling: g(A.mid).state, midCore: [A.mid.cores.SEA_CHEST.lifecycle, A.mid.cores.SEA_CHEST.resolved === true, A.mid.cores.SEA_CHEST.remaining, A.mid.cores.SEA_CHEST.resolution_basis],
      scopeOnly: but(A.mid, ['cores.SEA_CHEST', 'ledger']) === but(A.pre, ['cores.SEA_CHEST', 'ledger']), midResults: A.mid.daylog['24'].results.length, midValid: K.validate(A.mid, { bounds }).ok, allowance: [A.pre.shared.reassignment.used, A.mid.shared.reassignment.used, A.a.shared.reassignment.used], noon: J(A.mid.daylog['24'].noon) === J(A.pre.daylog['24'].noon),
      settle: A.s, late: A.late, endFilter: J(f(A.a)) === J(f(A.mid)), rows: A.a.daylog['24'].results.map(x => [x.time, x.task, x.stages, x.outcome]), ledA: led(A.a), valid: K.validate(A.a, { bounds }).ok,
      legacy: { ledB: led(B.a), sameCores: J(B.a.cores) === J(A.a.cores), sameResults: J(B.a.daylog['24'].results) === J(A.a.daylog['24'].results), late: B.late, valid: K.validate(B.a, { bounds }).ok, preFilter: f(B.mid).state } };
    // Day 25 after either: the same entry and lock
    const adv = x => { const c = mk(x); c.advance(); const y = c.read(); return [y.daylog['25'].entry.sc_stage1, y.daylog['25'].entry.sc_resolved, VoyageTasks.lockState(y).state]; }; o.r2.day25 = [adv(A.a), adv(B.a)];
    // KEEP, and no noon decision at all
    const k = mk(base); k.dispatch('morning', P(['SAM', 'D24-SWELL'], ['MAREK', 'SEA_CHEST'])); k.watch('OFFSHORE_ROLL_D24'); k.noon('KEEP'); o.r2.keep = b(k.stageHandover()); const ks = J(k.read()); k.settle('afternoon'); o.r2.keepRows = k.read().daylog['24'].results.map(x => [x.time, x.task, x.stages, x.outcome]); o.r2.keepSame = ks.length > 0;
    const q = mk(base); q.dispatch('morning', P(['MAREK', 'HOLD2'])); o.r2.noNoon = b(q.stageHandover()); const e = mk(base); o.r2.early = b(e.stageHandover()); }
  o.liveSame = J(K.active()) === J(S);
  return o; })()"""

with sync_playwright() as p:
    prof = tempfile.mkdtemp(prefix='northlight-fr-')
    def launch(): cx = p.chromium.launch_persistent_context(prof, viewport={'width': 1440, 'height': 900}, reduced_motion='reduce'); cx.add_init_script(FAULT); return cx
    def reopen():
        cx = launch(); pg = page(cx); b = boot(pg); has = pg.evaluate("!!document.querySelector('.start-card [data-sv=\"continue\"]')")
        if has: pg.click('.start-card [data-sv="continue"]'); pg.wait_for_function("Voyage.state.started === true", timeout=60000); pg.wait_for_timeout(1200)
        return cx, pg, b, has
    cx = launch(); put(cx, {}, {'voyage.d23.world': json.dumps({'mode': 'fixed', 'seed': '12345', 'hold2': 'LATENT_SLACK'})})
    pg = page(cx); prologue_to_day23(pg); day23(pg, 'C', False, 'OUTER_PELAGIC'); saved_cp(pg, 'd24_outer_open'); c0 = camp(pg); e0 = env_of(prod(pg)); d23_0 = pg.evaluate(D23)
    pg.evaluate(f"window.S0 = {K}.active()")
    ck('1 after Day 23 (Claire arranged the 06:30 check-in) and the handoff: the appointment exists and is PENDING (Day 24, 06:30, F/V Northern Star, made on Day 23 by Claire); no watch record is filed yet; the Day 24 marker saves exactly that; SaveGame version 1, Campaign Schema 5',
       appt(c0) is not None and appt(c0)['status'] == 'PENDING' and (appt(c0)['day'], appt(c0)['time'], appt(c0)['with']) == (24, '06:30', 'F/V Northern Star') and appt(c0)['source'] == {'task': 'MF_RADIO', 'day': 23, 'by': 'CLAIRE'} and 'closed' not in appt(c0) and jon(c0) == []
       and [e['id'] for e in c0['ledger']] == ['handoff:24'] and e0['campaign'] == c0 and e0['save_version'] == 1 and c0['version'] == 6, (appt(c0), [e['id'] for e in c0['ledger']]))
    scene(pg, 'outer_d24_handover'); saved_cp(pg, 'outer_d24_handover'); c1 = camp(pg); cx.close()                # ── closed while Jonas is reporting ──
    ck('2 07:45, Jonas has begun his report and has not finished it: nothing is filed and the appointment is still PENDING (the record follows the report, it does not run ahead of it)', jon(c1) == [] and appt(c1)['status'] == 'PENDING' and [e['id'] for e in c1['ledger']] == ['handoff:24'], (appt(c1), jon(c1)))
    cx, pg, b, has = reopen(); c1r = camp(pg); at_rest(pg, 'outer_d24_walk_bridge'); c2 = camp(pg); said = [e for e in pg.evaluate("Voyage.log.events.filter(e => e.type === 'line_shown' && e.dialogue === 'outer_d24_02_jonas').map(e => e.src || e.line || null)")]
    ev = events(pg, 'day_briefing'); J2 = jon(c2); A2 = appt(c2)
    ck('3 closed there and continued: the state comes back as saved (PENDING, no record); Jonas’s report is given again and THEN, once: one transaction d24:briefing:0745, one log entry',
       b['mode'] == 'resume' and has and c1r == c1 and [e['id'] for e in c2['ledger']] == ['handoff:24', 'd24:briefing:0745'] and len(ev) == 1 and ev[0]['filed'] == [JN] and ev[0]['appointments_missed'] == [APPT] and ev[0]['txn'] == 'd24:briefing:0745' and not pg.errs, ([e['id'] for e in c2['ledger']], ev, pg.errs))
    ck('3 R3 Jonas’s watch record is filed once: EV_D24_JONAS_D24, by Jonas, from the night watch, reported Day 24 07:45, observed about 03:00, in the wheelhouse; it carries no measurement and no reference to any other record',
       J2 == [{'id': JN, 'type': 'EVIDENCE', 'origin': 'WATCH', 'phase': None, 'place': 'WHEELHOUSE', 't': None, 'day': 24, 'time': '07:45', 'actor': 'JONAS', 'source': 'NIGHT_WATCH', 'reference': None, 'observed_at': '03:00'}], J2)
    ck('3 R1 the appointment that existed is MISSED: closed on Day 24 at 07:45, its 06:30 window passed and no report received; who made it, when and with whom are unchanged; it is the same single record',
       A2 == dict(appt(c0), status='MISSED', closed={'day': 24, 'time': '07:45', 'window': '06:30', 'basis': 'WINDOW_PASSED_NO_REPORT_RECEIVED'}) and len(c2['commitments']) == len(c0['commitments']), A2)
    rest = lambda c: json.dumps({k: v for k, v in dict(c, commitments=None, ledger=None, knowledge=dict(c['knowledge'], evidence=None)).items()}, sort_keys=True)
    flat = json.dumps(c2)
    ck('3 nothing else changed and nothing was invented: apart from the commitments, the filed records and the ledger the Campaign State is identical to the handoff; no Northern Star report, reading or weather value exists anywhere in it (the only new record is Jonas’s); Day 23’s own state and what Day 23 stored are byte-identical',
       rest(c2) == rest(c0) and [e['id'] for e in c2['knowledge']['evidence'] if e not in c0['knowledge']['evidence']] == [JN] and not any(x in flat for x in ('NORTHERN_STAR_REPORT', 'EV_D24_NORTHERN', 'swell_m', 'barometer')) and pg.evaluate(D23) == d23_0 and c2['shared'] == c0['shared'] and c2['cores'] == c0['cores'], [e['id'] for e in c2['knowledge']['evidence']][-3:])
    j = pg.evaluate(JREC); pg.wait_for_timeout(400); row = next((r for r in j['rows'] if r[0] == JN), None); opened0 = pg.evaluate(f"!!Voyage.state.flags.opened_{JN}"); n_open0 = len(events(pg, 'day_evidence_opened'))
    d = pg.evaluate(PICK, JN); pg.wait_for_timeout(500); shot(pg, '01_journal_jonas_record'); opened1 = pg.evaluate(f"!!Voyage.state.flags.opened_{JN}"); ev_open = events(pg, 'day_evidence_opened'); j2 = pg.evaluate(JREC.replace("VoyageDays.openJournal('hud'); ", '')); row2 = next(r for r in j2['rows'] if r[0] == JN)
    allrows = ' '.join(pg.evaluate("VoyageJournalExt.records().map(r => JSON.stringify(r)).join(' ')").split()); jclose(pg)
    ck('4 R3 the Journal has the record under Day 24 at 07:45, as evidence. ARCHIVED IS NOT OPENED: before the player opens it it is marked new, no "opened" flag and no opening is logged; opening it in the Journal sets the flag and logs one opening by the player; then it is no longer new',
       j['groups'][0].startswith('Day 24') and row is not None and row[1] == '07:45' and row[2] is True and opened0 is False and n_open0 == 0 and opened1 is True and [(e['id'], e['first']) for e in ev_open] == [(JN, True)] and row2[2] is False and d['kind'].upper() == 'EVIDENCE', (row, opened0, ev_open, row2))
    ck('4 R3 what the record says is his surface observation only: quiet watch, about 03:00 the short chop lengthened into a steady swell, nothing sharp; filed 07:45 by Jonas, reported at the morning handover, seen from the wheelhouse on the night watch. No measurement, nothing about the engine; the supplied picture is its card face',
       all(x in d['text'] for x in ('Jonas’s night watch report', 'Quiet watch. Around 03:00 the short chop lengthened into a steady swell. Nothing sharp.', 'Filed 07:45 · Jonas', 'reported at the morning handover', 'about 03:00')) and not any(x in d['text'] for x in ('Engine', 'engine', ' mm', ' m ', 'knots', 'hPa', 'Northern Star', '{{', 'undefined')) and d['face'] == 'assets/images/route-outer/jonas_night_watch.webp', d)
    ck('4 R1 the Journal shows no Northern Star report for Day 24 and no record claims one was received (DEC-05 stays gated)', 'Northern Star' not in allrows and 'EV_D24_NORTHERN' not in allrows and not any(r[0].startswith('c24:com') for r in j['rows']), [r[0] for r in j['rows']][:4])
    zh = pg.evaluate("(() => { const n = VOYAGE_I18N.zh.notes.outer_d24_jonas_watch_note; return [n.title, n.heading, n.text]; })()")
    ck('4 Chinese mirror of the record: title, heading and the same observation', zh == ['Jonas 的夜班报告', '驾驶台 · 夜间值班 · Jonas · 第 24 天 07:45 报告', '观察到\n值班安静。凌晨三点前后，短碎浪拉成了长涌浪，没有突兀的晃动。'], zh)
    g0 = status(pg)['generation']; hop(pg, 'outer_stairs_mess', 'outer_d24_walk_mess'); back(pg, 'outer_d24_walk_bridge'); saved_here(pg, g0); e2 = env_of(prod(pg)); c2b = camp(pg); cx.close()   # ── closed after the report ──
    cx, pg, b, has = reopen(); at_rest(pg, pg.evaluate(SCENE)); c3 = camp(pg); rep = pg.evaluate(f"[{K}.commitBriefing('OUTER_D24_0745'), {K}.commitBriefing('OUTER_D24_0745')].map(r => [r.status, r.reason, r.txn])")
    ck('5 SAVE/LOAD: the save holds the outcome (MISSED with its closing, Jonas’s record once, the transaction once); closed and continued, the Campaign State is identical, the "opened" flag is kept, nothing is filed or closed a second time (the report asked again: ALREADY_APPLIED), no second log entry in this session',
       appt(e2['campaign'])['status'] == 'MISSED' and len(jon(e2['campaign'])) == 1 and b['mode'] == 'resume' and c3 == c2b and c3 == camp(pg) and rep == [['no_change', 'ALREADY_APPLIED', 'd24:briefing:0745']] * 2 and [e['id'] for e in c3['ledger']].count('d24:briefing:0745') == 1 and pg.evaluate(f"!!Voyage.state.flags.opened_{JN}") and events(pg, 'day_briefing') == [] and e2['save_version'] == 1 and c3['version'] == 6 and not pg.errs, (appt(c3), rep, pg.errs))
    # ══ PART II · the rules on copies ══
    pg.evaluate(f"window.S0 = {json.dumps(c0)}"); o = pg.evaluate(RULES); w = o['with']; r2 = o['r2']
    AP = lambda t: [True, 'applied', None, t]; RE = lambda t: [True, 'no_change', 'ALREADY_APPLIED', t]; NO = lambda reason, t=None: [False, 'refused', reason, t]
    ck('II the copy the rules are tried on is the handed-off state before the report (valid; the appointment PENDING)', o['baseValid']['ok'] and o['basePending'] == [[APPT, 'PENDING']], (o['baseValid'].get('errors', [])[:3], o['basePending']))
    ck('II R1/R3 the report on a copy: applied once (a repeat is ALREADY_APPLIED and changes nothing); ledger [.., d24:briefing:0745]; the appointment MISSED with its Day 23 source untouched; one new record (Jonas’s); its scope is the commitments and the filed records only (everything else, the day log included, identical); the state validates; the player’s view shows MISSED',
       w['r'] == AP('d24:briefing:0745') and w['again'] == RE('d24:briefing:0745') and w['led'][-1] == 'd24:briefing:0745' and w['appt']['status'] == 'MISSED' and w['appt']['source'] == w['before']['source'] and [e['id'] for e in w['ev']] == [JN] and w['restSame'] and w['valid'] and w['sameAfter'] and w['d24'] and '"MISSED"' in w['view'], w)
    ck('II R1 a voyage that never made the appointment gets none: no commitment is created; Jonas’s record is still filed', o['without']['r'] == AP('d24:briefing:0745') and o['without']['commitments'] == [] and o['without']['jonas'] == 1 and o['without']['valid'], o['without'])
    ck('II R1 an appointment that is not the Day 24 06:30 one is left as it is', o['otherDay'] == [[APPT, 'PENDING', False]], o['otherDay'])
    ck('II an unknown name, no name or an object is refused and changes nothing; on the other route the Outer Pelagic report is refused and files nothing', o['unknown'] == [NO('UNKNOWN_OPPORTUNITY')] * 3 and o['unknownSame'] and (o['inner'] == 'state-not-valid' or (o['inner'][0][:3] == [False, 'refused', 'OTHER_ROUTE'] and o['inner'][1])), (o['unknown'], o['inner']))
    ck('II a state cannot claim what did not happen: MISSED without the report’s transaction, KEPT (no approved report exists: DEC-05), Jonas’s record without the transaction, the transaction without the record, a handover id of another day: all invalid', o['forged'] == {'missedNoTxn': False, 'kept': False, 'jonasNoTxn': False, 'txnNoJonas': False, 'handoverDay25': False}, o['forged'])
    F = r2['midFilter']
    ck('II R2 branch 1B on a copy (Sam’s report, Marek on the sea-chest, REASSIGN): the 14:00 signing is applied once (a repeat is ALREADY_APPLIED): CLEAN_FILTER done by Marek, Day 24, 14:00; the cooling-flow check NOT_DONE; the Core open with COOLING_FLOW_NOT_CHECKED; only the sea-chest Core and the ledger changed; no result yet; the noon decision untouched; [12-01 amendment] the legacy allowance record untouched throughout (no allowance exists); the state validates',
       r2['setup'] == [AP('d24:dispatch:morning'), AP('d24:watch:1030'), AP('d24:noon:decision')] and r2['hs'] == [AP('d24:handover:1400'), RE('d24:handover:1400')] and r2['preFilter'] == 'NOT_DONE' and (F['state'], F['performers'], F['participants'], F['day'], F['time']) == ('DONE', ['MAREK'], ['MAREK'], 24, '14:00') and r2['midCooling'] == 'NOT_DONE'
       and r2['midCore'] == ['OPEN', False, ['CHECK_COOLING_FLOW'], 'COOLING_FLOW_NOT_CHECKED'] and r2['scopeOnly'] and r2['midResults'] == 0 and r2['midValid'] and r2['allowance'] == [False, False, False] and r2['noon'], r2)
    ck('II R2 the settlement after the signing: the stage record is not touched again; the results list the filter stage once (14:00, sea-chest still OPEN) with the others in ship-time order; one handover and one settlement in the ledger; asked again after the settlement it is ALREADY_APPLIED and changes nothing',
       r2['settle'] == AP('d24:settle:afternoon') and r2['endFilter'] and r2['rows'] == [['14:00', 'SEA_CHEST', ['CLEAN_FILTER'], 'OPEN'], ['15:30', 'D24-SWELL', [], 'DONE'], ['17:30', 'HOLD2', ['TOOL_SECURE'], 'RESOLVED']] and r2['ledA'][-2:] == ['d24:handover:1400', 'd24:settle:afternoon'] and r2['ledA'].count('d24:handover:1400') == 1 and r2['late'] == RE('d24:handover:1400') and r2['valid'], (r2['rows'], r2['ledA'], r2['late']))
    L = r2['legacy']
    ck('II R2 a state saved before the signing existed and settled directly (no handover transaction): the settlement signs the stage itself, once, with the same 14:00 record: the Cores and the day’s results are identical to the signed path; its ledger simply has no handover entry; signing afterwards is refused; Day 25 is the same either way (filter done, sea-chest open, Marek LOCKED_SINGLE)',
       L['preFilter'] == 'NOT_DONE' and L['sameCores'] and L['sameResults'] and 'd24:handover:1400' not in L['ledB'] and L['ledB'][-1] == 'd24:settle:afternoon' and L['late'][:3] == [False, 'refused', 'NO_HANDOVER_OPEN'] and L['valid'] and r2['day25'][0] == r2['day25'][1] == [True, False, 'LOCKED_SINGLE'], (L, r2['day25']))
    ck('II R2 no handover, no signing: after KEEP (Marek finishes the sea-chest: both stages at 16:15, resolved), with no noon decision, or before any dispatch it is refused', r2['keep'][:3] == [False, 'refused', 'NO_HANDOVER_OPEN'] and ['16:15', 'SEA_CHEST', ['CLEAN_FILTER', 'CHECK_COOLING_FLOW'], 'RESOLVED'] in r2['keepRows'] and r2['noNoon'][:3] == [False, 'refused', 'NO_HANDOVER_OPEN'] and r2['early'][:3] == [False, 'refused', 'NO_HANDOVER_OPEN'], (r2['keep'], r2['keepRows'], r2['noNoon'], r2['early']))
    ck('II the rule trials never touched the live voyage; no page error', o['liveSame'] and camp(pg) == c3 and not pg.errs, pg.errs)
    cx.close(); shutil.rmtree(prof, ignore_errors=True)
print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
