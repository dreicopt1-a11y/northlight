import pathlib, json
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
exec(open(HERE / '_helpers.py').read())
R = []
# Canonical Campaign State, Phase 1: the Day 23 adapter restates what Day 23 settled and changes nothing.
# Each scenario plays Day 23 through the real board, then compares the source state with the normalized snapshot
# at 14:00 and at 17:30.

SRC = """(() => { const D = VoyageDays.S.d23; return JSON.parse(JSON.stringify({ cargo: D.cargo, status: D.status, assign: D.assign, dispatched: D.dispatched, results: D.results,
  commitments: D.commitments, hidden: D.hidden, knowledge: D.knowledge, rev: D.revisionDecision, planned: (D.plan.snapshot || {}).assignments || null,
  reassignment_used: !!Voyage.persistent.reassignment_used, cards: VoyageCards.snapshot().filter(c => c.obtained_ms != null).map(c => c.id).sort() })); })()"""
SNAP = "VoyageCampaign.serialize(VoyageCampaign.snapshotNow())"
# Calling the adapter must leave the game exactly as it was: state, persistent values, log, storage, page.
PURE = """(() => { const fp = () => JSON.stringify([VoyageDays.S.d23, Voyage.persistent, Voyage.state.flags, Voyage.log.events.length, Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k).length]), document.body.innerHTML.length]);
  const a = fp(); const s1 = VoyageCampaign.snapshotNow(), s2 = VoyageCampaign.snapshotNow(); const b = fp();
  const ser = VoyageCampaign.serialize(s1), round = JSON.parse(JSON.stringify(ser)); const v = VoyageCampaign.validate(round);
  // the same source with the hidden world swapped: everything outside `world` must be identical
  const D2 = JSON.parse(JSON.stringify(VoyageDays.S.d23)); D2.hidden.hold2 = D2.hidden.hold2 === 'LATENT_SLACK' ? 'NOMINAL_TENSION' : 'LATENT_SLACK';
  const swapped = VoyageCampaign.fromDay23({ day: D2, def: VoyageDays.DAYS.d23, persistent: Voyage.persistent, meta: VOYAGE_CONTENT.meta });
  const strip = o => { const c = JSON.parse(JSON.stringify(o)); delete c.world; return JSON.stringify(c); };
  return { untouched: a === b, same: JSON.stringify(s1) === JSON.stringify(s2), ok: v.ok, errors: v.errors, hiddenFree: strip(s1) === strip(swapped), worldCopied: s1.world.hidden.hold2 === VoyageDays.S.d23.hidden.hold2,
    leak: strip(s1).includes('LATENT_SLACK') || strip(s1).includes('NOMINAL_TENSION'), safe: /safe/i.test(strip(s1)) }; })()"""

