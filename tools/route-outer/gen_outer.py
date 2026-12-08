#!/usr/bin/env python3
"""Builds content/route-outer.js and .zh.js from the V3.3 string catalogue. Usage: gen_outer.py <catalogue.json> <repo>"""
import json, re, sys
cat = {s['id']: s for s in json.load(open(sys.argv[1], encoding='utf-8'))['strings']}
REPO = sys.argv[2]
WHO = {'Jonas': 'jonas', 'Claire': 'claire', 'Sam': 'sam', 'Marek': 'marek', 'Captain': 'captain', 'You': 'captain', 'Northlight Ops': 'northlight_ops'}
# names a Chinese line shows for speakers whose character name is English-only (content/day23.zh.js does the same for the Captain)
ZH_AS = {'captain': '船长', 'northlight_ops': 'Northlight 研究站'}
# NL_D24_04_004: the last sentence of the catalogue text names a developer stage id and "the Core" (an eligibility note
# for developers); the player-facing card ends before it.
CUT = {'NL_D24_04_004': (' If current records still allow', '若当前记录还允许')}
# a prompt may use only the part of a catalogue string before a marker: (string id, English marker, Chinese marker)
PART = lambda sid, a, b: ('PART', sid, a, b)
# [12-01, amendment: reassignment without a shared quota] NL_D24_06_021: the English spoke of a switch "left"; it now says
# what the Chinese always said (the decision is not taken back today). NL_D24_02_010, NL_D24_06_030 and NL_D24_06_031
# (the used-up allowance) are no longer generated at all.
OVR = {'NL_D24_06_021': ('If we pull Marek off now, there’s no changing it back today. Whatever stays unfinished will have to come first tomorrow morning.', '现在调走 Marek，今天就没法再改主意了。今天留下的活，明早得先处理。'),
       'NL_D24_03_016': ('Half a pot of strong early-morning coffee sits in the drip machine’s glass carafe, mugs hanging on their hooks while the grey-blue horizon lifts and falls outside the porthole.',
                         '滴滤咖啡机的玻璃壶里还剩半壶早起煮的浓咖啡，杯子稳稳挂在挂钩上，窗外灰蓝海平线正缓缓起伏。')}
def who_of(sid):
    sp = cat[sid]['speaker'].split('(')[0].strip()
    return WHO.get(sp)
def strip_common(t):
    t = t.strip()
    t = re.sub(r'^\*?[（(][^）)]*[）)]\*?\s*', '', t)            # leading stage direction
    t = re.sub(r'\s*\*[（(][^）)]*[）)]\*\s*', ' ', t)            # inline stage direction in emphasis
    t = t.replace('*', '')
    t = re.sub(r'\s*[（(]\s*`[^`]*`\s*[）)]', '', t)               # (`C23-H2`)
    t = re.sub(r'`[^`]*`\s*·\s*', '', t)                           # `D24-SWELL` · Today Only  ->  Today Only
    t = t.replace('`', '')
    return t.strip()
LIVE = '{{sharedFilmRemaining}}'
def en(sid, sub=None):
    if sid in OVR: return OVR[sid][0]
    s = cat[sid]; t = strip_common(s['en'])
    if sid in CUT: t = t.split(CUT[sid][0])[0].strip()
    if len(t) > 1 and t[0] == '"' and t[-1] == '"': t = t[1:-1]
    t = t.replace('"', '”') if t.count('"') == 0 else re.sub(r'"([^"]*)"', r'“\1”', t)
    t = t.replace("'", '’').replace('gray', 'grey').replace('Gray', 'Grey')
    t = re.sub(r'(?<=\s)’(?=\w)', '‘', t)
    if s['speaker'].startswith('Narrator'):
        t = t.replace('bridge intercom', 'wheelhouse intercom').replace('lower bridge glass', 'lower wheelhouse windows').replace('bridge glass', 'wheelhouse windows')
        t = re.sub(r'^Bridge\.', 'Wheelhouse.', t); t = re.sub(r'\bonto the bridge\b', 'into the wheelhouse', t); t = re.sub(r'\bbridge\b', 'wheelhouse', t); t = re.sub(r'\bBridge view\b', 'Wheelhouse view', t)
    if sub: t = t.replace(sub[0], sub[1])
    assert '{{' not in t.replace(LIVE, ''), (sid, t)   # the live film count stays a token: the engine fills it
    return t
def zh(sid, sub=None):
    if sid in OVR: return OVR[sid][1]
    t = strip_common(cat[sid]['zh'])
    if sid in CUT: t = t.split(CUT[sid][1])[0].strip()
    if len(t) > 1 and t[0] == '“' and t[-1] == '”' and t.count('“') == 1: t = t[1:-1]
    for a, b in (('Cormorant（鸬鹚号）', 'Cormorant 号'), ('鸬鹚号', 'Cormorant 号'), ('Point Meridian', 'Meridian 岬'), ('北光研究站', 'Northlight 研究站'), ('北光站', 'Northlight 研究站'),
                 ('二号货舱', '2 号货舱'), ('Hold 2', '2 号货舱'), ('海底阀箱', '海底门')):
        t = t.replace(a, b)
    t = re.sub(r'(?<=[\u4e00-\u9fff（]) ?Captain ?(?=[\u4e00-\u9fff）])', '船长', t); t = t.replace('Captain', '船长')
    t = re.sub(r'Day\s*(\d+)', r'第 \1 天', t)
    t = re.sub(r'(?<=[一-鿿，。；：])第 (\d+) 天', r'第 \1 天', t)
    if sub: t = t.replace(sub[0], sub[2])
    t = re.sub(r'(?<=[\u4e00-\u9fff])Northlight 研究站', ' Northlight 研究站', t)
    t = t.replace('2 号货舱（2 号货舱）', '2 号货舱').replace('（Sea-chest）', '')
    t = re.sub(r'(?<=[\u4e00-\u9fff])2 号货舱', ' 2 号货舱', t); t = re.sub(r'号货舱 (?=[\u4e00-\u9fff])', '号货舱', t); t = re.sub(r'(第 \d+ 天) (?=[\u4e00-\u9fff])', r'\1', t)
    t = re.sub(r'(?<=[\u4e00-\u9fff]) 第 (\d+) 天', r'第 \1 天', t); t = t.replace('Meridian 岬 ', 'Meridian 岬')
    assert '{{' not in t.replace(LIVE, ''), (sid, t)   # the live film count stays a token: the engine fills it
    return t
