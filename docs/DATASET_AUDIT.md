# GRID dataset audit (2026-11-22)

This audit checks the official starter dataset against Dry Run's pipeline. Every figure below comes from real records, read locally, on 2026-11-22, after pulling the organizers' update "Handle partial seriesState and multi-session feeds". Licence terms are quoted from `LICENSE.md` and from organizer answers in the Cloud9 Discord.

## 1. Inventory

| Part | Content |
|---|---|
| `val/` | 857 VALORANT series feeds (zstd JSON Lines, one envelope per line); 2,081 games |
| `val-ability-supplements/` | 856 files; 1,516,833 ability casts with caster 3D position, aim and velocity |
| `meta/` | `games.csv` (map, patch, scores, winner, sides, and since today `session` and `session_valid`), `rosters.csv`, `teams.csv`, `players.csv`, `characters.csv`, `tournaments.csv` |
| Dates | 2025-01-16 to 2026-09-03 |
| VCT Americas | 2025 only (Kickoff, Stage 1, Masters Toronto, Stage 2); the last match is 2025-08-31. **No VCT 2026** |
| Game Changers | 2025 and 2026 in every region; the latest is GC NA Split 2 2026 (2026-09-03) |
| Cloud9 | 45 games, all 2025 |
| Cloud9 GC | 21 games, all 2026: Lotus 7, Haven 4, Summit 3, Pearl 2, Split 2, Sunset, Abyss, Ascent |
| Maps | Haven 419, Lotus 338, Split 233, Ascent 190, Pearl 182, Bind 140, Sunset 139, Icebox 119, Fracture 94, Corrode 85, Breeze 80, Abyss 56, Summit 3 |
| Invalid series | 39 VALORANT series end with `valid: false`, including both two-session files (`2855006`, `2890336`). None involve a Cloud9 team |

## 2. Schema: what a record actually holds

| Element | Fields (as verified) | Precision and limits |
|---|---|---|
| Envelope | `occurredAt` (ms, UTC), `sequenceNumber`, `seriesId`, `events[]` | Restarts at 1 in a second feed session |
| Event | `type`, `actor`, `target`, `action`, `seriesState`, `includesFullState` | About 35 event types per series: damage, kill, ability use, plant and defuse, round and freeze-time markers, item pickups and drops, ultimate orbs, revives |
| Partial state (`includesFullState: false`) | Usually the current game; **all ten players with `position`, `money`, `loadoutValue`, `netWorth`, `abilities`**; rarely `inventory` (176 of 5,026 partial states in one series, never all ten) | Positions are 2D game units (cm); they change only when an event updates them |
| Full state (`true`) | Complete series, game, team and player state, including every player's `inventory` (weapons, shields, spike) | Only at round start, buy end, round end, plants and timeouts (319 of 5,345 states in one series) |
| Kill and damage | Actor and target positions; weapon via `weaponKills` / `damageDealtSources` | Ability damage is listed under the ability's name |
| Ability use | Ability id (`target.id`), the caster's 2D position (it can lag the true cast position by several metres) | Joined to the supplement by `grid_event_id` |
| Supplement | Interpolated caster position (x, y, z), aim vector, velocity, slot, quality (98.8% `ok`) | Sampled at 5 Hz; **1 Hz in VCT Americas 2025**. **No landing spot** for any ability |
| Plant | Planter position and time | No site label; sites must be inferred from where plants happen |

## 3. Utilisation: available, used, useful

| Data | Before this audit | Now | Notes |
|---|---|---|---|
| Positions from every event | ✅ | ✅ | Partial states carry all ten positions, so nothing is lost |
| Damage and kill lines (sightline graph) | ✅ gunfire only | ✅ | Ability damage and spawn wallbangs stay excluded |
| Round markers, winner, first contact | ✅ | ✅ | |
| Ability casts | Only to exclude ability damage | ✅ per cast: ability, caster, time, supplement position and aim | 99.3% of casts in a checked GC 2026 series joined the supplement |
| Inventory (Operator) | ❌ | ✅ Operator windows from full states | Held from the buy until death or round end (assumption, documented) |
| Operator kills | ❌ | ✅ with killer and victim positions | |
| Economy (`loadoutValue`) | ❌ | ✅ team loadout at buy end, stored in packs | Not yet used as a filter |
| Planter position | ❌ | ✅ marks sites on the scout map | |
| Player names | ❌ | ✅ in packs (`meta/players.csv`) | |
| `valid` flag | ❌ | ✅ invalid series excluded from packs | |
| Two feed sessions | ❌, then rejected | ✅ the final session kept | GRID marks both of those series invalid, so they are now excluded anyway |
| Revives, ultimate orbs, defuse checkpoints | ❌ | ❌ | Low value for pre-match scouting |

