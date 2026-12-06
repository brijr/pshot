import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";
import YAML from "yaml";
import { durationInFrames, framesPerBeat, sampleFrame, type BeatGrid } from "../../remotion/lib/beats";
import { CANVASES, DEFAULT_PROPS, isRatio, RATIOS, type Ratio, ratioSlug, type VideoProps } from "../../remotion/lib/presets";
import { VIDEOS } from "../../remotion/registry";
import { ROOT } from "../capture";
import { hasVideo, notInstalled } from "../setup";
import { cleanEnv, expandHome, log, run } from "../util";

/**
 * `pshot video` and `pshot studio`: Remotion compositions (built-in in remotion/ OR project-local
 * in ./video/<id>/ or any folder), rendered with pshot's conventions (beat-grid QA sheet first,
 * then 60fps H.264, yuv420p, bt709, +faststart, plus optional --web and --poster exports).
 */

const BUILTIN_ENTRY = join(ROOT, "remotion", "index.ts");
const PUBLIC = join(ROOT, ".cache", "video-public");
/**
 * GPU rendering. Chrome's default software path draws large box-shadow blurs in visible bands (obvious on
 * flat canvases); ANGLE (Metal on macOS) renders them smoothly and faster. SwANGLE where there's no GPU.
 */
const chromiumOptions = { gl: process.platform === "darwin" ? "angle" : "swangle" } as const;

export type VideoOptions = {
  ratio?: string;
  backdrop?: string;
  audio?: string;
  beats?: boolean;
  beatOffset?: string;
  out?: string;
  blur?: boolean;
  frames?: string;
  sfx?: boolean;
  web?: boolean;
  poster?: boolean;
  posterFrame?: string;
  props?: string[];
};

export type ResolvedVideo = {
  id: string;
  title: string;
  grid: BeatGrid;
  backdrop?: string;
  local: boolean;
  entryFile?: string;
  beatsFile?: string;
};

type Job = {
  target: string;
  project: string;
  ratios: Ratio[];
  backdrop?: string;
  audio?: string;
  data?: Record<string, unknown>;
  baseDir: string;
};

const IMAGE_EXT = /\.(png|jpe?g|webp|avif|gif|svg)$/i;

/** Discover project-local compositions in `./video/<id>/` (containing beats.ts + index.tsx). */
async function discoverLocalVideos(cwd = process.cwd()): Promise<ResolvedVideo[]> {
  const dir = join(cwd, "video");
  if (!existsSync(dir)) return [];
  const found: ResolvedVideo[] = [];
  for (const name of readdirSync(dir).sort()) {
    const sub = join(dir, name);
    try {
      if (!statSync(sub).isDirectory()) continue;
      if (existsSync(join(sub, "beats.ts")) && existsSync(join(sub, "index.tsx"))) {
        found.push(await loadLocalComposition(sub));
      }
    } catch {}
  }
  return found;
}

async function loadLocalComposition(inputPath: string): Promise<ResolvedVideo> {
  const abs = resolve(expandHome(inputPath));
  const isDir = existsSync(abs) && statSync(abs).isDirectory();
  const dir = isDir ? abs : dirname(abs);
  const entryFile = isDir ? join(dir, "index.tsx") : abs;
  const beatsFile = join(dir, "beats.ts");
  if (!existsSync(entryFile)) throw new Error(`Local composition entry not found: ${entryFile}`);
  if (!existsSync(beatsFile)) throw new Error(`Local composition needs a beats.ts next to ${basename(entryFile)} (expected ${beatsFile})`);
  const mod = (await import(`${pathToFileURL(beatsFile).href}?t=${statSync(beatsFile).mtimeMs}`)) as {
    grid?: BeatGrid;
    title?: string;
    backdrop?: string;
  };
  if (!mod.grid || !Array.isArray(mod.grid.states)) {
    throw new Error(`${beatsFile} must export \`grid\` (a BeatGrid with bpm, fps, beats, states)`);
  }
  const id = basename(dir)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-|-$/g, "") || "video";
  return {
    id,
    title: mod.title ?? `Local · ${basename(dir)}`,
    grid: mod.grid,
    backdrop: mod.backdrop,
    local: true,
    entryFile,
    beatsFile,
  };
}

