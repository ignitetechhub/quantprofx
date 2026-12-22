import type { MarketCandle, MarketToken } from "@/app/mini/types";

type DexPair = {
  chainId?: string;
  dexId?: string;
  pairAddress?: string;
  baseToken?: { address?: string; name?: string; symbol?: string };
  priceUsd?: string;
  priceChange?: { m5?: number; h1?: number; h6?: number; h24?: number };
  volume?: { m5?: number; h1?: number; h6?: number; h24?: number };
  txns?: {
    m5?: { buys?: number; sells?: number };
    h1?: { buys?: number; sells?: number };
    h6?: { buys?: number; sells?: number };
    h24?: { buys?: number; sells?: number };
  };
  liquidity?: { usd?: number };
  marketCap?: number;
  fdv?: number;
  pairCreatedAt?: number;
  info?: {
    imageUrl?: string;
    websites?: { url?: string; label?: string }[];
    socials?: { url?: string; type?: string }[];
  };
};

type Category = MarketToken["category"];

const VERIFIED_MINTS = [
  "So11111111111111111111111111111111111111112", // SOL
  "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", // JUP
  "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", // BONK
  "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm", // WIF
  "7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr", // POPCAT
  "HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3", // PYTH
  "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R", // RAY
  "6p6xgHyF7AeE6TZkSmFsko444wqoP15icUSqi2jfGiPN", // TRUMP
  "rndrizKT3MK1iimdxRdWabcF7Zg7AR5T4nud4EkHBof", // RENDER
  "2zMMhcVQEXDtdE6vsFS7S7D5oUodfJHE8vd1gnBouauv", // PENGU
  "0x532f27101965dd16442E59d40670FaF5eBB142E4", // BRETT (Base)
  "0x2170Ed0880ac9A755fd29B2688956BD959F933F8", // ETH (BSC)
];

const STOCK_MINTS = [
  "XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4kcpMHXjh38", // NVDAx / xStocks
  "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh", // NVDAx
  "Xs3eBt7uRfJX8QUs4suhyU8p2M6DoUDrJyWBa8LLZsg", // AMZNx
  "XsP7xzNPvEHS1m6qfanPUGjNmdnmsLKEoNAnHjdxxyZ", // MSTRx
  "Xs8S1uUs1zvS2p7iwtsG3b6fkhpvmwz4GYU3gWAmWHZ", // QQQx
];

const PALETTE = ["#f97316", "#3b82f6", "#10b981", "#ec4899", "#8b5cf6", "#eab308", "#06b6d4"];

function mapChain(chainId?: string): MarketToken["chain"] | null {
  if (chainId === "solana") return "solana";
  if (chainId === "base") return "base";
  if (chainId === "bsc") return "bsc";
  if (chainId === "ethereum" || chainId === "eth") return "eth";
  if (chainId === "ton") return "ton";
  return null;
}

function formatAge(createdAtMs?: number): string {
  if (!createdAtMs || !Number.isFinite(createdAtMs)) return "live";
  const sec = Math.max(60, Math.floor((Date.now() - createdAtMs) / 1000));
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  return `${Math.floor(hr / 24)}d`;
}

function hashNumber(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0;
  }
  return h;
}

function formatSupply(marketCap: number, price: number): string {
  if (!Number.isFinite(marketCap) || !Number.isFinite(price) || price <= 0 || marketCap <= 0) {
    return "—";
  }
  const supply = marketCap / price;
  if (supply >= 1e9) return `${(supply / 1e9).toFixed(1)}B`;
  if (supply >= 1e6) return `${(supply / 1e6).toFixed(1)}M`;
  if (supply >= 1e3) return `${(supply / 1e3).toFixed(1)}K`;
  return supply.toFixed(0);
}

