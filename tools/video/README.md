# Demo video pipeline

`submission/demo-video.mp4` is rendered from the real application. The production build runs unmodified with its synthetic demo packs. Nothing in the picture is mocked up.

```bash
bash tools/video/make.sh            # macOS: needs ffmpeg with libx264, Node, and the web dependencies
```

| File | Role |
|---|---|
| `script.json` | Narration per scene (voice and rate for macOS `say`) |
| `director.html` | Wraps the app in an iframe and adds the caption band, title cards, a CSS camera for zooms and a click indicator (headless capture shows no OS cursor) |
| `capture.mjs` | Serves `web/dist` with `vite preview`, drives each scene through Playwright and records every rendered frame with the Chromium screencast |
| `assemble.py` | Converts the frames to constant 30 fps H.264 and places each narration clip 0.5 s after its scene cut. Writes the SRT and embeds it as a soft subtitle track |
| `make.sh` | Runs all of the above |

The captions burned into the picture and the SRT use the same timing. The SRT can be uploaded to YouTube as captions. If `submission/jetbrains/screenshots/` contains PNGs, the JetBrains segment shows the first two.
