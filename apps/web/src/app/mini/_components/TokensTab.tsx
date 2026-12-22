"use client";

import { useMemo, useState } from "react";
import type { MarketToken } from "../types";
import { fmtBalanceUsd, fmtCompactUsd, fmtTokenPrice } from "../types";
import { CategoryIcon, ChainBadge, NetworkBadgesRow, TokenLogoArtwork } from "./Icons";
import { RollingNumber } from "./RollingNumber";
import { TopBar } from "./TopBar";

type Category = "verified" | "trending" | "stocks" | "bonding" | "gainers" | "losers";

export function TokensTab({
  tokens,
  totalUsd,
  selectedChain,
  isLiveFeed,
  onSearchQuery,
  onOpenNetworks,
  onOpenDeposit,
  onOpenHistory,
  onOpenSettings,
  onSelectToken,
  onNotify,
}: {
  tokens: MarketToken[];
  totalUsd: number;
  selectedChain: string;
  isLiveFeed: boolean;
  onSearchQuery: (q: string) => void;
  onOpenNetworks: () => void;
  onOpenDeposit: () => void;
  onOpenHistory: () => void;
  onOpenSettings: () => void;
  onSelectToken: (token: MarketToken) => void;
  onNotify: (msg: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<Category>("trending");

  function handleSearchChange(val: string) {
    setSearch(val);
    onSearchQuery(val);
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = tokens.filter((t) => {
      if (selectedChain !== "all" && t.chain !== selectedChain) return false;
      if (q) {
        return (
          t.name.toLowerCase().includes(q) ||
          t.symbol.toLowerCase().includes(q) ||
          t.mint.toLowerCase().includes(q)
        );
      }
      const cats = t.categories ?? [t.category];
      if (category === "gainers") return cats.includes("gainers") || t.change24h > 0;
      if (category === "losers") return cats.includes("losers") || t.change24h < 0;
      return cats.includes(category);
    });

    if (category === "gainers") {
      return [...list].sort((a, b) => b.change24h - a.change24h);
    }
    if (category === "losers") {
      return [...list].sort((a, b) => a.change24h - b.change24h);
    }
    if (category === "trending") {
      return [...list].sort((a, b) => b.volume24hUsd - a.volume24hUsd);
    }
    return [...list].sort((a, b) => b.marketCapUsd - a.marketCapUsd);
  }, [tokens, search, category, selectedChain]);

  return (
    <div className="space-y-3.5">
      <TopBar
        search={search}
        onSearchChange={handleSearchChange}
        onOpenHistory={onOpenHistory}
        onOpenSettings={onOpenSettings}
      />

      {/* Balance + Networks row */}
      <div className="flex items-end justify-between gap-2 pt-1">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-zinc-400">
            <span>Total balance</span>
            {isLiveFeed && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-400">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                LIVE
              </span>
            )}
          </div>
          <div className="mt-0.5 flex items-center gap-2">
            <span className="text-[32px] font-bold leading-none tracking-tight text-white">
              <RollingNumber value={fmtBalanceUsd(totalUsd)} numericValue={totalUsd} />
            </span>
            <button
              type="button"
              onClick={onOpenDeposit}
              aria-label="Deposit funds"
              className="flex h-7 w-7 items-center justify-center rounded-full text-2xl font-medium text-[#3b82f6] transition active:scale-90 hover:bg-blue-500/10"
            >
              +
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenNetworks}
          className="flex items-center gap-2 rounded-full border border-white/10 bg-[#141418] px-3 py-2 text-xs font-semibold text-white transition active:scale-95"
        >
          <NetworkBadgesRow />
          <span>{selectedChain === "all" ? "Networks" : selectedChain.toUpperCase()}</span>
          <span className="text-zinc-400">⌄</span>
        </button>
      </div>

      {/* Category Filter Pills (matches Screenshots 00.21.08 & 00.21.23) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        {(
          [
            ["verified", "Verified"],
            ["trending", "Trending"],
            ["stocks", "Stocks"],
            ["bonding", "Bonding"],
            ["gainers", "Top Gainers"],
            ["losers", "Top Losers"],
          ] as const
        ).map(([id, label]) => {
          const active = category === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setCategory(id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-[13px] font-semibold transition active:scale-95 ${
                active
                  ? "border-[#3b82f6] bg-[#1a1a22] text-white shadow-[0_0_0_1px_rgba(59,130,246,0.2)]"
                  : "border-white/8 bg-[#121216] text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <CategoryIcon id={id} />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Token Cards */}
      <div className="space-y-2.5">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-white/8 bg-[#131316] p-6 text-center text-xs text-zinc-400">
            No tokens match your filter.
          </div>
        ) : (
          filtered.map((t) => {
            const up = t.change24h >= 0;
            return (
              <div
                key={t.id}
                onClick={() => onSelectToken(t)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") onSelectToken(t);
                }}
                className="cursor-pointer rounded-2xl border border-white/[0.06] bg-[#131316] p-3.5 transition active:scale-[0.985] hover:border-white/15"
              >
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative h-11 w-11 shrink-0">
                      <TokenLogoArtwork
                        id={t.id}
                        initials={t.initials}
                        accentColor={t.accentColor}
                        logoUrl={t.logoUrl}
                      />
                      {t.verified && (
                        <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-[#131316] bg-[#22c55e] text-[9px] font-black text-white shadow">
                          ✓
                        </span>
                      )}
                      <span className="absolute -bottom-0.5 -right-0.5">
                        <ChainBadge chain={t.chain} size={17} />
                      </span>
                    </div>

                    <div className="min-w-0">
                      <div className="truncate text-[16px] font-bold text-white">{t.name}</div>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] text-zinc-400">
                        <span>
                          MC <strong className="font-semibold text-zinc-200">{fmtCompactUsd(t.marketCapUsd)}</strong>
                        </span>
                        <span>
                          VOL <strong className="font-semibold text-zinc-200">{fmtCompactUsd(t.volume24hUsd)}</strong>
                        </span>
                        <span className="text-zinc-400">{t.ageLabel}</span>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <div
                      className={`text-[16px] font-bold ${
                        up && t.change24h > 1500 ? "text-emerald-400" : "text-white"
                      }`}
                    >
                      <RollingNumber value={fmtTokenPrice(t.priceUsd)} numericValue={t.priceUsd} />
                    </div>
                    <div
                      className={`mt-0.5 text-xs font-semibold ${
                        up ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {up ? "▲" : "▼"}{" "}
                      <RollingNumber
                        value={`${Math.abs(t.change24h).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`}
                        numericValue={t.change24h}
                        flashOnTick={false}
                      />
                    </div>
                  </div>
                </div>

                {/* Bottom Metrics Row */}
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/5 pt-2.5 text-[11px] text-zinc-400">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span>
                      TX <strong className="text-zinc-200">{t.txCount}</strong>
                    </span>
                    <span className="inline-flex h-1.5 w-11 overflow-hidden rounded-full bg-rose-500">
                      <span
                        style={{ width: `${Math.round(t.buyRatio * 100)}%` }}
                        className="h-full bg-emerald-500"
                      />
                    </span>
                    <span>
                      <strong className="text-zinc-200">{t.insidersPct.toFixed(2)}%</strong> insiders
                    </span>
                    {t.snipersPct !== undefined && (
                      <span>
                        <strong className="text-zinc-200">{t.snipersPct.toFixed(2)}%</strong> snipers
                      </span>
                    )}
                    <span>
                      <strong className="text-zinc-200">{t.proPct.toFixed(2)}%</strong> pro
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onNotify(
                        `${t.name}: ${t.insidersPct.toFixed(1)}% insiders, ${(t.snipersPct ?? 0).toFixed(2)}% snipers, ${t.proPct.toFixed(1)}% pro.`,
                      );
                    }}
                    aria-label="Holder metrics info"
                    className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-zinc-700 text-[10px] font-bold text-zinc-200"
                  >
                    ?
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