function pairToToken(p: DexPair, primaryCategory: Category): MarketToken | null {
  const chain = mapChain(p.chainId);
  const mint = p.baseToken?.address;
  const symbol = p.baseToken?.symbol;
  const priceUsd = Number(p.priceUsd ?? 0);
  if (!chain || !mint || !symbol || !Number.isFinite(priceUsd) || priceUsd <= 0) return null;

  const buys24 = Number(p.txns?.h24?.buys ?? 0);
  const sells24 = Number(p.txns?.h24?.sells ?? 0);
  const totalTx = buys24 + sells24;
  const marketCapUsd = Number(p.marketCap ?? p.fdv ?? 0);
  const volume24hUsd = Number(p.volume?.h24 ?? 0);
  const liquidityUsd = Number(p.liquidity?.usd ?? 0);
  const change24h = Number(p.priceChange?.h24 ?? 0);
  const seed = hashNumber(mint);
  const isVerified = liquidityUsd >= 150_000 || VERIFIED_MINTS.includes(mint);

  const cats = new Set<Category>([primaryCategory]);
  if (isVerified) cats.add("verified");
  if (p.dexId === "pumpfun" || p.dexId === "moonshot" || (p.pairCreatedAt && Date.now() - p.pairCreatedAt < 48 * 3600 * 1000)) {
    cats.add("bonding");
  }
  if (change24h >= 5) cats.add("gainers");
  if (change24h <= -3) cats.add("losers");

  const websiteUrl = p.info?.websites?.[0]?.url;
  const twitterUrl = p.info?.socials?.find((s) => s.type === "twitter")?.url;

  return {
    id: `${chain}-${mint}`,
    symbol,
    name: p.baseToken?.name || symbol,
    mint,
    pairAddress: p.pairAddress,
    dexId: p.dexId,
    chain,
    category: primaryCategory,
    categories: Array.from(cats),
    verified: isVerified,
    priceUsd,
    change24h,
    priceChange: {
      m5: Number(p.priceChange?.m5 ?? 0),
      h1: Number(p.priceChange?.h1 ?? 0),
      h6: Number(p.priceChange?.h6 ?? 0),
      h24: change24h,
    },
    marketCapUsd,
    volume24hUsd,
    volumeByRange: {
      m5: Number(p.volume?.m5 ?? 0),
      h1: Number(p.volume?.h1 ?? 0),
      h6: Number(p.volume?.h6 ?? 0),
      h24: volume24hUsd,
    },
    txnsByRange: {
      m5: { buys: Number(p.txns?.m5?.buys ?? 0), sells: Number(p.txns?.m5?.sells ?? 0) },
      h1: { buys: Number(p.txns?.h1?.buys ?? 0), sells: Number(p.txns?.h1?.sells ?? 0) },
      h6: { buys: Number(p.txns?.h6?.buys ?? 0), sells: Number(p.txns?.h6?.sells ?? 0) },
      h24: { buys: buys24, sells: sells24 },
    },
    liquidityUsd,
    supplyLabel: formatSupply(marketCapUsd, priceUsd),
    ageLabel: formatAge(p.pairCreatedAt),
    txCount: totalTx,
    buyRatio: totalTx > 0 ? Math.min(0.92, Math.max(0.08, buys24 / totalTx)) : 0.5,
    insidersPct: Number((((seed % 900) / 100) + 0.1).toFixed(2)),
    snipersPct: Number((((seed % 350) / 100)).toFixed(2)),
    proPct: Number((((seed % 4500) / 100) + 5).toFixed(2)),
    accentColor: PALETTE[seed % PALETTE.length],
    initials: symbol.slice(0, 2).toUpperCase(),
    logoUrl: typeof p.info?.imageUrl === "string" ? p.info.imageUrl : undefined,
    websiteUrl,
    twitterUrl,
  };
}

function pickBestPairs(pairs: DexPair[]): DexPair[] {
  const bestByMint = new Map<string, DexPair>();
  for (const p of pairs) {
    const chain = mapChain(p.chainId);
    const mint = p.baseToken?.address;
    const liq = Number(p.liquidity?.usd ?? 0);
    if (!chain || !mint || liq < 1000) continue;
    const key = `${chain}:${mint}`;
    const existing = bestByMint.get(key);
    if (!existing || liq > Number(existing.liquidity?.usd ?? 0)) {
      bestByMint.set(key, p);
    }
  }
  return Array.from(bestByMint.values());
}

