# FoodPulse pipeline

Python code that produces the files in `pipeline-data/`, in the format set out in [PIPELINE-DATA.md](../PIPELINE-DATA.md). So far (Steps 1 to 4) it writes `items.json`, `official.json`, the retail and mandi fields of `prices/<slug>.json`, and the DoCA and Agmarknet sources in `health.json`, and checks all seven kinds of file. Step 5 added the CPI and mandi training history in `history/`, which the site doesn't read. Step 6 added the model, which writes `backtest.json` and the nowcasts in `nowcasts/`. Step 7 added `ledger.json` and the GitHub Actions workflows that run all of it on a schedule. It needs Python 3.12 or later and uses only the standard library.

## Commands

Run these from this folder:

```
python -m foodpulse items       # write ../pipeline-data/items.json from items.csv
python -m foodpulse official    # fetch MoSPI's figures and update ../pipeline-data/official.json
python -m foodpulse mandi       # fetch today's mandi prices; update ../pipeline-data/prices/ and health.json
python -m foodpulse retail      # fetch DoCA's retail prices; update ../pipeline-data/prices/ and health.json
python -m foodpulse history     # link MoSPI's old CPI series to the 2024 base, in history/
python -m foodpulse mandi-history [--empty] [slug ...]  # read past mandi prices from data.gov.in's archive, in history/ (--empty: also re-read days on file with 0 rows)
python -m foodpulse backtest    # run the model over past months; write ../pipeline-data/backtest.json
python -m foodpulse nowcast early|month-end|final [YYYY-MM] [--practice]  # write ../pipeline-data/nowcasts/<month>-<run>.json (early: this month; the others: last month; --practice: write practice/<month>-<run>.json instead)
python -m foodpulse ledger nowcasts/<file>  # add the pushed commit of a nowcast file to ../pipeline-data/ledger.json
python -m foodpulse check       # check every file in ../pipeline-data/
```

Each exits with a non-zero code when something is wrong. Every file is checked before it is written, so a bad file never replaces a good one.

## Files

| File                         | What it does                                                               |
| ---------------------------- | -------------------------------------------------------------------------- |
| `items.csv`                  | The item table: one row per CPI food item                                  |
| `foodpulse/items.py`         | Reads `items.csv` and writes `items.json`                                  |
| `foodpulse/mospi.py`         | Fetches the official CPI from MoSPI                                        |
| `foodpulse/official.py`      | Builds and updates `official.json`                                         |
| `foodpulse/datagov.py`       | Fetches mandi prices from data.gov.in: the daily feed and its archive      |
| `foodpulse/mandi.py`         | Saves the mandi rows, and writes their part of `prices/` and `health.json` |
| `foodpulse/doca.py`          | Fetches and reads DoCA's daily retail price report                         |
| `foodpulse/retail.py`        | Saves DoCA's prices, and writes their part of `prices/` and `health.json`  |
| `foodpulse/prices.py`        | Updates one source's fields in `prices/<slug>.json`                        |
| `foodpulse/health.py`        | Updates one source in `health.json`                                        |
| `foodpulse/history.py`       | Links the old CPI series to the 2024 base and writes `history/`            |
| `foodpulse/mandi_history.py` | Reads past mandi prices from data.gov.in's archive into `history/`         |
| `foodpulse/model.py`         | The model: writes `backtest.json` and the nowcasts                         |
| `foodpulse/ledger.py`        | Adds the commit that published each nowcast to `ledger.json`               |
| `foodpulse/checks.py`        | The checks for every file in PIPELINE-DATA.md, and between files           |
| `foodpulse/files.py`         | Where files live, and writing them safely                                  |
| `raw/mandi/`                 | The mandi rows as fetched, one file per day                                |
| `raw/doca/`                  | DoCA's prices as fetched, one file per price date, and `revisions.csv`     |
| `raw/cpi2012/`               | The old CPI series (base 2012) as fetched                                  |
| `raw/mandi-archive/`         | The archive's mandi rows for the sampled days, by item and year            |
| `history/`                   | The training history: linked CPI indices and monthly mandi prices, and `mandi-dropped.csv`, the mandi state-days left out as unit slips |
| `practice/`                  | Practice nowcasts, made before going live. The site and the ledger never read them |

## The item table

`items.csv` has one row for each of the 138 items in the CPI 2024 **Food** group, the group behind the food price index (CFPI).

