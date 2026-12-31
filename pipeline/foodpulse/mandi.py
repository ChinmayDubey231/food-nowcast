"""Mandi prices: save data.gov.in's rows, then write the mandi fields of prices/<slug>.json and the
Agmarknet source in health.json.

The feed holds only the current day, so every run saves what it sees in pipeline/raw/mandi/, one
file per arrival date, with only the commodities named in items.csv. Rows are never removed. A row
keeps the time it was first seen (when that run's fetch ended), so rows that come in late keep
their real ingest time. A row whose prices change counts as seen again.
Everything this step writes in pipeline-data/ is worked out again from these files on every run.

A day's report is due by 10 PM IST that day. The daily ingest runs at 10 PM and retries at 6 AM.
A day's prices are used once it is due and has at least half its usual number of rows.
"""

import csv
import gzip
import io
import os
from collections import Counter
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from statistics import median

from . import datagov, health, prices
from .files import PIPELINE_DIR
from .items import names
from .official import IST

RAW_DIR = PIPELINE_DIR / "raw" / "mandi"
RAW_COLUMNS = ("state", "district", "market", "commodity", "variety", "grade",
               "min_price", "max_price", "modal_price", "ingested_at")
SOURCE_ID = "agmarknet"
SOURCE_NAME = "Agmarknet mandi prices"
MANDI_FIELDS = ("mandi_modal_median_rs_per_qtl", "arrivals_tonnes")  # the feed has no arrivals
SHORT_SHARE = 0.5  # fewer rows than half the usual: the day isn't used, and the job fails
WEEKS_COMPARED = 4  # the usual row count: the median of the same weekday over the last 4 weeks
ORDER_DAYS = 7  # the newest raw files looked at to decide which commodities to read first


@dataclass
class Day:
    """One arrival date in the raw files."""
    rows: int
    markets: int
    first_seen: datetime
    commodities: Counter  # rows per commodity name
    medians: dict[str, float]  # slug -> median modal price, rupees per quintal


@dataclass
class Result:
    ok: bool  # False when the fetch failed or the latest due day has too few rows
    feed: datagov.Feed | None
    error: str | None
    saved: dict[date, tuple[int, int]] = field(default_factory=dict)  # day -> (rows, new or changed)
    latest_due: date | None = None
    latest: Day | None = None
    first: date | None = None  # days written to the prices files
    last: date | None = None
    files: int = 0
    status: str = ""
    note: str | None = None
    notes: list[str] = field(default_factory=list)


# ---- the raw files -------------------------------------------------------------------------------


def _raw_path(day: date):
    return RAW_DIR / f"{day.isoformat()}.csv.gz"


def _num(x: float | None) -> str:
    return "" if x is None else str(int(x)) if x.is_integer() else repr(x)


def _opt(s: str) -> float | None:
    return float(s) if s else None


def read_raw(day: date) -> dict[tuple, tuple[datagov.Row, str]]:
    """The rows saved for one day: key -> (row, when first seen)."""
    path = _raw_path(day)
    if not path.exists():
        return {}
    stored = {}
    with gzip.open(path, "rt", encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f):
            row = datagov.Row(day, r["state"], r["district"], r["market"], r["commodity"], r["variety"],
                              r["grade"], _opt(r["min_price"]), _opt(r["max_price"]), float(r["modal_price"]))
            stored[row.key] = (row, r["ingested_at"])
    return stored


def write_raw(day: date, stored: dict[tuple, tuple[datagov.Row, str]]) -> None:
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator="\n")
    w.writerow(RAW_COLUMNS)
    for key in sorted(stored):
        row, seen = stored[key]
        w.writerow([row.state, row.district, row.market, row.commodity, row.variety, row.grade,
                    _num(row.min_price), _num(row.max_price), _num(row.modal_price), seen])
    path = _raw_path(day)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_bytes(gzip.compress(buf.getvalue().encode("utf-8"), mtime=0))  # same rows, same bytes
    os.replace(tmp, path)


def save(feed_rows: list[datagov.Row], seen_at: str) -> dict[date, tuple[int, int]]:
    """Add the feed's rows to the raw files. Returns, per day, its rows and how many were new or changed."""
    by_day: dict[date, list[datagov.Row]] = {}
    for r in feed_rows:
        by_day.setdefault(r.day, []).append(r)
    saved = {}
    for day, rows in sorted(by_day.items()):
        stored = read_raw(day)
        changed = 0
        for r in rows:
            old = stored.get(r.key)
            if old is None or old[0] != r:
                stored[r.key] = (r, seen_at)
                changed += 1
        if changed:
            write_raw(day, stored)
        saved[day] = (len(stored), changed)
    return saved


def reading_order(wanted: list[str]) -> list[str]:
    """The commodity names in the order to read them: those with no recent rows first, then those
    whose newest saved row is oldest. A run that is short of time doesn't reach the last ones, so
    the next run starts with them."""
    newest: dict[str, str] = {}
    for path in sorted(RAW_DIR.glob("*.csv.gz"))[-ORDER_DAYS:]:
        with gzip.open(path, "rt", encoding="utf-8", newline="") as f:
            for r in csv.DictReader(f):
                if r["ingested_at"] > newest.get(r["commodity"], ""):  # all +05:30
                    newest[r["commodity"]] = r["ingested_at"]
    return sorted(wanted, key=lambda n: newest.get(n, ""))


