import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";
import sharp from "sharp";
import YAML from "yaml";
import { durationInFrames, framesPerBeat, sampleFrame, type BeatGrid } from "../../remotion/lib/beats";
import { CANVASES, DEFAULT_PROPS, isRatio, RATIOS, type Ratio, ratioSlug, type VideoProps } from "../../remotion/lib/presets";
import { VIDEOS } from "../../remotion/registry";
import { ROOT } from "../capture";
import { hasVideo, notInstalled } from "../setup";
import { cleanEnv, log, run } from "../util";

/**
 * `pshot video` and `pshot studio`: Remotion compositions in remotion/, rendered with pshot's
 * conventions (beat-grid QA sheet first, then 60fps H.264, yuv420p, bt709, +faststart).
 */

const ENTRY = join(ROOT, "remotion", "index.ts");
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
};

type Job = { id: string; project: string; ratios: Ratio[]; backdrop?: string; audio?: string };

export function listVideos() {
  for (const [id, v] of Object.entries(VIDEOS)) {
    const g = v.grid;
    console.log(`${id}\t${g.beats} beats @ ${g.bpm} BPM = ${(durationInFrames(g) / g.fps).toFixed(1)}s${g.loop ? " (loop)" : ""}\t${v.title}`);
  }
}

export function printGrid(id: string) {
  const g = gridOf(id);
  const fpb = framesPerBeat(g);
  console.log(`\n${id}: ${g.bpm} BPM, ${g.fps}fps, ${fpb} frames/beat, ${g.beats} beats = ${(durationInFrames(g) / g.fps).toFixed(2)}s${g.loop ? ", seamless loop" : ""}`);
  for (const s of g.states) {
    console.log(`  B${String(s.beat).padStart(2, "0")}  ${(s.beat * (60 / g.bpm)).toFixed(1).padStart(5)}s  f${String(s.beat * fpb).padStart(4)}  ${s.state}`);
  }
  console.log("");
}

function gridOf(id: string): BeatGrid {
  const v = VIDEOS[id];
  if (!v) throw new Error(`No video composition "${id}". Run \`pshot video --list\`.`);
  return v.grid;
}

function parseRatios(r: string | undefined): Ratio[] {
  const list = (r ?? "16:10").split(",").map((s) => s.trim().replace("x", ":"));
  for (const x of list) if (!isRatio(x)) throw new Error(`Unknown ratio "${x}" (use ${Object.keys(RATIOS).join(", ")})`);
  return list as Ratio[];
}

/** A composition id, or a YAML file with `videos: [{ id?, composition, ratio, backdrop, audio }]`. */
async function jobs(arg: string, o: VideoOptions): Promise<Job[]> {
  if (/\.ya?ml$/.test(arg)) {
    const path = resolve(arg);
    const doc = YAML.parse(await Bun.file(path).text()) as {
      project?: string;
      videos: Array<{ composition: string; ratio?: string; backdrop?: string; audio?: string }>;
    };
    const rel = (p?: string) => (p && !(p in CANVASES) ? resolve(dirname(path), p) : p);
    return doc.videos.map((v) => ({
      id: v.composition,
      project: doc.project ?? v.composition,
      ratios: parseRatios(o.ratio ?? v.ratio),
      backdrop: o.backdrop ?? rel(v.backdrop),
      audio: o.audio ?? rel(v.audio),
    }));
  }
  gridOf(arg);
  return [{ id: arg, project: arg, ratios: parseRatios(o.ratio), backdrop: o.backdrop, audio: o.audio }];
}

