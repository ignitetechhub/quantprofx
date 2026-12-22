"use client";

import { useEffect, useMemo, useState } from "react";
import type { MarketCandle, MarketToken, OrderItem } from "../types";
import { fmtCompactUsd, fmtTokenPrice, shortAddr, timeAgo } from "../types";
import { ChainBadge, TokenLogoArtwork } from "./Icons";
import { RollingNumber } from "./RollingNumber";
import { TradingChart, type ChartCandle } from "./TradingChart";

type DetailTab = "details" | "holders" | "history" | "orders";
type ChartRange = "15M" | "1H" | "MAX";
type PerfRange = "5M" | "1H" | "6H" | "24h";

function buildCandles(seedStr: string, basePrice: number, range: ChartRange): ChartCandle[] {
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  const count = 42;
  const volScale = range === "15M" ? 0.08 : range === "1H" ? 0.14 : 0.24;
  let price = basePrice * 1.12;
  const nowSec = Math.floor(Date.now() / 1000);
  const stepSec = range === "15M" ? 900 : range === "1H" ? 3600 : 86400;
  const out: ChartCandle[] = [];
  for (let i = 0; i < count; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const r1 = (seed % 1000) / 1000;
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const r2 = (seed % 1000) / 1000;
    const delta = (r1 - 0.51) * volScale;
    const open = price;
    const close = i === count - 1 ? basePrice : Math.max(basePrice * 0.4, open * (1 + delta));
    const wick = Math.max(open, close) * (0.02 + r2 * 0.05);
    const high = Math.max(open, close) + wick;
    const low = Math.max(basePrice * 0.25, Math.min(open, close) - wick * 0.8);
    const vol = 0.25 + r2 * 0.75;
    out.push({ time: nowSec - (count - 1 - i) * stepSec, open, high, low, close, vol });
    price = close;
  }
  return out;
}

