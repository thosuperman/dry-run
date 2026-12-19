# Devpost submission text: Dry Run

Copy each section into the matching Devpost field. Every figure here is traceable to `docs/VALIDATION_REPORT.md` or `docs/INSIGHT_C9.md`.

**Project name:** Dry Run

**Tagline:** Stress-test a VALORANT opening against an opponent's historical defensive rounds, with the evidence behind every number.

**Category:** 1 — VALORANT / Game Changers: Tactical Scouting, Utility Placement & Operator Profiler (own pro-tier scouting innovation)

**Links**
- Live demo: https://dryrun.hayaix.tech (synthetic data, no sign-in, works on desktop and mobile)
- Real GRID data for judges: https://dryrun.hayaix.tech/judges/ (login in the testing instructions): Cloud9 GC's 2026 opponents and Cloud9's 2025 opponents
- Repository: https://github.com/thosuperman/dry-run
- Video: *(YouTube link after upload)*
- AI-powered workflow story (bonus): https://github.com/thosuperman/dry-run/blob/main/submission/ai-workflow-case-study.md

---

## Elevator pitch

A coach has two opening plans and ten minutes to pick which one to review. Which segments run through positions the opponent has repeatedly defended?

In Dry Run you draw the execute: who goes where, at what pace, holding for how long. It is replayed second by second against the selected historical defensive rounds on that map. You see how often their defenders were close enough or had a repeated gunfire line to your route, with a confidence interval. You also see the exact rounds behind every number: rounds that would have caught you, rounds that stayed clean, and rounds where the data cannot tell.

## Inspiration

- Coaches draw executes on whiteboards and in strategy tools every week. Then they scrub VODs to check whether the plan survives the opponent's setups.
- The 2026 brief asks for tools that reduce manual VOD review and show evidence behind every tendency, explicitly not a chatbot.
- We flipped the usual direction: instead of a heatmap of the opponent, the coach's plan becomes the query. Sports analytics did this a decade ago (sketch-a-play systems in the NBA). The ggViz research system applied sketch queries to esports game states. Our contribution is a timed route comparison against one opponent, with explicit evidence gaps.

## What it does

- **Opponent scouting, with counts.** Pick an opponent and map, and see what their defence actually did:
  - **Operator profile:** how often they had an Operator (for example "16 of 44 rounds" for SwimTrek Blue on Lotus), who held it and on which agent, where holders stood in the first 20 seconds, 20–40 seconds or later, and their Operator kills.
  - **Utility spots:** placeable traps and cameras first, then smokes, recon and flashes. Each is grouped into spots with "N of M rounds", the usual player and agent, and the median timing.
  - Every number shows its denominator and date range, and opens onto the rounds behind it.
- **Tactical workspace.**
  - Floor plans are reconstructed from where pros actually stood, so no game art is used.
  - Up to five player routes with pace, start delay and holds. Zoom, pan and expand the map. Toggle observed defender density and inspect encounter links.
  - Drag, delete, undo/redo, keyboard shortcuts, and named plans saved per opponent.
- **Plan versus their habits.** The stress test leads with two checks against the scouted tendencies: whether the plan crosses an Operator holder's line or comes within 8 m of one ("in X of the N rounds where they had an Operator"), and whether it passes within 5 m of a trap or camera they had already placed.
- **Risk read.**
  - The route is coloured second by second by the share of the opponent's rounds in which a defender was within 8 m, or stood where fights on that map are repeatedly fought from with a line to that spot.
  - The read shows a Wilson interval for classifiable rounds and a separate range across eligible rounds with missing positions.
  - "Likely seen" appears only when the interval supports it.
- **Evidence explorer.**
  - Caught / no exposure in observed moments / unclear rounds with event, date, patch and result. Each row shows how many route seconds were fully observed; unobserved seconds and seconds after the round's own first fight are never counted as clear.
  - One-click replay of any round, highlighting the defender whose position triggered the exposure rule.
- **Plan A vs Plan B.**
  - Both plans are judged on the same rounds, at the same moments, over one stated time window; after an edit the panel says what changed.
  - Exact McNemar test at one pre-set horizon, and a list of the rounds where they disagree.
- **Patch awareness.**
  - Mechanical changes measured in the data itself. Example: fast initiator recasts dropped from about 45% to about 12% after patch 11.08.
  - Evidence from before a recorded change is flagged and can be filtered out.
