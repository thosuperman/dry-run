# Working on Dry Run in IntelliJ IDEA

This page covers developing, running, debugging and testing Dry Run in IntelliJ IDEA, and what this means for the hackathon's JetBrains requirement. It was checked against the official rules (cloud9.devpost.com/rules) and the submission specifics page on 2026-11-21.

## 1. What the hackathon actually requires

| Question | Answer (from the official pages) |
|---|---|
| Is IntelliJ IDEA enough? | **Yes.** Entrants must use "at least one JetBrains tool": a JetBrains IDE (IntelliJ IDEA is named), JetBrains Air, or Junie. Junie and Air are **optional** for eligibility. |
| What is judged? | Stage 1 (pass/fail) checks that the project "reasonably appl[ies] the required JetBrains tools". The first Stage-2 criterion asks how thoroughly and skilfully the project uses JetBrains tools. The Devpost text must say **which JetBrains tools were used and what each one did**. |
| Bonus (AI-Powered Workflow Story) | Judged on how clearly and completely it shows use of **JetBrains IDEs, Junie or JetBrains Air**. Real Junie or Air tasks make that story much stronger. |
| Commit IDE folders? | Committing `.idea`, `.junie` or `.air` is **encouraged** as supporting evidence. It is not mandatory. |
| Does an installed IDE prove anything? | No. Only real work in it counts. |

## 2. Open and configure (once)

1. **File → Open…** and select the `dry-run` folder (the repo root).
2. **Python interpreter:**
   - Run once in a terminal:

     ```bash
     cd engine && uv venv .venv && uv pip install -e '.[dev]' --python .venv/bin/python
     ```

   - Then **File → Project Structure → SDKs → + → Add Python SDK from disk → Existing environment → `engine/.venv/bin/python`**, and under **Modules → dry-run** add a **Python** facet that uses it. In IDEA (as opposed to PyCharm) the project starts as a plain module, so the facet is needed.
   - If IDEA creates a new venv instead (for example `.venv` at the repo root), install the engine into it: `uv pip install -e 'engine[dev]' --python .venv/bin/python`. The Python run configurations use the module's interpreter, so either venv works.
3. **Node:** **Settings → Languages & Frameworks → Node.js**, pick Node 22 or later. Then run `npm install` in `web/`. IDEA offers this automatically on `package.json`.
4. **Playwright browser** (once): `cd web && npx playwright install chromium`.
5. **Optional (local GRID mode only):** clone `stl-hackathon-2026-grid-starter` next to this repo, never inside it.

## 3. Shared run configurations (`.run/`)

They appear in the Run/Debug selector automatically.

| Configuration | What it does |
|---|---|
| **Web: dev server** | Vite dev server at http://localhost:5174. Serves synthetic packs, plus local GRID packs if they have been built. |
| **Web: debug in browser** | IDEA JavaScript debugger attached to the running dev server. Set breakpoints in `web/src/*.ts`, for example `evaluatePoints` in `model.ts`. |
| **Web: unit tests (Vitest)** | Model, statistics, self-scout and TS↔Python parity tests, in IDEA's test runner. |
| **Web: end-to-end tests (Playwright)** | Builds the production bundle and drives it in Chromium. |
| **Web: production build** | `web/dist/`, synthetic packs only. The build refuses restricted packs. |
| **Engine: tests (pytest)** | Engine unit tests in IDEA's test runner. Debug with the bug icon. |
| **Engine: build synthetic demo packs** | Regenerates the public demo data. |
| **Engine: extract GRID data** → **build GRID packs** → **add Cloud9 own rounds** | The local research pipeline. Output stays outside git. |
| **Research: chronological benchmark** → **analysis** | Reproduces `VALIDATION_REPORT.md`. Takes a long time; outputs go to `../research-out/`. |
| **Research: Cloud9 self-scout insight** | Reproduces `INSIGHT_C9.md`. |
| **All tests** | Runs pytest, Vitest and Playwright together. |

There is no long-running backend server. The engine is an offline data pipeline that writes packs. The web app is static and computes everything in the browser. "Run frontend and backend" therefore means: run the engine configurations once, then **Web: dev server**.

## 4. JetBrains features worth using

Use them for real and keep the evidence.

| Feature | Concrete use in this repo | Evidence to keep |
|---|---|---|
| Debugger (Python + JavaScript) | Step through `model.exposure` on a hand-made round in `engine/tests/test_model.py`; break in `evaluatePoints` while dragging a waypoint | Screenshot of a breakpoint hit |
| Test runners | Run pytest and Vitest from the gutter; rerun failed tests | Screenshot of the test tree |
| Code inspections / Inspect Code | Run **Code → Inspect Code** on `engine/` and `web/src/`, fix the findings | Before/after counts and the commits |
| Refactorings | Rename / Extract Method with usages, for example splitting `main.ts` panels into modules | Commit diff |
| Profiler / CPU usage | Profile `dryrun packs` (the map-model fit is the slow part) | Profiler screenshot and the speed-up |
| Local History / Git tool window | Review diffs before commits | Optional |
| JetBrains AI Assistant (installed) | Explain or review code; generate test cases | Chat transcript screenshots |
| **Junie** (install from Marketplace) | Delegate a scoped task with a test as acceptance. See `submission/jetbrains/workflow-evidence.md`. | `.junie/` folder, task log |
| **IDE MCP server** (installed) | **Settings → Tools → MCP Server** lets an external agent drive IDE actions such as run configurations and inspections | Settings screenshot, session log |

## 5. What to commit

| Path | Commit? | Why |
|---|---|---|
| `.run/*.run.xml` | **Yes** | Shared run configurations, designed to be committed. |
| `.junie/guidelines.md` | **Yes** | Agent rules: no GRID data, keep the parity test, missing ≠ safe. |
| `.idea/` project files (`misc.xml`, `modules.xml`, `*.iml`, `inspectionProfiles/`) | Optional | Useful evidence. Check they contain no absolute personal paths. |
| `.idea/workspace.xml`, `shelf/`, `usage.statistics.xml`, data sources | **No** | Personal state (ignored in `.gitignore`). |
| `.air/` | Only if Air is actually used | |

## 6. What only the project owner can do

- Open the project in IDEA and confirm the run configurations work on your machine. The installed IDE is IntelliJ IDEA Ultimate 2026.3, with the JavaScript, Node.js, Vite and Python plugins, the AI Assistant, the MCP server, and the bundled JetBrains Air plugin. Junie is not installed. The configurations have not been opened in the IDE yet.
- Do the real IDE work in section 4, take the screenshots, and fill in `submission/jetbrains/workflow-evidence.md`.
- Install Junie and/or Air if you want them in the bonus story. Only claim the tools you actually used.
