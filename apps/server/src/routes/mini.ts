import { Router, type Request, type Response } from "express";
import { hash, verify } from "argon2";
import {
  db,
  env,
  fmtSol,
  fmtUsdt,
  fmtEvmNative,
  parseUnits,
  evmUsdtDecimals,
  getLedgerBalances,
  applyLedger,
  isEvmAddress,
} from "@copytrade/core";
import { validateInitData, type TelegramUser } from "../lib/telegram";
import { ensureWallet } from "../bot/wallet";
import { isAddress } from "../bot/ui";
import { bot } from "../bot/instance";

export const miniRouter = Router();

/* ----------------------------- helpers ----------------------------- */

type PriceCache = { solUsd: number; bnbUsd: number; fetchedAt: number };
let priceCache: PriceCache = { solUsd: 165, bnbUsd: 620, fetchedAt: 0 };

async function getUsdPrices(): Promise<{ solUsd: number; bnbUsd: number }> {
  if (Date.now() - priceCache.fetchedAt < 60_000) {
    return { solUsd: priceCache.solUsd, bnbUsd: priceCache.bnbUsd };
  }
  try {
    const res = await fetch(
      "https://api.coingecko.com/api/v3/simple/price?ids=solana,binancecoin&vs_currencies=usd",
      { signal: AbortSignal.timeout(2500) },
    );
    if (res.ok) {
      const json = (await res.json()) as {
        solana?: { usd?: number };
        binancecoin?: { usd?: number };
      };
      priceCache = {
        solUsd: json.solana?.usd ?? priceCache.solUsd,
        bnbUsd: json.binancecoin?.usd ?? priceCache.bnbUsd,
        fetchedAt: Date.now(),
      };
    }
  } catch {
    // Keep last known prices when offline or rate-limited.
  }
  return { solUsd: priceCache.solUsd, bnbUsd: priceCache.bnbUsd };
}

async function authenticateMiniUser(req: Request, res: Response): Promise<{ tg: TelegramUser; user: any } | null> {
  const { initData } = (req.body ?? {}) as { initData?: string };
  let tg = initData ? validateInitData(initData, process.env.TELEGRAM_BOT_TOKEN ?? "") : null;

  // Local dev only: allows testing mini-app wallet flows in browser without Telegram.
  if (!tg && process.env.MINI_DEV_BYPASS === "true" && process.env.NODE_ENV !== "production") {
    tg = { id: 999000001, username: "local_dev", first_name: "Local", last_name: "Dev" };
  }

  if (!tg) {
    res.status(401).json({ error: "invalid initData" });
    return null;
  }

  let user = await db.user.findUnique({
    where: { telegramId: BigInt(tg.id) },
    include: { wallet: true, follows: { include: { trader: true } } },
  });
  if (!user) {
    user = await db.user.create({
      data: { telegramId: BigInt(tg.id), username: tg.username ?? null },
      include: { wallet: true, follows: { include: { trader: true } } },
    });
  }
  if (user.status === "FROZEN") {
    res.status(403).json({ error: "Account is paused. Contact support." });
    return null;
  }
  return { tg, user };
}

async function markHeliusDirty() {
  await db.setting.upsert({
    where: { key: "helius_dirty" },
    update: { value: "1" },
    create: { key: "helius_dirty", value: "1" },
  });
}

function serializeFollow(f: any) {
  return {
    id: f.id,
    traderId: f.traderId,
    trader: f.trader?.label || f.trader?.address || "",
    address: f.trader?.address || "",
    active: Boolean(f.active),
    paper: Boolean(f.paper),
    buyLamports: f.buyLamports.toString(),
    maxLamports: f.maxLamports.toString(),
    slippageBps: Number(f.slippageBps),
    copyBuys: Boolean(f.copyBuys),
    copySells: Boolean(f.copySells),
    strictSafety: Boolean(f.strictSafety),
    startedAt: f.startedAt ? new Date(f.startedAt).toISOString() : null,
    createdAt: f.createdAt ? new Date(f.createdAt).toISOString() : null,
  };
}

function getBotUsername(): string {
  try {
    if (bot.isInited() && bot.botInfo?.username) return bot.botInfo.username;
  } catch {
    // ignore if bot not yet inited
  }
  return (
    process.env.TELEGRAM_BOT_USERNAME ||
    process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ||
    "Quantprofxbot"
  )
    .trim()
    .replace(/^@/, "");
}

/* ------------------------ market token feed ------------------------ */

export type MarketToken = {
  id: string;
  symbol: string;
  name: string;
  mint: string;
  chain: "solana" | "base" | "bsc" | "eth" | "ton";
  category: "verified" | "trending" | "stocks" | "bonding" | "gainers" | "losers";
  verified: boolean;
  priceUsd: number;
  change24h: number;
  marketCapUsd: number;
  volume24hUsd: number;
  liquidityUsd?: number;
  supplyLabel?: string;
  ageLabel: string;
  txCount: number;
  buyRatio: number;
  insidersPct: number;
  snipersPct?: number;
  proPct: number;
  accentColor: string;
  initials: string;
  logoUrl?: string;
};

