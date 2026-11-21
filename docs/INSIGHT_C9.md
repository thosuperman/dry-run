# A data-backed insight for Cloud9: self-scouting with Dry Run

Script: `research/insight_c9.py`, run on the licensed GRID data locally (model v2, run 2026-11-21). Only aggregate numbers appear here.

## Question

In Cloud9's real attack rounds, suppose Dry Run had been run **before each match**, using only what was knowable then. Would it have flagged the routes Cloud9 actually took? And did those rounds go differently?

## Method (no hindsight)

- **Route:** Cloud9's real attacker positions in each attack round, causal (never interpolated into the future), up to the round's first fight.
- **Opponent knowledge:**
  - The defending team's rounds on that map from series that started **before** the match. Latest 60; at least 15 required, otherwise abstain.
  - The sightline graph is learned from **gunfire only** (model v2), from all rounds **except any Cloud9 series**.
- **Flag:** the first second at which at least 50% of fully observed historical rounds had a defender within 8 m of, or with an established sightline to, a Cloud9 player. At least 8 fully observed rounds are required, which is the product's abstention rule.

## Coverage

- **Cloud9 attack rounds:** 696.
- **Evaluated:** 388 (313 Cloud9, 75 Cloud9 GC).
- **Abstained:** 308, because the opponent had fewer than 15 earlier defensive rounds on that map. Dry Run says so instead of guessing.

## The headline from v1 did not survive

An earlier run (model v1) learned sightlines from all damage, including abilities that travel over walls. It found that flagged routes won the opening duel more often (50% vs 38%, p = 0.018), and that surprise first fights went badly (33% opening duels won).

After fixing the sightline bug, **that pooled result is gone.** It is reported here because dropping it quietly would be dishonest.

**Planned split (pooled, both teams): route flagged at any time before the first fight.** 140 of 388 rounds were flagged, a median **8.5 s before the real first fight** (IQR 2.8–24.6 s).

| Outcome for the Cloud9 team | Flagged (140) | Not flagged (248) | Fisher p |
|---|---|---|---|
| Round won | 54% [45–62%] | 54% [48–60%] | 1.00 |
| Opening duel won | 48% [40–56%] | 41% [35–47%] | 0.20 |
| Spike planted | 77% | 75% | 0.62 |

Pooled, crossing ground the opponent historically watched does not predict the outcome. The flag-by-0:15 definition gives the same picture (all p ≥ 0.44).

## What does show up: the two Cloud9 teams behave in opposite ways

These splits were added **after** seeing the pooled result. They are exploratory: about 20 tests have now been run, and none passes a Bonferroni correction (threshold about 0.0025).

| | Cloud9 (VCT), 313 rounds | Cloud9 GC, 75 rounds |
|---|---|---|
| Rounds flagged | 104 (33%) | 36 (48%) |
| Round won: flagged vs not | 59% vs 52% (p = 0.28) | **39% vs 67% (p = 0.021)** |
| Opening duel won: flagged vs not | 50% vs 39% (p = 0.068) | 42% vs 51% (p = 0.49) |
| First fights at a spot the history did **not** show watched | 82 of 123 (67%) | 17 of 27 (63%) |
| Opening duel won: first fight at an expected vs a surprise spot | 56% vs **39%** (p = 0.085) | 10% vs 24% (n = 27) |
| Round won: first fight at an expected vs a surprise spot | 59% vs 49% (p = 0.34) | **0 of 10** vs 9 of 17 (p = 0.009) |

The Cloud9 GC direction was the same in v1 (47% vs 63% round wins), so it is not an artefact of the sightline change.

## What a coach can take from this

1. **Cloud9 GC: test executes before running them into watched ground** (hypothesis).
   - GC won 39% of rounds whose route crossed ground the opponent's history watched, against 67% otherwise.
   - In 10 rounds the first fight happened exactly where the history said a defender would be. GC won none of them.
   - Small samples and post-hoc. It is a reason to review those rounds in VOD and to compare alternative plans in Dry Run before the match, not a proven rule.
2. **Cloud9 (VCT): the problem is the unexpected angle, not the watched one** (hypothesis).
   - Two thirds of first fights came from spots the opponent's history did not show as watched.
   - Cloud9 won 39% of those opening duels, against 56% when the fight was where the history expected it.
   - Cloud9 does fine fighting into known positions. The Self-scout tab lists the surprise-contact rounds for review.
3. **Flags come early enough to act on.** The median flag comes 8.5 s before the real first fight: enough time in a plan to add utility or change timing on the marked segment.
4. **What not to conclude.**
   - This is observational. A flagged route is not "bad", and an unflagged one is not "safe".
   - Missing positions are treated as unknown, never as safe; 308 of 696 rounds could not be judged at all.

## In the product

The **Self-scout** tab does this analysis for one opponent and map at a time, in local GRID mode. It replays our own past attack rounds against the opponent's history (excluding the same series; the sightline graph excludes our own series), shows which were expected or surprise contacts, and loads any round as an editable plan to try alternatives.
