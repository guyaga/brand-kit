#!/usr/bin/env node
// Capture a brand from a website into a draft brand.json that Claude then reviews.
//
//   node scripts/capture.mjs <url> --name <slug> [--out <dir>] [--from <firecrawl.json>] [--via cli|api|fetch]
//
// Route, first that works: --from (a saved Firecrawl result, e.g. from the Firecrawl connector),
// the Firecrawl CLI, the Firecrawl API (FIRECRAWL_API_KEY), then a plain fetch of the page.
// Writes to <out> (default ~/.claude/brand-kits/_drafts/<slug>/):
//   brand.json   draft in the brand-kit format, guesses listed in "notes"
//   page.md      the page text, for the voice (Claude reads it and writes voice.tone and voice.rules)
//   capture.json what the source returned (without big images)
//   screenshot.png, logo.svg / logo.png, logo-dark.svg, favicon.*, og-image.*
import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { homedir } from "node:os";

const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const url0 = argv.find((a, i) => !a.startsWith("--") && !(i > 0 && argv[i - 1].startsWith("--")));
if (!url0) {
  console.log("Usage: node scripts/capture.mjs <url> --name <slug> [--out dir] [--from firecrawl.json] [--via cli|api|fetch]");
  process.exit(1);
}
const url = /^https?:\/\//.test(url0) ? url0 : "https://" + url0;
const slug = (opt("--name") || new URL(url).hostname.replace(/^www\./, "").split(".")[0]).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
const out = path.resolve(opt("--out") || path.join(homedir(), ".claude", "brand-kits", "_drafts", slug));
const via = opt("--via");
fs.mkdirSync(out, { recursive: true });
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140 Safari/537.36";
const notes = [];
const generic = /^(ui-sans-serif|system-ui|sans-serif|serif|monospace|-apple-system|blinkmacsystemfont|segoe ui|arial|helvetica)$/i;
const say = (s) => console.log(s);
const has = (cmd, args = ["--version"]) => { try { execFileSync(cmd, args, { stdio: "ignore", shell: process.platform === "win32", timeout: 30000 }); return true; } catch { return false; } };

// ---------- 1. get the page ----------
let fc = null, method = null;
if (opt("--from")) {
  fc = JSON.parse(fs.readFileSync(opt("--from"), "utf8").replace(/^\uFEFF/, ""));
  fc = fc.data || fc;
  method = "firecrawl (saved result)";
}
if (!fc && (!via || via === "cli") && has("firecrawl")) {
  const raw = path.join(out, "firecrawl.json");
  try {
    execFileSync("firecrawl", ["scrape", url, "--format", "branding,markdown,screenshot", "-o", raw], { stdio: ["ignore", "ignore", "pipe"], shell: process.platform === "win32", timeout: 180000 });
    fc = JSON.parse(fs.readFileSync(raw, "utf8"));
    fs.rmSync(raw, { force: true });
    method = "firecrawl CLI";
  } catch (e) { say(`Firecrawl CLI did not work (${String(e.stderr || e.message).trim().split("\n").pop()}). Trying the next way.`); }
}
if (!fc && (!via || via === "api") && process.env.FIRECRAWL_API_KEY) {
  const res = await fetch("https://api.firecrawl.dev/v2/scrape", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.FIRECRAWL_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ url, formats: ["branding", "markdown", "screenshot"] }),
    signal: AbortSignal.timeout(180000),
  }).catch((e) => ({ ok: false, status: e.message }));
  if (res.ok) { fc = (await res.json()).data; method = "firecrawl API"; }
  else say(`Firecrawl API did not work (${res.status}). Trying a plain fetch.`);
}

let brandingRaw = {}, markdown = "", shotUrl = null, html = "";
if (fc) {
  brandingRaw = fc.branding || {};
  markdown = fc.markdown || "";
  shotUrl = fc.screenshot || null;
} else {
  method = "plain fetch (no Firecrawl)";
  const res = await fetch(url, { headers: { "User-Agent": UA }, redirect: "follow", signal: AbortSignal.timeout(30000) });
  if (!res.ok) { console.error(`Could not open ${url}: ${res.status}`); process.exit(1); }
  html = await res.text();
  brandingRaw = await readHtml(html, res.url || url);
  markdown = htmlToText(html);
}

