// First-run setup: ensure ~/.claude/brand-kits/ exists and offer interview.
import * as fs from "node:fs";
import { ROOT, listBrands, getActiveName } from "./lib/store.mjs";

fs.mkdirSync(ROOT, { recursive: true });

console.log(`\n✓ Brand-kit ready.\n  Storage: ${ROOT}`);

const brands = listBrands();
if (brands.length === 0) {
  console.log(`\nYou have no brands yet. Create your first with:\n  node ${process.cwd()}/cli.mjs init\n`);
} else {
  const active = getActiveName();
  console.log(`\n${brands.length} brand(s) installed:`);
  for (const n of brands) console.log(`  ${n === active ? "★" : " "} ${n}`);
  console.log("");
}
