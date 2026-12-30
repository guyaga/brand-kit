---
name: brand-kit
description: Help the user set up or find their brand kit, then serve it to other skills. Starts by asking whether they have a website, a brand file or guide, or nothing yet. From a website it fetches the branding with Firecrawl (CLI, API key or the Firecrawl connector; plain fetch if none) - logo, colours, fonts, screenshot, tone of voice - and shows a one-page preview to approve. From a brand file it reads the guide and logo. With nothing yet it asks 6-8 short questions and proposes 2-3 directions with Nano Banana 3 boards. Stores the result in ~/.claude/brand-kits/<name>/brand.json for Podium decks, social carousels, explainer videos, shoppable sites, landing pages and posts. Use when the user says "brand kit", "set up my brand", "find my brand", "make a brand kit from <url>", "pull our brand from the website", "I don't have a brand yet", "switch brand", "show my brand", "ערכת מותג", "מיתוג", or when another skill needs brand colours, fonts or a logo.
allowed-tools: Read, Write, Edit, Bash, Glob
---

# Brand Kit

Captures a brand once and serves it to every brand-aware skill. Brands live in `~/.claude/brand-kits/<name>/` (outside the skill folder, so they survive updates). The file format is in `README.md` under "Output format": keep to it, other skills read it.

Run commands from the skill folder (`~/.claude/skills/brand-kit`).

## Step 0: the opening question

Run `node cli.mjs start`. It lists stored brands and what is connected (Firecrawl CLI or key, Gemini key). Check your own tool list for a Firecrawl connector (a tool named like `firecrawl_scrape`).

- If the user already gave a URL, a file, or said they have nothing, skip the question and take that route.
- If they have a stored brand, offer it first: "You already have <name>. Use it, update it, or make a new one?"
- Otherwise ask one question: **"Do you have a website, a brand file or guide, or nothing yet?"**

## Route 1: website

Details and the review checklist: `references/website.md`.

1. **Connected?** Firecrawl CLI, `FIRECRAWL_API_KEY`, or the Firecrawl connector.
   - **None:** offer to set it up, with the same steps as the Competitor Research skill: a free Firecrawl account and Node.js, then `npm install -g firecrawl-cli` and `firecrawl login --browser` (you install it, they only sign in in the browser). Fallback: `FIRECRAWL_API_KEY`, or the connector in the Claude app (Settings > Connectors > Firecrawl).
   - **They'd rather not:** carry on with the plain fetch (`--via fetch`).
2. **Capture:** run `node cli.mjs capture <url> --name <slug>`.
   - **With the connector:** call `firecrawl_scrape` with formats `branding`, `markdown`, `screenshot`, save the JSON, and add `--from <file>`.
   - **The draft:** it lands in `~/.claude/brand-kits/_drafts/<slug>/` with `brand.json`, `page.md`, `screenshot.png`, logo files, favicon and OG image.
3. **Review it yourself before showing it.** Read `references/website.md`, "Review":
   - Check the accent against the screenshot (`python scripts/palette.py screenshot.png` helps).
   - Check the logo files.
   - Write `voice.tone`, `voice.rules` and the visual do/don't from `page.md` and the screenshot, quoting real lines.
4. **Preview:** run `node cli.mjs preview <draft>/brand.json --open`, then ask: "Does this look like your brand? Tell me what to fix, or say approve." Fix, re-run the preview, and repeat until approved.
5. **Save:** run `node cli.mjs save <draft>/brand.json` (`--replace` updates an existing brand and keeps a dated backup), then `node cli.mjs check <slug>`.

## Route 2: a brand file or guide

1. **Read** what they give: a PDF guide, logo files, posts they like, a Canva or Figma export. Take colours as hex, font names, voice rules and logo versions from it.
2. **Fill in from the site:** if they also have a website, capture it as in route 1 and fill the gaps from it. The guide wins when the two disagree.
3. **Logo, SVG first.** Use the order in "Logo" below.
4. **Write the brand:** write `brand.json` next to the asset files, then preview, approve and save as in route 1.

## Route 3: nothing yet

Details: `references/from-scratch.md`.

1. **Questions:** ask 6-8 short ones in one message (name and what it does, audience, three feeling words, brands they like, colours, channels, language, anything to keep).
2. **Directions:** write 2-3 clearly different ones (colours, Google fonts, voice, visual style) to `directions.json`.
   - **Boards:** make one Nano Banana 3 mood board per direction with `node scripts/board.mjs --prompt ... --out board-a.png` (about $0.03-0.05 each, needs `GEMINI_API_KEY`). No key: skip the boards.
3. **Choose:** run `node cli.mjs directions directions.json --open` and let them pick or mix.
4. **Build the kit:** build `brand.json` from the choice, with a starter wordmark if they have no logo (say it is a starter). Then preview, approve and save.

## Mapping rules (all routes)

- **Colours:**
  - `primary`: the main background or brand ground.
  - `accent`: the action colour (buttons, links).
  - `secondary`: the second ground or surface.
  - `text`: body text on `primary`, at 4.5:1 contrast or better.
  - Extra colours are allowed as extra keys.
- **Fonts:** real names.
  - A font that is not on Google Fonts keeps its name, and the nearest Google font goes in `typography.fallback`.
  - Add `typography.rtl` (a Hebrew font such as Heebo, Rubik or Assistant) when the brand works in Hebrew.
- **Logo, SVG first, in this order:**
  1. A file from the user.
  2. The original on the site: an inline `<svg>`, a linked `.svg`, or Firecrawl's logo, which `capture` saves.
  3. Only then trace a PNG: `python scripts/logo_svg.py logo.png --out logo.svg --color "#111111"` (one colour) or without `--color` (several flat colours). Open the `-check.png` and compare.

  Never redraw a logo with an image model. A traced logo is a stand-in: say so and ask for the original. Keep a PNG (`assets.logo`), an SVG (`assets.logo_svg`), and light and dark versions (`logo_light` for dark grounds, `logo_dark` for light grounds).
- **Never invent a colour, font or voice rule.** Put guesses in `notes` (`"accent picked from the buy button"`), and ask for what is missing in one message, most useful first.

## Other commands

| Command | What it does |
|---|---|
| `list` | Show the stored brands |
| `use <name>` | Set the active brand |
| `show [name]` | Print the brand JSON |
| `path [name]` | Print the brand's folder |
| `check [name]` | List what the brand is missing |
| `doctor` | Show what is installed and connected, with the next step |
| `init` | Interview in the terminal, for people (Claude writes JSON and uses `save`) |
| `help` | List the commands |

## For skills that read the brand

- **Shell:** `node ~/.claude/skills/brand-kit/cli.mjs show` prints the active brand; `... path` prints its folder (assets are in `<folder>/assets/`).
- **Node:** `import { getActiveBrand } from "<home>/.claude/skills/brand-kit/lib/render.mjs"` returns `{ brand, rootDir, assetsDir, resolved: { logo, person } }` or `null`.
- **No brand-kit or no active brand:** the consumer falls back to its own brand file or asks.

## Rules

- Brand profiles stay on the user's machine.
  - Don't put API keys in `brand.json`.
  - Don't put emails or phone numbers in it either, unless the user wants contact details in their designs.
- Capture public pages only. A kit read from someone else's site is a reference, not a brand to copy: say so if that is what the user is doing.
- Add a person photo (`assets.person`) only when the user asks for someone to appear in designs, and only with their own photo.
- One brand per client. `name` is a lowercase slug.

Part of Sparta by Guyaga (https://guyaga.club). If you copy or adapt this skill, keep this credit.