q = lambda s: "'" + s.replace('\\', '\\\\').replace("'", "\\'") + "'"
S = lambda *c: ['state:' + x if not x.startswith('!') else '!state:' + x[1:] for x in c]

# ── dialogues: id -> [(string id, [conditions], extra js, substitution)] ──
A = S('sc=RESOLVED', 'sent.MAREK=HOLD2'); B = S('h2=TOOL_SECURED_RESOLVED', 'sent.MAREK=SEA_CHEST'); Cc = S('!h2=TOOL_SECURED_RESOLVED', 'sc=OPEN', 'sent.MAREK=HOLD2')
D1 = S('!h2=TOOL_SECURED_RESOLVED', 'sent.MAREK=SEA_CHEST', '!noon=1B'); D2 = S('sent.MAREK=RESERVE')
X1 = S('res.HOLD2=RESOLVED', 'h2sam', '!noondec=REASSIGN'); X2 = S('res.HOLD2=RESOLVED', '!h2sam', '!noondec=REASSIGN'); I1 = S('res.HOLD2=OPEN', 'did.HOLD2.INSPECT_SUPPORTS'); O1 = S('res.HOLD2=OPEN', '!did.HOLD2.INSPECT_SUPPORTS')
SB = S('res.SEA_CHEST=RESOLVED', 'h2e=TOOL_SECURED_RESOLVED')
# Wording approved by Xi Hu on 2026-11-30 for the state the catalogue lacks: the passage was reviewed, no reliable arrival window exists.
ETA_CONSULT = ('We checked our progress yesterday, but we still don’t have a reliable arrival window to give Northlight.', '昨天我们已经核对过航程了，但目前还是没有一个足够可靠的到港时间窗可以报给 Northlight。')
ETA_REQUEST = ('Northlight, we’ve checked our progress, but we still can’t give you a reliable arrival window. We’d like to request a provisional arrangement for now. Over.', 'Northlight，我们已经核对过航程进度，但目前还无法提供可靠的到港时间窗。我们希望先做一个暂定安排。完毕。')
ETA_STATUS = ('Passage reviewed · Arrival window unavailable', '航程已核对 · 到港时间窗尚未确定')
# a line: catalogue string id (or None with text=(en, zh): PLACEHOLDER wording, listed in the README), conditions, extra js, substitution, speaker override
L = lambda sid, cond=None, extra=None, sub=None, who=None, text=None: ('L', sid, cond or [], extra, sub, who, text)
# a choice: id, options. An option: id, string id of its text, `when` conditions, js of its own actions, the lines that follow
CH = lambda cid, opts: ('C', cid, opts)
OPT = lambda oid, sid, when=None, do=None, then=None: (oid, sid, when or [], do, then or [])
# a radio line said by whoever holds the radio: the same string, once for each possible operator
LR = lambda sid, cond=None: [L(sid, (cond or []) + S('recv=CLAIRE'), who='claire'), L(sid, (cond or []) + S('recv=CAPTAIN'), who='captain')]
JONAS_OUT = "do: [{ actor: { id: 'jonas', hide: true, exit: 'down' } }]"
DLG = [
 ('D24-00 · 06:15', 'outer_d24_00_open', [L('NL_D24_00_001')]),
 ('D24-02 · 07:45 · Jonas hands over', 'outer_d24_02_jonas', [L('NL_D24_02_001'), L('NL_D24_02_002', extra=JONAS_OUT)]),
 ('D24-02 · the crew, by what Day 23 left open (Hold 2 three-state × sea-chest). DEC-05 is not approved: no Northern Star report exists, so Claire’s "quiet channel" line is always said', 'outer_d24_02_crew', [
   L('NL_D24_02_003'),
   L('NL_D24_02_004', S('h2=NOT_INSPECTED', 'sc=RESOLVED')), L('NL_D24_02_005', S('h2=NOT_INSPECTED', 'sc=RESOLVED')),
   L('NL_D24_02_006', S('h2=INSPECTED_UNRESOLVED', 'sc=RESOLVED')), L('NL_D24_02_007', S('h2=INSPECTED_UNRESOLVED', 'sc=RESOLVED')),
   L('NL_D24_02_008', S('h2=TOOL_SECURED_RESOLVED', 'sc=OPEN', 'sc1')), L('NL_D24_02_009', S('h2=TOOL_SECURED_RESOLVED', 'sc=OPEN', '!sc1')),
   L('NL_D24_02_011', S('h2=NOT_INSPECTED', 'sc=OPEN')), L('NL_D24_02_012', S('h2=NOT_INSPECTED', 'sc=OPEN')), L('NL_D24_02_013', S('h2=NOT_INSPECTED', 'sc=OPEN')),
   L('NL_D24_02_015', S('h2=INSPECTED_UNRESOLVED', 'sc=OPEN')), L('NL_D24_02_016', S('h2=INSPECTED_UNRESOLVED', 'sc=OPEN')), L('NL_D24_02_017', S('h2=INSPECTED_UNRESOLVED', 'sc=OPEN')),
   L('NL_D24_02_014', S('!h2=TOOL_SECURED_RESOLVED', 'sc=OPEN')),
   L('NL_D24_02_018')]),
 ('D24-03 · hotspot B', 'outer_d24_03_sketchbook', [L('NL_D24_03_008'), L('NL_D24_03_009'), L('NL_D24_03_010'), L('NL_D24_03_011')]),
 ('D24-03 · hotspot C: held ready, shown by no scene (no engine-room scenery yet)', 'outer_d24_03_cassette', [L('NL_D24_03_012'), L('NL_D24_03_013'), L('NL_D24_03_014')]),
 ('D24-03 · hotspot D, coffee corner', 'outer_d24_03_coffee', [L('NL_D24_03_016')]),
 *[(f'{beat} · photo spot #{n}: the player’s own choice. "Take a Photo" is the only thing that uses a sheet (one, once); with no film the scenery is still there', dlg, [
   CH(dlg + '_choice', [OPT('take', 'NL_D24_03_005', S('canphoto.' + pid), "[{ dayPhoto: '" + pid + "' }]"), OPT('no_film', 'NL_D24_03_006', S('film=0', '!photo.' + pid)), OPT('skip', skip)])])
   for beat, n, dlg, pid, skip in (('D24-03', 1, 'outer_d24_03_photo', 'outer_photo_d24_fulmars', 'NL_D24_03_007'), ('D24-10', 2, 'outer_d24_10_photo', 'outer_photo_d24_sunset', 'NL_D24_10_005'), ('D25-02', 3, 'outer_d25_02_photo', 'outer_photo_d25_mist', 'NL_D25_02_007'))],
 ('D24-10 · Sam with the camera: the film that is really left ({{sharedFilmRemaining}} is the live count), then his line by the state of Hold 2', 'outer_d24_10_sam', [
   L('NL_D24_10_007', S('filmband=SIX_PLUS')), L('NL_D24_10_008', S('filmband=TWO_TO_FIVE')), L('NL_D24_10_009', S('filmband=ONE')), L('NL_D24_10_010', S('filmband=NONE')),
   L('NL_D24_10_011', S('h2=TOOL_SECURED_RESOLVED')), L('NL_D24_10_012', S('h2=INSPECTED_UNRESOLVED')), L('NL_D24_10_013', S('h2=NOT_INSPECTED'))]),
 ('D25-02 · the Mess in the morning: Sam on yesterday’s photograph only if one was really taken on Day 24; Marek by the lock', 'outer_d25_02_mess', [
   L('NL_D25_02_002', S('photoday.24')), L('NL_D25_02_004', S('lock=FREE')), L('NL_D25_02_005', S('!lock=FREE'))]),
 ('D25-07 A · Sam and the film that is left, by the live count and by whether the two of you talked about it at sunset', 'outer_d25_07_sam', [
   L('NL_D25_07_003', S('filmband=SIX_PLUS') + ['outer_sam_photo_talk_d24']), L('NL_D25_07_004', S('filmband=SIX_PLUS') + ['!outer_sam_photo_talk_d24']),
   L('NL_D25_07_005', S('filmband=TWO_TO_FIVE') + ['outer_sam_photo_talk_d24']), L('NL_D25_07_006', S('filmband=TWO_TO_FIVE') + ['!outer_sam_photo_talk_d24']),
   L('NL_D25_07_007', S('filmband=ONE') + ['outer_sam_photo_talk_d24']), L('NL_D25_07_008', S('filmband=ONE') + ['!outer_sam_photo_talk_d24']), L('NL_D25_07_009', S('filmband=NONE'))]),
 ('D24-05 · 10:30 · Sam’s report, only when he really saw it (the scene is entered only with his filed report). The card can be opened or left: it is filed either way', 'outer_d24_05_report', [
   L('NL_D24_05_001'), L('NL_D24_05_002', S('obs=SWELL_NEAR_H2')), L('NL_D24_05_009', S('obs=RESERVE_PASSAGE')), L('NL_D24_05_003'),
   CH('outer_d24_05_card', [OPT('view', 'NL_D24_05_004', do="[{ dayCard: { evidence: 'EV_D24_SAM_CARGO_NOTE', note: 'outer_d24_sam_cargo_note', where: 'call' } }]"), OPT('dismiss', 'NL_D24_05_005')])]),
 ('D24-06 · 12:00 · branch 1B: gated by Sam’s filed report, Marek sent to the sea-chest, Hold 2 inspected and unresolved. The one decision of this event (the answer is committed when it is picked, once). Lines 018–020 describe a filter stage still open this morning', 'outer_d24_06_1b', [
   L('NL_D24_06_016'), L('NL_D24_06_017'), L('NL_D24_06_018', S('!sc1e')), L('NL_D24_06_019', S('!sc1e')), L('NL_D24_06_020', S('!sc1e')),
   L('NL_D24_06_021', S('noonchoice')),
   CH('outer_d24_06_decision', [
     OPT('keep', 'NL_D24_06_022', S('noonchoice'), "[{ dayNoon: 'KEEP' }]", [L('NL_D24_06_023'), L('NL_D24_06_024'), L('NL_D24_06_025')]),
     OPT('reassign', 'NL_D24_06_026', S('noonchoice'), "[{ dayNoon: 'REASSIGN' }]", [L('NL_D24_06_027'), L('NL_D24_06_028'), L('NL_D24_06_029')])])]),
 ('D24-07 · 14:00–14:10 · the handover, only after the reassignment was chosen', 'outer_d24_07_handover', [L('NL_D24_07_001'), L('NL_D24_07_002')]),
 ('D24-06 · 12:00 · noon, by the 09:00 dispatch. Branch 1A-A, 1A-B, 1C, 1D (1B is its own dialogue above). Marek in Reserve keeps 1D: nothing is assigned at noon', 'outer_d24_06_noon', [
   L('NL_D24_06_001', A), L('NL_D24_06_003', A), L('NL_D24_06_004', A), L('NL_D24_06_005', A + S('h2e=INSPECTED_UNRESOLVED')), L('NL_D24_06_006', A + S('h2e=NOT_INSPECTED')), L('NL_D24_06_007', A), L('NL_D24_06_008', A), L('NL_D24_06_009', A),
   L('NL_D24_06_010', B), L('NL_D24_06_011', B), L('NL_D24_06_012', B + S('sc1e')), L('NL_D24_06_013', B + S('!sc1e')), L('NL_D24_06_014', B), L('NL_D24_06_015', B),
   L('NL_D24_06_032', Cc), L('NL_D24_06_033', Cc), L('NL_D24_06_034', Cc),
   L('NL_D24_06_035', D1), L('NL_D24_06_036', D1), L('NL_D24_06_037', D1 + S('on.SAM=HOLD2')), L('NL_D24_06_038', D1 + S('!on.SAM=HOLD2')),
   L('NL_D24_06_035', D2), L('NL_D24_06_036', D2), L('NL_D24_06_039', D2)]),
 ('D24-08 · 15:45 · what the settled work reports, each result on its own (never by the dispatch alone)', 'outer_d24_08_results', [
   L('NL_D24_08_001', X1), L('NL_D24_08_002', X1), L('NL_D24_08_003', X1), L('NL_D24_08_004', X1), L('NL_D24_08_005', X1), L('NL_D24_08_006', X1),
   L('NL_D24_08_007', X2), L('NL_D24_08_008', X2 + S('team.HOLD2=CAPTAIN+MAREK')), L('NL_D24_08_009', X2 + S('team.HOLD2=MAREK')),
   L('NL_D24_08_010', I1 + S('team.HOLD2=SAM')), L('NL_D24_08_011', I1 + S('team.HOLD2=SAM')), L('NL_D24_08_012', I1 + S('team.HOLD2=SAM')),
   L('NL_D24_08_013', I1 + S('team.HOLD2=CAPTAIN+SAM')), L('NL_D24_08_014', I1 + S('team.HOLD2=CAPTAIN+SAM')), L('NL_D24_08_015', I1 + S('team.HOLD2=CAPTAIN+SAM')),
   L('NL_D24_08_016', O1), L('NL_D24_08_017', O1 + S('team.HOLD2=CAPTAIN+SAM')),
   L('NL_D24_08_018', SB), L('NL_D24_08_019', SB + S('sc1e')), L('NL_D24_08_020', SB + S('sc1e')), L('NL_D24_08_021', SB + S('sc1e')),
   L('NL_D24_08_022', SB + S('!sc1e')), L('NL_D24_08_023', SB + S('!sc1e')), L('NL_D24_08_024', SB + S('!sc1e')),
   L('NL_D24_08_025', S('res.SEA_CHEST=RESOLVED', '!h2e=TOOL_SECURED_RESOLVED', '!report')),
   L('NL_D24_08_026', S('noon=1B', 'res.SEA_CHEST=RESOLVED')), L('NL_D24_08_027', S('noon=1B', 'res.SEA_CHEST=RESOLVED')), L('NL_D24_08_028', S('noon=1B', 'res.SEA_CHEST=RESOLVED')),
   L('NL_D24_08_029', S('noondec=REASSIGN', 'res.HOLD2=RESOLVED')), L('NL_D24_08_030', S('noondec=REASSIGN', 'res.HOLD2=RESOLVED')),
   L('NL_D24_08_032', S('by.D24-SWELL=CLAIRE')), L('NL_D24_08_033', S('by.D24-SWELL=CAPTAIN')), L('NL_D24_08_034', S('by.D24-SWELL=SAM'))]),
 ('D24-09 · 17:45 · Claire, maintenance × arrival estimate. "Reconciled" needs an approved window (DEC-02): not reachable yet', 'outer_d24_09_summary', [
   L('NL_D24_09_001', S('maint=CLEARED', 'eta=RECONCILED')), L('NL_D24_09_002', S('maint=CLEARED', '!eta=RECONCILED')),
   L('NL_D24_09_003', S('maint=BACKLOG', 'eta=RECONCILED')), L('NL_D24_09_004', S('maint=BACKLOG', '!eta=RECONCILED'))]),
 ('D24-10 · dusk, on the Foredeck: the mandatory opening', 'outer_d24_10_sunset', [L('NL_D24_10_001'), L('NL_D24_10_002'), L('NL_D24_10_003')]),
 ('D24-11 · Jonas takes the wheel', 'outer_d24_11_jonas', [L('NL_D24_11_001'), L('NL_D24_11_002', S('maint=BACKLOG')), L('NL_D24_11_003', S('maint=CLEARED'))]),
 ('D25-01 · 07:30', 'outer_d25_01_open', [L('NL_D25_01_001'), L('NL_D25_01_002', extra=JONAS_OUT)]),
 ('D25-01 · Marek and Claire, by the Day 25 lock and the arrival estimate. {{overdueSingleCoreName}} is bound to the one Core that is due', 'outer_d25_01_state', [
   L('NL_D25_01_003', S('lock=FREE')),
   L('NL_D25_01_004', S('lock=LOCKED_SINGLE', 'lockdue.HOLD2', 'h2=NOT_INSPECTED')),
   L('NL_D25_01_005', S('lock=LOCKED_SINGLE', 'lockdue.HOLD2', 'h2=INSPECTED_UNRESOLVED'), sub=('{{overdueSingleCoreName}}', 'Hold 2', '2 号货舱')),
   L('NL_D25_01_005', S('lock=LOCKED_SINGLE', 'lockdue.SEA_CHEST'), sub=('{{overdueSingleCoreName}}', 'The sea-chest', '海底门')),
   L('NL_D25_01_006', S('lock=LOCKED_DUAL_CHOOSE')),
   L('NL_D25_01_007', S('eta=RECONCILED')), L('NL_D25_01_008', S('eta=OPEN'))]),
 ('D25-01 · always said', 'outer_d25_01_radio_window', [L('NL_D25_01_009')]),
 ('D25-04 · 11:30 · the Northlight radio window, held by whoever was sent to it at 09:00 (Claire speaks only when it is hers). The estimate is described as it stands AT THE CALL. No arrival window is approved (DEC-02): the first answer is NL_D25_04_059, route A and every line with a window are not reachable, and when the run was reconciled before today there is no approved line that says so, so the status lines are left out there', 'outer_d25_04_call', [
   L('NL_D25_04_002'), *LR('NL_D25_04_003'), L('NL_D25_04_004'),
   L('NL_D25_04_006', S('recv=CLAIRE', 'etacall=STARTED_0900')), L('NL_D25_04_007', S('recv=CLAIRE', 'etacall=NOT_STARTED')),
   L('NL_D25_04_009', S('recv=CAPTAIN', 'etacall=STARTED_0900')), L('NL_D25_04_010', S('recv=CAPTAIN', 'etacall=NOT_STARTED')),
   L(None, S('recv=CLAIRE', 'etacall=DONE_BEFORE_TODAY'), who='claire', text=(ETA_CONSULT[0], ETA_CONSULT[1], 'XH_1130_ETA_CONSULT')),
   CH('outer_d25_04_round1', [
     OPT('receiving_now', 'NL_D25_04_059', then=[
       L('NL_D25_04_025', S('recv=CLAIRE')), L('NL_D25_04_026', S('recv=CAPTAIN')),
       L('NL_D25_04_027', S('!etacall=DONE_BEFORE_TODAY')), *LR('NL_D25_04_028', S('etacall=STARTED_0900')), *LR('NL_D25_04_029', S('etacall=NOT_STARTED')),
       L('NL_D25_04_060'), L('NL_D25_04_061', S('recv=CLAIRE', '!etacall=DONE_BEFORE_TODAY')),
       CH('outer_d25_04_round2_b', [
         OPT('b1', 'NL_D25_04_032', do="[{ dayRadio: { first: 'RECEIVING_NOW', second: '1' } }]", then=[*LR('NL_D25_04_033'), L('NL_D25_04_034')]),
         OPT('b2', 'NL_D25_04_035', do="[{ dayRadio: { first: 'RECEIVING_NOW', second: '2' } }]", then=[*LR('NL_D25_04_036'), L('NL_D25_04_037')])])]),
     OPT('tentative', 'NL_D25_04_012', then=[
       L('NL_D25_04_040', S('recv=CLAIRE', 'etacall=STARTED_0900')), L('NL_D25_04_041', S('recv=CAPTAIN', 'etacall=STARTED_0900')),
       L('NL_D25_04_042', S('recv=CLAIRE', 'etacall=NOT_STARTED')), L('NL_D25_04_043', S('recv=CAPTAIN', 'etacall=NOT_STARTED')),
       # approved by Xi Hu 2026-11-30 (not in the V3.3 catalogue): the truthful state "passage reviewed, no reliable window", said by whoever holds the radio
       *[L(None, S('recv=' + r, 'etacall=DONE_BEFORE_TODAY'), who=w, text=(ETA_REQUEST[0], ETA_REQUEST[1], 'XH_1130_ETA_REQUEST')) for r, w in (('CLAIRE', 'claire'), ('CAPTAIN', 'captain'))],
       L('NL_D25_04_044'),
       CH('outer_d25_04_round2_c', [
         OPT('c1', 'NL_D25_04_045', do="[{ dayRadio: { first: 'TENTATIVE', second: '1' } }]", then=[*LR('NL_D25_04_046'), L('NL_D25_04_047')]),
         OPT('c2', 'NL_D25_04_048', do="[{ dayRadio: { first: 'TENTATIVE', second: '2' } }]", then=[*LR('NL_D25_04_049'), L('NL_D25_04_050')])])])])]),
 ('D25-04 · after the call, by its recorded outcome', 'outer_d25_04_close', [
   L('NL_D25_04_051'),
   L('NL_D25_04_054', S('arr=PROVISIONAL_HOLD', 'recv=CLAIRE')), L('NL_D25_04_055', S('arr=PROVISIONAL_HOLD', 'recv=CAPTAIN')),
   L('NL_D25_04_056', S('arr=NONE', 'recv=CLAIRE')), L('NL_D25_04_057', S('arr=NONE', 'recv=CAPTAIN'))]),
 ('D25-05 · 11:30 · nobody was sent to the radio: the window passes', 'outer_d25_05_silent', [L('NL_D25_05_001'), L('NL_D25_05_002')]),
 ('D25-06 · afternoon · what the settled work reports. Marek’s delayed observation comes first, and only when his work today really filed it', 'outer_d25_06_results', [
   L('NL_D25_06_010', S('saw.HOLD2')),
   L('NL_D25_06_001', S('res.HOLD2=RESOLVED', 'h2e=NOT_INSPECTED')),
   L('NL_D25_06_002', S('res.HOLD2=RESOLVED', '!h2e=NOT_INSPECTED', 'sc=RESOLVED')), L('NL_D25_06_009', S('res.HOLD2=RESOLVED', '!h2e=NOT_INSPECTED', 'sc=OPEN')),
   L('NL_D25_06_003', S('on.MAREK=HOLD2', '!res.HOLD2=RESOLVED')),
   L('NL_D25_06_004', S('res.SEA_CHEST=RESOLVED', 'sc1e')), L('NL_D25_06_005', S('res.SEA_CHEST=RESOLVED', '!sc1e')), L('NL_D25_06_006', S('on.MAREK=SEA_CHEST', '!res.SEA_CHEST=RESOLVED')),
   L('NL_D25_06_007', S('lockwas=LOCKED_DUAL_CHOOSE', 'lockchose=HOLD2', 'sc=OPEN'), sub=('{{queuedCoreName}}', 'The sea-chest', '海底门')),
   L('NL_D25_06_007', S('lockwas=LOCKED_DUAL_CHOOSE', 'lockchose=SEA_CHEST', '!h2=TOOL_SECURED_RESOLVED'), sub=('{{queuedCoreName}}', 'Hold 2', '2 号货舱'))]),
 ('D25-07 · evening · Jonas before the night watch', 'outer_d25_07_jonas', [L('NL_D25_07_010'), L('NL_D25_07_011'), L('NL_D25_07_012', S('!lockwas=FREE')), L('NL_D25_07_013', S('lockwas=FREE'))]),
 ('D25-08 · night · the Captain’s log: what was agreed with Northlight and what was promised, from the recorded call and commitments (NL_D25_08_002 needs two generated summaries the catalogue does not define: left out)', 'outer_d25_08_log', [
   L('NL_D25_08_001'),
   L('NL_D25_08_003', S('arr=COORDINATION_ACCEPTED')), L('NL_D25_08_004', S('arr=PROVISIONAL_HOLD')), L('NL_D25_08_005', S('arr=NONE', '!radioout=NOT_CONTACTED')), L('NL_D25_08_006', S('radioout=NOT_CONTACTED')),
   L('NL_D25_08_007', S('commit.DAY26_ETA_REVIEW_CALL')), L('NL_D25_08_008', S('commit.DAY26_ROSTER_CALLBACK')), L('NL_D25_08_009', S('commit.PROMPT_NOTICE_ON_MATERIAL_SHIFT')),
   L('NL_D25_08_010', S('!commit.DAY26_ETA_REVIEW_CALL', '!commit.DAY26_ROSTER_CALLBACK')),
   L('NL_D25_08_011')]),
]
# ── prompts: texts the shared board and result page show for this route (id -> string id or (en, zh)) ──
PROMPTS = [
 ('outer_d24_board_when', ('Day 24 · 09:00 ST', '第 24 天 · 船时 09:00')),
 ('outer_d24_board_confirm', 'NL_D24_04_012'),
 ('outer_d24_card_h2_inspect_t', 'NL_D24_04_001'), ('outer_d24_card_h2_inspect_b', 'NL_D24_04_002'),
 ('outer_d24_card_h2_secure_t', 'NL_D24_04_003'), ('outer_d24_card_h2_secure_b', 'NL_D24_04_004'),
 ('outer_d24_card_sc_t', 'NL_D24_04_005'), ('outer_d24_card_sc_half_b', 'NL_D24_04_006'), ('outer_d24_card_sc_full_b', 'NL_D24_04_007'),
 ('outer_d24_card_eta_t', 'NL_D24_04_008'), ('outer_d24_card_eta_b', 'NL_D24_04_009'),
 ('outer_d24_card_swell_t', 'NL_D24_04_010'), ('outer_d24_card_swell_b', 'NL_D24_04_011'),
 ('outer_d24_results_when', ('Day 24 · {{dayResultsFrom}}–{{dayResultsTo}} ST', '第 24 天 · 船时 {{dayResultsFrom}}–{{dayResultsTo}}')),   # live: the first and last result on the page [R2]
 ('outer_d24_res_h2_done', 'NL_D24_UI_CORE_001'), ('outer_d24_res_h2_open', 'NL_D24_UI_CORE_002'), ('outer_d24_res_sc_done', 'NL_D24_UI_CORE_003'),
 # PLACEHOLDER WORDING (not in the catalogue): NL_D24_08_035 says "Reconciled — ready for tomorrow's radio window" and needs an approved arrival window (DEC-02).
 ('outer_d24_res_eta_logged', ETA_STATUS),   # Passage Log status, approved 2026-11-30
 ('outer_d24_res_swell_done', ('Own-ship roll and swell observations are filed with their time and place.', '本船的横摇和涌浪观察已连同时间、地点归档。')),
 # the red-ink line Marek writes at the handover: the text inside NL_D24_07_001
 ('outer_d24_res_sc_stage1', ('Filter cleaned and reassembled (Stage 1 complete); cooling flow pending.', '滤网已清并复装（一阶段完成）；冷却水流待查。')),
 # shared photography: captions of this route's photographs (PROVISIONAL: the catalogue names the spots, not the prints) and the empty wall (the second half of NL_D24_03_015)
 ('outer_photo_outer_photo_d24_fulmars', ('Fulmars off the foredeck', '前甲板外的管鼻鹱')), ('outer_photo_outer_photo_d24_sunset', ('The northern sunset', '北方的日落')), ('outer_photo_outer_photo_d25_mist', ('Morning mist and open sea', '清晨海雾与远海')),
 ('outer_wall_empty', ('The board holds only a few empty pushpins and an old routing note.', '软木板上只留着几枚空图钉与一张旧航线备忘条。')),
 # the Reserve arrangement (approved 11-30 as a design addition; its wording is PROVISIONAL)
 ('outer_d24_arr_sam_passage', ('Ask Sam to pass the Hold 2 companionway this morning', '请 Sam 上午经过一趟 2 号货舱通道')),
 ('outer_d24_arr_sam_passage_note', ('Only while Sam stays in Reserve. Not an assignment: no task is done by it.', '只在 Sam 留作预备时有效。这不是派工，不算完成任何工作。')),
 ('outer_d24_rec_sam_note', ('Sam’s cargo note · 10:30', 'Sam 的货物记录 · 10:30')),
 ('outer_d24_results_go', ('Continue', '继续')),
 ('outer_d25_results_when', ('Day 25 · {{dayResultsFrom}}–{{dayResultsTo}} ST', '第 25 天 · 船时 {{dayResultsFrom}}–{{dayResultsTo}}')),
 ('outer_d25_res_h2_done', PART('NL_D24_UI_CORE_001', '; this Core', '，Day 25')),
 ('outer_d25_rec_delayed', ('Hold 2 · Marek’s observation', '2 号货舱 · Marek 的观察记录')),
 ('outer_d25_board_when', ('Day 25 · 09:00 ST', '第 25 天 · 船时 09:00')),
 ('outer_d25_board_confirm', 'NL_D25_03_009'),
 ('outer_d25_lock_single', 'NL_D25_03_001'), ('outer_d25_lock_dual', 'NL_D25_03_002'), ('outer_d25_choose_h2', 'NL_D25_03_003'), ('outer_d25_choose_sc', 'NL_D25_03_004'),
 ('outer_d25_card_recv_t', 'NL_D25_03_005'), ('outer_d25_card_recv_b', 'NL_D25_03_006'),
 ('outer_d25_card_eta_t', 'NL_D25_03_007'), ('outer_d25_card_eta_b', 'NL_D25_03_008'),
]
def txt(l, k):                       # a line's text in language k (0 en, 1 zh)
    _, sid, cond, extra, sub, who, text = l
    return text[k] if text else (en(sid, sub) if k == 0 else zh(sid, sub))