def play(br, plan, world, accept=None, lang='en', route=None):
    cx = br.new_context(viewport={'width': 1440, 'height': 900}); pg = cx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.add_init_script("try { localStorage.setItem('voyage.d23.world', JSON.stringify({ mode: 'fixed', seed: '12345', hold2: '%s' })); } catch (e) {}" % world)
    pg.goto(URL + '?start=d23_brief#' + lang); pg.wait_for_timeout(400); pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); pg.click('#start button')
    until(pg, lambda s: s['scene'] == 'd23_bridge' and not s['busy'] and s['hs'] and not s['dlg'])
    pg.click('.hs[data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500)
    o = {'plan0': pg.evaluate(SNAP)}
    for c, tk in plan:
        pg.click(f'.cb-crew[data-crew="{c}"]'); pg.wait_for_timeout(60); pg.click(f'.cb-slot[data-task="{tk}"].can-drop:not(.is-filled) >> nth=0'); pg.wait_for_timeout(60)
    o['draft'] = pg.evaluate(SNAP)
    pg.click('[data-act="run"]'); pg.wait_for_timeout(200)
    if st(pg)['sheet']: pg.click('#cb-confirm [data-go]'); pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'report_mid'); pg.wait_for_timeout(700)
    o['mid_src'] = pg.evaluate(SRC); o['mid'] = pg.evaluate(SNAP); o['mid_pure'] = pg.evaluate(PURE)
    pg.click('[data-act="continue"]'); pg.wait_for_timeout(300)
    s = until(pg, lambda s: s['board'] in ('revise', 'report_end'))
    o['offered'] = s['board'] == 'revise'
    if o['offered']:
        pg.wait_for_timeout(500)
        if accept:
            pg.click('.cb-crew[data-crew="MAREK"]'); pg.wait_for_timeout(120); pg.click('.cb-slot[data-task="HOLD2"].can-drop >> nth=0'); pg.wait_for_timeout(200); pg.click('[data-act="confirm"]')
        else: pg.click('[data-act="keep"]')
        pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'report_end'); pg.wait_for_timeout(600)
    o['src'] = pg.evaluate(SRC); o['end'] = pg.evaluate(SNAP); o['pure'] = pg.evaluate(PURE); o['errs'] = errs
    o['commit_text'] = pg.evaluate("VOYAGE_CONTENT.days.d23.text.commit_radio")
    o['tamper'] = pg.evaluate("""(() => { const base = () => VoyageCampaign.snapshotNow(), bad = fn => { const s = base(); fn(s); return VoyageCampaign.validate(s).ok; };
      const tool = s => s.cores.HOLD2.stages.find(x => x.id === 'TOOL_SECURE');
      return { resolvedWithWork: bad(s => { s.cores.SEA_CHEST.resolved = true; s.cores.SEA_CHEST.lifecycle = 'RESOLVED'; s.cores.SEA_CHEST.stages[1].state = 'NOT_DONE'; s.cores.SEA_CHEST.remaining = ['CHECK_COOLING_FLOW']; }),
        resolvedByStatusOnly: bad(s => { const t = tool(s); t.state = 'NOT_DONE'; t.performers = []; t.participants = []; s.cores.HOLD2.remaining = s.cores.HOLD2.stages.filter(x => x.state === 'NOT_DONE').map(x => x.id); s.cores.HOLD2.assignment_status = 'COMPLETED'; s.cores.HOLD2.resolved = true; s.cores.HOLD2.lifecycle = 'RESOLVED'; }),
        toolBySam: bad(s => { const t = tool(s); t.state = 'DONE'; t.participants = ['SAM']; t.performers = ['SAM']; s.cores.HOLD2.remaining = s.cores.HOLD2.stages.filter(x => x.state === 'NOT_DONE').map(x => x.id); s.cores.HOLD2.resolved = true; s.cores.HOLD2.lifecycle = 'RESOLVED'; s.cores.HOLD2.compatibility = null; }),
        nullForApprovedCore: bad(s => { s.cores.SEA_CHEST.resolved = null; }),
        hiddenInKnowledge: bad(s => { s.knowledge.hold2.note = s.world.hidden.hold2; }), knockingSolved: bad(s => { s.knowledge.knocking.source = 'HOLD2'; }),
        overCapacity: bad(s => { Object.values(s.crew).forEach(c => { c.days['23'].current_task = 'SEA_CHEST'; c.days['23'].qualified_for.push('SEA_CHEST'); }); }),
        unqualified: bad(s => { s.crew.CLAIRE.days['23'].current_task = 'SEA_CHEST'; }), jonas: bad(s => { s.crew.JONAS.days['23'].primary_used = true; }),
        dailyAsCore: bad(s => { s.cores.MF_RADIO = JSON.parse(JSON.stringify(s.cores.SEA_CHEST)); s.cores.MF_RADIO.id = 'MF_RADIO'; }), dailyCarries: bad(s => { s.daily.WX_LOG.carries_forward = true; }), dailyResolved: bad(s => { s.daily.MF_RADIO.resolved = false; }),
        wrongMandatoryDay: bad(s => { s.cores.HOLD2.mandatory_day = 24; }), wrongDeadline: bad(s => { s.voyage.deadline.time = '08:00'; }), resources: bad(s => { s.voyage.resources.fuel = 80; }),
        commitmentDone: bad(s => { s.commitments.push({ id: 'x', status: 'COMPLETED', source: {} }); }),
        declaresSafe: bad(s => { s.knowledge.hold2.cargo_safe = true; }), wrongVersion: bad(s => { s.version = 1; }), empty: VoyageCampaign.validate(null).ok }; })()""")
    o['fresh'] = pg.evaluate("""(() => { const K = VoyageCampaign, X = VoyageDays.DAYS.d23, before = JSON.stringify([X.crew, X.tasks]);
      const f = K.create({ crew: X.crew, tasks: X.tasks, deadlineDay: VOYAGE_CONTENT.meta.voyage.deadlineDay, day: 23 }), v = K.validate(K.serialize(f));
      return { ok: v.ok, errors: v.errors, defsUntouched: before === JSON.stringify([X.crew, X.tasks]), cores: Object.keys(f.cores).sort(), daily: Object.keys(f.daily).sort(), crew: Object.keys(f.crew).sort(),
        h2: { remaining: f.cores.HOLD2.remaining, stages: Object.fromEntries(f.cores.HOLD2.stages.map(s => [s.id, s.state])), resolved: f.cores.HOLD2.resolved, lifecycle: f.cores.HOLD2.lifecycle, req: f.cores.HOLD2.requirements },
        sc: { remaining: f.cores.SEA_CHEST.remaining, resolved: f.cores.SEA_CHEST.resolved, req: f.cores.SEA_CHEST.requirements }, viaApi: K.remainingStages(f),
        optional: K.CORE_DEFS.HOLD2.optional, future: K.coreDefinition({ core_id: 'O24-ETA', first_available_day: 24, stages: ['A', 'B'], optional: ['B'] }), futureRegistered: 'O24-ETA' in f.cores || Object.values(f.cores).some(c => c.core_id === 'O24-ETA'),
        jonas: f.crew.JONAS, days: Object.values(f.crew).every(c => Object.keys(c.days).length === 0), source: f.source, deadline: f.voyage.deadline }; })()""")
    o['defs'] = pg.evaluate("""(() => { const K = VoyageCampaign, e = K.create({}); return { h2: K.CORE_DEFS.HOLD2, sc: K.CORE_DEFS.SEA_CHEST, eta: K.coreDefinition({ core_id: 'O24-ETA', first_available_day: 24, stages: ['A'] }), recv: K.coreDefinition({ core_id: 'O25-RECV', first_available_day: 25, stages: ['A'] }),
      deadline: K.DEADLINE, emptyDeadline: e.voyage.deadline, due: Voyage.ui('tl_due'), metaDay: VOYAGE_CONTENT.meta.voyage.deadlineDay, daily: K.DAILY_TASKS, version: K.VERSION, slack: VOYAGE_CONTENT.days.d23.slackChance,
      remaining: K.remainingStages(K.snapshotNow()) }; })()""")
    if route:
        # on to 18:00 through the game's own flow, then choose and commit on the real route board
        pg.click('#cb [data-act="continue"]'); pg.wait_for_timeout(300)
        until(pg, lambda s: s['board'] == 'route', 1500); pg.wait_for_timeout(900)
        o['pre_route'] = pg.evaluate(SNAP); o['pre_src'] = pg.evaluate(SRC)
        other = 'SHERRARD_SOUND' if route == 'OUTER_PELAGIC' else 'OUTER_PELAGIC'
        pg.click(f'button[data-route="{other}"]'); pg.wait_for_timeout(200)          # looked at first; must not be what is recorded
        o['selected_only'] = pg.evaluate(SNAP)
        pg.click(f'button[data-route="{route}"]'); pg.wait_for_timeout(200)
        pg.click('[data-act="route_commit"]'); pg.wait_for_timeout(300); pg.click('#cb-confirm [data-go]'); pg.wait_for_timeout(700)
        o['route_src'] = pg.evaluate(SRC); o['route_id'] = pg.evaluate("Voyage.persistent.route_id || null")
        o['route_morale'] = pg.evaluate("[Voyage.persistent.crew_morale, (Voyage.persistent.morale_events || []).slice()]")
        o['route'] = pg.evaluate(SNAP); o['route_pure'] = pg.evaluate(PURE)
        o['route_after'] = pg.evaluate("[Voyage.persistent.crew_morale, (Voyage.persistent.morale_events || []).slice(), VoyageCards.snapshot().filter(c => c.obtained_ms != null).length, Voyage.log.events.filter(e => /^(assign|unassign|evidence_discovered|morale)/.test(e.type)).length]")
        o['route_again'] = pg.evaluate(SNAP)
        o['route_after2'] = pg.evaluate("[Voyage.persistent.crew_morale, (Voyage.persistent.morale_events || []).slice(), VoyageCards.snapshot().filter(c => c.obtained_ms != null).length, Voyage.log.events.filter(e => /^(assign|unassign|evidence_discovered|morale)/.test(e.type)).length]")
        o['errs'] = errs
    cx.close(); return o

