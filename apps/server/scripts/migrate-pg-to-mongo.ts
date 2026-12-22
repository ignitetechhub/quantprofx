/**
 * One-off PG → MongoDB data migration.
 *
 * Reads every table from the old Prisma/Postgres database (DATABASE_URL) and
 * upserts the rows into the MongoDB collections used by the mongoose shim.
 *
 * - Idempotent: upserts by `_id` (the original Prisma UUID / key), safe to re-run.
 * - BigInt columns are parsed from the driver's string output into JS bigint.
 * - Json columns are passed through as-is (pg returns parsed objects for jsonb).
 * - Runs parent tables before children so a partial run leaves valid references.
 *
 * Usage: pnpm --filter server migrate:pg
 * (or: dotenv -e ../../.env -- tsx scripts/migrate-pg-to-mongo.ts)
 */
import { Client } from "pg";
import { connectDB, disconnectDB, MONGOOSE_MODELS } from "@copytrade/core";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/* Read env from the repo-root .env (dotenv -e handles the normal path; this
 * fallback lets the script run standalone via tsx). */
function loadRootEnv(): void {
  const p = resolve(__dirname, "../../../.env");
  for (const line of readFileSync(p, "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
if (!process.env.DATABASE_URL || !process.env.MONGODB_URI) loadRootEnv();

const pgClient = new Client({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes("sslmode=require") ? { rejectUnauthorized: false } : false,
  connectionTimeoutMillis: 30_000,
  statement_timeout: 60_000,
});

/* Columns the driver returns as strings (bigint) that must become JS bigint. */
const BIGINT_COLS: Record<string, string[]> = {
  users: ["telegramId", "balanceBnb", "balanceSol", "balanceUsdt"],
  wallets: ["lastKnownLamports", "lastKnownUsdt", "lastKnownEvmNative"],
  follows: ["buyLamports", "maxLamports", "statusMessageId"],
  livepositions: ["costLamports"],
  paperpositions: ["costLamports"],
  withdrawals: ["amountRaw"],
  ledgerentries: ["deltaRaw", "balanceAfter"],
};

/* Map Prisma model name → { pg table, mongo model name, pk column }. */
const TABLES: { model: string; table: string; pk: string }[] = [
  { model: "User", table: "User", pk: "id" },
  { model: "Wallet", table: "Wallet", pk: "id" },
  { model: "Trader", table: "Trader", pk: "id" },
  { model: "Follow", table: "Follow", pk: "id" },
  { model: "LeaderSwap", table: "LeaderSwap", pk: "id" },
  { model: "CopyOrder", table: "CopyOrder", pk: "id" },
  { model: "LivePosition", table: "LivePosition", pk: "id" },
  { model: "PaperPosition", table: "PaperPosition", pk: "id" },
  { model: "Withdrawal", table: "Withdrawal", pk: "id" },
  { model: "LedgerEntry", table: "LedgerEntry", pk: "id" },
  { model: "Setting", table: "Setting", pk: "key" },
  { model: "AuditLog", table: "AuditLog", pk: "id" },
];

/* Prisma created tables with quoted PascalCase names. */
function quoteIdent(name: string): string {
  return `"${name}"`;
}

type Row = Record<string, unknown>;

function convertRow(table: string, pk: string, row: Row): { _id: string; doc: Row } {
  const doc: Row = { ...row };
  const id = String(row[pk]);
  delete doc[pk];
  for (const col of BIGINT_COLS[table.toLowerCase()] ?? []) {
    const v = doc[col];
    if (v !== null && v !== undefined) doc[col] = BigInt(v as string);
  }
  // jsonb comes back parsed; text json might not — best effort.
  for (const [k, v] of Object.entries(doc)) {
    if (typeof v === "string" && (k === "meta" || k === "encrypted" || k === "evmEncrypted" || k === "pending")) {
      if (v === "") continue;
      try {
        doc[k] = JSON.parse(v);
      } catch {
        /* leave as-is */
      }
    }
  }
  // Mongo can't store undefined; pg NULL already comes back as null.
  for (const k of Object.keys(doc)) if (doc[k] === undefined) doc[k] = null;
  return { _id: id, doc };
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL (Postgres) is not set");
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is not set");

  console.log("connecting to Postgres…");
  await pgClient.connect();
  console.log("connecting to MongoDB…");
  await connectDB();

  const total = { rows: 0, models: 0 };

  for (const { model, table, pk } of TABLES) {
    const Model = MONGOOSE_MODELS[model as keyof typeof MONGOOSE_MODELS];
    if (!Model) throw new Error(`mongoose model ${model} not registered`);

    // Quote identifiers — Prisma used PascalCase table names.
    const res = await pgClient.query(`SELECT * FROM ${quoteIdent(table)}`);
    const rows = res.rows;
    console.log(`${table}: ${rows.length} rows`);

    let count = 0;
    for (const row of rows) {
      const { _id, doc } = convertRow(table, pk, row);
      try {
        await Model.replaceOne({ _id }, { ...doc, _id }, { upsert: true });
        count += 1;
      } catch (e) {
        console.error(`  ✗ ${table} ${_id}: ${(e as Error).message}`);
      }
    }
    total.rows += count;
    total.models += 1;
    console.log(`  ✓ ${count}/${rows.length} upserted`);
  }

  console.log(`\ndone: ${total.rows} documents across ${total.models} models`);
  await disconnectDB();
  await pgClient.end();
}

main().catch(async (e) => {
  console.error("migration failed:", e);
  try {
    await pgClient.end();
  } catch {
    /* ignore */
  }
  process.exit(1);
});
