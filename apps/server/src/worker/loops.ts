import { db, claimPending, notifyAdmin } from "@copytrade/core";
import { processCopyOrder, refundBuy } from "./copy-orders";
import { checkDeposits } from "./deposits";
import { syncHeliusAddresses } from "./helius-sync";
import { maybePostScheduledPromo } from "../bot/promo";

/**
 * Claim up to `limit` PENDING rows by atomically flipping them to PROCESSING
 * (oldest first). MongoDB equivalent of the old `FOR UPDATE SKIP LOCKED` —
 * each findOneAndUpdate is atomic, so concurrent workers never double-claim.
 */
async function claim(table: "CopyOrder" | "Withdrawal", limit: number): Promise<string[]> {
  return claimPending(table, limit);
}

async function tick() {
  for (const id of await claim("CopyOrder", 10)) {
    processCopyOrder(id).catch((e) => console.error("order", id, e));
  }
  // Withdrawals are admin-only: they stay PENDING until an operator marks them
  // paid (or rejects them) from the admin panel. The server never signs them.
}

/**
 * Crash recovery: rows stuck in PROCESSING/SUBMITTED are never blindly retried.
 * If a txSignature exists, leave it for reconciliation; otherwise fail open
 * (a human decides) so we never buy twice.
 */
async function recoverStuck() {
  const cutoff = new Date(Date.now() - 5 * 60 * 1000);
  const stuck = await db.copyOrder.findMany({
    where: { status: "PROCESSING", txSignature: null, createdAt: { lt: cutoff } },
    include: { follow: { select: { userId: true } } },
  });
  // A live buy reserves cash before it ever reaches the chain; if it crashed in
  // that window nothing was broadcast, so give the reserved SOL back.
  for (const o of stuck) {
    if (!o.paper && o.side === "BUY") await refundBuy(o.id, o.follow.userId);
  }
  if (stuck.length) {
    await db.copyOrder.updateMany({
      where: { id: { in: stuck.map((o) => o.id) }, status: "PROCESSING" },
      data: { status: "FAILED", error: "stuck in PROCESSING without signature" },
    });
  }
  await db.withdrawal.updateMany({
    where: { status: "PROCESSING", txSignature: null, createdAt: { lt: cutoff } },
    data: { status: "FAILED", error: "stuck in PROCESSING without signature" },
  });
}

/** Start all recurring background loops. Call once on boot. */
export function startLoops() {
  const tickMs = Number(process.env.WORKER_TICK_MS ?? 500);
  const depositMs = Number(process.env.WORKER_DEPOSIT_MS ?? 20_000);
  const heliusSyncMs = Number(process.env.WORKER_HELIUS_SYNC_MS ?? 30_000);
  const promoMs = Math.max(60_000, Number(process.env.PROMO_INTERVAL_MS ?? 86_400_000));

  setInterval(() => tick().catch(console.error), tickMs);
  setInterval(() => checkDeposits().catch(console.error), depositMs);
  setInterval(() => syncHeliusAddresses().catch(console.error), heliusSyncMs);
  setInterval(() => recoverStuck().catch(console.error), 60_000);
  if (process.env.PROMO_INTERVAL_MS !== "0" && (process.env.TELEGRAM_CHANNEL_ID || "").trim()) {
    // Check periodically; maybePostScheduledPromo enforces the configured interval.
    setInterval(() => maybePostScheduledPromo().catch(console.error), Math.min(promoMs, 15 * 60_000));
    // Opportunistic boot check after startup settles.
    setTimeout(() => maybePostScheduledPromo().catch(console.error), 30_000);
    console.log("channel promo scheduler enabled");
  }

  process.on("unhandledRejection", (e) => {
    console.error("unhandledRejection", e);
    notifyAdmin(`⚠️ server unhandledRejection: ${String(e).slice(0, 300)}`);
  });

  console.log("background loops started");
}