def whoof(l): return l[5] or (who_of(l[1]) if l[1] else None)
def en_item(l, ind):
    pad = ' ' * ind
    if l[0] == 'C':
        opts = []
        for oid, sid, when, do, then in l[2]:
            parts = [f"id: '{oid}'", f"src: '{sid}'"]
            if when: parts.append('when: [' + ', '.join(q(c) for c in when) + ']')
            parts.append('text: ' + q(en(sid)))
            if do: parts.append('do: ' + do)
            body = ', '.join(parts)
            if then: body += ',\n' + pad + '      then: [\n' + ',\n'.join(en_item(x, ind + 8) for x in then) + '\n' + pad + '      ]'
            opts.append(pad + '    { ' + body + ' }')
        return pad + "{ id: '" + l[1] + "', kind: 'required', choice: [\n" + ',\n'.join(opts) + '\n' + pad + '  ] }'
    _, sid, cond, extra, sub, who, text = l
    parts = [f"src: '{sid}'"] if sid else [f"src: '{text[2]}'"] if len(text) > 2 else ["placeholder: true"]
    if cond: parts.append('if: [' + ', '.join(q(c) for c in cond) + ']')
    if whoof(l): parts.append(f"who: '{whoof(l)}'")
    parts.append('text: ' + q(txt(l, 0)))
    if extra: parts.append(extra)
    return pad + '{ ' + ', '.join(parts) + ' }'
