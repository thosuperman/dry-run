# Research scripts (reproduce the numbers in docs/)

These scripts read the licensed GRID data and the local round cache. They print aggregate numbers only. Their outputs stay outside the repo.

| Script | Produces | Run |
|---|---|---|
| `coverage.py` | Missing-data analysis (VALIDATION_REPORT.md, "Coverage") | `python coverage.py CACHE GRID` |
| `bench.py` + `analyze.py` | Chronological out-of-sample benchmark, bootstrap CIs, calibration (VALIDATION_REPORT.md) | `python bench.py CACHE GRID out/bench.txt && python analyze.py out/bench.txt.pkl` |
| `insight_c9.py` | Cloud9 self-scout insight (INSIGHT_C9.md) | `python insight_c9.py GRID CACHE` |

Use the engine's virtualenv: `engine/.venv/bin/python`.

- `CACHE`: the folder written by `dryrun extract` (default `../.dryrun-cache`).
- `GRID`: the starter repository.

For the retrospective fixed graph, use the original insight command. Append `--as-of` to restrict the gunfire graph to neutral matches on earlier dates as well. Use `shrinkage.py OUT_TXT.pkl` to reproduce the probability-blend and missing-position sensitivity checks. Pickle inputs must come from your own local extraction and benchmark.
