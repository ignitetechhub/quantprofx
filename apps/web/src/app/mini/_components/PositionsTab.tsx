"use client";

import { useMemo, useState } from "react";
import type { OrderItem, PositionItem } from "../types";
import { shortAddr, timeAgo } from "../types";
import { TopBar } from "./TopBar";

export function PositionsTab({
  positions,
  orders,
  onOpenHistory,
  onOpenSettings,
  onGoToFeed,
}: {
  positions: PositionItem[];
  orders: OrderItem[];
  onOpenHistory: () => void;
  onOpenSettings: () => void;
  onGoToFeed: () => void;
}) {
  const [search, setSearch] = useState("");
  const [view, setView] = useState<"positions" | "orders">("positions");

  const filteredPos = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return positions;
    return positions.filter((p) => p.tokenMint.toLowerCase().includes(q));
  }, [positions, search]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) => o.tokenMint.toLowerCase().includes(q) || o.status.toLowerCase().includes(q),
    );
  }, [orders, search]);

  return (
    <div className="space-y-3.5">
      <TopBar
        search={search}
        onSearchChange={setSearch}
        onOpenHistory={onOpenHistory}
        onOpenSettings={onOpenSettings}
      />

      <div className="flex items-center justify-between pt-1">
        <div>
          <h2 className="text-lg font-bold text-white">Copy Portfolio</h2>
          <p className="text-xs text-zinc-400">Open positions &amp; mirrored copy orders</p>
        </div>

        <div className="flex rounded-xl border border-white/10 bg-[#141418] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setView("positions")}
            className={`rounded-lg px-3 py-1.5 font-semibold transition ${
              view === "positions" ? "bg-[#26262d] text-white" : "text-zinc-400"
            }`}
          >
            Positions ({positions.length})
          </button>
          <button
            type="button"
            onClick={() => setView("orders")}
            className={`rounded-lg px-3 py-1.5 font-semibold transition ${
              view === "orders" ? "bg-[#26262d] text-white" : "text-zinc-400"
            }`}
          >
            Orders ({orders.length})
          </button>
        </div>
      </div>

      {view === "positions" ? (
        filteredPos.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#141417] p-6 text-center">
            <p className="text-sm font-semibold text-white">No open copy positions</p>
            <p className="mt-1 text-xs text-zinc-400">
              Follow a Solana trader to mirror swaps into your portfolio automatically.
            </p>
            <button
              type="button"
              onClick={onGoToFeed}
              className="mt-4 rounded-full bg-[#2948d8] px-5 py-2 text-xs font-semibold text-white"
            >
              Browse Activity Feed
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredPos.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-2xl border border-white/8 bg-[#141417] p-3.5"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-white">
                      {shortAddr(p.tokenMint, 6, 5)}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        p.paper
                          ? "bg-amber-500/15 text-amber-300"
                          : "bg-emerald-500/15 text-emerald-300"
                      }`}
                    >
                      {p.paper ? "PAPER" : "LIVE"}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-zinc-400">
                    Raw Qty: <span className="font-mono text-zinc-200">{p.amountRaw}</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold text-white">{p.costSol} SOL</div>
                  <div className="text-[11px] text-zinc-500">Cost basis</div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : filteredOrders.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#141417] p-6 text-center text-xs text-zinc-400">
          No copy orders executed yet.
        </div>
      ) : (
        <div className="space-y-2">
          {filteredOrders.map((o) => {
            const badgeColor =
              o.status === "CONFIRMED"
                ? "bg-emerald-500/15 text-emerald-300"
                : o.status === "FAILED"
                  ? "bg-rose-500/15 text-rose-300"
                  : o.status === "SKIPPED"
                    ? "bg-zinc-700/50 text-zinc-300"
                    : "bg-blue-500/15 text-blue-300";
            return (
              <div
                key={o.id}
                className="rounded-2xl border border-white/8 bg-[#141417] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        o.side === "BUY"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-rose-500/20 text-rose-300"
                      }`}
                    >
                      {o.side}
                    </span>
                    <span className="font-mono text-xs font-semibold text-white">
                      {shortAddr(o.tokenMint, 5, 4)}
                    </span>
                  </div>
                  <span className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${badgeColor}`}>
                    {o.status}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-zinc-400">
                  <span>{o.skipReason || o.error || (o.paper ? "Paper execution" : "Live swap")}</span>
                  <span>{timeAgo(o.createdAt)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
