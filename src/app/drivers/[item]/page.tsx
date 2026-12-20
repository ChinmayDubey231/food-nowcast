// Built from the Subframe page "Item: Tomato". All figures are sample data.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Card, CardTitle, LegendItem, MeterRow, RangeTabs, StatCard } from "@/components/fp/cards";
import { items } from "@/data/items";

type Props = { params: Promise<{ item: string }> };

export function generateStaticParams() {
  return Object.keys(items).map((item) => ({ item }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = items[(await params).item];
  if (!data) return {};
  return {
    title: `${data.name} prices`,
    description: `Daily retail and mandi prices for ${data.name.toLowerCase()} against its CPI item index.`,
    alternates: { canonical: `/drivers/${data.slug}` },
  };
}

const MONTHS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

export default async function ItemPage({ params }: Props) {
  const data = items[(await params).item];
  if (!data) notFound();

  return (
    <>
      <div className="flex w-full max-w-[1280px] flex-wrap items-end justify-between gap-4 px-1 pt-3 mobile:pt-2">
        <div className="flex flex-col items-start gap-1.5">
          <Link href="/drivers" className="text-body text-brand-700 underline hover:no-underline">
            Drivers
          </Link>
          <h1 className="text-heading-1 text-default-font mobile:text-heading-2">{data.name}</h1>
          <p className="text-body text-subtext-color">
            Daily retail and mandi prices against the CPI item index. Weight in food: {data.weightInFood}.
          </p>
        </div>
        <label className="flex flex-col items-start gap-1 mobile:w-full">
          <span className="text-caption text-subtext-color">Item</span>
          <select
            defaultValue={data.slug}
            className="h-11 w-[200px] rounded-xl border border-solid border-neutral-300 bg-card px-3.5 text-body text-default-font mobile:w-full"
          >
            {Object.values(items).map((i) => (
              <option key={i.slug} value={i.slug}>
                {i.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid w-full max-w-[1280px] grid-cols-4 items-stretch gap-4 mobile:grid-cols-2 mobile:gap-2.5">
        {data.stats.map((s) => (
          <StatCard key={s.label} {...s} />
        ))}
      </div>

      <Card className="max-w-[1280px]">
        <div className="flex w-full flex-wrap items-start justify-between gap-3">
          <CardTitle
            title="Daily prices, last 60 days"
            note="All-India median, rupees per kg. Mandi prices usually move first."
          />
          <RangeTabs options={["30D", "60D", "1Y"]} selected="60D" />
        </div>
        <div tabIndex={0} role="region" aria-label="Daily prices, chart" className="w-full overflow-x-auto">
          <div className="flex w-full min-w-[640px] flex-col gap-1">
            <div className="relative w-full">
              <svg
                viewBox="0 0 760 220"
                className="aspect-[760/220] h-auto w-full"
                role="img"
                aria-label={`${data.name} retail and mandi prices over the last 60 days, both rising through December`}
              >
                {[54, 94, 134, 174].map((y) => (
                  <path key={y} d={`M40 ${y} L752 ${y}`} style={{ stroke: "var(--fp-grid)" }} strokeWidth="1" />
                ))}
                <path d="M402 10 L402 214" style={{ stroke: "var(--fp-axis-2)" }} strokeWidth="1" />
                <path d={data.daily.retail} fill="none" style={{ stroke: "var(--fp-ink)" }} strokeWidth="2" />
                <path d={data.daily.mandi} fill="none" style={{ stroke: "var(--fp-up)" }} strokeWidth="2" />
              </svg>
              {data.daily.yLabels.map((l) => (
                <span key={l.label} className="absolute left-0 text-caption text-subtext-color" style={{ top: l.top }}>
                  {l.label}
                </span>
              ))}
              <span className="absolute left-[53.7%] top-[2%] text-caption text-subtext-color">1 Dec</span>
            </div>
            <div className="flex w-full items-center justify-between pl-[5.5%]">
              <span className="text-caption text-subtext-color">1 Nov</span>
              <span className="text-caption text-subtext-color">30 Dec</span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-5">
          <LegendItem label="Retail, DoCA" swatchClass="bg-neutral-900" />
          <LegendItem label="Mandi modal, Agmarknet" swatchClass="bg-error-500" />
        </div>
      </Card>

      <div className="flex w-full max-w-[1280px] items-stretch gap-4 mobile:flex-col mobile:gap-3">
        <Card className="shrink-0 grow-[2] basis-0 mobile:w-full mobile:flex-none">
          <CardTitle title="Item index, month on month" />
          <MonthlyBars official={data.monthly.official} nowcast={data.monthly.nowcast} maxAbs={data.monthly.maxAbs} />
          <div className="flex flex-wrap items-center gap-5">
            <LegendItem label="Official" swatchClass="bg-axis" shape="square" />
            <LegendItem
              label="December nowcast"
              swatchClass="border border-solid border-brand-600 bg-good-bg"
              shape="square"
            />
          </div>
        </Card>
        <Card className="shrink-0 grow basis-0 mobile:flex-none">
          <CardTitle title={`Backtest error for ${data.name.toLowerCase()}`} />
          {data.backtest.map((b) => (
            <MeterRow key={b.label} {...b} />
          ))}
          <p className="text-caption text-subtext-color">{data.backtestNote}</p>
        </Card>
      </div>
    </>
  );
}

/** Bars for each month: grey for official months, green outline for the nowcast month. */
function MonthlyBars({ official, nowcast, maxAbs }: { official: number[]; nowcast: number; maxAbs: number }) {
  const zero = 127;
  const scale = 97 / maxAbs;
  const values = [...official, nowcast];
  return (
    <div tabIndex={0} role="region" aria-label="Item index, month on month, chart" className="w-full overflow-x-auto">
      <div className="flex w-full min-w-[480px] flex-col gap-1">
        <div className="relative w-full">
          <svg
            viewBox="0 0 560 200"
            className="aspect-[560/200] h-auto w-full"
            role="img"
            aria-label="Monthly item index changes for 2026, with the December nowcast"
          >
            <path d={`M30 ${zero} L556 ${zero}`} style={{ stroke: "var(--fp-axis)" }} strokeWidth="1" />
            {values.map((v, i) => {
              const h = Math.max(Math.abs(v) * scale, 2);
              const y = v >= 0 ? zero - h : zero;
              const isNowcast = i === values.length - 1;
              return (
                <rect
                  key={i}
                  x={40 + i * 43}
                  y={y}
                  width="28"
                  height={h}
                  rx="4"
                  style={
                    isNowcast
                      ? { fill: "var(--fp-good-bg)", stroke: "#2f7d4a", strokeWidth: 1.5 }
                      : { fill: v >= 0 ? "var(--fp-axis)" : "var(--fp-axis-2)" }
                  }
                >
                  <title>{`${MONTHS[i]}: ${v > 0 ? "+" : ""}${v}%${isNowcast ? " (nowcast)" : ""}`}</title>
                </rect>
              );
            })}
          </svg>
          <span className="absolute left-0 top-[13%] text-caption text-subtext-color">+{maxAbs}%</span>
          <span className="absolute left-0 top-[59%] text-caption text-subtext-color">0</span>
        </div>
        <div className="flex w-full items-center pl-[6.6%] pr-[2.5%]">
          {MONTHS.map((m, i) => (
            <span
              key={i}
              className={
                i === 11
                  ? "flex-1 text-center text-caption-bold text-brand-700"
                  : "flex-1 text-center text-caption text-subtext-color"
              }
            >
              {m}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
