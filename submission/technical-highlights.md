# Technical highlights

Each point links to where it can be checked.

## One model, two runtimes, proven identical

- The exposure model exists in Python (`engine/dryrun/model.py`), which fits the packs and runs the research benchmark, and in TypeScript (`web/src/model.ts`), which runs in the browser.
- A parity test compares them second by second on a fixture (`web/src/model.test.ts`, `web/src/__fixtures__/parity.json`). The browser therefore shows the model that was validated, not an approximation.
- Every edit (dragging a waypoint, changing pace, adding a hold) re-evaluates up to five routes against every historical round, in the browser and with no server involved. Drag updates are batched to one recomputation per animation frame.

## Scouting built on authoritative fields

- **Operator possession** comes from inventories in GRID's full states, recorded from the buy-end snapshot. A regression test pins this: an Operator bought in the buy phase must appear at 0:00 (`engine/tests/test_cache.py`). The test was confirmed to fail on the earlier extractor, which first saw buys at plants or round ends.
- **Utility** joins 99.3% of ability casts to the official supplement for the precise caster position and aim (`engine/dryrun/feed.py`).
- **Scouting logic** lives in `web/src/scout.ts`, with unit tests for round counting, spot grouping, time windows and the plan-versus-habits check (`web/src/scout.test.ts`).
- **Series that GRID marks invalid** (39, none involving Cloud9 teams) are excluded from packs and from the benchmark, as the organizers advise. The validation headline holds: +1.3%, 13 of 14 map-folds.

## Missing data handled as a first-class case

- GRID positions refresh only on events, so about half of defender-seconds are unobserved.
- Every round at every second is classified as exposed, no-exposure-seen or unresolved. An unobserved defender can never make a lane "clear", and a round is only ever reported as "No exposure in observed moments" with its fully observed seconds counted, and a test pins that rule (`engine/tests/test_model.py::test_unobserved_defender_is_unknown_never_safe`).
- The read shows both the interval over classifiable rounds and the full range across unresolved ones (`exposureBounds` in `web/src/model.ts`).
- Plan comparisons use only moments where every defender is observed in both plans, so missingness cannot favour either plan (`web/src/stats.ts`).

## Validation built to resist fooling ourselves

- A chronological rolling-origin benchmark: defender history only from earlier series, routes strictly causal, calibration and the sightline threshold fitted before the cut date (`research/bench.py`, `research/analyze.py`).
- Series-level bootstrap intervals, a calibration table, phase-by-phase skill, and a ranking lift.
- Baselines include proximity alone and a naive variant that treats missing data as safe. The model beats the naive variant, which shows that the missing-data rule matters.
- Three published course corrections:
  - **A detection check mistaken for a forecast,** rebuilt without look-ahead.
  - **Ability damage counted as line of sight,** which retracted the pooled Cloud9 effect.
  - **Duplicated sessions in two feeds,** found 2026-11-22 and re-run: the headline did not change at four decimals.

## A data pipeline that refuses bad input

- **Feed validation** (`engine/dryrun/feed.py`): series identity, monotonic sequence numbers, skipping exact replays, and a clean restart keeps only the final transmission. Any other anomaly fails with the file and line. All 857 feeds pass.
- **Content-addressed caches** (`engine/dryrun/cli.py`): each round cache carries a SHA-256 sidecar of its source and payload, so changed or damaged caches rebuild automatically.
- **Pack provenance:** each local pack records a fingerprint of the exact caches and metadata it was fitted on. Packs are written atomically (`engine/dryrun/storage.py`).

## Licensed data cannot leak

GRID data and anything derived from it are blocked at four layers:

- a pre-commit hook;
- a CI `data-guard` job;
- a Vite build plugin that deletes local packs and refuses any non-synthetic pack;
- an end-to-end test that inspects the built `dist/`.

`deploy/deploy.sh` checks again before upload (`docs/DATA_POLICY.md`).

## Tested like a product

- 15 engine tests (pytest), 21 unit tests including the parity and scouting tests (Vitest), and 24 end-to-end browser tests (Playwright). The browser tests cover drawing, dragging, holds, undo and redo, comparison, evidence replay, filters, patch freshness, self-scout, the exported brief, an offline single-file build, responsive layouts, and resizing or switching packs mid-load.
- Every end-to-end test fails on any uncaught page error.
- A fresh clone from GitHub installs and passes all suites. CI runs the data guard, the engine tests and the web tests on every push.

## Deployed, hardened and observable

The public demo at https://dryrun.hayaix.tech runs on AWS Lightsail with:

- nginx, HTTP/2 and Let's Encrypt;
- a strict content security policy and HSTS;
- UFW and SSH by key only;
- a 5-minute health check that restarts nginx on failure;
- atomic releases with automatic rollback.

Reboot, crash recovery and certificate renewal were tested (`docs/DEPLOYMENT.md`).

## Accessible and responsive

- Tabs follow the ARIA tab pattern with arrow-key navigation.
- The map can be edited from the keyboard: Enter starts a cursor, the arrows aim it and Enter plots a waypoint.
- The help dialog lists the shortcuts.
- Motion respects `prefers-reduced-motion`.
- The workspace has no horizontal scroll from 390 px to 1920 px wide.
