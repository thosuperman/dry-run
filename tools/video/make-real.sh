#!/bin/bash
# Rebuild submission/demo-video.mp4 from the REAL data flow (Cloud9 GC vs SwimTrek Blue on Lotus).
# Needs the local GRID packs (web/public/packs/local) and macOS `say`. The packs are served only by the local
# dev server during capture; the video shows outputs, as GRID licence §4(b) allows. Output goes OUTSIDE the repo
# (../submission-real/): real-data media are uploaded to Devpost and YouTube only, never committed.
#   bash tools/video/make-real.sh [WORK_DIR]
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
WORK=${1:-$(mktemp -d)}
mkdir -p "$WORK/tts"
python3 - "$ROOT" "$WORK" <<'PY'
import json, sys, collections, subprocess
root, work = sys.argv[1], sys.argv[2]
idx = json.load(open(f'{root}/web/public/packs/local/index.json'))
entry = next(p for p in idx['packs'] if p['team'] == 'SwimTrek Blue' and p['map'] == 'lotus')
hist = json.load(open(f"{root}/web/public/packs/local/{entry['file']}"))['history']
holders = collections.Counter((r['defenders'][k].get('name') or f'Player {k + 1}', r['defenders'][k]['agent']) for r in hist for k, _, _ in r.get('op', []))
(name, agent), hr = holders.most_common(1)[0]
words = {'kay/o': 'Kay-O'}
facts = dict(op=sum(1 for r in hist if r.get('op')), n=len(hist), holder=name, agent=words.get(agent, agent.title()), hr=hr)
d = json.load(open(f'{root}/tools/video/script-real.template.json'))
for s in d['scenes']:
    s['text'] = s['text'].format(**facts)
json.dump(d, open(f'{work}/script-real.json', 'w'), indent=1)
print('narration facts:', facts)
sys.path.insert(0, f'{root}/tools/video')
from tts import speak
for s in d['scenes']:
    engine = speak(s['text'], f"{work}/tts/{s['id']}.aiff", d['voice'], d['rate'])
print('narration engine:', engine)
PY
rm -rf "$WORK/cap"
OUT=$(cd "$ROOT/.." && pwd)/submission-real; mkdir -p "$OUT"
VIDEO_SCRIPT="$WORK/script-real.json" node "$ROOT/tools/video/capture-real.mjs" "$WORK/cap" "$WORK/tts"
python3 "$ROOT/tools/video/assemble.py" "$WORK/cap" "$WORK/tts" "$OUT/demo-video.mp4"
echo "real-data video: $OUT/demo-video.mp4 (not in the repo)"