**Are 2026 matches skipped?** No. All 2026 series import, and the Cloud9 GC packs run to August 2026. Only Cloud9 (VCT)'s packs stop at 2025-08-31, because the dataset has no VCT 2026.

**Do any files fail to import?** None: all 857 pass feed validation. The two-session files are handled, and both are invalid.

## 4. Missing data and coverage

- **Positions refresh only when an event touches a player.** About two-thirds of position values in partial states repeat the previous value. Fresh-position coverage of defender-seconds is about 47% (bracketed by snapshots) and 43.5% when requiring a changed position; it is 69% near fights and 31% away from them.
- **Full states cannot raise this:** they are rare and carry the same positions.
- **The supplement adds the caster's precise position at each cast**, which the pipeline now uses for utility. It adds no positions for players who are not casting.
- So "about half of defender-seconds unobserved" is a **property of the data**, not of our pipeline. Dry Run keeps treating those seconds as unknown, never as safe.
- **Utility landing spots are not recorded.** Placeables (trapwire, alarm bot, nanoswarm, turret, spycam) are shown at the cast position with the aim direction, labelled as such.
- **The Operator is observed at buy end, plants and round end.** Mid-round swaps are visible only through rare partial inventory updates.

## 5. Feature support (exact fields, limits)

| Feature | Fields | Limit |
|---|---|---|
| Opponent Operator profile | Full-state `inventory`, positions, kill weapon | Holding is inferred between full states |
| Placeable-utility spots and timing | Supplement position, aim, ability, time; `actor.id` → agent, name | Cast spot, not landing spot |
| Defensive setups | Defender positions per second (fresh only) | About half unobserved in quiet holds |
| Round replay | Per-second positions, contacts, plant | Missing positions are shown as unobserved, not interpolated |
| First-contact analysis | First cross-team damage or kill | Validated: +1.3% log loss over opponent timing |
| Route stress test | The above plus the learned sightline graph | Defenders reacted to other attacks (counterfactual limit) |
| Agent-specific behaviour | `character` in full states and rosters | Small samples per opponent, agent and map |
| Cloud9 insights | Cloud9 GC 2026 rounds (75 evaluable attack rounds) | Exploratory; see `INSIGHT_C9.md` |

## 6. Licensing

| Use | Allowed? | Source |
|---|---|---|
| Process locally, build packs | ✅ | `LICENSE.md` §2: "analyze, transform and create works based on the Data, solely to build, test, demonstrate, submit and have judged a Project" |
| Commit data or derived extracts to GitHub (public or private) | ❌ | §3(a), and the README: "Don't commit any data files (or decompressed or extracted copies)" |
| Show results, statistics and charts to judges, in demos and in the submission video | ✅ | §4(b) |
| Serve GRID-derived statistics and per-event data on the live deployment | ✅ per the organizers | Cloud9 Discord, 2026-11-21 and 2026-11-22 (Julien C., Sky's The Limit Support): the real files were provided so entrants can serve derived statistics and insights for the hackathon, and "you may show per-event data". Discord advice does not formally modify the rules |
| Use after the hackathon | ❌ | §2 and §5 |
| Riot map and agent art | Only in compliance with Riot's developer policies | Organizer answer; Riot's developer policies list Data Dragon and the Press Kit (Data Dragon has no VALORANT assets) |

**What Dry Run does:**
- The real packs are served only from the Lightsail server, behind the judges' login (stricter than required), and never committed.
- The public site uses synthetic packs.
- The video shows real outputs, as §4(b) allows.
- No Riot artwork is used: maps are drawn from player positions, with names as text.
