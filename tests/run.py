#!/usr/bin/env python3
"""Northlight browser tests.

    python tests/run.py                  suites touched by your changes (compared with origin/main)
    python tests/run.py --all            every suite (before a pull request)
    python tests/run.py map hints        the named suites
    python tests/run.py --list           what each suite covers and which files trigger it
    python tests/run.py day23_settlement --update-baseline     record a new settlement baseline on purpose

Needs Python 3 with Playwright and its Chromium (pip install playwright; playwright install chromium).
The runner serves the repository on a free local port by itself. Logs and screenshots go to tests/.out/.
"""
import argparse, concurrent.futures as cf, os, pathlib, re, socket, subprocess, sys, time

HERE = pathlib.Path(__file__).resolve().parent; ROOT = HERE.parent; OUT = HERE / '.out'
ALL = '*'
# suite: (what it checks, files that trigger it, fast, autoreveal)
SUITES = {
    'day23_settlement':      ('Day 23: nine crew plans settled and compared with the recorded baseline; 14:10 reassignment rules',
                              ['content/day23', 'src/gameplay/chart', 'src/gameplay/morale', 'src/core/engine'], True, True),
    'campaign_state':        ('Canonical Campaign State (schema 2): approved Core rules for Hold 2 and the sea-chest, Daily Tasks, lifecycle, legacy outcomes; ten played Day 23 plans; purity, validation, hidden/knowledge separation',
                              ['src/gameplay/campaign-state', 'src/gameplay/chart', 'content/day23', 'src/gameplay/morale', 'index.html'], True, True),
    'campaign_handoff':      ('Day 23 → Day 24 handoff: timing guard, both routes, Core / Daily / commitment carryover, once only, isolation, legacy and invalid sources, unchanged preview',
                              ['src/gameplay/campaign-state', 'src/gameplay/chart', 'content/day23', 'src/gameplay/morale', 'src/core/engine', 'index.html'], True, True),
    'campaign_incidents':    ('Incident & Recovery contract (Phase 3B): pure registration, eligibility, personnel interface and Recovery on copies of a played Day 24 state; clamping, idempotence, validation, purity; synthetic TEST_ONLY fixtures',
                              ['src/gameplay/campaign-state', 'src/gameplay/morale', 'content/meta', 'index.html'], True, True),
    'campaign_live':         ('Phase 3C.1: morale authority before / after the handoff, the controlled mutation of the active Campaign State (live command with the empty registry; isolated controllers with TEST_ONLY fixtures), top bar and Voyage panel following one source, zero-delta Incident, telemetry',
                              ['src/gameplay/campaign-state', 'src/gameplay/morale', 'src/ui/hud', 'content/meta', 'index.html'], True, True),
    'campaign_tasks':        ('Phase 4.1: shared task planning (VoyageTasks) on five played Day 24 states: inherited Core work and remaining stages, eligibility, one primary assignment a day, capacity per day, needs_one_of, specialist stages, drafts, reassignment allowance, due on Day 25, route parity, purity',
                              ['src/gameplay/task-lifecycle', 'src/gameplay/campaign-state', 'content/day23', 'index.html'], True, True),
    'campaign_dispatch':     ('Phase 4.2 · Campaign Schema 4: the transaction ledger, the Day 24 morning dispatch through commitDispatch (opportunities, whole-plan revalidation, ALREADY_APPLIED, scope), ledger rules, a real reload after a dispatch, Schema 3 records migrated on load',
                              ['src/gameplay/campaign-state', 'src/gameplay/task-lifecycle', 'src/core/save', 'src/core/boot', 'src/core/engine', 'index.html'], True, True),
    'inner_route_state':     ('Inner route V1.4 · shared state (Schema 6): operational tasks belong to their route, Sherrard Sound gets no Outer Pelagic work, migration 5 → 6 removes only untouched foreign tasks',
                              ['src/gameplay/campaign-state', 'src/gameplay/task-lifecycle', 'index.html'], True, True),
    'inner_route_play':      ('Inner route V1.4 · Sherrard Sound Days 24–25 played through the real controls in four voyages (straight passage with the Cape photograph; recovered crossing; held through Day 25 in Chinese; both repairs open): lines said, ledger, board, results, water plan, Day 26 handoff, nothing unresolved shown',
                              ['content/route-inner', 'src/art/route-inner', 'src/gameplay/dayflow', 'src/gameplay/campaign-state', 'src/gameplay/task-lifecycle', 'src/core/engine', 'index.html'], True, True),
    'inner_route_saveload':  ('Inner route V1.4 · real save, close and Continue on Sherrard Sound: during the Gull Cut waits, overnight holding and the Day 25 review, before and after the freshwater confirmation, at the Day 26 handoff; nothing applied twice',
                              ['content/route-inner', 'src/gameplay/dayflow', 'src/gameplay/campaign-state', 'src/core/save', 'src/core/boot', 'src/core/engine', 'index.html'], False, True),
    'day23_bridge':          ('V3.3 bridge · Sam’s chalk reference for crate H2-01 on Day 23: only after an inspection he carried out, once, never from the assignment, with provenance in the Campaign snapshot; none for Marek alone, nobody, or an older save',
                              ['content/day23', 'src/gameplay/chart.js', 'src/gameplay/campaign-state'], True, True),
    'day24_loop':            ('Phase 4.2 · the playable Day 24 loop on Outer Pelagic and Day 25 to its dispatch, through the real controls: board, refusals, dispatch, a real save / close / Continue, noon, settlement, results, day advance, the Day 25 lock (single and choose), a Schema 3 save continued and republished',
                              ['src/gameplay/dayflow', 'src/gameplay/campaign-state', 'src/gameplay/task-lifecycle', 'content/route-outer', 'src/core/engine', 'src/core/save', 'src/core/boot', 'styles/evidence-and-board', 'index.html'], True, True),
    'day24_dynamic':         ('Phase 4.2 · the dynamic loop of Days 24–25: the 10:30 event and Sam’s report as two things, the information-gated noon decision, the reassignment and time-ordered settlement, the 11:30 radio window (operator, estimate at the call, commitments), the Day 25 delayed observation and mandatory assignment, idempotence, real saves at the new decisions',
                              ['src/gameplay/dayflow', 'src/gameplay/campaign-state', 'src/gameplay/task-lifecycle', 'content/route-outer', 'content/day23', 'src/gameplay/chart', 'src/core/engine', 'src/core/save', 'index.html'], True, True),
    'photography':           ('Shared photography · Campaign Schema 5: one inventory of ten sheets, one photograph per opportunity, one sheet each, idempotent capture, refusals, the Mess wall, Sam’s live film lines, real saves, migration 3 → 4 → 5',
                              ['src/gameplay/dayflow', 'src/gameplay/campaign-state', 'content/route-outer', 'content/pack', 'src/core/engine', 'src/core/save'], True, True),
    'photography_day23':     ('Shared photography from Day 23: no six-film text or field, Sam’s approved introduction, "The Morning Watch" (declined, taken, repeated), Day 23 save and old-save continue, the handoff with nine sheets, Day 24 and Day 25 captures, the wall',
                              ['src/gameplay/dayflow', 'src/gameplay/campaign-state', 'content/day23', 'content/prologue', 'content/route-outer', 'content/pack', 'src/art/', 'src/core/engine', 'src/core/save', 'src/gameplay/chart'], False, True),
    'journal_today':         ('The Journal’s Today’s Work tab on Days 24–25: the current day of the Campaign State, read-only, before and after dispatch and settlement, no second dispatch, records of all days kept, Chinese',
                              ['src/gameplay/dayflow', 'src/gameplay/chart', 'src/gameplay/campaign-state', 'src/gameplay/task-lifecycle', 'content/route-outer'], False, True),
    'stage5_desktop':        ('Stage 5 · one fresh ordinary voyage at real speed (default address, random world) from the Prologue to the Day 25 evening: errors, default saving off, layout at three desktop sizes, media playback, load and frame pacing; two real tabs with saving on',
                              ['src/', 'content/', 'styles/', 'index.html'], False, True),
    'final_review':          ('Final source review corrections: the Northern Star appointment closed as MISSED only where it exists (R1), the 14:00 filter-stage signing settled once (R2), Jonas’s watch record archived, in the Journal and through Save/Load (R3)',
                              ['src/gameplay/campaign-state', 'src/gameplay/dayflow', 'content/route-outer', 'src/art/route-outer', 'src/gameplay/cards', 'src/gameplay/chart', 'src/core/engine'], False, True),
    'reassignment_events':   ('Design amendment 12-01 · event-driven reassignment without a shared quota: reachability of both opportunities by real play, no event no option, unobserved and invalid events, Reserve, the one move an event offers, repeats, the legacy used flag, consequences intact, Day 25 without an event, no allowance wording',
                              ['src/gameplay/campaign-state', 'src/gameplay/task-lifecycle', 'src/gameplay/dayflow', 'src/gameplay/chart', 'content/route-outer', 'content/day23', 'tools/route-outer'], False, True),
    'day24_opening':         ('Route decision, Day 24 opening per route, order of voiced lines on Day 23',
                              ['content/day23', 'src/gameplay/chart', 'src/art/', 'src/core/engine', 'src/audio/'], True, True),
    'map':                   ('Navigation Map: places, routes, read-only, committed route',
                              ['src/ui/map', 'styles/map', 'content/day23', 'src/ui/hud'], True, True),
    'telemetry':             ('Session log: checkpoints, participant code, exports, journal and decision records',
                              ['src/playtest/', 'src/gameplay/chart', 'src/core/engine', 'src/gameplay/cards'], True, True),
    'board_parts':           ('Hold 2 schematic, 17:45 weather picture, facilitator Decision trace: each opens and shows its content',
                              ['src/gameplay/chart', 'content/day23', 'styles/chart'], True, True),
    'day23_report_ux':       ('14:00 work report, Hold 2 evidence link, 14:10 reassignment page: every branch, unread marks, focus and draft kept, settlement unchanged',
                              ['src/gameplay/chart', 'content/day23', 'styles/chart', 'src/gameplay/chart.text'], True, True),
    'save_load_mrf':         ('Save/Load stage 1: frames, checkpoints, Scene.restore; boot barrier and recorded world; a real close and reopen resuming from a test fixture; refusals',
                              ['src/core/engine', 'src/core/boot', 'src/gameplay/chart', 'src/gameplay/campaign-state', 'src/gameplay/morale', 'index.html'], True, True),
    'save_load_state':       ('Save/Load stage 2: the game\'s own serializer at every checkpoint, real reloads at rest, after the 14:10 decision, on the end card, in the prologue and on Day 24; idempotent transactions; wrong records refused',
                              ['src/core/engine', 'src/core/boot', 'src/gameplay/chart', 'src/gameplay/cards', 'src/gameplay/campaign-state', 'src/ui/hud', 'src/ui/map', 'content/day23', 'content/prologue', 'content/route-', 'index.html'], True, True),
    'save_load_settlement':  ('Save/Load stage 2 (A15): nine Day 23 plans, each closed and resumed after the 14:10 decision, compared with the recorded settlement baseline',
                              ['src/core/engine', 'src/gameplay/chart', 'src/gameplay/cards', 'content/day23'], True, True),
    'save_load_storage':     ('Save/Load stage 3: the player\'s slot (A / B generations, head pointer, checksum), boot read classes, interrupted and failed publications, New Game and kept save, stale writers, the run-record outbox barrier in every crash window, whole-browser restarts, isolation of fixture / ?start= / test mode / playtest pages',
                              ['src/core/save', 'src/core/boot', 'src/core/engine', 'src/gameplay/chart', 'src/gameplay/cards', 'src/gameplay/campaign-state', 'content/day23', 'content/prologue', 'index.html'], True, True),
    'save_load_ui':          ('Save/Load stage 4 (U1): the player\'s save interface through its real controls: quiet start bar and gating, Continue, New Game and its sheet, refused saves and Play Without Saving, the Progress block and Save Game, the indicator, failure / uncertainty / stale writer, the facilitator\'s formal-playtest switch, three desktop sizes in both languages',
                              ['src/ui/save-ui', 'src/core/save', 'src/core/boot', 'src/core/engine', 'src/ui/hud', 'src/gameplay/chart', 'content/meta', 'styles/ui-shell', 'index.html'], True, True),
    'save_load_telemetry':   ('Save/Load stage 4 (U2): research instrumentation across continued sessions: one session per Start / Continue, participant association, formal_playtest, txn on commit events, abandoned versus retained decisions (C18), planning across a resume (C14), simulated hidden intervals and hidden_ms (C19), export with older records',
                              ['src/playtest/', 'src/core/engine', 'src/gameplay/chart', 'src/core/save', 'src/core/boot'], True, True),
    'hints':                 ('Top-bar hints (Look Around, Records & Log, Map), Day 23 overview',
                              ['src/ui/coach', 'styles/coach', 'src/ui/hud', 'content/day23', 'src/core/engine'], True, True),
    'day11_recap':           ('Day 11 recap as a Decision Snapshot: content, expand and collapse, records untouched, story carries on',
                              ['content/prologue', 'src/gameplay/chart', 'styles/chart'], True, False),
    'assignment_guidance':   ('Rules guide, first-use hint, refused assignment on the task, 14:10 line, Work Debrief, historical evidence card',
                              ['content/prologue', 'content/day23', 'src/gameplay/chart', 'src/core/engine', 'styles/'], True, False),
    'prologue':              ('Day 22 → Day 11 replay → Day 22: full prologue regression',
                              ['content/prologue', 'src/core/engine', 'src/gameplay/chart', 'src/gameplay/cards', 'src/art/'], True, True),
    'tutorial_flow':         ('Guidance through the prologue and into Day 23, in English and Chinese',
                              ['content/prologue', 'content/day23', 'src/ui/coach', 'src/core/engine', 'src/gameplay/chart', 'styles/'], True, True),
    'opening_and_reveal':    ('Opening lines as skippable subtitles; evidence reveal files itself',
                              ['content/prologue', 'src/core/engine', 'src/gameplay/cards', 'styles/ui-shell', 'styles/evidence'], False, False),
    'environments':          ('Foredeck, Hold 2 and Mess: hotspots, talks, observations, 14:10 variants',
                              ['content/day23', 'src/art/', 'src/core/engine', 'styles/style'], False, True),
    'evidence_and_guidance': ('Evidence cards, spotlight, Journal, My Current Read, Reserve: full run to Day 24',
                              ['src/gameplay/cards', 'src/gameplay/chart', 'src/art/card-art', 'content/', 'src/core/engine', 'src/ui/', 'styles/'], True, False),
    'audio':                 ('Ambience and music per scene, sound effects',
                              ['src/audio/', 'assets/audio/', 'content/'], True, True),
    'route_boundaries':      ('Route files: Outer Pelagic and Sherrard Sound each keep to their own content, art and recordings files (ids, Chinese mirror, nothing shared redefined); on a route-outer/… or route-inner/… branch no other file may change',
                              [''], True, True),   # '' = runs whatever changed
    'voice':                 ('Recorded lines: decoding, order, subtitles wait for the recording',
                              ['src/audio/', 'assets/audio/voice', 'content/', 'src/core/engine'], False, True),
}
EVERYTHING = ['index.html', 'content/pack.js', 'content/meta.js', 'tests/_helpers.py', 'tests/_exec.py', 'tests/run.py']