/** Resolve a built-in composition id, a local `./video/<id>`, or a filesystem path to a composition. */
export async function resolveVideo(idOrPath: string, baseDir = process.cwd()): Promise<ResolvedVideo> {
  const builtin = VIDEOS[idOrPath];
  if (builtin) return { id: idOrPath, title: builtin.title, grid: builtin.grid, backdrop: builtin.backdrop, local: false };

  const expanded = expandHome(idOrPath);
  const candidates = [resolve(baseDir, expanded), join(baseDir, "video", idOrPath), join(process.cwd(), "video", idOrPath)];
  for (const c of candidates) {
    if (!existsSync(c)) continue;
    if (statSync(c).isDirectory() && existsSync(join(c, "index.tsx"))) return loadLocalComposition(c);
    if (statSync(c).isFile() && /\.(tsx|jsx|ts)$/.test(c)) return loadLocalComposition(c);
  }
  throw new Error(`No video composition "${idOrPath}". Run \`pshot video --list\`, or scaffold one with \`pshot video init ${idOrPath}\`.`);
}

export async function listVideos() {
  for (const [id, v] of Object.entries(VIDEOS)) {
    const g = v.grid;
    console.log(`${id}\t${g.beats} beats @ ${g.bpm} BPM = ${(durationInFrames(g) / g.fps).toFixed(1)}s${g.loop ? " (loop)" : ""}\t${v.title}`);
  }
  const locals = await discoverLocalVideos();
  if (locals.length) {
    console.log("\nLocal (./video/):");
    for (const v of locals) {
      const g = v.grid;
      console.log(`${v.id}\t${g.beats} beats @ ${g.bpm} BPM = ${(durationInFrames(g) / g.fps).toFixed(1)}s${g.loop ? " (loop)" : ""}\t${v.title}`);
    }
  }
}

export async function printGrid(idOrPath: string, baseDir = process.cwd()) {
  const v = await resolveVideo(idOrPath, baseDir);
  const g = v.grid;
  const fpb = framesPerBeat(g);
  console.log(`\n${v.id}: ${g.bpm} BPM, ${g.fps}fps, ${fpb} frames/beat, ${g.beats} beats = ${(durationInFrames(g) / g.fps).toFixed(2)}s${g.loop ? ", seamless loop" : ""}`);
  for (const s of g.states) {
    console.log(`  B${String(s.beat).padStart(2, "0")}  ${(s.beat * (60 / g.bpm)).toFixed(1).padStart(5)}s  f${String(s.beat * fpb).padStart(4)}  ${s.state}`);
  }
  console.log("");
}

function parseRatios(r: string | undefined): Ratio[] {
  const list = (r ?? "16:10").split(",").map((s) => s.trim().replace("x", ":"));
  for (const x of list) if (!isRatio(x)) throw new Error(`Unknown ratio "${x}" (use ${Object.keys(RATIOS).join(", ")})`);
  return list as Ratio[];
}

function parseCliProps(raw?: string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const item of raw ?? []) {
    const eq = item.indexOf("=");
    if (eq <= 0) throw new Error(`--prop must look like key=value (got "${item}")`);
    const key = item.slice(0, eq).trim();
    const val = item.slice(eq + 1).trim();
    if (val === "true") out[key] = true;
    else if (val === "false") out[key] = false;
    else if (val !== "" && !Number.isNaN(Number(val)) && !/^\d+x\d+$/.test(val)) out[key] = Number(val);
    else out[key] = val;
  }
  return out;
}

/** A composition id/path, or a YAML file with `videos: [{ composition, ratio, backdrop, audio, props }]`. */
async function jobs(arg: string, o: VideoOptions): Promise<Job[]> {
  const cliProps = parseCliProps(o.props);
  if (/\.ya?ml$/.test(arg)) {
    const path = resolve(expandHome(arg));
    const baseDir = dirname(path);
    const doc = YAML.parse(await Bun.file(path).text()) as {
      project?: string;
      videos: Array<{ composition: string; ratio?: string; backdrop?: string; audio?: string; props?: Record<string, unknown> }>;
    };
    if (!doc || !Array.isArray(doc.videos) || !doc.videos.length) {
      throw new Error(`${basename(path)} needs a \`videos:\` list with at least one composition.`);
    }
    const rel = (p?: string) => (p && !(p in CANVASES) ? resolve(baseDir, expandHome(p)) : p);
    return doc.videos.map((v) => ({
      target: v.composition,
      project: doc.project ?? basename(v.composition, extname(v.composition)),
      ratios: parseRatios(o.ratio ?? v.ratio),
      backdrop: o.backdrop ?? rel(v.backdrop),
      audio: o.audio ?? rel(v.audio),
      data: { ...(v.props ?? {}), ...cliProps },
      baseDir,
    }));
  }
  const v = await resolveVideo(arg);
  return [
    {
      target: arg,
      project: v.id,
      ratios: parseRatios(o.ratio),
      backdrop: o.backdrop ?? v.backdrop,
      audio: o.audio,
      data: Object.keys(cliProps).length ? cliProps : undefined,
      baseDir: process.cwd(),
    },
  ];
}

