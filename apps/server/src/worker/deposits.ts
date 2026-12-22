import {
  db,
  getSolBalance,
  fmtSol,
  getUsdtBalanceRaw,
  getEvmNativeBalance,
  fmtUsdt,
  fmtEvmNative,
  applyLedger,
  findLedgerEntry,
  sweepWallet,
  notify,
  notifyAdmin,
  type SweepOutcome,
} from "@copytrade/core";

type Asset = "SOL" | "USDT" | "BNB";
type Credit = { asset: Asset; delta: bigint; balance: bigint };

const fmtAsset = (asset: Asset, raw: bigint) =>
  asset === "SOL" ? `${fmtSol(raw)} SOL` : asset === "USDT" ? `${fmtUsdt(raw)} USDT` : `${fmtEvmNative(raw)} BNB`;

let depositsInFlight = false;

/**
 * Poll each user's pass-through wallet for incoming funds. Any increase is
 * credited to the user's internal ledger, then swept into the operator's pooled
 * wallet. After the sweep the on-chain balance drops; the next tick just lowers
 * `lastKnown*` without crediting again.
 */
export async function checkDeposits() {
  if (depositsInFlight) return;
  depositsInFlight = true;
  try {
    await checkDepositsOnce();
  } finally {
    depositsInFlight = false;
  }
}

async function checkDepositsOnce() {
  const wallets = await db.wallet.findMany({ include: { User: true } }); // fine for hundreds; page for more
  for (const w of wallets) {
    const tg = w.user.telegramId;
    const credits: Credit[] = [];

    // Solana SOL
    try {
      const now = await getSolBalance(w.address);
      const old = w.lastKnownLamports;
      const delta = now - old;
      if (delta > 1_000_000n) {
        // > 0.001 SOL increase
        const refId = `deposit:${w.id}:SOL:${old.toString()}:${now.toString()}`;
        const existing = await findLedgerEntry("deposit", refId);
        if (existing) {
          await db.wallet.updateMany({ where: { id: w.id, lastKnownLamports: old }, data: { lastKnownLamports: now } });
        } else {
          // Claim this exact observation atomically so overlapping pollers can't double-credit.
          const claimed = await db.wallet.updateMany({
            where: { id: w.id, lastKnownLamports: old },
            data: { lastKnownLamports: now },
          });
          if (claimed.count === 0) continue;
          try {
            const balance = await applyLedger({ userId: w.userId, asset: "SOL", deltaRaw: delta, reason: "deposit", refId });
            credits.push({ asset: "SOL", delta, balance });
            await notify(tg, `📥 Deposit received: ${fmtSol(delta)} SOL\nBalance: <b>${fmtSol(balance)} SOL</b>`);
          } catch (e) {
            // Only roll back when credit failed; do not roll back after a successful credit.
            await db.wallet.updateMany({ where: { id: w.id, lastKnownLamports: now }, data: { lastKnownLamports: old } });
            throw e;
          }
        }
      } else if (now !== old) {
        await db.wallet.updateMany({ where: { id: w.id, lastKnownLamports: old }, data: { lastKnownLamports: now } });
      }
    } catch (e) {
      console.error("deposit sol", w.id, e);
    }

    if (w.evmAddress) {
      // BEP-20 USDT
      try {
        const usdt = await getUsdtBalanceRaw(w.evmAddress);
        const old = w.lastKnownUsdt;
        if (usdt > old) {
          const delta = usdt - old;
          const refId = `deposit:${w.id}:USDT:${old.toString()}:${usdt.toString()}`;
          const existing = await findLedgerEntry("deposit", refId);
          if (existing) {
            await db.wallet.updateMany({ where: { id: w.id, lastKnownUsdt: old }, data: { lastKnownUsdt: usdt } });
          } else {
            const claimed = await db.wallet.updateMany({ where: { id: w.id, lastKnownUsdt: old }, data: { lastKnownUsdt: usdt } });
            if (claimed.count === 0) continue;
            try {
              const balance = await applyLedger({ userId: w.userId, asset: "USDT", deltaRaw: delta, reason: "deposit", refId });
              credits.push({ asset: "USDT", delta, balance });
              await notify(tg, `📥 Deposit received: ${fmtUsdt(delta)} USDT\nBalance: <b>${fmtUsdt(balance)} USDT</b>`);
            } catch (e) {
              await db.wallet.updateMany({ where: { id: w.id, lastKnownUsdt: usdt }, data: { lastKnownUsdt: old } });
              throw e;
            }
          }
        } else if (usdt !== old) {
          await db.wallet.updateMany({ where: { id: w.id, lastKnownUsdt: old }, data: { lastKnownUsdt: usdt } });
        }
      } catch (e) {
        console.error("deposit usdt", w.id, e);
      }

      // Native BNB (used for gas)
      try {
        const bnb = await getEvmNativeBalance(w.evmAddress);
        const old = w.lastKnownEvmNative;
        if (bnb > old) {
          const delta = bnb - old;
          const refId = `deposit:${w.id}:BNB:${old.toString()}:${bnb.toString()}`;
          const existing = await findLedgerEntry("deposit", refId);
          if (existing) {
            await db.wallet.updateMany({ where: { id: w.id, lastKnownEvmNative: old }, data: { lastKnownEvmNative: bnb } });
          } else {
            const claimed = await db.wallet.updateMany({ where: { id: w.id, lastKnownEvmNative: old }, data: { lastKnownEvmNative: bnb } });
            if (claimed.count === 0) continue;
            try {
              const balance = await applyLedger({ userId: w.userId, asset: "BNB", deltaRaw: delta, reason: "deposit", refId });
              credits.push({ asset: "BNB", delta, balance });
              await notify(tg, `⛽ Deposit received: ${fmtEvmNative(delta)} BNB (gas)\nBalance: <b>${fmtEvmNative(balance)} BNB</b>`);
            } catch (e) {
              await db.wallet.updateMany({ where: { id: w.id, lastKnownEvmNative: bnb }, data: { lastKnownEvmNative: old } });
              throw e;
            }
          }
        } else if (bnb !== old) {
          await db.wallet.updateMany({ where: { id: w.id, lastKnownEvmNative: old }, data: { lastKnownEvmNative: bnb } });
        }
      } catch (e) {
        console.error("deposit bnb", w.id, e);
      }
    }

    if (credits.length === 0) continue;

    const outcome = await sweepDeposit(w);
    await notifyAdmin(adminMessage(w.user.username, tg, credits, w.address, outcome));
  }
}

