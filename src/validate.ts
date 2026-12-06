import { FRAMES } from "./compose/frames";
import { LAYOUTS } from "./compose/layouts";
import type { Recipe } from "./types";

/**
 * Check a parsed recipe before anything is captured, so a typo fails in a second with a clear message
 * instead of a stack trace halfway through a run. Errors stop the run; warnings (unknown keys, which
 * pshot would silently ignore) are printed and the run continues.
 */

const SOURCE_TYPES = ["web", "figma", "mac", "ios", "file", "html"] as const;
const SCHEMES = ["dark", "light", "match", "cross"];
const THEMES = ["dark", "light"];
const EDGES = ["bottom", "top", "left", "right", "corner", "all", "top-left", "top-right", "bottom-left", "bottom-right"];
const MOTION_KINDS = ["scroll", "video"];

const SHOT_KEYS = ["id", "source", "sources", "layout", "themes", "ratio", "options", "motion"];
const BASE_KEYS = ["type", "crop", "aspect", "frame", "radius", "background", "window", "pad", "bare", "outline", "rasterWidth", "dark", "light"];
const SOURCE_KEYS: Record<(typeof SOURCE_TYPES)[number], string[]> = {
  web: ["url", "viewport", "dpr", "scheme", "fullPage", "selector", "component", "scrollTo", "waitFor", "delay", "hide", "css", "actions", "animations", "storage", "hideFixed", "auth", "headers", "cookies"],
  figma: ["url", "node", "scale", "format"],
  mac: ["app", "title", "size", "activate"],
  ios: ["device", "app", "url", "scheme", "delay"],
  file: ["path", "density"],
  html: ["template", "viewport", "dpr", "params", "assets", "transparent"],
};
const REQUIRED: Record<(typeof SOURCE_TYPES)[number], string | undefined> = {
  web: "url",
  figma: "url",
  mac: "app",
  ios: undefined,
  file: "path",
  html: "template",
};
const MOTION_KEYS = ["item", "kind", "duration", "to", "from", "hold", "fps", "path", "record", "container"];
const RECIPE_KEYS = ["project", "defaults", "shots"];
const DEFAULT_KEYS = ["themes", "ratio", "layout", "web", "backdrop"];

export interface Problems {
  errors: string[];
  warnings: string[];
}

function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length]![b.length]!;
}

