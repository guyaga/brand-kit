// Conversational brand setup. Reads from stdin, writes a valid brand.json.
import * as readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { emptyBrand } from "./schema.mjs";

export async function runInterview() {
  const rl = readline.createInterface({ input, output });
  const ask = async (q, def) => {
    const prompt = def ? `${q} [${def}]: ` : `${q}: `;
    const a = (await rl.question(prompt)).trim();
    return a || def;
  };
  const askList = async (q, def = []) => {
    const prompt = `${q}\n  (comma-separated${def.length ? `, default: ${def.join(", ")}` : ""}): `;
    const a = (await rl.question(prompt)).trim();
    if (!a) return def;
    return a.split(",").map((s) => s.trim()).filter(Boolean);
  };

  console.log("\n📐 Brand Kit — interview mode\n");
  console.log("Press Enter to accept defaults. You can edit the JSON later.\n");

  const brand = emptyBrand();

  brand.name = await ask("Brand name (lowercase slug, e.g. 'guyaga')", "untitled");

  console.log("\n— Colors (4 hex codes) —");
  brand.colors.primary = await ask("Primary (dark/text bg)", brand.colors.primary);
  brand.colors.accent = await ask("Accent (CTA/hero)", brand.colors.accent);
  brand.colors.secondary = await ask("Secondary (paper/neutral)", brand.colors.secondary);
  brand.colors.text = await ask("Text on dark / light bg", brand.colors.text);

  console.log("\n— Typography —");
  brand.typography.headline = await ask("Headline font", brand.typography.headline);
  brand.typography.body = await ask("Body font", brand.typography.body);
  brand.typography.mono = await ask("Mono / labels font", brand.typography.mono);
  brand.typography.rtl = await ask("RTL / Hebrew font (optional)", brand.typography.rtl);

  console.log("\n— Voice —");
  brand.voice.tone = await ask("Tone (one phrase)", "direct, confident");
  brand.voice.rules = await askList("Voice rules", ["no emojis", "no em-dashes"]);

  console.log("\n— Visual style —");
  brand.visual_style.description = await ask(
    "Visual style (one sentence used in image-gen prompts)",
    "minimal editorial"
  );
  brand.visual_style.do = await askList("Do", ["geometric shapes", "negative space"]);
  brand.visual_style.dont = await askList("Don't", ["gradients", "3D"]);

  console.log("\n— Assets (paths copied into the brand's assets/ folder later) —");
  brand.assets.logo = await ask("Logo file path (.png with transparency, optional)", "");
  brand.assets.logo_alt = await ask("Logo alt description", "");
  brand.assets.person = await ask("Person photo path (.jpg, optional)", "");
  brand.assets.person_identity = await ask(
    "Person identity (1 sentence, e.g. '35yo, slim oval face, short trimmed beard...')",
    ""
  );

  rl.close();
  return brand;
}
