# AI-powered workflow story: building Dry Run with IntelliJ IDEA and AI coding agents

*Bonus entry for the Cloud9 × JetBrains "Sky's The Limit" hackathon 2026. Dry Run is a solo project. Every claim below points to a commit, a document in this repository or a recorded IDE run. The rules ask for an account of using JetBrains IDEs, Junie or Air. This entry covers IntelliJ IDEA, because Junie and JetBrains Air were not used.*

## The challenge

Dry Run had to be two things at once, inside a hackathon:

1. **A statistically credible analysis engine.** It ingests 857 professional match feeds with gaps in them, learns sightlines without map geometry, and must survive a leak-free chronological benchmark.
2. **A professional interactive web app for coaches.** It needs drawing, live re-evaluation, evidence replay and plan comparison, without a chatbot.

Moving fast with AI agents on statistics is dangerous: a confident wrong number looks exactly like a right one. The workflow was built around that risk. **The AI agents did the volume of the work. IntelliJ IDEA and the tests did the checking. The human owner made the decisions.**

## The setup: an AI agent working through the IDE

- **IDE:** IntelliJ IDEA Ultimate 2026.3 with the project opened as a module. The Python interpreter was configured by hand in *Project Structure*.
- **IntelliJ IDEA's built-in MCP server** (*Settings → Tools → MCP Server*) was enabled. An AI coding agent connected to it, so its actions ran inside the IDE:
  - `execute_run_configuration` launched the shared run configurations in IDEA's own runners;
  - `xdebug_*` drove the Python debugger;
  - `get_file_problems` ran IDEA's inspections;
  - `rename_refactoring` used IDEA's refactoring engine;
  - `git_status` read the VCS state.
- **Shared run configurations** in `.run/` (15 of them) make every workflow one click for a human and one call for the agent: dev server, browser debugging, builds, all three test suites, the data pipeline and the research scripts.
- **Two AI coding agents** were used at different stages:
  - **Agent A** built the engine and the first app, ran the research, and later reviewed agent B's work.
  - **Agent B** delivered the professional UI redesign.
  - The owner reviewed and approved each stage. External actions (pushing, deployment, paid cloud resources) happened only on the owner's explicit go-ahead.

## Workflow by stage

| Stage | What the AI agents did | What checked it |
|---|---|---|
| Architecture | Split the work into a Python engine (feed parsing, sightline graph, packs) and a TypeScript browser app sharing one exposure model | A parity test that runs the TypeScript model against a Python fixture second by second |
| Data processing | Streamed the zstd GRID feeds into per-round tracks; added validation, content-addressed caches and pack provenance | pytest in IDEA's runner; validation run over all 857 real feeds |
| Model experimentation | Built the chronological benchmark, baselines, bootstrap and calibration; iterated the sightline rule v1 → v2 → v3 | Pre-registered comparisons; every version's numbers published side by side (`docs/VALIDATION_REPORT.md`) |
| Frontend redesign | Agent B: the esports workspace, guided demo, map camera, exposure range and brief export (9 commits) | Agent A's review: code read, every suite run, the app used in a browser in both data modes, plus IDE inspections |
| Debugging | Python debugger sessions inside IDEA through MCP | Frame values inspected at the exact decision points (below) |
| Test generation | Regression tests written with each fix, each confirmed to **fail on the old code** before being accepted | 24 Playwright, 21 Vitest and 15 pytest tests today, also run in IDEA's runners |
| Deployment preparation | nginx, systemd, health check and release scripts; tested in a local nginx 1.24 container first | A real-browser run under the production content security policy; reboot and crash-recovery tests on the live server |

## What the IDE caught that the terminal did not

1. **A test-discovery bug.** The terminal summary read "Tests 13 passed", and the agent reported a pass. The first test run in IDEA's Vitest runner showed **two failing test files**: Vitest was collecting the Playwright specs. The line "Test Files 2 failed" had been overlooked in the terminal. Fixed in commit `cb044ef`. CI would otherwise have failed.
2. **A missing package initializer.** The inspection *Relative import outside of a package* exposed that `dryrun` was an implicit namespace package. Inspections over 10 files raised 48 findings; 45 were fixed and 3 were judged deliberate (commit `c92851c`).
3. **Machine-specific run configurations.** IDEA's run configurations pointed at one machine's virtualenv. They now use the module SDK, so a fresh clone works (commit `a5f494b`).
4. **False warnings from a naming choice.** IDEA's duplicated-jQuery-selector inspection read the app's one-character `$()` helper as jQuery. The agent used IDEA's **rename refactoring** (through MCP) to rename it to `byId` across 79 lines. Warnings in `main.ts` went from 12 to 4, with no behaviour change; all 22 end-to-end tests passed (commit `ba4edef`).

## Debugging inside IDEA

- **The core safety rule.** A breakpoint was set in `exposure()` (`engine/dryrun/model.py`), and the pytest configuration was started under IDEA's debugger. Paused in `test_unobserved_defender_is_unknown_never_safe`, the frame showed no positive encounter and an incomplete observation mask, so the round was *unknown*, never *safe*. This is the rule the app shows coaches.
- **A real data defect.** Stricter feed validation rejected 2 of 857 real feeds. Investigation showed each file holds an aborted session two days before the scheduled match, with sequence numbers restarting at 1. The fix keeps the final transmission. A breakpoint on the restart branch in `engine/dryrun/feed.py` paused at line 3 of the test feed: `sequence = 1`, `previous = 2`, and `transmission` still holding the aborted session's envelopes. That confirmed the branch fires exactly at the restart (commit `a4d9fc7`).

