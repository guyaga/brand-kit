---
name: brand-kit
description: Capture, store, and serve brand profiles (colors, typography, voice, logo, person photo) so other Claude Code skills can produce on-brand output. Use when the user wants to set up a brand identity, manage multiple brand profiles, switch active brand, or when another skill needs to read brand tokens. Triggers on "brand kit", "brand init", "brand setup", "set up my brand", "switch brand", "show my brand", "brand profile".
allowed-tools: Read, Write, Edit, Bash, Glob
---

# Brand Kit

A foundation skill that captures a brand profile once, then serves it to every other brand-aware skill (carousels, presentations, social posts, landing pages).

Stop hardcoding colors and logos in every skill — let the brand-kit do it once, share everywhere.

## Setup

### Step 1: Install Node 20+ (one-time)

Verify with:
```bash
node --version
```

### Step 2: Install the skill

**Windows (PowerShell):**
```powershell
git clone https://github.com/guyaga/brand-kit "$env:USERPROFILE\.claude\skills\brand-kit"
cd "$env:USERPROFILE\.claude\skills\brand-kit"
npm install
node setup.mjs
```

**Mac / Linux:**
```bash
git clone https://github.com/guyaga/brand-kit ~/.claude/skills/brand-kit
cd ~/.claude/skills/brand-kit
npm install
node setup.mjs
```

The setup wizard creates `~/.claude/brand-kits/` (where your brand profiles live) and offers to walk you through your first brand.

## Quick Start

### Create your first brand
```bash
node ~/.claude/skills/brand-kit/cli.mjs init
```
A conversational interview asks for: brand name, 4 colors, 4 fonts, voice rules, visual style, logo path, optional person photo. Saves to `~/.claude/brand-kits/<name>/brand.json`.

### List all your brands
```bash
node ~/.claude/skills/brand-kit/cli.mjs list
```

### Switch the active brand
```bash
node ~/.claude/skills/brand-kit/cli.mjs use <name>
```

### Show the active brand
```bash
node ~/.claude/skills/brand-kit/cli.mjs show
```

### Get the path to a brand's assets folder
```bash
node ~/.claude/skills/brand-kit/cli.mjs path [name]
```

## Schema (v1)

Every brand stored at `~/.claude/brand-kits/<name>/brand.json` follows this shape:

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
    "rules": ["no emojis", "no em-dashes", "no AI-slop phrases"]
  },
  "visual_style": {
    "description": "Swiss-design, architectural, minimal, editorial, brutalist typography",
    "do": ["geometric shapes", "thin grid lines", "generous negative space"],
    "dont": ["gradients", "3D", "drop shadows", "more than 4 colors"]
  },
  "assets": {
    "logo": "assets/logo.png",
    "logo_alt": "white script wordmark",
    "person": "assets/me.jpg",
    "person_identity": "35yo, slim oval face, short trimmed beard, military fade, olive button-up over black tee"
  }
}
```

## How other skills consume the brand-kit

Any skill can import the public helper:

```javascript
import { getActiveBrand } from "/path/to/brand-kit/lib/render.mjs";

const brand = await getActiveBrand();
// brand.colors.accent → "#E63B2E"
// brand.assets.logo → absolute path to logo file
// brand.visual_style.description → string to drop in any image-gen prompt
```

If no brand-kit is installed, consumer skills should fall back to their own brand source (per-skill JSON, or inline prompt).

## Storage Layout

```
~/.claude/brand-kits/
├── active.txt              # holds the name of the active brand (one line)
├── guyaga/
│   ├── brand.json
│   └── assets/
│       ├── logo.png
│       └── me.jpg
└── <other-brand>/
    ├── brand.json
    └── assets/
```

Brands live OUTSIDE the skill folder so they survive skill updates.

## Notes

- Brand profiles are local. They never leave your machine.
- Asset paths in `brand.json` can be relative (resolved against the brand's `assets/` folder) or absolute.
- Schema is versioned — the kit's loader handles version migrations as new fields are added.

## Pairs With

- [`social-carousel`](https://github.com/guyaga/social-carousel) — Branded carousel generator that auto-pulls from this kit.
