"""Training history from before the 2024 base: MoSPI's old CPI series (base 2012=100), linked to the
2024 base with MoSPI's own formula.

The linking factor of an item is the geometric mean of its new-series indices in the overlap year,
2025, divided by the geometric mean of its old-series indices in the same months. Old indices before
2025 are multiplied by it. From January 2025 the history uses the new series itself.

The files live in pipeline/history/ and stay inside the pipeline: the site never reads them.
"""

import csv
import math
import os
import statistics
from dataclasses import dataclass, field
from pathlib import Path

from . import mospi
from .files import PIPELINE_DIR

RAW_DIR = PIPELINE_DIR / "raw" / "cpi2012"  # the old series as fetched; it ended in December 2025
HISTORY_DIR = PIPELINE_DIR / "history"
OVERLAP_YEAR = 2025
FOOD = "food"  # links.csv's row for the food index (CFPI); no item has this slug
FOOD_OLD_NAME = "Consumer Food Price Index (CFPI)"
INDEX_DECIMALS = 4
FACTOR_DECIMALS = 6
MIN_PAIRS_FOR_CORR = 3  # fewer month-on-month pairs than this give no correlation


def _months(first_year: int, last_year: int) -> list[str]:
    return [f"{y}-{m:02d}" for y in range(first_year, last_year + 1) for m in range(1, 13)]


def _gmean(values: list[float]) -> float:
    return math.exp(sum(math.log(v) for v in values) / len(values))


