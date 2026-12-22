"use client";

import { useState } from "react";
import type { MiniBootstrap, OrderItem, PositionItem } from "../types";
import { fmtBalanceUsd, shortAddr, timeAgo } from "../types";
import {
  AssetsEmptyIcon,
  BaseBnbStackedIcon,
  SearchIcon,
  SolanaGlyph,
  TonGlyph,
  TronGlyph,
} from "./Icons";
import { TopBar } from "./TopBar";
import { RollingNumber } from "./RollingNumber";

type WalletSubTab = "assets" | "checks" | "orders";

export function WalletTab({
  wallet,
  positions,
  orders,
  evmNetwork,
  evmGasSymbol,
  onOpenDeposit,
  onOpenWithdraw,
  onOpenHistory,
  onOpenSettings,
  onOpenHelp,
  onExploreAssets,
}: {
  wallet: MiniBootstrap["wallet"];
  positions: PositionItem[];
  orders: OrderItem[];
  evmNetwork: string;
  evmGasSymbol: string;
  onOpenDeposit: (network: "solana" | "evm" | "ton") => void;
  onOpenWithdraw: () => void;
  onOpenHistory: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onExploreAssets: () => void;
}) {
  const [search, setSearch] = useState("");
  const [showCashBreakdown, setShowCashBreakdown] = useState(false);
  const [subTab, setSubTab] = useState<WalletSubTab>("assets");

  const cashUsd =
    Number(wallet.balances.usdt || "0") +
    Number(wallet.balances.sol || "0") * wallet.balances.solUsd;

  const assetsUsd = positions.reduce(
    (sum, p) => sum + Number(p.costSol || "0") * wallet.balances.solUsd,
    0,
  );

  return (
    <div className="space-y-4">
      <TopBar
        search={search}
        onSearchChange={setSearch}
        onOpenHistory={onOpenHistory}
        onOpenSettings={onOpenSettings}
      />

      {/* Main Total Balance Card */}
      <section className="relative rounded-2xl border border-white/8 bg-[#151518] px-4 py-5 text-center shadow-lg">
        <button
          type="button"
          onClick={onOpenHelp}
          className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-[#1a294d] px-2.5 py-1 text-[11px] font-semibold text-[#60a5fa] transition active:scale-95"
        >
          <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#3b82f6] text-[9px] font-bold text-black">
            ?
          </span>
          Help
        </button>

        <div className="text-xs font-medium text-zinc-400">Total balance</div>
        <div className="mt-1 text-[40px] font-bold leading-none tracking-tight text-white">
          <RollingNumber
            value={fmtBalanceUsd(wallet.balances.totalUsd)}
            numericValue={wallet.balances.totalUsd}
          />
        </div>
        <div className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-zinc-400">
          <span className="text-[10px]">▲</span>
          <span>0.00% All time</span>
        </div>

        {/* Deposit / Send buttons */}
        <div className="mt-5 flex items-center justify-center gap-7">
          <button
            type="button"
            onClick={() => onOpenDeposit("solana")}
            className="flex flex-col items-center gap-1.5 transition active:scale-95"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f5b027] text-black shadow-md">
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 5v14M5 12l7 7 7-7" />
              </svg>
            </span>
            <span className="text-xs font-semibold text-white">Deposit</span>
          </button>

          <button
            type="button"
            onClick={onOpenWithdraw}
            className="flex flex-col items-center gap-1.5 transition active:scale-95"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#b83b31] text-black shadow-md">
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 19V5M5 12l7-7 7 7" />
              </svg>
            </span>
            <span className="text-xs font-semibold text-white">Send</span>
          </button>
        </div>
      </section>

      {/* Cash Row Card */}
      <div className="rounded-2xl border border-white/8 bg-[#151518] px-4 py-3.5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setShowCashBreakdown((v) => !v)}
            className="flex items-center gap-3 text-left"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full text-lg font-bold text-white">
              $
            </span>
            <div>
              <span className="text-base font-semibold text-white">Cash</span>
              <span className="ml-2 text-base font-medium text-zinc-400">
                {fmtBalanceUsd(cashUsd)}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onOpenDeposit("solana")}
            aria-label="Add funds"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#1e1e23] text-lg font-medium text-white transition active:scale-95"
          >
            +
          </button>
        </div>

        {showCashBreakdown && (
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/8 pt-3 text-xs">
            <div className="rounded-xl bg-[#0e0e11] p-2.5">
              <div className="text-zinc-400">SOL</div>
              <div className="mt-0.5 font-mono font-semibold text-white">{wallet.balances.sol}</div>
            </div>
            <div className="rounded-xl bg-[#0e0e11] p-2.5">
              <div className="text-zinc-400">USDT</div>
              <div className="mt-0.5 font-mono font-semibold text-white">{wallet.balances.usdt}</div>
            </div>
            <div className="rounded-xl bg-[#0e0e11] p-2.5">
              <div className="text-zinc-400">{evmGasSymbol}</div>
              <div className="mt-0.5 font-mono font-semibold text-white">{wallet.balances.bnb}</div>
            </div>
          </div>
        )}
      </div>

      {/* Time to make deposit! (matches Screenshot 00.20.45 & 00.20.50) */}
      <div className="pt-2">
        <h3 className="text-center text-lg font-bold text-white">Time to make deposit!</h3>

        <div className="mt-3 space-y-2.5">
          <button
            type="button"
            onClick={() => onOpenDeposit("ton")}
            className="flex w-full items-center justify-between rounded-2xl border border-white/[0.06] bg-[#141418] px-4 py-3.5 text-left transition active:scale-[0.985] hover:border-white/15"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <TonGlyph size={34} />
              <div className="min-w-0">
                <div className="text-[15px] font-bold text-white">TON</div>
                <div className="truncate text-xs text-zinc-400">
                  Bridge Ton USDT to your Solana deposit address
                </div>
              </div>
            </div>
            <span className="text-lg text-zinc-500">›</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenDeposit("solana")}
            className="flex w-full items-center justify-between rounded-2xl border border-white/[0.06] bg-[#141418] px-4 py-3.5 text-left transition active:scale-[0.985] hover:border-white/15"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <SolanaGlyph size={34} />
              <div className="min-w-0">
                <div className="text-[15px] font-bold text-white">SOL on Solana</div>
                <div className="truncate text-xs text-zinc-400">Send SOL to your Solana deposit address</div>
              </div>
            </div>
            <span className="text-lg text-zinc-500">›</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenDeposit("evm")}
            className="flex w-full items-center justify-between rounded-2xl border border-white/[0.06] bg-[#141418] px-4 py-3.5 text-left transition active:scale-[0.985] hover:border-white/15"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <TronGlyph size={34} />
              <div className="min-w-0">
                <div className="text-[15px] font-bold text-white">USDT ({evmNetwork})</div>
                <div className="truncate text-xs text-zinc-400">Use the supported EVM network only</div>
              </div>
            </div>
            <span className="text-lg text-zinc-500">›</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenDeposit("evm")}
            className="flex w-full items-center justify-between rounded-2xl border border-white/[0.06] bg-[#141418] px-4 py-3.5 text-left transition active:scale-[0.985] hover:border-white/15"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <BaseBnbStackedIcon />
              <div className="min-w-0">
                <div className="text-[15px] font-bold text-white">USDT / {evmGasSymbol} ({evmNetwork})</div>
                <div className="truncate text-[11px] text-zinc-500">Supported network: {evmNetwork}</div>
              </div>
            </div>
            <span className="text-lg text-zinc-500">›</span>
          </button>
        </div>
      </div>

      {/* Assets | Checks | Orders Section (matches Screenshot 00.20.50) */}
      <div className="pt-2">
        <nav className="grid grid-cols-3 border-b border-white/10 text-center text-[13px] font-medium">
          {(
            [
              ["assets", "Assets"],
              ["checks", "Checks"],
              ["orders", "Orders"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`pb-2.5 transition ${
                subTab === id
                  ? "border-b-2 border-white font-semibold text-white"
                  : "text-zinc-500 hover:text-zinc-300"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {subTab === "assets" && (
          <div className="pt-4">
            <div className="flex items-center gap-2 text-lg font-bold">
              <span className="text-white">Assets</span>
              <span className="text-zinc-400">{fmtBalanceUsd(assetsUsd)}</span>
            </div>

            {positions.length === 0 ? (
              <div className="mt-5 flex flex-col items-center text-center">
                <AssetsEmptyIcon />
                <h4 className="mt-3 text-base font-bold text-white">No assets yet</h4>
                <p className="mt-1 text-xs text-zinc-400">Assets you buy will show up here.</p>
                <button
                  type="button"
                  onClick={onExploreAssets}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#246bfd] py-3 text-sm font-semibold text-white transition active:scale-[0.98]"
                >
                  <SearchIcon className="h-4 w-4 text-white" />
                  <span>Explore assets</span>
                </button>
              </div>
            ) : (
              <div className="mt-3 space-y-2">
                {positions.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-2xl border border-white/8 bg-[#141417] p-3 text-xs"
                  >
                    <div>
                      <span className="font-mono font-bold text-white">
                        {shortAddr(p.tokenMint, 5, 4)}
                      </span>
                      <span className="ml-2 rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-zinc-300">
                        {p.paper ? "PAPER" : "LIVE"}
                      </span>
                    </div>
                    <span className="font-semibold text-white">{p.costSol} SOL</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {subTab === "checks" && (
          <div className="mt-5 rounded-2xl border border-white/8 bg-[#141417] p-6 text-center text-xs text-zinc-400">
            No gift checks yet.
          </div>
        )}

        {subTab === "orders" && (
          <div className="mt-4 space-y-2">
            {orders.length === 0 ? (
              <div className="rounded-2xl border border-white/8 bg-[#141417] p-6 text-center text-xs text-zinc-400">
                No recent orders yet.
              </div>
            ) : (
              orders.slice(0, 10).map((o) => (
                <div
                  key={o.id}
                  className="flex items-center justify-between rounded-2xl border border-white/8 bg-[#141417] p-3 text-xs"
                >
                  <div>
                    <span className="font-bold text-white">{o.side}</span>{" "}
                    <span className="font-mono text-zinc-300">{shortAddr(o.tokenMint, 5, 4)}</span>
                  </div>
                  <div className="text-right">
                    <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-zinc-200">
                      {o.status}
                    </span>
                    <div className="mt-0.5 text-[10px] text-zinc-500">{timeAgo(o.createdAt)}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
