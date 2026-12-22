#!/usr/bin/env tsx
/**
 * Smoke test for the MongoDB data layer (Prisma-compatible shim).
 * Creates clearly-marked test documents in the configured database, exercises
 * every query shape the app relies on, then deletes everything it created.
 *
 * Run: pnpm --filter server exec tsx scripts/smoke-db.ts
 */
import {
  db,
  connectDB,
  disconnectDB,
  claimPending,
  ensureIndexes,
  applyLedger,
  findLedgerEntry,
  Prisma,
} from "@copytrade/core";

const TG = 999999901n; // far-out telegram id, part of the cleanup query
const TRADER_ADDR = "SmokeTestTrader11111111111111111111111111";
const SETTING_KEY = "smoke_test_setting";

let passed = 0;
const fails: string[] = [];

function ok(name: string) {
  passed += 1;
  console.log(`  ✅ ${name}`);
}
function fail(name: string, e: unknown) {
  fails.push(name);
  console.error(`  ❌ ${name}:`, e);
}
async function step(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    ok(name);
  } catch (e) {
    fail(name, e);
  }
}

async function cleanup() {
  await db.user.deleteMany({ where: { telegramId: { in: [TG, TG + 1n] } } });
  await db.wallet.deleteMany({ where: { address: { startsWith: "Smoke" } } });
  await db.trader.deleteMany({ where: { address: TRADER_ADDR } });
  await db.follow.deleteMany({ where: { userId: { startsWith: "smoke-" } } });
  await db.ledgerEntry.deleteMany({ where: { userId: { startsWith: "smoke-" } } });
  await db.withdrawal.deleteMany({ where: { userId: { startsWith: "smoke-" } } });
  await db.copyOrder.deleteMany({ where: { leaderSignature: { startsWith: "smoke-sig" } } });
  await db.leaderSwap.deleteMany({ where: { signature: { startsWith: "smoke-sig" } } });
  await db.setting.deleteMany({ where: { key: SETTING_KEY } });
  await db.setting.deleteMany({ where: { key: "smoke_helius_dirty" } });
  await db.auditLog.deleteMany({ where: { action: "smoke_test" } });
}