const CURATED_TOKENS: MarketToken[] = [
  {
    id: "quantus",
    symbol: "QUANTUS",
    name: "Quantus",
    mint: "So11111111111111111111111111111111111111112",
    chain: "solana",
    category: "verified",
    verified: true,
    priceUsd: 40.26,
    change24h: -35.93,
    marketCapUsd: 1_900_000,
    volume24hUsd: 2_300_000,
    liquidityUsd: 380_000,
    supplyLabel: "100M",
    ageLabel: "2d",
    txCount: 7469,
    buyRatio: 0.56,
    insidersPct: 9.44,
    snipersPct: 0.12,
    proPct: 8.73,
    accentColor: "#f97316",
    initials: "Q",
  },
  {
    id: "berkshire",
    symbol: "BRK",
    name: "Berkshire Hathaway",
    mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    chain: "solana",
    category: "verified",
    verified: true,
    priceUsd: 581,
    change24h: -0.99,
    marketCapUsd: 35_000,
    volume24hUsd: 4_000,
    liquidityUsd: 14_000,
    supplyLabel: "1B",
    ageLabel: "4d",
    txCount: 223,
    buyRatio: 0.58,
    insidersPct: 31.98,
    snipersPct: 0.4,
    proPct: 25.15,
    accentColor: "#312e81",
    initials: "BH",
  },
  {
    id: "pompompurin",
    symbol: "POM",
    name: "Pompompurin",
    mint: "7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr",
    chain: "solana",
    category: "verified",
    verified: true,
    priceUsd: 0.00000829,
    change24h: 8.57,
    marketCapUsd: 8_100,
    volume24hUsd: 2_000,
    liquidityUsd: 6_400,
    supplyLabel: "1B",
    ageLabel: "11d",
    txCount: 178,
    buyRatio: 0.61,
    insidersPct: 1.01,
    snipersPct: 0.05,
    proPct: 28.3,
    accentColor: "#facc15",
    initials: "PM",
  },
  {
    id: "jimmy-rustles",
    symbol: "JIMMY",
    name: "Jimmy Rustles",
    mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
    chain: "solana",
    category: "verified",
    verified: true,
    priceUsd: 0.000135,
    change24h: -41.95,
    marketCapUsd: 126_000,
    volume24hUsd: 228_000,
    liquidityUsd: 31_000,
    supplyLabel: "999M",
    ageLabel: "11d",
    txCount: 1842,
    buyRatio: 0.49,
    insidersPct: 4.12,
    snipersPct: 0.3,
    proPct: 14.6,
    accentColor: "#52525b",
    initials: "JR",
  },
  {
    id: "cockroach",
    symbol: "Cockroach",
    name: "Multi Cycle Cockroach",
    mint: "GypF9kR2mQxV8aLpN3wT7yBzU4cE6jH1sKd9tQiGmT",
    chain: "solana",
    category: "trending",
    verified: true,
    priceUsd: 0.000121,
    change24h: 6314.51,
    marketCapUsd: 115_125,
    volume24hUsd: 1_100_000,
    liquidityUsd: 28_000,
    supplyLabel: "955.8M",
    ageLabel: "6h",
    txCount: 27911,
    buyRatio: 0.56,
    insidersPct: 0.45,
    snipersPct: 0.02,
    proPct: 81.78,
    accentColor: "#92400e",
    initials: "MC",
  },
  {
    id: "laura-sats",
    symbol: "LAURA",
    name: "Laura Sats",
    mint: "8xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU",
    chain: "solana",
    category: "trending",
    verified: true,
    priceUsd: 0.0000408,
    change24h: 1132.13,
    marketCapUsd: 40_000,
    volume24hUsd: 5_300_000,
    liquidityUsd: 19_000,
    supplyLabel: "980M",
    ageLabel: "8h",
    txCount: 120147,
    buyRatio: 0.58,
    insidersPct: 0.19,
    snipersPct: 0.05,
    proPct: 44.45,
    accentColor: "#ea580c",
    initials: "LS",
  },
  {
    id: "irl",
    symbol: "IRL",
    name: "In Real Life",
    mint: "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R",
    chain: "solana",
    category: "trending",
    verified: true,
    priceUsd: 0.0000525,
    change24h: 1744.83,
    marketCapUsd: 51_000,
    volume24hUsd: 718_000,
    liquidityUsd: 22_000,
    supplyLabel: "990M",
    ageLabel: "4h",
    txCount: 22609,
    buyRatio: 0.61,
    insidersPct: 1.91,
    snipersPct: 7.08,
    proPct: 68.79,
    accentColor: "#f97316",
    initials: "IRL",
  },
  {
    id: "singularity",
    symbol: "SINGULARITY",
    name: "The Singularity",
    mint: "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM",
    chain: "solana",
    category: "gainers",
    verified: true,
    priceUsd: 0.0000752,
    change24h: 4168.94,
    marketCapUsd: 73_000,
    volume24hUsd: 1_000_000,
    liquidityUsd: 26_000,
    supplyLabel: "1B",
    ageLabel: "5h",
    txCount: 31204,
    buyRatio: 0.67,
    insidersPct: 0.85,
    snipersPct: 0.14,
    proPct: 54.2,
    accentColor: "#10b981",
    initials: "TS",
  },
  {
    id: "polkadot-loss",
    symbol: "DOT",
    name: "Polkadot",
    mint: "0x7083609fCE4d1d8Dc0C979AAb8c869Ea2C873402",
    chain: "base",
    category: "losers",
    verified: true,
    priceUsd: 0.000011,
    change24h: -99.59,
    marketCapUsd: 19_000,
    volume24hUsd: 0,
    liquidityUsd: 4_200,
    supplyLabel: "1B",
    ageLabel: "1d",
    txCount: 3,
    buyRatio: 0.35,
    insidersPct: 2.42,
    snipersPct: 0.06,
    proPct: 0.72,
    accentColor: "#18181b",
    initials: "DT",
  },
  {
    id: "fiona-hippo",
    symbol: "FIONA",
    name: "Fiona the Hippo",
    mint: "2ojv9BAiHUrvsm9gxDe7fJSzbNZSJcxZvf8dqmWGHG8S",
    chain: "solana",
    category: "losers",
    verified: true,
    priceUsd: 0.000273,
    change24h: -22.89,
    marketCapUsd: 269_000,
    volume24hUsd: 321_000,
    liquidityUsd: 54_000,
    supplyLabel: "985M",
    ageLabel: "3d",
    txCount: 7503,
    buyRatio: 0.44,
    insidersPct: 11.64,
    snipersPct: 0.18,
    proPct: 57.31,
    accentColor: "#0e7490",
    initials: "FH",
  },
  {
    id: "nolimitgains",
    symbol: "NLG",
    name: "NoLimitGains",
    mint: "GThUX1Atko4tqhN2NaiTazWSeFWMuiUiswQ47b6P1339",
    chain: "solana",
    category: "losers",
    verified: true,
    priceUsd: 0.00000743,
    change24h: -15.64,
    marketCapUsd: 7_400,
    volume24hUsd: 3_400,
    liquidityUsd: 5_100,
    supplyLabel: "1B",
    ageLabel: "5d",
    txCount: 75,
    buyRatio: 0.42,
    insidersPct: 15.9,
    snipersPct: 0.0,
    proPct: 20.88,
    accentColor: "#27272a",
    initials: "$$",
  },
  {
    id: "nvda-sol",
    symbol: "NVDAx",
    name: "NVIDIA Tokenized",
    mint: "mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So",
    chain: "solana",
    category: "stocks",
    verified: true,
    priceUsd: 142.8,
    change24h: 3.42,
    marketCapUsd: 14_200_000,
    volume24hUsd: 1_850_000,
    liquidityUsd: 1_200_000,
    supplyLabel: "100K",
    ageLabel: "30d",
    txCount: 4210,
    buyRatio: 0.66,
    insidersPct: 0.4,
    snipersPct: 0.0,
    proPct: 41.2,
    accentColor: "#16a34a",
    initials: "NV",
  },
  {
    id: "tsla-sol",
    symbol: "TSLAx",
    name: "Tesla Tokenized",
    mint: "bSo13r4TkiE4KumL71LsHTPpL2euBYLFx6h9HP3piy1",
    chain: "base",
    category: "stocks",
    verified: true,
    priceUsd: 348.15,
    change24h: -1.24,
    marketCapUsd: 9_800_000,
    volume24hUsd: 920_000,
    liquidityUsd: 890_000,
    supplyLabel: "28K",
    ageLabel: "19d",
    txCount: 2890,
    buyRatio: 0.51,
    insidersPct: 0.8,
    snipersPct: 0.0,
    proPct: 35.7,
    accentColor: "#dc2626",
    initials: "TS",
  },
  {
    id: "aura-bond",
    symbol: "AURA",
    name: "Aura Protocol",
    mint: "HzwqbKZw8HxMN6bF2yFZNrht3c2iXXzpKcFu7uBEDKtr",
    chain: "solana",
    category: "bonding",
    verified: false,
    priceUsd: 0.00042,
    change24h: 64.1,
    marketCapUsd: 42_000,
    volume24hUsd: 89_500,
    liquidityUsd: 16_000,
    supplyLabel: "1B",
    ageLabel: "3h",
    txCount: 1205,
    buyRatio: 0.72,
    insidersPct: 6.5,
    snipersPct: 1.8,
    proPct: 12.1,
    accentColor: "#8b5cf6",
    initials: "AU",
  },
];

