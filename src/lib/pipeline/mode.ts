// Where the site's figures come from: "sample", the hand-written files in src/data/, or
// "pipeline", the files in pipeline-data/ (read by load.ts). Set FOODPULSE_DATA when building.
// It stays "sample" until the first live nowcast on 16 Mar 2027.

export type DataMode = "sample" | "pipeline";

export function dataMode(): DataMode {
  const value = process.env.FOODPULSE_DATA;
  if (value === undefined || value === "" || value === "sample") return "sample";
  if (value === "pipeline") return "pipeline";
  throw new Error(`FOODPULSE_DATA is ${JSON.stringify(value)}. Use "sample" or "pipeline".`);
}
