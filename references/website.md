# Route 1: a brand from a website

## Which way to read the site (first that works)

| Way | How Claude uses it |
|---|---|
| Firecrawl CLI | `node cli.mjs capture <url> --name <slug>` runs `firecrawl scrape <url> --format branding,markdown,screenshot` itself |
| Firecrawl API key | Same command; it uses `FIRECRAWL_API_KEY` when the CLI is missing or fails |
| Firecrawl connector (Claude app) | Call the connector's scrape tool (`firecrawl_scrape`) with `formats: ["branding", "markdown", "screenshot"]`, save the returned JSON to a file, then `node cli.mjs capture <url> --name <slug> --from <that file>` |
| No Firecrawl | `node cli.mjs capture <url> --name <slug> --via fetch`: reads the HTML and CSS (custom properties, `font-family`, theme colour, header logo, icons) and takes a screenshot with Chrome or Edge if installed |

A capture costs about 1 Firecrawl credit per page; the free plan starts with 1,000.

### Setting up Firecrawl (same steps as the Competitor Research skill)

What you need: a Firecrawl account (free to start) and Node.js.
- **CLI first:** `npm install -g firecrawl-cli`, then `firecrawl login --browser`. Claude installs the command-line tool; you only sign in in the browser.
- **Manual equivalent:** `npx -y firecrawl-cli@latest init --all --browser`, or `firecrawl login --api-key fc-...`.
- **Fallback:** set `FIRECRAWL_API_KEY` (key from https://www.firecrawl.dev/app/api-keys).
- **No terminal access?** Connect Firecrawl as a connector in the Claude app instead: Settings > Connectors > Firecrawl > Connect.

If the member does not want to set anything up, use the plain fetch: it works for most sites, but reads less (no button and card styles, often no fonts from JavaScript-built sites).

## What the capture writes

Folder `~/.claude/brand-kits/_drafts/<slug>/` (or `--out`):
- `brand.json`: the draft in the brand-kit format. Firecrawl `background` -> `primary`, `accent` (or `primary`, or the main button) -> `accent`, `secondary` (or the card colour) -> `secondary`, `textPrimary` -> `text`. Extra colours it saw (`brand`, `surface`, `border`, `button`, `button_text`) are kept as extra fields. Fonts not on Google Fonts get `typography.fallback`. Guesses are listed in `notes`.
- `page.md`: the page text, for the voice.
- `screenshot.png`, `logo.svg` or `logo-light.svg` + `logo-dark.svg` (a white logo is recoloured for light grounds), `logo.png`, `favicon.*`, `og-image.*`.
- `capture.json`: what the source returned.

## Review before showing (Claude does this every time)

Firecrawl's colours are a good start, not the truth: a site with a React logo on the page can come back with React blue as the "accent".

1. **Look at the screenshot.** Is `accent` really the colour of the main buttons, links and highlights? If not, run `python scripts/palette.py <draft>/screenshot.png`, pick the brand colour from it, and say in `notes` what you changed and why.
2. **Logo:** open the logo files. A logo that is only an icon or the wrong mark (a partner logo, a cookie banner) is replaced: ask for the file or take the header logo yourself.
3. **Voice:** read `page.md` (and one more page, such as About, if the home page is thin: `firecrawl scrape <url>/about --format markdown`). Write `voice.tone` (3-5 words) and 4-6 `voice.rules` you can point to in the text. Keep 3-5 real lines in `voice.samples`. Never invent the voice.
4. **Visual do/don't:** 3-4 of each from the screenshot (space, corners, photo style, gradients, shadows).
5. Remove the notes you resolved; keep the ones the member must answer.

Then `node cli.mjs preview <draft>/brand.json --open` and ask: "Does this look like your brand? Tell me what to fix, or say approve."
On approve: `node cli.mjs save <draft>/brand.json` (`--replace` for an existing brand), then `node cli.mjs check <slug>`.
