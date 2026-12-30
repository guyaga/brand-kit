// One-page HTML previews: a brand (to approve or fix) and a set of 2-3 directions (to choose from).
// Images are embedded, so the page is one file that can be opened or sent as is.
import * as fs from "node:fs";
import * as path from "node:path";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const MIME = { ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".ico": "image/x-icon", ".gif": "image/gif" };

function fileFor(value, baseDir) {
  if (typeof value !== "string" || !value || /^https?:/.test(value)) return null;
  const tries = path.isAbsolute(value) ? [value] : [path.join(baseDir, value), path.join(baseDir, "assets", value.replace(/^assets[\\/]/, ""))];
  return tries.find((p) => fs.existsSync(p)) || null;
}
function dataUri(value, baseDir) {
  const f = fileFor(value, baseDir);
  if (!f) return null;
  return `data:${MIME[path.extname(f).toLowerCase()] || "application/octet-stream"};base64,${fs.readFileSync(f).toString("base64")}`;
}
const lum = (h) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
const contrast = (a, b) => { try { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); } catch { return 0; } };
const inkOn = (bg) => (contrast("#FFFFFF", bg) >= contrast("#111111", bg) ? "#FFFFFF" : "#111111");

function fontLink(families) {
  const list = [...new Set(families.filter(Boolean))];
  if (!list.length) return "";
  const q = list.map((f) => "family=" + encodeURIComponent(f).replace(/%20/g, "+") + ":wght@400;700").join("&");
  return `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?${q}&display=swap">`;
}
const stack = (t, key) => `'${esc(t[key] || t.body)}'${t.fallback ? `, '${esc(t.fallback)}'` : ""}, system-ui, sans-serif`;

const BASE_CSS = `*{box-sizing:border-box}body{margin:0;background:#F4F4F2;color:#1B1B1B;font:15px/1.5 system-ui,-apple-system,'Segoe UI',sans-serif}
.wrap{max-width:1080px;margin:0 auto;padding:28px 24px 60px}h2{font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#666;margin:36px 0 12px}
.card{background:#fff;border:1px solid #E4E4E0;border-radius:14px;padding:20px}.grid{display:grid;gap:14px}
.sw{border-radius:12px;overflow:hidden;border:1px solid #E4E4E0;background:#fff}.sw .chip{height:92px;display:flex;align-items:flex-end;padding:10px;font-weight:700}
.sw .meta{padding:10px 12px;font-size:13px}.sw code{font-size:13px}.muted{color:#777;font-size:13px}
.tile{border-radius:12px;height:130px;display:flex;align-items:center;justify-content:center;padding:18px;border:1px solid #E4E4E0}.tile img{max-height:70px;max-width:85%}
.notes{background:#FFF7D6;border:1px solid #F0DB8A;border-radius:12px;padding:14px 18px}.notes li{margin:4px 0}
ul.clean{margin:6px 0 0;padding-left:18px}blockquote{margin:8px 0;padding:6px 12px;border-left:3px solid #ccc;color:#333}
.foot{margin-top:40px;padding:18px 20px;border-radius:14px;background:#1B1B1B;color:#fff}.foot b{color:#fff}
.shot{width:100%;border-radius:12px;border:1px solid #E4E4E0;display:block}`;

