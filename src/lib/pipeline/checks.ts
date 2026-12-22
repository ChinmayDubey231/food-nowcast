// Checks for the files in pipeline-data/: the same checks, with the same messages, as the
// pipeline's own pipeline/foodpulse/checks.py, so a file fails here exactly when it fails there.
// Change both together.
//
// checkFile() checks one file. checkFolder() checks a whole folder's files and how they fit
// together. Both return a list of error messages; an empty list means the files pass.

import {
  BASELINES,
  DAY_STATUSES,
  GAP_STATUSES,
  METHODS,
  RETAIL_UNITS,
  RUNS,
  SOURCE_STATUSES,
} from "./types";

export const SCHEMA_VERSION = 1;
/** official.json starts where the 2024 base starts. */
export const FIRST_SHOWN_MONTH = "2025-01";
export const HEALTH_DAYS_KEPT = 90;
/** Rounding allowed when weights or contributions are added up. */
export const SUM_TOLERANCE = 0.01;

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+05:30$/;
const COMMIT_RE = /^[0-9a-f]{40}$/;
export const NOWCAST_PATH_RE = /^nowcasts\/(\d{4}-\d{2})-(early|month-end|final)\.json$/;
export const PRICES_PATH_RE = /^prices\/([a-z0-9-]+)\.json$/;
const SINGLE_FILES = ["items.json", "ledger.json", "official.json", "backtest.json", "health.json"];

export type FileKind = "items" | "ledger" | "official" | "backtest" | "health" | "nowcast" | "prices";

/** The file's kind from its path inside pipeline-data/, or null if no such file belongs there. */
export function kindOf(relpath: string): FileKind | null {
  if (SINGLE_FILES.includes(relpath)) return relpath.slice(0, -".json".length) as FileKind;
  if (NOWCAST_PATH_RE.test(relpath)) return "nowcast";
  if (PRICES_PATH_RE.test(relpath)) return "prices";
  return null;
}

// ---- how values are shown in messages: as Python shows them, so both checks read the same ----

function pyString(s: string): string {
  const quote = s.includes("'") && !s.includes('"') ? '"' : "'";
  let out = "";
  for (const ch of s) {
    if (ch === "\\") out += "\\\\";
    else if (ch === quote) out += "\\" + ch;
    else if (ch === "\n") out += "\\n";
    else if (ch === "\r") out += "\\r";
    else if (ch === "\t") out += "\\t";
    else if (ch < " " || ch === "\x7f") out += "\\x" + ch.charCodeAt(0).toString(16).padStart(2, "0");
    else out += ch;
  }
  return quote + out + quote;
}

/** Python's str() of a number. */
function pyNumber(x: number): string {
  return String(x);
}

/** Python's repr() of a JSON value. */
function repr(v: unknown): string {
  if (v === null || v === undefined) return "None";
  if (typeof v === "boolean") return v ? "True" : "False";
  if (typeof v === "number") return pyNumber(v);
  if (typeof v === "string") return pyString(v);
  if (Array.isArray(v)) return `[${v.map(repr).join(", ")}]`;
  if (typeof v === "object") {
    return `{${Object.entries(v).map(([k, x]) => `${pyString(k)}: ${repr(x)}`).join(", ")}}`;
  }
  return String(v);
}

function kindText(v: unknown): string {
  if (v === null) return "null";
  if (typeof v === "boolean") return "true/false";
  if (typeof v === "number") return "a number";
  if (typeof v === "string") return [...v].length <= 40 ? `text ${repr(v)}` : "text";
  if (Array.isArray(v)) return "a list";
  if (typeof v === "object") return "an object";
  return typeof v;
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Whether o has key as its own field, as Python's `key in dict`. */
function has(o: Record<string, unknown>, key: string): boolean {
  return Object.hasOwn(o, key);
}

function isNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** Days since 1970-01-01 for a checked YYYY-MM-DD date. */
function dayNumber(day: string): number {
  return Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)) / 86_400_000;
}

