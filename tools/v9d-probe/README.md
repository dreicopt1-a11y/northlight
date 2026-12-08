# V9-D probe

`v9d_probe.py` repeats the fault sequence of `tests/save_load_storage.py` V9-D, third case ("New Game uncertain, and
ANOTHER writer replaces the head meanwhile") and records every storage read and write around it. It is not a suite.
Result and method: `docs/v9d-investigation.md`.

```sh
python -m http.server 8765 --bind 127.0.0.1 &
NORTHLIGHT_TESTS=$PWD/tests NORTHLIGHT_URL=http://127.0.0.1:8765/index.html NORTHLIGHT_OUT=/tmp NORTHLIGHT_FAST=1 \
  TAG=run N=30 SETTLE=900 python tests/_exec.py tools/v9d-probe/v9d_probe.py     # MODE=same: the corrected arming
```
`SETTLE` is the wait after resume in ms (the suite uses 900). Output: one PASS/FAIL line per attempt and `/tmp/v9d_<TAG>.json`.
