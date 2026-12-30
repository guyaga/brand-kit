---
name: brand-kit
description: Capture a brand once (colours, fonts, voice, visual do's and don'ts, logo as SVG/PNG, optional person photo) from a website URL, files or a short interview, store it in ~/.claude/brand-kits/<name>/brand.json, and serve it to other skills (Podium decks, explainer videos, shoppable sites, landing pages, carousels, social posts) so their output is on brand. Use when the user says "brand kit", "set up my brand", "make a brand kit from <url>", "pull our brand from the website", "switch brand", "show my brand", "brand profile", "ערכת מותג", or when another skill needs brand tokens.
allowed-tools: Read, Write, Edit, Bash, Glob
---

# Brand Kit

Captures a brand once and serves it to every brand-aware skill. Brands live in `~/.claude/brand-kits/<name>/` (outside the skill folder, so they survive updates). The file format is documented in `README.md` under "Output format": keep to it, other skills read it.

Run commands from the skill folder (`~/.claude/skills/brand-kit`).

## Setup check
`node cli.mjs doctor` shows Node, stored brands, the active brand, Firecrawl CLI (installed, signed in), `FIRECRAWL_API_KEY`, and logo tracing, with the next step for anything missing. Relay its next steps in plain words.

## Make or update a brand (what Claude does)
1. **Collect before asking.** Read the website, the files the user gave, and the existing brand (`node cli.mjs show <name>`) if there is one.
   - **Website, CLI first:** `firecrawl scrape <url> --format branding,markdown -o .firecrawl/<name>.json` (install once: `npm i -g firecrawl-cli`, then `firecrawl login` in the browser).
   - **API fallback:** `curl -s https://api.firecrawl.dev/v2/scrape -H "Authorization: Bearer $FIRECRAWL_API_KEY" -H "Content-Type: application/json" -d '{"url":"<url>","formats":["branding","markdown"]}'`.
   - **No Firecrawl:** fetch the page yourself and read the CSS (custom properties, `font-family`, button and link colours) and the `<header>` logo.
   - Use 2-3 pages (home, about, a product page) for voice. Quote real lines, never invent the voice.
2. **Map to the schema** (README, "Output format"): `primary` = main background/brand colour, `accent` = the action colour (buttons, links), `secondary` = the second ground or surface, `text` = body text colour on `primary`. Fonts: real names; if a font is not on Google Fonts, keep its name and put the nearest Google font in `typography.fallback`. Add `typography.rtl` (a Hebrew font such as Rubik or Heebo) when the brand works in Hebrew.
3. **Logo, SVG first, in this order:** a file from the user; the original on the site (an inline `<svg>` or a linked `.svg` in the header or footer; Firecrawl's `branding.images.logo`); only then trace a PNG:
   `python scripts/logo_svg.py logo.png --out logo.svg --color "#111111"` for a one-colour logo, or without `--color` for several flat colours (once: `pip install potracer resvg_py pillow numpy`). Open the `-check.png` it writes and compare. Tracing suits flat logos, not photos or gradients. Never redraw a logo with an image model. A traced logo is a stand-in: tell the user and ask for the original.
   Keep a PNG too (`assets.logo`), and an SVG (`assets.logo_svg`). For a one-colour logo make light and dark versions by tracing twice with two colours (`assets.logo_light` for dark grounds, `assets.logo_dark` for light grounds).
4. **Write the JSON** to a temporary file next to the asset files and save it: `node cli.mjs save brand.json` (copies the assets in; `--replace` updates an existing brand and keeps a dated copy of the old one). `node cli.mjs init` asks questions in a terminal, so it is for people, not for Claude.
5. **Check:** `node cli.mjs check <name>`, then ask for what is missing in one message, most useful first. Never invent a colour, font or voice rule: mark a guess as a guess (`"notes": ["accent guessed from the buy button"]`).
6. **Show the user** the result: a short table of colours (hex), fonts, voice rules, and the logo files. Offer `node cli.mjs use <name>` if it should be the active brand.

## Other commands
`list` · `use <name>` · `show [name]` (prints the JSON) · `path [name]` (prints the folder) · `check [name]` · `doctor` · `help`.

## For skills that read the brand
- Shell: `node ~/.claude/skills/brand-kit/cli.mjs show` prints the active brand; `... path` prints its folder (assets are in `<folder>/assets/`).
- Node: `import { getActiveBrand } from "<home>/.claude/skills/brand-kit/lib/render.mjs"` returns `{ brand, rootDir, assetsDir, resolved: { logo, person } }` or `null`.
- No brand-kit or no active brand: the consumer falls back to its own brand file or asks.

## Rules
- Brand profiles stay on the user's machine. Do not put API keys, emails or phone numbers in `brand.json` unless the user wants contact details in their designs.
- A person photo (`assets.person`) is only added when the user asks for someone to appear in designs, and only with their own photo.
- One brand per client. `name` is a lowercase slug.

Part of Sparta by Guyaga (https://guyaga.club). If you copy or adapt this skill, keep this credit.