/** Copy a backdrop into the public dir, downsized to 2× the largest frame (never upscaled). */
async function stageBackdrop(b: string | undefined): Promise<string> {
  if (!b) return DEFAULT_PROPS.backdrop;
  if (b in CANVASES) return b;
  const src = resolve(expandHome(b));
  if (!existsSync(src)) throw new Error(`Backdrop not found: ${b} (or use ${Object.keys(CANVASES).join(", ")})`);
  const key = createHash("sha1").update(src).update(String(Bun.file(src).lastModified)).digest("hex").slice(0, 10);
  const rel = `backdrops/${basename(src, extname(src))}-${key}.jpg`;
  const dest = join(PUBLIC, rel);
  if (!existsSync(dest)) {
    mkdirSync(dirname(dest), { recursive: true });
    const meta = await sharp(src).metadata();
    if ((meta.width ?? 0) < 1920) console.log(`   ! backdrop is ${meta.width}px wide; it will be upscaled on a 1920px frame`);
    await sharp(src).rotate().resize({ width: 3840, height: 2880, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 92, mozjpeg: true }).toFile(dest);
  }
  return rel;
}

/** Recursively stage any local image paths inside composition `data` into PUBLIC/media/. */
async function stageMediaData(value: unknown, baseDir: string): Promise<unknown> {
  if (typeof value === "string") {
    if (!IMAGE_EXT.test(value) || /^https?:\/\//i.test(value)) return value;
    const expanded = expandHome(value);
    const candidate = existsSync(resolve(baseDir, expanded))
      ? resolve(baseDir, expanded)
      : existsSync(join(ROOT, expanded))
        ? join(ROOT, expanded)
        : undefined;
    if (!candidate) return value;
    const key = createHash("sha1").update(candidate).update(String(Bun.file(candidate).lastModified)).digest("hex").slice(0, 10);
    const ext = extname(candidate).toLowerCase();
    const rel = `media/${basename(candidate, ext)}-${key}${ext}`;
    const dest = join(PUBLIC, rel);
    if (!existsSync(dest)) {
      mkdirSync(dirname(dest), { recursive: true });
      copyFileSync(candidate, dest);
    }
    return rel;
  }
  if (Array.isArray(value)) return Promise.all(value.map((x) => stageMediaData(x, baseDir)));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = await stageMediaData(v, baseDir);
    return out;
  }
  return value;
}

function stageAudio(a: string | undefined): string | null {
  if (!a) return null;
  const src = resolve(expandHome(a));
  if (!existsSync(src)) throw new Error(`Audio not found: ${a}`);
  const rel = `audio/${basename(src)}`;
  mkdirSync(join(PUBLIC, "audio"), { recursive: true });
  copyFileSync(src, join(PUBLIC, rel));
  return rel;
}

/** Resolve `pshot/video`, React, and Remotion from pshot's own remotion/ package so project-local videos need zero deps. */
function remotionWebpackOverride(config: Record<string, any>) {
  const remotionNodeModules = join(ROOT, "remotion", "node_modules");
  return {
    ...config,
    resolve: {
      ...config.resolve,
      alias: {
        ...(config.resolve?.alias ?? {}),
        "pshot/video": join(ROOT, "remotion", "lib", "index.ts"),
        react: join(remotionNodeModules, "react"),
        "react-dom": join(remotionNodeModules, "react-dom"),
        remotion: join(remotionNodeModules, "remotion"),
        "@remotion/motion-blur": join(remotionNodeModules, "@remotion", "motion-blur"),
      },
      modules: [...(config.resolve?.modules ?? ["node_modules"]), remotionNodeModules],
    },
  };
}