def _write_csv(path: Path, header: list[str], rows: list[list]) -> None:
    """Write the whole file and then move it into place, so a crash can't leave half a file."""
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    with open(tmp, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(header)
        w.writerows(rows)
    os.replace(tmp, path)


def _cell(x: float | None, decimals: int) -> str:
    return "" if x is None else str(round(x, decimals))


# ---- the old series, kept as fetched ----------------------------------------------------------------

def _read_wide(path: Path) -> dict[str, dict[str, float]]:
    """A wide CSV (a month column, then one column per series) as series -> {month: value}."""
    with open(path, encoding="utf-8", newline="") as f:
        reader = csv.reader(f)
        header = next(reader)
        out: dict[str, dict[str, float]] = {name: {} for name in header[1:]}
        for row in reader:
            for name, cell in zip(header[1:], row[1:]):
                if cell:
                    out[name][row[0]] = float(cell)
    return out


def _write_wide(path: Path, series: dict[str, dict[str, float]], months: list[str]) -> None:
    names = list(series)
    _write_csv(path, ["month", *names],
               [[m, *(_cell(series[n].get(m), INDEX_DECIMALS) for n in names)] for m in months])


def old_series(names: list[str], codes: dict[str, str]) -> tuple[dict[str, dict[str, float]],
                                                                dict[str, float], bool]:
    """The old item indices for names and the old food index, from raw/cpi2012/. When that folder
    lacks any of names, both are fetched again and saved. The last value says whether they were."""
    items_path, food_path = RAW_DIR / "items.csv", RAW_DIR / "food.csv"
    if items_path.exists() and food_path.exists():
        saved = _read_wide(items_path)
        if all(n in saved for n in names):
            return {n: saved[n] for n in names}, _read_wide(food_path)["index"], False
    old = mospi.old_item_indices(sorted(names), codes)
    food = mospi.old_food_index()
    _write_wide(items_path, old, _months(mospi.OLD_ITEMS_FROM, mospi.OLD_LAST_YEAR))
    _write_wide(food_path, {"index": food}, _months(mospi.OLD_FOOD_FROM, mospi.OLD_LAST_YEAR))
    return old, food, True


# ---- linking ------------------------------------------------------------------------------------------

@dataclass
class Link:
    """How one old series links to its new one, and how well the two agreed in 2025."""
    slug: str
    old_name: str
    old_code: str
    factor: float
    overlap_months: int  # months of 2025 that both series have
    mom_pairs: int  # month-on-month changes in 2025 that both series have
    mom_corr: float | None  # correlation of those changes; none if too few or one series is flat
    mom_gap_pp: float | None  # average gap between them, in percentage points
    seam_linked_pct: float | None  # change into January 2025 on the linked history
    seam_old_pct: float | None  # the old series' own change into January 2025


def link(slug: str, old_name: str, old_code: str, old: dict[str, float],
         new: dict[str, float]) -> Link | None:
    """The link between an old series and a new one, or None if 2025 has no month in common."""
    year = _months(OVERLAP_YEAR, OVERLAP_YEAR)
    common = [m for m in year if m in old and m in new]
    if not common:
        return None
    # rounded as links.csv shows it, so the history can be rebuilt from that file exactly
    factor = round(_gmean([new[m] for m in common]) / _gmean([old[m] for m in common]), FACTOR_DECIMALS)
    pairs = [(a, b) for a, b in zip(year, year[1:]) if a in common and b in common]
    d_old = [100 * (old[b] / old[a] - 1) for a, b in pairs]
    d_new = [100 * (new[b] / new[a] - 1) for a, b in pairs]
    corr = None
    if len(pairs) >= MIN_PAIRS_FOR_CORR and statistics.pstdev(d_old) > 0 and statistics.pstdev(d_new) > 0:
        corr = statistics.correlation(d_old, d_new)
    gap = statistics.mean(abs(x - y) for x, y in zip(d_old, d_new)) if pairs else None
    dec, jan = f"{OVERLAP_YEAR - 1}-12", f"{OVERLAP_YEAR}-01"
    seam_linked = seam_old = None
    if dec in old and jan in new:
        seam_linked = 100 * (new[jan] / (old[dec] * factor) - 1)
    if dec in old and jan in old:
        seam_old = 100 * (old[jan] / old[dec] - 1)
    return Link(slug, old_name, old_code, factor, len(common), len(pairs), corr, gap, seam_linked,
                seam_old)


def linked(old: dict[str, float], factor: float, new: dict[str, float], months: list[str]) -> dict:
    """The history of one series: old indices times the factor before 2025, new ones from then."""
    first_new = f"{OVERLAP_YEAR}-01"
    return {m: (new.get(m) if m >= first_new else (old[m] * factor if m in old else None))
            for m in months}


# ---- the run --------------------------------------------------------------------------------------------

@dataclass
class Result:
    """What a history run did, for the command line to report."""
    links: list[Link] = field(default_factory=list)  # the food index first, then items
    unlinked: list[str] = field(default_factory=list)  # slugs with no history before 2025
    fetched: bool = False
    linked_weight_pct: float = 0.0
    first_item_month: str = ""
    first_food_month: str = ""
    last_month: str = ""
    notes: list[str] = field(default_factory=list)


def run(rows: list[dict]) -> Result:
    """Build pipeline/history/ from MoSPI's old and new series. If a check fails, nothing is written
    to history/ (a fetched old series is still saved in raw/cpi2012/)."""
    res = Result()
    wanted = {r["slug"]: r["cpi2012_name"] for r in rows if r["cpi2012_name"]}
    codes = mospi.old_item_codes()
    unknown = [f"{slug} ({name})" for slug, name in wanted.items() if name not in codes]
    if unknown:
        raise ValueError("items.csv names old-series items MoSPI doesn't list: " + ", ".join(unknown))
    old, food_old, res.fetched = old_series(sorted(set(wanted.values())), codes)
    bad = [f"{n} {m}" for n, s in [*old.items(), (FOOD_OLD_NAME, food_old)] for m, v in s.items() if v <= 0]
    if bad:
        raise ValueError(f"raw/cpi2012/ holds an index of 0 or below: {', '.join(bad[:3])}")
    item_months = _months(mospi.OLD_ITEMS_FROM, OVERLAP_YEAR)
    food_months = _months(mospi.OLD_FOOD_FROM, OVERLAP_YEAR)
    missing_food = [m for m in food_months if m not in food_old]
    if missing_food:
        raise mospi.MospiError(f"the old food index lacks {len(missing_food)} month(s), such as "
                               f"{', '.join(missing_food[:3])}")

    # the new series in the overlap year: food_indices fails if any month lacks an item
    new = mospi.food_indices([r["cpi_code"] for r in rows], OVERLAP_YEAR)
    year = _months(OVERLAP_YEAR, OVERLAP_YEAR)
    if [m for m in year if m not in new] or len(new) != len(year):
        raise mospi.MospiError(f"MoSPI's new series doesn't have exactly the 12 months of {OVERLAP_YEAR}")
    food_new = {m: new[m].food_index for m in year}

    food_link = link(FOOD, FOOD_OLD_NAME, f"group {mospi.OLD_FOOD_GROUP}", food_old, food_new)
    res.links.append(food_link)
    food_rows = [[m, _cell(v, INDEX_DECIMALS)]
                 for m, v in linked(food_old, food_link.factor, food_new, food_months).items()]

    total = sum(float(r["cpi_weight"]) for r in rows)
    columns: dict[str, dict] = {}
    for r in rows:
        slug, name = r["slug"], r["cpi2012_name"]
        mine = {m: new[m].items[r["cpi_code"]] for m in year}
        lk = link(slug, name, codes[name], old[name], mine) if name else None
        if name and lk is None:
            res.notes.append(f"{slug}: {name} has no month of {OVERLAP_YEAR} in the old series, "
                             "so it isn't linked")
        if lk:
            res.links.append(lk)
            res.linked_weight_pct += float(r["cpi_weight"]) / total * 100
            columns[slug] = linked(old[name], lk.factor, mine, item_months)
        else:
            res.unlinked.append(slug)
            columns[slug] = {m: mine.get(m) for m in item_months}

    item_links = res.links[1:]
    gap_months = [m for m in item_months[:-12]
                  if item_links and all(m not in old[lk.old_name] for lk in item_links)]
    if gap_months:
        res.notes.append(f"No old item has an index for {', '.join(gap_months)}; MoSPI didn't "
                         "publish those months")

    slugs = [r["slug"] for r in rows]
    _write_csv(HISTORY_DIR / "cpi-items.csv", ["month", *slugs],
               [[m, *(_cell(columns[s][m], INDEX_DECIMALS) for s in slugs)] for m in item_months])
    _write_csv(HISTORY_DIR / "cpi-food.csv", ["month", "index"], food_rows)
    _write_csv(HISTORY_DIR / "links.csv",
               ["slug", "cpi2012_name", "cpi2012_code", "link_factor", "overlap_months", "mom_pairs",
                "mom_corr", "mom_gap_pp", "seam_linked_pct", "seam_old_pct"],
               [[lk.slug, lk.old_name, lk.old_code, _cell(lk.factor, FACTOR_DECIMALS), lk.overlap_months,
                 lk.mom_pairs, _cell(lk.mom_corr, 3), _cell(lk.mom_gap_pp, 2),
                 _cell(lk.seam_linked_pct, 2), _cell(lk.seam_old_pct, 2)] for lk in res.links])
    res.first_item_month, res.first_food_month, res.last_month = item_months[0], food_months[0], year[-1]
    return res
