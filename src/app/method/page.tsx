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
                  mandi prices from Agmarknet, read through data.gov.in.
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
                  DoCA&#39;s all-India average retail price is used as it is:
                  average it over the month and compare with last month. Mandi
                  prices are compared market by market: each market&#39;s average
                  this month against its own average last month, taking the
                  median of those changes. CPI averages weekly quotes, so the
                  month&#39;s mean is used, not its last day.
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
                  For each item with mandi prices, a ridge regression links its
                  monthly index change to its mandi change and its own index
                  change the month before, with a dummy for each calendar month.
                  Items with a DoCA price but no mandi feed, such as milk, take
                  their retail price change as it is. The backtest fills them in
                  as in step 4, because there are no past retail prices.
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
                  Items like prepared meals and spices use a ridge regression on
                  their own index change the month before, with a dummy for each
                  calendar month, so a run of rises or falls carries over. Until
                  an item has 36 months to fit on, it uses its average change for
                  that calendar month over the last 3 years.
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
                  year-on-year rate. The likely range around it is an 80%
                  interval: the official figure should fall inside it in 4
                  months out of 5.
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
                    1st of the next month, 9 AM IST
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
                    10th of the next month, 9 AM IST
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
                    Daily all-India average retail prices of 42 commodities, 37
                    of them used for 35 items
                  </span>
                  <span
                    className="w-[220px] flex-none text-body font-body text-default-font"
                  >
                    Items with no mandi price, such as milk and eggs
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
                      Ministry of Agriculture, through data.gov.in
                    </span>
                  </div>
                  <span
                    className="grow shrink-0 basis-0 text-body font-body text-default-font"
                  >
                    Daily minimum, maximum and modal prices from each mandi
                  </span>
                  <span
                    className="w-[220px] flex-none text-body font-body text-default-font"
                  >
                    Main input, for the 59 items with mandi prices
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
                    The food index and its 138 item indices, on the 2024 base and
                    the old 2012 base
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
                      Agmarknet archive
                    </span>
                    <span
                      className="text-caption font-caption text-subtext-color"
                    >
                      Ministry of Agriculture, through data.gov.in
                    </span>
                  </div>
                  <span
                    className="grow shrink-0 basis-0 text-body font-body text-default-font"
                  >
                    Past mandi prices on 4 sampled days a month since 2014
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
              Mandi prices are published by the Ministry of Agriculture and
              Farmers Welfare and sourced from the Open Government Data (OGD)
              Platform India:{" "}
              <a
                href="https://data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi"
                target="_blank"
                rel="noopener noreferrer"
                className="text-brand-700 underline hover:no-underline"
              >
                Current Daily Price of Various Commodities from Various Markets
                (Mandi)
              </a>{" "}
              and{" "}
              <a
                href="https://www.data.gov.in/resource/variety-wise-daily-market-prices-data-commodity"
                target="_blank"
                rel="noopener noreferrer"
                className="text-brand-700 underline hover:no-underline"
              >
                Variety-wise Daily Market Prices Data of Commodity
              </a>
              . They are used under the{" "}
              <a
                href="https://data.gov.in/government-open-data-license-india"
                target="_blank"
                rel="noopener noreferrer"
                className="text-brand-700 underline hover:no-underline"
              >
                Government Open Data License – India
              </a>
              .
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
              on both series from 2014 to the latest month, with the old series
              linked to the new one with MoSPI&#39;s linking formula over the
              2025 overlap. January 2025, where the two series join, is left
              out, because its change isn&#39;t a real price change. The items
              are combined with the new 2024 weights.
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
              className="@container flex w-full flex-col items-start overflow-x-auto"
            >
              {/* Narrower than 640px (phones, and tablets beside the side menu) each row wraps: version
                  and start on one line, the change below them. */}
              <div
                className="flex w-full min-w-[520px] flex-col items-start @max-[640px]:min-w-0"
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
                    className="w-[220px] flex-none text-body font-body text-subtext-color @max-[640px]:w-auto"
                  >
                    From
                  </span>
                  <span
                    className="grow shrink-0 basis-0 text-body font-body text-subtext-color @max-[640px]:hidden"
                  >
                    Change
                  </span>
                </div>
                <div
                  className="flex w-full items-start gap-3 border-t border-solid border-neutral-border py-2.5 @max-[640px]:flex-wrap @max-[640px]:gap-y-1"
                >
                  <span
                    className="w-[120px] flex-none text-body-bold font-body-bold text-default-font"
                  >
                    ridge-v1
                  </span>
                  <span
                    className="w-[220px] flex-none text-body font-body text-default-font @max-[640px]:w-auto"
                  >
                    January 2027 nowcast
                  </span>
                  <span
                    className="grow shrink-0 basis-0 text-body font-body text-default-font @max-[640px]:basis-full"
                  >
                    First live model: ridge bridge per item on mandi prices,
                    retail change for items with only a retail feed, and a
                    seasonal ridge for items without daily prices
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
