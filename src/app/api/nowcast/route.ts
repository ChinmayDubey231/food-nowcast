// "Latest nowcast as JSON" (linked from the footer). SAMPLE DATA until the pipeline writes the real file.
// The month, figures, release date and sources come from src/data/home.ts, so the JSON's
// figures always match the Home page.
// The sample-data date comes from src/data/site.ts, like the site's own sample notice.
// With FOODPULSE_DATA=pipeline, the figures come straight from the latest nowcast in pipeline-data/
// instead, with the same keys (nowcastJson in src/lib/pipeline/home.ts).
import { home } from "@/data/home";
import { site } from "@/data/site";
import { nowcastJson } from "@/lib/pipeline/home";
import { pipelineData } from "@/lib/pipeline/load";
import { dataMode } from "@/lib/pipeline/mode";

export const dynamic = "force-static";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

// This route is built ahead of time, so if any of these can't read home.ts, `next build` fails
// with the text it couldn't read, instead of the site publishing a wrong value.

/** "+0.62%" as 0.62. A minus sign can be "−" (as the site writes it) or "-". */
function percent(text: string): number {
  const match = /^([+−-]?)(\d+(?:\.\d+)?)%$/.exec(text.trim());
  if (!match) throw new Error(`/api/nowcast: expected a percentage like "+0.62%", got "${text}"`);
  return (match[1] === "+" || match[1] === "" ? 1 : -1) * Number(match[2]);
}

/** "+0.31% to +0.93%" as [0.31, 0.93]. */
function range(text: string): [number, number] {
  const parts = text.split(" to ");
  if (parts.length !== 2) throw new Error(`/api/nowcast: expected a range like "+0.31% to +0.93%", got "${text}"`);
  return [percent(parts[0]), percent(parts[1])];
}

/** "December 2026" as "2026-12". */
function isoMonth(label: string): string {
  const [name, year] = label.split(" ");
  const index = MONTHS.indexOf(name);
  if (index < 0 || !/^\d{4}$/.test(year ?? "")) {
    throw new Error(`/api/nowcast: expected a month like "December 2026", got "${label}"`);
  }
  return `${year}-${String(index + 1).padStart(2, "0")}`;
}

/** "2027-01-12", checked to be a real date written as YYYY-MM-DD. */
function isoDate(text: string): string {
  const parsed = new Date(`${text}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== text) {
    throw new Error(`/api/nowcast: expected a date like "2027-01-12", got "${text}"`);
  }
  return text;
}

export function GET() {
  if (dataMode() === "pipeline") return Response.json(nowcastJson(pipelineData()));
  return Response.json({
    sample: true,
    note: `Sample data until ${site.sampleDataUntil}. Not an official statistic.`,
    month: isoMonth(home.monthLabel),
    foodInflationMoM: percent(home.nowcast),
    likelyRange: range(home.likelyRange),
    foodInflationYoY: percent(home.yearOnYear),
    officialReleaseDate: isoDate(home.officialReleaseDate),
    sources: home.sources,
  });
}