def summarise(day: date, names_to_slug: dict[str, str]) -> Day | None:
    """Row and market counts, and each item's median modal price, for one day's raw file. Only
    rows for items.csv's current mandi names count; a file can hold rows for names since dropped.
    None if the file has no rows for the current names."""
    modal: dict[str, list[float]] = {}
    markets, commodities, first, n = set(), Counter(), None, 0
    with gzip.open(_raw_path(day), "rt", encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f):
            slug = names_to_slug.get(r["commodity"])
            if not slug:
                continue
            n += 1
            markets.add((r["state"], r["district"], r["market"]))
            commodities[r["commodity"]] += 1
            first = r["ingested_at"] if first is None else min(first, r["ingested_at"])  # all +05:30
            modal.setdefault(slug, []).append(float(r["modal_price"]))
    if first is None:
        return None
    return Day(n, len(markets), datetime.fromisoformat(first), commodities,
               {slug: median(v) for slug, v in modal.items()})


# ---- which days can be used ---------------------------------------------------------------------


def _round(x: float) -> float | int:
    x = round(x, 1)
    return int(x) if x.is_integer() else x


def reports(days: dict[date, Day]) -> dict[date, health.Report]:
    """Each day as health.json rates it. A day is short when it has fewer than half its usual rows,
    the median for the same weekday over the 4 weeks before. Without such weeks it isn't checked."""
    out = {}
    for day, d in days.items():
        past = [days[p].rows for k in range(1, WEEKS_COMPARED + 1) if (p := day - timedelta(weeks=k)) in days]
        usual = median(past) if past else None
        short = None
        if usual is not None and d.rows < SHORT_SHARE * usual:
            short = f"only {d.rows:,} rows, under half the usual {round(usual):,}"
        out[day] = health.Report(d.first_seen, short)
    return out


# ---- the step ------------------------------------------------------------------------------------


def slug_by_name(rows: list[dict]) -> dict[str, str]:
    """items.csv's mandi names -> slug. A name can belong to one item only."""
    out: dict[str, str] = {}
    for r in rows:
        for n in names(r["mandi_names"]):
            if n in out:
                raise ValueError(f"items.csv: mandi name {n!r} is used by both {out[n]} and {r['slug']}")
            out[n] = r["slug"]
    return out


def _feed_notes(feed: datagov.Feed, future: int) -> list[str]:
    notes = []
    if feed.repeats:
        notes.append(f"Dropped {feed.repeats:,} rows that repeated another row exactly.")
    if feed.conflicts:
        notes.append(f"{feed.conflicts:,} rows repeated a market, commodity, variety and grade with "
                     f"other prices; the last one was kept.")
    for reason, n in feed.skipped.items():
        notes.append(f"Left out {n:,} rows: {reason}.")
    if future:
        notes.append(f"Left out {future:,} rows dated after today.")
    for name, why in feed.failed.items():
        notes.append(f"Couldn't read {name!r}: {why}. The next run tries again.")
    if feed.paged:
        notes.append(f"More rows than one page holds for {'; '.join(feed.paged)}. Reading page by page "
                     f"can miss rows (see datagov.py), so check these against the feed.")
    return notes


def run(rows: list[dict], now: datetime | None = None, fetch=datagov.fetch) -> Result:
    """Fetch the feed, save its rows, and write prices/ and health.json. rows are items.csv's rows.
    now is the time the rows were in hand: by default, when the fetch ends."""
    names_to_slug = slug_by_name(rows)
    try:
        feed, error = fetch(reading_order(list(names_to_slug))), None
    except datagov.DataGovError as e:
        feed, error = None, str(e)
    now = (now or datetime.now(IST)).astimezone(IST).replace(microsecond=0)
    stamp = now.isoformat()
    res = Result(ok=feed is not None and not feed.failed, feed=feed, error=error)

    if feed:
        current = [r for r in feed.rows if r.day <= now.date()]
        res.notes += _feed_notes(feed, len(feed.rows) - len(current))
        res.saved = save(current, stamp)

    summaries = {d: summarise(d, names_to_slug)
                 for d in sorted(date.fromisoformat(p.name[:10]) for p in RAW_DIR.glob("*.csv.gz"))}
    days = {d: sm for d, sm in summaries.items() if sm is not None}
    rated = reports(days)
    start, latest = (min(days) if days else None), health.latest_due(now)
    due = []
    if start and start <= latest:
        due = [start + timedelta(days=n) for n in range((latest - start).days + 1)]
    res.latest_due = latest if due else None
    res.latest = days.get(latest) if due else None

    # prices/<slug>.json: every due day from the first raw file on; days that can't be used are null
    items = {r["slug"]: r for r in rows}
    if due:
        res.first, res.last = due[0], due[-1]
        for slug in sorted(set(names_to_slug.values())):
            values = {d: {"mandi_modal_median_rs_per_qtl": _round(days[d].medians[slug]),
                          "arrivals_tonnes": None}
                      for d in due if health.usable(rated.get(d)) and slug in days[d].medians}
            prices.update(slug, MANDI_FIELDS, res.first, res.last, values, items)
            res.files += 1

    # health.json: the Agmarknet source
    problem = None
    if error:
        problem = f"data.gov.in didn't answer at {health.clock(now)}."
    elif feed.failed:
        problem = (f"Couldn't read {len(feed.failed)} of {len(names_to_slug)} commodities "
                   f"at {health.clock(now)}.")
    res.status, res.note = health.record(SOURCE_ID, SOURCE_NAME, start, rated, now, feed is not None, problem)
    if res.latest is not None and rated[latest].short:
        res.ok = False  # the job fails when rows drop by more than half
    elif res.latest is not None:
        absent = [n for n in names_to_slug if not res.latest.commodities[n]]
        if absent:
            res.notes.append(f"No rows on {health.short_day(latest)} for these items.csv mandi names: "
                             f"{'; '.join(absent)}.")
    return res
