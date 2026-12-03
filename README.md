# Live site

https://ai-news-nu-eight.vercel.app/

# AI News Terminal

A Bloomberg-style dashboard for tracking AI headlines, startup funding, semiconductor news, IPO activity, and AI-adjacent market movers in one live terminal view.

**Live site:** https://ai-news-nu-eight.vercel.app/

## Features

- **Market ticker** for 25 AI, cloud, and semiconductor names (NVDA, AMD, TSM, ASML, ARM, MSFT, GOOGL, META, CRWV, SNOW, and more), using live quotes from `yahoo-finance2`.
- **Categorized news panels** for Headlines, Agentic AI, AI Startups, Semiconductors, and IPO Watch, aggregated from 11+ RSS feeds (TechCrunch, The Verge, VentureBeat, MIT Technology Review, Wired, Ars Technica, Semiconductor Engineering, EE Times, Crunchbase News, Nasdaq, Hacker News). Feeds are fetched independently, so one failing feed does not take down the rest.
- **Bubble Watch**: a set of AI-bubble indicators (valuation spread, private mega-round valuations, hyperscaler CapEx vs. AI revenue, Taiwan risk, HBM/DRAM pricing, insider selling, enterprise AI ROI, ETF momentum). Each has a severity (green, yellow, orange, red), a dot-com-era parallel, and a thesis. Four indicators (semis forward P/E, SOXX/SMH momentum, picks-and-shovels breadth, and the MU memory canary) are scored from live Yahoo quotes; the rest use a hand-written baseline that a burst of matching headlines (6+ in 48h) can escalate one level. Live headlines are keyword-matched to the indicators they relate to.
- **Earnings table**, **economic calendar** (a static, hand-maintained event list), and an **options calculator** (Black-Scholes).
- Server-side keyword categorization, duplicate filtering, and cached refreshes.

## Tech stack

- Next.js 15 (App Router), React 19, TypeScript
- Route handlers under `app/api/*` fetch and cache data on the server; the page itself is a client component that polls those routes
- `rss-parser` for feeds, `yahoo-finance2` for quotes
- Deployed on Vercel; CI on GitHub Actions (type-check, build, lint, offline evals)

## Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser (client components, app/page.tsx)"]
    TB[TickerBar<br/>poll 30s]
    NF[NewsFeed x5<br/>poll 10 min]
    BW[BubbleWatch<br/>poll 60s]
    EA[EarningsTable]
    CF[CalendarFeed]
    OC[OptionsCalculator<br/>Black-Scholes in browser]
  end

  subgraph Vercel["Next.js on Vercel (Node runtime)"]
    RS[/api/stocks/]
    RN[/api/news/]
    RB[/api/bubble/]
    RE[/api/earnings/]
    RC[/api/calendar/]
    subgraph lib["lib/"]
      ST[stocks.ts]
      FD[feeds.ts<br/>fetch, dedupe, categorize]
      BM[bubble-market.ts]
      BU[bubble.ts<br/>scorers + news heat]
      ER[earnings.ts]
      CA[calendar.ts<br/>static events + IPO pipeline]
    end
    DC[(Next data cache<br/>unstable_cache)]
    CDN[(Vercel edge cache<br/>s-maxage=30)]
  end

  subgraph External["External sources"]
    YF[Yahoo Finance<br/>yahoo-finance2]
    RSS[12 RSS feeds<br/>TechCrunch, Verge, HN, ...]
    NQ[Nasdaq earnings API]
  end

  TB --> RS
  OC --> RS
  NF --> RN
  NF -. top tab .-> RB
  BW --> RB
  EA --> RE
  CF --> RC

  RS --> CDN --> ST --> YF
  RN --> FD
  RB --> FD
  RB --> BM --> YF
  RB --> BU
  RE --> ER --> NQ
  RC --> CA
  FD <--> DC
  ER <--> DC
  FD --> RSS
```

**How it fits together**

- **Client.** `app/page.tsx` is a single client component with hash-based tabs (`#top`, `#bubble`, ...). Every panel is mounted at once and hidden with CSS, so each panel fetches its own `/api/*` route on mount and polls on its own timer. The options calculator does all Black-Scholes math in the browser (`lib/options.ts`) and only calls `/api/stocks` to prefill a spot price.
- **API layer.** Thin route handlers in `app/api/*/route.ts` call into `lib/`, wrap the result as `{ updatedAt, data }`, and set cache headers. There is no database and no auth: all state is either fetched live or hard-coded in source.
- **News pipeline** (`lib/feeds.ts`). Fetches 12 RSS feeds in parallel with a 10s timeout each; a failed feed returns `[]` so the rest still render. Items are de-duplicated by link, sorted newest first, and bucketed into categories by keyword match on title and snippet (an item can land in several). The whole result is cached for 10 minutes with `unstable_cache`.
- **Quotes** (`lib/stocks.ts`, `lib/bubble-market.ts`). One batched `yf.quote()` call per request for 25 ticker symbols, and a second batched call for 20 Bubble Watch symbols (ETFs plus semis). Both routes are `force-dynamic` and rely on `Cache-Control: s-maxage=30, stale-while-revalidate=60` at the Vercel edge.
- **Bubble Watch** (`lib/bubble.ts`). Combines the cached news with the live market snapshot. Indicators with a market scorer get a severity from live data (`basis: 'market'`); the rest keep a hand-written baseline (`basis: 'manual'`) that news heat can bump one level. A composite score is the average of the severities. If Yahoo fails, everything falls back to the baseline.
- **Earnings** (`lib/earnings.ts`). Calls the public Nasdaq calendar API for the next 7 days (ET), keeps companies with market cap of at least $10B, and caches for an hour.
- **Calendar and IPO pipeline** (`lib/calendar.ts`). Hand-maintained arrays in source, filtered to upcoming dates at request time.
- **Quality gates.** GitHub Actions runs type-check, build, lint, and offline evals (`evals/run.ts`) on every push and PR to `main`. Vercel deploys `main` to production.

See [`PRD/PRD.md`](PRD/PRD.md) for the product requirements and [`PRD/SCALING_TODO.md`](PRD/SCALING_TODO.md) for the scaling roadmap.

## Requirements

- Node.js 18 or newer
- npm
- Internet access for live RSS feeds and quote data

## Run locally

```sh
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). For a production build, use `npm run build` and `npm start`. To use another port, run `PORT=3001 npm run dev`.

## API routes

- `GET /api/news`: categorized feed buckets (`top`, `agentic`, `startups`, `semiconductors`, `ipo`) with an `updatedAt` timestamp
- `GET /api/stocks`: current quotes with symbol, company name, price, change, percent change, and currency
- `GET /api/earnings`, `GET /api/calendar`, `GET /api/bubble`: earnings, calendar events, and Bubble Watch data

News is cached server-side for 10 minutes and refreshed by the client every 10 minutes. Stock quotes are cached for 30 seconds and refreshed by the client every 30 seconds. Earnings are cached for an hour.

## Testing

Lightweight evals check that data comes back in the expected shape and range:

```sh
npm run eval            # all evals
npm run eval:offline    # Black-Scholes put-call parity and calendar shape (no network)
npm run eval:network    # stocks, news, and bubble score (calls external APIs)
```

CI runs the type-check, build, lint, and the offline evals on every push and pull request to `main`.
