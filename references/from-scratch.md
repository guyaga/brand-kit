# Route 3: no brand yet

## 1. Ask 6-8 short questions, in one message

Number them so the member can answer in one line each. Skip any the conversation already answered. Ask in the member's language.

1. What is the business or project called, and what does it do, in one sentence?
2. Who is it for? (age, place, what they care about)
3. Three words people should feel when they see it.
4. Two or three brands or accounts you like the look of (any field), and one you don't.
5. Colours you love, or must avoid?
6. Where will it live first? (Instagram, website, decks, packaging, print)
7. Hebrew, English, or both?
8. Do you already have a logo, a font, or a photo you want to keep?

## 2. Propose 2-3 directions

Each direction is a complete small brand that is clearly different from the others (for example: one calm and premium, one bold and loud, one warm and hand-made). For each:
- a title of 2-4 words and one sentence of idea that ties back to their answers;
- `colors` (primary, accent, secondary, text; text must read on primary at 4.5:1 or better);
- `typography` from Google Fonts (`headline`, `body`, and `rtl` such as Heebo, Rubik, Assistant, Frank Ruhl Libre or Secular One when they work in Hebrew);
- `voice.tone` and 3 `voice.rules`;
- `visual_style.description`, `do`, `dont`.

Write them to `directions.json` in a work folder:
```json
{ "title": "Three directions for <name>", "summary": "Pick one, or mix them.",
  "directions": [ { "id": "A", "title": "...", "idea": "...", "board": "board-a.png",
                    "brand": { "colors": {...}, "typography": {...}, "voice": {...}, "visual_style": {...} } } ] }
```

## 3. One Nano Banana 3 board per direction

`node scripts/board.mjs --prompt "<prompt>" --out board-a.png --ratio 4:3` (about $0.03-0.05 each; needs `GEMINI_API_KEY`).
No key: skip the boards; the directions page still shows colours, fonts and tone.

Board prompt pattern (fill from the direction):
```
A brand mood board for "<name>", <one-sentence idea>. Flat lay of 5-6 items on a <primary colour name> background:
a business card, a phone showing an Instagram post, a <product or packaging that fits the business>, a fabric or paper texture,
and a colour strip with exactly these colours: <hex list>. Headline type in the style of <headline font>.
Mood: <three words>. Clean, well lit, editorial photography. No real logos, no other brand names, no people's faces.
```
Do not ask the image model for the logo itself.

Then `node cli.mjs directions directions.json --open` and ask which one (or what to mix).

## 4. Build the kit from the chosen direction

1. Write `brand.json` (README, "Output format") from the chosen direction plus their answers: `name` slug, `display_name`, `positioning` (their one sentence), `audience`, `channels`.
2. Logo: if they have one, use it (route 2 steps in SKILL.md). If not, make a simple starter wordmark SVG: the name in the headline font, in `accent` on transparent, plus `logo-light.svg` (white) and `logo-dark.svg` (`#111111`). Use `<text>` with the font name, or better, convert the text to paths if a tool is available. Tell the member it is a starter, not a designed logo, and put that in `notes`.
3. Put the chosen board in the folder and set `assets.moodboard` to it.
4. `node cli.mjs preview brand.json --open`, approve or fix, then `node cli.mjs save brand.json` and `node cli.mjs check <slug>`.
