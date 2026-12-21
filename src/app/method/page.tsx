// Built from the Subframe page "Method". All figures are sample data.

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Method",
  description: "How FoodPulse turns daily prices into a CPI food inflation nowcast.",
  alternates: { canonical: "/method" },
};

export default function MethodPage() {
  return (
    <>
<div
        className="flex w-full max-w-[1280px] items-start gap-6 pt-4 mobile:flex-col mobile:gap-3 mobile:pt-2"
      >
        <div
          className="flex w-[260px] flex-none flex-col items-start gap-0.5 px-1 py-1 mobile:w-full mobile:flex-none"
        >
          <span
            className="text-caption font-caption text-subtext-color pb-1.5 pl-3"
          >
            On this page
          </span>
          <div
            className="flex w-full items-center rounded-[10px] bg-card px-3 py-2"
          >
            <span
              className="text-body font-body text-default-font"
            >
              How it works
            </span>
          </div>
          <div
            className="flex w-full items-center rounded-[10px] px-3 py-2 hover:bg-card"
          >
            <span
              className="text-body font-body text-default-font"
            >
              When nowcasts are made
            </span>
          </div>
          <div
            className="flex w-full items-center rounded-[10px] px-3 py-2 hover:bg-card"
          >
            <span
              className="text-body font-body text-default-font"
            >
              Data sources
            </span>
          </div>
          <div
            className="flex w-full items-center rounded-[10px] px-3 py-2 hover:bg-card"
          >
            <span
              className="text-body font-body text-default-font"
            >
              The CPI base change
            </span>
          </div>
          <div
            className="flex w-full items-center rounded-[10px] px-3 py-2 hover:bg-card"
          >
            <span
              className="text-body font-body text-default-font"
            >
              Scoring and honesty rules
            </span>
          </div>
          <div
            className="flex w-full items-center rounded-[10px] px-3 py-2 hover:bg-card"
          >
            <span
              className="text-body font-body text-default-font"
            >
              Known limits
            </span>
          </div>
          <div
            className="flex w-full items-center rounded-[10px] px-3 py-2 hover:bg-card"
          >
            <span
              className="text-body font-body text-default-font"
            >
              Model changes
            </span>
          </div>
        </div>
        <div
          className="flex min-w-0 grow shrink-0 basis-0 flex-col items-start gap-10 mobile:w-full mobile:flex-none rounded-2xl border border-solid border-neutral-border bg-card px-12 py-12 mobile:gap-8 mobile:px-5 mobile:py-6"
        >
          <div
            className="flex max-w-[640px] flex-col items-start gap-2.5"
          >
            <h1
              className="text-heading-1 font-heading-1 text-default-font mobile:text-heading-2 mobile:font-heading-2"
            >
              Method
            </h1>
            <p
              className="font-sans text-[20px] font-[300] leading-[30px] text-ink-2"
            >
              FoodPulse estimates India&#39;s monthly CPI food inflation from
              official daily prices, publishes the estimate before MoSPI&#39;s
              release on the 12th, and scores itself when the official number
              arrives.
            </p>
          </div>
          <div
            className="flex max-w-[640px] flex-col items-start gap-3.5"
          >
            <h2
              className="text-heading-2 font-heading-2 text-default-font"
            >
              How it works
            </h2>
            <div
              className="flex w-full items-start gap-3"
            >
              <span
                className="w-5 flex-none text-body-bold font-body-bold text-brand-700"
              >
                1
              </span>
              <div
                className="flex grow shrink-0 basis-0 flex-col items-start"
              >
                <span
                  className="text-body-bold font-body-bold text-default-font"
                >
                  Collect prices every day.
                </span>
                <span
                  className="text-body font-body text-default-font"
                >
                  Retail prices from the Department of Consumer Affairs, and
                  mandi prices and arrivals from Agmarknet.
                </span>
              </div>
            </div>
            <div
              className="flex w-full items-start gap-3"
            >
              <span
                className="w-5 flex-none text-body-bold font-body-bold text-brand-700"
              >
                2
              </span>
              <div
                className="flex grow shrink-0 basis-0 flex-col items-start"
              >
                <span
                  className="text-body-bold font-body-bold text-default-font"
                >
                  Turn days into a monthly signal.
                </span>
                <span
                  className="text-body font-body text-default-font"
                >
                  For each commodity, take the median across reporting centres,
                  average it over the month, and compare with last month. CPI
                  averages weekly quotes, so the month&#39;s mean is used, not
                  its last day.
                </span>
              </div>
            </div>
            <div
              className="flex w-full items-start gap-3"
            >
              <span
                className="w-5 flex-none text-body-bold font-body-bold text-brand-700"
              >
                3
              </span>
              <div
                className="flex grow shrink-0 basis-0 flex-col items-start"
              >
                <span
                  className="text-body-bold font-body-bold text-default-font"
                >
                  Bridge each item to its CPI index.
                </span>
                <span
                  className="text-body font-body text-default-font"
                >
                  One ridge regression per covered item links its retail change,
                  mandi change and arrivals to the item&#39;s monthly index
                  change, with a dummy for each calendar month.
                </span>
              </div>
            </div>
            <div
              className="flex w-full items-start gap-3"
            >
              <span
                className="w-5 flex-none text-body-bold font-body-bold text-brand-700"
              >
                4
              </span>
              <div
                className="flex grow shrink-0 basis-0 flex-col items-start"
              >
                <span
                  className="text-body-bold font-body-bold text-default-font"
                >
                  Fill in items without daily prices.
                </span>
                <span
                  className="text-body font-body text-default-font"
                >
                  Items like prepared meals and spices use the average change
                  for that calendar month over the last 3 years.
                </span>
              </div>
            </div>
            <div
              className="flex w-full items-start gap-3"
            >
              <span
                className="w-5 flex-none text-body-bold font-body-bold text-brand-700"
              >
                5
              </span>
              <div
                className="flex grow shrink-0 basis-0 flex-col items-start"
              >
                <span
                  className="text-body-bold font-body-bold text-default-font"
                >
                  Add up with official weights.
                </span>
                <span
                  className="text-body font-body text-default-font"
                >
                  Each item&#39;s change is weighted with the CPI 2024 weights
                  to give the food index&#39;s monthly change, and from it the
                  year-on-year rate.
                </span>
              </div>
            </div>
          </div>
          <div
            className="flex w-full flex-col items-start gap-3.5"
          >
            <h2
              className="text-heading-2 font-heading-2 text-default-font"
            >
              When nowcasts are made
            </h2>
            <div
              tabIndex={0}
              role="region"
              aria-label="When nowcasts are made, table"
              className="flex w-full flex-col items-start overflow-x-auto"
            >
              <div
                className="flex w-full min-w-[520px] flex-col items-start"
              >
                <div
                  className="flex w-full items-center gap-3 py-2"
                >
                  <span
                    className="w-[120px] flex-none text-body font-body text-subtext-color"
                  >
                    Nowcast
                  </span>
                  <span
                    className="w-60 flex-none text-body font-body text-subtext-color"
                  >
                    Made on
                  </span>
                  <span
                    className="grow shrink-0 basis-0 text-body font-body text-subtext-color"
                  >
                    Uses
                  </span>
                </div>
                <div
                  className="flex w-full items-start gap-3 border-t border-solid border-neutral-border py-2.5"
                >
                  <span
                    className="w-[120px] flex-none text-body-bold font-body-bold text-default-font"
                  >
                    Early
                  </span>
                  <span
                    className="w-60 flex-none text-body font-body text-default-font"
                  >
                    16th of the month, 9 AM IST
                  </span>
                  <span
                    className="grow shrink-0 basis-0 text-body font-body text-default-font"
                  >
                    Days 1 to 15
                  </span>
                </div>
                <div
                  className="flex w-full items-start gap-3 border-t border-solid border-neutral-border py-2.5"
                >
                  <span
                    className="w-[120px] flex-none text-body-bold font-body-bold text-default-font"
                  >
                    Month-end
                  </span>
                  <span
                    className="w-60 flex-none text-body font-body text-default-font"
                  >
                    1st of the next month
                  </span>
                  <span
                    className="grow shrink-0 basis-0 text-body font-body text-default-font"
                  >
                    The full month. This is the headline number.
                  </span>
                </div>
                <div
                  className="flex w-full items-start gap-3 border-t border-solid border-neutral-border py-2.5"
                >
                  <span
                    className="w-[120px] flex-none text-body-bold font-body-bold text-default-font"
                  >
                    Final
                  </span>
                  <span
                    className="w-60 flex-none text-body font-body text-default-font"
                  >
                    10th of the next month
                  </span>
                  <span
                    className="grow shrink-0 basis-0 text-body font-body text-default-font"
                  >
                    The full month with late reports filled in
                  </span>
                </div>
              </div>
            </div>
          </div>
          <div
            className="flex w-full flex-col items-start gap-3.5"
          >
            <h2
              className="text-heading-2 font-heading-2 text-default-font"
            >
              Data sources
            </h2>
            <div
              tabIndex={0}
              role="region"
              aria-label="Data sources, table"
              className="flex w-full flex-col items-start overflow-x-auto"
            >
              <div
                className="flex w-full min-w-[640px] flex-col items-start"
              >
                <div
                  className="flex w-full items-center gap-3 py-2"
                >
                  <span
                    className="w-[220px] flex-none text-body font-body text-subtext-color"
                  >
                    Source
                  </span>
                  <span
                    className="grow shrink-0 basis-0 text-body font-body text-subtext-color"
                  >
                    Gives
                  </span>
                  <span
                    className="w-[220px] flex-none text-body font-body text-subtext-color"
                  >
                    Used for
                  </span>
                </div>
                <div
                  className="flex w-full items-start gap-3 border-t border-solid border-neutral-border py-2.5"
                >
                  <div
                    className="flex w-[220px] flex-none flex-col items-start"
                  >
                    <span
                      className="text-body-bold font-body-bold text-default-font"
                    >
                      DoCA retail prices
                    </span>
                    <span
                      className="text-caption font-caption text-subtext-color"
                    >
                      Department of Consumer Affairs
                    </span>
                  </div>
                  <span
                    className="grow shrink-0 basis-0 text-body font-body text-default-font"
                  >
                    Daily retail prices of 38 food items from 566 centres
                  </span>
                  <span
                    className="w-[220px] flex-none text-body font-body text-default-font"
                  >
                    Main input
                  </span>
                </div>
                <div
                  className="flex w-full items-start gap-3 border-t border-solid border-neutral-border py-2.5"
                >
                  <div
                    className="flex w-[220px] flex-none flex-col items-start"
                  >
                    <span
                      className="text-body-bold font-body-bold text-default-font"
                    >
                      Agmarknet mandi prices
                    </span>
                    <span
                      className="text-caption font-caption text-subtext-color"
                    >
                      Ministry of Agriculture
                    </span>
                  </div>
                  <span
                    className="grow shrink-0 basis-0 text-body font-body text-default-font"
                  >
                    Daily mandi minimum, maximum and modal prices, and arrivals
                  </span>
                  <span
                    className="w-[220px] flex-none text-body font-body text-default-font"
                  >
                    Early signal of supply shocks
                  </span>
                </div>
                <div
                  className="flex w-full items-start gap-3 border-t border-solid border-neutral-border py-2.5"
                >
                  <div
                    className="flex w-[220px] flex-none flex-col items-start"
                  >
                    <span
                      className="text-body-bold font-body-bold text-default-font"
                    >
                      MoSPI CPI
                    </span>
                  </div>
                  <span
                    className="grow shrink-0 basis-0 text-body font-body text-default-font"
                  >
                    CPI index and inflation by group and subgroup
                  </span>
                  <span
                    className="w-[220px] flex-none text-body font-body text-default-font"
                  >
                    Official figures for scoring and training
                  </span>
                </div>
                <div
                  className="flex w-full items-start gap-3 border-t border-solid border-neutral-border py-2.5"
                >
                  <div
                    className="flex w-[220px] flex-none flex-col items-start"
                  >
                    <span
                      className="text-body-bold font-body-bold text-default-font"
                    >
                      eSankhyiki downloads
                    </span>
                    <span
                      className="text-caption font-caption text-subtext-color"
                    >
                      MoSPI
                    </span>
                  </div>
                  <span
                    className="grow shrink-0 basis-0 text-body font-body text-default-font"
                  >
                    Item-wise and state-wise CPI indices
                  </span>
                  <span
                    className="w-[220px] flex-none text-body font-body text-default-font"
                  >
                    Item-level targets
                  </span>
                </div>
                <div
                  className="flex w-full items-start gap-3 border-t border-solid border-neutral-border py-2.5"
                >
                  <div
                    className="flex w-[220px] flex-none flex-col items-start"
                  >
                    <span
                      className="text-body-bold font-body-bold text-default-font"
                    >
                      CEDA Daily Food Prices
                    </span>
                    <span
                      className="text-caption font-caption text-subtext-color"
                    >
                      Ashoka University
                    </span>
                  </div>
                  <span
                    className="grow shrink-0 basis-0 text-body font-body text-default-font"
                  >
                    Retail and wholesale prices of 22 commodities since 2009
                  </span>
                  <span
                    className="w-[220px] flex-none text-body font-body text-default-font"
                  >
                    Training history
                  </span>
                </div>
                <div
                  className="flex w-full items-start gap-3 border-t border-solid border-neutral-border py-2.5"
                >
                  <div
                    className="flex w-[220px] flex-none flex-col items-start"
                  >
                    <span
                      className="text-body-bold font-body-bold text-default-font"
                    >
                      CEDA Agmarknet
                    </span>
                    <span
                      className="text-caption font-caption text-subtext-color"
                    >
                      Ashoka University
                    </span>
                  </div>
                  <span
                    className="grow shrink-0 basis-0 text-body font-body text-default-font"
                  >
                    Cleaned mandi prices since 2001 and arrivals since 2000
                  </span>
                  <span
                    className="w-[220px] flex-none text-body font-body text-default-font"
                  >
                    Training history
                  </span>
                </div>
              </div>
            </div>
            <span
              className="text-body font-body text-subtext-color"
            >
              History from the Ashoka University mirrors is used for
              non-commercial research, cited as CEDA Agri Market Data
              (CEDA-AMD).
            </span>
          </div>
          <div
            className="flex max-w-[640px] flex-col items-start gap-3"
          >
            <h2
              className="text-heading-2 font-heading-2 text-default-font"
            >
              The CPI base change
            </h2>
            <p
              className="text-body font-body text-default-font"
            >
              MoSPI moved the CPI from base 2012=100 to base 2024=100, with the
              first new-base release on 12 February 2026. Index values on the
              new base start in January 2025, so year-on-year rates compare only
              from January 2026.
            </p>
            <p
              className="text-body font-body text-default-font"
            >
              FoodPulse models each item&#39;s month-on-month change, which
              behaves the same way across both series. Item models are trained
              on the long old-series history from 2013 to 2024, checked against
              the 2025 overlap using MoSPI&#39;s linking factor, and combined
              with the new 2024 weights.
            </p>
          </div>
          <div
            className="flex max-w-[640px] flex-col items-start gap-2"
          >
            <h2
              className="text-heading-2 font-heading-2 text-default-font pb-1"
            >
              Scoring and honesty rules
            </h2>
            <div
              className="flex w-full items-start gap-3"
            >
              <div
                className="flex h-1.5 w-1.5 flex-none items-start rounded-full bg-default-font mt-2.5"
              />
              <span
                className="grow shrink-0 basis-0 text-body font-body text-default-font"
              >
                Every nowcast is committed to GitHub before MoSPI&#39;s 4 PM
                release, so its timestamp can be checked.
              </span>
            </div>
            <div
              className="flex w-full items-start gap-3"
            >
              <div
                className="flex h-1.5 w-1.5 flex-none items-start rounded-full bg-default-font mt-2.5"
              />
              <span
                className="grow shrink-0 basis-0 text-body font-body text-default-font"
              >
                Scores use MoSPI&#39;s first, provisional figure. The final
                figure is stored when it arrives, without changing the headline
                score.
              </span>
            </div>
            <div
              className="flex w-full items-start gap-3"
            >
              <div
                className="flex h-1.5 w-1.5 flex-none items-start rounded-full bg-default-font mt-2.5"
              />
              <span
                className="grow shrink-0 basis-0 text-body font-body text-default-font"
              >
                Every month is shown, including the misses.
              </span>
            </div>
            <div
              className="flex w-full items-start gap-3"
            >
              <div
                className="flex h-1.5 w-1.5 flex-none items-start rounded-full bg-default-font mt-2.5"
              />
              <span
                className="grow shrink-0 basis-0 text-body font-body text-default-font"
              >
                Backtest months and live months are reported separately. Only
                the live record counts.
              </span>
            </div>
            <div
              className="flex w-full items-start gap-3"
            >
              <div
                className="flex h-1.5 w-1.5 flex-none items-start rounded-full bg-default-font mt-2.5"
              />
              <span
                className="grow shrink-0 basis-0 text-body font-body text-default-font"
              >
                Every model change is dated below, so live results stay
                comparable.
              </span>
            </div>
          </div>
          <div
            className="flex max-w-[640px] flex-col items-start gap-2"
          >
            <h2
              className="text-heading-2 font-heading-2 text-default-font pb-1"
            >
              Known limits
            </h2>
            <div
              className="flex w-full items-start gap-3"
            >
              <div
                className="flex h-1.5 w-1.5 flex-none items-start rounded-full bg-default-font mt-2.5"
              />
              <span
                className="grow shrink-0 basis-0 text-body font-body text-default-font"
              >
                DoCA centres and Agmarknet mandis are not the markets MoSPI
                surveys, so the link between prices and the index is steady but
                not exact.
              </span>
            </div>
            <div
              className="flex w-full items-start gap-3"
            >
              <div
                className="flex h-1.5 w-1.5 flex-none items-start rounded-full bg-default-font mt-2.5"
              />
              <span
                className="grow shrink-0 basis-0 text-body font-body text-default-font"
              >
                The 2024-base series is short, which is why models learn from
                the old series.
              </span>
            </div>
            <div
              className="flex w-full items-start gap-3"
            >
              <div
                className="flex h-1.5 w-1.5 flex-none items-start rounded-full bg-default-font mt-2.5"
              />
              <span
                className="grow shrink-0 basis-0 text-body font-body text-default-font"
              >
                If a source changes its pages or blocks the scraper, that
                day&#39;s data is missing until it is fixed. Data health shows
                this.
              </span>
            </div>
          </div>
          <div
            className="flex w-full flex-col items-start gap-3.5"
          >
            <h2
              className="text-heading-2 font-heading-2 text-default-font"
            >
              Model changes
            </h2>
            <div
              tabIndex={0}
              role="region"
              aria-label="Model changes, table"
              className="flex w-full flex-col items-start overflow-x-auto"
            >
              <div
                className="flex w-full min-w-[520px] flex-col items-start"
              >
                <div
                  className="flex w-full items-center gap-3 py-2"
                >
                  <span
                    className="w-[120px] flex-none text-body font-body text-subtext-color"
                  >
                    Version
                  </span>
                  <span
                    className="w-[220px] flex-none text-body font-body text-subtext-color"
                  >
                    From
                  </span>
                  <span
                    className="grow shrink-0 basis-0 text-body font-body text-subtext-color"
                  >
                    Change
                  </span>
                </div>
                <div
                  className="flex w-full items-start gap-3 border-t border-solid border-neutral-border py-2.5"
                >
                  <span
                    className="w-[120px] flex-none text-body-bold font-body-bold text-default-font"
                  >
                    ridge-v1
                  </span>
                  <span
                    className="w-[220px] flex-none text-body font-body text-default-font"
                  >
                    March 2027 nowcast
                  </span>
                  <span
                    className="grow shrink-0 basis-0 text-body font-body text-default-font"
                  >
                    First live model: ridge bridge per item, seasonal average
                    for uncovered items
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
