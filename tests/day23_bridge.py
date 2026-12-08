"""V3.3 bridge · Sam's chalk reference for crate H2-01 on Day 23 (contract §1).

The reference (line NL_D23_BRIDGE_H2_CHALK_001 and record EV_D23_H2_CRATE_REFERENCE) exists only after a Hold 2
inspection Sam actually carried out and reported at 14:00. Played through the real board from the Day 23 briefing.
  1  Sam inspects alone: nothing at 09:00 (assigned is not inspected), nothing while the 14:00 report is open, then the
     line once and the record once; the inspection record is untouched; the 6 mm stays the support's.
  2  Marek inspects alone, and nobody goes to Hold 2: no line, no record.
  3  Sam and Marek together; Sam in the world where nothing is loose: the reference is filed (he inspected).
  4  The Campaign snapshot: the reference with its provenance exactly when the record is filed and Sam is an inspector;
     a state without the record (an older save) has none and cannot be given one; forged references are refused.
  5  Chinese: same record, the catalogue's Chinese line.
Not covered: sound, real screens."""
import json, pathlib
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
exec(open(HERE / '_helpers.py').read())
REF = 'EV_D23_H2_CRATE_REFERENCE'
PL = dict(PLANS, MAREK=[('MAREK', 'HOLD2'), ('CLAIRE', 'MF_RADIO'), ('CAPTAIN', 'WX_LOG')], NONE=[('MAREK', 'SEA_CHEST'), ('CLAIRE', 'MF_RADIO'), ('CAPTAIN', 'WX_LOG')])
PROBE = """(() => { const ev = n => Voyage.log.events.filter(e => e.type === n); const S = VoyageCampaign.snapshotNow();
  return { cards: VoyageCards.snapshot().map(c => c.id), said: ev('line_shown').filter(e => e.dialogue === 'd23_h2_chalk').length,
    found: ev('evidence_discovered').filter(e => e.id === '%s').length, obtained: ev('card_obtained').filter(e => e.card_id === '%s').length,
    flags: Object.keys(Voyage.state.flags).filter(k => Voyage.state.flags[k]), reference: S.knowledge.hold2.reference || null, inspected: S.knowledge.hold2.inspected,
    performers: (S.cores.HOLD2.stages.find(s => s.id === 'INSPECT_SUPPORTS') || {}).performers, stageEv: S.cores.HOLD2.stages.map(s => s.evidence), kev: S.knowledge.evidence.map(e => e.id),
    valid: VoyageCampaign.validate(S).errors, text: JSON.stringify(Voyage.content.notes['%s']) + JSON.stringify((Voyage.i18n.zh.notes || {})['%s'] || null) }; })()""" % (REF, REF, REF, REF)
