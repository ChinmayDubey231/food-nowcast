// SAMPLE DATA for the Track record page. With FOODPULSE_DATA=pipeline the page is built from
// pipeline-data/ instead, by src/lib/pipeline/track-record.ts, in the same shape.
// Chart points are in the chart's own coordinates (760 x 250).

export type TrackRecordData = {
  /** Headline cards: average miss, then skill against each baseline. Percent sets the bar width. */
  summary: { label: string; value: string; percent: number; note: string }[];
  /** Live months, newest first. Only these count towards the score. */
  live: {
    month: string;
    early: string;
    monthEnd: string;
    final: string;
    official: string;
    miss: string;
    proof: string;
    /** Where the proof links to, such as the commit on GitHub. */
    proofHref?: string;
  }[];
  backtest: {
    year: string;
    /** Labels of the year tabs above the chart, oldest first. The one equal to year is shown selected. */
    years: string[];
    /**
     * Chart: y-axis labels, top to bottom, each with a grid line at y (the zero line is drawn as the
     * axis), and each month's official value and nowcast as y-coordinates.
     */
    yLabels: { label: string; top: string; y: number; zero?: boolean }[];
    months: { label: string; x: number; officialY: number; nowcastY: number }[];
    /** Table, newest first. Misses are in percentage points. Direction is "Right" or "Wrong". */
    rows: {
      month: string;
      nowcast: string;
      official: string;
      miss: string;
      randomWalk: string;
      seasonal: string;
      rawPrices: string;
      direction: string;
    }[];
  };
  /** Model behind the live nowcasts. */
  model: string;
  /** True when the live table holds practice runs, which never count towards the score. */
  practice?: boolean;
};

export const trackRecord: TrackRecordData = {
  summary: [
    { label: "Average miss, month-end nowcast", value: "0.13 pp", percent: 27, note: "Direction right in 11 of 11 months" },
    { label: "Skill vs random walk", value: "73%", percent: 73, note: "Random walk misses by 0.47 pp" },
    { label: "Skill vs seasonal average", value: "65%", percent: 65, note: "Seasonal average misses by 0.36 pp" },
    { label: "Skill vs raw price index", value: "35%", percent: 35, note: "Raw prices miss by 0.19 pp" },
  ],

  live: [
    {
      month: "Dec 2026",
      early: "+0.48%",
      monthEnd: "+0.62%",
      final: "due 10 Jan",
      official: "due 12 Jan, 4 PM",
      miss: "waiting",
      proof: "commit a3f9c1e",
    },
  ],

  backtest: {
    year: "2026",
    years: ["2025", "2026", "Since 2013"],
    yLabels: [
      { label: "+2%", top: "8%", y: 29 },
      { label: "+1%", top: "38%", y: 105 },
      { label: "0", top: "68%", y: 181, zero: true },
      { label: "−0.5%", top: "83%", y: 218 },
    ],
    months: [
      { label: "Jan", x: 60, officialY: 212, nowcastY: 203 },
      { label: "Feb", x: 128, officialY: 204, nowcastY: 211 },
      { label: "Mar", x: 196, officialY: 171, nowcastY: 165 },
      { label: "Apr", x: 264, officialY: 144, nowcastY: 150 },
      { label: "May", x: 332, officialY: 115, nowcastY: 103 },
      { label: "Jun", x: 400, officialY: 35, nowcastY: 51 },
      { label: "Jul", x: 468, officialY: 78, nowcastY: 91 },
      { label: "Aug", x: 536, officialY: 152, nowcastY: 141 },
      { label: "Sep", x: 604, officialY: 190, nowcastY: 184 },
      { label: "Oct", x: 672, officialY: 159, nowcastY: 169 },
      { label: "Nov", x: 740, officialY: 139, nowcastY: 150 },
    ],
    rows: [
      { month: "Nov 2026", nowcast: "+0.41%", official: "+0.55%", miss: "0.14", randomWalk: "0.27", seasonal: "0.30", rawPrices: "0.20", direction: "Right" },
      { month: "Oct 2026", nowcast: "+0.15%", official: "+0.28%", miss: "0.13", randomWalk: "0.40", seasonal: "0.29", rawPrices: "0.19", direction: "Right" },
      { month: "Sep 2026", nowcast: "−0.05%", official: "−0.12%", miss: "0.07", randomWalk: "0.50", seasonal: "0.33", rawPrices: "0.11", direction: "Right" },
      { month: "Aug 2026", nowcast: "+0.52%", official: "+0.38%", miss: "0.14", randomWalk: "0.97", seasonal: "0.39", rawPrices: "0.21", direction: "Right" },
      { month: "Jul 2026", nowcast: "+1.18%", official: "+1.35%", miss: "0.17", randomWalk: "0.57", seasonal: "0.48", rawPrices: "0.25", direction: "Right" },
      { month: "Jun 2026", nowcast: "+1.71%", official: "+1.92%", miss: "0.21", randomWalk: "1.06", seasonal: "0.62", rawPrices: "0.33", direction: "Right" },
      { month: "May 2026", nowcast: "+1.02%", official: "+0.86%", miss: "0.16", randomWalk: "0.38", seasonal: "0.41", rawPrices: "0.24", direction: "Right" },
      { month: "Apr 2026", nowcast: "+0.41%", official: "+0.48%", miss: "0.07", randomWalk: "0.36", seasonal: "0.35", rawPrices: "0.12", direction: "Right" },
      { month: "Mar 2026", nowcast: "+0.20%", official: "+0.12%", miss: "0.08", randomWalk: "0.43", seasonal: "0.28", rawPrices: "0.14", direction: "Right" },
      { month: "Feb 2026", nowcast: "−0.40%", official: "−0.31%", miss: "0.09", randomWalk: "0.11", seasonal: "0.22", rawPrices: "0.15", direction: "Right" },
      { month: "Jan 2026", nowcast: "−0.30%", official: "−0.42%", miss: "0.12", randomWalk: "0.13", seasonal: "0.31", rawPrices: "0.18", direction: "Right" },
    ],
  },

  model: "ridge-v1",
};
