# FoodPulse

A daily nowcast of India's CPI food inflation, published before MoSPI's release and scored against it every month.

**All figures on the site are sample data until 16 Jan 2027.**

Built with Next.js 15 (App Router), Tailwind CSS v4, shadcn/ui, Framer Motion and next-themes. The pages were taken from the Subframe designs, and the colours, including dark mode, come from the Claude Design file.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm run lint
```

Needs Node 18.18 or newer (built with Node 22).

## Where things are

```
src/
  app/
    layout.tsx              header, footer, theme provider, fonts, SEO metadata
    globals.css             colour tokens (light + dark), type scale, Tailwind theme
    page.tsx                Home
    track-record/page.tsx
    drivers/page.tsx
    drivers/[item]/page.tsx item pages (Tomato), data in src/data/items.ts
    method/page.tsx
    data-health/page.tsx
    api/nowcast/route.ts    "Latest nowcast as JSON" (sample)
    sitemap.ts, robots.ts, icon.svg, favicon.ico
  components/
    site/                   SiteHeader (phone menu), SiteFooter, ThemeSwitch, Logo
    fp/cards.tsx            Card, StatCard, LegendItem, MeterRow, RangeTabs
    ui/button.tsx           shadcn/ui Button with FoodPulse variants
  data/                     site settings and sample data
  fonts/                    Work Sans (variable), bundled so builds work offline
public/                     OG image, app icons, web manifest
```

## Theme

- Light, Dark and System, saved in `localStorage` under `fp-theme`.
- Every colour is a CSS variable in `globals.css` (`--fp-ink`, `--fp-card`, …). The Subframe class names (`text-default-font`, `bg-card`, `text-brand-700`, …) map onto those variables, so they switch with the theme.
- The hero band and the footer stay dark green in both themes. The mint countdown card on Home uses `.fp-light`, so it stays light.
- Phones (767px and below) use the `mobile:` variant, matching the Subframe breakpoint.

## Adding shadcn/ui components

`components.json` is set up, so you can run this to add more:

```bash
npx shadcn@latest add dialog
```

## Still to do

- Switch the site to the pipeline's output for the first live nowcast on 16 Jan 2027. The pages already read `pipeline-data/` when the site is built with `FOODPULSE_DATA=pipeline`. The code is in `src/lib/pipeline/` and the file format is in [PIPELINE-DATA.md](PIPELINE-DATA.md). Without it, every page reads the sample data in `src/data/`, which has only the Tomato item page. With pipeline data every item with a price feed gets a page, 72 of them now.
- The range tabs (6M / 12M / All, 30D / 60D / 1Y, 24 hours / 7 days / 30 days) and the Month and Item selects don't change anything yet. Wire them once real data is in.
- Method's "On this page" list isn't linked yet. Add `id`s to the sections and turn the list into links.
- Set `NEXT_PUBLIC_SITE_URL` on Vercel once the address is final (used for the sitemap and OG tags).
