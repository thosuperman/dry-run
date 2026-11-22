# Validation (run 2026-11-21, model v3)

Scripts: `gate/bench.py` and `gate/analyze.py` in the research folder (copies in `research/`), run on the licensed GRID data locally. Only aggregate numbers appear here.

**Model v3 (shipped)** learns sightlines from **gunfire only** (v2) and ignores gunfire in the first 2 s of a round (v3), which is spawn-to-spawn wallbang spray. v1 also counted ability damage, which can travel over walls. Both fixes came from routes being flagged at 0:00 in self-scout. v2 is slightly *weaker* than v1 on the benchmark; v3 changes no headline number from v2. All three are reported below.

## What is being tested

**Claim B: encounter risk along a route.**

- **Prediction unit:** one contact-free second *s* of an evaluation round.
- **Target:** whether the round's first cross-team damage or kill happens in [s, s+1).
- **Route:** that round's real attacker positions. They are **causal**: the last snapshot at or before *s*, at most 4 s old, never interpolated forward.
- **Defender knowledge:** only the defending team's rounds on the same map from **series that started earlier**, each used only before its own first contact.
- **Sightline graph and calibration:** built only from series before the fold's cut date. K is chosen on a chronological slice inside training.

**Folds (rolling origin):**

| Fold | Training | Evaluation | Unseen series | Contact-free seconds | First contacts |
|---|---|---|---|---|---|
| F1 | < 2025-07-15 | 2025-07-15 … 2025-10-01 | 109 | 47,912 | 2,670 |
| F2 | < 2025-10-01 | ≥ 2025-10-01 | 326 | 147,535 | 8,506 |

**Models** (same rows and the same logistic calibration for every model; only the inputs differ):

| Model | Input |
|---|---|
| B0 | Map-wide first-contact timing |
| B1 | The opponent's own historical first-contact timing ("historical encounter frequency") |
| B2 | B1 plus proximity-only exposure of the route against their historical positions (a position/timing heuristic) |
| **M** | B1 plus proximity **or** an established sightline (≥ K gunfire lines) |
| M_naive | Like M, but unobserved defenders count as safe |

## Results (95% CIs from a series-level bootstrap, 1,000 resamples)

Log-loss skill is the improvement in log-loss relative to the comparison model.

