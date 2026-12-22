import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { InlineKeyboard, InputFile } from "grammy";
import { db } from "@copytrade/core";
import { bot } from "./instance";
import { getSupportUrl, escapeHtml, getTelegramMiniAppUrl } from "./ui";

type Promo = { title: string; body: string; imagePrompt?: string };

const HERE = path.dirname(fileURLToPath(import.meta.url));
const LOGO_CANDIDATES = [
  path.resolve(HERE, "../../assets/Quantprofx Neon Trading Welcome Banner.png"),
  path.resolve(HERE, "../../../web/public/brand/Neon Q Trading Logo Icon.png"),
  path.resolve(HERE, "../../assets/Neon Q Trading Logo Icon.png"),
  path.resolve(process.cwd(), "apps/web/public/brand/Neon Q Trading Logo Icon.png"),
  path.resolve(process.cwd(), "apps/server/assets/Quantprofx Neon Trading Welcome Banner.png"),
];

const FALLBACK_PROMOS: Promo[] = [
  {
    title: "🚀 Trade smarter with Quantprofx",
    body:
      "Open the Mini App to create your wallet, deposit funds, and start copytrading top performers in minutes.\n\n" +
      "• Custodial wallet setup inside Telegram\n" +
      "• Real-time copytrading\n" +
      "• AI trading plans\n" +
      "• Portfolio & activity tracking",
  },
  {
    title: "📈 Copytrading is live on Quantprofx",
    body:
      "Pick a trader, set your size, and let Quantprofx mirror trades automatically.\n\n" +
      "You stay in control from the Mini App — pause, resume, or adjust anytime.",
  },
  {
    title: "🤖 AI Trading plans available",
    body:
      "Want a hands-off mode? Activate an AI trading plan from the Mini App and track performance from your portfolio.\n\n" +
      "Transparent activity. Simple setup. Built for Telegram.",
  },
  {
    title: "💼 Your Quantprofx wallet, inside Telegram",
    body:
      "Create your deposit wallet in the Mini App, fund it, and manage deposits/withdrawals with a clean flow.\n\n" +
      "No complicated setup — just launch the app and start.",
  },
  {
    title: "👥 Invite friends, grow together",
    body:
      "Share your referral link from the Mini App and earn rewards when your network trades.\n\n" +
      "Community-first trading since 2025.",
  },
];

function pickFallback(): Promo {
  const day = Math.floor(Date.now() / 86_400_000);
  return FALLBACK_PROMOS[day % FALLBACK_PROMOS.length];
}

function cleanText(s: unknown, max: number): string {
  return String(s ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

async function generatePromoWithOpenAI(): Promise<Promo | null> {
  const apiKey = (process.env.OPENAI_API_KEY || "").trim();
  if (!apiKey) return null;
  const model = (process.env.OPENAI_PROMO_MODEL || "gpt-4o-mini").trim();

  const themes = [
    "copytrading top traders",
    "AI trading plans",
    "easy wallet deposit and portfolio tracking",
    "referrals and community growth",
    "fast in-telegram trading experience",
  ];
  const theme = themes[Math.floor(Date.now() / 3_600_000) % themes.length];

  const prompt =
    `Write a short Telegram channel promo post for "Quantprofx", a crypto trading mini app inside Telegram. ` +
    `Focus on: ${theme}. ` +
    `Audience: crypto traders. Tone: confident, clear, not spammy. No financial guarantees, no "guaranteed profit". ` +
    `Mention the Mini App and include a clear CTA to open the app. Keep body under 700 characters. ` +
    `Return strict JSON: {"title":"...","body":"...","imagePrompt":"..."}. ` +
    `title should be catchy and may include 1 emoji. body should be plain text with short lines/bullets. ` +
    `imagePrompt should describe the scene/message for a promo visual (what the ad is about), short.`;

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.9,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: "You write concise, high-converting but honest product promo copy. Output JSON only." },
          { role: "user", content: prompt },
        ],
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      console.warn("[promo] OpenAI text generation failed:", res.status, await res.text().catch(() => ""));
      return null;
    }
    const data = (await res.json()) as any;
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) return null;
    const parsed = JSON.parse(content);
    const title = cleanText(parsed.title, 90);
    const body = String(parsed.body ?? "").trim().slice(0, 900);
    const imagePrompt = cleanText(parsed.imagePrompt, 400);
    if (!title || !body) return null;
    return { title, body, imagePrompt: imagePrompt || undefined };
  } catch (e) {
    console.warn("[promo] OpenAI text generation error:", e);
    return null;
  }
}

