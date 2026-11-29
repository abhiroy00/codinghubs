"""Load the fixed, reviewed source pack without publishing or altering existing posts."""
import hashlib
import json
from pathlib import Path

from .sanitize import sanitize_html

PACK = Path(__file__).parent / 'seed_data' / 'editorial_20261129'


def editorial_draft_slug(entry):
    if entry['action'] == 'update_existing':
        return entry['slug'] + '-editorial-draft-20261129'
    return entry['slug']


def load_editorial_pack():
    manifest = json.loads((PACK / 'manifest.json').read_text(encoding='utf-8'))
    rows = []
    for entry in manifest['entries']:
        filename = entry['content_file']
        if Path(filename).name != filename:
            raise ValueError('Editorial source must be a file inside the fixed pack directory.')
        content = (PACK / filename).read_text(encoding='utf-8').strip()
        if hashlib.sha256(content.encode()).hexdigest() != entry['content_sha256']:
            raise ValueError(f'Editorial source changed without review: {filename}')
        if sanitize_html(content) != content:
            raise ValueError(f'Editorial source does not satisfy the CMS HTML allowlist: {filename}')
        rows.append((entry, content))
    return rows
