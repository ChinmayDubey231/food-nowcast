// SAMPLE DATA for the Data health page. With FOODPULSE_DATA=pipeline the page is built from
// pipeline-data/ instead, by src/lib/pipeline/data-health.ts, in the same shape.

export type SourceStatus = "up" | "late" | "down" | "standby";
export type DayStatus = "complete" | "partial" | "missing" | "none";

export type DataHealthData = {
  summary: string;
  lastIngest: string;
  /** First day on the 30-day strips. */
  stripStart: string;
  /** The label under the strips' last day. */
  stripEnd: string;
  sources: {
    name: string;
    detail: string;
    status: SourceStatus;
    /** One entry per day, oldest first. */
    days: DayStatus[];
    coverage: string;
  }[];
  /** The chart under the strips, 600 x 164. Bars stand on y = 160. A day with no record has no bar. */
  centres: {
    title: string;
    note: string;
    total: string;
    start: string;
    end: string;
    days: { x: number; height: number; missing?: boolean }[];
  };
  /** "Missing or late days", newest first. */
  gaps: { title: string; status: string; tone: "late" | "filled" | "missing" | "holiday"; detail: string }[];
};

const dayCodes: Record<string, DayStatus> = { c: "complete", p: "partial", m: "missing", "-": "none" };

/** One character per day, oldest first: c complete, p partial or late, m missing, - nothing due. */
const days = (codes: string) => [...codes].map((c) => dayCodes[c]);

export const dataHealth: DataHealthData = {
  summary: "3 of 4 sources up. Agmarknet is running late.",
  lastIngest: "13 Dec 2026, 10:04 PM IST",
  stripStart: "14 Nov",
  stripEnd: "Today",

  sources: [
    {
      name: "DoCA retail prices",
      detail: "Last scrape 10:02 PM today. 548 of 566 centres.",
      status: "up",
      days: days("ccccccc-cccccccccccccccccccccc"),
      coverage: "29 of 29 days",
    },
    {
      name: "Agmarknet mandi prices",
      detail: "Last scrape 10:03 PM yesterday. Today's report not published yet.",
      status: "late",
      days: days("ccccccccccccccccccccmcccccpccp"),
      coverage: "27 of 30 days",
    },
    {
      name: "MoSPI CPI",
      detail: "Checked 4:30 PM, 12 Dec. November CPI received.",
      status: "up",
      days: days("----------------------------c-"),
      coverage: "1 of 1 release",
    },
    {
      name: "eSankhyiki downloads",
      detail: "Fallback when MoSPI CPI lacks item-level data. Not needed this month.",
      status: "standby",
      days: days("------------------------------"),
      coverage: "Not used",
    },
  ],

  centres: {
    title: "DoCA centres reporting each day",
    note: "Out of 566. The ingest job fails if rows drop by more than half.",
    total: "566",
    start: "14 Nov",
    end: "13 Dec",
    days: [
      { x: 36, height: 133 }, { x: 55, height: 138 }, { x: 73, height: 134 }, { x: 92, height: 137 },
      { x: 111, height: 134 }, { x: 130, height: 133 }, { x: 148, height: 129 }, { x: 167, height: 2, missing: true },
      { x: 186, height: 130 }, { x: 204, height: 139 }, { x: 223, height: 133 }, { x: 242, height: 130 },
      { x: 260, height: 137 }, { x: 279, height: 134 }, { x: 298, height: 138 }, { x: 316, height: 130 },
      { x: 335, height: 135 }, { x: 354, height: 137 }, { x: 373, height: 133 }, { x: 391, height: 131 },
      { x: 410, height: 132 }, { x: 429, height: 131 }, { x: 447, height: 136 }, { x: 466, height: 138 },
      { x: 485, height: 137 }, { x: 504, height: 133 }, { x: 522, height: 138 }, { x: 541, height: 135 },
      { x: 560, height: 139 }, { x: 578, height: 137 },
    ],
  },

  gaps: [
    {
      title: "13 Dec, Agmarknet",
      status: "Waiting",
      tone: "late",
      detail: "Daily report not out by 10 PM. The job retries at 6 AM.",
    },
    {
      title: "10 Dec, Agmarknet",
      status: "Filled 11 Dec",
      tone: "filled",
      detail: "Report page timed out. Rows were added the next morning and kept their real ingest time.",
    },
    {
      title: "4 Dec, Agmarknet",
      status: "Missing",
      tone: "missing",
      detail: "No report published. The early nowcast used DoCA retail prices for that day.",
    },
    {
      title: "21 Nov, DoCA",
      status: "Holiday",
      tone: "holiday",
      detail: "No report on a public holiday. Not counted as missing.",
    },
  ],
};