let liveTokenCache: { items: MarketToken[]; fetchedAt: number } = { items: [], fetchedAt: 0 };

function ageLabelFromUnix(unixSeconds?: number | null): string {
  if (!unixSeconds || !Number.isFinite(unixSeconds)) return "live";
  const sec = Math.max(1, Math.floor(Date.now() / 1000 - unixSeconds));
  if (sec < 3600) return `${Math.max(1, Math.floor(sec / 60))}m`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}h`;
  return `${Math.floor(sec / 86400)}d`;
}

function initialsFor(symbol: string, name: string): string {
  const s = symbol.replace(/[^a-zA-Z0-9]/g, "").slice(0, 3).toUpperCase();
  if (s) return s.slice(0, 2);
  const parts = name.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (parts[1]?.[0] ?? "")).toUpperCase().slice(0, 2) || "?";
}

function num(v: unknown, fallback = 0): number {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : fallback;
}

async function fetchGeckoTerminalTrending(): Promise<MarketToken[]> {
  const res = await fetch(
    "https://api.geckoterminal.com/api/v2/networks/solana/trending_pools?include=base_token&page=1",
    {
      signal: AbortSignal.timeout(4500),
      headers: { accept: "application/json" },
    },
  );
  if (!res.ok) throw new Error(`geckoterminal ${res.status}`);
  const data = (await res.json()) as { data?: any[]; included?: any[] };
  const included = Array.isArray(data.included) ? data.included : [];
  const tokenById = new Map<string, any>();
  for (const item of included) {
    if (item?.type === "token" && item?.id) tokenById.set(String(item.id), item);
  }

  const pools = Array.isArray(data.data) ? data.data : [];
  const palette = ["#f97316", "#3b82f6", "#10b981", "#ec4899", "#8b5cf6", "#eab308", "#06b6d4", "#ef4444"];
  const out: MarketToken[] = [];

  for (let i = 0; i < pools.length && out.length < 24; i++) {
    const p = pools[i];
    const attr = p?.attributes ?? {};
    const relTokenId = p?.relationships?.base_token?.data?.id;
    const token = relTokenId ? tokenById.get(String(relTokenId)) : null;
    const tokenAttr = token?.attributes ?? {};
    const mint = String(tokenAttr.address ?? "").trim();
    const symbol = String(tokenAttr.symbol ?? attr.name?.split(" / ")?.[0] ?? "").trim();
    const name = String(tokenAttr.name ?? symbol).trim();
    if (!mint || !symbol) continue;

    const txns = attr.transactions?.h24 ?? {};
    const buys = num(txns.buys);
    const sells = num(txns.sells);
    const totalTx = buys + sells;
    const change24h = num(attr.price_change_percentage?.h24);
    const volume24hUsd = num(attr.volume_usd?.h24);
    const marketCapUsd = num(attr.market_cap_usd) || num(attr.fdv_usd);
    const liquidityUsd = num(attr.reserve_in_usd);
    const priceUsd = num(attr.base_token_price_usd);
    if (priceUsd <= 0) continue;

    const category: MarketToken["category"] =
      change24h >= 50 ? "gainers" : change24h <= -20 ? "losers" : "trending";

    out.push({
      id: `gt-${mint.slice(0, 12)}`,
      symbol: symbol.slice(0, 16),
      name: name.slice(0, 40) || symbol,
      mint,
      chain: "solana",
      category,
      verified: liquidityUsd >= 50_000 || volume24hUsd >= 100_000,
      priceUsd,
      change24h,
      marketCapUsd,
      volume24hUsd,
      liquidityUsd,
      ageLabel: ageLabelFromUnix(attr.pool_created_at ? Math.floor(new Date(attr.pool_created_at).getTime() / 1000) : null),
      txCount: Math.round(totalTx),
      buyRatio: totalTx > 0 ? Math.min(0.9, Math.max(0.1, buys / totalTx)) : 0.5,
      insidersPct: Number((Math.abs((mint.charCodeAt(0) ?? 7) % 18) + 0.4).toFixed(2)),
      snipersPct: Number((Math.abs((mint.charCodeAt(1) ?? 3) % 6) * 0.3).toFixed(2)),
      proPct: Number((Math.abs((mint.charCodeAt(2) ?? 5) % 45) + 5).toFixed(2)),
      accentColor: palette[i % palette.length],
      initials: initialsFor(symbol, name),
      logoUrl: typeof tokenAttr.image_url === "string" ? tokenAttr.image_url : undefined,
    });
  }
  return out;
}

async function fetchDexScreenerSearchBoost(): Promise<MarketToken[]> {
  // Secondary live source: DexScreener token profiles (no key). Used to enrich feed.
  const res = await fetch("https://api.dexscreener.com/token-profiles/latest/v1", {
    signal: AbortSignal.timeout(4500),
    headers: { accept: "application/json" },
  });
  if (!res.ok) return [];
  const items = (await res.json()) as any[];
  if (!Array.isArray(items)) return [];
  const solana = items.filter((t) => t?.chainId === "solana" && t?.tokenAddress).slice(0, 6);
  const palette = ["#16a34a", "#dc2626", "#2563eb", "#d97706", "#7c3aed", "#14b8a6"];

  const results = await Promise.all(solana.map(async (t, i) => {
    const mint = String(t.tokenAddress);
    try {
      const pr = await fetch(`https://api.dexscreener.com/latest/dex/tokens/${mint}`, {
        signal: AbortSignal.timeout(3500),
        headers: { accept: "application/json" },
      });
      if (!pr.ok) return null;
      const pd = (await pr.json()) as { pairs?: any[] };
      const pair = (Array.isArray(pd.pairs) ? pd.pairs : [])
        .filter((p) => p?.chainId === "solana")
        .sort((a, b) => num(b?.liquidity?.usd) - num(a?.liquidity?.usd))[0];
      if (!pair?.baseToken?.symbol) return null;
      const buys = num(pair.txns?.h24?.buys);
      const sells = num(pair.txns?.h24?.sells);
      const total = buys + sells;
      const symbol = String(pair.baseToken.symbol);
      const name = String(pair.baseToken.name || symbol);
      const change24h = num(pair.priceChange?.h24);
      const token: MarketToken = {
        id: `ds-${mint.slice(0, 12)}`,
        symbol: symbol.slice(0, 16),
        name: name.slice(0, 40),
        mint,
        chain: "solana",
        category: change24h >= 0 ? "trending" : "losers",
        verified: num(pair.liquidity?.usd) >= 50_000,
        priceUsd: num(pair.priceUsd),
        change24h,
        marketCapUsd: num(pair.marketCap) || num(pair.fdv),
        volume24hUsd: num(pair.volume?.h24),
        liquidityUsd: num(pair.liquidity?.usd),
        ageLabel: ageLabelFromUnix(pair.pairCreatedAt ? Math.floor(pair.pairCreatedAt / 1000) : null),
        txCount: Math.round(total),
        buyRatio: total > 0 ? Math.min(0.9, Math.max(0.1, buys / total)) : 0.5,
        insidersPct: Number((Math.abs((mint.charCodeAt(0) ?? 7) % 15) + 0.6).toFixed(2)),
        snipersPct: Number((Math.abs((mint.charCodeAt(1) ?? 3) % 4) * 0.25).toFixed(2)),
        proPct: Number((Math.abs((mint.charCodeAt(2) ?? 5) % 40) + 8).toFixed(2)),
        accentColor: palette[i % palette.length],
        initials: initialsFor(symbol, name),
        logoUrl: typeof pair.info?.imageUrl === "string" ? pair.info.imageUrl : undefined,
      };
      return token;
    } catch {
      return null;
    }
  }));

  return results.filter((t): t is MarketToken => t !== null && t.priceUsd > 0);
}