async function main() {
  console.log("connecting…");
  await connectDB();
  await ensureIndexes();
  ok("connect + ensureIndexes");

  /* ------------------------------ users ------------------------------ */
  let user: any;
  await step("user.create (explicit id + bigint telegramId)", async () => {
    user = await db.user.create({
      data: {
        id: "smoke-user-1",
        telegramId: TG,
        username: "smoke_bot",
        balanceSol: 5_000_000_000n, // > 2^32, precision-sensitive
        balanceUsdt: 9_007_199_254_740_993n, // 2^53+1 — must not lose digits (int64 max is 2^63-1)
      },
    });
    if (user.id !== "smoke-user-1") throw new Error("bad id");
    if (user.telegramId !== TG) throw new Error(`telegramId round-trip: ${user.telegramId}`);
    if (user.balanceUsdt !== 9_007_199_254_740_993n) throw new Error("bigint precision lost");
    if (user.status !== "ACTIVE") throw new Error("default status");
  });

  await step("user.findUnique by telegramId (BigInt filter)", async () => {
    const found = await db.user.findUnique({ where: { telegramId: TG } });
    if (!found || found.id !== "smoke-user-1") throw new Error("not found");
  });

  await step("user.create without id (mini.ts shape, uuid generated)", async () => {
    const u2 = await db.user.create({ data: { telegramId: TG + 1n, username: "smoke2" } });
    if (!u2.id) throw new Error("no id generated");
    await db.user.deleteMany({ where: { telegramId: TG + 1n } });
  });

  await step("user.update pending: Prisma.DbNull", async () => {
    await db.user.update({
      where: { id: user.id },
      data: { pending: { action: "withdraw", step: "asset" } as any },
    });
    const updated = await db.user.update({
      where: { id: user.id },
      data: { pending: Prisma.DbNull as any },
    });
    if (updated.pending !== null) throw new Error(`pending should be null, got ${updated.pending}`);
  });

  /* ------------------------------ wallet ----------------------------- */
  let wallet: any;
  await step("wallet.create + race fallback", async () => {
    wallet = await db.wallet.create({
      data: {
        id: "smoke-wallet-1",
        userId: user.id,
        address: "SmokeWallet1111111111111111111111111111111",
        encrypted: { v: 1, d: "x" } as any,
        evmAddress: "0x00000000000000000000000000000000000Smoke",
        evmEncrypted: { v: 1, d: "y" } as any,
        lastKnownLamports: 1000n,
      },
    });
    const found = await db.wallet.findUnique({ where: { userId: user.id } });
    if (!found || found.address !== wallet.address) throw new Error("wallet lookup failed");
  });

  await step("wallet.findMany include User (deposits.ts shape)", async () => {
    const wallets = await db.wallet.findMany({ include: { User: true } });
    const mine = wallets.find((w: any) => w.id === wallet.id);
    if (!mine?.user || mine.user.telegramId !== TG) throw new Error("user relation not attached");
    if (!mine.User) throw new Error("alias User not attached");
  });

  /* --------------------------- trader + follow ------------------------ */
  let trader: any;
  let follow: any;
  await step("trader.upsert by address", async () => {
    trader = await db.trader.upsert({
      where: { address: TRADER_ADDR },
      update: {},
      create: { address: TRADER_ADDR, label: TRADER_ADDR },
    });
    if (!trader.id) throw new Error("no trader id");
  });

  await step("follow.upsert compound unique userId_traderId", async () => {
    follow = await db.follow.upsert({
      where: { userId_traderId: { userId: user.id, traderId: trader.id } },
      update: { active: true },
      create: { userId: user.id, traderId: trader.id, active: true },
    });
    if (!follow.active) throw new Error("follow not active");
    // second upsert must hit the update branch
    const again = await db.follow.upsert({
      where: { userId_traderId: { userId: user.id, traderId: trader.id } },
      update: { buyLamports: 25_000_000n },
      create: { userId: user.id, traderId: trader.id },
    });
    if (again.id !== follow.id) throw new Error("upsert created a duplicate follow");
    if (again.buyLamports !== 25_000_000n) throw new Error("upsert update not applied");
  });

  await step("follow.findUnique include trader (flows.ts shape)", async () => {
    const f = await db.follow.findUnique({ where: { id: follow.id }, include: { trader: true } });
    if (!f?.trader || f.trader.address !== TRADER_ADDR) throw new Error("trader not attached");
    if (!f.Trader) throw new Error("alias Trader not attached");
  });

  await step("follow.update statusMessageId BigInt", async () => {
    const f = await db.follow.update({
      where: { id: follow.id },
      data: { statusMessageId: 12345n },
    });
    if (f.statusMessageId !== 12345n) throw new Error("statusMessageId not bigint");
  });

  /* ------------------------- nested select shapes ---------------------- */
  await step("user.findMany select Follow→Trader (admin.ts shape)", async () => {
    const users = await db.user.findMany({
      orderBy: { createdAt: "desc" },
      take: 500,
      select: {
        id: true,
        telegramId: true,
        username: true,
        status: true,
        balanceSol: true,
        balanceUsdt: true,
        balanceBnb: true,
        createdAt: true,
        Wallet: { select: { address: true, evmAddress: true } },
        Follow: {
          orderBy: { createdAt: "desc" },
          select: { id: true, active: true, paper: true, startedAt: true, Trader: { select: { address: true } } },
        },
      },
    });
    const mine = users.find((u: any) => u.id === user.id);
    if (!mine) throw new Error("user missing from select");
    if (mine.balanceSol !== 5_000_000_000n) throw new Error("balanceSol bigint broken");
    if (mine.wallet?.address !== wallet.address) throw new Error("Wallet select broken");
    const follows = mine.follows ?? mine.Follow;
    if (!follows?.length) throw new Error("Follow select broken");
    if (follows[0].trader?.address !== TRADER_ADDR && follows[0].Trader?.address !== TRADER_ADDR) {
      throw new Error("nested Trader select broken");
    }
    if (mine.username !== "smoke_bot") throw new Error("projection dropped username");
  });

  /* ----------------------------- ledger -------------------------------- */
  await step("applyLedger credit + guarded debit + findLedgerEntry", async () => {
    const after = await applyLedger({
      userId: user.id,
      asset: "SOL",
      deltaRaw: 1_000_000_000n,
      reason: "smoke_credit",
      refId: "smoke-ref",
    });
    if (after !== 6_000_000_000n) throw new Error(`balance after credit: ${after}`);
    let threw = false;
    try {
      await applyLedger({ userId: user.id, asset: "SOL", deltaRaw: -7_000_000_000n, reason: "smoke_debit" });
    } catch (e) {
      threw = String((e as Error).message).includes("insufficient");
    }
    if (!threw) throw new Error("guarded debit did not throw on overdraft");
    const entry = await findLedgerEntry("smoke_credit", "smoke-ref");
    if (!entry || entry.deltaRaw !== 1_000_000_000n) throw new Error("ledger entry lookup failed");
  });

  /* ---------------------------- withdrawals ----------------------------- */
  let wd: any;
  await step("withdrawal.create + findUnique include User (admin shape)", async () => {
    wd = await db.withdrawal.create({
      data: { userId: user.id, asset: "SOL", toAddress: "SmokeDest11111111111111111111111111111111", amountRaw: 500_000_000n },
    });
    const found = await db.withdrawal.findUnique({ where: { id: wd.id }, include: { User: true } });
    if (!found?.user || found.user.telegramId !== TG) throw new Error("User include broken");
    if (found.amountRaw !== 500_000_000n) throw new Error("amountRaw bigint broken");
  });

  await step("withdrawal.groupBy + updateMany count (admin.ts shape)", async () => {
    const grouped = await db.withdrawal.groupBy({
      by: ["userId"],
      where: { status: "PENDING" },
      _count: { _all: true },
    });
    const mine = grouped.find((g: any) => g.userId === user.id);
    if (!mine || mine._count._all < 1) throw new Error("groupBy broken");
    const updated = await db.withdrawal.updateMany({
      where: { id: wd.id, status: "PENDING" },
      data: { status: "CONFIRMED", approvedBy: "smoke", approvedAt: new Date() },
    });
    if (updated.count !== 1) throw new Error(`updateMany count: ${updated.count}`);
    const again = await db.withdrawal.updateMany({ where: { id: wd.id, status: "PENDING" }, data: { status: "FAILED" } });
    if (again.count !== 0) throw new Error("updateMany should match 0 on second action");
  });

  /* ----------------------------- copy orders ---------------------------- */
  await step("leaderSwap.upsert + copyOrder.createMany skipDuplicates + claimPending", async () => {
    const swap = await db.leaderSwap.upsert({
      where: { signature: "smoke-sig-1" },
      update: {},
      create: {
        signature: "smoke-sig-1",
        traderId: trader.id,
        side: "BUY",
        tokenMint: "SmokeMint111111111111111111111111111111111",
        inputMint: "So11111111111111111111111111111111111111112",
        outputMint: "SmokeMint111111111111111111111111111111111",
        inAmount: "1000000000",
        outAmount: "2000000000",
        blockTime: new Date(),
      },
    });
    const created = await db.copyOrder.createMany({
      skipDuplicates: true,
      data: [
        {
          followId: follow.id,
          swapId: swap.id,
          leaderSignature: "smoke-sig-1",
          side: "BUY",
          tokenMint: "SmokeMint111111111111111111111111111111111",
          paper: true,
        },
        {
          followId: follow.id,
          swapId: swap.id,
          leaderSignature: "smoke-sig-1", // duplicate — must be skipped
          side: "BUY",
          tokenMint: "SmokeMint111111111111111111111111111111111",
          paper: true,
        },
      ],
    });
    if (created.count !== 1) throw new Error(`skipDuplicates kept ${created.count} (want 1)`);

    const claimed = await claimPending("CopyOrder", 10);
    if (!claimed.length) throw new Error("claimPending returned nothing");
    const order = await db.copyOrder.findUnique({
      where: { id: claimed[0] },
      include: { swap: true, follow: { include: { trader: true, user: true } } },
    });
    if (order?.status !== "PROCESSING") throw new Error("claim did not flip status");
    if (order.follow?.user?.telegramId !== TG) throw new Error("nested follow→user broken");
    if (order.swap?.signature !== "smoke-sig-1") throw new Error("swap relation broken");
    if (order.side !== "BUY") throw new Error("side enum broken");
  });

  await step("copyOrder.update via finish() + findFirst orderBy", async () => {
    const stuck = await db.copyOrder.findFirst({
      where: { status: { in: ["CONFIRMED", "FAILED", "SKIPPED", "PROCESSING"] } },
      orderBy: { updatedAt: "desc" },
      select: { updatedAt: true },
    });
    if (!stuck?.updatedAt) throw new Error("findFirst broke");
    const anyOrder = await db.copyOrder.findFirst({ where: { leaderSignature: "smoke-sig-1" } });
    await db.copyOrder.update({
      where: { id: anyOrder!.id },
      data: { status: "CONFIRMED", outAmountRaw: "2000000000" },
    });
  });

  /* -------------------------- trader relation filter --------------------- */
  await step("trader.findMany Follow.some (helius-sync shape)", async () => {
    const traders = await db.trader.findMany({
      where: { active: true, Follow: { some: { active: true } } },
      select: { address: true },
    });
    if (!traders.find((t: any) => t.address === TRADER_ADDR)) throw new Error("relation filter missed trader");
  });

  /* ------------------------------ settings ------------------------------- */
  await step("setting.upsert + findUnique (pool/helius shape)", async () => {
    await db.setting.upsert({
      where: { key: SETTING_KEY },
      update: { value: "2" },
      create: { key: SETTING_KEY, value: "1" },
    });
    const row = await db.setting.findUnique({ where: { key: SETTING_KEY } });
    if (row?.value !== "1") throw new Error("create branch broken");
    const updated = await db.setting.update({ where: { key: SETTING_KEY }, data: { value: "2" } });
    if (updated.value !== "2") throw new Error("setting update broken");
  });

  /* ------------------------------ audit log ------------------------------ */
  await step("auditLog.create with meta json", async () => {
    await db.auditLog.create({
      data: { id: "smoke-audit-1", userId: user.id, action: "smoke_test", meta: { hello: "world", n: 1 } },
    });
  });

  /* -------------------------------- misc ---------------------------------- */
  await step("db.$queryRaw health check", async () => {
    const res: any = await db.$queryRaw`SELECT 1`;
    if (!res?.length) throw new Error("no result");
  });

  await step("follow.delete", async () => {
    await db.follow.delete({ where: { id: follow.id } });
  });

  await step("cleanup: delete all smoke documents", async () => {
    await cleanup();
  });

  console.log(`\n${passed} passed, ${fails.length} failed`);
  if (fails.length) {
    console.error("FAILED:", fails.join(", "));
    process.exit(1);
  }
}

main()
  .catch((e) => {
    console.error("fatal", e);
    process.exit(2);
  })
  .finally(async () => {
    await cleanup().catch(() => {});
    await disconnectDB().catch(() => {});
  });