/** Generate a lightweight Remotion entry point for a project-local composition without touching pshot's git tree. */
async function ensureLocalEntry(v: ResolvedVideo): Promise<{ entry: string; configPath: string; cacheKey: string }> {
  const hash = createHash("sha1").update(v.entryFile!).digest("hex").slice(0, 10);
  const dir = join(ROOT, ".cache", "external", `${v.id}-${hash}`);
  mkdirSync(dir, { recursive: true });
  const entry = join(dir, "entry.tsx");
  const configPath = join(dir, "remotion.config.ts");
  const libIndex = join(ROOT, "remotion", "lib", "index.ts");
  const remotionNm = join(ROOT, "remotion", "node_modules");
  const entryCode = `import React from "react";
import { Composition, registerRoot } from "remotion";
import * as CompMod from ${JSON.stringify(v.entryFile!)};
import * as BeatsMod from ${JSON.stringify(v.beatsFile!)};
import { DEFAULT_PROPS, durationInFrames, RATIOS, type VideoProps } from ${JSON.stringify(libIndex)};

const Comp = (CompMod.default ?? Object.values(CompMod).find((x) => typeof x === "function")) as React.FC<VideoProps>;
const grid = BeatsMod.grid;

const Root: React.FC = () => (
  <Composition
    id={${JSON.stringify(v.id)}}
    component={Comp}
    durationInFrames={durationInFrames(grid)}
    fps={grid.fps}
    width={RATIOS["16:10"].width}
    height={RATIOS["16:10"].height}
    defaultProps={{ ...DEFAULT_PROPS, ...(BeatsMod.backdrop ? { backdrop: BeatsMod.backdrop } : {}) }}
    calculateMetadata={({ props }) => RATIOS[props.ratio] ?? RATIOS["16:10"]}
  />
);

registerRoot(Root);
`;
  const configCode = `import { Config } from ${JSON.stringify(join(remotionNm, "@remotion", "cli", "config"))};
Config.overrideWebpackConfig((config) => ({
  ...config,
  resolve: {
    ...config.resolve,
    alias: {
      ...(config.resolve?.alias ?? {}),
      "pshot/video": ${JSON.stringify(libIndex)},
      react: ${JSON.stringify(join(remotionNm, "react"))},
      "react-dom": ${JSON.stringify(join(remotionNm, "react-dom"))},
      remotion: ${JSON.stringify(join(remotionNm, "remotion"))},
      "@remotion/motion-blur": ${JSON.stringify(join(remotionNm, "@remotion", "motion-blur"))},
    },
    modules: [...(config.resolve?.modules ?? ["node_modules"]), ${JSON.stringify(remotionNm)}],
  },
}));
`;
  await Bun.write(entry, entryCode);
  await Bun.write(configPath, configCode);
  return { entry, configPath, cacheKey: `${v.id}-${hash}` };
}

const bundles = new Map<string, Promise<string>>();
async function serveUrl(v: ResolvedVideo) {
  const key = v.local ? `local:${v.entryFile}` : "builtin";
  let p = bundles.get(key);
  if (!p) {
    p = (async () => {
      const { bundle } = await import("../../remotion/render");
      mkdirSync(PUBLIC, { recursive: true });
      if (v.local) {
        const { entry, cacheKey } = await ensureLocalEntry(v);
        log(`bundle ${v.id} (${dirname(v.entryFile!)})`);
        return bundle({
          entryPoint: entry,
          publicDir: PUBLIC,
          outDir: join(ROOT, ".cache", "video-bundle", cacheKey),
          webpackOverride: remotionWebpackOverride,
        });
      }
      log("bundle remotion/");
      return bundle({
        entryPoint: BUILTIN_ENTRY,
        publicDir: PUBLIC,
        outDir: join(ROOT, ".cache", "video-bundle", "builtin"),
        webpackOverride: remotionWebpackOverride,
      });
    })();
    bundles.set(key, p);
  }
  return p;
}

