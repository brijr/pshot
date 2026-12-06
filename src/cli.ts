#!/usr/bin/env bun
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { type ParseArgsConfig, parseArgs } from "node:util";
import YAML from "yaml";
import { closeBrowser } from "./browser";
import { ROOT } from "./capture";
import { listSims } from "./capture/ios";
import { listWindows } from "./capture/mac";
import { loginWeb } from "./capture/web";
import { contactSheet } from "./deliver/contact";
import { runShot, type ShotReport, type StillFormat } from "./pipeline";
import type { Recipe, Theme } from "./types";
import { setup } from "./setup";
import { doctor } from "./doctor";
import { expandHome } from "./util";
import { formatProblems, validateRecipe } from "./validate";
import { initVideo, listVideos, printGrid, runVideo, studio } from "./video";

const HELP = `pshot: product shots of your work

  pshot [recipe] [options]       Capture + render a recipe. Defaults to ./shots.yaml;
                                 a bare name runs pshot's own recipes/<name>.yaml.
  pshot init [url]               Write a starter ./shots.yaml for this project
  pshot check [recipe]           Validate a recipe without capturing anything
  pshot login <url> [--out file] Sign in via Chromium and save Playwright auth state
  pshot contact [project]        Rebuild the contact sheet (default: ./shots.yaml's project)
  pshot windows                  List on-screen macOS windows (for mac sources)
  pshot sims                     List iOS simulators
  pshot setup [photos|video]     Install (or add later) product shots, product videos, or both
  pshot doctor                   Check what's installed and how to fix what isn't

Video (Remotion; built-in templates + project-local compositions in ./video/)
  pshot video --list             List built-in and local ./video/ compositions
  pshot video init [name]        Scaffold a project-local composition in ./video/<name>/
  pshot video <id|path> --grid   Print the beat-grid state list
  pshot video <id|path> --beats  Render the 1-frame-per-beat QA sheet (_beats-<ratio>.png)
  pshot video <id|path|yaml>     Render 60fps H.264 (yuv420p, bt709, +faststart)
  pshot studio [id|path]         Open Remotion Studio to scrub live
    --ratio 16:10              16:9 (1920×1080), 16:10 (1920×1200), 1:1 (1440×1440); comma list ok
    --backdrop <path|preset>   Painting image, or warm-gray / dark / light
    --prop key=value           Pass template/composition props (repeatable, stages local images)
    --sfx                      UI sound effects (clicks, keys); writes <id>-<ratio>-sound.mp4
    --audio <file>             Optional soundtrack (videos are silent by default)
    --web                      Also write 1600px CRF 26 -web.mp4 + -poster.webp
    --poster                   Also write a 1600px -poster.webp (use --poster-frame <n>, default 0)
    --frames 0-119             Render a frame range only
    --no-blur                  Skip camera motion blur

Options
  --shot a,b         Only these shot ids
  --theme dark       Only one theme
  --format png       Still output format: png (default), webp, or jpg
  --web              Also write lightweight 1600px web exports (-web.webp / -web.mp4 + poster)
  --poster           Also write a 1600px -poster.webp for motion videos
  --backdrop <path>  Canvas background image (supports {theme}, or "none" to disable)
  --out <dir>        Also copy this run's finals into <dir> (e.g. public/work)
  --xl               Render 4800×3600 (captures at 3×)
  --reuse            Reuse existing raw captures/recordings
  --no-motion        Skip videos
  --motion-only      Only videos
  --no-contact       Skip contact sheet
  --version          Print the version

Finals and contact sheets live in ${join(ROOT, "output")}/<project>/.
Every recipe option: ${join(ROOT, "docs", "recipes.md")}
`;

const TEMPLATE = (project: string, url: string) => `# pshot recipe. Every option: ${join(ROOT, "docs", "recipes.md")}
# Check it with \`pshot check\`, render with \`pshot\`, iterate with \`pshot --shot <id> --reuse\`.
project: ${project}
defaults:
  web:
    url: ${url}
    viewport: 1280x800

shots:
  # Above the fold, unframed.
  - id: home
    source: { type: web }
    layout: single

  # Close-up running off the right and bottom edges.
  - id: home-corner
    source: { type: web }
    layout: bleed
    options: { edge: corner, zoom: 1.4, insetX: 0.1, insetY: 0.12 }

  # MacBook + iPhone. Point the iPhone at a different page (url: ${url.replace(/\/$/, "")}/…)
  # so each device shows something new.
  - id: devices
    sources:
      - { type: web, frame: macbook }
      - { type: web, frame: iphone }
    layout: duo
    options: { scale: 0.72, overlap: 0.06, dropB: 0.04 }
`;

