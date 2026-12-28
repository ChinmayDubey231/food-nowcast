"""pipeline-data/ledger.json: the commit that published each nowcast file, as proof of when.

A nowcast file can't hold its own commit's hash, so publishing takes two commits: the run's file,
pushed, then this ledger entry for it (see PIPELINE-DATA.md). An entry is added only for a file
whose commit is already on the remote, and that hasn't changed since: nowcast files are never
edited. committed_at is that commit's time, in IST.

Needs the repo's full history: in a shallow clone the oldest commit seems to add every file.
"""

import json
import subprocess
from datetime import datetime

from .files import DATA_DIR, REPO_ROOT, write_json
from .official import IST

LEDGER = "ledger.json"
REMOTE = "origin/main"


class LedgerError(Exception):
    pass


def _git(*args: str, check: bool = True) -> subprocess.CompletedProcess:
    r = subprocess.run(["git", *args], cwd=REPO_ROOT, capture_output=True, text=True,
                       encoding="utf-8")
    if check and r.returncode:
        raise LedgerError(f"git {args[0]} failed: {(r.stderr or r.stdout).strip()}")
    return r


def relpath_of(name: str) -> str:
    """nowcasts/<file> from a path given with or without pipeline-data/ in front."""
    name = name.replace("\\", "/")
    return name.removeprefix("pipeline-data/").removeprefix("../pipeline-data/")


def published(relpath: str, remote: str = REMOTE) -> tuple[str, datetime]:
    """The commit that added pipeline-data/<relpath>, and its commit time in IST."""
    if _git("rev-parse", "--is-shallow-repository").stdout.strip() == "true":
        raise LedgerError("the repo is a shallow clone; the ledger needs its full history")
    path = f"pipeline-data/{relpath}"
    if _git("status", "--porcelain", "--", path).stdout.strip():
        raise LedgerError(f"{path} has changes that aren't committed")
    added = _git("log", "--diff-filter=A", "--format=%H %ct", "--", path).stdout.split("\n")
    added = [line for line in added if line]
    if not added:
        raise LedgerError(f"{path} isn't committed yet")
    if len(added) > 1:
        raise LedgerError(f"{path} was added {len(added)} times; nowcast files are never replaced")
    sha, ts = added[0].split()
    if _git("merge-base", "--is-ancestor", sha, remote, check=False).returncode:
        raise LedgerError(f"commit {sha[:7]} isn't on {remote} yet: push it first")
    if _git("log", "--format=%H", f"{sha}..HEAD", "--", path).stdout.strip():
        raise LedgerError(f"{path} was changed after {sha[:7]}; nowcast files are never changed")
    return sha, datetime.fromtimestamp(int(ts), IST)


def add(name: str) -> tuple[dict, bool]:
    """Add the file's entry to ledger.json. Returns (entry, added): added is False when the file
    was already there, which leaves the ledger as it was."""
    relpath = relpath_of(name)
    path = DATA_DIR / LEDGER
    data = (json.loads(path.read_text(encoding="utf-8")) if path.exists()
            else {"schema_version": 1, "runs": []})
    for run in data["runs"]:
        if run["file"] == relpath:
            return run, False
    if not (DATA_DIR / relpath).is_file():
        raise LedgerError(f"pipeline-data/{relpath} doesn't exist")
    sha, when = published(relpath)
    entry = {"file": relpath, "commit": sha, "committed_at": when.isoformat(timespec="seconds")}
    data["runs"].append(entry)
    write_json(LEDGER, data)
    return entry, True
