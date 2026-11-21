"""Package the synthetic production build as a single, offline judge demo."""
import argparse
import html
import json
import re
from pathlib import Path

DIST = Path(__file__).resolve().parents[1] / 'web/dist'


def build(output):
    page = (DIST / 'index.html').read_text()
    for pattern, tag in [(r'<script type="module" crossorigin src="(\./assets/[\w.-]+\.js)"></script>', 'script'),
                         (r'<link rel="stylesheet" crossorigin href="(\./assets/[\w.-]+\.css)">', 'style')]:
        match = re.search(pattern, page)
        if not match:
            raise ValueError(f'Expected production {tag} asset')
        content = (DIST / match[1]).read_text()
        attributes = ' type="module"' if tag == 'script' else ''
        page = page.replace(match[0], f'<{tag}{attributes}>{content}</{tag}>')
    embedded = []
    folder = DIST / 'packs/synthetic'
    index = json.loads((folder / 'index.json').read_text())
    for name in ['index.json', *(p['file'] for p in index['packs'])]:
        if not re.fullmatch(r'[\w.-]+\.json', name):
            raise ValueError('Invalid synthetic asset name')
        obj = json.loads((folder / name).read_text())
        if obj['mode'] != 'synthetic':
            raise ValueError('Only synthetic assets can be distributed')
        payload = json.dumps(obj, separators=(',', ':')).replace('<', r'\u003c')
        embedded.append(f'<script type="application/json" id="pack:synthetic/{html.escape(name)}">{payload}</script>')
    page = page.replace('<html lang="en">', '<html lang="en" data-standalone>')
    output.write_text(page.replace('</body>', '\n'.join(embedded) + '\n</body>'))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    build(parser.parse_args().output)
