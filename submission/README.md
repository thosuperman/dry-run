# Dry Run: Devpost submission package

Everything needed to fill in the Cloud9 × JetBrains "Sky's The Limit" 2026 submission form, Category 1 (VALORANT / Game Changers). The form field and the file it comes from:

| Devpost field | Source |
|---|---|
| Project name, tagline, story sections (inspiration, what it does, how we built it, challenges, accomplishments, what we learned, what's next) | [`devpost-description.md`](devpost-description.md) |
| "Built with" | `devpost-description.md`, "Built with" |
| Working project link | https://dryrun.hayaix.tech (synthetic data, no sign-in); real data for judges at https://dryrun.hayaix.tech/judges/ (credentials in the testing instructions) |
| Code repository | https://github.com/thosuperman/dry-run (**make it public first**) |
| Demo video (YouTube, under 3 minutes) | **Upload the real-data cut** (2:54, Cloud9 GC vs SwimTrek Blue), kept **outside the repo** at `../submission-real/demo-video.mp4` with its `.srt` and `video-thumbnail.png`; rebuild with `bash tools/video/make-real.sh`. The repo keeps the synthetic cut ([`demo-video.mp4`](demo-video.mp4), 2:38). Script: [`demo-video-script.md`](demo-video-script.md) |
| Methodology write-up | [`methodology.md`](methodology.md) |
| Tooling explanation (JetBrains) | `devpost-description.md`, "JetBrains tooling"; evidence in [`jetbrains/`](jetbrains/) |
| Image gallery | Real-data screenshots and cover: `../submission-real/` (outside the repo, upload to Devpost only). Synthetic screenshots: [`screenshots/`](screenshots/) (1920×1080) and [`cover.png`](cover.png) |
| Bonus: Best AI-Powered Workflow Story (direct URL) | https://github.com/thosuperman/dry-run/blob/main/submission/ai-workflow-case-study.md |
| Category | Category 1: VALORANT Tactical Scouting, Utility Placement & Operator Profiler (own pro-tier scouting innovation) |

Also in this folder:
- [`technical-highlights.md`](technical-highlights.md): engineering detail for the Technological Implementation criterion.
- [`submission-checklist.md`](submission-checklist.md): every official requirement, its status, and the owner-only steps left.

## Screenshots

Real-data screenshots (`real-01` to `real-05`: SwimTrek Blue's Operator profile and utility spots, a Cloud9 GC round stress-tested against them, an evidence replay) are kept in `../submission-real/screenshots/`, outside the repo, for the Devpost gallery only.

| File | Shows |
|---|---|
| `01-tactical-workspace.png` | First screen: prepared two-player execute, live read, guided demo offered |
| `02-route-planning.png` | A new plan drawn for two players, with waypoint timings and a hold |
| `03-stress-test-result.png` | Stress-test result: headline, Wilson interval, missing-position range, first-contact curve |
| `04-encounter-risk.png` | Encounter-risk view: observed-defender density at the warning second, risk ribbon, timeline |
| `05-evidence-explorer.png` | A supporting round replayed with its defender and round timeline |
| `06-plan-comparison.png` | Plan A vs B on the same rounds: verdict, paired table, McNemar note, disagreeing rounds |
| `07-patch-and-uncertainty.png` | Evidence narrowed to rounds after the recorded patch: wider interval, withheld seconds, grey segments |
| `08-self-scout.png` | Self-scout: our own recorded rounds replayed against their history |
| `09-mobile.png` | 390 px mobile layout |

These come from the public build with synthetic data (`SHOTS=1 npx playwright test e2e/screenshots.spec.ts`). The real-data set is captured from the judges' mode with `REAL_SHOTS=1 npx playwright test e2e/screenshots-real.spec.ts` and written outside the repo.
