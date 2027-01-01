# FoodPulse hand-off

Status on 14 Dec 2026. **Every figure on the site is sample data until 16 Jan 2027**, and the site says so: there is a "Sample" tag in the header and a disclaimer in the footer.

For setup commands and the folder map, see [README.md](README.md).

## What's built

FoodPulse is the public website for a daily nowcast of India's CPI food inflation. The nowcast is published before MoSPI's release on the 12th and scored against it each month. This repo contains the website only. The data pipeline that will produce the real figures is not part of it.

**Stack:**
- Next.js 15.5 (App Router) and React 19
- Tailwind CSS v4 and shadcn/ui
- next-themes for the theme switch, Framer Motion for the phone menu, lucide-react for icons
- Work Sans, bundled in `src/fonts/`

The page designs come from Subframe, and the colours (light and dark) come from the Claude Design file.

**Pages:**

| Route | What it shows |
|---|---|
| `/` | This month's nowcast, its likely range, nowcast vs official chart, key stats, what moved the index |
| `/track-record` | Live record (with commit proof), 2026 backtest chart and a month-by-month miss table against three baselines |
| `/drivers` | How the month's change adds up by item, and a table of items with daily price feeds |
| `/drivers/tomato` | Item page: daily retail and mandi prices, item index by month, backtest error. Data in `src/data/items.ts` |
| `/method` | How the nowcast is made, when it runs, data sources, the CPI base change, scoring rules, model changes |
| `/data-health` | Whether each source reported on time, and DoCA centres reporting each day |
| `/api/nowcast` | The latest nowcast as JSON (sample, static) |

Also served: `sitemap.xml`, `robots.txt`, favicon and app icons, the web manifest, and a 1200×630 OG image.

**Built-in behaviour:**
- **Theme:** Light, Dark and System. The choice is saved in `localStorage` under `fp-theme`.
- **Layout:** phones (767px and below) use the `mobile:` variant. Below 600px the header collapses into a menu.
- **Accessibility:**
  - There's a skip link, and every focusable element shows a visible focus ring.
  - Charts have text labels.
  - Wide tables and charts are scroll areas you can reach with the keyboard. Tab to them, then use the arrow keys.
- **Site settings:** name, address and sample-data date are in `src/data/site.ts`. The address comes from `NEXT_PUBLIC_SITE_URL`. If that's not set, it falls back to `https://food-nowcast.vercel.app`.

**QA (Step 10, 14 Dec 2026, production build):**
- **axe-core:** 0 WCAG A/AA violations on all 6 pages, in light and dark, at 375, 768 and 1440px.
- **Lighthouse:** Accessibility, Best Practices and SEO are 100 on every page, mobile and desktop. Performance is 90–95 on mobile and 100 on desktop.
- **Screenshots:** every page at 375, 768 and 1440px, light and dark, saved in [`qa/screenshots/`](qa/screenshots/).
- **SEO:** titles and descriptions are unique on every page, and `sitemap.xml`, `robots.txt` and the OG image are all in place.
  - **Open issue:** Home has two `<h1>` elements, one for phones and one for desktop. Only one shows at a time, but crawlers see both.
- **Build:** `npm run lint` and `npm run build` pass.