// ---------- 2. files ----------
const saved = {};
async function download(src, base) {
  if (!src) return null;
  try {
    let buf, ext;
    if (src.startsWith("data:")) {
      const [head, data] = src.split(",", 2);
      buf = head.includes(";base64") ? Buffer.from(data, "base64") : Buffer.from(decodeURIComponent(data), "utf8");
      ext = head.includes("svg") ? ".svg" : head.includes("png") ? ".png" : head.includes("jpeg") ? ".jpg" : ".bin";
    } else {
      const abs = new URL(src, url).href;
      const r = await fetch(abs, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(30000) });
      if (!r.ok) return null;
      buf = Buffer.from(await r.arrayBuffer());
      const type = r.headers.get("content-type") || "";
      ext = type.includes("svg") ? ".svg" : type.includes("png") ? ".png" : type.includes("jpeg") || type.includes("jpg") ? ".jpg" : type.includes("webp") ? ".webp" : type.includes("icon") ? ".ico" : path.extname(new URL(abs).pathname).slice(0, 5) || ".bin";
    }
    if (buf.length < 50) return null;
    const file = path.join(out, base + ext);
    fs.writeFileSync(file, buf);
    return file;
  } catch { return null; }
}
const imgs = brandingRaw.images || {};
const logoSrc = imgs.logo || brandingRaw.logo || (brandingRaw.logos || [])[0]?.url;
saved.logo = await download(logoSrc, "logo");
saved.favicon = await download(imgs.favicon, "favicon");
saved.og = await download(imgs.ogImage, "og-image");
if (shotUrl) saved.screenshot = await download(shotUrl, "screenshot");
if (!saved.screenshot) saved.screenshot = chromeShot(url, path.join(out, "screenshot.png"));
if (!saved.screenshot) notes.push("no screenshot: open the site and compare the colours by eye");

