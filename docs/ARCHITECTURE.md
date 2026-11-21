# Architecture

```
 GRID feeds (.jsonl.zst, licensed)          invented map + teams
          │                                        │
  engine/dryrun/feed.py   stream → rounds          engine/dryrun/synth.py
          │  (cache outside the repo)              │
  engine/dryrun/model.py  tracks, sightline graph, exposure, hazards
          │                                        │
  engine/dryrun/pack.py   one pack per opponent × map (JSON)
          │                                        │
  web/public/packs/local/  (gitignored)    web/public/packs/synthetic/  (committed, hosted)
          └──────────────┬─────────────────────────┘
                 web/  static TypeScript app
          model.ts (exposure, mirrors model.py) · stats.ts (comparison, freshness)
          plan.ts (plans, undo) · main.ts (workspace UI)
```

## Engine (Python 3.12+, numpy, zstandard)

| Module | Responsibility |
|---|---|
| `feed.py` | Streams one series and emits completed rounds. Each round records sides, agents, deduplicated snapshots of all 10 positions, cross-team damage and kill lines, casts, plant and winner. Rolled-back games are dropped. |
| `model.py` | Reference exposure model: per-second interpolated defender positions with *observed* flags, sightline counts from gunfire lines only (1-cell blur; ability damage can cross walls), exposure status (exposed / safe / unknown), and map-level and opponent-level first-contact hazards. |
| `pack.py` | Map model: K chosen on a chronological calibration slice, logistic calibration (`intercept + logit(opponent hazard) + exposure`), and walkable cells. Team packs hold the latest 60 defensive rounds, plus the patch notes observed in the data. |
| `synth.py` | Public demo packs. The map is a hand-built grid with true line of sight. Two fictional opponents with three setups each. The observation pattern mimics the real feed (bursty, about 45% observed). |
| `cli.py` | `dryrun extract`, `dryrun packs`, `dryrun synthetic`. |

## Web (TypeScript, Vite, no framework)

| Module | Responsibility |
|---|---|
| `model.ts` | Same exposure logic as `model.py`. The parity test (`model.test.ts`) checks the two agree second by second on the synthetic pack. Also covers Wilson intervals, abstention, the evidence classification (caught / clean / unclear) and the calibrated hazard. |
| `stats.ts` | Outcomes judged only at fully observed moments, a paired plan comparison with an exact McNemar test, and patch-freshness detection. |
| `plan.ts` | Plans of up to 5 player routes. Times are derived from pace, start delay and holds. Plans are saved to localStorage per pack, with validation on load. Undo/redo history. |
| `presets.ts` | Prepared plans for the synthetic map. |
| `main.ts` | The workspace: canvas map (data-derived floor plan, robust bounds), route editing, risk ribbon, timeline, Read / Evidence / Compare panels, filters, replay, keyboard shortcuts. |

## Pack format (v1)

```jsonc
{
  "kind": "pack", "version": 1, "mode": "synthetic" | "grid-local", "notice": "...",
  "map": { "name": "...", "cell": 150, "walk": [cellId, ...] },
  "vis": { "K": 20, "pairs": [pairKey, ...] },          // cell pairs with an established sightline
  "team": { "id": "...", "name": "..." }, "side": "defender", "seconds": 90,
  "h0": [90 floats], "hopp": [90 floats],              // map-wide / opponent first-contact hazard
  "calib": { "w": [b0, b1, b2] | null, "features": [...], "rows": n, "synthetic"?: true },
  "min_rounds": 15, "patch_notes": [{ "patch", "change", "status" }],
  "history": [{ "id", "date", "patch", "event", "vs", "until", "contact", "won", "plant",
                "defenders": [{ "agent", "role" }],
                "x": [[5 ints] × 90], "y": [[5 ints] × 90], "obs": [90 bitmasks] }]
}
```

- `cellId = (floor(x/150)+2048)·4096 + (floor(y/150)+2048)`
- `pairKey = min·2²⁴ + max`. This stays below 2⁵³, so it is safe as a JS number.

## Safety properties (tested)

- **Missing data is never safe.** An unobserved defender makes a round *unknown* at that second. Comparisons only use moments where every defender is observed.
- **No future information.** Validation routes are causal, and defender history comes only from earlier series (see `VALIDATION_REPORT.md`).
- **Restricted data never ships.** The pre-commit hook and CI block GRID files. The production build strips `packs/local` and refuses any non-synthetic pack. An end-to-end test checks `dist/`.

## Release and provenance paths

The offline packager in `tools/portable.py` reads the production asset manifest in the built HTML and the synthetic index. It embeds only indexed packs labelled synthetic, along with the JavaScript and CSS, into one HTML file. In standalone mode all pack reads come from embedded content. Chromium tests open this file from disk with networking disabled and switch opponents.

The local extractor validates series identity and ordered envelope sequences, skips byte-identical replayed envelopes, and binds a versioned source digest to the cached payload digest. Local packs carry a SHA-256 fingerprint over the selected cache files and metadata. Atomic replacement protects readers from partial files. Run pack generation sequentially when multiple perspectives share one output index.

## Map and stress-test interaction

The camera converts map coordinates to canvas coordinates for rendering and back for editing. Zoom anchors at the view center or modified wheel position. Panning updates camera offsets without mutating waypoints. Rasterizing the occupied cells once per pack keeps the floor stable during playback and camera motion. Density uses only defender positions marked observed for the selected second before each round's contact cutoff.

The stress-test control calls the same evaluator as live waypoint editing and validates that the plan has at least one route with two waypoints. The preparation state lasts only until the computation and rendering complete. If a qualifying early warning exists, playback reveals the seconds leading to it. Reduced motion jumps to that second. Both workflows share the same risk, provenance and evidence machinery.