def changed_files(ref):
    names = set()
    for cmd in (['git', 'diff', '--name-only', ref + '...HEAD'], ['git', 'diff', '--name-only', 'HEAD'], ['git', 'ls-files', '--others', '--exclude-standard']):
        r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
        if r.returncode == 0: names.update(x for x in r.stdout.splitlines() if x)
    return sorted(names)

def pick(files):
    if any(f in EVERYTHING for f in files): return list(SUITES)
    out = [s for s, (_, trig, _, _) in SUITES.items() if any(f.startswith(t) for f in files for t in trig) or ('tests/' + s + '.py') in files]
    return out

def free_port():
    with socket.socket() as s: s.bind(('127.0.0.1', 0)); return s.getsockname()[1]

def run_suite(name, env):
    _, _, fast, auto = SUITES[name]
    e = dict(env, NORTHLIGHT_FAST='1' if (fast and not env.get('NORTHLIGHT_SLOW')) else '0', NORTHLIGHT_AUTOREVEAL='1' if (auto and not env.get('NORTHLIGHT_SLOW')) else '0')
    t0 = time.time(); log = OUT / (name + '.log')
    try: r = subprocess.run([sys.executable, str(HERE / '_exec.py'), str(HERE / (name + '.py'))], cwd=OUT, env=e, capture_output=True, text=True, timeout=1500); text = r.stdout + r.stderr
    except subprocess.TimeoutExpired as x: text = (x.stdout or '') + '\nFAIL suite timed out after 25 minutes\n'
    log.write_text(text)
    p = len(re.findall(r'^PASS ', text, re.M)); fails = re.findall(r'^FAIL .*', text, re.M)
    crashed = 'Traceback (most recent call last)' in text
    return name, p, fails, crashed, time.time() - t0

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('suites', nargs='*'); ap.add_argument('--all', action='store_true'); ap.add_argument('--list', action='store_true')
    ap.add_argument('--since', default='origin/main', help='compare with this branch to find changed files (default origin/main)')
    ap.add_argument('--jobs', type=int, default=3, help='suites run at the same time')
    ap.add_argument('--slow', action='store_true', help='real animation timings everywhere (no reduced motion, no quick card close)')
    ap.add_argument('--update-baseline', action='store_true')
    a = ap.parse_args()
    if a.list:
        for s, (what, trig, fast, _) in SUITES.items(): print(f'{s:24}{what}\n{"":24}runs when these change: {", ".join(trig)}\n')
        return 0
    if a.all: names = list(SUITES)
    elif a.suites:
        bad = [s for s in a.suites if s not in SUITES]
        if bad: print('unknown suite:', ', '.join(bad), '\nknown:', ', '.join(SUITES)); return 2
        names = a.suites
    else:
        files = changed_files(a.since); names = pick(files)
        print(f'{len(files)} changed file(s) since {a.since}: {", ".join(files[:12])}{" …" if len(files) > 12 else ""}')
        if not names: print('No suite covers these files. Use --all to run everything.'); return 0
    OUT.mkdir(exist_ok=True); (OUT / 'shots').mkdir(exist_ok=True)
    port = free_port()
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '--bind', '127.0.0.1'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    env = dict(os.environ, NORTHLIGHT_URL=f'http://127.0.0.1:{port}/index.html', NORTHLIGHT_OUT=str(OUT), PYTHONUNBUFFERED='1')
    if a.slow: env['NORTHLIGHT_SLOW'] = '1'
    if a.update_baseline: env['NORTHLIGHT_UPDATE_BASELINE'] = '1'
    time.sleep(0.6); t0 = time.time(); bad = 0
    print(f'running {len(names)} suite(s), {a.jobs} at a time: {", ".join(names)}\n')
    try:
        # longest first, so the short ones fill the gaps
        with cf.ThreadPoolExecutor(a.jobs) as ex:
            for name, p, fails, crashed, secs in ex.map(lambda n: run_suite(n, env), names):
                ok = not fails and not crashed and p > 0; bad += not ok
                print(f'{"ok  " if ok else "FAIL"} {name:24}{p:4} passed {len(fails):3} failed{"  (stopped early)" if crashed else ""}   {secs:5.0f} s', flush=True)
                for f in fails[:6]: print('       ' + f[:230])
                if len(fails) > 6: print(f'       … {len(fails) - 6} more in tests/.out/{name}.log')
    finally: srv.terminate()
    print(f'\n{len(names) - bad} of {len(names)} suites clean in {time.time() - t0:.0f} s. Logs: tests/.out/')
    return 1 if bad else 0

if __name__ == '__main__': sys.exit(main())
