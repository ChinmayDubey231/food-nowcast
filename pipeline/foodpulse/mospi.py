"""Official CPI figures from MoSPI, through its MCP server (no account needed).

The server speaks JSON-RPC over HTTP POST and answers as server-sent events. Its get_data tool
passes the filters on to MoSPI's CPI API, which returns at most 100 rows per page.

The old series (base 2012=100) ends in December 2025. Its item indices start in January 2014 and
its food index (CFPI) in January 2013, all-India combined.
"""

import json
import time
import urllib.error
import urllib.request
from dataclasses import dataclass, field

MCP_URL = "https://mcp.mospi.gov.in/"
USER_AGENT = "foodpulse-pipeline"
PAGE_SIZE = 100  # the most the CPI API accepts
FIRST_YEAR = 2025  # the 2024 base starts in January 2025
FOOD_CODE = "01.1"  # the Food group: the consumer food price index (CFPI)
MONTHS = ("January", "February", "March", "April", "May", "June", "July", "August", "September",
          "October", "November", "December")


class MospiError(Exception):
    pass


@dataclass
class MonthIndices:
    """One month's all-India combined indices, as MoSPI serves them today."""
    food_index: float
    food_yoy_pct: float | None  # MoSPI's own year-on-year rate; none for 2025 on this base
    items: dict[str, float] = field(default_factory=dict)  # COICOP code -> index


def _call(arguments: dict, attempts: int = 3, tool: str = "get_data") -> dict:
    body = json.dumps({"jsonrpc": "2.0", "id": 1, "method": "tools/call",
                       "params": {"name": tool, "arguments": arguments}}).encode()
    headers = {"Content-Type": "application/json", "Accept": "application/json, text/event-stream",
               "MCP-Protocol-Version": "2025-06-18", "User-Agent": USER_AGENT}
    for attempt in range(1, attempts + 1):
        try:
            req = urllib.request.Request(MCP_URL, data=body, method="POST", headers=headers)
            with urllib.request.urlopen(req, timeout=120) as r:
                raw = r.read().decode("utf-8")
            events = [json.loads(line[6:]) for line in raw.splitlines() if line.startswith("data: ")]
            message = events[-1] if events else json.loads(raw)
            if "error" in message:
                raise MospiError(f"MCP error: {message['error']}")
            payload = json.loads(message["result"]["content"][0]["text"])
            if "error" in payload:
                raise MospiError(f"CPI API error: {payload['error'][:300]}")
            return payload
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, KeyError, IndexError) as e:
            if attempt == attempts:
                raise MospiError(f"MoSPI didn't answer after {attempts} tries: {e}") from e
            time.sleep(10 * attempt)
    raise AssertionError("unreachable")


def cpi_rows(year: int) -> list[dict]:
    """Every all-India combined row of the Food and beverages division for one year: its groups,
    classes, subclasses and items. A year with no data yet gives an empty list."""
    rows, page, pages = [], 1, 1
    while page <= pages:
        payload = _call({"dataset": "CPI", "filters": {
            "base_year": "2024", "series": "Current", "year": str(year), "state_code": "1",
            "sector_code": "3", "division_code": "1", "limit": str(PAGE_SIZE), "page": str(page),
            "Format": "JSON"}})
        rows += payload.get("data") or []
        pages = int(payload.get("meta_data", {}).get("totalPages", 1))
        page += 1
    return rows


def food_indices(item_codes: list[str], last_year: int) -> dict[str, MonthIndices]:
    """The food index and each item's index for every month from January 2025, keyed 'YYYY-MM'.
    Fails if any month lacks the food index or one of item_codes, so no partial month gets through."""
    months: dict[str, MonthIndices] = {}
    items: dict[str, dict[str, float]] = {}
    for year in range(FIRST_YEAR, last_year + 1):
        try:
            rows = cpi_rows(year)
        except MospiError as e:
            # Until the year's first release, MoSPI rejects the year instead of sending no rows.
            if year == last_year > FIRST_YEAR and "Invalid filter value" in str(e) and f"year={year}" in str(e):
                continue
            raise
        for r in rows:
            month = f"{r['year']}-{MONTHS.index(r['month']) + 1:02d}"
            code = r.get("code")
            if code == FOOD_CODE:
                yoy = r.get("inflation")
                months[month] = MonthIndices(float(r["index"]), float(yoy) if yoy not in (None, "") else None)
            elif r.get("item") and code in item_codes:
                items.setdefault(month, {})[code] = float(r["index"])
    for month, m in months.items():
        missing = [c for c in item_codes if c not in items.get(month, {})]
        if missing:
            raise MospiError(f"{month}: MoSPI returned no index for {len(missing)} item(s), "
                             f"such as {', '.join(missing[:3])}")
        m.items = items[month]
    extra = sorted(set(items) - set(months))
    if extra:
        raise MospiError(f"{', '.join(extra)}: item indices but no food index")
    return dict(sorted(months.items()))