function realDate(y: number, m: number, d: number): boolean {
  // Date.UTC reads years 0-99 as 1900-1999, which have the same leap years apart from 0, ruled out here.
  return y >= 1 && m >= 1 && m <= 12 && d >= 1 && d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
}

type Options = { nullable?: boolean; minimum?: number };

/** Collects errors, each prefixed with where in the file it is. */
class Check {
  readonly relpath: string;
  readonly errors: string[] = [];

  constructor(relpath: string) {
    this.relpath = relpath;
  }

  err(where: string, msg: string): void {
    this.errors.push(where ? `${this.relpath}: ${where}: ${msg}` : `${this.relpath}: ${msg}`);
  }

  // -- shapes --

  /** v is an object with exactly these keys. */
  obj(where: string, v: unknown, keys: readonly string[]): v is Record<string, unknown> {
    if (!isObject(v)) {
      this.err(where, `expected an object, got ${kindText(v)}`);
      return false;
    }
    for (const k of keys) if (!has(v, k)) this.err(where, `missing field '${k}'`);
    for (const k of Object.keys(v)) if (!keys.includes(k)) this.err(where, `unexpected field '${k}'`);
    return true;
  }

  array(where: string, v: unknown): unknown[] {
    if (!Array.isArray(v)) {
      this.err(where, `expected a list, got ${kindText(v)}`);
      return [];
    }
    return v;
  }

  /** Run check on d[key] if the key is there (obj() already reported it if not). */
  field<T>(where: string, d: unknown, key: string, check: (where: string, v: unknown) => T): T | null {
    if (isObject(d) && has(d, key)) return check(where ? `${where}.${key}` : key, d[key]);
    return null;
  }

  // -- values --

  number = (where: string, v: unknown, { nullable = false, minimum }: Options = {}): number | null => {
    if (v === null && nullable) return null;
    if (typeof v !== "number") {
      this.err(where, `expected a number${nullable ? " or null" : ""}, got ${kindText(v)}`);
      return null;
    }
    if (!Number.isFinite(v)) {
      this.err(where, "expected a finite number");
      return null;
    }
    if (minimum !== undefined && v < minimum) this.err(where, `expected at least ${minimum}, got ${pyNumber(v)}`);
    return v;
  };

  integer = (where: string, v: unknown, { nullable = false, minimum }: Options = {}): number | null => {
    if (v === null && nullable) return null;
    if (typeof v !== "number" || !Number.isInteger(v)) {
      this.err(where, `expected a whole number${nullable ? " or null" : ""}, got ${kindText(v)}`);
      return null;
    }
    if (minimum !== undefined && v < minimum) this.err(where, `expected at least ${minimum}, got ${pyNumber(v)}`);
    return v;
  };

  boolean = (where: string, v: unknown): boolean | null => {
    if (typeof v !== "boolean") {
      this.err(where, `expected true or false, got ${kindText(v)}`);
      return null;
    }
    return v;
  };

  text = (where: string, v: unknown, { nullable = false }: Options = {}): string | null => {
    if (v === null && nullable) return null;
    if (typeof v !== "string" || !v.trim()) {
      this.err(where, `expected text${nullable ? " or null" : ""}, got ${kindText(v)}`);
      return null;
    }
    return v;
  };

  choice = <T extends string>(where: string, v: unknown, choices: readonly T[], nullable = false): T | null => {
    if (v === null && nullable) return null;
    if (!(choices as readonly unknown[]).includes(v)) {
      const allowed = choices.map(repr).join(", ") + (nullable ? " or null" : "");
      this.err(where, `expected one of ${allowed}, got ${repr(v)}`);
      return null;
    }
    return v as T;
  };

  slug = (where: string, v: unknown): string | null => {
    if (typeof v !== "string" || !SLUG_RE.test(v)) {
      this.err(where, `expected a slug like 'tur-dal', got ${repr(v)}`);
      return null;
    }
    return v;
  };