// ---------- 3. map to the brand-kit format ----------
const HEX = /^#[0-9a-f]{6}$/i;
const norm = (c) => {
  if (!c || typeof c !== "string") return null;
  c = c.trim();
  if (/^#[0-9a-f]{3}$/i.test(c)) c = "#" + [...c.slice(1)].map((x) => x + x).join("");
  const m = c.match(/^rgba?\((\d+)[ ,]+(\d+)[ ,]+(\d+)/i);
  if (m) c = "#" + [m[1], m[2], m[3]].map((v) => Number(v).toString(16).padStart(2, "0")).join("");
  return HEX.test(c) ? c.toUpperCase() : null;
};
const lum = (h) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const C = brandingRaw.colors || {};
const comp = brandingRaw.components || {};
const dark = brandingRaw.colorScheme === "dark";
let primary = norm(C.background);
if (!primary) {
  const fromShot = saved.screenshot && dominant(saved.screenshot);
  primary = fromShot || (dark ? "#111111" : "#FFFFFF");
  notes.push(`colors.primary (background) guessed as ${primary}${fromShot ? " (the most common colour in the screenshot)" : ""}`);
}
let accent = norm(C.accent) || norm(C.primary) || norm(comp.buttonPrimary?.background) || norm(C.link);
if (!accent) { accent = "#E63B2E"; notes.push("colors.accent not found: placeholder, ask the user"); }
const btn = norm(comp.buttonPrimary?.background);
if (btn && btn !== accent && ![primary, "#FFFFFF", "#000000"].includes(btn)) notes.push(`the main button is ${btn}, the detected accent is ${accent}: check the screenshot and pick one`);
let secondary = norm(C.secondary) || norm(comp.card?.background);
if (!secondary) { secondary = lum(primary) < 0.3 ? "#1E1E1E" : "#F2F2F2"; notes.push(`colors.secondary guessed as ${secondary}`); }
let text = norm(C.textPrimary) || norm(C.text);
if (!text || contrast(text, primary) < 4.5) {
  const pick = contrast("#FFFFFF", primary) > contrast("#111111", primary) ? "#FFFFFF" : "#111111";
  if (text) notes.push(`text colour ${text} is hard to read on ${primary}: set to ${pick}`);
  text = pick;
}
const colors = { primary, accent, secondary, text };
const extra = { brand: norm(C.primary), link: norm(C.link), surface: norm(comp.card?.background), border: norm(comp.card?.borderColor || comp.input?.borderColor), button: btn, button_text: norm(comp.buttonPrimary?.textColor) };
for (const [k, v] of Object.entries(extra)) if (v && !Object.values(colors).includes(v)) colors[k] = v;

const fonts = brandingRaw.fonts || [];
const tf = brandingRaw.typography?.fontFamilies || {};
const clean = (f) => (f || "").split(",")[0].replace(/["']/g, "").trim() || null;
const pickFont = (...xs) => xs.map(clean).find((f) => f && !generic.test(f)) || null;
let headline = pickFont(tf.heading, fonts.find((f) => f.role === "heading")?.family, tf.primary, fonts[0]?.family);
let body = pickFont(tf.primary, tf.body, fonts.find((f) => f.role === "body")?.family, headline);
const mono = pickFont(tf.code, tf.mono, fonts.find((f) => /mono|code/.test(f.role || ""))?.family);
const typography = {};
for (const [k, f] of Object.entries({ headline, body })) {
  if (!f) { typography[k] = "Inter"; notes.push(`typography.${k} not found: Inter as a placeholder`); continue; }
  typography[k] = f;
}
typography.mono = mono || typography.body;
const notOnGoogle = [];
for (const f of new Set([typography.headline, typography.body])) if (!(await onGoogleFonts(f))) notOnGoogle.push(f);
if (notOnGoogle.length) {
  typography.fallback = (await onGoogleFonts(typography.body)) ? typography.body : "Inter";
  notes.push(`not a free Google font: ${notOnGoogle.join(", ")}. typography.fallback = ${typography.fallback}; ask for the font files if designs must match exactly`);
}
if (/[\u0590-\u05FF]/.test(markdown.slice(0, 5000))) { typography.rtl = "Heebo"; notes.push("the site has Hebrew: typography.rtl set to Heebo, check against the site"); }

const headings = (fc?.metadata?.headings || []).map((h) => h.text).filter(Boolean);
const samples = [...new Set([...headings, ...firstLines(markdown)])].filter((s) => s.length > 12 && s.length < 160).slice(0, 8);
const pers = brandingRaw.personality || {};
const assets = {};
if (saved.logo) {
  const isSvg = saved.logo.endsWith(".svg");
  const svgText = isSvg ? fs.readFileSync(saved.logo, "utf8") : "";
  const white = isSvg && /(fill|stroke)[=:]\s*"?\s*(white|#fff\b|#ffffff|rgb\(255,\s*255,\s*255\))/i.test(svgText) && !/(fill|stroke)[=:]\s*"?\s*(#(?!fff)[0-9a-f]{3,6}\b|black)/i.test(svgText.replace(/fill="none"/g, ""));
  if (isSvg) {
    assets.logo_svg = "logo.svg";
    if (white) {
      fs.renameSync(saved.logo, path.join(out, "logo-light.svg"));
      assets.logo_svg = assets.logo_light = "logo-light.svg";
      const darkSvg = svgText.replace(/white|#fff\b|#ffffff|rgb\(255,\s*255,\s*255\)/gi, "#111111");
      fs.writeFileSync(path.join(out, "logo-dark.svg"), darkSvg);
      assets.logo_dark = "logo-dark.svg";
      notes.push("the logo on the site is white (for dark grounds): logo-dark.svg (and logo.png) is the same logo recoloured #111111 for light grounds");
    }
    // a white logo vanishes on light looks (most carousels, documents): the PNG is made from the dark version
    const png = svgToPng(path.join(out, assets.logo_dark || assets.logo_svg), path.join(out, "logo.png"));
    assets.logo = png ? "logo.png" : assets.logo_svg;
  } else {
    assets.logo = path.basename(saved.logo);
    notes.push("the logo is a bitmap: ask for the SVG, or trace it with scripts/logo_svg.py");
  }
  assets.logo_alt = `${brandingRaw.brandName || slug} logo`;
} else notes.push("no logo found: ask for the file (SVG first)");
if (saved.favicon) assets.icon = path.basename(saved.favicon);
if (saved.screenshot) assets.screenshot = path.basename(saved.screenshot);
if (saved.og) assets.og_image = path.basename(saved.og);

const radius = comp.buttonPrimary?.borderRadius || brandingRaw.spacing?.borderRadius;
const brand = {
  schema_version: 2,
  name: slug,
  display_name: brandingRaw.brandName || fc?.metadata?.["og:site_name"] || slug,
  colors,
  typography,
  voice: {
    tone: [pers.tone, pers.energy && `${pers.energy} energy`].filter(Boolean).join(", ") || "",
    rules: [],
    audience: pers.targetAudience || undefined,
    samples,
  },
  visual_style: {
    description: [brandingRaw.colorScheme && `${brandingRaw.colorScheme} theme`, radius && `rounded corners (${radius})`, `accent ${accent} used sparingly`].filter(Boolean).join(", "),
    do: [],
    dont: [],
  },
  assets,
  ui: radius || comp.card ? { radius: radius || null, card_radius: comp.card?.borderRadius || null, framework: brandingRaw.designSystem?.framework || null } : undefined,
  web: { url, socials: brandingRaw.socials || undefined },
  source: { method, captured: new Date().toISOString().slice(0, 10), confidence: brandingRaw.confidence?.overall ?? null },
  notes: [...notes, "voice.tone, voice.rules and visual do/don't are drafts: Claude writes them from page.md and the screenshot"],
};
fs.writeFileSync(path.join(out, "brand.json"), JSON.stringify(brand, null, 2) + "\n");
fs.writeFileSync(path.join(out, "page.md"), markdown);
const lean = JSON.parse(JSON.stringify(brandingRaw, (k, v) => (typeof v === "string" && v.startsWith("data:") ? `<data uri, ${v.length} chars>` : v)));
fs.writeFileSync(path.join(out, "capture.json"), JSON.stringify({ url, method, branding: lean, metadata: fc?.metadata || null }, null, 2));

say(`\nCaptured ${url} with ${method}`);
say(`  folder: ${out}`);
say(`  colours: ${Object.entries(colors).map(([k, v]) => `${k} ${v}`).join(", ")}`);
say(`  fonts: ${typography.headline} / ${typography.body}${typography.fallback ? ` (fallback ${typography.fallback})` : ""}`);
say(`  files: ${fs.readdirSync(out).join(", ")}`);
say(`  to check (${brand.notes.length}):\n    - ${brand.notes.join("\n    - ")}`);
say(`\nNext: Claude reads page.md and the screenshot, fills voice and visual do/don't, then runs\n  node cli.mjs preview "${path.join(out, "brand.json")}" --open`);

// ---------- helpers ----------
async function onGoogleFonts(family) {
  if (!family) return false;
  try {
    const r = await fetch(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, "+")}`, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(10000) });
    return r.ok;
  } catch { return true; } // offline: don't flag
}

function firstLines(md) {
  return md.split("\n").map((l) => l.replace(/^[#>*\-\s]+/, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*_`]/g, "").trim()).filter((l) => /[a-zA-Z\u0590-\u05FF]{3}/.test(l) && !/^!\[|^https?:|\|/.test(l)).slice(0, 30);
}

function htmlToText(h) {
  const body = h.replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ");
  return body
    .replace(/<h([1-3])[^>]*>/gi, (_, n) => "\n" + "#".repeat(Number(n)) + " ")
    .replace(/<\/(p|h\d|li|div|section|br)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"')
    .split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n");
}

async function readHtml(h, base) {
  const meta = (n) => (h.match(new RegExp(`<meta[^>]+(?:name|property)=["']${n}["'][^>]*>`, "i")) || [""])[0].match(/content=["']([^"']+)/i)?.[1];
  const link = (rel) => [...h.matchAll(/<link[^>]+>/gi)].map((m) => m[0]).find((t) => new RegExp(`rel=["'][^"']*${rel}`, "i").test(t))?.match(/href=["']([^"']+)/i)?.[1];
  let css = [...h.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join("\n");
  const sheets = [...h.matchAll(/<link[^>]+rel=["']stylesheet["'][^>]*>/gi)].map((m) => m[0].match(/href=["']([^"']+)/i)?.[1]).filter(Boolean).slice(0, 4);
  for (const s of sheets) { try { const r = await fetch(new URL(s, base), { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(15000) }); if (r.ok) css += "\n" + (await r.text()); } catch {} }
  const vars = {};
  for (const m of css.matchAll(/--([\w-]+)\s*:\s*(#[0-9a-f]{3,6}\b|rgba?\([^)]+\))/gi)) vars[m[1].toLowerCase()] = vars[m[1].toLowerCase()] || m[2];
  const byName = (re) => Object.entries(vars).find(([k]) => re.test(k))?.[1];
  const counts = {};
  for (const m of css.matchAll(/#[0-9a-f]{6}\b/gi)) counts[m[0].toUpperCase()] = (counts[m[0].toUpperCase()] || 0) + 1;
  const sat = Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([c]) => c).find((c) => { const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return Math.max(...v) - Math.min(...v) > 60; });
  const fams = {};
  for (const m of css.matchAll(/font-family\s*:\s*([^;}{]+)/gi)) { const f = m[1].split(",")[0].replace(/["']/g, "").trim(); if (f && !f.startsWith("var(") && !generic.test(f)) fams[f] = (fams[f] || 0) + 1; }
  const gf = [...h.matchAll(/fonts\.googleapis\.com\/css2?\?family=([^"'&:]+)/gi)].map((m) => decodeURIComponent(m[1]).replace(/\+/g, " "));
  const famList = [...gf, ...Object.entries(fams).sort((a, b) => b[1] - a[1]).map(([f]) => f)];
  const header = (h.match(/<header[\s\S]*?<\/header>/i) || [h.slice(0, 20000)])[0];
  const inlineSvg = (header.match(/<a[^>]*>\s*(<svg[\s\S]*?<\/svg>)/i) || [])[1];
  const logoImg = [...header.matchAll(/<img[^>]+>/gi)].map((m) => m[0]).find((t) => /logo/i.test(t))?.match(/src=["']([^"']+)/i)?.[1];
  notes.push("captured without Firecrawl: colours and fonts are read from the CSS, check them against the screenshot");
  return {
    brandName: meta("og:site_name") || (h.match(/<title>([^<|–-]+)/i) || [])[1]?.trim(),
    colorScheme: null,
    colors: {
      background: byName(/^(bg|background)(-color)?$|color-bg$|background-primary/) || null,
      textPrimary: byName(/^(text|foreground|fg)(-color)?$|color-text$/) || null,
      primary: byName(/^(primary|brand)(-color)?$|color-primary$|color-brand$/) || meta("theme-color") || sat || null,
      accent: byName(/^accent(-color)?$|color-accent$/) || null,
    },
    fonts: famList.slice(0, 2).map((family, i) => ({ family, role: i === 0 ? "heading" : "body" })),
    images: {
      logo: inlineSvg ? "data:image/svg+xml;utf8," + encodeURIComponent(inlineSvg.includes("xmlns") ? inlineSvg : inlineSvg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"')) : logoImg || null,
      favicon: link("icon") || link("apple-touch-icon") || "/favicon.ico",
      ogImage: meta("og:image"),
    },
  };
}

function chromeShot(target, file) {
  const candidates = process.platform === "win32"
    ? ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"]
    : process.platform === "darwin" ? ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"]
    : ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"];
  const bin = candidates.find((c) => fs.existsSync(c));
  if (!bin) return null;
  try {
    execFileSync(bin, ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--screenshot=${file}`, "--window-size=1440,900", "--virtual-time-budget=8000", target], { stdio: "ignore", timeout: 60000 });
    return fs.existsSync(file) ? file : null;
  } catch { return null; }
}

function dominant(file) {
  const code = "import sys;from PIL import Image;im=Image.open(sys.argv[1]).convert('RGB');im.thumbnail((200,200));c=max(im.getcolors(40000));print('#%02X%02X%02X'%c[1])";
  for (const py of ["python", "python3"]) {
    try { const h = execFileSync(py, ["-c", code, file], { stdio: ["ignore", "pipe", "ignore"], timeout: 30000 }).toString().trim(); if (/^#[0-9A-F]{6}$/.test(h)) return h; } catch {}
  }
  return null;
}

function svgToPng(svgFile, pngFile) {
  const code = "import sys,resvg_py;open(sys.argv[2],'wb').write(bytes(resvg_py.svg_to_bytes(svg_path=sys.argv[1],width=1200)))";
  for (const py of ["python", "python3"]) {
    try { execFileSync(py, ["-c", code, svgFile, pngFile], { stdio: "ignore", timeout: 60000 }); if (fs.existsSync(pngFile)) return pngFile; } catch {}
  }
  return null;
}
