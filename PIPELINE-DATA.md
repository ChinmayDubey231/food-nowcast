# FoodPulse pipeline data format (draft 2)

This document lists the files the nowcast pipeline writes and the website reads. It is a draft. The site reads these files only when it is built with `FOODPULSE_DATA=pipeline`. By default every page reads hand-written sample data from `src/data/*.ts`, and the site stays on sample data until the first live nowcast on 16 Jan 2027.

The values in the examples are the site's current sample figures. Where the site has no matching figure, the value is made up. The lists in the examples are shortened.

## Rules for every file

- **Where:** in `pipeline-data/` at the root of the website repo. These files are separate from `src/data/`. The pipeline runs as scheduled GitHub Actions in the same repo and commits these files itself. See [Decisions](#decisions).
- **Version:** every file starts with `"schema_version": 1`.
- **Numbers, not display text:**
  - `_pct` means percent, so `0.62` means +0.62%.
  - `_pp` means percentage points.
  - Prices are in rupees, and the unit is in the field name.
- **Dates and times:**
  - Months are `YYYY-MM` and days are `YYYY-MM-DD`.
  - Times are ISO 8601 in IST, for example `2027-01-01T09:00:00+05:30`.
- **Missing values:** use `null` when a value doesn't exist, such as an item with no mandi feed. Never use `"—"` or `""`.
- **Item IDs:** items are named by their slug from `items.json` (`tomato`, `tur-dal`) in every file.
- **No drawing:** the pipeline never writes chart coordinates, colours or wording. The site works those out. See [What the site works out](#what-the-site-works-out).
- **One home per figure:** each figure is stored in one file only. Today's sample data repeats figures across files. For example, `+0.62%` and the item contributions appear in both `home.ts` and `drivers.ts`. In this format a repeated figure can't disagree with itself.
- **Checked at build:** the site build checks every file and fails if a field is missing or has the wrong type. A broken file never reaches the live site.

## The files

| File                          | Written                                           | Read by                                                 |
| ----------------------------- | ------------------------------------------------- | ------------------------------------------------------- |
| `items.json`                  | When the CPI weights or item list change (rarely) | Drivers, item pages, Home                               |
| `nowcasts/YYYY-MM-<run>.json` | Once per nowcast run. Never edited afterwards.    | Home, Drivers, Track record, item pages, `/api/nowcast` |
| `ledger.json`                 | After each run is pushed                          | Track record                                            |
| `official.json`               | After each MoSPI release                          | Home, Track record, item pages                          |
| `backtest.json`               | When the model changes                            | Home, Track record, item pages                          |
| `prices/<slug>.json`          | Every day                                         | Home (movers), item pages                               |
| `health.json`                 | After every ingest                                | Home, Data health                                       |

---

### 1. `items.json`: the CPI food items

Each CPI food item appears once, including items without a daily price feed.

```json
{
  "schema_version": 1,
  "cpi_base": "2024=100",
  "items": [
    {
      "slug": "tomato",
      "name": "Tomato",
      "group": "vegetables",
      "weight_in_food_pct": 1.4,
      "retail_unit": "kg",
      "feeds": { "retail": true, "mandi": true }
    },
    {
      "slug": "milk",
      "name": "Milk",
      "group": "milk",
      "weight_in_food_pct": 14.2,
      "retail_unit": "litre",
      "feeds": { "retail": true, "mandi": false }
    },
    {
      "slug": "tur-dal",
      "name": "Tur dal",
      "group": "pulses",
      "weight_in_food_pct": 1.9,
      "retail_unit": "kg",
      "feeds": { "retail": true, "mandi": true }
    },
    {
      "slug": "spices",
      "name": "Spices",
      "group": "spices",
      "weight_in_food_pct": 3.0,
      "retail_unit": null,
      "feeds": { "retail": false, "mandi": false }
    }
  ]
}
```

| Field                | Meaning                                                                                               |
| -------------------- | ----------------------------------------------------------------------------------------------------- |
| `group`              | The CPI subgroup. The Drivers waterfall uses it to combine items, for example into Cereals or Pulses. |
| `weight_in_food_pct` | The item's CPI 2024 weight as a share of the food index. Weights add up to 100.                       |
| `retail_unit`        | The unit of the DoCA retail price: `kg`, `litre`, `dozen` or `null`.                                  |
| `feeds`              | Which daily feeds exist. An item with no feeds is filled in by the seasonal model.                    |

An item gets its own page when `prices/<slug>.json` exists.

---

### 2. `nowcasts/YYYY-MM-<run>.json`: one file per nowcast

`<run>` is `early`, `month-end` or `final`, matching the schedule on the Method page. Once a file is pushed, it is never changed. A mistake is corrected by the next run, never by editing the file. The site shows the newest run of the newest month as the current nowcast.

Example: `nowcasts/2026-12-month-end.json`

```json
{
  "schema_version": 1,
  "month": "2026-12",
  "run": "month-end",
  "model": "ridge-v1",
  "made_at": "2027-01-01T09:00:00+05:30",
  "data_through": "2026-12-31",
  "food": {
    "mom_pct": 0.62,
    "likely_low_pct": 0.31,
    "likely_high_pct": 0.93,
    "yoy_pct": 3.4
  },
  "baselines_mom_pct": {
    "random_walk": 0.55,
    "seasonal": 0.48,
    "raw_prices": 0.71
  },
  "coverage": { "retail_centres": 566, "mandis": 4312 },
  "sources": ["doca-retail", "agmarknet", "mospi-cpi"],
  "items": [
    {
      "slug": "tomato",
      "method": "bridge",
      "retail_avg_rs": 46,
      "retail_mom_pct": 18.2,
      "mandi_modal_avg_rs_per_qtl": 2860,
      "mandi_mom_pct": 24.5,
      "arrivals_vs_3y_avg_pct": -12,
      "index_mom_pct": 14.8,
      "contribution_pp": 0.24
    },
    {
      "slug": "milk",
      "method": "bridge",
      "retail_avg_rs": 58,
      "retail_mom_pct": 1.2,
      "mandi_modal_avg_rs_per_qtl": null,
      "mandi_mom_pct": null,
      "arrivals_vs_3y_avg_pct": null,
      "index_mom_pct": 0.6,
      "contribution_pp": 0.08
    },
    {
      "slug": "tur-dal",
      "method": "bridge",
      "retail_avg_rs": 142,
      "retail_mom_pct": -2.4,
      "mandi_modal_avg_rs_per_qtl": 9850,
      "mandi_mom_pct": -3.1,
      "arrivals_vs_3y_avg_pct": 11,
      "index_mom_pct": -2.1,
      "contribution_pp": -0.04
    },
    {
      "slug": "spices",
      "method": "seasonal",
      "retail_avg_rs": null,
      "retail_mom_pct": null,
      "mandi_modal_avg_rs_per_qtl": null,
      "mandi_mom_pct": null,
      "arrivals_vs_3y_avg_pct": null,
      "index_mom_pct": 0.9,
      "contribution_pp": 0.03
    }
  ]
}
```

| Field                                     | Meaning                                                                                                                                                                                                                 |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `made_at`                                 | When the run finished. The commit time in `ledger.json` is the proof of when it was published.                                                                                                                          |
| `data_through`                            | The last day of prices used. For the early run this is the 15th.                                                                                                                                                        |
| `food.mom_pct`                            | The food index's month-on-month change. This is the headline nowcast.                                                                                                                                                   |
| `food.likely_low_pct`, `likely_high_pct`  | The likely range, an **80% interval**: the official figure should fall inside it in 4 months out of 5.                                                                                                                  |
| `food.yoy_pct`                            | The year-on-year rate worked out from the nowcast.                                                                                                                                                                      |
| `baselines_mom_pct`                       | What each comparison method predicts for this month: random walk (last month's official figure), seasonal average, and raw price index. They are saved with the run, so they can't be picked after the result is known. |
| `coverage`                                | DoCA centres and Agmarknet mandis that fed this run. `retail_centres` is always `null`, because DoCA's daily report has no centre counts. `mandis` counts the markets behind the `bridge` items this month.             |
| `sources`                                 | Source IDs, matching `id` in `health.json`.                                                                                                                                                                             |
| `items[].method`                          | `bridge` (ridge model on mandi prices), `retail` (the item's DoCA price change, for items with a retail feed but no mandi feed) or `seasonal` (a ridge model on the item's own change last month and the calendar month; the 3-year average for the calendar month until there are 36 months to fit it on). |
| `items[].retail_avg_rs`                   | The month's average of DoCA's daily all-India average retail price, in rupees per `retail_unit`.                                                                                                                        |
| `items[].retail_mom_pct`                  | This month's average against last month's, when both months have at least 10 days of prices.                                                                                                                           |
| `items[].mandi_mom_pct`                   | The median of each market's own change: its average price this month against last month's, over the markets that reported in both.                                                                                      |
| `items[].arrivals_vs_3y_avg_pct`          | Mandi arrivals against the average for the same month over the last 3 years. Always `null` for now, because the mandi feeds have no arrival quantities.                                                                 |
| `items[].index_mom_pct`                   | The nowcast of the item's own CPI index, month on month.                                                                                                                                                                |
| `items[].contribution_pp`                 | The item's share of `food.mom_pct`. The contributions of all items add up to `food.mom_pct`.                                                                                                                            |

---

### 3. `ledger.json`: commit proof for each run

After pushing a run file, the pipeline makes a second commit that adds the first commit's hash here. A file can't contain its own commit hash, which is why this takes a second commit.

```json
{
  "schema_version": 1,
  "runs": [
    {
      "file": "nowcasts/2026-12-early.json",
      "commit": "5be0d2a91c4f7e3b8d6a0c2e9f1b4d7a3c5e8f20",
      "committed_at": "2026-12-16T09:04:11+05:30"
    },
    {
      "file": "nowcasts/2026-12-month-end.json",
      "commit": "a3f9c1e7b2d4405f9e1c8a6b3d2f7e0c9b1a4d58",
      "committed_at": "2027-01-01T09:03:47+05:30"
    }
  ]
}
```

A month counts as **live** if it has at least one run here. Every other month that has a nowcast is a backtest month.

---

### 4. `official.json`: MoSPI's figures

This file only holds months the site shows, from January 2025 when the 2024 base starts. The long training history stays inside the pipeline.

```json
{
  "schema_version": 1,
  "next_release": { "month": "2026-12", "at": "2027-01-12T16:00:00+05:30" },
  "months": [
    {
      "month": "2026-11",
      "provisional": {
        "released_at": "2026-12-12T16:00:00+05:30",
        "food_mom_pct": 0.55,
        "food_yoy_pct": 3.2,
        "items_mom_pct": { "tomato": 8.5, "milk": 0.4, "tur-dal": -1.8 }
      },
      "final": null
    },
    {
      "month": "2026-10",
      "provisional": {
        "released_at": "2026-11-12T16:00:00+05:30",
        "food_mom_pct": 0.28,
        "food_yoy_pct": 2.9,
        "items_mom_pct": { "tomato": -7.5, "milk": 0.3, "tur-dal": -0.9 }
      },
      "final": {
        "released_at": "2026-12-12T16:00:00+05:30",
        "food_mom_pct": 0.31,
        "food_yoy_pct": 2.9,
        "items_mom_pct": { "tomato": -7.2, "milk": 0.3, "tur-dal": -0.9 }
      }
    }
  ]
}
```

- **Scoring:** scores always use `provisional`, as the Method page promises. `final` is filled in when MoSPI revises the month, and is stored but never rescored.
- **Missing year-on-year rates:** for 2025 months there is no earlier year on the new base, so `food_yoy_pct` is `null`.

---

### 5. `backtest.json`: how the model would have done

```json
{
  "schema_version": 1,
  "model": "ridge-v1",
  "run": "month-end",
  "months": [
    {
      "month": "2026-11",
      "nowcast_mom_pct": 0.41,
      "baselines_mom_pct": {
        "random_walk": 0.28,
        "seasonal": 0.25,
        "raw_prices": 0.35
      }
    },
    {
      "month": "2026-10",
      "nowcast_mom_pct": 0.15,
      "baselines_mom_pct": {
        "random_walk": -0.12,
        "seasonal": 0.57,
        "raw_prices": 0.09
      }
    }
  ],
  "items": [
    {
      "slug": "tomato",
      "from": "2013-01",
      "to": "2026-11",
      "avg_miss_pp": { "model": 2.9, "raw_prices": 4.1, "random_walk": 6.2 }
    }
  ]
}
```

- **`months`:** each backtest month's nowcast and the three baseline predictions, made with that month's data only. The site compares them with `official.json`.
- **`items`:** the average miss on each `bridge` item's own index over its history (from 2017, on both series), with the baselines' misses on the same months. Item pages show it.
- **When the model changes:** the pipeline rewrites this file and adds a dated row to the Model changes table on the Method page.

---

### 6. `prices/<slug>.json`: daily prices for one item

There is one entry per calendar day for at least the last year, because the item page offers a 1Y view. A day a source didn't report has `null`, so gaps show as gaps.

```json
{
  "schema_version": 1,
  "slug": "tomato",
  "days": [
    {
      "date": "2026-12-11",
      "retail_avg_rs": 46.8,
      "mandi_modal_median_rs_per_qtl": 2905,
      "arrivals_tonnes": 38120
    },
    {
      "date": "2026-12-12",
      "retail_avg_rs": 47.1,
      "mandi_modal_median_rs_per_qtl": null,
      "arrivals_tonnes": null
    },
    {
      "date": "2026-12-13",
      "retail_avg_rs": 47.4,
      "mandi_modal_median_rs_per_qtl": 2930,
      "arrivals_tonnes": 37460
    }
  ]
}
```

`retail_avg_rs` is DoCA's all-India average retail price for the day, in rupees per the item's `retail_unit`. DoCA's daily report gives only this average, with no count of the centres behind it.

---

### 7. `health.json`: whether each source reported

This file keeps the last 90 days. The Data health page shows 30 of them.

```json
{
  "schema_version": 1,
  "last_ingest_at": "2026-12-13T22:04:00+05:30",
  "sources": [
    {
      "id": "doca-retail",
      "name": "DoCA retail prices",
      "status": "up",
      "last_checked_at": "2026-12-13T22:02:00+05:30",
      "last_success_at": "2026-12-13T22:02:00+05:30",
      "note": null,
      "days": [
        { "date": "2026-12-12", "status": "complete" },
        { "date": "2026-12-13", "status": "complete" }
      ]
    },
    {
      "id": "agmarknet",
      "name": "Agmarknet mandi prices",
      "status": "late",
      "last_checked_at": "2026-12-13T22:03:00+05:30",
      "last_success_at": "2026-12-12T22:03:00+05:30",
      "note": "Today's report not published yet.",
      "days": [
        { "date": "2026-12-12", "status": "complete" },
        { "date": "2026-12-13", "status": "partial" }
      ]
    }
  ],
  "gaps": [
    {
      "date": "2026-12-13",
      "source": "agmarknet",
      "status": "late",
      "resolved_on": null,
      "note": "Daily report not out by 10 PM. The job retries at 6 AM."
    },
    {
      "date": "2026-12-10",
      "source": "agmarknet",
      "status": "filled",
      "resolved_on": "2026-12-11",
      "note": "Report page timed out. Rows were added the next morning and kept their real ingest time."
    }
  ]
}
```

| Field                     | Values                                                                                                                         |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `sources[].status`        | `up`, `late`, `down` (no successful scrape on 2 due days in a row), or `standby` (not needed this month, like eSankhyiki)      |
| `sources[].days[].status` | `complete`, `partial` (late or incomplete), `missing`, or `none` (nothing due, such as a holiday or a day with no CPI release) |
| `gaps[].status`           | `late`, `filled`, `missing` or `holiday`                                                                                       |
| `note`                    | Optional plain-language text that the site shows as written                                                                    |

---

## What the site works out

None of this goes in the files:

- **Wording:**
  - month names, `+0.62%`, "Food prices are rising this month", and the likely range as text
  - the countdown to the release, and due dates such as "due 10 Jan"
  - the Data health summary line, source detail lines and coverage counts such as "27 of 30 days"
- **Scores:**
  - each month's miss and whether the direction was right
  - average misses and skill against each baseline
- **Charts:**
  - every axis, path, bar height and width, and the gauge
  - mandi prices converted from ₹/quintal to ₹/kg so they share the item chart's axis
- **Choices:**
  - Home's two "movers", the items with the largest retail rise and fall
  - which items the Drivers waterfall shows on their own and which it combines by `group`. This is a site setting.
- **Home's hero trace:** a daily price line for recent weeks. The site works it out from the covered items' `retail_avg_rs` in `prices/<slug>.json`, weighted by `weight_in_food_pct` in `items.json`. The pipeline writes nothing extra for it.

## Where today's sample fields will come from

| Today in `src/data/`                                    | Comes from                                                                                                      |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `home.month`, `monthLabel`, `lastMonth`, `year`         | Latest nowcast: `month`                                                                                         |
| `home.nowcast`, `likelyRange`, `yearOnYear`, `headline` | Latest nowcast: `food`                                                                                          |
| `home.retailCentres`, `mandis`                          | Latest nowcast: `coverage`                                                                                      |
| `home.countdown`, `officialReleaseDate`                 | `official.json`: `next_release`                                                                                 |
| `home.sources`                                          | Latest nowcast: `sources`, with names from `health.json`                                                        |
| `home.gauge`, `heroChart`, `chart`                      | Latest nowcast, `official.json` and `backtest.json`                                                             |
| `home.movers`                                           | Latest nowcast: `items`, and `prices/<slug>.json` for the sparklines                                            |
| `home.stats`                                            | `official.json` (year on year), `backtest.json` and `ledger.json` with `official.json` (misses), none (centres) |
| `home.contributions`, `drivers.*`                       | Latest nowcast: `items`, with `items.json`                                                                      |
| `trackRecord.summary`, `backtest`                       | `backtest.json` with `official.json`                                                                            |
| `trackRecord.live`                                      | `nowcasts/`, `ledger.json` and `official.json`                                                                  |
| `trackRecord.model`                                     | Latest nowcast: `model`                                                                                         |
| `dataHealth.*`                                          | `health.json`                                                                                                   |
| `items[slug]`                                           | `items.json`, `prices/<slug>.json`, the latest nowcast, `official.json` and `backtest.json`                     |
| `home.heroTrace`                                        | `prices/<slug>.json` with `items.json`, worked out by the site                                                  |

## What the site already promises about the pipeline

The site's text commits the pipeline to these. The pipeline has to do them, or the text has to change.

- Nowcasts run at 9 AM IST on the 16th (days 1–15), the 1st (the full month) and the 10th (with late reports). The Method page gives that time for all three.
- Every nowcast is committed to GitHub before MoSPI's 4 PM release on the 12th.
- Scores use MoSPI's first, provisional figure.
- The ingest job fails if rows drop by more than half.
- A late Agmarknet report is retried at 6 AM. Rows added late keep their real ingest time.
- Every model change is dated on the Method page.

## Decisions

These were decided on 14 Dec 2026.

1. **The likely range is an 80% interval.** The official figure should land inside it in about 4 months out of 5. That gives 2–3 misses a year, which is enough to check within a year whether the range is honest.
2. **Data health has a fourth status, `down`.** A source is `down` after 2 due days in a row with no successful scrape. `late` means a report isn't out yet.
3. **The hero trace on Home shows real data:** a weighted daily retail price line, worked out by the site from the prices files.
4. **The pipeline runs as scheduled GitHub Actions in the website repo.** It commits `pipeline-data/` directly, so each commit is the proof, and Vercel rebuilds on every push. The pipeline's code goes in its own folder in the same repo.
5. **The month-end and final runs are at 9 AM IST,** the same as the early run. This comes after the 6 AM Agmarknet retry, so a late report from the month's last day still has a chance to arrive.

### Notes for running on GitHub Actions

- **Schedules are in UTC.** 9 AM IST is 03:30 UTC, so the three nowcast runs are `30 3 1,10,16 * *`. The 10 PM IST daily ingest is `30 16 * * *`, and the 6 AM IST retry is `30 0 * * *`. The monthly mandi history run, at 11 AM IST on the 5th, is `30 5 5 * *`.
- **Scheduled runs can start late** when GitHub is busy. Leave a margin before any deadline. The 12th's 4 PM release is far from every run.
- **GitHub turns off scheduled workflows** in a public repo after 60 days without activity. The daily commits keep it active.
- **Test the scrapers from a GitHub runner first.** The runners are outside India, and government sites may refuse or time out on overseas requests. If they do, the scrapers need another place to run, and this decision changes. **Tested on 21 Dec 2026:** all three sources answered from a GitHub runner, so the decision stands. DoCA's report page was the slowest, at 73 seconds, within the scraper's 120. See "Running on GitHub" in [pipeline/README.md](pipeline/README.md#running-on-github).

## Site changes still to make

These decisions mean the site needs changes. All of them were made on 22 Dec 2026. Changes to the figures on a page show only when the site reads `pipeline-data/` (`FOODPULSE_DATA=pipeline`). Until the first live nowcast the site shows sample data, which keeps the old figures.

- **Method page, How it works:** say the likely range is an 80% interval. **Made:** in step 5.
- **Method page, "When nowcasts are made" table:** add 9 AM IST to the month-end (1st) and final (10th) rows. **Made.**
- **Data health page:** show the `down` status with its own label and colour. In `src/data/data-health.ts`, `SourceStatus` allows only `up`, `late` and `standby`. **Made:** `SourceStatus` has `down`, shown as a red "Down" pill, and the summary names the sources that are down. Since 24 Dec 2026 the summary banner also turns red when a source is down.
- **Home:** draw the hero trace from real prices once the site reads `pipeline-data/`. Until then it stays as it is. **Made:** each DoCA item's daily price against its own average over the days shown, averaged with the items' food weights.

These follow from the retail decision of 15 Dec 2026: the pipeline reads DoCA's daily all-India averages, which have no centre counts.

- **Method page, How it works:** "For each commodity, take the median across reporting centres" no longer holds. DoCA's all-India average is used as it is. **Made:** in step 2.
- **Method page, sources table:** "Daily retail prices of 38 food items from 566 centres". DoCA's daily report has 42 commodities, of which the pipeline uses 37 for 35 items. **Made:** "Daily all-India average retail prices of 42 commodities, 37 of them used for 35 items".
- **Data health page:** the "DoCA centres reporting each day" panel ("Out of 566. The ingest job fails if rows drop by more than half.") and the DoCA line's "548 of 566 centres" have no data behind them. **Made:** the panel is now "Items priced each day": the items with a retail or mandi price, out of the 72 with a feed. Each source's line says when it was last checked.
- **Home:** the "Price centres reporting today" stat (548 of 566) has no data behind it. The intro's "566 retail centres" comes from the nowcast's `coverage.retail_centres`, which is always `null` (settled with the model in Step 6). **Made:** the stat is now "Items priced" on the latest day, out of the 72 with a feed. The intro reads "of 55 food items from 1,416 mandis and DoCA": the items the nowcast didn't fill in with the seasonal model, and `coverage.mandis`.
- **Item pages:** the daily prices note says "All-India median, rupees per kg". The retail line is now an all-India average, and its unit is the item's `retail_unit`: eggs are per dozen and milk per litre. **Made:** the note names each feed and its unit, for example "DoCA's all-India average retail price, rupees per dozen."

These follow from the model decisions of 21 Dec 2026 (Step 6): there is no retail price history, mandi changes are measured market by market, and January 2025 is left out of training.

- **Method page, How it works, step 3:** "One ridge regression per covered item links its retail change, mandi change and arrivals" no longer holds. The ridge regression uses the mandi change, measured market by market, and the item's own index change the month before, with a dummy for each calendar month. The feeds have no arrivals, and retail prices have no history to train on. **Made.**
- **Method page, How it works:** add that items with a DoCA price but no mandi feed, such as milk, take their retail price change as it is, and that in the backtest they use the seasonal average, because there are no past retail prices. **Made:** in step 3.
- **Method page, CPI base change:** "Item models are trained on the long old-series history from 2013 to 2024" should say from 2014 to the latest month, on both series, leaving out January 2025. **Made.**
- **Method page, Model changes table:** the ridge-v1 row should add "retail change for items with only a retail feed". **Made.**
- **Drivers and item pages:** an item's `method` can now be `retail`. **Made:** nothing needed changing. No page shows an item's method, and the site's file checks accept `retail`.
- **Method page, How it works, "Fill in items without daily prices":** "use the average change for that calendar month over the last 3 years" no longer holds. Those items now use a ridge regression on their own index change the month before, with a dummy for each calendar month, so a run of rises or falls carries over. The 3-year average is used only until an item has 36 months to fit on. The Model changes table's ridge-v1 row, "seasonal average for uncovered items", needs the same change. (Decided 21 Dec 2026, after the chicken source search found no usable price.) **Made:** in step 4 and in the ridge-v1 row ("a seasonal ridge for items without daily prices").