**Deployment (Step 11, 1 Jan 2027):** the site is live at [food-nowcast.vercel.app](https://food-nowcast.vercel.app), on Vercel's free Hobby plan.
- **Public site:** Vercel is linked to the GitHub repo, so a push to `main` should rebuild it. This hasn't been seen yet for the pipeline's own commits. It shows sample data, because `FOODPULSE_DATA` is not set for Production.
- **Preview builds:** they show the real data with the practice nowcasts (`FOODPULSE_DATA=pipeline`, `FOODPULSE_NOWCASTS_DIR=pipeline/practice`). Opening one needs a login to the project's Vercel account.
- **Site address:** `NEXT_PUBLIC_SITE_URL` is set for both.
- **Web Analytics:** it's turned on in Vercel. The `<Analytics />` component in `src/app/layout.tsx` sends the visits.

## Still to do

These three items are copied from README.md:

1. Switch the site to the pipeline's output for the first live nowcast on 16 Jan 2027. The pages already read `pipeline-data/` when the site is built with `FOODPULSE_DATA=pipeline`. The code is in `src/lib/pipeline/` and the file format is in [PIPELINE-DATA.md](PIPELINE-DATA.md). Without it, every page reads the sample data in `src/data/`, which has only the Tomato item page. With pipeline data every item with a price feed gets a page, 72 of them now.
2. The range tabs (6M / 12M / All, 30D / 60D / 1Y, 24 hours / 7 days / 30 days) and the Month and Item selects don't do anything yet. Wire them up once real data is in.
3. The "On this page" list on the Method page isn't linked yet. Add `id`s to the sections and turn the list into links.

## Adding Microsoft Clarity or Hotjar

Both tools record sessions and draw heatmaps, so pick one. Clarity is free. Add it the same way in either case: one script in the root layout, switched on by an environment variable that is set only in production. That way local and preview builds don't record anything.

### Microsoft Clarity

1. Create a project at [clarity.microsoft.com](https://clarity.microsoft.com) and copy its project ID.
2. In `src/app/layout.tsx`, import `Script` and add it inside `<body>`, after the `ThemeProvider`:

   ```tsx
   import Script from "next/script";

   const clarityId = process.env.NEXT_PUBLIC_CLARITY_ID;

   // inside <body>, after </ThemeProvider>
   {clarityId && (
     <Script id="ms-clarity" strategy="afterInteractive">
       {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${clarityId}");`}
     </Script>
   )}
   ```

   Check this snippet against the one on your project's setup page, which is the authoritative version.
3. Add `NEXT_PUBLIC_CLARITY_ID=` to `.env.example`. In Vercel, set the real value for the **Production** environment only, then redeploy.
4. Open the live site, then confirm in Clarity's dashboard that a session has arrived. This can take a little while.

### Hotjar

1. Create a site in Hotjar and copy its tracking code. Hotjar's guide to [installing the tracking code](https://help.hotjar.com/hc/en-us/articles/36819972345105-How-to-Install-Your-Hotjar-Tracking-Code) shows where to find it. Newer accounts may be given a Contentsquare tag instead. Use whichever code your account gives you.
2. Add it the same way as Clarity: a `<Script id="hotjar" strategy="afterInteractive">` in `layout.tsx`, with the snippet's JavaScript inside. Replace the hard-coded site ID with `process.env.NEXT_PUBLIC_HOTJAR_ID`.
3. Set `NEXT_PUBLIC_HOTJAR_ID` in Vercel for Production only, redeploy, and use Hotjar's install check to confirm it works.

### For either tool

- **Consent:** since 31 Oct 2025, Clarity has enforced consent signals for visits from the EEA, UK and Switzerland. If those visits have no signal, they are treated as "consent denied". If you add a cookie banner, pass the visitor's choice to Clarity through its [consent API](https://learn.microsoft.com/en-us/clarity/setup-and-installation/consent-management). For visitors in India, check obligations under the DPDP Act. Whichever tool you choose, mention it in a privacy notice. The site doesn't have one yet.
- **Masking:** the site has no forms or personal input, so the default masking settings are enough.
- **Performance:** run Lighthouse again on mobile after adding either tool, since mobile Performance is currently 90–95. If it drops below 90, change `strategy` to `"lazyOnload"`.
- **Security headers:** the site has no Content Security Policy at the moment. If one is added later, it must allow the tool's script and data domains.

## Maze usability test plan

**Goal:** find out whether a first-time visitor can:
- tell what FoodPulse is
- read this month's estimate
- judge how accurate it has been
- tell that the figures are sample data, not official ones.

**Before you run it:**
- **Public URL:** the site has to be live first (Step 11).
- **Maze plan:** [live website testing](https://help.maze.co/hc/en-us/articles/9768967895059) needs a paid Maze plan.
- **Snippet:** to get expected paths and heatmaps, add Maze's snippet to every page, the same way as Clarity above, and click **Verify** in Maze. Without the snippet, the test still runs on any public URL, but Maze can't show expected paths or heatmaps.
- **Answers:** the expected answers below use the current sample figures. Update them if the data changes before the test.

**Participants:**
- 5 to 8 people who have never seen the site.
- About half on phones, because the phone layout of Home is different.
- A mix of people who follow economic news and people who don't.

**Tasks.** Every task starts on the Home page.

| # | Task (as the participant sees it) | Success looks like | What it tells us |
|---|---|---|---|
| 1 | "Take a look at this page for a few seconds. What does this site tell you?" (open answer) | Mentions food prices or inflation in India, and an estimate for this month | Whether the hero explains the product |
| 2 | "What does FoodPulse expect India's food inflation to be this month, and how sure is it?" | About +0.62%, with a likely range of +0.31% to +0.93% | Whether the headline number and range read clearly. **On phones the hero shows a gauge, not the number**, so compare phone and desktop answers. |
| 3 | "How close was FoodPulse's estimate for last month to the official number?" | Predicted +0.41% vs official +0.55%, a miss of 0.14 pp. It can be found on Home or on Track record. | Whether visitors can find and read the track record |
| 4 | "Which food item is pushing prices up the most this month? Find its daily prices." | Reaches the Tomato page through Drivers | Whether the Drivers page and item links can be found |
| 5 | "Are the figures on this site official numbers?" | Says they're sample data or not official, citing the Sample tag or the footer | Whether the sample labelling is noticed |

**After each task:** ask "How easy was that?" on a scale of 1 (very hard) to 7 (very easy).

**At the end:**
- "What, if anything, was confusing?"
- "Would you check this site again before the official figure comes out? Why or why not?"

**Measures:** task success (direct or indirect path), misclick rate, time on task and the ease score. Maze reports all of these.

**Steps:**
1. Try the test with one or two people first, and fix any task wording that confuses them.
2. Send it to the full group.
3. Treat any task that fewer than 4 out of 5 participants complete as something to redesign.
