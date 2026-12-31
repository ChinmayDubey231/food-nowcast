"""Daily mandi prices from data.gov.in's "Current Daily Price of Various Commodities from Various
Markets (Mandi)" resource, which carries Agmarknet's reports. Also past days, from its archive.

The resource holds only the current day's rows. They grow during the day as markets report. It has
no arrival quantities. Prices are in rupees per quintal. It needs an API key: set
DATA_GOV_IN_API_KEY, or put it in the repo's .env file.

The feed is read one commodity at a time. Reading the whole feed page by page isn't reliable: on
15 Dec 2026 two such reads of the same 16,330 rows each repeated some rows and missed others, and
shared only 13,141 rows. A commodity has a few hundred rows, which fit on one page, and reading one
twice gave the same rows both times.
"""

import http.client
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass, field
from datetime import date, datetime

from .files import REPO_ROOT

RESOURCE_URL = "https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070"
# "Variety-wise Daily Market Prices Data of Commodity": Agmarknet's daily reports since the 2000s,
# 83.7 million rows on 15 Dec 2026. Asked for one commodity on one date, it returns that whole day.
ARCHIVE_URL = "https://api.data.gov.in/resource/35985678-0d79-46b4-9ed6-6f13308a1d24"
USER_AGENT = "foodpulse-pipeline"
KEY_NAME = "DATA_GOV_IN_API_KEY"
PAGE_SIZE = 1000  # on 15 Dec 2026 the server cut off a page of 5,000 rows; 1,000 worked
PAUSE = 1.0  # seconds between calls; about 30 calls in quick succession got "429 Too Many Requests"
RATE_LIMIT_WAIT = 60  # seconds to wait after a 429
TIMEOUT = 120  # seconds to wait for an answer
FEED_TIMEOUT = 30  # the same for the daily feed, where an answer normally takes under 10 seconds
FEED_BUDGET = 25 * 60  # seconds for one read of the daily feed: what was read by then is kept


class DataGovError(Exception):
    pass


@dataclass(frozen=True)
class Row:
    """One market's report of one commodity, variety and grade on one day."""
    day: date
    state: str
    district: str
    market: str
    commodity: str
    variety: str
    grade: str
    min_price: float | None
    max_price: float | None
    modal_price: float

    @property
    def key(self) -> tuple:
        return (self.day, self.state, self.district, self.market, self.commodity, self.variety, self.grade)


@dataclass
class Feed:
    rows: list[Row]
    received: int  # rows the API returned
    repeats: int  # exact copies of another row, dropped
    conflicts: int  # same market, commodity, variety, grade and day but other prices; the last is kept
    skipped: dict[str, int] = field(default_factory=dict)  # rows left out, by reason
    failed: dict[str, str] = field(default_factory=dict)  # commodity -> why it couldn't be read
    paged: list[str] = field(default_factory=list)  # commodities with more rows than one page holds


def api_key() -> str:
    key = os.environ.get(KEY_NAME, "").strip()
    env = REPO_ROOT / ".env"
    if not key and env.exists():
        for line in env.read_text(encoding="utf-8").splitlines():
            name, sep, value = line.partition("=")
            if sep and name.strip() == KEY_NAME:
                key = value.strip().strip("\"'")
    if not key:
        raise DataGovError(f"No API key: set {KEY_NAME}, or add it to the repo's .env file.")
    return key


def _page(key: str, commodity: str, offset: int, attempts: int = 2) -> dict:
    return _get(key, RESOURCE_URL, {"offset": offset, "limit": PAGE_SIZE,
                                    "filters[commodity.keyword]": commodity}, attempts, FEED_TIMEOUT)


def _get(key: str, url: str, params: dict, attempts: int = 4, timeout: int = TIMEOUT) -> dict:
    """One call, after a pause. Retries on errors, and waits longer after a 429."""
    query = urllib.parse.urlencode({"api-key": key, "format": "json", **params})
    request = urllib.request.Request(f"{url}?{query}", headers={"User-Agent": USER_AGENT})
    for attempt in range(1, attempts + 1):
        time.sleep(PAUSE)
        try:
            with urllib.request.urlopen(request, timeout=timeout) as r:
                payload = json.loads(r.read().decode("utf-8"))
            if not isinstance(payload, dict) or not isinstance(payload.get("records"), list):
                raise ValueError(f"unexpected answer: {str(payload)[:200]}")
            return payload
        except (OSError, http.client.HTTPException, ValueError) as e:
            if attempt == attempts:
                reason = str(e).replace(key, "<key>")  # never print the key
                raise DataGovError(f"no answer after {attempts} tries: {reason}") from None
            limited = isinstance(e, urllib.error.HTTPError) and e.code == 429
            time.sleep(RATE_LIMIT_WAIT if limited else 10 * attempt)
    raise AssertionError("unreachable")


