# Scaling Roadmap and Future To-dos

Today the app is stateless: every request fans out to Yahoo, 12 RSS feeds, and the Nasdaq API, with Next's data cache and the Vercel edge cache absorbing repeat traffic. That is the right design for a small audience. The items below are ordered by when they start to matter, and each names the file or behavior it changes.

## Phase 1: Quick wins (now, no new infrastructure)

- [ ] **De-duplicate client fetches.** `page.tsx` mounts all five `NewsFeed` panels at once and each one calls `/api/news` on mount and every 10 minutes, so one visitor makes 5 identical requests (plus `/api/bubble` from the Headlines tab). Lift the fetch into a shared hook or context (or SWR / React Query) so each route is fetched once per page.
- [ ] **Merge the two Yahoo calls.** `lib/stocks.ts` and `lib/bubble-market.ts` each create a client and call `yf.quote()` with overlapping symbols. Use one cached quote fetch (union of symbols, `unstable_cache` with ~30s revalidate) and derive both responses from it. Halves upstream calls and rate-limit exposure.
- [ ] **Pause polling on hidden tabs everywhere.** `BubbleWatch` already skips when `document.hidden`; apply the same to `TickerBar` (30s) and `NewsFeed`.
- [ ] **Lazy-load inactive tabs.** Only fetch data for a panel the first time its tab is opened (calendar, earnings, options do not need to load on the Headlines tab).
- [ ] **Explicit cache headers on `/api/news`, `/api/earnings`, `/api/calendar`.** Add `s-maxage` + `stale-while-revalidate` so the edge serves them, not just the server data cache.
- [ ] **Timeouts on all upstreams.** Add an `AbortSignal.timeout()` to the Nasdaq fetch and the Yahoo calls so one slow provider cannot hold a serverless function open.
- [ ] **Basic observability.** Vercel Analytics + Speed Insights; structured logs for per-feed failures; an uptime check on `/api/news` and `/api/stocks`.

## Phase 2: Decouple ingestion from requests (~1k to 10k daily users)

- [ ] **Scheduled ingestion.** Move feed fetching, quote snapshots, and earnings pulls into Vercel Cron jobs (or a small worker) that write results to a store. API routes then read precomputed data instead of calling upstreams on a cache miss. Removes cold-cache latency spikes and makes upstream load independent of traffic.
- [ ] **Shared cache / store.** Add Upstash Redis (or Vercel KV) for the latest snapshots: `news:latest`, `quotes:latest`, `bubble:latest`, `earnings:week`. Short TTLs, written by cron.
- [ ] **Persistent database.** Add Postgres (Neon / Supabase) for history: articles (with dedupe by canonical URL + title hash), daily quote snapshots, and Bubble Watch scores over time. Enables search, history charts, and "what changed since yesterday".
- [ ] **Move hand-maintained data out of code.** `ECON_EVENTS`, the IPO pipeline, and `BUBBLE_INDICATORS` baselines live in source, so every update is a deploy. Store them in the database (or a CMS/Sheet) with an "as of" date and a small admin edit flow.
- [ ] **Feed health table.** Track last success, item count, and error per feed; alert when a feed is dead for 24h.
- [ ] **Rate limiting** on public API routes (Upstash Ratelimit or Vercel WAF) so scrapers cannot drain upstream quotas.

## Phase 3: Data quality and intelligence

- [ ] **Better categorization.** Replace substring keyword matching in `lib/feeds.ts` (which misfires on words like "arm", "fab", "call") with word-boundary matching first, then an LLM or embedding classifier run at ingestion time, cached per article.
- [ ] **Story clustering.** Group the same story from multiple outlets into one card with "+3 sources".
- [ ] **AI summaries.** One-line summary per story and a daily "what moved AI stocks" brief, generated once per article at ingestion, not per request.
- [ ] **Link news to tickers.** Entity extraction so a story about TSMC shows next to TSM, and a price move can show "related headlines".
- [ ] **More live Bubble Watch scorers.** Score the remaining manual indicators from data (for example, CapEx from earnings transcripts, insider selling from SEC Form 4 filings, private valuations from a funding dataset).
- [ ] **Bubble score history.** Chart the composite over time from the stored snapshots.

## Phase 4: Reliability and licensed data (~10k+ daily users or any paid tier)

- [ ] **Licensed market data.** Replace `yahoo-finance2` and the scraped Nasdaq endpoint with a provider that allows commercial use (Polygon, Finnhub, Alpha Vantage, Twelve Data, or IEX-style feeds). Keep a provider interface in `lib/` so sources can be swapped or used as fallbacks.
- [ ] **Real-time quotes over WebSocket/SSE.** Push price updates from a single upstream stream to all clients instead of every browser polling every 30s.
- [ ] **Circuit breakers and fallbacks.** Serve last-known-good data with a "stale" badge when a provider is down, rather than an empty panel.
- [ ] **Network evals in CI on a schedule.** Run `npm run eval:network` nightly (not per PR) and alert on contract breaks from upstreams.
- [ ] **Unit and E2E tests.** Unit tests for categorization and Bubble scorers; a Playwright smoke test that loads every tab.
- [ ] **CSP hardening.** Replace `'unsafe-inline'` / `'unsafe-eval'` in `next.config.ts` with nonce-based scripts.

## Phase 5: Product growth

- [ ] **Accounts and personalization** (Clerk / Auth.js): custom watchlists, saved filters, chosen feeds.
- [ ] **Alerts.** Email or push when a watchlist ticker moves more than X%, a Bubble indicator changes severity, or an IPO files.
- [ ] **Daily/weekly newsletter** built from the stored brief and Bubble score.
- [ ] **Public API / embeds** for the Bubble Watch score.
- [ ] **Mobile layout pass / PWA** with offline last-snapshot view.
- [ ] **Monetization experiment.** Pro tier with alerts, history, and more tickers, if Phase 4 data costs need covering.

## Target architecture (after Phase 2 to 4)

```mermaid
flowchart LR
  subgraph Ingest["Scheduled ingestion (Vercel Cron / worker)"]
    J1[News job<br/>every 5 min]
    J2[Quotes job<br/>stream / every 15s]
    J3[Earnings + calendar job<br/>hourly]
    J4[Enrichment<br/>classify, cluster, summarize]
  end
  SRC[(RSS feeds<br/>licensed market data<br/>SEC / funding data)] --> J1 & J2 & J3
  J1 --> J4
  J4 --> DB[(Postgres<br/>articles, snapshots, scores)]
  J2 --> R[(Redis<br/>latest snapshots, rate limits)]
  J3 --> DB
  J4 --> R
  R --> API[Next.js API routes<br/>read-only, edge cached]
  DB --> API
  API --> WEB[Web client<br/>one shared data layer]
  R -. SSE / WebSocket .-> WEB
  DB --> ALERT[Alerts + newsletter]
```
