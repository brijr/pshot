import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";
import { getBrowser } from "../browser";
import { ROOT, resolvePath } from "../capture";
import { openHtmlPage } from "../capture/html";
import { openWebPage, scrollTo } from "../capture/web";
import type { ScreenRect } from "../compose/frames";
import { THEMES } from "../tokens";
import type { FileSource, HtmlSource, Motion, Theme, WebSource } from "../types";
import { ensureDir, log, run } from "../util";

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * Record a CSS/SVG/Web Animation on a web, html, or animated .svg file source at exact 60fps.
 * Uses deterministic WAAPI stepping (`document.getAnimations()`) whenever
 * animations are present (zero dropped frames, exact timing), falling back to timestamped CDP
 * screencast for JS/canvas/real-time motion or when `motion.realtime: true`.
 */
export async function recordAnimation(
  src: WebSource | HtmlSource | FileSource,
  theme: Theme,
  dpr: number,
  m: Motion,
  out: string,
  opts: { assets?: Record<string, string>; baseDir?: string; canvas?: string } = {},
) {
  const fps = m.fps ?? 60;
  const holdStart = m.hold ?? 0.35;
  const holdEnd = m.holdEnd ?? m.hold ?? 1.2;

  let page: import("playwright").Page;
  let close: () => Promise<void>;
  let clip: { x: number; y: number; width: number; height: number; scale: number } | undefined;

  if (src.type === "file") {
    const svgPath = resolvePath(src.path.replaceAll("{theme}", theme), opts.baseDir);
    if (!svgPath.toLowerCase().endsWith(".svg")) {
      throw new Error(`recordAnimation only supports .svg file sources (got ${src.path})`);
    }
    const svg = await Bun.file(svgPath).text();
    const bg = opts.canvas ?? src.background ?? THEMES[theme].bg;
    const vb = svg.match(/viewBox=["']\s*[\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)\s*["']/i);
    const aw = vb ? parseFloat(vb[1]!) : 1;
    const ah = vb ? parseFloat(vb[2]!) : 1;
    const base = 900;
    const vw = aw >= ah ? base : Math.round((base * aw) / ah);
    const vh = ah >= aw ? base : Math.round((base * ah) / aw);
    const dir = join(ROOT, "raw", "_render");
    ensureDir(dir);
    const htmlFile = join(dir, `svg-anim-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.html`);
    await Bun.write(
      htmlFile,
      `<!doctype html><html><head><meta charset="utf-8"><style>
        html,body{margin:0;padding:0;width:100%;height:100%;background:${bg};overflow:hidden;display:grid;place-items:center;}
        svg{width:100%;height:100%;display:block;}
      </style></head><body>${svg}</body></html>`,
    );
    const browser = await getBrowser();
    const ctx = await browser.newContext({
      viewport: { width: vw, height: vh },
      deviceScaleFactor: dpr,
      colorScheme: theme,
      reducedMotion: "no-preference",
    });
    page = await ctx.newPage();
    await page.goto(pathToFileURL(htmlFile).href, { waitUntil: "load" });
    close = () => ctx.close();
  } else if (src.type === "html") {
    ({ page, close } = await openHtmlPage(src, theme, dpr, opts.assets ?? {}, opts.baseDir, {
      reducedMotion: "no-preference",
    }));
  } else {
    ({ page, close } = await openWebPage(src, theme, dpr, { still: false, skipScroll: true }));
    if (src.scrollTo !== undefined) await scrollTo(page, src.scrollTo);
    const sel = typeof src.component === "string" ? src.component : Array.isArray(src.component) ? src.component[0] : src.selector;
    if (sel) {
      const box = await page.locator(sel).first().boundingBox();
      if (box && box.width > 0 && box.height > 0) {
        clip = { x: box.x, y: box.y, width: box.width, height: box.height, scale: src.dpr ?? dpr };
      }
    }
  }

  try {
    const animInfo = await page.evaluate(() => {
      const anims = document.getAnimations();
      let maxEndMs = 0;
      for (const a of anims) {
        const t = a.effect?.getComputedTiming();
        const end = typeof t?.endTime === "number" && Number.isFinite(t.endTime) ? t.endTime : 0;
        if (end > maxEndMs) maxEndMs = end;
      }
      return { count: anims.length, maxEndMs };
    });

    const cdp = await page.context().newCDPSession(page);

    if (!m.realtime && animInfo.count > 0) {
      const duration = m.duration ?? (animInfo.maxEndMs > 0 ? animInfo.maxEndMs / 1000 : 3);
      const total = Math.max(1, Math.round(fps * (holdStart + duration + holdEnd)));
      log(
        `record animation (${animInfo.count} track${animInfo.count === 1 ? "" : "s"}, ${duration.toFixed(2)}s + ${holdStart}s/${holdEnd}s hold), ${total} frames @${fps}fps`,
      );
      await page.evaluate(() => {
        for (const a of document.getAnimations()) {
          a.pause();
          a.currentTime = 0;
        }
      });

      const ff = Bun.spawn(
        [
          "ffmpeg", "-y", "-loglevel", "error",
          "-f", "image2pipe", "-framerate", String(fps), "-c:v", "png", "-i", "-",
          "-c:v", "libx264", "-preset", "medium", "-crf", "8", "-pix_fmt", "yuv444p", out,
        ],
        { stdin: "pipe", stdout: "ignore", stderr: "inherit" },
      );

      for (let f = 0; f < total; f++) {
        const tMs = Math.max(0, (f / fps - holdStart) * 1000);
        await page.evaluate(
          (ms) =>
            new Promise<void>((r) => {
              for (const a of document.getAnimations()) a.currentTime = ms;
              requestAnimationFrame(() => requestAnimationFrame(() => r()));
            }),
          tMs,
        );
        const { data } = await cdp.send("Page.captureScreenshot", {
          format: "png",
          ...(clip ? { clip } : {}),
        });
        ff.stdin.write(Buffer.from(data, "base64"));
      }
      ff.stdin.end();
      if ((await ff.exited) !== 0) throw new Error("ffmpeg failed while encoding animation recording");
      return;
    }

    // Real-time fallback: timestamped CDP screencast → exact CFR video.
    const duration = m.duration ?? m.record ?? 4;
    const frameDir = out.replace(/\.mp4$/, ".frames");
    rmSync(frameDir, { recursive: true, force: true });
    mkdirSync(frameDir, { recursive: true });
    const frames: { file: string; ts: number }[] = [];
    let idx = 0;
    cdp.on("Page.screencastFrame", async (ev: { data: string; sessionId: number; metadata?: { timestamp?: number } }) => {
      const file = join(frameDir, `f${String(idx++).padStart(5, "0")}.png`);
      writeFileSync(file, Buffer.from(ev.data, "base64"));
      frames.push({ file, ts: ev.metadata?.timestamp ?? performance.now() / 1000 });
      await cdp.send("Page.screencastFrameAck", { sessionId: ev.sessionId }).catch(() => {});
    });
    log(`record real-time screencast (${duration}s @${fps}fps)`);
    await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
    await page.waitForTimeout(Math.round(duration * 1000));
    await cdp.send("Page.stopScreencast");
    await page.waitForTimeout(100);
    if (!frames.length) throw new Error("Screencast captured 0 frames");
    frames.sort((a, b) => a.ts - b.ts);
    const lines: string[] = [];
    for (let i = 0; i < frames.length; i++) {
      const f = frames[i]!;
      const next = frames[i + 1];
      const dur = Math.min(4, Math.max(0.004, next ? next.ts - f.ts : 0.1));
      lines.push(`file '${f.file}'`, `duration ${dur.toFixed(6)}`);
    }
    lines.push(`file '${frames[frames.length - 1]!.file}'`);
    const concatFile = out.replace(/\.mp4$/, ".concat.txt");
    writeFileSync(concatFile, lines.join("\n") + "\n");
    try {
      await run([
        "ffmpeg", "-y", "-loglevel", "error",
        "-f", "concat", "-safe", "0", "-i", concatFile,
        "-vf", `fps=${fps}`,
        "-c:v", "libx264", "-preset", "medium", "-crf", "8", "-pix_fmt", "yuv444p", out,
      ]);
    } finally {
      rmSync(frameDir, { recursive: true, force: true });
      rmSync(concatFile, { force: true });
    }
  } finally {
    await close();
  }
}

/**
 * Record a perfectly smooth eased scroll by stepping the page frame-by-frame and
 * capturing each frame, so there are no dropped frames and no timing jitter.
 */
export async function recordScroll(src: WebSource, theme: Theme, dpr: number, m: Motion, out: string) {
  const fps = m.fps ?? 60;
  const duration = m.duration ?? 4;
  const hold = m.hold ?? 0.6;
  const { page, close } = await openWebPage(src, theme, dpr, { still: false });
  try {
    // Targets: px, "end", or any Playwright selector (incl. :has-text()). Unmatched selectors warn.
    const resolve = async (target: number | string | undefined, fallback: "top" | "end"): Promise<number> => {
      const max = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
      if (target === undefined) return fallback === "end" ? max : 0;
      if (target === "end") return max;
      if (typeof target === "number") return Math.min(target, max);
      const el = page.locator(target).first();
      if (!(await el.count())) {
        console.log(`   ! motion target "${target}" matched nothing; using ${fallback === "end" ? "the end" : "the top"}`);
        return fallback === "end" ? max : 0;
      }
      const top = await el.evaluate((e) => e.getBoundingClientRect().top + window.scrollY);
      return Math.min(top, max);
    };
    const from = await resolve(m.from, "top");
    const to = await resolve(m.to, "end");
    await page.evaluate((y) => window.scrollTo(0, y), from);
    await page.waitForTimeout(400);

    const total = Math.round(fps * (duration + hold * 2));
    log(`record scroll ${from}→${Math.round(to)}px, ${total} frames @${fps}fps`);
    const ff = Bun.spawn(
      [
        "ffmpeg", "-y", "-loglevel", "error",
        "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "-",
        "-c:v", "libx264", "-preset", "medium", "-crf", "8", "-pix_fmt", "yuv444p", out,
      ],
      { stdin: "pipe", stdout: "ignore", stderr: "inherit" },
    );
    const cdp = await page.context().newCDPSession(page);
    for (let f = 0; f < total; f++) {
      const t = Math.min(Math.max((f / fps - hold) / duration, 0), 1);
      const y = from + (to - from) * easeInOutCubic(t);
      await page.evaluate(
        (y) =>
          new Promise<void>((r) => {
            window.scrollTo(0, y);
            requestAnimationFrame(() => requestAnimationFrame(() => r()));
          }),
        y,
      );
      const { data } = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 95, optimizeForSpeed: true });
      ff.stdin.write(Buffer.from(data, "base64"));
    }
    ff.stdin.end();
    if ((await ff.exited) !== 0) throw new Error("ffmpeg failed while encoding scroll recording");
  } finally {
    await close();
  }
}