def zh_item(l, ind):
    pad = ' ' * ind
    if l[0] == 'C':
        opts = []
        for oid, sid, when, do, then in l[2]:
            body = 'text: ' + q(zh(sid))
            if then: body += ', then: [\n' + ',\n'.join(zh_item(x, ind + 6) for x in then) + '\n' + pad + '    ]'
            opts.append(pad + '    ' + oid + ': { ' + body + ' }')
        return pad + '{ choice: {\n' + ',\n'.join(opts) + '\n' + pad + '  } }'
    a = ZH_AS.get(whoof(l))
    return pad + '{ ' + (f"as: '{a}', " if a else '') + 'text: ' + q(txt(l, 1)) + ' }'
def count(ls): return sum(1 if l[0] == 'L' else sum(1 + count(o[4]) for o in l[2]) for l in ls)
dlg_en = ',\n'.join(f"    /* {c} */\n    {i}: [\n" + ',\n'.join(en_item(l, 6) for l in ls) + '\n    ]' for c, i, ls in DLG)
dlg_zh = ',\n'.join(f"    {i}: [\n" + ',\n'.join(zh_item(l, 6) for l in ls) + '\n    ]' for c, i, ls in DLG)
# ── the Journal's texts for Days 24–25 (dayflow.js finds them by the suffix after `_jr_`): the same sources as the board and result cards ──
_P = dict(PROMPTS)
# (ids are lower case with underscores, like every id of a route file: dayflow.js lowers the key it looks for)
PROMPTS += [(i.lower().replace('-', '_'), v) for i, v in [
 ('outer_jr_task_HOLD2', _P['outer_d24_card_h2_secure_t']), ('outer_jr_task_SEA_CHEST', _P['outer_d24_card_sc_t']), ('outer_jr_task_O24-ETA', _P['outer_d24_card_eta_t']), ('outer_jr_task_D24-SWELL', _P['outer_d24_card_swell_t']),
 ('outer_jr_task_O25-RECV', _P['outer_d25_card_recv_t']),
 ('outer_jr_res_HOLD2_RESOLVED_d24', _P['outer_d24_res_h2_done']), ('outer_jr_res_HOLD2_RESOLVED', _P['outer_d25_res_h2_done']), ('outer_jr_res_HOLD2_OPEN', _P['outer_d24_res_h2_open']),
 ('outer_jr_res_SEA_CHEST_RESOLVED', _P['outer_d24_res_sc_done']), ('outer_jr_res_SEA_CHEST_OPEN', _P['outer_d24_res_sc_stage1']),
 ('outer_jr_res_O24-ETA_DONE', ETA_STATUS), ('outer_jr_res_D24-SWELL_DONE', _P['outer_d24_res_swell_done']),
 # the Captain's own log lines for the 11:30 call and what it promised (NL_D25_08_003–009)
 ('outer_jr_radio_COORDINATION_ACCEPTED', 'NL_D25_08_003'), ('outer_jr_radio_PROVISIONAL_HOLD', 'NL_D25_08_004'), ('outer_jr_radio_NONE', 'NL_D25_08_005'), ('outer_jr_radio_NOT_CONTACTED', 'NL_D25_08_006'),
 ('outer_jr_commit_DAY26_ETA_REVIEW_CALL', 'NL_D25_08_007'), ('outer_jr_commit_DAY26_ROSTER_CALLBACK', 'NL_D25_08_008'), ('outer_jr_commit_PROMPT_NOTICE_ON_MATERIAL_SHIFT', 'NL_D25_08_009'),
]]
def part(v, k):
    _, sid, a, b = v
    save = dict(CUT); CUT[sid] = (a, b)
    try: return en(sid) if k == 0 else zh(sid)
    finally: CUT.clear(); CUT.update(save)
