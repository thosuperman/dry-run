# A data-backed insight for Cloud9: self-scouting with Dry Run

Script: `research/insight_c9.py`, run on the licensed GRID data locally (model v3, run 2026-11-21). Only aggregate numbers appear here.

## Question

In Cloud9's real attack rounds, use only earlier opponent rounds for the defensive histories. Would it have flagged the routes Cloud9 actually took? And did those rounds go differently?

## Time-ordered sensitivity check

We reran all 696 attack rounds with `research/insight_c9.py DATA CACHE --as-of`. For each match date, the engagement graph now includes only earlier neutral series. Opponent defensive history also precedes the date. Both methods evaluated 388 rounds and withheld 308.

**The GC review question survives.** Of 75 evaluable GC rounds, 13 of 33 flagged rounds were won (39%), compared with 27 of 42 unflagged (64%). Ten first fights occurred at a flagged spot and GC lost all ten rounds. The comparison is post-hoc and the rounds share matches. Use those ten as a VOD queue.

**The VCT opening-duel interpretation reverses.** Under historical cutoffs the opening-duel win rate is 7/20 (35%) at expected positions and 48/103 (47%) at surprise positions, Fisher p = .462. Withdraw the earlier VCT recommendation. Across both teams, the stricter median lead was 7.9 seconds in 95 flagged rounds with recorded first contact.

The browser self-scout tab compares against the selected pack's other series. The time-ordered analysis is a separate offline evaluation.

## Original retrospective method

- **Route:** Cloud9's real attacker positions in each attack round, causal (never interpolated into the future), up to the round's first fight.
- **Opponent knowledge:**
  - The defending team's rounds on that map from series that started **before** the match. Latest 60; at least 15 required, otherwise abstain.
  - The sightline graph is learned from **gunfire only**, ignoring the first 2 s of each round (spawn wallbangs), from all rounds **except any Cloud9 series**. This fixed map graph can include later neutral series, so the self-scout analysis is retrospective.
- **Flag:** the first second at which at least 50% of classifiable historical rounds had a defender within 8 m of, or with an established sightline to, a Cloud9 player. At least 8 classifiable rounds are required, which is the product's abstention rule.

## Coverage

- **Cloud9 attack rounds:** 696.
- **Evaluated:** 388 (313 Cloud9, 75 Cloud9 GC).
- **Abstained:** 308, because the opponent had fewer than 15 earlier defensive rounds on that map. Dry Run says so instead of guessing.

## The headline from v1 did not survive

An earlier run (model v1) learned sightlines from all damage, including abilities that travel over walls. It found that flagged routes won the opening duel more often (50% vs 38%, p = 0.018), and that surprise first fights went badly (33% opening duels won).

After fixing the sightline bug, **that pooled result is gone.** It is reported here because dropping it quietly would be dishonest.

**Planned split (pooled, both teams): route flagged at any time before the first fight.** 135 of 388 rounds were flagged, a median **8.7 s before the real first fight** (IQR 3.0–24.7 s).

| Outcome for the Cloud9 team | Flagged (135) | Not flagged (253) | Fisher p |
|---|---|---|---|
| Round won | 55% [46–63%] | 53% [47–59%] | 0.83 |
| Opening duel won | 48% [39–56%] | 42% [36–48%] | 0.28 |
| Spike planted | 78% | 74% | 0.54 |

Pooled, crossing ground the opponent historically watched does not predict the outcome. The flag-by-0:15 definition gives the same picture (all p ≥ 0.50).

## What does show up: the two Cloud9 teams behave in opposite ways

These splits were added **after** seeing the pooled result. They are exploratory: about 20 tests have now been run, and none passes a Bonferroni correction (threshold about 0.0025).

| | Cloud9 (VCT), 313 rounds | Cloud9 GC, 75 rounds |
|---|---|---|
| Rounds flagged | 102 (33%) | 33 (44%) |
| Round won: flagged vs not | 60% vs 51% (p = 0.18) | **39% vs 64% (p = 0.038)** |
| Opening duel won: flagged vs not | 50% vs 40% (p = 0.11) | 42% vs 50% (p = 0.64) |
| First fights at a spot the history did **not** show watched | 84 of 123 (68%) | 17 of 27 (63%) |
| Opening duel won: first fight at an expected vs a surprise spot | 54% vs **40%** (p = 0.18) | 10% vs 24% (n = 27) |
| Round won: first fight at an expected vs a surprise spot | 62% vs 48% (p = 0.18) | **0 of 10** vs 9 of 17 (p = 0.009) |

The Cloud9 GC direction was the same in v1 (47% vs 63%) and v2 (39% vs 67%), so it is not an artefact of the sightline changes.

## What a coach can take from this

1. **Cloud9 GC: test executes before running them into watched ground** (hypothesis).
   - GC won 39% of rounds whose route crossed ground the opponent's history watched, against 64% otherwise.
   - In 10 rounds the first fight happened exactly where the history said a defender would be. GC won none of them.
   - Small samples and post-hoc. It is a reason to review those rounds in VOD and to compare alternative plans in Dry Run before the match, not a proven rule.
2. **Historical VCT hypothesis, withdrawn after the time-ordered check above.**
   - Two thirds of first fights came from spots the opponent's history did not show as watched.
   - Cloud9 won 40% of those opening duels, against 54% when the fight was where the history expected it (p = 0.18: weak).
   - Review individual rounds. The directional comparison depends on graph vintage.
3. **Flags come early enough to act on.** The median flag comes 8.7 s before the real first fight: enough time in a plan to add utility or change timing on the marked segment.
4. **What not to conclude.**
   - This is observational. A flagged route is not "bad", and an unflagged one is not "safe".
   - Missing positions are treated as unknown, never as safe; 308 of 696 rounds could not be judged at all.

## In the product

The **Self-scout** tab does this analysis for one opponent and map at a time, in local GRID mode. It replays our own past attack rounds against the opponent's history (excluding the same series; the sightline graph excludes our own series), shows which were expected or surprise contacts, and loads any round as an editable plan to try alternatives.
