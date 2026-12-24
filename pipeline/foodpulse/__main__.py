"""Command line. Run from the pipeline/ folder:

    python -m foodpulse items       write pipeline-data/items.json from items.csv
    python -m foodpulse official    fetch MoSPI's figures and update pipeline-data/official.json
    python -m foodpulse mandi       fetch today's mandi prices and update prices/ and health.json
    python -m foodpulse retail      fetch DoCA's retail prices and update prices/ and health.json
    python -m foodpulse history     link MoSPI's old CPI series to the 2024 base, in pipeline/history/
    python -m foodpulse mandi-history [--empty] [slug ...]
                                    read past mandi prices from data.gov.in's archive, in history/
                                    (--empty: also read again the days on file with 0 rows)
    python -m foodpulse backtest    run the model over past months, in pipeline-data/backtest.json
    python -m foodpulse nowcast early|month-end|final [YYYY-MM] [--practice]
                                    write pipeline-data/nowcasts/<month>-<run>.json (never replaced;
                                    the month is this one for early, else last month; --practice:
                                    write pipeline/practice/<month>-<run>.json instead, which the
                                    site and the ledger never read)
    python -m foodpulse ledger nowcasts/<file>
                                    add the pushed commit of a nowcast file to ledger.json
    python -m foodpulse check       check every file in pipeline-data/
"""

import re
import sys
from datetime import datetime

from . import (checks, datagov, history, items, ledger, mandi, mandi_history, model, mospi,
               official, retail)
from .files import DATA_DIR, REPO_ROOT, CheckFailed