async function findLogoPath(): Promise<string | null> {
  for (const p of LOGO_CANDIDATES) {
    if (existsSync(p)) return p;
  }
  return null;
}

function buildImagePrompt(promo: Promo): string {
  const message = cleanText(promo.imagePrompt || promo.title, 220);
  return `Create a premium, eye-catching futuristic fintech and AI trading illustration in a vibrant neon cartoon-meets-3D digital art style.

Visual identity and art direction:
- Deep midnight navy / almost-black blue background.
- Glowing neon cyan, electric turquoise, royal blue, violet, and magenta color palette.
- High-quality 3D cartoon illustration with clean vector-like outlines.
- Strong luminous neon lighting, soft bloom effects, glossy surfaces, and vibrant reflections.
- Bold dark outlines with smooth gradients and dimensional highlights.
- Futuristic technology atmosphere inspired by AI, cryptocurrency, forex, stock markets, and algorithmic trading.
- Energetic, friendly, intelligent, professional, and approachable personality.
- High contrast between the bright foreground elements and dark background.

Mascot design:
Feature a cute, futuristic AI robot mascot with a smooth white and light-purple metallic body, oversized expressive digital face, glowing cyan eyes, rounded headphones, and a small illuminated antenna.
The robot should look friendly, confident, intelligent, and welcoming. Give it an engaging pose interacting with trading-related technology.

Trading elements:
Incorporate glowing candlestick charts, rising market graphs, digital trading screens, upward arrows, floating financial indicators, and subtle futuristic interface elements.
Use cyan and turquoise for positive market movements, with purple and magenta accents for visual contrast.

Composition:
Create a visually balanced composition with the robot as the main focal point. Surround it with floating trading elements and dynamic neon energy trails. Use layered lighting, depth, and subtle shadows to make the illustration pop.

Typography:
Use bold, modern, futuristic sans-serif typography. Make the brand name highly visible, with white lettering transitioning into cyan, turquoise, and vibrant purple gradients. Typography should be clean, thick, sharp, and professionally integrated into the artwork.

Overall finish:
Premium fintech startup branding, polished digital illustration, ultra-detailed 3D cartoon rendering, vibrant neon glow, professional visual hierarchy, crisp edges, and high-resolution output.

Avoid photorealistic humans, dull colors, flat generic illustrations, cluttered layouts, excessive UI elements, and low-quality typography.

Brand name: Quantprofx
Main message: ${message}
Format: 1024x1024 square promotional image.

Use the provided logo image as the brand/logo reference. Incorporate the Quantprofx logo naturally into the composition (on a screen, badge, or hero branding) while keeping the full promo scene.`;
}

