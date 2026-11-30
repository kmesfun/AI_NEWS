import { getNews } from '@/lib/feeds';
import { getBubbleData } from '@/lib/bubble';
import { fetchBubbleMarket } from '@/lib/bubble-market';

export const runtime = 'nodejs';
// Scores depend on live quotes — never statically cache.
export const dynamic = 'force-dynamic';

export async function GET() {
  const [news, market] = await Promise.all([getNews(), fetchBubbleMarket()]);
  const data = getBubbleData(news, { market });
  return Response.json(
    { updatedAt: new Date().toISOString(), data },
    { headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60' } },
  );
}