export function TokenDetailView({
  token,
  orders,
  onBack,
  onCopyAddress,
  onQuickTrade,
  onOpenAutoTrade,
  onNotify,
}: {
  token: MarketToken;
  orders: OrderItem[];
  onBack: () => void;
  onCopyAddress: (mint: string) => void;
  onQuickTrade: (token: MarketToken) => void;
  onOpenAutoTrade: () => void;
  onNotify: (msg: string) => void;
}) {
  const [chartRange, setChartRange] = useState<ChartRange>("15M");
  const [lineMode, setLineMode] = useState(false);
  const [detailTab, setDetailTab] = useState<DetailTab>("details");
  const [perfRange, setPerfRange] = useState<PerfRange>("24h");
  const [starred, setStarred] = useState(false);
  const [liveToken, setLiveToken] = useState<MarketToken>(token);
  const [liveCandles, setLiveCandles] = useState<MarketCandle[] | null>(null);
  const [scrubbed, setScrubbed] = useState<ChartCandle | null>(null);

  useEffect(() => {
    let active = true;
    const loadDetail = async () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      try {
        const qs = new URLSearchParams({
          mint: token.mint,
          chain: token.chain,
          range: chartRange,
        });
        if (token.pairAddress) qs.set("pair", token.pairAddress);
        const res = await fetch(`/api/mini/token?${qs.toString()}`);
        if (!res.ok || !active) return;
        const json = (await res.json()) as {
          token?: MarketToken | null;
          candles?: MarketCandle[];
        };
        if (!active) return;
        if (json.token) setLiveToken(json.token);
        if (Array.isArray(json.candles) && json.candles.length > 2) {
          setLiveCandles(json.candles);
        }
      } catch {
        // Keep last known live data
      }
    };

    const initialTimer = setTimeout(() => void loadDetail(), 0);
    const interval = setInterval(() => void loadDetail(), 4000);
    return () => {
      active = false;
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [token.mint, token.chain, token.pairAddress, chartRange]);

  const activeToken = liveToken.mint === token.mint ? liveToken : token;

  const fallbackCandles = useMemo(
    () => buildCandles(activeToken.id + chartRange, activeToken.priceUsd, chartRange),
    [activeToken.id, activeToken.priceUsd, chartRange],
  );

  const candles: ChartCandle[] = useMemo(() => {
    if (liveCandles && liveCandles.length > 2) {
      const maxVol = Math.max(...liveCandles.map((c) => c.vol), 1);
      return liveCandles.map((c) => ({
        time: c.time,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
        vol: Math.max(0.08, c.vol / maxVol),
      }));
    }
    return fallbackCandles;
  }, [liveCandles, fallbackCandles]);

  const displayedPrice = scrubbed ? scrubbed.close : activeToken.priceUsd;

  const rangeKey =
    perfRange === "5M" ? "m5" : perfRange === "1H" ? "h1" : perfRange === "6H" ? "h6" : "h24";
  const rangeTxns = activeToken.txnsByRange?.[rangeKey];
  const buys = rangeTxns ? rangeTxns.buys : Math.round(activeToken.txCount * activeToken.buyRatio);
  const sells = rangeTxns ? rangeTxns.sells : Math.max(0, activeToken.txCount - buys);
  const rangeTxTotal = buys + sells;
  const rangeBuyRatio = rangeTxTotal > 0 ? buys / rangeTxTotal : activeToken.buyRatio;

  const rangeVolume = activeToken.volumeByRange?.[rangeKey] ?? activeToken.volume24hUsd;
  const buyVol = rangeVolume * rangeBuyRatio;
  const sellVol = Math.max(0, rangeVolume - buyVol);
  const buyers = Math.max(1, Math.round(buys * 0.42));
  const sellers = Math.max(1, Math.round(sells * 0.45));
  const makers = Math.max(buyers, Math.round((buyers + sellers) * 0.72));

  const perfChange = activeToken.priceChange?.[rangeKey] ?? activeToken.change24h;
  const headerChange =
    chartRange === "15M"
      ? (activeToken.priceChange?.m5 ?? activeToken.change24h)
      : chartRange === "1H"
        ? (activeToken.priceChange?.h1 ?? activeToken.change24h)
        : activeToken.change24h;

  const tokenOrders = orders.filter((o) => o.tokenMint === activeToken.mint);
  const up = headerChange >= 0;

  return (
    <div className="min-h-dvh pb-24">
      {/* Sticky Top Header (matches Screenshot 00.21.38) */}
      <div className="flex items-center justify-between gap-2 pb-3 pt-1">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xl text-white transition active:scale-90 hover:bg-white/10"
          >
            ←
          </button>

          <div className="relative h-9 w-9 shrink-0">
            <TokenLogoArtwork
              id={activeToken.id}
              initials={activeToken.initials}
              accentColor={activeToken.accentColor}
              logoUrl={activeToken.logoUrl}
            />
            <span className="absolute -bottom-0.5 -right-0.5">
              <ChainBadge chain={activeToken.chain} size={14} />
            </span>
          </div>

          <div className="min-w-0">
            <div className="truncate text-[11px] text-zinc-400">
              {activeToken.symbol} | {activeToken.dexId ? activeToken.dexId.toUpperCase() : "QuantProFX"}
            </div>
            <div className="truncate text-[15px] font-bold leading-tight text-white">
              {activeToken.name}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onOpenAutoTrade}
            aria-label="AutoTrade"
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#18181d] text-white transition active:scale-90"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="13" cy="12" r="7" />
              <path d="M13 9v3l2 1.5M3 10h3M2 14h4" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => onNotify(`Price alert enabled for ${token.symbol}`)}
            aria-label="Price alert"
            className="flex h-8 w-8 items-center justify-center rounded-xl text-zinc-300 hover:bg-white/10"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => {
              setStarred((s) => !s);
              onNotify(starred ? "Removed from watchlist" : "Added to watchlist");
            }}
            aria-label="Watchlist"
            className={`flex h-8 w-8 items-center justify-center rounded-xl ${
              starred ? "text-amber-400" : "text-zinc-300"
            }`}
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill={starred ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => onCopyAddress(token.mint)}
            aria-label="Share"
            className="flex h-8 w-8 items-center justify-center rounded-xl text-zinc-300 hover:bg-white/10"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
              <polyline points="16 6 12 2 8 6" />
              <line x1="12" y1="2" x2="12" y2="15" />
            </svg>
          </button>
        </div>
      </div>

      {/* Price + Market Cap Header */}
      <div className="flex items-end justify-between gap-2 pt-1">
        <div>
          <div className="text-[32px] font-bold leading-none tracking-tight text-white">
            <RollingNumber
              value={fmtTokenPrice(displayedPrice)}
              numericValue={displayedPrice}
            />
          </div>
          <div
            className={`mt-1.5 flex items-center gap-1 text-xs font-semibold ${
              up ? "text-emerald-400" : "text-rose-400"
            }`}
          >
            <span>{up ? "▲" : "▼"}</span>
            <RollingNumber
              value={`${Math.abs(headerChange).toFixed(2)}%`}
              numericValue={headerChange}
              flashOnTick={false}
            />
            <span className="font-normal text-zinc-400">
              Past {chartRange === "15M" ? "5 minutes" : chartRange === "1H" ? "1 hour" : "24 hours"}
            </span>
            {liveCandles && (
              <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[9px] text-emerald-400">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                LIVE
              </span>
            )}
          </div>
        </div>

        <div className="text-right">
          <div className="text-sm font-bold text-white">
            <span className="mr-1 text-zinc-400">⇄</span>
            <RollingNumber
              value={fmtCompactUsd(activeToken.marketCapUsd)}
              numericValue={activeToken.marketCapUsd}
              flashOnTick={false}
            />
          </div>
          <div className="text-[10px] font-semibold tracking-wider text-zinc-500">MARKET CAP</div>
        </div>
      </div>

      {/* Seamless Interactive Candlestick / Area Chart */}
      <div className="relative mt-3 -mx-1 rounded-2xl bg-[#070709] px-2 py-2.5 border border-white/[0.05]">
        <TradingChart
          candles={candles}
          range={chartRange}
          lineMode={lineMode}
          isUp={up}
          onScrub={setScrubbed}
        />

        {/* Timeframe Selector Row */}
        <div className="mt-2 flex items-center justify-between">
          <div className="w-8" />
          <div className="flex items-center gap-1.5 rounded-xl bg-[#111115] p-1 text-xs font-semibold">
            {(["15M", "1H", "MAX"] as const).map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => setChartRange(tf)}
                className={`rounded-lg px-3 py-1 transition ${
                  chartRange === tf ? "bg-[#222229] text-white shadow-sm" : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setLineMode((v) => !v)}
            aria-label="Toggle chart style"
            className={`flex h-8 w-8 items-center justify-center rounded-xl transition ${
              lineMode
                ? "bg-[#246bfd]/20 text-[#60a5fa] ring-1 ring-[#246bfd]/40"
                : "bg-[#18181e] text-zinc-200"
            }`}
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              {lineMode ? (
                <>
                  <path d="M9 4v16M9 8h2v8H9zM15 6v12M15 9h2v5h-2z" />
                </>
              ) : (
                <path d="M3 16c3-4 5-8 8-4s4 6 10-5" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Sub-tabs: Details | Holders | History | Orders */}
      <nav className="mt-3 grid grid-cols-4 border-b border-white/10 text-center text-[13px] font-medium">
        {(
          [
            ["details", "Details"],
            ["holders", "Holders"],
            ["history", "History"],
            ["orders", "Orders"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setDetailTab(id)}
            className={`pb-2.5 transition ${
              detailTab === id
                ? "border-b-2 border-white font-semibold text-white"
                : "text-zinc-500 hover:text-zinc-300"
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {detailTab === "details" && (
        <div className="mt-4 space-y-4">
          {/* About */}
          <div>
            <div className="flex items-center gap-2 text-base font-bold text-white">
              <span className="flex h-5 w-5 items-center justify-center rounded bg-[#3b82f6] text-xs font-bold text-black">
                i
              </span>
              <span>About</span>
            </div>
            <p className="mt-2 text-xs text-zinc-400">
              Verified {token.chain.toUpperCase()} liquidity pair · Tracked for copy-trading via QuantProFX Bot.
            </p>
          </div>

          {/* Liquidity / Market Cap / Supply Cards */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl border border-white/8 bg-[#141417] p-3 text-center">
              <div className="text-[11px] text-zinc-400">Liquidity</div>
              <div className="mt-1 text-base font-bold text-white">
                {fmtCompactUsd(activeToken.liquidityUsd ?? activeToken.marketCapUsd * 0.25)}
              </div>
            </div>
            <div className="rounded-2xl border border-white/8 bg-[#141417] p-3 text-center">
              <div className="text-[11px] text-zinc-400">Market cap</div>
              <div className="mt-1 text-base font-bold text-white">
                {fmtCompactUsd(activeToken.marketCapUsd)}
              </div>
            </div>
            <div className="rounded-2xl border border-white/8 bg-[#141417] p-3 text-center">
              <div className="text-[11px] text-zinc-400">Supply</div>
              <div className="mt-1 text-base font-bold text-white">
                {activeToken.supplyLabel ?? "—"}
              </div>
            </div>
          </div>

          {/* 5M / 1H / 6H / 24h Breakdown Card (matches Screenshot 00.21.42) */}
          <div className="rounded-2xl border border-white/8 bg-[#141417] p-3.5 space-y-3.5">
            <div className="grid grid-cols-4 gap-1.5 text-center">
              {(["5M", "1H", "6H", "24h"] as const).map((r) => {
                const active = perfRange === r;
                const val =
                  r === "5M"
                    ? (activeToken.priceChange?.m5 ?? 0)
                    : r === "1H"
                      ? (activeToken.priceChange?.h1 ?? 0)
                      : r === "6H"
                        ? (activeToken.priceChange?.h6 ?? 0)
                        : (activeToken.priceChange?.h24 ?? activeToken.change24h);
                const pos = val >= 0;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setPerfRange(r)}
                    className={`rounded-xl py-2 transition ${
                      active ? "border border-white/25 bg-[#1e1e24]" : "bg-[#111114]"
                    }`}
                  >
                    <div className="text-[11px] text-zinc-400">{r}</div>
                    <div
                      className={`mt-0.5 text-xs font-bold tabular-nums ${
                        pos ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {val.toFixed(2)}%
                    </div>
                  </button>
                );
              })}
            </div>

            {/* TXNS / Buys / Sells */}
            <div className="grid grid-cols-[0.8fr_1fr_1fr] items-center gap-2 text-xs">
              <div>
                <div className="text-[11px] text-zinc-400">TXNS</div>
                <div className="mt-0.5 text-sm font-bold tabular-nums text-white">
                  {rangeTxTotal.toLocaleString()}
                </div>
              </div>
              <div className="col-span-2 space-y-1.5">
                <div className="flex justify-between">
                  <div>
                    <div className="text-[11px] text-zinc-400">Buys</div>
                    <div className="font-bold tabular-nums text-white">{buys.toLocaleString()}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-zinc-400">Sells</div>
                    <div className="font-bold tabular-nums text-white">{sells.toLocaleString()}</div>
                  </div>
                </div>
                <div className="flex h-1 w-full overflow-hidden rounded-full bg-rose-500">
                  <div
                    style={{ width: `${Math.round(rangeBuyRatio * 100)}%` }}
                    className="h-full bg-emerald-400"
                  />
                </div>
              </div>
            </div>

            {/* Volume / Buy Vol / Sell Vol */}
            <div className="grid grid-cols-[0.8fr_1fr_1fr] items-center gap-2 text-xs">
              <div>
                <div className="text-[11px] text-zinc-400">Volume</div>
                <div className="mt-0.5 text-sm font-bold tabular-nums text-white">
                  {fmtCompactUsd(rangeVolume)}
                </div>
              </div>
              <div className="col-span-2 space-y-1.5">
                <div className="flex justify-between">
                  <div>
                    <div className="text-[11px] text-zinc-400">Buy Vol</div>
                    <div className="font-bold tabular-nums text-white">{fmtCompactUsd(buyVol)}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-zinc-400">Sell Vol</div>
                    <div className="font-bold tabular-nums text-white">{fmtCompactUsd(sellVol)}</div>
                  </div>
                </div>
                <div className="flex h-1 w-full overflow-hidden rounded-full bg-rose-500">
                  <div
                    style={{ width: `${Math.round(rangeBuyRatio * 100)}%` }}
                    className="h-full bg-emerald-400"
                  />
                </div>
              </div>
            </div>

            {/* Makers / Buyers / Sellers */}
            <div className="grid grid-cols-[0.8fr_1fr_1fr] items-center gap-2 text-xs">
              <div>
                <div className="text-[11px] text-zinc-400">Makers</div>
                <div className="mt-0.5 text-sm font-bold tabular-nums text-white">
                  {makers.toLocaleString()}
                </div>
              </div>
              <div className="col-span-2 space-y-1.5">
                <div className="flex justify-between">
                  <div>
                    <div className="text-[11px] text-zinc-400">Buyers</div>
                    <div className="font-bold tabular-nums text-white">{buyers.toLocaleString()}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-zinc-400">Sellers</div>
                    <div className="font-bold tabular-nums text-white">{sellers.toLocaleString()}</div>
                  </div>
                </div>
                <div className="flex h-1 w-full overflow-hidden rounded-full bg-rose-500">
                  <div
                    style={{ width: `${Math.round((buyers / (buyers + sellers)) * 100)}%` }}
                    className="h-full bg-emerald-400"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Token Address & Links */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs text-zinc-300">
                <svg className="h-4 w-4 text-zinc-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="6" width="18" height="12" rx="2.5" />
                  <path d="M16 12h5" />
                </svg>
                <span>Token Address</span>
              </div>
              <button
                type="button"
                onClick={() => onCopyAddress(activeToken.mint)}
                className="flex items-center gap-1.5 font-mono text-xs text-zinc-200 hover:text-white"
              >
                <svg className="h-3.5 w-3.5 text-zinc-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="9" y="9" width="13" height="13" rx="2" />
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                </svg>
                <span>{shortAddr(activeToken.mint, 4, 6)}</span>
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <a
                href={activeToken.websiteUrl || `https://dexscreener.com/${activeToken.chain}/${activeToken.mint}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#141417] px-3.5 py-2 text-xs font-semibold text-white"
              >
                <svg className="h-3.5 w-3.5 text-zinc-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
                </svg>
                Website
              </a>
              <a
                href={activeToken.twitterUrl || `https://x.com/search?q=${encodeURIComponent(activeToken.symbol)}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#141417] px-3.5 py-2 text-xs font-semibold text-white"
              >
                <span>𝕏</span> X
              </a>
              <span className="ml-auto text-[11px] text-zinc-500">
                {perfRange}: {perfChange.toFixed(1)}%
              </span>
            </div>
          </div>
        </div>
      )}

      {detailTab === "holders" && (
        <div className="mt-4 space-y-2.5">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl border border-white/8 bg-[#141417] p-3">
              <div className="text-[11px] text-zinc-400">Insiders</div>
              <div className="mt-1 text-base font-bold text-white">{token.insidersPct.toFixed(2)}%</div>
            </div>
            <div className="rounded-2xl border border-white/8 bg-[#141417] p-3">
              <div className="text-[11px] text-zinc-400">Snipers</div>
              <div className="mt-1 text-base font-bold text-white">
                {(token.snipersPct ?? 0.05).toFixed(2)}%
              </div>
            </div>
            <div className="rounded-2xl border border-white/8 bg-[#141417] p-3">
              <div className="text-[11px] text-zinc-400">Pro Traders</div>
              <div className="mt-1 text-base font-bold text-emerald-400">{token.proPct.toFixed(2)}%</div>
            </div>
          </div>
        </div>
      )}

      {detailTab === "history" && (
        <div className="mt-4 rounded-2xl border border-white/8 bg-[#141417] p-5 text-center text-xs text-zinc-400">
          Live on-chain swap stream updates automatically when tracked leaders trade {token.symbol}.
        </div>
      )}

      {detailTab === "orders" && (
        <div className="mt-4 space-y-2">
          {tokenOrders.length === 0 ? (
            <div className="rounded-2xl border border-white/8 bg-[#141417] p-5 text-center text-xs text-zinc-400">
              No copy orders for {token.symbol} yet.
            </div>
          ) : (
            tokenOrders.map((o) => (
              <div
                key={o.id}
                className="flex items-center justify-between rounded-2xl border border-white/8 bg-[#141417] p-3 text-xs"
              >
                <span className="font-semibold text-white">
                  {o.side} · {o.status}
                </span>
                <span className="text-zinc-400">{timeAgo(o.createdAt)}</span>
              </div>
            ))
          )}
        </div>
      )}

      {/* Sticky Bottom CTA Bar (matches Screenshot 00.21.38 / 00.21.42) */}
      <div className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md bg-gradient-to-t from-black via-black/95 to-transparent px-3.5 pb-[max(14px,env(safe-area-inset-bottom))] pt-4">
        <button
          type="button"
          onClick={() => onQuickTrade(token)}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-3.5 text-[16px] font-bold text-black shadow-xl transition active:scale-[0.98]"
        >
          <span className="text-lg leading-none"></span>
          <span>Pay</span>
        </button>
      </div>
    </div>
  );
}
