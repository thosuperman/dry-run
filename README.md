# Dry Run

**Rehearse an attack plan against an opponent's real defensive rounds before you run it.**

A VALORANT coach draws the route and timing of an execute. Dry Run replays the route, second by second, against every round in which the opponent defended that map. For each point it shows how often one of their defenders was already within 8 m or had an established sightline. It also opens the rounds behind each number: the ones where the route would have been caught, the ones where it stayed clean, and the ones where the data cannot tell.

Built for the Cloud9 x JetBrains *Sky's The Limit* 2026 hackathon, Category 1 (VALORANT / Game Changers tactical scouting).

## What it claims, and what it does not

- **It claims:** a historical exposure rate along *your* route. For example: "at 0:17 a defender could see this point in 16 of 26 fully observed rounds (62%, 95% CI 43–78%)". Every number links to its rounds.
- **It does not claim:**
  - that your plan will win the round
  - how defenders would react to a route they never faced (the data is observational)
  - an exact contact time
- **Missing data is never treated as safe.** Positions in the feed refresh only when something happens. In quiet seconds a defender is "unobserved", and those rounds are counted as *unknown*, not clear. When fewer than 10 rounds are fully observed at a point, or at least half are unobserved, Dry Run withholds the number and says why.

## Two modes

| | Synthetic demo | Local GRID |
|---|---|---|
| Data | Invented map, teams and rounds (no GRID data) | Licensed GRID feeds on your machine |
| Use | Public hosted demo, tests, AI agents | Research, validation, the judges' local run |
| Committed? | Yes (`web/public/packs/synthetic/`) | **Never** (`web/public/packs/local/` is gitignored) |

See [docs/DATA_POLICY.md](docs/DATA_POLICY.md).

## Run

```bash
cd web && npm install && npm run dev          # synthetic demo at http://localhost:5174
```

Local GRID mode needs the starter data cloned next to this repo:

```bash
cd engine && uv venv .venv && uv pip install -e '.[dev]' --python .venv/bin/python
.venv/bin/dryrun extract --data ../../stl-hackathon-2026-grid-starter      # cache goes outside the repo
cd .. && engine/.venv/bin/dryrun packs --data ../stl-hackathon-2026-grid-starter --out web/public/packs/local
```

## Tests

```bash
cd engine && .venv/bin/python -m pytest -q
cd web && npx vitest run && npx tsc --noEmit
```

The parity test checks that the browser model reproduces the Python reference, second by second.

## License

MIT for the code. The GRID data and anything derived from it are excluded; see the data policy.