# ---- the old series, base 2012=100 -----------------------------------------------------------------

OLD_LAST_YEAR = 2025  # the old series ends in December 2025
OLD_ITEMS_FROM = 2014  # its item indices start in January 2014
OLD_FOOD_FROM = 2013  # its food index (CFPI) starts in January 2013
OLD_FOOD_GROUP = "7"  # "Consumer Food Price"
OLD_ALL_INDIA = "99"


def old_item_codes() -> dict[str, str]:
    """The old series' item names and codes: name -> code. Data rows carry only the name."""
    payload = _call({"dataset": "CPI", "base_year": "2012", "level": "Item"}, tool="get_metadata")
    items = payload.get("data", {}).get("item") or []
    codes = {i["item_name"]: i["item_code"] for i in items}
    if not codes or len(codes) < len(items):
        raise MospiError("MoSPI's list of old-series items is empty or names an item twice")
    return codes


def _month(r: dict) -> str:
    return f"{r['year']}-{MONTHS.index(r['month']) + 1:02d}"


def _old_rows(filters: dict) -> list[dict]:
    """Every row for these filters, page by page. Fails if the pages don't add up to the total."""
    rows, page, pages, total = [], 1, 1, 0
    while page <= pages:
        payload = _call({"dataset": "CPI", "filters": {
            "base_year": "2012", "series": "Current", "state_code": OLD_ALL_INDIA, "limit": str(PAGE_SIZE),
            "page": str(page), "Format": "JSON", **filters}})
        rows += payload.get("data") or []
        meta = payload.get("meta_data", {})
        pages, total = int(meta.get("totalPages", 1)), int(meta.get("totalRecords", 0))
        page += 1
    if len(rows) != total:
        raise MospiError(f"MoSPI promised {total} rows but sent {len(rows)} ({filters})")
    return rows


def old_item_indices(names: list[str], codes: dict[str, str],
                     first_year: int = OLD_ITEMS_FROM) -> dict[str, dict[str, float]]:
    """Old-series all-India item indices: name -> {'YYYY-MM': index}, one year at a time.
    A month MoSPI didn't publish for an item is simply absent. So is an index of 0, which MoSPI
    serves for some fruits in a month they weren't priced (mango in February 2020, for one)."""
    wanted = ",".join(codes[n] for n in names)
    out: dict[str, dict[str, float]] = {n: {} for n in names}
    for year in range(first_year, OLD_LAST_YEAR + 1):
        for r in _old_rows({"year": str(year), "item_code": wanted}):
            name, month = r["item"], _month(r)
            if name not in out:
                raise MospiError(f"MoSPI sent an item that wasn't asked for: {name}")
            if month in out[name]:
                raise MospiError(f"MoSPI sent {name} for {month} twice")
            if r.get("index") not in (None, "") and float(r["index"]) > 0:
                out[name][month] = float(r["index"])
    return out


def old_food_index(first_year: int = OLD_FOOD_FROM) -> dict[str, float]:
    """The old series' all-India combined food index (CFPI): {'YYYY-MM': index}."""
    years = ",".join(str(y) for y in range(first_year, OLD_LAST_YEAR + 1))
    out: dict[str, float] = {}
    for r in _old_rows({"year": years, "group_code": OLD_FOOD_GROUP, "sector_code": "3"}):
        month = _month(r)
        if r.get("sector") != "Combined" or month in out:
            raise MospiError(f"unexpected food index row for {month}: {r}")
        out[month] = float(r["index"])
    return out
