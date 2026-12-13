// ink-read: the game's line to Claude when it runs outside a Claude artifact.
// The player's browser sends a prompt and up to 3 PNG drawings; this function checks who
// they are, takes one call from their daily allowance, asks Claude, and returns the text.
// The Anthropic key lives in a Supabase secret and never reaches the browser.
import { createClient } from "npm:@supabase/supabase-js@2";

const MODELS: Record<string, string> = {
  quick: Deno.env.get("MODEL_QUICK") ?? "claude-haiku-5-5",
  default: Deno.env.get("MODEL_DEFAULT") ?? "claude-sonnet-5-5",
  complex: Deno.env.get("MODEL_COMPLEX") ?? "claude-sonnet-5-5",
  best: Deno.env.get("MODEL_BEST") ?? "claude-opus-5-5",
};
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
// The usual name is ANTHROPIC_API_KEY; failing that, use any secret whose value is an Anthropic key.
let keyName = "";
const apiKey = () => {
  for (const n of ["ANTHROPIC_API_KEY", "ANTHROPIC_KEY", "CLAUDE_API_KEY"]) {
    const v = Deno.env.get(n); if (v) { keyName = n; return v.trim(); }
  }
  for (const [n, v] of Object.entries(Deno.env.toObject())) {
    if (typeof v === "string" && v.trim().startsWith("sk-ant-")) { keyName = n; return v.trim(); }
  }
  return "";
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  // health check: says whether the key is set, never what it is
  if (req.method === "GET") { const k = apiKey(); console.log("key from", keyName || "none"); return reply({ ok: true, keySet: k.length > 0 }); }
  if (req.method !== "POST") return reply({ error: "method" }, 405);
  try {
    const sb = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } },
    );
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return reply({ error: "not signed in" }, 401);

    const body = await req.json().catch(() => null);
    const prompt = body?.prompt, images = body?.images ?? [], tier = body?.tier ?? "default";
    if (typeof prompt !== "string" || !prompt || prompt.length > 30000) return reply({ error: "bad prompt" }, 400);
    if (!Array.isArray(images) || images.length > 3 ||
        images.some((b: unknown) => typeof b !== "string" || (b as string).length > 2_000_000)) {
      return reply({ error: "bad images" }, 400);
    }

    const { data: allowed, error } = await sb.rpc("take_ai_call");
    if (error) return reply({ error: "usage check failed" }, 500);
    if (!allowed) return reply({ error: "The ink spring is resting. Try again tomorrow." }, 429);

    const key = apiKey();
    if (!key) { console.error("no Anthropic key among secrets:", Object.keys(Deno.env.toObject()).filter((n) => !n.startsWith("SUPABASE_")).join(", ")); return reply({ error: "no Anthropic key set" }, 500); }
    const content = [
      ...images.map((data: string) => ({ type: "image", source: { type: "base64", media_type: "image/png", data } })),
      { type: "text", text: prompt },
    ];
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model: MODELS[tier] ?? MODELS.default,
        max_tokens: Math.min(8000, Math.max(256, Number(body?.max) || (body?.json ? 6000 : 1500))),
        messages: [{ role: "user", content }],
      }),
    });
    if (!r.ok) {
      console.error("anthropic", r.status, (await r.text()).slice(0, 500));
      return reply({ error: "claude " + r.status }, 502);
    }
    const out = await r.json();
    const text = (out.content ?? []).filter((c: { type: string }) => c.type === "text").map((c: { text: string }) => c.text).join("");
    return reply({ text });
  } catch (e) {
    console.error(e);
    return reply({ error: "failed" }, 500);
  }
});
