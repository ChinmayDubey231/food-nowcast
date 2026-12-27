"""Mandi price history for training: data.gov.in's archive of Agmarknet's daily reports.

Reading every day since 2014 would take about 280,000 calls for the 59 mandi names, so the run reads
4 sampled days a month: the 5th, 12th, 19th and 26th, or the Monday after when one falls on a
Sunday, when most mandis are shut. A day's price is the median modal price over all its rows, as
for the live feed. A month's price is the average of its sampled days that have rows, if at least
MIN_DAYS of them do. Prices are in rupees per quintal. The archive has no arrival quantities.

Some states now and then report a day in rupees per kg (Tamil Nadu on three days in June-July 2024,
for about 30 items), which can pull a day's all-India median down a hundredfold. So a state's rows
on a day are left out of history/mandi.csv when its median that day is under 1/SLIP_RATIO of its
median over its other sampled days within NEARBY_DAYS either side, if it has at least MIN_NEARBY of
them. The files kept as read are not changed. Every state-day left out is listed in
history/mandi-dropped.csv, written with history/mandi.csv.

Agmarknet renamed some commodities between October 2025 and January 2026, and the archive keeps the
earlier rows under the old names, so the items in OLD_NAMES are read under their old names too.

Every row read is saved in raw/mandi-archive/<slug>/<year>.csv.gz, and every sampled day read, with
its row count (0 if no market reported), in raw/mandi-archive/<slug>/days.csv. Progress is saved
after each month, so a run that stops picks up where it left off. history/mandi.csv is worked out
again from these files' rows on every run.

The archive sometimes answers with no rows for a day that has some, so a run with empty=True
(--empty on the command line) also reads again every sampled day on file with 0 rows.
"""

import csv
import gzip
import io
import os
import time
from bisect import bisect_left, bisect_right
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from pathlib import Path
from statistics import mean, median

from . import datagov
from .files import PIPELINE_DIR
from .items import names
from .official import IST

RAW_DIR = PIPELINE_DIR / "raw" / "mandi-archive"
HISTORY_FILE = PIPELINE_DIR / "history" / "mandi.csv"
DROPPED_COLUMNS = ("slug", "day", "state", "rows", "median_modal", "nearby_median")
FIRST_YEAR = 2014  # the old CPI series has item indices from January 2014
SAMPLE_DAYS = (5, 12, 19, 26)
MIN_DAYS = 2  # a month needs at least this many sampled days with rows to get a price
SLIP_RATIO = 20  # a state's day median under 1/20 of its nearby median is taken as a unit slip
NEARBY_DAYS = 90  # nearby: the state's other sampled days up to this many days before or after
MIN_NEARBY = 4  # with fewer nearby days the state's rows are kept
ROW_COLUMNS = ("day", "state", "district", "market", "variety", "grade", "min_price", "max_price",
               "modal_price")
DAY_COLUMNS = ("day", "commodity", "rows", "markets", "median_modal", "read_at")
# slug -> the archive's names for it before the renaming, mostly the same with a space before a
# bracket. On the days checked (16 Dec 2026), the old names had rows up to October 2025 and none
# from January 2026, the new names the other way round, and no day had rows under both.
OLD_NAMES = {
    "ragi": ("Ragi (Finger Millet)",),
    "barley": ("Barley (Jau)",),
    "mango": ("Mango (Raw-Ripe)",),  # not "Mango", which is still reported as another commodity
    "parwal-kundru": ("Little gourd (Kundru)",),
    # tur had a third spelling in between, from 5 Nov 2025 to 5 May 2026
    "tur-dal": ("Arhar (Tur/Red Gram)(Whole)", "Arhar(Tur/Red Gram)(Whole)"),
    "moong-dal": ("Green Gram (Moong)(Whole)",),
    "urad-dal": ("Black Gram (Urd Beans)(Whole)",),
}