/** Encode a lightweight web-ready MP4 (1600px wide, CRF 26, +faststart) from a master video. */
export async function encodeWebVideo(master: string, webOut: string, hasAudio: boolean) {
  await run([
    "ffmpeg",
    "-y",
    "-loglevel",
    "error",
    "-i",
    master,
    "-vf",
    "scale=1600:-2:flags=lanczos",
    "-c:v",
    "libx264",
    "-profile:v",
    "high",
    "-preset",
    "slow",
    "-crf",
    "26",
    "-pix_fmt",
    "yuv420p",
    "-colorspace",
    "bt709",
    "-color_primaries",
    "bt709",
    "-color_trc",
    "bt709",
    "-movflags",
    "+faststart",
    ...(hasAudio ? ["-c:a", "aac", "-b:a", "128k"] : ["-an"]),
    webOut,
  ]);
}

/** Extract a 1600px wide WebP poster still from a rendered video. */
export async function extractPoster(video: string, posterOut: string, frameIndex = 0, fps = 60) {
  const tmp = `${posterOut}.tmp.png`;
  const ss = (Math.max(0, frameIndex) / fps).toFixed(4);
  await run(["ffmpeg", "-y", "-loglevel", "error", "-ss", ss, "-i", video, "-frames:v", "1", "-vf", "scale=1600:-2:flags=lanczos", tmp]);
  await sharp(tmp).webp({ quality: 86 }).toFile(posterOut);
  rmSync(tmp, { force: true });
}

export async function runVideo(arg: string | undefined, o: VideoOptions) {
  if (!hasVideo()) throw notInstalled("video");
  if (!arg) throw new Error("Usage: pshot video <composition|path|videos.yaml> [--beats] [--ratio 16:10] [--backdrop <path|warm-gray|dark>]");
  const { openBrowser, renderMedia, renderStill, selectComposition } = await import("../../remotion/render");
  const outputs: string[] = [];
  for (const job of await jobs(arg, o)) {
    const v = await resolveVideo(job.target, job.baseDir);
    const grid = v.grid;
    await printGrid(job.target, job.baseDir);
    const backdrop = await stageBackdrop(job.backdrop ?? v.backdrop);
    const audio = stageAudio(job.audio);
    const data = job.data ? ((await stageMediaData(job.data, job.baseDir)) as Record<string, unknown>) : undefined;
    const url = await serveUrl(v);
    const outDir = join(ROOT, "output", job.project);
    mkdirSync(outDir, { recursive: true });
    for (const ratio of job.ratios) {
      const props: VideoProps = { ratio, backdrop, audio, motionBlur: o.blur !== false, sfx: Boolean(o.sfx), ...(data ? { data } : {}) };
      const composition = await selectComposition({ serveUrl: url, id: v.id, inputProps: props, chromiumOptions });
      if (o.beats) {
        const sheet = join(outDir, `_beats-${ratioSlug(ratio)}.png`);
        const offset = o.beatOffset ? Number(o.beatOffset) : 0.75;
        const browser = await openBrowser("chrome", { chromiumOptions });
        const tmp = join(ROOT, ".cache", "beats", v.id, ratioSlug(ratio));
        rmSync(tmp, { recursive: true, force: true });
        mkdirSync(tmp, { recursive: true });
        try {
          const stills: string[] = [];
          for (const s of grid.states) {
            const frame = sampleFrame(grid, s.beat, offset);
            const output = join(tmp, `b${String(s.beat).padStart(2, "0")}.png`);
            await renderStill({
              composition,
              serveUrl: url,
              frame,
              output,
              inputProps: { ...props, motionBlur: false },
              puppeteerInstance: browser,
              imageFormat: "png",
              chromiumOptions,
            });
            stills.push(output);
            process.stdout.write(`\r  beat ${s.beat + 1}/${grid.beats}`);
          }
          process.stdout.write("\n");
          await beatSheet(v.id, grid, ratio, offset, stills, sheet);
        } finally {
          await browser.close({ silent: true });
        }
        console.log(`beat sheet → ${sheet}`);
        outputs.push(sheet);
        continue;
      }
      const range = o.frames?.split("-").map(Number) as [number, number] | undefined;
      // A frame-range preview never overwrites the full render.
      const name = `${v.id}-${ratioSlug(ratio)}${props.sfx || audio ? "-sound" : ""}${range ? `-f${range[0]}-${range[1]}` : ""}`;
      const final = join(outDir, `${name}.mp4`);
      const raw = join(ROOT, ".cache", `${name}.raw.mp4`);
      log(`render ${v.id} ${ratio} ${composition.width}×${composition.height} @${composition.fps}fps, ${composition.durationInFrames} frames`);
      let last = -1;
      await renderMedia({
        composition,
        serveUrl: url,
        codec: "h264",
        crf: 14,
        x264Preset: "slow",
        pixelFormat: "yuv420p",
        colorSpace: "bt709",
        imageFormat: "png",
        inputProps: props,
        chromiumOptions,
        outputLocation: raw,
        overwrite: true,
        frameRange: range ?? null,
        onProgress: ({ progress }: { progress: number }) => {
          const pct = Math.floor(progress * 100);
          if (pct !== last && pct % 5 === 0) process.stdout.write(`\r  ${pct}%`);
          last = pct;
        },
      });
      process.stdout.write("\n");
      // Move the moov atom up front so X/Dribbble start playback before the whole file arrives.
      await run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-c", "copy", "-movflags", "+faststart", final]);
      rmSync(raw, { force: true });
      console.log(`video → ${final}`);
      outputs.push(final);

      if (o.web) {
        const webOut = join(outDir, `${name}-web.mp4`);
        await encodeWebVideo(final, webOut, Boolean(props.sfx || audio));
        console.log(`web video → ${webOut}`);
        outputs.push(webOut);
      }
      if (o.poster || o.web) {
        const posterOut = join(outDir, `${name}-poster.webp`);
        const pf = o.posterFrame ? Number(o.posterFrame) : 0;
        await extractPoster(final, posterOut, pf, composition.fps);
        console.log(`poster → ${posterOut}`);
        outputs.push(posterOut);
      }
    }
  }
  if (o.out && outputs.length) {
    const dest = resolve(expandHome(o.out));
    mkdirSync(dest, { recursive: true });
    for (const f of outputs) copyFileSync(f, join(dest, basename(f)));
    console.log(`→ copied ${outputs.length} file(s) to ${dest}`);
  }
}

