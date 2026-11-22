# Product rescue audit and go/no-go (2026-11-22)

Written to challenge Dry Run, not to defend it. The evidence comes from the live site, the full GRID dataset, the official rules, and Riot's and GRID's terms, each checked on 2026-11-22.

## Decision: PIVOT to "Scout, then stress-test" (option B, focused)

Keep the validated route engine, but stop making it the whole product. Lead with what the Category 1 brief literally asks for and the data supports well: **placeable-utility and Operator scouting with hard counts**. Then let the coach test a plan against exactly those tendencies.

Make **real Cloud9 GC 2026 data** the judged experience, through a password-protected judges' mode and the demo video, which the GRID licence permits. Keep the public site synthetic and labelled.

Do **not** add official VALORANT map images, agent portraits or icons: Riot's terms do not permit them in an app like this (see the licensing section). Authenticity comes from the real data, drawn in original visuals.

---

## 1. Brutally honest product audit (live site and local GRID mode)

**What feels unrealistic**

- **The public demo looks invented.** It uses an invented map ("Synthetic Range") and invented teams ("Team Nimbus"). A judge who opens the link sees nothing recognisably VALORANT. The most authentic part of the project, real professional data, is invisible to anyone outside this machine.
- **There is no VALORANT context on screen.** No agents or compositions in the main view (they appear only inside evidence rows), no utility, no Operator, no economy, no sides or halves, no player names, and no sites or spawns on real maps.
- **Routes can go through walls.** Waypoints are free points and pace ignores geometry.

**What is hard to understand**

- **Jargon.** The vocabulary is a statistician's: "classifiable rounds", "unresolved", "established sightline", "exact McNemar test", "first-contact log loss". A coach has to learn our model before learning anything about the opponent.
- **The stress test runs before you press it.** The read panel is already full when the page opens, so the "Run stress test" button looks decorative.

**Mathematically valid but strategically meaningless outputs**

- **"Likely seen by 0:10" is almost always the answer.** In the synthetic demo, 30 of 30 self-scout rounds are flagged. On real NRG Lotus data, a route starting in the wrong spawn is "seen" at 0:00 in 52 of 56 rounds. A signal that fires for nearly every plan does not discriminate between plans.
- **"Seen" is a proxy.** It means a defender was within 8 m, or on a cell pair that gunfire has crossed K times. It does not mean anyone had vision.
- **The missing-position range is very wide.** Its median width is **41–43 percentage points** on qualified seconds (`VALIDATION_REPORT.md`). "44%–94%" is honest, but it rarely changes a decision.
- **The first-contact curve is too weak to act on.** It improves log loss by +1.3% over the opponent's own timing. That is real, consistent and validated, but on its own it is not something a coach acts on.
- **The p-values carry too much weight.** McNemar p-values on correlated rounds within a series are descriptive at best, and we present them prominently.

**Does the synthetic demo convincingly demonstrate the real engine?**

- The code path is identical, but the experience reads as a toy.
- The research (857 real series) is far more impressive than anything the public demo shows.

**Are we presenting technical complexity instead of tactical intelligence?**

- Yes. The headline numbers are about our model (intervals, log loss, McNemar), not about the opponent ("their Chamber holds an Operator on A Main in 37% of rounds").

## 2. Dataset coverage report (the full local GRID dataset)

