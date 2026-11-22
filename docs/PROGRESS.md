# Progress

## 2026-11-22 (afternoon): pivot in progress, paused here — RESUME HERE

**Decision (approved by the owner):** pivot to "Scout, then stress-test" and a judges-only real-data mode. See `docs/PRODUCT_AUDIT.md`.

**Done**

- **Engine:** casts are joined to the ability supplement, with Operator windows, Operator kills, plant position and loadout. Packs v2 carry `util` / `op` / `opk` / `buy` / `plant_xy` and player names. Round-cache key v3. Commit `720b619`.
- **Web:** Scout tab (now the default) with the Operator profile, utility spots ("N of M rounds") and map layers, plus a tendency card on the Stress test tab (renamed from Read). `web/src/scout.ts` has unit tests. 21 Vitest and 24 Playwright tests pass.
- **Synthetic packs:** invented utility and Operator layers come from a separate random stream; earlier numbers are unchanged.
- **Public site:** redeployed with the new UI (release `20261122T024655Z-720b619`).
- **Judges' area:** live at https://dryrun.hayaix.tech/judges/ behind basic auth.
  - Verified: 401 without credentials, `noindex`, and the public `/packs/local/` path returns 404.
  - Credentials: `~/.config/dryrun/judges-credentials.txt` (local only, mode 600).
  - **No packs have been uploaded yet.**
- **Real data:** re-extracted into `../.dryrun-cache-v3` (857 series, 2026-11-22 11:54).

**Running when paused:** the local pack rebuild from cache v3, logged to `../gate/out/rebuild_packs_v3.log`. It builds Cloud9 GC's 9 opponents and Cloud9's 6, then own rounds for both.

**Next steps**