function radii(r: string, scale: number): [number, number, number, number] {
  const v = r.split(/\s+/).map((s) => parseFloat(s) * scale || 0);
  const [a = 0, b = a, c = a, d = b] = v;
  return [a, b, c, d];
}

/** Alpha mask (white = visible) with per-corner radii [tl, tr, br, bl]. */
async function maskPng(w: number, h: number, [tl, tr, br, bl]: number[], out: string) {
  const shape =
    tl + tr + br + bl <= 0
      ? `<rect width="100%" height="100%" fill="#fff"/>`
      : `<rect width="100%" height="100%" fill="#000"/><path d="M${tl},0 H${w - tr} A${tr},${tr} 0 0 1 ${w},${tr} V${h - br} A${br},${br} 0 0 1 ${w - br},${h} H${bl} A${bl},${bl} 0 0 1 0,${h - bl} V${tl} A${tl},${tl} 0 0 1 ${tl},0 Z" fill="#fff"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${shape}</svg>`;
  await sharp(Buffer.from(svg)).png().toFile(out);
}

export async function probeDuration(path: string): Promise<number> {
  const out = await run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path]);
  return parseFloat(out);
}

/**
 * Composite: plate (background, frames) → screen video masked to rounded corners → top overlay.
 * `screen` is in output pixels (from the renderer); `renderScale` converts the radius string.
 */
