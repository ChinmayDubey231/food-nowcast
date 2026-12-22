// Dates and times the way the site writes them. Every time in pipeline-data/ is IST, written with
// +05:30 (checks.ts makes sure of it), so the date and the clock are read straight from the text.

import type { Day, Month, Time } from "./types";

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_NAMES = [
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
const DAY_MS = 86_400_000;
const MINUS = "\u2212";

/** A day, or a time on that day, as "21 Dec". */
export function shortDay(dayOrTime: Day | Time): string {
  const [, m, d] = dayOrTime.slice(0, 10).split("-").map(Number);
  return `${d} ${SHORT_MONTHS[m - 1]}`;
}

/** "2026-11" as "November". */
export function monthName(month: Month): string {
  return MONTH_NAMES[Number(month.slice(5, 7)) - 1];
}

/** "2026-11" as "Nov". */
export function shortMonth(month: Month): string {
  return SHORT_MONTHS[Number(month.slice(5, 7)) - 1];
}

/** "2026-11" as "Nov 2026". */
export function monthYear(month: Month): string {
  return `${shortMonth(month)} ${month.slice(0, 4)}`;
}

/** The month after month. */
export function nextMonth(month: Month): Month {
  const [y, m] = month.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

/** The clock time of an IST time, as "12:33 AM", or "4 PM" on the hour. */
export function clock(time: Time): string {
  const h = Number(time.slice(11, 13));
  const m = time.slice(14, 16);
  return `${h % 12 || 12}${m === "00" ? "" : `:${m}`} ${h < 12 ? "AM" : "PM"}`;
}

/** A change in percent, as "+0.41%", "−0.05%" or "0.00%". */
export function pct(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  const sign = rounded > 0 ? "+" : rounded < 0 ? MINUS : "";
  return `${sign}${Math.abs(rounded).toFixed(2)}%`;
}

/** A gap between two figures in percentage points, as "0.14". */
export function pp(value: number): string {
  return (Math.round(Math.abs(value) * 100) / 100).toFixed(2);
}

/** An axis label: "0", "+1%", "−0.5%". */
export function axisPct(value: number): string {
  if (value === 0) return "0";
  return `${value > 0 ? "+" : MINUS}${Number(Math.abs(value).toFixed(2))}%`;
}

/** An IST time as "22 Dec 2026, 12:33 AM IST". */
export function longTime(time: Time): string {
  return `${shortDay(time)} ${time.slice(0, 4)}, ${clock(time)} IST`;
}

/** The day n days after day, or before it when n is negative. */
export function addDays(day: Day, n: number): Day {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) + n * DAY_MS).toISOString().slice(0, 10);
}