async function sweepDeposit(w: {
  address: string;
  encrypted: unknown;
  evmAddress: string | null;
  evmEncrypted: unknown | null;
}): Promise<SweepOutcome> {
  try {
    return await sweepWallet(w);
  } catch (e) {
    console.error("sweep", w.address, e);
    return { swept: [], errors: [String((e as Error).message).slice(0, 120)] };
  }
}

function adminMessage(
  username: string | null,
  tg: bigint,
  credits: Credit[],
  wallet: string,
  outcome: SweepOutcome,
): string {
  const who = username ? `@${username}` : `tg:${tg}`;
  const lines = credits.map((c) => `• +${fmtAsset(c.asset, c.delta)} → balance ${fmtAsset(c.asset, c.balance)}`);
  let sweep: string;
  if (outcome.skipped === "no-operator-address") sweep = "⚠️ not swept — no OPERATOR address set";
  else if (outcome.skipped === "disabled") sweep = "⚠️ not swept — SWEEP_DEPOSITS is off";
  else if (outcome.swept.length === 0 && outcome.errors.length === 0) sweep = "nothing to sweep";
  else {
    const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;
    sweep =
      (outcome.swept.length
        ? `swept ${outcome.swept.map((s) => `${fmtAsset(s.asset, s.amountRaw)}→${short(s.to)}`).join(", ")} ✅`
        : "") + (outcome.errors.length ? `\n⚠️ sweep errors: ${outcome.errors.join("; ")}` : "");
  }
  return (
    `📥 <b>Deposit</b>\n${who}\n<code>${wallet}</code>\n` +
    `${lines.join("\n")}\n${sweep}`
  );
}
