// Public helper: getActiveBrand() for consumer skills.
// Returns { brand, sourcePath, rootDir, assetsDir, resolved } or null.

import * as fs from "node:fs";
import * as path from "node:path";
import { readBrand, getActiveName, brandDir, assetsDir } from "./store.mjs";

export async function getActiveBrand() {
  const name = getActiveName();
  if (!name) return null;
  try {
    return loadBrand(name);
  } catch (err) {
    console.error(`brand-kit: "${name}" could not be loaded. ${err.message}`);
    return null;
  }
}

export function loadBrand(name) {
  const brand = readBrand(name);
  const root = brandDir(name);
  const assets = assetsDir(name);
  return {
    brand,
    sourcePath: path.join(root, "brand.json"),
    rootDir: root,
    assetsDir: assets,
    resolved: {
      logo: resolveAsset(brand.assets?.logo, assets),
      person: resolveAsset(brand.assets?.person, assets),
    },
  };
}

export function resolveAsset(value, assetsRoot) {
  if (typeof value !== "string" || !value) return null;
  if (path.isAbsolute(value)) {
    return fs.existsSync(value) ? value : null;
  }
  const stripped = value.replace(/^assets[\\/]/, "");
  const candidate = path.join(assetsRoot, stripped);
  return fs.existsSync(candidate) ? candidate : null;
}