## Human oversight: mistakes found and corrected

| What went wrong | How it was caught | What changed |
|---|---|---|
| An early "4–6 s accuracy" figure used both teams' real positions from the same round: detection, not forecasting | A review of the evaluation design before the product was built | A leak-free chronological benchmark. The honest number is much smaller (+1.3% log-loss) and is the one reported |
| Ability damage (molotovs, darts) and spawn wallbangs were counted as line of sight | Self-scout flagged real Cloud9 executes at 0:00, which made no tactical sense | Sightlines from gunfire only, with the first 2 s ignored. A headline Cloud9 effect disappeared and was **publicly retracted** (`docs/INSIGHT_C9.md`) |
| A wrong hypothesis: "own-series leakage" caused the 0:00 flags | Excluding own series did not remove them | The real cause (spawn wallbangs) was found and fixed; the exclusion was kept because it is still correct |
| A pass was reported while two test files failed | IDEA's test runner | The agent now reads the "Test Files" line, not only "Tests" |
| Agent B's redesign had 5 regressions, including a crash on first load and the map drawing tiny on real data | Agent A's review in a browser with real local data (off-map position clusters shrank the map) | Fixed with regression tests, each confirmed to fail on the redesign's code first (commit `4734af9`) |
| The redesign's strict feed validation silently dropped 2 real series | Running the validation over all 857 real feeds | The final-transmission fix; the full benchmark re-run; the comparison published (`docs/VALIDATION_REPORT.md`, "Correction") |
| A miscount in our own documentation (41 findings instead of 48) | Re-checking against the IDE output | Corrected |
| A proposed IDE setting (`--run` for the Vitest configuration) whose effect could not be confirmed | Re-running in IDEA showed no change | Reverted instead of committing an unverified setting |
| A product audit showed the stress test fired for nearly every plan and answered neither of the brief's example questions | Testing the live site the way a coach would | The owner approved a pivot to "scout, then stress-test": Operator and utility tendencies with counts, then the plan checked against them |
| The hypothesis that our pipeline lost positions, and that GRID's full states would fill the gaps | Measuring real records: every partial state carries all ten positions, and full states are rare | The ~half of unobserved defender-seconds is a property of the data; it stays disclosed rather than "fixed" |
| Operator holding windows collapsed for holders who died mid-round, and buys at the buy phase were first seen only at plants | The real-data scout view reported holder positions "observed in 0 rounds" | Holders are recorded from the buy-end full state; holding runs until death or round end. The regression test fails on the old extractor |
| The judges' area silently fell back to synthetic data (nginx returned 403 on the packs) | A browser check with credentials | Fixed file ownership; the deploy script now verifies 200 with credentials as well as 401 without |

## Technical results the workflow produced

- **Validated model:** +1.3% log-loss skill (95% CI 1.1–1.5%) over the opponent's own first-contact timing, on 409 held-out series in date order. The model beats that baseline on 13 of 14 map-folds, and the riskiest 10% of seconds see first contact 1.86× as often as average.
- **A Cloud9 insight with its limits stated:** Cloud9 GC won 39% of rounds whose route crossed watched ground, against 64% otherwise (75 rounds, p = 0.038, exploratory).
- **A live, hardened demo** at https://dryrun.hayaix.tech. A fresh clone passes all 60 tests.

## Lessons learned

- **Let the IDE be the referee.** IDEA's runners and inspections caught a failure that a terminal summary hid. Running the agent through the IDE's MCP server made the IDE's checks part of the agent's own loop, not an afterthought.
- **A failing test on the old code is the price of admission.** Every regression test from the review was run against the pre-fix code and had to fail.
- **Agents are fast at code and confidently wrong about statistics.** The most valuable human decisions were methodological: what counts as a forecast, what to pre-register, and when to retract.
- **One agent reviewing another works, with real data.** The redesign passed its own tests. Its worst bugs only appeared with licensed real data in local mode, which is exactly where a reviewer has to look.
- **What needed judgement:** deciding that a smaller honest number beats a larger flattering one, choosing not to force-upgrade dev tooling days before the deadline, and keeping paid infrastructure behind an explicit approval.

## Evidence index

- IDE usage log with dates, runs and results: [`submission/jetbrains/workflow-evidence.md`](jetbrains/workflow-evidence.md)
- How to set up and run the project in IDEA: [`submission/jetbrains/idea-setup.md`](jetbrains/idea-setup.md)
- Shared run configurations: [`.run/`](../.run); IDEA module files: [`.idea/`](../.idea)
- Commits referenced above: `cb044ef`, `c92851c`, `a5f494b`, `cc85c92`, `4734af9`, `a4d9fc7`, `ba4edef`
- IDE screenshots: `submission/jetbrains/screenshots/`, captured by the owner from the real IDE (steps in [`submission/jetbrains/README.md`](jetbrains/README.md))

*Not used: JetBrains Junie and JetBrains Air. No time savings are claimed, because none were measured.*
