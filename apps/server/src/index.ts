import express from "express";
import cors from "cors";
import { connectDB, ensureIndexes } from "@copytrade/core";
import { startLoops } from "./worker/loops";
import { initBot, ensureWebhook } from "./bot";
import { telegramWebhook } from "./routes/telegram";
import { heliusRouter } from "./routes/helius";
import { miniRouter } from "./routes/mini";
import { adminRouter } from "./routes/admin";
import { healthRouter } from "./routes/health";

export const app = express();

// CORS: only the frontend origin(s) may call from a browser (the Telegram mini
// app loads from the web_app URL's origin). Admin calls are server-to-server.
const origins = (process.env.CORS_ORIGIN ?? "*")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
app.use(cors({ origin: origins.length ? origins : "*" }));
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => {
  res.type("text/plain").send("ok");
});

// Health / metrics (no auth — for uptime monitors, Prometheus).
app.use(healthRouter);

// Telegram updates (grammY webhook; secret token verified by the adapter).
app.post("/telegram", telegramWebhook);

// Helius enhanced webhook (trader activity → pending copy orders).
app.use(heliusRouter);

// Telegram Mini App data.
app.use(miniRouter);

// Admin API (basic auth enforced by the router).
app.use(adminRouter);

const port = Number(process.env.PORT ?? 3001);

// Fail fast on a bad MONGODB_URI instead of serving 500s from every route.
connectDB()
  .then(() => ensureIndexes())
  .then(() => console.log("database ready"))
  .catch((e) => {
    console.error("[db] connection failed", e);
    process.exit(1);
  });

app.listen(port, () => console.log(`server listening on :${port}`));

// Register the Telegram webhook on boot (idempotent) so we don't depend on a
// manual `set-webhook` run after each deploy. Failures are logged, not fatal.
// TELEGRAM_BOT_DISABLED=1 skips bot startup entirely — useful locally when the
// deployed server owns the same bot token (Telegram allows one mode per token).
const botDisabled = process.env.TELEGRAM_BOT_DISABLED === "1";
if (botDisabled) {
  console.warn("[bot] TELEGRAM_BOT_DISABLED=1 — bot startup skipped");
} else {
  initBot().catch((e) => console.error("[bot] init failed", e));
}

// Watchdog: re-assert the webhook if Telegram's copy is missing or stale. A
// lost registration once silenced the bot until a redeploy; this self-heals
// within one interval. Set WEBHOOK_WATCH_MS=0 to disable.
const webhookWatchMs = Number(process.env.WEBHOOK_WATCH_MS ?? 5 * 60 * 1000);
if (!botDisabled && webhookWatchMs > 0) {
  setInterval(() => {
    ensureWebhook().catch((e) => console.error("[bot] webhook watch failed", e));
  }, webhookWatchMs);
  console.log(`webhook watchdog every ${webhookWatchMs / 1000}s`);
}

startLoops();

function startKeepAlive() {
  // Pings this service's public /health URL to prevent idle spin-down (e.g. Render free).
  // A self-ping can't wake an already-stopped machine — use an external uptime monitor
  // for that, and on Fly keep min_machines_running=1 / auto_stop_machines="off".
  const base =
    process.env.KEEPALIVE_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    process.env.PUBLIC_BASE_URL ||
    "";
  const selfUrl = base.replace(/\/+$/, "");
  const keepaliveMs = Number(process.env.WORKER_KEEPALIVE_MS ?? 10 * 60 * 1000);
  if (!selfUrl || keepaliveMs <= 0) return;

  const ping = async () => {
    try {
      const res = await fetch(`${selfUrl}/health`, { signal: AbortSignal.timeout(10_000) });
      if (!res.ok) console.warn(`[keepalive] ping ${res.status} ${selfUrl}/health`);
    } catch (e) {
      console.error("[keepalive] ping failed", e);
    }
  };

  void ping();
  setInterval(() => void ping(), keepaliveMs);
  console.log(`[keepalive] pinging ${selfUrl}/health every ${keepaliveMs / 1000}s`);
}

startKeepAlive();