  month = (where: string, v: unknown): string | null => {
    if (typeof v !== "string" || !MONTH_RE.test(v)) {
      this.err(where, `expected a month as YYYY-MM, got ${repr(v)}`);
      return null;
    }
    return v;
  };

  /** A real date as YYYY-MM-DD, returned as written. */
  day = (where: string, v: unknown, { nullable = false }: Options = {}): string | null => {
    if (v === null && nullable) return null;
    if (typeof v === "string" && DAY_RE.test(v) && realDate(+v.slice(0, 4), +v.slice(5, 7), +v.slice(8, 10))) {
      return v;
    }
    this.err(where, `expected a date as YYYY-MM-DD${nullable ? " or null" : ""}, got ${repr(v)}`);
    return null;
  };

  /** A real IST time, returned as written. Its first 10 characters are its date in IST. */
  time = (where: string, v: unknown, { nullable = false }: Options = {}): string | null => {
    if (v === null && nullable) return null;
    if (typeof v === "string" && TIME_RE.test(v)) {
      const [h, m, s] = [+v.slice(11, 13), +v.slice(14, 16), +v.slice(17, 19)];
      if (realDate(+v.slice(0, 4), +v.slice(5, 7), +v.slice(8, 10)) && h < 24 && m < 60 && s < 60) return v;
    }
    this.err(
      where,
      `expected an IST time like 2027-01-01T09:00:00+05:30${nullable ? " or null" : ""}, got ${repr(v)}`,
    );
    return null;
  };

  unique(where: string, values: unknown[], what: string): void {
    const seen = new Set<unknown>();
    for (const v of values) {
      if (v === null || v === undefined) continue;
      if (seen.has(v)) this.err(where, `${what} ${repr(v)} appears more than once`);
      seen.add(v);
    }
  }
}

// ---- one checker per kind of file ----

function checkItems(c: Check, d: Record<string, unknown>): void {
  if (!c.obj("", d, ["schema_version", "cpi_base", "items"])) return;
  c.field("", d, "cpi_base", c.text);
  const items = c.array("items", has(d, "items") ? d.items : []);
  if (has(d, "items") && items.length === 0) c.err("items", "the list is empty");
  let total = 0;
  items.forEach((it, i) => {
    const w = `items[${i}]`;
    if (!c.obj(w, it, ["slug", "name", "group", "weight_in_food_pct", "retail_unit", "feeds"])) return;
    c.field(w, it, "slug", c.slug);
    c.field(w, it, "name", c.text);
    c.field(w, it, "group", c.slug);
    const weight = c.field(w, it, "weight_in_food_pct", c.number);
    if (weight !== null) {
      if (weight <= 0) c.err(`${w}.weight_in_food_pct`, `expected more than 0, got ${pyNumber(weight)}`);
      total += weight;
    }
    const unit = c.field(w, it, "retail_unit", (ww, v) => c.choice(ww, v, RETAIL_UNITS, true));
    const feeds = it.feeds;
    if (has(it, "feeds") && c.obj(`${w}.feeds`, feeds, ["retail", "mandi"])) {
      const retail = c.field(`${w}.feeds`, feeds, "retail", c.boolean);
      c.field(`${w}.feeds`, feeds, "mandi", c.boolean);
      if (retail === true && unit === null && has(it, "retail_unit")) {
        c.err(w, "feeds.retail is true, so retail_unit can't be null");
      }
      if (retail === false && unit !== null) c.err(w, "feeds.retail is false, so retail_unit must be null");
    }
  });
  c.unique("items", items.filter(isObject).map((it) => it.slug), "slug");
  if (items.length && Math.abs(total - 100) > SUM_TOLERANCE) {
    c.err("items", `weight_in_food_pct adds up to ${total.toFixed(4)}, not 100`);
  }
}

function checkBaselines(c: Check, where: string, v: unknown): void {
  if (c.obj(where, v, BASELINES)) for (const b of BASELINES) c.field(where, v, b, c.number);
}

