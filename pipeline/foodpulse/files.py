"""Where the pipeline's files live, and writing them safely."""

import json
import os
from pathlib import Path

from . import checks

PIPELINE_DIR = Path(__file__).resolve().parent.parent  # pipeline/
REPO_ROOT = PIPELINE_DIR.parent
DATA_DIR = REPO_ROOT / "pipeline-data"  # what the site reads (PIPELINE-DATA.md)
ITEMS_CSV = PIPELINE_DIR / "items.csv"


class CheckFailed(Exception):
    """A file failed its checks, so it wasn't written."""

    def __init__(self, errors: list[str]):
        super().__init__("\n".join(errors))
        self.errors = errors


def write_json(relpath: str, data: dict, items: dict[str, dict] | None = None,
               to: Path | None = None) -> Path:
    """Check data as the file at relpath inside pipeline-data/, then write it. With to, the file
    is checked the same way but written there instead (a practice nowcast).

    Nothing is written if a check fails, so a broken file never replaces a good one. The file
    is written whole and then moved into place, so a crash can't leave half a file behind."""
    errors = checks.check_file(relpath, data, items)
    if errors:
        raise CheckFailed(errors)
    path = to or DATA_DIR / relpath
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(data, indent=2, ensure_ascii=False, allow_nan=False) + "\n"
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(text, encoding="utf-8", newline="\n")
    os.replace(tmp, path)
    return path
