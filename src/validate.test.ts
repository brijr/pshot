import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import YAML from "yaml";
import { validateRecipe } from "./validate";

const base = (shots: unknown[], extra: Record<string, unknown> = {}) => ({
  project: "t",
  defaults: { web: { url: "https://example.com" } },
  shots,
  ...extra,
});

describe("validateRecipe", () => {
  test("a minimal recipe is clean", () => {
    expect(validateRecipe(base([{ id: "home", source: { type: "web" }, layout: "single" }]))).toEqual({ errors: [], warnings: [] });
  });

  test("typos get a suggestion", () => {
    const { errors } = validateRecipe(
      base([
        { id: "a", source: { type: "web", frame: "iphone15" }, layout: "singel" },
        { id: "b", source: { type: "wbe" } },
        { id: "c", source: { type: "web" }, layout: "bleed", options: { edge: "corners" } },
      ]),
    );
    expect(errors).toEqual([
      'shot "a" source: frame "iphone15" isn\'t a frame (did you mean "iphone"?)',
      'shot "a": layout "singel" isn\'t a layout (did you mean "single"?)',
      'shot "b" source: type "wbe" isn\'t a source type (did you mean "web"?)',
      'shot "c": edge "corners" isn\'t an edge (did you mean "corner"?)',
    ]);
  });

  test("structural problems", () => {
    expect(validateRecipe(null).errors).toHaveLength(1);
    expect(validateRecipe({ shots: [] }).errors).toEqual([
      expect.stringContaining("`project:` is missing"),
      expect.stringContaining("`shots:` is missing or empty"),
    ]);
    const { errors } = validateRecipe({
      project: "t",
      shots: [{ id: "a", source: { type: "web" } }, { id: "a", source: { type: "figma" } }, { source: { type: "file", path: "x.png" } }, { id: "d" }],
    });
    expect(errors).toEqual([
      'shot "a" source: a web source needs `url` (or set defaults.web.url).',
      'shot "a": duplicate id; each shot needs its own.',
      'shot "a" source: a figma source needs `url`.',
      "shots[2]: needs an `id` (used in file names, e.g. `id: home`).",
      'shot "d": needs a `source` (or a `sources` list for multi-device layouts).',
    ]);
  });

  test("unknown keys warn, anchors don't", () => {
    const { errors, warnings } = validateRecipe(
      base([{ id: "a", source: { type: "web", wait: 500 }, layuot: "single" }], { _anchors: { x: 1 } }),
    );
    expect(errors).toEqual([]);
    expect(warnings).toEqual([
      'shot "a": unknown key "layuot" (did you mean "layout"?); it will be ignored',
      'shot "a" source: unknown key "wait" (did you mean "waitFor"?); it will be ignored',
    ]);
  });

  test("html assets are checked as sources", () => {
    const { errors } = validateRecipe(base([{ id: "a", source: { type: "html", template: "palette", assets: { logo: { type: "figmaa" } } } }]));
    expect(errors).toEqual(['shot "a" source assets.logo: type "figmaa" isn\'t a source type (did you mean "figma"?)']);
  });

  test("component sources", () => {
    expect(validateRecipe(base([{ id: "a", source: { type: "web", component: ".card" } }, { id: "b", source: { type: "web", component: [".trigger", "[role=menu]"] } }]))).toEqual({ errors: [], warnings: [] });
    const { errors, warnings } = validateRecipe(base([{ id: "a", source: { type: "web", component: [".x", 3], frame: "iphone", selector: ".y" } }]));
    expect(errors).toEqual([
      'shot "a" source: `component` is a selector, or a list of them.',
      'shot "a" source: a component can\'t go in a device frame; drop `frame`, or capture the page instead.',
    ]);
    expect(warnings).toEqual(['shot "a" source: `component` and `selector` both set; `component` wins']);
  });

  test("auth, headers, cookies, and motion.container validate cleanly", () => {
    const ok = validateRecipe(
      base([
        {
          id: "app",
          source: {
            type: "web",
            auth: "~/.pshot/auth/app.json",
            headers: { "x-bypass": "${BYPASS_TOKEN}" },
            cookies: [{ name: "session", value: "abc123" }],
          },
          layout: "single",
          motion: { kind: "scroll", container: "#pane", to: "end", duration: 2 },
        },
      ]),
    );
    expect(ok).toEqual({ errors: [], warnings: [] });

    const bad = validateRecipe(
      base([
        {
          id: "bad",
          source: { type: "web", auth: "", headers: "nope", cookies: [{ name: "only-name" }] },
        },
      ]),
    );
    expect(bad.errors).toEqual([
      'shot "bad" source: `headers` must be a map of header name → value.',
      'shot "bad" source cookies[0]: needs `name` and `value`.',
      'shot "bad" source: `auth` must be a path to a Playwright storageState JSON file.',
    ]);
  });

  test("every recipe in recipes/ is valid", () => {
    const dir = join(import.meta.dir, "..", "recipes");
    for (const f of readdirSync(dir).filter((f) => f.endsWith(".yaml"))) {
      const { errors } = validateRecipe(YAML.parse(readFileSync(join(dir, f), "utf8")));
      expect({ f, errors }).toEqual({ f, errors: [] });
    }
  });
});
