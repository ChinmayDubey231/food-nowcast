"""Retail prices: save DoCA's daily all-India average prices, then write retail_avg_rs in
prices/<slug>.json and the DoCA source in health.json.

Every run saves the prices the report shows in pipeline/raw/doca/, one file per price date. Each
report also shows the 5 days before it, so a missed run is made up by the next one, and a price DoCA
revises is updated. A price keeps the time it was first seen; a price that changes counts as seen
again. A day counts as first seen when its first price was. The price a change replaces is added to
pipeline/raw/doca/revisions.csv, with the time it was first seen and the time it was replaced, so the
prices as DoCA first showed them can be rebuilt.

Prices are stored per the item's retail_unit: DoCA's pack prices (per 100 g, 250 g or 50 g) become
prices per kg. An item with several DoCA names (refined oil) takes the plain average of their
prices, and only on days when all of them have one. A day's prices are used once it is due and at
least half of the item names in items.csv have a price.
"""

import csv
import os
import re
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta

from . import doca, health, prices
from .files import PIPELINE_DIR
from .items import names
from .official import IST

RAW_DIR = PIPELINE_DIR / "raw" / "doca"
RAW_COLUMNS = ("commodity", "unit", "price", "ingested_at", "first_seen_at")
REVISION_COLUMNS = ("date", "commodity", "old_unit", "old_price", "old_ingested_at",
                    "new_unit", "new_price", "changed_at")
SOURCE_ID = "doca-retail"
SOURCE_NAME = "DoCA retail prices"
RETAIL_FIELDS = ("retail_avg_rs",)
SHORT_SHARE = 0.5  # fewer than half the names priced: the day isn't used, and the job fails
UNIT_RE = re.compile(r"(\d+(?:\.\d+)?)\s*(kg|gm|g|ltr|litre|dozen)", re.I)
UNITS = {"kg": ("kg", 1.0), "gm": ("kg", 0.001), "g": ("kg", 0.001), "ltr": ("litre", 1.0),
         "litre": ("litre", 1.0), "dozen": ("dozen", 1.0)}


@dataclass
class Stored:
    unit: str
    price: float
    ingested_at: str  # when this price was first seen
    first_seen_at: str  # when any price for this commodity and day was first seen


@dataclass
class Day:
    """One price date in the raw files, for items.csv's DoCA names."""
    priced: int  # names with a price
    first_seen: datetime
    values: dict[str, float]  # slug -> price per retail_unit


@dataclass
class Result:
    ok: bool  # False when the fetch failed or the latest due day has too few prices
    report: doca.Report | None
    error: str | None
    saved: dict[date, tuple[int, int]] = field(default_factory=dict)  # day -> (prices, new or changed)
    revised: int = 0  # prices DoCA changed after showing them, added to revisions.csv
    latest_due: date | None = None
    latest: Day | None = None
    first: date | None = None  # days written to the prices files
    last: date | None = None
    files: int = 0
    status: str = ""
    note: str | None = None
    notes: list[str] = field(default_factory=list)


def per_unit(unit: str) -> tuple[str, float]:
    """DoCA's unit as (retail_unit, how many of it one DoCA unit is): "250 gm" -> ("kg", 0.25)."""
    m = UNIT_RE.fullmatch(unit.strip())
    if not m:
        raise ValueError(f"unknown unit {unit!r}")
    base, size = UNITS[m.group(2).lower()]
    return base, float(m.group(1)) * size


# ---- the raw files -------------------------------------------------------------------------------


def _raw_path(day: date):
    return RAW_DIR / f"{day.isoformat()}.csv"


def _raw_days() -> list[date]:
    """The price dates with a raw file (revisions.csv isn't one)."""
    return sorted(date.fromisoformat(p.stem) for p in RAW_DIR.glob("????-??-??.csv"))


def revisions_path():
    return RAW_DIR / "revisions.csv"


def read_raw(day: date) -> dict[str, Stored]:
    path = _raw_path(day)
    if not path.exists():
        return {}
    with open(path, encoding="utf-8", newline="") as f:
        return {r["commodity"]: Stored(r["unit"], float(r["price"]), r["ingested_at"], r["first_seen_at"])
                for r in csv.DictReader(f)}


