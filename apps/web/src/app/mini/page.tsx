"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Script from "next/script";
import type { ActiveAiBot, AiBotPlan, MarketToken, MiniBootstrap, TabId } from "./types";
import {
  NavHeartIcon,
  NavRadarIcon,
  NavSatelliteIcon,
  NavTokensIcon,
  NavWalletIcon,
} from "./_components/Icons";
import { ActivityTab } from "./_components/ActivityTab";
import { TokensTab } from "./_components/TokensTab";
import { ReferralsTab } from "./_components/ReferralsTab";
import { PositionsTab } from "./_components/PositionsTab";
import { WalletTab } from "./_components/WalletTab";
import {
  AiBotActivateSheet,
  AiBotPromoSheet,
  DepositSheet,
  FollowQuickSheet,
  HelpSheet,
  HistorySheet,
  NetworksSheet,
  SettingsSheet,
  WithdrawSheet,
} from "./_components/Sheets";
import { TokenDetailView } from "./_components/TokenDetailView";

type TelegramWebApp = {
  initData?: string;
  initDataUnsafe?: { user?: { id: number; username?: string; first_name?: string } };
  ready?: () => void;
  expand?: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  openTelegramLink?: (url: string) => void;
  HapticFeedback?: { impactOccurred?: (style: "light" | "medium" | "heavy") => void };
};

declare global {
  interface Window {
    Telegram?: { WebApp?: TelegramWebApp };
  }
}

const DEFAULT_BOT_USERNAME =
  (process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ?? "Quantprofxbot").trim().replace(/^@/, "") ||
  "Quantprofxbot";

const PREVIEW_BOOTSTRAP: MiniBootstrap = {
  user: {
    id: "preview",
    telegramId: "0",
    username: null,
    firstName: "Trader",
    hasPin: false,
  },
  wallet: {
    address: null,
    evmAddress: null,
    balances: {
      sol: "0.0000",
      usdt: "0",
      bnb: "0",
      solRaw: "0",
      usdtRaw: "0",
      bnbRaw: "0",
      totalUsd: 0,
      solUsd: 165,
    },
  },
  follows: [],
  positions: [],
  orders: [],
  activity: [],
  traders: [],
  ledger: [],
  withdrawals: [],
  referral: {
    code: "ref_preview",
    link: `https://t.me/${DEFAULT_BOT_USERNAME}`,
    friendsReferred: 0,
    lifetimeRewardsUsd: 0,
    claimableUsd: 0,
    minClaimUsd: 2,
    feeSharePct: 30,
  },
  config: {
    botUsername: DEFAULT_BOT_USERNAME,
    evmNetwork: "BNB Smart Chain (BEP-20)",
    evmGasSymbol: "BNB",
    liveTradingAllowed: false,
  },
};

