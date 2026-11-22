# Demo video: script and production notes

**File:** `submission/demo-video.mp4`. 2:38, 1920×1080, 30 fps, H.264 with AAC narration. A soft English subtitle track is embedded, and the same captions are burned into a band under the picture. `submission/demo-video.srt` is for upload to YouTube.

**Footage:** the real production build with its synthetic demo packs, the same build that is deployed at https://dryrun.hayaix.tech, recorded frame by frame from Chromium. Captions, title cards, zooms and a click indicator are added by a wrapper page around the unmodified app (`tools/video/director.html`). No match footage, game art, logos or music are used. Narration is the macOS "Samantha" voice.

**Rebuild:** `bash tools/video/make.sh` (see `tools/video/README.md`).

**Accuracy:** every number spoken or shown appears in the app at that moment, or in `docs/VALIDATION_REPORT.md` and `docs/INSIGHT_C9.md`. The video says that the demo runs on synthetic rounds and the research on licensed GRID data.

| Time | Scene | On screen | Narration |
|---|---|---|---|
| 0:00 | Hook | Real map in density mode, zoomed, with the timeline playing; title card over the side panel. | Your opponent has patterns. Your strategy has assumptions. What if you could test those assumptions before match day? |
| 0:09 | Dry Run | Title card, then the workspace; the camera zooms to the "SYNTHETIC DEMO DATA" label. | This is Dry Run, a between-match preparation tool for coaches. You draw an attack plan, and Dry Run replays it, second by second, against the opponent's real defensive rounds. The public demo runs on synthetic rounds. The research behind it ran on licensed GRID match data. |
| 0:28 | Build a strategy | Opponent switched and back, **New** plan, five waypoints for P1, **+ Player**, four for P2, a waypoint dragged, **Hold +3 s**. The read updates on every edit. | Pick the opponent and the map. Click to place waypoints, and the timing follows each player's pace. Add a second player, drag a waypoint to adjust the route, and add a hold. Every edit is re-evaluated instantly. |
| 0:49 | Stress test | The prepared long-lane rush is selected and **Run stress test** plays the timeline to 0:10. The camera zooms to the headline, the interval and the missing-position range, then to the shaded unresolved bars in the timeline. | Now stress-test a prepared execute. The timeline plays to the first moment a defender was within eight metres of the route, or held a line that fights here are repeatedly fought from. Ten seconds in: twenty-one of twenty-four classifiable rounds. Missing positions get their own range, and an unobserved defender never counts as safe. |
| 1:11 | Explainable evidence | The **Evidence** tab: a caught round is replayed on the map with its defender and encounter line; then the **Unclear** group. The Clean count is shown as recorded (0 for this plan). | Every number opens into evidence. Caught rounds show which defender saw the route, when, and in which match. Select one, and the map replays that round. Rounds that stayed clear with every defender observed count against the warning, and unclear rounds are listed, not guessed. |
| 1:30 | Improve the plan | **Compare with → B slow default, late hit**: verdict, the paired table (13 vs 45 rounds) and the McNemar note; a disagreeing round is replayed. | Then improve the plan. A slower default to the other site, judged on the same rounds at the same moments, was caught in thirteen rounds instead of forty-five. An exact McNemar test covers the rounds where they disagree. Open one to see the counterexample. |
| 1:49 | Validated on real data | Card with the validated numbers: +1.3% (95% CI 1.2–1.5%), 13 of 14 map-folds, Cloud9 GC 39% vs 64% (exploratory) and 0 of 10. | Does it hold up? On four hundred thirty-five held-out professional series, ordered by date, the route model improved first-contact log loss by one point three percent over the opponent's own timing. For Cloud9's Game Changers roster, routes through watched ground won thirty-nine percent of rounds, against sixty-four percent otherwise. An exploratory review queue, not a rule. |
| 2:14 | Built with IntelliJ IDEA | Card listing the IntelliJ IDEA work: run configurations, test runners, debugger, inspections and refactoring. If owner-captured IDE screenshots exist, the first two appear here. | Dry Run was built in IntelliJ IDEA: shared run configurations, the test runners, the Python debugger, inspections and refactoring. The IDE's own test run caught a bug the command line had hidden. |
| 2:29 | Closing | Logo, tagline, **dryrun.hayaix.tech** and the repository. | Dry Run. Test tomorrow's strategy against yesterday's opponents. |

## Upload checklist (owner)

1. Upload `demo-video.mp4` to YouTube as **Public**. Title: "Dry Run: stress-test your strategy before match day (Cloud9 × JetBrains hackathon 2026)".
2. Add `demo-video.srt` as English subtitles, and use `video-thumbnail.png` as the thumbnail.
3. Paste the link into the Devpost form and into `submission/devpost-description.md`.
