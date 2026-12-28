// The Home page's figures from pipeline-data/, in the same shape as the sample in src/data/home.ts,
// chart geometry included, so the page draws either one. Before the first nowcast there is no
// headline figure, and buildHome returns null. nowcastJson gives /api/nowcast's figures.
//
// - The current nowcast is the newest run of the newest month (latestNowcast in load.ts).
// - Past months are scored as on the Track record page: a live month (one with a run in
//   ledger.json, or with a practice nowcast in preview) on its month-end run, other months on the
//   backtest, each against MoSPI's first, provisional figure.
// - The countdown starts from the newest time in the data (dataTime in load.ts). The page's
//   Countdown component carries on from there with the reader's clock.
// - The hero trace is a daily retail price line for the items with a DoCA feed: each item's price
//   against its own average over the days shown, averaged with the items' food weights.

import type { ChartMonth, HomeData, Point } from "@/data/home";
import { countdownText } from "@/lib/countdown";
import { NOWCAST_PATH_RE } from "./checks";
import { buildDataHealth } from "./data-health";
import { waterfallSteps } from "./drivers";
import { addDays, axisPct, monthName, monthYear, pct, pp, shortDay, shortMonth } from "./format";
import { signed } from "./item";
import { dataTime, latestNowcast, type PipelineData } from "./load";
import { axis } from "./track-record";
import type { Baselines, Day, Month, Nowcast, NowcastItem, PricesFile } from "./types";

type Stat = HomeData["stats"][number];

const MINUS = "\u2212";

/** The run each month is scored on, as on the Track record page. */
const SCORED_RUN = "month-end";
/** Both charts show 12 months, the current one last. */
const SLOTS = 12;
/** "Nowcast vs official CPI food" (viewBox 760 x 250): months from x 56 to 746, grid from y 32 to 232. */
const CHART = { left: 56, right: 746, top: 32, bottom: 232, height: 250 };
/** The hero card's chart (viewBox 400 x 150): months from x 12 to 388, zero at y 103, values between y 14 and 140. */
const HERO = { left: 12, right: 388, zero: 103, top: 14, bottom: 140 };
/** The phone gauge (viewBox 300 x 160): −1% to +2% round a half circle. */
const GAUGE = { cx: 150, cy: 150, r: 120, needle: 96, min: -1, max: 2 };
/** The hero trace (viewBox 1280 x 200): up to 60 days, the line between y 90 and 155, below the hero's last line of text. */
const TRACE = { days: 60, width: 1280, top: 90, bottom: 155, base: 200 };
/** The movers' sparklines (viewBox 100 x 20): the 30 days up to the nowcast's last day of prices. */
const SPARK = { days: 30, width: 100, height: 20 };
/** Stat card bars: 12 months of year on year, 11 misses, 7 days of prices. A bar is never shorter than min. */
const BARS = { yoy: 12, misses: 11, days: 7, min: 4 };
/** "What moved": zero sits 30% along the track, so rises get 70% of it and falls 30%. */
const TRACK = { rise: 70, fall: 30 };

const round1 = (v: number) => Math.round(v * 10) / 10;
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
const notNull = <T>(v: T | null | undefined): v is T => v !== null && v !== undefined;