const FALLBACK_TOKENS: MarketToken[] = [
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
    priceUsd: 0.0001204,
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

export default function MiniAppPage() {
  // Direct backend URL (e.g. https://...onrender.com) OR same-origin /api proxy.
  const configuredApi = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");
  const apiBase = configuredApi || "/api";
  const [tab, setTab] = useState<TabId>("tokens");
  const [data, setData] = useState<MiniBootstrap>(PREVIEW_BOOTSTRAP);
  const [tokens, setTokens] = useState<MarketToken[]>(FALLBACK_TOKENS);
  const [isLiveFeed, setIsLiveFeed] = useState(false);
  const [isLiveAuth, setIsLiveAuth] = useState(false);
  const [initData, setInitData] = useState("");
  const [selectedChain, setSelectedChain] = useState("all");
  const [toast, setToast] = useState<string | null>(null);
  const [ensuringWallet, setEnsuringWallet] = useState(false);
  const searchQueryRef = useRef("");
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Modals / Sheets
  const [depositNet, setDepositNet] = useState<"solana" | "evm" | "ton" | null>(null);
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showNetworks, setShowNetworks] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [selectedToken, setSelectedToken] = useState<MarketToken | null>(null);
  const [selectedBotPlan, setSelectedBotPlan] = useState<AiBotPlan | null>(null);
  const [followModal, setFollowModal] = useState<{ address: string; label: string } | null>(null);
  const [showAiPromo, setShowAiPromo] = useState(false);

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  }, []);

  const refreshBootstrap = useCallback(
    async (rawInitData: string, opts?: { silent?: boolean }) => {
      if (!apiBase || !rawInitData) return;
      try {
        const res = await fetch(`${apiBase}/mini/bootstrap`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ initData: rawInitData }),
        });
        if (!res.ok) {
          if (!opts?.silent) {
            const err = (await res.json().catch(() => ({}))) as { error?: string };
            notify(err.error ?? "Failed to sync account");
          }
          return;
        }
        const json = (await res.json()) as MiniBootstrap;
        setData(json);
        setIsLiveAuth(true);
      } catch {
        // Backend unreachable (e.g., tunnel/DB offline) — keep UI responsive
      }
    },
    [apiBase, notify],
  );

  const loadTokens = useCallback(async (overrideQuery?: string) => {
    const q = (overrideQuery !== undefined ? overrideQuery : searchQueryRef.current).trim();
    // Primary: same-origin Next.js live market API (DexScreener boosted/trending/verified + search).
    try {
      const qs = q.length >= 2 ? `?q=${encodeURIComponent(q)}` : "";
      const res = await fetch(`/api/mini/tokens${qs}`, { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as {
          tokens?: MarketToken[];
          prices?: { solUsd?: number };
        };
        if (Array.isArray(json.tokens) && json.tokens.length > 0) {
          setTokens(json.tokens);
          setIsLiveFeed(true);
          if (json.prices?.solUsd) {
            const nextSolUsd = json.prices.solUsd;
            setData((prev) => {
              const solAmt = Number(prev.wallet.balances.sol || "0");
              const usdtAmt = Number(prev.wallet.balances.usdt || "0");
              const bnbAmt = Number(prev.wallet.balances.bnb || "0");
              return {
                ...prev,
                wallet: {
                  ...prev.wallet,
                  balances: {
                    ...prev.wallet.balances,
                    solUsd: nextSolUsd,
                    totalUsd: solAmt * nextSolUsd + usdtAmt + bnbAmt * 620,
                  },
                },
              };
            });
          }
          return;
        }
      }
    } catch {
      // fall through to backend / direct client fetch
    }

    if (apiBase) {
      try {
        const res = await fetch(`${apiBase}/mini/tokens`, { cache: "no-store" });
        if (res.ok) {
          const json = (await res.json()) as { tokens?: MarketToken[] };
          if (Array.isArray(json.tokens) && json.tokens.length > 0) {
            setTokens(json.tokens);
            setIsLiveFeed(true);
            return;
          }
        }
      } catch {
        // fall through to direct client fetch
      }
    }

    // Secondary (resilient): fetch live Solana trending pools directly from GeckoTerminal.
    try {
      const res = await fetch(
        "https://api.geckoterminal.com/api/v2/networks/solana/trending_pools?include=base_token&page=1",
        { cache: "no-store", headers: { accept: "application/json" } },
      );
      if (!res.ok) return;
      const data = (await res.json()) as { data?: unknown[]; included?: unknown[] };
      const included = Array.isArray(data.included) ? data.included : [];
      const tokenById = new Map<string, Record<string, unknown>>();
      for (const item of included) {
        if (!item || typeof item !== "object") continue;
        const rec = item as Record<string, unknown>;
        if (rec.type === "token" && typeof rec.id === "string") tokenById.set(rec.id, rec);
      }
      const pools = Array.isArray(data.data) ? data.data : [];
      const palette = ["#f97316", "#3b82f6", "#10b981", "#ec4899", "#8b5cf6", "#eab308", "#06b6d4", "#ef4444"];
      const mapped: MarketToken[] = [];
      for (let i = 0; i < pools.length && mapped.length < 24; i++) {
        const p = pools[i];
        if (!p || typeof p !== "object") continue;
        const pr = p as Record<string, unknown>;
        const attr = (pr.attributes && typeof pr.attributes === "object" ? pr.attributes : {}) as Record<string, unknown>;
        const rel = (pr.relationships && typeof pr.relationships === "object" ? pr.relationships : {}) as Record<string, unknown>;
        const base = (rel.base_token && typeof rel.base_token === "object" ? rel.base_token : {}) as Record<string, unknown>;
        const baseData = (base.data && typeof base.data === "object" ? base.data : {}) as Record<string, unknown>;
        const relTokenId = typeof baseData.id === "string" ? baseData.id : null;
        const token = relTokenId ? tokenById.get(relTokenId) : null;
        const tAttr = ((token?.attributes && typeof token.attributes === "object") ? token.attributes : {}) as Record<string, unknown>;
        const mint = String(tAttr.address ?? "").trim();
        const symbol = String(tAttr.symbol ?? "").trim();
        const name = String(tAttr.name ?? symbol).trim();
        const priceUsd = Number(attr.base_token_price_usd ?? 0);
        if (!mint || !symbol || !Number.isFinite(priceUsd) || priceUsd <= 0) continue;
        const txnsObj = (attr.transactions && typeof attr.transactions === "object" ? attr.transactions : {}) as Record<string, unknown>;
        const h24 = (txnsObj.h24 && typeof txnsObj.h24 === "object" ? txnsObj.h24 : {}) as Record<string, unknown>;
        const buys = Number(h24.buys ?? 0);
        const sells = Number(h24.sells ?? 0);
        const total = buys + sells;
        const changeObj = (attr.price_change_percentage && typeof attr.price_change_percentage === "object" ? attr.price_change_percentage : {}) as Record<string, unknown>;
        const change24h = Number(changeObj.h24 ?? 0);
        const createdAt = typeof attr.pool_created_at === "string" ? Math.floor(new Date(attr.pool_created_at).getTime() / 1000) : null;
        const ageSec = createdAt ? Math.max(1, Math.floor(Date.now() / 1000 - createdAt)) : 0;
        const ageLabel = !ageSec ? "live" : ageSec < 3600 ? `${Math.floor(ageSec / 60)}m` : ageSec < 86400 ? `${Math.floor(ageSec / 3600)}h` : `${Math.floor(ageSec / 86400)}d`;
        const volObj = (attr.volume_usd && typeof attr.volume_usd === "object" ? attr.volume_usd : {}) as Record<string, unknown>;
        mapped.push({
          id: `gtc-${mint.slice(0, 12)}`,
          symbol: symbol.slice(0, 16),
          name: (name || symbol).slice(0, 40),
          mint,
          chain: "solana",
          category: change24h >= 50 ? "gainers" : change24h <= -20 ? "losers" : "trending",
          verified: Number(attr.reserve_in_usd ?? 0) >= 50000 || Number(volObj.h24 ?? 0) >= 100000,
          priceUsd,
          change24h,
          marketCapUsd: Number(attr.market_cap_usd ?? attr.fdv_usd ?? 0),
          volume24hUsd: Number(volObj.h24 ?? 0),
          liquidityUsd: Number(attr.reserve_in_usd ?? 0),
          ageLabel,
          txCount: Math.round(total),
          buyRatio: total > 0 ? Math.min(0.9, Math.max(0.1, buys / total)) : 0.5,
          insidersPct: Number((Math.abs((mint.charCodeAt(0) ?? 7) % 18) + 0.4).toFixed(2)),
          snipersPct: Number((Math.abs((mint.charCodeAt(1) ?? 3) % 6) * 0.3).toFixed(2)),
          proPct: Number((Math.abs((mint.charCodeAt(2) ?? 5) % 45) + 5).toFixed(2)),
          accentColor: palette[i % palette.length],
          initials: symbol.replace(/[^a-zA-Z0-9]/g, "").slice(0, 2).toUpperCase() || "TK",
          logoUrl: typeof tAttr.image_url === "string" ? tAttr.image_url : undefined,
        });
      }
      if (mapped.length > 0) {
        setTokens(mapped);
        setIsLiveFeed(true);
      }
    } catch {
      // Keep fallback tokens
    }
  }, [apiBase]);

  const handleSearchQuery = useCallback(
    (q: string) => {
      searchQueryRef.current = q;
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
      searchTimerRef.current = setTimeout(() => {
        void loadTokens(q);
      }, 300);
    },
    [loadTokens],
  );

  const initTelegram = useCallback(async () => {
    const webApp = window.Telegram?.WebApp;
    webApp?.ready?.();
    webApp?.expand?.();
    webApp?.setHeaderColor?.("#000000");
    webApp?.setBackgroundColor?.("#000000");

    const raw = webApp?.initData ?? "";
    setInitData(raw);
    const unsafeUser = webApp?.initDataUnsafe?.user;
    if (unsafeUser) {
      setData((prev) => ({
        ...prev,
        user: {
          ...prev.user,
          telegramId: String(unsafeUser.id),
          username: unsafeUser.username ?? prev.user.username,
          firstName: unsafeUser.first_name ?? prev.user.firstName,
        },
        referral: {
          ...prev.referral,
          code: `ref_${unsafeUser.id}`,
          link: `https://t.me/${prev.config.botUsername.replace(/^@/, "")}?start=ref_${unsafeUser.id}`,
        },
      }));
    }
    const devBypass = process.env.NEXT_PUBLIC_MINI_DEV_BYPASS === "true";
    await Promise.all([loadTokens(), raw || devBypass ? refreshBootstrap(raw) : Promise.resolve()]);
  }, [loadTokens, refreshBootstrap]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void initTelegram();
    }, 0);
    return () => clearTimeout(timer);
  }, [initTelegram]);

  useEffect(() => {
    try {
      if (sessionStorage.getItem("qp_ai_promo_seen")) return;
      sessionStorage.setItem("qp_ai_promo_seen", "1");
    } catch {
      // ignore storage restrictions
    }
    const t = setTimeout(() => setShowAiPromo(true), 900);
    return () => clearTimeout(t);
  }, []);

  // Keep market feed and wallet/ledger state updating in real-time while the mini app is open.
  useEffect(() => {
    let cancelled = false;
    let inFlight = false;
    const tick = async () => {
      if (cancelled || inFlight || document.visibilityState !== "visible") return;
      inFlight = true;
      try {
        const devBypass = process.env.NEXT_PUBLIC_MINI_DEV_BYPASS === "true";
        const raw = initData;
        const tasks: Promise<unknown>[] = [loadTokens()];
        if (raw || devBypass) tasks.push(refreshBootstrap(raw, { silent: true }));
        await Promise.all(tasks);
      } finally {
        inFlight = false;
      }
    };
    const id = setInterval(() => {
      void tick();
    }, 5_000);
    const onVisible = () => {
      void tick();
    };
    void tick();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [loadTokens, refreshBootstrap, initData]);

  async function apiPost<T>(path: string, body: Record<string, unknown>): Promise<T | null> {
    const devBypass = process.env.NEXT_PUBLIC_MINI_DEV_BYPASS === "true";
    if (!initData && !devBypass) {
      notify("Open inside Telegram to perform account actions.");
      return null;
    }
    if (!apiBase) {
      notify("Backend API URL is not connected yet.");
      return null;
    }
    try {
      const res = await fetch(`${apiBase}${path}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ initData, ...body }),
      });
      const json = (await res.json().catch(() => ({}))) as T & { error?: string };
      if (!res.ok) {
        notify(json.error ?? "Request failed");
        return null;
      }
      return json;
    } catch {
      notify("Backend server is offline.");
      return null;
    }
  }

  async function handleEnsureWallet() {
    const devBypass = process.env.NEXT_PUBLIC_MINI_DEV_BYPASS === "true";
    if (!initData && !devBypass) {
      notify("Open inside Telegram to generate your deposit address.");
      return;
    }
    if (!apiBase) {
      notify("Backend API is not connected yet.");
      return;
    }
    setEnsuringWallet(true);
    try {
      const res = await apiPost<{ address: string; evmAddress: string | null }>(
        "/mini/wallet/ensure",
        {},
      );
      if (res) {
        await refreshBootstrap(initData);
        notify("Deposit addresses ready");
      }
    } finally {
      setEnsuringWallet(false);
    }
  }

  async function handleFollowSubmit(opts: {
    address: string;
    label?: string;
    buySol: number;
    slippageBps: number;
  }) {
    const res = await apiPost<{ follow: unknown }>("/mini/follow", opts);
    if (res) {
      await refreshBootstrap(initData);
      notify("Copytrade started!");
    }
  }

  async function handleUpdateFollow(id: string, patch: Record<string, unknown>) {
    const res = await apiPost<{ follow: unknown }>(`/mini/follow/${id}/update`, patch);
    if (res) {
      await refreshBootstrap(initData);
      notify("Copytrade updated");
    }
  }

  async function handleDeleteFollow(id: string) {
    const res = await apiPost<{ ok: boolean }>(`/mini/follow/${id}/delete`, {});
    if (res) {
      await refreshBootstrap(initData);
      notify("Unfollowed trader");
    }
  }

  async function handleSetPin(pin: string, currentPin?: string) {
    const res = await apiPost<{ ok: boolean }>("/mini/pin", { pin, currentPin });
    if (res) {
      await refreshBootstrap(initData);
      notify("Withdrawal PIN saved");
    }
  }

  async function handleSubmitWithdraw(p: {
    asset: "SOL" | "USDT" | "BNB";
    toAddress: string;
    amount: string;
    pin: string;
  }) {
    const res = await apiPost<{ withdrawal: unknown }>("/mini/withdraw", p);
    if (res) {
      setShowWithdraw(false);
      await refreshBootstrap(initData);
      notify("Withdrawal requested!");
    }
  }

  async function handleStartAiBot(plan: AiBotPlan) {
    const res = await apiPost<{ bot: ActiveAiBot }>("/mini/ai-bot/start", { planId: plan.id });
    if (res) {
      setSelectedBotPlan(null);
      await refreshBootstrap(initData);
      notify(`${plan.name} activated (+${plan.roiPct}% target ROI)`);
    }
  }

  async function copyText(text: string, label = "Copied") {
    try {
      await navigator.clipboard.writeText(text);
      notify(`${label} copied`);
    } catch {
      notify("Copy failed");
    }
  }

  function handleShareInvite(link: string) {
    void copyText(link, "Invite link");
    const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(
      "Trade with me on QuantProFX & earn 30% trading fee rewards!",
    )}`;
    if (window.Telegram?.WebApp?.openTelegramLink) {
      window.Telegram.WebApp.openTelegramLink(shareUrl);
    }
  }

  function switchTab(next: TabId) {
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("light");
    setTab(next);
  }

  return (
    <div className="mx-auto min-h-dvh max-w-md bg-[#000000] px-3.5 pb-28 pt-2 text-white">
      <Script src="https://telegram.org/js/telegram-web-app.js" onReady={() => void initTelegram()} />

      {/* Preview Mode banner when opened outside Telegram */}
      {!initData && !isLiveAuth && (
        <div className="mb-2.5 flex items-center justify-between gap-2 rounded-xl border border-blue-500/20 bg-blue-500/10 px-3 py-2 text-[11px] text-blue-200">
          <span>Preview mode — launch inside Telegram for live wallet &amp; trades</span>
          <a
            href={`https://t.me/${data.config.botUsername.replace(/^@/, "")}`}
            target="_blank"
            rel="noreferrer"
            className="shrink-0 rounded-lg bg-[#2948d8] px-2.5 py-1 font-semibold text-white"
          >
            Open Bot
          </a>
        </div>
      )}

      {/* Active Screen or Full-Screen Token Detail */}
      {selectedToken ? (
        <TokenDetailView
          token={selectedToken}
          orders={data.orders}
          onBack={() => setSelectedToken(null)}
          onCopyAddress={(mint) => void copyText(mint, "Token address")}
          onQuickTrade={(t) => {
            if (!isLiveAuth) {
              setDepositNet("solana");
              return;
            }
            setFollowModal({ address: t.mint, label: t.symbol });
          }}
          onOpenAutoTrade={() => {
            setSelectedToken(null);
            switchTab("feed");
          }}
          onNotify={notify}
        />
      ) : (
        <>
          {tab === "feed" && (
            <ActivityTab
              follows={data.follows}
              activity={data.activity}
              liveTokens={tokens}
              aiBots={data.aiBots ?? []}
              solUsd={data.wallet.balances.solUsd}
              solBalance={Number(data.wallet.balances.sol || "0")}
              isLiveAuth={isLiveAuth}
              liveTradingAllowed={data.config.liveTradingAllowed}
              onSelectAiBot={(plan) => setSelectedBotPlan(plan)}
              onOpenFollowModal={(address = "", label = "") => setFollowModal({ address, label })}
              onFollowSubmit={handleFollowSubmit}
              onUpdateFollow={handleUpdateFollow}
              onDeleteFollow={handleDeleteFollow}
              onNotify={notify}
            />
          )}

          {tab === "tokens" && (
            <TokensTab
              tokens={tokens}
              totalUsd={data.wallet.balances.totalUsd}
              selectedChain={selectedChain}
              isLiveFeed={isLiveFeed}
              onSearchQuery={handleSearchQuery}
              onOpenNetworks={() => setShowNetworks(true)}
              onOpenDeposit={() => setDepositNet("solana")}
              onOpenHistory={() => setShowHistory(true)}
              onOpenSettings={() => setShowSettings(true)}
              onSelectToken={(t) => setSelectedToken(t)}
              onNotify={notify}
            />
          )}

          {tab === "referrals" && (
            <ReferralsTab
              referral={data.referral}
              onOpenHistory={() => setShowHistory(true)}
              onOpenSettings={() => setShowSettings(true)}
              onShareInvite={handleShareInvite}
              onNotify={notify}
            />
          )}

          {tab === "positions" && (
            <PositionsTab
              positions={data.positions}
              orders={data.orders}
              onOpenHistory={() => setShowHistory(true)}
              onOpenSettings={() => setShowSettings(true)}
              onGoToFeed={() => switchTab("feed")}
            />
          )}

          {tab === "wallet" && (
            <WalletTab
              wallet={data.wallet}
              positions={data.positions}
              orders={data.orders}
              evmNetwork={data.config.evmNetwork}
              evmGasSymbol={data.config.evmGasSymbol}
              onOpenDeposit={(net) => setDepositNet(net)}
              onOpenWithdraw={() => setShowWithdraw(true)}
              onOpenHistory={() => setShowHistory(true)}
              onOpenSettings={() => setShowSettings(true)}
              onOpenHelp={() => setShowHelp(true)}
              onExploreAssets={() => switchTab("tokens")}
            />
          )}
        </>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed left-1/2 top-4 z-50 -translate-x-1/2 rounded-full border border-white/15 bg-[#1c1c22]/95 px-4 py-2 text-xs font-semibold text-white shadow-xl backdrop-blur-md">
          {toast}
        </div>
      )}

      {/* Bottom Floating Pill Navigation Bar (hidden on full-screen token detail) */}
      {!selectedToken && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          <nav
            aria-label="Primary navigation"
            className="pointer-events-auto grid w-full max-w-[400px] grid-cols-5 items-center rounded-full border border-white/10 bg-[#151518]/95 p-1.5 shadow-2xl backdrop-blur-xl"
          >
            {(
              [
                ["feed", "Activity", (active: boolean) => <NavRadarIcon active={active} />],
                ["tokens", "Markets", (active: boolean) => <NavTokensIcon active={active} />],
                ["referrals", "Referrals", (active: boolean) => <NavHeartIcon active={active} />],
                ["positions", "Portfolio", (active: boolean) => <NavSatelliteIcon active={active} />],
                ["wallet", "Wallet", (active: boolean) => <NavWalletIcon active={active} />],
              ] as const
            ).map(([id, label, renderIcon]) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-label={label}
                  onClick={() => switchTab(id)}
                  className="flex h-12 items-center justify-center rounded-full outline-none focus:outline-none transition"
                >
                  <span
                    className={`flex h-11 w-14 items-center justify-center rounded-full transition ${
                      active
                        ? "bg-[#222229] ring-1 ring-[#3b82f6]/80 shadow-inner"
                        : "hover:bg-white/5"
                    }`}
                  >
                    {renderIcon(active)}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      )}

      {/* Modals / Bottom Sheets */}
      {depositNet && (
        <DepositSheet
          network={depositNet}
          wallet={data.wallet}
          evmNetwork={data.config.evmNetwork}
          ensuring={ensuringWallet}
          onEnsureWallet={handleEnsureWallet}
          onCopy={copyText}
          onClose={() => setDepositNet(null)}
        />
      )}

      {showWithdraw && (
        <WithdrawSheet
          hasPin={data.user.hasPin}
          balances={data.wallet.balances}
          onSetPin={(pin) => handleSetPin(pin)}
          onSubmitWithdraw={handleSubmitWithdraw}
          onClose={() => setShowWithdraw(false)}
        />
      )}

      {followModal && (
        <FollowQuickSheet
          initialAddress={followModal.address}
          initialLabel={followModal.label}
          onSubmit={handleFollowSubmit}
          onClose={() => setFollowModal(null)}
        />
      )}

      {showHistory && (
        <HistorySheet
          ledger={data.ledger}
          withdrawals={data.withdrawals}
          onClose={() => setShowHistory(false)}
        />
      )}

      {showSettings && (
        <SettingsSheet
          user={data.user}
          onSetPin={handleSetPin}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showNetworks && (
        <NetworksSheet
          selected={selectedChain}
          onSelect={setSelectedChain}
          onClose={() => setShowNetworks(false)}
        />
      )}

      {selectedBotPlan && (
        <AiBotActivateSheet
          plan={selectedBotPlan}
          solBalance={Number(data.wallet.balances.sol || "0")}
          solUsd={data.wallet.balances.solUsd}
          onConfirm={handleStartAiBot}
          onGoDeposit={() => setDepositNet("solana")}
          onClose={() => setSelectedBotPlan(null)}
        />
      )}

      {showAiPromo && (
        <AiBotPromoSheet
          onExplore={() => {
            setShowAiPromo(false);
            setTab("feed");
          }}
          onClose={() => setShowAiPromo(false)}
        />
      )}

      {showHelp && <HelpSheet onClose={() => setShowHelp(false)} />}
    </div>
  );
}