def play(br, plan, world='LATENT_SLACK', lang='en'):
    """One Day 23 from the briefing to the 17:30 report. Returns the probes taken on the way."""
    cx = br.new_context(viewport={'width': 1440, 'height': 900}); pg = cx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.add_init_script("try { localStorage.setItem('voyage.d23.world', JSON.stringify({ mode: 'fixed', seed: '12345', hold2: '%s' })); } catch (e) {}" % world)
    pg.goto(URL + '?start=d23_brief#' + lang); pg.wait_for_timeout(400); pg.evaluate("Voyage.state.onboarding['coach:off'] = true"); pg.click('#start button')
    until(pg, lambda s: s['scene'] == 'd23_bridge' and not s['busy'] and s['hs'] and not s['dlg'])
    pg.click('.hs[data-id="chart_table"]'); until(pg, lambda s: s['board'] == 'plan'); pg.wait_for_timeout(500)
    for c, tk in PL[plan]:
        pg.click(f'.cb-crew[data-crew="{c}"]'); pg.wait_for_timeout(60); pg.click(f'.cb-slot[data-task="{tk}"].can-drop:not(.is-filled) >> nth=0'); pg.wait_for_timeout(60)
    o = {'planned': pg.evaluate(PROBE)}
    pg.click('[data-act="run"]'); pg.wait_for_timeout(200)
    if st(pg)['sheet']: pg.click('#cb-confirm [data-go]'); pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'report_mid'); pg.wait_for_timeout(500); o['report_open'] = pg.evaluate(PROBE)
    pg.click('[data-act="continue"]'); pg.wait_for_timeout(300)
    s = until(pg, lambda s: s['board'] in ('revise', 'report_end'))
    if s['board'] == 'revise': pg.wait_for_timeout(500); o['revise'] = pg.evaluate(PROBE); pg.click('[data-act="keep"]'); pg.wait_for_timeout(300)
    until(pg, lambda s: s['board'] == 'report_end'); pg.wait_for_timeout(500); o['end'] = pg.evaluate(PROBE)
    # the action asked a second time (a list run again after a reload does exactly this): nothing more is said or filed
    pg.evaluate("Voyage.run([{ h2Reference: { dialogue: 'd23_h2_chalk', evidence: '%s' }, day: 'd23' }])" % REF); pg.wait_for_timeout(400); o['again'] = pg.evaluate(PROBE)
    o['line'] = pg.evaluate("[Voyage.content.dialogues.d23_h2_chalk[0].text, Voyage.i18n.zh.dialogues.d23_h2_chalk[0].text, Voyage.content.dialogues.d23_h2_chalk[0].who, Voyage.content.dialogues.d23_h2_chalk[0].src]")
    o['forge'] = pg.evaluate("""(() => { const K = VoyageCampaign, S = K.snapshotNow(), bad = f => { const c = JSON.parse(JSON.stringify(S)); f(c); return K.validate(c).ok; };
      const ref = { evidence: '%s', marked_by: 'SAM', marked_day: 23, object: 'H2-01', kind: 'CRATE_FLOOR_POSITION', source_evidence: 'EV_HOLD2_FOUND' };
      return { added_without_record: bad(c => { c.knowledge.evidence = c.knowledge.evidence.filter(e => e.id !== '%s'); c.knowledge.hold2.reference = ref; }),
        measured: bad(c => { if (c.knowledge.hold2.reference) c.knowledge.hold2.reference.kind = 'CRATE_DISPLACEMENT_6MM'; else c.knowledge.hold2.reference = Object.assign({}, ref, { kind: 'CRATE_DISPLACEMENT_6MM' }); }),
        by_marek: bad(c => { c.knowledge.hold2.reference = Object.assign({}, c.knowledge.hold2.reference || ref, { marked_by: 'MAREK' }); }),
        older_save: (() => { const c = JSON.parse(JSON.stringify(S)); c.knowledge.evidence = c.knowledge.evidence.filter(e => e.id !== '%s'); delete c.knowledge.hold2.reference; return K.validate(c).ok; })() }; })()""" % (REF, REF, REF))
    o['errs'] = errs; cx.close(); return o