function checkNowcast(c: Check, d: Record<string, unknown>, pathMonth: string, pathRun: string): void {
  const keys = ["schema_version", "month", "run", "model", "made_at", "data_through", "food",
    "baselines_mom_pct", "coverage", "sources", "items"];
  if (!c.obj("", d, keys)) return;
  const month = c.field("", d, "month", c.month);
  const run = c.field("", d, "run", (w, v) => c.choice(w, v, RUNS));
  if (month && month !== pathMonth) c.err("month", `is ${repr(month)} but the file name says ${repr(pathMonth)}`);
  if (run && run !== pathRun) c.err("run", `is ${repr(run)} but the file name says ${repr(pathRun)}`);
  c.field("", d, "model", c.text);
  const madeAt = c.field("", d, "made_at", c.time);
  const through = c.field("", d, "data_through", c.day);
  if (through && month && through.slice(0, 7) !== month) c.err("data_through", `${through} is not in ${month}`);
  if (through && madeAt && through > madeAt.slice(0, 10)) c.err("data_through", "is after made_at");

  const food = d.food;
  if (has(d, "food") && c.obj("food", food, ["mom_pct", "likely_low_pct", "likely_high_pct", "yoy_pct"])) {
    const mom = c.field("food", food, "mom_pct", c.number);
    const low = c.field("food", food, "likely_low_pct", c.number);
    const high = c.field("food", food, "likely_high_pct", c.number);
    c.field("food", food, "yoy_pct", (w, v) => c.number(w, v, { nullable: true }));
    if (mom !== null && low !== null && high !== null && !(low <= mom && mom <= high)) {
      c.err("food", `mom_pct ${pyNumber(mom)} is not inside the likely range ${pyNumber(low)} to ${pyNumber(high)}`);
    }
  }
  c.field("", d, "baselines_mom_pct", (w, v) => checkBaselines(c, w, v));
  const cov = d.coverage;
  if (has(d, "coverage") && c.obj("coverage", cov, ["retail_centres", "mandis"])) {
    c.field("coverage", cov, "retail_centres", (w, v) => c.integer(w, v, { nullable: true, minimum: 0 }));
    c.field("coverage", cov, "mandis", (w, v) => c.integer(w, v, { nullable: true, minimum: 0 }));
  }
  const sources = c.array("sources", has(d, "sources") ? d.sources : []);
  sources.forEach((s, i) => c.slug(`sources[${i}]`, s));
  c.unique("sources", sources, "source");

  const itemKeys = ["slug", "method", "retail_avg_rs", "retail_mom_pct", "mandi_modal_avg_rs_per_qtl",
    "mandi_mom_pct", "arrivals_vs_3y_avg_pct", "index_mom_pct", "contribution_pp"];
  const items = c.array("items", has(d, "items") ? d.items : []);
  items.forEach((it, i) => {
    const w = `items[${i}]`;
    if (!c.obj(w, it, itemKeys)) return;
    c.field(w, it, "slug", c.slug);
    c.field(w, it, "method", (ww, v) => c.choice(ww, v, METHODS));
    c.field(w, it, "retail_avg_rs", (ww, v) => c.number(ww, v, { nullable: true, minimum: 0 }));
    c.field(w, it, "retail_mom_pct", (ww, v) => c.number(ww, v, { nullable: true }));
    c.field(w, it, "mandi_modal_avg_rs_per_qtl", (ww, v) => c.number(ww, v, { nullable: true, minimum: 0 }));
    c.field(w, it, "mandi_mom_pct", (ww, v) => c.number(ww, v, { nullable: true }));
    c.field(w, it, "arrivals_vs_3y_avg_pct", (ww, v) => c.number(ww, v, { nullable: true }));
    c.field(w, it, "index_mom_pct", c.number);
    c.field(w, it, "contribution_pp", c.number);
  });
  c.unique("items", items.filter(isObject).map((it) => it.slug), "slug");
}

