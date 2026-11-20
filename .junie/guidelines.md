# Guidelines for AI agents (Junie, Air) working on Dry Run

- **Never read, copy or commit licensed GRID data.** Work against `web/public/packs/synthetic/` and the test fixtures. See `docs/DATA_POLICY.md`. Run `tools/check_no_data.sh` before proposing a commit.
- The exposure model exists twice: `engine/dryrun/model.py` (reference) and `web/src/model.ts` (UI). Any change to one must keep `web/src/model.test.ts` (the parity fixture) passing.
- **Missing defender positions are never safe.** Do not introduce code paths that count unobserved defenders as clear.
- Claims in the UI are historical exposure counts with Wilson intervals. Do not add round-win or strategy-success predictions: they are not validated.
- Tests: `cd engine && .venv/bin/python -m pytest -q`; `cd web && npx vitest run && npx tsc --noEmit`.
