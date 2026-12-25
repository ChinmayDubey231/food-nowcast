"""health.json: whether each source reported.

Each ingest replaces its own source and its own gaps, and keeps everything else in the file. The
rules for when a day's data is due, and how each day and source are rated, are the same for every
daily source, so they live here.

A day's data is due by 10 PM IST that day. The daily ingest runs at 10 PM and retries at 6 AM.
"""

from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from pathlib import Path

from .checks import HEALTH_DAYS_KEPT, load_json
from .files import DATA_DIR, write_json
from .official import IST

PATH = "health.json"
DUE = time(22, 0)  # a day's data is due by 10 PM IST that day
LATE_FROM = time(4, 0)  # data first seen from 4 AM the next day came in at the 6 AM retry or later


@dataclass
class Report:
    """What a source has for one day."""
    first_seen: datetime  # when the day's data was first in hand
    short: str | None = None  # why it can't be used: "only 2,100 rows, under half the usual 10,500"


def latest_due(now: datetime) -> date:
    """The newest day whose data was due by now."""
    return now.date() if now.time() >= DUE else now.date() - timedelta(days=1)


def late_from(day: date) -> datetime:
    return datetime.combine(day + timedelta(days=1), LATE_FROM, IST)


def short_day(d: date) -> str:
    return f"{d.day} {d:%b}"


def clock(t: datetime) -> str:
    return t.strftime("%I:%M %p").lstrip("0")


def day_status(day: date, report: Report | None, now: datetime) -> tuple[str, dict | None]:
    """The day's status, and its gap (status, resolved_on, note) if it has one."""
    waiting = now < late_from(day)
    if report is None:
        if waiting:
            return "partial", _gap("late", None, "Daily report not out by 10 PM. The job retries at 6 AM.")
        return "missing", _gap("missing", None, "No prices were read for this day.")
    if report.short:
        if waiting:
            return "partial", _gap("late", None, f"{_cap(report.short)}. The job retries at 6 AM.")
        return "partial", _gap("missing", None, f"{_cap(report.short)}. That day's prices weren't used.")
    if report.first_seen < late_from(day):
        return "complete", None
    return "partial", _gap("filled", report.first_seen.date().isoformat(),
                           "Prices weren't read on time. "
                           "They were added later and kept their real ingest time.")


def _gap(status: str, resolved_on: str | None, note: str) -> dict:
    return {"status": status, "resolved_on": resolved_on, "note": note}


def _cap(s: str) -> str:
    return s[:1].upper() + s[1:]


def usable(report: Report | None) -> bool:
    return report is not None and not report.short


def rate(start: date | None, reports: dict[date, Report], now: datetime,
         fetched: bool) -> tuple[list[date], str, str | None]:
    """The due days from start on, and the source's status and note.

    start is the first day the pipeline watched; days before it aren't rated."""
    latest = latest_due(now)
    due = []
    if start and start <= latest:
        due = [start + timedelta(days=n) for n in range((latest - start).days + 1)]
    if not due:
        first = f"First report due {short_day(start)} at 10 PM." if start else None
        return due, ("up" if fetched else "late"), first
    report = reports.get(latest)
    if usable(report):
        return due, "up", None
    if report is not None:
        note = f"{short_day(latest)}: {report.short}."
    elif now < late_from(latest):
        note = f"Report for {short_day(latest)} not out by 10 PM. The job retries at 6 AM."
    else:
        note = f"No report for {short_day(latest)}."
    if len(due) >= 2 and not usable(reports.get(due[-2])):
        return due, "down", f"No usable report for {short_day(due[-2])} or {short_day(latest)}."
    return due, "late", note


def exists() -> bool:
    return (DATA_DIR / PATH).exists()


def source(source_id: str) -> dict | None:
    """The source's entry as it stands in health.json, if any."""
    if not exists():
        return None
    return next((s for s in load_json(DATA_DIR / PATH)["sources"] if s.get("id") == source_id), None)


def record(source_id: str, name: str, start: date | None, reports: dict[date, Report], now: datetime,
           fetched: bool, problem: str | None = None) -> tuple[str, str | None]:
    """Rate the source's days and write its entry and gaps to health.json. fetched says whether this
    run got an answer from the source; problem is a note on what went wrong, if anything.
    Returns the source's status and note. Writes nothing if the fetch failed and there is no file yet."""
    due, status, note = rate(start, reports, now, fetched)
    if problem:
        note = problem + (f" {note}" if note else "")
    if not fetched and not exists():
        return status, note
    stamp = now.isoformat()
    days, gaps = [], []
    for d in due[-HEALTH_DAYS_KEPT:]:
        st, gap = day_status(d, reports.get(d), now)
        days.append({"date": d.isoformat(), "status": st})
        if gap:
            gaps.append({"date": d.isoformat(), "source": source_id} | gap)
    old = source(source_id) or {}
    put_source({
        "id": source_id,
        "name": name,
        "status": status,
        "last_checked_at": stamp,
        "last_success_at": stamp if fetched else old.get("last_success_at"),
        "note": note,
        "days": days,
    }, gaps, stamp if fetched else None)
    return status, note


def put_source(source: dict, gaps: list[dict], ingest_at: str | None) -> Path:
    """Replace source (matched by id) and its gaps. ingest_at, when given, becomes last_ingest_at."""
    path = DATA_DIR / PATH
    if path.exists():
        old = load_json(path)
    elif ingest_at is None:
        raise ValueError("health.json doesn't exist yet, and a new one needs an ingest time")
    else:
        old = {"last_ingest_at": ingest_at, "sources": [], "gaps": []}
    sources = list(old["sources"])
    ids = [s.get("id") for s in sources]
    if source["id"] in ids:
        sources[ids.index(source["id"])] = source
    else:
        sources.append(source)
    kept = [g for g in old["gaps"] if g.get("source") != source["id"]]
    data = {  # built field by field, so fields the format has dropped don't carry over
        "schema_version": 1,
        "last_ingest_at": ingest_at or old["last_ingest_at"],
        "sources": sources,
        "gaps": sorted(kept + gaps, key=lambda g: g["date"], reverse=True),  # newest first
    }
    return write_json(PATH, data)