/** The month n months after month, or before it when n is negative. */
function addMonths(month: Month, n: number): Month {
  const [y, m] = month.split("-").map(Number);
  const i = y * 12 + (m - 1) + n;
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`;
}

/** "2026" when both months are in it, else "Jan 2026 to Dec 2026". */
function span(from: Month, to: Month): string {
  return from.slice(0, 4) === to.slice(0, 4) ? to.slice(0, 4) : `${monthYear(from)} to ${monthYear(to)}`;
}

/** Months as "Jan to Nov", or "Jan to Mar, May" when there is a gap. */
function monthRuns(months: Month[]): string {
  const runs: Month[][] = [];
  for (const m of months) {
    const run = runs.at(-1);
    if (run && addMonths(run.at(-1)!, 1) === m) run.push(m);
    else runs.push([m]);
  }
  return runs
    .map((r) => (r.length === 1 ? shortMonth(r[0]) : `${shortMonth(r[0])} to ${shortMonth(r.at(-1)!)}`))
    .join(", ");
}

/** A year-on-year rate as "3.4%" or "−0.5%". */
function yoyText(value: number): string {
  const r = Math.round(value * 10) / 10;
  return `${r < 0 ? MINUS : ""}${Math.abs(r).toFixed(1)}%`;
}

/** A bar height in percent of the tallest, never below BARS.min. */
function barHeight(value: number, top: number): number {
  return top > 0 ? Math.max(BARS.min, Math.round((Math.max(0, value) / top) * 100)) : BARS.min;
}

// ---- past months ----

/** A month with an official figure and a nowcast to score against it. */
type Scored = { month: Month; nowcast: number; official: number; baselines: Baselines; live: boolean };

function officialByMonth(data: PipelineData): Map<Month, number> {
  return new Map(data.official.months.map((m) => [m.month, m.provisional.food_mom_pct]));
}

/** Every scored month, oldest first. A live month's month-end run takes the place of its backtest figure. */
function scoredMonths(data: PipelineData): Scored[] {
  const official = officialByMonth(data);
  const live = new Set(
    data.practice ? data.nowcasts.map((n) => n.month) : data.ledger.runs.map((r) => NOWCAST_PATH_RE.exec(r.file)?.[1]),
  );
  const byMonth = new Map<Month, Scored>();
  for (const b of data.backtest.months) {
    const off = official.get(b.month);
    if (off === undefined || live.has(b.month)) continue;
    byMonth.set(b.month, {
      month: b.month,
      nowcast: b.nowcast_mom_pct,
      official: off,
      baselines: b.baselines_mom_pct,
      live: false,
    });
  }
  for (const n of data.nowcasts) {
    const off = official.get(n.month);
    if (n.run !== SCORED_RUN || !live.has(n.month) || off === undefined) continue;
    byMonth.set(n.month, { month: n.month, nowcast: n.food.mom_pct, official: off, baselines: n.baselines_mom_pct, live: true });
  }
  return [...byMonth.values()].sort((a, b) => (a.month < b.month ? -1 : 1));
}

// ---- release and sources ----

/** The day MoSPI publishes (or published) month's figure, as YYYY-MM-DD, or null when official.json doesn't say. */
function releaseDate(data: PipelineData, month: Month): string | null {
  const released = data.official.months.find((m) => m.month === month);
  if (released) return released.provisional.released_at.slice(0, 10);
  const next = data.official.next_release;
  return next.month === month ? next.at.slice(0, 10) : null;
}

/** The nowcast's sources by name, as health.json gives them. */
function sourceNames(data: PipelineData, nowcast: Nowcast): string[] {
  const names = new Map(data.health.sources.map((s) => [s.id, s.name]));
  return nowcast.sources.map((id) => names.get(id) ?? id);
}

// ---- hero ----

function headline(mom: number): string {
  const text = pct(mom);
  if (text.startsWith("+")) return "Food prices are rising this month";
  if (text.startsWith(MINUS)) return "Food prices are falling this month";
  return "Food prices are flat this month";
}

/** "of 55 food items from 1,416 mandis and DoCA": the items the nowcast priced, and its mandis. */
function pricesFrom(nowcast: Nowcast): string {
  const priced = nowcast.items.filter((i) => i.method !== "seasonal").length;
  const mandis = nowcast.coverage.mandis;
  return `of ${priced} food items from ${mandis ? `${mandis.toLocaleString("en-IN")} mandis and ` : ""}DoCA`;
}

function heroTrace(data: PipelineData): HomeData["heroTrace"] {
  const none = { area: "", line: "" };
  const items = data.items.filter((it) => it.feeds.retail && data.prices.has(it.slug));
  let last = "";
  for (const it of items) {
    for (const d of data.prices.get(it.slug)!.days) if (d.retail_avg_rs !== null && d.date > last) last = d.date;
  }
  if (!last) return none;
  const first = addDays(last, 1 - TRACE.days);

  // Each item's prices against its own average over the days shown.
  const series = items.flatMap((it) => {
    const days = data.prices
      .get(it.slug)!
      .days.filter((d) => d.date >= first && d.date <= last && d.retail_avg_rs !== null);
    if (!days.length) return [];
    const avg = mean(days.map((d) => d.retail_avg_rs!));
    return [{ weight: it.weight_in_food_pct, relative: new Map(days.map((d) => [d.date, d.retail_avg_rs! / avg])) }];
  });
  const points: { i: number; v: number }[] = [];
  for (let i = 0; i < TRACE.days; i++) {
    const day = addDays(first, i);
    let weight = 0;
    let total = 0;
    for (const s of series) {
      const r = s.relative.get(day);
      if (r === undefined) continue;
      weight += s.weight;
      total += s.weight * r;
    }
    if (weight > 0) points.push({ i, v: total / weight });
  }
  if (points.length < 2) return none;

  // The line runs from the first day with prices to the last, across the full width.
  const i0 = points[0].i;
  const i1 = points.at(-1)!.i;
  const lo = Math.min(...points.map((p) => p.v));
  const hi = Math.max(...points.map((p) => p.v));
  const xy = points.map((p) => {
    const x = round1(((p.i - i0) / (i1 - i0)) * TRACE.width);
    const y = hi - lo < 1e-9 ? (TRACE.top + TRACE.bottom) / 2 : TRACE.bottom - ((p.v - lo) / (hi - lo)) * (TRACE.bottom - TRACE.top);
    return `${x} ${round1(y)}`;
  });
  const line = `M${xy.join(" L")}`;
  const x0 = xy[0].split(" ")[0];
  const x1 = xy.at(-1)!.split(" ")[0];
  return { area: `M${x0} ${TRACE.base} L${xy.join(" L")} L${x1} ${TRACE.base} Z`, line };
}

function gauge(food: Nowcast["food"]): HomeData["gauge"] {
  const { cx, cy, r, min, max } = GAUGE;
  /** The point at value v (kept within the gauge), radius from the centre. */
  const at = (v: number, radius = r): Point => {
    const a = Math.PI * (1 - (Math.min(max, Math.max(min, v)) - min) / (max - min));
    return [round1(cx + radius * Math.cos(a)), round1(cy - radius * Math.sin(a))];
  };
  const arc = (from: number, to: number) => `M${at(from).join(" ")}A${r} ${r} 0 0 1 ${at(to).join(" ")}`;
  return {
    ticks: [min, 0, 1, max].map(axisPct),
    falling: arc(min, 0),
    rising: arc(0, max),
    likelyRange: arc(food.likely_low_pct, food.likely_high_pct),
    needle: `M${cx} ${cy} L${at(food.mom_pct, GAUGE.needle).join(" ")}`,
    marker: at(food.mom_pct),
  };
}

/** A sparkline of the item's retail price over the SPARK.days days up to through. */
function spark(file: PricesFile | undefined, through: Day): string {
  if (!file) return "";
  const from = addDays(through, 1 - SPARK.days);
  const index = new Map(Array.from({ length: SPARK.days }, (_, i) => [addDays(from, i), i]));
  const days = file.days.filter((d) => index.has(d.date) && d.retail_avg_rs !== null);
  if (days.length < 2) return "";
  const i0 = index.get(days[0].date)!;
  const i1 = index.get(days.at(-1)!.date)!;
  const prices = days.map((d) => d.retail_avg_rs!);
  const lo = Math.min(...prices);
  const hi = Math.max(...prices);
  return `M${days
    .map((d, n) => {
      const x = round1(((index.get(d.date)! - i0) / (i1 - i0)) * SPARK.width);
      const y = hi - lo < 1e-9 ? SPARK.height / 2 : SPARK.height - ((prices[n] - lo) / (hi - lo)) * SPARK.height;
      return `${x} ${round1(y)}`;
    })
    .join(" L")}`;
}

/** The items with the largest retail rise and the largest retail fall this month, when there are any. */
function movers(data: PipelineData, nowcast: Nowcast): HomeData["movers"] {
  const change = (i: NowcastItem) => Math.round(i.retail_mom_pct! * 10) / 10;
  const priced = nowcast.items.filter((i) => i.retail_mom_pct !== null && data.itemsBySlug.has(i.slug));
  const rise = priced.reduce<NowcastItem | null>((a, i) => (change(i) > (a ? change(a) : 0) ? i : a), null);
  const fall = priced.reduce<NowcastItem | null>((a, i) => (change(i) < (a ? change(a) : 0) ? i : a), null);
  return [rise, fall].filter(notNull).map((i) => ({
    name: data.itemsBySlug.get(i.slug)!.name,
    change: `${signed(i.retail_mom_pct!)}%`,
    tone: change(i) > 0 ? ("up" as const) : ("down" as const),
    spark: spark(data.prices.get(i.slug), nowcast.data_through),
  }));
}

// ---- stat cards ----

function yoyStat(data: PipelineData, nowcast: Nowcast): Stat {
  const { month, food } = nowcast;
  const official = new Map(data.official.months.map((m) => [m.month, m.provisional.food_yoy_pct]));
  const before = addMonths(month, -1);
  const prev = official.get(before) ?? null;
  const values = [
    ...Array.from({ length: BARS.yoy - 1 }, (_, i) => official.get(addMonths(month, i - (BARS.yoy - 1))) ?? null),
    food.yoy_pct,
  ].filter(notNull);
  const top = Math.max(0, ...values);

  let note: string;
  if (food.yoy_pct === null) note = "No year-on-year figure in this run";
  else if (prev === null) note = `No ${monthName(before)} figure to compare`;
  else {
    const now = Math.round(food.yoy_pct * 10);
    const then = Math.round(prev * 10);
    note =
      now > then
        ? `Up from ${yoyText(prev)} in ${monthName(before)}`
        : now < then
          ? `Down from ${yoyText(prev)} in ${monthName(before)}`
          : `Same as ${monthName(before)}`;
  }
  return {
    label: `Year on year, ${monthName(month)}`,
    value: food.yoy_pct === null ? "—" : yoyText(food.yoy_pct),
    bars: values.map((v) => ({ height: barHeight(v, top), className: "bg-[#9dc4a3]" })),
    note,
    noteTone: "muted",
  };
}

/** The newest scored month before the current one, with the misses of the months up to it as bars. */
function lastMonthStat(past: Scored[], month: Month): Stat {
  const last = past.at(-1);
  if (!last) return { label: "Last month", value: "—", bars: [], note: "No month scored yet", noteTone: "muted" };
  const misses = past.slice(-BARS.misses).map((s) => Math.abs(s.nowcast - s.official));
  const top = Math.max(...misses);
  return {
    label:
      last.month === addMonths(month, -1) ? `Last month, ${monthName(last.month)}` : `Last scored, ${monthYear(last.month)}`,
    value: `${pp(last.nowcast - last.official)} pp`,
    bars: misses.map((m) => ({ height: barHeight(m, top), className: "bg-[#f0b7a9]" })),
    note: `${last.live ? "Predicted" : "Backtest predicted"} ${pct(last.nowcast)}, official ${pct(last.official)}`,
    noteTone: "muted",
  };
}

/** The average miss, as on the Track record page: the live months once any is scored, the backtest until then. */
function errorStat(scored: Scored[]): Stat {
  const live = scored.filter((s) => s.live);
  const basis = live.length ? live : scored;
  if (!basis.length) return { label: "Average error", value: "—", bars: [], note: "No month scored yet", noteTone: "muted" };
  const miss = mean(basis.map((s) => Math.abs(s.nowcast - s.official)));
  const walk = mean(basis.map((s) => Math.abs(s.baselines.random_walk - s.official)));
  const right = basis.filter((s) => Math.sign(s.nowcast) === Math.sign(s.official)).length;
  const top = Math.max(miss, walk);
  return {
    label: live.length ? "Average error, live" : "Average error, backtest",
    value: `${pp(miss)} pp`,
    // Naive baseline, then FoodPulse
    bars: [
      { height: top > 0 ? Math.round((walk / top) * 100) : 0, className: "bg-neutral-300" },
      { height: top > 0 ? Math.round((miss / top) * 100) : 0, className: "bg-brand-600" },
    ],
    note: `Naive baseline ${pp(walk)} pp. Direction right ${right} of ${basis.length}`,
    noteTone: miss < walk ? "good" : "muted",
  };
}

/** How many items with a price feed got a price on the newest day of prices, with the days before as bars. */
function pricedStat(data: PipelineData): Stat {
  const fed = data.items.filter((it) => it.feeds.retail || it.feeds.mandi);
  const counts = new Map<Day, number>();
  for (const it of fed) {
    for (const d of data.prices.get(it.slug)?.days ?? []) {
      const priced = d.retail_avg_rs !== null || d.mandi_modal_median_rs_per_qtl !== null;
      counts.set(d.date, (counts.get(d.date) ?? 0) + (priced ? 1 : 0));
    }
  }
  // As on the Data health page, without its full stop.
  const sources = buildDataHealth(data).summary.replace(/\.$/, "");
  const last = [...counts.keys()].sort().at(-1);
  if (!last) return { label: "Items priced", value: "—", bars: [], note: `No prices yet. ${sources}`, noteTone: "muted" };
  const shown = Array.from({ length: BARS.days }, (_, i) => addDays(last, i - (BARS.days - 1))).filter((d) => counts.has(d));
  return {
    label: `Items priced, ${shortDay(last)}`,
    value: String(counts.get(last)),
    bars: shown.map((d) => ({ height: barHeight(counts.get(d)!, fed.length), className: "bg-[#a9bfe0]" })),
    note: `of ${fed.length} with a price feed. ${sources}`,
    noteTone: "muted",
  };
}

// ---- charts ----

type PastMonth = { k: number; month: Month; official: number; nowcast: number | null; live: boolean };

function chartNote(shown: PastMonth[], nowcast: Nowcast, practice: boolean): string {
  const parts: string[] = [];
  const describe = (months: PastMonth[], one: string, many: string) => {
    if (months.length) parts.push(`${monthRuns(months.map((m) => m.month))} ${months.length === 1 ? one : many}`);
  };
  const past = practice ? "practice run" : "live nowcast";
  describe(shown.filter((m) => m.nowcast !== null && !m.live), "is a backtest month", "are backtest months");
  describe(shown.filter((m) => m.live), `is a past ${past}`, `are past ${past}s`);
  describe(shown.filter((m) => m.nowcast === null), "has no nowcast", "have no nowcast");
  parts.push(`${monthName(nowcast.month)} is ${practice ? "a practice run" : "the live nowcast"}`);
  return `${span(addMonths(nowcast.month, 1 - SLOTS), nowcast.month)}. ${parts.join("; ")}.`;
}

function charts(
  data: PipelineData,
  nowcast: Nowcast,
  past: Scored[],
): { heroChart: HomeData["heroChart"]; chart: HomeData["chart"] } {
  const { month } = nowcast;
  const official = officialByMonth(data);
  const scored = new Map(past.map((s) => [s.month, s]));
  // The 11 months before the current one, in slots 0 to 10. A month without an official figure is left out.
  const shown: PastMonth[] = Array.from({ length: SLOTS - 1 }, (_, k) => addMonths(month, k - (SLOTS - 1))).flatMap(
    (m, k) => {
      const off = official.get(m);
      if (off === undefined) return [];
      const s = scored.get(m);
      return [{ k, month: m, official: off, nowcast: s?.nowcast ?? null, live: s?.live ?? false }];
    },
  );
  const current = nowcast.food.mom_pct;
  const values = [current, ...shown.flatMap((m) => [m.official, m.nowcast].filter(notNull))];

  // The main chart's axis, as on the Track record page.
  const { ticks, top, bottom } = axis(values);
  const y = (v: number) => round1(CHART.top + ((top - v) / (top - bottom)) * (CHART.bottom - CHART.top));
  const x = (k: number) => Math.round(CHART.left + (k * (CHART.right - CHART.left)) / (SLOTS - 1));

  // The hero card keeps zero at HERO.zero and scales to fit the highest and lowest values.
  const hi = Math.max(0, ...values);
  const lo = Math.min(0, ...values);
  const fit = Math.min(hi > 0 ? (HERO.zero - HERO.top) / hi : Infinity, lo < 0 ? (HERO.bottom - HERO.zero) / -lo : Infinity);
  const scale = Number.isFinite(fit) ? fit : 1;
  const heroY = (v: number) => round1(HERO.zero - v * scale);
  const heroX = (k: number) => Math.round(HERO.left + (k * (HERO.right - HERO.left)) / (SLOTS - 1));

  const months = (fx: (k: number) => number, fy: (v: number) => number): ChartMonth[] =>
    shown.map((m) => ({ x: fx(m.k), officialY: fy(m.official), nowcastY: m.nowcast === null ? null : fy(m.nowcast) }));
  const last = past.at(-1);

  return {
    heroChart: {
      months: months(heroX, heroY),
      live: [heroX(SLOTS - 1), heroY(current)],
      zeroY: HERO.zero,
      predicted: last ? pct(last.nowcast) : "—",
      official: last ? pct(last.official) : "—",
    },
    chart: {
      note: chartNote(shown, nowcast, data.practice),
      grid: ticks.map((v) => ({ y: y(v), ...(v === 0 ? { zero: true } : {}) })),
      // Lines the label's text up with its grid line, as the sample's hand-set values do. A half step
      // at the bottom has no label, as in the sample, so it doesn't run into the one above on a phone.
      yLabels: ticks
        .filter((v, i) => !(i === ticks.length - 1 && i >= 2 && ticks[i - 1] - v < ticks[0] - ticks[1] - 1e-9))
        .map((v) => ({ label: axisPct(v), top: `${((y(v) / CHART.height) * 100 - 3.8).toFixed(1)}%` })),
      xLabels: [0, 2, 4, 6, 8, 10, SLOTS - 1].map((k) => shortMonth(addMonths(month, k - (SLOTS - 1)))),
      months: months(x, y),
      live: [x(SLOTS - 1), y(current)],
      liveLabel: data.practice ? "Practice nowcast" : "Live nowcast",
    },
  };
}

/** "What moved": the Drivers waterfall's steps, as bars from the zero line. */
function contributions(data: PipelineData, nowcast: Nowcast): HomeData["contributions"] {
  const { steps } = waterfallSteps(data, nowcast);
  const rise = Math.max(0, ...steps.map((s) => s.value));
  const fall = Math.max(0, ...steps.map((s) => -s.value));
  const scale = Math.min(rise > 0 ? TRACK.rise / rise : Infinity, fall > 0 ? TRACK.fall / fall : Infinity);
  return steps.map((s) => {
    const value = signed(s.value, 2);
    const tone = value.startsWith("+") ? ("up" as const) : value.startsWith(MINUS) ? ("down" as const) : ("flat" as const);
    return { label: s.label, value, tone, width: tone === "flat" ? 0 : round1(Math.abs(s.value) * scale) };
  });
}

// ---- the page and the API ----

export function buildHome(data: PipelineData): HomeData | null {
  const nowcast = latestNowcast(data);
  if (!nowcast) return null;
  const { month, food } = nowcast;
  const scored = scoredMonths(data);
  const past = scored.filter((s) => s.month < month);
  const last = past.at(-1);
  const next = data.official.next_release;
  const { heroChart, chart } = charts(data, nowcast, past);

  return {
    month: monthName(month),
    monthLabel: `${monthName(month)} ${month.slice(0, 4)}`,
    lastMonth: last ? monthName(last.month) : "",
    year: span(addMonths(month, 1 - SLOTS), month),
    headline: headline(food.mom_pct),
    nowcast: pct(food.mom_pct),
    likelyRange: `${pct(food.likely_low_pct)} to ${pct(food.likely_high_pct)}`,
    yearOnYear: food.yoy_pct === null ? "—" : yoyText(food.yoy_pct),
    pricesFrom: pricesFrom(nowcast),
    countdown: countdownText(Date.parse(next.at) - Date.parse(dataTime(data))),
    countdownTo: next.at,
    officialReleaseDate: releaseDate(data, month) ?? "",
    sources: sourceNames(data, nowcast),
    heroTrace: heroTrace(data),
    gauge: gauge(food),
    heroChart,
    movers: movers(data, nowcast),
    stats: [yoyStat(data, nowcast), lastMonthStat(past, month), errorStat(scored), pricedStat(data)],
    chart,
    contributions: contributions(data, nowcast),
  };
}

/** /api/nowcast's figures from the latest nowcast, with the same keys as the sample's. */
export function nowcastJson(data: PipelineData) {
  const nowcast = latestNowcast(data);
  const note = `${data.practice ? "Practice run, not published. " : ""}Not an official statistic.`;
  if (!nowcast) {
    return {
      sample: false,
      note: `No nowcast yet. ${note}`,
      month: null,
      foodInflationMoM: null,
      likelyRange: null,
      foodInflationYoY: null,
      officialReleaseDate: null,
      sources: [],
    };
  }
  const { food } = nowcast;
  return {
    sample: false,
    note,
    month: nowcast.month,
    foodInflationMoM: food.mom_pct,
    likelyRange: [food.likely_low_pct, food.likely_high_pct],
    foodInflationYoY: food.yoy_pct,
    officialReleaseDate: releaseDate(data, nowcast.month),
    sources: sourceNames(data, nowcast),
  };
}
