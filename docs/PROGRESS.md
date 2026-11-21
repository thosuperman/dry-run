# Progress

## 2026-11-21 (day 2, evening): model v2 and honest re-run

**Changed**

- **Sightlines from gunfire only (model v2).** Ability damage crosses walls and created false sightlines (self-scout flagged routes at 0:00). Fixed in `engine/dryrun/feed.py` (damage source) and `model.py` (`is_gunfire`).
- **Benchmark re-run on v2** (`../gate/out/bench_v2.txt`, `analyze_v2.txt`): slightly weaker than v1 and reported as such in `VALIDATION_REPORT.md` (v1 → v2 table): M vs B1 +1.3% (CI 1.2–1.5%), vs B2 +0.4%, lift 1.88×, 13 of 14 map-folds positive.
- **Cloud9 insight re-run** (`../gate/out/insight_c9_v2.txt`, per-team breakdown in `insight_c9_v2b.txt`): the pooled v1 effect (opening duels p = 0.018) **did not survive** and is now documented as retracted. What remains is team-specific and exploratory (Cloud9 GC: 39% vs 67% round wins when the route crossed watched ground; Cloud9 VCT: 39% opening duels at surprise spots). README, DEVPOST and VIDEO updated.
- **Self-scout leak fixed.** Local packs learned the sightline graph from all series, including our own, so a replayed round was partly judged with its own gunfire. `dryrun packs` now excludes the perspective team's series from the graph (`map_model(graph_exclude=...)`), matching the insight script. Packs rebuilt with `../gate/out/rebuild_packs.sh`.

- **Vitest was collecting the Playwright specs.** The CLI summary said "13 passed" but also "2 failed" test files; this was misread earlier and would have failed CI. Found when the Vitest run configuration was executed inside IntelliJ IDEA. Fixed by scoping Vitest to `src/**/*.test.ts` (`vite.config.ts`).

**Open issue: early self-scout flags are not fixed**

- After the rebuild, 75 of 601 own rounds are still flagged at ≤ 0:02, almost all in three packs: NRG lotus (39 of 40), NRG haven (9) and G2 haven (9), Leviatán haven (7).
- The graph exclusion above was methodologically right but did **not** change these counts, so the cause is something else.
- Leads: (1) at NRG lotus second 1, the flag comes from one long cell pair (about 43 m) with at least K = 10 blurred gunfire lines; the insight script uses K = 20 and flags only 5 of 24 NRG lotus rounds; (2) first contacts at 0.4–2 s are common in the feed (about 8% of rounds before 3 s), so the round start may lag the real barrier drop, or the earliest positions may be stale.
- Until resolved, do not use NRG lotus self-scout in the video or the write-up.

**Resume here next session**

- Investigate the early flags (leads above). Script: `../gate/out/flags.ts`-style count via `npx vite-node`.
- IntelliJ IDEA: project is open and the IDE's MCP server is enabled. All 14 run configurations load. Vitest runs green inside the IDE. The Python interpreter still has to be registered (`docs/INTELLIJ.md` §2) before the pytest configuration can start.

## 2026-11-21 (day 2): submission-ready build, pending owner actions

**Done and tested**

- **Validation** (`VALIDATION_REPORT.md`): chronological out-of-sample benchmark on 435 unseen series.
  - v1: +1.5% log-loss over the opponent's own timing (CI 1.3–1.7%), +0.6% over proximity only (superseded by v2 above).
  - "Missing counted as safe" is measurably worse.
  - The earlier "4–6 s" figure is documented as a detection check, not a forecast.
- **Workspace:**
  - Data-derived floor plan with robust bounds.
  - Up to 5 player routes with pace, start delay and holds.
  - Add, drag, delete and hold waypoints; undo/redo; keyboard shortcuts with a help dialog.
  - Named plans saved per pack: new, duplicate, rename, delete.
  - Prepared plans in the synthetic demo.
  - Opponent and map switching, with deep links (`#synthetic/synthetic_0.json`).
- **Risk read:**
  - Per-route exposure ribbon and a per-second timeline with Wilson bands.
  - Abstention below 8 fully observed rounds or below 15 opponent rounds.
  - Unobserved-share warnings; seconds after 0:40 faded (no validated skill there).
  - The headline says "Likely" only when the CI lower bound is at least 50%.
  - Calibrated model-estimate curve (labelled as an estimate; synthetic packs say "demo weights").
