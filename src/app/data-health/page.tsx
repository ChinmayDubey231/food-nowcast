// Built from the Subframe page "Data health". The figures are sample data, in src/data/data-health.ts,
// unless FOODPULSE_DATA=pipeline: then they come from pipeline-data/ (src/lib/pipeline/data-health.ts).

import type { Metadata } from "next";

import {
  dataHealth as sampleDataHealth,
  type DataHealthData,
  type DayStatus,
  type SourceStatus,
} from "@/data/data-health";
import { buildDataHealth } from "@/lib/pipeline/data-health";
import { pipelineData } from "@/lib/pipeline/load";
import { dataMode } from "@/lib/pipeline/mode";

export const metadata: Metadata = {
  title: "Data health",
  description: "Whether each price source reported on time, and which days are missing.",
  alternates: { canonical: "/data-health" },
};

const statusStyle: Record<SourceStatus, { pill: string; dot: string; text: string; label: string }> = {
  up: { pill: "bg-good-bg", dot: "bg-brand-600", text: "text-good-strong", label: "Up" },
  late: { pill: "bg-warning-100", dot: "bg-[#c58b00]", text: "text-warning-800", label: "Late" },
  down: { pill: "bg-error-50", dot: "bg-[#dd6a50]", text: "text-bad", label: "Down" },
  standby: { pill: "bg-neutral-100", dot: "bg-axis", text: "text-ink-2", label: "Standby" },
};

const dayClass: Record<DayStatus, string> = {
  complete: "bg-[#57a06c]",
  partial: "bg-[#e9b949]",
  missing: "bg-[#dd6a50]",
  none: "bg-line",
};

const gapTone: Record<DataHealthData["gaps"][number]["tone"], string> = {
  late: "text-warning-800",
  filled: "text-brand-800",
  missing: "text-bad",
  holiday: "text-ink-2",
};

/**
 * The summary banner is green, and turns red when any source is down. A late source keeps it green:
 * its report is usually just not out yet, and its own row says so.
 */
const bannerStyle = {
  good: { box: "bg-good-bg", ring: "bg-[#c1dcc8]", dot: "bg-brand-600", summary: "text-good-strong", text: "text-brand-800" },
  bad: { box: "bg-error-50", ring: "bg-[#f3c9bf]", dot: "bg-[#dd6a50]", summary: "text-bad", text: "text-bad" },
};