def sample_days(year: int, month: int) -> list[date]:
    """The month's sampled days: the 5th, 12th, 19th and 26th, each moved to Monday if a Sunday."""
    out = []
    for d in SAMPLE_DAYS:
        day = date(year, month, d)
        out.append(day + timedelta(days=1) if day.weekday() == 6 else day)
    return out


def months_to_read(today: date) -> list[tuple[int, int]]:
    """Every month from January 2014 to the last one that has ended."""
    out, y, m = [], FIRST_YEAR, 1
    while (y, m) < (today.year, today.month):
        out.append((y, m))
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    return out


# ---- the files kept as read -------------------------------------------------------------------------

def _read_days(folder: Path) -> dict[date, dict]:
    path = folder / "days.csv"
    if not path.exists():
        return {}
    with open(path, encoding="utf-8", newline="") as f:
        return {date.fromisoformat(r["day"]): r for r in csv.DictReader(f)}


def _write_atomic(path: Path, data: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_bytes(data)
    os.replace(tmp, path)


def _write_days(folder: Path, days: dict[date, dict]) -> None:
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=DAY_COLUMNS, lineterminator="\n")
    w.writeheader()
    w.writerows(days[d] for d in sorted(days))
    _write_atomic(folder / "days.csv", buf.getvalue().encode("utf-8"))


def _read_rows(path: Path) -> list[dict]:
    if not path.exists():
        return []
    with gzip.open(path, "rt", encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def _write_rows(path: Path, rows: list[dict]) -> None:
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=ROW_COLUMNS, lineterminator="\n")
    w.writeheader()
    w.writerows(rows)
    # mtime=0 so the same rows always give the same bytes
    _write_atomic(path, gzip.compress(buf.getvalue().encode("utf-8"), mtime=0))


# ---- reading the archive ----------------------------------------------------------------------------

@dataclass
class ItemRun:
    """One item's part of a run."""
    slug: str
    commodity: str  # the names read, as in items.csv: the live name, then any in OLD_NAMES
    days_read: int = 0  # by this run
    rows_read: int = 0
    conflicts: int = 0  # rows for the same market, variety and grade on a day with other prices
    skipped: int = 0  # rows without a usable modal price
    filled: int = 0  # days on file with 0 rows that had rows when read again


def _read_month(key: str, item: ItemRun, folder: Path, days: dict[date, dict], year: int,
                month: int, empty: bool = False) -> None:
    """Read the month's sampled days not yet on file (and, with empty, those on file with 0 rows),
    then save them with the year's rows."""
    def on_file_empty(d: date) -> bool:
        return d in days and days[d]["commodity"] == item.commodity and int(days[d]["rows"]) == 0

    todo = [d for d in sample_days(year, month)
            if d not in days or days[d]["commodity"] != item.commodity or (empty and on_file_empty(d))]
    if not todo:
        return
    was_empty = {d for d in todo if on_file_empty(d)}
    year_file = folder / f"{year}.csv.gz"
    kept = [r for r in _read_rows(year_file) if date.fromisoformat(r["day"]) not in todo]
    for day in todo:
        feed = datagov.parse([rec for name in names(item.commodity)
                              for rec in datagov.archive_day(key, name, day)])
        item.conflicts += feed.conflicts
        item.skipped += sum(feed.skipped.values())
        rows = sorted(feed.rows, key=lambda r: (r.state, r.district, r.market, r.variety, r.grade))
        kept += [{"day": day.isoformat(), "state": r.state, "district": r.district, "market": r.market,
                  "variety": r.variety, "grade": r.grade, "min_price": _num(r.min_price),
                  "max_price": _num(r.max_price), "modal_price": _num(r.modal_price)} for r in rows]
        days[day] = {"day": day.isoformat(), "commodity": item.commodity, "rows": len(rows),
                     "markets": len({(r.state, r.district, r.market) for r in rows}),
                     "median_modal": _num(median(r.modal_price for r in rows)) if rows else "",
                     "read_at": datetime.now(IST).isoformat(timespec="seconds")}
        item.days_read += 1
        item.rows_read += len(rows)
        if day in was_empty and rows:
            item.filled += 1
    kept.sort(key=lambda r: r["day"])
    _write_rows(year_file, kept)
    _write_days(folder, days)


