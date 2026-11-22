# Dry Run: Devpost submission package

Everything needed to fill in the Cloud9 × JetBrains "Sky's The Limit" 2026 submission form, Category 1 (VALORANT / Game Changers). The form field and the file it comes from:

| Devpost field | Source |
|---|---|
| Project name, tagline, story sections (inspiration, what it does, how we built it, challenges, accomplishments, what we learned, what's next) | [`devpost-description.md`](devpost-description.md) |
| "Built with" | `devpost-description.md`, "Built with" |
| Working project link | https://dryrun.hayaix.tech (synthetic data, no sign-in); real data for judges at https://dryrun.hayaix.tech/judges/ (credentials in the testing instructions) |
| Code repository | https://github.com/thosuperman/dry-run (**make it public first**) |
| Demo video (YouTube, under 3 minutes) | [`demo-video.mp4`](demo-video.mp4) (2:54, real Cloud9 GC vs SwimTrek Blue data), captions [`demo-video.srt`](demo-video.srt), thumbnail [`video-thumbnail.png`](video-thumbnail.png); script and notes in [`demo-video-script.md`](demo-video-script.md) |
| Methodology write-up | [`methodology.md`](methodology.md) |
| Tooling explanation (JetBrains) | `devpost-description.md`, "JetBrains tooling"; evidence in [`jetbrains/`](jetbrains/) |
| Image gallery | [`screenshots/`](screenshots/) (1920×1080) and [`cover.png`](cover.png) |
| Bonus: Best AI-Powered Workflow Story (direct URL) | https://github.com/thosuperman/dry-run/blob/main/submission/ai-workflow-case-study.md |
| Category | Category 1: VALORANT Tactical Scouting, Utility Placement & Operator Profiler (own pro-tier scouting innovation) |

Also in this folder:
- [`technical-highlights.md`](technical-highlights.md): engineering detail for the Technological Implementation criterion.
- [`submission-checklist.md`](submission-checklist.md): every official requirement, its status, and the owner-only steps left.

## Screenshots

| File | Shows |
|---|---|
| `real-01-scout-operator.png` | **Real GRID data (judges' mode).** SwimTrek Blue on Lotus: Operator in 16 of 44 rounds, CHAROD on Chamber 11 of 44, holder positions in 0–20 s |
| `real-02-scout-utility.png` | **Real.** Their utility spots with "N of M rounds", the usual player and timing |
| `real-03-self-scout.png` | **Real.** A Cloud9 GC attack round on Lotus replayed against SwimTrek Blue's history |
| `real-04-stress-test-vs-tendencies.png` | **Real.** That Cloud9 GC execute as a plan: crosses an Operator holder's line in 5 of 16 rounds; possibly seen by 0:06 (9 of 16, CI 33–77%) |
| `real-05-evidence-replay.png` | **Real.** One SwimTrek Blue defensive round replayed behind the number |
| `01-tactical-workspace.png` | First screen: prepared two-player execute, live read, guided demo offered |
| `02-route-planning.png` | A new plan drawn for two players, with waypoint timings and a hold |
| `03-stress-test-result.png` | Stress-test result: headline, Wilson interval, missing-position range, first-contact curve |
| `04-encounter-risk.png` | Encounter-risk view: observed-defender density at the warning second, risk ribbon, timeline |
| `05-evidence-explorer.png` | A supporting round replayed with its defender and round timeline |
| `06-plan-comparison.png` | Plan A vs B on the same rounds: verdict, paired table, McNemar note, disagreeing rounds |
| `07-patch-and-uncertainty.png` | Evidence narrowed to rounds after the recorded patch: wider interval, withheld seconds, grey segments |
| `08-self-scout.png` | Self-scout: our own recorded rounds replayed against their history |
| `09-mobile.png` | 390 px mobile layout |

The `real-*` captures come from the deployed judges' mode (`REAL_SHOTS=1 npx playwright test e2e/screenshots-real.spec.ts`; GRID licence §4(b) allows showing these outputs in the submission). The others come from the public build with synthetic data (`SHOTS=1 npx playwright test e2e/screenshots.spec.ts`).