/** Copy a backdrop into the public dir, downsized to 2× the largest frame (never upscaled). */
async function stageBackdrop(b: string | undefined): Promise<string> {
  if (!b) return DEFAULT_PROPS.backdrop;
  if (b in CANVASES) return b;
  const src = resolve(b);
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

function stageAudio(a: string | undefined): string | null {
  if (!a) return null;
  const src = resolve(a);
  if (!existsSync(src)) throw new Error(`Audio not found: ${a}`);
  const rel = `audio/${basename(src)}`;
  mkdirSync(join(PUBLIC, "audio"), { recursive: true });
  copyFileSync(src, join(PUBLIC, rel));
  return rel;
}

let bundled: Promise<string> | null = null;
async function serveUrl() {
  bundled ??= (async () => {
    const { bundle } = await import("../../remotion/render");
    mkdirSync(PUBLIC, { recursive: true });
    log("bundle remotion/");
    return bundle({ entryPoint: ENTRY, publicDir: PUBLIC, outDir: join(ROOT, ".cache", "video-bundle") });
  })();
  return bundled;
}

export async function runVideo(arg: string | undefined, o: VideoOptions) {
  if (!hasVideo()) throw notInstalled("video");
  if (!arg) throw new Error("Usage: pshot video <composition|videos.yaml> [--beats] [--ratio 16:10] [--backdrop <path|warm-gray|dark>]");
  const { openBrowser, renderMedia, renderStill, selectComposition } = await import("../../remotion/render");
  const outputs: string[] = [];
  for (const job of await jobs(arg, o)) {
    const grid = gridOf(job.id);
    printGrid(job.id);
    const backdrop = await stageBackdrop(job.backdrop);
    const audio = stageAudio(job.audio);
    const url = await serveUrl();
    const outDir = join(ROOT, "output", job.project);
    mkdirSync(outDir, { recursive: true });
    for (const ratio of job.ratios) {
      const props: VideoProps = { ratio, backdrop, audio, motionBlur: o.blur !== false, sfx: Boolean(o.sfx) };
      const composition = await selectComposition({ serveUrl: url, id: job.id, inputProps: props, chromiumOptions });
      if (o.beats) {
        const sheet = join(outDir, `_beats-${ratioSlug(ratio)}.png`);
        const offset = o.beatOffset ? Number(o.beatOffset) : 0.75;
        const browser = await openBrowser("chrome", { chromiumOptions });
        const tmp = join(ROOT, ".cache", "beats", job.id, ratioSlug(ratio));
        rmSync(tmp, { recursive: true, force: true });
        mkdirSync(tmp, { recursive: true });
        try {
          const stills: string[] = [];
          for (const s of grid.states) {
            const frame = sampleFrame(grid, s.beat, offset);
            const output = join(tmp, `b${String(s.beat).padStart(2, "0")}.png`);
            await renderStill({ composition, serveUrl: url, frame, output, inputProps: { ...props, motionBlur: false }, puppeteerInstance: browser, imageFormat: "png", chromiumOptions });
            stills.push(output);
            process.stdout.write(`\r  beat ${s.beat + 1}/${grid.beats}`);
          }
          process.stdout.write("\n");
          await beatSheet(job.id, grid, ratio, offset, stills, sheet);
        } finally {
          await browser.close({ silent: true });
        }
        console.log(`beat sheet → ${sheet}`);
        outputs.push(sheet);
        continue;
      }
      const range = o.frames?.split("-").map(Number) as [number, number] | undefined;
      // A frame-range preview never overwrites the full render.
      const name = `${job.id}-${ratioSlug(ratio)}${props.sfx || audio ? "-sound" : ""}${range ? `-f${range[0]}-${range[1]}` : ""}`;
      const final = join(outDir, `${name}.mp4`);
      const raw = join(ROOT, ".cache", `${name}.raw.mp4`);
      log(`render ${job.id} ${ratio} ${composition.width}×${composition.height} @${composition.fps}fps, ${composition.durationInFrames} frames`);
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
    }
  }
  if (o.out && outputs.length) {
    const dest = resolve(o.out);
    mkdirSync(dest, { recursive: true });
    for (const f of outputs) copyFileSync(f, join(dest, basename(f)));
    console.log(`→ copied ${outputs.length} file(s) to ${dest}`);
  }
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

/** Remotion Studio on pshot's compositions, for live scrubbing. */
export async function studio(arg: string | undefined, o: VideoOptions) {
  if (!hasVideo()) throw notInstalled("video");
  const props: Partial<VideoProps> = { ratio: parseRatios(o.ratio)[0], backdrop: await stageBackdrop(o.backdrop), audio: stageAudio(o.audio), sfx: Boolean(o.sfx) };
  const propsFile = join(ROOT, ".cache", "studio-props.json");
  await Bun.write(propsFile, JSON.stringify(props));
  if (arg) printGrid(arg);
  const proc = Bun.spawn(
    [join(ROOT, "remotion", "node_modules", ".bin", "remotion"), "studio", ENTRY, "--public-dir", PUBLIC, "--props", propsFile, "--gl", chromiumOptions.gl],
    { cwd: ROOT, stdio: ["inherit", "inherit", "inherit"], env: cleanEnv() },
  );
  await proc.exited;
}
