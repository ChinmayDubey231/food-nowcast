// The files in pipeline-data/, as PIPELINE-DATA.md describes them. checks.ts checks every file
// against these rules when the site is built, so code that reads them can trust these types.

export const RUNS = ["early", "month-end", "final"] as const;
/** A nowcast run. Later runs of the same month come later in this list. */
export type Run = (typeof RUNS)[number];

export const BASELINES = ["random_walk", "seasonal", "raw_prices"] as const;
export type Baseline = (typeof BASELINES)[number];

export const RETAIL_UNITS = ["kg", "litre", "dozen"] as const;
export type RetailUnit = (typeof RETAIL_UNITS)[number];

export const METHODS = ["bridge", "retail", "seasonal"] as const;
export type Method = (typeof METHODS)[number];

export const SOURCE_STATUSES = ["up", "late", "down", "standby"] as const;
export type SourceStatus = (typeof SOURCE_STATUSES)[number];

export const DAY_STATUSES = ["complete", "partial", "missing", "none"] as const;
export type DayStatus = (typeof DAY_STATUSES)[number];

export const GAP_STATUSES = ["late", "filled", "missing", "holiday"] as const;
export type GapStatus = (typeof GAP_STATUSES)[number];

/** A month as YYYY-MM. */
export type Month = string;
/** A day as YYYY-MM-DD. */
export type Day = string;
/** A time in IST, such as 2027-01-01T09:00:00+05:30. */
export type Time = string;

/** What each comparison method predicts for a month, in percent. */
export type Baselines = Record<Baseline, number>;

// ---- items.json ----

export type Item = {
  slug: string;
  name: string;
  group: string;
  /** Share of the food index. All items add up to 100. */
  weight_in_food_pct: number;
  retail_unit: RetailUnit | null;
  feeds: { retail: boolean; mandi: boolean };
};

export type ItemsFile = { schema_version: 1; cpi_base: string; items: Item[] };

// ---- nowcasts/YYYY-MM-<run>.json ----

export type NowcastItem = {
  slug: string;
  method: Method;
  retail_avg_rs: number | null;
  retail_mom_pct: number | null;
  mandi_modal_avg_rs_per_qtl: number | null;
  mandi_mom_pct: number | null;
  arrivals_vs_3y_avg_pct: number | null;
  index_mom_pct: number;
  contribution_pp: number;
};

export type Nowcast = {
  schema_version: 1;
  month: Month;
  run: Run;
  model: string;
  made_at: Time;
  /** The last day of prices used. */
  data_through: Day;
  food: { mom_pct: number; likely_low_pct: number; likely_high_pct: number; yoy_pct: number | null };
  baselines_mom_pct: Baselines;
  coverage: { retail_centres: number | null; mandis: number | null };
  /** Source ids, as in health.json. */
  sources: string[];
  /** Every item in items.json. */
  items: NowcastItem[];
};

// ---- ledger.json ----

export type LedgerRun = { file: string; commit: string; committed_at: Time };
export type LedgerFile = { schema_version: 1; runs: LedgerRun[] };

// ---- official.json ----

export type OfficialRelease = {
  released_at: Time;
  food_mom_pct: number;
  food_yoy_pct: number | null;
  items_mom_pct: Record<string, number>;
};

export type OfficialMonth = { month: Month; provisional: OfficialRelease; final: OfficialRelease | null };

export type OfficialFile = {
  schema_version: 1;
  next_release: { month: Month; at: Time };
  months: OfficialMonth[];
};

// ---- backtest.json ----

export type BacktestMonth = { month: Month; nowcast_mom_pct: number; baselines_mom_pct: Baselines };

export type BacktestItem = {
  slug: string;
  from: Month;
  to: Month;
  /** Average miss on the item's own index, in percentage points. A baseline may be missing or null. */
  avg_miss_pp: { model: number } & Partial<Record<Baseline, number | null>>;
};

export type BacktestFile = {
  schema_version: 1;
  model: string;
  run: Run;
  months: BacktestMonth[];
  items: BacktestItem[];
};

// ---- prices/<slug>.json ----

export type PriceDay = {
  date: Day;
  retail_avg_rs: number | null;
  mandi_modal_median_rs_per_qtl: number | null;
  arrivals_tonnes: number | null;
};

/** One entry per calendar day, oldest first. */
export type PricesFile = { schema_version: 1; slug: string; days: PriceDay[] };

// ---- health.json ----

export type HealthDay = { date: Day; status: DayStatus };

export type HealthSource = {
  id: string;
  name: string;
  status: SourceStatus;
  last_checked_at: Time;
  last_success_at: Time | null;
  note: string | null;
  /** Consecutive days, oldest first, at most 90. */
  days: HealthDay[];
};

export type HealthGap = {
  date: Day;
  source: string;
  status: GapStatus;
  resolved_on: Day | null;
  note: string | null;
};

export type HealthFile = { schema_version: 1; last_ingest_at: Time; sources: HealthSource[]; gaps: HealthGap[] };
