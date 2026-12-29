#!/usr/bin/env node
// brand-kit CLI: init | list | use | show | path | save | check | doctor
import { execSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import {
  ROOT,
  listBrands,
  readBrand,
  writeBrand,
  setActiveName,
  getActiveName,
  brandDir,
  assetsDir,
} from "./lib/store.mjs";
import { runInterview } from "./lib/interview.mjs";
import { validateBrand, withDefaults } from "./lib/schema.mjs";
import { resolveAsset } from "./lib/render.mjs";

const cmd = process.argv[2];
const arg = process.argv[3];

async function main() {
  switch (cmd) {
    case "init": return cmdInit();
    case "list": return cmdList();
    case "use": return cmdUse(arg);
    case "show": return cmdShow(arg);
    case "path": return cmdPath(arg);
    case "save": return cmdSave(arg, process.argv.includes("--replace"));
    case "check": return cmdCheck(arg);
    case "doctor": return cmdDoctor();
    case "help":
    case "--help":
    case "-h":
    case undefined: return cmdHelp();
    default:
      console.error(`Unknown command: ${cmd}\n`);
      cmdHelp();
      process.exit(1);
  }
}

function cmdHelp() {
  console.log(`brand-kit — store and serve brand profiles

  brand-kit init              Conversational setup of a new brand
  brand-kit list              List all installed brands
  brand-kit use <name>        Set the active brand
  brand-kit show [name]       Print brand JSON (defaults to active)
  brand-kit path [name]       Print path to brand folder
  brand-kit save <file.json>  Save a brand from a file, no questions (--replace updates an existing one)
  brand-kit check [name]      What is missing from a brand
  brand-kit doctor            What is installed and connected, and the next step

Brands stored at: ${ROOT}
`);
}

function cmdList() {
  const brands = listBrands();
  const active = getActiveName();
  if (!brands.length) {
    console.log("No brands yet. Run 'brand-kit init' to create one.");
    return;
  }
  for (const name of brands) {
    const marker = name === active ? "★" : " ";
    console.log(`${marker} ${name}`);
  }
}

function cmdUse(name) {
  if (!name) { console.error("Usage: brand-kit use <name>"); process.exit(1); }
  setActiveName(name);
  console.log(`✓ Active brand → ${name}`);
}

function cmdShow(name) {
  const target = name || getActiveName();
  if (!target) { console.error("No active brand. Run 'brand-kit use <name>' first."); process.exit(1); }
  const brand = readBrand(target);
  console.log(JSON.stringify(brand, null, 2));
}

function cmdSave(file, replace) {
  if (!file) { console.error("Usage: brand-kit save <file.json> [--replace]"); process.exit(1); }
  const brand = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
  const checked = validateBrand(withDefaults(brand));
  if (!checked.ok) throw new Error(`Invalid brand:\n  ${checked.errors.join("\n  ")}`);
  const exists = fs.existsSync(path.join(brandDir(brand.name), "brand.json"));
  if (exists && !replace) throw new Error(`"${brand.name}" already exists. Add --replace to update it.`);
  const from = path.dirname(path.resolve(file));
  const copies = [];
  for (const [key, value] of Object.entries(brand.assets)) {
    if (typeof value !== "string" || !/\.(svg|png|jpe?g|webp|avif|woff2?|ttf|otf)$/i.test(value)) continue;
    const source = [path.resolve(from, value), path.join(assetsDir(brand.name), value.replace(/^assets[\\/]/, ""))].find((p) => fs.existsSync(p));
    if (!source) throw new Error(`assets.${key}: file not found: ${value}`);
    copies.push([key, source]);
  }
  if (exists) {
    const old = path.join(brandDir(brand.name), "brand.json");
    fs.copyFileSync(old, `${old}.bak-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}`);
  } else {
    writeBrand(brand);
  }
  const dir = assetsDir(brand.name);
  fs.mkdirSync(dir, { recursive: true });
  for (const [key, source] of copies) {
    const rel = path.relative(dir, source);
    if (!rel.startsWith("..") && !path.isAbsolute(rel)) { brand.assets[key] = "assets/" + rel.replace(/\\/g, "/"); continue; }
    const target = path.join(dir, path.basename(source));
    if (fs.existsSync(target) && !fs.readFileSync(target).equals(fs.readFileSync(source))) throw new Error(`assets/${path.basename(source)} already exists with other content. Rename the new file.`);
    fs.copyFileSync(source, target);
    brand.assets[key] = "assets/" + path.basename(source);
  }
  console.log(`✓ Saved ${writeBrand(brand)}`);
  if (!getActiveName()) setActiveName(brand.name);
  cmdCheck(brand.name);
}

function cmdCheck(name) {
  const target = name || getActiveName();
  if (!target) { console.error("No active brand."); process.exit(1); }
  const file = path.join(brandDir(target), "brand.json");
  if (!fs.existsSync(file)) { console.error(`Brand "${target}" not found`); process.exit(1); }
  const raw = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
  const brand = withDefaults(raw);
  const checked = validateBrand(brand);
  const missing = checked.ok ? [] : checked.errors.map((e) => `OTHER SKILLS CAN'T READ THIS BRAND: ${e}`);
  const files = fs.existsSync(assetsDir(target)) ? fs.readdirSync(assetsDir(target), { recursive: true }).map(String) : [];
  const a = brand.assets;
  if (!a.logo) missing.push("logo: ask for the file, SVG first");
  else if (!resolveAsset(a.logo, assetsDir(target))) missing.push(`logo: brand.json points to a file that isn't there (${a.logo})`);
  if (!a.logo_svg && !/\.svg$/i.test(a.logo || "")) {
    const svgs = files.filter((f) => /\.svg$/i.test(f));
    missing.push("logo as SVG: " + (svgs.length ? `not set, but assets has ${svgs.slice(0, 4).join(", ")}` : "ask for it, take it from the site, or trace it with scripts/logo_svg.py"));
  }
  if (!Object.keys(a).some((k) => /logo.*(dark|light|white|reversed)/.test(k)) && !files.some((f) => /(dark|light|white|reversed)[^\\/]*\.(svg|png)$/i.test(f))) missing.push("logo for dark and for light backgrounds (assets.logo_light = light logo, assets.logo_dark = dark logo)");
  if (!Object.keys(brand.typography).some((k) => /rtl|_he$/.test(k))) missing.push("Hebrew font (typography.rtl)");
  if (!brand.voice.rules.length) missing.push("voice rules, best from two or three texts they like");
  if (!brand.visual_style.do.length || !brand.visual_style.dont.length) missing.push("visual do and don't");
  if (!a.person) missing.push("person photo (only if someone should appear in the designs)");
  console.log(missing.length ? `${target}: missing\n  - ${missing.join("\n  - ")}` : `${target}: complete`);
}

function cmdDoctor() {
  const run = (c) => { try { return execSync(c, { stdio: ["ignore", "pipe", "ignore"], timeout: 60000 }).toString(); } catch { return null; } };
  const row = (ok, what, next) => console.log(`  ${ok ? "OK  " : "--  "}  ${what}${ok || !next ? "" : `\n          -> ${next}`}`);
  console.log("brand-kit doctor");
  const major = Number(process.versions.node.split(".")[0]);
  row(major >= 20, `Node ${process.versions.node}`, "install Node 20 or newer from nodejs.org");
  const brands = listBrands(), active = getActiveName();
  row(brands.length > 0, `brands stored in ${ROOT}: ${brands.length}`, "ask Claude: \"make a brand kit from https://your-site.com\"");
  row(!!active, `active brand: ${active || "none"}`, "node cli.mjs use <name>");
  const fc = run("firecrawl --version");
  const fcStatus = fc ? run("firecrawl --status") || "" : "";
  const fcAuth = fc && !/not (logged|authenticated)|no api key|unauthenticated/i.test(fcStatus) && /credits/i.test(fcStatus);
  row(!!fc, `Firecrawl CLI${fc ? " " + fc.trim() : ""} (reads colours, fonts and logo from a website)`, "npm i -g firecrawl-cli   then   firecrawl login   (browser sign-in, free tier)");
  if (fc) row(fcAuth, "Firecrawl CLI signed in", "firecrawl login");
  row(!!process.env.FIRECRAWL_API_KEY, "FIRECRAWL_API_KEY (API fallback when the CLI is not used)", fc ? "" : "or set FIRECRAWL_API_KEY from firecrawl.dev/app/api-keys");
  const py = run("python -c \"import potrace, resvg_py, PIL, numpy; print('ok')\"") || run("python3 -c \"import potrace, resvg_py, PIL, numpy; print('ok')\"");
  row(!!py, "logo tracing (scripts/logo_svg.py, only when no SVG logo exists)", "pip install potracer resvg_py pillow numpy");
  if (!fc && !process.env.FIRECRAWL_API_KEY) console.log("\n  No Firecrawl: Claude can still read the site itself, or you can give the colours, fonts and logo by hand.");
}

function cmdPath(name) {
  const target = name || getActiveName();
  if (!target) { console.error("No active brand."); process.exit(1); }
  console.log(brandDir(target));
}

async function cmdInit() {
  const brand = await runInterview();
  const target = brandDir(brand.name);
  if (fs.existsSync(target)) {
    console.error(`\nBrand "${brand.name}" already exists at ${target}. Edit ${path.join(target, "brand.json")} directly or pick a new name.`);
    process.exit(1);
  }
  const file = writeBrand(brand);
  console.log(`\n✓ Wrote ${file}`);

  // Copy assets if paths given
  if (brand.assets.logo && fs.existsSync(brand.assets.logo)) {
    const dest = path.join(assetsDir(brand.name), path.basename(brand.assets.logo));
    fs.copyFileSync(brand.assets.logo, dest);
    brand.assets.logo = path.basename(brand.assets.logo);
    console.log(`✓ Copied logo → ${dest}`);
  }
  if (brand.assets.person && fs.existsSync(brand.assets.person)) {
    const dest = path.join(assetsDir(brand.name), path.basename(brand.assets.person));
    fs.copyFileSync(brand.assets.person, dest);
    brand.assets.person = path.basename(brand.assets.person);
    console.log(`✓ Copied person photo → ${dest}`);
  }
  // Re-write brand.json with the rewritten asset paths
  writeBrand(brand);

  // Ask to set as active if no active yet
  if (!getActiveName()) {
    setActiveName(brand.name);
    console.log(`✓ Set "${brand.name}" as active brand`);
  } else {
    console.log(`(Run 'brand-kit use ${brand.name}' to make it the active brand.)`);
  }
}

main().catch((err) => {
  console.error("Error:", err.message);
  process.exit(1);
});