/** Scaffold a project-local video composition in `./video/<name>/` (zero dependencies, keeps pshot clean). */
export async function initVideo(nameArg?: string) {
  const slug = (nameArg ? basename(nameArg) : basename(process.cwd()))
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-|-$/g, "") || "demo";
  const dir = nameArg && (nameArg.includes("/") || nameArg.startsWith(".")) ? resolve(expandHome(nameArg)) : resolve("video", slug);
  if (existsSync(join(dir, "index.tsx"))) {
    throw new Error(`Composition already exists at ${dir}. Run \`pshot video ${slug} --beats\` to preview it.`);
  }
  mkdirSync(dir, { recursive: true });

  const libIndex = join(ROOT, "remotion", "lib", "index.ts");
  const remotionNm = join(ROOT, "remotion", "node_modules");

  await Bun.write(
    join(dir, "beats.ts"),
    `import type { BeatGrid } from "pshot/video";

export const title = ${JSON.stringify(slug)};

export const grid: BeatGrid = {
  bpm: 60,
  fps: 60,
  beats: 6,
  loop: true,
  states: [
    { beat: 0, state: "Wide establishing shot of the card" },
    { beat: 1, state: "Camera pushes in; cursor glides to the action button" },
    { beat: 2, state: "Click toggles the active state" },
    { beat: 3, state: "Hold on the updated state so it reads clearly" },
    { beat: 4, state: "Click returns to idle; camera pulls back" },
    { beat: 5, state: "Cursor glides home; ready to loop seamlessly" },
  ],
};
`,
  );

  await Bun.write(
    join(dir, "index.tsx"),
    `import React from "react";
import {
  Camera,
  Cursor,
  SANS,
  Sfx,
  Stage,
  cameraAt,
  clickCues,
  cursorAt,
  durationInFrames,
  framesPerBeat,
  project,
  track,
  useCurrentFrame,
  useVideoConfig,
  value,
  type CameraScript,
  type CursorScript,
  type VideoProps,
} from "pshot/video";
import { grid } from "./beats";

const L = durationInFrames(grid);
const FPB = framesPerBeat(grid);
const b = (n: number) => n * FPB;

const CARD = { x: 260, y: 180, w: 680, h: 420 };
const BTN = { x: CARD.x + 540, y: CARD.y + 334 };

const cameraScript: CameraScript = {
  from: { x: 140, y: 90, w: 920, h: 600, pad: 0.08 },
  loop: L,
  keys: [
    { at: b(1), to: { x: CARD.x - 20, y: CARD.y - 16, w: CARD.w + 40, h: CARD.h + 32, pad: 0.08 } },
    { at: b(4), to: { x: 140, y: 90, w: 920, h: 600, pad: 0.08 } },
  ],
};

const cursorScript: CursorScript = {
  home: { x: CARD.x + CARD.w + 70, y: CARD.y + CARD.h - 20 },
  loop: L,
  moves: [
    { at: b(1.1), x: BTN.x, y: BTN.y },
    { at: b(5.0), x: CARD.x + CARD.w + 70, y: CARD.y + CARD.h - 20 },
  ],
  clicks: [b(2.0), b(4.0)],
};

const activeTrack = track(
  0,
  [
    [b(2.08), 1],
    [b(4.08), 0],
  ],
  { loop: L },
);

export default function Composition(props: VideoProps) {
  const frame = useCurrentFrame();
  const vp = useVideoConfig();
  const cam = cameraAt(frame, cameraScript, vp);
  const ptr = cursorAt(frame, cursorScript);
  const screenPtr = project(ptr, cam, vp);
  const active = value(activeTrack, frame);

  return (
    <Stage
      backdrop={props.backdrop}
      motionBlur={props.motionBlur}
      audio={props.audio}
      loop={L}
      parallax={1 + (cam.scale - 1) * 0.08}
      sounds={props.sfx ? <Sfx cues={clickCues(cursorScript.clicks ?? [])} /> : undefined}
    >
      <Camera cam={cam} vp={vp}>
        <div
          style={{
            position: "absolute",
            left: CARD.x,
            top: CARD.y,
            width: CARD.w,
            height: CARD.h,
            borderRadius: 20,
            background: "#121212",
            border: "1px solid rgba(255,255,255,0.1)",
            boxShadow: "0 30px 90px rgba(0,0,0,0.45)",
            padding: 36,
            boxSizing: "border-box",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            fontFamily: SANS,
            color: "#FAFAFA",
          }}
        >
          <div>
            <div style={{ fontSize: 14, color: "#8a8a8a", marginBottom: 10 }}>pshot video</div>
            <div style={{ fontSize: 32, fontWeight: 600, letterSpacing: "-0.02em" }}>
              {active > 0.5 ? "Live & beat-synced" : "Ready to shoot"}
            </div>
            <div style={{ fontSize: 17, color: "#9a9a9a", marginTop: 10, lineHeight: 1.5 }}>
              Edit beats.ts and index.tsx, check with --beats, then render at 60fps.
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div
              style={{
                width: 10,
                height: 10,
                borderRadius: 99,
                background: active > 0.5 ? "#34d399" : "#52525b",
              }}
            />
            <div
              style={{
                padding: "12px 22px",
                borderRadius: 10,
                fontSize: 15,
                fontWeight: 500,
                background: active > 0.5 ? "#FAFAFA" : "#242426",
                color: active > 0.5 ? "#0A0A0A" : "#FAFAFA",
                border: "1px solid rgba(255,255,255,0.12)",
                transform: \`scale(\${1 - 0.04 * ptr.pressed})\`,
              }}
            >
              {active > 0.5 ? "Active" : "Toggle"}
            </div>
          </div>
        </div>
      </Camera>
      <Cursor x={screenPtr.x} y={screenPtr.y} scale={ptr.scale} />
    </Stage>
  );
}
`,
  );

  await Bun.write(
    join(dir, "tsconfig.json"),
    `${JSON.stringify(
      {
        compilerOptions: {
          target: "ESNext",
          module: "ESNext",
          moduleResolution: "bundler",
          jsx: "react-jsx",
          strict: true,
          noEmit: true,
          skipLibCheck: true,
          paths: {
            "pshot/video": [libIndex],
            react: [join(remotionNm, "react")],
            remotion: [join(remotionNm, "remotion")],
          },
        },
        include: ["./**/*.ts", "./**/*.tsx"],
      },
      null,
      2,
    )}\n`,
  );

  console.log(`✓ scaffolded ${dir}`);
  console.log(`  pshot video ${slug} --grid     check the beat grid`);
  console.log(`  pshot video ${slug} --beats    render the QA beat sheet`);
  console.log(`  pshot studio ${slug}           scrub live in Remotion Studio`);
}

