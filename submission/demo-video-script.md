# Recorded submission video

The final local cut is [dry-run-demo.mp4](dry-run-demo.mp4), with English narration and an embedded subtitle track. [demo.srt](demo.srt) supplies timed narration and uploadable captions. The first minute records the redesigned synthetic application in Chromium. It opens the guided demo and runs the real stress test before inspecting a historical replay. The final cards present aggregate research and the documented IntelliJ workflow. No local match frames appear in the video.

The recording sequence is reproducible with `cd web && RECORD_DEMO=1 npx playwright test e2e/record.spec.ts`. The earlier storyboard below is an alternative longer cut.

# Demo video package (target 2:45, hard limit 3:00)

**Title:** Dry Run — rehearse your VALORANT execute against the opponent's real rounds

**Thumbnail:** the map with a two-player route turning from green to red. Large text: "Will they see you coming?" Label synthetic footage explicitly.

**YouTube description:**
> Dry Run lets a VALORANT coach draw an execute and replay it against every round in which the opponent defended that map. You see how often their defenders already had eyes on your route, with confidence intervals and the exact rounds behind every number. It was built for the Cloud9 x JetBrains Sky's The Limit 2026 hackathon (Category 1). Validated out of sample on 435 unseen pro series. Repo: … Live demo: …

**Recording setup**
- Browser at 1600×1000, OBS at 60 fps, the app in full screen, cursor highlight on.
- Voice-over recorded separately and normalised to -16 LUFS.
- No copyrighted music. Use a royalty-free bed or none.

## Data rules for the video

- Scenes **2–7** use the public synthetic demo.
- Scene **8** may show the local GRID mode only briefly, with aggregate views. **Ask the organizers first** whether real-data frames may appear in a public YouTube video. If unsure, cut scene 8 and keep scene 9's numbers, which are aggregate validation results.

## Storyboard and script

| # | Time | Screen | Narration | Caption |
|---|---|---|---|---|
| 1 | 0:00–0:12 | Whiteboard-style map; a drawn route; a VOD scrubber flickering | "Every week a coach draws the execute and then scrubs hours of VOD to see whether it survives the opponent's setups." | *Does our plan walk into their defense?* |
| 2 | 0:12–0:25 | Dry Run first screen, prepared plan loaded | "Dry Run turns the plan itself into the question. This is the opponent's map, rebuilt from where their players actually stood." | *Your plan is the query* |
| 3 | 0:25–0:50 | Scrub to 0:10. The ribbon turns red; defender dots appear; the headline reads "Likely seen by 0:10" | "Second by second, it replays our route against every round they defended here. By 0:10 a defender already had eyes on this lane in 21 of 24 fully observed rounds." | *21 of 24 rounds · 95% CI 69–96%* |
| 4 | 0:50–1:15 | Evidence tab → click the top round → single-round replay with "Warden" highlighted | "Every number opens the rounds behind it. Here is one of them: their sentinel, already holding the lane." | *Caught · Clean · Unclear* |
| 5 | 1:15–1:40 | Compare with "B slow default" → verdict, McNemar table, disagreeing rounds | "Plan B, a slow default to the other site: judged on the same rounds and the same moments. Caught far less often. One exact test, and it says what it is: history, not a guarantee." | *Same rounds, same moments* |
| 6 | 1:40–1:58 | Click New, draw a two-player plan, drag a waypoint, double-click to hold | "Draw your own: up to five players, pace, holds, undo. It all recomputes instantly in the browser." | *Draw · drag · hold · undo* |
| 7 | 1:58–2:15 | Read panel: grey seconds, missing-data note, patch freshness card | "When the data is silent, Dry Run says so. Unobserved defenders never count as safe. Evidence from before a game-changing patch is flagged." | *No evidence → no number* |
| 8 | 2:15–2:25 | (Optional, organizer approval) Local GRID pack: a C9 opponent on Split | "With the official GRID data it runs locally on real Cloud9 opponents." | *Local GRID mode* |
| 9 | 2:25–2:40 | VALIDATION table: +1.3% (1.2–1.5%), 435 unseen series, 13 of 14 map-folds positive | "We tested it out of sample on 435 unseen series. It beats the opponent's own timing on almost every map, by a small, honest margin." | *Out of sample · no look-ahead* |
| 10 | 2:40–2:50 | JetBrains IDE with the repo, tests passing *(real footage only)* | *(Owner: describe the JetBrains tools actually used, matching docs/JETBRAINS.md.)* | *Built with JetBrains* |

**Cuts:** hard cuts between scenes, with 6-frame cross-fades only between scenes 1→2 and 9→10. Zoom into the side panel for scenes 3–5 (1.3× digital zoom).
