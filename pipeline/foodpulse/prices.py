"""prices/<slug>.json: one item's daily prices.

The mandi and retail ingests each fill in their own fields and keep the other fields as they are.
"""

from datetime import date, timedelta
from pathlib import Path

from .checks import load_json
from .files import DATA_DIR, write_json

FIELDS = ("retail_avg_rs", "mandi_modal_median_rs_per_qtl", "arrivals_tonnes")


def update(slug: str, fields: tuple[str, ...], first: date, last: date,
           values: dict[date, dict], items: dict) -> Path:
    """Set the named fields of prices/<slug>.json for every day from first to last, from values,
    and null on the days values lacks. Other fields, and days outside first..last, are kept."""
    path = DATA_DIR / "prices" / f"{slug}.json"
    old = {d["date"]: d for d in load_json(path)["days"]} if path.exists() else {}
    known = [date.fromisoformat(d) for d in old] + [first, last]
    day, end = min(known), max(known)
    days = []
    while day <= end:
        entry = {"date": day.isoformat()} | {f: old.get(day.isoformat(), {}).get(f) for f in FIELDS}
        if first <= day <= last:
            for f in fields:
                entry[f] = values.get(day, {}).get(f)
        days.append(entry)
        day += timedelta(days=1)
    return write_json(f"prices/{slug}.json", {"schema_version": 1, "slug": slug, "days": days}, items)
