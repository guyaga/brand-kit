// First-run setup: ensure ~/.claude/brand-kits/ exists and offer interview.
import * as fs from "node:fs";
import { ROOT, listBrands, getActiveName } from "./lib/store.mjs";

fs.mkdirSync(ROOT, { recursive: true });

console.log(`\n✓ Brand-kit ready.\n  Storage: ${ROOT}`);

const brands = listBrands();
if (brands.length === 0) {
  console.log(`\nYou have no brands yet. Ask Claude: \"make a brand kit from https://your-site.com\"\n  or run: node cli.mjs init\nCheck what is ready: node cli.mjs doctor\n`);
} else {
  const active = getActiveName();
  console.log(`\n${brands.length} brand(s) installed:`);
  for (const n of brands) console.log(`  ${n === active ? "★" : " "} ${n}`);
  console.log("");
}
