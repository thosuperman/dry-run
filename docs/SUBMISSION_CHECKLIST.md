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
| 1 | Build or significantly update a working application using at least one JetBrains tool | Dry Run, started 2026-11-21 (after the Nov 17 opening) | ✅ app · 🟡 **JetBrains usage must be done and recorded by the owner** (`docs/INTELLIJ.md`, `docs/JETBRAINS.md`) |
| 2 | Public repo (GitHub, GitLab or Bitbucket) with all source, assets and run instructions | Local git repo, README | 🟡 create the remote, push, make public |
| 3 | Open-source LICENSE at the root, detected by GitHub | `LICENSE` (MIT) | ✅ file · 🟡 confirm detection after pushing |
| 4 | Working demo link (website) or judge-accessible build | `web/dist` (static, synthetic only); local GRID mode documented | 🟡 deploy, e.g. Cloudflare Pages or GitHub Pages; free for judges until judging ends |
| 5 | Text description: features, plus which JetBrains tools did what | `docs/submission/DEVPOST.md` | ✅ text · 🟡 fill in the JetBrains paragraph from real use |
| 6 | Methodology write-up | `DEVPOST.md` §Methodology, `docs/VALIDATION_REPORT.md` | ✅ |
| 7 | Demo video under 3 minutes, public on YouTube, project working on its target device, no unlicensed music or third-party trademarks | `docs/submission/VIDEO.md` (storyboard, script, captions, recording steps) | 🟡 record and upload |
| 8 | Choose one category | Category 1 (VALORANT / Game Changers) | 🟡 select on Devpost |
| 9 | English | All documents in English | ✅ |
| 10 | Cat 1: at least one useful, data-backed tactical insight for Cloud9 with supporting evidence | `docs/INSIGHT_C9.md` (self-scout; exploratory, with caveats); Self-scout tab | ✅ re-run on model v2: pooled v1 effect retracted; team-specific findings remain (exploratory) |
| 11 | Cat 1: insights derivable visually, not in a chatbot format | Map ribbon, timeline, evidence replay, comparison | ✅ |
| 12 | Riot / third-party IP: no unlicensed trademarks or assets | No game art (floor plans come from data); VALORANT named only descriptively; not-endorsed notice in README | ✅ |
| 13 | GRID data licence: no redistribution, no data in repo, AI-tool opt-outs | `docs/DATA_POLICY.md`, pre-commit hook, CI guard, build-time pack guard, e2e check of `dist/` | ✅ technical · 🟡 owner confirms AI-tool training opt-outs are on |
| 14 | Bonus (optional): direct URL to a case study or short video on JetBrains IDEs / Junie / Air usage | Draft outside git: `../submission/AI_WORKFLOW_CASE_STUDY_DRAFT.md` | 🟡 rewrite around real JetBrains sessions and publish (blog / LinkedIn / repo file) |
| 15 | Project new, or significantly updated after Nov 17, 2026 | First commit 2026-11-21 | ✅ |

## Quality gates (this repo)

| Gate | How to verify | Last result |
|---|---|---|
| Engine unit tests | `cd engine && .venv/bin/python -m pytest -q` | ✅ 7 passed |
| Web unit tests incl. TS↔Python parity | `cd web && npx vitest run` | ✅ 13 passed |
| End-to-end in Chromium (desktop + mobile, self-scout, comparison, filters, build guard) | `cd web && npx playwright test` | ✅ 10 passed |
| Typecheck | `cd web && npx tsc --noEmit` | ✅ |
| Production build contains no restricted data | Build plugin + e2e test | ✅ |
| Out-of-sample validation reproducible | `research/bench.py` + `analyze.py` | ✅ v2 (gunfire-only) re-run; v1 → v2 comparison in the report |
| CI | `.github/workflows/ci.yml` | 🟡 runs once the repo is on GitHub |

## Owner-only actions (in order)

1. Open the repo in IntelliJ IDEA and verify the run configurations (`docs/INTELLIJ.md` §2–3).
2. Do real JetBrains work (debugger, inspections, test runners, optionally Junie or Air), take screenshots, and fill in `docs/JETBRAINS.md`.
3. Confirm no-training / no-retention settings in any AI tool that touched the data.
4. Ask organizers (Discord) whether real-data frames may appear in the public video, and whether hosting aggregate outputs is allowed.
5. Create the GitHub repo, push, make it public, and check the licence detection and the CI run.
6. Deploy `web/dist` and put the URL in the README and DEVPOST.md.
7. Record the video (`VIDEO.md`), upload to YouTube as public, and add the link.
8. Publish the AI-workflow story and add its URL.
9. Submit on Devpost before **Jan 13 2027, 04:00 JST**.
