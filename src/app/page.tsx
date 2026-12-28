// Built from the Subframe page "Home". All figures are sample data, in src/data/home.ts.
// With FOODPULSE_DATA=pipeline, the page is built from pipeline-data/ instead
// (src/lib/pipeline/home.ts).
import Link from "next/link";
import { Countdown } from "@/components/fp/countdown";
import { Button } from "@/components/ui/button";
import { home as sampleHome, type ChartMonth, type HomeData, type Tone } from "@/data/home";
import { buildHome } from "@/lib/pipeline/home";
import { pipelineData } from "@/lib/pipeline/load";
import { dataMode } from "@/lib/pipeline/mode";

type BarTone = Tone | "flat";

const toneText: Record<BarTone, string> = { up: "text-error-500", down: "text-down", flat: "text-subtext-color" };
const toneBar: Record<BarTone, string> = { up: "bg-error-500", down: "bg-down", flat: "bg-neutral-300" };

/** "M x y L x y …" through each month's official value. */
const officialPath = (months: ChartMonth[]) =>
  months.length ? "M" + months.map((m) => `${m.x} ${m.officialY}`).join(" L") : "";

/** The months that have a nowcast to draw. */
const withNowcast = (months: ChartMonth[]) =>
  months.filter((m): m is ChartMonth & { nowcastY: number } => m.nowcastY !== null);

export default function HomePage() {
  const home = dataMode() === "pipeline" ? buildHome(pipelineData()) : sampleHome;
  return home ? <Nowcast home={home} /> : <NoNowcast />;
}

