import { NextResponse } from "next/server";
import { getLiveTokenDetail } from "@/lib/market";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const mint = (url.searchParams.get("mint") ?? "").trim();
  const chain = (url.searchParams.get("chain") ?? "solana").trim();
  const pairAddress = (url.searchParams.get("pair") ?? "").trim() || undefined;
  const rawRange = (url.searchParams.get("range") ?? "15M").toUpperCase();
  const range: "15M" | "1H" | "MAX" =
    rawRange === "1H" || rawRange === "MAX" ? rawRange : "15M";

  if (!mint) {
    return NextResponse.json({ error: "mint is required" }, { status: 400 });
  }

  const detail = await getLiveTokenDetail({ mint, chain, pairAddress, range });
  return NextResponse.json(
    {
      ...detail,
      updatedAt: Date.now(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
