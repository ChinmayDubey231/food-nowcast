"""Checks for the files the pipeline writes, as described in PIPELINE-DATA.md.

check_file() checks one file. check_folder() checks every file in pipeline-data/ and how the
files fit together. Both return a list of error messages; an empty list means the files pass.
"""

import json
import math
import re
from datetime import date, datetime
from pathlib import Path

SCHEMA_VERSION = 1
RUNS = ("early", "month-end", "final")
BASELINES = ("random_walk", "seasonal", "raw_prices")
RETAIL_UNITS = ("kg", "litre", "dozen")
SOURCE_STATUSES = ("up", "late", "down", "standby")
DAY_STATUSES = ("complete", "partial", "missing", "none")
GAP_STATUSES = ("late", "filled", "missing", "holiday")
FIRST_SHOWN_MONTH = "2025-01"  # official.json starts where the 2024 base starts
HEALTH_DAYS_KEPT = 90
SUM_TOLERANCE = 0.01  # rounding allowed when weights or contributions are added up

SLUG_RE = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
MONTH_RE = re.compile(r"\d{4}-(0[1-9]|1[0-2])")
DAY_RE = re.compile(r"\d{4}-\d{2}-\d{2}")
TIME_RE = re.compile(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+05:30")
COMMIT_RE = re.compile(r"[0-9a-f]{40}")
NOWCAST_PATH_RE = re.compile(r"nowcasts/(\d{4}-\d{2})-(early|month-end|final)\.json")
PRICES_PATH_RE = re.compile(r"prices/([a-z0-9-]+)\.json")
SINGLE_FILES = ("items.json", "ledger.json", "official.json", "backtest.json", "health.json")


def kind_of(relpath: str) -> str | None:
    """The file's kind from its path inside pipeline-data/, or None if no such file belongs there."""
    if relpath in SINGLE_FILES:
        return relpath.removesuffix(".json")
    if NOWCAST_PATH_RE.fullmatch(relpath):
        return "nowcast"
    if PRICES_PATH_RE.fullmatch(relpath):
        return "prices"
    return None


class _Check:
    """Collects errors, each prefixed with where in the file it is."""

    def __init__(self, relpath: str):
        self.relpath = relpath
        self.errors: list[str] = []

    def err(self, where: str, msg: str) -> None:
        self.errors.append(f"{self.relpath}: {where}: {msg}" if where else f"{self.relpath}: {msg}")

    # -- shapes --------------------------------------------------------------------------------

    def obj(self, where: str, v, keys: tuple[str, ...]) -> bool:
        """v is an object with exactly these keys."""
        if not isinstance(v, dict):
            self.err(where, f"expected an object, got {_kind(v)}")
            return False
        for k in keys:
            if k not in v:
                self.err(where, f"missing field '{k}'")
        for k in v:
            if k not in keys:
                self.err(where, f"unexpected field '{k}'")
        return True

    def array(self, where: str, v) -> list:
        if not isinstance(v, list):
            self.err(where, f"expected a list, got {_kind(v)}")
            return []
        return v

    def field(self, where: str, d: dict, key: str, check, **kw):
        """Run check on d[key] if the key is there (obj() already reported it if not)."""
        if isinstance(d, dict) and key in d:
            return check(f"{where}.{key}" if where else key, d[key], **kw)
        return None

    # -- values --------------------------------------------------------------------------------

    def number(self, where, v, nullable=False, minimum=None):
        if v is None and nullable:
            return None
        if isinstance(v, bool) or not isinstance(v, (int, float)):
            self.err(where, f"expected a number{' or null' if nullable else ''}, got {_kind(v)}")
            return None
        if not _finite(v):
            self.err(where, "expected a finite number")
            return None
        if minimum is not None and v < minimum:
            self.err(where, f"expected at least {minimum}, got {v}")
        return v

    def integer(self, where, v, nullable=False, minimum=None):
        if v is None and nullable:
            return None
        if isinstance(v, bool) or not isinstance(v, int) or not _finite(v):
            self.err(where, f"expected a whole number{' or null' if nullable else ''}, got {_kind(v)}")
            return None
        if minimum is not None and v < minimum:
            self.err(where, f"expected at least {minimum}, got {v}")
        return v

    def boolean(self, where, v):
        if not isinstance(v, bool):
            self.err(where, f"expected true or false, got {_kind(v)}")
            return None
        return v

    def text(self, where, v, nullable=False):
        if v is None and nullable:
            return None
        if not isinstance(v, str) or not v.strip():
            self.err(where, f"expected text{' or null' if nullable else ''}, got {_kind(v)}")
            return None
        return v

    def choice(self, where, v, choices, nullable=False):
        if v is None and nullable:
            return None
        if v not in choices:
            allowed = ", ".join(repr(c) for c in choices) + (" or null" if nullable else "")
            self.err(where, f"expected one of {allowed}, got {v!r}")
            return None
        return v

    def slug(self, where, v):
        if not isinstance(v, str) or not SLUG_RE.fullmatch(v):
            self.err(where, f"expected a slug like 'tur-dal', got {v!r}")
            return None
        return v

    def month(self, where, v):
        if not isinstance(v, str) or not MONTH_RE.fullmatch(v):
            self.err(where, f"expected a month as YYYY-MM, got {v!r}")
            return None
        return v

    def day(self, where, v, nullable=False):
        if v is None and nullable:
            return None
        if isinstance(v, str) and DAY_RE.fullmatch(v):
            try:
                return date.fromisoformat(v)
            except ValueError:
                pass
        self.err(where, f"expected a date as YYYY-MM-DD{' or null' if nullable else ''}, got {v!r}")
        return None

    def time(self, where, v, nullable=False):
        if v is None and nullable:
            return None
        if isinstance(v, str) and TIME_RE.fullmatch(v):
            try:
                return datetime.fromisoformat(v)
            except ValueError:
                pass
        self.err(where, f"expected an IST time like 2027-01-01T09:00:00+05:30"
                        f"{' or null' if nullable else ''}, got {v!r}")
        return None

    def unique(self, where, values, what):
        """Report repeated values, as the site's checks do: a list or an object never counts as
        a repeat (each one is reported where it stands), and true is not the same as 1."""
        seen = set()
        for v in values:
            if v is None or isinstance(v, (list, dict)):
                continue
            key = (isinstance(v, bool), v)
            if key in seen:
                self.err(where, f"{what} {v!r} appears more than once")
            seen.add(key)


def _kind(v) -> str:
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "true/false"
    if isinstance(v, (int, float)):
        return "a number"
    if isinstance(v, str):
        return f"text {v!r}" if len(v) <= 40 else "text"
    if isinstance(v, list):
        return "a list"
    if isinstance(v, dict):
        return "an object"
    return type(v).__name__


def _finite(v) -> bool:
    """Whether a number is finite. A whole number too big for a float isn't: the site's checks
    read it as Infinity."""
    try:
        return math.isfinite(v)
    except OverflowError:
        return False


def _list(v) -> list:
    """v if it's a list, else an empty list (the file's own check has already reported it)."""
    return v if isinstance(v, list) else []


# ---- one checker per kind of file -------------------------------------------------------------


def _items(c: _Check, d: dict) -> None:
    if not c.obj("", d, ("schema_version", "cpi_base", "items")):
        return
    c.field("", d, "cpi_base", c.text)
    items = c.array("items", d.get("items", []))
    if "items" in d and not items:
        c.err("items", "the list is empty")
    total = 0.0
    for i, it in enumerate(items):
        w = f"items[{i}]"
        if not c.obj(w, it, ("slug", "name", "group", "weight_in_food_pct", "retail_unit", "feeds")):
            continue
        c.field(w, it, "slug", c.slug)
        c.field(w, it, "name", c.text)
        c.field(w, it, "group", c.slug)
        weight = c.field(w, it, "weight_in_food_pct", c.number)
        if weight is not None:
            if weight <= 0:
                c.err(f"{w}.weight_in_food_pct", f"expected more than 0, got {weight}")
            total += weight
        unit = c.field(w, it, "retail_unit", c.choice, choices=RETAIL_UNITS, nullable=True)
        feeds = it.get("feeds")
        if "feeds" in it and c.obj(f"{w}.feeds", feeds, ("retail", "mandi")):
            retail = c.field(f"{w}.feeds", feeds, "retail", c.boolean)
            c.field(f"{w}.feeds", feeds, "mandi", c.boolean)
            if retail is True and unit is None and "retail_unit" in it:
                c.err(w, "feeds.retail is true, so retail_unit can't be null")
            if retail is False and unit is not None:
                c.err(w, "feeds.retail is false, so retail_unit must be null")
    c.unique("items", [it.get("slug") for it in items if isinstance(it, dict)], "slug")
    if items and abs(total - 100) > SUM_TOLERANCE:
        c.err("items", f"weight_in_food_pct adds up to {total:.4f}, not 100")


def _baselines(c: _Check, where: str, v) -> None:
    if c.obj(where, v, BASELINES):
        for b in BASELINES:
            c.field(where, v, b, c.number)


def _nowcast(c: _Check, d: dict, path_month: str, path_run: str) -> None:
    keys = ("schema_version", "month", "run", "model", "made_at", "data_through", "food",
            "baselines_mom_pct", "coverage", "sources", "items")
    if not c.obj("", d, keys):
        return
    month = c.field("", d, "month", c.month)
    run = c.field("", d, "run", c.choice, choices=RUNS)
    if month and month != path_month:
        c.err("month", f"is {month!r} but the file name says {path_month!r}")
    if run and run != path_run:
        c.err("run", f"is {run!r} but the file name says {path_run!r}")
    c.field("", d, "model", c.text)
    made_at = c.field("", d, "made_at", c.time)
    through = c.field("", d, "data_through", c.day)
    if through and month and through.strftime("%Y-%m") != month:
        c.err("data_through", f"{through} is not in {month}")
    if through and made_at and through > made_at.date():
        c.err("data_through", "is after made_at")

    food = d.get("food")
    if "food" in d and c.obj("food", food, ("mom_pct", "likely_low_pct", "likely_high_pct", "yoy_pct")):
        mom = c.field("food", food, "mom_pct", c.number)
        low = c.field("food", food, "likely_low_pct", c.number)
        high = c.field("food", food, "likely_high_pct", c.number)
        c.field("food", food, "yoy_pct", c.number, nullable=True)
        if None not in (mom, low, high) and not low <= mom <= high:
            c.err("food", f"mom_pct {mom} is not inside the likely range {low} to {high}")
    c.field("", d, "baselines_mom_pct", lambda w, v: _baselines(c, w, v))
    cov = d.get("coverage")
    if "coverage" in d and c.obj("coverage", cov, ("retail_centres", "mandis")):
        c.field("coverage", cov, "retail_centres", c.integer, nullable=True, minimum=0)
        c.field("coverage", cov, "mandis", c.integer, nullable=True, minimum=0)
    sources = c.array("sources", d.get("sources", []))
    for i, s in enumerate(sources):
        c.slug(f"sources[{i}]", s)
    c.unique("sources", sources, "source")

    item_keys = ("slug", "method", "retail_avg_rs", "retail_mom_pct", "mandi_modal_avg_rs_per_qtl",
                 "mandi_mom_pct", "arrivals_vs_3y_avg_pct", "index_mom_pct", "contribution_pp")
    items = c.array("items", d.get("items", []))
    for i, it in enumerate(items):
        w = f"items[{i}]"
        if not c.obj(w, it, item_keys):
            continue
        c.field(w, it, "slug", c.slug)
        c.field(w, it, "method", c.choice, choices=("bridge", "retail", "seasonal"))
        c.field(w, it, "retail_avg_rs", c.number, nullable=True, minimum=0)
        c.field(w, it, "retail_mom_pct", c.number, nullable=True)
        c.field(w, it, "mandi_modal_avg_rs_per_qtl", c.number, nullable=True, minimum=0)
        c.field(w, it, "mandi_mom_pct", c.number, nullable=True)
        c.field(w, it, "arrivals_vs_3y_avg_pct", c.number, nullable=True)
        c.field(w, it, "index_mom_pct", c.number)
        c.field(w, it, "contribution_pp", c.number)
    c.unique("items", [it.get("slug") for it in items if isinstance(it, dict)], "slug")


def _ledger(c: _Check, d: dict) -> None:
    if not c.obj("", d, ("schema_version", "runs")):
        return
    runs = c.array("runs", d.get("runs", []))
    for i, r in enumerate(runs):
        w = f"runs[{i}]"
        if not c.obj(w, r, ("file", "commit", "committed_at")):
            continue
        f = r.get("file")
        if "file" in r and (not isinstance(f, str) or not NOWCAST_PATH_RE.fullmatch(f)):
            c.err(f"{w}.file", f"expected a path like nowcasts/2026-12-early.json, got {f!r}")
        cm = r.get("commit")
        if "commit" in r and (not isinstance(cm, str) or not COMMIT_RE.fullmatch(cm)):
            c.err(f"{w}.commit", f"expected a 40-character lowercase commit hash, got {cm!r}")
        c.field(w, r, "committed_at", c.time)
    c.unique("runs", [r.get("file") for r in runs if isinstance(r, dict)], "file")


def _official_release(c: _Check, where: str, v) -> datetime | None:
    if v is None:
        return None
    if not c.obj(where, v, ("released_at", "food_mom_pct", "food_yoy_pct", "items_mom_pct")):
        return None
    at = c.field(where, v, "released_at", c.time)
    c.field(where, v, "food_mom_pct", c.number)
    c.field(where, v, "food_yoy_pct", c.number, nullable=True)
    items = v.get("items_mom_pct")
    if "items_mom_pct" in v:
        if not isinstance(items, dict):
            c.err(f"{where}.items_mom_pct", f"expected an object, got {_kind(items)}")
        else:
            for slug, x in items.items():
                c.slug(f"{where}.items_mom_pct", slug)
                c.number(f"{where}.items_mom_pct.{slug}", x)
    return at


def _official(c: _Check, d: dict) -> None:
    if not c.obj("", d, ("schema_version", "next_release", "months")):
        return
    nr = d.get("next_release")
    if "next_release" in d and c.obj("next_release", nr, ("month", "at")):
        c.field("next_release", nr, "month", c.month)
        c.field("next_release", nr, "at", c.time)
    months = c.array("months", d.get("months", []))
    for i, m in enumerate(months):
        w = f"months[{i}]"
        if not c.obj(w, m, ("month", "provisional", "final")):
            continue
        mo = c.field(w, m, "month", c.month)
        if mo and mo < FIRST_SHOWN_MONTH:
            c.err(f"{w}.month", f"{mo} is before {FIRST_SHOWN_MONTH}, when the 2024 base starts")
        if "provisional" in m and m["provisional"] is None:
            c.err(f"{w}.provisional", "can't be null: a month is only listed once MoSPI has released it")
        prov = _official_release(c, f"{w}.provisional", m.get("provisional"))
        fin = _official_release(c, f"{w}.final", m.get("final"))
        if prov and fin and fin < prov:
            c.err(f"{w}.final", "released_at is before the provisional release")
    c.unique("months", [m.get("month") for m in months if isinstance(m, dict)], "month")


def _backtest(c: _Check, d: dict) -> None:
    if not c.obj("", d, ("schema_version", "model", "run", "months", "items")):
        return
    c.field("", d, "model", c.text)
    c.field("", d, "run", c.choice, choices=RUNS)
    months = c.array("months", d.get("months", []))
    for i, m in enumerate(months):
        w = f"months[{i}]"
        if not c.obj(w, m, ("month", "nowcast_mom_pct", "baselines_mom_pct")):
            continue
        c.field(w, m, "month", c.month)
        c.field(w, m, "nowcast_mom_pct", c.number)
        c.field(w, m, "baselines_mom_pct", lambda ww, v: _baselines(c, ww, v))
    c.unique("months", [m.get("month") for m in months if isinstance(m, dict)], "month")
    items = c.array("items", d.get("items", []))
    for i, it in enumerate(items):
        w = f"items[{i}]"
        if not c.obj(w, it, ("slug", "from", "to", "avg_miss_pp")):
            continue
        c.field(w, it, "slug", c.slug)
        start = c.field(w, it, "from", c.month)
        end = c.field(w, it, "to", c.month)
        if start and end and start > end:
            c.err(w, f"'from' {start} is after 'to' {end}")
        miss = it.get("avg_miss_pp")
        if "avg_miss_pp" in it:
            if not isinstance(miss, dict):
                c.err(f"{w}.avg_miss_pp", f"expected an object, got {_kind(miss)}")
            else:
                if "model" not in miss:
                    c.err(f"{w}.avg_miss_pp", "missing field 'model'")
                for k, x in miss.items():
                    if k == "model":
                        c.number(f"{w}.avg_miss_pp.model", x, minimum=0)
                    elif k in BASELINES:
                        c.number(f"{w}.avg_miss_pp.{k}", x, nullable=True, minimum=0)
                    else:
                        c.err(f"{w}.avg_miss_pp", f"unexpected field '{k}'")
    c.unique("items", [it.get("slug") for it in items if isinstance(it, dict)], "slug")


def _consecutive_days(c: _Check, where: str, days: list[date | None], max_len: int | None = None):
    """Dates must run oldest first, one per calendar day, with no gaps or repeats."""
    known = [x for x in days if x is not None]
    for a, b in zip(known, known[1:]):
        if (b - a).days != 1:
            c.err(where, f"dates must be consecutive days, oldest first: {a} is followed by {b}")
            break
    if max_len is not None and len(days) > max_len:
        c.err(where, f"keeps {len(days)} days; at most {max_len} are kept")


def _prices(c: _Check, d: dict, path_slug: str) -> None:
    if not c.obj("", d, ("schema_version", "slug", "days")):
        return
    slug = c.field("", d, "slug", c.slug)
    if slug and slug != path_slug:
        c.err("slug", f"is {slug!r} but the file name says {path_slug!r}")
    days = c.array("days", d.get("days", []))
    dates = []
    for i, day in enumerate(days):
        w = f"days[{i}]"
        keys = ("date", "retail_avg_rs", "mandi_modal_median_rs_per_qtl", "arrivals_tonnes")
        if not c.obj(w, day, keys):
            dates.append(None)
            continue
        dates.append(c.field(w, day, "date", c.day))
        c.field(w, day, "retail_avg_rs", c.number, nullable=True, minimum=0)
        c.field(w, day, "mandi_modal_median_rs_per_qtl", c.number, nullable=True, minimum=0)
        c.field(w, day, "arrivals_tonnes", c.number, nullable=True, minimum=0)
    _consecutive_days(c, "days", dates)


def _health(c: _Check, d: dict) -> None:
    if not c.obj("", d, ("schema_version", "last_ingest_at", "sources", "gaps")):
        return
    c.field("", d, "last_ingest_at", c.time)
    sources = c.array("sources", d.get("sources", []))
    for i, s in enumerate(sources):
        w = f"sources[{i}]"
        keys = ("id", "name", "status", "last_checked_at", "last_success_at", "note", "days")
        if not c.obj(w, s, keys):
            continue
        c.field(w, s, "id", c.slug)
        c.field(w, s, "name", c.text)
        c.field(w, s, "status", c.choice, choices=SOURCE_STATUSES)
        c.field(w, s, "last_checked_at", c.time)
        c.field(w, s, "last_success_at", c.time, nullable=True)
        c.field(w, s, "note", c.text, nullable=True)
        dates = []
        for j, day in enumerate(c.array(f"{w}.days", s.get("days", []))):
            dw = f"{w}.days[{j}]"
            if not c.obj(dw, day, ("date", "status")):
                dates.append(None)
                continue
            dates.append(c.field(dw, day, "date", c.day))
            c.field(dw, day, "status", c.choice, choices=DAY_STATUSES)
        _consecutive_days(c, f"{w}.days", dates, HEALTH_DAYS_KEPT)
    ids = [s.get("id") for s in sources if isinstance(s, dict)]
    c.unique("sources", ids, "id")

    for i, g in enumerate(c.array("gaps", d.get("gaps", []))):
        w = f"gaps[{i}]"
        if not c.obj(w, g, ("date", "source", "status", "resolved_on", "note")):
            continue
        on = c.field(w, g, "date", c.day)
        src = c.field(w, g, "source", c.slug)
        if src and src not in ids:
            c.err(f"{w}.source", f"{src!r} is not one of the sources listed in this file")
        c.field(w, g, "status", c.choice, choices=GAP_STATUSES)
        resolved = c.field(w, g, "resolved_on", c.day, nullable=True)
        if on and resolved and resolved < on:
            c.err(f"{w}.resolved_on", "is before the gap's date")
        c.field(w, g, "note", c.text, nullable=True)


# ---- checks that need items.json ---------------------------------------------------------------


def _against_items(c: _Check, kind: str, d: dict, items: dict[str, dict]) -> None:
    def known(where, slug):
        if isinstance(slug, str) and slug not in items:
            c.err(where, f"{slug!r} is not an item in items.json")

    if kind == "nowcast":
        rows = [it for it in _list(d.get("items")) if isinstance(it, dict)]
        for i, it in enumerate(rows):
            known(f"items[{i}].slug", it.get("slug"))
        present = {it.get("slug") for it in rows if isinstance(it.get("slug"), str)}
        missing = [s for s in items if s not in present]
        if missing:
            shown = ", ".join(missing[:5]) + (f" and {len(missing) - 5} more" if len(missing) > 5 else "")
            c.err("items", f"every item in items.json must appear; missing {shown}")
        contribs = [it.get("contribution_pp") for it in rows]
        mom = d.get("food", {}).get("mom_pct") if isinstance(d.get("food"), dict) else None
        if all(_is_num(x) for x in contribs) and _is_num(mom):
            total = sum(contribs)
            if abs(total - mom) > SUM_TOLERANCE:
                c.err("items", f"contribution_pp adds up to {total:.4f}, but food.mom_pct is {mom}")
    elif kind == "official":
        for i, m in enumerate(_list(d.get("months"))):
            for part in ("provisional", "final"):
                rel = m.get(part) if isinstance(m, dict) else None
                if isinstance(rel, dict) and isinstance(rel.get("items_mom_pct"), dict):
                    for slug in rel["items_mom_pct"]:
                        known(f"months[{i}].{part}.items_mom_pct", slug)
    elif kind == "backtest":
        for i, it in enumerate(_list(d.get("items"))):
            if isinstance(it, dict):
                known(f"items[{i}].slug", it.get("slug"))
    elif kind == "prices":
        known("slug", d.get("slug"))


def _is_num(x) -> bool:
    return isinstance(x, (int, float)) and not isinstance(x, bool) and _finite(x)


# ---- public ------------------------------------------------------------------------------------


def check_file(relpath: str, data, items: dict[str, dict] | None = None) -> list[str]:
    """Check one file's contents. relpath is its path inside pipeline-data/, such as
    'nowcasts/2026-12-early.json'. Pass items (slug -> item from items.json) to also check
    the slugs it uses against items.json."""
    c = _Check(relpath)
    kind = kind_of(relpath)
    if kind is None:
        c.err("", "this file doesn't belong in pipeline-data/ (see PIPELINE-DATA.md)")
        return c.errors
    if not isinstance(data, dict):
        c.err("", f"expected an object at the top, got {_kind(data)}")
        return c.errors
    if next(iter(data), None) != "schema_version":
        c.err("", "the first field must be schema_version")
    if data.get("schema_version") != SCHEMA_VERSION or isinstance(data.get("schema_version"), bool):
        c.err("schema_version", f"expected {SCHEMA_VERSION}, got {data.get('schema_version')!r}")

    if kind == "items":
        _items(c, data)
    elif kind == "nowcast":
        m = NOWCAST_PATH_RE.fullmatch(relpath)
        _nowcast(c, data, m.group(1), m.group(2))
    elif kind == "ledger":
        _ledger(c, data)
    elif kind == "official":
        _official(c, data)
    elif kind == "backtest":
        _backtest(c, data)
    elif kind == "prices":
        _prices(c, data, PRICES_PATH_RE.fullmatch(relpath).group(1))
    elif kind == "health":
        _health(c, data)

    if items is not None and kind != "items":
        _against_items(c, kind, data, items)
    return c.errors


def load_json(path: Path):
    """Parse a JSON file, refusing NaN and Infinity, which aren't valid JSON."""
    def refuse(name):
        raise ValueError(f"{name} is not valid JSON")
    return json.loads(path.read_text(encoding="utf-8"), parse_constant=refuse)


def check_folder(data_dir: Path) -> tuple[list[str], int]:
    """Check every file in pipeline-data/ and how they fit together.
    Returns the errors and the number of files checked."""
    errors: list[str] = []
    if not data_dir.is_dir():
        return [f"{data_dir} doesn't exist"], 0
    paths = sorted(p for p in data_dir.rglob("*") if p.is_file())
    loaded: dict[str, object] = {}
    for p in paths:
        rel = p.relative_to(data_dir).as_posix()
        if kind_of(rel) is None:
            errors.append(f"{rel}: this file doesn't belong in pipeline-data/ (see PIPELINE-DATA.md)")
            continue
        try:
            loaded[rel] = load_json(p)
        except (ValueError, UnicodeDecodeError) as e:
            errors.append(f"{rel}: not valid JSON: {e}")

    items = None
    if "items.json" in loaded:
        item_errors = check_file("items.json", loaded["items.json"])
        errors += item_errors
        if not item_errors:
            items = {it["slug"]: it for it in loaded["items.json"]["items"]}
    elif loaded:
        errors.append("items.json: missing; every other file names its items by their slug in it")

    for rel, data in loaded.items():
        if rel != "items.json":
            errors += check_file(rel, data, items)

    # Files that point at other files.
    ledger = loaded.get("ledger.json")
    if isinstance(ledger, dict):
        for i, r in enumerate(ledger.get("runs", []) if isinstance(ledger.get("runs"), list) else []):
            f = r.get("file") if isinstance(r, dict) else None
            if isinstance(f, str) and f not in loaded:
                errors.append(f"ledger.json: runs[{i}].file: {f} is not in pipeline-data/")
    health = loaded.get("health.json")
    if isinstance(health, dict) and isinstance(health.get("sources"), list):
        ids = {s.get("id") for s in health["sources"]
               if isinstance(s, dict) and isinstance(s.get("id"), str)}
        for rel, data in loaded.items():
            if kind_of(rel) == "nowcast" and isinstance(data, dict) and isinstance(data.get("sources"), list):
                for s in data["sources"]:
                    if isinstance(s, str) and s not in ids:
                        errors.append(f"{rel}: sources: {s!r} is not a source id in health.json")
    return errors, len(loaded)
