// Reads pipeline-data/ when the site is built. Every file is checked first (checks.ts), and any
// problem stops the build with the full list, so a broken file never reaches the live site.
// Only server code may import this: it reads files from disk.
//
// Preview: with FOODPULSE_NOWCASTS_DIR set (for example to pipeline/practice), the nowcasts come
// from that folder instead of pipeline-data/nowcasts/, and ledger.json is left out, because
// practice runs never go in it. Never set it for the live site.

import fs from "node:fs";
import path from "node:path";
import { checkFolder, kindOf, type FolderFile } from "./checks";
import {
  RUNS,
  type BacktestFile,
  type HealthFile,
  type Item,
  type ItemsFile,
  type LedgerFile,
  type Nowcast,
  type OfficialFile,
  type PricesFile,
  type Time,
} from "./types";

export type PipelineData = {
  items: Item[];
  itemsBySlug: Map<string, Item>;
  official: OfficialFile;
  backtest: BacktestFile;
  health: HealthFile;
  /** No runs until the first live nowcast. */
  ledger: LedgerFile;
  /** Oldest first: by month, then early, month-end, final. Empty until the first nowcast. */
  nowcasts: Nowcast[];
  /** By slug, for the items that have a prices file. */
  prices: Map<string, PricesFile>;
  /** True when the nowcasts are practice runs read from FOODPULSE_NOWCASTS_DIR. */
  practice: boolean;
};

/** The files every build needs. ledger.json, nowcasts/ and prices/ may not exist yet. */
const REQUIRED = ["items.json", "official.json", "backtest.json", "health.json"];

export class PipelineDataError extends Error {
  readonly problems: string[];

  constructor(where: string, problems: string[]) {
    super(
      `${where} failed its checks (${problems.length} problem${problems.length === 1 ? "" : "s"}). ` +
        `See PIPELINE-DATA.md.\n` +
        problems.map((p) => `  ${p}`).join("\n"),
    );
    this.name = "PipelineDataError";
    this.problems = problems;
  }
}

/** Every file under dir, with its path from dir written with forward slashes. */
function filesUnder(dir: string): string[] {
  return fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => path.relative(dir, path.join(e.parentPath, e.name)).split(path.sep).join("/"));
}

function readJson(file: string): Pick<FolderFile, "data" | "parseError"> {
  try {
    return { data: JSON.parse(fs.readFileSync(file, "utf8")) };
  } catch (e) {
    return { parseError: e instanceof Error ? e.message : String(e) };
  }
}

/**
 * Read and check the pipeline's files from dataDir. With nowcastsDir, the nowcasts come from there
 * (files named YYYY-MM-<run>.json, as in nowcasts/) and ledger.json is left out. Throws
 * PipelineDataError listing every problem when any file fails its checks.
 */
export function readPipelineData(dataDir: string, nowcastsDir?: string): PipelineData {
  const where = nowcastsDir
    ? `${dataDir}, with the nowcasts from ${nowcastsDir},`
    : dataDir;
  const absent = [dataDir, nowcastsDir].filter((d): d is string => d !== undefined && !fs.existsSync(d));
  if (absent.length) throw new PipelineDataError(where, absent.map((d) => `${d} doesn't exist`));

  const files: FolderFile[] = [];
  for (const rel of filesUnder(dataDir)) {
    if (nowcastsDir && (rel.startsWith("nowcasts/") || rel === "ledger.json")) continue;
    files.push({ relpath: rel, ...readJson(path.join(dataDir, rel)) });
  }
  if (nowcastsDir) {
    for (const rel of filesUnder(nowcastsDir)) {
      files.push({ relpath: `nowcasts/${rel}`, ...readJson(path.join(nowcastsDir, rel)) });
    }
  }

  const problems = checkFolder(files);
  for (const name of REQUIRED) {
    // checkFolder already says so when items.json is missing.
    const said = problems.some((p) => p.startsWith(`${name}: missing`));
    if (!said && !files.some((f) => f.relpath === name)) problems.push(`${name}: missing; the site needs it`);
  }
  if (problems.length) throw new PipelineDataError(where, problems);

  const byPath = new Map(files.map((f) => [f.relpath, f.data]));
  const items = (byPath.get("items.json") as ItemsFile).items;
  const nowcasts = files
    .filter((f) => kindOf(f.relpath) === "nowcast")
    .map((f) => f.data as Nowcast)
    .sort((a, b) => (a.month === b.month ? RUNS.indexOf(a.run) - RUNS.indexOf(b.run) : a.month < b.month ? -1 : 1));
  const prices = new Map<string, PricesFile>();
  for (const f of files) {
    if (kindOf(f.relpath) === "prices") prices.set((f.data as PricesFile).slug, f.data as PricesFile);
  }
  return {
    items,
    itemsBySlug: new Map(items.map((it) => [it.slug, it])),
    official: byPath.get("official.json") as OfficialFile,
    backtest: byPath.get("backtest.json") as BacktestFile,
    health: byPath.get("health.json") as HealthFile,
    ledger: (byPath.get("ledger.json") as LedgerFile | undefined) ?? { schema_version: 1, runs: [] },
    nowcasts,
    prices,
    practice: Boolean(nowcastsDir),
  };
}

let cached: PipelineData | undefined;

/** The site's pipeline data: pipeline-data/ at the project root, read once per build. */
export function pipelineData(): PipelineData {
  if (!cached) {
    const root = process.cwd();
    const preview = process.env.FOODPULSE_NOWCASTS_DIR;
    cached = readPipelineData(path.join(root, "pipeline-data"), preview ? path.resolve(root, preview) : undefined);
  }
  return cached;
}

/** The current nowcast: the newest run of the newest month, or null before the first one. */
export function latestNowcast(data: PipelineData): Nowcast | null {
  return data.nowcasts.at(-1) ?? null;
}

/**
 * The newest time in the data: the last ingest, source check, nowcast or ledger commit. Pages use it
 * as "now" instead of the build's clock, so the same files always build the same pages.
 */
export function dataTime(data: PipelineData): Time {
  const times = [
    data.health.last_ingest_at,
    ...data.health.sources.map((s) => s.last_checked_at),
    ...data.nowcasts.map((n) => n.made_at),
    ...data.ledger.runs.map((r) => r.committed_at),
  ];
  // Every time is IST written with +05:30, so the text sorts in time order.
  return times.reduce((a, b) => (b > a ? b : a));
}
