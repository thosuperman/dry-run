# Methodology: how Dry Run turns a drawn plan into evidence

The short version for the Devpost "Methodology write-up" field. Full detail, including every intermediate result, is in [`docs/VALIDATION_REPORT.md`](../docs/VALIDATION_REPORT.md) (model) and [`docs/INSIGHT_C9.md`](../docs/INSIGHT_C9.md) (Cloud9 analysis).

## The coaching problem

Before a match, a coach has one or two attack plans and limited time. Checking whether a plan walks into the opponent's usual defence means scrubbing VODs by hand. Dry Run makes the plan itself the query: *in the opponent's past defensive rounds on this map, where would this route have been seen, how often, and in which rounds?*

## Data

- **Source:** official GRID VALORANT feeds supplied for the hackathon. 857 professional series and about 41,000 usable rounds, with player positions and every damage and kill event.
- **Limitation:** positions refresh only when something happens. About half of all defender-seconds have no fresh position, mostly during quiet holds. Missingness is therefore not random, and Dry Run never treats a missing defender as safe.
- **Licence:** the data is used locally during the hackathon only. Nothing derived from it is committed or served publicly. The public demo runs on invented synthetic rounds with a true line-of-sight model.

## Scouting: what their defence did (counts, not predictions)

For the selected opponent and map, every defensive round in view contributes:

- **Operator:** whether a defender had an Operator in the full state at the end of the buy phase, at a plant or at round end (GRID inventories). Holding is taken to run from the buy until that player's death or the round's end; this is an inference between full states. The profile reports rounds with an Operator out of rounds in view, holders by player and agent, holders' observed positions per time window (0–20 s, 20–40 s, 40 s+) and Operator kills.
- **Utility:** every ability cast from the official supplement: caster position and aim at the moment of the cast, ability, player and agent. Casts are grouped into spots about 5 m across, per ability. Each spot reports the number of **distinct rounds** it was used in, out of the rounds in view, plus the usual player and the median time. Placeable traps and cameras come first, as the Category 1 brief asks. No feed records landing spots, so these are cast spots.
- **Plan versus habits:** for a drawn plan, Dry Run counts the rounds where it crossed an Operator holder's established line, or came within 8 m of one, while they held it, and the rounds where it passed within 5 m of a trap or camera already placed.

## The exposure rule

For every second of the drawn route (positions follow each player's waypoints, pace, start delay and holds), each historical round is classified:

- **Exposed:** an observed defender is within 8 m of a route point, or stands in a cell that shares an *established sightline* with it.
  - An established sightline is a cell pair that real gunfire on this map has crossed at least K times.
  - Ability damage, which travels over walls, is excluded.
  - So is spawn wallbang spray in the first 2 s of a round.
  - K is chosen on a chronological slice of training data.
- **No exposure seen (at that second):** every defender is observed and none qualifies. Over a whole round this is reported as "No exposure in observed moments", with the number of fully observed route seconds behind it. It is never read as "the whole opening was clear": unobserved seconds and seconds after the round's own first fight or end are not judged.
- **Unresolved:** at least one defender is unobserved and none of the observed ones qualifies.

The read reports the exposed share of classifiable rounds with a 95% Wilson interval. It shows a separate range across all eligible rounds, from "every unresolved round was clear" to "every unresolved round was exposed". "Likely seen" requires the interval's lower bound to be at least 50%. With fewer than 8 classifiable rounds at a second, or fewer than 15 opponent rounds overall, Dry Run withholds the number and says why.

## Comparing two plans

Plan A and plan B are judged on the **same rounds at the same fully observed moments**, so blind spots hide both equally. An exact McNemar test runs once, at one pre-set horizon, on the rounds where the plans disagree. Every disagreeing round opens as a replay. The comparison is labelled observational: past defenders were reacting to other attacks.

## Validation (chronological, out of sample)

- **Prediction unit:** one contact-free second of an unseen round. **Target:** whether the first cross-team damage or kill happens within the next second.
- **Route:** the round's real attacker positions, strictly causal (no interpolation into the future).
- **Defender knowledge:** only the opponent's rounds from series that started earlier. The sightline graph and calibration come only from series before the fold's cut date.
- **Folds:** F1 evaluates 2025-07-15 to 2025-10-01 (109 unseen series). F2 evaluates from 2025-10-01 (326 unseen series).
- **Baselines:** the opponent's own first-contact timing (B1), and B1 plus proximity only (B2). All models share the same logistic calibration.

| Result (409 unseen series, GRID's invalid series excluded, 95% series-bootstrap CI) | Value |
|---|---|
| Log-loss skill vs the opponent's own timing (B1) | **+1.3%** (1.1 – 1.5%) |
| Log-loss skill vs proximity only (B2) | +0.4% (0.3 – 0.5%) |
| Treating missing defenders as unknown instead of safe | +0.5% (0.4 – 0.6%) |
| First-contact rate in the riskiest 10% of seconds | 1.86× the base rate (B1: 1.25×) |
| Map-folds where the model beats B1 | 13 of 14 |
| Calibration, deciles 2–10 | predicted and observed within 0.002–0.009 |

The gain is small and we present it that way. It is consistent across maps and folds, and the riskiest seconds are flagged almost twice as often as chance. Skill holds for 0–40 s and disappears after 40 s, so the app fades that part of the timeline. A re-run after removing two duplicated feed sessions left the headline log-loss difference unchanged at four decimals (`docs/VALIDATION_REPORT.md`, "Correction").

## A data-backed insight for Cloud9

The same rule was replayed on Cloud9's real attack rounds against each opponent's earlier defensive rounds (388 evaluable rounds, 308 withheld for thin history):

- **Cloud9 Game Changers:** rounds whose route crossed ground the opponent's history watched were won **39%** of the time, against **64%** otherwise (75 rounds, p = 0.038, uncorrected). In the 10 rounds where the first fight came exactly where the history expected a defender, GC won none.
- **Retracted:** a pooled effect from an earlier model version disappeared after a sightline bug was fixed. A Cloud9 VCT opening-duel pattern reversed under a stricter time-ordered check. Both retractions are published.
- **Strength:** exploratory and post-hoc; nothing survives a multiple-comparison correction. The Self-scout tab lists the rounds, so the finding is a VOD review queue, not a rule.

## What Dry Run does not claim

It does not predict round outcomes, does not model how defenders would react to a new plan, and does not run during a live match. It is between-match preparation built on historical data.