async function generatePromoImage(promo: Promo): Promise<Buffer | null> {
  const apiKey = (process.env.OPENAI_API_KEY || "").trim();
  if (!apiKey) return null;
  const model = (process.env.OPENAI_IMAGE_MODEL || "gpt-image-2").trim();
  const prompt = buildImagePrompt(promo);
  const logoPath = await findLogoPath();

  try {
    // Prefer image edit with logo reference when available (gpt-image-1 supports this).
    if (logoPath) {
      const logo = await fs.readFile(logoPath);
      const form = new FormData();
      form.append("model", model);
      form.append("prompt", prompt);
      form.append("size", "1024x1024");
      form.append("image", new Blob([logo], { type: "image/png" }), path.basename(logoPath));

      const res = await fetch("https://api.openai.com/v1/images/edits", {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}` },
        body: form,
        signal: AbortSignal.timeout(60_000),
      });
      if (res.ok) {
        const data = (await res.json()) as any;
        const b64 = data?.data?.[0]?.b64_json;
        if (typeof b64 === "string" && b64) return Buffer.from(b64, "base64");
      } else {
        console.warn("[promo] OpenAI image edit (logo ref) failed:", res.status, await res.text().catch(() => ""));
        // fall through to plain generation
      }
    }

    const res = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model, prompt, size: "1024x1024" }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) {
      console.warn("[promo] OpenAI image generation failed:", res.status, await res.text().catch(() => ""));
      return null;
    }
    const data = (await res.json()) as any;
    const b64 = data?.data?.[0]?.b64_json;
    if (typeof b64 === "string" && b64) return Buffer.from(b64, "base64");
    const url = data?.data?.[0]?.url;
    if (typeof url === "string" && url) {
      const img = await fetch(url, { signal: AbortSignal.timeout(20_000) });
      if (img.ok) return Buffer.from(await img.arrayBuffer());
    }
    return null;
  } catch (e) {
    console.warn("[promo] OpenAI image generation error:", e);
    return null;
  }
}

function buildCaption(promo: Promo): { html: string; appUrl?: string } {
  const supportUrl = getSupportUrl();
  const liveUsername = bot.isInited() ? bot.botInfo?.username : undefined;
  const appUrl = getTelegramMiniAppUrl(liveUsername);
  const lines = [`<b>${escapeHtml(promo.title)}</b>`, "", escapeHtml(promo.body)];
  if (supportUrl) lines.push("", `💬 Community: ${escapeHtml(supportUrl)}`);
  if (appUrl) lines.push("", `👇 Tap below to open the app.`);
  return { html: lines.join("\n"), appUrl: appUrl ?? undefined };
}

export async function postPromoToChannel(): Promise<{ ok: boolean; error?: string }> {
  const chatId = (process.env.TELEGRAM_CHANNEL_ID || "").trim();
  if (!chatId) return { ok: false, error: "TELEGRAM_CHANNEL_ID is not set" };

  const promo = (await generatePromoWithOpenAI()) ?? pickFallback();
  const { html, appUrl } = buildCaption(promo);
  // Channel posts can't use web_app buttons; use a t.me deep link that opens the Mini App inside Telegram.
  const reply_markup = appUrl ? new InlineKeyboard().url("🚀 Open App", appUrl) : undefined;

  const image = (process.env.OPENAI_API_KEY || "").trim() ? await generatePromoImage(promo) : null;
  try {
    if (image) {
      await bot.api.sendPhoto(chatId, new InputFile(image, "quantprofx-promo.png"), {
        caption: html,
        parse_mode: "HTML",
        reply_markup,
      });
    } else {
      await bot.api.sendMessage(chatId, html, {
        parse_mode: "HTML",
        link_preview_options: { is_disabled: true },
        reply_markup,
      });
    }
    return { ok: true };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[promo] channel post failed", e);
    if (image) {
      try {
        await bot.api.sendMessage(chatId, html, {
          parse_mode: "HTML",
          link_preview_options: { is_disabled: true },
          reply_markup,
        });
        return { ok: true };
      } catch (e2) {
        return { ok: false, error: e2 instanceof Error ? e2.message : String(e2) };
      }
    }
    return { ok: false, error: msg };
  }
}

let lastPromoAt = 0;

/** Called by the worker loop; posts at most once per PROMO_INTERVAL_MS. */
export async function maybePostScheduledPromo(): Promise<void> {
  const interval = Number(process.env.PROMO_INTERVAL_MS ?? 86_400_000);
  if (!interval || interval <= 0) return;
  const chatId = (process.env.TELEGRAM_CHANNEL_ID || "").trim();
  if (!chatId) return;

  const now = Date.now();
  if (now - lastPromoAt < interval) return;

  const since = new Date(now - interval);
  const recent = await db.auditLog.findFirst({
    where: { action: "channel_promo", createdAt: { gte: since } },
    orderBy: { createdAt: "desc" },
  });
  if (recent) {
    lastPromoAt = recent.createdAt.getTime();
    return;
  }

  const res = await postPromoToChannel();
  if (res.ok) {
    lastPromoAt = now;
    await db.auditLog.create({
      data: { action: "channel_promo", meta: { chatId, at: new Date(now).toISOString() } },
    });
    console.log("[promo] posted scheduled promo to", chatId);
  } else {
    console.warn("[promo] scheduled promo skipped:", res.error);
  }
}

/** Admin-only manual trigger from private chat. */
export function registerPromoCommands() {
  bot.command("promo", async (ctx) => {
    const adminId = (process.env.TELEGRAM_ADMIN_CHAT_ID || "").trim();
    const fromId = ctx.from?.id ? String(ctx.from.id) : "";
    if (!adminId || fromId !== adminId) {
      return ctx.reply("Not authorized.");
    }
    const chatId = (process.env.TELEGRAM_CHANNEL_ID || "").trim();
    if (!chatId) {
      return ctx.reply(
        "TELEGRAM_CHANNEL_ID is not set. Add the bot as an admin to the channel, then set TELEGRAM_CHANNEL_ID to the channel @username or numeric id (e.g. -1001234567890).",
      );
    }
    await ctx.reply("Generating and posting promo…");
    const res = await postPromoToChannel();
    if (res.ok) {
      await db.auditLog.create({
        data: { userId: ctx.user.id, action: "channel_promo_manual", meta: { chatId } },
      });
      return ctx.reply(`✅ Promo posted to ${chatId}.`);
    }
    return ctx.reply(`❌ Failed to post: ${res.error}`);
  });
}
