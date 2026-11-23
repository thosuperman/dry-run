# Submission checklist: Cloud9 × JetBrains "Sky's The Limit" 2026

**Deadline: January 12, 2027, 11:00 PT (January 13, 04:00 JST).** Judging runs January 27 to February 3, 2027. Requirements were re-read from cloud9.devpost.com (official rules and submission specifics) on 2026-11-22.

Status: ✅ done and verified · 🟡 needs the owner · ❌ not done

## Official requirements

| # | Requirement | Deliverable | Status |
|---|---|---|---|
| 1 | Built with at least one JetBrains tool (IDE, Air or Junie) | IntelliJ IDEA Ultimate 2026.3; runs dated in `submission/jetbrains/workflow-evidence.md` | ✅ · 🟡 IDE screenshots (optional but strengthening) |
| 2 | Project new or significantly updated after Nov 17, 2026 | First commit 2026-11-21 | ✅ |
| 3 | Working demo link (website) | https://dryrun.hayaix.tech (synthetic, no sign-in) and https://dryrun.hayaix.tech/judges/ (real GRID data, credentials in the testing instructions) | ✅ verified in Chromium 2026-11-22: full journey, mobile, reboot and crash recovery |
| 4 | Public repository with all source, assets and run instructions | github.com/thosuperman/dry-run, README "Run it" and "Built with JetBrains IntelliJ IDEA" | ✅ content and a fresh-clone test · 🟡 **switch from private to public** |
| 5 | Open-source licence detected by GitHub | `LICENSE` (MIT), detected | ✅ |
| 6 | Text description of features, demonstrating JetBrains use | `submission/devpost-description.md` | ✅ |
| 7 | Demo video under 3 minutes, public on YouTube, showing the project working, no unlicensed trademarks or music | `../submission-real/demo-video.mp4` (outside the repo, for YouTube only): 2:54, 1920×1080, the real app on real Cloud9 GC vs SwimTrek Blue data, narration and captions, no music, no game art or logos | ✅ file verified (duration, A/V sync within 0.01 s, captions) · 🟡 upload as Public and paste the link |
| 8 | Methodology write-up | `submission/methodology.md` | ✅ |
| 9 | Tooling explanation: which JetBrains tools and what each did | `devpost-description.md`, "JetBrains tooling"; `submission/jetbrains/` | ✅ |
| 10 | Category 1: at least one data-backed tactical insight for Cloud9 with supporting evidence (sample size) | SwimTrek Blue (Cloud9 GC's playoff opponent) held an Operator in 16 of 44 Lotus rounds, CHAROD 11 of 44; Cloud9 GC 39% vs 64% (75 rounds, `docs/INSIGHT_C9.md`); Scout and Self-scout tabs | ✅ exploratory, caveats stated |
| 11 | Category 1: insights derivable visually, not in a chatbot format | Map ribbon, timeline, evidence replay, comparison, self-scout | ✅ |
| 12 | Riot policy and third-party IP | No game art (floor plans come from data); Riot disclaimer in the app; VALORANT named descriptively only | ✅ |
| 13 | GRID data used with permission, not redistributed | `docs/DATA_POLICY.md`; pre-commit hook, CI guard, build plugin, e2e check, deploy-script check; the public demo is synthetic only | ✅ technical · 🟡 owner confirms AI-tool no-training settings |
| 14 | Free access for judges until judging ends | The Lightsail demo runs until deleted (USD 7/month). Certificate auto-renews; the current one expires 2027-02-19 | ✅ |
| 15 | Bonus (optional): direct URL to an AI-powered workflow story about JetBrains IDEs, Junie or Air | `submission/ai-workflow-case-study.md` (a repository write-up is explicitly accepted) | ✅ · URL valid once the repository is public |

## Quality gates (2026-11-22)

| Gate | Result |
|---|---|
| Engine tests (pytest) | ✅ 15 passed (2026-11-22) |
| Web unit tests including TS↔Python parity (Vitest) | ✅ 21 passed, including scouting (2026-11-22) |
| End-to-end in Chromium (Playwright) | ✅ 24 passed, plus 2 live checks of the deployed site and the judges' access control (2026-11-22). Every test fails on any uncaught page error |
| Typecheck (`tsc --noEmit`) | ✅ |
| Lint and inspections (IntelliJ IDEA) | ✅ no errors; `main.ts` has 4 warnings, none of them defects (`workflow-evidence.md`) |
| Production build has synthetic data only | ✅ build plugin, e2e check, deploy-script check |
| Dependency audit | ✅ production dependencies: 0 npm vulnerabilities; Python: none found (pip-audit). 🟡 Dev-only tooling (Vitest 2, esbuild through Vite 5, Playwright 1.49, tinypool) has advisories. It never ships; upgrading needs major Vite and Vitest versions, deferred until after the deadline |
| Fresh clone from GitHub | ✅ install, typecheck, all 60 tests (15 + 21 + 24), engine CLI (re-run 2026-11-23) |
| Live site | ✅ valid TLS, HTTP→HTTPS, security headers, page loads in about 0.7 s, no console errors |
| Model validation reproducible | ✅ re-run with GRID's invalid series excluded: +1.3% (CI 1.1–1.5%), 13 of 14 map-folds, 409 series (`docs/VALIDATION_REPORT.md`) |
| CI (GitHub Actions) | ✅ data-guard, engine and web jobs on every push |

## Owner-only actions, in order

1. 🟡 **IDE screenshots** (about 10 minutes, optional but they strengthen the JetBrains criteria): follow `submission/jetbrains/README.md`, then optionally rerun `bash tools/video/make.sh` to put two of them into the video.
2. 🟡 **Confirm AI-tool no-training/no-retention settings** for every AI tool that saw licensed data (GRID licence).
3. 🟡 **Make the GitHub repository public** (*Settings → General → Danger Zone → Change visibility*). The bonus URL and the repository link need it.
4. 🟡 **Put the judges' credentials** (`~/.config/dryrun/judges-credentials.txt`) in the Devpost testing instructions.
5. 🟡 **Upload the video** to YouTube as Public, with `demo-video.srt` as captions and `video-thumbnail.png` as the thumbnail. Put the link into `devpost-description.md` and the README.
6. 🟡 **Fill in Devpost** from `submission/README.md` (field → file), choose Category 1, add the bonus URL, upload `cover.png` and the screenshots.
7. 🟡 **Submit** before January 13, 2027, 04:00 JST.
8. After judging (February 2027): delete the Lightsail resources (`docs/DEPLOYMENT.md`, "Stop paying for it") and the local GRID data (`docs/DATA_POLICY.md`).

Optional: run one real Junie or Air task and log it in `submission/jetbrains/workflow-evidence.md`. Only claim it if it happened.
