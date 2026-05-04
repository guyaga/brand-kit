#!/usr/bin/env node
// brand-kit CLI: init | list | use | show | path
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

const cmd = process.argv[2];
const arg = process.argv[3];

async function main() {
  switch (cmd) {
    case "init": return cmdInit();
    case "list": return cmdList();
    case "use": return cmdUse(arg);
    case "show": return cmdShow(arg);
    case "path": return cmdPath(arg);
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
