// SAMPLE DATA for the Home page. Replace with the pipeline's output.
// Chart paths and points are in each chart's own coordinates (the viewBox is
// noted on each chart). Bar heights and widths are percentages of their track.
// /api/nowcast reads the month, figures, release date and sources from here too.

export type Tone = "up" | "down";

/** A point in a chart's own coordinates. */
export type Point = [x: number, y: number];

/** One past month on a nowcast-vs-official chart, in the chart's own coordinates. nowcastY is null for a month with no nowcast. */
export type ChartMonth = { x: number; officialY: number; nowcastY: number | null };

export type HomeData = {
  /** The month being nowcast, and the one before it. */
  month: string;
  monthLabel: string;
  lastMonth: string;
  year: string;
  /** Phone headline above the gauge. */
  headline: string;
  nowcast: string;
  likelyRange: string;
  yearOnYear: string;
  /** Where the prices come from, in the intro: "estimated from daily prices <pricesFrom> before MoSPI publishes". */
  pricesFrom: string;
  /** Time left until MoSPI publishes. */
  countdown: string;
  /** The release time, as YYYY-MM-DDTHH:MM:SS+05:30, when the countdown should keep counting in the browser. Without it the countdown stays as written. */
  countdownTo?: string;
  /** The day MoSPI publishes this month's official figure, as YYYY-MM-DD. Not shown on the page; used by /api/nowcast. */
  officialReleaseDate: string;
  /** Data sources the nowcast reads. Not shown on the page; used by /api/nowcast. */
  sources: string[];
  /** Decorative price trace along the bottom of the hero. 1280 x 200. */
  heroTrace: { area: string; line: string };
  /** Phone gauge from −1% to +2%. 300 x 160, centre (150, 150), radius 120. */
  gauge: {
    ticks: string[];
    falling: string;
    rising: string;
    likelyRange: string;
    needle: string;
    marker: Point;
  };
  /** Small "Nowcast vs official" card in the hero. 400 x 150, with the zero line at zeroY. */
  heroChart: { months: ChartMonth[]; live: Point; zeroY: number; predicted: string; official: string };
  /** Floating price cards beside the hero chart (desktop only). Sparklines are 100 x 20. */
  movers: { name: string; change: string; tone: Tone; spark: string }[];
  stats: {
    label: string;
    value: string;
    bars: { height: number; className: string }[];
    note: string;
    noteTone: "muted" | "good";
  }[];
  /** "Nowcast vs official CPI food" chart. 760 x 250. The shading under the official line stops 8 below the lowest grid line. */
  chart: {
    note: string;
    /** Grid lines, top to bottom. The zero line is drawn darker. */
    grid: { y: number; zero?: boolean }[];
    yLabels: { label: string; top: string }[];
    /** The last label is the live month and is shown in bold. */
    xLabels: string[];
    months: ChartMonth[];
    live: Point;
    /** The legend for the current month's dot. Without it, "Live nowcast". */
    liveLabel?: string;
  };
  /** "What moved" list. Width is the bar's share of the track, from the zero line. */
  contributions: { label: string; value: string; tone: Tone | "flat"; width: number }[];
};

/** Bars of one colour for a stat card. */
const bars = (className: string, heights: number[]) => heights.map((height) => ({ height, className }));

