# Validation (run 2026-11-21)

Scripts: `gate/bench.py` and `gate/analyze.py` in the research folder, run on the licensed GRID data locally. Only aggregate numbers appear here.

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
| **M** | B1 plus proximity **or** an established sightline (≥ K fight lines) |
| M_naive | Like M, but unobserved defenders count as safe |

## Results (95% CIs from a series-level bootstrap, 1,000 resamples)

Log-loss skill is the improvement in log-loss relative to the comparison model.

| Comparison | Log-loss skill, all folds (435 unseen series) |
|---|---|
| M vs B1 (opponent's history) | **+1.5%** (1.3 – 1.7%) |
| M vs B2 (proximity only) | **+0.6%** (0.4 – 0.7%): the sightline graph adds value |
| M vs B0 (map-wide) | +1.6% (1.3 – 1.8%) |
| M vs M_naive (missing counted as safe) | **+0.6%** (0.5 – 0.7%): counting missing data as safe is measurably worse |

- **Ranking (top 10% riskiest seconds):** the contact rate is 1.94× the base rate for M, against 1.26× for B1.
- **By map:** M beats B1 on all 14 map-folds. The CI excludes zero on 10 of 14. The exceptions are F1 haven and sunset, and F2 corrode and fracture, whose CIs touch zero.
- **Calibration (deciles of M's predicted hazard):**
  - Predicted and observed agree within 0.002–0.008 for deciles 2–10.
  - The lowest decile is over-predicted: 0.013 predicted against 0.006 observed.
- **By round phase:** skill is +1.5% at 0–10 s, +2.1% at 10–20 s and +1.4% at 20–40 s, but **−0.1% at 40–90 s**, where M under-predicts (0.070 against 0.084).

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
- **Per-second abstention rule (chosen from the benchmark, rerun 2026-11-21 with identical headline numbers):**

| Rule | Seconds withheld | Skill on answered | Skill on withheld |
|---|---|---|---|
| fewer than 5 fully observed rounds | 25.9% | +1.9% | +0.5% |
| **fewer than 8 (shipped)** | **39.2%** | **+1.8%** | +1.1% |
| fewer than 10 | 46.2% | +1.8% | +1.2% |
| fewer than 10, or ≥ 50% of rounds unobserved (v1) | 63.7% | +1.7% | +1.4% |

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

The model provides a small but reproducible, out-of-sample improvement over fair baselines on every map. Most of the value for a coach is the **evidence**: which rounds would have caught the route, which would not, and where the data is silent. The headline accuracy matters less. Product claims are limited to claim B. Before the demo:

1. Done: abstention threshold revised (table above).
2. Done: seconds after 0:40 are faded and labelled "beyond validated window".