function checkLedger(c: Check, d: Record<string, unknown>): void {
  if (!c.obj("", d, ["schema_version", "runs"])) return;
  const runs = c.array("runs", has(d, "runs") ? d.runs : []);
  runs.forEach((r, i) => {
    const w = `runs[${i}]`;
    if (!c.obj(w, r, ["file", "commit", "committed_at"])) return;
    const f = r.file;
    if (has(r, "file") && (typeof f !== "string" || !NOWCAST_PATH_RE.test(f))) {
      c.err(`${w}.file`, `expected a path like nowcasts/2026-12-early.json, got ${repr(f)}`);
    }
    const cm = r.commit;
    if (has(r, "commit") && (typeof cm !== "string" || !COMMIT_RE.test(cm))) {
      c.err(`${w}.commit`, `expected a 40-character lowercase commit hash, got ${repr(cm)}`);
    }
    c.field(w, r, "committed_at", c.time);
  });
  c.unique("runs", runs.filter(isObject).map((r) => r.file), "file");
}

function checkRelease(c: Check, where: string, v: unknown): string | null {
  if (v === null || v === undefined) return null;
  if (!c.obj(where, v, ["released_at", "food_mom_pct", "food_yoy_pct", "items_mom_pct"])) return null;
  const at = c.field(where, v, "released_at", c.time);
  c.field(where, v, "food_mom_pct", c.number);
  c.field(where, v, "food_yoy_pct", (w, x) => c.number(w, x, { nullable: true }));
  const items = v.items_mom_pct;
  if (has(v, "items_mom_pct")) {
    if (!isObject(items)) {
      c.err(`${where}.items_mom_pct`, `expected an object, got ${kindText(items)}`);
    } else {
      for (const [slug, x] of Object.entries(items)) {
        c.slug(`${where}.items_mom_pct`, slug);
        c.number(`${where}.items_mom_pct.${slug}`, x);
      }
    }
  }
  return at;
}

function checkOfficial(c: Check, d: Record<string, unknown>): void {
  if (!c.obj("", d, ["schema_version", "next_release", "months"])) return;
  const nr = d.next_release;
  if (has(d, "next_release") && c.obj("next_release", nr, ["month", "at"])) {
    c.field("next_release", nr, "month", c.month);
    c.field("next_release", nr, "at", c.time);
  }
  const months = c.array("months", has(d, "months") ? d.months : []);
  months.forEach((m, i) => {
    const w = `months[${i}]`;
    if (!c.obj(w, m, ["month", "provisional", "final"])) return;
    const mo = c.field(w, m, "month", c.month);
    if (mo && mo < FIRST_SHOWN_MONTH) {
      c.err(`${w}.month`, `${mo} is before ${FIRST_SHOWN_MONTH}, when the 2024 base starts`);
    }
    if (has(m, "provisional") && m.provisional === null) {
      c.err(`${w}.provisional`, "can't be null: a month is only listed once MoSPI has released it");
    }
    const prov = checkRelease(c, `${w}.provisional`, m.provisional);
    const fin = checkRelease(c, `${w}.final`, m.final);
    if (prov && fin && Date.parse(fin) < Date.parse(prov)) {
      c.err(`${w}.final`, "released_at is before the provisional release");
    }
  });
  c.unique("months", months.filter(isObject).map((m) => m.month), "month");
}

