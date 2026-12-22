import { NextResponse } from "next/server";
import { getLiveMarketFeed, searchLiveTokens } from "@/lib/market";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  const chain = (url.searchParams.get("chain") ?? "all").trim();

  const feed = await getLiveMarketFeed();
  let tokens = feed.tokens;

  if (q.length >= 2) {
    const searched = await searchLiveTokens(q);
    const merged = new Map(tokens.map((t) => [t.id, t]));
    for (const s of searched) merged.set(s.id, s);
    const ql = q.toLowerCase();
    tokens = Array.from(merged.values()).filter(
      (t) =>
        t.name.toLowerCase().includes(ql) ||
        t.symbol.toLowerCase().includes(ql) ||
        t.mint.toLowerCase().includes(ql),
    );
  }

  if (chain !== "all") {
    tokens = tokens.filter((t) => t.chain === chain);
  }

  return NextResponse.json(
    {
      tokens,
      prices: feed.prices,
      updatedAt: Date.now(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
