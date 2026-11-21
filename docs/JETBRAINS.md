# JetBrains tools in Dry Run

> **Status: to be completed by the project owner from real sessions.** Nothing below is filled in until it has actually happened. Commit the `.idea/` (shareable parts), `.junie/` and `.air/` folders as supporting evidence.

## Tools and what each one did

| Tool | Used for | Evidence |
|---|---|---|
| IntelliJ IDEA Ultimate / PyCharm | *(fill in: e.g. Python engine debugging, run configurations for pytest)* | `.idea/runConfigurations/` |
| WebStorm (or IDEA with JS) | *(fill in: e.g. TypeScript refactors, Vitest and Playwright runs)* | |
| Junie | *(fill in: tasks delegated, what was accepted or rejected)* | `.junie/guidelines.md`, task log below |
| JetBrains Air | *(fill in: parallel agent tasks)* | `.air/` |

## Agent task log

One row per delegated task. Record what was asked, what came back, what was checked and the outcome.

| Date | Tool | Task | Result (diff / commit) | Human verification | Kept? |
|---|---|---|---|---|---|
| | | | | | |

### Suggested tasks that suit this codebase

Each task has an objective check.

1. **Junie: make the TS model faster without changing results.**
   - Example: precompute defender cells per history round in `web/src/model.ts`.
   - Check: `npx vitest run` (the parity test must still pass) and a timed `evaluate()` before and after.
2. **Junie: add a Playwright test** for an edge case not yet covered, such as renaming a plan and reloading the page to check it persisted.
3. **Air: run two agents in parallel.**
   - Agent A: an accessibility pass on `index.html` / `style.css` (contrast, focus order, ARIA labels).
   - Agent B: add `pip-audit` / `npm audit` findings to `docs/PROGRESS.md`.
4. **IDE inspections:** run *Code → Inspect Code* on `engine/` and `web/src/`. Record findings fixed against findings dismissed.

## Rules given to the agents

See `.junie/guidelines.md`:
- no GRID data
- keep the TS↔Python parity test passing
- never treat missing defenders as safe
- no win-prediction claims