function Nowcast({ home }: { home: HomeData }) {
  const { gauge, heroChart, chart } = home;
  return (
    <>
      <section className="flex w-full max-w-[1280px] flex-col items-start overflow-hidden rounded-[28px] bg-hero relative mobile:rounded-xl">
        <div className="flex items-start absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.07)_1px,transparent_1px)] bg-[length:22px_22px]" />
        <div className="flex h-[900px] w-[900px] flex-none items-start rounded-full absolute -right-60 -top-[420px] bg-[radial-gradient(circle,rgba(87,160,108,0.34)_0%,rgba(87,160,108,0)_62%)] shrink mobile:h-[520px] mobile:w-[520px] mobile:-right-64 mobile:-top-64 mobile:shrink" />
        <svg
          className="text-body font-body text-default-font absolute bottom-0 left-0 h-[200px] w-full mobile:h-[120px]"
          width="1em"
          height="1em"
          viewBox="0 0 1280 200"
          preserveAspectRatio="none"
        >
          <path d={home.heroTrace.area} fill="rgb(87 160 108 / 0.16)" />
          <path
            d={home.heroTrace.line}
            fill="none"
            stroke="rgb(134 191 150)"
            strokeWidth="2"
            strokeLinecap="butt"
            strokeLinejoin="miter"
          />
        </svg>
        <div className="flex w-full items-center gap-10 px-12 pt-12 pb-[120px] relative mobile:flex-col mobile:items-start mobile:gap-4 mobile:px-5 mobile:pt-6 mobile:pb-[72px]">
          <div className="flex grow shrink-0 basis-0 flex-col items-start gap-4 mobile:grow-0 mobile:basis-auto">
            <div className="hidden w-full items-start justify-between gap-3 mobile:flex">
              <h1 className="grow shrink-0 basis-0 font-sans text-[28px] font-[400] leading-[34px] tracking-[-0.01em] text-white">
                {home.headline}
              </h1>
            </div>
            <h1 className="font-sans text-[144px] font-[300] leading-[130px] tracking-[-0.045em] text-white mobile:hidden">
              {home.nowcast}
            </h1>
            <p className="max-w-[560px] font-sans text-[26px] font-[300] leading-[34px] text-[#d8ebdd] mobile:text-[17px] mobile:leading-[25px] mobile:tracking-normal">
              India&#39;s food inflation for {home.monthLabel}, estimated from daily prices {home.pricesFrom} before
              MoSPI publishes.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1 mobile:hidden">
              <Button asChild variant="light" size="lg" className="flex-none">
                <Link href="/track-record">See the track record</Link>
              </Button>
              <Button asChild variant="outlineLight" size="lg" className="flex-none">
                <Link href="/method">How it works</Link>
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-7 pt-2 mobile:hidden">
              <span className="text-body font-body text-[#b4d8be]">{home.likelyRange} likely range</span>
              <span className="text-body font-body text-[#b4d8be]">{home.yearOnYear} year on year</span>
            </div>
          </div>

          {/* Phone gauge */}
          <div className="hidden flex-col items-start gap-2 rounded-[20px] border border-solid border-[#ffffff1f] bg-[#ffffff0f] px-3 pt-3.5 pb-3 w-full mobile:flex">
            <svg
              className="text-body font-body text-default-font h-auto w-full aspect-[300/160]"
              width="1em"
              height="1em"
              viewBox="0 0 300 160"
            >
              <path
                d={gauge.falling}
                fill="none"
                stroke="rgb(91 143 199 / 0.5)"
                strokeWidth="20"
                strokeLinecap="butt"
                strokeLinejoin="miter"
              />
              <path
                d={gauge.rising}
                fill="none"
                stroke="rgb(221 106 80 / 0.5)"
                strokeWidth="20"
                strokeLinecap="butt"
                strokeLinejoin="miter"
              />
              <path
                d={gauge.likelyRange}
                fill="none"
                stroke="rgb(134 191 150)"
                strokeWidth="20"
                strokeLinecap="butt"
                strokeLinejoin="miter"
              />
              <path
                d={gauge.needle}
                fill="rgb(0 0 0)"
                stroke="rgb(255 255 255)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="miter"
              />
              <ellipse cx="150" cy="150" rx="8" ry="8" fill="rgb(255 255 255)" />
              <ellipse
                style={{ fill: "var(--fp-card)" }}
                cx={gauge.marker[0]}
                cy={gauge.marker[1]}
                rx="11"
                ry="11"
                stroke="rgb(47 125 74)"
                strokeWidth="4"
                strokeLinecap="butt"
                strokeLinejoin="miter"
              />
            </svg>
            <div className="flex w-full items-center justify-between px-1.5">
              {gauge.ticks.map((t) => (
                <span key={t} className="text-caption font-caption text-[#d8ebdd]">
                  {t}
                </span>
              ))}
            </div>
            <div className="flex w-full flex-wrap items-center justify-between px-1.5 pt-1 gap-3">
              <div className="flex items-center gap-3.5">
                {[
                  ["Falling", "bg-[#5b8fc7]"],
                  ["Rising", "bg-[#dd6a50]"],
                  ["Likely range", "bg-[#86bf96]"],
                ].map(([label, swatch]) => (
                  <div key={label} className="flex items-center gap-1.5">
                    <div className={`flex h-2 w-3.5 flex-none items-start rounded-full ${swatch}`} />
                    <span className="text-body font-body text-[#d8ebdd]">{label}</span>
                  </div>
                ))}
              </div>
              <span className="text-body font-body text-white">{home.yearOnYear} year on year</span>
            </div>
          </div>

          <div className="flex h-[430px] w-[440px] flex-none flex-col items-start relative mobile:w-full mobile:gap-3 mobile:h-auto">
            <div className="flex flex-col items-start gap-2 rounded-[22px] bg-card px-5 py-5 shadow-[0px_30px_60px_-20px_#0000008c] absolute left-5 right-0 top-14 mobile:w-full mobile:flex-none mobile:rounded-[18px] mobile:px-4 mobile:py-3.5 mobile:static">
              <div className="flex w-full items-center justify-between">
                <span className="text-body-bold font-body-bold text-default-font">Nowcast vs official</span>
                <span className="text-caption font-caption text-subtext-color">{home.year}, month on month</span>
              </div>
              <svg
                className="text-body font-body text-default-font h-auto w-full aspect-[400/150]"
                width="1em"
                height="1em"
                viewBox="0 0 400 150"
              >
                <path
                  style={{ stroke: "var(--fp-line)" }}
                  d={`M0 ${heroChart.zeroY} L400 ${heroChart.zeroY}`}
                  fill="rgb(0 0 0)"
                  strokeWidth="1"
                  strokeLinecap="butt"
                  strokeLinejoin="miter"
                />
                <path
                  style={{ stroke: "var(--fp-ink)" }}
                  d={officialPath(heroChart.months)}
                  fill="none"
                  strokeWidth="2"
                  strokeLinecap="butt"
                  strokeLinejoin="miter"
                />
                {withNowcast(heroChart.months).map((m) => (
                  <ellipse
                    key={m.x}
                    style={{ fill: "var(--fp-card)" }}
                    cx={m.x}
                    cy={m.nowcastY}
                    rx="3.5"
                    ry="3.5"
                    stroke="rgb(47 125 74)"
                    strokeWidth="2"
                    strokeLinecap="butt"
                    strokeLinejoin="miter"
                  />
                ))}
                <ellipse
                  cx={heroChart.live[0]}
                  cy={heroChart.live[1]}
                  rx="5.5"
                  ry="5.5"
                  fill="rgb(47 125 74)"
                  stroke="rgb(47 125 74)"
                  strokeWidth="2"
                  strokeLinecap="butt"
                  strokeLinejoin="miter"
                />
              </svg>
              <div className="flex w-full items-center justify-between border-t border-solid border-line-soft pt-3">
                <span className="text-body font-body text-subtext-color mobile:hidden">{home.lastMonth}</span>
                <span className="whitespace-nowrap text-body font-body text-default-font">
                  Predicted {heroChart.predicted}
                </span>
                <span className="whitespace-nowrap text-body font-body text-default-font">
                  Official {heroChart.official}
                </span>
              </div>
            </div>
            <div className="fp-light flex flex-col items-start rounded-[18px] bg-[#e9f5ec] px-4 py-3 shadow-[0px_20px_40px_-18px_#00000080] absolute -right-2 top-0 mobile:w-full mobile:flex-none mobile:flex-row mobile:items-center mobile:justify-between mobile:static">
              <span className="text-caption font-caption text-brand-700">MoSPI publishes in</span>
              <span className="font-sans text-[26px] font-[400] leading-[32px] tracking-[-0.02em] text-[#0f2418] mobile:text-heading-3 mobile:font-heading-3">
                {home.countdownTo ? <Countdown to={home.countdownTo} initial={home.countdown} /> : home.countdown}
              </span>
            </div>
            {home.movers.map((m, i) => (
              <MoverCard key={m.name} {...m} position={moverPositions[i] ?? ""} />
            ))}
          </div>
          <Button asChild variant="light" size="lg" className="hidden w-full mobile:flex">
            <Link href="/track-record">See the track record</Link>
          </Button>
        </div>
      </section>

      <div className="w-full max-w-[1280px] gap-4 grid grid-cols-4 items-stretch mobile:gap-2.5 mobile:grid-cols-2 mobile:items-stretch">
        {home.stats.map((s) => (
          <div
            key={s.label}
            className="flex flex-col items-start gap-2.5 rounded-2xl border border-solid border-neutral-border bg-card px-5 py-4 mobile:px-3.5 mobile:py-3.5"
          >
            <span className="text-body font-body text-subtext-color">{s.label}</span>
            <div className="flex w-full items-end justify-between gap-3 mobile:flex-col mobile:items-start">
              <span className="text-metric font-metric text-default-font mobile:text-heading-2 mobile:font-heading-2">
                {s.value}
              </span>
              <div className="flex h-10 items-end gap-[3px] mobile:h-7 mobile:shrink">
                {s.bars.map((b, i) => (
                  <div
                    key={i}
                    className={`flex w-1.5 flex-none items-start rounded-sm ${b.className}`}
                    style={{ height: `${b.height}%` }}
                  />
                ))}
              </div>
            </div>
            <span
              className={`text-caption font-caption ${s.noteTone === "good" ? "text-brand-700" : "text-subtext-color"}`}
            >
              {s.note}
            </span>
          </div>
        ))}
      </div>

      <div className="flex w-full max-w-[1280px] gap-4 items-stretch mobile:flex-col mobile:gap-3">
        <div className="flex grow shrink-0 basis-0 flex-col items-start gap-3 self-stretch rounded-2xl border border-solid border-neutral-border bg-card px-6 py-5 mobile:px-4 mobile:py-4">
          <div className="flex w-full items-start justify-between gap-3 mobile:flex-col">
            <div className="flex flex-col items-start">
              <span className="text-heading-3 font-heading-3 text-default-font">
                Nowcast vs official CPI food, month on month
              </span>
              <span className="text-caption font-caption text-subtext-color">{chart.note}</span>
            </div>
            <div className="flex items-center rounded-full bg-neutral-100 px-[3px] py-[3px]">
              <div className="flex items-center rounded-full px-3.5 py-1.5">
                <span className="text-caption font-caption text-default-font">6M</span>
              </div>
              <div className="flex items-center rounded-full bg-card px-3.5 py-1.5">
                <span className="text-caption-bold font-caption-bold text-default-font">12M</span>
              </div>
              <div className="flex items-center rounded-full px-3.5 py-1.5">
                <span className="text-caption font-caption text-default-font">All</span>
              </div>
            </div>
          </div>
          <div className="flex w-full flex-col items-start relative">
            <svg
              className="text-body font-body text-default-font h-auto w-full aspect-[760/250]"
              width="1em"
              height="1em"
              viewBox="0 0 760 250"
            >
              {chart.grid.map(({ y, zero }) => (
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
              {/* Area under the official line, down to the bottom of the chart */}
              {chart.months.length > 0 && (
                <path
                  style={{ fill: "color-mix(in srgb, var(--fp-hatch) 45%, transparent)" }}
                  d={`M${chart.months[0].x} ${areaBottom(chart)} L${officialPath(chart.months).slice(1)} L${chart.months[chart.months.length - 1].x} ${areaBottom(chart)} Z`}
                />
              )}
              <path
                style={{ stroke: "var(--fp-ink)" }}
                d={officialPath(chart.months)}
                fill="none"
                strokeWidth="2"
                strokeLinecap="butt"
                strokeLinejoin="miter"
              />
              {withNowcast(chart.months).map((m) => (
                <ellipse
                  key={m.x}
                  style={{ fill: "var(--fp-card)" }}
                  cx={m.x}
                  cy={m.nowcastY}
                  rx="4"
                  ry="4"
                  stroke="rgb(47 125 74)"
                  strokeWidth="2"
                  strokeLinecap="butt"
                  strokeLinejoin="miter"
                />
              ))}
              <ellipse
                cx={chart.live[0]}
                cy={chart.live[1]}
                rx="6"
                ry="6"
                fill="rgb(47 125 74)"
                stroke="rgb(47 125 74)"
                strokeWidth="2"
                strokeLinecap="butt"
                strokeLinejoin="miter"
              />
            </svg>
            {chart.yLabels.map((l) => (
              <span
                key={l.label}
                className="text-caption font-caption text-subtext-color absolute left-0"
                style={{ top: l.top }}
              >
                {l.label}
              </span>
            ))}
          </div>
          <div className="flex w-full items-center justify-between pl-[5%]">
            {chart.xLabels.map((label, i) => (
              <span
                key={label}
                className={
                  i === chart.xLabels.length - 1
                    ? "text-caption-bold font-caption-bold text-brand-700"
                    : "text-caption font-caption text-subtext-color"
                }
              >
                {label}
              </span>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <div className="flex items-center gap-1.5">
              <div className="flex h-0.5 w-4 flex-none items-start bg-neutral-900" />
              <span className="text-caption font-caption text-subtext-color">Official, MoSPI</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="flex h-2.5 w-2.5 flex-none items-start rounded-full border-2 border-solid border-brand-600" />
              <span className="text-caption font-caption text-subtext-color">Backtest nowcast</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="flex h-2.5 w-2.5 flex-none items-start rounded-full bg-brand-600" />
              <span className="text-caption font-caption text-subtext-color">{chart.liveLabel ?? "Live nowcast"}</span>
            </div>
          </div>
        </div>

        <div className="flex w-[380px] flex-none flex-col items-start gap-3 rounded-2xl border border-solid border-neutral-border bg-card px-6 py-5 mobile:w-full mobile:flex-none mobile:px-4 mobile:py-4">
          <div className="flex flex-col items-start">
            <span className="text-heading-3 font-heading-3 text-default-font">What moved {home.month}</span>
            <span className="text-caption font-caption text-subtext-color">
              Contribution to the food index, percentage points
            </span>
          </div>
          {home.contributions.map((c) => (
            <div key={c.label} className="flex w-full items-center gap-2.5">
              <span className="w-24 flex-none text-body font-body text-default-font">{c.label}</span>
              <div className="flex h-2.5 grow shrink-0 basis-0 items-start rounded-full bg-neutral-100 relative">
                <div className="flex w-px flex-none items-start bg-neutral-300 absolute left-[30%] -top-1 -bottom-1 shrink" />
                <div
                  className={`flex items-start rounded-full ${toneBar[c.tone]} absolute top-0 bottom-0`}
                  style={barPosition(c.tone, c.width)}
                />
              </div>
              <span className={`w-12 flex-none text-body-bold font-body-bold ${toneText[c.tone]} text-right`}>
                {c.value}
              </span>
            </div>
          ))}
          <Button asChild variant="link" size="default" className="mt-auto px-0">
            <Link href="/drivers">Open Drivers</Link>
          </Button>
        </div>
      </div>
    </>
  );
}

/** Contribution bars start at the zero line (30% along the track): rises go right, falls go left. */
function barPosition(tone: BarTone, width: number) {
  return { left: `${tone === "down" ? (30 - width).toFixed(1) : 30}%`, width: `${width}%` };
}

/** The shading under the official line stops 8 below the lowest grid line. */
function areaBottom(chart: HomeData["chart"]) {
  return Math.max(...chart.grid.map((g) => g.y)) + 8;
}

/** Before the first nowcast (pipeline-data/ with no nowcast in it). */
function NoNowcast() {
  return (
    <section className="flex w-full max-w-[1280px] flex-col items-start gap-2 rounded-2xl border border-solid border-neutral-border bg-card px-5 py-5">
      <h1 className="text-heading-2 font-heading-2 text-default-font">No nowcast yet</h1>
      <p className="text-body font-body text-subtext-color">
        India&#39;s food inflation nowcast appears here with the first run.
      </p>
      <Button asChild variant="link" size="default" className="px-0">
        <Link href="/track-record">See the backtest</Link>
      </Button>
    </section>
  );
}

/** Where each floating price card sits beside the hero chart. */
const moverPositions = ["absolute -left-6 top-[300px]", "absolute left-[200px] top-[356px]"];

const moverTone = {
  up: { box: "bg-error-50", fill: "var(--fp-up)", arrow: "m8 3 5.5 8h-11Z" },
  down: { box: "bg-down-bg", fill: "var(--fp-down)", arrow: "m8 13 5.5-8h-11Z" },
} as const;

function MoverCard({
  name,
  change,
  tone,
  spark,
  position,
}: HomeData["movers"][number] & { position: string }) {
  const t = moverTone[tone];
  return (
    <div
      className={`flex w-[196px] items-center gap-2.5 rounded-2xl bg-card px-3 py-2.5 shadow-[0px_20px_40px_-18px_#00000080] ${position} mobile:hidden`}
    >
      <div className={`flex h-[34px] w-[34px] flex-none items-center justify-center rounded-[10px] ${t.box}`}>
        <svg
          className="font-sans text-[16px] font-[400] leading-[24px] text-default-font"
          width="1em"
          height="1em"
          viewBox="0 0 16 16"
        >
          <path style={{ fill: t.fill }} d={t.arrow} />
        </svg>
      </div>
      <div className="flex grow shrink-0 basis-0 flex-col items-start">
        <div className="flex w-full items-center justify-between">
          <span className="text-body-bold font-body-bold text-default-font">{name}</span>
          <span className={`text-body-bold font-body-bold ${toneText[tone]}`}>{change}</span>
        </div>
        <svg
          className="text-body font-body text-default-font h-[18px] w-full"
          width="1em"
          height="1em"
          viewBox="0 0 100 20"
          preserveAspectRatio="none"
        >
          <path
            style={{ stroke: t.fill }}
            d={spark}
            fill="none"
            strokeWidth="1.6"
            strokeLinecap="butt"
            strokeLinejoin="miter"
          />
        </svg>
      </div>
    </div>
  );
}