export async function composite(o: {
  plate: string;
  top: string;
  video: string;
  screen: ScreenRect;
  renderScale: number;
  out: string;
  fps?: number;
}) {
  const s = o.screen;
  const x = Math.round(s.x);
  const y = Math.round(s.y + s.padTop);
  const w = Math.round(s.w);
  const h = Math.round(s.h - s.padTop);
  // Status bar inset → top corners belong to the plate, not the video.
  let [tl, tr, br, bl] = radii(s.radius, o.renderScale);
  if (s.padTop > 0) [tl, tr] = [0, 0];
  const mask = o.out.replace(/\.mp4$/, ".mask.png");
  await maskPng(w, h, [tl, tr, br, bl], mask);
  const duration = await probeDuration(o.video);
  const fps = String(o.fps ?? 60);

  await run([
    "ffmpeg", "-y", "-loglevel", "error",
    "-loop", "1", "-framerate", fps, "-i", o.plate,
    "-i", o.video,
    "-loop", "1", "-framerate", fps, "-i", mask,
    "-loop", "1", "-framerate", fps, "-i", o.top,
    "-filter_complex",
    [
      `[1:v]fps=${fps},scale=${w}:${h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${w}:${h}:0:0,format=rgba[v]`,
      `[2:v]format=gray[m]`,
      `[v][m]alphamerge[vm]`,
      `[0:v][vm]overlay=${x}:${y}:format=auto[b]`,
      `[b][3:v]overlay=0:0:format=auto,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[out]`,
    ].join(";"),
    "-map", "[out]", "-t", String(duration), "-r", fps,
    "-c:v", "libx264", "-preset", "slow", "-crf", "14", "-profile:v", "high",
    "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
    "-movflags", "+faststart", o.out,
  ]);
  await Bun.file(mask).delete().catch(() => {});
}