def main(argv: list[str]) -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    command = argv[0] if argv else ""

    if command == "items":
        try:
            rows = items.read_table()
            path = items.write(rows)
        except (ValueError, CheckFailed) as e:
            print(f"items.json not written:\n{e}", file=sys.stderr)
            return 1
        with_retail = sum(1 for r in rows if items.names(r["doca_names"]) and r["retail_unit"])
        with_mandi = sum(1 for r in rows if items.names(r["mandi_names"]))
        print(f"Wrote {path.relative_to(REPO_ROOT).as_posix()}: {len(rows)} items, "
              f"{with_retail} with a retail feed, {with_mandi} with a mandi feed.")
        return 0

    if command == "official":
        try:
            result, notes = official.run(items.read_table())
        except (ValueError, CheckFailed, mospi.MospiError) as e:
            print(f"official.json not written:\n{e}", file=sys.stderr)
            return 1
        months = result["months"]
        latest = months[0]
        p = latest["provisional"]
        print(f"Wrote pipeline-data/official.json: {len(months)} months, "
              f"{months[-1]['month']} to {latest['month']}.")
        yoy = "no" if p["food_yoy_pct"] is None else f"{p['food_yoy_pct']:+.2f}%"
        print(f"Latest: {latest['month']} food {p['food_mom_pct']:+.2f}% on the month, "
              f"{yoy} on the year (provisional). "
              f"Next release: {result['next_release']['month']} at {result['next_release']['at']}.")
        for n in notes:
            print(f"Note: {n}", file=sys.stderr)
        return 0

    if command == "mandi":
        try:
            res = mandi.run(items.read_table())
        except (ValueError, CheckFailed) as e:
            print(f"Mandi prices not written:\n{e}", file=sys.stderr)
            return 1
        if res.error:
            print(f"Fetch failed: {res.error}", file=sys.stderr)
        if res.feed:
            print(f"Fetched {res.feed.received:,} rows from data.gov.in.")
        for day, (n, new) in res.saved.items():
            print(f"Saved pipeline/raw/mandi/{day}.csv.gz: {n:,} rows, {new:,} of them new or changed.")
        if res.first:
            print(f"Wrote mandi prices for {res.files} items in pipeline-data/prices/, "
                  f"{res.first} to {res.last}.")
        else:
            print("No day is due yet (a day is due at 10 PM IST), so no prices files were written.")
        if res.latest:
            print(f"{res.latest_due}: {res.latest.rows:,} rows from {res.latest.markets:,} markets.")
        print(f"Agmarknet: {res.status}." + (f" {res.note}" if res.note else ""))
        for n in res.notes:
            print(f"Note: {n}", file=sys.stderr)
        return 0 if res.ok else 1

    if command == "retail":
        try:
            res = retail.run(items.read_table())
        except (ValueError, CheckFailed) as e:
            print(f"Retail prices not written:\n{e}", file=sys.stderr)
            return 1
        if res.error:
            print(f"Fetch failed: {res.error}", file=sys.stderr)
        if res.report:
            print(f"Read DoCA's report for {res.report.day}: {len(res.report.prices)} prices "
                  f"for {len(res.report.commodities)} commodities.")
        for day, (n, new) in res.saved.items():
            print(f"Saved pipeline/raw/doca/{day}.csv: {n} prices, {new} of them new or changed.")
        if res.revised:
            print(f"DoCA changed {res.revised} prices it had shown before. "
                  f"The old ones are kept in pipeline/raw/doca/revisions.csv.")
        if res.first:
            print(f"Wrote retail prices for {res.files} items in pipeline-data/prices/, "
                  f"{res.first} to {res.last}.")
        else:
            print("No day is due yet (a day is due at 10 PM IST), so no prices files were written.")
        if res.latest:
            print(f"{res.latest_due}: {res.latest.priced} DoCA prices, {len(res.latest.values)} items.")
        print(f"DoCA: {res.status}." + (f" {res.note}" if res.note else ""))
        for n in res.notes:
            print(f"Note: {n}", file=sys.stderr)
        return 0 if res.ok else 1

    if command == "history":
        try:
            res = history.run(items.read_table())
        except (ValueError, mospi.MospiError) as e:
            print(f"History not written:\n{e}", file=sys.stderr)
            return 1
        food, links = res.links[0], res.links[1:]
        print(("Fetched the old series and saved it in" if res.fetched else "Read the old series from")
              + " pipeline/raw/cpi2012/.")
        print(f"Wrote pipeline/history/cpi-items.csv: {len(links)} items linked to the old series "
              f"({res.linked_weight_pct:.1f}% of food weight), {res.first_item_month} to {res.last_month}.")
        print(f"Wrote pipeline/history/cpi-food.csv: the food index, {res.first_food_month} to "
              f"{res.last_month}. Linking factor {food.factor:.5f}.")
        print(f"Wrote pipeline/history/links.csv. In {history.OVERLAP_YEAR}, the food index's old and new "
              f"monthly changes had a correlation of {food.mom_corr:.2f} and differed by "
              f"{food.mom_gap_pp:.2f} points on average.")
        poor = [lk.slug for lk in links if lk.mom_corr is None or lk.mom_corr < 0.3]
        short = [f"{lk.slug} ({lk.overlap_months})" for lk in links if lk.overlap_months < 12]
        if poor:
            print(f"{len(poor)} items' old and new monthly changes agreed poorly or couldn't be "
                  f"compared in {history.OVERLAP_YEAR}: {', '.join(poor)}.")
        if short:
            print(f"Linked on fewer than 12 months of {history.OVERLAP_YEAR}: {', '.join(short)}.")
        print(f"{len(res.unlinked)} items have no old item, so their history starts in "
              f"{history.OVERLAP_YEAR}: {', '.join(res.unlinked)}.")
        for n in res.notes:
            print(f"Note: {n}", file=sys.stderr)
        return 0

    if command == "mandi-history":
        empty = "--empty" in argv[1:]
        slugs = [a for a in argv[1:] if a != "--empty"]
        try:
            res = mandi_history.run(items.read_table(), slugs or None,
                                    progress=lambda line: print(line, flush=True), empty=empty)
        except (ValueError, datagov.DataGovError) as e:
            print(f"Mandi history not read:\n{e}", file=sys.stderr)
            return 1
        for it in res.items:
            print(f"{it.slug} ({it.commodity}): read {it.days_read} days and {it.rows_read:,} rows this run"
                  + (f"; {it.filled} days with 0 rows on file had rows this time" if empty else "")
                  + (f"; {it.conflicts} conflicting rows (the last was kept)" if it.conflicts else "")
                  + (f"; {it.skipped} rows without a modal price" if it.skipped else "") + ".")
        print(f"Took {res.calls_seconds / 60:.1f} minutes.")
        if res.written:
            print(f"Wrote pipeline/history/mandi.csv: {res.months} months for {', '.join(res.written)}.")
        if res.dropped:
            per_item: dict[str, int] = {}
            for d in res.dropped:
                per_item[d.slug] = per_item.get(d.slug, 0) + 1
            rows_out = sum(d.rows for d in res.dropped)
            print(f"Left out {len(res.dropped)} state-days ({rows_out:,} rows) as likely unit slips: "
                  + ", ".join(f"{slug} {n}" for slug, n in sorted(per_item.items()))
                  + ". They are listed in pipeline/history/mandi-dropped.csv.")
        if res.error:
            print(f"Stopped early: {res.error}\nRun it again to pick up from there.", file=sys.stderr)
            return 1
        return 0

    if command == "backtest":
        try:
            res, data = model.write_backtest(items.read_table())
        except (ValueError, CheckFailed) as e:
            print(f"backtest.json not written:\n{e}", file=sys.stderr)
            return 1
        months = sorted(res.months)
        print(f"Wrote pipeline-data/backtest.json ({model.MODEL}): {len(months)} months, "
              f"{months[0]} to {months[-1]}, and {len(data['items'])} items scored on their "
              f"own index.")
        avg = {"model": [], "random_walk": [], "seasonal": [], "raw_prices": []}
        for m in months:
            avg["model"].append(abs(res.food[m] - res.months[m]["nowcast_mom_pct"]))
            for k, v in res.months[m]["baselines_mom_pct"].items():
                avg[k].append(abs(res.food[m] - v))
        mean_miss = {k: sum(v) / len(v) for k, v in avg.items()}
        print(f"Average miss on the food index: model {mean_miss['model']:.2f} pp, last month's "
              f"figure {mean_miss['random_walk']:.2f}, seasonal average "
              f"{mean_miss['seasonal']:.2f}, raw prices {mean_miss['raw_prices']:.2f}.")
        print(f"{res.inside} of {len(months)} months fell inside the 80% likely range.")
        return 0

    if command == "nowcast":
        practice = "--practice" in argv[1:]
        args = [a for a in argv[1:] if a != "--practice"]
        run = args[0] if args else ""
        today = datetime.now(official.IST).date()
        month = args[1] if len(args) > 1 else model.default_month(run, today)
        if run not in checks.RUNS or not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", month):
            print(__doc__.strip(), file=sys.stderr)
            return 2
        try:
            shown, data = model.write_nowcast(items.read_table(), run, month, practice)
        except (ValueError, CheckFailed) as e:
            print(f"Nowcast not written:\n{e}", file=sys.stderr)
            return 1
        f = data["food"]
        yoy = "" if f["yoy_pct"] is None else f", {f['yoy_pct']:+.2f}% on the year"
        print(f"Wrote {shown}: food {f['mom_pct']:+.2f}% on the month (likely "
              f"{f['likely_low_pct']:+.2f}% to {f['likely_high_pct']:+.2f}%){yoy}, prices to "
              f"{data['data_through']}.")
        built = items.build(items.read_table())["items"]
        weights = {it["slug"]: it["weight_in_food_pct"] for it in built}
        share: dict[str, float] = {}
        for it in data["items"]:
            share[it["method"]] = share.get(it["method"], 0) + weights[it["slug"]]
        print("Share of food weight by method: "
              + ", ".join(f"{k} {v:.1f}%" for k, v in sorted(share.items())) + ".")
        return 0

    if command == "ledger":
        if len(argv) != 2:
            print(__doc__.strip(), file=sys.stderr)
            return 2
        try:
            entry, added = ledger.add(argv[1])
        except (ledger.LedgerError, CheckFailed) as e:
            print(f"ledger.json not changed:\n{e}", file=sys.stderr)
            return 1
        if added:
            print(f"Added {entry['file']} to pipeline-data/ledger.json: commit "
                  f"{entry['commit'][:7]}, {entry['committed_at']}.")
        else:
            print(f"{entry['file']} is already in pipeline-data/ledger.json (commit "
                  f"{entry['commit'][:7]}), so nothing changed.")
        return 0

    if command == "check":
        errors, count = checks.check_folder(DATA_DIR)
        for e in errors:
            print(e, file=sys.stderr)
        if errors:
            print(f"{len(errors)} problem(s) in {count} file(s).", file=sys.stderr)
            return 1
        print(f"All {count} file(s) in pipeline-data/ pass.")
        return 0

    print(__doc__.strip(), file=sys.stderr)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
