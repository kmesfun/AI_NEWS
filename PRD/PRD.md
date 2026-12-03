# AI News Terminal: Product Requirements Document

| | |
|---|---|
| **Product** | AI News Terminal |
| **Owner** | Kenny (@kmesfun) |
| **Status** | Live (v1.0), https://ai-news-nu-eight.vercel.app/ |
| **Last updated** | 2026-12-03 |

## 1. Summary

AI News Terminal is a Bloomberg-style, single-page dashboard that puts AI headlines, AI-adjacent stock quotes, earnings, macro events, and an "AI bubble" risk monitor in one dense, always-live view. It is for people who follow the AI trade and are tired of stitching together ten tabs of news sites and a brokerage app to answer "what moved, and why?"

## 2. Problem

- AI news is spread across a dozen outlets (tech press, semiconductor trade press, VC news, Hacker News). Following it means many tabs and a lot of duplicate stories.
- Market context lives somewhere else. Reading that a hyperscaler raised CapEx guidance is only half the picture without seeing NVDA, AVGO, and SOXX at the same moment.
- There is no simple, opinionated view of whether AI valuations look stretched. Most "bubble" commentary is a hot take with no consistent framework or live data behind it.

## 3. Target users

| Persona | Need |
|---|---|
| **Retail investor in AI / semis** | A glance at how the AI basket is trading, plus the headlines driving it. |
| **Tech worker / founder** | Follows funding rounds, agentic AI launches, and IPOs to understand the market they build in. |
| **Analyst / student** | A structured framework (Bubble Watch) that ties live data to historical parallels. |

## 4. Goals and non-goals

**Goals**

1. One page that loads in under 3 seconds and stays current without a manual refresh.
2. Cover the AI story end to end: models and agents, startups and funding, chips, IPOs, and public-market reaction.
3. Make Bubble Watch transparent: every indicator shows whether it is scored from live data or from an analyst baseline.
4. Degrade gracefully: a failing feed or quote provider never blanks the page.
5. Zero running cost at current traffic (Vercel Hobby, free data sources).

**Non-goals (for now)**

- Trading, brokerage integration, or personalized investment advice.
- User accounts, portfolios, or saved watchlists (see the scaling roadmap).
- Real-time tick data. Quotes delayed up to 30 to 90 seconds are fine.
- Original journalism. The product aggregates and links out.

## 5. Features and requirements

### 5.1 Market ticker (shipped)
- Show price, change, and percent change for 25 AI, cloud, and semiconductor tickers.
- Refresh every 30 seconds; edge-cached for 30s with 60s stale-while-revalidate.
- If the provider fails, show the last good data or an empty bar, never an error page.

### 5.2 Categorized news (shipped)
- Aggregate 12 RSS feeds; de-duplicate by link; sort newest first.
- Tabs: Headlines (top 20 overall), Agentic AI, AI Startups, Semiconductors, IPO Watch (up to 30 each).
- Keyword categorization on title and snippet; one story can appear in several tabs.
- Server cache of 10 minutes; client polls every 10 minutes. Each feed fails independently.

### 5.3 Bubble Watch (shipped)
- Eight indicators, each with severity, current reading, dot-com parallel, thesis, implication, and watch symbols.
- Four indicators scored from live quotes (semis forward P/E, SOXX/SMH vs 200-day, picks-and-shovels breadth, MU vs 50-day). The others use an analyst baseline that 6+ matching headlines in 48 hours escalates one level.
- Composite score (average of severities) with a label: Contained, Elevated, Warning, Danger.
- Related headlines tagged to the indicators they match.

### 5.4 Earnings calendar (shipped)
- Next 7 days of earnings for companies with market cap of at least $10B, from the Nasdaq calendar API. Cached 1 hour.

### 5.5 Economic calendar and IPO pipeline (shipped)
- Upcoming FOMC, macro releases, and key AI earnings from a hand-maintained list.
- IPO pipeline of notable private AI companies with status (roadshow, filed, not filed), timing window, and an "as of" date.

### 5.6 Options calculator (shipped)
- Black-Scholes price, Greeks, and P&L diagram computed in the browser, with spot price prefilled from live quotes.

### 5.7 Platform (shipped)
- Next.js 15 App Router on Vercel; strict security headers and CSP.
- CI: type-check, build, lint, offline evals on every push and PR.

## 6. Success metrics

| Metric | Target |
|---|---|
| Time to first meaningful paint | < 3s on a cold load |
| API error rate (5xx) per route | < 1% |
| Feed availability | At least 10 of 12 feeds returning items at any time |
| Data freshness | Quotes < 90s old; news < 20 min old |
| Engagement (once analytics exist) | Weekly returning visitors; median session > 2 min |
| Hosting cost | $0 at current scale; < $25/month up to ~10k daily visitors |

## 7. Constraints and risks

| Risk | Impact | Mitigation |
|---|---|---|
| `yahoo-finance2` and the Nasdaq API are unofficial and can break or rate-limit without notice | Ticker, Bubble Watch scoring, earnings go blank | Per-source fallbacks today; move to a licensed provider as traffic grows (see roadmap) |
| RSS feeds change URLs or block scrapers | Thinner news tabs | Independent fetches; add feed-health monitoring |
| Keyword categorization misfiles stories (for example, "arm" matching non-chip stories) | Noisy tabs | Move to LLM or embedding-based classification |
| Hand-maintained calendar, IPO list, and Bubble baselines go stale | Wrong or outdated info | "As of" dates in UI; move to a data store with an edit workflow |
| Bubble Watch could be read as investment advice | Reputation / liability | Clear disclaimer and transparent scoring basis |

## 8. Release history

- **v1.0** (current): ticker, five news tabs, Bubble Watch with live scoring, earnings, economic calendar, IPO pipeline, options calculator, CI with evals.

## 9. Open questions

1. Is the long-term audience retail investors, or a pro/newsletter tier worth charging for?
2. Should Bubble Watch baselines be updated on a fixed cadence (weekly) and versioned so history can be charted?
3. Which licensed market-data provider fits the budget once Yahoo is no longer acceptable?

Future work and scaling plans live in [`SCALING_TODO.md`](SCALING_TODO.md).
