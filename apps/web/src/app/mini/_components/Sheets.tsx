"use client";

import { useState } from "react";
import type { AiBotPlan, LedgerItem, MarketToken, MiniBootstrap, WithdrawalItem } from "../types";
import { fmtBalanceUsd, fmtTokenPrice, shortAddr, timeAgo } from "../types";
import { BaseGlyph, BnbGlyph, EthGlyph, SolanaGlyph, TonGlyph } from "./Icons";

export function ModalShell({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-xs sm:items-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl border border-white/10 bg-[#141418] p-5 pb-8 shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/15 sm:hidden" />
        <div className="flex items-center justify-between pb-3 border-b border-white/8">
          <h3 className="text-base font-bold text-white">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/8 text-xs text-zinc-300 hover:bg-white/15"
          >
            ✕
          </button>
        </div>
        <div className="mt-4 max-h-[70dvh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function DepositSheet({
  network,
  wallet,
  evmNetwork,
  ensuring,
  onEnsureWallet,
  onCopy,
  onClose,
}: {
  network: "solana" | "evm" | "ton";
  wallet: MiniBootstrap["wallet"];
  evmNetwork: string;
  ensuring: boolean;
  onEnsureWallet: () => Promise<void>;
  onCopy: (text: string, label: string) => void;
  onClose: () => void;
}) {
  const needsSolana = !wallet.address;
  const needsEvm = !wallet.evmAddress;
  const activeAddress = network === "evm" ? wallet.evmAddress : wallet.address;
  const missingActive = network === "evm" ? needsEvm : needsSolana;

  return (
    <ModalShell
      title={
        network === "ton"
          ? "Deposit via TON / Solana"
          : network === "evm"
            ? `Deposit USDT (${evmNetwork})`
            : "Deposit SOL (Solana)"
      }
      onClose={onClose}
    >
      <div className="space-y-4">
        {network === "ton" && (
          <div className="rounded-xl border border-blue-500/20 bg-blue-500/10 p-3 text-xs text-blue-200">
            Bridge or swap Ton USDT to your Solana deposit address below to start copy-trading on Solana immediately.
          </div>
        )}

        {missingActive ? (
          <div className="space-y-3 text-center">
            <p className="text-xs text-zinc-400">
              Generate your personal {network === "evm" ? evmNetwork : "Solana"} deposit address to fund your account.
            </p>
            <button
              type="button"
              disabled={ensuring}
              onClick={() => void onEnsureWallet()}
              className="w-full rounded-full bg-[#2948d8] py-3 text-sm font-semibold text-white disabled:opacity-60"
            >
              {ensuring ? "Generating Wallets…" : "Generate Deposit Address"}
            </button>
            {(network !== "evm" ? needsEvm : needsSolana) && (
              <p className="text-[11px] text-zinc-500">
                This also creates your other deposit address for all networks.
              </p>
            )}
          </div>
        ) : (
          <>
            <div className="rounded-2xl border border-white/10 bg-[#0b0b0e] p-3.5">
              <div className="text-[11px] font-medium text-zinc-400">
                {network === "evm" ? `${evmNetwork} Address` : "Solana Deposit Address"}
              </div>
              <div className="mt-1.5 break-all font-mono text-xs text-white">{activeAddress}</div>
            </div>

            <button
              type="button"
              disabled={!activeAddress}
              onClick={() =>
                activeAddress &&
                onCopy(activeAddress, network === "evm" ? "USDT address" : "Solana address")
              }
              className="w-full rounded-full bg-[#2948d8] py-3 text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-60"
            >
              Copy Address
            </button>

            {(needsEvm || needsSolana) && (
              <button
                type="button"
                disabled={ensuring}
                onClick={() => void onEnsureWallet()}
                className="w-full rounded-full border border-white/10 bg-[#1b1b20] py-2.5 text-xs font-semibold text-white disabled:opacity-60"
              >
                {ensuring ? "Generating…" : "Generate missing deposit address"}
              </button>
            )}

            <p className="text-center text-[11px] text-zinc-500">
              {network === "evm"
                ? `Only send supported USDT on ${evmNetwork}. Wrong-network deposits may be lost.`
                : "Only send SOL on Solana to this address. Wrong-network deposits may be lost."}
            </p>
          </>
        )}
      </div>
    </ModalShell>
  );
}

export function WithdrawSheet({
  hasPin,
  balances,
  onSetPin,
  onSubmitWithdraw,
  onClose,
}: {
  hasPin: boolean;
  balances: MiniBootstrap["wallet"]["balances"];
  onSetPin: (pin: string) => Promise<void>;
  onSubmitWithdraw: (p: {
    asset: "SOL" | "USDT" | "BNB";
    toAddress: string;
    amount: string;
    pin: string;
  }) => Promise<void>;
  onClose: () => void;
}) {
  const [asset, setAsset] = useState<"SOL" | "USDT" | "BNB">("SOL");
  const [toAddress, setToAddress] = useState("");
  const [amount, setAmount] = useState("");
  const [pin, setPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [busy, setBusy] = useState(false);

  const avail = asset === "SOL" ? balances.sol : asset === "USDT" ? balances.usdt : balances.bnb;

  async function handleSetPin(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await onSetPin(newPin);
      setNewPin("");
    } finally {
      setBusy(false);
    }
  }

  async function handleWithdraw(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await onSubmitWithdraw({ asset, toAddress, amount, pin });
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalShell title="Send / Withdraw" onClose={onClose}>
      {!hasPin ? (
        <form onSubmit={handleSetPin} className="space-y-3">
          <p className="text-xs text-zinc-400">
            First set a 4–8 digit withdrawal PIN to protect your funds.
          </p>
          <input
            type="password"
            inputMode="numeric"
            value={newPin}
            onChange={(e) => setNewPin(e.target.value)}
            placeholder="Enter 4–8 digit PIN"
            className="w-full rounded-xl border border-white/10 bg-[#0d0d10] px-3 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-full bg-[#2948d8] py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            {busy ? "Saving PIN…" : "Save Withdrawal PIN"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleWithdraw} className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {(["SOL", "USDT", "BNB"] as const).map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => setAsset(a)}
                className={`rounded-xl py-2 text-xs font-semibold ${
                  asset === a
                    ? "bg-[#2948d8] text-white"
                    : "border border-white/10 bg-[#1b1b20] text-zinc-300"
                }`}
              >
                {a}
              </button>
            ))}
          </div>

          <div className="text-xs text-zinc-400">
            Available: <strong className="font-mono text-white">{avail} {asset}</strong>
          </div>

          <input
            type="text"
            value={toAddress}
            onChange={(e) => setToAddress(e.target.value)}
            placeholder={asset === "SOL" ? "Destination Solana address" : "Destination 0x… address"}
            className="w-full rounded-xl border border-white/10 bg-[#0d0d10] px-3 py-2.5 font-mono text-xs text-white focus:border-blue-500 focus:outline-none"
          />

          <div className="flex gap-2">
            <input
              type="text"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={`Amount (${asset})`}
              className="flex-1 rounded-xl border border-white/10 bg-[#0d0d10] px-3 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setAmount("max")}
              className="rounded-xl border border-white/10 bg-[#1c1c22] px-3 text-xs font-semibold text-zinc-200"
            >
              Max
            </button>
          </div>

          <input
            type="password"
            inputMode="numeric"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="Withdrawal PIN"
            className="w-full rounded-xl border border-white/10 bg-[#0d0d10] px-3 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
          />

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-full bg-[#b83b31] py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            {busy ? "Submitting…" : `Withdraw ${asset}`}
          </button>
        </form>
      )}
    </ModalShell>
  );
}