function checkBacktest(c: Check, d: Record<string, unknown>): void {
  if (!c.obj("", d, ["schema_version", "model", "run", "months", "items"])) return;
  c.field("", d, "model", c.text);
  c.field("", d, "run", (w, v) => c.choice(w, v, RUNS));
  const months = c.array("months", has(d, "months") ? d.months : []);
  months.forEach((m, i) => {
    const w = `months[${i}]`;
    if (!c.obj(w, m, ["month", "nowcast_mom_pct", "baselines_mom_pct"])) return;
    c.field(w, m, "month", c.month);
    c.field(w, m, "nowcast_mom_pct", c.number);
    c.field(w, m, "baselines_mom_pct", (ww, v) => checkBaselines(c, ww, v));
  });
  c.unique("months", months.filter(isObject).map((m) => m.month), "month");
  const items = c.array("items", has(d, "items") ? d.items : []);
  items.forEach((it, i) => {
    const w = `items[${i}]`;
    if (!c.obj(w, it, ["slug", "from", "to", "avg_miss_pp"])) return;
    c.field(w, it, "slug", c.slug);
    const start = c.field(w, it, "from", c.month);
    const end = c.field(w, it, "to", c.month);
    if (start && end && start > end) c.err(w, `'from' ${start} is after 'to' ${end}`);
    const miss = it.avg_miss_pp;
    if (has(it, "avg_miss_pp")) {
      if (!isObject(miss)) {
        c.err(`${w}.avg_miss_pp`, `expected an object, got ${kindText(miss)}`);
      } else {
        if (!(has(miss, "model"))) c.err(`${w}.avg_miss_pp`, "missing field 'model'");
        for (const [k, x] of Object.entries(miss)) {
          if (k === "model") c.number(`${w}.avg_miss_pp.model`, x, { minimum: 0 });
          else if ((BASELINES as readonly string[]).includes(k)) {
            c.number(`${w}.avg_miss_pp.${k}`, x, { nullable: true, minimum: 0 });
          } else c.err(`${w}.avg_miss_pp`, `unexpected field '${k}'`);
        }
      }
    }
  });
  c.unique("items", items.filter(isObject).map((it) => it.slug), "slug");
}

/** Dates must run oldest first, one per calendar day, with no gaps or repeats. */
function consecutiveDays(c: Check, where: string, days: (string | null)[], maxLen?: number): void {
  const known = days.filter((x): x is string => x !== null);
  for (let i = 1; i < known.length; i++) {
    if (dayNumber(known[i]) - dayNumber(known[i - 1]) !== 1) {
      c.err(where, `dates must be consecutive days, oldest first: ${known[i - 1]} is followed by ${known[i]}`);
      break;
    }
  }
  if (maxLen !== undefined && days.length > maxLen) {
    c.err(where, `keeps ${days.length} days; at most ${maxLen} are kept`);
  }
}

function checkPrices(c: Check, d: Record<string, unknown>, pathSlug: string): void {
  if (!c.obj("", d, ["schema_version", "slug", "days"])) return;
  const slug = c.field("", d, "slug", c.slug);
  if (slug && slug !== pathSlug) c.err("slug", `is ${repr(slug)} but the file name says ${repr(pathSlug)}`);
  const dates: (string | null)[] = [];
  c.array("days", has(d, "days") ? d.days : []).forEach((day, i) => {
    const w = `days[${i}]`;
    if (!c.obj(w, day, ["date", "retail_avg_rs", "mandi_modal_median_rs_per_qtl", "arrivals_tonnes"])) {
      dates.push(null);
      return;
    }
    dates.push(c.field(w, day, "date", c.day));
    c.field(w, day, "retail_avg_rs", (ww, v) => c.number(ww, v, { nullable: true, minimum: 0 }));
    c.field(w, day, "mandi_modal_median_rs_per_qtl", (ww, v) => c.number(ww, v, { nullable: true, minimum: 0 }));
    c.field(w, day, "arrivals_tonnes", (ww, v) => c.number(ww, v, { nullable: true, minimum: 0 }));
  });
  consecutiveDays(c, "days", dates);
}

