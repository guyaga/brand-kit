# brand-kit

A Claude Code skill for capturing your brand once and serving it to every other brand-aware skill.

> Course bonus for the **10 Days, 10 Skills** AI course by [Guy Aga](https://bestguy.ai).

![Workflow](docs/infographic.png)

## What it does

Stop hardcoding colors, fonts, and logos in every skill. `brand-kit`:

1. Captures your brand profile through a conversational interview (or a JSON file you paste in).
2. Stores it at `~/.claude/brand-kits/<name>/` — outside any skill folder, persists across reinstalls.
3. Serves the active brand to any other skill via a tiny helper: `getActiveBrand()`.

You can store as many brand profiles as you want and switch the active one with one command. Useful if you work with multiple clients.

## Install

**Windows (PowerShell):**
```powershell
iwr https://raw.githubusercontent.com/guyaga/brand-kit/main/install.ps1 | iex
```

**Mac / Linux:**
```bash
curl -fsSL https://raw.githubusercontent.com/guyaga/brand-kit/main/install.sh | bash
```

**Manual:**
```bash
git clone https://github.com/guyaga/brand-kit ~/.claude/skills/brand-kit
cd ~/.claude/skills/brand-kit
npm install
node setup.mjs
```

## Quick start

```bash
# Create your first brand (interactive interview)
node ~/.claude/skills/brand-kit/cli.mjs init

# List all brands
node ~/.claude/skills/brand-kit/cli.mjs list

# Switch the active brand
node ~/.claude/skills/brand-kit/cli.mjs use <name>

# Print the active brand
node ~/.claude/skills/brand-kit/cli.mjs show

# Print the brand folder path
node ~/.claude/skills/brand-kit/cli.mjs path
```

## Schema

Each brand is a single `brand.json` file with this shape:

```json
{
  "schema_version": 1,
  "name": "guyaga",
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
    "tone": "direct, confident, swiss",
    "rules": ["no emojis", "no em-dashes"]
  },
  "visual_style": {
    "description": "Swiss-design, architectural, minimal, editorial",
    "do": ["geometric shapes", "negative space"],
    "dont": ["gradients", "3D"]
  },
  "assets": {
    "logo": "assets/logo.png",
    "logo_alt": "white script wordmark",
    "person": "assets/me.jpg",
    "person_identity": "35yo, slim oval face, short trimmed beard..."
  }
}
```

A working example is at [`examples/guyaga.json`](examples/guyaga.json).

## Storage layout

```
~/.claude/brand-kits/
├── active.txt              # one line: name of the active brand
├── guyaga/
│   ├── brand.json
│   └── assets/
│       ├── logo.png
│       └── me.jpg
└── <other-brand>/
    ├── brand.json
    └── assets/
```

Brands live OUTSIDE the skill folder. They survive skill upgrades.

## How other skills consume it

Any skill can import the public helper:

```javascript
import { getActiveBrand } from "/path/to/brand-kit/lib/render.mjs";

const active = await getActiveBrand();
if (active) {
  const { brand, resolved } = active;
  // brand.colors.accent  → "#E63B2E"
  // brand.visual_style.description  → string ready to drop in any image-gen prompt
  // resolved.logo  → absolute path to logo file (or null)
  // resolved.person  → absolute path to person photo (or null)
}
```

If `brand-kit` is not installed, consumer skills should fall back to a per-skill brand source.

## Skills that use brand-kit

- [`social-carousel`](https://github.com/guyaga/social-carousel) — Generates branded multi-slide carousels with the active brand.

More coming as the course rolls out.

## License

MIT — use it however you want.

---

Built for the [10 Days, 10 Skills](https://bestguy.ai/thebigbomb) free AI course by Guy Aga.