1. Check that the log ends with "== done". If not, rerun the command recorded in the log header: `packs` for "Cloud9 GC" (`--max-opponents 9`) and for Cloud9 (6), then `own` for both, all with `--cache ../.dryrun-cache-v3`.
2. Sanity-check the real Scout numbers. SwimTrek Blue's Operator share should be close to the 37% measured in the audit.
3. Upload the packs with `deploy/deploy-judges.sh`. Its `--password` mode is interactive; the password is already installed. Then verify `/judges/` in a browser with the credentials.
4. Fix `deploy/deploy-judges.sh --password` so it can run non-interactively, or document how it is used.
5. Wording pass for coaches: lead with tendencies and move the model statistics into a details panel. Optional: plant zones and spawns derived from the data.
6. Re-capture the screenshots and the video around the real Cloud9 GC vs SwimTrek Blue scouting flow (§4(b) allows this in demos). Update the Devpost text, methodology, case study, checklist and `docs/DEPLOYMENT.md` (judges' area). Add a live e2e check that `/judges/` returns 401 without credentials.
7. Owner: confirm judges-only hosting with the organizers on Discord. Add the credentials to the Devpost testing instructions.

## 2026-11-22 (day): submission package complete (before the pivot)

**Done and verified**

- **Live demo:** https://dryrun.hayaix.tech on Lightsail `dryrun-demo` (`micro_3_0`, USD 7/month, approved by the owner).
  - Let's Encrypt, nginx, UFW, health check.
  - Reboot, crash recovery and renewal tested.
  - Full journey verified in Chromium, desktop and mobile, with no console errors.
  - Details in `docs/DEPLOYMENT.md`.
- **Benchmark re-run on corrected caches:** M vs B1 +1.4% (same −0.0029 log-loss difference as v3). The Cloud9 analysis is identical. Recorded in `docs/VALIDATION_REPORT.md`, "Correction".
- **QA:**
  - A fresh clone from GitHub passes all 50 tests (12 pytest, 16 Vitest, 22 Playwright).
  - Production npm dependencies: 0 vulnerabilities; Python: none found.
  - Dev-only advisories deferred (`submission/submission-checklist.md`).
- **IntelliJ IDEA (through MCP):**
  - Production build, e2e, pytest, Vitest, synthetic packs (byte-identical) and the dev server all run from the shared configurations.
  - Debugger session on the feed-restart branch.
  - Inspections, and the rename refactoring `$` → `byId` (12 → 4 warnings, `ba4edef`).
  - Log: `submission/jetbrains/workflow-evidence.md`.
- **Submission package** in `submission/`:
  - Devpost text, methodology, technical highlights and the AI workflow case study.
  - The video: `demo-video.mp4`, 2:38 at 1920×1080, with narration, captions and SRT, rebuilt by `bash tools/video/make.sh`.
  - Nine screenshots, the cover and the thumbnail.
  - JetBrains requirements and setup, and the checklist.
- **Moved:** `docs/submission/*`, `docs/INTELLIJ.md`, `docs/JETBRAINS.md` and `docs/SUBMISSION_CHECKLIST.md` now live in `submission/`. Stale screenshots and the old video were removed. Older entries below keep their original paths.

**Blocked for the session, owner steps:** IDE screenshots (no screen-recording permission here). Make the repository public, upload to YouTube, confirm AI-tool no-training settings, then submit on Devpost. The ordered list is in `submission/submission-checklist.md`.

## 2026-11-22: review of the redesigned UI

A UI redesign landed in 9 commits (`b19a384`..`445c214`): a guided demo, a stress-test action, map zoom, pan, density and expand, an exposure range, a text brief, an offline single-file judge build, feed validation and fingerprints, and a narrated synthetic demo video. This pass reviewed the code, ran every suite, used the app in a browser (synthetic and local GRID modes, desktop and 375 px mobile) and fixed what it found (`4734af9`, `8b64648`).

**Fixed**

- Crash on first load: the resize handler rendered the Read panel before a pack existed.
- Local GRID maps drew small and off-centre: real packs contain off-map position clusters (about 70 cells outside Lotus, 104 on Haven). Framing now uses the main walkable area (`web/src/area.ts`, unit-tested).
- The "Replaying one round" label survived a change of opponent.
- The guided demo's evidence step selected a round outside the visible list; it now scrolls into view.
- Local self-scout copy still described the VCT split as "suggestive"; it now says it reversed under the time-ordered check.
- Added an attack-start label from our own recorded rounds. Defender 0:00 positions were deliberately not labelled: defenders set up during the buy phase, so they are not a spawn.

**Verified**

- Engine 12 passed; Vitest 4 files, 16 passed; Playwright 22 passed (3 on-demand capture jobs skipped). Every e2e test now fails on any uncaught page error. The 4 new or extended e2e checks fail on the pre-fix code and pass after.
- In IDEA through MCP: Vitest 16/0, pytest 11/0, judge build exit 0, no inspection errors (details in `docs/JETBRAINS.md`).
- Production build and `dist/dry-run.html` contain only synthetic packs; the demo video uses synthetic rounds only.
- Every link cited in `docs/RESEARCH.md` resolves (two sites block automated requests with 403).
- **Real feeds against the new feed validation:** 855 of 857 passed. The other two (`2855006`, `2890336`, both Game Changers LATAM) were rejected outright. Each file holds the series twice: the feed restarts at sequence 1 two days before the scheduled match with an aborted session, then carries the real match. Before the validation existed, the pipeline cached both copies (62 and 47 rounds instead of 29 and 23). Fix: a clean restart (sequence 1 with `grid-started-feed`) keeps only the last transmission; anything else out of order is still an error. Both series now extract 29 and 23 rounds, matching the real matches, and an unaffected series is byte-identical. The round-cache key moved to v2, so the next `dryrun extract` rebuilds every cache.
- **Re-run 2026-11-22:** the benchmark on corrected caches gives M vs B1 +1.4% (CI 1.2–1.5%, the same −0.0029 log-loss difference as v3), B2 +0.4%, lift ×1.88, 13 of 14 map-folds. Both Cloud9 insight methods produce identical output. Details in `VALIDATION_REPORT.md`, "Correction".

**Not changed, on purpose:** the README screenshots and the demo video predate these fixes. The only visible difference in the synthetic workspace is the attack-start label, so they still represent the app.

**Resume here next session**

- Push the local commits (`main` is ahead of `origin/main`), then the owner actions in `docs/SUBMISSION_CHECKLIST.md`: make the repo public, deploy `web/dist`, upload the video, publish `docs/submission/AI_WORKFLOW.md`, submit on Devpost before Jan 13 2027 04:00 JST.
- Local packs still use the legacy file names and have no provenance block. Rebuild them with the current CLI (`extract`, `packs`, `own` for each perspective) before using local mode for anything shown to others.

## 2026-11-21 (day 2, evening): model v3, IntelliJ IDEA, honest re-run

**Model and data**

- **Model v3 (shipped):** sightlines are learned from gunfire only (v2: ability damage crosses walls), and gunfire in the first 2 s of a round is ignored (v3: spawn wallbangs, mostly Odin at about 40 m). Both bugs were found because self-scout flagged real Cloud9 executes at 0:00.
- **Benchmark** (`../gate/out/bench_v3.txt`, `analyze_v3.txt`):
  - M vs B1 +1.3% (CI 1.2–1.5%), vs B2 +0.4%, lift 1.88×, 13 of 14 map-folds positive.
  - v1 was slightly better (+1.5%). The v1 → v2 → v3 table is in `VALIDATION_REPORT.md`.
- **Cloud9 insight** (`../gate/out/insight_c9_v3.txt`):
  - The pooled v1 effect (opening duels, p = 0.018) did not survive and is documented as retracted.
  - What remains is exploratory and post-hoc: Cloud9 GC won 39% vs 64% of rounds when the route crossed watched ground (p = 0.038), and 0 of 10 when the first fight was at an expected spot. The Cloud9 VCT surprise-contact effect is weak (40% vs 54%, p = 0.18).
- **Local packs** were rebuilt on v3. The sightline graph excludes the perspective team's own series.
- **Self-scout early flags:** 75 → 37 of 601 rounds flagged at ≤ 0:02. NRG lotus went from 39 to 1. The rest are mostly on Haven: part real long sightlines, part wallbang spray after 2 s. Recorded as a known limitation; the cutoff was not tuned after seeing the results. Check: `cd web && npx vite-node ../../gate/out/flags.ts`.

**IntelliJ IDEA 2026.3** (details in `docs/JETBRAINS.md`)

- The project is open in IDEA. The Python interpreter is the IDE-created `.venv` at the repo root, with the engine installed into it. The Python facet is set.
- The built-in MCP server is enabled. All 14 `.run` configurations load. pytest (8/8) and Vitest (13/13) are green in the IDE runners.
- Python debugger session on `exposure()` done.
- Inspections: 48 findings, 45 fixed (commit `c92851c`).
- The in-IDE Vitest run exposed that Vitest collected the Playwright specs. Fixed in `cb044ef`; the command-line "13 passed" had hidden "2 failed files".
- `.idea/` shareable files committed (`misc.xml` ignored, `workspace.xml` ignored by IDEA).

**Repository:** github.com/thosuperman/dry-run (private), pushed 2026-11-21; CI green on the first run. History audited: no GRID data was ever committed.

**Resume here next session**

- Owner: take the IDE screenshots listed in `docs/JETBRAINS.md` and put them in `docs/screenshots/jetbrains/`.
- Owner, optional: one Junie or Air task, logged in `docs/JETBRAINS.md`.
- Owner: everything in "Owner actions" below (repository, deploy, video, Devpost).
- Optional engineering: weapon-aware wallbang filter (LMG damage without a kill) as a v4 candidate. It must be pre-registered and re-benchmarked, never tuned on self-scout output.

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

## November 21 completion audit

A second analysis restricting neutral engagement lines to dates before each Cloud9 match confirmed the GC review question and reversed the VCT opening-duel direction. The submission now withdraws that recommendation. Retained the existing route model after a fixed shrinkage candidate degraded F2 log loss. Added finite-history exposure bounds, local brief export, missing-calibration handling, gap-aware comparison curves, feed integrity checks and perspective-specific local pack filenames.

Captured six current synthetic screenshots and an English-narrated, captioned Chromium demo. The AI-workflow case study links to actual IntelliJ sessions. The latest owner actions and test counts are in the submission checklist.

Pipeline verification started with six authorized compressed series in a fresh temporary input directory. Repeated extraction reused each validated cache. Opponent-pack generation, fingerprint checks and own-round enrichment produced four local packs. Three separate feed extractions also matched the archived round payloads exactly. Regenerating both synthetic packs reproduced the committed demo assets byte for byte.

Product verification used Chromium on desktop and mobile, with browser-driven edits and navigation, plus an offline file launch. These are engineering checks. No professional coach participated in a usability trial, so time saved in a real match-prep session remains unmeasured.

## Tactical workspace redesign

The baseline Chromium capture showed that the timeline fell below the first view and the map, editor and analysis tabs used the same visual weight. The redesigned layout makes the map and exposure timeline one workspace beside an independent evidence inspector. Synthetic provenance stays visible in the masthead. The map now renders recorded occupancy with crisp boundaries, and the minimap labels are limited to the invented demo map.

The guided demo opens a prepared execute. The run button temporarily locks its controls while it recomputes the selected historical cohort, then advances playback to the first qualifying warning. Reduced-motion users go directly to the computed second. One action opens a supporting round, and the paired comparison opens a real disagreement in the same selected cohort. Density uses observed defenders only. Encounter links show the proximity or recurring gunfire rule for an individual evidence round. The evidence cards retain denominators, missing-position bounds and patch warnings.

Desktop and evidence screenshots were captured before the redesign. The latest captures cover the workspace, edit, replay, comparison, freshness, guided run and mobile views. Browser checks cover keyboard plotting, zoom, panning, reduced-motion playback, comparison, thin-sample abstention and viewport overflow. The desktop workspace takes priority. Mobile retains editing, zoom buttons and vertical navigation. Pan is available via Shift-drag or a middle mouse button. The expanded workspace uses the browser viewport.
