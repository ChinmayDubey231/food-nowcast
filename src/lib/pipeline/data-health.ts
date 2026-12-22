// The Data health page's figures from pipeline-data/, in the same shape as the sample in
// src/data/data-health.ts: health.json for the daily sources and their gaps, official.json for
// MoSPI's releases, and prices/ for the "Items priced each day" chart.
//
// "Now" is the newest time in the data (dataTime in load.ts), not the build's clock, so the same
// files always give the same page.

import type { DataHealthData } from "@/data/data-health";
import { addDays, clock, longTime, monthName, shortDay } from "./format";
import { dataTime, type PipelineData } from "./load";
import type { Day, DayStatus, GapStatus, HealthSource, OfficialFile, SourceStatus, Time } from "./types";

/** Days on each strip and on the chart. The last one is the day of the newest time in the data. */
export const SHOWN_DAYS = 30;

/** Short names for the summary line and the "Missing or late days" titles. Others use their name. */
const SHORT_NAMES: Record<string, string> = { "doca-retail": "DoCA", agmarknet: "Agmarknet" };

// The chart's geometry, as in the sample's 600 x 164 viewBox: bars stand on y = 160, 18.7 apart
// from x = 36 (the 30th at x = 578), and the line for all items is at y = 20, 140 above the base.
const FIRST_BAR_X = 36;
/** The gap between bars in tenths, so the rounding is exact. */
const BAR_STEP_TENTHS = 187;
const FULL_BAR = 140;
/** The red stub drawn for a day with no prices at all. */
const STUB_BAR = 2;

type Row = DataHealthData["sources"][number];
type Gap = DataHealthData["gaps"][number];
type DatedGap = { date: Day; gap: Gap };

