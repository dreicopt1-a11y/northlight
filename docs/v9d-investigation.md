# V9-D investigation (2026-11-30)

Check: `save_load_storage` V9-D, third case, "New Game uncertain, and ANOTHER writer replaces the head meanwhile".
It failed once in the full regression on `f6e8a03` (179 of 180) and passed on `2081802`.

## Result

**A test fault-injection timing failure. Reproduced. No incorrect refusal, no unauthorized write, no replacement of
another voyage's head or slots was found.** The test's arming was corrected; no assertion was changed.

## What happens

The case arms a counted read fault on the head, "let one read through, fail the next", and then asks for New Game. It
expects New Game to read the head (passes), write its replacement head, and fail on the confirmation read:
`NEW_GAME_UNCERTAIN`.

Arming and New Game were two separate page tasks. A resumed session has an automatic save pending (`pending: true`
after resume; it runs from a timer). If that save runs between the two tasks it reads the head and the current slot,
finds nothing changed and writes nothing, but it has used up the "let one read through". New Game then meets the
failure on its **first** read. It answers `HEAD_READ_READ_EXCEPTION` and writes nothing, which is the correct answer to
a head that cannot be read. Only the test's expectation `n1.reason == NEW_GAME_UNCERTAIN` is not met.

## Evidence

| Run (probe `tools/v9d-probe`) | Attempts | Failed | Notes |
|---|---|---|---|
| Suite timing (900 ms after resume), nothing else running | 33 | 0 | no save pending at arming |
| Same, six CPU-bound processes competing (2 cores) | 30 | 0 | |
| Same, three real browser suites running at once | 45 | 0 | a save was still pending at arming in 1 of 45; it did not fire in the gap |
| 150 ms and 400 ms after resume, old arming | 16 | 0 | |
| No wait after resume, old arming (save pending at arming in 29 of the 30 attempts where it was recorded) | 38 | 4 | every failure: storage reads `head`, slot `B` between arming and New Game |
| No wait after resume (pending in 26 of 30), **corrected** arming | 30 | 0 | |

In all four reproduced failures:

- the only term of the check that failed was `n1 is NEW_GAME_UNCERTAIN` (it was `HEAD_READ_READ_EXCEPTION`);
- New Game wrote nothing; the save asked for afterwards was refused (`VOYAGE_REPLACED`, the page became a stale writer);
  New Game asked twice more was refused (`STALE_WRITER`); the number of writes did not change;
- the other voyage's head stood; slots A and B were byte-identical.

The failure recorded in the full run printed `rq = STALE / VOYAGE_REPLACED`, `n2 = n3 = STALE_WRITER / VOYAGE_REPLACED`.
That is exactly the reproduced signature. On the expected path the same values are `NEW_GAME_UNCERTAIN` and
`VOYAGE_REPLACED` (New Game's own answer), so the recorded run was on the reproduced path: New Game had not written a
replacement head.

By the code (`src/core/save.js`, unchanged since `1ecb11e`): `newGame` returns at the failed first read before any
write; a later `request` that finds a foreign head goes stale and writes nothing; `newGame` on a stale page returns
before touching storage.

## What is and is not established

- Established: the mechanism, with the wait after resume removed; the correction removes it there (0 of 30 with a save
  pending in 26).
- **Not reproduced at the suite's own 900 ms wait** in 108 attempts, including under concurrent load. The precondition
  (a save still pending at arming) was seen there once. That the full-run failure had this cause is an inference from
  its identical output, not a direct observation of that run.
- The recorded run did not print the write count or the storage comparison. For that run, "nothing was written" rests
  on the identical signature and on the code path, not on a recorded value.

## Change

`tests/save_load_storage.py`: in the three V9-D cases that follow a resume, the fault is armed in the same page task as
the New Game it is meant for (`ARM_NG`). The assertions are unchanged. The earlier diagnostic detail (`2081802`) stays.
No product code was changed.