| Fact | Value |
|---|---|
| VALORANT series / games | 857 / 2,078 (one series is invalidated by GRID) |
| Date range | 2025-01-16 to 2026-09-03 |
| VCT Americas | **2025 only**: Kickoff, Stage 1, Masters Toronto, Stage 2. The last match is **2025-08-31**. The dataset contains **no VCT 2026** |
| Game Changers | 2025 and 2026 in every region, through the GC NA Split 2 2026 playoffs (2026-09-03) |
| Cloud9 (VCT) | 45 games, all 2025, the last on 2025-08-30. Opponents: NRG 8, G2 7, Sentinels 7, MIBR 6, Leviatán 5 |
| **Cloud9 GC** | **21 games, all 2026**, the last on 2026-09-03. Opponents: :3, SEN Otters, HIMMERS (3 each); ROSO GC, FlyQuest Red, The Spiders, Revitalize GC, Los Chudeles, SwimTrek Blue (2 each). Maps: Lotus 7, Haven 4, Summit 3, Pearl 2, Split 2 |
| Maps (all games) | Haven 419, Lotus 338, Split 233, Ascent 190, Pearl 182, Bind 140, Sunset 139, Icebox 119, Fracture 94, Corrode 85, Breeze 80, Abyss 56, **Summit 3** (new; too little history) |
| Patches | 10.00 to 13.00; 2026 GC games are mostly 12.x |
| Movement sampling | 5 Hz in Game Changers; **1 Hz in VCT Americas 2025** (supplement README) |
| Ability supplement | **1,516,833 casts** with 3D caster position, aim and velocity; 98.8% `ok` quality; 92.5% joined to GRID events |
| Placeable utility in the supplement | trapwire 48.6k, cyber-cage 35.7k, spycam 33.8k, turret 22.3k, nanoswarm 18.7k, alarmbot 15.1k, razorvine 26.6k and others |
| Inventory | **Every event carries every player's inventory** in its full state snapshot (Operator, Vandal, shields, and so on), plus money and loadout value |
| Operator, GC NA 2026 (82 series, 4,044 rounds) | Operator held in 19.3% of team-rounds and used for 3.9% of kills. **SwimTrek Blue 37%** (CHAROD, Chamber), **Wadadaa 43%** (StarBound, Chamber), FlyQuest Red 23%, SEN Otters 18%, Cloud9 GC 19% |
| Plants | Planter position on every plant (no site label). Plant zones can be clustered from the data |

**Why the opponent packs stop in August 2025.** Only Cloud9 (VCT)'s packs do, because the dataset ends VCT coverage at Stage 2 2025. The pipeline is not the cause, and 2026 imports work: the Cloud9 GC packs already run to August 2026. By judging in January 2027, any VCT-side scouting is about 17 months old and two patch families out of date. **The Cloud9 scouting story must be Cloud9 GC 2026.**

**Is the pipeline discarding important events?**

- **Positions: no.** The feed contains no movement events, and positions arrive only on other events.
- **Everything else: yes.** It discards ability casts (used only to exclude ability damage from sightlines), inventories and the Operator, economy (money and loadout value), kill weapons (except for sightline filtering) and planter positions.
- **Those are exactly the signals the brief prioritises.**

**Can utility and Operator analysis be added reliably?**

- **Operator: yes, highly reliably.** Possession comes from authoritative inventory state, and positions come from the same event snapshots.
- **Utility: yes for where and when it was cast.** Landing spots are not recorded; the brief explicitly says exact landing reconstruction is not required. For placeables (trapwire, alarmbot, cyber-cage, nanoswarm, turret, spycam), the cast position plus aim is a close proxy for the deployment area. That is an inference and will be labelled as one.

**The best Cloud9 case study:** Cloud9 GC vs SwimTrek Blue in the GC NA Split 2 2026 playoffs (2026-09-01).
- SwimTrek Blue holds an Operator in 37% of rounds, second only to Wadadaa among GC NA 2026 teams with at least 400 rounds.
- The game is recent and on Cloud9 GC's core maps.
- Backups: SEN Otters and FlyQuest Red (60-round Lotus and Haven histories already packed).

## 3. Licensing inventory

| Source | Owner | Terms | Public site? | In GitHub? | Modify? | Verdict |
|---|---|---|---|---|---|---|
| GRID event feeds (`val/`) | GRID eSports GmbH and Riot Games | Hackathon licence: build, demonstrate and submit only. **§3(a)** no redistribution of the data "or any part or derivative", including on any website. **§4(b)** may show results, statistics, charts and other outputs to judges and organizers, and in hackathon demos and events | ❌ Not open to the public. ✅ **Judges-only access** and the demo video | ❌ Never | ✅ for the project | Use for the judged experience only |
| Ability supplement, `meta/` | Cloud9 Esports | Same licence | Same | ❌ | ✅ | Same |
| Official map images, agent portraits, ability and weapon icons | Riot Games | "Legal Jibber Jabber" §3 prohibits Riot IP (maps and icons are named) in games and apps without a written licence or a Riot API key. §5: no Riot logos or trademarks without a licence. The developer policies list Data Dragon and the Press Kit as usable assets, but **Data Dragon has no VALORANT assets**, and API products must be registered and audited | ❌ | ❌ | ❌ | **Do not use** |
| Community asset mirrors (unofficial VALORANT asset and callout APIs) | Riot IP, rehosted by third parties | Unofficial extractions; no grant beyond Riot's own terms | ❌ | ❌ | ❌ | **Do not use** (also excluded by your "no unofficial assets" rule) |
| Map, agent and ability **names as text** (from the GRID feed) | Riot (names) | Descriptive use of names that appear in the licensed data, with the required "not endorsed" notice already in the app | ✅ judges' mode; ✅ text in the video | ✅ as text in code that reads data | n/a | OK; no logos or stylised marks |
| Floor plans, plant zones, spawns and heatmaps **drawn by us from GRID positions** | Our own rendering of licensed data | Original visuals, but they are derivatives of GRID data | ❌ public; ✅ judges' mode and video | ❌ | ✅ | The authentic map, drawn legitimately |
| Synthetic map and packs | Ours (MIT) | — | ✅ | ✅ | ✅ | Public demo, labelled |

