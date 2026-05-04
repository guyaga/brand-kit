// Brand schema v1 — validates a brand.json object.
// Returns { ok: true, brand } on success or { ok: false, errors: [...] } on failure.

export const SCHEMA_VERSION = 1;

const HEX = /^#[0-9A-Fa-f]{6}$/;
const SLUG = /^[a-z0-9][a-z0-9-]*$/;

const REQUIRED_COLORS = ["primary", "accent", "secondary", "text"];
const REQUIRED_TYPO = ["headline", "body", "mono"];

export function validateBrand(input) {
  const errors = [];

  if (!input || typeof input !== "object") {
    return { ok: false, errors: ["brand.json must be an object"] };
  }

  if (input.schema_version !== SCHEMA_VERSION) {
    errors.push(`schema_version must be ${SCHEMA_VERSION}, got ${input.schema_version}`);
  }

  if (typeof input.name !== "string" || !SLUG.test(input.name)) {
    errors.push("name must be a lowercase slug (a-z, 0-9, dashes)");
  }

  if (!input.colors || typeof input.colors !== "object") {
    errors.push("colors must be an object");
  } else {
    for (const key of REQUIRED_COLORS) {
      if (!HEX.test(input.colors[key] || "")) {
        errors.push(`colors.${key} must be a #RRGGBB hex string`);
      }
    }
  }

  if (!input.typography || typeof input.typography !== "object") {
    errors.push("typography must be an object");
  } else {
    for (const key of REQUIRED_TYPO) {
      if (typeof input.typography[key] !== "string" || !input.typography[key].trim()) {
        errors.push(`typography.${key} must be a non-empty string`);
      }
    }
  }

  if (!input.voice || typeof input.voice !== "object") {
    errors.push("voice must be an object");
  } else {
    if (typeof input.voice.tone !== "string") errors.push("voice.tone must be a string");
    if (!Array.isArray(input.voice.rules)) errors.push("voice.rules must be an array of strings");
  }

  if (!input.visual_style || typeof input.visual_style !== "object") {
    errors.push("visual_style must be an object");
  } else {
    if (typeof input.visual_style.description !== "string") {
      errors.push("visual_style.description must be a string");
    }
    if (!Array.isArray(input.visual_style.do)) errors.push("visual_style.do must be an array");
    if (!Array.isArray(input.visual_style.dont)) errors.push("visual_style.dont must be an array");
  }

  if (!input.assets || typeof input.assets !== "object") {
    errors.push("assets must be an object");
  }

  return errors.length ? { ok: false, errors } : { ok: true, brand: input };
}

export function emptyBrand(name = "untitled") {
  return {
    schema_version: SCHEMA_VERSION,
    name,
    colors: { primary: "#111111", accent: "#E63B2E", secondary: "#E8E4DD", text: "#F5F3EE" },
    typography: { headline: "DM Serif Display", body: "Space Grotesk", mono: "Space Mono", rtl: "Rubik" },
    voice: { tone: "direct, confident", rules: [] },
    visual_style: { description: "minimal editorial", do: [], dont: [] },
    assets: { logo: "", logo_alt: "", person: "", person_identity: "" },
  };
}
