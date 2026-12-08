# Sherrard Sound (inner V1.4) content generator

`content/route-inner.js` and `content/route-inner.zh.js` are GENERATED. Do not edit them by hand: change the generator or
its sources and generate again.

```sh
python3 tools/route-inner/gen_inner.py            # write both files (run from the repository root; needs node)
python3 tools/route-inner/gen_inner.py --check    # generate in memory and compare; prints "identical", exit 1 on any difference
```

## Inputs and outputs

| file | what it is |
| --- | --- |
| `sources/Northlight_SherrardSound_D24_D25_Bilingual_Strings.json` | the V1.4 bilingual string table (`NL_SS_…` ids), unchanged from the Inner V1.4 handoff package |
| `sources/INNER_V1_4_RUNTIME_CONFIG.json` | the package's runtime config, unchanged; the generator reads only the authored Gull Cut checks (observations / unknowns per evidence id) and the three local broadcasts |
| `sources/v33_reused_extract.json` | 23 unchanged entries of the V3.3 catalogue: the reused lines the Outer files do not hold (card titles and bodies, buttons, two lines that keep a live value). The full catalogue is not kept in the repository, as for Outer Pelagic |
| `outer_src.js` | reads the corrected text of every reused V3.3 line from `content/route-outer.js` / `.zh.js` (so both routes say a shared line the same way) |
| `route-inner.header.txt` | the header comment of the English file (flow, what is not played, placeholders) |
| `gen_inner.py` | scenes, dialogues (which string id, under which `state:` condition), prompts, notes, photos; the corrections |
| **output** `content/route-inner.js`, `content/route-inner.zh.js` | the route's content, English and Chinese by the same ids |

The scene engine, the rules and the day flow are NOT generated here (shared code: `src/gameplay/campaign-state.js`
sections 11–12, `src/gameplay/dayflow.js`).

## String ids

Every catalogue line keeps its id as `src: '<string id>'` (dialogue lines and choice options). The text is the
table's, with the approved corrections of 2026-11-24 applied by `typo()` / `zfix()`: Wheelhouse as the place, “grey”,
typographic quotation marks, no stage directions, no developer task codes (`24-C3 · …`), Chinese names as in the game
(驾驶台、前甲板、2 号货舱、海底门、Cormorant 号、第 N 天). A reused V3.3 line is taken from the Outer files when it is there,
so both routes show it identically. The generator stops if a used id has no source.

## Reproducing and validating

1. `python3 tools/route-inner/gen_inner.py --check` must print `identical` on a clean checkout.
2. After a change: generate, then run
   `python3 tests/run.py route_boundaries inner_route_play day24_opening photography save_load_mrf save_load_state`
   (route boundaries, the four played voyages, the opening, photo spots, checkpoints).
3. On a `route-inner/…` branch only the two content files may change; this folder is shared tooling.

## Provisional content (accepted for the integration candidate, 2026-12-07; to be finalised later)

Wording that is not in the package (both languages):

