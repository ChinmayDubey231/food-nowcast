"""MoSPI's official figures: build and update pipeline-data/official.json.

MoSPI first publishes a month as provisional. With the next month's release it becomes final.
MoSPI's API serves only today's figure, so the provisional one has to be saved on the day it
comes out. Each update adds the newest month as provisional and fills in the month before it as
final. A provisional figure, once saved, is never changed, because scores use it.
"""

from datetime import date, datetime, timedelta, timezone

from . import mospi
from .checks import load_json
from .files import DATA_DIR, write_json

IST = timezone(timedelta(hours=5, minutes=30))

# 2025 months on the 2024 base were first published all at once, with the new series.
# They were never released as provisional and then final.
NEW_SERIES_PUBLISHED_AT = "2026-02-12T16:00:00+05:30"
FIRST_FINAL_MONTH = "2026-01"

# Months released before the pipeline existed were checked against MoSPI's press releases,
# January to October 2026. Their food figures as first published match today's, except these.
CHECKED_THROUGH = "2026-10"
FIRST_PUBLISHED_FOOD = {  # month: (food index, food year-on-year %) as first published
    "2026-08": (110.71, 5.95),  # later revised to 110.73 and 5.97
}


def next_month(month: str) -> str:
    y, m = map(int, month.split("-"))
    return f"{y + 1}-01" if m == 12 else f"{y}-{m + 1:02d}"


def previous_month(month: str) -> str:
    y, m = map(int, month.split("-"))
    return f"{y - 1}-12" if m == 1 else f"{y}-{m - 1:02d}"


def release_time(month: str) -> str:
    """When MoSPI releases a month's CPI: 4 PM IST on the 12th of the next month, or on the next
    working day if the 12th falls on a weekend (MoSPI's advance release calendar). Public holidays
    also move it, and those aren't known here."""
    y, m = map(int, next_month(month).split("-"))
    day = date(y, m, 12)
    while day.weekday() >= 5:  # Saturday or Sunday
        day += timedelta(days=1)
    return f"{day.isoformat()}T16:00:00+05:30"


def _pct(new: float, old: float) -> float:
    return round((new / old - 1) * 100, 2)


def _release(month: str, released_at: str, data: dict[str, mospi.MonthIndices],
             slug_by_code: dict[str, str], food: tuple[float, float | None] | None = None) -> dict:
    """One release of a month. Month-on-month changes are against the previous month's index as
    MoSPI serves it now, which is its final figure, as it was when this month was released."""
    now, before = data[month], data[previous_month(month)]
    food_index, food_yoy = food if food else (now.food_index, now.food_yoy_pct)
    return {
        "released_at": released_at,
        "food_mom_pct": _pct(food_index, before.food_index),
        "food_yoy_pct": food_yoy,
        "items_mom_pct": {slug: _pct(now.items[code], before.items[code])
                          for code, slug in slug_by_code.items()},
    }


def _food(r: dict) -> tuple:
    return (r["food_mom_pct"], r["food_yoy_pct"])


def update(existing: dict | None, data: dict[str, mospi.MonthIndices],
           slug_by_code: dict[str, str]) -> tuple[dict, list[str]]:
    """official.json's new contents, and notes on anything that needs a person to look at it."""
    notes: list[str] = []
    old = {m["month"]: m for m in (existing or {}).get("months", [])}
    newest = max(data)
    months = dict(old)
    for month in data:
        if previous_month(month) not in data:
            continue  # the first month (January 2025) has nothing to compare with
        entry = old.get(month)
        is_new_series_month = month < FIRST_FINAL_MONTH
        if entry is None:
            if month == newest:
                provisional = _release(month, release_time(month), data, slug_by_code)
            elif is_new_series_month:
                provisional = _release(month, NEW_SERIES_PUBLISHED_AT, data, slug_by_code)
            else:
                if month > CHECKED_THROUGH:
                    notes.append(f"{month}: its provisional figure wasn't saved when it came out, so "
                                 f"today's figure is used instead. Check it against MoSPI's press release.")
                provisional = _release(month, release_time(month), data, slug_by_code,
                                       FIRST_PUBLISHED_FOOD.get(month))
            final = None
            if month != newest and not is_new_series_month:
                final = _release(month, release_time(next_month(month)), data, slug_by_code)
            months[month] = {"month": month, "provisional": provisional, "final": final}
        elif month != newest and not is_new_series_month:
            now = _release(month, release_time(next_month(month)), data, slug_by_code)
            if entry["final"] is None:
                entry["final"] = now
            elif _food(entry["final"]) != _food(now):
                notes.append(f"{month}: MoSPI has changed its food figures since they were final "
                             f"({_food(entry['final'])} then, {_food(now)} now). The file keeps the final ones.")
    nr = next_month(newest)
    result = {
        "schema_version": 1,
        "next_release": {"month": nr, "at": release_time(nr)},
        "months": [months[m] for m in sorted(months, reverse=True)],
    }
    return result, notes


def run(rows: list[dict]) -> tuple[dict, list[str]]:
    """Fetch from MoSPI and write official.json. rows are items.csv's rows."""
    slug_by_code = {r["cpi_code"]: r["slug"] for r in rows}
    data = mospi.food_indices(list(slug_by_code), datetime.now(IST).year)
    path = DATA_DIR / "official.json"
    existing = load_json(path) if path.exists() else None
    result, notes = update(existing, data, slug_by_code)
    items = {r["slug"]: r for r in rows}
    write_json("official.json", result, items)
    return result, notes
