// The Track record page's figures from pipeline-data/, in the same shape as the sample in
// src/data/track-record.ts.
//
// - Live months are the months with a run in ledger.json. With practice nowcasts (preview), which
//   never go in the ledger, every month that has one counts as live, so the table can be tried out.
//   The page then drops the "Counts towards the score" pill and shows "practice run" as plain text.
// - A month is scored on its month-end run against MoSPI's first, provisional figure, as the Method
//   page says. Direction is right when both are above zero, both below, or both zero.
// - The summary cards score the live months once any of them has its official figure, and the
//   backtest until then. The note under the first card says which.
// - "Now", for "due" dates, is the newest time in the data (dataTime in load.ts).

import { site } from "@/data/site";
import type { TrackRecordData } from "@/data/track-record";
import { NOWCAST_PATH_RE } from "./checks";
import { axisPct, clock, monthYear, nextMonth, pct, pp, shortDay, shortMonth } from "./format";
import { dataTime, type PipelineData } from "./load";
import { BASELINES, type Baseline, type Baselines, type Month, type Nowcast, type Run, type Time } from "./types";

/** The run each month is scored on. */
const SCORED_RUN: Run = "month-end";

// The chart's geometry, as in the sample's 760 x 250 viewBox: months spread from x = 60 to 740,
// values between the top grid line at y = 29 and the bottom one at y = 218.
const CHART = { left: 60, right: 740, top: 29, bottom: 218, height: 250 };
/** Steps between axis labels, smallest first. The first that needs at most 4 steps is used. */
const AXIS_STEPS = [0.25, 0.5, 1, 2, 5, 10, 20, 50];

const BASELINE_TEXT: Record<Baseline, { label: string; misses: string }> = {
  random_walk: { label: "Skill vs random walk", misses: "Random walk misses by" },
  seasonal: { label: "Skill vs seasonal average", misses: "Seasonal average misses by" },
  raw_prices: { label: "Skill vs raw price index", misses: "Raw prices miss by" },
};

/** A month with its nowcast, official figure and baseline predictions, all in percent. */
type Scored = { nowcast: number; official: number; baselines: Baselines };

type Summary = TrackRecordData["summary"];
type LiveRow = TrackRecordData["live"][number];
type Backtest = TrackRecordData["backtest"];

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