def _num(x: float | None) -> str:
    return "" if x is None else (str(int(x)) if x == int(x) else str(round(x, 2)))


def _commodity(row: dict) -> str:
    """The names an item is read under: its mandi name, then any in OLD_NAMES."""
    return "; ".join([names(row["mandi_names"])[0], *OLD_NAMES.get(row["slug"], ())])


# ---- the monthly prices -----------------------------------------------------------------------------

@dataclass
class Dropped:
    """A state's rows on a sampled day, left out of history/mandi.csv as a likely unit slip."""
    slug: str
    day: date
    state: str
    rows: int
    median: float  # the state's median modal price that day
    nearby: float  # its median over its nearby sampled days


def _state_prices(folder: Path, days: set[date]) -> dict[date, dict[str, list[float]]]:
    """day -> state -> modal prices, from the item's year files, for the given days."""
    wanted = {d.isoformat(): d for d in days}
    out: dict[date, dict[str, list[float]]] = {}
    for path in sorted(folder.glob("*.csv.gz")):
        with gzip.open(path, "rt", encoding="utf-8", newline="") as f:
            reader = csv.reader(f)
            col = {c: i for i, c in enumerate(next(reader))}
            i_day, i_state, i_modal = col["day"], col["state"], col["modal_price"]
            for row in reader:
                day = wanted.get(row[i_day])
                if day is not None and row[i_modal]:
                    out.setdefault(day, {}).setdefault(row[i_state], []).append(float(row[i_modal]))
    return out


def slips(prices: dict[date, dict[str, list[float]]]) -> list[tuple[date, str, float, float]]:
    """The (day, state, its median, its nearby median) whose median that day is under 1/SLIP_RATIO
    of its median over its other sampled days within NEARBY_DAYS, when it has MIN_NEARBY of them."""
    by_state: dict[str, dict[date, float]] = {}
    for day, states in prices.items():
        for state, ps in states.items():
            by_state.setdefault(state, {})[day] = median(ps)
    out = []
    for state, meds in sorted(by_state.items()):
        days = sorted(meds)
        for day in days:
            lo = bisect_left(days, day - timedelta(days=NEARBY_DAYS))
            hi = bisect_right(days, day + timedelta(days=NEARBY_DAYS))
            near = [meds[d] for d in days[lo:hi] if d != day]
            if len(near) >= MIN_NEARBY and meds[day] * SLIP_RATIO < median(near):
                out.append((day, state, meds[day], median(near)))
    return sorted(out)


def monthly(medians: dict[date, float | None]) -> dict[str, float | None]:
    """month -> the average of its sampled days' medians, or None with fewer than MIN_DAYS.
    medians holds every sampled day read, None for a day without rows."""
    by_month: dict[str, list[float]] = {}
    for d, m in medians.items():
        by_month.setdefault(d.strftime("%Y-%m"), [])
        if m is not None:
            by_month[d.strftime("%Y-%m")].append(m)
    return {m: (mean(v) if len(v) >= MIN_DAYS else None) for m, v in sorted(by_month.items())}


def item_medians(slug: str, commodity: str) -> tuple[dict[date, float | None], list[Dropped]]:
    """The item's median modal price on each sampled day read under its current names, after
    leaving out unit slips, and the state-days left out."""
    folder = RAW_DIR / slug
    days = {d for d, r in _read_days(folder).items()
            if r["commodity"] == commodity and d in sample_days(d.year, d.month)}
    prices = _state_prices(folder, days)
    left_out = {(day, state): Dropped(slug, day, state, len(prices[day][state]), m, ref)
                for day, state, m, ref in slips(prices)}
    medians: dict[date, float | None] = {}
    for d in sorted(days):
        kept = [p for state, ps in prices.get(d, {}).items()
                if (d, state) not in left_out for p in ps]
        medians[d] = median(kept) if kept else None
    return medians, list(left_out.values())


