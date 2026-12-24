"""The CPI food items: read pipeline/items.csv and write pipeline-data/items.json."""

import csv
from pathlib import Path

from .checks import RETAIL_UNITS, SLUG_RE
from .files import ITEMS_CSV, write_json

CPI_BASE = "2024=100"
GROUPS = ("cereals", "meat", "fish", "milk", "eggs", "oils-fats", "fruits-nuts", "vegetables",
          "pulses", "sugar", "spices", "other-food")
COLUMNS = ("slug", "name", "group", "cpi_code", "mospi_item_code", "cpi_name", "cpi_weight",
           "cpi2012_name", "retail_unit", "doca_names", "mandi_names", "notes")
WEIGHT_DECIMALS = 4


def names(cell: str) -> list[str]:
    """A list cell in items.csv, such as 'Soya Oil; Sunflower Oil; Palm Oil'."""
    return [n.strip() for n in cell.split(";") if n.strip()]


def read_table(path: Path = ITEMS_CSV) -> list[dict]:
    """Read items.csv, stopping at the first row that can't be right."""
    with open(path, encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        if tuple(reader.fieldnames or ()) != COLUMNS:
            raise ValueError(f"{path.name}: columns must be {', '.join(COLUMNS)}")
        rows = list(reader)
    seen: set[str] = set()
    for n, r in enumerate(rows, start=2):  # row 1 is the header
        where = f"{path.name} row {n} ({r['slug'] or 'no slug'})"
        if not SLUG_RE.fullmatch(r["slug"]):
            raise ValueError(f"{where}: slug must be lowercase words joined by hyphens")
        if r["slug"] in seen:
            raise ValueError(f"{where}: slug appears more than once")
        seen.add(r["slug"])
        if not r["name"].strip() or not r["cpi_name"].strip() or not r["cpi_code"].strip():
            raise ValueError(f"{where}: name, cpi_name and cpi_code are required")
        if r["group"] not in GROUPS:
            raise ValueError(f"{where}: group must be one of {', '.join(GROUPS)}")
        if not r["mospi_item_code"].isdigit():
            raise ValueError(f"{where}: mospi_item_code must be a whole number")
        try:
            if float(r["cpi_weight"]) <= 0:
                raise ValueError
        except ValueError:
            raise ValueError(f"{where}: cpi_weight must be a number above 0") from None
        if r["retail_unit"] and r["retail_unit"] not in RETAIL_UNITS:
            raise ValueError(f"{where}: retail_unit must be blank or one of {', '.join(RETAIL_UNITS)}")
        if r["retail_unit"] and not names(r["doca_names"]):
            raise ValueError(f"{where}: retail_unit is set but doca_names is blank")
        if len(names(r["mandi_names"])) > 1:
            raise ValueError(f"{where}: mandi_names must hold one name at most")
        if r["cpi2012_name"] != r["cpi2012_name"].strip() or ";" in r["cpi2012_name"]:
            raise ValueError(f"{where}: cpi2012_name must be one old-series item name, without spaces "
                             "around it")
    return rows


def build(rows: list[dict]) -> dict:
    """items.json's contents. An item has a retail feed when DoCA prices it and its unit is known."""
    total = sum(float(r["cpi_weight"]) for r in rows)
    items = []
    for r in rows:
        retail = bool(names(r["doca_names"])) and bool(r["retail_unit"])
        items.append({
            "slug": r["slug"],
            "name": r["name"],
            "group": r["group"],
            "weight_in_food_pct": round(float(r["cpi_weight"]) / total * 100, WEIGHT_DECIMALS),
            "retail_unit": r["retail_unit"] if retail else None,
            "feeds": {"retail": retail, "mandi": bool(names(r["mandi_names"]))},
        })
    return {"schema_version": 1, "cpi_base": CPI_BASE, "items": items}


def write(rows: list[dict] | None = None) -> Path:
    return write_json("items.json", build(read_table() if rows is None else rows))
