# Submission checklist: Cloud9 x JetBrains Sky's The Limit 2026

**Deadline: Jan 12, 2027, 11:00 PST (Jan 13, 04:00 JST).**

Requirements are from cloud9.devpost.com, `/details/submission-specifics` and `/rules`, checked 2026-11-20/21.

**Status key**
- ✅ done and verified in this repo
- 🟡 prepared, needs the owner
- ❌ not done

## Official requirements

| # | Requirement | Deliverable | Status |
|---|---|---|---|
| 1 | Build or significantly update a working application using at least one JetBrains tool | Dry Run, started 2026-11-21 (after the Nov 17 opening) | ✅ app · ✅ IntelliJ IDEA used: runners, debugger, inspections; logged in `docs/JETBRAINS.md` · 🟡 owner adds IDE screenshots |
| 2 | Public repo (GitHub, GitLab or Bitbucket) with all source, assets and run instructions | github.com/thosuperman/dry-run (private, pushed 2026-11-21), README | ✅ pushed · 🟡 **switch to public before submitting** |
| 3 | Open-source LICENSE at the root, detected by GitHub | `LICENSE` (MIT) | ✅ file · ✅ GitHub detects MIT |
| 4 | Working demo link (website) or judge-accessible build | https://dryrun.hayaix.tech (AWS Lightsail, static synthetic build, HTTPS); `docs/DEPLOYMENT.md` | ✅ live since 2026-11-22; full journey, reboot and crash recovery verified; USD 7/month until deleted after judging |
| 5 | Text description: features, plus which JetBrains tools did what | `docs/submission/DEVPOST.md` | ✅ text, including the JetBrains paragraph · 🟡 add Junie / Air only if used |
| 6 | Methodology write-up | `DEVPOST.md` §Methodology, `docs/VALIDATION_REPORT.md` | ✅ |
| 7 | Demo video under 3 minutes, public on YouTube, project working on its target device, no unlicensed music or third-party trademarks | `docs/submission/VIDEO.md` (storyboard, script, captions, recording steps) | ✅ recorded 96-second narrated MP4 and SRT · 🟡 upload to YouTube |
| 8 | Choose one category | Category 1 (VALORANT / Game Changers) | 🟡 select on Devpost |
| 9 | English | All documents in English | ✅ |
| 10 | Cat 1: at least one useful, data-backed tactical insight for Cloud9 with supporting evidence | `docs/INSIGHT_C9.md` (self-scout; exploratory, with caveats); Self-scout tab | ✅ re-run on model v3: pooled v1 effect retracted; team-specific findings remain (exploratory) |
| 11 | Cat 1: insights derivable visually, not in a chatbot format | Map ribbon, timeline, evidence replay, comparison | ✅ |
| 12 | Riot / third-party IP: no unlicensed trademarks or assets | No game art (floor plans come from data); VALORANT named only descriptively; not-endorsed notice in README | ✅ |
| 13 | GRID data licence: no redistribution, no data in repo, AI-tool opt-outs | `docs/DATA_POLICY.md`, pre-commit hook, CI guard, build-time pack guard, e2e check of `dist/` | ✅ technical · 🟡 owner confirms AI-tool training opt-outs are on |
| 14 | Bonus (optional): direct URL to a case study or short video on JetBrains IDEs / Junie / Air usage | `docs/submission/AI_WORKFLOW.md` | ✅ case study written from documented IntelliJ sessions · 🟡 public URL |
| 15 | Project new, or significantly updated after Nov 17, 2026 | First commit 2026-11-21 | ✅ |

## Quality gates (this repo)

| Gate | How to verify | Last result |
|---|---|---|
| Engine unit tests | `cd engine && .venv/bin/python -m pytest -q` | ✅ 12 passed on the command line (2026-11-22); 11 in the IDEA pytest runner before the restarted-feed test was added |
| Web unit tests incl. TS↔Python parity | `cd web && npx vitest run` | ✅ 4 files, 16 passed (2026-11-22, command line and IDEA Vitest runner) |
| End-to-end in Chromium (desktop + mobile, self-scout, comparison, filters, build guard) | `cd web && npx playwright test` | ✅ 22 passed, 3 on-demand capture jobs skipped (2026-11-22). Every test now fails on any uncaught page error. Includes the disk-only judge build, resize during load, pack switching and off-map position clusters |
| Typecheck | `cd web && npx tsc --noEmit` | ✅ |
| Production build contains no restricted data | Build plugin + e2e test | ✅ |
| Out-of-sample validation reproducible | `research/bench.py` + `analyze.py` | ✅ v3 re-run; v1 → v2 → v3 comparison in the report |
| CI | `.github/workflows/ci.yml` | ✅ green on GitHub (data-guard, engine, web) · note: actions still target Node 20 (deprecation warning) |

## Owner-only actions (in order)

1. ✅ Repo opened in IntelliJ IDEA; run configurations verified.
2. Take the IDE screenshots listed in `docs/JETBRAINS.md`. Optionally run one Junie or Air task and log it.
3. Confirm no-training / no-retention settings in any AI tool that touched the data.
4. The recorded footage uses only synthetic rounds. Obtain organizer guidance if replacing it with licensed real-match frames.
5. ✅ Repo created (private) and pushed; licence detected; CI green. Push the local release commits and make it **public** before submitting.
6. ✅ Deployed to https://dryrun.hayaix.tech (2026-11-22). Delete the Lightsail resources after judging (`docs/DEPLOYMENT.md`, "Stop paying for it").
7. Upload the recorded `docs/submission/dry-run-demo.mp4` to YouTube as public, attach `demo.srt`, and add the link.
8. Publish the AI-workflow story and add its URL.
9. Submit on Devpost before **Jan 13 2027, 04:00 JST**.