function checkHealth(c: Check, d: Record<string, unknown>): void {
  if (!c.obj("", d, ["schema_version", "last_ingest_at", "sources", "gaps"])) return;
  c.field("", d, "last_ingest_at", c.time);
  const sources = c.array("sources", has(d, "sources") ? d.sources : []);
  sources.forEach((s, i) => {
    const w = `sources[${i}]`;
    if (!c.obj(w, s, ["id", "name", "status", "last_checked_at", "last_success_at", "note", "days"])) return;
    c.field(w, s, "id", c.slug);
    c.field(w, s, "name", c.text);
    c.field(w, s, "status", (ww, v) => c.choice(ww, v, SOURCE_STATUSES));
    c.field(w, s, "last_checked_at", c.time);
    c.field(w, s, "last_success_at", (ww, v) => c.time(ww, v, { nullable: true }));
    c.field(w, s, "note", (ww, v) => c.text(ww, v, { nullable: true }));
    const dates: (string | null)[] = [];
    c.array(`${w}.days`, has(s, "days") ? s.days : []).forEach((day, j) => {
      const dw = `${w}.days[${j}]`;
      if (!c.obj(dw, day, ["date", "status"])) {
        dates.push(null);
        return;
      }
      dates.push(c.field(dw, day, "date", c.day));
      c.field(dw, day, "status", (ww, v) => c.choice(ww, v, DAY_STATUSES));
    });
    consecutiveDays(c, `${w}.days`, dates, HEALTH_DAYS_KEPT);
  });
  const ids = sources.filter(isObject).map((s) => s.id);
  c.unique("sources", ids, "id");

  c.array("gaps", has(d, "gaps") ? d.gaps : []).forEach((g, i) => {
    const w = `gaps[${i}]`;
    if (!c.obj(w, g, ["date", "source", "status", "resolved_on", "note"])) return;
    const on = c.field(w, g, "date", c.day);
    const src = c.field(w, g, "source", c.slug);
    if (src && !ids.includes(src)) c.err(`${w}.source`, `${repr(src)} is not one of the sources listed in this file`);
    c.field(w, g, "status", (ww, v) => c.choice(ww, v, GAP_STATUSES));
    const resolved = c.field(w, g, "resolved_on", (ww, v) => c.day(ww, v, { nullable: true }));
    if (on && resolved && resolved < on) c.err(`${w}.resolved_on`, "is before the gap's date");
    c.field(w, g, "note", (ww, v) => c.text(ww, v, { nullable: true }));
  });
}

// ---- checks that need items.json ----

function checkAgainstItems(c: Check, kind: FileKind, d: Record<string, unknown>, items: Set<string>): void {
  const known = (where: string, slug: unknown) => {
    if (typeof slug === "string" && !items.has(slug)) c.err(where, `${repr(slug)} is not an item in items.json`);
  };
  if (kind === "nowcast") {
    const rows = (Array.isArray(d.items) ? d.items : []).filter(isObject);
    rows.forEach((it, i) => known(`items[${i}].slug`, it.slug));
    const present = new Set(rows.map((it) => it.slug));
    const missing = [...items].filter((s) => !present.has(s));
    if (missing.length) {
      const shown = missing.slice(0, 5).join(", ") + (missing.length > 5 ? ` and ${missing.length - 5} more` : "");
      c.err("items", `every item in items.json must appear; missing ${shown}`);
    }
    const contribs = rows.map((it) => it.contribution_pp);
    const mom = isObject(d.food) ? d.food.mom_pct : null;
    if (contribs.every(isNum) && isNum(mom)) {
      const total = (contribs as number[]).reduce((a, b) => a + b, 0);
      if (Math.abs(total - mom) > SUM_TOLERANCE) {
        c.err("items", `contribution_pp adds up to ${total.toFixed(4)}, but food.mom_pct is ${pyNumber(mom)}`);
      }
    }
  } else if (kind === "official") {
    (Array.isArray(d.months) ? d.months : []).forEach((m, i) => {
      for (const part of ["provisional", "final"]) {
        const rel = isObject(m) ? m[part] : null;
        if (isObject(rel) && isObject(rel.items_mom_pct)) {
          for (const slug of Object.keys(rel.items_mom_pct)) known(`months[${i}].${part}.items_mom_pct`, slug);
        }
      }
    });
  } else if (kind === "backtest") {
    (Array.isArray(d.items) ? d.items : []).forEach((it, i) => {
      if (isObject(it)) known(`items[${i}].slug`, it.slug);
    });
  } else if (kind === "prices") {
    known("slug", d.slug);
  }
}

// ---- public ----

