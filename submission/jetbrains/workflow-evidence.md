# JetBrains tools in Dry Run

This log lists only what actually happened. The IDE is **IntelliJ IDEA Ultimate 2026.3**.

On 2026-11-21 the project was opened in IDEA, and its built-in **MCP server** was enabled (*Settings → Tools → MCP Server*). The IDE actions below were run through that server, so they executed inside the IDE: its test runners, its debugger, its inspections. The Python interpreter was set up by hand in *Project Structure*.

**Not used so far:** Junie (not installed) and JetBrains Air (its plugin is bundled, but no Air session was run).

## Tools and what each one did

| Tool / feature | What it did in this project | Evidence |
|---|---|---|
| IDEA project model | Module with source roots `engine`, `engine/tests` (test) and `web/src`. Python facet on the project interpreter. | `.idea/dry-run.iml`, `modules.xml`, `vcs.xml` |
| Shared run configurations | All 14 configurations in `.run/` loaded. Python configurations were changed to use the module SDK instead of a hard-coded venv path, so they work on any machine. | `.run/*.run.xml`, commit `a5f494b` |
| Vitest runner (IDEA) | Ran **Web: unit tests (Vitest)** in the IDE. The first run reported two failing test files: Vitest was collecting the Playwright specs. The command-line summary had shown the same two failures, but they had been overlooked. Fixed, and the rerun showed 13 of 13 passing, 0 failed. | commit `cb044ef` |
| pytest runner (IDEA) | Ran **Engine: tests (pytest)** in the IDE: 7 of 7 passed. 8 of 8 after a regression test was added. | IDE run log |
| Python debugger (IDEA) | Breakpoint at `engine/dryrun/model.py:103` in `exposure()`, debug session started from the pytest configuration. Paused in `test_unobserved_defender_is_unknown_never_safe`; evaluated `s`, `DO`, `hit.any()`, `(~DO).any()` in the frame. This confirmed the core safety rule: with all five defenders unobserved and no hit, the round is *unknown*, never *safe*. The breakpoint was removed afterwards. | debug session 66 |
| Code inspections (IDEA) | Ran the IDE's inspections on 10 engine and web source files: 48 findings in `feed.py` (25), `main.ts` (16) and `cli.py` (7); the other 7 files were clean. Fixed 45. The remaining 3 in `main.ts` are deliberate: a locally caught `throw` that funnels every load failure into one error overlay, and a CSS class name the selector inspection misreads. `feed.py` was refactored for typing, and its output was verified **identical** on two cached real series. | commit `c92851c` |
| Git integration | The IDE's VCS mapping is set to the repository root. | `.idea/vcs.xml` |

## What the IDE found that the command line had missed

1. **Vitest collected the end-to-end specs.** CI would have failed. Found on the first in-IDE test run.
2. **`dryrun` was an implicit namespace package.** The inspection *Relative import outside of a package* pointed to the missing `__init__.py`.

## Still to do (owner)

- [ ] Screenshots: the run-configuration list, a green test tree, a paused debugger frame and the inspection results. Store them in `submission/jetbrains/screenshots/` (see `submission/jetbrains/README.md` for the exact list).
- [ ] Optional: install Junie and give it one scoped task with an objective check (suggestions below). Log the result here.
- [ ] Optional: run one JetBrains Air session for the bonus story. Log it here.

## Agent task log (Junie / Air)

| Date | Tool | Task | Result (diff / commit) | Human verification | Kept? |
|---|---|---|---|---|---|
| | | | | | |

### Suggested tasks that suit this codebase

Each task has an objective check.

1. **Junie: make the TS model faster without changing results.**
   - Example: precompute defender cells per history round in `web/src/model.ts`.
   - Check: `npx vitest run` (the parity test must still pass) and a timed `evaluate()` before and after.
2. **Junie: add a Playwright test**, for example renaming a plan and reloading the page to check it persisted.
3. **Air: run two agents in parallel.**
   - Agent A: an accessibility pass on `index.html` / `style.css`.
   - Agent B: `pip-audit` / `npm audit` findings recorded in `docs/PROGRESS.md`.