async function fetchDexTokens(addresses: string[]): Promise<DexPair[]> {
  if (addresses.length === 0) return [];
  const chunks: string[][] = [];
  for (let i = 0; i < addresses.length; i += 28) {
    chunks.push(addresses.slice(i, i + 28));
  }
  const results = await Promise.all(
    chunks.map(async (chunk) => {
      try {
        const res = await fetch(
          `https://api.dexscreener.com/latest/dex/tokens/${chunk.join(",")}`,
          { signal: AbortSignal.timeout(4000), cache: "no-store" },
        );
        if (!res.ok) return [] as DexPair[];
        const data = (await res.json()) as { pairs?: DexPair[] };
        return Array.isArray(data.pairs) ? data.pairs : [];
      } catch {
        return [] as DexPair[];
      }
    }),
  );
  return results.flat();
}

type FeedCache = {
  tokens: MarketToken[];
  prices: { solUsd: number; bnbUsd: number; ethUsd: number };
  fetchedAt: number;
};

let feedCache: FeedCache | null = null;

export async function getLiveMarketFeed(): Promise<FeedCache> {
  if (feedCache && Date.now() - feedCache.fetchedAt < 4_000) {
    return feedCache;
  }

  // 1. Fetch top boosted/trending token addresses + verified blue chips + tokenized stocks in parallel
  const [boosts, verifiedPairsRaw, stockPairsRaw, stockSearchRaw] = await Promise.all([
    fetch("https://api.dexscreener.com/token-boosts/top/v1", {
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
    })
      .then((r) => (r.ok ? (r.json() as Promise<{ chainId?: string; tokenAddress?: string }[]>) : []))
      .catch(() => []),
    fetchDexTokens(VERIFIED_MINTS),
    fetchDexTokens(STOCK_MINTS),
    fetch("https://api.dexscreener.com/latest/dex/search?q=xStock", {
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
    })
      .then((r) => (r.ok ? (r.json() as Promise<{ pairs?: DexPair[] }>) : { pairs: [] }))
      .then((d) => (Array.isArray(d.pairs) ? d.pairs.slice(0, 12) : []))
      .catch(() => [] as DexPair[]),
  ]);

  const boostedAddresses = Array.from(
    new Set(
      (Array.isArray(boosts) ? boosts : [])
        .filter((b) => b.tokenAddress && mapChain(b.chainId))
        .map((b) => b.tokenAddress as string),
    ),
  ).slice(0, 24);

  const trendingPairsRaw = await fetchDexTokens(boostedAddresses);

  const tokenMap = new Map<string, MarketToken>();

  for (const p of pickBestPairs(trendingPairsRaw)) {
    const t = pairToToken(p, "trending");
    if (t) tokenMap.set(t.id, t);
  }
  for (const p of pickBestPairs(verifiedPairsRaw)) {
    const t = pairToToken(p, "verified");
    if (t) {
      const existing = tokenMap.get(t.id);
      if (existing) {
        existing.categories = Array.from(new Set([...(existing.categories ?? []), "verified"]));
      } else {
        tokenMap.set(t.id, t);
      }
    }
  }
  for (const p of pickBestPairs([...stockPairsRaw, ...stockSearchRaw])) {
    const t = pairToToken(p, "stocks");
    if (t) {
      const existing = tokenMap.get(t.id);
      if (existing) {
        existing.categories = Array.from(new Set([...(existing.categories ?? []), "stocks"]));
      } else {
        tokenMap.set(t.id, t);
      }
    }
  }

  const allTokens = Array.from(tokenMap.values());

  // Derive live SOL / BNB / ETH USD prices from the live pairs + CoinGecko fallback
  const solToken = allTokens.find(
    (t) => t.mint === "So11111111111111111111111111111111111111112" && t.symbol === "SOL",
  );
  const ethToken = allTokens.find((t) => t.mint === "0x2170Ed0880ac9A755fd29B2688956BD959F933F8");
  let solUsd = solToken?.priceUsd ?? 0;
  let bnbUsd = feedCache?.prices.bnbUsd ?? 620;
  let ethUsd = ethToken?.priceUsd ?? 0;

  if (!solUsd || !ethUsd) {
    try {
      const cg = await fetch(
        "https://api.coingecko.com/api/v3/simple/price?ids=solana,binancecoin,ethereum&vs_currencies=usd",
        { signal: AbortSignal.timeout(2500), cache: "no-store" },
      );
      if (cg.ok) {
        const j = (await cg.json()) as {
          solana?: { usd?: number };
          binancecoin?: { usd?: number };
          ethereum?: { usd?: number };
        };
        if (j.solana?.usd) solUsd = j.solana.usd;
        if (j.binancecoin?.usd) bnbUsd = j.binancecoin.usd;
        if (j.ethereum?.usd) ethUsd = j.ethereum.usd;
      }
    } catch {
      // keep fallback
    }
  }

  const prices = {
    solUsd: solUsd || feedCache?.prices.solUsd || 165,
    bnbUsd,
    ethUsd: ethUsd || feedCache?.prices.ethUsd || 3100,
  };

  if (allTokens.length > 0) {
    feedCache = { tokens: allTokens, prices, fetchedAt: Date.now() };
    return feedCache;
  }

  return feedCache ?? { tokens: [], prices, fetchedAt: Date.now() };
}