/** pshot's own .env (e.g. FIGMA_TOKEN), whatever folder it's run from. Existing env vars win. */
async function loadEnv() {
  const file = Bun.file(join(ROOT, ".env"));
  if (!(await file.exists())) return;
  for (const line of (await file.text()).split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && m[2] && process.env[m[1]!] === undefined) process.env[m[1]!] = m[2].replace(/^["']|["']$/g, "");
  }
}

/** Find, parse and validate a recipe: a file path, or a bare name from pshot's own recipes/. */
async function loadRecipe(name: string): Promise<{ path: string; recipe: Recipe }> {
  const path = existsSync(name) ? resolve(name) : join(ROOT, "recipes", name.endsWith(".yaml") ? name : `${name}.yaml`);
  if (!existsSync(path)) {
    if (name === "shots.yaml") throw new Error("No shots.yaml here. Run `pshot init <url>` to write one.");
    throw new Error(`Recipe not found: ${name} (no file here, and no ${path})`);
  }
  let parsed: unknown;
  try {
    parsed = YAML.parse(await Bun.file(path).text());
  } catch (e) {
    throw new Error(`✗ ${basename(path)} isn't valid YAML: ${(e as Error).message}`);
  }
  const problems = validateRecipe(parsed);
  const report = formatProblems(basename(path), problems);
  if (problems.errors.length) throw new Error(`${report}\n\nEvery option: ${join(ROOT, "docs", "recipes.md")}`);
  if (report) console.log(report);
  const recipe = parsed as Recipe;
  // Relative paths inside a recipe resolve from the recipe's own folder.
  recipe.dir = dirname(path);
  return { path, recipe };
}

function parseArgsOrHelp<const T extends ParseArgsConfig>(config: T): ReturnType<typeof parseArgs<T>> {
  try {
    return parseArgs(config);
  } catch (e) {
    throw new Error(`${(e as Error).message.split(". To specify")[0]}. Run \`pshot --help\` for options.`);
  }
}

async function version() {
  const pkg = await Bun.file(join(ROOT, "package.json")).json();
  const sha = Bun.spawnSync(["git", "rev-parse", "--short", "HEAD"], { cwd: ROOT }).stdout.toString().trim();
  return `pshot ${pkg.version ?? "0.0.0"}${sha ? ` (${sha})` : ""}`;
}

async function main() {
  await loadEnv();
  const { values, positionals } = parseArgsOrHelp({
    allowPositionals: true,
    options: {
      shot: { type: "string" },
      theme: { type: "string" },
      xl: { type: "boolean", default: false },
      reuse: { type: "boolean", default: false },
      "no-motion": { type: "boolean", default: false },
      "motion-only": { type: "boolean", default: false },
      "no-contact": { type: "boolean", default: false },
      backdrop: { type: "string" },
      out: { type: "string" },
      ratio: { type: "string" },
      audio: { type: "string" },
      beats: { type: "boolean", default: false },
      "beat-offset": { type: "string" },
      grid: { type: "boolean", default: false },
      list: { type: "boolean", default: false },
      frames: { type: "string" },
      "no-blur": { type: "boolean", default: false },
      sfx: { type: "boolean", default: false },
      web: { type: "boolean", default: false },
      poster: { type: "boolean", default: false },
      "poster-frame": { type: "string" },
      format: { type: "string" },
      prop: { type: "string", multiple: true },
      help: { type: "boolean", short: "h" },
      version: { type: "boolean", short: "v" },
    },
  });
  let [cmd, arg, arg2] = positionals;
  if (values.help) return console.log(HELP);
  if (values.version) return console.log(await version());
  if (values.theme && values.theme !== "dark" && values.theme !== "light") throw new Error(`--theme must be dark or light (got "${values.theme}")`);
  if (values.format && !["png", "webp", "jpg"].includes(values.format)) throw new Error(`--format must be png, webp, or jpg (got "${values.format}")`);
  if (!cmd) {
    if (!existsSync("shots.yaml")) return console.log(HELP);
    cmd = "shots.yaml";
  }

  if (cmd === "setup") return setup(arg);
  if (cmd === "doctor") return doctor();
  if (cmd === "login") {
    if (!arg) throw new Error("Usage: pshot login <url> [--out ~/.pshot/auth/site.json]");
    await loginWeb(arg, values.out);
    return;
  }

  if (cmd === "video" || cmd === "studio") {
    if (cmd === "video" && arg === "init") return initVideo(arg2);
    const opts = {
      ratio: values.ratio,
      backdrop: values.backdrop,
      audio: values.audio,
      beats: values.beats,
      beatOffset: values["beat-offset"],
      out: values.out,
      blur: !values["no-blur"],
      frames: values.frames,
      sfx: values.sfx,
      web: values.web,
      poster: values.poster,
      posterFrame: values["poster-frame"],
      props: values.prop,
    };
    if (cmd === "studio") return studio(arg, opts);
    if (values.list || !arg) return listVideos();
    if (values.grid) return printGrid(arg);
    return runVideo(arg, opts);
  }

  if (cmd === "init") {
    if (existsSync("shots.yaml")) throw new Error("shots.yaml already exists here. Edit it, or run `pshot check` to validate it.");
    const project = basename(process.cwd()).toLowerCase().replace(/[^a-z0-9-]+/g, "-");
    await Bun.write("shots.yaml", TEMPLATE(project, arg ?? "http://localhost:3000"));
    console.log(`✓ wrote shots.yaml (project: ${project}). Edit it, then run \`pshot\`.`);
    return;
  }

  if (cmd === "windows") {
    for (const w of await listWindows()) console.log(`${w.id}\t${w.app}\t${w.title}\t${w.width}×${w.height}`);
    return;
  }
  if (cmd === "sims") {
    for (const s of await listSims()) console.log(`${s.state === "Booted" ? "●" : " "} ${s.name}\t${s.udid}`);
    return;
  }
  if (cmd === "contact") {
    const local = !arg && existsSync("shots.yaml") ? (await loadRecipe("shots.yaml")).recipe : undefined;
    const project = arg ?? local?.project;
    if (!project) throw new Error("Usage: pshot contact <project> (or run it next to a shots.yaml)");
    if (!existsSync(join(ROOT, "output", project))) throw new Error(`No finals for "${project}" yet (${join(ROOT, "output", project)})`);
    const sheet = await contactSheet(project, local?.shots.map((s) => s.id));
    console.log(sheet ?? `No finals in ${join(ROOT, "output", project)}`);
    return;
  }

  if (cmd === "check") {
    const { path, recipe } = await loadRecipe(arg ?? "shots.yaml");
    console.log(`✓ ${basename(path)}: ${recipe.shots.length} shot(s) (${recipe.shots.map((s) => s.id).join(", ")})`);
    return;
  }

  const { path, recipe } = await loadRecipe(cmd);
  const only = values.shot?.split(",").map((s) => s.trim());
  const unknown = only?.filter((id) => !recipe.shots.some((s) => s.id === id)) ?? [];
  if (unknown.length) throw new Error(`No shot "${unknown.join('", "')}" in ${basename(path)}. Shots: ${recipe.shots.map((s) => s.id).join(", ")}`);
  const shots = recipe.shots.filter((s) => !only || only.includes(s.id));

  const cliBackdrop: false | string | undefined =
    values.backdrop === undefined
      ? undefined
      : values.backdrop === "none" || values.backdrop === "false"
        ? false
        : resolve(expandHome(values.backdrop));

  const reports: ShotReport[] = [];
  const failures: string[] = [];
  for (const shot of shots) {
    try {
      reports.push(
        ...(await runShot(recipe, shot, {
          xl: values.xl!,
          reuse: values.reuse!,
          motion: !values["no-motion"],
          stills: !values["motion-only"],
          themes: values.theme ? [values.theme as Theme] : undefined,
          backdrop: cliBackdrop,
          format: values.format as StillFormat | undefined,
          web: values.web,
          poster: values.poster,
        })),
      );
    } catch (e) {
      failures.push(`${shot.id}: ${(e as Error).message}`);
      console.error(`  ✗ ${shot.id}: ${(e as Error).message}`);
    }
  }

  const outDir = join(ROOT, "output", recipe.project);
  // Drop finals from shots that are no longer in the recipe, so they can't be delivered by mistake.
  const ids = new Set(recipe.shots.map((s) => s.id));
  if (existsSync(outDir)) {
    for (const f of readdirSync(outDir)) {
      const m = f.match(/^(.+)-(dark|light)(@xl)?(-web|-poster)?\.(png|webp|jpg|mp4)$/);
      if (m && !ids.has(m[1]!)) {
        rmSync(join(outDir, f));
        console.log(`  − removed stale ${f}`);
      }
    }
  }
  if (reports.length) await Bun.write(join(outDir, "_report.json"), JSON.stringify({ reports, failures }, null, 2));
  if (reports.length) console.log(`\nfinals → ${outDir}/`);
  if (!values["no-contact"] && reports.length) {
    const sheet = await contactSheet(recipe.project, recipe.shots.map((s) => s.id));
    if (sheet) console.log(`contact sheet → ${sheet}`);
  }
  if (values.out && reports.length) {
    const dest = resolve(values.out);
    mkdirSync(dest, { recursive: true });
    const files = reports.flatMap((r) => r.outputs);
    for (const f of files) copyFileSync(f, join(dest, basename(f)));
    console.log(`\n→ copied ${files.length} final(s) to ${dest}`);
  }
  const warns = reports.flatMap((r) => r.qa.filter((q) => q.level === "warn").map((q) => `${r.shot}/${r.theme}: ${q.msg}`));
  if (warns.length) console.log(`\n⚠ ${warns.length} QA warning(s):\n  ${warns.join("\n  ")}`);
  if (failures.length) {
    console.log(`\n✗ ${failures.length} shot(s) failed`);
    process.exitCode = 1;
  }
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(closeBrowser);