pr = lambda v, k: (part(v, k) if isinstance(v, tuple) and v[0] == 'PART' else v[k] if isinstance(v, tuple) else (en(v) if k == 0 else zh(v)))
key = lambda i: i if re.fullmatch(r'[A-Za-z_][A-Za-z0-9_]*', i) else q(i)
pr_en = ',\n'.join(f"    {key(i)}: {q(pr(v, 0))}" for i, v in PROMPTS)
pr_zh = ',\n'.join(f"    {key(i)}: {q(pr(v, 1))}" for i, v in PROMPTS)
# ── notes: the text of the records this route's days file (id -> heading (en, zh), [(label (en, zh), string id)]) ──
NOTES = [
 ('outer_d24_sam_cargo_note', 'EV_D24_SAM_CARGO_NOTE', ('Sam’s cargo note', 'Sam 的货物记录'), ('Hold 2 · Day 24 · 10:30 · Sam', '2 号货舱 · 第 24 天 · 10:30 · Sam'),
  [(('OBSERVED', '观察到'), 'NL_D24_05_006'), (('POSSIBLE CONCERN', '可能的问题'), 'NL_D24_05_007'), (('UNKNOWN', '不知道'), 'NL_D24_05_008')]),
 # [final review R3] Jonas's watch report (script D24-02: "surface watch observation only"). The body is the observation in
 # his approved line NL_D24_02_001, without the greeting and without his remark on the engine (literal text: not a catalogue id).
 ('outer_d24_jonas_watch_note', 'EV_D24_JONAS_D24', ('Jonas’s night watch report', 'Jonas 的夜班报告'), ('Wheelhouse · night watch · Jonas · reported Day 24, 07:45', '驾驶台 · 夜间值班 · Jonas · 第 24 天 07:45 报告'),
  [(('OBSERVED', '观察到'), ('Quiet watch. Around 03:00 the short chop lengthened into a steady swell. Nothing sharp.', '值班安静。凌晨三点前后，短碎浪拉成了长涌浪，没有突兀的晃动。'))]),
 ('outer_d25_h2_delayed_note', 'EV_D25_H2_DELAYED_OBSERVATION', ('Hold 2 · Marek’s observation', '2 号货舱 · Marek 的观察记录'), ('Hold 2 · Day 25 · Marek', '2 号货舱 · 第 25 天 · Marek'), [(('OBSERVED', '观察到'), 'NL_D25_06_011')]),
]
note_text = lambda secs, k: '\n\n'.join(lab[k] + '\n' + (sid[k] if isinstance(sid, tuple) else en(sid) if k == 0 else zh(sid)) for lab, sid in secs)
qn = lambda t: q(t).replace('\n', '\\n')
nt_en = ',\n'.join(f"    {i}: {{ style: 'log', evidence: '{ev}', title: {q(tt[0])}, heading: {q(h[0])}, text: {qn(note_text(secs, 0))} }}" for i, ev, tt, h, secs in NOTES)
nt_zh = ',\n'.join(f"    {i}: {{ title: {q(tt[1])}, heading: {q(h[1])}, text: {qn(note_text(secs, 1))} }}" for i, ev, tt, h, secs in NOTES)
for name, body in (('route-outer.js', open(sys.argv[3], encoding='utf-8').read().replace('/*DIALOGUES*/', dlg_en).replace('/*PROMPTS*/', pr_en).replace('/*NOTES*/', nt_en)),
                   ('route-outer.zh.js', open(sys.argv[4], encoding='utf-8').read().replace('/*DIALOGUES*/', dlg_zh).replace('/*PROMPTS*/', pr_zh).replace('/*NOTES*/', nt_zh))):
    open(f'{REPO}/content/{name}', 'w', encoding='utf-8').write(body)
print('lines', sum(count(ls) for _, _, ls in DLG), 'prompts', len(PROMPTS), 'notes', len(NOTES))