## Rules given to the agents

See `.junie/guidelines.md`:
- no GRID data
- keep the TS↔Python parity test passing
- never treat missing defenders as safe
- no win-prediction claims

## Final release verification in IDEA

The release pass added a fifteenth shared configuration, **Web: build offline judge demo**. Through the running IDE's MCP server, `get_file_problems` reported zero errors for `web/src/main.ts` and `engine/dryrun/cli.py` with errors-only inspections. `execute_run_configuration` launched the new configuration inside IDEA and returned exit code 0. It typechecked the app, ran Vite, then packaged the two synthetic opponents in a standalone HTML file. An independent Chromium check opened the portable build offline and switched opponents.

## Review pass of the redesigned UI (2026-11-22)

After the UI redesign, the fixes from the review (commit `4734af9` and follow-ups) were re-checked in the running IDE through its MCP server:

- `execute_run_configuration` **Web: unit tests (Vitest)**: 16 tests finished, 0 failed (includes the new `area.test.ts`).
- `execute_run_configuration` **Engine: tests (pytest)**: 11 finished, 0 failed, exit code 0.
- `execute_run_configuration` **Web: build offline judge demo**: exit code 0; produced `web/dist/dry-run.html`.
- `get_file_problems` (all severities): no errors in `main.ts`, `area.ts`, `camera.ts`, `feed.py`, `cli.py`, `storage.py` or `portable.py`. `main.ts` had 13 warnings. One, a redundant condition in the self-scout list, was fixed. The other 12 are not defects: 8 come from the duplicated-jQuery-selector inspection reading the app's own `$()` helper, 3 from the CSS inspection not recognising inline `width`/`left` styles in template strings, and 1 is the deliberate local `throw` noted above.

## Final IDE session before submission (2026-11-22)

All of these ran inside IntelliJ IDEA 2026.3 through its MCP server, on the code as committed that day.

| Action | IDE tool | Result |
|---|---|---|
| **Web: production build (synthetic only)** | `execute_run_configuration` | exit 0; `tsc` and Vite build clean |
| **Web: end-to-end tests (Playwright)** | `execute_run_configuration` | exit 0; 22 passed, 3 on-demand capture jobs skipped. A first attempt collided on port 4174 with a web server left over from a failed "All tests" launch; re-run alone, it passed |
| **Engine: tests (pytest)** | `execute_run_configuration` | exit 0; 12 passed, including the new restarted-feed test |
| **Web: unit tests (Vitest)** | `execute_run_configuration` | 16 finished, 0 failed in the IDE test tree. The IDE runner keeps its process alive after the run, so the call itself timed out |
| **Engine: build synthetic demo packs** | `execute_run_configuration` | exit 0; the regenerated packs are byte-identical to the committed ones, so the demo data is deterministic |
| **Web: dev server (synthetic + local packs)** | `execute_run_configuration` | served the app on port 5174 with local packs, as intended for development only |
| **All tests** (compound) | `execute_run_configuration` | could not be launched through MCP ("process has failed to start"); its three member configurations each pass on their own |
| Debug `test_restarted_feed_keeps_only_the_last_transmission` with a breakpoint on the restart branch of `engine/dryrun/feed.py` | `xdebug_set_breakpoints`, `xdebug_start_debugger_session`, `xdebug_control_session` | paused at line 3 of the test feed with `sequence = 1`, `previous = 2` and `transmission` holding the aborted session; test passed; breakpoint removed |
| Inspections on `feed.py` and `main.ts` | `get_file_problems` | `feed.py` clean; `main.ts` 12 warnings, 8 of them from the duplicated-jQuery-selector inspection misreading the `$()` helper |
| Rename `$` → `byId` in `main.ts` | `rename_refactoring` | 79 lines updated by the IDE; `main.ts` down to 4 warnings, none of them defects; typecheck, 16 unit and 22 end-to-end tests pass (commit `ba4edef`) |
