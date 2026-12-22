export type TabId = "feed" | "tokens" | "referrals" | "positions" | "wallet";

export type FollowItem = {
  id: string;
  traderId: string;
  trader: string;
  address: string;
  active: boolean;
  paper: boolean;
  buyLamports: string;
  maxLamports: string;
  slippageBps: number;
  copyBuys: boolean;
  copySells: boolean;
  strictSafety: boolean;
  startedAt: string | null;
  createdAt: string | null;
};

export type PositionItem = {
  id: string;
  followId: string;
  tokenMint: string;
  amountRaw: string;
  costSol: string;
  paper: boolean;
};

export type OrderItem = {
  id: string;
  followId: string;
  side: "BUY" | "SELL";
  tokenMint: string;
  paper: boolean;
  status: "PENDING" | "PROCESSING" | "SUBMITTED" | "CONFIRMED" | "SKIPPED" | "FAILED";
  inAmountRaw: string | null;
  outAmountRaw: string | null;
  txSignature: string | null;
  skipReason: string | null;
  error: string | null;
  createdAt: string | null;
};

export type ActivitySwap = {
  id: string;
  signature: string;
  traderId: string;
  traderLabel: string;
  traderAddress: string;
  side: "BUY" | "SELL";
  tokenMint: string;
  inAmount: string;
  outAmount: string;
  blockTime: string | null;
};

export type TraderSummary = {
  id: string;
  address: string;
  label: string;
  createdAt: string | null;
};

export type LedgerItem = {
  id: string;
  asset: "SOL" | "USDT" | "BNB";
  deltaRaw: string;
  balanceAfter: string;
  reason: string;
  createdAt: string | null;
};

export type WithdrawalItem = {
  id: string;
  asset: "SOL" | "USDT" | "BNB";
  toAddress: string;
  amountRaw: string;
  status: string;
  txSignature: string | null;
  error: string | null;
  createdAt: string | null;
};

export type AiBotPlan = {
  id: string;
  name: string;
  tagline: string;
  risk: "Low" | "Balanced" | "Medium" | "High Yield";
  costSol: number;
  tradeSol: number;
  roiPct: number;
  cycleHours: number;
  winRatePct: number;
  accent: string;
};

export type ActiveAiBot = {
  id: string;
  planId: string;
  name: string;
  costSol: number;
  tradeSol: number;
  roiPct: number;
  cycleHours: number;
  startedAt: string;
  endsAt: string;
  status: "RUNNING" | "COMPLETED";
};

export type MiniBootstrap = {
  user: {
    id: string;
    telegramId: string;
    username: string | null;
    firstName: string | null;
    hasPin: boolean;
  };
  wallet: {
    address: string | null;
    evmAddress: string | null;
    balances: {
      sol: string;
      usdt: string;
      bnb: string;
      solRaw: string;
      usdtRaw: string;
      bnbRaw: string;
      totalUsd: number;
      solUsd: number;
    };
  };
  follows: FollowItem[];
  positions: PositionItem[];
  orders: OrderItem[];
  activity: ActivitySwap[];
  traders: TraderSummary[];
  ledger: LedgerItem[];
  withdrawals: WithdrawalItem[];
  aiBots?: ActiveAiBot[];
  referral: {
    code: string;
    link: string;
    friendsReferred: number;
    lifetimeRewardsUsd: number;
    claimableUsd: number;
    minClaimUsd: number;
    feeSharePct: number;
  };
  config: {
    botUsername: string;
    evmNetwork: string;
    evmGasSymbol: string;
    liveTradingAllowed: boolean;
  };
};

export type MarketCandle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  vol: number;
};

export type MarketToken = {
  id: string;
  symbol: string;
  name: string;
  mint: string;
  pairAddress?: string;
  dexId?: string;
  chain: "solana" | "base" | "bsc" | "eth" | "ton";
  category: "verified" | "trending" | "stocks" | "bonding" | "gainers" | "losers";
  categories?: ("verified" | "trending" | "stocks" | "bonding" | "gainers" | "losers")[];
  verified: boolean;
  priceUsd: number;
  change24h: number;
  priceChange?: { m5: number; h1: number; h6: number; h24: number };
  marketCapUsd: number;
  volume24hUsd: number;
  volumeByRange?: { m5: number; h1: number; h6: number; h24: number };
  txnsByRange?: {
    m5: { buys: number; sells: number };
    h1: { buys: number; sells: number };
    h6: { buys: number; sells: number };
    h24: { buys: number; sells: number };
  };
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
  websiteUrl?: string;
  twitterUrl?: string;
};

export type CallCaller = {
  handle: string;
  address: string;
  initialMc: string;
  maxPnl: string;
  age: string;
  color: string;
};

export type ActivityCallCard = {
  id: string;
  name: string;
  mint: string;
  mc: string;
  ath: string;
  vol: string;
  txCount: number;
  buyRatio: number;
  firstCallAge: string;
  accentColor: string;
  initials: string;
  callers: CallCaller[];
};

export function fmtCompactUsd(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "$0";
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1_000) {
    const k = n / 1_000;
    return `$${k >= 100 ? Math.round(k) : k.toFixed(k < 10 ? 2 : 1).replace(/\.00?$/, "")}K`;
  }
  return `$${n.toFixed(0)}`;
}

export function fmtTokenPrice(price: number): string {
  if (!Number.isFinite(price) || price <= 0) return "$0";
  if (price >= 100) return `$${Number.isInteger(price) ? price : price.toFixed(2).replace(/\.00$/, "")}`;
  if (price >= 1) return `$${price.toFixed(2)}`;
  if (price >= 0.001) return `$${price.toFixed(5)}`;
  if (price >= 0.0001) return `$${price.toFixed(6)}`;
  return `$${price.toFixed(8)}`;
}

export function fmtBalanceUsd(usd: number): string {
  if (!Number.isFinite(usd) || usd <= 0.005) return "$0";
  if (usd >= 1000) return `$${usd.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  return `$${usd.toFixed(2)}`;
}

export function shortAddr(addr: string, head = 4, tail = 4): string {
  if (!addr) return "";
  if (addr.length <= head + tail + 3) return addr;
  return `${addr.slice(0, head)}…${addr.slice(-tail)}`;
}

export function timeAgo(iso: string | null): string {
  if (!iso) return "now";
  const diffSec = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s`;
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ${min % 60}m`;
  return `${Math.floor(hr / 24)}d`;
}