/** One still per beat, labelled, in a grid: catch cramped, off-grid or unreadable states before the full render. */
async function beatSheet(id: string, grid: BeatGrid, ratio: Ratio, offset: number, stills: string[], out: string) {
  const { width, height } = RATIOS[ratio];
  const cols = 4;
  const tw = 960;
  const th = Math.round((tw * height) / width);
  const gap = 28;
  const label = 54;
  const head = 96;
  const rows = Math.ceil(stills.length / cols);
  const W = cols * tw + (cols + 1) * gap;
  const H = head + rows * (th + label + gap) + gap;
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const fpb = framesPerBeat(grid);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <style>text{font-family:Helvetica,Arial,sans-serif}</style>
    <text x="${gap}" y="58" fill="#FAFAFA" font-size="30" font-weight="600">${esc(id)}</text>
    <text x="${gap + 14 + id.length * 17}" y="58" fill="#8a8a8a" font-size="26">${grid.bpm} BPM · ${grid.fps}fps · ${fpb} frames/beat · ${grid.beats} beats · ${ratio} · each beat sampled ${Math.round(offset * 100)}% through</text>
    ${grid.states
      .map((s, i) => {
        const x = gap + (i % cols) * (tw + gap);
        const y = head + Math.floor(i / cols) * (th + label + gap) + th + 34;
        const f = sampleFrame(grid, s.beat, offset);
        return `<text x="${x}" y="${y}" fill="#FAFAFA" font-size="22" font-weight="600">B${String(s.beat).padStart(2, "0")}</text>
          <text x="${x + 52}" y="${y}" fill="#8a8a8a" font-size="22">${(f / grid.fps).toFixed(2)}s · f${f}</text>
          <text x="${x + 220}" y="${y}" fill="#d8d8d8" font-size="22">${esc(s.state)}</text>`;
      })
      .join("")}
  </svg>`;
  const tiles = await Promise.all(
    stills.map(async (p, i) => ({
      input: await sharp(p).resize(tw, th).png().toBuffer(),
      left: gap + (i % cols) * (tw + gap),
      top: head + Math.floor(i / cols) * (th + label + gap),
    })),
  );
  await sharp({ create: { width: W, height: H, channels: 3, background: "#0A0A0A" } })
    .composite([{ input: Buffer.from(svg), left: 0, top: 0 }, ...tiles])
    .png()
    .toFile(out);
}

/** Remotion Studio on pshot's built-in or project-local compositions, for live scrubbing. */
export async function studio(arg: string | undefined, o: VideoOptions) {
  if (!hasVideo()) throw notInstalled("video");
  const v = arg ? await resolveVideo(arg) : undefined;
  const cliProps = parseCliProps(o.props);
  const data = Object.keys(cliProps).length ? ((await stageMediaData(cliProps, process.cwd())) as Record<string, unknown>) : undefined;
  const props: Partial<VideoProps> = {
    ratio: parseRatios(o.ratio)[0],
    backdrop: await stageBackdrop(o.backdrop ?? v?.backdrop),
    audio: stageAudio(o.audio),
    sfx: Boolean(o.sfx),
    ...(data ? { data } : {}),
  };
  const propsFile = join(ROOT, ".cache", "studio-props.json");
  mkdirSync(dirname(propsFile), { recursive: true });
  await Bun.write(propsFile, JSON.stringify(props));
  if (arg) await printGrid(arg);
  let entry = BUILTIN_ENTRY;
  const extra: string[] = [];
  if (v?.local) {
    const local = await ensureLocalEntry(v);
    entry = local.entry;
    extra.push("--config", local.configPath);
  }
  const proc = Bun.spawn(
    [join(ROOT, "remotion", "node_modules", ".bin", "remotion"), "studio", entry, "--public-dir", PUBLIC, "--props", propsFile, "--gl", chromiumOptions.gl, ...extra],
    { cwd: ROOT, stdio: ["inherit", "inherit", "inherit"], env: cleanEnv() },
  );
  await proc.exited;
}