export default function DataHealthPage() {
  const dataHealth = dataMode() === "pipeline" ? buildDataHealth(pipelineData()) : sampleDataHealth;
  const { sources, centres, gaps } = dataHealth;
  const banner = bannerStyle[sources.some((s) => s.status === "down") ? "bad" : "good"];
  return (
    <>
      <div className="flex w-full max-w-[1280px] flex-wrap items-end justify-between px-1 pt-4 gap-4 mobile:pt-2">
        <div className="flex max-w-[680px] flex-col items-start gap-2">
          <h1 className="text-heading-1 font-heading-1 text-default-font mobile:text-heading-2 mobile:font-heading-2">
            Data health
          </h1>
          <p className="text-body font-body text-subtext-color">
            Is today&#39;s data in? Coverage and freshness for every source FoodPulse reads.
          </p>
        </div>
        <div className="flex items-center rounded-full border border-solid border-neutral-border bg-card px-[3px] py-[3px]">
          <div className="flex items-center rounded-full px-4 py-2">
            <span className="text-body font-body text-default-font">24 hours</span>
          </div>
          <div className="flex items-center rounded-full px-4 py-2">
            <span className="text-body font-body text-default-font">7 days</span>
          </div>
          <div className="flex items-center rounded-full bg-brand-600 px-4 py-2">
            <span className="text-body font-body text-white">30 days</span>
          </div>
        </div>
      </div>

      <div className={`flex w-full max-w-[1280px] flex-wrap items-center gap-3 rounded-2xl ${banner.box} px-5 py-4`}>
        <div className={`flex h-5 w-5 flex-none items-center justify-center rounded-full ${banner.ring}`}>
          <div className={`flex h-3 w-3 flex-none items-start rounded-full ${banner.dot}`} />
        </div>
        <span className={`text-body-bold font-body-bold ${banner.summary}`}>{dataHealth.summary}</span>
        <span className={`text-body font-body ${banner.text}`}>Last ingest {dataHealth.lastIngest}</span>
      </div>

      <div className="flex w-full max-w-[1280px] flex-col items-start rounded-2xl border border-solid border-neutral-border bg-card px-5 py-2">
        {sources.map((s) => {
          const st = statusStyle[s.status];
          return (
            <div
              key={s.name}
              className="flex w-full flex-wrap items-center border-b border-solid border-line-soft py-4 gap-x-6 gap-y-3"
            >
              <div className="flex flex-col items-start gap-0.5 grow shrink-0 basis-[260px]">
                <span className="text-body-bold font-body-bold text-default-font">{s.name}</span>
                <span className="text-caption font-caption text-subtext-color">{s.detail}</span>
              </div>
              <div className={`flex items-center gap-2 rounded-full ${st.pill} pl-2.5 pr-3 py-1 flex-none`}>
                <div className={`flex h-2 w-2 flex-none items-start rounded-full ${st.dot}`} />
                <span className={`text-body-bold font-body-bold ${st.text}`}>{st.label}</span>
              </div>
              <div className="flex flex-col items-start gap-1 grow-[2] shrink-0 basis-[360px] mobile:shrink mobile:w-full mobile:basis-auto">
                <div className="flex h-7 w-full flex-none gap-[3px] items-stretch shrink">
                  {s.days.map((d, i) => (
                    <div key={i} className={`flex grow shrink-0 basis-0 items-start rounded-sm ${dayClass[d]} h-full`} />
                  ))}
                </div>
                <div className="flex w-full items-center justify-between">
                  <span className="text-caption font-caption text-subtext-color">{dataHealth.stripStart}</span>
                  <span className="text-caption font-caption text-subtext-color">{s.coverage}</span>
                  <span className="text-caption font-caption text-subtext-color">{dataHealth.stripEnd}</span>
                </div>
              </div>
            </div>
          );
        })}
        <div className="flex w-full flex-wrap items-center gap-4 py-3">
          {[
            ["Complete", dayClass.complete],
            ["Partial or late", dayClass.partial],
            ["Missing", dayClass.missing],
            ["Nothing due", dayClass.none],
          ].map(([label, swatch]) => (
            <div key={label} className="flex items-center gap-1.5">
              <div className={`flex h-2.5 w-2.5 flex-none items-start rounded-sm ${swatch}`} />
              <span className="text-caption font-caption text-subtext-color">{label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex w-full max-w-[1280px] items-start gap-4 mobile:flex-col mobile:gap-3">
        <div className="flex flex-col items-start gap-2.5 rounded-2xl border border-solid border-neutral-border bg-card px-5 py-5 grow-[3] shrink-0 basis-0 self-stretch">
          <span className="text-heading-3 font-heading-3 text-default-font">{centres.title}</span>
          <span className="text-caption font-caption text-subtext-color">{centres.note}</span>
          <div
            tabIndex={0}
            role="region"
            aria-label={`${centres.title}, chart`}
            className="flex w-full flex-col items-start overflow-x-auto"
          >
            {/* No minimum width: the bars shrink to fit a phone, with their scale in view. */}
            <div className="flex w-full flex-col items-start gap-1">
              <div className="flex w-full flex-col items-start relative">
                <svg
                  className="text-body font-body text-default-font h-auto w-full aspect-[600/164]"
                  width="1em"
                  height="1em"
                  viewBox="0 0 600 164"
                >
                  {/* All centres */}
                  <path
                    d="M30 20 L596 20"
                    fill="rgb(0 0 0)"
                    stroke="rgb(47 125 74)"
                    strokeWidth="1"
                    strokeLinecap="butt"
                    strokeLinejoin="miter"
                  />
                  <path
                    style={{ stroke: "var(--fp-axis)" }}
                    d="M30 160 L596 160"
                    fill="rgb(0 0 0)"
                    strokeWidth="1"
                    strokeLinecap="butt"
                    strokeLinejoin="miter"
                  />
                  {centres.days.map((d) => (
                    <rect
                      key={d.x}
                      x={d.x}
                      y={160 - d.height}
                      width="14"
                      height={d.height}
                      rx={d.missing ? 1 : 3}
                      ry={d.missing ? 1 : 3}
                      fill={d.missing ? "rgb(221 106 80)" : "rgb(169 191 224)"}
                    />
                  ))}
                </svg>
                <span className="text-caption font-caption text-subtext-color absolute left-0 top-[6.7%]">
                  {centres.total}
                </span>
              </div>
              <div className="flex w-full items-center justify-between pl-[6%]">
                <span className="text-caption font-caption text-subtext-color">{centres.start}</span>
                <span className="text-caption font-caption text-subtext-color">{centres.end}</span>
              </div>
            </div>
          </div>
        </div>
        <div className="flex flex-col items-start rounded-2xl border border-solid border-neutral-border bg-card px-5 py-5 grow-[2] shrink-0 basis-0 self-stretch">
          <span className="text-heading-3 font-heading-3 text-default-font pb-2.5">Missing or late days</span>
          {gaps.length === 0 && (
            <span className="w-full border-t border-solid border-line-soft py-2.5 text-body font-body text-subtext-color">
              None in the last 30 days.
            </span>
          )}
          {gaps.map((g) => (
            <div
              key={g.title}
              className="flex w-full flex-col items-start gap-0.5 border-t border-solid border-line-soft py-2.5"
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-body-bold font-body-bold text-default-font">{g.title}</span>
                <span className={`text-caption font-caption ${gapTone[g.tone]}`}>{g.status}</span>
              </div>
              <span className="text-body font-body text-subtext-color">{g.detail}</span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
