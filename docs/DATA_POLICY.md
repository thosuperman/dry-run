# Data policy: two separate modes

Dry Run runs in two modes that never mix. This document maps each kind of artefact to what the GRID hackathon data licence allows. The licence is `stl-hackathon-2026-grid-starter/LICENSE.md` (Cloud9, 2026). The sections cited below are from that licence.

| Mode | Data | Where it lives | May be committed or hosted? |
|---|---|---|---|
| **Synthetic demo** (public) | An invented map, invented teams and rounds, and invented patches (`dryrun synthetic`) | `web/public/packs/synthetic/` | **Yes.** It contains no GRID data. This is what the hosted demo serves. |
| **Local GRID** (research and validation) | Packs built from the licensed GRID feeds (`dryrun packs`) | `web/public/packs/local/` (gitignored) and `../.dryrun-cache/` (outside the repo) | **No.** Local use only, during the hackathon period. |

## Artefact by artefact

| Artefact | Contains or allows reconstruction of GRID data? | Treatment |
|---|---|---|
| Raw `.jsonl.zst` feeds, `meta/` CSVs | Yes (the data itself) | Never copied into the repo. Read from `STL_DATA_DIR`. |
| Round cache (`.dryrun-cache/*.pkl`) | Yes (positions and events) | Kept outside the repo. Matched by `.gitignore`. |
| Local packs (per-second positions of real rounds) | Yes, a "dataset derived from" the data (§1) | Gitignored. Never hosted. Never sent to anyone outside the team (§3a). |
| Sightline graph (cell pairs seen in ≥ K gunfire lines) | Partly. It encodes where real fights happened | Treated as restricted. It ships only inside local packs. |
| Calibration weights (3 numbers per map) and K | A model fitted on the data (§3d) | Not committed. They are recomputed locally. The synthetic packs use hand-set weights instead. |
| Benchmark tables, coverage percentages, charts | Aggregate results (§4b allows "results, statistics, charts") | May appear in docs, the Devpost text and judging material. |
| Screenshots and video of local mode | Outputs shown to judges (§4b) | Keep real-data views brief and aggregate, and prefer the synthetic mode for anything public. Confirm with organizers before publishing real-data frames on YouTube. |
| Code, tests and the synthetic generator | No GRID content | Committed under the MIT licence. |

## Guards

- `.gitignore` excludes `*.zst`, `*.jsonl`, `*.pkl`, `*.parquet`, `*.sqlite`, `*.duckdb` and `web/public/packs/local/`.
- The `tools/check_no_data.sh` pre-commit hook fails if any of those are tracked or staged. It also fails if a committed pack is not `"mode": "synthetic"`.
- AI tools: any no-training and no-retention option must be turned on before a tool processes the data (§4c). Agents should work on the synthetic packs and the test fixtures instead.
- When the hackathon period ends, the local mode must stop being used (§6). The synthetic mode keeps working.