stage = lambda snap, core: {s['id']: s['state'] for s in snap['cores'][core]['stages']}
stg = lambda snap, core, sid: [s for s in snap['cores'][core]['stages'] if s['id'] == sid][0]
INS, TMP, TOOL = 'INSPECT_SUPPORTS', 'TEMPORARY_SECURE', 'TOOL_SECURE'
def common(tag, o):
    for ph, key in (('14:00', 'mid_pure'), ('17:30', 'pure')):
        p = o[key]
        ck(f'{tag} [{ph}] F28/29/34 the adapter leaves Day 23, persistent values (morale, reassignment), flags, the log, storage and the page as they were', p['untouched'], p)
        ck(f'{tag} [{ph}] F30/31 the same snapshot twice is identical; it serializes, reloads and validates', p['same'] and p['ok'], p['errors'])
        ck(f'{tag} [{ph}] F33 hidden world: copied into `world` only; swapping it changes nothing else; no hidden value or "safe" outside it', p['worldCopied'] and p['hiddenFree'] and not p['leak'] and not p['safe'], p)
    e, src, m = o['end'], o['src'], o['mid']
    ck(f'{tag} D19 two Cores (C23-H2, C23-SC) and two Daily Tasks (radio, weather); ids and board status words kept', sorted(e['cores']) == ['HOLD2', 'SEA_CHEST'] and sorted(e['daily']) == ['MF_RADIO', 'WX_LOG'] and (e['cores']['HOLD2']['core_id'], e['cores']['SEA_CHEST']['core_id']) == ('C23-H2', 'C23-SC') and all((e['cores'].get(t) or e['daily'][t])['assignment_status'] == src['status'][t] for t in src['status']))
    ck(f'{tag} D20 Daily Tasks: final at 17:30, never carried forward, no Core lifecycle on them', all(d['final'] and d['carries_forward'] is False and 'resolved' not in d and 'mandatory_day' not in d and d['outcome'] == ('DONE' if src['status'][k] == 'COMPLETED' else 'NOT_DONE') for k, d in e['daily'].items()) and not any(d['final'] for d in m['daily'].values()), e['daily'])
    ck(f'{tag} E23 both Cores: first available Day 23, mandatory Day 25', all((c['first_available_day'], c['mandatory_day']) == (23, 25) for c in e['cores'].values()))
    ck(f'{tag} E25/26 deadline Day 28, 07:30 ST; no voyage resources', e['voyage']['deadline'] == {'day': 28, 'time': '07:30', 'time_basis': 'ST'} and e['voyage']['resources'] == {}, e['voyage'])
    ck(f'{tag} approved Cores are resolved true or false, never null, unless marked legacy', all(isinstance(c['resolved'], bool) or c['compatibility'] for c in list(e['cores'].values()) + list(m['cores'].values())))
    used = sorted(c for c in e['crew'] if e['crew'][c]['days']['23']['primary_used'])
    ck(f'{tag} F34 no extra primary assignments: used today equals the game’s own list', used == sorted(src['dispatched']) and not e['crew']['JONAS']['days']['23']['primary_used'], [used, src['dispatched']])
    cur = {t: sorted(c for c in e['crew'] if e['crew'][c]['days']['23']['current_task'] == t) for t in src['assign']}
    ck(f'{tag} current assignments equal the board’s', cur == {t: sorted(src['assign'][t]) for t in cur}, [cur, src['assign']])
    ck(f'{tag} F27 nobody is credited with a stage that was not done, and every performer was on the task', all((s['state'] == 'DONE' or (not s['performers'] and not s['participants'])) and set(s['performers']) <= set(s['participants']) for c in e['cores'].values() for s in c['stages']))
    ck(f'{tag} knocking report: reported, source UNKNOWN whatever Hold 2 showed', e['knowledge']['knocking'] == {'reported': True, 'source': 'UNKNOWN'} and 'KNOCKING_SOURCE' in e['knowledge']['unobserved'], e['knowledge']['knocking'])
    ck(f'{tag} F29 reassignment allowance and morale mirror the game; no incident is made up from morale events', e['shared']['reassignment']['used'] == src['reassignment_used'] and e['shared']['reassignment']['allowance'] == 1 and e['shared']['incidents'] == [] and isinstance(e['shared']['morale']['value'], (int, float)))
    ck(f'{tag} evidence provenance: the cards the player holds, with where each came from', len(e['knowledge']['evidence']) > 0 and set(x['id'] for x in e['knowledge']['evidence']) <= set(src['cards']) and all(x['origin'] for x in e['knowledge']['evidence']))
    ck(f'{tag} A10 no crate or instrument check is asked for: remaining work is only unfinished stages', o['defs']['remaining'] == {k: c['remaining'] for k, c in e['cores'].items()} and all(set(c['remaining']) <= {INS, TOOL, 'CLEAN_FILTER', 'CHECK_COOLING_FLOW'} for c in e['cores'].values()) and 'outstanding' not in e['cores']['HOLD2'] and 'crates_examined' not in e['knowledge']['hold2'], o['defs']['remaining'])
    t = o['tamper']
    ck(f'{tag} F32 validate refuses malformed or contradictory states ({len(t)} kinds, among them: resolved by status word alone, tool work credited to Sam, a Daily Task as a Core, a wrong mandatory day or deadline, resources, a completed future check-in)', not any(t.values()), t)
    ck(f'{tag} no JavaScript errors', not o['errs'], o['errs'])