export function brandPreviewHtml(brand, baseDir) {
  const c = brand.colors || {}, t = brand.typography || {}, v = brand.voice || {}, vs = brand.visual_style || {}, a = brand.assets || {};
  const bg = c.primary || "#111111", ink = c.text || inkOn(bg), accent = c.accent || "#E63B2E";
  const logoOnBg = dataUri(lum(bg) < 0.3 ? a.logo_light || a.logo_svg || a.logo : a.logo_dark || a.logo_svg || a.logo, baseDir);
  const name = brand.display_name || brand.name;
  const headline = (v.samples || [])[0] || `${name}, on brand`;
  const sub = (v.samples || [])[1] || vs.description || "";
  const radius = brand.ui?.radius || "10px";
  const swatches = Object.entries(c).filter(([, h]) => /^#[0-9a-f]{6}$/i.test(h)).map(([k, h]) => {
    const r = contrast(h, bg);
    return `<div class="sw"><div class="chip" style="background:${h};color:${inkOn(h)}">${esc(k)}</div><div class="meta"><code>${h}</code><div class="muted">${k === "primary" ? "background" : `${r.toFixed(1)}:1 on primary${r >= 4.5 ? " · text ok" : r >= 3 ? " · large text only" : ""}`}</div></div></div>`;
  }).join("");
  const logoTiles = [["logo", a.logo, bg], ["logo_svg", a.logo_svg, bg], ["logo_light (for dark grounds)", a.logo_light, "#1B1B1B"], ["logo_dark (for light grounds)", a.logo_dark, "#FFFFFF"]]
    .filter(([, f]) => f).map(([label, f, ground]) => {
      const src = dataUri(f, baseDir);
      return `<div><div class="tile" style="background:${ground}">${src ? `<img src="${src}" alt="">` : `<span class="muted">missing: ${esc(f)}</span>`}</div><div class="muted" style="margin-top:6px">${esc(label)} · ${esc(f)}</div></div>`;
    }).join("") || `<div class="card muted">No logo yet.</div>`;
  const shot = dataUri(a.screenshot, baseDir);
  const list = (xs) => (xs && xs.length ? `<ul class="clean">${xs.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : `<div class="muted">not set yet</div>`);
  const rtl = t.rtl ? `<div class="card" dir="rtl" style="font-family:'${esc(t.rtl)}',sans-serif"><div class="muted" dir="ltr">rtl · ${esc(t.rtl)}</div><div style="font-size:30px;font-weight:700">כותרת לדוגמה בעברית</div><div>זה טקסט גוף קצר, כדי לראות איך הגופן נראה בעברית.</div></div>` : "";
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(name)} · brand preview</title>${fontLink([t.headline, t.body, t.mono, t.rtl, t.fallback])}
<style>${BASE_CSS}
.hero{background:${bg};color:${ink};border-radius:18px;padding:34px 36px 40px;overflow:hidden}
.hero .logo{height:38px;margin-bottom:46px;display:block}.hero h1{font-family:${stack(t, "headline")};font-size:46px;line-height:1.08;margin:0 0 14px;max-width:820px}
.hero p{font-family:${stack(t, "body")};font-size:18px;opacity:.85;max-width:640px;margin:0 0 26px}
.btn{display:inline-block;padding:12px 22px;border-radius:${esc(radius)};font-weight:600;font-family:${stack(t, "body")};margin-right:10px}
.b1{background:${accent};color:${c.button_text && contrast(c.button_text, accent) >= 3 ? c.button_text : inkOn(accent)}}.b2{border:1px solid ${ink}55;color:${ink}}
.surface{background:${c.secondary || "#eee"};color:${inkOn(c.secondary || "#eeeeee")};border-radius:14px;padding:18px;margin-top:26px;max-width:420px;font-family:${stack(t, "body")}}
</style></head><body><div class="wrap">
<div class="muted" style="margin-bottom:10px">Brand preview · <b>${esc(brand.name)}</b>${brand.source?.method ? ` · read with ${esc(brand.source.method)}` : ""}${brand.web?.url ? ` from ${esc(brand.web.url)}` : ""}</div>
<div class="hero">${logoOnBg ? `<img class="logo" src="${logoOnBg}" alt="">` : `<div class="logo" style="font:700 22px ${stack(t, "headline")}">${esc(name)}</div>`}
<h1>${esc(headline)}</h1><p>${esc(sub)}</p><span class="btn b1">Main action</span><span class="btn b2">Second action</span>
<div class="surface"><b>A card on the secondary colour</b><br>Text on a surface, the way decks and posts will use it.</div></div>
${brand.notes?.length ? `<h2>Please check</h2><div class="notes"><ul class="clean">${brand.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></div>` : ""}
<h2>Colours</h2><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">${swatches}</div>
<h2>Fonts</h2><div class="grid" style="grid-template-columns:1fr 1fr">
<div class="card"><div class="muted">headline · ${esc(t.headline)}${t.fallback ? ` (shown with ${esc(t.fallback)} if not installed)` : ""}</div><div style="font-family:${stack(t, "headline")};font-size:34px;font-weight:700;line-height:1.1">${esc(name)} Aa Bb 123</div></div>
<div class="card"><div class="muted">body · ${esc(t.body)}${t.mono && t.mono !== t.body ? ` · mono · ${esc(t.mono)}` : ""}</div><div style="font-family:${stack(t, "body")};font-size:17px">The quick brown fox jumps over the lazy dog. 0123456789</div></div>${rtl}</div>
<h2>Logo</h2><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr))">${logoTiles}</div>
<h2>Voice</h2><div class="grid" style="grid-template-columns:1fr 1fr"><div class="card"><b>Tone:</b> ${esc(v.tone) || '<span class="muted">not set yet</span>'}${v.audience ? `<br><b>Audience:</b> ${esc(v.audience)}` : ""}<div style="margin-top:10px"><b>Rules</b>${list(v.rules)}</div></div>
<div class="card"><b>Real lines from the source</b>${(v.samples || []).slice(0, 5).map((s) => `<blockquote>${esc(s)}</blockquote>`).join("") || '<div class="muted">none</div>'}</div></div>
<h2>Visual style</h2><div class="card"><div>${esc(vs.description)}</div><div class="grid" style="grid-template-columns:1fr 1fr;margin-top:10px"><div><b>Do</b>${list(vs.do)}</div><div><b>Don't</b>${list(vs.dont)}</div></div></div>
${shot ? `<h2>What we read it from</h2><img class="shot" src="${shot}" alt="">` : ""}
<div class="foot"><b>Looks right?</b> Tell Claude "approve" and it saves the brand. <b>Something off?</b> Say what to change ("the accent is the purple from the button", "use our Hebrew font Assistant"), or send the logo file.</div>
</div></body></html>`;
}

// directions.json: { "title": "...", "directions": [ { "id": "a", "title": "...", "idea": "...", "board": "board-a.png", "brand": { colors, typography, voice, visual_style } } ] }
export function directionsHtml(spec, baseDir) {
  const dirs = spec.directions || [];
  const fonts = dirs.flatMap((d) => [d.brand?.typography?.headline, d.brand?.typography?.body, d.brand?.typography?.rtl]);
  const cards = dirs.map((d, i) => {
    const b = d.brand || {}, c = b.colors || {}, t = b.typography || {};
    const board = dataUri(d.board, baseDir);
    const chips = Object.entries(c).filter(([, h]) => /^#[0-9a-f]{6}$/i.test(h)).map(([k, h]) => `<div title="${esc(k)}" style="flex:1;height:46px;background:${h};color:${inkOn(h)};font-size:11px;padding:4px 6px">${esc(k)}<br>${h}</div>`).join("");
    return `<div class="card" style="padding:0;overflow:hidden">${board ? `<img src="${board}" style="width:100%;display:block" alt="">` : ""}
<div style="padding:18px 20px"><div class="muted">Direction ${esc(d.id || String.fromCharCode(65 + i))}</div>
<div style="font-family:'${esc(t.headline)}',sans-serif;font-size:28px;font-weight:700;line-height:1.15;margin:4px 0 8px">${esc(d.title)}</div>
<div style="font-family:'${esc(t.body)}',sans-serif">${esc(d.idea)}</div>
<div style="display:flex;margin:14px 0;border-radius:10px;overflow:hidden">${chips}</div>
<div class="muted">${esc(t.headline)} / ${esc(t.body)}${t.rtl ? ` / ${esc(t.rtl)}` : ""}</div>
${b.voice?.tone ? `<div style="margin-top:8px"><b>Voice:</b> ${esc(b.voice.tone)}</div>` : ""}</div></div>`;
  }).join("");
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(spec.title || "Brand directions")}</title>${fontLink(fonts)}<style>${BASE_CSS}</style></head>
<body><div class="wrap"><h1 style="margin:0 0 6px">${esc(spec.title || "Brand directions")}</h1><div class="muted">${esc(spec.summary || "Pick one, or mix: \"A's colours with C's fonts\".")}</div>
<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr));margin-top:22px">${cards}</div>
<div class="foot"><b>Which one?</b> Tell Claude the letter, or what to change. It then builds the full brand kit from it.</div></div></body></html>`;
}