export function FollowQuickSheet({
  initialAddress,
  initialLabel,
  onSubmit,
  onClose,
}: {
  initialAddress: string;
  initialLabel: string;
  onSubmit: (p: { address: string; label?: string; buySol: number; slippageBps: number }) => Promise<void>;
  onClose: () => void;
}) {
  const [address, setAddress] = useState(initialAddress);
  const [label, setLabel] = useState(initialLabel);
  const [buySol, setBuySol] = useState(0.05);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await onSubmit({ address, label: label || undefined, buySol, slippageBps: 1000 });
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalShell title="Copytrade Trader" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="text-xs text-zinc-400">Trader Solana Address</label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/10 bg-[#0d0d10] px-3 py-2.5 font-mono text-xs text-white focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="text-xs text-zinc-400">Label</label>
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/10 bg-[#0d0d10] px-3 py-2.5 text-xs text-white focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="text-xs text-zinc-400">Buy Per Trade (SOL)</label>
          <div className="mt-1 grid grid-cols-4 gap-2">
            {[0.02, 0.05, 0.1].map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setBuySol(amt)}
                className={`rounded-xl py-2 text-xs font-semibold ${
                  buySol === amt
                    ? "bg-[#2948d8] text-white"
                    : "border border-white/10 bg-[#1b1b20] text-zinc-300"
                }`}
              >
                {amt}
              </button>
            ))}
            <div className={`rounded-xl border px-2 py-1.5 ${![0.02, 0.05, 0.1].includes(buySol) ? "border-[#2948d8] bg-[#2948d8]/10" : "border-white/10 bg-[#1b1b20]"}`}>
              <input
                type="number"
                min="0.001"
                step="0.001"
                inputMode="decimal"
                placeholder="Custom"
                value={![0.02, 0.05, 0.1].includes(buySol) ? String(buySol) : ""}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  if (Number.isFinite(v) && v > 0) setBuySol(v);
                  else if (e.target.value === "") setBuySol(0);
                }}
                className="w-full bg-transparent text-center text-xs font-semibold text-white placeholder:text-zinc-500 focus:outline-none"
              />
            </div>
          </div>
          <p className="mt-1 text-[10px] text-zinc-500">Preset or enter a custom SOL amount per trade.</p>
        </div>
        <button
          type="submit"
          disabled={busy || !(buySol > 0)}
          className="w-full rounded-full bg-[#2948d8] py-3 text-sm font-semibold text-white disabled:opacity-60"
        >
          {busy ? "Starting…" : "Start Copytrading"}
        </button>
      </form>
    </ModalShell>
  );
}

