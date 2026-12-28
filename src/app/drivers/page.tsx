// Built from the Subframe page "Drivers". All figures are sample data, in src/data/drivers.ts.
// With FOODPULSE_DATA=pipeline, the page is built from the latest nowcast in pipeline-data/
// instead (src/lib/pipeline/drivers.ts).
import { Fragment } from "react";
import Link from "next/link";
import type { Metadata } from "next";

import { drivers as sampleDrivers, type DriversData, type RowTone, type Tone } from "@/data/drivers";
import { buildDrivers } from "@/lib/pipeline/drivers";
import { pipelineData } from "@/lib/pipeline/load";
import { dataMode } from "@/lib/pipeline/mode";

export const metadata: Metadata = {
  title: "Drivers",
  description: "Which food items are pushing this month's inflation up or down.",
  alternates: { canonical: "/drivers" },
};

const toneText: Record<RowTone, string> = { up: "text-error-500", down: "text-down", flat: "text-subtext-color" };
const toneBar: Record<RowTone, string> = { up: "bg-error-500", down: "bg-down", flat: "bg-neutral-300" };
const toneFill: Record<Tone, string> = { up: "var(--fp-up)", down: "var(--fp-down)" };

/** Waterfall bars sit in fixed slots: 58 wide, one every 90 from x = 52. */
const slotX = (i: number) => 52 + i * 90;
/** Value labels line up with their slot, as a percentage of the 760-wide chart. */
const slotLeft = (i: number) => `${((slotX(i) / 760) * 100).toFixed(1)}%`;

/** Price changes are red when rising, blue when falling, grey when there is no figure. */
function changeText(value: string) {
  if (value.startsWith("+")) return "text-error-500";
  if (value.startsWith("−")) return "text-down";
  return "text-subtext-color";
}

/** Contribution bars start at the zero line (30% along the track): rises go right, falls go left. */
function barPosition(tone: RowTone, width: number) {
  return { left: `${tone === "up" ? 30 : (30 - width).toFixed(1)}%`, width: `${width}%` };
}

const cell = "grow shrink-0 basis-0 text-body font-body";

export default function DriversPage() {
  const drivers = dataMode() === "pipeline" ? buildDrivers(pipelineData()) : sampleDrivers;

  return (
    <>
      <div className="flex w-full max-w-[1280px] flex-wrap items-end justify-between px-1 pt-4 gap-4 mobile:pt-2">
        <div className="flex max-w-[720px] flex-col items-start gap-2">
          <h1 className="text-heading-1 font-heading-1 text-default-font mobile:text-heading-2 mobile:font-heading-2">
            Drivers
          </h1>
          <p className="text-body font-body text-subtext-color">
            Which items moved the food index this month. Each step is one item&#39;s contribution in percentage points,
            and the steps add up to the nowcast.
          </p>
        </div>
        {drivers && (
          <div className="flex flex-col items-start gap-1 mobile:w-full">
            <span className="text-caption font-caption text-subtext-color">Month</span>
            <div className="flex h-11 w-[260px] flex-none items-center justify-between rounded-xl border border-solid border-neutral-300 bg-card px-3.5 shrink mobile:w-full">
              <span className="text-body font-body text-default-font">{drivers.monthLabel}</span>
              <svg
                className="font-sans text-[16px] font-[400] leading-[24px] text-default-font"
                width="1em"
                height="1em"
                viewBox="0 0 16 16"
              >
                <path
                  style={{ stroke: "var(--fp-ink)" }}
                  d="m4 6 4 4 4-4"
                  fill="none"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>
        )}
      </div>

      {drivers ? <Breakdown drivers={drivers} /> : <NoNowcast />}
    </>
  );
}

