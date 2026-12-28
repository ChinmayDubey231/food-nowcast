// Builds the Drivers page from the latest nowcast and items.json. The result has the same shape as
// the sample in src/data/drivers.ts, waterfall geometry included, so the page draws either one.
// Which items the waterfall shows on their own, and which it combines by group, is a site setting
// (driversWaterfall in src/data/site.ts). Before the first nowcast there is nothing to break down,
// and buildDrivers returns null.

import type { DriversData, RowTone } from "@/data/drivers";
import { driversWaterfall } from "@/data/site";
import { monthName, pct } from "./format";
import { signed, weightText } from "./item";
import { latestNowcast, type PipelineData } from "./load";
import type { Nowcast } from "./types";

const MINUS = "\u2212";

/** The waterfall (viewBox 760 x 262): the top grid value sits at y 45, the bottom one at y 222. */
const CHART = { top: 45, bottom: 222, height: 262, labelGap: 22 };
const STEP_FACTORS = [1, 2, 5];
/** The table's contribution track: zero sits 30% along, so rises get 70% of it and falls 30%. */
const TRACK = { rise: 70, fall: 30 };

const round1 = (v: number) => Math.round(v * 10) / 10;
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

/**
 * The waterfall's steps, left to right: one for each driversWaterfall setting, then "Other items".
 * shown holds the items the settings cover. Home's "What moved" list uses the same steps.
 */
export function waterfallSteps(
  data: PipelineData,
  nowcast: Nowcast,
): { steps: { label: string; value: number }[]; shown: Set<string> } {
  const byItem = new Map(nowcast.items.map((i) => [i.slug, i]));
  const contribution = (slug: string) => byItem.get(slug)?.contribution_pp ?? 0;
  const shown = new Set<string>();
  const steps = driversWaterfall.map((setting) => {
    const slugs =
      "slug" in setting
        ? [setting.slug].filter((s) => data.itemsBySlug.has(s))
        : data.items.filter((it) => it.group === setting.group).map((it) => it.slug);
    if (!slugs.length) {
      throw new Error(`driversWaterfall in src/data/site.ts: "${setting.label}" matches no item in items.json`);
    }
    for (const s of slugs) {
      if (shown.has(s)) throw new Error(`driversWaterfall in src/data/site.ts: ${s} is in two steps`);
      shown.add(s);
    }
    return { label: setting.label, value: sum(slugs.map(contribution)) };
  });
  // The headline is rounded, so "Other items" takes what is left: the steps then add up to it.
  steps.push({ label: "Other items", value: nowcast.food.mom_pct - sum(steps.map((s) => s.value)) });
  return { steps, shown };
}

export function buildDrivers(data: PipelineData): DriversData | null {
  const nowcast = latestNowcast(data);
  if (!nowcast) return null;
  const byItem = new Map(nowcast.items.map((i) => [i.slug, i]));
  const contribution = (slug: string) => byItem.get(slug)?.contribution_pp ?? 0;

  // ---- waterfall ----
  const { steps, shown } = waterfallSteps(data, nowcast);
  const total = nowcast.food.mom_pct;
  const levels = [0];
  for (const s of steps) levels.push(levels.at(-1)! + s.value);
  const ticks = axisTicks(Math.min(0, total, ...levels), Math.max(0, total, ...levels));
  const topValue = ticks[0];
  const bottomValue = ticks.at(-1)!;
  const y = (v: number) => round1(CHART.top + ((topValue - v) / (topValue - bottomValue)) * (CHART.bottom - CHART.top));
  const bar = (from: number, to: number) => {
    const top = y(Math.max(from, to));
    return {
      y: top,
      height: Math.max(round1(y(Math.min(from, to)) - top), 2),
      labelTop: round1(((top - CHART.labelGap) / CHART.height) * 100),
    };
  };

  // ---- table ----
  const fed = data.items.filter((it) => it.feeds.retail || it.feeds.mandi);
  const values = fed.map((it) => contribution(it.slug));
  const rise = Math.max(0, ...values);
  const fall = Math.max(0, ...values.map((v) => -v));
  const scale = Math.min(rise > 0 ? TRACK.rise / rise : Infinity, fall > 0 ? TRACK.fall / fall : Infinity);
  const change = (feed: boolean, value: number | null | undefined) => (feed && value != null ? `${signed(value)}%` : "—");

  const others = data.items.filter((it) => !shown.has(it.slug));
  const othersWithoutFeed = others.filter((it) => !it.feeds.retail && !it.feeds.mandi).length;

  return {
    monthLabel: `${monthName(nowcast.month)} ${nowcast.month.slice(0, 4)}, ${nowcast.run}`,
    month: monthName(nowcast.month),
    nowcast: pct(total),
    waterfall: {
      yLabels: ticks.map((v) => ({
        label: v === 0 ? "0" : `${v > 0 ? "+" : MINUS}${Number(Math.abs(v).toFixed(3))}`,
        top: `${((y(v) / CHART.height) * 100 - 3.2).toFixed(1)}%`,
        y: y(v),
        ...(v === 0 ? { zero: true } : {}),
      })),
      steps: steps.map((s, i) => ({
        label: s.label,
        value: signed(s.value, 2),
        tone: s.value < 0 ? ("down" as const) : ("up" as const),
        ...bar(levels[i], levels[i + 1]),
        connectorY: y(levels[i + 1]),
      })),
      total: { value: signed(total, 2), ...bar(0, total) },
    },
    otherItemsNote: `Other items: the remaining ${others.length} items, ${othersWithoutFeed} of them without a daily price feed (seasonal model)`,
    tableNote:
      "Changes are this month's average against last month's. A dash means the item has no such feed, or too few days of prices to compare.",
    items: fed
      .toSorted((a, b) => contribution(b.slug) - contribution(a.slug) || a.name.localeCompare(b.name, "en"))
      .map((it) => {
        const nc = byItem.get(it.slug);
        const c = contribution(it.slug);
        const text = signed(c, 2);
        const tone: RowTone = text.startsWith("+") ? "up" : text.startsWith(MINUS) ? "down" : "flat";
        return {
          name: it.name,
          ...(data.prices.has(it.slug) ? { slug: it.slug } : {}),
          weight: weightText(it.weight_in_food_pct),
          retail: change(it.feeds.retail, nc?.retail_mom_pct),
          mandi: change(it.feeds.mandi, nc?.mandi_mom_pct),
          contribution: text,
          tone,
          width: tone === "flat" ? 0 : round1(Math.abs(c) * scale),
        };
      }),
  };
}

/** Grid values from top to bottom: at most 4 equal steps of 1, 2 or 5 × 10^n, always including 0. */
function axisTicks(lo: number, hi: number): number[] {
  // A month where nothing moved still gets an axis 0.1 pp tall.
  if (hi - lo < 0.1) {
    if (hi >= -lo) hi = lo + 0.1;
    else lo = hi - 0.1;
  }
  for (let exp = -3; ; exp++) {
    for (const f of STEP_FACTORS) {
      const step = f * 10 ** exp;
      const bottom = Math.floor(lo / step + 1e-9);
      const top = Math.ceil(hi / step - 1e-9);
      if (top - bottom <= 4) {
        return Array.from({ length: top - bottom + 1 }, (_, i) => Number(((top - i) * step).toFixed(6)));
      }
    }
  }
}
