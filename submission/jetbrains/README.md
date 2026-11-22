# JetBrains tooling: requirements, evidence and setup

## What the official rules require

Rules re-read on 2026-11-22 from cloud9.devpost.com: the official rules and the submission specifics.

| | Requirement | Status |
|---|---|---|
| **Mandatory** | Built with at least one JetBrains tool: a JetBrains IDE (IntelliJ IDEA counts on its own), JetBrains Air, or Junie | ✅ IntelliJ IDEA Ultimate 2026.3 |
| **Mandatory** | Text description that demonstrates use of the required technology | ✅ `submission/devpost-description.md`, "JetBrains tooling" |
| **Mandatory** | A brief explanation of which JetBrains tools were used and what each one did | ✅ the same section, plus [`workflow-evidence.md`](workflow-evidence.md) |
| Encouraged | Commit the `.idea`, `.junie` or `.air` folder as supporting evidence | ✅ `.idea/` (module, VCS mapping) and `.run/` (15 shared run configurations). Personal IDE state is excluded |
| Optional bonus | Best AI-Powered Workflow Story: a direct URL to a write-up or short video about using JetBrains IDEs, Junie or Air. A write-up file in the public repository is accepted | ✅ [`submission/ai-workflow-case-study.md`](../ai-workflow-case-study.md) |
| Bonus judging | "How clearly and completely they show the team's use of JetBrains IDEs, AI Coding Agent Junie or JetBrains Air" | IDE screenshots strengthen this (owner step below) |
| Main judging | Technological Implementation asks "How thoroughly and skillfully does the project use JetBrains tools?" | Run configurations, test runners, debugger, inspections and refactoring are all documented |

**Junie and Air** are optional and were **not used**. They could add a story only if used for a real task. The setup guide suggests scoped tasks with objective checks.

## Files here

- [`idea-setup.md`](idea-setup.md): open, configure and run Dry Run in IntelliJ IDEA.
- [`workflow-evidence.md`](workflow-evidence.md): a dated log of every IDE action, with results and commits.
- `screenshots/`: real IDE screenshots, captured by the owner (below).

## Owner step: capture the IDE screenshots (about 10 minutes)

These must come from the real IDE. The automated session could drive IDEA through its MCP server but had no screen-recording permission, so it took no IDE screenshots and none were mocked up. Save PNGs at full resolution into `submission/jetbrains/screenshots/` with these names. The video pipeline picks up the first two automatically (see "Regenerate the video" below).

1. `01-project-and-run-configurations.png`: the Project tool window with `engine/`, `web/`, `research/` expanded and the run-configuration dropdown open, showing all 15 configurations.
2. `02-tests-green.png`: run **Engine: tests (pytest)**, then **Web: unit tests (Vitest)**. Capture the Run tool window with the green test tree (12 and 16 tests).
3. `03-debugger-paused.png`: open `engine/dryrun/feed.py` and set a breakpoint on the line `if sequence == 1 and any(e['type'] == 'grid-started-feed' ...`. Right-click `test_restarted_feed_keeps_only_the_last_transmission` in `engine/tests/test_cache.py` and choose **Debug**. Capture the Debug window with `sequence`, `previous` and `transmission` visible.
4. `04-app-running-from-idea.png`: run **Web: dev server (synthetic + local packs)** and capture IDEA's Run window next to the app at `http://localhost:5174`.
5. `05-inspections.png`: open `web/src/main.ts` and run *Code → Inspect Code…* on the file. Capture the Problems view; four warnings are expected, none of them errors.
6. `06-git-review.png`: open the **Commit** or **Git → Log** tool window on commit `ba4edef` (the IDE rename refactoring) and capture the diff.
7. Optional: if you try Junie or Air on a real task, capture it and add a row to `workflow-evidence.md`.

Then commit the PNGs, for example as `docs: add IntelliJ IDEA screenshots`.

## Regenerate the video with IDE footage

If `submission/jetbrains/screenshots/` contains PNGs, the JetBrains segment of the demo video shows the first two:

```bash
bash tools/video/make.sh
```

See `tools/video/README.md` for how the pipeline works.
