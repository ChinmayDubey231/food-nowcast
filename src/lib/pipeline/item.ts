// Builds the item pages from pipeline-data/: items.json, prices/<slug>.json, the latest nowcast,
// official.json and backtest.json. The result has the same shape as the sample in
// src/data/items.ts, chart geometry included, so the page draws either one.
//
// An item has a page when it has a prices file (PIPELINE-DATA.md, items.json). Before the first
// nowcast, the price cards are worked out from the prices file as the model would, the nowcast
// card shows a dash, and the monthly chart shows official months only.

import type { ItemData } from "@/data/items";
import { addDays, monthName, monthYear, pp, shortDay } from "./format";
import { dataTime, latestNowcast, type PipelineData } from "./load";
import { BASELINES, type Baseline, type Day, type Item, type Month, type NowcastItem, type PricesFile } from "./types";

type Stat = ItemData["stats"][number];

const MINUS = "\u2212";
/** As the model's MIN_RETAIL_DAYS: days with a DoCA price in each of the two months for a retail change. */
const MIN_RETAIL_DAYS = 10;

/** The daily chart: 60 days from x 40 to x 752, with the grid between y 54 and y 174 (viewBox 760 x 220). */
const DAILY = { days: 60, left: 40, right: 752, gridTop: 54, gridBottom: 174, width: 760, height: 220 };
/** A flat price line sits mid-chart: the axis always spans at least this share of the price. */
const MIN_SPAN = 0.2;
const STEP_FACTORS = [1, 2, 2.5, 5];

/** The monthly chart: zero at y 127, 97 px above it, and room for 72 px of bar below it. */
const MONTHLY = { bars: 12, above: 97, below: 72 };
const MAX_FACTORS = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8];

const BASELINE_ROWS: Record<Baseline, { label: string; barClass: string }> = {
  random_walk: { label: "Random walk", barClass: "bg-axis-2" },
  seasonal: { label: "Seasonal average", barClass: "bg-axis" },
  raw_prices: { label: "Raw price change", barClass: "bg-axis" },
};

/** The items that have a page, sorted by name, for the item menu, the sitemap and the static params. */
export function itemsWithPages(data: PipelineData): { slug: string; name: string }[] {
  return data.items
    .filter((it) => data.prices.has(it.slug))
    .map(({ slug, name }) => ({ slug, name }))
    .sort((a, b) => a.name.localeCompare(b.name, "en"));
}

/** One item's page, or undefined when the item doesn't exist or has no prices file. */
export function buildItem(data: PipelineData, slug: string): ItemData | undefined {
  const item = data.itemsBySlug.get(slug);
  const prices = data.prices.get(slug);
  if (!item || !prices) return undefined;
  const nowcast = latestNowcast(data);
  const nc = nowcast?.items.find((i) => i.slug === slug);
  const current = nowcast && nc ? { month: nowcast.month, item: nc } : null;
  return {
    slug,
    name: item.name,
    weightInFood: weightText(item.weight_in_food_pct),
    feeds: { ...item.feeds },
    stats: stats(item, current ? nowcastFigures(current.month, current.item) : pricesFigures(prices), current?.item),
    daily: daily(item, prices, dataTime(data).slice(0, 10)),
    monthly: monthly(data, slug, current && { month: current.month, value: current.item.index_mom_pct }),
    ...backtest(data, slug),
  };
}

// ---- header and stat cards ----

/** An item's weight in the food index: one decimal from 1% up ("3.0%", "15.1%"), else two figures ("0.18%", "0.10%"). */
export function weightText(pct: number): string {
  return `${pct >= 1 ? pct.toFixed(1) : pct.toPrecision(2)}%`;
}

/** A change rounded to digits, as "+18.2" or "−0.04", without a unit. */
export function signed(value: number, digits = 1): string {
  const f = 10 ** digits;
  const r = Math.round(value * f) / f;
  return `${r > 0 ? "+" : r < 0 ? MINUS : ""}${Math.abs(r).toFixed(digits)}`;
}

