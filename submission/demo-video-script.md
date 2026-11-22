# Demo video: script and production notes

**File for YouTube:** `../submission-real/demo-video.mp4`, kept outside the repo because real-data media go to Devpost and YouTube only. The repo's `submission/demo-video.mp4` is the earlier synthetic-data cut (2:38). Real cut: 2:54, 1920×1080, 30 fps, H.264 with AAC narration. A soft English subtitle track is embedded, and the same captions are burned into a band under the picture. `submission/demo-video.srt` is for upload to YouTube.

**Footage:** the real application running on **real GRID data**: Cloud9 GC's playoff opponent SwimTrek Blue on Lotus, Game Changers NA 2026, recorded frame by frame from Chromium.
- **Licence:** GRID's licence §4(b) allows showing outputs in hackathon demos and the submission, and the organizers confirmed derived and per-event data may be shown.
- **Data:** the packs are served by the local dev server during capture and never committed.
- **Wrapper:** captions, title cards, zooms and a click indicator come from a wrapper page around the unmodified app (`tools/video/director.html`).
- **No third-party material:** no match footage, Riot art, logos or music. Narration is the macOS "Samantha" voice.

**Rebuild:** `bash tools/video/make-real.sh`, which needs the local GRID packs and writes to `../submission-real/`. `bash tools/video/make.sh` renders the earlier synthetic-data cut instead.

**Accuracy:** the Operator numbers in the narration are read from the pack at build time. Every other number is on screen at that moment, or in `docs/VALIDATION_REPORT.md` and `docs/DATASET_AUDIT.md`.

| Time | Scene | On screen | Narration |
|---|---|---|---|
| 0:00 | Hook | The real Lotus floor plan (drawn from player positions) with SwimTrek Blue's Operator holder positions; title card. | Cloud9 Game Changers meet SwimTrek Blue in the playoffs. What does their defence actually do on Lotus? |
| 0:10 | Dry Run | Title card, then the judges' mode workspace; the camera zooms to the scout panel. | Dry Run scouts an opponent's defence from official GRID match data, then stress-tests your plan against it. This is real Game Changers 2026 data, in the judges' mode. The public demo runs on synthetic rounds. |
| 0:28 | Operator profile | Scout tab: Operator in 16 of 44 rounds (36%), CHAROD on Chamber 11 of 44, holder positions for 0–20 s, then 20–40 s. | SwimTrek Blue had an Operator in 16 of their last 44 defensive rounds on Lotus. CHAROD, on Chamber, held it in 11 of them. The map shows where holders stood in the first twenty seconds, and later in the round. |
| 0:49 | Utility spots | Utility spots with "N of M rounds", the usual player and timing; one spot selected on the map. | Utility next. Each spot counts the distinct rounds it was used in, with the usual player and timing. Positions are cast spots with their aim, because no feed records where utility lands. |
| 1:06 | Build the plan | Self-scout: a real Cloud9 GC attack round on Lotus (vs HIMMERS, 2026-09-02, round 16) loaded as an editable plan; a 3 s hold added. | Now the plan. Load a real Cloud9 Game Changers attack round on Lotus as an editable plan, and adjust its timing. |
| 1:23 | Stress test | Run stress test: "Against their tendencies" reports an Operator holder's line crossed in 5 of 16 rounds; the read shows "Possibly seen by 0:06" (9 of 16, CI 33–77%) with the 24–81% missing-position range. | Run the stress test. Dry Run checks the plan against their habits, Operator lines crossed and placed utility passed, round by round, alongside every recorded defensive position. |
| 1:42 | Explainable evidence | Evidence tab: a real SwimTrek Blue defensive round replayed on the map. | Every number opens into evidence. Select a round, and the map replays it, with the defender and the timing. |
| 1:57 | Improve the plan | Duplicate, one player slowed to walking pace, compared on the same rounds: no detectable difference (shown as recorded). | Duplicate the plan, slow one player down, and compare both on the same rounds, at the same moments. |
| 2:12 | Validated on real data | Card with the validated numbers: +1.3% (95% CI 1.1–1.5%) on 409 held-out series, 13 of 14 map-folds, 1.5 M casts read, about 50% of defender-seconds unobserved and shown as unknown. | Can you trust it? On four hundred nine held-out professional series in date order, the route model improved first-contact log loss by one point three percent over the opponent's own timing, and won thirteen of fourteen map folds. |
| 2:31 | Built with IntelliJ IDEA | Card listing the IntelliJ IDEA work (run configurations, test runners, debugger, inspections, refactoring through the IDE's MCP server). Owner-captured IDE screenshots appear here when present. | Dry Run was built in IntelliJ IDEA: shared run configurations, the test runners, the Python debugger, inspections and refactoring. The IDE's own test run caught a bug the command line had hidden. |
| 2:45 | Closing | Logo, tagline, dryrun.hayaix.tech and the repository. | Dry Run. Test tomorrow's strategy against yesterday's opponents. |

## Upload checklist (owner)

1. Upload `../submission-real/demo-video.mp4` to YouTube as **Public**. Title: "Dry Run: scout their defence, stress-test your plan (Cloud9 × JetBrains hackathon 2026)".
2. Add `../submission-real/demo-video.srt` as English subtitles, and use `../submission-real/video-thumbnail.png` as the thumbnail.
3. Paste the link into the Devpost form and into `submission/devpost-description.md`.