def _read(key: str, commodity: str) -> tuple[list[dict], bool]:
    """One commodity's records, and whether they took more than one page."""
    page = _page(key, commodity, 0)
    total, records = int(page.get("total") or 0), list(page["records"])
    while len(records) < total:
        page = _page(key, commodity, len(records))
        if not page["records"]:
            raise DataGovError(f"stopped at {len(records):,} of {total:,} rows")
        records += page["records"]
    return records, total > PAGE_SIZE


def archive_day(key: str, commodity: str, day: date) -> list[dict]:
    """Every archive record of one commodity on one day, with the field names in lower case as in
    the daily feed, so parse() reads both. Fails if the archive sends another commodity or day, or
    if its pages don't add up to its total."""
    params = {"filters[Commodity]": commodity, "filters[Arrival_Date]": day.strftime("%d/%m/%Y"),
              "limit": PAGE_SIZE}
    page = _get(key, ARCHIVE_URL, {**params, "offset": 0})
    total, records = int(page.get("total") or 0), list(page["records"])
    while len(records) < total:
        page = _get(key, ARCHIVE_URL, {**params, "offset": len(records)})
        if not page["records"]:
            raise DataGovError(f"{commodity} {day}: stopped at {len(records):,} of {total:,} rows")
        records += page["records"]
    if len(records) != total:
        raise DataGovError(f"{commodity} {day}: {len(records):,} rows for a total of {total:,}")
    out = [{k.lower(): v for k, v in rec.items()} for rec in records]
    wrong = [r for r in out if r.get("commodity") != commodity
             or r.get("arrival_date") != day.strftime("%d/%m/%Y")]
    if wrong:
        raise DataGovError(f"{commodity} {day}: the archive sent other rows, such as "
                           f"{wrong[0].get('commodity')} on {wrong[0].get('arrival_date')}")
    return out


def _price(v) -> float | None:
    try:
        x = float(v)
    except (TypeError, ValueError):
        return None
    return x if x > 0 else None


def parse(records: list[dict]) -> Feed:
    """Turn the API's records into rows, one per market, commodity, variety, grade and day."""
    by_key: dict[tuple, Row] = {}
    repeats = conflicts = 0
    skipped: dict[str, int] = {}
    for rec in records:
        try:
            day = datetime.strptime(str(rec.get("arrival_date")), "%d/%m/%Y").date()
        except ValueError:
            skipped["unreadable arrival date"] = skipped.get("unreadable arrival date", 0) + 1
            continue
        modal = _price(rec.get("modal_price"))
        if modal is None:
            skipped["no modal price"] = skipped.get("no modal price", 0) + 1
            continue
        text = {f: str(rec.get(f) or "").strip() for f in
                ("state", "district", "market", "commodity", "variety", "grade")}
        row = Row(day=day, **text, min_price=_price(rec.get("min_price")),
                  max_price=_price(rec.get("max_price")), modal_price=modal)
        old = by_key.get(row.key)
        if old is not None:
            if old == row:
                repeats += 1
            else:
                conflicts += 1
        by_key[row.key] = row
    return Feed(rows=list(by_key.values()), received=len(records), repeats=repeats,
                conflicts=conflicts, skipped=skipped)


def fetch(commodities: list[str]) -> Feed:
    """Read the feed's rows for these commodity names. A commodity that can't be read is tried again
    after the others, until FEED_BUDGET runs out, and is then listed in the result's failed; the
    others are still returned. Took 2.5 minutes for 59 names on 15 Dec 2026.
    Raises DataGovError if none can be read."""
    key = api_key()
    records: list[dict] = []
    failed: dict[str, str] = {}
    paged: list[str] = []
    end = time.monotonic() + FEED_BUDGET
    todo = list(commodities)
    while todo and time.monotonic() < end:
        again = []
        for i, c in enumerate(todo):
            if time.monotonic() >= end:
                again += todo[i:]
                break
            try:
                got, more = _read(key, c)
            except DataGovError as e:
                failed[c] = str(e)
                again.append(c)
                continue
            failed.pop(c, None)
            records += got
            if more:
                paged.append(c)
        todo = again
    for c in todo:
        failed.setdefault(c, "not reached before the time ran out")
    if commodities and len(failed) == len(commodities):
        raise DataGovError(f"data.gov.in: no commodity could be read, such as {commodities[0]!r}: "
                           f"{failed[commodities[0]]}")
    feed = parse(records)
    feed.failed, feed.paged = failed, paged
    return feed