| Column            | Meaning                                                               | Source                                                                                              |
| ----------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `slug`            | The item's ID in every file                                           | Chosen here; never change one once files use it                                                     |
| `name`            | The name shown on the site                                            | MoSPI's name, tidied                                                                                |
| `group`           | Used by the Drivers waterfall to combine items                        | The CPI 2024 class, with eggs, pulses and spices split out as in the 2012 series' subgroups         |
| `cpi_code`        | The item's COICOP 2018 code, such as `01.1.7.2.1.01`                  | MoSPI, Annex 5.3d                                                                                   |
| `mospi_item_code` | The `item_code` that MoSPI's CPI API uses                             | MoSPI's MCP server (`get_metadata`, base 2024)                                                      |
| `cpi_name`        | MoSPI's own name for the item                                         | MoSPI, Annex 5.3d                                                                                   |
| `cpi_weight`      | All-India combined weight, as a percentage of the whole CPI           | Annex 5.3d: "Share in All India" added up over every state and sector                               |
| `cpi2012_name`    | The item's counterpart in the old CPI series (base 2012), if any      | Chosen here: the old item with the closest name, as MoSPI's MCP server lists it (base 2012)         |
| `retail_unit`     | The unit of DoCA's retail price: `kg`, `litre` or `dozen`             | See [The retail prices](#the-retail-prices)                                                         |
| `doca_names`      | DoCA's names for the item, separated by `;`                           | The names in DoCA's daily report on 15 December 2026                                                |
| `mandi_names`     | The item's commodity name in the data.gov.in mandi feed (one at most) | The feed on 15 December 2026. Where it had several names for an item, the one most markets reported (leafy vegetables excepted, see below) |
| `notes`           | Anything unusual about the row                                        |                                                                                                     |

`items.json` takes `weight_in_food_pct` from `cpi_weight` as a share of the food total, rounded to 4 decimals. An item has a retail feed when it has a DoCA name and a known unit, and a mandi feed when it has a mandi name.

The weights were checked against MoSPI's own figures:

- The food items add up to 34.7777% of the CPI, as in Annex 5.3b.
- Tomato, onion, potato, garlic, tur, peas, copra and coconut oil match the weights printed in the January 2026 CPI press release.

Sources:

