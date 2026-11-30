import YahooFinance from 'yahoo-finance2';
import type { BubbleMarketSnapshot } from './types';

const SYMBOLS = [
  'SOXX', 'SMH', 'SOXL', 'NVDA', 'AMD', 'AVGO', 'TSM', 'ASML', 'MU', 'QCOM',
  'MSFT', 'GOOGL', 'META', 'AMZN', 'TXN', 'AMAT', 'LRCX', 'KLAC', 'PLTR', 'CRWV',
];

const yf = new YahooFinance({ suppressNotices: ['yahooSurvey'] });

/** One batched Yahoo call; returns {} on failure so callers fall back to the analyst baseline. */
export async function fetchBubbleMarket(): Promise<BubbleMarketSnapshot> {
  try {
    const rows = await yf.quote(SYMBOLS);
    const out: BubbleMarketSnapshot = {};
    for (const r of rows) {
      const price = r.regularMarketPrice;
      if (!price) continue;
      out[r.symbol] = {
        price,
        forwardPE: r.forwardPE && r.forwardPE > 0 ? r.forwardPE : undefined,
        vs200d: r.twoHundredDayAverageChangePercent != null ? r.twoHundredDayAverageChangePercent * 100 : undefined,
        vs50d: r.fiftyDayAverageChangePercent != null ? r.fiftyDayAverageChangePercent * 100 : undefined,
        offHigh: r.fiftyTwoWeekHighChangePercent != null ? r.fiftyTwoWeekHighChangePercent * 100 : undefined,
        dayChange: r.regularMarketChangePercent ?? undefined,
      };
    }
    return out;
  } catch (err) {
    console.error('[bubble] market fetch failed:', (err as Error).message);
    return {};
  }
}