def hold2(tag, o, cargo, resolved, basis, stages, remaining, know, lifecycle):
    e = o['end']; h = e['knowledge']['hold2']; c = e['cores']['HOLD2']
    ck(f'{tag} source: Day 23 reports cargo state {cargo}', o['src']['cargo'] == cargo and h['cargo_state'] == cargo, o['src']['cargo'])
    ck(f'{tag} Hold 2 stages {stages}; remaining {remaining}', stage(e, 'HOLD2') == stages and c['remaining'] == remaining, [stage(e, 'HOLD2'), c['remaining']])
    ck(f'{tag} C23-H2 resolved={resolved} ({basis}), lifecycle {lifecycle}', c['resolved'] is resolved and c['resolution_basis'] == basis and c['lifecycle'] == lifecycle, [c['resolved'], c['resolution_basis'], c['lifecycle']])
    got = {k: h[k] for k in know}
    ck(f'{tag} what the crew knows: {know}', got == know, h)

def seachest(tag, o, status, s1, s2, resolved, basis, remaining):
    e = o['end']; c = e['cores']['SEA_CHEST']
    ck(f'{tag} sea-chest: status {status}; filter {s1}, cooling flow {s2}; resolved={resolved}; remaining {remaining}', o['src']['status']['SEA_CHEST'] == status and stage(e, 'SEA_CHEST') == {'CLEAN_FILTER': s1, 'CHECK_COOLING_FLOW': s2} and c['resolved'] is resolved and c['resolution_basis'] == basis and c['remaining'] == remaining and c['lifecycle'] == ('RESOLVED' if resolved else 'OPEN'), [o['src']['status']['SEA_CHEST'], stage(e, 'SEA_CHEST'), c['resolved'], c['resolution_basis'], c['remaining']])

