"""Publish complete local artifacts in one filesystem operation."""
import tempfile
from pathlib import Path


def atomic_write(path: Path, content: bytes):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as temp:
        scratch = Path(temp.name)
        try:
            temp.write(content)
            temp.close()
            scratch.replace(path)
        finally:
            scratch.unlink(missing_ok=True)