| ids | where |
| --- | --- |
| `inner_res_deck_done`, `inner_res_deck_open`, `inner_res_shore_done`, `inner_res_water_open`, `inner_res_radio_done`, `inner_res_op_done`, `inner_res_sc_stage1` | result cards of the route's tasks |
| `inner_d24_jonas_note`, `inner_d24_shore_note`, `inner_d25_water_note`, `inner_d25_radio_note` (title, heading, body; the radio body quotes the config's broadcasts) | filed records |
| `inner_rec_*`, `inner_results_go`, `inner_d24_results_when`, `inner_d25_results_when`, `inner_d24_board_when`, `inner_d25_board_when` | record links, page headings |
| `inner_val_*` | phrasing around live figures (ship time, durations, litres, summaries) |
| `inner_photo_inner_photo_ss_d24_shore_cabin`, `inner_photo_inner_photo_ss_d24_cape_wren` | photo captions (spot #3 uses NL_SS_D25_02_008) |
| hotspot labels without a string id (doors, stairs, ladder, coffee corner, photo wall, old parts box, Sam / Marek / Jonas), the Day 25 end card | scene controls |

Placeholder art (`src/art/route-inner.art.js`): `inner_gull` (Gull Cut schematic, no location marker), `inner_cape` (a
neutral lighthouse), `inner_engine` (engine-room silhouette). Stand-ins: Foredeck = the route's sea view; night = the
evening Wheelhouse. No route recordings.

Not played (gated as specified): SS-D24-01 Northern Star (DEC-05), the 13:15 coastal event (COAST-01), Recovery R1 / R2
(no Incident approved), NL_D24_02_010 (amendment 12-01).

## Numerical parameters: status

The package's runtime config declares itself `status: IMPLEMENTATION_DEFAULT`, `teamApproved: false`
("assistant-selected fictional gameplay defaults … not team sign-off"). On 2026-12-07 the PRODUCT OWNER approved these
numbers as the fictional gameplay defaults of the current playable prototype (`approved: prototype` below). That is
product-owner approval of a prototype configuration only: not team-wide approval, not a release setting, not real-world
maritime validation. The 60-minute Day 26 preparation-window loss is recorded as an obligation and is never added to the
ETA. DEC-05, COAST-01 and Recovery events stay disabled. Where the numbers live: `INNER` and section 12 of
`src/gameplay/campaign-state.js`.

| parameter | value | source | status |
| --- | --- | --- | --- |
| Gull Cut: H0 arrival, approach, transit, onward | Day 24 16:20; 10 / 30 / 45 min | runtime config `gull` | approved: prototype |
| waits | 20 min, at most 2, none after 17:00 | `gull` | approved: prototype |
| morning review | Day 25 (and 26) 07:30 | `gull` | approved: prototype |
| baseline exit / remaining travel at exit | Day 24 17:00; 4980 min (arrival Day 28 04:00) | `water.baselineForecast` | approved: prototype |
| scenario facts (A, B, C_RECOVER, C_PERSIST) | per config rows | `gull.scenarios` | approved: prototype (fictional fixtures) |
| water: reading, use, reserve target | 800 L at Day 25 16:00; 216 L/day; 120 L | `water` | approved: prototype |
| cleaning batch | 60 L, 45 min, deferrable | `water.oneOffCleaning` | approved: prototype |
| review triggers | +6 h, 50 L same-time shortfall, below 120 L, material change | `water.reviewProposals` | approved: prototype |
| local broadcasts | 07:10–15:00, 10:40–17:00 (supersedes), gazetteer alias | `localRadio` | approved: prototype |
| work windows | 09:00 start; Day 24 ends 16:15, Day 25 17:30 | `taskScheduling` | approved: prototype |
| stage durations | deck 180 + 210, shoreline 390, water 420, radio 450, operational 390 min | `task_windows.json` | approved: prototype |
| board size | at most 5 (6 only under contract §3.1 step 5) | integration contract §3.1 | contract; sixth-slot behaviour confirmed 12-07 |
| lost prep window | 60 min, once | `handoffConsequences` | approved: prototype |
| 25-O2 minimum unreconciled scopes | 1 | product owner 2026-12-07 | **approved**: one genuinely completed stowing area (a whole deck scope, FORE_SCOPE or SIDE_SCOPE, 180 / 210 min of work, never a single moved item) with changed equipment locations and its formal ledger still unreconciled; per-area records kept; no workload scoring |

Behaviour decided by the product owner on 2026-12-07 (not numbers): Cape Wren visibility vs the Day 24 photo opportunity;
per-actor deck outcomes and ledger sync; 25-O2 eligibility; the sixth candidate; event-driven reassignment only.

## Presentation for learners without maritime knowledge (recorded 2026-12-07; NOT implemented in this package)

Audience: undergraduate business students. Simplify the domain, keep the decision. These changes need implementation and
a bilingual editorial pass (Gemini first); the published integration candidate is unchanged by them.

| where | now | proposed | what stays exactly as it is |
| --- | --- | --- | --- |
| Freshwater results (SS-D25-05: NL_SS_D25_05_011 / _034 / _031, the water choice) | the verified inputs (reserve, use, passage basis, triggers) and both projections are said in full before the choice | lead with four managerial lines: whether the original plan leaves enough reserve; what can be postponed (the cleaning batch); what that preserves (projected reserve); what stays outstanding (the batch, before arrival prep). Move the input table to the filed record (`inner_d25_water_note`), opened on demand | every calculation, projection and feasibility rule; an infeasible plan is never offered (only feasible modes are choices) |
| Gull Cut status (SS-D24-07: NL_SS_D24_07_004, NL_SS_D25_01_006) | one dense status line: ship time, confirmed conditions, unknowns, next review, wait, approach and transit | lead with the decision in plain words: can we go now; what waiting costs (20 min, at most twice); what holding means (next review 07:30, at least 15 h later); keep the bridge checks and durations in the record | the authored checks, timings, guards and the options offered |
| Day 25 log summaries (`inner_val_*`) | technical summaries | one line each on what is done / open / owed | the figures in the record |
New strings for these lines do not exist yet: they would be new provisional copy, listed for the editorial pass.

