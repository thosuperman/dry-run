# Dry Run

**Stress-test a VALORANT opening against an opponent's historical defensive rounds — before match day.**

**Live demo: [dryrun.hayaix.tech](https://dryrun.hayaix.tech)** (synthetic data, no sign-in). Deployment details: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

A coach draws the plan: each player's route, pace, holds and timing. Dry Run replays it second by second against the selected archive of opponent defensive rounds on that map. At every point of the route it asks one question: *was one of their defenders already within 8 m, or standing where fights on this map are repeatedly fought from with a line to this spot?* It answers with how often that happened, a 95% interval, and the actual rounds behind the number.

Built for the **Cloud9 x JetBrains: Sky's The Limit 2026** hackathon, Category 1 (VALORANT / Game Changers tactical scouting).

![Stress-test result](submission/screenshots/03-stress-test-result.png)

**Demo video (2:38):** [`submission/demo-video.mp4`](submission/demo-video.mp4) · captions [`demo-video.srt`](submission/demo-video.srt) · The version shown to judges, with real match data, is on [YouTube](https://youtu.be/-bhbdf2QAM4) (2:54).

## Why

- Scouting tools describe what the opponent does: heatmaps, Operator spots, utility lineups. Coaches still have to work out by hand whether *their own* plan walks into it.
- Dry Run turns the plan into the query. The output is evidence a coach can challenge:
  - **Caught:** rounds with a defender close to the route or on a recurring engagement line
  - **No exposure seen:** rounds with no exposure in the moments where every defender was observed. Each row says how many route seconds that covers; seconds that are unobserved, or fall after the round's own first fight or end, are not judged, so it never means the whole opening was clear
  - **Unclear:** rounds where the data cannot tell

## Try the guided demo

Open the synthetic workspace and select **Guided demo**. Run the prepared opening, inspect the first exposure and compare it against an alternate on matched rounds. Step four replays a round where the plans disagree, and the last step downloads the one-page preparation brief. Edit either plan or the P1 start delay and the result recalculates.

Use **Density** to see where observed defenders clustered at the current second. Use **Links** to show which sampled engagement line or proximity triggered exposure in a replay. Zoom with the map controls, pan with Shift-drag and press **Expand** for a full-window map.

## Scout first, then stress-test

- **Scout:** for a real opponent and map, see how often they had an Operator, who held it and where, and their placeable-utility spots, each with "N of M rounds" and the rounds behind it.
- **Stress-test:** draw your execute and check it against those habits (Operator lines crossed, placed traps passed) and against every recorded defensive position.
- **Real data:** Cloud9 GC's 2026 opponents and Cloud9's 2025 opponents are in the judges' mode at `/judges/` (login in the Devpost testing instructions). The public demo uses synthetic data. What the GRID data does and does not contain: [docs/DATASET_AUDIT.md](docs/DATASET_AUDIT.md).

## Features

| | |
|---|---|
| **Tactical workspace** | Floor plan reconstructed from where pros actually stood (no game art). Up to 5 player routes, each with pace, start delay and holds. Drag, delete, undo/redo, keyboard shortcuts. Named plans saved per opponent: duplicate, rename, delete. |
| **Risk read** | Per-second exposure ribbon on the map. Timeline of the share of their rounds that had eyes on the route, with Wilson intervals. The headline says "likely" only when the interval's lower bound is at least 50%. |
| **Evidence explorer** | Caught / no-exposure-seen / unclear rounds with event, date, patch and result. One-click replay of a single round with the defender whose position triggered the warning. Round timeline with the first real fight and the plant. Filters by recency, outcome and patch. |
| **Plan A vs B** | Both plans judged on the same rounds, at the same fully observed moments. Exact McNemar test at one pre-set horizon, plus a list of the rounds where the plans disagree. Clearly labelled as observational, not causal. |
| **Patch awareness** | Mechanical changes measured in the data itself, for example fast initiator recasts collapsing after 11.08. Evidence older than a recorded change is flagged and can be filtered out. Wording separates "observed in data" from "possible relevance". |
| **Honest uncertainty** | Unobserved defenders are never counted as safe. No number is shown with fewer than 8 classifiable rounds or fewer than 15 opponent rounds. Seconds after 0:40, where validation found no skill, are faded. |
| **Two data modes** | A public synthetic demo (invented map and teams) and a local GRID mode for licensed data. Restricted data cannot reach git or a production build. |

| | |
|---|---|
| ![Route planning](submission/screenshots/02-route-planning.png) | ![Evidence replay](submission/screenshots/05-evidence-explorer.png) |
| ![Plan comparison](submission/screenshots/06-plan-comparison.png) | ![Patch and uncertainty](submission/screenshots/07-patch-and-uncertainty.png) |

## Does it work? (validation)

Leak-free, chronological, out-of-sample. The full write-up is in [docs/VALIDATION_REPORT.md](docs/VALIDATION_REPORT.md).

- **Setup:** 409 unseen series, rolling-origin folds. Defender behaviour comes only from the opponent's *earlier* series. Attacker routes are used causally.
- **Against the opponent's own first-contact timing:** the exposure model improves log-loss by **1.3% (95% CI 1.1–1.5%, series bootstrap)**.
  - It beats proximity alone by 0.4% (0.3–0.5%), so the sightline graph (learned from gunfire only) adds a little information.
  - Treating unobserved defenders as safe is measurably worse.
- **By map:** positive on 13 of 14 map-folds (the 14th is −0.0%).
- **Ranking:** the riskiest 10% of seconds see first contact 1.86× as often as average, against 1.25× for the baseline.
- **What it does not claim:** round wins, how defenders would react to a route they never faced, or exact contact times. Those are not supported by observational data.

## A data-backed insight for Cloud9 (exploratory)

The analysis replays Cloud9's real attack rounds against each opponent's *earlier* defensive rounds (388 rounds, no hindsight). An earlier pooled result did not survive a fix to how sightlines are learned, and the write-up says so. What remains is team-specific and exploratory:

- **Cloud9 GC** won **39%** of rounds whose route crossed ground the opponent's history watched, against **64%** otherwise (p = 0.038, uncorrected). In the 10 rounds where the first fight came exactly where the history expected a defender, GC won none.
- **Cloud9 (VCT)** opening-duel results changed direction under a stricter historical cutoff. We withdrew the original directional recommendation.

In the time-ordered sensitivity check, flags arrive a median 7.9 s before the real first fight. No test survives multiple-comparison correction, so treat these as hypotheses to review in VOD; the Self-scout tab lists the rounds. See [docs/INSIGHT_C9.md](docs/INSIGHT_C9.md).

## Run it

**Public demo (synthetic data, no setup):**

```bash
cd web && npm install && npm run dev        # http://localhost:5174
```

**Local GRID mode.** Requires the licensed starter data cloned next to this repo.

1. Set up the engine and extract the data:

   ```bash
   cd engine && uv venv .venv && uv pip install -e '.[dev]' --python .venv/bin/python
   .venv/bin/dryrun extract --data ../../stl-hackathon-2026-grid-starter       # cache is written outside the repo
   ```

2. Build packs for Cloud9's and Cloud9 GC's opponents:

   ```bash
   cd .. && engine/.venv/bin/dryrun packs --data ../stl-hackathon-2026-grid-starter --opponents-of Cloud9
   engine/.venv/bin/dryrun packs --data ../stl-hackathon-2026-grid-starter --opponents-of "Cloud9 GC"
   ```

3. Restart the dev server. The GRID packs appear under "GRID data (local, restricted)".

**Production build** (synthetic only, static):

```bash
cd web && npm run build                     # dist/ can be served by any static host
```

## Tests

```bash
cd engine && .venv/bin/python -m pytest -q                  # model, tracks, sightlines, parity fixture
cd web && npx tsc --noEmit && npx vitest run                # exposure model, statistics, TS↔Python parity
cd web && npx playwright install chromium && npx playwright test   # end-to-end in a real browser
```

CI runs all of these, plus a data guard and dependency audits (`.github/workflows/ci.yml`).

## Built with JetBrains IntelliJ IDEA

Dry Run was developed in **IntelliJ IDEA Ultimate 2026.3**. The repository is a ready IDEA project.

- **Open:** *File → Open* the repository root. IDEA picks up the module (`.idea/dry-run.iml`) and **15 shared run configurations** (`.run/`).
- **Set the interpreter:** create or select the root `.venv` (Python 3.13), then install the engine with `uv pip install -e 'engine[dev]' --python .venv/bin/python`. Node comes from the system; run `npm install` in `web/`.
- **Run:** pick a configuration from the toolbar.
  - **Web: dev server**, **Web: production build (synthetic only)** and **Web: build offline judge demo**.
  - **Engine: tests (pytest)**, **Web: unit tests (Vitest)** and **Web: end-to-end tests (Playwright)**.
  - **Web: debug in browser**.
  - The data-pipeline and research configurations need the licensed data.

How IDEA was used (test runners, the Python debugger, inspections, refactoring and the MCP server), with dates and results:
- [`submission/jetbrains/`](submission/jetbrains/)
- the step-by-step setup: [`idea-setup.md`](submission/jetbrains/idea-setup.md)
- the AI-powered workflow story: [`submission/ai-workflow-case-study.md`](submission/ai-workflow-case-study.md)

## Documentation

- [Architecture and pack format](docs/ARCHITECTURE.md)
- [Validation and methodology](docs/VALIDATION_REPORT.md)
- [Cloud9 self-scout insight](docs/INSIGHT_C9.md)
- [Research scripts](research/README.md)
- [Data policy (GRID licence)](docs/DATA_POLICY.md)
- [GRID dataset audit](docs/DATASET_AUDIT.md)
- [Product audit and decision](docs/PRODUCT_AUDIT.md)
- [Deployment (AWS Lightsail)](docs/DEPLOYMENT.md)
- [Progress log](docs/PROGRESS.md)
- [Devpost submission package](submission/README.md)

## Known limitations

- **Defender reactions are not modelled.** Defenders in historical rounds reacted to other attacks. Dry Run shows where they *already were*, not how they would respond to yours.
- **Positions are only refreshed when the feed records an event.** About half of defender-seconds are unobserved, mostly in quiet holds. Those seconds are excluded, never assumed clear, so many seconds show "not enough evidence".
- **Utility is not modelled.** Ability landing spots are not in the data, so smokes do not block sightlines in the model.
- **Old evidence for VCT opponents.** Their rounds in the dataset are all from 2025, before patch 11.08.
- **Floor plans and sightlines are reconstructed from data.** They are approximations of the real map geometry.

## Licence

MIT for the code. GRID data and anything derived from it are **not** covered and are never committed. See [docs/DATA_POLICY.md](docs/DATA_POLICY.md). VALORANT is a trademark of Riot Games, Inc. This project is not endorsed by Riot Games, Cloud9 or GRID.


## Judge materials

[Live demo](https://dryrun.hayaix.tech) · [Demo video](submission/demo-video.mp4) · [Captions](submission/demo-video.srt) · [Methodology](submission/methodology.md) · [Technical highlights](submission/technical-highlights.md) · [Research decisions](docs/RESEARCH.md) · [AI-powered workflow story](submission/ai-workflow-case-study.md) · [Submission checklist](submission/submission-checklist.md).

The Stress test panel exports the prepared plan's evidence summary as text. The missing-position check covers every eligible round, including unresolved positions. Local GRID briefs carry a restricted-use label.

For new authorized offline files, rerun `dryrun extract`, then the same `packs` and `own` commands for each perspective. Extraction checks the compressed source and cached payload against a versioned SHA-256 sidecar. The first refresh rebuilds older unversioned caches. Exact replayed envelopes are skipped. A feed that restarts at sequence 1 keeps only its last transmission, and any other invalid stream identity or event order reports a file and line. Rebuild the local packs for both teams to migrate existing filenames. Keep a snapshot of the input feeds, metadata CSVs, sidecars and code revision locally to reproduce any historical run.

For a self-contained judge build, run `npm run portable` from `web` or launch **Web: build offline judge demo** in IntelliJ IDEA. Open `web/dist/dry-run.html` in a desktop browser. It includes both synthetic opponents and runs without a server or network connection.

Local opponent packs carry the input dataset fingerprint and perspective. The fingerprint includes extracted series caches and the three metadata tables. The own-round enrichment step checks the fingerprint before joining data. Rebuild the opponent packs after dataset changes.