- **Evidence explorer:**
  - Caught / clean / unclear lists, single-round replay and round timeline.
  - Filters: recency first, then outcome and patch freshness.
- **Plan comparison:** same rounds, same fully observed moments, exact McNemar test at one horizon, list of disagreeing rounds, observational caveat.
- **Patch awareness:** the change observed in the data (11.08 initiator recasts) is shipped in real packs. Stale evidence is flagged and can be filtered out.
- **Data safety:**
  - Pre-commit hook and CI guard.
  - The production build strips `packs/local` and refuses any non-synthetic pack; an end-to-end test checks `dist/`.
- **Tests (all passing):**
  - engine pytest: 7
  - web vitest: 9, including the TS↔Python parity test
  - Playwright end-to-end: 9 (desktop and mobile)
  - typecheck
- **Docs:**
  - README with screenshots, ARCHITECTURE, VALIDATION, DATA_POLICY, JETBRAINS (log template)
  - `submission/DEVPOST.md`, `submission/VIDEO.md`
- **Screenshots:** `docs/screenshots/` (synthetic demo, regenerated by `SHOTS=1 npx playwright test e2e/screenshots.spec.ts`).

**Local research artefacts (not in git)**

- Round cache: `../.dryrun-cache`
- GRID packs: `web/public/packs/local` (Cloud9 VCT opponents; Cloud9 GC opponents in progress)
- Benchmark outputs: `../gate/out`
- AI-workflow case study draft: `../submission/AI_WORKFLOW_CASE_STUDY_DRAFT.md`. Kept outside git on purpose; it must be rewritten around real JetBrains usage.

**Known gaps / next**

- [x] Abstention-rule table added to VALIDATION_REPORT.md (benchmark rerun reproduced the headline numbers exactly).
- [x] Cloud9 self-scout insight: docs/INSIGHT_C9.md (exploratory; research/insight_c9.py).
- [ ] Optional: opponent-response modelling (kNN retrieval of similar attacker paths).
- [ ] Optional: precompute defender cells in `model.ts` (a good measurable Junie task).

**Owner actions (cannot be done autonomously)**

1. Use IntelliJ IDEA / WebStorm, Junie and Air for real tasks, and fill in `docs/JETBRAINS.md`. Commit the `.idea/` (shareable parts), `.junie/` and `.air/` folders.
2. Create the GitHub repository, push, make it public, and confirm GitHub detects the MIT licence.
3. Deploy `web/dist` (synthetic only) to a free static host, for example Cloudflare Pages or GitHub Pages.
4. Ask organizers on Discord whether real-data frames may appear in the public video, and whether hosted aggregate outputs are allowed.
5. Record the video from `docs/submission/VIDEO.md` and upload it to YouTube as public.
6. Publish the AI-workflow story (blog / LinkedIn) and submit on Devpost **before Jan 13 2027, 04:00 JST**.

## Submission audit (self-review as five judges, 2026-11-21)

| Criterion | Score | Evidence | Main weakness |
|---|---|---|---|
| Technological implementation | 7/10 | Two-language model with a parity test; chronological validation; e2e suite; build-time data guard | **No JetBrains usage recorded yet.** This is a Stage-1 pass/fail risk. The owner must add real IDE / Junie / Air work. |
| Design | 7/10 | A coherent dark tactical workspace; every control works; empty, loading and error states; mobile layout tested | The data-derived floor plan is blocky; there are no callout names; label overlap on busy maps |
| Potential impact | 6/10 | Answers a real coach question with auditable evidence; plan A/B comparison | **Category 1 requires "at least one useful, data-backed tactical insight for Cloud9".** The demo shows synthetic data; a real C9 insight is not yet written up |
| Quality of idea | 8/10 | No current-cycle entry tests a drawn plan; sports-analytics lineage (sketch-a-play) | The modest +1.3% may read as weak unless the evidence-first framing is clear |
| Presentation | 6/10 | README, screenshots, storyboard ready | Video not recorded; live demo not deployed |

**Critical before submission:**
1. Real JetBrains usage and evidence (owner).
2. DONE (exploratory, re-run on v2): docs/INSIGHT_C9.md and the Self-scout tab. The pooled v1 effect was retracted; the remaining team-specific findings are weaker evidence.
3. Deploy the synthetic demo; record the video.
