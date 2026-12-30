# brand-kit

A Claude Code skill by [Guy Aga](https://bestguy.ai). Set up or find your brand kit once, use it in every skill.

![Workflow](docs/infographic.png)

## At a glance

- **What it makes:** a brand profile for each brand you work with (colours, fonts, voice, visual do's and don'ts, logo files in SVG and PNG), saved in `~/.claude/brand-kits/<name>/` for other skills to read, plus a one-page HTML preview to approve.
- **How it starts:** it asks whether you have a website, a brand file or guide, or nothing yet. Website: it fetches the logo, colours, fonts, a screenshot and your tone of voice (with Firecrawl when connected). Brand file: it reads your guide and logo. Nothing yet: 6-8 short questions, then 2-3 directions with Nano Banana 3 mood boards to choose from.
- **Good for:** capturing a brand from its website in one step; starting a brand from zero; keeping decks, videos, pages and posts on brand without repeating yourself; switching between client brands; finding what a brand is still missing (SVG logo, dark logo, Hebrew font).
- **Models and tools:** Node scripts (`cli.mjs`). Optional: Firecrawl (CLI, API key or the Claude connector) to read a brand from a website; Nano Banana 3 (Gemini) for direction boards; Python (pillow, potracer, resvg) for logo SVGs and screenshot colours.
- **What you need:** Node 20+. Recommended, CLI first: a free Firecrawl account, then `npm install -g firecrawl-cli` and `firecrawl login --browser`; or set `FIRECRAWL_API_KEY`; or turn on the Firecrawl connector in the Claude app. Runs with no key: it then reads the site with a plain fetch and a screenshot (Chrome or Edge), or asks you. Optional: `GEMINI_API_KEY` for direction boards; `pip install potracer resvg_py pillow numpy` for SVG logos. `node cli.mjs doctor` shows what is ready.
- **Cost:** free to run. A website capture uses about 1 Firecrawl credit per page (the free plan starts with 1,000). Direction boards cost about $0.04-0.05 each on Nano Banana 3 (about $0.15 for three).
- **Time:** a few minutes for a first brand from a website.
- **Works with:** podium, explainer-video, shoppable-film-site, landing-page-builder, social-carousel.
- **Install:** Members: copy the install prompt from the skill's page at guyaga.club. Or by hand: `git clone https://github.com/guyaga/brand-kit ~/.claude/skills/brand-kit`

**Install** — paste into Claude Code:
```
Install the brand-kit skill from https://github.com/guyaga/brand-kit: clone it to ~/.claude/skills/brand-kit (or "git pull" there if it exists), run "npm install" and "node setup.mjs" in that folder, then run "node cli.mjs doctor" and tell me in plain words what is ready and what I should install next.
```

**First requests to try:**
- "Set up my brand kit" (it asks the opening question)
- "Make a brand kit from https://my-site.com"
- "I don't have a brand yet, help me make one"
- "Show my active brand" · "Switch brand to acme"
- "Check what's missing from my brand and ask me for it"
- "Here is our logo and two posts we like: add them to the brand"

You can still use the one-line installers: `iwr https://raw.githubusercontent.com/guyaga/brand-kit/main/install.ps1 | iex` (Windows) or `curl -fsSL https://raw.githubusercontent.com/guyaga/brand-kit/main/install.sh | bash` (Mac/Linux).

## Commands

Run from `~/.claude/skills/brand-kit`:

| Command | What it does |
|---|---|
| `node cli.mjs start` | The opening question, and what is connected (Firecrawl, Gemini) |
| `node cli.mjs capture <url> --name <slug>` | Read a brand from a website into a draft (Firecrawl CLI, API key, a saved connector result with `--from`, or `--via fetch`) |
| `node cli.mjs preview <name\|brand.json> [--open]` | One-page HTML preview to approve or fix |
| `node cli.mjs directions <directions.json> [--open]` | 2-3 brand directions side by side, with their boards |
| `node cli.mjs doctor` | What is installed and connected, and the next step |
| `node cli.mjs init` | Interview in the terminal (for people; Claude uses `save`) |
| `node cli.mjs save brand.json [--replace]` | Save a brand from a JSON file and copy its asset files in. `--replace` keeps a dated backup |
| `node cli.mjs check [name]` | What is missing (logo SVG, light/dark logo, Hebrew font, voice rules...) |
| `node cli.mjs list` | All brands, ★ = active |
| `node cli.mjs use <name>` | Set the active brand |
| `node cli.mjs show [name]` | Print the brand JSON (active brand by default) |
| `node cli.mjs path [name]` | Print the brand folder |

## Output format

This is the contract other skills rely on.

### Storage layout
```
~/.claude/brand-kits/
├── active.txt            one line: the name of the active brand
└── <name>/               one folder per brand, <name> is a lowercase slug
    ├── brand.json        the profile (below)
    ├── brand.json.bak-…  dated backups made by "save --replace"
    └── assets/           logo.svg, logo.png, logo-light.svg, logo-dark.svg, person photo, ...
```
Brands live outside the skill folder, so updating the skill never touches them. To keep brands somewhere else (a test, a client folder), set `BRAND_KITS_DIR` to that folder.

### brand.json
```json
{
  "schema_version": 2,
  "name": "acme",
  "colors": {
    "primary": "#111111",
    "accent": "#E63B2E",
    "secondary": "#E8E4DD",
    "text": "#F5F3EE"
  },
  "typography": {
    "headline": "DM Serif Display",
    "body": "Space Grotesk",
    "mono": "Space Mono",
    "rtl": "Rubik"
  },
  "voice": {
    "tone": "direct, confident",
    "rules": ["no emojis", "lead with the result"]
  },
  "visual_style": {
    "description": "Swiss, minimal, editorial. One sentence an image prompt can reuse.",
    "do": ["generous negative space"],
    "dont": ["gradients", "drop shadows"]
  },
  "assets": {
    "logo": "assets/logo.png",
    "logo_svg": "assets/logo.svg",
    "logo_light": "assets/logo-light.svg",
    "logo_dark": "assets/logo-dark.svg",
    "logo_alt": "black wordmark"
  }
}
```

| Field | Required | Meaning |
|---|---|---|
| `schema_version` | yes | `1` or `2`. Version 2 = version 1 plus any extra fields. Readers must ignore fields they don't know |
| `name` | yes | Lowercase slug, same as the folder name |
| `colors.primary` | yes | Main brand / background colour, `#RRGGBB` |
| `colors.accent` | yes | The action colour: buttons, links, highlights. Use sparingly |
| `colors.secondary` | yes | Second ground or surface colour |
| `colors.text` | yes | Body text colour on `primary` |
| `colors.*` | no | Extra colours are allowed (`surface`, `muted`, `success`...) |
| `typography.headline` / `body` | yes | Font family names, as on Google Fonts where possible |
| `typography.mono` | no | Defaults to `body` |
| `typography.rtl` | no | Hebrew / RTL font (for Hebrew output) |
| `typography.fallback` | no | Nearest Google font when the brand font isn't free |
| `voice.tone` / `voice.rules` | no | Short tone line and a list of writing rules |
| `visual_style.description` / `do` / `dont` | no | Text an image or layout prompt can reuse |
| `assets.logo` | no | PNG logo (most tools can place a PNG) |
| `assets.logo_svg` | no | SVG logo (websites, sharp print) |
| `assets.logo_light` / `logo_dark` | no | Logo for dark grounds / logo for light grounds |
| `assets.person`, `person_identity` | no | Only when a real person should appear in designs, with their consent |
| `display_name` | no | The brand name as written ("Acme Studio") |
| `voice.samples`, `voice.audience` | no | Real lines from the site; who it speaks to |
| `assets.icon`, `screenshot`, `og_image`, `moodboard` | no | Favicon, site screenshot, share image, chosen direction board |
| `ui`, `web`, `source` | no | Corner radius and framework; site URL and socials; how and when it was captured |
| `notes`, `positioning`, `channels`, ... | no | Any extra fields; guesses are listed in `notes` |

Asset paths are relative to the brand folder (`assets/...`) or absolute.

### Reading the brand from another skill
- **Any language:** `node ~/.claude/skills/brand-kit/cli.mjs show` prints the active brand JSON; `... path` prints its folder.
- **Node:**
  ```javascript
  import { getActiveBrand } from "<home>/.claude/skills/brand-kit/lib/render.mjs";
  const active = await getActiveBrand();          // null if no readable active brand
  // active.brand.colors.accent, active.resolved.logo (absolute path or null), active.assetsDir
  ```
- **No brand-kit installed, or no active brand:** fall back to the skill's own brand file, or ask.

Typical mapping for a deck or page: background = `primary`, text = `text`, accent = `accent`, cards/surfaces = `secondary`, heading font = `headline`, body font = `body`, Hebrew = `rtl`.

## Example

[`examples/guyaga.json`](examples/guyaga.json) is the author's own brand, as a full sample.

## Upgrading from v1

`git pull` is enough. v1 and v2 brands keep working (`schema_version: 1` is still read) and the format has only gained optional fields. v2.1 adds `start`, `capture`, `preview` and `directions`, `scripts/capture.mjs`, `scripts/board.mjs` (Nano Banana 3 boards) and `scripts/palette.py`. v2 added `save`, `check`, `doctor` and `scripts/logo_svg.py`.

## License

MIT

---

Made by Guy Aga for **Sparta by Guyaga**, the Hebrew-first AI club at https://guyaga.club. Members get the step-by-step video for this skill, the courses, hourly AI news and the community.
