import { webhookCallback } from "grammy";
import type { RequestHandler } from "express";
import { bot } from "../bot";

// The secret token is echoed back by Telegram on every update; grammY verifies it.
//
// Deliberately lazy: calling webhookCallback at import time would monkey-patch
// bot.start and make long-polling boots (local dev) throw. Created on the
// first inbound update instead — production never calls bot.start().
let handler: RequestHandler | null = null;

export const telegramWebhook: RequestHandler = (req, res, next) => {
  if (!handler) {
    handler = webhookCallback(bot, "express", {
      secretToken: process.env.TELEGRAM_WEBHOOK_SECRET,
    }) as RequestHandler;
  }
  return handler(req, res, next);
};
