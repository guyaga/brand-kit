#!/usr/bin/env bash
# brand-kit one-line installer (Mac / Linux)
set -e

DEST="$HOME/.claude/skills/brand-kit"

if [ -d "$DEST" ]; then
  echo "→ brand-kit already installed at $DEST. Pulling latest…"
  git -C "$DEST" pull --ff-only
else
  echo "→ Cloning brand-kit to $DEST…"
  git clone https://github.com/guyaga/brand-kit "$DEST"
fi

echo "→ Installing dependencies…"
npm install --prefix "$DEST"

echo "→ Running setup…"
node "$DEST/setup.mjs"

echo
echo "✓ brand-kit installed."
echo "  Create your first brand:  node $DEST/cli.mjs init"
