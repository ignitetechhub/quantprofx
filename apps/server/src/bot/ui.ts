import { InlineKeyboard } from "grammy";
import { PublicKey } from "@solana/web3.js";

/** Escape user-controlled text before interpolating it into an HTML message. */
export const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Resolve the public URL of the Telegram Mini App (`/mini`).
 * Telegram web_app buttons require HTTPS; we also return HTTP links as a fallback for browser open.
 */
export function getMiniAppUrl(): { url: string; webApp: boolean } | null {
  const explicit = (
    process.env.MINI_APP_URL ||
    process.env.WEB_APP_URL ||
    process.env.PUBLIC_WEB_URL ||
    process.env.WEB_URL ||
    ""
  ).trim();
  const candidates: string[] = [];
  if (explicit) candidates.push(explicit);

  // CORS_ORIGIN may contain the web origin(s).
  if (process.env.CORS_ORIGIN) {
    for (const origin of process.env.CORS_ORIGIN.split(",")) {
      const trimmed = origin.trim().replace(/\/+$/, "");
      if (trimmed && trimmed !== "*") {
        candidates.push(trimmed.endsWith("/mini") ? trimmed : `${trimmed}/mini`);
      }
    }
  }

  // As a last resort, derive from PUBLIC_BASE_URL only when it clearly looks like a web URL.
  // (In split deploys PUBLIC_BASE_URL is usually the backend; MINI_APP_URL should be set.)
  const publicBase = (process.env.PUBLIC_WEB_BASE_URL || "").trim().replace(/\/+$/, "");
  if (publicBase) candidates.push(publicBase.endsWith("/mini") ? publicBase : `${publicBase}/mini`);

  for (const raw of candidates) {
    try {
      const u = new URL(raw);
      if (u.protocol === "https:") return { url: u.toString(), webApp: true };
      if (u.protocol === "http:") return { url: u.toString(), webApp: false };
    } catch {
      // ignore invalid URLs
    }
  }
  return null;
}

/**
 * Telegram deep link that launches the Mini App inside Telegram.
 * Use this for channel posts (web_app buttons are not allowed there); for private chats prefer web_app.
 */
export function getTelegramMiniAppUrl(botUsername?: string | null): string | null {
  const explicit = (process.env.TELEGRAM_MINI_APP_URL || "").trim();
  if (explicit) {
    try {
      const u = new URL(explicit);
      if (u.protocol === "https:" || u.protocol === "tg:") return u.toString();
    } catch {
      // ignore
    }
  }

  const username = (
    botUsername ||
    process.env.TELEGRAM_BOT_USERNAME ||
    process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ||
    "Quantprofxbot"
  )
    .trim()
    .replace(/^@/, "");
  if (!username) return null;
  const shortName = (process.env.TELEGRAM_MINI_APP_SHORT_NAME || "").trim().replace(/^\//, "");
  if (shortName) {
    const startapp = encodeURIComponent("promo");
    // https://t.me/<bot>/<short_name> opens a named Mini App registered in BotFather (/newapp).
    return `https://t.me/${username}/${shortName}?startapp=${startapp}`;
  }
  // Without a registered BotFather Mini App short name, /<short_name> fails with "Application not found".
  // Deep-link to @<bot> with ?start=promo so Telegram opens the bot and shows the Launch App button.
  return `https://t.me/${username}?start=promo`;
}

export function getSupportUrl(): string | null {
  const raw = (process.env.SUPPORT_URL || process.env.COMMUNITY_URL || "").trim();
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol === "https:" || u.protocol === "http:") return u.toString();
  } catch {
    // ignore
  }
  return null;
}

/** Main keyboard: Launch App first, then optional community/support link. */
export function startKeyboard() {
  const kb = new InlineKeyboard();
  const miniApp = getMiniAppUrl();
  const supportUrl = getSupportUrl();
  if (miniApp?.webApp) {
    kb.webApp("🚀 Launch App", miniApp.url);
  } else if (miniApp?.url) {
    kb.url("🚀 Open App", miniApp.url);
  } else {
    kb.text("🚀 Launch App (setup needed)", "app:missing");
  }
  if (supportUrl) {
    kb.row().url("💬 Community & Support", supportUrl);
  }
  return kb;
}

/** Single-button keyboard to open the Telegram Mini App. */
export function launchAppKeyboard(url: string, webApp = true) {
  return webApp ? new InlineKeyboard().webApp("🚀 Launch App", url) : new InlineKeyboard().url("🚀 Open App", url);
}

export function isAddress(s: string) {
  try {
    new PublicKey(s);
    return s.length >= 32;
  } catch {
    return false;
  }
}

export function followKeyboard(f: {
  id: string;
  active: boolean;
  paper: boolean;
  buyLamports: bigint;
  maxLamports: bigint;
  slippageBps: number;
}) {
  return new InlineKeyboard()
    .text(f.active ? "⏸ Pause" : "▶️ Start", `ct:toggle:${f.id}`)
    .row()
    .text(f.paper ? "💵 Enable live trading" : "🛑 Disable live trading", `ct:mode:${f.id}`);
}

export const tradingText = (address: string) =>
  `✅ <b>Copytrading address <code>${address}</code> is now live and copying trades!</b>`;
