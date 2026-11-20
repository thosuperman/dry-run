# Progress

## 2026-11-21 — baseline

**Done and tested**
- Engine (`engine/dryrun`):
  - feed extraction
  - exposure model (proximity ≤ 8 m, or an established sightline from ≥ K fight lines)
  - per-opponent pack builder
  - synthetic generator
- Web app (`web/`):
  - route drawing with timing
  - per-second risk ribbon
  - Wilson intervals
  - abstention: fewer than 10 fully observed rounds, or at least 50% of rounds unobserved
  - Caught / Clean / Unclear evidence lists
  - single-round replay
  - patch-check card
- Statistics (`web/src/stats.ts`):
  - caught-by-time curve, Kaplan–Meier, with unobserved seconds censored, never counted as safe
  - paired Plan A/B comparison with exact McNemar test
  - stale-patch detection
- Tests:
  - engine: 7 pytest tests
  - web: 9 vitest tests, including the TS↔Python parity fixture
  - all pass
- Data guard: `.gitignore` plus the `tools/check_no_data.sh` pre-commit hook. Only synthetic packs are committed.

**Validation so far** (leak-free chronological benchmark, `gate/bench.py` in the research folder)
- Prediction unit: one contact-free second of an unseen round.
  - Target: first cross-team damage in the next second.
  - Route: the attackers' real positions, causal only (no interpolation into the future).
  - Defender knowledge: only the opponent's rounds from earlier series.
- Folds: F1 (eval Jul–Sep 2025) and F2 (eval Oct 2025 onward; still running at the break).
- The model (M) has the lowest log-loss on every map evaluated in both folds. Baselines:
  - B0 map-wide timing
  - B1 the opponent's historical contact timing
  - B2 proximity only
- The margin is small: about 0.5–2.5% log-loss over B1.
- Treating unobserved defenders as safe (M_naive) is worse than M on every map.
- The earlier "4–6 s median error" figure used both teams' real same-round positions. It is a detection check, not a forecast, and must not be quoted as prediction accuracy.

**Next**
1. DONE: validation finished, see docs/VALIDATION.md (CONDITIONAL GO: +1.5% log-loss skill over opponent history, CI 1.3–1.7%, 435 unseen series). Follow-ups: relax the abstention rule (withholds 64% of seconds), weaken or hide estimates after 40 s.
2. Local GRID packs for Cloud9's top 6 opponents × 2 maps are built (12 packs, gitignored). Check them in the app.
3. UI:
   - multiple routes per plan
   - drag, move and delete waypoints
   - undo/redo and keyboard shortcuts
   - saved plans: save, load, duplicate
   - Plan A/B comparison view (uses `stats.ts`)
   - caught-by-time curve
   - evidence filters and patch filter
   - preloaded demo plans
   - design polish
4. Playwright end-to-end tests, CI workflow, screenshots, Devpost text, video script.

**Owner actions (cannot be done autonomously)**
- Use the JetBrains IDE, Junie and Air for real tasks, and keep `.idea`/`.junie`/`.air` evidence. This is required for the bonus.
- Create the GitHub repo, push and make it public; deploy the synthetic demo.
- Ask organizers whether real-data frames may appear in the public video, and whether hosting aggregate outputs is OK.
- Record and upload the video; submit on Devpost before Jan 13 04:00 JST.