/** ` (did you mean "x"?)` when a close match exists, else the list of valid values. */
function hint(value: unknown, valid: readonly string[], listAll = true): string {
  const v = String(value).toLowerCase();
  const prefix = valid.find((x) => x.toLowerCase().startsWith(v) || v.startsWith(x.toLowerCase()));
  if (prefix && v.length >= 3) return ` (did you mean "${prefix}"?)`;
  const best = valid
    .map((x) => ({ x, d: distance(v, x.toLowerCase()) }))
    .sort((a, b) => a.d - b.d)[0];
  if (best && best.d <= (best.x.length >= 3 ? Math.max(2, Math.floor(best.x.length / 3)) : 1))
    return ` (did you mean "${best.x}"?)`;
  return listAll ? ` (one of: ${valid.join(", ")})` : "";
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const RATIO = /^\d+(\.\d+)?\s*[:x/]\s*\d+(\.\d+)?$/;

export function validateRecipe(recipe: unknown): Problems {
  const errors: string[] = [];
  const warnings: string[] = [];
  const unknownKeys = (obj: Record<string, unknown>, known: readonly string[], where: string) => {
    // `_name` keys are YAML anchor holders by convention.
    for (const k of Object.keys(obj)) if (!known.includes(k) && !k.startsWith("_")) warnings.push(`${where}: unknown key "${k}"${hint(k, known, false)}; it will be ignored`);
  };

  if (!isObj(recipe)) return { errors: ["The recipe is empty or not a YAML map. It needs `project:` and `shots:`."], warnings };
  const r = recipe as Partial<Recipe> & Record<string, unknown>;
  unknownKeys(r, RECIPE_KEYS, "recipe");

  if (typeof r.project !== "string" || !r.project.trim()) errors.push("`project:` is missing. It names the output folder, e.g. `project: my-site`.");
  else if (/[\/\\]/.test(r.project) || r.project.startsWith(".")) errors.push(`\`project: ${r.project}\` must be a plain folder name (no slashes).`);

  const d = r.defaults;
  if (d !== undefined && !isObj(d)) errors.push("`defaults:` must be a map.");
  else if (d) {
    unknownKeys(d, DEFAULT_KEYS, "defaults");
    if (d.layout !== undefined && !(d.layout in LAYOUTS)) errors.push(`defaults.layout: "${d.layout}" isn't a layout${hint(d.layout, Object.keys(LAYOUTS))}`);
    if (d.ratio !== undefined && !RATIO.test(String(d.ratio))) errors.push(`defaults.ratio: "${d.ratio}" should look like "4:3"`);
    checkThemes(d.themes, "defaults.themes", errors);
    if (d.web !== undefined) {
      if (!isObj(d.web)) errors.push("defaults.web must be a map, e.g. `{ url: https://…, viewport: 1280x800 }`.");
      else unknownKeys(d.web, [...BASE_KEYS, ...SOURCE_KEYS.web].filter((k) => k !== "type"), "defaults.web");
    }
  }

  if (!Array.isArray(r.shots) || !r.shots.length) {
    errors.push("`shots:` is missing or empty. Add at least one shot with an `id` and a `source`.");
    return { errors, warnings };
  }

  const seen = new Set<string>();
  r.shots.forEach((shot, i) => {
    if (!isObj(shot)) return errors.push(`shots[${i}] must be a map with an \`id\` and a \`source\`.`);
    const id = shot.id;
    const where = typeof id === "string" || typeof id === "number" ? `shot "${id}"` : `shots[${i}]`;
    if (typeof id !== "string" || !id) errors.push(`${where}: needs an \`id\` (used in file names, e.g. \`id: home\`).`);
    else {
      if (seen.has(id)) errors.push(`${where}: duplicate id; each shot needs its own.`);
      seen.add(id);
      if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id)) errors.push(`${where}: ids may only use letters, numbers, ".", "_" and "-".`);
    }
    unknownKeys(shot, SHOT_KEYS, where);

    const sources: unknown[] = shot.sources !== undefined ? (Array.isArray(shot.sources) ? shot.sources : [null]) : shot.source !== undefined ? [shot.source] : [];
    if (shot.source !== undefined && shot.sources !== undefined) errors.push(`${where}: has both \`source\` and \`sources\`; use one.`);
    if (!sources.length) errors.push(`${where}: needs a \`source\` (or a \`sources\` list for multi-device layouts).`);
    if (shot.sources !== undefined && !Array.isArray(shot.sources)) errors.push(`${where}: \`sources\` must be a list.`);
    sources.forEach((s, j) => checkSource(s, shot.sources !== undefined ? `${where} sources[${j}]` : `${where} source`, r.defaults?.web, errors, warnings, unknownKeys));

    const layout = shot.layout ?? r.defaults?.layout;
    if (shot.layout !== undefined && !(String(shot.layout) in LAYOUTS)) errors.push(`${where}: layout "${shot.layout}" isn't a layout${hint(shot.layout, Object.keys(LAYOUTS))}`);
    if (shot.ratio !== undefined && !RATIO.test(String(shot.ratio))) errors.push(`${where}: ratio "${shot.ratio}" should look like "4:3"`);
    checkThemes(shot.themes, `${where} themes`, errors);

    if (shot.options !== undefined && !isObj(shot.options)) errors.push(`${where}: \`options\` must be a map.`);
    else if (shot.options) {
      const edge = shot.options.edge;
      if (edge !== undefined && !EDGES.includes(String(edge))) errors.push(`${where}: edge "${edge}" isn't an edge${hint(edge, EDGES)}`);
      if (edge !== undefined && layout !== undefined && layout !== "bleed") warnings.push(`${where}: \`edge\` only applies to \`layout: bleed\``);
    }

    if (shot.motion !== undefined) {
      if (!isObj(shot.motion)) errors.push(`${where}: \`motion\` must be a map, e.g. \`{ kind: scroll, duration: 5, to: end }\`.`);
      else {
        unknownKeys(shot.motion, MOTION_KEYS, `${where} motion`);
        const m = shot.motion;
        if (m.kind !== undefined && !MOTION_KINDS.includes(String(m.kind))) errors.push(`${where}: motion kind "${m.kind}"${hint(m.kind, MOTION_KINDS)}`);
        if (m.item !== undefined && (typeof m.item !== "number" || m.item < 0 || m.item >= sources.length))
          errors.push(`${where}: motion.item ${m.item} doesn't match a source (0–${Math.max(0, sources.length - 1)}).`);
      }
    }
  });

  return { errors, warnings };
}

