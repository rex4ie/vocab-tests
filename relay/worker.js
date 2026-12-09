// Telegram relay: the bot token and chat id live only in Worker secrets (BOT_TOKEN, CHAT_ID).
const ALLOWED = ["https://rex4ie.github.io", "http://localhost:8765"];
const METHODS = ["sendMessage", "sendDocument", "sendVoice"];

export default {
  async fetch(req, env) {
    const origin = req.headers.get("Origin") || "";
    const cors = {
      "Access-Control-Allow-Origin": ALLOWED.includes(origin) ? origin : ALLOWED[0],
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    const method = new URL(req.url).pathname.slice(1);
    if (req.method !== "POST" || !METHODS.includes(method) || !ALLOWED.includes(origin))
      return new Response(JSON.stringify({ ok: false, description: "Not allowed" }), { status: 403, headers: cors });
    if (+(req.headers.get("Content-Length") || 0) > 1_000_000)
      return new Response(JSON.stringify({ ok: false, description: "Too large" }), { status: 413, headers: cors });

    const form = await req.formData();
    const out = new FormData();
    out.set("chat_id", env.CHAT_ID);
    if (method === "sendMessage") out.set("text", String(form.get("text") || "").slice(0, 4096));
    else if (method === "sendVoice") out.set("voice", form.get("voice"));
    else out.set("document", form.get("document"));
    const tg = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, { method: "POST", body: out });
    return new Response(await tg.text(), { status: tg.status, headers: { ...cors, "Content-Type": "application/json" } });
  },
};