def write_raw(day: date, stored: dict[str, Stored]) -> None:
    path = _raw_path(day)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    with open(tmp, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(RAW_COLUMNS)
        for name in sorted(stored):
            s = stored[name]
            w.writerow([name, s.unit, repr(s.price), s.ingested_at, s.first_seen_at])
    os.replace(tmp, path)


def add_revisions(rows: list[list[str]]) -> None:
    """Append replaced prices to revisions.csv, one row per REVISION_COLUMNS."""
    path = revisions_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    new_file = not path.exists() or path.stat().st_size == 0
    with open(path, "a", encoding="utf-8", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        if new_file:
            w.writerow(REVISION_COLUMNS)
        w.writerows(rows)


def save(report_prices: list[doca.Price], seen_at: str) -> tuple[dict[date, tuple[int, int]], int]:
    """Add the report's prices to the raw files, and the prices they replace to revisions.csv.
    Returns, per day, its prices and how many were new or changed; and how many were replaced."""
    by_day: dict[date, list[doca.Price]] = {}
    for p in report_prices:
        by_day.setdefault(p.day, []).append(p)
    saved = {}
    revised = 0
    for day, ps in sorted(by_day.items()):
        stored = read_raw(day)
        changed = 0
        replaced = []
        for p in ps:
            old = stored.get(p.commodity)
            if old is None:
                stored[p.commodity] = Stored(p.unit, p.price, seen_at, seen_at)
            elif (old.unit, old.price) != (p.unit, p.price):
                replaced.append([day.isoformat(), p.commodity, old.unit, repr(old.price), old.ingested_at,
                                 p.unit, repr(p.price), seen_at])
                stored[p.commodity] = Stored(p.unit, p.price, seen_at, old.first_seen_at)
            else:
                continue
            changed += 1
        if replaced:  # before the day's file, so a run cut off in between logs a change twice, never loses it
            add_revisions(replaced)
            revised += len(replaced)
        if changed:
            write_raw(day, stored)
        saved[day] = (len(stored), changed)
    return saved, revised


def summarise(day: date, rows: list[dict], problems: set[str]) -> Day | None:
    """The day's price per item, in the item's retail_unit. None if no DoCA name has a price.
    Adds to problems any name whose unit doesn't match its item's retail_unit."""
    stored = read_raw(day)
    ours = [(r, names(r["doca_names"])) for r in rows if r["retail_unit"] and names(r["doca_names"])]
    priced = [n for _, ns in ours for n in ns if n in stored]
    if not priced:
        return None
    values = {}
    for r, ns in ours:
        if not all(n in stored for n in ns):
            continue
        converted = []
        for n in ns:
            try:
                base, size = per_unit(stored[n].unit)
            except ValueError as e:
                problems.add(f"{n}: {e}")
                break
            if base != r["retail_unit"]:
                problems.add(f"{n}: DoCA's unit is {stored[n].unit!r}, but items.csv says {r['retail_unit']}")
                break
            converted.append(stored[n].price / size)
        else:
            values[r["slug"]] = round(sum(converted) / len(converted), 2)
    first = min(stored[n].first_seen_at for n in priced)
    return Day(len(priced), datetime.fromisoformat(first), values)


# ---- the step ------------------------------------------------------------------------------------


def run(rows: list[dict], now: datetime | None = None, fetch=doca.fetch) -> Result:
    """Fetch DoCA's report, save its prices, and write prices/ and health.json. rows are items.csv's rows.
    now is the time the prices were in hand: by default, when the fetch ends."""
    wanted = [n for r in rows if r["retail_unit"] for n in names(r["doca_names"])]
    if len(set(wanted)) < len(wanted):
        twice = sorted({n for n in wanted if wanted.count(n) > 1})
        raise ValueError(f"items.csv: these DoCA names are used by more than one item: {'; '.join(twice)}")
    try:
        report, error = fetch(), None
    except doca.DocaError as e:
        report, error = None, str(e)
    now = (now or datetime.now(IST)).astimezone(IST).replace(microsecond=0)
    res = Result(ok=report is not None, report=report, error=error)

    if report:
        current = [p for p in report.prices if p.day <= now.date()]
        if len(current) < len(report.prices):
            res.notes.append(f"Left out {len(report.prices) - len(current)} prices dated after today.")
        res.saved, res.revised = save(current, now.isoformat())
        missing = [n for n in wanted if n not in report.commodities]
        if missing:
            res.notes.append(f"Not in DoCA's report: {'; '.join(missing)}. Check items.csv's doca_names.")
        zero = [f"{n} ({k} of 6 days)" for n, k in report.zero.items() if n in wanted]
        if zero:
            res.notes.append(f"DoCA shows no price for {'; '.join(zero)}.")

    problems: set[str] = set()
    summaries = {d: summarise(d, rows, problems) for d in _raw_days()}
    days = {d: s for d, s in summaries.items() if s is not None}
    res.notes += sorted(problems)
    rated = {}
    for d, s in days.items():
        short = None
        if s.priced < SHORT_SHARE * len(wanted):
            short = f"only {s.priced} of {len(wanted)} DoCA prices, under half"
        rated[d] = health.Report(s.first_seen, short)
    latest = health.latest_due(now)
    first = min(days) if days else None
    due = []
    if first and first <= latest:
        due = [first + timedelta(days=n) for n in range((latest - first).days + 1)]
    res.latest_due = latest if due else None
    res.latest = days.get(latest) if due else None

    # prices/<slug>.json: every due day from the first saved price date on
    items = {r["slug"]: r for r in rows}
    if due:
        res.first, res.last = due[0], due[-1]
        for slug in sorted(r["slug"] for r in rows if r["retail_unit"] and names(r["doca_names"])):
            values = {d: {"retail_avg_rs": days[d].values[slug]}
                      for d in due if health.usable(rated.get(d)) and slug in days[d].values}
            prices.update(slug, RETAIL_FIELDS, res.first, res.last, values, items)
            res.files += 1

    # health.json: the DoCA source, rated from the first day the pipeline saw a report
    watched = min((s.first_seen.date() for s in days.values()), default=None)
    problem = f"DoCA's report didn't load at {health.clock(now)}." if error else None
    res.status, res.note = health.record(SOURCE_ID, SOURCE_NAME, watched, rated, now,
                                         report is not None, problem)
    if res.latest is not None and rated[latest].short:
        res.ok = False  # the job fails when prices drop by more than half
    return res
