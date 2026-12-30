// File-system store for brand profiles.
// Layout:
//   ~/.claude/brand-kits/active.txt
//   ~/.claude/brand-kits/<name>/brand.json
//   ~/.claude/brand-kits/<name>/assets/...

import * as fs from "node:fs";
import * as path from "node:path";
import { homedir } from "node:os";
import { validateBrand, withDefaults } from "./schema.mjs";

export const ROOT = process.env.BRAND_KITS_DIR ? path.resolve(process.env.BRAND_KITS_DIR) : path.join(homedir(), ".claude", "brand-kits");
const ACTIVE_FILE = path.join(ROOT, "active.txt");

function ensureRoot() {
  fs.mkdirSync(ROOT, { recursive: true });
}

export function brandDir(name) {
  return path.join(ROOT, name);
}

export function brandJsonPath(name) {
  return path.join(brandDir(name), "brand.json");
}

export function assetsDir(name) {
  return path.join(brandDir(name), "assets");
}

export function listBrands() {
  ensureRoot();
  return fs
    .readdirSync(ROOT, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .filter((n) => fs.existsSync(brandJsonPath(n)));
}

export function readBrand(name) {
  const file = brandJsonPath(name);
  if (!fs.existsSync(file)) throw new Error(`Brand "${name}" not found at ${file}`);
  const raw = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
  const result = validateBrand(withDefaults(raw));
  if (!result.ok) throw new Error(`Invalid brand "${name}":\n  ${result.errors.join("\n  ")}`);
  return result.brand;
}

export function writeBrand(brand) {
  ensureRoot();
  const result = validateBrand(withDefaults(brand));
  if (!result.ok) throw new Error(`Invalid brand:\n  ${result.errors.join("\n  ")}`);
  const dir = brandDir(brand.name);
  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync(path.join(dir, "assets"), { recursive: true });
  fs.writeFileSync(brandJsonPath(brand.name), JSON.stringify(brand, null, 2) + "\n");
  return brandJsonPath(brand.name);
}

export function getActiveName() {
  ensureRoot();
  if (!fs.existsSync(ACTIVE_FILE)) return null;
  const name = fs.readFileSync(ACTIVE_FILE, "utf8").trim();
  return name || null;
}

export function setActiveName(name) {
  ensureRoot();
  if (!fs.existsSync(brandJsonPath(name))) {
    throw new Error(`Cannot set active: brand "${name}" not found`);
  }
  fs.writeFileSync(ACTIVE_FILE, name + "\n");
}