/**
 * Check one file's contents. relpath is its path inside pipeline-data/, such as
 * 'nowcasts/2026-12-early.json'. Pass items (the slugs in items.json) to also check the slugs
 * it uses against items.json.
 */
export function checkFile(relpath: string, data: unknown, items?: Set<string>): string[] {
  const c = new Check(relpath);
  const kind = kindOf(relpath);
  if (kind === null) {
    c.err("", "this file doesn't belong in pipeline-data/ (see PIPELINE-DATA.md)");
    return c.errors;
  }
  if (!isObject(data)) {
    c.err("", `expected an object at the top, got ${kindText(data)}`);
    return c.errors;
  }
  if (Object.keys(data)[0] !== "schema_version") c.err("", "the first field must be schema_version");
  if (data.schema_version !== SCHEMA_VERSION) {
    c.err("schema_version", `expected ${SCHEMA_VERSION}, got ${repr(data.schema_version)}`);
  }

  if (kind === "items") checkItems(c, data);
  else if (kind === "nowcast") {
    const m = NOWCAST_PATH_RE.exec(relpath)!;
    checkNowcast(c, data, m[1], m[2]);
  } else if (kind === "ledger") checkLedger(c, data);
  else if (kind === "official") checkOfficial(c, data);
  else if (kind === "backtest") checkBacktest(c, data);
  else if (kind === "prices") checkPrices(c, data, PRICES_PATH_RE.exec(relpath)![1]);
  else if (kind === "health") checkHealth(c, data);

  if (items !== undefined && kind !== "items") checkAgainstItems(c, kind, data, items);
  return c.errors;
}

/** One file of a folder: its parsed contents, or why it couldn't be parsed. */
export type FolderFile = { relpath: string; data?: unknown; parseError?: string };

/** Check every file of a folder and how they fit together. Files are in path order. */
export function checkFolder(files: FolderFile[]): string[] {
  const errors: string[] = [];
  const loaded = new Map<string, unknown>();
  for (const f of [...files].sort((a, b) => (a.relpath < b.relpath ? -1 : a.relpath > b.relpath ? 1 : 0))) {
    if (kindOf(f.relpath) === null) {
      errors.push(`${f.relpath}: this file doesn't belong in pipeline-data/ (see PIPELINE-DATA.md)`);
    } else if (f.parseError !== undefined) {
      errors.push(`${f.relpath}: not valid JSON: ${f.parseError}`);
    } else {
      loaded.set(f.relpath, f.data);
    }
  }

  let items: Set<string> | undefined;
  if (loaded.has("items.json")) {
    const itemErrors = checkFile("items.json", loaded.get("items.json"));
    errors.push(...itemErrors);
    if (!itemErrors.length) {
      items = new Set((loaded.get("items.json") as { items: { slug: string }[] }).items.map((it) => it.slug));
    }
  } else if (loaded.size) {
    errors.push("items.json: missing; every other file names its items by their slug in it");
  }

  for (const [rel, data] of loaded) if (rel !== "items.json") errors.push(...checkFile(rel, data, items));

  // Files that point at other files.
  const ledger = loaded.get("ledger.json");
  if (isObject(ledger) && Array.isArray(ledger.runs)) {
    ledger.runs.forEach((r, i) => {
      const f = isObject(r) ? r.file : null;
      if (typeof f === "string" && !loaded.has(f)) errors.push(`ledger.json: runs[${i}].file: ${f} is not in pipeline-data/`);
    });
  }
  const health = loaded.get("health.json");
  if (isObject(health) && Array.isArray(health.sources)) {
    const ids = new Set(health.sources.filter(isObject).map((s) => s.id));
    for (const [rel, data] of loaded) {
      if (kindOf(rel) === "nowcast" && isObject(data) && Array.isArray(data.sources)) {
        for (const s of data.sources) {
          if (typeof s === "string" && !ids.has(s)) errors.push(`${rel}: sources: ${repr(s)} is not a source id in health.json`);
        }
      }
    }
  }
  return errors;
}
