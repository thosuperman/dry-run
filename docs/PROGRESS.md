# Progress

## 2026-11-22 (night): paused here — RESUME TOMORROW

**1. Benchmark and Cloud9 insight re-run on corrected caches (running when paused)**
- Script: `../gate/out/rerun_v3fix.sh`, log `../gate/out/rerun_v3fix.log`. Corrected caches are in `../.dryrun-cache-v2` (857 series, 42,550 rounds, built 00:47–01:03 JST). The old v3 cache `../.dryrun-cache` is kept as the baseline.
- Outputs: `../gate/out/bench_v3fix.txt(.pkl)`, `analyze_v3fix.txt`, `insight_c9_v3fix.txt`, `insight_asof_v3fix.txt`. The benchmark started 01:03 JST and takes about 35 min.
- If any output is missing, run the script again. Extraction now skips caches whose sidecar matches, so it goes straight to the benchmark.
- Then compare with `bench_v3`/`analyze_v3`, `insight_c9_v3` and `insight_asof`. Replace the "Known issue" in `VALIDATION_REPORT.md` with the measured result. Update README, DEVPOST, INSIGHT_C9 and VIDEO only if a reported figure changes, then commit and **push** (the user asked for a push after the re-run).

**2. Public demo on AWS Lightsail (waiting for explicit approval of paid resources)**
- The user chose 1 GB RAM: bundle `micro_3_0`, **$7.00/month** (verified 2026-11-22, `ap-northeast-1`). Creating it was blocked by the permission check until the user explicitly approves.
- Planned changes:
  - Key pair `dryrun-demo-key` → `~/.ssh/dryrun-demo.pem`.
  - Instance `dryrun-demo` (Ubuntu 24.04, `ap-northeast-1a`).
  - Static IP `dryrun-demo-ip`.
  - Lightsail firewall 22/80/443.
  - Route 53 zone `hayaix.tech` (Z0868301OHT2GP0EYYDO): CREATE an A record for `dryrun.hayaix.tech`, TTL 300.
  - Let's Encrypt via `deploy/bootstrap.sh`.
  - Leave the 3 existing instances and the other 36 records alone. The apex CAA already allows letsencrypt.org.
- Ready and committed (`8e95f31`, local): `deploy/nginx/*`, `deploy/systemd/*`, `deploy/bootstrap.sh`, `deploy/deploy.sh`. Tested in Docker nginx 1.24 (the version Ubuntu 24.04 ships). Browser smoke run with a clean console under the CSP.
- After approval:
  - Create the resources, then attach the static IP and open port 443.
  - Add the DNS record and wait until it resolves.
  - Copy `deploy/` to the instance and run `sudo bash bootstrap.sh`, then `deploy/deploy.sh`.
  - Verify in a real browser: map, editing, stress test, evidence, compare, restart survival, logs.
  - Write `docs/DEPLOYMENT.md`, put the URL into README, DEVPOST and the checklist, commit and push.

**Local, not pushed:** `8e95f31` (deploy assets and the production 404 fix). `main` was last pushed at `a4d9fc7`.

## 2026-11-22: review of the redesigned UI — CURRENT STATE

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
- **Not re-run:** the archived v3 benchmark and the Cloud9 insight were computed with the doubled rounds of those two series (2 of 857; neither involves Cloud9). The effect should be negligible, but it has not been measured. See the known issue in `VALIDATION_REPORT.md`.

**Not changed, on purpose:** the README screenshots and the demo video predate these fixes. The only visible difference in the synthetic workspace is the attack-start label, so they still represent the app.

**Resume here next session**

- Push the local commits (`main` is ahead of `origin/main`), then the owner actions in `docs/SUBMISSION_CHECKLIST.md`: make the repo public, deploy `web/dist`, upload the video, publish `docs/submission/AI_WORKFLOW.md`, submit on Devpost before Jan 13 2027 04:00 JST.
- Optional: re-run the benchmark and the Cloud9 insight on the v2 caches to close the known issue.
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