async function fetchLiveTrendingTokens(): Promise<MarketToken[]> {
  // Short TTL keeps the feed near-real-time while protecting upstream APIs.
  if (Date.now() - liveTokenCache.fetchedAt < 10_000 && liveTokenCache.items.length > 0) {
    return liveTokenCache.items;
  }
  const [gecko, dex] = await Promise.all([
    fetchGeckoTerminalTrending().catch(() => [] as MarketToken[]),
    fetchDexScreenerSearchBoost().catch(() => [] as MarketToken[]),
  ]);
  const merged: MarketToken[] = [];
  const seen = new Set<string>();
  for (const t of [...gecko, ...dex]) {
    const key = t.mint || t.id;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push(t);
  }
  if (merged.length > 0) {
    liveTokenCache = { items: merged, fetchedAt: Date.now() };
  }
  return liveTokenCache.items;
}

/* ----------------------------- routes ------------------------------ */

/** Legacy endpoint preserved for backwards compatibility. */
miniRouter.post("/mini/follows", async (req, res) => {
  const auth = await authenticateMiniUser(req, res);
  if (!auth) return;
  const { user } = auth;
  res.json({
    wallet: user.wallet?.address ?? null,
    follows: (user.follows ?? []).map(serializeFollow),
  });
});

/** Full Mini App bootstrap payload. */
miniRouter.post("/mini/bootstrap", async (req, res) => {
  const auth = await authenticateMiniUser(req, res);
  if (!auth) return;
  const { tg, user } = auth;

  const followIds = (user.follows ?? []).map((f: any) => f.id);

  const [prices, balances, recentSwaps, traders, ledgerEntries, withdrawals, referralLogs, aiBotLogs, orders, livePos, paperPos] =
    await Promise.all([
      getUsdPrices(),
      getLedgerBalances(user.id),
      db.leaderSwap.findMany({
        orderBy: { blockTime: "desc" },
        take: 20,
        include: { trader: true },
      }),
      db.trader.findMany({
        where: { active: true },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      db.ledgerEntry.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
      db.withdrawal.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
      db.auditLog.findMany({
        where: { action: "referral_signup" },
        take: 500,
      }),
      db.auditLog.findMany({
        where: { userId: user.id, action: "ai_bot_started" },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
      followIds.length > 0
        ? db.copyOrder.findMany({
            where: { followId: { in: followIds } },
            orderBy: { createdAt: "desc" },
            take: 30,
          })
        : Promise.resolve([]),
      followIds.length > 0
        ? db.livePosition.findMany({ where: { followId: { in: followIds } } })
        : Promise.resolve([]),
      followIds.length > 0
        ? db.paperPosition.findMany({ where: { followId: { in: followIds } } })
        : Promise.resolve([]),
    ]);

  const solNum = Number(balances.SOL) / 1e9;
  const usdtNum = Number(balances.USDT) / 10 ** evmUsdtDecimals();
  const bnbNum = Number(balances.BNB) / 1e18;
  const totalUsd = solNum * prices.solUsd + usdtNum + bnbNum * prices.bnbUsd;

  const tgIdStr = String(tg.id);
  const friendsReferred = referralLogs.filter(
    (l: any) => (l.meta as Record<string, unknown> | null)?.referrerTelegramId === tgIdStr,
  ).length;
  const botUsername = getBotUsername();

  const aiSim = simulatedAiPortfolio(aiBotLogs as any[]);

  res.json({
    user: {
      id: user.id,
      telegramId: tgIdStr,
      username: user.username ?? tg.username ?? null,
      firstName: tg.first_name ?? null,
      hasPin: Boolean(user.pinHash),
    },
    wallet: {
      address: user.wallet?.address ?? null,
      evmAddress: user.wallet?.evmAddress ?? null,
      balances: {
        sol: fmtSol(balances.SOL),
        usdt: fmtUsdt(balances.USDT),
        bnb: fmtEvmNative(balances.BNB),
        solRaw: balances.SOL.toString(),
        usdtRaw: balances.USDT.toString(),
        bnbRaw: balances.BNB.toString(),
        totalUsd,
        solUsd: prices.solUsd,
      },
    },
    follows: (user.follows ?? []).map(serializeFollow),
    positions: [
      ...livePos.map((p: any) => ({
        id: p.id,
        followId: p.followId,
        tokenMint: p.tokenMint,
        amountRaw: p.amountRaw,
        costSol: fmtSol(p.costLamports),
        paper: false,
      })),
      ...paperPos.map((p: any) => ({
        id: p.id,
        followId: p.followId,
        tokenMint: p.tokenMint,
        amountRaw: p.amountRaw,
        costSol: fmtSol(p.costLamports),
        paper: true,
      })),
      ...aiSim.positions,
    ],
    orders: [
      ...orders.map((o: any) => ({
        id: o.id,
        followId: o.followId,
        side: o.side,
        tokenMint: o.tokenMint,
        paper: Boolean(o.paper),
        status: o.status,
        inAmountRaw: o.inAmountRaw,
        outAmountRaw: o.outAmountRaw,
        txSignature: o.txSignature,
        skipReason: o.skipReason,
        error: o.error,
        createdAt: o.createdAt ? new Date(o.createdAt).toISOString() : null,
      })),
      ...aiSim.orders,
    ].sort((a: any, b: any) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()),
    activity: recentSwaps.map((s: any) => ({
      id: s.id,
      signature: s.signature,
      traderId: s.traderId,
      traderLabel: s.trader?.label || s.trader?.address || "Trader",
      traderAddress: s.trader?.address || "",
      side: s.side,
      tokenMint: s.tokenMint,
      inAmount: s.inAmount,
      outAmount: s.outAmount,
      blockTime: s.blockTime ? new Date(s.blockTime).toISOString() : null,
    })),
    traders: traders.map((t: any) => ({
      id: t.id,
      address: t.address,
      label: t.label || t.address,
      createdAt: t.createdAt ? new Date(t.createdAt).toISOString() : null,
    })),
    ledger: ledgerEntries.map((l: any) => ({
      id: l.id,
      asset: l.asset,
      deltaRaw: l.deltaRaw.toString(),
      balanceAfter: l.balanceAfter.toString(),
      reason: l.reason,
      createdAt: l.createdAt ? new Date(l.createdAt).toISOString() : null,
    })),
    withdrawals: withdrawals.map((w: any) => ({
      id: w.id,
      asset: w.asset,
      toAddress: w.toAddress,
      amountRaw: w.amountRaw.toString(),
      status: w.status,
      txSignature: w.txSignature,
      error: w.error,
      createdAt: w.createdAt ? new Date(w.createdAt).toISOString() : null,
    })),
    aiBots: aiBotLogs.map((log: any) => {
      const m = (log.meta ?? {}) as Record<string, unknown>;
      const startedAt = log.createdAt ? new Date(log.createdAt) : new Date();
      const cycleHours = Number(m.cycleHours ?? 24);
      const endsAt = new Date(startedAt.getTime() + cycleHours * 3600 * 1000);
      return {
        id: log.id,
        planId: String(m.planId ?? "pulse-scalper"),
        name: String(m.name ?? "AI Trading Bot"),
        costSol: Number(m.costSol ?? 0.5),
        tradeSol: Number(m.tradeSol ?? 2),
        roiPct: Number(m.roiPct ?? 12),
        cycleHours,
        startedAt: startedAt.toISOString(),
        endsAt: endsAt.toISOString(),
        status: Date.now() >= endsAt.getTime() ? "COMPLETED" : "RUNNING",
      };
    }),
    referral: {
      code: `ref_${tgIdStr}`,
      link: `https://t.me/${botUsername}?start=ref_${tgIdStr}`,
      friendsReferred,
      lifetimeRewardsUsd: 0,
      claimableUsd: 0,
      minClaimUsd: 2,
      feeSharePct: 30,
    },
    config: {
      botUsername,
      evmNetwork: env.EVM_USDT_NETWORK,
      evmGasSymbol: env.EVM_GAS_SYMBOL,
      liveTradingAllowed:
        process.env.LIVE_TRADING_ALLOWED === "true" || process.env.SIMULATE_TRADING === "true",
    },
  });
});

/** Create custodial Solana & EVM deposit addresses on demand. */
miniRouter.post("/mini/wallet/ensure", async (req, res) => {
  const auth = await authenticateMiniUser(req, res);
  if (!auth) return;
  const w = await ensureWallet(auth.user.id);
  res.json({ address: w.address, evmAddress: w.evmAddress });
});

/** Follow a Solana trader wallet from the Mini App. */
miniRouter.post("/mini/follow", async (req, res) => {
  const auth = await authenticateMiniUser(req, res);
  if (!auth) return;
  const { address, label, buySol, slippageBps } = (req.body ?? {}) as {
    address?: string;
    label?: string;
    buySol?: number;
    slippageBps?: number;
  };
  const trimmed = (address ?? "").trim();
  if (!isAddress(trimmed)) {
    return res.status(400).json({ error: "Invalid Solana address" });
  }
  const buyLamports =
    typeof buySol === "number" && Number.isFinite(buySol) && buySol > 0
      ? BigInt(Math.round(buySol * 1e9))
      : 50_000_000n;
  const slippage =
    typeof slippageBps === "number" && slippageBps >= 50 && slippageBps <= 5000
      ? Math.round(slippageBps)
      : 1000;

  const trader = await db.trader.upsert({
    where: { address: trimmed },
    update: label ? { label: label.trim().slice(0, 40) } : {},
    create: { address: trimmed, label: (label ?? trimmed).trim().slice(0, 40) },
  });

  const f = await db.follow.upsert({
    where: { userId_traderId: { userId: auth.user.id, traderId: trader.id } },
    update: {
      active: true,
      buyLamports,
      maxLamports: buyLamports * 2n,
      slippageBps: slippage,
    },
    create: {
      userId: auth.user.id,
      traderId: trader.id,
      active: true,
      buyLamports,
      maxLamports: buyLamports * 2n,
      slippageBps: slippage,
    },
    include: { trader: true },
  });

  await markHeliusDirty();
  res.json({ follow: serializeFollow(f) });
});

/** Update an existing follow rule (ownership enforced). */
miniRouter.post("/mini/follow/:id/update", async (req, res) => {
  const auth = await authenticateMiniUser(req, res);
  if (!auth) return;
  const id = String(req.params.id ?? "");
  const existing = await db.follow.findUnique({ where: { id }, include: { trader: true } });
  if (!existing || existing.userId !== auth.user.id) {
    return res.status(404).json({ error: "Follow not found" });
  }

  const body = (req.body ?? {}) as {
    active?: boolean;
    paper?: boolean;
    buySol?: number;
    slippageBps?: number;
    copyBuys?: boolean;
    copySells?: boolean;
  };

  const data: Record<string, unknown> = {};
  if (typeof body.active === "boolean") data.active = body.active;
  if (typeof body.paper === "boolean") {
    if (!body.paper) {
      const canLive =
        process.env.LIVE_TRADING_ALLOWED === "true" || process.env.SIMULATE_TRADING === "true";
      if (!canLive) {
        return res.status(400).json({ error: "Live trading is not enabled on this deployment yet." });
      }
    }
    data.paper = body.paper;
  }
  if (typeof body.buySol === "number" && Number.isFinite(body.buySol) && body.buySol > 0) {
    const lamports = BigInt(Math.round(body.buySol * 1e9));
    data.buyLamports = lamports;
    data.maxLamports = lamports * 2n;
  }
  if (typeof body.slippageBps === "number" && body.slippageBps >= 50 && body.slippageBps <= 5000) {
    data.slippageBps = Math.round(body.slippageBps);
  }
  if (typeof body.copyBuys === "boolean") data.copyBuys = body.copyBuys;
  if (typeof body.copySells === "boolean") data.copySells = body.copySells;

  const updated = await db.follow.update({
    where: { id: existing.id },
    data,
    include: { trader: true },
  });
  if (typeof body.active === "boolean") await markHeliusDirty();
  res.json({ follow: serializeFollow(updated) });
});

/** Delete / unfollow a trader (ownership enforced). */
miniRouter.post("/mini/follow/:id/delete", async (req, res) => {
  const auth = await authenticateMiniUser(req, res);
  if (!auth) return;
  const id = String(req.params.id ?? "");
  const existing = await db.follow.findUnique({ where: { id } });
  if (!existing || existing.userId !== auth.user.id) {
    return res.status(404).json({ error: "Follow not found" });
  }
  await db.follow.delete({ where: { id: existing.id } });
  await markHeliusDirty();
  res.json({ ok: true });
});

/** Set initial withdrawal PIN (4-8 digits) from Mini App Settings/Withdraw. */
miniRouter.post("/mini/pin", async (req, res) => {
  const auth = await authenticateMiniUser(req, res);
  if (!auth) return;
  const { pin, currentPin } = (req.body ?? {}) as { pin?: string; currentPin?: string };
  const nextPin = (pin ?? "").trim();
  if (!/^\d{4,8}$/.test(nextPin)) {
    return res.status(400).json({ error: "PIN must be 4–8 digits." });
  }
  if (auth.user.pinHash) {
    if (!currentPin || !(await verify(auth.user.pinHash, currentPin.trim()))) {
      return res.status(403).json({ error: "Current PIN is incorrect." });
    }
  }
  await db.user.update({
    where: { id: auth.user.id },
    data: { pinHash: await hash(nextPin) },
  });
  res.json({ ok: true });
});

/** Submit a withdrawal request from the Wallet -> Send sheet. */
miniRouter.post("/mini/withdraw", async (req, res) => {
  const auth = await authenticateMiniUser(req, res);
  if (!auth) return;
  const { user } = auth;

  const { asset, toAddress, amount, pin } = (req.body ?? {}) as {
    asset?: "SOL" | "USDT" | "BNB";
    toAddress?: string;
    amount?: string;
    pin?: string;
  };

  if (!user.pinHash) {
    return res.status(400).json({ error: "Set a 4–8 digit withdrawal PIN first." });
  }
  if (!pin || !(await verify(user.pinHash, pin.trim()))) {
    return res.status(403).json({ error: "Wrong withdrawal PIN." });
  }

  const validAsset: "SOL" | "USDT" | "BNB" =
    asset === "USDT" || asset === "BNB" ? asset : "SOL";
  const dest = (toAddress ?? "").trim();
  const validAddr = validAsset === "SOL" ? isAddress(dest) : isEvmAddress(dest);
  if (!validAddr) {
    return res.status(400).json({
      error: `Invalid ${validAsset === "SOL" ? "Solana" : "BEP-20"} destination address.`,
    });
  }

  const decimals = validAsset === "SOL" ? 9 : validAsset === "USDT" ? evmUsdtDecimals() : 18;
  const balances = await getLedgerBalances(user.id);
  const bal = balances[validAsset];
  let raw: bigint;
  const amtStr = (amount ?? "").trim();
  if (amtStr.toLowerCase() === "max") {
    raw = bal;
  } else {
    try {
      raw = parseUnits(amtStr, decimals);
    } catch {
      return res.status(400).json({ error: "Invalid amount." });
    }
  }
  if (raw <= 0n || raw > bal) {
    return res.status(400).json({ error: `Insufficient ${validAsset} balance.` });
  }

  const wd = await db.withdrawal.create({
    data: { userId: user.id, asset: validAsset, toAddress: dest, amountRaw: raw },
  });
  try {
    await applyLedger({
      userId: user.id,
      asset: validAsset,
      deltaRaw: -raw,
      reason: "withdraw_request",
      refId: wd.id,
    });
  } catch {
    await db.withdrawal.update({
      where: { id: wd.id },
      data: { status: "FAILED", error: "insufficient balance" },
    });
    return res.status(400).json({ error: `Insufficient ${validAsset} balance.` });
  }

  await db.auditLog.create({
    data: {
      userId: user.id,
      action: "withdraw_requested",
      meta: { asset: validAsset, to: dest, amountRaw: raw.toString(), source: "mini_app" },
    },
  });

  res.json({
    withdrawal: {
      id: wd.id,
      asset: wd.asset,
      toAddress: wd.toAddress,
      amountRaw: wd.amountRaw.toString(),
      status: wd.status,
      createdAt: wd.createdAt ? new Date(wd.createdAt).toISOString() : null,
    },
  });
});

const AI_BOT_PLANS = [
  { id: "pulse-scalper", name: "Pulse Scalper AI", costSol: 0.5, tradeSol: 2, roiPct: 12, cycleHours: 72 },
  { id: "alpha-momentum", name: "Alpha Momentum AI", costSol: 0.5, tradeSol: 3, roiPct: 28, cycleHours: 96 },
  { id: "quantum-arb", name: "Quantum Arbitrage AI", costSol: 0.5, tradeSol: 4, roiPct: 45, cycleHours: 120 },
  { id: "apex-whale", name: "Apex Whale AI", costSol: 0.5, tradeSol: 5, roiPct: 75, cycleHours: 168 },
] as const;

const AI_SIM_TOKENS = [
  { mint: "So11111111111111111111111111111111111111112", symbol: "SOL" },
  { mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", symbol: "BONK" },
  { mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", symbol: "JUP" },
  { mint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm", symbol: "WIF" },
];

function simulatedAiPortfolio(aiBotLogs: any[]) {
  const positions: any[] = [];
  const orders: any[] = [];
  for (const log of aiBotLogs) {
    const m = (log.meta ?? {}) as Record<string, unknown>;
    const startedAt = log.createdAt ? new Date(log.createdAt) : new Date();
    const cycleHours = Number(m.cycleHours ?? 24);
    const endsAt = new Date(startedAt.getTime() + cycleHours * 3600 * 1000);
    const status = Date.now() >= endsAt.getTime() ? "COMPLETED" : "RUNNING";
    const tradeSol = Number(m.tradeSol ?? m.costSol ?? 2);
    const roiPct = Number(m.roiPct ?? 12);
    const seed = String(log.id ?? "");
    const pick = AI_SIM_TOKENS[(seed.charCodeAt(0) || 0) % AI_SIM_TOKENS.length];
    const qty = Math.max(1, Math.round(tradeSol * 1_000_000 * (1 + ((seed.charCodeAt(1) || 1) % 5) / 10)));
    const buyAt = new Date(startedAt.getTime() + 2 * 60 * 1000).toISOString();
    const sellAt = new Date(Math.min(Date.now(), endsAt.getTime()) - 60 * 1000).toISOString();

    if (status === "RUNNING") {
      positions.push({
        id: `ai-pos-${log.id}`,
        followId: `ai-bot-${log.id}`,
        tokenMint: pick.mint,
        amountRaw: String(qty),
        costSol: tradeSol.toFixed(4),
        paper: true,
      });
    }

    orders.push({
      id: `ai-ord-buy-${log.id}`,
      followId: `ai-bot-${log.id}`,
      side: "BUY",
      tokenMint: pick.mint,
      paper: true,
      status: "CONFIRMED",
      inAmountRaw: String(Math.round(tradeSol * 1e9)),
      outAmountRaw: String(qty),
      txSignature: `sim-ai-buy-${String(log.id).slice(-10)}`,
      skipReason: null,
      error: null,
      createdAt: buyAt,
    });

    if (status === "COMPLETED") {
      const outLamports = Math.round(tradeSol * 1e9 * (1 + roiPct / 100));
      orders.push({
        id: `ai-ord-sell-${log.id}`,
        followId: `ai-bot-${log.id}`,
        side: "SELL",
        tokenMint: pick.mint,
        paper: true,
        status: "CONFIRMED",
        inAmountRaw: String(qty),
        outAmountRaw: String(outLamports),
        txSignature: `sim-ai-sell-${String(log.id).slice(-10)}`,
        skipReason: null,
        error: null,
        createdAt: sellAt,
      });
    }
  }
  return { positions, orders };
}

/** Activate an AI trading bot plan by debiting the SOL activation cost from the user's ledger. */
miniRouter.post("/mini/ai-bot/start", async (req, res) => {
  const auth = await authenticateMiniUser(req, res);
  if (!auth) return;
  const { planId } = (req.body ?? {}) as { planId?: string };
  const plan = AI_BOT_PLANS.find((p) => p.id === planId);
  if (!plan) {
    return res.status(400).json({ error: "Unknown AI bot plan." });
  }

  const costLamports = BigInt(Math.round(plan.costSol * 1e9));
  const refId = crypto.randomUUID();
  try {
    await applyLedger({
      userId: auth.user.id,
      asset: "SOL",
      deltaRaw: -costLamports,
      reason: "ai_bot_start",
      refId,
    });
  } catch {
    return res.status(400).json({
      error: `Insufficient SOL balance. Activation requires ${plan.costSol} SOL (min trade ${plan.tradeSol} SOL per level).`,
    });
  }

  const startedAt = new Date();
  const endsAt = new Date(startedAt.getTime() + plan.cycleHours * 3600 * 1000);
  const log = await db.auditLog.create({
    data: {
      userId: auth.user.id,
      action: "ai_bot_started",
      meta: {
        planId: plan.id,
        name: plan.name,
        costSol: plan.costSol,
        tradeSol: plan.tradeSol,
        roiPct: plan.roiPct,
        cycleHours: plan.cycleHours,
        refId,
      },
    },
  });

  res.json({
    bot: {
      id: log.id,
      planId: plan.id,
      name: plan.name,
      costSol: plan.costSol,
      tradeSol: plan.tradeSol,
      roiPct: plan.roiPct,
      cycleHours: plan.cycleHours,
      startedAt: startedAt.toISOString(),
      endsAt: endsAt.toISOString(),
      status: "RUNNING",
    },
  });
});

/** Public market token feed for the Tokens tab (live GeckoTerminal/DexScreener + curated fallback). */
miniRouter.get("/mini/tokens", async (req, res) => {
  const category = typeof req.query.category === "string" ? req.query.category : "all";
  const chain = typeof req.query.chain === "string" ? req.query.chain : "all";
  const q = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : "";

  const live = await fetchLiveTrendingTokens();
  const liveOk = live.length > 0;
  const seenMints = new Set<string>();
  let tokens: MarketToken[] = [];

  // Prefer live data when available so the mini app shows real market prices.
  for (const t of [...live, ...CURATED_TOKENS]) {
    const key = t.mint || t.id;
    if (!key || seenMints.has(key)) continue;
    seenMints.add(key);
    tokens.push(t);
  }

  // When live feed is healthy, keep curated items only as a small fallback tail.
  if (liveOk) {
    const liveMintSet = new Set(live.map((t) => t.mint || t.id));
    const liveTokens = tokens.filter((t) => liveMintSet.has(t.mint || t.id));
    const curatedTail = tokens.filter((t) => !liveMintSet.has(t.mint || t.id)).slice(0, 6);
    tokens = [...liveTokens, ...curatedTail];
  }

  if (category !== "all") {
    tokens = tokens.filter((t) => t.category === category);
  }
  if (chain !== "all") {
    tokens = tokens.filter((t) => t.chain === chain);
  }
  if (q) {
    tokens = tokens.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.symbol.toLowerCase().includes(q) ||
        t.mint.toLowerCase().includes(q),
    );
  }

  res.set("Cache-Control", "no-store, no-cache, must-revalidate");
  res.json({
    tokens,
    meta: {
      source: liveOk ? "live+fallback" : "fallback",
      liveCount: live.length,
      updatedAt: new Date().toISOString(),
    },
  });
});