function checkThemes(themes: unknown, where: string, errors: string[]) {
  if (themes === undefined) return;
  if (!Array.isArray(themes)) return errors.push(`${where} must be a list, e.g. [dark] or [dark, light].`);
  for (const t of themes) if (!THEMES.includes(String(t))) errors.push(`${where}: "${t}" isn't a theme (dark or light)`);
}

function checkSource(
  s: unknown,
  where: string,
  webDefaults: unknown,
  errors: string[],
  warnings: string[],
  unknownKeys: (o: Record<string, unknown>, k: readonly string[], w: string) => void,
) {
  if (!isObj(s)) return errors.push(`${where} must be a map, e.g. \`{ type: web }\`.`);
  const type = s.type as (typeof SOURCE_TYPES)[number];
  if (!SOURCE_TYPES.includes(type)) return errors.push(`${where}: type "${s.type ?? ""}" isn't a source type${hint(s.type ?? "", SOURCE_TYPES)}`);
  unknownKeys(s, [...BASE_KEYS, ...SOURCE_KEYS[type]], where);

  const need = REQUIRED[type];
  const fallback = type === "web" && isObj(webDefaults) ? webDefaults[need!] : undefined;
  if (need && (s[need] === undefined || s[need] === "") && fallback === undefined)
    errors.push(`${where}: a ${type} source needs \`${need}\`${type === "web" ? " (or set defaults.web.url)" : ""}.`);

  if (type === "web" && s.component !== undefined) {
    const list = Array.isArray(s.component) ? s.component : [s.component];
    if (!list.length || list.some((c) => typeof c !== "string" || !c)) errors.push(`${where}: \`component\` is a selector, or a list of them.`);
    if (s.selector !== undefined) warnings.push(`${where}: \`component\` and \`selector\` both set; \`component\` wins`);
    if (s.frame !== undefined && s.frame !== "none") errors.push(`${where}: a component can't go in a device frame; drop \`frame\`, or capture the page instead.`);
    if (s.fullPage) warnings.push(`${where}: \`fullPage\` does nothing with \`component\``);
  }
  if (type === "web" && s.headers !== undefined && !isObj(s.headers)) {
    errors.push(`${where}: \`headers\` must be a map of header name → value.`);
  }
  if (type === "web" && s.cookies !== undefined) {
    if (!Array.isArray(s.cookies)) errors.push(`${where}: \`cookies\` must be a list of { name, value, … }.`);
    else {
      s.cookies.forEach((c, idx) => {
        if (!isObj(c) || typeof c.name !== "string" || typeof c.value !== "string") {
          errors.push(`${where} cookies[${idx}]: needs \`name\` and \`value\`.`);
        }
      });
    }
  }
  if (type === "web" && s.auth !== undefined && (typeof s.auth !== "string" || !s.auth.trim())) {
    errors.push(`${where}: \`auth\` must be a path to a Playwright storageState JSON file.`);
  }
  if (s.frame !== undefined && !(String(s.frame) in FRAMES)) errors.push(`${where}: frame "${s.frame}" isn't a frame${hint(s.frame, Object.keys(FRAMES))}`);
  if (s.scheme !== undefined && !SCHEMES.includes(String(s.scheme))) errors.push(`${where}: scheme "${s.scheme}"${hint(s.scheme, SCHEMES)}`);
  if (s.viewport !== undefined && !/^\d+x\d+$/.test(String(s.viewport))) errors.push(`${where}: viewport "${s.viewport}" should look like "1280x800"`);
  if (type === "figma" && s.format !== undefined && !["png", "svg"].includes(String(s.format))) errors.push(`${where}: format "${s.format}" (png or svg)`);
  if (type === "html" && s.assets !== undefined) {
    if (!isObj(s.assets)) errors.push(`${where}: \`assets\` must be a map of name → source.`);
    else for (const [k, a] of Object.entries(s.assets)) checkSource(a, `${where} assets.${k}`, webDefaults, errors, warnings, unknownKeys);
  }
}

export function formatProblems(file: string, p: Problems): string {
  const lines: string[] = [];
  if (p.errors.length) lines.push(`✗ ${file}: ${p.errors.length} problem${p.errors.length > 1 ? "s" : ""}`, ...p.errors.map((e) => `  · ${e}`));
  if (p.warnings.length) lines.push(...p.warnings.map((w) => `⚠ ${w}`));
  return lines.join("\n");
}