/** The waterfall and the table, for a month with a nowcast. */
function Breakdown({ drivers }: { drivers: DriversData }) {
  const { waterfall } = drivers;
  const totalIndex = waterfall.steps.length;
  const showArrivals = drivers.items.some((item) => item.arrivals !== undefined);

  return (
    <>
      <div className="flex w-full max-w-[1280px] flex-col items-start gap-3 rounded-2xl border border-solid border-neutral-border bg-card px-5 py-5">
        <div className="flex w-full flex-wrap justify-between items-baseline gap-3">
          <span className="text-heading-3 font-heading-3 text-default-font">
            How {drivers.month}&#39;s {drivers.nowcast} adds up
          </span>
          <span className="text-caption font-caption text-subtext-color">Food index, month on month, pp</span>
        </div>
        <div
          tabIndex={0}
          role="region"
          aria-label="Contributions to the food index, chart"
          className="flex w-full flex-col items-start overflow-x-auto"
        >
          <div className="flex w-full min-w-[640px] flex-col items-start gap-1">
            <div className="flex w-full flex-col items-start relative">
              <svg
                className="text-body font-body text-default-font h-auto w-full aspect-[760/262]"
                width="1em"
                height="1em"
                viewBox="0 0 760 262"
              >
                {waterfall.yLabels.map(({ y, zero }) => (
                  <path
                    key={y}
                    style={{ stroke: zero ? "var(--fp-axis)" : "var(--fp-grid)" }}
                    d={`M36 ${y} L756 ${y}`}
                    fill="rgb(0 0 0)"
                    strokeWidth="1"
                    strokeLinecap="butt"
                    strokeLinejoin="miter"
                  />
                ))}
                {waterfall.steps.map((s, i) => (
                  <Fragment key={s.label}>
                    <rect
                      style={{ fill: toneFill[s.tone] }}
                      x={slotX(i)}
                      y={s.y}
                      width="58"
                      height={s.height}
                      rx="6"
                      ry="6"
                    />
                    {/* Connector to the next bar */}
                    <path
                      style={{ stroke: "var(--fp-axis)" }}
                      d={`M${slotX(i) + 58} ${s.connectorY} L${slotX(i + 1)} ${s.connectorY}`}
                      fill="rgb(0 0 0)"
                      strokeWidth="1"
                      strokeLinecap="butt"
                      strokeLinejoin="miter"
                    />
                  </Fragment>
                ))}
                <rect
                  x={slotX(totalIndex)}
                  y={waterfall.total.y}
                  width="58"
                  height={waterfall.total.height}
                  rx="6"
                  ry="6"
                  fill="rgb(47 125 74)"
                />
              </svg>
              {waterfall.yLabels.map((l) => (
                <span
                  key={l.label}
                  className="text-caption font-caption text-subtext-color absolute left-0"
                  style={{ top: l.top }}
                >
                  {l.label}
                </span>
              ))}
              {waterfall.steps.map((s, i) => (
                <span
                  key={s.label}
                  className={`text-caption-bold font-caption-bold ${toneText[s.tone]} text-center absolute w-[7.6%]`}
                  style={{ left: slotLeft(i), top: `${s.labelTop}%` }}
                >
                  {s.value}
                </span>
              ))}
              <span
                className="text-caption-bold font-caption-bold text-brand-700 text-center absolute w-[7.6%]"
                style={{ left: slotLeft(totalIndex), top: `${waterfall.total.labelTop}%` }}
              >
                {waterfall.total.value}
              </span>
            </div>
            <div className="flex w-full items-start pl-[4.7%] pr-[0.5%]">
              {waterfall.steps.map((s) => (
                <span key={s.label} className="grow shrink-0 basis-0 text-body font-body text-default-font text-center">
                  {s.label}
                </span>
              ))}
              <span className="grow shrink-0 basis-0 text-body-bold font-body-bold text-brand-700 text-center">
                Nowcast
              </span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <div className="flex items-center gap-1.5">
            <div className="flex h-3 w-3 flex-none items-start rounded-sm bg-error-500" />
            <span className="text-caption font-caption text-subtext-color">Pushed prices up</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="flex h-3 w-3 flex-none items-start rounded-sm bg-down" />
            <span className="text-caption font-caption text-subtext-color">Pulled prices down</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="flex h-3 w-3 flex-none items-start rounded-sm bg-brand-600" />
            <span className="text-caption font-caption text-subtext-color">Nowcast</span>
          </div>
          <span className="text-caption font-caption text-subtext-color">{drivers.otherItemsNote}</span>
        </div>
      </div>

      <div className="flex w-full max-w-[1280px] flex-col items-start gap-2 rounded-2xl border border-solid border-neutral-border bg-card px-5 py-5">
        <span className="text-heading-3 font-heading-3 text-default-font">Items with a daily price feed</span>
        <span className="text-caption font-caption text-subtext-color">{drivers.tableNote}</span>
        <div className="flex w-full flex-col items-start overflow-x-auto">
          <div className="flex w-full min-w-[820px] flex-col items-start">
            <div className="flex w-full items-center gap-3 py-2">
              <span className="w-[140px] flex-none text-body font-body text-subtext-color">Item</span>
              {["Weight in food", "Retail price", "Mandi price", ...(showArrivals ? ["Arrivals"] : [])].map((h) => (
                <span key={h} className={`${cell} text-subtext-color text-right`}>
                  {h}
                </span>
              ))}
              <span className="w-60 flex-none text-body font-body text-subtext-color pl-3">Contribution, pp</span>
            </div>
            {drivers.items.map((item) => (
              <div
                key={item.name}
                className="flex w-full items-center gap-3 border-t border-solid border-neutral-border py-2.5"
              >
                {item.slug ? (
                  <Link
                    href={`/drivers/${item.slug}`}
                    className="w-[140px] flex-none text-body-bold font-body-bold text-brand-700 underline hover:no-underline"
                  >
                    {item.name}
                  </Link>
                ) : (
                  <span className="w-[140px] flex-none text-body-bold font-body-bold text-brand-700">{item.name}</span>
                )}
                <span className={`${cell} text-subtext-color text-right`}>{item.weight}</span>
                <span className={`${cell} ${changeText(item.retail)} text-right`}>{item.retail}</span>
                <span className={`${cell} ${changeText(item.mandi)} text-right`}>{item.mandi}</span>
                {showArrivals && <span className={`${cell} text-subtext-color text-right`}>{item.arrivals}</span>}
                <div className="flex w-60 flex-none items-center gap-2.5 pl-3">
                  <div className="flex h-2 grow shrink-0 basis-0 items-start rounded-full bg-neutral-100 relative">
                    <div className="flex w-px flex-none items-start bg-neutral-300 absolute left-[30%] -top-1 -bottom-1 shrink" />
                    <div
                      className={`flex items-start rounded-full ${toneBar[item.tone]} absolute top-0 bottom-0`}
                      style={barPosition(item.tone, item.width)}
                    />
                  </div>
                  <span className={`w-12 flex-none text-body-bold font-body-bold ${toneText[item.tone]} text-right`}>
                    {item.contribution}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

function NoNowcast() {
  return (
    <div className="flex w-full max-w-[1280px] flex-col items-start gap-2 rounded-2xl border border-solid border-neutral-border bg-card px-5 py-5">
      <span className="text-heading-3 font-heading-3 text-default-font">No nowcast yet</span>
      <span className="text-body font-body text-subtext-color">The breakdown appears with the first nowcast.</span>
    </div>
  );
}