- **Honest uncertainty.**
  - Unobserved defenders are never counted as safe.
  - Thin evidence produces "not enough evidence", not a guess.
  - Seconds beyond the validated window are faded.

## How we built it

- **Engine (Python):**
  - Streams the official GRID feeds into per-round tracks of all ten players.
  - Learns a map-wide sightline graph from real gunfire lines (ability damage and spawn wallbangs in the first two seconds are excluded). A cell pair counts as "established" once it has been fought across at least K times. K is chosen on a held-out slice.
  - Packages each opponent's latest 60 defensive rounds into a compact pack.
- **Web app (TypeScript, Vite, Canvas):**
  - Recomputes the full exposure model in the browser on every edit, in milliseconds.
  - A parity test proves the browser model matches the Python reference second by second.
- **Validation:**
  - Chronological, out-of-sample, on 409 unseen series (GRID's invalid series excluded). Defender knowledge comes only from earlier series, and attacker routes are causal.
  - Baselines: the opponent's own first-contact timing, and proximity alone.
  - Series-level bootstrap confidence intervals; calibration checked by decile.
- **Two data modes:**
  - A public synthetic demo: invented map and teams, with true line of sight.
  - A local GRID mode.
  - Restricted data is blocked from git by a pre-commit hook and CI, and from production builds by a build step and an end-to-end test.
- **Deployment:** the synthetic build is served by nginx on AWS Lightsail with HTTPS, a health check and atomic releases with rollback (`docs/DEPLOYMENT.md`).
- **JetBrains tooling:** built in IntelliJ IDEA Ultimate 2026.3, with 15 shared run configurations (dev server, browser debugging, Vitest, pytest, Playwright, the production and offline judge builds, the data pipeline and the research scripts).
  - IDEA's test runners, Python debugger, inspections, rename refactoring and VCS integration were used, much of it driven through the IDE's built-in MCP server by an AI coding agent working under review.
  - The IDE's Vitest run exposed a test-scoping bug that the command line had hidden.
  - Inspections led to 45 fixes in the first pass. A later rename refactoring removed 8 false warnings.
  - A debugger session confirmed that an unobserved defender is never treated as safe; another walked through a feed restart in the parser.
  - Details and evidence: `submission/jetbrains/`.

## Challenges we ran into

- **Missing data is not random.** GRID refreshes positions only when something happens, so about half of all defender-seconds are unobserved, mostly in quiet holds. A first comparison that dropped a round at its first gap threw away 47 of 48 rounds.
  - The fix came from a structural fact: observation depends on the round and the second, not on the plan. Judging two plans on exactly the same observed moments means blind spots hide both equally.
- **An early accuracy number was wrong.** Our first "4–6 second accuracy" figure used both teams' real positions from the same round. That is a detection check, not a forecast.
  - We rebuilt the evaluation without look-ahead and report the smaller, honest number.
- **No map geometry.** Sightlines had to be learned from where fights actually happened.
  - With too low a threshold the model fired at round start. The threshold is now tuned on held-out data.
  - Ability damage (mollies, darts) travels over walls, so it created sightlines that do not exist. Sightlines are now learned from gunfire only, and in self-scout the graph excludes our own series so a round is never judged with its own fights.
- **The data had a trap of its own.** Two of the 857 feeds contain an aborted session two days before the real match, with sequence numbers restarting at 1. Stricter feed validation exposed it.
  - The extractor now keeps only the final transmission. We re-ran the full benchmark: the log-loss difference was unchanged at four decimals, and the Cloud9 analysis came out identical.

## A data-backed insight for Cloud9

The analysis replays Cloud9's real attack rounds against each opponent's earlier defensive rounds, with no hindsight (388 rounds).
- **A result we had to retract:** our first run found that surprise contacts cost Cloud9 opening duels across both teams. After we fixed a sightline bug (ability damage over walls, and spawn wallbangs, were being counted as line of sight), the pooled effect disappeared. We report that openly.
- **Cloud9 GC:** routes through ground the opponent historically watched won 39% of rounds, against 64% otherwise (p = 0.038, uncorrected; one of about 20 looks). When the first fight came exactly where the history expected a defender, GC won 0 of 10.
- **Cloud9 (VCT):** opening-duel rates changed direction when the graph was restricted to earlier neutral matches. We withdrew the VCT tactical recommendation.
- **Lead time:** under the strict historical cutoff, median time from flag to real first fight was 7.9 seconds in 95 rounds.
- **Strength of evidence:** exploratory; nothing survives multiple-comparison correction. The rounds are one click away in the Self-scout tab for VOD review.

## Accomplishments we're proud of

- A consistent out-of-sample improvement on 13 of 14 map-folds: +1.3% log-loss (CI 1.1–1.5%) over the opponent's own timing, and +0.4% over proximity alone.
- The riskiest 10% of seconds see first contact 1.86× as often as average.
- When fixing a real bug made our numbers slightly worse, we shipped the fix and published both. When we found duplicated rounds in two feeds, we re-ran everything and published the comparison.
- Every number in the UI is traceable to specific rounds.
- An end-to-end test suite runs in a real browser, plus a build that cannot ship restricted data.

## What we learned

- Coaches need contradicting rounds as much as supporting ones.
- "Not enough evidence" is a feature.
- A small, honestly measured gain shown with its evidence beats a large number nobody can audit.

## What's next

- Model the opponent's defensive response with nearest-neighbour retrieval of rounds where attackers took similar paths.
- Utility-aware sightlines once landing data exists.
- Self-scouting mode: test the opponent's likely executes against C9's own defensive rounds.
- Evaluate the exported preparation brief in a timed session with a coach.

## What the GRID data can and cannot tell us

We audited the official dataset against real records (`docs/DATASET_AUDIT.md`):

- Every event carries all ten players' positions, but a position only changes when an event touches that player. About half of all defender-seconds are therefore unobserved, and Dry Run treats them as unknown, never as safe.
- Inventories are only complete at the buy, at plants and at round end. That makes "who bought an Operator" authoritative; holding in between is inferred until death or round end.
- Utility comes from the official ability supplement: 1.5 million casts with caster position and aim. No feed records where utility lands, so spots are cast spots, labelled as such.
- The dataset has VCT Americas only for 2025 (it ends on 2025-08-31). The Cloud9 story is therefore Cloud9 GC's 2026 season.

## Built with

Python, NumPy, zstandard, TypeScript, Vite, Canvas 2D, Vitest, Playwright, GitHub Actions, nginx, AWS Lightsail, Let's Encrypt, GRID esports data (local mode), JetBrains IntelliJ IDEA (run configurations, test runners, debugger, inspections, refactoring, MCP server).

## Methodology (short)

Claim tested: historical encounter risk along a coach-drawn route.

1. **Prediction unit:** one contact-free second of an unseen round.
2. **Target:** first cross-team damage in the next second.
3. **Inputs:** the route positions at that second, and the opponent's earlier rounds on that map, each used only before its own first contact.
4. **Models:** all share the same logistic calibration. The full model adds the share of observed historical rounds in which the route point was exposed.
5. **Results:** see the Accomplishments section, `submission/methodology.md` and `docs/VALIDATION_REPORT.md`.
6. **Not claimed:** round outcomes, counterfactual defender reactions, exact contact times.

## Demo instructions

The page opens with a one-line description of the tool and a note on why the public demo is synthetic (the real GRID data cannot be published).

1. Open https://dryrun.hayaix.tech and choose **Guided demo**. It loads a synthetic opponent and a prepared plan. Press **Next ▸** through five steps: run the stress test, inspect the evidence at the first exposure second, compare against a slower opening, replay a round where the two plans disagree, and **Download brief** (the one-page preparation brief).
2. Edit the **P1 start delay** or drag a waypoint. The result recalculates automatically, with a note in the status line. In **Compare**, the headline states the shared time window, and after an edit a box explains what changed (for example, why Plan B's sighted count moved when Plan A's timing moved the window).
3. Click **New** and draw your own route; add players with **+ Player**. In **Compare with**, pick a Plan B.
4. Press **?** for plain-English definitions (exposure, classifiable, unresolved, Density, Links) and the keyboard shortcuts.

**Real GRID data (judges only):** open https://dryrun.hayaix.tech/judges/ and sign in with the credentials in the testing instructions.

1. In **Opponent · map**, choose **SwimTrek Blue · lotus**. The **Scout** tab opens on their Operator profile; switch to **Smokes & walls** and click a spot to see where and when they placed it.
2. Open **Self-scout**, pick a Cloud9 GC round and choose **Load as plan**.
3. Choose **Run stress test**. The result leads with how the execute fares against SwimTrek Blue's Operator lines and traps, then the exposure read with its interval.
4. Open **Evidence** to replay a supporting round.