function mean(values: number[]): number {
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function rightDirection(nowcast: number, official: number): boolean {
  return Math.sign(nowcast) === Math.sign(official);
}

/** A percentage for a card's bar, kept between 0 and 100. */
function barPercent(fraction: number): number {
  return Math.min(100, Math.max(0, Math.round(fraction * 100)));
}

/** The four cards: the average miss, then the skill against each baseline. */
function summary(scored: Scored[], basis: "Backtest" | "Live", run: Run): Summary {
  const label = `Average miss, ${run} nowcast`;
  if (scored.length === 0) {
    return [
      { label, value: "—", percent: 0, note: "No month scored yet" },
      ...BASELINES.map((b) => ({ label: BASELINE_TEXT[b].label, value: "—", percent: 0, note: "No month scored yet" })),
    ];
  }
  const miss = mean(scored.map((s) => Math.abs(s.nowcast - s.official)));
  const baselineMiss = (b: Baseline) => mean(scored.map((s) => Math.abs(s.baselines[b] - s.official)));
  const right = scored.filter((s) => rightDirection(s.nowcast, s.official)).length;
  const walkMiss = baselineMiss("random_walk");
  return [
    {
      label,
      value: `${pp(miss)} pp`,
      // As in the sample: FoodPulse's miss as a share of the random walk's.
      percent: walkMiss > 0 ? barPercent(miss / walkMiss) : 0,
      note: `${basis}: direction right in ${right} of ${plural(scored.length, "month")}`,
    },
    ...BASELINES.map((b) => {
      const bm = baselineMiss(b);
      const note = `${BASELINE_TEXT[b].misses} ${pp(bm)} pp`;
      // A baseline that never missed leaves no skill to work out.
      if (bm === 0) return { label: BASELINE_TEXT[b].label, value: "—", percent: 0, note };
      const skill = 1 - miss / bm;
      return {
        label: BASELINE_TEXT[b].label,
        value: `${Math.round(skill * 100)}%`.replace("-", "\u2212"),
        percent: barPercent(skill),
        note,
      };
    }),
  ];
}

/** When a run of a month is due: 9 AM IST on the 16th, then the 1st and 10th of the next month. */
function dueAt(month: Month, run: Run): Time {
  const day = run === "early" ? `${month}-16` : `${nextMonth(month)}-${run === "month-end" ? "01" : "10"}`;
  return `${day}T09:00:00+05:30`;
}

/** The live table, newest month first, and the months in it that can be scored. */
function live(data: PipelineData, now: Time): { rows: LiveRow[]; scored: Scored[] } {
  const runs = new Map<Month, Map<Run, Nowcast>>();
  for (const n of data.nowcasts) {
    if (!runs.has(n.month)) runs.set(n.month, new Map());
    runs.get(n.month)!.set(n.run, n);
  }
  const ledger = new Map(data.ledger.runs.map((r) => [r.file, r]));
  const monthOf = (file: string) => NOWCAST_PATH_RE.exec(file)?.[1];
  const months = data.practice
    ? [...runs.keys()]
    : [...new Set(data.ledger.runs.map((r) => monthOf(r.file)).filter((m): m is Month => m !== undefined))];
  months.sort().reverse();

  const official = new Map(data.official.months.map((m) => [m.month, m.provisional.food_mom_pct]));
  const next = data.official.next_release;
  const scored: Scored[] = [];

  const rows = months.map((month) => {
    const monthRuns = runs.get(month) ?? new Map<Run, Nowcast>();
    const cell = (run: Run) => {
      const n = monthRuns.get(run);
      if (n) return pct(n.food.mom_pct);
      const due = dueAt(month, run);
      // GitHub can start a run hours late, so it counts as missed only from the next day.
      return now.slice(0, 10) <= due.slice(0, 10) ? `due ${shortDay(due)}` : "not run";
    };
    const off = official.get(month);
    const headline = monthRuns.get(SCORED_RUN);
    if (off !== undefined && headline) {
      scored.push({ nowcast: headline.food.mom_pct, official: off, baselines: headline.baselines_mom_pct });
    }

    // The proof is the scored run's commit, or the month's newest commit before that run exists.
    const commits = data.ledger.runs.filter((r) => monthOf(r.file) === month);
    const proofRun = ledger.get(`nowcasts/${month}-${SCORED_RUN}.json`) ?? commits.at(-1);
    const row: LiveRow = {
      month: monthYear(month),
      early: cell("early"),
      monthEnd: cell("month-end"),
      final: cell("final"),
      official:
        off !== undefined
          ? pct(off)
          : next.month === month
            ? `due ${shortDay(next.at)}, ${clock(next.at)}`
            : "not out yet",
      miss: off === undefined ? "waiting" : headline ? `${pp(headline.food.mom_pct - off)} pp` : `no ${SCORED_RUN} run`,
      proof: data.practice ? "practice run" : proofRun ? `commit ${proofRun.commit.slice(0, 7)}` : "",
    };
    if (!data.practice && proofRun) row.proofHref = `${site.githubUrl}/commit/${proofRun.commit}`;
    return row;
  });
  return { rows, scored };
}

/** The value axis for the chart: label values from top to bottom, and the value at each end. Home's chart uses it too. */
export function axis(values: number[]): { ticks: number[]; top: number; bottom: number } {
  const hi = Math.max(0, ...values);
  const lo = Math.min(0, ...values);
  const tiny = 1e-9;
  for (const step of AXIS_STEPS) {
    const kTop = Math.max(1, Math.ceil(hi / step - tiny));
    // The bottom may stop half a step down, as the sample's −0.5% does, unless that half step
    // would be an awkward number such as 0.125.
    const half = step >= 0.5 ? step / 2 : step;
    const bottom = Math.floor(lo / half + tiny) * half;
    const top = kTop * step;
    if ((top - bottom) / step > 4 + tiny && step !== AXIS_STEPS.at(-1)) continue;
    const ticks: number[] = [];
    // Multiples of the step, down to the lowest one at or above the bottom; then the bottom itself
    // if it is half a step.
    for (let k = kTop; k * step >= bottom - tiny; k--) ticks.push(Number((k * step).toFixed(4)) || 0);
    if (ticks.at(-1)! > bottom + tiny) ticks.push(bottom);
    return { ticks, top, bottom };
  }
  throw new Error("unreachable");
}

function backtest(data: PipelineData): { backtest: Backtest; scored: Scored[] } {
  const official = new Map(data.official.months.map((m) => [m.month, m.provisional.food_mom_pct]));
  const months = [...data.backtest.months].sort((a, b) => (a.month < b.month ? 1 : -1));
  const scored: Scored[] = [];
  const rows = months.map((m) => {
    const off = official.get(m.month);
    const missOf = (v: number) => (off === undefined ? "—" : pp(v - off));
    if (off !== undefined) scored.push({ nowcast: m.nowcast_mom_pct, official: off, baselines: m.baselines_mom_pct });
    return {
      month: monthYear(m.month),
      nowcast: pct(m.nowcast_mom_pct),
      official: off === undefined ? "not out" : pct(off),
      miss: missOf(m.nowcast_mom_pct),
      randomWalk: missOf(m.baselines_mom_pct.random_walk),
      seasonal: missOf(m.baselines_mom_pct.seasonal),
      rawPrices: missOf(m.baselines_mom_pct.raw_prices),
      direction: off === undefined ? "—" : rightDirection(m.nowcast_mom_pct, off) ? "Right" : "Wrong",
    };
  });

  // The chart shows the newest year, oldest month first. The year tabs list every year the chart
  // could show: the years with a scored backtest month.
  const year = months.find((m) => official.has(m.month))?.month.slice(0, 4) ?? "";
  const years = [...new Set(months.filter((m) => official.has(m.month)).map((m) => m.month.slice(0, 4)))].sort();
  const shown = months
    .filter((m) => m.month.startsWith(`${year}-`) && official.has(m.month))
    .map((m) => ({ month: m.month, nowcast: m.nowcast_mom_pct, official: official.get(m.month)! }))
    .reverse();
  const { ticks, top, bottom } = axis(shown.flatMap((m) => [m.nowcast, m.official]));
  const y = (v: number) => Math.round((CHART.top + ((top - v) / (top - bottom)) * (CHART.bottom - CHART.top)) * 10) / 10;
  const step = shown.length > 1 ? (CHART.right - CHART.left) / (shown.length - 1) : 0;

  return {
    backtest: {
      year,
      years,
      yLabels: ticks.map((v) => ({
        label: axisPct(v),
        // Lines the label's text up with its grid line, as the sample's hand-set values do.
        top: `${((y(v) / CHART.height) * 100 - 3.6).toFixed(1)}%`,
        y: y(v),
        ...(v === 0 ? { zero: true } : {}),
      })),
      months: shown.map((m, i) => ({
        label: shortMonth(m.month),
        x: Math.round(shown.length > 1 ? CHART.left + i * step : (CHART.left + CHART.right) / 2),
        officialY: y(m.official),
        nowcastY: y(m.nowcast),
      })),
      rows,
    },
    scored,
  };
}

export function buildTrackRecord(data: PipelineData): TrackRecordData {
  const liveTable = live(data, dataTime(data));
  const back = backtest(data);
  const useLive = liveTable.scored.length > 0;
  return {
    summary: useLive
      ? summary(liveTable.scored, "Live", SCORED_RUN)
      : summary(back.scored, "Backtest", data.backtest.run),
    live: liveTable.rows,
    backtest: back.backtest,
    model: data.nowcasts.at(-1)?.model ?? data.backtest.model,
    practice: data.practice,
  };
}