const GAP_LABELS: Record<GapStatus, string> = {
  late: "Waiting",
  filled: "Filled",
  missing: "Missing",
  holiday: "Holiday",
};

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/** "A", "A and B", "A, B and C". */
function list(names: string[]): string {
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** Complete days out of the days that were due, such as "27 of 30 days". */
function coverage(days: DayStatus[], unit: string, nothingDue: string): string {
  const due = days.filter((d) => d !== "none").length;
  if (due === 0) return nothingDue;
  return `${days.filter((d) => d === "complete").length} of ${plural(due, unit)}`;
}

function dailyRow(source: HealthSource, shown: Day[]): Row {
  const byDate = new Map(source.days.map((d) => [d.date, d.status]));
  // Days before the pipeline started watching, and today before 10 PM, have nothing due.
  const days = shown.map((d) => byDate.get(d) ?? "none");
  const checked = `Checked ${clock(source.last_checked_at)}, ${shortDay(source.last_checked_at)}.`;
  return {
    name: source.name,
    detail: source.note ? `${checked} ${source.note}` : checked,
    status: source.status,
    days,
    coverage: coverage(days, "day", "Nothing due yet"),
  };
}

/** MoSPI's row, worked out from official.json, and its gap if the next release is overdue. */
function mospiRow(official: OfficialFile, shown: Day[], now: Time): { row: Row; gap: DatedGap | null } {
  const released = new Set<Day>();
  for (const m of official.months) {
    for (const r of [m.provisional, m.final]) {
      if (r && r.released_at <= now) released.add(r.released_at.slice(0, 10));
    }
  }
  const next = official.next_release;
  const late = next.at <= now;
  const dueDay = next.at.slice(0, 10);
  const days: DayStatus[] = shown.map((d) => (released.has(d) ? "complete" : late && d === dueDay ? "partial" : "none"));

  const newest = official.months.reduce<OfficialFile["months"][number] | null>(
    (a, m) => (a === null || m.month > a.month ? m : a),
    null,
  );
  const nextName = `${monthName(next.month)} CPI`;
  const due = `${shortDay(next.at)}, ${clock(next.at)}`;
  const detail = [
    newest && `${monthName(newest.month)} CPI released ${shortDay(newest.provisional.released_at)}.`,
    late ? `${nextName} was due ${due}. Not in yet.` : `${nextName} due ${due}.`,
  ]
    .filter(Boolean)
    .join(" ");

  return {
    row: { name: "MoSPI CPI", detail, status: late ? "late" : "up", days, coverage: coverage(days, "release", "No release due") },
    gap:
      late && shown.includes(dueDay)
        ? {
            date: dueDay,
            gap: {
              title: `${shortDay(dueDay)}, MoSPI`,
              status: GAP_LABELS.late,
              tone: "late",
              detail: `${nextName} not in yet. It was due at ${clock(next.at)}.`,
            },
          }
        : null,
  };
}

/** "All 3 sources up." or "2 of 3 sources up. Agmarknet is running late." */
function summary(sources: { name: string; status: SourceStatus }[]): string {
  const counted = sources.filter((s) => s.status !== "standby");
  const up = counted.filter((s) => s.status === "up").length;
  const parts = [up === counted.length ? `All ${plural(up, "source")} up.` : `${up} of ${plural(counted.length, "source")} up.`];
  for (const [status, phrase] of [
    ["down", "down"],
    ["late", "running late"],
  ] as const) {
    const names = counted.filter((s) => s.status === status).map((s) => s.name);
    if (names.length) parts.push(`${list(names)} ${names.length === 1 ? "is" : "are"} ${phrase}.`);
  }
  return parts.join(" ");
}

/** How many items with a price feed got a price each day, as bars. Days no prices file covers get no bar. */
function pricedBars(data: PipelineData, shown: Day[]): { total: number; days: DataHealthData["centres"]["days"] } {
  const fed = new Set(data.items.filter((it) => it.feeds.retail || it.feeds.mandi).map((it) => it.slug));
  const counts = new Map<Day, number>();
  for (const [slug, file] of data.prices) {
    if (!fed.has(slug)) continue;
    for (const d of file.days) {
      const priced = d.retail_avg_rs !== null || d.mandi_modal_median_rs_per_qtl !== null;
      counts.set(d.date, (counts.get(d.date) ?? 0) + (priced ? 1 : 0));
    }
  }
  const total = fed.size;
  const days = shown.flatMap((day, i) => {
    const n = counts.get(day);
    if (n === undefined) return [];
    const x = FIRST_BAR_X + Math.round((i * BAR_STEP_TENTHS) / 10);
    if (n === 0) return [{ x, height: STUB_BAR, missing: true }];
    return [{ x, height: Math.max(STUB_BAR, Math.round((n / total) * FULL_BAR)) }];
  });
  return { total, days };
}

export function buildDataHealth(data: PipelineData): DataHealthData {
  const { health, official } = data;
  const now = dataTime(data);
  const lastDay = health.sources.reduce((d, s) => {
    const last = s.days.at(-1)?.date;
    return last && last > d ? last : d;
  }, now.slice(0, 10));
  const shown = Array.from({ length: SHOWN_DAYS }, (_, i) => addDays(lastDay, i - (SHOWN_DAYS - 1)));
  const first = shown[0];

  const shortNames = new Map(health.sources.map((s) => [s.id, SHORT_NAMES[s.id] ?? s.name]));
  const mospi = mospiRow(official, shown, now);
  const sources = [...health.sources.map((s) => dailyRow(s, shown)), mospi.row];

  const gaps: DatedGap[] = health.gaps
    .filter((g) => g.date >= first && g.date <= lastDay)
    .map((g) => ({
      date: g.date,
      gap: {
        title: `${shortDay(g.date)}, ${shortNames.get(g.source)}`,
        status: g.status === "filled" && g.resolved_on ? `Filled ${shortDay(g.resolved_on)}` : GAP_LABELS[g.status],
        tone: g.status,
        detail: g.note ?? "",
      },
    }));
  if (mospi.gap) gaps.push(mospi.gap);
  // Newest first. The sort is stable, so a day's gaps keep health.json's order.
  gaps.sort((a, b) => (a.date === b.date ? 0 : a.date > b.date ? -1 : 1));

  const bars = pricedBars(data, shown);
  return {
    summary: summary([
      ...health.sources.map((s) => ({ name: shortNames.get(s.id)!, status: s.status })),
      { name: "MoSPI", status: mospi.row.status },
    ]),
    lastIngest: longTime(health.last_ingest_at),
    stripStart: shortDay(first),
    stripEnd: shortDay(lastDay),
    sources,
    centres: {
      title: "Items priced each day",
      note: `Out of the ${bars.total} items with a price feed. An item counts when DoCA or Agmarknet priced it that day.`,
      total: String(bars.total),
      start: shortDay(first),
      end: shortDay(lastDay),
      days: bars.days,
    },
    gaps: gaps.map((g) => g.gap),
  };
}
