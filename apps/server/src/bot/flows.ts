import { bot } from "./instance";
import { startKeyboard } from "./ui";

bot.command("cancel", async (ctx) => {
  return ctx.reply("Cancelled. Use the Launch App for wallet, deposits, copytrading, and AI trading.", {
    parse_mode: "HTML",
    reply_markup: startKeyboard(),
  });
});

// Any free-text message: keep the bot as a community/support guide.
bot.on("message:text", async (ctx, next) => {
  const text = ctx.message.text.trim();
  if (text.startsWith("/")) return next();
  return ctx.reply(
    "👋 I’m here for community & support.\n\nFor wallet creation, deposits, copytrading, and AI trading, please use the <b>Launch App</b> button.",
    { parse_mode: "HTML", reply_markup: startKeyboard() },
  );
});