The hackathon rules also require that the video "must not include third party trademarks… unless the Entrant has permission". Names shown as data in the UI are low risk. Riot logos, key art and stylised marks are excluded.

**Owner action:** before going live, confirm with the organizers on Discord that a password-protected judges-only site showing GRID-derived outputs is acceptable. It matches §4(b), but it is worth a one-line confirmation.

## 4. Missing features (against the brief's "What judges look for")

| The brief asks for | Dry Run today |
|---|---|
| "Opponent A most often (60%) uses their Sentinel utility at Point (X, Y) on Map B" | ❌ No utility at all |
| "Team C's primary Operator player holds aggressive angles at Location D, 80% between 0–20 s" | ❌ No Operator profiling |
| Filters by opponent, map, player, agent, composition, patch, side, weapon, ability | Partly: opponent, map, recency, outcome and patch only |
| Heatmaps with frequency counts ("75/100 rounds") | Partly: density shows observed defenders, without counts per location |
| Evidence behind tendencies (sample size, rounds) | ✅ A strength |
| Anti-strat suggestions for Cloud9 | Partly: the route stress test is a form of this |
| Self-scouting | ✅ Exists (self-scout tab) |

## 5. Realistic coach-use scenarios

1. **The night before playing SwimTrek Blue on Lotus.**
   - Asks: where does CHAROD hold the Operator on defence in the first 20 seconds, and in how many of their last N rounds? Where do their trapwires and alarm bots go?
   - Today, Dry Run cannot answer either question.
   - After the pivot: two clicks, an answer with counts, and the rounds behind it.
2. **Choosing between two Lotus A executes.**
   - Asks: which one crosses their usual Operator angle and their usual trap spots?
   - This is where the route stress test becomes meaningful: it tests against named tendencies instead of a generic "exposure".
3. **Self-scouting before the playoffs.**
   - Asks: are Cloud9 GC's own trapwire spots and Operator angles predictable?
   - The same scouting view, applied to our own team.

## 6. Model credibility assessment

| Aspect | Assessment |
|---|---|
| Prediction reliability | Real but small: +1.3% log loss (CI 1.2–1.5%), 13 of 14 map-folds, 1.88× lift on the riskiest seconds, calibrated in deciles 2–10. No skill after 40 s |
| Actionability | Low as a stand-alone headline, because almost every route gets flagged early. Higher when tied to a named tendency (an Operator angle, a trap spot) |
| Counterfactual limits | Defenders reacted to other attacks. Unfixable with observational data; already disclosed |
| Missing defender movement | About half of defender-seconds are unobserved, which produces wide ranges |
| No map geometry | Floor plans and sightlines come from data, so they are approximate. Routes are not wall-aware |
| Temporal coverage | VCT ends August 2025 (stale by judging); Game Changers 2026 is current |
| Uncertainty | Shown everywhere; arguably too prominent for coaches |

## 7. The three directions

Scores are out of 5.

| | A. Keep the route stress test | B. Tactical intelligence: scout plus stress test (recommended, focused) | C. Pivot to utility and Operator scouting |
|---|---|---|---|
| Judging fit (Category 1 brief) | 2: answers neither example question | **5**: answers both, and keeps a differentiated anti-strat feature | 4: answers both |
| Coaching value | 2 | **4** | 3.5 |
| Dataset feasibility | 4 | **4**: inventory and supplement verified above | 4 |
| Differentiation | 4: novel, but weak output | **4**: blueprint coverage plus a plan-as-query test on real tendencies | 1.5: the blueprints are commoditised; many entries build exactly this |
| Three-minute demo impact | 2 | **4.5**: real Cloud9 GC opponent, counts, then the plan tested against them | 3.5 |
| Implementation effort | 0 days | About 3–4 days | About 2–3 days |
| Main risks | Judged as clever but not useful | Scope; licence question for judges-only hosting; Summit has too little history | A generic dashboard among many |