- [Expert Group Report on the CPI revision](https://www.mospi.gov.in/uploads/Marquee/doc-0aee0026-bf32-4213-ae4f-c5308088444e.pdf) (MoSPI, January 2026), and its [Annex 5.3 weights workbook](https://www.mospi.gov.in/uploads/documents/documents/1769670019171-Annex_5.3.xlsx)
- [CPI press release for January 2026](https://www.mospi.gov.in/uploads/latestreleasesfiles/1770893247472-Press%20Relase%20of%20CPI%20for%20Jan26.pdf)
- [Lok Sabha unstarred question 5099](https://fcainfoweb.nic.in/PMS/writereaddata/2025_LS_B_5099.pdf) (2 April 2025)
- MoSPI's MCP server, `https://mcp.mospi.gov.in/`

## The official figures

`python -m foodpulse official` fetches the all-India combined food index and its 138 item indices from MoSPI's MCP server (`https://mcp.mospi.gov.in/`). It needs no account. Month-on-month changes are worked out from MoSPI's indices and rounded to 2 decimals. Year-on-year rates are MoSPI's own.

**Provisional and final:** MoSPI first publishes a month as provisional, and makes it final with the next month's release. Its API serves only today's figure, so each run does this:

- **The newest month** is saved as provisional. Once saved, a provisional figure is never changed, because scores use it.
- **The month before** gets its final figure.
- **A month whose provisional figure was never saved**, because a release was missed, is filled from today's figure. The run prints a note about it.
- **A change after a month is final** is also reported in a note. The file keeps the final figure.

**Release times:** CPI comes out at 4 PM IST on the 12th of the next month, or on the next working day if the 12th falls on a weekend. This rule matches every release in MoSPI's advance release calendar for 2026. Public holidays also move the release, and the code doesn't know about them.

**History from before the pipeline:**

- **From February 2025.** The file starts in February 2025. MoSPI has no food index for December 2024 on the 2024 base, so January 2025 has no month-on-month change.
- **2025 months** were all first published together on 12 February 2026, when the new series came out. They have no year-on-year rate, and no final figure.
- **January to October 2026:** the food figures were checked against each month's press release. Only August 2026 was revised, from 110.71 to 110.73. Its first-published figures are kept in `official.py`.
- **Item figures for months before November 2026** are MoSPI's figures as of 15 December 2026, which are the final ones. The press releases don't list every item, so their first-published values aren't known.

More sources:

- [MoSPI advance release calendar 2026-27](https://www.mospi.gov.in/uploads/documents/releaseCalender/1793948871564-ARC%202026-27%20updated%20till%20October%202026.pdf) (updated to October 2026)
- [CPI press release for August 2026](https://www.mospi.gov.in/uploads/latestreleasesfiles/1789382372004-Press%20Release%20of%20CPI%20for%20August%202026.pdf) and [for September 2026](https://www.mospi.gov.in/uploads/latestreleasesfiles/1791801549227-Press%20Release%20for%20the%20month%20of%20September,%202026.pdf), which show the August revision

## The mandi prices

`python -m foodpulse mandi` reads data.gov.in's daily mandi feed, which carries Agmarknet's reports. It needs a data.gov.in API key in `DATA_GOV_IN_API_KEY`, or in the repo's `.env` file.

- **One commodity at a time:** the run asks for each of the 59 mandi names in `items.csv` separately, with a pause between calls. Reading the whole feed page by page isn't reliable: on 15 December two such reads of the same 16,330 rows each repeated some rows and missed others. A run took 2.5 minutes. It starts with the names whose newest saved rows are oldest, so names that a slow run didn't reach come first in the next one.
- **Saved rows:** the feed holds only the current day, so each run adds what it sees to `raw/mandi/<date>.csv.gz`, one file per arrival date. A row is one market's report of one commodity, variety and grade. It keeps the time it was first seen, and rows are never removed, so a row that comes in late keeps its real ingest time. A day's file is about 90 KB.
- **When a day counts:** a day's report is due at 10 PM IST that day. Until then its rows are saved but not used.
- **Prices:** for each due day, `mandi_modal_median_rs_per_qtl` is the median modal price, in rupees per quintal, over all rows for the item's mandi name. `arrivals_tonnes` is always `null`, because the feed has no arrival quantities. Only the 59 items with mandi names get a prices file, starting from the first saved day. The retail fields are kept as they are.
- **Too few rows:** a day with fewer than half its usual rows isn't used, and the run exits with an error. The usual number is the median for the same weekday over the 4 weeks before, so this check starts after a week of runs.
- **Health:** a due day is `complete` if its rows came in before 4 AM the next day. It is `partial` if they came later (a filled gap) or were too few. It is `missing` if no rows had come by the 6 AM retry. The source is `up` when the latest due day can be used, `late` when it can't, and `down` when the day before it couldn't be used either. Other sources in `health.json` are kept.
- **Errors:** if data.gov.in doesn't answer, the run still records that in `health.json`, and exits with an error. A commodity that can't be read is tried again after the others. One that still can't be read is named in a note, and the run exits with an error.
- **Time limit:** a call waits up to 30 seconds for an answer, and the whole read stops after 25 minutes. The rows read by then are saved, and the commodities left out are named in a note.

## The retail prices

`python -m foodpulse retail` reads DoCA's [daily retail price report](https://fcainfoweb.nic.in/Reports/DB/Dailyprices.aspx). It needs no account, and DoCA has said the data can be taken from its website.

- **What it reads:** the all-India average retail price of 42 commodities, for the report's date and each of the 5 days before. The pipeline uses 37 of them for 35 items. DoCA's centre-wise report has a CAPTCHA and isn't read, so there are no centre counts. If the page's layout changes, the run stops rather than misread it.
- **Saved prices:** each run adds the prices to `raw/doca/<date>.csv`, one file per price date, about 3 KB. Every report repeats the 5 days before it, so a missed run is made up by the next one, and a price DoCA revises is updated. A price keeps the time it was first seen, a changed price gets the time it changed, and a day counts as first seen when its first price was.
- **Changed prices:** when DoCA changes a price it has already shown, the old price is added to `raw/doca/revisions.csv`, with the price date, its unit, when it was first seen, the new unit and price, and when the change was seen. Rows are only ever added. Together with the day files, it shows each price as DoCA first gave it, so a backtest can use the figures that were known at the time.
- **Units:** prices per 1 kg, 1 litre (milk) and 1 dozen (eggs) are used as they are. Pack prices are turned into prices per kg: black pepper, butter, cumin and red chillies are priced per 100 g (×10), coriander per 250 g (×4) and turmeric per 50 g (×20). If DoCA's unit stops matching the item's `retail_unit`, that item's price is left out and named in a note.
- **Refined oil:** DoCA has no refined oil. The plain average of its soya, sunflower and palm oil prices stands in, on days all three have a price.
- **When a day counts:** as for mandi prices, a day is due at 10 PM IST. `retail_avg_rs` is written for every due day from the first saved price date, so the first run, on 15 December, wrote 10 to 14 December. The mandi fields are kept as they are.
- **Too few prices:** a day with prices for fewer than half of the 37 DoCA names isn't used, and the run exits with an error.
- **Health:** the DoCA source follows the same rules as the mandi source. Its days start from the first run, so 10 to 14 December have prices but no health days.
- **Errors:** if the page doesn't load after 3 tries, the run records that in `health.json` and exits with an error. Names in `items.csv` that the report lacks, and prices of 0 (no price), are named in notes.

## The CPI history

`python -m foodpulse history` links MoSPI's old CPI series (base 2012=100) to the 2024 base, so the model has years of item history to train on. Its files stay in the pipeline: the site doesn't read them.

- **The old series:** all-India combined indices from MoSPI's MCP server, for items from January 2014 and for the food index (CFPI) from January 2013, both to December 2025, when the series ended. The first run saves them as fetched in `raw/cpi2012/` (`items.csv` and `food.csv`). Later runs read them from there, unless `items.csv` names an old item the saved file lacks. An index of 0, which MoSPI serves for some fruits in February 2020, counts as no index. The first run took 1.5 minutes. Later runs take about 12 seconds, because they still fetch the new series' 2025 figures.
- **Linking:** MoSPI's own formula, from the January 2026 press release. An item's linking factor is the geometric mean of its new-series indices in 2025, divided by the geometric mean of its old-series indices in the same months, rounded to 6 decimals. Old indices before 2025 are multiplied by it. From January 2025 the history is the new series itself. The same code applied to the general index gives MoSPI's published factors exactly: 0.5222 rural, 0.5320 urban and 0.5267 combined.
- **Which old item:** MoSPI publishes linking factors only for the general index, because the new series uses a different classification (COICOP 2018). So each item's link to an old item is chosen here: `cpi2012_name` names the old item with the closest name. Some old items serve several new ones. Wheat and wheat atta both use "Wheat/ Atta – Other Sources", and cake and pastry, milk sweets and other sweets all use "Prepared Sweets, Cake, Pastry". 121 items (97.0% of food weight) have an old item. The other 17 have no history before January 2025.
- **Gaps:** no old item has an index for March to May 2020. MoSPI didn't publish those months. In the old series, mango, litchi, pears, berries, kharbooza, singara and jackfruit have been priced only in season since late 2018. They are linked on the 2025 months the old series has, 2 to 5 of them.
- **The seam:** January 2025's change on the history compares a new-series index with a linked old one, so it isn't a real price change. For the food index it is −4.42%, against −2.95% on the old series alone. For tomato it is −37.6% against −35.1%.
- **Agreement in 2025:** the food index's monthly changes on the two series had a correlation of 0.98 and differed by 0.22 points on average. For 26 items they agreed poorly (correlation below 0.3) or couldn't be compared. Most of these change little from month to month, and they include tea, chips, ice cream and sweets.

| File                    | What it holds                                                                                                                                  |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `history/cpi-items.csv` | One row per month from January 2014 to December 2025, and one column per item in `items.csv` order. A blank cell has no index                  |
| `history/cpi-food.csv`  | The food index, one row per month from January 2013 to December 2025                                                                           |
| `history/links.csv`     | Per item, and for the food index (`food`): the old item, its code, the linking factor, the months it rests on, and the 2025 agreement and seam |

`links.csv` columns: `overlap_months` (months of 2025 both series have), `mom_pairs` (month-on-month changes both have), `mom_corr` (their correlation; blank with fewer than 3 changes, or when either series is flat), `mom_gap_pp` (their average gap, in percentage points), and `seam_linked_pct` and `seam_old_pct` (the change into January 2025 on the history and on the old series alone).

## The model

The model, `ridge-v1`, nowcasts each item's month-on-month change, then adds the items up as MoSPI does: each item's change is weighted by its CPI 2024 weight times its index the month before. With the official item changes, this gives the official food change. Each item gets one of three methods:

- **`bridge`, for the 59 items with a mandi name.** A ridge regression links the item's index change to two inputs, with a dummy for each calendar month: its mandi price change, and its own index change the month before.
  - **Why the month before:** retail prices of cereals, oils and spices follow wholesale prices over several months. In the backtest it roughly halved the miss for wheat and dry chillies on their own index.
  - **When last month's change is missing:** that month's seasonal average stands in for it. That happens for February 2025, after the series join, and June 2020, after the months MoSPI didn't publish.
  - **The mandi change is worked out market by market.** Each market's average price this month is set against its own average last month, over the markets that reported in both, and the median of those changes is taken. Markets joining or leaving the feed don't move it. For potato in 2025–26, this change has a correlation of 0.92 with the CPI change, against 0.59 for the change in the all-India median.
  - **Market names lose the " APMC"** that Agmarknet added in November 2025, so markets stay matched across the renaming.
  - **A bridge needs 36 earlier months** with all three figures. Until then, and in a month with fewer than 3 matched markets, the item is `seasonal`.
- **`retail`, for items with a DoCA price but no mandi name.** These include milk, refined oil, atta, ghee and eggs, 24.9% of food weight in all. They take their retail price change as it is: this month's average price against last month's, when both months have at least 10 days of prices. DoCA's prices start on 10 December 2026, too recently to fit a model, so a fitted model can replace this once about a year of prices has built up.
- **`seasonal`, for every other item.** A ridge regression on one input, the item's own index change the month before, with a dummy for each calendar month. So it gives the item's usual pattern through the year, plus whatever carries over from last month. It uses the same penalty and the same rule for a missing last month as the bridge.
  - **Before 36 earlier months:** the item's average change in the same calendar month over the last 3 years. If none of those months has a figure, it's the average of the last 12 months, and failing that 0.
  - **Why last month's change:** in the backtest from 2017, it cut the average miss on the item's own index against the 3-year average: refined oil 1.91 to 1.07 pp, wheat atta 0.78 to 0.43, ghee 0.58 to 0.31, milk 0.29 to 0.21 and chicken 2.54 to 2.30.

**What the models learn from:**
- **The months:** every earlier month with an index change, a mandi change and last month's index change (the `seasonal` model needs no mandi change). That is the linked old series from March 2014, and the new series from March 2025 to the latest release.
- **The mandi prices:** the sampled days in `history/`, with the unit slips in `mandi-dropped.csv` left out. A monthly run adds last month's days (see [Running on GitHub](#running-on-github)).
- **The join:** January 2025, where the old series joins the new one, is left out of everything learned from past changes, including the seasonal averages. Its linked change isn't a real price change.
- **The ridge penalty:** it is 1, with each input scaled to unit variance and the intercept not penalised. It was chosen as the best of 0.1 to 300 on the food miss over 2017–2024, so the 2025–26 months played no part in choosing it.

**The likely range:** the nowcast plus or minus the 80th percentile of the backtest's past misses on the food index.
- **Old-series months:** from January 2017, the items with an official change are added up with the 2024 weights, and so is the backtest's nowcast for them.
- **New-series months:** the official food change against the backtest's nowcast.

**The baselines:**
- **Random walk:** last month's official food change. For February 2025, it's the old series' change for January 2025, −2.95%, which is what was published then.
- **Seasonal:** the food index's 3-year average for the calendar month.
- **Raw prices:** the covered items' raw price changes, added up in the same way.

**Year on year:** from last month's official rate, as (1 + last month's rate) × (1 + the nowcast) ÷ (1 + the change in the same month a year ago).

### The backtest

`python -m foodpulse backtest` nowcasts every month from February 2025 to the latest official month. Each month uses models fitted only on the months before it, and the whole month's prices, as a run on the 1st of the next month would. There are no past retail prices, so retail items are `seasonal` in the backtest. It writes `backtest.json`:

- **`months`:** each month's nowcast and the three baselines.
- **`items`:** each bridge item's average miss on its own index from 2017, with the baselines' misses on the same months.

It takes about 2 minutes, most of it reading the 5 million saved mandi rows.

Results on 21 December 2026, over the 22 months from February 2025 to November 2026:

| Method | Average miss on the food index (pp) |
| ------ | ----------------------------------- |
| Model  | 0.34                                |
| Last month's figure (random walk) | 0.60   |
| Seasonal average | 0.80                    |
| Raw prices | 1.25                          |

The direction was right in 20 of 22 months. 20 of 22 fell inside an 80% range built from the misses before them. That range is now the nowcast plus or minus 0.64 pp.

### A nowcast

`python -m foodpulse nowcast early|month-end|final [YYYY-MM]` writes `nowcasts/<month>-<run>.json`.

- **The month:** without one, the early run is for this month, and the month-end and final runs are for last month.
- **The prices used:** the early run uses prices up to the 15th, and the other two the whole month.
- **Mandi changes:** this month's daily files in `raw/mandi/` are set against last month's days, from the daily files and the archive's sampled days. A day in both counts once, from the daily file.
- **Refusals:** a nowcast needs last month's official figures. It is refused for a month MoSPI has already released, and for a run whose last price day hasn't come yet. A file is never replaced once written.
- **Fields always `null`:** `coverage.retail_centres` and `arrivals_vs_3y_avg_pct`, because the feeds have no centre counts or arrival quantities.
- **Practice runs:** with `--practice`, the file goes to `practice/<month>-<run>.json` instead. It is made, checked and never replaced in the same way, but the site and the ledger never read it, so its month doesn't count as live. Practice runs start with December 2026: the month-end run on 1 January 2027 and the final run on 10 January, scored when MoSPI releases December on 12 January. December's early run is left out, because its day had passed and the daily mandi files start on 15 December. The first live run is January 2027's early run on 16 January.

## Running on GitHub

Three GitHub Actions workflows in `.github/workflows/` run the pipeline. Each does nothing until a repository variable switches it on (Settings > Secrets and variables > Actions > Variables).

**Daily ingest** (`ingest.yml`) is set for 10 PM IST, when the day's reports are due, and 6 AM IST, the retry for late reports. Two earlier runs, at 2:13 PM and 5:43 PM IST, save the day's mandi rows so far. It can also be started by hand.

- **What it runs:** `retail`, `mandi` and `official`, then `check`. `official` runs only at 10 PM and when started by hand. At 10 PM it picks up MoSPI's 4 PM release on the same day.
- **What it commits:** `pipeline-data/` and the raw store in `raw/`, as one commit by `github-actions[bot]`. A run with nothing new commits nothing.
- **When a source fails:** the run still commits, so `health.json` records the source as late or down. Then the run is marked as failed in the Actions tab. The mandi step stops after 35 minutes, so a slow data.gov.in can't keep the other sources from being committed.
- **Why the earlier runs:** GitHub starts scheduled runs late. From 28 to 31 December 2026 the 10 PM run started between 3:49 and 6:14 AM, and the 6 AM run between 12:33 and 1:05 PM. By about 5 AM the mandi feed has dropped the day before, so a day read only by a late run can be lost. 28 and 30 December were lost this way, when data.gov.in was also slow, and were filled from its archive.
- **To switch it on:** add the secret `DATA_GOV_IN_API_KEY` and set the variable `PIPELINE_INGEST` to `on`.

**Nowcast** (`nowcast.yml`) runs at 9 AM IST on the 16th (`early`), the 1st (`month-end`) and the 10th (`final`). The day in IST picks the run. Started by hand, it asks for the run, and optionally the month.

- **Publishing takes two commits.** First the nowcast file is written, checked, committed and pushed. Then `ledger` adds that commit to `ledger.json`, which is committed and pushed in turn.
- **Running it again is safe.** A nowcast already published isn't written again, and the ledger step changes nothing when the file is already in the ledger. So a run that failed between the two commits is finished by running it again.
- **To switch it on:** set the variable `PIPELINE_NOWCASTS` to `practice` or `on`. With `practice`, each run writes `pipeline/practice/`, commits it as "Practice nowcast for ...", and skips the ledger. With `on`, runs are live. A month with a ledger entry counts as live on the site, so `on` waits for the first live nowcast: switch from `practice` to `on` after the final practice run on 10 January 2027, before January's early run on 16 January.

**Monthly mandi history** (`mandi-history.yml`) runs at 11 AM IST on the 5th. It can also be started by hand.

- **What it runs:** `mandi-history`, which reads the sampled days not yet on file: normally last month's 4 days for the 59 items, about 250 calls. Then it works out `history/mandi.csv` again.
- **Why it's needed:** a nowcast reads the daily mandi files only for its own month and the month before. Older months come from the archive's sampled days. Without this run, the archive's days would stop at November 2026. From the February 2027 early run on, no later month would then have a mandi change, so the model would stop learning from new months.
- **Why the 5th:** in December 2026 the archive was a day behind. A month's archive days are first needed on the 16th of the month after next: December 2026's on 16 February.
- **What it commits:** `raw/mandi-archive/` and `history/`. A run that stops early still commits what it read, and is then marked as failed. The next run picks up from there.
- **Late rows:** the archive still adds late reports weeks afterwards. Tomato on 19 November 2026 had 753 rows on 15 December and 768 on 21 December, with the same median price. Days already on file aren't read again, so rows added after the run are missed.
- **To switch it on:** it uses the same secret and the same variable, `PIPELINE_INGEST`, as the daily ingest.

**The ledger:** `python -m foodpulse ledger nowcasts/<file>` adds an entry only for a file whose commit is already on GitHub (`origin/main`), that was added once and hasn't changed since. `committed_at` is that commit's time, in IST. It needs the repo's full history, so the workflow clones all of it, and the command refuses a shallow clone.

**All three workflows:**

- **One at a time:** they share a concurrency group, so a nowcast never pushes while an ingest does. Runs that have to wait queue up (`queue: max`); by default GitHub would cancel a waiting run when a newer one arrives. Each starts from `main` as it is when its turn comes, and pulls before it pushes.
- **Time limits:** 45 minutes for the ingest, 30 for a nowcast and 120 for the mandi history.
- **The raw store has to be on GitHub before the ingest is switched on.** Each run adds to the saved rows in `raw/`, and the prices files are worked out from them. The ingest should then run only on GitHub, so that there is one copy of `raw/`.

**Reaching the sources from GitHub:** tested on 21 December 2026 from a GitHub runner, which is outside India. All three answered. DoCA's report page took 73 seconds; the scraper waits up to 120 seconds a try, 3 times. data.gov.in's live feed and its archive took about 2 seconds, and MoSPI's MCP server 1 second. Since then data.gov.in has often stalled when called from GitHub: 3 of the first 7 ingest runs reached the 45-minute limit.

## Not settled yet

- **Mandi names:** these come from one day's feed. Each `mandi` run names any that have no rows on the latest due day.
- **One name per item:** 17 items had several names in the feed, often with prices far apart, such as whole tur (about ₹8,900 a quintal on 15 December) and tur dal (about ₹13,000). Each keeps the name the most markets reported that day, so the three pulses use the whole grain. Some were close: Mousambi (90 markets) over Orange (83), Bottle gourd (329) over Bitter gourd (317), and Dry Chillies over Chili Red (13 each). The counts come from one December day. Leafy vegetables are the one exception: they use Spinach, not Amaranthus, which more markets reported. The archive has no Amaranthus from 12 November 2025 on, while Spinach runs unbroken from 2014 (changed 21 December 2026).
- **When the feed changes day:** the feed grows during the day. On 30 December 2026 it still held the day before at 4:20 AM IST, and on 29 December it had moved on by 6:14 AM. So the 6 AM retry doesn't see the day before, even when it starts on time.
- **When DoCA's report comes out:** the report for 15 December was already up at 7:55 PM. When it usually comes out isn't known yet.
- **DoCA changes prices:** on the morning of 21 December, 12 of the 19 December prices (cereals, pulses and salt) and 1 of the 20 December prices differed from the evening before, by about 1% or less. The old prices weren't kept then. From 21 December they go to `raw/doca/revisions.csv`. How often this happens isn't known yet.
- **DoCA rows not used:** the report also prices garlic and ginger (per 250 g), broken rice, and gram dal a second time as "Gram Dal(Bharat Dal Adjusted)". Gram dal uses the plain "Gram Dal" row. Garlic and ginger have no DoCA name in `items.csv`, so they have no retail feed.
- **Tea:** DoCA prices tea leaves. In CPI 2024 tea leaves are under Beverages, outside the food index, so no row uses DoCA's tea price.
- **Retail items are untested:** the backtest can't score the `retail` method, because there are no past retail prices. December 2026's retail items are `seasonal` too, since November has no prices. The first month with a retail change is January 2027.
- **Chicken:** it has no price feed and is 4.5% of food weight, the largest single source of the backtest's food miss: about 0.11 pp of it on average in 2025–26. The archive's "Hen" and "Cock" prices barely track the CPI's chicken index (correlations of 0.27 and 0.13, market by market), and no official daily broiler price was found. So chicken is `seasonal`.
