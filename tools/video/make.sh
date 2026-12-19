#!/bin/bash
# Rebuild submission/demo-video.mp4 (and .srt) from the real app. macOS: uses `say` for narration.
#   bash tools/video/make.sh [WORK_DIR]
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
WORK=${1:-$(mktemp -d)}
mkdir -p "$WORK/tts"
python3 - "$ROOT/tools/video/script.json" "$WORK/tts" <<'PY'
import json, subprocess, sys
from pathlib import Path
sys.path.insert(0, str(Path(sys.argv[1]).parent))
from tts import speak
d = json.load(open(sys.argv[1]))
for s in d['scenes']:
    engine = speak(s['text'], f"{sys.argv[2]}/{s['id']}.aiff", d['voice'], d['rate'])
print('narration engine:', engine)
PY
(cd "$ROOT/web" && npm run build --silent)
rm -rf "$WORK/cap"
node "$ROOT/tools/video/capture.mjs" "$WORK/cap" "$WORK/tts"
python3 "$ROOT/tools/video/assemble.py" "$WORK/cap" "$WORK/tts" "$ROOT/submission/demo-video.mp4"
rm -f "$ROOT"/web/dist/director.html "$ROOT"/web/dist/jb-*.png