## 8. Implementation priorities (option B, in order)

1. **Data, about 1 day.** Extend the extractor and the packs to carry, per round:
   - **Utility:** ability, slot, agent, side, cast time since round start, cast position and aim (supplement casts with `ok` quality only).
   - **Operator:** holder, agent, holding windows, and positions from snapshots.
   - Kill weapons, planter positions, and economy (loadout value).
   - Tests for each new field.
2. **Scout view, about 1.5 days.** Per opponent and map:
   - a placeable-utility heatmap, with a time-bucket filter (0–20 s, 20–40 s) and "seen in N of M rounds" at any clicked spot;
   - an Operator profiler: possession rate, holders, holding positions by time bucket, and Operator kills;
   - filters for side, agent, player and patch;
   - every number with its denominator and date range.
3. **The stress test against tendencies.** Add "crosses their usual Operator angle in X of N rounds" and "passes a usual trap spot in X of N rounds" next to the existing exposure read. Lead with these and demote the model statistics to a details drawer.
4. **Judges-only real-data mode, about half a day.** nginx basic auth on the existing Lightsail instance, serving GRID-derived packs for Cloud9 GC's 2026 opponents. Credentials go in the Devpost testing instructions. No new paid resources. **Needs your approval and the organizers' confirmation.**
5. **Data-derived annotations.** Plant zones clustered from plants, spawns from buy-phase positions, map names. Labels for dataset limits ("VCT coverage ends 2025-08-31").
6. **Public synthetic demo.** Add synthetic utility and Operator events, so the public site shows the same features, labelled.
7. **Video and package.** Re-record around the real Cloud9 GC vs SwimTrek Blue scouting flow (allowed by §4(b)); update the Devpost text, screenshots and the case study.
8. **Later:** route snapping to walkable cells, and a coach-facing wording pass ("their defenders were close in X of N rounds").

**Rendering:** keep Canvas 2D. It already handles thousands of markers and smooth zoom and pan. A PixiJS or WebGL rewrite adds risk and no user-visible gain at this data size.

## 9. Updated demo narrative (about 2:50)

1. **0:00** Cloud9 GC plays SwimTrek Blue on Lotus in the playoffs. What do they do on defence? (Real 2026 data, judges' mode.)
2. **0:20** Operator profiler: CHAROD on Chamber holds an Operator in 37% of their rounds; here are the angles held in the first 20 s, with counts and the rounds behind them.
3. **0:50** Utility: their trapwire and alarm-bot spots by time bucket, "seen in N of M rounds".
4. **1:20** Draw our A execute. Stress test: it crosses their usual Operator angle in X of N rounds and a trap spot in Y of N.
5. **1:50** Revise: delay, or a different lane. Compare on the same rounds, and open the counterexample round.
6. **2:20** Why trust it: chronological validation on 435 held-out series, and every number traceable to rounds. Built in IntelliJ IDEA.
7. **2:40** The public demo uses synthetic data; the judges' link has the real data. Close.

## 10. Measurable success criteria

- A judge can answer both of the brief's example questions for a real Cloud9 GC 2026 opponent within **60 seconds** of opening the judges' mode.
- At least **4 real Cloud9 GC 2026 opponents × 2 maps** are packaged with utility and Operator layers.
- **Every** scouting number shows its numerator, denominator and date range.
- On real data, the stress test distinguishes at least **two plausible plans** by more than 20 percentage points on a tendency-based measure, instead of reporting "seen at 0:0x" for both.
- **Zero** GRID-derived data reachable without the judges' password; a test checks this.
- The video stays under 3:00, with at least 60% of screen time on real-data scouting.
- All existing tests stay green, and the new layers are covered by unit and end-to-end tests.

## 11. Go / pivot / no-go

- **PIVOT (option B, focused)**, as above.
- **NO-GO** on official Riot imagery and on any public exposure of GRID-derived data.
- **GO** on keeping the validated engine as the differentiator.
