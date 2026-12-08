# Sherrard Sound (inner V1.4) content generator. Writes content/route-inner.js and content/route-inner.zh.js from the
# V1.4 bilingual string table (sources/), the reused V3.3 lines as already corrected in content/route-outer*.js (read
# through outer_src.js), and a small V3.3 extract for the reused lines the Outer files do not hold. See README.md.
#   python3 tools/route-inner/gen_inner.py           regenerate both files (run from the repository root)
#   python3 tools/route-inner/gen_inner.py --check   regenerate in memory and report any difference; exit 1 if there is one
import json, re, sys, pathlib, subprocess
HERE = pathlib.Path(__file__).resolve().parent; ROOT = HERE.parent.parent; SRC = HERE / 'sources'
CHECK = '--check' in sys.argv
INNER = {x['id']: x for x in json.load(open(SRC / 'Northlight_SherrardSound_D24_D25_Bilingual_Strings.json', encoding='utf-8'))['strings']}
V33 = {x['id']: x for x in json.load(open(SRC / 'v33_reused_extract.json', encoding='utf-8'))['strings']}
OUT = json.loads(subprocess.run(['node', str(HERE / 'outer_src.js')], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
CFG = json.load(open(SRC / 'INNER_V1_4_RUNTIME_CONFIG.json', encoding='utf-8'))
USED = set()

SPEAK = {'Jonas': 'jonas', 'Captain': 'captain', 'Claire': 'claire', 'Sam': 'sam', 'Marek': 'marek', 'Marek (Intercom)': 'marek', 'Claire (Radio)': 'claire'}

def typo(t):
    t = re.sub(r'\*([^*]+)\*', r'\1', t)
    t = re.sub(r"(?<=[A-Za-z0-9])'", '’', t); t = t.replace("'", '‘')
    out, op = [], True
    for ch in t:
        if ch == '"': out.append('“' if op else '”'); op = not op
        else: out.append(ch)
    t = ''.join(out)
    t = re.sub(r'\bgray\b', 'grey', t)
    for a, b in (('onto the bridge', 'into the wheelhouse'), ('on the bridge', 'in the wheelhouse'), ('the bridge', 'the wheelhouse'), ('bridge glass', 'wheelhouse glass'), ('bridge clock', 'wheelhouse clock'),
                 ('bridge VHF', 'wheelhouse VHF'), ('bridge door', 'wheelhouse door'), ('bridge rack', 'wheelhouse rack'), ('bridge-side', 'wheelhouse-side'), ('The bridge', 'The wheelhouse'), ('the Bridge', 'the wheelhouse')):
        t = t.replace(a, b)
    return t
def unquote(t, zh=False):
    t = t.strip()
    if zh:
        if t.startswith('“') and t.endswith('”') and t.count('“') == 1: return t[1:-1]
        return t
    if t.startswith('“') and t.endswith('”') and t.count('“') == 1: return t[1:-1]
    return t
def zfix(t):
    t = re.sub(r'\*?Cormorant（鸬鹚号）\*?\s*', 'Cormorant 号 ', t).replace('*', '')
    for x, y in (('二号货舱（Hold 2）', '2 号货舱'), ('二号货舱', '2 号货舱'), ('海底阀箱（Sea-chest）', '海底门'), ('海底阀箱', '海底门'), ('Hold 2', '2 号货舱'), ('2 号货舱 ', '2 号货舱')):
        t = t.replace(x, y)
    t = re.sub(r'Day\s*(\d+)', r'第 \1 天', t)
    t = re.sub(r'(第 \d+ 天) (?=[\u4e00-\u9fff])', r'\1', t)
    return t.replace('Cormorant 号 ，', 'Cormorant 号，').replace('Cormorant 号 。', 'Cormorant 号。').strip()
def strip_code(t):
    t = re.sub(r'\s*[（(][^()（）]*`[^`]*`[^()（）]*[)）]', '', t)
    return re.sub(r'\s*[（(]\s*(\d\d-[A-Z]\d|R\d)\b[^()（）]*[)）]', '', t).strip()   # the developer task codes (24-C3 · …) are not shown

def text(src, spoken=None, catalog=False):
    """-> (en, zh, who) for a string id"""
    USED.add(src)
    if catalog: x = V33[src]; who = SPEAK.get(x['speaker']); en, zh = typo(x['en']), zfix(x['zh']); return (unquote(en), unquote(zh, True), who) if who else (en, zh, who)
    if src in INNER:
        x = INNER[src]; who = SPEAK.get(x['speaker'])
        sp = who is not None if spoken is None else spoken
        en = typo(x['en']); zh = zfix(x['zh'])
        if sp: en, zh = unquote(en), unquote(zh, True)
        return en, zh, who
    if src in OUT: o = OUT[src]; return o['en'], o['zh'], o['who']
    x = V33[src]; who = SPEAK.get(x['speaker']); sp = who is not None if spoken is None else spoken
    en = typo(x['en']); zh = zfix(x['zh'])
    if sp: en, zh = unquote(en), unquote(zh, True)
    return en, zh, who

# ── dialogue building: each entry is a pair (en dict, zh dict) ──────────────────────────────
def L(src, *cond, who=None, do=None, en=None, zh=None, nowho=False, catalog=False):
    e, z, w = text(src, catalog=catalog)
    if en is not None: e = en
    if zh is not None: z = zh
    w = None if nowho else (who if who is not None else w)
    d = {'src': src}
    if cond: d['if'] = list(cond)
    if w: d['who'] = w
    d['text'] = e
    if do: d['do'] = do
    zd = {'text': z}
    if w == 'captain': zd = {'as': '船长', 'text': z}
    return (d, zd)
def O(oid, src, when=None, do=None, then=None, en=None, zh=None):
    e, z, _ = text(src, spoken=False)
    if en is not None: e = en
    if zh is not None: z = zh
    d = {'id': oid, 'src': src}
    if when: d['when'] = when
    d['text'] = strip_code(e)
    if do: d['do'] = do
    zd = {'text': strip_code(z)}
    if then: d['then'] = [x[0] for x in then]; zd['then'] = [x[1] for x in then]
    return (d, zd)
def C(cid, *opts):
    return ({'id': cid, 'kind': 'required', 'choice': [o[0] for o in opts]}, {'choice': {o[0]['id']: o[1] for o in opts}})

DIA, DIA_ZH, NOTES, NOTES_ZH, PROMPTS, PROMPTS_ZH = {}, {}, {}, {}, {}, {}
def D(name, *lines, comment=None):
    DIA[name] = ([comment], [l[0] for l in lines]); DIA_ZH[name] = [l[1] for l in lines]
def P(key, src=None, en=None, zh=None, code=True):
    if src:
        e, z, _ = text(src, spoken=False)
        if code: e, z = strip_code(e), strip_code(z)
        en = en if en is not None else e; zh = zh if zh is not None else z
    PROMPTS[key] = en; PROMPTS_ZH[key] = zh

S = 'state:'
def by(task, who): return f'state:by.{task}={who}'

# ═════════════ DAY 24 ═════════════
D('inner_d24_00_open', L('NL_SS_D24_00_001'), comment='SS-D24-00 · 06:15')
D('inner_d24_02_jonas',
  L('NL_SS_D24_02_001'), L('NL_SS_D24_02_002', who='captain'), L('NL_SS_D24_02_003'), L('NL_SS_D24_02_011'),
  L('NL_D24_02_002', do=[{'actor': {'id': 'jonas', 'hide': True, 'exit': 'down'}}]),
  comment='SS-D24-02 · Jonas hands over (his report is filed by dayBriefing INNER_D24_0745 right after)')
D('inner_d24_02_crew',
  L('NL_SS_D24_02_004'),
  L('NL_SS_D24_02_005', 'state:h2=NOT_INSPECTED', 'state:sc=RESOLVED'), L('NL_D24_02_005', 'state:h2=NOT_INSPECTED', 'state:sc=RESOLVED'),
  L('NL_SS_D24_02_006', 'state:h2=INSPECTED_UNRESOLVED', 'state:sc=RESOLVED'), L('NL_D24_02_007', 'state:h2=INSPECTED_UNRESOLVED', 'state:sc=RESOLVED'),
  L('NL_D24_02_008', 'state:h2=TOOL_SECURED_RESOLVED', 'state:sc=OPEN', 'state:sc1'), L('NL_D24_02_009', 'state:h2=TOOL_SECURED_RESOLVED', 'state:sc=OPEN', '!state:sc1'),
  L('NL_D24_02_011', 'state:h2=NOT_INSPECTED', 'state:sc=OPEN'), L('NL_SS_D24_02_007', 'state:h2=NOT_INSPECTED', 'state:sc=OPEN'), L('NL_D24_02_013', 'state:h2=NOT_INSPECTED', 'state:sc=OPEN'),
  L('NL_D24_02_015', 'state:h2=INSPECTED_UNRESOLVED', 'state:sc=OPEN'), L('NL_SS_D24_02_008', 'state:h2=INSPECTED_UNRESOLVED', 'state:sc=OPEN'), L('NL_D24_02_017', 'state:h2=INSPECTED_UNRESOLVED', 'state:sc=OPEN'),
  L('NL_D24_02_014', '!state:h2=TOOL_SECURED_RESOLVED', 'state:sc=OPEN'),
  L('NL_SS_D24_02_009', 'state:h2=TOOL_SECURED_RESOLVED', 'state:sc=RESOLVED'),
  L('NL_SS_D24_02_010'),
  comment='SS-D24-02 · the crew by what Day 23 left open. DEC-05 is not approved: Claire’s quiet-radio line is always said. NL_D24_02_010 (an “only reassignment”) is never said: amendment 12-01')
D('inner_d24_03_cabin',
  L('NL_SS_D24_03_001'), L('NL_SS_D24_03_002'),
  C('inner_d24_03_cabin_choice',
    O('ask', 'NL_SS_D24_03_003', then=[L('NL_SS_D24_03_004')]),
    O('take', 'NL_SS_D24_03_005', when=['state:canphoto.inner_photo_ss_d24_shore_cabin'], do=[{'dayPhoto': 'inner_photo_ss_d24_shore_cabin'}], then=[L('NL_SS_D24_03_006'), L('NL_SS_D24_03_007')]),
    O('no_film', 'NL_D24_03_006', when=['state:film=0', '!state:photo.inner_photo_ss_d24_shore_cabin']),
    O('skip', 'NL_SS_D24_03_008')),
  comment='SS-D24-03 · hotspot A, photo spot #1: the player’s own choice; only “Keep this one” uses a sheet (one, once)')
D('inner_d24_03_sketchbook', L('NL_SS_D24_03_009'), L('NL_SS_D24_03_010'), L('NL_SS_D24_03_011', who='captain'), L('NL_SS_D24_03_012'), comment='SS-D24-03 · hotspot B')
D('inner_d24_03_cassette', L('NL_D24_03_012'), L('NL_D24_03_013'), L('NL_D24_03_014'), comment='SS-D24-03 · hotspot C (engine room)')
D('inner_d24_03_coffee', L('NL_SS_D24_03_014', '!state:film=10'), L('NL_SS_D24_03_015', 'state:film=10'), L('NL_SS_D24_03_013'), comment='SS-D24-03 · hotspot D: the wall (prints only if a photograph was really taken) and the coffee corner')
D('inner_d24_04_open', L('NL_SS_D24_04_001', who='captain'), comment='SS-D24-04 · 09:00')

# D24-05 · 14:00 (COAST-01 not approved: the 13:15 event is not played)
D('inner_d24_05_progress',
  L('NL_SS_D24_05_007', 'state:on.MAREK=HOLD2'),
  L('NL_SS_D24_05_008', 'state:on.MAREK=HOLD2', 'state:h2e=NOT_INSPECTED'),
  L('NL_SS_D24_05_009', 'state:on.MAREK=HOLD2', '!state:h2e=NOT_INSPECTED'),
  L('NL_SS_D24_05_010', 'state:on.MAREK=HOLD2', who='captain'),
  L('NL_SS_D24_05_011', 'state:on.MAREK=SEA_CHEST'),
  L('NL_SS_D24_05_012', 'state:on.MAREK=SEA_CHEST', 'state:sc1e'),
  L('NL_SS_D24_05_013', 'state:on.MAREK=SEA_CHEST', '!state:sc1e'),
  L('NL_SS_D24_05_014', 'state:on.MAREK=SEA_CHEST', who='captain'),
  L('NL_SS_D24_05_015', 'state:on.MAREK=SEA_CHEST'),
  L('NL_SS_D24_05_020', '!state:on.MAREK=HOLD2', '!state:on.MAREK=SEA_CHEST'),
  comment='SS-D24-05 · 14:00, work in progress only (nothing is signed before the settlement). Stage times from task_windows: the Hold 2 inspection (150 min) is done by 11:30, the filter (300 min) at 14:00; so NL_SS_D24_05_021 / _022 are not reached in this build. The 13:15 coastal event (COAST-01) is not approved and not played')
D('inner_d24_05_other',
  L('NL_SS_D24_05_016'),
  C('inner_d24_05_other_choice', O('finish', 'NL_SS_D24_05_017'), O('read', 'NL_SS_D24_05_018', then=[L('NL_SS_D24_05_019')])),
  comment='SS-D24-05 · both old jobs open and Marek on one of them')

# D24-06 · settlement
OPS24 = {'24-O1': ('NL_SS_OP_D24_O1', ['CAP', 'CLA', 'MAR', 'SAM']), '24-O2': ('NL_SS_OP_D24_O2', ['CLA', 'MAR', 'SAM', 'CAP']), '24-O3': ('NL_SS_OP_D24_O3', ['CAP', 'CLA', 'MAR', 'SAM']), '24-O4': ('NL_SS_OP_D24_O4', ['CAP', 'SAM', 'CLA', 'MAR'])}
OPS25 = {'25-O1': ('NL_SS_OP_D25_O1', ['CLA', 'SAM', 'CAP', 'MAR']), '25-O2': ('NL_SS_OP_D25_O2', ['CLA', 'SAM', 'CAP', 'MAR']), '25-O3': ('NL_SS_OP_D25_O3', ['CLA', 'SAM', 'CAP', 'MAR']), '25-O4': ('NL_SS_OP_D25_O4', ['CLA', 'MAR', 'SAM', 'CAP'])}
CREW3 = {'CAP': 'CAPTAIN', 'CLA': 'CLAIRE', 'MAR': 'MAREK', 'SAM': 'SAM'}
def op_lines(ops):
    out = []
    for oid, (pre, actors) in ops.items():
        out.append(L(pre + '_INTRO', f'state:res.{oid}=DONE'))
        for a in actors: out.append(L(f'{pre}_{a}', f'state:res.{oid}=DONE', by(oid, CREW3[a]), who=('captain' if False else None)))
    return out
D('inner_d24_06_results',
  # Hold 2 (same gates as the Outer D24-08 lines; Sam is placed in Hold 2 only if he was on it today)
  L('NL_D24_08_001', 'state:res.HOLD2=RESOLVED', 'state:h2sam', 'state:team.HOLD2=MAREK+SAM'), L('NL_D24_08_002', 'state:res.HOLD2=RESOLVED', 'state:h2sam', 'state:team.HOLD2=MAREK+SAM'),
  L('NL_SS_D24_06_001', 'state:res.HOLD2=RESOLVED', 'state:h2sam', 'state:team.HOLD2=MAREK+SAM'),
  L('NL_D24_08_004', 'state:res.HOLD2=RESOLVED', 'state:h2sam', 'state:team.HOLD2=MAREK+SAM'), L('NL_D24_08_005', 'state:res.HOLD2=RESOLVED', 'state:h2sam', 'state:team.HOLD2=MAREK+SAM'), L('NL_D24_08_006', 'state:res.HOLD2=RESOLVED', 'state:h2sam', 'state:team.HOLD2=MAREK+SAM'),
  L('NL_SS_D24_06_047', 'state:res.HOLD2=RESOLVED', 'state:h2sam', '!state:team.HOLD2=MAREK+SAM'), L('NL_SS_D24_06_048', 'state:res.HOLD2=RESOLVED', 'state:h2sam', '!state:team.HOLD2=MAREK+SAM'),
  L('NL_SS_D24_06_002', 'state:res.HOLD2=RESOLVED', '!state:h2sam'),
  L('NL_D24_08_008', 'state:res.HOLD2=RESOLVED', '!state:team.HOLD2=MAREK+SAM', 'state:team.HOLD2=CAPTAIN+MAREK'), L('NL_D24_08_009', 'state:res.HOLD2=RESOLVED', '!state:team.HOLD2=MAREK+SAM', 'state:team.HOLD2=MAREK'),
  L('NL_D24_08_010', 'state:res.HOLD2=OPEN', 'state:did.HOLD2.INSPECT_SUPPORTS', 'state:team.HOLD2=SAM'), L('NL_D24_08_011', 'state:res.HOLD2=OPEN', 'state:did.HOLD2.INSPECT_SUPPORTS', 'state:team.HOLD2=SAM'), L('NL_D24_08_012', 'state:res.HOLD2=OPEN', 'state:did.HOLD2.INSPECT_SUPPORTS', 'state:team.HOLD2=SAM'),
  L('NL_D24_08_013', 'state:res.HOLD2=OPEN', 'state:did.HOLD2.INSPECT_SUPPORTS', 'state:team.HOLD2=CAPTAIN+SAM'), L('NL_D24_08_014', 'state:res.HOLD2=OPEN', 'state:did.HOLD2.INSPECT_SUPPORTS', 'state:team.HOLD2=CAPTAIN+SAM'), L('NL_D24_08_015', 'state:res.HOLD2=OPEN', 'state:did.HOLD2.INSPECT_SUPPORTS', 'state:team.HOLD2=CAPTAIN+SAM'),
  L('NL_SS_D24_06_003', 'state:res.HOLD2=OPEN', '!state:did.HOLD2.INSPECT_SUPPORTS', 'state:team.HOLD2=CAPTAIN'),
  L('NL_SS_D24_06_004', 'state:res.HOLD2=OPEN', '!state:did.HOLD2.INSPECT_SUPPORTS', 'state:team.HOLD2=CLAIRE'),
  L('NL_SS_D24_06_049', 'state:res.HOLD2=OPEN', 'state:on.MAREK=HOLD2'),
  # sea-chest
  L('NL_D24_08_018', 'state:res.SEA_CHEST=RESOLVED'),
  L('NL_SS_D24_06_005', 'state:res.SEA_CHEST=RESOLVED', 'state:sc1e'), L('NL_D24_08_020', 'state:res.SEA_CHEST=RESOLVED', 'state:sc1e', who='captain'), L('NL_SS_D24_06_050', 'state:res.SEA_CHEST=RESOLVED', 'state:sc1e'),
  L('NL_SS_D24_06_006', 'state:res.SEA_CHEST=RESOLVED', '!state:sc1e'), L('NL_D24_08_023', 'state:res.SEA_CHEST=RESOLVED', '!state:sc1e', who='captain'), L('NL_D24_08_024', 'state:res.SEA_CHEST=RESOLVED', '!state:sc1e'),
  L('NL_SS_D24_06_051', 'state:res.SEA_CHEST=OPEN', 'state:on.MAREK=SEA_CHEST'),
  L('NL_SS_D24_06_007', 'state:res.SEA_CHEST=OPEN', '!state:on.MAREK=SEA_CHEST'),
  # deck
  L('NL_SS_D24_06_008', 'state:res.DECK_TIDY=RESOLVED', by('DECK_TIDY', 'SAM')), L('NL_SS_D24_06_009', 'state:res.DECK_TIDY=RESOLVED', by('DECK_TIDY', 'MAREK')),
  L('NL_SS_D24_06_010', 'state:res.DECK_TIDY=RESOLVED', by('DECK_TIDY', 'CAPTAIN')), L('NL_SS_D24_06_011', 'state:res.DECK_TIDY=RESOLVED', by('DECK_TIDY', 'CLAIRE')),
  *[L('NL_SS_D24_06_012', 'state:res.DECK_TIDY=OPEN', by('DECK_TIDY', w), who=w.lower()) for w in ('SAM', 'MAREK', 'CAPTAIN', 'CLAIRE')],
  # shoreline
  L('NL_SS_D24_06_013'),
  L('NL_SS_D24_06_014', 'state:res.SHORELINE_VIS=DONE', by('SHORELINE_VIS', 'CLAIRE')), L('NL_SS_D24_06_015', 'state:res.SHORELINE_VIS=DONE', by('SHORELINE_VIS', 'CAPTAIN')),
  L('NL_SS_D24_06_016', 'state:res.SHORELINE_VIS=DONE', by('SHORELINE_VIS', 'SAM')), L('NL_SS_D24_06_017', 'state:res.SHORELINE_VIS=DONE', by('SHORELINE_VIS', 'MAREK')),
  L('NL_SS_D24_06_018', 'state:res.SHORELINE_VIS=NONE'),
  *op_lines(OPS24),
  comment='SS-D24-06 · the afternoon settlement, read from the settled day (never from the plan). The Captain’s own Hold 2 sign-off lines are narration. A partial deck stow is said by whoever did it (NL_SS_D24_06_012)')

# D24-07 · Gull Cut
D('inner_d24_07_arrive',
  L('NL_SS_D24_07_001'),
  L('NL_SS_D24_07_002', 'state:seen.EV_SS_D24_SHORELINE_LOG', by('SHORELINE_VIS', 'CLAIRE')),
  L('NL_SS_D24_07_023', 'state:seen.EV_SS_D24_SHORELINE_LOG', '!' + by('SHORELINE_VIS', 'CLAIRE')),
  L('NL_SS_D24_07_003', '!state:seen.EV_SS_D24_SHORELINE_LOG'),
  comment='SS-D24-07 · arrival at H0 (the passage’s own time; 16:20 baseline)')
STATUS = [L('NL_SS_D24_07_027', 'state:gullmain'), L('NL_SS_D24_07_024', '!state:gullmain'), L('NL_SS_D24_07_025', 'state:gullcan.WAIT_1'), L('NL_SS_D24_07_025', 'state:gullcan.WAIT_2'), L('NL_SS_D24_07_004')]
D('inner_d24_07_status', *STATUS, comment='SS-D24-07 · what the latest check supports, and the status line (values: the passage record and the authored check)')
def gull_choice(cid, review=True):
    after_wait = [L('NL_SS_D24_07_011'), L('NL_SS_D24_07_012', 'state:gullmain', 'state:gullchange'), L('NL_SS_D24_07_014', 'state:gullmain', '!state:gullchange'), L('NL_SS_D24_07_026', '!state:gullmain')]
    opts = [O('proceed', 'NL_SS_D24_07_005', when=['state:gullcan.PROCEED'], do=[{'dayGull': 'PROCEED'}], then=[L('NL_SS_D24_07_008', who='captain'), L('NL_SS_D24_07_009'), L('NL_SS_D24_07_010')]),
            O('wait1', 'NL_SS_D24_07_006', when=['state:gullcan.WAIT_1'], do=[{'dayGull': 'WAIT_1'}], then=after_wait),
            O('wait2', 'NL_SS_D24_07_006', when=['state:gullcan.WAIT_2'], do=[{'dayGull': 'WAIT_2'}], then=after_wait)]
    if review: opts.append(O('review', 'NL_SS_D24_07_028', then=[L('NL_SS_D24_07_004')]))
    opts.append(O('hold', 'NL_SS_D24_07_020', when=['state:gullcan.HOLD'], do=[{'dayGull': 'HOLD'}], then=[L('NL_SS_D24_07_029'), L('NL_SS_D24_07_021')]))
    return C(cid, *opts)
D('inner_d24_07_decide', gull_choice('inner_d24_07_decision'), comment='SS-D24-07 · the decision. Each step is one committed passage step (dayGull); a list run again after a reload finds it made')
D('inner_d24_07_decide_last', gull_choice('inner_d24_07_decision_last', review=False), comment='SS-D24-07 · the same decision when sources were already reviewed several times (no endless loop)')

# D24-08 summary
D('inner_d24_08_summary',
  L('NL_SS_D24_08_001', 'state:maint=CLEARED', 'state:deck=RESOLVED'), L('NL_SS_D24_08_002', 'state:maint=CLEARED', '!state:deck=RESOLVED'),
  L('NL_SS_D24_08_003', '!state:maint=CLEARED', 'state:deck=RESOLVED'), L('NL_SS_D24_08_004', '!state:maint=CLEARED', '!state:deck=RESOLVED'),
  C('inner_d24_08_next', O('cape', 'NL_SS_D24_08_005', when=['state:capephoto']), O('mess', 'NL_SS_D24_08_006', when=['!state:capephoto'])),
  comment='SS-D24-08 · end-of-day summary at the passage’s own time (17:45 at the earliest)')
# D24-09 dusk
D('inner_d24_09_cape', L('NL_SS_D24_09_001'), L('NL_D24_10_002'), L('NL_D24_10_003'), comment='SS-D24-09 case 1 · Cape Wren is in view (Day 24, at W0): everyone is off shift at dusk')
D('inner_d24_09_photo',
  L('NL_SS_D24_09_003'), L('NL_SS_D24_09_004'),
  C('inner_d24_09_photo_choice',
    O('take', 'NL_D24_03_005', when=['state:canphoto.inner_photo_ss_d24_cape_wren', 'state:capephoto'], do=[{'dayPhoto': 'inner_photo_ss_d24_cape_wren'}], then=[L('NL_SS_D24_09_005')]),
    O('no_film', 'NL_D24_03_006', when=['state:film=0', '!state:photo.inner_photo_ss_d24_cape_wren'], then=[L('NL_SS_D24_09_006')]),
    O('skip', 'NL_SS_D24_09_007', then=[L('NL_SS_D24_09_008')])),
  comment='SS-D24-09 · photo spot #2: only on Day 24 at W0 (capephoto); the opportunity never reopens on Day 25')
D('inner_d24_09_sam',
  L('NL_D24_10_007', 'state:filmband=SIX_PLUS'), L('NL_D24_10_008', 'state:filmband=TWO_TO_FIVE'), L('NL_D24_10_009', 'state:filmband=ONE'), L('NL_D24_10_010', 'state:filmband=NONE'),
  L('NL_SS_D24_09_009', 'state:h2=TOOL_SECURED_RESOLVED'), L('NL_SS_D24_09_010', 'state:h2=INSPECTED_UNRESOLVED'), L('NL_SS_D24_09_011', 'state:h2=NOT_INSPECTED'),
  comment='SS-D24-09 · Sam with the camera: the live film count, then Hold 2 as it is')
D('inner_d24_09_plain', L('NL_SS_D24_09_012', '!state:transited'), L('NL_SS_D24_09_013', 'state:transited'), comment='SS-D24-09 case 2 · no Cape Wren this evening (held at H0, or the view is not available)')
D('inner_d24_10_jonas',
  L('NL_SS_D24_10_001', 'state:cape'), L('NL_SS_D24_10_002', '!state:cape'), L('NL_D24_11_001'),
  L('NL_D24_11_002', 'state:maint=BACKLOG'), L('NL_D24_11_003', 'state:maint=CLEARED'),
  comment='SS-D24-10 · night watch; Cape Wren’s light only where the ship really is at W0')

# ═════════════ DAY 25 ═════════════
D('inner_d25_01_open', L('NL_SS_D25_01_001', 'state:transited'), L('NL_SS_D25_01_005', '!state:transited', nowho=True), comment='SS-D25-01 · the morning, by where the ship really is')
D('inner_d25_01_review',
  L('NL_SS_D25_01_006'),
  C('inner_d25_01_passage',
    O('proceed', 'NL_SS_D25_01_007', when=['state:gullcan.PROCEED'], do=[{'dayGull': 'PROCEED'}], then=[L('NL_SS_D25_01_010')]),
    O('hold', 'NL_SS_D25_01_009', when=['state:gullcan.HOLD'], do=[{'dayGull': 'HOLD'}])),
  comment='SS-D25-01 · the 07:30 review after a held night (shown only then). Holding does not move the ship')
D('inner_d25_01_brief',
  L('NL_D25_01_002'),
  L('NL_D25_01_003', 'state:lock=FREE'),
  L('NL_D25_01_004', 'state:lock=LOCKED_SINGLE', 'state:lockdue.HOLD2', 'state:h2=NOT_INSPECTED'),
  L('NL_D25_01_005', 'state:lock=LOCKED_SINGLE', 'state:lockdue.HOLD2', 'state:h2=INSPECTED_UNRESOLVED', catalog=True),
  L('NL_D25_01_005', 'state:lock=LOCKED_SINGLE', 'state:lockdue.SEA_CHEST', catalog=True),
  L('NL_D25_01_006', 'state:lock=LOCKED_DUAL_CHOOSE'),
  L('NL_SS_D25_01_002'), L('NL_SS_D25_01_003'), L('NL_SS_D25_01_004', '!state:deck=RESOLVED'),
  comment='SS-D25-01 · the briefing: Marek by the lock he is under (NL_D25_01_005 with the Core named), then the day’s new work')
D('inner_d25_02_wall',
  L('NL_SS_D25_02_001', 'state:photo.inner_photo_ss_d24_cape_wren'),
  C('inner_d25_02_wall_choice',
    O('differ', 'NL_SS_D25_02_002', when=['state:photo.inner_photo_ss_d24_cape_wren'], then=[L('NL_D25_02_002')]),
    O('wrote', 'NL_SS_D25_02_003', when=['state:photo.inner_photo_ss_d24_cape_wren'], then=[L('NL_SS_D25_02_004')]),
    O('look', 'NL_SS_D25_02_005', when=['state:photo.inner_photo_ss_d24_cape_wren'])),
  comment='SS-D25-02 · the photo wall with Sam (only when the Cape Wren photograph was really taken)')
D('inner_d25_02_wall_plain',
  L('NL_D25_02_002', 'state:photo.inner_photo_ss_d24_shore_cabin'),
  L('NL_SS_D25_02_009', '!state:photo.inner_photo_ss_d24_shore_cabin', '!state:film=10'), L('NL_SS_D25_02_010', 'state:film=10'),
  comment='SS-D25-02 · the wall without the Cape print: Sam on the shore cabin print if there is one, else the prints as they are')
D('inner_d25_02_coffee',
  L('NL_D25_02_004', 'state:lock=FREE'), L('NL_D25_02_005', '!state:lock=FREE'), L('NL_SS_D25_02_007', 'state:deck=RESOLVED', 'state:deckacc=OPTIMIZED_REACH'),
  comment='SS-D25-02 · coffee corner: Marek by the lock; the deck echo only after optimized stowing')
D('inner_d25_02_parts', *[L(f'NL_SS_D25_02_0{n}', who=('captain' if n in (12, 14, 16) else None)) for n in range(11, 18)], comment='SS-D25-02 · hotspot D, only while Marek is free before work')
D('inner_d25_02_mist',
  C('inner_d25_02_mist_choice',
    O('take', 'NL_D24_03_005', when=['state:canphoto.inner_photo_ss_d25_channel_mist'], do=[{'dayPhoto': 'inner_photo_ss_d25_channel_mist'}]),
    O('no_film', 'NL_D24_03_006', when=['state:film=0', '!state:photo.inner_photo_ss_d25_channel_mist']),
    O('skip', 'NL_D25_02_007')),
  comment='SS-D25-02 · photo spot #3')
D('inner_d25_04_progress',
  L('NL_SS_D25_04_001', 'state:on.MAREK=HOLD2'),
  L('NL_SS_D25_04_002', 'state:on.MAREK=SEA_CHEST', 'state:sc1e'), L('NL_SS_D25_04_003', 'state:on.MAREK=SEA_CHEST', '!state:sc1e'),
  L('NL_SS_D25_04_004', '!state:team.FRESHWATER_PLAN=NONE'),
  L('NL_SS_D25_04_005', '!state:team.COASTAL_RADIO=NONE'),
  comment='SS-D25-04 · 13:30–14:00, work in progress only')

# D25-05 / 06 · settlement
D('inner_d25_05_results',
  L('NL_D25_06_001', 'state:res.HOLD2=RESOLVED', 'state:h2e=NOT_INSPECTED'),
  L('NL_D25_06_002', 'state:res.HOLD2=RESOLVED', '!state:h2e=NOT_INSPECTED', 'state:sc=RESOLVED'),
  L('NL_D25_06_009', 'state:res.HOLD2=RESOLVED', '!state:h2e=NOT_INSPECTED', 'state:sc=OPEN'),
  L('NL_D25_06_003', 'state:on.MAREK=HOLD2', '!state:res.HOLD2=RESOLVED'),
  L('NL_D25_06_004', 'state:res.SEA_CHEST=RESOLVED', 'state:sc1e', 'state:stageday.SEA_CHEST.CLEAN_FILTER=24'),
  L('NL_SS_D25_05_029', 'state:res.SEA_CHEST=RESOLVED', 'state:sc1e', 'state:stageday.SEA_CHEST.CLEAN_FILTER=23'),
  L('NL_D25_06_005', 'state:res.SEA_CHEST=RESOLVED', '!state:sc1e'),
  L('NL_D25_06_006', 'state:on.MAREK=SEA_CHEST', '!state:res.SEA_CHEST=RESOLVED'),
  L('NL_D25_06_007', 'state:lockwas=LOCKED_DUAL_CHOOSE', 'state:lockchose=HOLD2', 'state:sc=OPEN', catalog=True),
  L('NL_D25_06_007', 'state:lockwas=LOCKED_DUAL_CHOOSE', 'state:lockchose=SEA_CHEST', '!state:h2=TOOL_SECURED_RESOLVED', catalog=True),
  # deck
  L('NL_SS_D25_05_001', 'state:res.DECK_TIDY=RESOLVED', by('DECK_TIDY', 'SAM')), L('NL_SS_D25_05_002', 'state:res.DECK_TIDY=RESOLVED', by('DECK_TIDY', 'MAREK')),
  L('NL_SS_D25_05_003', 'state:res.DECK_TIDY=RESOLVED', by('DECK_TIDY', 'CAPTAIN')), L('NL_SS_D25_05_004', 'state:res.DECK_TIDY=RESOLVED', by('DECK_TIDY', 'CLAIRE')),
  L('NL_SS_D25_05_005', 'state:res.DECK_TIDY=OPEN'),
  # water
  L('NL_SS_D25_05_030', 'state:water=UNASSIGNED'), L('NL_SS_D25_05_022', 'state:water=ASSIGNED_DATA_INSUFFICIENT'),
  L('NL_SS_D25_05_033', 'state:water=VERIFIED_NO_FEASIBLE_PLAN'),
  *[L(s, 'state:res.FRESHWATER_PLAN=OPEN', 'state:did.FRESHWATER_PLAN.GATHER_AND_VERIFY', by('FRESHWATER_PLAN', w)) for s, w in (('NL_SS_D25_05_006', 'CAPTAIN'), ('NL_SS_D25_05_007', 'SAM'), ('NL_SS_D25_05_008', 'MAREK'), ('NL_SS_D25_05_009', 'CLAIRE'))],
  L('NL_SS_D25_05_010', 'state:did.FRESHWATER_PLAN.GATHER_AND_VERIFY', by('FRESHWATER_PLAN', 'CLAIRE')),
  L('NL_SS_D25_05_011', 'state:did.FRESHWATER_PLAN.GATHER_AND_VERIFY'),
  L('NL_SS_D25_05_034', 'state:did.FRESHWATER_PLAN.GATHER_AND_VERIFY'),
  # radio
  L('NL_SS_D25_05_023', 'state:res.COASTAL_RADIO=DONE', by('COASTAL_RADIO', 'SAM'), 'state:lradio.E25-ALIAS', 'state:lradio.E25-LOCAL-02'), L('NL_SS_D25_05_024', 'state:res.COASTAL_RADIO=DONE', by('COASTAL_RADIO', 'SAM'), 'state:lradio.E25-ALIAS', 'state:lradio.E25-LOCAL-02'),
  L('NL_SS_D25_05_025', 'state:res.COASTAL_RADIO=DONE', by('COASTAL_RADIO', 'CLAIRE'), 'state:lradio.E25-LOCAL-02'),
  L('NL_SS_D25_05_026', 'state:res.COASTAL_RADIO=DONE', by('COASTAL_RADIO', 'MAREK'), 'state:lradio.E25-LOCAL-01'),
  L('NL_SS_D25_05_027', 'state:res.COASTAL_RADIO=DONE', by('COASTAL_RADIO', 'CAPTAIN'), 'state:lradio.E25-LOCAL-02'),
  L('NL_SS_D25_05_036', 'state:res.COASTAL_RADIO=DONE', '!state:lradio.E25-LOCAL-02'),
  L('NL_SS_D25_05_028', 'state:res.COASTAL_RADIO=NONE'),
  *op_lines(OPS25),
  comment='SS-D25-05 / 06 · the afternoon settlement: maintenance, deck, the six freshwater states, the radio watch by what was actually received, the operational candidates. No Recovery is played: no Incident story is approved')
WATER_THEN = lambda pre, ids: [L(ids[w], by('FRESHWATER_PLAN', w)) for w in ('SAM', 'MAREK', 'CLAIRE', 'CAPTAIN')]
D('inner_d25_05_water',
  L('NL_SS_D25_05_031', 'state:water=VERIFIED_SINGLE_PLAN'),
  C('inner_d25_05_water_choice',
    O('confirm', 'NL_SS_D25_05_032', when=['state:water=VERIFIED_SINGLE_PLAN', 'state:waterok.NORMAL'], do=[{'dayWater': 'NORMAL'}]),
    O('confirm_wider', 'NL_SS_D25_05_032', when=['state:water=VERIFIED_SINGLE_PLAN', 'state:waterok.WIDER_MARGIN'], do=[{'dayWater': 'WIDER_MARGIN'}]),
    O('keep', 'NL_SS_D25_05_012', when=['state:water=VERIFIED_TWO_PLANS'], do=[{'dayWater': 'NORMAL'}], then=WATER_THEN('keep', {'SAM': 'NL_SS_D25_05_013', 'MAREK': 'NL_SS_D25_05_014', 'CLAIRE': 'NL_SS_D25_05_015', 'CAPTAIN': 'NL_SS_D25_05_016'})),
    O('defer', 'NL_SS_D25_05_017', when=['state:water=VERIFIED_TWO_PLANS'], do=[{'dayWater': 'WIDER_MARGIN'}], then=WATER_THEN('defer', {'SAM': 'NL_SS_D25_05_018', 'MAREK': 'NL_SS_D25_05_019', 'CLAIRE': 'NL_SS_D25_05_020', 'CAPTAIN': 'NL_SS_D25_05_021'})),
    O('leave', 'NL_SS_D25_05_035')),
  comment='SS-D25-05 · the freshwater plan: the player confirms one feasible plan, defers the batch, or leaves it unconfirmed (only shown when verification supports one or two plans)')

D('inner_d25_07_sam',
  L('NL_SS_D25_07_001', 'state:filmband=SIX_PLUS', 'inner_sam_photo_talk_d24'), L('NL_D25_07_004', 'state:filmband=SIX_PLUS', '!inner_sam_photo_talk_d24'),
  L('NL_SS_D25_07_002', 'state:filmband=TWO_TO_FIVE', 'inner_sam_photo_talk_d24'), L('NL_D25_07_006', 'state:filmband=TWO_TO_FIVE', '!inner_sam_photo_talk_d24'),
  L('NL_SS_D25_07_003', 'state:filmband=ONE', 'inner_sam_photo_talk_d24'), L('NL_D25_07_008', 'state:filmband=ONE', '!inner_sam_photo_talk_d24'),
  L('NL_D25_07_009', 'state:filmband=NONE'),
  comment='SS-D25-07 A · Sam and the film that is left (the Cape talk is remembered only if it happened at Cape Wren on Day 24)')
D('inner_d25_07_marek',
  L('NL_SS_D25_07_004', 'state:maint=CLEARED'), L('NL_SS_D25_07_005', 'state:maint=CLEARED'),
  L('NL_SS_D25_07_006', '!state:maint=CLEARED', 'state:on.MAREK=HOLD2', 'state:res.HOLD2=RESOLVED'), L('NL_SS_D25_07_007', '!state:maint=CLEARED', 'state:on.MAREK=HOLD2', 'state:res.HOLD2=RESOLVED'),
  L('NL_SS_D25_07_006', '!state:maint=CLEARED', 'state:on.MAREK=SEA_CHEST', 'state:res.SEA_CHEST=RESOLVED'), L('NL_SS_D25_07_007', '!state:maint=CLEARED', 'state:on.MAREK=SEA_CHEST', 'state:res.SEA_CHEST=RESOLVED'),
  L('NL_SS_D25_07_010', '!state:maint=CLEARED', '!state:res.HOLD2=RESOLVED', '!state:res.SEA_CHEST=RESOLVED', nowho=True),
  L('NL_SS_D25_07_008', 'state:deck=RESOLVED', 'state:deckacc=OPTIMIZED_REACH'),
  comment='SS-D25-07 B · Marek after shift, by what is really signed off; the deck echo only after optimized stowing')
D('inner_d25_07_jonas',
  L('NL_D25_07_010'), L('NL_D25_07_011'),
  L('NL_SS_D25_07_011', '!state:lockwas=FREE', who='jonas'), L('NL_SS_D25_07_012', 'state:lockwas=FREE', who='jonas'),
  L('NL_SS_D25_07_009'),
  comment='SS-D25-07 C · Jonas before the night watch')
D('inner_d25_08_log',
  L('NL_SS_D25_08_001', 'state:transited'), L('NL_SS_D25_08_012', '!state:transited'),
  L('NL_SS_D25_08_002'), L('NL_SS_D25_08_003'), L('NL_SS_D25_08_004'), L('NL_SS_D25_08_005'), L('NL_SS_D25_08_006'),
  L('NL_SS_D25_08_007', 'state:maint=BACKLOG'), L('NL_SS_D25_08_008', '!state:deck=RESOLVED'), L('NL_SS_D25_08_009', '!state:water=RESOLVED'),
  L('NL_SS_D25_08_011', 'state:maint=CLEARED', 'state:deck=RESOLVED', 'state:water=RESOLVED', 'state:transited'),
  L('NL_D25_08_011', 'state:transited'), L('NL_SS_D25_08_013', '!state:transited'),
  comment='SS-D25-08 · the Captain’s log (live values from the Campaign State); NL_SS_D25_08_010 (open recovery) is not reachable: no Incident is approved')

# ═════════════ PROMPTS (board, results, journal, values) ═════════════
P('inner_d24_board_when', en='Day 24 · 09:00 ST', zh='第 24 天 · 船时 09:00')
P('inner_d25_board_when', en='Day 25 · 09:00 ST', zh='第 25 天 · 船时 09:00')
P('inner_board_confirm', 'NL_D24_04_012')
for k, src in (('h2_inspect_t', 'NL_D24_04_001'), ('h2_inspect_b', 'NL_D24_04_002'), ('h2_secure_t', 'NL_D24_04_003'), ('h2_secure_b', 'NL_D24_04_004'), ('sc_t', 'NL_D24_04_005'), ('sc_half_b', 'NL_D24_04_006'), ('sc_full_b', 'NL_D24_04_007'),
               ('deck24_t', 'NL_SS_D24_04_002'), ('deck24_b', 'NL_SS_D24_04_003'), ('shore_t', 'NL_SS_D24_04_004'), ('shore_b', 'NL_SS_D24_04_005'),
               ('o24_1_t', 'NL_SS_D24_04_006'), ('o24_1_b', 'NL_SS_D24_04_007'), ('o24_2_t', 'NL_SS_D24_04_008'), ('o24_2_b', 'NL_SS_D24_04_009'), ('o24_3_t', 'NL_SS_D24_04_010'), ('o24_3_b', 'NL_SS_D24_04_011'), ('o24_4_t', 'NL_SS_D24_04_012'), ('o24_4_b', 'NL_SS_D24_04_013'),
               ('deck25_t', 'NL_SS_D25_03_001'), ('deck25_b', 'NL_SS_D25_03_002'), ('water_t', 'NL_SS_D25_03_003'), ('water_b', 'NL_SS_D25_03_004'), ('radio_t', 'NL_SS_D25_03_005'), ('radio_b', 'NL_SS_D25_03_006'),
               ('o25_1_t', 'NL_SS_D25_03_007'), ('o25_1_b', 'NL_SS_D25_03_008'), ('o25_2_t', 'NL_SS_D25_03_009'), ('o25_2_b', 'NL_SS_D25_03_010'), ('o25_3_t', 'NL_SS_D25_03_011'), ('o25_3_b', 'NL_SS_D25_03_012'), ('o25_4_t', 'NL_SS_D25_03_013'), ('o25_4_b', 'NL_SS_D25_03_014'),
               ('lock_single', 'NL_D25_03_001'), ('lock_dual', 'NL_D25_03_002'), ('choose_h2', 'NL_D25_03_003'), ('choose_sc', 'NL_D25_03_004')):
    P('inner_card_' + k, src)
# the reused V3.3 card and lock texts exactly as already corrected in the Outer files (no developer codes)
_o = json.loads(subprocess.run(['node', '-e', "const fs=require('fs'),w={VOYAGE_I18N:{}};new Function('window',fs.readFileSync('content/route-outer.js','utf8'))(w);const e=w.VOYAGE_CONTENT.prompts;new Function('window',fs.readFileSync('content/route-outer.zh.js','utf8'))(w);console.log(JSON.stringify({e,z:w.VOYAGE_I18N.zh.prompts}))"], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
for mine, theirs in (('h2_inspect_t', 'outer_d24_card_h2_inspect_t'), ('h2_inspect_b', 'outer_d24_card_h2_inspect_b'), ('h2_secure_t', 'outer_d24_card_h2_secure_t'), ('h2_secure_b', 'outer_d24_card_h2_secure_b'),
                     ('sc_t', 'outer_d24_card_sc_t'), ('sc_half_b', 'outer_d24_card_sc_half_b'), ('sc_full_b', 'outer_d24_card_sc_full_b'),
                     ('lock_single', 'outer_d25_lock_single'), ('lock_dual', 'outer_d25_lock_dual'), ('choose_h2', 'outer_d25_choose_h2'), ('choose_sc', 'outer_d25_choose_sc')):
    P('inner_card_' + mine, en=_o['e'][theirs], zh=_o['z'][theirs])
P('inner_board_confirm', en=_o['e']['outer_d24_board_confirm'], zh=_o['z']['outer_d24_board_confirm'])
# results cards: the shared Core cards are catalogue text; the route's own are PLACEHOLDER wording (listed in the header)
P('inner_res_h2_done', 'NL_D24_UI_CORE_001'); P('inner_res_h2_done_d25', en=_o['e']['outer_d25_res_h2_done'], zh=_o['z']['outer_d25_res_h2_done'])
P('inner_res_h2_open', 'NL_D24_UI_CORE_002'); P('inner_res_sc_done', 'NL_D24_UI_CORE_003')
PH = {  # placeholder wording to review: key -> (en, zh)
  'inner_res_sc_stage1': ('Filter cleaned and reassembled (Stage 1 complete); cooling flow pending.', '滤网已清理复装（第一阶段完成），冷却水流待查。'),
  'inner_res_deck_done': ('Completed — the designated deck gear is stowed, lashed and marked.', '已完成——指定的甲板杂物已整理、绑扎并标记。'),
  'inner_res_deck_open': ('Part of the deck scope is stowed; the remaining scope is marked on the sheet (due Day 26).', '甲板整理完成了一部分，剩余范围已在清单上标明（第 26 天到期）。'),
  'inner_res_shore_done': ('Shoreline and local visibility observations are logged against the ship’s position and time.', '岸线与局部能见度观察已按船位和时间记录。'),
  'inner_res_water_open': ('Freshwater figures gathered; the plan is not signed off yet (due Day 27).', '淡水数据已汇总；计划尚未签认（第 27 天到期）。'),
  'inner_res_radio_done': ('Local coastal radio notices received today are sorted and logged.', '今天实际收到的近岸本地广播已整理入档。'),
  'inner_res_op_done': ('Completed — the full scope of this task is done.', '已完成——这项任务的全部范围已完成。'),
  'inner_results_go': ('Continue', '继续'),
  'inner_wall_empty': ('A few empty pushpins and an old routing note sit on the corkboard.', '软木板上只有几枚空图钉和一张旧航线便条。'),
}
PH['inner_wall_empty'] = None
for k, v in PH.items():
    if v: P(k, en=v[0], zh=v[1])
P('inner_wall_empty', 'NL_SS_D24_03_015')
P('inner_d24_results_when', en='Day 24 · {{dayResultsFrom}}–{{dayResultsTo}} ST', zh='第 24 天 · 船时 {{dayResultsFrom}}–{{dayResultsTo}}')
P('inner_d25_results_when', en='Day 25 · {{dayResultsFrom}}–{{dayResultsTo}} ST', zh='第 25 天 · 船时 {{dayResultsFrom}}–{{dayResultsTo}}')
P('inner_rec_jonas', en='Jonas’s night watch report', zh='Jonas 的夜班报告')
P('inner_rec_shore', en='Shoreline & visibility log', zh='岸线与能见度记录')
P('inner_rec_water', en='Freshwater verification sheet', zh='淡水核对表')
P('inner_rec_radio', en='Local radio log', zh='本地无线电记录')
# Journal: task names (the card titles) and result lines
for task, k in (('HOLD2', 'h2_secure_t'), ('SEA_CHEST', 'sc_t'), ('DECK_TIDY', 'deck24_t'), ('SHORELINE_VIS', 'shore_t'), ('FRESHWATER_PLAN', 'water_t'), ('COASTAL_RADIO', 'radio_t'),
                ('24-O1', 'o24_1_t'), ('24-O2', 'o24_2_t'), ('24-O3', 'o24_3_t'), ('24-O4', 'o24_4_t'), ('25-O1', 'o25_1_t'), ('25-O2', 'o25_2_t'), ('25-O3', 'o25_3_t'), ('25-O4', 'o25_4_t')):
    PROMPTS['inner_jr_task_' + task.lower().replace('-', '_')] = PROMPTS['inner_card_' + k]; PROMPTS_ZH['inner_jr_task_' + task.lower().replace('-', '_')] = PROMPTS_ZH['inner_card_' + k]
for key, src in (('res_hold2_resolved', 'inner_res_h2_done'), ('res_hold2_open', 'inner_res_h2_open'), ('res_sea_chest_resolved', 'inner_res_sc_done'), ('res_sea_chest_open', 'inner_res_sc_stage1'),
                 ('res_deck_tidy_resolved', 'inner_res_deck_done'), ('res_deck_tidy_open', 'inner_res_deck_open'), ('res_shoreline_vis_done', 'inner_res_shore_done'),
                 ('res_freshwater_plan_open', 'inner_res_water_open'), ('res_coastal_radio_done', 'inner_res_radio_done')):
    PROMPTS['inner_jr_' + key] = PROMPTS[src]; PROMPTS_ZH['inner_jr_' + key] = PROMPTS_ZH[src]
for o in ('24_o1', '24_o2', '24_o3', '24_o4', '25_o1', '25_o2', '25_o3', '25_o4'):
    PROMPTS['inner_jr_res_' + o + '_done'] = PROMPTS['inner_res_op_done']; PROMPTS_ZH['inner_jr_res_' + o + '_done'] = PROMPTS_ZH['inner_res_op_done']
# Live values (dayflow `_val_<key>`): PLACEHOLDER formatting, both languages
VAL = {
  'na': ('N/A', '不适用'), 'minutes': ('{n} min', '{n} 分钟'), 'litres': ('{l} L', '{l} 升'),
  'ship_time': ('Day {day} {time} ST', '第 {day} 天 船时 {time}'),
  'gull_next_wait': ('routine wheelhouse check at {time}', '{time} 驾驶台例行核查'),
  'gull_next_review': ('Day {day} {time} review', '第 {day} 天 {time} 复核'),
  'water_reserve': ('{l} L usable (measured {time})', '可用 {l} 升（{time} 实测）'),
  'water_usage': ('{l} L/day; cleaning batch {batch} L counted separately', '每日 {l} 升；清洗批次 {batch} 升单列'),
  'water_basis': ('forecast arrival Day {day} {time} ST, {h} h of passage remaining from the measurement', '预计第 {day} 天 船时 {time} 抵达，自测量时起剩余航程 {h} 小时'),
  'water_basis_none': ('no passage forecast yet (still holding); no projection is made', '尚无航程预测（仍在待航）；不作推算'),
  'water_triggers': ('arrival 6 h later or more; a same-time shortfall of {short} L; a projected reserve below {l} L; any material change', '抵达推迟 6 小时及以上；同时刻短缺 {short} 升；预计余量低于 {l} 升；任何重大变化'),
  'water_plan_normal': ('the normal plan, {l} L projected at arrival', '正常计划，预计抵达余量 {l} 升'),
  'water_plan_wider_margin': ('the wider-margin plan with the cleaning batch deferred, {l} L projected at arrival', '延后清洗批次的加大余量计划，预计抵达余量 {l} 升'),
  'core_hold2': ('Hold 2', '2 号货舱'), 'core_sea_chest': ('The sea-chest', '海底门'),
  'work_hold2_done': ('Hold 2 signed off.', '2 号货舱已签结。'), 'work_hold2_open': ('Hold 2 open ({stages} of {of} stages signed).', '2 号货舱未结（已签 {stages}/{of} 阶段）。'),
  'work_sea_chest_done': ('Sea-chest signed off.', '海底门已签结。'), 'work_sea_chest_open': ('Sea-chest open ({stages} of {of} stages signed).', '海底门未结（已签 {stages}/{of} 阶段）。'),
  'deck_resolved': ('stowed, lashed and marked.', '已整理、绑扎并标记。'), 'deck_partial': ('part of the scope stowed; the rest is due Day 26.', '已完成部分范围，其余第 26 天到期。'),
  'deck_open': ('not started; due Day 26.', '尚未开始；第 26 天到期。'), 'deck_none': ('—', '—'),
  'water_sum_unassigned': ('not assigned today; due Day 27.', '今天未派人；第 27 天到期。'),
  'water_sum_assigned_data_insufficient': ('verification incomplete (no passage forecast); due Day 27.', '核对未完成（尚无航程预测）；第 27 天到期。'),
  'water_sum_verified_no_feasible_plan': ('verified; no plan meets the reserve target yet; due Day 27.', '已核对；暂无满足储备目标的方案；第 27 天到期。'),
  'water_sum_verified_single_plan': ('verified, one workable plan; not signed off; due Day 27.', '已核对，有一个可行方案；尚未签认；第 27 天到期。'),
  'water_sum_verified_two_plans': ('verified, two workable plans; not signed off; due Day 27.', '已核对，有两个可行方案；尚未签认；第 27 天到期。'),
  'water_sum_resolved': ('signed off: {mode}{deferred}.', '已签认：{mode}{deferred}。'), 'water_sum_none': ('—', '—'),
  'water_mode_normal': ('normal plan', '正常计划'), 'water_mode_wider_margin': ('wider margin', '加大余量'), 'water_deferred': ('; cleaning batch deferred and outstanding', '；清洗批次延后、待办'),
  'radio_sum_done': ('{n} local broadcast(s) received and sorted.', '收到并整理本地广播 {n} 条。'), 'radio_sum_none': ('no local watch kept; {n} broadcast(s) on the log, safety warnings as usual.', '未安排本地广播值守；日志有 {n} 条，安全警告照常接收。'),
  'gull_sum_passed': ('passed, clear of the exit at Day {day} {time} ST.', '已通过，第 {day} 天 船时 {time} 驶出出口。'),
  'gull_sum_held': ('holding at H0; next review Day {day} {time} ST.', '在 H0 待航；下次复核第 {day} 天 船时 {time}。'),
}
for k, (e, z) in VAL.items(): P('inner_val_' + k, en=e, zh=z)
# the passage's authored checks (runtime config, fictional fixture): observations and unknowns per evidence id
for sc, rows in CFG['gull']['scenarios'].items():
    for r in rows:
        k = r['evidenceId'].lower(); P('inner_gull_obs_' + k, en=r['observations']['en'], zh=r['observations']['zh']); P('inner_gull_unk_' + k, en=r['unknowns']['en'], zh=r['unknowns']['zh'])
# photo captions (shared photography: `_photo_<opportunity id>`)
P('inner_photo_inner_photo_ss_d24_shore_cabin', en='Shore cabin beyond the headland', zh='岬角后的岸边小屋')
P('inner_photo_inner_photo_ss_d24_cape_wren', 'NL_SS_D24_09_002', en='Cape Wren lighthouse', zh='Cape Wren 灯塔')
P('inner_photo_inner_photo_ss_d25_channel_mist', 'NL_SS_D25_02_008')

# ═════════════ NOTES (filed records) ═════════════
RADIO = {r['id']: r for r in CFG['localRadio']['records']}
NOTES['inner_d24_jonas_note'] = {'style': 'log', 'evidence': 'EV_SS_D24_JONAS_WATCH', 'title': 'Jonas’s night watch report', 'heading': 'Wheelhouse · night watch · Jonas · reported Day 24, 07:45',
  'text': 'OBSERVED\n' + text('NL_SS_D24_02_001')[0] + '\n\n' + text('NL_SS_D24_02_003')[0]}
NOTES_ZH['inner_d24_jonas_note'] = {'title': 'Jonas 的夜班报告', 'heading': '驾驶台 · 夜间值班 · Jonas · 第 24 天 07:45 报告', 'text': '观察到\n' + text('NL_SS_D24_02_001')[1] + '\n\n' + text('NL_SS_D24_02_003')[1]}
NOTES['inner_d24_shore_note'] = {'style': 'log', 'evidence': 'EV_SS_D24_SHORELINE_LOG', 'title': 'Shoreline & visibility log', 'heading': 'Wheelhouse · Day 24 · 15:30',
  'text': 'OBSERVED\n' + text('NL_SS_D24_06_013')[0] + '\n\nUNRESOLVED\nObservations not matched to a position stay separate; a fresh check is needed at the channel.'}
NOTES_ZH['inner_d24_shore_note'] = {'title': '岸线与能见度记录', 'heading': '驾驶台 · 第 24 天 · 15:30', 'text': '观察到\n' + text('NL_SS_D24_06_013')[1] + '\n\n未确认\n未能对应船位的观察单独列出；进水道前需要重新核查。'}
NOTES['inner_d25_water_note'] = {'style': 'log', 'evidence': 'EV_SS_D25_WATER_PLAN', 'title': 'Freshwater verification sheet', 'heading': 'Galley tanks · Day 25 · 16:00',
  'text': 'VERIFIED\nThe 16:00 tank reading, recent consumption and the passage forecast were checked against each other. Measured values and projections are kept in separate columns.\n\nNOT YET\nThe operating plan is signed only when the Captain confirms it.'}
NOTES_ZH['inner_d25_water_note'] = {'title': '淡水核对表', 'heading': '厨房水舱 · 第 25 天 · 16:00',
  'text': '已核实\n16:00 水舱读数、近期消耗与航程预测已相互核对；实测值与推算值分栏记录。\n\n尚未完成\n运行方案须由船长确认后才算签认。'}
NOTES['inner_d25_radio_note'] = {'style': 'log', 'evidence': 'EV_SS_D25_RADIO_LOG', 'title': 'Local radio log', 'heading': 'Wheelhouse · Day 25 · 16:30',
  'text': 'RECEIVED\n07:10 · ' + RADIO['E25-LOCAL-01']['en'] + '\n\nONBOARD GAZETTEER\n' + RADIO['E25-ALIAS']['en']}
NOTES_ZH['inner_d25_radio_note'] = {'title': '本地无线电记录', 'heading': '驾驶台 · 第 25 天 · 16:30',
  'text': '收到\n07:10 · ' + RADIO['E25-LOCAL-01']['zh'] + '\n\n船上地名簿\n' + RADIO['E25-ALIAS']['zh']}

# ═════════════ SCENES ═════════════
SC, SC_ZH = {}, {}
WH = lambda **k: dict({'logOpen': False, 'mug': True, 'day23': True}, **k)
CREW4 = [{'id': 'claire', 'x': 24, 'bottom': 0, 'h': 56}, {'id': 'jonas', 'x': 43, 'bottom': 0, 'h': 60, 'prop': 'mug'}, {'id': 'sam', 'x': 62, 'bottom': 0, 'h': 60}, {'id': 'marek', 'x': 81, 'bottom': 0, 'h': 64, 'prop': 'thermos'}]
BOARD_RECT, DOOR_RECT, STAIRS_RECT = [230.5, 690, 291.5, 172], [1400, 220, 200, 700], [1110, 792, 280, 208]
PLACE = {'Wheelhouse': '驾驶台', 'Foredeck': '前甲板', 'Mess': '餐厅', 'Engine room': '轮机舱', 'Gull Cut · H0': 'Gull Cut · H0 待航水域', 'Foredeck · Cape Wren': '前甲板 · Cape Wren'}
def zt(t):
    if t in ('Dusk',): return '黄昏'
    if t in ('Evening',): return '傍晚'
    if t in ('Night',): return '夜间'
    return '船时 ' + t.replace(' ST', '') if t.endswith('ST') else t
def scene(sid, day, place, time, art, comment, artState=None, audio=None, actors=None, hotspots=None, onFirstEnter=None, back=None, hz=None, title_zh=None, extra_zh=None):
    d = {'period': 'present', 'day': f'Day {day}', 'place': place, 'time': time, 'art': art}
    if artState: d['artState'] = artState
    d['audio'] = audio or {'engine': 1, 'sea': 0.4}
    d['actors'] = actors or []
    if back: d['back'] = back
    d['hotspots'] = [h for h, _ in (hotspots or [])]
    if onFirstEnter: d['onFirstEnter'] = onFirstEnter
    SC[sid] = (comment, d)
    z = {'day': f'第 {day} 天', 'place': PLACE.get(place, place), 'time': zt(time)}
    if back: z['back'] = back['zh']; del back['zh']
    if hotspots: z['hotspots'] = {h['id']: hzl for h, hzl in hotspots}
    if title_zh: z['title'] = title_zh
    if extra_zh: z.update(extra_zh)
    SC_ZH[sid] = z
def hs(hid, label_src_or_en, zh=None, **k):
    if zh is None: e, z, _ = text(label_src_or_en, spoken=False); e, z = strip_code(e), strip_code(z)
    else: e, z = label_src_or_en, zh
    return (dict({'id': hid, 'label': e}, **k), z)
def go(to, tr='fade', **k): return dict({'goto': to, 'transition': tr}, **k)
def ttl(text_, sub=None): d = {'text': text_, 'size': 'small', 'ms': 1200, 'pass': True}; d.update({'sub': sub} if sub else {}); return {'title': d}

# d24_inner (the opening that existed before the split; legacy id) is written by hand below in emit()
scene('inner_d24_dawn', 24, 'Wheelhouse', '06:15 ST', 'wheelhouse', 'SS-D24-00 · 06:15 · entering Sherrard Sound. The QA fixture of the passage (`?scenario=`) is taken here, before anything of the passage exists',
      artState=WH(mug=False), audio={'engine': 1, 'sea': 0.3},
      onFirstEnter=[{'checkpoint': 'inner_d24_dawn'}, {'dayScenario': True}, {'dialogue': 'inner_d24_00_open'}, go('inner_d24_handover')])
scene('inner_d24_handover', 24, 'Wheelhouse', '07:45 ST', 'wheelhouse', 'SS-D24-02 · 07:45 · handover and briefing. Jonas’s report is put on record once (EV_SS_D24_JONAS_WATCH); the Day 23 06:30 appointment, if any, closes as missed (DEC-05)',
      artState=WH(), actors=CREW4,
      onFirstEnter=[{'checkpoint': 'inner_d24_handover'}, {'dialogue': 'inner_d24_02_jonas'}, {'dayBriefing': 'INNER_D24_0745'}, {'dialogue': 'inner_d24_02_crew'}, go('inner_d24_walk_bridge')])
scene('inner_d24_walk_bridge', 24, 'Wheelhouse', '08:00 ST', 'wheelhouse', 'SS-D24-03 · free look before work (optional, no assignment used); the chart table opens the board at any time',
      artState=WH(), onFirstEnter=[{'checkpoint': 'inner_d24_walk'}],
      hotspots=[hs('inner_board_d24', 'NL_D24_02_020', kind='required', step=1, rect=BOARD_RECT, onClick=[go('inner_d24_board')]),
                hs('inner_door_deck', 'Door · out to the foredeck', '舱门 · 去前甲板', kind='optional', rect=DOOR_RECT, onClick=[go('inner_d24_walk_deck', 'light')]),
                hs('inner_stairs_mess', 'Stairs · down to the mess', '楼梯 · 下到餐厅', kind='optional', rect=STAIRS_RECT, onClick=[go('inner_d24_walk_mess')]),
                hs('inner_ladder_engine', 'Ladder · down to the engine room', '梯道 · 下到轮机舱', kind='optional', rect=[760, 760, 260, 220], onClick=[go('inner_d24_walk_engine')])])
scene('inner_d24_walk_deck', 24, 'Foredeck', '08:00 ST', 'seaview', 'SS-D24-03 · Foredeck. STAND-IN: the route’s own sea view with the shared rail (no shore cabin or sketch picture yet)',
      artState={'route': 'inner'}, audio={'engine': 0.2, 'sea': 0.2, 'wind': 0.2}, actors=[{'id': 'claire', 'x': 30, 'bottom': 6, 'h': 21}, {'id': 'sam', 'x': 66, 'bottom': 6, 'h': 21}],
      back={'to': 'inner_d24_walk_bridge', 'label': 'Back to the wheelhouse', 'transition': 'fade', 'zh': '返回驾驶台'},
      hotspots=[hs('inner_sam_cabin', 'Sam & the shore cabin', 'Sam 与岸边小屋', kind='optional', actor='sam', rect=[-14, -4, 228, 408], onClick=[{'dialogue': 'inner_d24_03_cabin'}]),
                hs('inner_claire_sketchbook', 'Claire’s sketchbook', 'Claire 的素描本', kind='optional', actor='claire', rect=[-14, -4, 228, 408], onClick=[{'dialogue': 'inner_d24_03_sketchbook'}])])
scene('inner_d24_walk_mess', 24, 'Mess', '08:00 ST', 'mess', 'SS-D24-03 · Mess: the photo wall and the coffee corner',
      artState={'light': 'morning', 'clock': '08:00', 'galley': True}, audio={'engine': 0.3, 'sea': 0.1},
      back={'to': 'inner_d24_walk_bridge', 'label': 'Back up to the wheelhouse', 'transition': 'fade', 'zh': '回到驾驶台'},
      hotspots=[hs('inner_coffee_corner', 'Coffee corner', '咖啡角', kind='optional', rect=[132, 282, 236, 206], onClick=[{'dialogue': 'inner_d24_03_coffee', 'mode': 'ambient'}]),
                hs('inner_wall_d24', 'Photo wall', '照片墙', kind='optional', rect=[1040, 250, 300, 230], onClick=[{'dayWall': {'empty': 'inner_wall_empty'}}])])
scene('inner_d24_walk_engine', 24, 'Engine room', '08:00 ST', 'inner_engine', 'SS-D24-03 · Engine room (Marek’s cassette). PLACEHOLDER art: a plain engine-room silhouette (route art file)',
      audio={'engine': 1.2, 'sea': 0.05}, actors=[{'id': 'marek', 'x': 60, 'bottom': 0, 'h': 60, 'prop': 'thermos'}],
      back={'to': 'inner_d24_walk_bridge', 'label': 'Back up to the wheelhouse', 'transition': 'fade', 'zh': '回到驾驶台'},
      hotspots=[hs('inner_cassette', 'Marek’s cassette player', 'Marek 的卡带机', kind='optional', actor='marek', rect=[-14, -4, 228, 408], onClick=[{'dialogue': 'inner_d24_03_cassette'}])])
CARDS24 = {'HOLD2': [{'if': 'state:h2=NOT_INSPECTED', 'title': 'inner_card_h2_inspect_t', 'body': 'inner_card_h2_inspect_b'}, {'title': 'inner_card_h2_secure_t', 'body': 'inner_card_h2_secure_b'}],
           'SEA_CHEST': [{'if': 'state:sc1', 'title': 'inner_card_sc_t', 'body': 'inner_card_sc_half_b'}, {'title': 'inner_card_sc_t', 'body': 'inner_card_sc_full_b'}],
           'DECK_TIDY': [{'title': 'inner_card_deck24_t', 'body': 'inner_card_deck24_b'}], 'SHORELINE_VIS': [{'title': 'inner_card_shore_t', 'body': 'inner_card_shore_b'}],
           '24-O1': [{'title': 'inner_card_o24_1_t', 'body': 'inner_card_o24_1_b'}], '24-O2': [{'title': 'inner_card_o24_2_t', 'body': 'inner_card_o24_2_b'}],
           '24-O3': [{'title': 'inner_card_o24_3_t', 'body': 'inner_card_o24_3_b'}], '24-O4': [{'title': 'inner_card_o24_4_t', 'body': 'inner_card_o24_4_b'}]}
scene('inner_d24_board', 24, 'Wheelhouse', '09:00 ST', 'wheelhouse', 'SS-D24-04 · 09:00 · the frozen day board (campaign-state.js §12): only what is really on it is shown. Confirming is the one decision here',
      artState=WH(logOpen=True), onFirstEnter=[{'checkpoint': 'inner_d24_board'}, {'dialogue': 'inner_d24_04_open'},
        {'dayBoard': {'opportunity': 'morning', 'when': 'inner_d24_board_when', 'confirm': 'inner_board_confirm', 'cards': CARDS24}}, go('inner_d24_1400')])
scene('inner_d24_1400', 24, 'Wheelhouse', '14:00 ST', 'wheelhouse', 'SS-D24-05 · 14:00 · the intercom: work in progress, nothing signed',
      artState=WH(logOpen=True), title_zh={'text': '船时 14:00', 'sub': '内部通话'},
      onFirstEnter=[{'checkpoint': 'inner_d24_dispatched'}, ttl('14:00 ST', 'Intercom'), {'dialogue': 'inner_d24_05_progress'},
                    {'dialogue': 'inner_d24_05_other', 'if': ['!state:h2=TOOL_SECURED_RESOLVED', 'state:sc=OPEN', 'state:on.MAREK=HOLD2']},
                    {'dialogue': 'inner_d24_05_other', 'if': ['!state:h2=TOOL_SECURED_RESOLVED', 'state:sc=OPEN', 'state:on.MAREK=SEA_CHEST']}, go('inner_d24_results')])
TITLES24 = {'HOLD2': 'inner_card_h2_secure_t', 'SEA_CHEST': 'inner_card_sc_t', 'DECK_TIDY': 'inner_card_deck24_t', 'SHORELINE_VIS': 'inner_card_shore_t', '24-O1': 'inner_card_o24_1_t', '24-O2': 'inner_card_o24_2_t', '24-O3': 'inner_card_o24_3_t', '24-O4': 'inner_card_o24_4_t'}
CARDRES = {'HOLD2:RESOLVED': 'inner_res_h2_done', 'HOLD2:OPEN': 'inner_res_h2_open', 'SEA_CHEST:RESOLVED': 'inner_res_sc_done', 'SEA_CHEST:OPEN': 'inner_res_sc_stage1', 'DECK_TIDY:RESOLVED': 'inner_res_deck_done', 'DECK_TIDY:OPEN': 'inner_res_deck_open',
           'SHORELINE_VIS:DONE': 'inner_res_shore_done', 'FRESHWATER_PLAN:OPEN': 'inner_res_water_open', 'COASTAL_RADIO:DONE': 'inner_res_radio_done'}
for o in ('24-O1', '24-O2', '24-O3', '24-O4', '25-O1', '25-O2', '25-O3', '25-O4'): CARDRES[o + ':DONE'] = 'inner_res_op_done'
CARDRES25 = dict(CARDRES, **{'HOLD2:RESOLVED': 'inner_res_h2_done_d25'})
scene('inner_d24_results', 24, 'Wheelhouse', '15:45 ST', 'wheelhouse', 'SS-D24-06 · the afternoon settlement runs once, before the checkpoint; a resume shows the results again and settles nothing',
      artState=WH(logOpen=True), actors=[{'id': 'claire', 'x': 24, 'bottom': 0, 'h': 56}, {'id': 'sam', 'x': 62, 'bottom': 0, 'h': 60}, {'id': 'marek', 'x': 81, 'bottom': 0, 'h': 64, 'prop': 'thermos'}],
      title_zh={'text': '船时 {{dayResultsTo}}', 'sub': '工作结果'},
      onFirstEnter=[{'daySettle': 'afternoon'}, {'checkpoint': 'inner_d24_settled'}, ttl('{{dayResultsTo}} ST', 'Work results'), {'dialogue': 'inner_d24_06_results'},
        {'dayReport': {'when': 'inner_d24_results_when', 'go': 'inner_results_go', 'titles': TITLES24, 'cards': CARDRES,
                       'records': [{'evidence': 'EV_SS_D24_SHORELINE_LOG', 'note': 'inner_d24_shore_note', 'label': 'inner_rec_shore'}, {'evidence': 'EV_SS_D24_JONAS_WATCH', 'note': 'inner_d24_jonas_note', 'label': 'inner_rec_jonas'}]}},
        go('inner_d24_gull')])
DECIDE = [{'dialogue': 'inner_d24_07_status', 'if': 'state:gullphase=H0_REVIEW'}, {'dialogue': 'inner_d24_07_decide', 'if': 'state:gullphase=H0_REVIEW'}]
scene('inner_d24_gull', 24, 'Gull Cut · H0', '16:20 ST', 'inner_gull', 'SS-D24-07 · Gull Cut, at the ship’s actual H0 arrival (16:20 baseline). Every step is one committed passage step; the HUD clock follows the passage. After a wait the same options come back (at most two waits); reviewing the sources changes nothing. ONWARD (X0 → W0, 45 min) follows a crossing. PLACEHOLDER art: the paper schematic H0 → E0 → X0 → W0 (no location marker yet)',
      audio={'engine': 0.8, 'sea': 0.3, 'wind': 0.2}, actors=[{'id': 'claire', 'x': 72, 'bottom': 0, 'h': 56}], title_zh={'text': '船时 {{gullClock}}', 'sub': 'Gull Cut'},
      onFirstEnter=[{'checkpoint': 'inner_d24_gull'}, {'dayGull': 'ARRIVE'}, ttl('{{gullClock}} ST', 'Gull Cut'), {'dialogue': 'inner_d24_07_arrive'}] + DECIDE * 4
        + [{'dialogue': 'inner_d24_07_status', 'if': 'state:gullphase=H0_REVIEW'}, {'dialogue': 'inner_d24_07_decide_last', 'if': 'state:gullphase=H0_REVIEW'},
           {'dayGull': 'ONWARD', 'if': 'state:gullcan.ONWARD'}, go('inner_d24_summary')])
scene('inner_d24_summary', 24, 'Wheelhouse', '17:45 ST', 'wheelhouse', 'SS-D24-08 · end of Day 24, at the passage’s own time (17:45 at the earliest)',
      artState=WH(logOpen=True, mug=False, evening=True), actors=[{'id': 'claire', 'x': 46, 'bottom': 0, 'h': 56}],
      onFirstEnter=[{'checkpoint': 'inner_d24_summary'}, {'clock': '17:45', 'if': '!state:gull=W0_CAPE_VIEW'}, {'dialogue': 'inner_d24_08_summary'},
                    go('inner_d24_dusk', 'light', **{'if': 'state:capephoto'}), go('inner_d24_dusk_plain', **{'if': '!state:capephoto'})])
scene('inner_d24_dusk', 24, 'Foredeck · Cape Wren', 'Dusk', 'inner_cape', 'SS-D24-09 case 1 · Cape Wren in view at dusk (Day 24 at W0 only). PLACEHOLDER art: a neutral lighthouse on a rock slope (route art file)',
      audio={'engine': 0.2, 'sea': 0.2, 'wind': 0.2}, actors=[{'id': 'claire', 'x': 30, 'bottom': 6, 'h': 21}, {'id': 'sam', 'x': 66, 'bottom': 6, 'h': 21}],
      onFirstEnter=[{'checkpoint': 'inner_d24_dusk'}, {'dialogue': 'inner_d24_09_cape'}],
      back={'to': 'inner_d24_night', 'label': text('NL_D24_10_015', spoken=False)[0], 'transition': 'fade', 'zh': text('NL_D24_10_015', spoken=False)[1]},
      hotspots=[hs('inner_spot_cape', 'NL_SS_D24_09_002', kind='optional', when='!state:photo.inner_photo_ss_d24_cape_wren', rect=[560, 300, 520, 260], onClick=[{'dialogue': 'inner_d24_09_photo'}]),
                hs('inner_sam_camera', 'NL_D24_10_006', kind='optional', actor='sam', rect=[-14, -4, 228, 408], onClick=[{'dialogue': 'inner_d24_09_sam'}, {'set': {'inner_sam_photo_talk_d24': True}}]),
                hs('inner_wall_dusk', 'NL_D24_10_014', kind='optional', rect=[60, 640, 300, 200], onClick=[{'dayWall': {'empty': 'inner_wall_empty'}}])])
scene('inner_d24_dusk_plain', 24, 'Foredeck', 'Dusk', 'seaview', 'SS-D24-09 case 2 · no Cape Wren this evening (held at H0, or no view). STAND-IN: the route’s sea view',
      artState={'route': 'inner'}, audio={'engine': 0.2, 'sea': 0.2, 'wind': 0.1},
      onFirstEnter=[{'checkpoint': 'inner_d24_dusk_plain'}, {'dialogue': 'inner_d24_09_plain'}],
      back={'to': 'inner_d24_night', 'label': text('NL_D24_10_015', spoken=False)[0], 'transition': 'fade', 'zh': text('NL_D24_10_015', spoken=False)[1]},
      hotspots=[hs('inner_wall_dusk_plain', 'NL_D24_10_014', kind='optional', rect=[60, 640, 300, 200], onClick=[{'dayWall': {'empty': 'inner_wall_empty'}}])])
scene('inner_d24_night', 24, 'Wheelhouse', 'Night', 'wheelhouse', 'SS-D24-10 · Jonas takes the watch; the step into Day 25 is one transaction (refused while the passage decision is open)',
      artState=WH(mug=False, evening=True), audio={'engine': 1, 'sea': 0.3}, actors=[{'id': 'jonas', 'x': 43, 'bottom': 0, 'h': 60, 'prop': 'mug'}],
      onFirstEnter=[{'checkpoint': 'inner_d24_night'}, {'dialogue': 'inner_d24_10_jonas'}, {'dayAdvance': True}, go('inner_d25_morning')])
# Day 25
scene('inner_d25_morning', 25, 'Wheelhouse', '07:30 ST', 'wheelhouse', 'SS-D25-01 · 07:30 · the watch has logged the 07:10 broadcast (where the ship really was); after a held night the passage is reviewed first (a recovered crossing: E0 07:40, X0 08:10, briefing 08:20). Then the briefing and Marek by the lock',
      artState=WH(), actors=CREW4, title_zh={'kicker': 'Sherrard Sound 内海航线', 'text': '第 25 天', 'sub': '船时 07:30'},
      onFirstEnter=[{'checkpoint': 'inner_d25_open'}, {'title': {'kicker': 'Sherrard Sound', 'text': 'DAY 25', 'sub': '07:30 ST', 'ms': 2000, 'pass': True}}, {'dayLocalRadio': {'until': '07:30'}},
                    {'dayGull': 'REVIEW', 'if': 'state:gullcan.REVIEW'}, {'dialogue': 'inner_d25_01_open'}, {'dialogue': 'inner_d25_01_review', 'if': 'state:gullphase=H0_REVIEW'},
                    {'clock': '08:20', 'if': 'state:gull=X0_EXIT'}, {'dialogue': 'inner_d25_01_brief'}, go('inner_d25_walk_bridge')])
scene('inner_d25_walk_bridge', 25, 'Wheelhouse', '08:30 ST', 'wheelhouse', 'SS-D25-02 · free look before work (optional)', artState=WH(), onFirstEnter=[{'checkpoint': 'inner_d25_walk'}],
      hotspots=[hs('inner_board_d25', 'NL_D25_01_011', kind='required', step=1, rect=BOARD_RECT, onClick=[go('inner_d25_board')]),
                hs('inner_door_deck_d25', 'Door · out to the foredeck', '舱门 · 去前甲板', kind='optional', rect=DOOR_RECT, onClick=[go('inner_d25_walk_deck', 'light')]),
                hs('inner_stairs_mess_d25', 'Stairs · down to the mess', '楼梯 · 下到餐厅', kind='optional', rect=STAIRS_RECT, onClick=[go('inner_d25_walk_mess')])])
scene('inner_d25_walk_deck', 25, 'Foredeck', '08:30 ST', 'seaview', 'SS-D25-02 · Foredeck, photo spot #3. STAND-IN: the route’s sea view', artState={'route': 'inner'}, audio={'engine': 0.2, 'sea': 0.2, 'wind': 0.1},
      back={'to': 'inner_d25_walk_bridge', 'label': 'Back to the wheelhouse', 'transition': 'fade', 'zh': '返回驾驶台'},
      hotspots=[hs('inner_spot_mist', 'NL_SS_D25_02_008', kind='optional', when='!state:photo.inner_photo_ss_d25_channel_mist', rect=[560, 300, 520, 260], onClick=[{'dialogue': 'inner_d25_02_mist'}])])
scene('inner_d25_walk_mess', 25, 'Mess', '08:30 ST', 'mess', 'SS-D25-02 · Mess: the wall, the coffee corner, the old parts box (only while Marek is free)', artState={'light': 'morning', 'clock': '08:30', 'galley': True}, audio={'engine': 0.3, 'sea': 0.1},
      actors=[{'id': 'sam', 'x': 62, 'bottom': 30, 'h': 38}],
      back={'to': 'inner_d25_walk_bridge', 'label': 'Back up to the wheelhouse', 'transition': 'fade', 'zh': '回到驾驶台'},
      hotspots=[hs('inner_wall_d25', 'Photo wall', '照片墙', kind='optional', rect=[1040, 250, 300, 230], onClick=[{'dialogue': 'inner_d25_02_wall', 'if': 'state:photo.inner_photo_ss_d24_cape_wren'}, {'dialogue': 'inner_d25_02_wall_plain', 'if': '!state:photo.inner_photo_ss_d24_cape_wren'}, {'dayWall': {'empty': 'inner_wall_empty'}}]),
                hs('inner_coffee_d25', 'Coffee corner', '咖啡角', kind='optional', rect=[132, 282, 236, 206], onClick=[{'dialogue': 'inner_d25_02_coffee', 'mode': 'ambient'}]),
                hs('inner_parts_box', 'Old parts box', '旧零件盒', kind='optional', when='state:lock=FREE', rect=[420, 560, 220, 160], onClick=[{'dialogue': 'inner_d25_02_parts'}])])
CARDS25 = {'HOLD2': [{'if': 'state:h2=NOT_INSPECTED', 'title': 'inner_card_h2_inspect_t', 'body': 'inner_card_h2_inspect_b'}, {'title': 'inner_card_h2_secure_t', 'body': 'inner_card_h2_secure_b'}],
           'SEA_CHEST': [{'if': 'state:sc1', 'title': 'inner_card_sc_t', 'body': 'inner_card_sc_half_b'}, {'title': 'inner_card_sc_t', 'body': 'inner_card_sc_full_b'}],
           'DECK_TIDY': [{'title': 'inner_card_deck25_t', 'body': 'inner_card_deck25_b'}], 'FRESHWATER_PLAN': [{'title': 'inner_card_water_t', 'body': 'inner_card_water_b'}], 'COASTAL_RADIO': [{'title': 'inner_card_radio_t', 'body': 'inner_card_radio_b'}],
           '25-O1': [{'title': 'inner_card_o25_1_t', 'body': 'inner_card_o25_1_b'}], '25-O2': [{'title': 'inner_card_o25_2_t', 'body': 'inner_card_o25_2_b'}],
           '25-O3': [{'title': 'inner_card_o25_3_t', 'body': 'inner_card_o25_3_b'}], '25-O4': [{'title': 'inner_card_o25_4_t', 'body': 'inner_card_o25_4_b'}]}
scene('inner_d25_board', 25, 'Wheelhouse', '09:00 ST', 'wheelhouse', 'SS-D25-03 · 09:00 · after a recovered crossing the ship reaches W0 at 08:55 first; then the frozen board with the shared Mandatory Assignment Enforcement',
      artState=WH(logOpen=True), onFirstEnter=[{'checkpoint': 'inner_d25_board'}, {'dayGull': 'ONWARD', 'if': 'state:gullcan.ONWARD'},
        {'dayBoard': {'opportunity': 'morning', 'when': 'inner_d25_board_when', 'confirm': 'inner_board_confirm',
                      'lock': {'single': 'inner_card_lock_single', 'dual': 'inner_card_lock_dual', 'choose': {'HOLD2': 'inner_card_choose_h2', 'SEA_CHEST': 'inner_card_choose_sc'}}, 'cards': CARDS25}}, go('inner_d25_1400')])
scene('inner_d25_1400', 25, 'Wheelhouse', '13:30 ST', 'wheelhouse', 'SS-D25-04 · 13:30 · work in progress; the watch has logged the 10:40 update if the ship could receive it', artState=WH(logOpen=True), title_zh={'text': '船时 13:30', 'sub': '进度'},
      onFirstEnter=[{'checkpoint': 'inner_d25_dispatched'}, {'dayLocalRadio': {'until': '13:30'}}, ttl('13:30 ST', 'Progress'), {'dialogue': 'inner_d25_04_progress'}, go('inner_d25_results')])
TITLES25 = {'HOLD2': 'inner_card_h2_secure_t', 'SEA_CHEST': 'inner_card_sc_t', 'DECK_TIDY': 'inner_card_deck25_t', 'FRESHWATER_PLAN': 'inner_card_water_t', 'COASTAL_RADIO': 'inner_card_radio_t', '25-O1': 'inner_card_o25_1_t', '25-O2': 'inner_card_o25_2_t', '25-O3': 'inner_card_o25_3_t', '25-O4': 'inner_card_o25_4_t'}
scene('inner_d25_results', 25, 'Wheelhouse', '15:45 ST', 'wheelhouse', 'SS-D25-05 / 06 · the settlement runs once, before the checkpoint; the freshwater plan is confirmed only by the player’s own choice (once)',
      artState=WH(logOpen=True), actors=[{'id': 'claire', 'x': 24, 'bottom': 0, 'h': 56}, {'id': 'marek', 'x': 81, 'bottom': 0, 'h': 64, 'prop': 'thermos'}], title_zh={'text': '船时 {{dayResultsTo}}', 'sub': '工作结果'},
      onFirstEnter=[{'daySettle': 'afternoon'}, {'checkpoint': 'inner_d25_settled'}, ttl('{{dayResultsTo}} ST', 'Work results'), {'dialogue': 'inner_d25_05_results'},
        {'dialogue': 'inner_d25_05_water', 'if': ['state:did.FRESHWATER_PLAN.GATHER_AND_VERIFY', 'state:watermode=NONE', '!state:water=VERIFIED_NO_FEASIBLE_PLAN']},
        {'dayReport': {'when': 'inner_d25_results_when', 'go': 'inner_results_go', 'titles': TITLES25, 'cards': CARDRES25,
                       'records': [{'evidence': 'EV_SS_D25_WATER_PLAN', 'note': 'inner_d25_water_note', 'label': 'inner_rec_water'}, {'evidence': 'EV_SS_D25_RADIO_LOG', 'note': 'inner_d25_radio_note', 'label': 'inner_rec_radio'}]}},
        go('inner_d25_evening_bridge')])
scene('inner_d25_evening_bridge', 25, 'Wheelhouse', 'Evening', 'wheelhouse', 'SS-D25-07 · evening (optional): Jonas before the night watch; the night log', artState=WH(mug=False, evening=True), audio={'engine': 1, 'sea': 0.3},
      actors=[{'id': 'jonas', 'x': 43, 'bottom': 0, 'h': 60, 'prop': 'mug'}], onFirstEnter=[{'checkpoint': 'inner_d25_evening'}],
      hotspots=[hs('inner_jonas_talk', 'Jonas', 'Jonas', kind='optional', actor='jonas', rect=[0, 0, 200, 400], onClick=[{'dialogue': 'inner_d25_07_jonas'}]),
                hs('inner_night_log', 'NL_D25_07_002', kind='required', rect=BOARD_RECT, onClick=[go('inner_d25_log')]),
                hs('inner_stairs_mess_eve', 'Stairs · down to the mess', '楼梯 · 下到餐厅', kind='optional', rect=STAIRS_RECT, onClick=[go('inner_d25_evening_mess')])])
scene('inner_d25_evening_mess', 25, 'Mess', 'Evening', 'mess', 'SS-D25-07 · the Mess in the evening: Sam and the film, Marek after shift, the wall', artState={'light': 'evening', 'clock': '19:00', 'galley': True}, audio={'engine': 0.3, 'sea': 0.1},
      actors=[{'id': 'sam', 'x': 62, 'bottom': 30, 'h': 38}, {'id': 'marek', 'x': 30, 'bottom': 30, 'h': 40, 'prop': 'thermos'}],
      back={'to': 'inner_d25_evening_bridge', 'label': 'Back up to the wheelhouse', 'transition': 'fade', 'zh': '回到驾驶台'},
      hotspots=[hs('inner_sam_film', 'Sam', 'Sam', kind='optional', actor='sam', rect=[0, 0, 200, 400], onClick=[{'dialogue': 'inner_d25_07_sam'}]),
                hs('inner_marek_eve', 'Marek', 'Marek', kind='optional', actor='marek', rect=[0, 0, 200, 400], onClick=[{'dialogue': 'inner_d25_07_marek'}]),
                hs('inner_wall_eve', 'Photo wall', '照片墙', kind='optional', rect=[1040, 250, 300, 230], onClick=[{'dayWall': {'empty': 'inner_wall_empty'}}])])
scene('inner_d25_log', 25, 'Wheelhouse', 'Night', 'wheelhouse', 'SS-D25-08 · the Captain’s log, the Day 26 handoff record (once), then the end of this build: Day 25 is the last playable day',
      artState=WH(logOpen=True, mug=False, evening=True), audio={'engine': 1, 'sea': 0.3},
      extra_zh={'end': {'kicker': '这个版本到此为止', 'text': '第 25 天', 'sub': '第 26 天还不在这个版本里。'}},
      onFirstEnter=[{'checkpoint': 'inner_d25_log'}, {'dayHandoff26': True}, {'dialogue': 'inner_d25_08_log'},
                    {'title': {'persist': True, 'prompt': False, 'fade': True, 'kicker': 'End of this build', 'text': 'DAY 25', 'sub': 'Day 26 is not part of this build.', 'i18n': ['scenes', 'inner_d25_log', 'end']}}])

# ═════════════ EMIT ═════════════
IDENT = re.compile(r'^[A-Za-z_$][A-Za-z0-9_$]*$')
def js(v, ind=0):
    sp = '  ' * ind
    if isinstance(v, dict):
        if not v: return '{}'
        parts = [(k if IDENT.match(k) else "'" + k + "'") + ': ' + js(x, ind + 1) for k, x in v.items()]
        one = '{ ' + ', '.join(parts) + ' }'
        return one
    if isinstance(v, list):
        if not v: return '[]'
        return '[' + ', '.join(js(x, ind + 1) for x in v) + ']'
    if isinstance(v, bool): return 'true' if v else 'false'
    if isinstance(v, (int, float)): return str(v)
    if v is None: return 'null'
    return "'" + str(v).replace('\\', '\\\\').replace("'", "\\'").replace('\n', '\\n') + "'"
def block(name, items, ind=1):
    sp = '  ' * ind
    return sp + name + ': {\n' + ',\n'.join(items) + '\n' + sp + '}'

HEADER = (HERE / 'route-inner.header.txt').read_text(encoding='utf-8')
en = ['/* content/route-inner.js */', HEADER.rstrip(), 'window.VOYAGE_CONTENT = {', '  scenes: {']
OPENING = """    /* ── Day 24 opening · Sherrard Sound (shown only if this route was committed). The handoff into the Campaign State
       happens on entering this scene; its checkpoint is the first Day 24 save. ───── */
    d24_inner: {
      period: 'present', day: 'Day 24', place: 'Sherrard Sound · inner passage', time: 'Morning',
      art: 'seaview', artState: { route: 'inner' },
      audio: { engine: 0.25, sea: 0.15, wind: 0.1 },
      actors: [], hotspots: [],
      onFirstEnter: [
        // [Save/Load stage 2] Checkpoint: the Day 24 handoff has happened (on entering this scene). Everything below is presentation.
        { checkpoint: 'd24_inner_open' },
        { title: { kicker: 'Day 24 · Morning', text: 'SHERRARD SOUND', ms: 2300, pass: true } },
        { linger: { id: 'd24_inner', caption: 'The coastline comes into view on either side as the Cormorant follows the inner passage.', auto: 3800, i18n: ['scenes', 'd24_inner', 'linger'] } },
        // [inner V1.4] The day is played only on a voyage that was really handed off (and is not the facilitator's legacy world).
        { chapterBegin: 'd24_inner', if: 'state:playable' },
        { goto: 'inner_d24_dawn', transition: 'fade', if: 'state:playable' },
        // Otherwise (a jump straight to this scene, a legacy world): the scenic preview and its honest end card, as before.
        { title: { persist: true, prompt: false, fade: true, kicker: 'End of playtest preview', text: 'DAY 24', sub: 'The day’s work and its outcomes are not part of this build.', i18n: ['scenes', 'd24_inner', 'end'] }, if: '!state:playable' }
      ]
    }"""
items = [OPENING]
for sid, (com, d) in SC.items():
    lines = ['    /* ── ' + com + ' ── */', '    ' + sid + ': {']
    for k, v in d.items():
        if k in ('onFirstEnter', 'hotspots') and v:
            lines.append('      ' + k + ': [\n' + ',\n'.join('        ' + js(x) for x in v) + '\n      ],')
        else: lines.append('      ' + k + ': ' + js(v) + ',')
    lines[-1] = lines[-1].rstrip(',')
    lines.append('    }')
    items.append('\n'.join(lines))
en.append(',\n\n'.join(items)); en.append('  },')
en.append("""
  /* ── Photography opportunities of this route (shared photography, Schema 5): ids and where they exist. One
     photograph each; the inventory, the capture and the wall are shared code. The Cape Wren photograph is a Day 24
     opportunity only (offered at dusk with capephoto); a Day 25 arrival at W0 sees the Cape but never photographs it
     for Day 24. Captions: prompts inner_photo_<id>. ── */
  photos: {
    inner_photo_ss_d24_shore_cabin: { day: 24, route: 'SHERRARD_SOUND', spot: 1 },
    inner_photo_ss_d24_cape_wren: { day: 24, route: 'SHERRARD_SOUND', spot: 2 },
    inner_photo_ss_d25_channel_mist: { day: 25, route: 'SHERRARD_SOUND', spot: 3 }
  },
""")
en.append('  /* ── Records this route\'s days file (texts: PLACEHOLDER wording to review, except the broadcasts, which are the runtime config\'s). ── */')
en.append(block('notes', ['    ' + k + ': ' + js(v) for k, v in NOTES.items()]) + ',\n')
en.append('  /* ── Dialogues. `src` = string id (NL_SS_… inner V1.4 table; NL_D24_… / NL_D25_… the V3.3 catalogue with the approved corrections of 2026-11-24). The Chinese file holds the same lines in the same order. ── */')
dl = []
for k, (com, lines) in DIA.items():
    dl.append('    /* ' + com[0] + ' */\n    ' + k + ': [\n' + ',\n'.join('      ' + js(x) for x in lines) + '\n    ]' if com[0] else '    ' + k + ': [\n' + ',\n'.join('      ' + js(x) for x in lines) + '\n    ]')
en.append('  dialogues: {\n' + ',\n'.join(dl) + '\n  },\n')
en.append('  /* ── This route\'s texts for the shared board, results, Journal (`_jr_`), live values (`_val_`), the passage\'s authored checks (`_gull_obs_` / `_gull_unk_`) and photo captions. ── */')
en.append(block('prompts', ['    ' + k + ': ' + js(v) for k, v in PROMPTS.items()]))
en.append('};\n')
FILES = {'content/route-inner.js': '\n'.join(en)}

zh = ['/* content/route-inner.zh.js */', '/* Northlight — Sherrard Sound（内海）: 简体中文。与 content/route-inner.js 的 id 一一对应；只放这条航线自己的文字。',
      '   文字取自 Inner V1.4 双语字符串表与 V3.3 双语字符串表（复用行采用 2026-11-24 批准的校正写法），请勿在此改写；名称按游戏已有写法统一（驾驶台、前甲板、2 号货舱、海底门、Cormorant 号、第 N 天）。 */',
      'window.VOYAGE_I18N = { zh: {', '  scenes: {']
zs = ["""    d24_inner: {
      day: '第 24 天', place: 'Sherrard 海峡 · 内侧水道', time: '早晨',
      title: { kicker: '第 24 天 · 早晨', text: 'SHERRARD 海峡' },
      linger: { caption: 'Cormorant 号沿内侧水道前行，两侧的海岸线渐渐进入视野。', button: '结束预览' },
      end: { kicker: '试玩预览到此结束', text: '第 24 天', sub: '这一天的工作和结果不在这个版本里。' }
    }"""]
for sid, z in SC_ZH.items(): zs.append('    ' + sid + ': ' + js(z))
zh.append(',\n'.join(zs)); zh.append('  },')
zh.append(block('notes', ['    ' + k + ': ' + js(v) for k, v in NOTES_ZH.items()]) + ',')
zh.append('  dialogues: {\n' + ',\n'.join('    ' + k + ': [\n' + ',\n'.join('      ' + js(x) for x in v) + '\n    ]' for k, v in DIA_ZH.items()) + '\n  },')
zh.append(block('prompts', ['    ' + k + ': ' + js(v) for k, v in PROMPTS_ZH.items()]))
zh.append('} };\n')
FILES['content/route-inner.zh.js'] = '\n'.join(zh)
missing = sorted(i for i in USED if not (i in INNER or i in OUT or i in V33))
if missing: sys.exit('string ids with no source: ' + ', '.join(missing))
if CHECK:
    diff = [f for f, t in FILES.items() if (ROOT / f).read_text(encoding='utf-8') != t]
    print('identical' if not diff else 'DIFFERENT: ' + ', '.join(diff)); sys.exit(1 if diff else 0)
for f, t in FILES.items(): (ROOT / f).write_text(t, encoding='utf-8')
print('scenes', len(SC) + 1, 'dialogues', len(DIA), 'prompts', len(PROMPTS), 'notes', len(NOTES), 'strings used', len(USED))