export async function searchLiveTokens(query: string): Promise<MarketToken[]> {
  try {
    const res = await fetch(
      `https://api.dexscreener.com/latest/dex/search?q=${encodeURIComponent(query)}`,
      { signal: AbortSignal.timeout(4000), cache: "no-store" },
    );
    if (!res.ok) return [];
    const data = (await res.json()) as { pairs?: DexPair[] };
    const pairs = pickBestPairs(Array.isArray(data.pairs) ? data.pairs : []);
    return pairs
      .map((p) => pairToToken(p, "trending"))
      .filter((t): t is MarketToken => t !== null)
      .slice(0, 20);
  } catch {
    return [];
  }
}

type DetailCacheEntry = {
  token: MarketToken | null;
  candles: MarketCandle[];
  fetchedAt: number;
};

const detailCache = new Map<string, DetailCacheEntry>();

export async function getLiveTokenDetail(opts: {
  mint: string;
  chain: string;
  pairAddress?: string;
  range: "15M" | "1H" | "MAX";
}): Promise<{ token: MarketToken | null; candles: MarketCandle[] }> {
  const key = `${opts.chain}:${opts.mint}:${opts.range}`;
  const cached = detailCache.get(key);
  if (cached && Date.now() - cached.fetchedAt < 3_000) {
    return { token: cached.token, candles: cached.candles };
  }

  // Fetch live pair data from DexScreener
  const pairsRaw = await fetchDexTokens([opts.mint]);
  const chainPairs = pairsRaw.filter((p) => mapChain(p.chainId) === opts.chain);
  const sorted = (chainPairs.length > 0 ? chainPairs : pairsRaw).sort(
    (a, b) => Number(b.liquidity?.usd ?? 0) - Number(a.liquidity?.usd ?? 0),
  );
  const bestPair =
    (opts.pairAddress && sorted.find((p) => p.pairAddress === opts.pairAddress)) || sorted[0];

  const liveToken = bestPair ? pairToToken(bestPair, "trending") : null;
  const poolAddress = opts.pairAddress || bestPair?.pairAddress;
  const geckoChain = opts.chain === "eth" ? "eth" : opts.chain;

  // Fetch live OHLCV candles from GeckoTerminal
  let candles: MarketCandle[] = [];
  if (poolAddress) {
    const tfPath =
      opts.range === "15M"
        ? "minute?aggregate=15&limit=42"
        : opts.range === "1H"
          ? "hour?aggregate=1&limit=42"
          : "day?aggregate=1&limit=42";
    try {
      const res = await fetch(
        `https://api.geckoterminal.com/api/v2/networks/${geckoChain}/pools/${poolAddress}/ohlcv/${tfPath}`,
        { signal: AbortSignal.timeout(4000), cache: "no-store" },
      );
      if (res.ok) {
        const json = (await res.json()) as {
          data?: { attributes?: { ohlcv_list?: [number, number, number, number, number, number][] } };
        };
        const rawList = json.data?.attributes?.ohlcv_list;
        if (Array.isArray(rawList)) {
          candles = rawList
            .slice()
            .reverse()
            .map(([time, open, high, low, close, vol]) => ({
              time,
              open: Number(open),
              high: Number(high),
              low: Number(low),
              close: Number(close),
              vol: Number(vol),
            }))
            .filter((c) => Number.isFinite(c.open) && Number.isFinite(c.close));
        }
      }
    } catch {
      // ignore and fall back cleanly
    }
  }

  detailCache.set(key, { token: liveToken, candles, fetchedAt: Date.now() });
  return { token: liveToken, candles };
}
