# A data-backed insight for Cloud9: self-scouting with Dry Run

Script: `research/insight_c9.py`, run on the licensed GRID data locally (run 2026-11-21). Only aggregate numbers appear here.

## Question

In Cloud9's real attack rounds, suppose Dry Run had been run **before each match**, using only what was knowable then. Would it have flagged the routes Cloud9 actually took? And did those rounds go differently?

## Method (no hindsight)

- **Route:** Cloud9's real attacker positions in each attack round, causal (never interpolated into the future), up to the round's first fight.
- **Opponent knowledge:**
  - The defending team's rounds on that map from series that started **before** the match. Latest 60; at least 15 required, otherwise abstain.
  - The sightline graph is built from all rounds **except any Cloud9 series**.
- **Flag:** the first second at which at least 50% of fully observed historical rounds had a defender within 8 m of, or with an established sightline to, a Cloud9 player. At least 8 fully observed rounds are required, which is the product's abstention rule.

## Coverage

- **Cloud9 attack rounds:** 696.
- **Evaluated:** 388 (313 Cloud9, 75 Cloud9 GC).
- **Abstained:** 308, because the opponent had fewer than 15 earlier defensive rounds on that map.

## Results

**Confirmatory split (planned): route flagged at any time before the first fight.**
- **How often:** 194 of 388 rounds were flagged. Flags came a **median 8.9 s before the real first fight** (IQR 3.1–26.0 s).

| Outcome for Cloud9 | Flagged (194) | Not flagged (194) | Fisher p |
|---|---|---|---|
| Round won | 58% [51–65%] | 49% [43–56%] | 0.10 |
| Opening duel won | **50% [43–57%]** | **38% [31–45%]** | **0.018** |
| Spike planted | 78% | 73% | 0.35 |

Six tests were run in the planned splits (3 outcomes × 2 flag definitions). With a Bonferroni threshold of 0.0083, **none is significant on its own**.

**Post-hoc checks (added after seeing the result; exploratory):**

| Check | Opening duel won | Round won |
|---|---|---|
| Ignore flags in the first 5 s | 48% vs 40% (p = 0.15) | 58% vs 51% (p = 0.22) |
| First fight at an **expected** spot (≥ 50% exposure at that second) vs a **surprise** spot (< 50%), n = 150 | 47% vs **33%** (p = 0.13) | 56% vs **41%** (p = 0.10) |

**By team:**
- Cloud9 (VCT) won 62% of flagged rounds against 47% of unflagged rounds.
- Cloud9 GC went the other way: 47% against 63%, from 75 rounds.

## What a coach can take from this

1. **Hypothesis: surprise contacts are Cloud9's weak spot.**
   - When the first fight came from a position the opponent's history did *not* show as watched, Cloud9 won the opening duel 33% of the time and the round 41%.
   - When the fight was where the history said a defender would be, the figures were 47% and 56%.
   - The direction holds in every definition tried, but the evidence is suggestive, not conclusive.
   - The rounds are listed in Dry Run's evidence view, which is where to review them in VOD.
2. **Flags come early enough to act on.** A flagged route is flagged about 9 s before the real first fight. That is enough time in the plan to add utility or change the timing on the marked segment.
3. **What not to conclude.**
   - This is observational: a flagged route is not "bad". Cloud9 often *chose* to fight into known positions and did well.
   - The Cloud9 GC sample is small and points the other way.

## Product consequence

- The comparison view already judges two plans on the same moments.
- A natural next feature is a **self-scout tab**: replay Cloud9's own past executes against an upcoming opponent's history and list the surprise-contact rounds for review. It uses the same model and data.
