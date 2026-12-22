"use client";

import { useMemo, useState } from "react";
import type {
  ActiveAiBot,
  ActivityCallCard,
  ActivitySwap,
  AiBotPlan,
  FollowItem,
  MarketToken,
} from "../types";
import { fmtBalanceUsd, fmtCompactUsd, shortAddr, timeAgo } from "../types";
import { ChainBadge, SearchIcon, TokenLogoArtwork } from "./Icons";
import { RollingNumber } from "./RollingNumber";

type SubTab = "bots" | "activity" | "copytrade";

export const AI_BOT_PLANS: AiBotPlan[] = [
  {
    id: "pulse-scalper",
    name: "Pulse Scalper AI",
    tagline: "High-frequency Solana micro-momentum entries with tight stop protection.",
    risk: "Low",
    costSol: 0.5,
    tradeSol: 2,
    roiPct: 12,
    cycleHours: 72,
    winRatePct: 88,
    accent: "#22c55e",
  },
  {
    id: "alpha-momentum",
    name: "Alpha Momentum AI",
    tagline: "Follows breakout volume & smart-wallet inflows across trending DEX pairs.",
    risk: "Balanced",
    costSol: 0.5,
    tradeSol: 3,
    roiPct: 28,
    cycleHours: 96,
    winRatePct: 84,
    accent: "#3b82f6",
  },
  {
    id: "quantum-arb",
    name: "Quantum Arbitrage AI",
    tagline: "Captures cross-DEX price spreads on Jupiter, Raydium, and Orca routes.",
    risk: "Medium",
    costSol: 0.5,
    tradeSol: 4,
    roiPct: 45,
    cycleHours: 120,
    winRatePct: 81,
    accent: "#a855f7",
  },
  {
    id: "apex-whale",
    name: "Apex Whale AI",
    tagline: "Concentrated whale-cluster execution targeting top-performing momentum runners.",
    risk: "High Yield",
    costSol: 0.5,
    tradeSol: 5,
    roiPct: 75,
    cycleHours: 168,
    winRatePct: 79,
    accent: "#f59e0b",
  },
];

function BotBadgeIcon({ color }: { color: string }) {
  return (
    <div
      style={{ backgroundColor: `${color}20`, borderColor: `${color}45`, color }}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border"
    >
      <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <rect x="4" y="7" width="16" height="12" rx="3" />
        <path d="M12 3v4" />
        <circle cx="9.5" cy="13" r="1" fill="currentColor" />
        <circle cx="14.5" cy="13" r="1" fill="currentColor" />
        <path d="M9.5 16.5h5" />
      </svg>
    </div>
  );
}

