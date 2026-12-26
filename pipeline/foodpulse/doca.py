"""DoCA's daily retail prices, from its public "Daily Average Retail Prices Of Essential
Commodities" report. The report has no CAPTCHA, and DoCA has said its data may be taken from the
website.

The report gives one all-India average retail price per commodity per day, which DoCA works out
from its reporting centres. It shows today and the 5 days before, then a week, a month and a year
back. Only today and the 5 days before are read: they are consecutive days, and a later report
may revise them. The report has no prices by centre and no count of reporting centres. A price of
0 means there is none.
"""

import http.client
import re
import time
import urllib.request
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from html.parser import HTMLParser

REPORT_URL = "https://fcainfoweb.nic.in/Reports/DB/Dailyprices.aspx"
USER_AGENT = "foodpulse-pipeline"
DAY_COLUMN = re.compile(r"Price As On|\d+ Days? back", re.I)  # the consecutive days, newest first


class DocaError(Exception):
    pass


@dataclass(frozen=True)
class Price:
    commodity: str
    unit: str  # as DoCA shows it, such as "1 Kg" or "250 gm"
    day: date
    price: float  # rupees per unit


@dataclass
class Report:
    day: date  # the report's date
    prices: list[Price]
    commodities: list[str]  # every commodity in the report, in its order
    zero: dict[str, int]  # commodity -> days shown as 0 (no price), among the days read


class _Tables(HTMLParser):
    """Every table's rows as lists of cell text. The report's tables aren't nested."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.tables: list[list[list[str]]] = []
        self._open: list[list[list[str]]] = []
        self._cell: list[str] | None = None

    def _end_cell(self):
        if self._cell is not None and self._open and self._open[-1]:
            self._open[-1][-1].append(" ".join("".join(self._cell).split()))
        self._cell = None

    def handle_starttag(self, tag, attrs):
        if tag == "table":
            self._open.append([])
        elif tag == "tr" and self._open:
            self._end_cell()
            self._open[-1].append([])
        elif tag in ("td", "th") and self._open and self._open[-1]:
            self._end_cell()
            self._cell = []

    def handle_endtag(self, tag):
        if tag in ("td", "th"):
            self._end_cell()
        elif tag == "table" and self._open:
            self._end_cell()
            self.tables.append([row for row in self._open.pop() if row])

    def handle_data(self, data):
        if self._cell is not None:
            self._cell.append(data)


def _day(s: str) -> date:
    try:
        return datetime.strptime(s.strip(), "%d/%m/%Y").date()
    except ValueError:
        raise DocaError(f"unreadable date {s!r}") from None


def parse(page: str) -> Report:
    """Read the retail table out of the report page. Raises DocaError if its layout isn't as expected."""
    p = _Tables()
    p.feed(page)
    p.close()
    tables = p.tables
    found = None
    for i, t in enumerate(tables):
        title = " ".join(" ".join(row) for row in tables[i - 1]) if i else ""
        if t[0][:1] == ["Commodities"] and "Retail Price" in title:
            found = i
            break
    if found is None:
        raise DocaError("the retail price table isn't on the page")
    title = " ".join(" ".join(row) for row in tables[found - 1])
    m = re.search(r"Date:\s*(\d{2}/\d{2}/\d{4})", title)
    if not m:
        raise DocaError("the report's date isn't on the page")
    report_day = _day(m.group(1))
    table = tables[found]
    if len(table) < 4:
        raise DocaError("the retail price table has no rows")
    labels, dates = table[1], table[2]
    if len(labels) != len(dates):
        raise DocaError(f"{len(labels)} column names but {len(dates)} dates")
    cols = [j for j, label in enumerate(labels) if DAY_COLUMN.fullmatch(label)]
    days = [_day(dates[j]) for j in cols]
    if not days or any(d != report_day - timedelta(days=k) for k, d in enumerate(days)):
        raise DocaError(f"expected consecutive days back from {report_day}, got {', '.join(map(str, days))}")
    prices, commodities, zero = [], [], {}
    for row in table[3:]:
        if len(row) != 2 + len(labels):
            raise DocaError(f"row {row[:1]} has {len(row)} cells; expected {2 + len(labels)}")
        name, unit = row[0], row[1]
        commodities.append(name)
        for j, d in zip(cols, days):
            try:
                x = float(row[2 + j])
            except ValueError:
                raise DocaError(f"{name} on {d}: unreadable price {row[2 + j]!r}") from None
            if x > 0:
                prices.append(Price(name, unit, d, x))
            else:
                zero[name] = zero.get(name, 0) + 1
    return Report(report_day, prices, commodities, zero)


def fetch(attempts: int = 3) -> Report:
    request = urllib.request.Request(REPORT_URL, headers={"User-Agent": USER_AGENT})
    for attempt in range(1, attempts + 1):
        try:
            with urllib.request.urlopen(request, timeout=120) as r:
                page = r.read().decode(r.headers.get_content_charset() or "utf-8", errors="replace")
            return parse(page)
        except (OSError, http.client.HTTPException, DocaError) as e:
            if attempt == attempts:
                raise DocaError(f"DoCA's report didn't load after {attempts} tries: {e}") from None
            time.sleep(15 * attempt)
    raise AssertionError("unreachable")