function rupees(value: number): string {
  return Math.round(value).toLocaleString("en-IN");
}

function previousMonth(month: Month): Month {
  const [y, m] = month.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

/** What the price cards show: a month's average prices and their change on the month before. */
type PriceFigures = {
  month: Month;
  retailAvg: number | null;
  retailMom: number | null;
  mandiAvg: number | null;
  /** undefined before the first nowcast: the model's mandi change needs each market's prices. */
  mandiMom: number | null | undefined;
};

function nowcastFigures(month: Month, nc: NowcastItem): PriceFigures {
  return {
    month,
    retailAvg: nc.retail_avg_rs,
    retailMom: nc.retail_mom_pct,
    mandiAvg: nc.mandi_modal_avg_rs_per_qtl,
    mandiMom: nc.mandi_mom_pct,
  };
}

/**
 * Before the first nowcast: the prices file's newest month, worked out as the model does (model.py
 * _retail and nowcast()). Each average is the mean of the month's daily prices; the retail change
 * compares it with last month's when both months have MIN_RETAIL_DAYS prices. The mandi change
 * compares the same markets in both months, which the prices file can't show, so it waits.
 */
function pricesFigures(prices: PricesFile): PriceFigures | null {
  const last = prices.days.at(-1)?.date;
  if (!last) return null;
  const month = last.slice(0, 7);
  const values = (key: "retail_avg_rs" | "mandi_modal_median_rs_per_qtl", m: Month) =>
    prices.days
      .filter((d) => d.date.slice(0, 7) === m && d[key] !== null)
      .map((d) => d[key] as number);
  const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  const retail = values("retail_avg_rs", month);
  const retailBefore = values("retail_avg_rs", previousMonth(month));
  const enough = retail.length >= MIN_RETAIL_DAYS && retailBefore.length >= MIN_RETAIL_DAYS;
  return {
    month,
    retailAvg: mean(retail),
    retailMom: enough ? (mean(retail)! / mean(retailBefore)! - 1) * 100 : null,
    mandiAvg: mean(values("mandi_modal_median_rs_per_qtl", month)),
    mandiMom: undefined,
  };
}

function stats(item: Item, figures: PriceFigures | null, nc: NowcastItem | undefined): Stat[] {
  const month = figures?.month ?? null;
  return [
    priceStat(
      month ? `Retail price, ${monthName(month)} average` : "Retail price",
      item.feeds.retail ? null : "No DoCA price for this item",
      month,
      figures?.retailAvg ?? null,
      figures?.retailMom ?? null,
      item.retail_unit ?? "kg",
    ),
    priceStat(
      "Mandi modal price",
      item.feeds.mandi ? null : "No mandi price for this item",
      month,
      figures?.mandiAvg ?? null,
      figures ? figures.mandiMom : null,
      "qtl",
    ),
    nc
      ? {
          label: "Item index nowcast",
          value: `${signed(nc.index_mom_pct)}%`,
          change: `${signed(nc.contribution_pp, 2)} pp to food inflation`,
          tone: "good",
        }
      : { label: "Item index nowcast", value: "—", change: "No nowcast yet", tone: "muted" },
  ];
}

function priceStat(
  label: string,
  noFeed: string | null,
  month: Month | null,
  avg: number | null,
  /** undefined: the change waits for the first nowcast. */
  mom: number | null | undefined,
  unit: string,
): Stat {
  if (noFeed) return { label, value: "—", change: noFeed, tone: "muted" };
  if (!month) return { label, value: "—", change: "No prices yet", tone: "muted" };
  if (avg === null) return { label, value: "—", change: `No ${monthName(month)} prices`, tone: "muted" };
  const value = `₹${rupees(avg)}/${unit}`;
  const before = monthName(previousMonth(month));
  if (mom === undefined) return { label, value, change: "Change comes with the first nowcast", tone: "muted" };
  if (mom === null) return { label, value, change: `Too few days to compare with ${before}`, tone: "muted" };
  const text = signed(mom);
  const tone = text.startsWith("+") ? "up" : text.startsWith(MINUS) ? "down" : "muted";
  return { label, value, change: `${text}% on ${before}`, tone };
}

// ---- daily prices ----

/** "retail and mandi", "retail" or "mandi". */
function feedWords(item: Item): string {
  return [item.feeds.retail && "retail", item.feeds.mandi && "mandi"].filter(Boolean).join(" and ");
}

/** Grid values from top to bottom: at most 4 equal steps of 1, 2, 2.5 or 5 × 10^n covering lo to hi. */
function priceTicks(lo: number, hi: number): number[] {
  const span = Math.max(hi - lo, ((hi + lo) / 2) * MIN_SPAN, 1);
  const mid = (hi + lo) / 2;
  const low = Math.max(0, Math.min(lo, mid - span / 2));
  const high = Math.max(hi, low + span);
  for (let exp = -2; ; exp++) {
    for (const f of STEP_FACTORS) {
      const step = f * 10 ** exp;
      const bottom = Math.floor(low / step + 1e-9);
      const top = Math.ceil(high / step - 1e-9);
      if (top - bottom <= 4) {
        return Array.from({ length: top - bottom + 1 }, (_, i) => Number(((top - i) * step).toFixed(6)));
      }
    }
  }
}

function daily(item: Item, prices: PricesFile, today: Day): ItemData["daily"] {
  const { days, left, right, gridTop, gridBottom, width, height } = DAILY;
  const end = prices.days.at(-1)?.date ?? today;
  const start = addDays(end, -(days - 1));
  const byDate = new Map(prices.days.map((d) => [d.date, d]));
  const shown = Array.from({ length: days }, (_, i) => byDate.get(addDays(start, i)));
  const retail = shown.map((d) => (item.feeds.retail ? (d?.retail_avg_rs ?? null) : null));
  const mandi = shown.map((d) => {
    const qtl = item.feeds.mandi ? d?.mandi_modal_median_rs_per_qtl : null;
    return qtl == null ? null : qtl / 100; // rupees per quintal to rupees per kg
  });

  const values = [...retail, ...mandi].filter((v): v is number => v !== null);
  const ticks = values.length ? priceTicks(Math.min(...values), Math.max(...values)) : [];
  const top = ticks[0];
  const bottom = ticks.at(-1)!;
  const y = (v: number) =>
    top === bottom ? gridBottom : Math.round((gridBottom - ((v - bottom) / (top - bottom)) * (gridBottom - gridTop)) * 10) / 10;
  const x = (i: number) => Math.round(left + (i * (right - left)) / (days - 1));

  let markerDay = days - 1;
  while (addDays(start, markerDay).slice(8) !== "01") markerDay--;
  const mx = x(markerDay);
  const share = (mx / width) * 100;
  const marker =
    mx <= 700
      ? { x: mx, label: shortDay(addDays(start, markerDay)), left: `${(share + 0.8).toFixed(1)}%` }
      : { x: mx, label: shortDay(addDays(start, markerDay)), right: `${(100 - share + 0.8).toFixed(1)}%` };

  const unit = item.retail_unit ?? "kg";
  const note =
    item.feeds.retail && item.feeds.mandi
      ? `${unit === "kg" ? "Rupees per kg" : `Retail in rupees per ${unit}, mandi in rupees per kg`}. ` +
        "Retail is DoCA's all-India average; mandi is the median modal price across mandis. Mandi prices usually move first."
      : item.feeds.retail
        ? `DoCA's all-India average retail price, rupees per ${unit}.`
        : "Median modal price across mandis, rupees per kg.";

  return {
    retail: path(retail, x, y),
    mandi: path(mandi, x, y),
    yLabels: ticks.map((v) => {
      const gy = y(v);
      return { label: `₹${v.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`, top: `${((gy / height) * 100 - 4.1).toFixed(1)}%`, y: gy };
    }),
    from: shortDay(start),
    to: shortDay(end),
    marker,
    note,
    label: `${item.name} daily ${feedWords(item)} prices, ${shortDay(start)} to ${shortDay(end)} ${end.slice(0, 4)}`,
  };
}

/** A line through the days with a price, broken at days without one. A lone day is a dot. */
function path(values: (number | null)[], x: (i: number) => number, y: (v: number) => number): string {
  const parts: string[] = [];
  values.forEach((v, i) => {
    if (v === null) return;
    const joined = i > 0 && values[i - 1] !== null;
    const alone = !joined && (i === values.length - 1 || values[i + 1] === null);
    parts.push(`${joined ? "L" : "M"}${x(i)} ${y(v)}${alone ? " h0" : ""}`);
  });
  return parts.join(" ");
}

// ---- monthly index ----

function niceMax(value: number): number {
  for (let exp = -2; ; exp++) {
    for (const f of MAX_FACTORS) {
      const candidate = Number((f * 10 ** exp).toFixed(6));
      if (candidate >= value) return candidate;
    }
  }
}

function monthly(data: PipelineData, slug: string, nc: { month: Month; value: number } | null): ItemData["monthly"] {
  const figures = new Map(
    data.official.months.map((m) => [m.month, (m.final ?? m.provisional).items_mom_pct[slug] ?? null] as const),
  );
  const newestOfficial = [...figures.keys()].sort().at(-1);
  const last = nc?.month ?? newestOfficial;
  if (!last) return { months: [], official: [], nowcast: null, maxAbs: 1, nowcastLabel: "", label: "No monthly figures yet" };

  const months = [last];
  while (months.length < MONTHLY.bars) months.unshift(previousMonth(months[0]));
  const officialMonths = nc ? months.slice(0, -1) : months;
  const official = officialMonths.map((m) => figures.get(m) ?? null);

  const values = [...official, nc?.value ?? null].filter((v): v is number => v !== null);
  const above = Math.max(0, ...values);
  const below = Math.max(0, ...values.map((v) => -v));
  const maxAbs = niceMax(Math.max(above, (below * MONTHLY.above) / MONTHLY.below, 0.1));

  const span = `${monthYear(officialMonths[0])} to ${monthYear(officialMonths.at(-1)!)}`;
  return {
    months: months.map(monthYear),
    official,
    nowcast: nc?.value ?? null,
    maxAbs,
    nowcastLabel: nc ? `${monthName(nc.month)} nowcast` : "",
    label: nc
      ? `Monthly item index changes, ${span}, with the ${monthName(nc.month)} nowcast`
      : `Monthly item index changes, ${span}`,
  };
}

// ---- backtest ----

function backtest(data: PipelineData, slug: string): Pick<ItemData, "backtest" | "backtestNote"> {
  const bt = data.backtest.items.find((b) => b.slug === slug);
  if (!bt) {
    return { backtest: [], backtestNote: "No backtest for this item. Only items modelled on mandi prices have one." };
  }
  const baselines = BASELINES.flatMap((b) => {
    const miss = bt.avg_miss_pp[b];
    return miss == null ? [] : [{ ...BASELINE_ROWS[b], miss }];
  }).sort((a, b) => a.miss - b.miss);
  const rows = [{ label: "FoodPulse", barClass: "bg-brand-600", miss: bt.avg_miss_pp.model }, ...baselines];
  const most = Math.max(...rows.map((r) => r.miss));
  return {
    backtest: rows.map((r) => ({
      label: r.label,
      value: `${pp(r.miss)} pp`,
      percent: most > 0 ? Math.round((r.miss / most) * 100) : 0,
      barClass: r.barClass,
    })),
    backtestNote: `Average miss on the item's monthly index change, ${monthYear(bt.from)} to ${monthYear(bt.to)}.`,
  };
}
