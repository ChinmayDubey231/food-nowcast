// Built from the Subframe page "Track record". The figures are sample data, in src/data/track-record.ts,
// unless FOODPULSE_DATA=pipeline: then they come from pipeline-data/ (src/lib/pipeline/track-record.ts).

import type { Metadata } from "next";

import { trackRecord as sampleTrackRecord } from "@/data/track-record";
import { pipelineData } from "@/lib/pipeline/load";
import { dataMode } from "@/lib/pipeline/mode";
import { buildTrackRecord } from "@/lib/pipeline/track-record";

export const metadata: Metadata = {
  title: "Track record",
  description: "How close each nowcast came to the official CPI food number.",
  alternates: { canonical: "/track-record" },
};

const grow = "grow shrink-0 basis-0";

export default function TrackRecordPage() {
  const trackRecord = dataMode() === "pipeline" ? buildTrackRecord(pipelineData()) : sampleTrackRecord;
  const { summary, live, backtest, model, practice } = trackRecord;
  const officialPath = "M" + backtest.months.map((m) => `${m.x} ${m.officialY}`).join(" L");

  return (
    <>
      <div className="flex w-full max-w-[1280px] flex-col items-start gap-2 px-1 pt-4 mobile:pt-2">
        <h1 className="text-heading-1 font-heading-1 text-default-font mobile:text-heading-2 mobile:font-heading-2">
          Track record
        </h1>
        <p className="max-w-[760px] text-body font-body text-subtext-color">
          Every month FoodPulse has nowcast, scored against MoSPI&#39;s first release. Live months and backtest months
          are kept apart, and no month is left out.
        </p>
      </div>
      <div className="w-full max-w-[1280px] gap-4 grid grid-cols-4 items-stretch mobile:gap-2.5 mobile:grid-cols-1 mobile:items-stretch">
        {summary.map((s) => (
          <div
            key={s.label}
            className="flex flex-col items-start gap-2 rounded-2xl border border-solid border-neutral-border bg-card px-5 py-4"
          >
            <span className="text-body font-body text-subtext-color">{s.label}</span>
            <span className="text-metric font-metric text-default-font">{s.value}</span>
            <div className="flex h-1.5 w-full flex-none items-start rounded-full bg-neutral-100 shrink">
              <div className="flex items-start rounded-full bg-brand-600 h-full" style={{ width: `${s.percent}%` }} />
            </div>
            <span className="text-caption font-caption text-subtext-color">{s.note}</span>
          </div>
        ))}
      </div>
      <p className="w-full max-w-[1280px] text-caption font-caption text-subtext-color px-1">
        Skill is 1 minus FoodPulse&#39;s average miss divided by the baseline&#39;s. Above 0% means FoodPulse did
        better.
      </p>

      <div className="flex w-full max-w-[1280px] flex-col items-start gap-3 rounded-2xl border border-solid border-neutral-border bg-card px-5 py-5">
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <span className="text-heading-3 font-heading-3 text-default-font">Live record</span>
          {/* Practice runs never count, so their table has no pill. */}
          {!practice && (
            <div className="flex items-center rounded-full bg-brand-100 px-2.5 py-1">
              <span className="text-caption font-caption text-brand-800">Counts towards the score</span>
            </div>
          )}
        </div>
        <div
          tabIndex={0}
          role="region"
          aria-label="Live record, table"
          className="flex w-full flex-col items-start overflow-x-auto"
        >
          <div className="flex w-full min-w-[620px] flex-col items-start">
            <div className="flex w-full items-center py-2">
              <span className="w-[120px] flex-none text-body font-body text-subtext-color">Month</span>
              {["Early", "Month-end", "Final", "Official", "Miss"].map((h) => (
                <span key={h} className={`${grow} text-body font-body text-subtext-color`}>
                  {h}
                </span>
              ))}
              <span className="w-[130px] flex-none text-body font-body text-subtext-color">Proof</span>
            </div>
            {live.length === 0 && (
              <span className="w-full border-t border-solid border-neutral-border py-3 text-body font-body text-subtext-color">
                No live months yet. A month appears here once its first nowcast is committed to GitHub.
              </span>
            )}
            {live.map((r) => (
              <div key={r.month} className="flex w-full items-center border-t border-solid border-neutral-border py-3">
                <span className="w-[120px] flex-none text-body-bold font-body-bold text-default-font">{r.month}</span>
                <span className={`${grow} text-body font-body text-default-font`}>{r.early}</span>
                <span className={`${grow} text-body-bold font-body-bold text-brand-700`}>{r.monthEnd}</span>
                <span className={`${grow} text-body font-body text-subtext-color`}>{r.final}</span>
                <span className={`${grow} text-body font-body text-subtext-color`}>{r.official}</span>
                <span className={`${grow} text-body font-body text-subtext-color`}>{r.miss}</span>
                {r.proofHref ? (
                  <a
                    href={r.proofHref}
                    className="w-[130px] flex-none text-body font-body text-brand-700 underline"
                  >
                    {r.proof}
                  </a>
                ) : (
                  // "practice run" links nowhere, so it isn't styled as a link.
                  <span
                    className={`w-[130px] flex-none text-body font-body ${practice ? "text-subtext-color" : "text-brand-700 underline"}`}
                  >
                    {r.proof}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex w-full max-w-[1280px] flex-col items-start gap-3 rounded-2xl border border-solid border-neutral-border bg-card px-5 py-5">
        <div className="flex w-full flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col items-start">
            <span className="text-heading-3 font-heading-3 text-default-font">
              Backtest, {backtest.year}: nowcast vs official
            </span>
            <span className="text-caption font-caption text-subtext-color">
              Month-end nowcasts made with only the data available at the time
            </span>
          </div>
          <div className="flex items-center rounded-full bg-neutral-100 px-[3px] py-[3px]">
            {backtest.years.map((y) =>
              y === backtest.year ? (
                <div key={y} className="flex items-center rounded-full bg-card px-3.5 py-1.5">
                  <span className="text-caption-bold font-caption-bold text-default-font">{y}</span>
                </div>
              ) : (
                <div key={y} className="flex items-center rounded-full px-3.5 py-1.5">
                  <span className="text-caption font-caption text-default-font">{y}</span>
                </div>
              ),
            )}
          </div>
        </div>
        <div
          tabIndex={0}
          role="region"
          aria-label="Backtest, nowcast vs official, chart"
          className="opens-at-end flex w-full flex-col items-start overflow-x-auto"
        >
          <div className="flex w-full min-w-[640px] flex-col items-start relative">
            <svg
              className="text-body font-body text-default-font h-auto w-full aspect-[760/250]"
              width="1em"
              height="1em"
              viewBox="0 0 760 250"
            >
              {backtest.yLabels.map(({ y, zero }) => (
                <path
                  key={y}
                  style={{ stroke: zero ? "var(--fp-axis)" : "var(--fp-grid)" }}
                  d={`M40 ${y} L752 ${y}`}
                  fill="rgb(0 0 0)"
                  strokeWidth="1"
                  strokeLinecap="butt"
                  strokeLinejoin="miter"
                />
              ))}
              {/* Miss: a bar from the nowcast to the official value */}
              {backtest.months.map((m) => (
                <path
                  key={m.label}
                  d={`M${m.x} ${Math.min(m.officialY, m.nowcastY)} L${m.x} ${Math.max(m.officialY, m.nowcastY)}`}
                  fill="rgb(0 0 0)"
                  stroke="rgb(240 183 169)"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeLinejoin="miter"
                />
              ))}
              <path
                style={{ stroke: "var(--fp-ink)" }}
                d={officialPath}
                fill="none"
                strokeWidth="2"
                strokeLinecap="butt"
                strokeLinejoin="miter"
              />
              {backtest.months.map((m) => (
                <ellipse
                  key={m.label}
                  style={{ fill: "var(--fp-card)" }}
                  cx={m.x}
                  cy={m.nowcastY}
                  rx="4.5"
                  ry="4.5"
                  stroke="rgb(47 125 74)"
                  strokeWidth="2"
                  strokeLinecap="butt"
                  strokeLinejoin="miter"
                />
              ))}
            </svg>
            {backtest.yLabels.map((l) => (
              <span
                key={l.label}
                className="text-caption font-caption text-subtext-color absolute left-0"
                style={{ top: l.top }}
              >
                {l.label}
              </span>
            ))}
            <div className="flex w-full items-center justify-between pl-[6%] pr-[1%]">
              {backtest.months.map((m) => (
                <span key={m.label} className="text-caption font-caption text-subtext-color">
                  {m.label}
                </span>
              ))}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-5">
          <div className="flex items-center gap-1.5">
            <div className="flex h-0.5 w-4 flex-none items-start bg-neutral-900" />
            <span className="text-caption font-caption text-subtext-color">Official, MoSPI first release</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="flex h-2.5 w-2.5 flex-none items-start rounded-full border-2 border-solid border-brand-600" />
            <span className="text-caption font-caption text-subtext-color">Backtest nowcast</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="flex h-3.5 w-1.5 flex-none items-start rounded-sm bg-[#f0b7a9]" />
            <span className="text-caption font-caption text-subtext-color">Miss</span>
          </div>
        </div>
        <div
          tabIndex={0}
          role="region"
          aria-label="Backtest misses by month, table"
          className="flex w-full flex-col items-start gap-2 pt-1 overflow-x-auto"
        >
          <span className="text-caption font-caption text-subtext-color">
            Miss in percentage points, newest first. Baselines: random walk, seasonal average, raw price index.
          </span>
          <div className="flex w-full min-w-[720px] flex-col items-start">
            <div className="flex w-full items-center py-2">
              <span className="w-[120px] flex-none text-body font-body text-subtext-color">Month</span>
              {["Nowcast", "Official", "FoodPulse miss", "Random walk", "Seasonal", "Raw prices"].map((h) => (
                <span key={h} className={`${grow} text-body font-body text-subtext-color text-right`}>
                  {h}
                </span>
              ))}
              <span className="w-24 flex-none text-body font-body text-subtext-color text-right">Direction</span>
            </div>
            {backtest.rows.map((r) => (
              <div
                key={r.month}
                className="flex w-full items-center border-t border-solid border-neutral-border py-2.5"
              >
                <span className="w-[120px] flex-none text-body-bold font-body-bold text-default-font">{r.month}</span>
                <span className={`${grow} text-body font-body text-brand-700 text-right`}>{r.nowcast}</span>
                <span className={`${grow} text-body font-body text-default-font text-right`}>{r.official}</span>
                <span className={`${grow} text-body-bold font-body-bold text-default-font text-right`}>{r.miss}</span>
                <span className={`${grow} text-body font-body text-subtext-color text-right`}>{r.randomWalk}</span>
                <span className={`${grow} text-body font-body text-subtext-color text-right`}>{r.seasonal}</span>
                <span className={`${grow} text-body font-body text-subtext-color text-right`}>{r.rawPrices}</span>
                <span
                  className={`w-24 flex-none text-body font-body text-right ${
                    r.direction === "Wrong" ? "text-bad" : "text-brand-700"
                  }`}
                >
                  {r.direction}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <p className="w-full max-w-[1280px] text-caption font-caption text-subtext-color px-1">
        Model {model}. Every model change is dated on the Method page so live results stay comparable.
      </p>
    </>
  );
}