export function ActivityTab({
  follows,
  activity,
  liveTokens,
  aiBots,
  solUsd,
  solBalance,
  isLiveAuth,
  liveTradingAllowed,
  onSelectAiBot,
  onOpenFollowModal,
  onFollowSubmit,
  onUpdateFollow,
  onDeleteFollow,
  onNotify,
}: {
  follows: FollowItem[];
  activity: ActivitySwap[];
  liveTokens: MarketToken[];
  aiBots: ActiveAiBot[];
  solUsd: number;
  solBalance: number;
  isLiveAuth: boolean;
  liveTradingAllowed: boolean;
  onSelectAiBot: (plan: AiBotPlan) => void;
  onOpenFollowModal: (prefillAddress?: string, prefillLabel?: string) => void;
  onFollowSubmit: (opts: { address: string; label?: string; buySol: number; slippageBps: number }) => Promise<void>;
  onUpdateFollow: (id: string, patch: Record<string, unknown>) => Promise<void>;
  onDeleteFollow: (id: string) => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [subTab, setSubTab] = useState<SubTab>("bots");
  const [search, setSearch] = useState("");
  const [showAddCopy, setShowAddCopy] = useState(false);

  // Copytrade quick form state
  const [atAddress, setAtAddress] = useState("");
  const [atLabel, setAtLabel] = useState("");
  const [atBuySol, setAtBuySol] = useState(0.05);
  const [atSlippageBps, setAtSlippageBps] = useState(1000);
  const [atBusy, setAtBusy] = useState(false);

  const tokenLogoByMint = useMemo(() => {
    const m = new Map<string, string>();
    for (const t of liveTokens) {
      if (t.logoUrl) m.set(t.mint, t.logoUrl);
    }
    return m;
  }, [liveTokens]);

  const cards = useMemo(() => {
    const q = search.trim().toLowerCase();
    const liveGroups = new Map<string, ActivityCallCard>();
    for (const s of activity) {
      const existing = liveGroups.get(s.tokenMint);
      const caller: ActivityCallCard["callers"][number] = {
        handle: s.traderLabel || shortAddr(s.traderAddress),
        address: s.traderAddress,
        initialMc: s.side === "BUY" ? "BUY" : "SELL",
        maxPnl: `${(Number(s.inAmount || "0") / 1e9).toFixed(2)} SOL`,
        age: timeAgo(s.blockTime),
        color: s.side === "BUY" ? "#22c55e" : "#ef4444",
      };
      if (existing) {
        existing.callers.push(caller);
      } else {
        liveGroups.set(s.tokenMint, {
          id: `live-${s.tokenMint}`,
          name: shortAddr(s.tokenMint, 5, 4),
          mint: s.tokenMint,
          mc: "LIVE",
          ath: "On-chain",
          vol: "Solana",
          txCount: 1,
          buyRatio: s.side === "BUY" ? 0.75 : 0.25,
          firstCallAge: timeAgo(s.blockTime),
          accentColor: "#2563eb",
          initials: s.tokenMint.slice(0, 2).toUpperCase(),
          callers: [caller],
        });
      }
    }

    const marketCallCards: ActivityCallCard[] = liveTokens
      .filter((t) => t.chain === "solana" && t.marketCapUsd > 0)
      .slice(0, 8)
      .map((t, idx) => ({
        id: t.id,
        name: t.name,
        mint: t.mint,
        mc: fmtCompactUsd(t.marketCapUsd),
        ath: fmtCompactUsd(t.marketCapUsd * 1.35),
        vol: fmtCompactUsd(t.volume24hUsd),
        txCount: t.txCount,
        buyRatio: t.buyRatio,
        firstCallAge: t.ageLabel,
        accentColor: t.accentColor,
        initials: t.initials,
        callers: [
          {
            handle: t.dexId ? `${t.dexId.toUpperCase()} Flow` : "SmartFlow",
            address: t.mint,
            initialMc: fmtCompactUsd(t.marketCapUsd * 0.7),
            maxPnl: `${t.change24h >= 0 ? "+" : ""}${t.change24h.toFixed(1)}%`,
            age: t.ageLabel,
            color: idx % 2 === 0 ? "#22c55e" : "#3b82f6",
          },
        ],
      }));

    let merged = [...Array.from(liveGroups.values()), ...marketCallCards];
    if (q) {
      merged = merged.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.mint.toLowerCase().includes(q) ||
          c.callers.some((cl) => cl.handle.toLowerCase().includes(q)),
      );
    }
    return merged;
  }, [activity, liveTokens, search]);

  const filteredFollows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return follows;
    return follows.filter(
      (f) => f.trader.toLowerCase().includes(q) || f.address.toLowerCase().includes(q),
    );
  }, [follows, search]);

  const filteredBots = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return AI_BOT_PLANS;
    return AI_BOT_PLANS.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.tagline.toLowerCase().includes(q) ||
        b.risk.toLowerCase().includes(q),
    );
  }, [search]);

  async function submitCopytrade(e: React.FormEvent) {
    e.preventDefault();
    if (!isLiveAuth) {
      onNotify("Open inside Telegram to start copy-trading.");
      return;
    }
    if (!atAddress.trim()) {
      onNotify("Enter a Solana trader address.");
      return;
    }
    setAtBusy(true);
    try {
      await onFollowSubmit({
        address: atAddress.trim(),
        label: atLabel.trim() || undefined,
        buySol: atBuySol,
        slippageBps: atSlippageBps,
      });
      setAtAddress("");
      setAtLabel("");
      setShowAddCopy(false);
    } finally {
      setAtBusy(false);
    }
  }

  return (
    <div className="space-y-3.5">
      {/* Clean 3-tab Header (no unused tabs, no focus box) */}
      <nav className="grid grid-cols-3 border-b border-white/10 text-center text-[13px] font-medium">
        {(
          [
            ["bots", "AI Bots"],
            ["activity", "Activity"],
            ["copytrade", "Copytrade"],
          ] as const
        ).map(([id, label]) => {
          const active = subTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`pb-2.5 outline-none focus:outline-none focus-visible:outline-none transition ${
                active
                  ? "border-b-2 border-white font-semibold text-white"
                  : "text-zinc-500 hover:text-zinc-300"
              }`}
            >
              {label}
            </button>
          );
        })}
      </nav>

      {/* Search bar */}
      <label className="flex h-10 items-center gap-2 rounded-xl border border-white/10 bg-[#121216] px-3 focus-within:border-blue-500/60">
        <SearchIcon className="h-4 w-4 shrink-0 text-zinc-500" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={
            subTab === "bots"
              ? "Search AI trading bots"
              : subTab === "copytrade"
                ? "Search followed wallets"
                : "Search activity"
          }
          className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch("")}
            className="text-xs text-zinc-500 hover:text-zinc-300"
          >
            ✕
          </button>
        )}
      </label>

      {/* ----------------------- TAB: AI BOTS ----------------------- */}
      {subTab === "bots" && (
        <div className="space-y-3">
          {/* Balance strip */}
          <div className="flex items-center justify-between rounded-2xl border border-white/[0.06] bg-[#131316] px-3.5 py-2.5 text-xs">
            <span className="text-zinc-400">
              Available:{" "}
              <strong className="font-mono text-white">{solBalance.toFixed(4)} SOL</strong>
              <span className="ml-1.5 text-zinc-500">
                (<RollingNumber value={fmtBalanceUsd(solBalance * solUsd)} numericValue={solBalance * solUsd} flashOnTick={false} />)
              </span>
            </span>
            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
              AI Auto-ROI
            </span>
          </div>

          {/* Active Running AI Bots */}
          {aiBots.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Your Active AI Bots
              </div>
              {aiBots.map((b) => {
                const payout = b.tradeSol * (1 + b.roiPct / 100);
                return (
                  <div
                    key={b.id}
                    className="rounded-2xl border border-emerald-500/25 bg-[#131815] p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-bold text-sm text-white">{b.name}</div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                        {b.status}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-zinc-400">
                      <span>
                        Min trade: <strong className="text-white">{b.tradeSol} SOL</strong>
                        <span className="text-zinc-500"> · Cost {b.costSol} SOL</span>
                      </span>
                      <span>
                        Est. Payout:{" "}
                        <strong className="text-emerald-400">
                          {payout.toFixed(2)} SOL (+{b.roiPct}%)
                        </strong>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Select an AI Trading Bot */}
          <div className="space-y-2.5">
            {filteredBots.map((bot) => {
              const costUsd = bot.costSol * solUsd;
              const estProfitSol = bot.tradeSol * (bot.roiPct / 100);
              const estReturnSol = bot.tradeSol + estProfitSol;
              const cycleLabel =
                bot.cycleHours >= 24 ? `${Math.round(bot.cycleHours / 24)}d` : `${bot.cycleHours}h`;

              return (
                <div
                  key={bot.id}
                  className="rounded-2xl border border-white/[0.06] bg-[#131316] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <BotBadgeIcon color={bot.accent} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate text-[15px] font-bold text-white">{bot.name}</h3>
                          <span className="shrink-0 rounded-md bg-white/8 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-300">
                            {bot.risk}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs leading-snug text-zinc-400">{bot.tagline}</p>
                      </div>
                    </div>
                  </div>

                  {/* Cost / ROI / Cycle / Win Rate grid */}
                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#0b0b0e] p-2.5 text-center">
                    <div>
                      <div className="text-[10px] text-zinc-500">Activation Cost</div>
                      <div className="mt-0.5 text-sm font-bold text-white">
                        {bot.costSol} SOL
                      </div>
                      <div className="text-[10px] text-zinc-500">
                        <RollingNumber
                          value={fmtBalanceUsd(costUsd)}
                          numericValue={costUsd}
                          flashOnTick={false}
                        />
                      </div>
                    </div>
                    <div className="border-x border-white/[0.06]">
                      <div className="text-[10px] text-zinc-500">Min Trade</div>
                      <div className="mt-0.5 text-sm font-bold text-white">
                        {bot.tradeSol} SOL
                      </div>
                      <div className="text-[10px] text-emerald-400/80">
                        ROI +{bot.roiPct}%
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-zinc-500">Cycle · Win</div>
                      <div className="mt-0.5 text-sm font-bold text-white">{cycleLabel}</div>
                      <div className="text-[10px] text-zinc-400">{bot.winRatePct}% win</div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-0.5">
                    <div className="text-xs text-zinc-400">
                      Est. return:{" "}
                      <strong className="font-semibold text-white">
                        {estReturnSol.toFixed(2)} SOL
                      </strong>
                      <span className="text-zinc-500"> (+{estProfitSol.toFixed(2)})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectAiBot(bot)}
                      className="rounded-xl bg-[#246bfd] px-4 py-2 text-xs font-semibold text-white transition active:scale-95 hover:bg-[#3175ff]"
                    >
                      Activate · {bot.costSol} SOL
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ---------------------- TAB: ACTIVITY ---------------------- */}
      {subTab === "activity" && (
        <div className="space-y-2.5">
          {cards.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.06] bg-[#131316] p-6 text-center text-xs text-zinc-400">
              No live activity matches your search.
            </div>
          ) : (
            cards.map((card) => (
              <div
                key={card.id}
                className="rounded-2xl border border-white/[0.06] bg-[#131316] p-3.5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="relative h-11 w-11 shrink-0">
                      <TokenLogoArtwork
                        id={card.id}
                        initials={card.initials}
                        accentColor={card.accentColor}
                        logoUrl={tokenLogoByMint.get(card.mint)}
                      />
                      <span className="absolute -bottom-0.5 -right-0.5">
                        <ChainBadge chain="solana" size={16} />
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-[16px] font-bold tracking-tight text-white">
                        {card.name}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
                        <span>
                          TX <strong className="text-zinc-200 font-semibold">{card.txCount}</strong>
                        </span>
                        <span className="inline-flex h-1.5 w-11 overflow-hidden rounded-full bg-rose-500">
                          <span
                            style={{ width: `${Math.round(card.buyRatio * 100)}%` }}
                            className="h-full bg-emerald-500"
                          />
                        </span>
                        <span>{card.firstCallAge}</span>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <div className="text-[14px] font-bold text-[#4f8ff7]">
                      <span className="mr-1 text-[11px] font-medium text-zinc-400">MC</span>
                      {card.mc}
                    </div>
                    <div className="mt-0.5 text-[11px] text-zinc-400">
                      VOL <span className="font-semibold text-zinc-200">{card.vol}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between border-t border-white/5 pt-2.5 text-xs">
                  <span className="text-zinc-400">
                    {card.callers[0]?.handle}{" "}
                    <strong className="ml-1 text-emerald-400">{card.callers[0]?.maxPnl}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenFollowModal(
                        card.callers[0]?.address ?? card.mint,
                        card.callers[0]?.handle ?? card.name,
                      )
                    }
                    className="rounded-lg bg-[#1c2b4f] px-3 py-1.5 text-xs font-semibold text-[#60a5fa] transition active:scale-95 hover:bg-[#243866]"
                  >
                    Copy
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ---------------------- TAB: COPYTRADE ---------------------- */}
      {subTab === "copytrade" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs text-zinc-400">
              {follows.length} {follows.length === 1 ? "wallet" : "wallets"} tracked
            </p>
            <button
              type="button"
              onClick={() => setShowAddCopy((v) => !v)}
              className="rounded-xl bg-[#246bfd] px-3 py-1.5 text-xs font-semibold text-white transition active:scale-95"
            >
              {showAddCopy ? "Close" : "+ Add Wallet"}
            </button>
          </div>

          {(showAddCopy || follows.length === 0) && (
            <form
              onSubmit={submitCopytrade}
              className="rounded-2xl border border-white/10 bg-[#131316] p-4 space-y-3"
            >
              <div>
                <h3 className="text-sm font-bold text-white">Follow Solana Trader</h3>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Paste a wallet address to automatically mirror its Solana swaps.
                </p>
              </div>

              <input
                type="text"
                value={atAddress}
                onChange={(e) => setAtAddress(e.target.value)}
                placeholder="Solana wallet address…"
                className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3 py-2.5 font-mono text-xs text-white placeholder:text-zinc-600 focus:border-blue-500 focus:outline-none"
              />

              <input
                type="text"
                value={atLabel}
                onChange={(e) => setAtLabel(e.target.value)}
                placeholder="Label (optional)"
                className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-blue-500 focus:outline-none"
              />

              <div className="grid grid-cols-4 gap-2">
                {[0.02, 0.05, 0.1, 0.25].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setAtBuySol(amt)}
                    className={`rounded-xl py-2 text-xs font-semibold transition ${
                      atBuySol === amt
                        ? "bg-[#246bfd] text-white"
                        : "border border-white/10 bg-[#1b1b20] text-zinc-300"
                    }`}
                  >
                    {amt} SOL
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[
                  [500, "5% Slip"],
                  [1000, "10% Slip"],
                  [2000, "20% Slip"],
                ].map(([bps, label]) => (
                  <button
                    key={bps}
                    type="button"
                    onClick={() => setAtSlippageBps(Number(bps))}
                    className={`rounded-xl py-2 text-xs font-semibold transition ${
                      atSlippageBps === bps
                        ? "bg-[#246bfd] text-white"
                        : "border border-white/10 bg-[#1b1b20] text-zinc-300"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={atBusy}
                className="w-full rounded-xl bg-[#246bfd] py-3 text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-60"
              >
                {atBusy ? "Starting Copytrade…" : "Start Copytrading"}
              </button>
            </form>
          )}

          {filteredFollows.map((f) => {
            const buySol = (Number(f.buyLamports) / 1e9).toFixed(2);
            return (
              <div
                key={f.id}
                className="rounded-2xl border border-white/10 bg-[#131316] p-3.5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`h-2 w-2 rounded-full ${f.active ? "bg-emerald-400" : "bg-zinc-500"}`}
                      />
                      <span className="truncate text-sm font-bold text-white">
                        {f.trader !== f.address ? f.trader : shortAddr(f.address, 6, 5)}
                      </span>
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                          f.paper
                            ? "bg-amber-500/15 text-amber-300"
                            : "bg-emerald-500/15 text-emerald-300"
                        }`}
                      >
                        {f.paper ? "PAPER" : "LIVE"}
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-zinc-500 truncate">
                      {f.address}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onUpdateFollow(f.id, { active: !f.active })}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      f.active
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-zinc-800 text-zinc-300"
                    }`}
                  >
                    {f.active ? "Active" : "Paused"}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                  <span>
                    Buy: <strong className="text-white">{buySol} SOL</strong> · Slippage:{" "}
                    <strong className="text-white">{f.slippageBps / 100}%</strong>
                  </span>
                  <div className="flex items-center gap-1">
                    {[0.02, 0.05, 0.1].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => onUpdateFollow(f.id, { buySol: amt })}
                        className={`rounded-md px-2 py-1 text-[11px] font-semibold ${
                          Math.abs(Number(buySol) - amt) < 0.005
                            ? "bg-[#246bfd] text-white"
                            : "bg-[#1e1e24] text-zinc-300"
                        }`}
                      >
                        {amt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-white/5 pt-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (f.paper && !liveTradingAllowed) {
                        onNotify("Live trading is disabled on this deployment.");
                        return;
                      }
                      onUpdateFollow(f.id, { paper: !f.paper });
                    }}
                    className="text-xs font-medium text-[#60a5fa] hover:underline"
                  >
                    {f.paper ? "Switch to Live" : "Switch to Paper"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteFollow(f.id)}
                    className="text-xs font-medium text-rose-400 hover:underline"
                  >
                    Unfollow
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