with sync_playwright() as p:
    br = p.chromium.launch()
    S, N = 'LATENT_SLACK', 'NOMINAL_TENSION'

    # ── A1 · nobody inspects Hold 2 (and D21: Claire on the radio makes the Day 24 appointment)
    o = play(br, [('CLAIRE', 'MF_RADIO'), ('MAREK', 'SEA_CHEST')], S); t = 'A1 nobody inspects ·'; common(t, o)
    hold2(t, o, 'UNCHANGED', False, 'NOT_INSPECTED', {INS: 'NOT_DONE', TMP: 'NOT_REQUIRED', TOOL: 'NOT_DONE'}, [INS, TOOL],
          {'inspected': False, 'looseness_observed': None, 'tool_secured': None, 'crate_exterior_checked': None, 'visible_damage_observed': None, 'instrument_interior_checked': None}, 'OPEN')
    ck(t + ' F33 the crew knows nothing about the supports although the world has a loose one', o['src']['hidden']['hold2'] == S and o['end']['cores']['HOLD2']['observed'] == [] and 'HOLD2_SUPPORTS' in o['end']['knowledge']['unobserved'])
    seachest('C17 both stages ·', o, 'COMPLETED', 'DONE', 'DONE', True, 'BOTH_STAGES_DONE', [])
    c = o['end']['commitments']
    ck('D21 Claire’s check-in: a separate PENDING commitment for Day 24 06:30 ST with its source; the radio task itself is done and closed', o['src']['commitments'] == ['commit_radio'] and len(c) == 1 and (c[0]['id'], c[0]['day'], c[0]['time'], c[0]['time_basis'], c[0]['status'], c[0]['with']) == ('commit_radio', 24, '06:30', 'ST', 'PENDING', 'F/V Northern Star') and c[0]['source'] == {'task': 'MF_RADIO', 'day': 23, 'by': 'CLAIRE'} and 'Day 24, 06:30 ST' in o['commit_text'] and 'Northern Star' in o['commit_text'] and o['end']['daily']['MF_RADIO']['outcome'] == 'DONE' and o['end']['daily']['MF_RADIO']['carries_forward'] is False, c)
    ck('D20 the weather log nobody kept is NOT_DONE and stays on Day 23', o['end']['daily']['WX_LOG'] == dict(o['end']['daily']['WX_LOG'], outcome='NOT_DONE', carries_forward=False, participants=[], evidence=[]) and o['src']['status']['WX_LOG'] == 'PENDING')
    d = o['defs']
    ck('E24 lifecycle rule: mandatory day = first available + 2 (C23 → 25, O24-ETA → 26, O25-RECV → 27); future Cores are definitions only, not in the state', (d['h2']['mandatory_day'], d['sc']['mandatory_day'], d['eta']['mandatory_day'], d['recv']['mandatory_day']) == (25, 25, 26, 27) and sorted(o['end']['cores']) == ['HOLD2', 'SEA_CHEST'], d)
    ck('E25 deadline constant matches the game’s own wording and day', d['deadline'] == {'day': 28, 'time': '07:30', 'time_basis': 'ST'} and d['emptyDeadline'] == d['deadline'] and d['due'] == 'Day 28, 07:30 ST' and d['metaDay'] == 28, d['deadline'])
    ck('schema version 6 (4 = Phase 4.2, the transaction ledger; 5 = shared photography; 6 = route-owned day work); the content still has the loose support in every seeded world (slackChance 1.0, unchanged)', d['version'] == 6 and d['slack'] == 1.0 and d['daily'] == ['MF_RADIO', 'WX_LOG'])
    ck('   planning: nothing reported, nobody has used the day, draft placements are drafts', o['plan0']['source']['phase'] == 'PLANNING' and not any(x['days']['23']['primary_used'] for x in o['plan0']['crew'].values()) and o['draft']['crew']['MAREK']['days']['23']['draft_task'] == 'SEA_CHEST' and o['draft']['crew']['MAREK']['days']['23']['current_task'] is None and stage(o['draft'], 'SEA_CHEST')['CLEAN_FILTER'] == 'NOT_DONE' and o['draft']['cores']['SEA_CHEST']['resolved'] is False)
    m = o['mid']
    ck('C  at 14:00 the sea-chest is under way: filter done, cooling flow to do, resolved false, not the day’s final outcome', stage(m, 'SEA_CHEST') == {'CLEAN_FILTER': 'DONE', 'CHECK_COOLING_FLOW': 'NOT_DONE'} and m['cores']['SEA_CHEST']['resolved'] is False and m['cores']['SEA_CHEST']['resolution_basis'] == 'WORK_UNDER_WAY' and m['cores']['SEA_CHEST']['day_outcome_final'] is False and o['end']['cores']['SEA_CHEST']['day_outcome_final'] is True, m['cores']['SEA_CHEST'])

    f = o['fresh']
    ck('create() with the real Day 23 crew and tasks: a valid state; the definitions are not touched', f['ok'] and f['defsUntouched'] and f['cores'] == ['HOLD2', 'SEA_CHEST'] and f['daily'] == ['MF_RADIO', 'WX_LOG'] and f['crew'] == ['CAPTAIN', 'CLAIRE', 'JONAS', 'MAREK', 'SAM'] and f['source'] == {'from': 'none', 'phase': 'NOT_STARTED'} and f['days'], [f['ok'], f['errors']])
    ck('a new Hold 2 Core owes the inspection and the tool securing only; the temporary securing is optional and not outstanding', f['h2']['remaining'] == [INS, TOOL] and f['h2']['stages'] == {INS: 'NOT_DONE', TMP: 'NOT_REQUIRED', TOOL: 'NOT_DONE'} and f['viaApi'] == {'HOLD2': [INS, TOOL], 'SEA_CHEST': ['CLEAN_FILTER', 'CHECK_COOLING_FLOW']} and f['optional'] == [TMP] and f['h2']['resolved'] is False and f['h2']['lifecycle'] == 'OPEN', f['h2'])
    ck('a new state carries the game’s own requirements (Hold 2: two places, Sam or Marek needed; sea-chest: Marek only) and the deadline', f['h2']['req']['capacity'] == 2 and f['h2']['req']['needs_one_of'] == ['SAM', 'MAREK'] and sorted(f['h2']['req']['qualified']) == ['CAPTAIN', 'MAREK', 'SAM'] and list(f['sc']['req']['qualified']) == ['MAREK'] and f['sc']['remaining'] == ['CLEAN_FILTER', 'CHECK_COOLING_FLOW'] and f['deadline'] == {'day': 28, 'time': '07:30', 'time_basis': 'ST'} and f['jonas']['assignable'] is False, f['h2']['req'])
    ck('coreDefinition() builds a definition (with its optional stages) and registers nothing: later Cores are not in the state', f['future'] == {'core_id': 'O24-ETA', 'task_id': None, 'first_available_day': 24, 'mandatory_day': 26, 'stages': ['A', 'B'], 'optional': ['B']} and not f['futureRegistered'], f['future'])
    ck('the planning snapshot agrees with the fresh state on what Hold 2 owes', o['plan0']['cores']['HOLD2']['remaining'] == [INS, TOOL] and stage(o['plan0'], 'HOLD2')[TMP] == 'NOT_REQUIRED')

    # ── A2 / A7 · Sam alone, plan kept (and D22: the Captain's call makes no appointment)
    o = play(br, [('SAM', 'HOLD2'), ('MAREK', 'SEA_CHEST'), ('CAPTAIN', 'MF_RADIO')], S, accept=False); t = 'A2/A7 Sam alone, plan kept ·'; common(t, o)
    hold2(t, o, 'HAND_TIGHTENED', False, 'TEMPORARY_SECURING_ONLY', {INS: 'DONE', TMP: 'DONE', TOOL: 'NOT_DONE'}, [TOOL],
          {'inspected': True, 'looseness_observed': True, 'temporary_securing': 'HAND_TIGHTENED', 'tool_secured': False, 'crate_exterior_checked': True, 'visible_damage_observed': False, 'instrument_interior_checked': None}, 'OPEN')
    ck(t + ' the board says HOLD2 COMPLETED; the Core is not resolved (status word decides nothing)', o['src']['status']['HOLD2'] == 'COMPLETED' and o['end']['cores']['HOLD2']['resolved'] is False)
    ck(t + ' A9 only the tool securing is left: the inspection and the hand-tightening are kept', o['end']['cores']['HOLD2']['remaining'] == [TOOL])
    ck(t + ' F27 Sam inspected and hand-tightened; nobody is credited with tool work', (stg(o['end'], 'HOLD2', INS)['performers'], stg(o['end'], 'HOLD2', TMP)['performers'], stg(o['end'], 'HOLD2', TOOL)['performers'], stg(o['end'], 'HOLD2', TOOL)['participants']) == (['SAM'], ['SAM'], [], []))
    ck('D22 Captain on the radio: the Northern Star was reached, no appointment is made up', o['src']['commitments'] == [] and o['end']['commitments'] == [] and 'REACHED_NORTHERN_STAR' in o['end']['daily']['MF_RADIO']['observed'] and o['end']['daily']['MF_RADIO']['participants'] == ['CAPTAIN'], o['end']['commitments'])
    ck(t + ' offered and declined: allowance unused, nobody interrupted', o['offered'] and not o['end']['shared']['reassignment']['used'] and not any(x['days']['23']['interrupted_from'] or x['days']['23']['late_assignment'] for x in o['end']['crew'].values()))
    ck(t + ' at 14:00 the same finding already reads unresolved (temporary work only)', o['mid']['cores']['HOLD2']['resolved'] is False and o['mid']['cores']['HOLD2']['remaining'] == [TOOL])

    # ── A6 · Sam inspects, Marek legally moved at 14:10
    o = play(br, [('SAM', 'HOLD2'), ('MAREK', 'SEA_CHEST'), ('CAPTAIN', 'MF_RADIO')], S, accept=True); t = 'A6 Sam, then Marek moved at 14:10 ·'; common(t, o)
    hold2(t, o, 'RESECURED', True, 'TOOL_SECURED', {INS: 'DONE', TMP: 'DONE', TOOL: 'DONE'}, [],
          {'inspected': True, 'looseness_observed': True, 'temporary_securing': 'HAND_TIGHTENED', 'tool_secured': True, 'crate_exterior_checked': True, 'visible_damage_observed': False, 'instrument_interior_checked': None}, 'RESOLVED')
    ck(t + ' A8 resolved: nothing remains and it will not enter mandatory processing', o['end']['cores']['HOLD2']['remaining'] == [] and o['end']['cores']['HOLD2']['lifecycle'] == 'RESOLVED')
    tl = stg(o['end'], 'HOLD2', TOOL)
    ck(t + ' F27 tool securing: Marek performed it, Sam was there; inspection and hand-tightening stay Sam’s', tl['performers'] == ['MAREK'] and sorted(tl['participants']) == ['MAREK', 'SAM'] and stg(o['end'], 'HOLD2', INS)['performers'] == ['SAM'] and stg(o['end'], 'HOLD2', TMP)['performers'] == ['SAM'] and stg(o['end'], 'HOLD2', TMP)['participants'] == ['SAM'], tl)
    ck(t + ' the 13:50 record is untouched and the later completion is marked as reported at 17:30 with no record filed (future work record)', tl.get('record') == 'NOT_FILED' and tl.get('reported_at') == '17:30' and tl['evidence'] == [] and stg(o['end'], 'HOLD2', INS)['evidence'] == ['EV_HOLD2_FOUND'] and 'AFTERNOON_WORK_RECORD_NOT_FILED' in o['end']['gaps'] and o['end']['knowledge']['hold2']['history'] == [{'at': '14:00', 'cargo_state': 'HAND_TIGHTENED'}, {'at': '17:30', 'cargo_state': 'RESECURED'}], [tl, o['end']['gaps']])
    ck(t + ' at 14:00, before the move, it was still unresolved', o['mid']['cores']['HOLD2']['resolved'] is False and stage(o['mid'], 'HOLD2')[TOOL] == 'NOT_DONE')
    seachest('C16 interrupted after stage 1 ·', o, 'INTERRUPTED', 'DONE', 'NOT_DONE', False, 'COOLING_FLOW_NOT_CHECKED', ['CHECK_COOLING_FLOW'])
    ck('C18 the cleaned filter is kept exactly once, credited to Marek; only the cooling-flow check carries forward', stg(o['end'], 'SEA_CHEST', 'CLEAN_FILTER')['performers'] == ['MAREK'] and stg(o['mid'], 'SEA_CHEST', 'CLEAN_FILTER')['state'] == 'DONE' and len(o['end']['cores']['SEA_CHEST']['stages']) == 2 and 'INTERRUPTED_AFTER_STAGE_1' in o['end']['cores']['SEA_CHEST']['observed'])
    mk = o['end']['crew']['MAREK']['days']['23']
    ck(t + ' uses the cross-day allowance; Marek: confirmed SEA_CHEST, now HOLD2, interrupted from SEA_CHEST, not a late assignment', o['src']['reassignment_used'] and o['end']['shared']['reassignment']['used'] and o['end']['shared']['reassignment']['used_on_day'] == 23 and (mk['confirmed_task'], mk['current_task'], mk['interrupted_from'], mk['late_assignment']) == ('SEA_CHEST', 'HOLD2', 'SEA_CHEST', False), mk)
    ck(t + ' [3A] the reassignment costs no morale: value at the start value, no event applied, no incident', o['end']['shared']['morale']['events_applied'] == [] and o['end']['shared']['morale']['value'] == 6 and o['end']['shared']['incidents'] == [], o['end']['shared']['morale'])

    # ── A3 · Sam + Captain
    o = play(br, PLANS['B'], S, accept=False); t = 'A3 Sam + Captain ·'; common(t, o)
    hold2(t, o, 'HAND_TIGHTENED_LASHED', False, 'TEMPORARY_SECURING_ONLY', {INS: 'DONE', TMP: 'DONE', TOOL: 'NOT_DONE'}, [TOOL],
          {'inspected': True, 'looseness_observed': True, 'temporary_securing': 'HAND_TIGHTENED_AND_LASHED', 'tool_secured': False, 'crate_exterior_checked': True, 'visible_damage_observed': False}, 'OPEN')
    tm = stg(o['end'], 'HOLD2', TMP)
    ck(t + ' F27 the Captain took part and is not named as performer; the lashing is left unattributed; no tool work', sorted(tm['participants']) == ['CAPTAIN', 'SAM'] and tm['performers'] == ['SAM'] and tm['unattributed'] == ['LASHING'] and stg(o['end'], 'HOLD2', INS)['performers'] == ['SAM'] and stg(o['end'], 'HOLD2', TOOL)['performers'] == [], tm)

    # ── A4 · Marek alone
    o = play(br, [('MAREK', 'HOLD2'), ('CLAIRE', 'MF_RADIO')], S); t = 'A4 Marek alone ·'; common(t, o)
    hold2(t, o, 'FITTINGS_RESECURED', True, 'TOOL_SECURED', {INS: 'DONE', TMP: 'NOT_REQUIRED', TOOL: 'DONE'}, [],
          {'inspected': True, 'looseness_observed': True, 'temporary_securing': 'NONE', 'tool_secured': True, 'crate_exterior_checked': False, 'visible_damage_observed': None, 'instrument_interior_checked': False}, 'RESOLVED')
    ck(t + ' A10 resolved although the crates were not opened: the unopened crates are knowledge, not remaining work', o['end']['cores']['HOLD2']['resolved'] is True and o['end']['cores']['HOLD2']['remaining'] == [] and 'HOLD2_INSTRUMENT_INTERIOR' in o['end']['knowledge']['unobserved'] and o['end']['gaps'] == [])
    ck(t + ' F27 Marek inspected and secured; the temporary stage was not needed and is not shown as done', stg(o['end'], 'HOLD2', INS)['performers'] == ['MAREK'] and stg(o['end'], 'HOLD2', TOOL)['performers'] == ['MAREK'] and stg(o['end'], 'HOLD2', TMP)['participants'] == [] and stg(o['end'], 'HOLD2', TOOL)['evidence'] == ['EV_HOLD2_MAREK'])
    seachest('C15 no work ·', o, 'PENDING', 'NOT_DONE', 'NOT_DONE', False, 'NO_WORK_DONE', ['CLEAN_FILTER', 'CHECK_COOLING_FLOW'])
    ck('C15 no sea-chest work is credited to anyone', all(s['performers'] == [] and s['participants'] == [] for s in o['end']['cores']['SEA_CHEST']['stages']))

    # ── A5 · Sam + Marek
    o = play(br, PLANS['TEAM'], S); t = 'A5 Sam + Marek ·'; common(t, o)
    hold2(t, o, 'RESECURED', True, 'TOOL_SECURED', {INS: 'DONE', TMP: 'NOT_REQUIRED', TOOL: 'DONE'}, [],
          {'inspected': True, 'looseness_observed': True, 'temporary_securing': 'NONE', 'tool_secured': True, 'crate_exterior_checked': True, 'visible_damage_observed': False, 'instrument_interior_checked': None}, 'RESOLVED')
    tl = stg(o['end'], 'HOLD2', TOOL)
    ck(t + ' F27 tool securing is Marek’s, not Sam’s, though both were assigned; the joint record covers the inspection', tl['performers'] == ['MAREK'] and sorted(tl['participants']) == ['MAREK', 'SAM'] and sorted(stg(o['end'], 'HOLD2', INS)['performers']) == ['MAREK', 'SAM'] and 'record' not in tl and tl['evidence'] == ['EV_HOLD2_TEAM'], tl)
    ck(t + ' resolved already at 14:00; nothing is said about the cargo being safe; no history of temporary work is made up', o['mid']['cores']['HOLD2']['resolved'] is True and 'history' not in o['end']['knowledge']['hold2'] and o['end']['gaps'] == [])

    # ── B11–14 · legacy facilitator world (nothing loose): passed through, marked, kept out of the lifecycle
    o = play(br, [('SAM', 'HOLD2'), ('MAREK', 'SEA_CHEST'), ('CLAIRE', 'MF_RADIO')], N); t = 'B legacy, Sam alone ·'; common(t, o)
    hold2(t, o, 'CHECKED', None, 'LEGACY_NO_LOOSENESS_REPORTED', {INS: 'DONE', TMP: 'NOT_REQUIRED', TOOL: 'NOT_REQUIRED'}, [],
          {'inspected': True, 'looseness_observed': False, 'temporary_securing': 'NONE', 'tool_secured': None, 'crate_exterior_checked': True, 'visible_damage_observed': None}, 'LEGACY_EXCLUDED')
    h = o['end']['cores']['HOLD2']
    ck(t + ' B11 the facilitator world still runs; B12 marked compatibility-only and listed under gaps', o['src']['hidden']['hold2'] == N and not o['offered'] and h['compatibility'] == 'LEGACY_NO_LOOSENESS_REPORTED' and o['end']['gaps'] == ['LEGACY_NO_LOOSENESS_OUTCOME'], [h['compatibility'], o['end']['gaps']])
    ck(t + ' B13 no looseness and no repair are made up; B14 it is neither resolved nor open, and not in the lifecycle', h['observed'] == ['NO_LOOSENESS_OBSERVED'] and stg(o['end'], 'HOLD2', TOOL)['performers'] == [] and h['resolved'] is None and h['lifecycle'] == 'LEGACY_EXCLUDED')
    ck(t + ' the marker comes from the reported result, not from the hidden world (it survives the hidden-world swap above)', o['pure']['hiddenFree'])
    o = play(br, [('MAREK', 'HOLD2'), ('CLAIRE', 'MF_RADIO')], N); t = 'B legacy, Marek alone ·'; common(t, o)
    hold2(t, o, 'CHECKED_FITTINGS', None, 'LEGACY_NO_LOOSENESS_REPORTED', {INS: 'DONE', TMP: 'NOT_REQUIRED', TOOL: 'NOT_REQUIRED'}, [],
          {'inspected': True, 'looseness_observed': False, 'tool_secured': None, 'crate_exterior_checked': False, 'instrument_interior_checked': False}, 'LEGACY_EXCLUDED')
    ck(t + ' B14 Marek being assigned does not make it a completed repair', o['end']['cores']['HOLD2']['resolved'] is None and stage(o['end'], 'HOLD2')[TOOL] == 'NOT_REQUIRED' and o['end']['gaps'] == ['LEGACY_NO_LOOSENESS_OUTCOME'])

    # ── late assignment: Marek had no task, sent to Hold 2 at 14:10; the allowance is not used
    o = play(br, PLANS['C'], S, accept=True); t = 'late assignment ·'; common(t, o)
    mk = o['end']['crew']['MAREK']['days']['23']
    ck(t + ' Marek: no confirmed task, now HOLD2, late assignment, nothing interrupted; allowance still unused', o['offered'] and (mk['confirmed_task'], mk['current_task'], mk['interrupted_from'], mk['late_assignment'], mk['primary_used']) == (None, 'HOLD2', None, True, True) and not o['src']['reassignment_used'] and not o['end']['shared']['reassignment']['used'] and o['end']['shared']['reassignment']['used_on_day'] is None, mk)
    hold2(t, o, 'RESECURED', True, 'TOOL_SECURED', {INS: 'DONE', TMP: 'DONE', TOOL: 'DONE'}, [], {'tool_secured': True, 'temporary_securing': 'HAND_TIGHTENED'}, 'RESOLVED')
    seachest(t, o, 'PENDING', 'NOT_DONE', 'NOT_DONE', False, 'NO_WORK_DONE', ['CLEAN_FILTER', 'CHECK_COOLING_FLOW'])
    ck(t + ' [3A] the late assignment costs no morale: value at the start value, no event applied, no incident', o['end']['shared']['morale']['events_applied'] == [] and o['end']['shared']['morale']['value'] == 6 and o['end']['shared']['incidents'] == [], o['end']['shared']['morale'])

    # ── Marek had no task but takes the Captain's place: the Captain leaves confirmed work, so the allowance is used
    o = play(br, PLANS['D'], S, accept=True); t = 'late assignment that displaces the Captain ·'; common(t, o)
    cp = o['end']['crew']['CAPTAIN']['days']['23']
    ck(t + ' allowance used; the Captain keeps today’s primary assignment as used and is on no task now', o['src']['reassignment_used'] and o['end']['shared']['reassignment']['used'] and (cp['confirmed_task'], cp['current_task'], cp['interrupted_from'], cp['primary_used']) == ('HOLD2', None, 'HOLD2', True), cp)
    tm = stg(o['end'], 'HOLD2', TMP)
    ck(t + ' F27 the morning’s lashing work keeps its own participants (Sam and the Captain); the tool work is Marek’s', sorted(tm['participants']) == ['CAPTAIN', 'SAM'] and tm['unattributed'] == ['LASHING'] and stg(o['end'], 'HOLD2', TOOL)['performers'] == ['MAREK'] and o['end']['cores']['HOLD2']['resolved'] is True, tm)
    # ── 18:00 · route committed, both routes, through the real route board
    def routed(tag, o, route):
        r, e = o['route'], o['end']; p = o['route_pure']
        ck(f'{tag} before the commit nothing is committed, and a route only looked at is not recorded', o['pre_route']['voyage']['route'] == {'committed': False, 'id': None} and o['selected_only']['voyage']['route'] == {'committed': False, 'id': None} and o['pre_route']['source']['phase'] == 'END_17_30')
        ck(f'{tag} after the commit: committed, and the id is the route the player chose ({route})', r['voyage']['route'] == {'committed': True, 'id': route} and o['route_id'] == route and r['source']['phase'] == 'ROUTE_COMMITTED', r['voyage']['route'])
        ck(f'{tag} Core progress is exactly what it was at 17:30', r['cores'] == e['cores'] and r['daily'] == e['daily'], [r['cores']['HOLD2']['resolved'], e['cores']['HOLD2']['resolved']])
        ck(f'{tag} crew assignments and the day’s usage are unchanged', r['crew'] == e['crew'] and o['route_src']['assign'] == o['src']['assign'] and sorted(o['route_src']['dispatched']) == sorted(o['src']['dispatched']))
        ck(f'{tag} commitments, the reassignment flag and what the crew knows are unchanged', r['commitments'] == e['commitments'] and r['shared']['reassignment'] == e['shared']['reassignment'] and r['knowledge']['hold2'] == e['knowledge']['hold2'] and r['gaps'] == e['gaps'] and r['world'] == e['world'])
        ck(f'{tag} taking snapshots creates no work, evidence, assignment or morale change', p['untouched'] and o['route_after'] == o['route_after2'] and o['route_after'][:2] == o['route_morale'] and r['shared']['morale'] == {'value': o['route_morale'][0], 'events_applied': o['route_morale'][1]}, [o['route_after'], o['route_after2']])
        ck(f'{tag} deterministic, JSON-serializable and valid; hidden world still only in `world`', o['route'] == o['route_again'] and p['same'] and p['ok'] and p['hiddenFree'] and not p['leak'], p['errors'])
        ck(f'{tag} no JavaScript errors', not o['errs'], o['errs'])
    o = play(br, [('SAM', 'HOLD2'), ('MAREK', 'SEA_CHEST'), ('CLAIRE', 'MF_RADIO')], S, accept=True, route='OUTER_PELAGIC'); t = '18:00 Outer Pelagic ·'; routed(t, o, 'OUTER_PELAGIC')
    ck(t + ' with it: Hold 2 resolved, sea-chest still owes the cooling-flow check, allowance used, Claire’s check-in pending', o['route']['cores']['HOLD2']['resolved'] is True and o['route']['cores']['SEA_CHEST']['remaining'] == ['CHECK_COOLING_FLOW'] and o['route']['shared']['reassignment']['used'] and [c['status'] for c in o['route']['commitments']] == ['PENDING'])
    o = play(br, PLANS['B'], S, accept=False, route='SHERRARD_SOUND'); t = '18:00 Sherrard Sound ·'; routed(t, o, 'SHERRARD_SOUND')
    ck(t + ' with it: Hold 2 unresolved (tool securing owed), sea-chest resolved, allowance unused', o['route']['cores']['HOLD2']['resolved'] is False and o['route']['cores']['HOLD2']['remaining'] == [TOOL] and o['route']['cores']['SEA_CHEST']['resolved'] is True and not o['route']['shared']['reassignment']['used'])
    br.close()
print(f'\n{sum(R)}/{len(R)} passed')