export function TokenDetailSheet({
  token,
  onCopyMint,
  onCopytrade,
  onClose,
}: {
  token: MarketToken;
  onCopyMint: (mint: string) => void;
  onCopytrade: () => void;
  onClose: () => void;
}) {
  return (
    <ModalShell title={`${token.name} (${token.symbol})`} onClose={onClose}>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-2xl font-bold text-white">{fmtTokenPrice(token.priceUsd)}</div>
            <div className={token.change24h >= 0 ? "text-xs text-emerald-400" : "text-xs text-rose-400"}>
              {token.change24h >= 0 ? "▲" : "▼"} {Math.abs(token.change24h).toFixed(2)}% (24h)
            </div>
          </div>
          <span className="rounded-lg bg-white/10 px-2.5 py-1 text-xs font-semibold uppercase text-zinc-200">
            {token.chain}
          </span>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#0b0b0e] p-3">
          <div className="text-[11px] text-zinc-500">Contract / Mint</div>
          <div className="mt-1 break-all font-mono text-xs text-zinc-200">{token.mint}</div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onCopyMint(token.mint)}
            className="rounded-full border border-white/15 bg-[#1b1b20] py-2.5 text-xs font-semibold text-white"
          >
            Copy Mint
          </button>
          <button
            type="button"
            onClick={onCopytrade}
            className="rounded-full bg-[#2948d8] py-2.5 text-xs font-semibold text-white"
          >
            AutoTrade Callers
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

export function HistorySheet({
  ledger,
  withdrawals,
  onClose,
}: {
  ledger: LedgerItem[];
  withdrawals: WithdrawalItem[];
  onClose: () => void;
}) {
  return (
    <ModalShell title="Account History" onClose={onClose}>
      <div className="space-y-4">
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Withdrawals
          </h4>
          {withdrawals.length === 0 ? (
            <p className="mt-1.5 text-xs text-zinc-500">No withdrawals yet.</p>
          ) : (
            <div className="mt-2 space-y-2">
              {withdrawals.map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between rounded-xl border border-white/8 bg-[#0e0e11] p-2.5 text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">
                      {w.asset} → {shortAddr(w.toAddress)}
                    </div>
                    <div className="text-[11px] text-zinc-500">{timeAgo(w.createdAt)}</div>
                  </div>
                  <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-zinc-200">
                    {w.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Ledger Activity
          </h4>
          {ledger.length === 0 ? (
            <p className="mt-1.5 text-xs text-zinc-500">No ledger activity yet.</p>
          ) : (
            <div className="mt-2 space-y-2">
              {ledger.map((l) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between rounded-xl border border-white/8 bg-[#0e0e11] p-2.5 text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">{l.reason}</div>
                    <div className="text-[11px] text-zinc-500">{timeAgo(l.createdAt)}</div>
                  </div>
                  <span className="font-mono font-semibold text-zinc-200">{l.asset}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
}

export function SettingsSheet({
  user,
  onSetPin,
  onClose,
}: {
  user: MiniBootstrap["user"];
  onSetPin: (pin: string, currentPin?: string) => Promise<void>;
  onClose: () => void;
}) {
  const [currentPin, setCurrentPin] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);

  async function savePin(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await onSetPin(pin, user.hasPin ? currentPin : undefined);
      setCurrentPin("");
      setPin("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalShell title="Settings" onClose={onClose}>
      <div className="space-y-4">
        <div className="rounded-xl border border-white/8 bg-[#0e0e11] p-3 text-xs">
          <div className="text-zinc-400">Telegram Account</div>
          <div className="mt-1 font-semibold text-white">
            {user.username ? `@${user.username}` : user.firstName || `ID ${user.telegramId}`}
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-zinc-500">ID: {user.telegramId}</div>
        </div>

        <form onSubmit={savePin} className="space-y-2.5">
          <div className="text-xs font-semibold text-zinc-200">
            {user.hasPin ? "Change Withdrawal PIN" : "Set Withdrawal PIN"}
          </div>
          {user.hasPin && (
            <input
              type="password"
              inputMode="numeric"
              value={currentPin}
              onChange={(e) => setCurrentPin(e.target.value)}
              placeholder="Current PIN"
              className="w-full rounded-xl border border-white/10 bg-[#0d0d10] px-3 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
            />
          )}
          <input
            type="password"
            inputMode="numeric"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="New 4–8 digit PIN"
            className="w-full rounded-xl border border-white/10 bg-[#0d0d10] px-3 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-full bg-[#2948d8] py-2.5 text-xs font-semibold text-white disabled:opacity-60"
          >
            {busy ? "Saving…" : user.hasPin ? "Update PIN" : "Save PIN"}
          </button>
        </form>
      </div>
    </ModalShell>
  );
}

export function NetworksSheet({
  selected,
  onSelect,
  onClose,
}: {
  selected: string;
  onSelect: (chain: string) => void;
  onClose: () => void;
}) {
  const options = [
    { id: "solana", label: "Solana" },
    { id: "ton", label: "TON" },
    { id: "base", label: "Base" },
    { id: "bsc", label: "BNB Smart Chain" },
    { id: "eth", label: "Ethereum" },
  ] as const;

  const iconFor = (id: (typeof options)[number]["id"]) => {
    if (id === "solana") return <SolanaGlyph size={22} />;
    if (id === "ton") return <TonGlyph size={22} />;
    if (id === "base") return <BaseGlyph size={22} />;
    if (id === "bsc") return <BnbGlyph size={22} />;
    return <EthGlyph size={22} />;
  };

  return (
    <ModalShell title="Select Network" onClose={onClose}>
      <div className="space-y-2">
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => {
              onSelect(opt.id);
              onClose();
            }}
            className={`flex w-full items-center justify-between rounded-xl px-4 py-3 text-sm font-semibold transition ${
              selected === opt.id
                ? "bg-[#2948d8] text-white"
                : "border border-white/8 bg-[#0e0e11] text-zinc-200"
            }`}
          >
            <span className="flex items-center gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center">
                {iconFor(opt.id)}
              </span>
              <span>{opt.label}</span>
            </span>
            {selected === opt.id && <span>✓</span>}
          </button>
        ))}
      </div>
    </ModalShell>
  );
}

export function HelpSheet({ onClose }: { onClose: () => void }) {
  return (
    <ModalShell title="Wallet & Copytrading Help" onClose={onClose}>
      <div className="space-y-3 text-xs leading-relaxed text-zinc-300">
        <p>
          <strong className="text-white">AI Bots:</strong> Pick an AI strategy (0.5 SOL activation). Each level has a minimum trading amount (2–5 SOL) and target cycle ROI. Profits settle to your account at cycle end.
        </p>
        <p>
          <strong className="text-white">Deposits:</strong> Tap Deposit and choose Solana or BEP-20 USDT to get your personal deposit address. Confirmed deposits credit automatically.
        </p>
        <p>
          <strong className="text-white">Copytrade:</strong> Follow any Solana trader wallet in the Copytrade tab. When the leader swaps, your configured SOL buy size mirrors the trade.
        </p>
        <p>
          <strong className="text-white">Withdrawals:</strong> Tap Send, pick SOL, USDT, or BNB, enter the destination address, and confirm with your 4–8 digit PIN.
        </p>
      </div>
    </ModalShell>
  );
}

export function AiBotPromoSheet({
  onExplore,
  onClose,
}: {
  onExplore: () => void;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-3xl border border-white/10 bg-[#121216] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative">
          <img
            src="/brand/Quantprofx%20Neon%20Trading%20Dashboard.png"
            alt="QuantProFX AI Trading Bot"
            className="h-52 w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#121216] via-[#121216]/20 to-transparent" />
          <button
            type="button"
            onClick={onClose}
            className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-xs text-white/90 backdrop-blur"
          >
            ✕
          </button>
          <div className="absolute bottom-3 left-4 right-4">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-1 text-[10px] font-semibold text-emerald-300 ring-1 ring-emerald-500/30">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              AI Trading Live
            </span>
          </div>
        </div>
        <div className="space-y-4 p-5">
          <div>
            <h3 className="text-xl font-bold text-white">Automate your trading with AI</h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Activate QuantProFX AI Bots to trade for you 24/7. Pick a strategy, fund your wallet, and let AI handle entries and exits automatically.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-white/5 p-2.5">
              <div className="text-sm font-bold text-white">24/7</div>
              <div className="text-[10px] text-zinc-400">Auto Trading</div>
            </div>
            <div className="rounded-xl bg-white/5 p-2.5">
              <div className="text-sm font-bold text-emerald-400">2–5 SOL</div>
              <div className="text-[10px] text-zinc-400">Min Trade</div>
            </div>
            <div className="rounded-xl bg-white/5 p-2.5">
              <div className="text-sm font-bold text-white">0.5 SOL</div>
              <div className="text-[10px] text-zinc-400">Activation</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onExplore}
            className="w-full rounded-full bg-[#246bfd] py-3 text-sm font-semibold text-white transition active:scale-[0.98]"
          >
            Explore AI Bots
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-full text-xs text-zinc-500 hover:text-zinc-300"
          >
            Maybe later
          </button>
        </div>
      </div>
    </div>
  );
}

export function AiBotActivateSheet({
  plan,
  solBalance,
  solUsd,
  onConfirm,
  onGoDeposit,
  onClose,
}: {
  plan: AiBotPlan;
  solBalance: number;
  solUsd: number;
  onConfirm: (plan: AiBotPlan) => Promise<void>;
  onGoDeposit: () => void;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const enoughBalance = solBalance >= plan.costSol;
  const estProfit = plan.tradeSol * (plan.roiPct / 100);
  const estReturn = plan.tradeSol + estProfit;

  async function handleStart() {
    setBusy(true);
    try {
      await onConfirm(plan);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalShell title={plan.name} onClose={onClose}>
      <div className="space-y-4">
        <p className="text-xs leading-relaxed text-zinc-300">{plan.tagline}</p>

        <div className="rounded-2xl border border-white/10 bg-[#0b0b0e] p-3.5 space-y-2.5 text-xs">
          <div className="flex justify-between">
            <span className="text-zinc-400">Activation Cost</span>
            <span className="font-bold text-white">
              {plan.costSol} SOL ({fmtBalanceUsd(plan.costSol * solUsd)})
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-400">Min Trading Amount</span>
            <span className="font-bold text-white">{plan.tradeSol} SOL</span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-400">Target ROI</span>
            <span className="font-bold text-emerald-400">+{plan.roiPct}%</span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-400">Cycle Duration</span>
            <span className="font-semibold text-white">
              {plan.cycleHours >= 24 ? `${Math.round(plan.cycleHours / 24)} days` : `${plan.cycleHours}h`}
            </span>
          </div>
          <div className="flex justify-between border-t border-white/8 pt-2">
            <span className="text-zinc-400">Projected Return (on min trade)</span>
            <span className="font-bold text-emerald-400">
              {estReturn.toFixed(2)} SOL (+{estProfit.toFixed(2)} SOL)
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span>Your SOL balance</span>
          <span className={`font-mono font-semibold ${enoughBalance ? "text-white" : "text-rose-400"}`}>
            {solBalance.toFixed(4)} SOL
          </span>
        </div>

        {!enoughBalance ? (
          <div className="space-y-2.5">
            <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-200">
              You need at least <strong>{plan.costSol} SOL</strong> to activate {plan.name}. Min trading amount for this level is <strong>{plan.tradeSol} SOL</strong>.
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onGoDeposit();
              }}
              className="w-full rounded-full bg-[#246bfd] py-3 text-sm font-semibold text-white transition active:scale-[0.98]"
            >
              Deposit SOL
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleStart()}
            className="w-full rounded-full bg-[#246bfd] py-3 text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-60"
          >
            {busy ? "Activating AI Bot…" : `Confirm & Activate (${plan.costSol} SOL)`}
          </button>
        )}
      </div>
    </ModalShell>
  );
}
