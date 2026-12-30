#!/usr/bin/env node
// One mood board image for a brand direction, with Nano Banana 3 (Gemini API).
//
//   node scripts/board.mjs --prompt "..." --out board-a.png [--ratio 4:3] [--size 1K|2K]
//
// Needs GEMINI_API_KEY (https://aistudio.google.com/apikey, image calls need billing on).
// About $0.034 per 1K image, $0.05 at 2K (Google pricing, checked 29.12.2026). Prints the real cost.
// If the nano-banano-pro skill is installed you can use its scripts/generate.mjs instead; the result is the same.
import * as fs from "node:fs";

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const prompt = opt("--prompt"), out = opt("--out", "board.png"), ratio = opt("--ratio", "4:3"), size = opt("--size", "1K");
const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
if (!prompt) { console.log('Usage: node scripts/board.mjs --prompt "..." --out board-a.png [--ratio 4:3] [--size 1K]'); process.exit(1); }
if (!key) { console.log("No GEMINI_API_KEY. Get a key at https://aistudio.google.com/apikey and set it, or skip the boards: the directions page works without pictures."); process.exit(2); }

const body = {
  model: "gemini-nano-banana-3",
  input: prompt,
  response_format: { type: "image", mime_type: "image/png", image_size: size, aspect_ratio: ratio },
  generation_config: { thinking_level: "medium" },
};
let json;
for (let attempt = 1; ; attempt++) {
  const res = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(300000),
  });
  json = await res.json().catch(() => ({}));
  if (res.ok) break;
  if ([429, 500, 503].includes(res.status) && attempt < 4) { await new Promise((r) => setTimeout(r, 4000 * attempt)); continue; }
  const hint = res.status === 403 ? " (the key has no billing: image models have no free tier)" : res.status === 402 ? " (prepaid credit used up)" : "";
  console.error(`Nano Banana 3 error ${res.status}${hint}: ${JSON.stringify(json.error || json).slice(0, 300)}`);
  process.exit(1);
}
let img = null;
const walk = (o) => { if (!o || typeof o !== "object" || img) return; if (o.type === "thought") return; if (o.type === "image" && o.data) { img = o.data; return; } for (const v of Object.values(o)) walk(v); };
walk(json.steps || json.outputs || json);
if (!img) { console.error("No image came back. Try again or change the prompt."); process.exit(1); }
fs.writeFileSync(out, Buffer.from(img, "base64"));
const u = json.usage || {};
const imgTok = (u.output_tokens_by_modality || []).find((m) => m.modality === "image")?.tokens ?? u.total_output_tokens ?? 0;
const other = (u.total_output_tokens || 0) - imgTok + (u.total_thought_tokens || 0);
const cost = ((u.total_input_tokens || 0) * 1.5 + other * 7.5 + imgTok * 30) / 1e6;
console.log(`saved ${out}${cost ? `  (about $${cost.toFixed(3)})` : ""}`);
