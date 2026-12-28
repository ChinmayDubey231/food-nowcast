"""The nowcast model (ridge-v1): pipeline-data/nowcasts/ and pipeline-data/backtest.json.
Practice nowcasts, made before going live, go to pipeline/practice/ instead.

Each CPI food item's month-on-month change is nowcast in one of three ways (`method`):

- bridge: items with a mandi feed. A ridge regression links the item's index change to its mandi
  price change and its own index change the month before, with a dummy for each calendar month.
  The month before carries price stickiness: cereals, oils and spices pass on price changes over
  several months. The mandi change is worked out market by
  market: each market's average price this month against its own average last month, for the
  markets that reported in both months, and the median of those changes. So markets joining or
  leaving the feed don't move it. Market names lose the " APMC" that Agmarknet added in
  November 2025, so a market keeps its match across the renaming.
- retail: items with a DoCA retail price but no mandi feed. DoCA's prices start in December 2026,
  too soon to fit a model, so the item's change is taken to be its retail price change: this
  month's average price against last month's.
- seasonal: every other item, and an item whose price change can't be worked out this month. A
  ridge regression on the item's own index change the month before, with a dummy for each
  calendar month: the item's usual pattern through the year, plus whatever carries over from
  last month. An item with fewer than MIN_TRAIN months to fit it on takes its average change in
  the same calendar month over the last SEASONAL_YEARS years.

The food index's change is the items' changes weighted by their CPI 2024 weights and their index
last month, which is how MoSPI adds items up.

Models learn from the old CPI series (base 2012, linked to the 2024 base in history/cpi-items.csv)
from 2014 and the new series from 2025, with mandi prices from history (the archive's sampled
days, after leaving out unit slips). January 2025, where the two series join, is left out of
everything learned from past changes: its linked change isn't a real price change.

The backtest nowcasts every month of the new series from February 2025, each with models fitted
only on the months before it, as a run on the 1st of the next month would. Retail prices have no
history, so in the backtest the retail items are seasonal. The backtest also scores each bridge
item on its own index from RANGE_FROM.

The likely range is the nowcast plus or minus the RANGE_LEVEL quantile of past misses on the food
index. The misses come from the same month-by-month backtest run over the old series from
RANGE_FROM (adding up the items with the 2024 weights), then the new series.
"""

import csv
import gzip
import math
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from statistics import mean, median

from . import mandi_history
from .checks import load_json
from .files import DATA_DIR, PIPELINE_DIR, write_json
from .items import names
from .official import IST, next_month, previous_month

MODEL = "ridge-v1"
LAMBDA = 1.0  # ridge penalty: the best food miss on the old-series backtest, 2017-2024
SEAM = "2025-01"  # where the old series joins the new one
FIRST_NEW = "2025-02"  # the first month with a change on the 2024 base
SEASONAL_YEARS = 3
MIN_TRAIN = 36  # months with both changes before an item's bridge is used
MIN_MARKETS = 3  # markets in both months for a mandi change
MIN_RETAIL_DAYS = 10  # days with a DoCA price, in each of the two months, for a retail change
RANGE_LEVEL = 0.8  # the likely range is an 80% interval
RANGE_FROM = "2017-01"
HISTORY_DIR = PIPELINE_DIR / "history"
LIVE_DIR = PIPELINE_DIR / "raw" / "mandi"
PRACTICE_DIR = PIPELINE_DIR / "practice"  # practice nowcasts: the site and the ledger never read them
SOURCES = ("doca-retail", "agmarknet")  # ids in health.json


# ---- months -----------------------------------------------------------------------------------------

def month_of(d: date) -> str:
    return d.strftime("%Y-%m")


def month_days(month: str) -> tuple[date, date]:
    first = date.fromisoformat(month + "-01")
    return first, date.fromisoformat(next_month(month) + "-01") - timedelta(days=1)


