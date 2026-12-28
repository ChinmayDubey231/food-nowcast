// SAMPLE DATA for the Drivers page. With FOODPULSE_DATA=pipeline, the page is built from
// pipeline-data/ instead (src/lib/pipeline/drivers.ts), in this same shape.
// Waterfall coordinates are in the chart's own coordinates (760 x 262). Bar widths
// in the table are percentages of the track, measured from its zero line.

export type Tone = "up" | "down";
/** A table row's contribution can also round to 0.00. */
export type RowTone = Tone | "flat";

export type DriversData = {
  /** Shown in the Month select. */
  monthLabel: string;
  month: string;
  nowcast: string;
  waterfall: {
    /** Top to bottom, each with its grid line at y. zero marks the zero line. */
    yLabels: { label: string; top: string; y: number; zero?: boolean }[];
    /**
     * One bar per item group, left to right. y and height place the bar; connectorY is the
     * level of the line to the next bar; labelTop places the value label (percent of chart height).
     */
    steps: {
      label: string;
      value: string;
      tone: Tone;
      y: number;
      height: number;
      connectorY: number;
      labelTop: number;
    }[];
    /** The nowcast bar at the end. */
    total: { value: string; y: number; height: number; labelTop: number };
  };
  /** What "Other items" covers. */
  otherItemsNote: string;
  /** The line under the table's title. */
  tableNote: string;
  /** Items with a daily price feed. slug links the name to its item page. The Arrivals column shows when rows have arrivals. */
  items: {
    name: string;
    slug?: string;
    weight: string;
    retail: string;
    mandi: string;
    arrivals?: string;
    contribution: string;
    tone: RowTone;
    width: number;
  }[];
};

export const drivers: DriversData = {
  monthLabel: "December 2026, month-end",
  month: "December",
  nowcast: "+0.62%",

  waterfall: {
    yLabels: [
      { label: "+0.6", top: "13.9%", y: 45 },
      { label: "+0.4", top: "36.5%", y: 104 },
      { label: "+0.2", top: "59%", y: 163 },
      { label: "0", top: "81.5%", y: 222, zero: true },
    ],
    steps: [
      { label: "Tomato", value: "+0.24", tone: "up", y: 152, height: 71, connectorY: 152, labelTop: 49.5 },
      { label: "Onion", value: "+0.11", tone: "up", y: 119, height: 32, connectorY: 119, labelTop: 37.1 },
      { label: "Milk", value: "+0.08", tone: "up", y: 96, height: 24, connectorY: 96, labelTop: 28.1 },
      { label: "Cereals", value: "+0.05", tone: "up", y: 81, height: 15, connectorY: 81, labelTop: 22.5 },
      { label: "Edible oils", value: "−0.03", tone: "down", y: 81, height: 9, connectorY: 90, labelTop: 22.5 },
      { label: "Pulses", value: "−0.07", tone: "down", y: 90, height: 21, connectorY: 110, labelTop: 25.9 },
      { label: "Other items", value: "+0.24", tone: "up", y: 40, height: 71, connectorY: 40, labelTop: 6.7 },
    ],
    total: { value: "+0.62", y: 40, height: 183, labelTop: 6.7 },
  },

  otherItemsNote: "Other items: potato, sugar and items without a daily price feed (seasonal model)",

  tableNote:
    "Changes are this month's average against last month's. Arrivals compare mandi supply with the same month's 3-year average.",

  items: [
    { name: "Tomato", slug: "tomato", weight: "1.4%", retail: "+18.2%", mandi: "+24.5%", arrivals: "−12%", contribution: "+0.24", tone: "up", width: 70 },
    { name: "Onion", weight: "1.6%", retail: "+9.4%", mandi: "+12.8%", arrivals: "−18%", contribution: "+0.11", tone: "up", width: 32.1 },
    { name: "Milk", weight: "14.2%", retail: "+1.2%", mandi: "—", arrivals: "—", contribution: "+0.08", tone: "up", width: 23.3 },
    { name: "Wheat atta", weight: "6.3%", retail: "+0.2%", mandi: "+0.1%", arrivals: "+3%", contribution: "+0.03", tone: "up", width: 8.8 },
    { name: "Potato", weight: "2.1%", retail: "+3.1%", mandi: "+4.0%", arrivals: "−4%", contribution: "+0.03", tone: "up", width: 8.8 },
    { name: "Rice", weight: "9.8%", retail: "+0.6%", mandi: "+0.4%", arrivals: "+6%", contribution: "+0.02", tone: "up", width: 5.8 },
    { name: "Sugar", weight: "2.0%", retail: "+0.9%", mandi: "—", arrivals: "—", contribution: "+0.01", tone: "up", width: 2.9 },
    { name: "Masoor dal", weight: "0.7%", retail: "−0.5%", mandi: "−0.8%", arrivals: "+2%", contribution: "−0.01", tone: "down", width: 2.9 },
    { name: "Soya oil", weight: "1.1%", retail: "−1.3%", mandi: "−1.9%", arrivals: "—", contribution: "−0.01", tone: "down", width: 2.9 },
    { name: "Mustard oil", weight: "1.5%", retail: "−0.9%", mandi: "−1.4%", arrivals: "—", contribution: "−0.02", tone: "down", width: 5.8 },
    { name: "Moong dal", weight: "0.8%", retail: "−1.6%", mandi: "−2.2%", arrivals: "+9%", contribution: "−0.02", tone: "down", width: 5.8 },
    { name: "Tur dal", weight: "1.9%", retail: "−2.4%", mandi: "−3.1%", arrivals: "+11%", contribution: "−0.04", tone: "down", width: 11.7 },
  ],
};