export const home: HomeData = {
  month: "December",
  monthLabel: "December 2026",
  lastMonth: "November",
  year: "2026",
  headline: "Food prices are rising this month",
  nowcast: "+0.62%",
  likelyRange: "+0.31% to +0.93%",
  yearOnYear: "3.4%",
  pricesFrom: "at 566 retail centres and 4,300+ mandis",
  countdown: "10d 07h 12m",
  officialReleaseDate: "2027-01-12",
  sources: ["DoCA retail prices", "Agmarknet mandi prices", "MoSPI CPI"],

  heroTrace: {
    area: "M0 200V93l18-12 18 34 18 5 18-22 18-7 18 15 18 3 18-3 18 16 18 15 18-30 18 8 18 15 18-6 18 6 18 13 18-53 19 19 18 12 18 19 18-28 18 16 18-22 18 7 18 15 18-8 18 5 18-14 18-35 18 35 18 17 18-1 18 17 18-36 18 9 18-7 18-3 18-17 18 21 18 6 18-29 18 16 18-10 18 13 18 8 18 13 18 9 18-18 18 18 18 4 18-21 18-17 18-46 19 5 18 6 18 9 18 11 18 10 18-16 18 23 18 13 18 14 18 1 18-14 18-42 18 28 18-15 18-12 18 23 18 4 18-6v101Z",
    line: "M0 93 L18 81 L36 115 L54 120 L72 98 L90 91 L108 106 L126 109 L144 106 L162 122 L180 137 L198 107 L216 115 L234 130 L252 124 L270 130 L288 143 L306 90 L325 109 L343 121 L361 140 L379 112 L397 128 L415 106 L433 113 L451 128 L469 120 L487 125 L505 111 L523 76 L541 111 L559 128 L577 127 L595 144 L613 108 L631 117 L649 110 L667 107 L685 90 L703 111 L721 117 L739 88 L757 104 L775 94 L793 107 L811 115 L829 128 L847 137 L865 119 L883 137 L901 141 L919 120 L937 103 L955 57 L974 62 L992 68 L1010 77 L1028 88 L1046 98 L1064 82 L1082 105 L1100 118 L1118 132 L1136 133 L1154 119 L1172 77 L1190 105 L1208 90 L1226 78 L1244 101 L1262 105 L1280 99",
  },

  gauge: {
    ticks: ["−1%", "0", "+1%", "+2%"],
    falling: "M30 150A120 120 0 0 1 90 46.1",
    rising: "M90 46.1A120 120 0 0 1 270 150",
    likelyRange: "M126.3 32.4a120 120 0 0 1 75.9 9.6",
    needle: "M150 150 L162 54.8",
    marker: [165, 30.9],
  },

  heroChart: {
    months: [
      { x: 12, officialY: 121, nowcastY: 116 },
      { x: 46, officialY: 116, nowcastY: 120 },
      { x: 80, officialY: 98, nowcastY: 95 },
      { x: 115, officialY: 83, nowcastY: 86 },
      { x: 149, officialY: 68, nowcastY: 61 },
      { x: 183, officialY: 24, nowcastY: 32 },
      { x: 217, officialY: 47, nowcastY: 54 },
      { x: 251, officialY: 87, nowcastY: 82 },
      { x: 285, officialY: 108, nowcastY: 105 },
      { x: 320, officialY: 92, nowcastY: 97 },
      { x: 354, officialY: 80, nowcastY: 86 },
    ],
    live: [388, 77],
    zeroY: 103,
    predicted: "+0.41%",
    official: "+0.55%",
  },

  movers: [
    {
      name: "Tomato",
      change: "+18.2%",
      tone: "up",
      spark: "M0 18 L9 17 L18 17.5 L27 15.5 L36 14.5 L45 11 L54 9.5 L64 6 L73 4 L82 1.5 L91 0.5 L100 0",
    },
    {
      name: "Tur dal",
      change: "−2.4%",
      tone: "down",
      spark: "M0 0 L9 2 L18 1 L27 6 L36 7.5 L45 8.5 L54 10.5 L64 12 L73 13 L82 14 L91 15.5 L100 16",
    },
  ],

  stats: [
    {
      label: "Year on year, December",
      value: "3.4%",
      bars: bars("bg-[#9dc4a3]", [40, 35, 46, 56, 69, 100, 92, 75, 60, 56, 62, 65]),
      note: "Up from 3.2% in November",
      noteTone: "muted",
    },
    {
      label: "Last month, November",
      value: "0.14 pp",
      bars: bars("bg-[#f0b7a9]", [48, 36, 32, 28, 64, 84, 68, 56, 28, 52, 56]),
      note: "Predicted +0.41%, official +0.55%",
      noteTone: "muted",
    },
    {
      label: "Average error, backtest 2026",
      value: "0.13 pp",
      // Naive baseline, then FoodPulse
      bars: [
        { height: 100, className: "bg-neutral-300" },
        { height: 28, className: "bg-brand-600" },
      ],
      note: "Naive baseline 0.46 pp. Direction right 11 of 11",
      noteTone: "good",
    },
    {
      label: "Price centres reporting today",
      value: "548",
      bars: bars("bg-[#a9bfe0]", [95, 98, 97, 99, 96, 97, 97]),
      note: "of 566 DoCA centres. All 3 sources up",
      noteTone: "muted",
    },
  ],

  chart: {
    note: "2026. Jan to Nov are backtest months; December is the first live nowcast.",
    grid: [{ y: 32 }, { y: 112 }, { y: 192, zero: true }, { y: 232 }],
    yLabels: [
      { label: "+2%", top: "9%" },
      { label: "+1%", top: "41%" },
      { label: "0", top: "73%" },
    ],
    xLabels: ["Jan", "Mar", "May", "Jul", "Sep", "Nov", "Dec"],
    months: [
      { x: 56, officialY: 226, nowcastY: 216 },
      { x: 119, officialY: 217, nowcastY: 224 },
      { x: 181, officialY: 182, nowcastY: 176 },
      { x: 244, officialY: 154, nowcastY: 159 },
      { x: 307, officialY: 123, nowcastY: 110 },
      { x: 370, officialY: 38, nowcastY: 55 },
      { x: 432, officialY: 84, nowcastY: 98 },
      { x: 495, officialY: 162, nowcastY: 150 },
      { x: 558, officialY: 202, nowcastY: 196 },
      { x: 621, officialY: 170, nowcastY: 180 },
      { x: 683, officialY: 148, nowcastY: 159 },
    ],
    live: [746, 142],
  },

  contributions: [
    { label: "Tomato", value: "+0.24", tone: "up", width: 70 },
    { label: "Onion", value: "+0.11", tone: "up", width: 32.1 },
    { label: "Milk", value: "+0.08", tone: "up", width: 23.3 },
    { label: "Cereals", value: "+0.05", tone: "up", width: 14.6 },
    { label: "Edible oils", value: "−0.03", tone: "down", width: 8.8 },
    { label: "Pulses", value: "−0.07", tone: "down", width: 20.4 },
    { label: "Other items", value: "+0.24", tone: "up", width: 70 },
  ],
};