| Comparison | Log-loss skill, all folds (435 unseen series) |
|---|---|
| M vs B1 (opponent's history) | **+1.3%** (1.2 – 1.5%) |
| M vs B2 (proximity only) | **+0.4%** (0.3 – 0.5%): the sightline graph adds a little. In F1 alone the CI touches zero (−0.0 – +0.4%). |
| M vs B0 (map-wide) | +1.4% (1.2 – 1.7%) |
| M vs M_naive (missing counted as safe) | **+0.5%** (0.4 – 0.6%): counting missing data as safe is measurably worse |

- **Ranking (top 10% riskiest seconds):** the contact rate is 1.88× the base rate for M, against 1.26× for B1.
- **By map:** M's point estimate beats B1 on 13 of 14 map-folds (F2 corrode: −0.0%). The CI excludes zero on 10 of 14; F1 haven and sunset and F2 corrode and fracture touch or cross zero.
- **Calibration (deciles of M's predicted hazard):**
  - Predicted and observed agree within 0.002–0.009 for deciles 2–10.
  - The lowest decile is over-predicted: 0.013 predicted against 0.006 observed.
- **By round phase:** skill is +1.3% at 0–10 s, +2.0% at 10–20 s and +1.4% at 20–40 s, but **−0.4% at 40–90 s**, where M under-predicts (0.070 against 0.084).

### v1 → v2 → v3

| Comparison (all folds) | v1: all fight lines | v2: gunfire only | v3: + no spawn wallbangs (shipped) |
|---|---|---|---|
| M vs B1 | +1.5% (1.3 – 1.7%) | +1.3% (1.2 – 1.5%) | +1.3% (1.2 – 1.5%) |
| M vs B2 | +0.6% (0.4 – 0.7%) | +0.4% (0.3 – 0.5%) | +0.4% (0.3 – 0.5%) |
| M vs M_naive | +0.6% (0.5 – 0.7%) | +0.5% (0.4 – 0.6%) | +0.5% (0.4 – 0.6%) |
| Top-10% lift | 1.94× | 1.88× | 1.88× |
| Map-folds with positive point estimate | 14 / 14 | 13 / 14 | 13 / 14 |

Ability-damage lines carry some predictive signal (utility is thrown where fights happen), but they are not lines of sight, and the product shows them as sightlines. v2 is shipped because its explanation is true; the small loss in skill is the price of that.

## What the earlier "4–6 s median error" was

That figure used both teams' real positions from the **same** round. It measures whether co-visibility of the actual players flags the actual first fight (a detection check). It is **not** a forecast and must not be presented as prediction accuracy.

## Coverage and abstention

- **Positions refresh only when the feed records an event:**
  - All 10 players update together.
  - In 54% of round-seconds no defender is observed.
  - Coverage is 74% within 3 s of a fight against 33% otherwise, and 60% at 0–10 s against 41% at 20–40 s.
  - It barely varies by map (42–50%), role (46–47%), data source (47–48%) or series (38–50%).
- **Missing data is concentrated in quiet holds and is not random.** Dry Run therefore treats unobserved defenders as *unknown*, never as safe.
- **Round-level abstention:** 22–56% of evaluation rounds per map had fewer than 15 earlier rounds for that opponent, so no estimate is made for them.
- **Per-second abstention rule (chosen from the benchmark; v3 numbers):**

| Rule | Seconds withheld | Skill on answered | Skill on withheld |
|---|---|---|---|
| fewer than 5 fully observed rounds | 25.9% | +1.7% | +0.5% |
| **fewer than 8 (shipped)** | **39.2%** | **+1.6%** | +1.0% |
| fewer than 10 | 46.2% | +1.6% | +1.2% |
| fewer than 10, or ≥ 50% of rounds unobserved (first rule) | 63.7% | +1.4% | +1.3% |

  The shipped rule answers far more seconds than v1 without losing skill on what it answers. A threshold of 5 would answer more again, but with five rounds the 95% interval is roughly ±35 points, too wide to act on. A high unobserved share is shown as a warning, never as evidence of safety.

## Failure patterns

- **88% of the top-5% highest-risk seconds have no contact in that second.** Exposure means "a defender could see this point", not "a fight starts now". The UI therefore reports exposure frequencies, not fight predictions.
- **33% of first contacts happen at below-median predicted risk.** They are mostly early (median 9 s), with zero historical exposure. These are aggressive early pushes that the opponent's history does not show.

## Which claims the data supports

| Claim | Supported? |
|---|---|
| A. Detect when first contact happened in a recorded round | Yes, as a detection check only (not a product claim) |
| **B. Historical encounter risk along a coach-drawn route** | **Yes, modestly.** A consistent, out-of-sample gain over the opponent's history and over proximity alone. Present it as historical exposure frequency with intervals and the evidence rounds. |
| C. Whether a strategy will succeed or win the round | **No.** Not validated; never claimed. |

**Limits of evaluating a hypothetical route on observational data:**
- Defenders in the historical rounds reacted to *other* attackers, not to the drawn route.
- A real round's route after first contact is shaped by the fight, so evaluation stops at first contact.
- Exposure is pre-contact positioning, not a causal estimate of what a new route would trigger.

## Verdict: CONDITIONAL GO

The model provides a small but reproducible, out-of-sample improvement over fair baselines on 13 of 14 map-folds. Most of the value for a coach is the **evidence**: which rounds would have caught the route, which would not, and where the data is silent. The headline accuracy matters less. Product claims are limited to claim B. Before the demo:

1. Done: abstention threshold revised (table above).
2. Done: seconds after 0:40 are faded and labelled "beyond validated window".
3. Done: sightlines learned from gunfire only (v2), after self-scout showed routes flagged at 0:00 from ability damage over walls.
4. Done: in local packs, the sightline graph excludes the perspective team's own series, so self-scout never judges a round with sightlines learned from that round (the insight script already did this).
5. Done: gunfire in the first 2 s is ignored when learning sightlines (v3). Spawn wallbangs (mostly Odin, about 40 m) had created a Lotus cell pair with 169 lines that flagged self-scout routes at 0:00.

**Known limitation:** after v3, 37 of 601 Cloud9 self-scout rounds are still flagged at 0:00–0:02, mostly on Haven. Part of this is real long sightlines (rifle fights across 33–48 series at all round times). Part is wallbang spray that continues past 2 s (one Haven pair: median 3.5 s, mostly Odin). The cutoff was not tuned further after seeing these results.

## Independent checks on the archived v3 predictions

We evaluated one fixed candidate, a 50:50 average of the released benchmark's route and opponent-timing probabilities. The hypothesis was that shrinkage would improve calibration under partial observability. Both methods scored the same seconds. No new parameters were fitted.

| Holdout | Seconds / series | Timing log loss | Route log loss / Brier | Blend log loss / Brier | 95% interval for blend minus route log loss |
|---|---:|---:|---:|---:|---:|
| F1 | 47,912 / 109 | .212080 | .210106 / .052233 | .210324 / .052228 | −.000096 to +.000534 |
| F2 | 147,535 / 326 | .216027 | .212831 / .053638 | .213515 / .053710 | +.000484 to +.000885 |

The paired bootstrap resamples whole series 2,000 times per fold. Coverage is identical by construction. Runtime was about three seconds including reading the archive on the development machine. We retained v3. These folds have informed multiple development decisions and should be followed by a genuinely new temporal holdout.

The read's eight-classifiable-round threshold qualified 28,276 seconds in F1 and 90,544 in F2. Route log-loss improvement over opponent timing on those subsets was 1.19% and 1.74%. Median width of the missing-position range among qualified seconds was 41 and 43 percentage points respectively. In both folds its 90th percentile was about 65 points. This motivated a separate missing-position range in the read and its export.

**Benchmark scope.** The original harness retains 1,511 F1 seconds and 4,739 F2 seconds with zero classifiable historical rounds when attacker coordinates and some eligible history exist. For these rows the archived route exposure feature is zero. The browser withholds exposure and falls back to opponent timing for the cumulative model. The benchmark also accepts empty source labels in historical gunfire lines while current pack fitting excludes those labels. The 1.3% is a result for the historical benchmark specification. It is not an end-to-end accuracy measurement of the served browser model, new strategies or future opponents.

**Coverage reproduction.** Across 200 sampled series and 2,447,847 defender-seconds, snapshot-bracket coverage was 46.9%. The stricter position-change definition yielded 43.5%, varying from 30.7% away from combat to 69.3% near combat. At round-second level, all alive defenders had fresh positions in 36%, some in 10% and none in 54%. These are different units and do not contradict each other.

Reproduce with the engine interpreter and trusted local benchmark output using `python research/shrinkage.py PATH_TO_BENCHMARK.pkl`.

The strict historical self-scout sensitivity run reproduced the GC comparison but reversed the descriptive VCT duel direction. We withdrew the VCT recommendation. See [the team analysis](INSIGHT_C9.md).

## Full benchmark reproduction

A fresh run from the 41,401 usable cached rounds reproduced all 195,447 evaluated seconds in 435 held-out series. We batched the historical exposure calculation across seconds and resampled per-series loss totals for the bootstrap. Against the archived v3 artifacts, all 14 map-folds matched on feature rows, targets, selected thresholds, exclusion counts and predictions. The maximum absolute probability difference was zero. The pooled log-loss gain remained 1.3% (95% series-bootstrap interval 1.2–1.5%). This reproduction preserves the historical benchmark specification and its limitations above.


## Correction: two feeds with a restarted transmission (found and re-run 2026-11-22)

Two of the 857 feeds (`2855006`, `2890336`, Game Changers LATAM, no Cloud9 team) contain the series twice. An aborted session two days before the scheduled match is followed by the real match, and the sequence numbers restart at 1. The round caches behind the archived v3 results held both copies: 62 and 47 rounds instead of 29 and 23. The extractor now keeps only the last transmission, the one that matches the scheduled start in `series.csv`.

**Re-run on the corrected caches** (857 series, 41,344 usable rounds instead of 41,401; same scripts, only the cache changed):

| | Archived v3 | Corrected |
|---|---|---|
| M vs B1, both folds | +1.3% (CI 1.2 – 1.5%), log-loss difference −0.0029 | +1.4% (CI 1.2 – 1.5%), log-loss difference −0.0029 |
| M vs B2, both folds | +0.4% (0.3 – 0.5%) | +0.4% (0.3 – 0.5%) |
| M vs M_naive, both folds | +0.5% (0.4 – 0.6%) | +0.5% (0.4 – 0.6%) |
| Top-10% lift | ×1.88 | ×1.88 |
| Map-folds where M beats B1 | 13 of 14 | 13 of 14 (F2 corrode still −0.0%) |

Only two map-folds changed: F2 corrode (447 → 435 evaluated rounds) and F2 sunset (337 → 314). The headline log-loss difference is unchanged at four decimals, and the skill percentage moves across a rounding boundary. Every other figure in this report keeps its archived v3 value, which is the slightly more conservative one.

The Cloud9 self-scout analysis (`research/insight_c9.py`, both the retrospective and the `--as-of` method) produced identical output on the corrected caches, because neither affected series involves a Cloud9 team.

## Data hygiene re-run: GRID's invalid series excluded (2026-11-22)

The organizers' starter update adds `session_valid` to `meta/games.csv`. GRID ends 39 VALORANT series with `valid: false`, including both two-session files; none involve a Cloud9 team. The benchmark (`research/bench.py`) and the pack builder now leave those games out. Re-run on the v3 round caches (39,721 usable rounds, 409 held-out series):

| Comparison (all folds) | Before (435 series) | Invalid series excluded (409 series) |
|---|---|---|
| M vs B1 | +1.4% (1.2 – 1.5%) | **+1.3% (1.1 – 1.5%)**, log-loss difference −0.0028 |
| M vs B2 | +0.4% (0.3 – 0.5%) | +0.4% (0.3 – 0.5%) |
| M vs M_naive | +0.5% (0.4 – 0.6%) | +0.5% (0.4 – 0.6%) |
| Top-10% lift | ×1.88 | ×1.86 (B1 ×1.25) |
| Map-folds where M beats B1 | 13 of 14 | 13 of 14 |

The headline figures used in the product and the submission (+1.3%, 13 of 14 map-folds) hold on the cleaned data. Outputs: `gate/out/bench_v4valid.txt`, `analyze_v4valid.txt` (local only).
