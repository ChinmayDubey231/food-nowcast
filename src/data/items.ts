// SAMPLE DATA for the item pages. Replace with the pipeline's output.
// Chart paths are in the chart's own coordinates (760 x 220 and 560 x 200).

export type ItemData = {
  slug: string;
  name: string;
  weightInFood: string;
  stats: { label: string; value: string; change: string; tone: "up" | "down" | "good" | "muted" }[];
  daily: { retail: string; mandi: string; yLabels: { label: string; top: string }[] };
  monthly: { official: number[]; nowcast: number; maxAbs: number };
  backtest: { label: string; value: string; percent: number; barClass: string }[];
  backtestNote: string;
};

export const items: Record<string, ItemData> = {
  tomato: {
    slug: "tomato",
    name: "Tomato",
    weightInFood: "1.4%",
    stats: [
      { label: "Retail price, December average", value: "₹46/kg", change: "+18.2% on November", tone: "up" },
      { label: "Mandi modal price", value: "₹2,860/qtl", change: "+24.5% on November", tone: "up" },
      { label: "Mandi arrivals", value: "−12%", change: "below the 3-year December average", tone: "muted" },
      { label: "Item index nowcast", value: "+14.8%", change: "+0.24 pp to food inflation", tone: "good" },
    ],
    daily: {
      retail:
        "M40 100.4 L52 103.6 L64 101 L76 102.7 L88 102.6 L100 100.6 L112 101.9 L124 102.2 L137 101.7 L149 100.8 L161 100.9 L173 102.7 L185 101.8 L197 101.4 L209 102.5 L221 103.8 L233 102.4 L245 103.7 L257 101.5 L269 102.5 L281 100.8 L293 101.3 L305 100.5 L318 100.1 L330 100.4 L342 100.1 L354 98.1 L366 97.5 L378 94.4 L390 96.2 L402 92.9 L414 94.6 L426 92.9 L438 89.2 L450 91.2 L462 87 L474 89.1 L487 86.9 L499 85.2 L511 83.3 L523 84.5 L535 82 L547 82.4 L559 78.6 L571 80.2 L583 77.1 L595 75.8 L607 74.5 L619 74 L631 74.8 L643 71.5 L655 71.9 L668 70.4 L680 71 L692 71.6 L704 68.3 L716 68.6 L728 70.6 L740 68.1 L752 68.9",
      mandi:
        "M40 165 L52 167.3 L64 167.7 L76 168 L88 164.1 L100 165.2 L112 163.1 L124 167.3 L137 166.4 L149 167.6 L161 168.4 L173 169 L185 166.4 L197 165.4 L209 164.5 L221 163.6 L233 167.6 L245 161.5 L257 161.1 L269 159.7 L281 159.3 L293 159.4 L305 160.4 L318 156.5 L330 156.3 L342 154.7 L354 157.2 L366 156.2 L378 153.4 L390 153 L402 150.4 L414 147.8 L426 148.2 L438 149.6 L450 148.7 L462 147 L474 145.3 L487 147.6 L499 140.9 L511 141.8 L523 142.2 L535 140.5 L547 137 L559 136.9 L571 137.4 L583 135.7 L595 137.6 L607 138.3 L619 137.4 L631 135.2 L643 138.9 L655 137.7 L668 139.4 L680 136.6 L692 140.9 L704 135 L716 135.8 L728 138.5 L740 139.2 L752 140.8",
      yLabels: [
        { label: "₹50", top: "20.5%" },
        { label: "₹40", top: "38.6%" },
        { label: "₹30", top: "56.8%" },
        { label: "₹20", top: "75%" },
      ],
    },
    // Month-on-month item index change, Jan to Nov 2026 (official), then the December nowcast. Percent.
    monthly: { official: [-17, -11.5, -6, 3.5, 14, 40, 26.5, -9.5, -21, -7.5, 8.5], nowcast: 14.8, maxAbs: 40 },
    backtest: [
      { label: "FoodPulse", value: "2.9 pp", percent: 47, barClass: "bg-brand-600" },
      { label: "Raw price change", value: "4.1 pp", percent: 66, barClass: "bg-axis" },
      { label: "Random walk", value: "6.2 pp", percent: 100, barClass: "bg-axis-2" },
    ],
    backtestNote:
      "Average miss on the item's monthly index change, 2013 to 2026. Tomato is the most volatile item in the basket, so its misses are larger than the food index's.",
  },
};