with sync_playwright() as p:
    br = p.chromium.launch()
    a = play(br, 'A')
    ck('1 Sam assigned at 09:00, nothing done yet: no line, no record, no reference in the snapshot', a['planned']['said'] == 0 and REF not in a['planned']['cards'] and a['planned']['reference'] is None, a['planned'])
    ck('1 the 14:00 report is open (the inspection record is filed): the reference is not filed yet, and nothing was said', 'EV_HOLD2_FOUND' in a['report_open']['cards'] and REF not in a['report_open']['cards'] and a['report_open']['said'] == 0, a['report_open']['cards'])
    ck('1 after the report: Sam’s line once, the record once (one discovery, one card), before the 14:10 decision', a['revise']['said'] == 1 and a['revise']['found'] == 1 and a['revise']['obtained'] == 1 and a['revise']['cards'].count(REF) == 1, a['revise'])
    ck('1 at 17:30 still once; asking the action again says and files nothing', a['end']['said'] == 1 and a['end']['found'] == 1 and a['again']['said'] == 1 and a['again']['found'] == 1 and a['again']['obtained'] == 1 and a['again']['cards'].count(REF) == 1, a['again'])
    ck('1 the inspection record is kept as it was: still filed, still the only evidence of the Hold 2 stages', 'EV_HOLD2_FOUND' in a['end']['cards'] and all(REF not in e for e in a['end']['stageEv']) and ['EV_HOLD2_FOUND'] in a['end']['stageEv'], a['end']['stageEv'])
    ck('1 the catalogue line, Sam’s, in both languages', a['line'] == ['I marked H2-01’s position on the deck, too. At least we’ll have something to compare it to if it shifts.', '我也在甲板上标了 H2-01 现在的位置。之后要是动了，至少有个对照。', 'sam', 'NL_D23_BRIDGE_H2_CHALK_001'], a['line'])
    ck('1 the reference record gives no measurement: no "6", no "mm", no 毫米, nothing about damage or a shift having happened', not any(w in a['end']['text'] for w in ('6 mm', 'mm', '毫米', 'damage', '损坏', 'shifted', '移位')), a['end']['text'])
    r = a['end']['reference']
    ck('4 snapshot: the reference with its provenance (Sam, Day 23, H2-01, floor position, his inspection record), and the state is valid', r == {'evidence': REF, 'source_evidence': 'EV_HOLD2_FOUND', 'marked_by': 'SAM', 'marked_day': 23, 'object': 'H2-01', 'kind': 'CRATE_FLOOR_POSITION'} and a['end']['performers'] == ['SAM'] and a['end']['valid'] == [], (r, a['end']['valid']))
    ck('4 a reference cannot be added to a state that has no filed record, cannot be a measurement, cannot be Marek’s; a state without record and reference (an older save) is valid and has none', a['forge'] == {'added_without_record': False, 'measured': False, 'by_marek': False, 'older_save': True}, a['forge'])
    ck('1 no page errors', not a['errs'], a['errs'])
    m = play(br, 'MAREK')
    ck('2 Marek inspects alone: his record is filed, no line, no reference record, none in the snapshot (Sam did not inspect)', 'EV_HOLD2_MAREK' in m['end']['cards'] and m['end']['said'] == 0 and REF not in m['end']['cards'] and m['end']['reference'] is None and m['end']['performers'] == ['MAREK'] and m['again']['said'] == 0 and not m['errs'], (m['end']['cards'], m['end']['reference']))
    ck('2 a reference forged into that state is refused (no record of Sam’s, Sam not an inspector)', m['forge']['added_without_record'] is False and m['forge']['by_marek'] is False, m['forge'])
    n = play(br, 'NONE')
    ck('2 nobody sent to Hold 2: not inspected, no line, no record, no reference', n['end']['inspected'] is False and n['end']['said'] == 0 and REF not in n['end']['cards'] and n['end']['reference'] is None and not n['errs'], n['end']['cards'])
    t = play(br, 'TEAM')
    ck('3 Sam and Marek together: the line and the record once; provenance names their joint record; Sam is an inspector', t['end']['said'] == 1 and t['end']['cards'].count(REF) == 1 and (t['end']['reference'] or {}).get('source_evidence') == 'EV_HOLD2_TEAM' and 'SAM' in t['end']['performers'] and t['end']['valid'] == [] and not t['errs'], t['end']['reference'])
    w = play(br, 'A', world='NOMINAL_TENSION')
    ck('3 the world where Sam finds nothing loose: he inspected, so the mark is filed; it claims no looseness', w['end']['said'] == 1 and w['end']['cards'].count(REF) == 1 and (w['end']['reference'] or {}).get('source_evidence') == 'EV_HOLD2_OK' and not w['errs'], w['end']['reference'])
    z = play(br, 'B', lang='zh')
    ck('5 Chinese, Sam with the Captain: the line and the record once, provenance = their record', z['end']['said'] == 1 and z['end']['cards'].count(REF) == 1 and (z['end']['reference'] or {}).get('source_evidence') == 'EV_HOLD2_FOUND_CAPT' and not z['errs'], z['end']['reference'])
    br.close()
print(f'\n{sum(R)} passed, {len(R) - sum(R)} failed')
