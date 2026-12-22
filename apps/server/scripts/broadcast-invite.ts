import { Api } from "grammy";
import mongoose from "mongoose";

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const MONGODB_URI = process.env.MONGODB_URI;
const MONGODB_DB_NAME = process.env.MONGODB_DB_NAME || "prime-bot";
const MINI_APP_URL = (process.env.MINI_APP_URL || process.env.PUBLIC_WEB_URL || "").trim();
const DRY_RUN = process.argv.includes("--dry-run");
const SOURCE_DBS = (process.env.BROADCAST_SOURCE_DBS || "mirrorbot,prime-bot,copytrade")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

if (!BOT_TOKEN) throw new Error("TELEGRAM_BOT_TOKEN is not set");
if (!MONGODB_URI) throw new Error("MONGODB_URI is not set");

const api = new Api(BOT_TOKEN);

const text =
  `🚀 <b>QuantProFX is live</b>\n\n` +
  `Automate your trading with our <b>AI Trading Bot</b> and copy top traders in one mini app.\n\n` +
  `• AI bots: 0.5 SOL activation, min trade from 2–5 SOL by level\n` +
  `• Copytrade & real-time portfolio tracking\n` +
  `• Secure deposits/withdrawals inside the app\n\n` +
  `Tap below to launch and start trading.`;

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function collectTelegramIds() {
  const conn = await mongoose.connect(MONGODB_URI!, { serverSelectionTimeoutMS: 15000, dbName: MONGODB_DB_NAME });
  const ids = new Map<string, string | null>();
  for (const name of SOURCE_DBS) {
    const db = conn.connection.useDb(name, { useCache: true });
    const docs = await db.db
      .collection("users")
      .find({ status: { $ne: "FROZEN" } }, { projection: { telegramId: 1, username: 1 } })
      .toArray();
    for (const d of docs) {
      const id = String(d.telegramId ?? "");
      if (!/^\d+$/.test(id)) continue;
      if (!ids.has(id)) ids.set(id, typeof d.username === "string" ? d.username : null);
    }
    console.log(`[broadcast] source ${name}: ${docs.length} users`);
  }
  await mongoose.disconnect();
  return ids;
}

async function main() {
  const ids = await collectTelegramIds();
  console.log(`[broadcast] unique recipients: ${ids.size}`);
  console.log(`[broadcast] dryRun=${DRY_RUN} sources=${SOURCE_DBS.join(",")}`);

  if (DRY_RUN) {
    for (const [id, username] of [...ids.entries()].slice(0, 10)) {
      console.log(`  - ${id}${username ? ` (@${username})` : ""}`);
    }
    return;
  }

  let ok = 0;
  let fail = 0;
  for (const [id] of ids) {
    try {
      await api.sendMessage(Number(id), text, {
        parse_mode: "HTML",
        link_preview_options: { is_disabled: true },
        reply_markup: MINI_APP_URL
          ? {
              inline_keyboard: [[{ text: "🚀 Launch QuantProFX", url: MINI_APP_URL.startsWith("https://") ? MINI_APP_URL : MINI_APP_URL }]],
            }
          : undefined,
      });
      ok++;
      if (ok % 10 === 0) console.log(`[broadcast] sent ${ok}/${ids.size}`);
    } catch (e: any) {
      fail++;
      const msg = e?.description || e?.message || String(e);
      console.error(`[broadcast] failed ${id}: ${msg}`);
    }
    await sleep(80); // ~12 msgs/sec max, gentle on limits
  }
  console.log(`[broadcast] done ok=${ok} fail=${fail} total=${ids.size}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