def write_history(rows: list[dict]) -> tuple[list[str], int, list[Dropped]]:
    """history/mandi.csv from the files on hand: one column per item with any days read.
    Returns those slugs, the number of months and the state-days left out as unit slips."""
    cols: dict[str, dict] = {}
    dropped: list[Dropped] = []
    for r in rows:
        if names(r["mandi_names"]) and _read_days(RAW_DIR / r["slug"]):
            medians, left_out = item_medians(r["slug"], _commodity(r))
            cols[r["slug"]] = monthly(medians)
            dropped += left_out
    months = sorted({m for c in cols.values() for m in c})
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator="\n")
    w.writerow(["month", *cols])
    for m in months:
        w.writerow([m, *(_num(None if c.get(m) is None else round(c[m], 2)) for c in cols.values())])
    if cols:
        _write_atomic(HISTORY_FILE, buf.getvalue().encode("utf-8"))
        _write_dropped(dropped)
    return list(cols), len(months), dropped


def dropped_path() -> Path:
    return HISTORY_FILE.with_name("mandi-dropped.csv")


def _write_dropped(dropped: list[Dropped]) -> None:
    """history/mandi-dropped.csv: one row per state-day left out, by item (items.csv order) and day.
    Written even when nothing was left out, so it always matches history/mandi.csv."""
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator="\n")
    w.writerow(DROPPED_COLUMNS)
    for d in dropped:
        w.writerow([d.slug, d.day.isoformat(), d.state, d.rows, _num(round(d.median, 2)),
                    _num(round(d.nearby, 2))])
    _write_atomic(dropped_path(), buf.getvalue().encode("utf-8"))


# ---- the run ----------------------------------------------------------------------------------------

@dataclass
class Result:
    """What a mandi-history run did, for the command line to report."""
    items: list[ItemRun] = field(default_factory=list)
    calls_seconds: float = 0.0
    error: str | None = None  # why the run stopped early; rerunning picks up from there
    written: list[str] = field(default_factory=list)  # slugs in history/mandi.csv
    months: int = 0
    dropped: list[Dropped] = field(default_factory=list)  # state-days left out as unit slips


def run(rows: list[dict], slugs: list[str] | None = None, today: date | None = None,
        progress=print, empty: bool = False) -> Result:
    """Read the sampled days not yet on file for the items with a mandi name (or just slugs),
    and with empty those on file with 0 rows, then rewrite history/mandi.csv."""
    today = today or datetime.now(IST).date()
    chosen = [r for r in rows if names(r["mandi_names"]) and (not slugs or r["slug"] in slugs)]
    unknown = sorted(set(slugs or []) - {r["slug"] for r in chosen})
    if unknown:
        raise ValueError(f"no item with a mandi name has the slug {', '.join(unknown)}")
    res = Result()
    key = datagov.api_key()
    start = time.monotonic()
    months = months_to_read(today)
    try:
        for r in chosen:
            item = ItemRun(r["slug"], _commodity(r))
            res.items.append(item)
            folder = RAW_DIR / item.slug
            days = _read_days(folder)
            for year, month in months:
                _read_month(key, item, folder, days, year, month, empty)
                if month == 12 or (year, month) == months[-1]:
                    progress(f"{item.slug} {year}: {item.days_read} days and {item.rows_read:,} rows "
                             f"read so far, {(time.monotonic() - start) / 60:.0f} min")
    except datagov.DataGovError as e:
        res.error = str(e)
    res.calls_seconds = time.monotonic() - start
    res.written, res.months, res.dropped = write_history(rows)
    return res
