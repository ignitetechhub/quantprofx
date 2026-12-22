import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { InputFile } from "grammy";
import { bot, type Ctx } from "./instance";
import { db } from "@copytrade/core";
import { startKeyboard, launchAppKeyboard, getMiniAppUrl, getSupportUrl, escapeHtml } from "./ui";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WELCOME_BANNER = "Quantprofx Neon Trading Welcome Banner.png";

function localBrandImagePath(name: string): string | null {
  const candidates = [
    path.resolve(HERE, "../../assets", name),
    path.resolve(HERE, "../../../web/public/brand", name),
  ];
  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  return null;
}

function brandImageUrl(name: string): string | null {
  const miniApp = getMiniAppUrl();
  if (!miniApp) return null;
  try {
    const u = new URL(miniApp.url);
    // MINI_APP_URL may point at /mini; assets are served from web root.
    return `${u.protocol}//${u.host}/brand/${encodeURIComponent(name)}`;
  } catch {
    return null;
  }
}

async function replyWithBrandPhoto(ctx: Ctx, imageName: string, caption: string) {
  const replyMarkup = startKeyboard();
  const localPath = localBrandImagePath(imageName);
  if (localPath) {
    try {
      return await ctx.replyWithPhoto(new InputFile(localPath), {
        caption,
        parse_mode: "HTML",
        reply_markup: replyMarkup,
      });
    } catch (err) {
      console.error("[bot] replyWithPhoto (local) failed:", err);
    }
  }

  const photo = brandImageUrl(imageName);
  if (photo) {
    try {
      return await ctx.replyWithPhoto(photo, {
        caption,
        parse_mode: "HTML",
        reply_markup: replyMarkup,
      });
    } catch (err) {
      console.error("[bot] replyWithPhoto (url) failed:", photo, err);
    }
  }

  return ctx.reply(caption, {
    parse_mode: "HTML",
    reply_markup: replyMarkup,
  });
}

export const COMMANDS = [
  { command: "start", description: "Welcome & launch app" },
  { command: "app", description: "Open the trading Mini App" },
  { command: "community", description: "Community & updates" },
  { command: "support", description: "Support & help" },
  { command: "help", description: "How to use Quantprofx" },
  { command: "cancel", description: "Cancel current operation" },
];

function greeting(ctx: Ctx) {
  const u = ctx.from;
  if (u?.username) return `@${u.username}`;
  return escapeHtml(u?.first_name || "there");
}

async function recordReferralIfPresent(ctx: Ctx) {
  const match = typeof ctx.match === "string" ? ctx.match.trim() : "";
  if (!match.startsWith("ref_")) return;
  const referrerTelegramId = match.slice(4).trim();
  if (!/^\d+$/.test(referrerTelegramId)) return;
  if (ctx.from && referrerTelegramId === String(ctx.from.id)) return;

  const existing = await db.auditLog.findFirst({
    where: { userId: ctx.user.id, action: "referral_signup" },
  });
  if (existing) return;

  await db.auditLog.create({
    data: {
      userId: ctx.user.id,
      action: "referral_signup",
      meta: { referrerTelegramId, refereeTelegramId: ctx.from ? String(ctx.from.id) : null },
    },
  });
}

const GUIDE_TEXT =
  `🚀 <b>Welcome to Quantprofx</b>\n\n` +
  `Quantprofx community — active since 2025.\n` +
  `This bot is your community & support guide.\n\n` +
  `Use the <b>Launch App</b> button to open the Mini App where you can:\n` +
  `• Create your deposit wallet\n` +
  `• Deposit & manage funds\n` +
  `• Copy traders and run AI trading\n` +
  `• Track positions, activity & referrals\n\n` +
  `Need help? Tap <b>Community &amp; Support</b> or use /support.`;

bot.command("start", async (ctx) => {
  await recordReferralIfPresent(ctx).catch(() => {});
  const caption = `Hello ${greeting(ctx)}!\n\n${GUIDE_TEXT}`;
  return replyWithBrandPhoto(ctx, WELCOME_BANNER, caption);
});

bot.command("app", async (ctx) => {
  const miniApp = getMiniAppUrl();
  if (!miniApp) {
    return ctx.reply(
      "⚠️ Mini App link is not configured yet. Please contact support.",
      { parse_mode: "HTML", reply_markup: startKeyboard() },
    );
  }
  return ctx.reply(
    `📱 <b>Open Quantprofx Trading App</b>\n\nWallet creation, deposits, copytrading, and AI trading all happen inside the Mini App.` +
      (miniApp.webApp ? "" : "\n\n<i>Note: Telegram web-app buttons require HTTPS. Using a browser link for local/dev.</i>"),
    { parse_mode: "HTML", reply_markup: launchAppKeyboard(miniApp.url, miniApp.webApp) },
  );
});

async function sendCommunityCard(ctx: Ctx) {
  const supportUrl = getSupportUrl();
  const lines = [
    `💬 <b>Quantprofx Community</b>`,
    ``,
    `• Active since 2025 — welcome to the community.`,
    `• For trading, wallet setup, and deposits: open the Launch App.`,
    `• For help, reply here with your issue and an admin will assist.`,
  ];
  if (supportUrl) lines.push(`• Community: ${escapeHtml(supportUrl)}`);
  return replyWithBrandPhoto(ctx, WELCOME_BANNER, lines.join("\n"));
}

bot.command("support", sendCommunityCard);
bot.command("community", sendCommunityCard);

bot.command("help", (ctx) =>
  ctx.reply(
    "<b>How Quantprofx works</b>\n\n" +
      "1. Open the Mini App (Launch App).\n" +
      "2. Create your wallet inside the app.\n" +
      "3. Deposit supported funds.\n" +
      "4. Start copytrading or AI trading from the app.\n\n" +
      "<b>Bot commands</b>\n" +
      COMMANDS.map((c) => `/${c.command} — ${escapeHtml(c.description)}`).join("\n"),
    { parse_mode: "HTML", reply_markup: startKeyboard() },
  ));

bot.callbackQuery("app:missing", async (ctx) => {
  await ctx.answerCallbackQuery({ text: "Mini App link not configured. Set MINI_APP_URL (HTTPS)." , show_alert: true });
});

// Guide legacy actions to the Mini App (wallet creation & trading live in the app).
for (const cmd of ["wallet", "balance", "deposit", "withdraw", "copytrade"] as const) {
  bot.command(cmd, async (ctx) => {
    return ctx.reply(
      `📱 <b>Use the Launch App</b>\n\nWallet creation, deposits, withdrawals, and trading are handled inside the Mini App for security and real-time updates.`,
      { parse_mode: "HTML", reply_markup: startKeyboard() },
    );
  });
}