def months_back(month: str, n: int) -> str:
    for _ in range(n):
        month = previous_month(month)
    return month


# ---- the inputs -------------------------------------------------------------------------------------

def _read_wide(path) -> dict[str, dict[str, float]]:
    """column -> month -> value, from a CSV with a month column; blanks left out."""
    with open(path, encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        cols = [c for c in reader.fieldnames if c != "month"]
        out: dict[str, dict[str, float]] = {c: {} for c in cols}
        for r in reader:
            for c in cols:
                if r[c]:
                    out[c][r["month"]] = float(r[c])
    return out


def _changes(levels: dict[str, float]) -> dict[str, float]:
    """month -> % change from the month before, for months with both levels, without SEAM."""
    out = {}
    for m, v in levels.items():
        before = levels.get(previous_month(m))
        if m != SEAM and before:
            out[m] = (v / before - 1) * 100
    return out


def _market(state: str, district: str, market: str) -> tuple[str, str, str]:
    m = market.strip()
    if m.upper().endswith(" APMC"):
        m = m[:-5].rstrip()
    return state.strip().lower(), district.strip().lower(), m.lower()


def _archive_days(slug: str, commodity: str, dropped: set) -> dict[date, dict[tuple, list[float]]]:
    """day -> market -> modal prices, from the item's history files: the sampled days read under its
    current names, without the state-days in history/mandi-dropped.csv."""
    folder = mandi_history.RAW_DIR / slug
    days = {d.isoformat(): d for d, r in mandi_history._read_days(folder).items()
            if r["commodity"] == commodity and int(r["rows"]) > 0}
    out: dict[date, dict[tuple, list[float]]] = {}
    keys: dict[tuple, tuple] = {}
    for path in sorted(folder.glob("*.csv.gz")):
        with gzip.open(path, "rt", encoding="utf-8", newline="") as f:
            reader = csv.reader(f)
            col = {c: i for i, c in enumerate(next(reader))}
            i_day, i_modal = col["day"], col["modal_price"]
            i_state, i_district, i_market = col["state"], col["district"], col["market"]
            for row in reader:
                d = days.get(row[i_day])
                if d is None or not row[i_modal] or (slug, row[i_day], row[i_state]) in dropped:
                    continue
                raw = (row[i_state], row[i_district], row[i_market])
                key = keys.get(raw) or keys.setdefault(raw, _market(*raw))
                out.setdefault(d, {}).setdefault(key, []).append(float(row[i_modal]))
    return out


def _live_days(first: date, last: date) -> dict[str, dict[date, dict[tuple, list[float]]]]:
    """commodity -> day -> market -> modal prices, from the daily mandi files kept as read."""
    out: dict[str, dict[date, dict[tuple, list[float]]]] = {}
    for path in sorted(LIVE_DIR.glob("????-??-??.csv.gz")):
        d = date.fromisoformat(path.name[:10])
        if not first <= d <= last:
            continue
        with gzip.open(path, "rt", encoding="utf-8", newline="") as f:
            for r in csv.DictReader(f):
                if r["modal_price"] and float(r["modal_price"]) > 0:
                    key = _market(r["state"], r["district"], r["market"])
                    markets = out.setdefault(r["commodity"], {}).setdefault(d, {})
                    markets.setdefault(key, []).append(float(r["modal_price"]))
    return out


def _monthly_markets(days: dict[date, dict[tuple, list[float]]]) -> dict[str, dict[tuple, float]]:
    """month -> market -> the average over the month's days of the market's median modal price."""
    per: dict[str, dict[tuple, list[float]]] = {}
    for d, markets in days.items():
        for key, prices in markets.items():
            per.setdefault(month_of(d), {}).setdefault(key, []).append(median(prices))
    return {m: {k: mean(v) for k, v in ks.items()} for m, ks in per.items()}


def market_changes(monthly: dict[str, dict[tuple, float]]) -> dict[str, tuple[float, int]]:
    """month -> (median % change of the markets in both it and the month before, how many)."""
    out = {}
    for m, now in monthly.items():
        before = monthly.get(previous_month(m))
        if not before:
            continue
        ratios = [now[k] / before[k] for k in now.keys() & before.keys() if before[k] > 0]
        if len(ratios) >= MIN_MARKETS:
            out[m] = ((median(ratios) - 1) * 100, len(ratios))
    return out


def _dropped() -> set[tuple[str, str, str]]:
    path = mandi_history.dropped_path()
    if not path.exists():
        return set()
    with open(path, encoding="utf-8", newline="") as f:
        return {(r["slug"], r["day"], r["state"]) for r in csv.DictReader(f)}


@dataclass
class Inputs:
    """Everything the model reads, worked out once."""
    rows: list[dict]  # items.csv
    weights: dict[str, float]  # CPI 2024 weight
    changes: dict[str, dict[str, float]]  # slug -> month -> index change %
    food: dict[str, float]  # month -> food index change %
    food_yoy: dict[str, float | None]  # month -> food year-on-year % (official, provisional)
    levels: dict[str, dict[str, float]]  # slug -> month -> index (linked old series, then new)
    mandi: dict[str, dict[str, tuple[float, int]]]  # slug -> month -> (mandi change %, markets)
    official: list[str]  # the months in official.json, oldest first
    seam_food_old: float | None  # the old series' food change in SEAM, as published at the time
    # slug -> month -> market -> the market's average price that month
    markets: dict[str, dict[str, dict[tuple, float]]] = field(default_factory=dict)


def load(rows: list[dict], live: tuple[date, date] | None = None) -> Inputs:
    """Read the history, official.json and the mandi files. live = (first, last) day of the daily
    mandi files to use as well, for a nowcast."""
    official = load_json(DATA_DIR / "official.json")
    months = sorted(official["months"], key=lambda m: m["month"])
    slugs = [r["slug"] for r in rows]
    levels = _read_wide(HISTORY_DIR / "cpi-items.csv")
    levels = {s: dict(levels.get(s, {})) for s in slugs}
    changes = {s: _changes(levels[s]) for s in slugs}
    food = _changes(_read_wide(HISTORY_DIR / "cpi-food.csv")["index"])
    food_yoy = {}
    for m in months:
        p = m["provisional"]
        food[m["month"]] = p["food_mom_pct"]
        food_yoy[m["month"]] = p["food_yoy_pct"]
        for s in slugs:
            c = p["items_mom_pct"].get(s)
            if c is not None:
                changes[s][m["month"]] = c
                before = levels[s].get(previous_month(m["month"]))
                if m["month"] not in levels[s] and before:
                    levels[s][m["month"]] = before * (1 + c / 100)
    old_food = _read_wide(PIPELINE_DIR / "raw" / "cpi2012" / "food.csv")["index"]
    seam_food_old = None
    if SEAM in old_food and previous_month(SEAM) in old_food:
        seam_food_old = (old_food[SEAM] / old_food[previous_month(SEAM)] - 1) * 100

    dropped = _dropped()
    live_days = _live_days(*live) if live else {}
    mandi, markets = {}, {}
    for r in rows:
        if not names(r["mandi_names"]):
            continue
        days = _archive_days(r["slug"], mandi_history._commodity(r), dropped)
        for d, ms in live_days.get(names(r["mandi_names"])[0], {}).items():
            days[d] = ms  # a day in both: the daily file, as read on the day
        markets[r["slug"]] = _monthly_markets(days)
        mandi[r["slug"]] = market_changes(markets[r["slug"]])
    return Inputs(rows, {r["slug"]: float(r["cpi_weight"]) for r in rows}, changes, food, food_yoy,
                  levels, mandi, [m["month"] for m in months], seam_food_old, markets)


# ---- ridge ------------------------------------------------------------------------------------------

def _solve(a: list[list[float]], b: list[float]) -> list[float]:
    """Solve a x = b by Gaussian elimination with partial pivoting."""
    n = len(b)
    m = [row[:] + [b[i]] for i, row in enumerate(a)]
    for col in range(n):
        piv = col
        for r in range(col + 1, n):
            if abs(m[r][col]) > abs(m[piv][col]):
                piv = r
        m[col], m[piv] = m[piv], m[col]
        p = m[col][col]
        for r in range(col + 1, n):
            f = m[r][col] / p
            if f:
                for c in range(col, n + 1):
                    m[r][c] -= f * m[col][c]
    x = [0.0] * n
    for r in range(n - 1, -1, -1):
        x[r] = (m[r][n] - sum(m[r][c] * x[c] for c in range(r + 1, n))) / m[r][r]
    return x


def _row(month: str, inputs: list[float]) -> list[float]:
    """An intercept, a dummy for each calendar month, then the inputs."""
    dummies = [0.0] * 12
    dummies[int(month[5:]) - 1] = 1.0
    return [1.0, *dummies, *inputs]


class Ridge:
    """A ridge regression fitted on rows added one at a time. The intercept isn't penalised, and
    each input is penalised as if scaled to unit variance."""

    def __init__(self, inputs: int = 2):
        self.k = 13 + inputs
        self.n = 0
        self.xtx = [[0.0] * self.k for _ in range(self.k)]
        self.xty = [0.0] * self.k
        self.sx = [0.0] * inputs
        self.sxx = [0.0] * inputs

    def add(self, month: str, inputs: list[float], y: float) -> None:
        row = _row(month, inputs)
        for i in range(self.k):
            if row[i]:
                self.xty[i] += row[i] * y
                for j in range(self.k):
                    self.xtx[i][j] += row[i] * row[j]
        self.n += 1
        for i, v in enumerate(inputs):
            self.sx[i] += v
            self.sxx[i] += v * v

    def predict(self, month: str, inputs: list[float], lam: float = LAMBDA) -> float:
        a = [r[:] for r in self.xtx]
        for i in range(1, 13):
            a[i][i] += lam
        for i in range(self.k - 13):
            var = max(self.sxx[i] / self.n - (self.sx[i] / self.n) ** 2, 1e-9)
            a[13 + i][13 + i] += lam * var
        beta = _solve(a, self.xty)
        return sum(b * v for b, v in zip(beta, _row(month, inputs)))


# ---- one item, month by month -----------------------------------------------------------------------

def seasonal(changes: dict[str, float], month: str) -> float:
    """The average change in the same calendar month over the last SEASONAL_YEARS years; failing
    that, the average over the last 12 months; failing that, 0."""
    same = [changes[m] for m in (months_back(month, 12 * k) for k in range(1, SEASONAL_YEARS + 1))
            if m in changes]
    if same:
        return mean(same)
    recent = [changes[m] for m in (months_back(month, k) for k in range(1, 13)) if m in changes]
    return mean(recent) if recent else 0.0


def _fitted(y: dict[str, float], x: dict[str, tuple[float, int]] | None, months: list[str],
            lambdas: tuple[float, ...]) -> dict[float, dict[str, float]]:
    """lambda -> month -> a ridge nowcast for each of months (oldest first), from a model fitted
    on the earlier months, once there are MIN_TRAIN of them. The inputs are the month's mandi change
    (unless x is None) and the item's index change the month before. A month is learned from only
    when it has all of them. A nowcast without last month's change (after SEAM, or after a month
    MoSPI didn't publish) uses that month's seasonal average instead. With x, only months with a
    mandi change get a nowcast."""
    def known(m: str) -> bool:
        return m in y and m != SEAM

    def inputs(m: str, last: float) -> list[float]:
        return [last] if x is None else [x[m][0], last]

    train = sorted(m for m in y if known(m) and known(previous_month(m)) and (x is None or m in x))
    out: dict[float, dict[str, float]] = {lam: {} for lam in lambdas}
    model, i = Ridge(inputs=1 if x is None else 2), 0
    for m in months:
        while i < len(train) and train[i] < m:
            t = train[i]
            model.add(t, inputs(t, y[previous_month(t)]), y[t])
            i += 1
        if (x is None or m in x) and model.n >= MIN_TRAIN:
            before = previous_month(m)
            last = y[before] if known(before) else seasonal(y, before)
            for lam in lambdas:
                out[lam][m] = model.predict(m, inputs(m, last), lam)
    return out


def bridge_nowcasts(y: dict[str, float], x: dict[str, tuple[float, int]], months: list[str],
                    lambdas: tuple[float, ...] = (LAMBDA,)) -> dict[float, dict[str, float]]:
    """lambda -> month -> the bridge nowcast for each of months that has a mandi change: a ridge on
    the mandi change and last month's index change, with a dummy for each calendar month."""
    return _fitted(y, x, months, lambdas)


def fill_nowcasts(y: dict[str, float], months: list[str], lambdas: tuple[float, ...] = (LAMBDA,)
                  ) -> dict[float, dict[str, float]]:
    """lambda -> month -> the nowcast for an item without a bridge that month (method seasonal): a
    ridge on last month's index change with a dummy for each calendar month, or, before there are
    MIN_TRAIN months to fit it on, the seasonal average."""
    out = _fitted(y, None, months, lambdas)
    for lam in lambdas:
        for m in months:
            out[lam].setdefault(m, seasonal(y, m))
    return out


# ---- adding up ----------------------------------------------------------------------------------

def add_up(inp: Inputs, month: str, values: dict[str, float]
           ) -> tuple[float, dict[str, float]] | None:
    """The food change from the items' changes in values, each weighted by its CPI weight times
    its index last month, and each item's contribution in percentage points. None if no item in
    values has an index last month."""
    before = previous_month(month)
    w = {s: inp.weights[s] * inp.levels[s][before] for s in values
         if before in inp.levels[s] and inp.weights[s] > 0}
    total = sum(w.values())
    if not total:
        return None
    contrib = {s: w[s] * values[s] / total for s in w}
    return sum(contrib.values()), contrib


def _quantile(xs: list[float], q: float) -> float:
    s = sorted(xs)
    pos = q * (len(s) - 1)
    lo = math.floor(pos)
    hi = min(lo + 1, len(s) - 1)
    return s[lo] + (s[hi] - s[lo]) * (pos - lo)


# ---- the backtest -------------------------------------------------------------------------------

@dataclass
class Backtest:
    """What the month-by-month backtest found."""
    months: dict[str, dict] = field(default_factory=dict)  # new-series month -> backtest.json entry
    food: dict[str, float] = field(default_factory=dict)  # those months' official food change
    misses: dict[str, float] = field(default_factory=dict)  # month -> official - nowcast (food)
    inside: int = 0  # new-series months inside a likely range made from the misses before them
    items: list[dict] = field(default_factory=list)  # backtest.json's items
    methods: dict[str, dict[str, str]] = field(default_factory=dict)  # month -> slug -> method


@dataclass
class ItemNowcasts:
    """Every item's nowcast, month by month."""
    bridge: dict[str, dict[str, float]]  # slug -> month -> bridge nowcast, for mandi items
    fill: dict[str, dict[str, float]]  # slug -> month -> seasonal nowcast, for every item

    def value(self, slug: str, month: str) -> float:
        """The item's nowcast: its bridge nowcast if it has one that month, else seasonal."""
        return self.bridge.get(slug, {}).get(month, self.fill[slug][month])

    def method(self, slug: str, month: str) -> str:
        return "bridge" if month in self.bridge.get(slug, {}) else "seasonal"


def item_nowcasts(inp: Inputs, months: list[str], lambdas: tuple[float, ...] = (LAMBDA,)
                  ) -> dict[float, ItemNowcasts]:
    """lambda -> every item's nowcasts for months."""
    out = {lam: ItemNowcasts({}, {}) for lam in lambdas}
    for slug in inp.weights:
        y = inp.changes[slug]
        fill = fill_nowcasts(y, months, lambdas)
        bridge = bridge_nowcasts(y, inp.mandi[slug], months, lambdas) if slug in inp.mandi else None
        for lam in lambdas:
            out[lam].fill[slug] = fill[lam]
            if bridge is not None:
                out[lam].bridge[slug] = bridge[lam]
    return out


def food_misses(inp: Inputs, nc: ItemNowcasts, months: list[str]
                ) -> dict[str, tuple[float, float]]:
    """month -> (food change, nowcast). For new-series months, the official food change and the
    backtest's nowcast. For old-series months, both added up with the 2024 weights over the items
    with an official change that month."""
    out = {}
    for m in months:
        if m >= FIRST_NEW:
            now = add_up(inp, m, {s: nc.value(s, m) for s in inp.weights})
            if now and m in inp.food:
                out[m] = (inp.food[m], now[0])
            continue
        actual = {s: c[m] for s, c in inp.changes.items() if m in c}
        a = add_up(inp, m, actual)
        n = add_up(inp, m, {s: nc.value(s, m) for s in actual})
        if a and n:
            out[m] = (a[0], n[0])
    return out


def past_months(last: str) -> list[str]:
    """Every month from RANGE_FROM to last, without SEAM."""
    out, m = [], RANGE_FROM
    while m <= last:
        if m != SEAM:
            out.append(m)
        m = next_month(m)
    return out


def _walk(inp: Inputs, month: str) -> float | None:
    """Last month's official food change. For the month after SEAM, the old series' change, which
    is what was published at the time."""
    before = previous_month(month)
    return inp.seam_food_old if before == SEAM else inp.food.get(before)


def backtest(inp: Inputs) -> Backtest:
    """Every month from RANGE_FROM to the latest official month, each nowcast with models fitted
    on the months before it."""
    months = past_months(inp.official[-1])
    nc = item_nowcasts(inp, months)[LAMBDA]
    res = Backtest()
    for m, (actual, now) in food_misses(inp, nc, months).items():
        res.misses[m] = actual - now
    for m in months:
        if m < FIRST_NEW or m not in inp.food:
            continue
        now = add_up(inp, m, {s: nc.value(s, m) for s in inp.weights})
        raw = add_up(inp, m, {s: x[m][0] for s, x in inp.mandi.items() if m in x})
        walk = _walk(inp, m)
        if now is None or raw is None or walk is None:
            continue
        res.methods[m] = {s: nc.method(s, m) for s in inp.weights}
        res.food[m] = inp.food[m]
        res.months[m] = {"month": m, "nowcast_mom_pct": round(now[0], 2),
                         "baselines_mom_pct": {"random_walk": round(walk, 2),
                                               "seasonal": round(seasonal(inp.food, m), 2),
                                               "raw_prices": round(raw[0], 2)}}
        half = _quantile([abs(e) for mm, e in res.misses.items() if mm < m], RANGE_LEVEL)
        res.inside += abs(inp.food[m] - now[0]) <= half
    res.items = item_scores(inp, nc.bridge)
    return res


def item_scores(inp: Inputs, bridged: dict[str, dict[str, float]]) -> list[dict]:
    """backtest.json's items: each bridge item's average miss on its own index change over the
    months it was nowcast with a bridge and had a change the month before, with the baselines'
    misses on the same months."""
    out = []
    for r in inp.rows:
        slug = r["slug"]
        y, x, now = inp.changes[slug], inp.mandi.get(slug, {}), bridged.get(slug, {})
        months = sorted(m for m in now if m in y and previous_month(m) in y)
        if not months:
            continue
        miss: dict[str, list[float]] = {"model": [], "random_walk": [], "seasonal": [],
                                        "raw_prices": []}
        for m in months:
            miss["model"].append(abs(y[m] - now[m]))
            miss["random_walk"].append(abs(y[m] - y[previous_month(m)]))
            miss["seasonal"].append(abs(y[m] - seasonal(y, m)))
            miss["raw_prices"].append(abs(y[m] - x[m][0]))
        out.append({"slug": slug, "from": months[0], "to": months[-1],
                    "avg_miss_pp": {k: round(mean(v), 2) for k, v in miss.items()}})
    return out


def backtest_file(res: Backtest) -> dict:
    return {"schema_version": 1, "model": MODEL, "run": "month-end",
            "months": [res.months[m] for m in sorted(res.months, reverse=True)],
            "items": res.items}


def write_backtest(rows: list[dict]) -> tuple[Backtest, dict]:
    """Run the backtest and write pipeline-data/backtest.json."""
    res = backtest(load(rows))
    data = backtest_file(res)
    write_json("backtest.json", data, {r["slug"]: r for r in rows})
    return res, data


# ---- a nowcast ----------------------------------------------------------------------------------

def through_for(run: str, month: str) -> date:
    """The last day of prices a run uses: the 15th for the early run, else the month's last day."""
    first, last = month_days(month)
    return first.replace(day=15) if run == "early" else last


def default_month(run: str, today: date) -> str:
    """The month a run made today is for: this month for the early run, else last month."""
    return month_of(today) if run == "early" else previous_month(month_of(today))


def _by_month(days: list[dict], key: str, through: date) -> dict[str, list[float]]:
    """month -> the item's daily values of key in prices/<slug>.json, up to through."""
    out: dict[str, list[float]] = {}
    for d in days:
        if d[key] is not None and d["date"] <= through.isoformat():
            out.setdefault(d["date"][:7], []).append(d[key])
    return out


def _price_days(slug: str) -> list[dict]:
    path = DATA_DIR / "prices" / f"{slug}.json"
    return load_json(path)["days"] if path.exists() else []


def _retail(days: list[dict], month: str, through: date) -> tuple[float | None, float | None]:
    """The month's average DoCA price up to through, and its % change from last month's average
    when both months have MIN_RETAIL_DAYS prices."""
    by = _by_month(days, "retail_avg_rs", through)
    now, before = by.get(month, []), by.get(previous_month(month), [])
    change = None
    if len(now) >= MIN_RETAIL_DAYS and len(before) >= MIN_RETAIL_DAYS:
        change = (mean(now) / mean(before) - 1) * 100
    return (mean(now) if now else None), change


def _round(x: float | None, n: int = 2) -> float | None:
    return None if x is None else round(x, n)


def nowcast(rows: list[dict], run: str, month: str, made_at: datetime | None = None,
            through: date | None = None) -> dict:
    """One nowcast file's contents. through is the last day of prices used (see through_for)."""
    made_at = made_at or datetime.now(IST)
    through = through or through_for(run, month)
    before = previous_month(month)
    inp = load(rows, live=(month_days(before)[0], through))
    if month in inp.official:
        raise ValueError(f"official.json already has {month}, so a nowcast for it can't count")
    if before not in inp.official:
        raise ValueError(f"official.json has no figures for {before}, which the nowcast for "
                         f"{month} needs")
    past = past_months(before)
    nc = item_nowcasts(inp, past + [month])[LAMBDA]
    misses = food_misses(inp, nc, past).values()
    half = _quantile([abs(a - n) for a, n in misses], RANGE_LEVEL)

    values, methods, raw_vals, prices = {}, {}, {}, {}
    for r in rows:
        slug = r["slug"]
        has_mandi = bool(names(r["mandi_names"]))
        days = _price_days(slug)
        retail = _retail(days, month, through) if names(r["doca_names"]) and r["retail_unit"] \
            else (None, None)
        mandi_avg = _by_month(days, "mandi_modal_median_rs_per_qtl", through).get(month)
        x = inp.mandi.get(slug, {}).get(month)
        prices[slug] = (retail, mean(mandi_avg) if mandi_avg else None, x)
        if x is not None:
            raw_vals[slug] = x[0]
        elif not has_mandi and retail[1] is not None:
            raw_vals[slug] = retail[1]
        if nc.method(slug, month) == "bridge":
            values[slug], methods[slug] = nc.bridge[slug][month], "bridge"
        elif not has_mandi and retail[1] is not None:
            values[slug], methods[slug] = retail[1], "retail"
        else:
            values[slug], methods[slug] = nc.fill[slug][month], "seasonal"

    food_now, contrib = add_up(inp, month, values)
    season = seasonal(inp.food, month)
    raw = add_up(inp, month, raw_vals)  # None only when no item has a price change
    yoy, year_ago = None, months_back(month, 12)
    if inp.food_yoy.get(before) is not None and year_ago in inp.food:
        yoy = ((1 + inp.food_yoy[before] / 100) * (1 + food_now / 100)
               / (1 + inp.food[year_ago] / 100) - 1) * 100
    bridge = [s for s, k in methods.items() if k == "bridge"]
    mandis = {key for s in bridge for key in inp.markets[s].get(month, {})}

    items = []
    for r in rows:
        slug = r["slug"]
        (retail_avg, retail_change), mandi_avg, x = prices[slug]
        items.append({
            "slug": slug,
            "method": methods[slug],
            "retail_avg_rs": _round(retail_avg),
            "retail_mom_pct": _round(retail_change),
            "mandi_modal_avg_rs_per_qtl": _round(mandi_avg),
            "mandi_mom_pct": None if x is None else round(x[0], 2),
            "arrivals_vs_3y_avg_pct": None,  # the feeds have no arrival quantities
            "index_mom_pct": round(values[slug], 2),
            "contribution_pp": round(contrib.get(slug, 0.0), 4),
        })
    used = {"doca-retail": any(it["retail_avg_rs"] is not None for it in items),
            "agmarknet": bool(bridge)}
    return {
        "schema_version": 1, "month": month, "run": run, "model": MODEL,
        "made_at": made_at.isoformat(timespec="seconds"), "data_through": through.isoformat(),
        "food": {"mom_pct": round(food_now, 2), "likely_low_pct": round(food_now - half, 2),
                 "likely_high_pct": round(food_now + half, 2), "yoy_pct": _round(yoy)},
        "baselines_mom_pct": {"random_walk": round(inp.food[before], 2),
                              "seasonal": round(season, 2),
                              "raw_prices": round(raw[0] if raw else season, 2)},
        "coverage": {"retail_centres": None, "mandis": len(mandis) if bridge else None},
        "sources": [s for s in SOURCES if used[s]],
        "items": items,
    }


def write_nowcast(rows: list[dict], run: str, month: str, practice: bool = False
                  ) -> tuple[str, dict]:
    """Write pipeline-data/nowcasts/<month>-<run>.json, or with practice, pipeline/practice/
    <month>-<run>.json, which the site and the ledger never read. Returns the file's path from the
    repo's root, and its contents. A nowcast file is never replaced once written."""
    name = f"{month}-{run}.json"
    path, shown = ((PRACTICE_DIR / name, f"pipeline/practice/{name}") if practice
                   else (DATA_DIR / "nowcasts" / name, f"pipeline-data/nowcasts/{name}"))
    if path.exists():
        raise ValueError(f"{shown} already exists, and a nowcast is never replaced")
    data = nowcast(rows, run, month)
    write_json(f"nowcasts/{name}", data, {r["slug"]: r for r in rows}, to=path)
    return shown, data
