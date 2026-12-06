import { existsSync, rmSync } from "node:fs";
import { basename, isAbsolute, join } from "node:path";
import sharp from "sharp";
import { capture, captureVariant, resolvePath, ROOT } from "./capture";
import { recordIos } from "./capture/ios";
import { recordMac } from "./capture/mac";
import { frameViewport } from "./compose/frames";
import { COMPONENT_ZOOM, LAYOUTS } from "./compose/layouts";
import { render, type QaNote, type RenderInput } from "./compose/render";
import { composite, recordScroll } from "./motion";
import { BASE_WIDTH, parseRatio, SCALE } from "./tokens";
import type { Asset, Backdrop, BackdropValue, Recipe, ResolvedBackdrop, Shot, Source, Theme } from "./types";
import { ensureDir, ensureParent, log } from "./util";
import { encodeWebVideo, extractPoster } from "./video";

export type StillFormat = "png" | "webp" | "jpg";

export interface RunOpts {
  xl: boolean;
  reuse: boolean;
  motion: boolean;
  stills: boolean;
  themes?: Theme[];
  /** CLI backdrop override (absolute path or path with `{theme}`, or `false` to disable recipe backdrops). */
  backdrop?: false | string;
  /** Output format for still shots (default png). */
  format?: StillFormat;
  /** Also emit lightweight web-ready exports (1600px .webp for stills, 1600px CRF 26 .mp4 + poster for video). */
  web?: boolean;
  /** Also emit a 1600px .webp poster frame for motion videos. */
  poster?: boolean;
}

function resolveBackdrop(
  spec: Backdrop | undefined,
  theme: Theme,
  baseDir?: string,
): ResolvedBackdrop | undefined {
  if (!spec) return undefined;
  let val: BackdropValue | undefined;
  if (typeof spec === "string" || "image" in spec) val = spec;
  else val = spec[theme];
  if (!val) return undefined;
  const cfg = typeof val === "string" ? { image: val } : val;
  const path = resolvePath(cfg.image.replaceAll("{theme}", theme), baseDir);
  if (!existsSync(path)) throw new Error(`Backdrop image not found: ${path}`);
  return {
    path,
    fit: cfg.fit ?? "cover",
    position: cfg.position ?? "center",
    opacity: cfg.opacity ?? 1,
    blur: cfg.blur ?? 0,
    dim: cfg.dim,
  };
}

export interface ShotReport {
  shot: string;
  theme: Theme;
  outputs: string[];
  qa: QaNote[];
}

function resolveSources(recipe: Recipe, shot: Shot): Source[] {
  const statusBar = (shot.options as { statusBar?: boolean } | undefined)?.statusBar;
  const list = shot.sources ?? (shot.source ? [shot.source] : []);
  if (!list.length) throw new Error(`Shot "${shot.id}" has no source(s)`);
  return list.map((s) => {
    if (s.type === "html") {
      if (!s.frame || s.frame === "none") return s;
      const fit = frameViewport(s.frame, s.viewport, { statusBar })!;
      return { ...s, viewport: fit };
    }
    if (s.type !== "web") return s;
    const merged = { ...recipe.defaults?.web, ...s };
    if (s.frame && s.frame !== "none") {
      // Framed: the viewport always matches the device screen exactly (width kept if given).
      const fit = frameViewport(s.frame, s.viewport, { statusBar })!;
      if (s.viewport && s.viewport !== fit) log(`↔ ${shot.id}: viewport ${s.viewport} → ${fit} to fit the ${s.frame} screen`);
      merged.viewport = fit;
    } else {
      merged.viewport = s.viewport ?? recipe.defaults?.web?.viewport ?? "1440x900";
    }
    return merged;
  });
}

export async function runShot(recipe: Recipe, shot: Shot, o: RunOpts): Promise<ShotReport[]> {
  const baseSources = resolveSources(recipe, shot);
  const themes = o.themes ?? shot.themes ?? recipe.defaults?.themes ?? ["dark", "light"];
  const layoutKind = shot.layout ?? recipe.defaults?.layout ?? (baseSources.length > 1 ? "row" : "single");
  const ratio = parseRatio(shot.ratio ?? recipe.defaults?.ratio ?? "4:3");
  const W = BASE_WIDTH;
  const H = Math.round(W / ratio);
  const scale = o.xl ? SCALE.xl : SCALE.standard;
  const outDir = join(ROOT, "output", recipe.project);
  ensureDir(outDir);
  const reports: ShotReport[] = [];

  for (const theme of themes) {
    console.log(`\n▸ ${shot.id} · ${theme}`);
    const assets: Asset[] = [];
    // Per-theme overrides (e.g. `dark: { node: … }`) are merged in for this theme only.
    const sources = baseSources.map((b) => (b[theme] ? ({ ...b, ...b[theme], themed: true } as unknown as Source) : b));
    // Components are captured at the density their zoom needs straight away (CSS px × zoom × scale).
    const zoom = (shot.options as { zoom?: number } | undefined)?.zoom ?? COMPONENT_ZOOM;
    const dprs: number[] = sources.map((s) => (s.type === "web" && s.component && !s.dpr ? Math.ceil(scale * zoom * 1.02 * 100) / 100 : scale));
    for (const [i, src] of sources.entries()) {
      assets.push(
        await capture(src, { project: recipe.project, key: `${shot.id}-${i}`, theme, dpr: dprs[i]!, reuse: o.reuse, baseDir: recipe.dir }),
      );
    }
    const layout = LAYOUTS[layoutKind](assets, W, H, shot.options ?? {});
    const frameOpts = shot.options as RenderInput["frameOpts"];
    // Per-shot canvas override (e.g. a brand-color field): a color, or { dark, light }.
    const c = (shot.options as { canvas?: string | Record<string, string> } | undefined)?.canvas;
    const canvas = typeof c === "string" ? c : c?.[theme];
    const shotBackdrop = (shot.options as { backdrop?: Backdrop } | undefined)?.backdrop;
    const backdrop =
      o.backdrop !== undefined
        ? resolveBackdrop(o.backdrop, theme)
        : resolveBackdrop(shotBackdrop !== undefined ? shotBackdrop : recipe.defaults?.backdrop, theme, recipe.dir);
    const report: ShotReport = { shot: shot.id, theme, outputs: [], qa: [] };

    // Motion shots are video-only unless `options.still: true`.
    if (o.stills && (!shot.motion || shot.options?.still || !o.motion)) {
      const stem = join(outDir, `${shot.id}-${theme}${o.xl ? "@xl" : ""}`);
      const pngOut = `${stem}.png`;
      let res = await render({ layout, theme, W, H, scale, frameOpts, canvas, backdrop }, pngOut);

      // Auto-DPR: re-capture upscaled web sources at the density the layout needs. Repeats, since a
      // reused raw capture's density isn't known up front; the second pass is exact.
      for (let pass = 0; pass < 3; pass++) {
        const retry = res.qa.filter((n) => n.upscale && ["web", "html"].includes(sources[n.item]!.type) && !(sources[n.item] as any).dpr);
        if (!retry.length) break;
        for (const n of retry) {
          // Page captures cap at 5× (the whole viewport is rendered); components render only their own box.
          const cap = sources[n.item]!.type === "web" && (sources[n.item] as { component?: unknown }).component ? 16 : 5;
          const dpr = Math.min(Math.ceil(dprs[n.item]! * n.upscale! * 1.02 * 100) / 100, cap);
          if (dpr <= dprs[n.item]! && pass > 0) continue; // at the cap
          log(`↻ item ${n.item}: re-capturing at ${dpr}× to avoid upscaling`);
          dprs[n.item] = dpr;
          const src = { ...sources[n.item]!, dpr } as Source;
          const fresh = await capture(src, { project: recipe.project, key: `${shot.id}-${n.item}`, theme, dpr, reuse: false, baseDir: recipe.dir });
          assets[n.item] = { ...fresh, source: sources[n.item]! };
        }
        Object.assign(layout, LAYOUTS[layoutKind](assets, W, H, shot.options ?? {}));
        res = await render({ layout, theme, W, H, scale, frameOpts, canvas, backdrop }, pngOut);
      }
      const fmt = o.format ?? "png";
      let primaryOut = pngOut;
      if (fmt === "webp") {
        primaryOut = `${stem}.webp`;
        await sharp(pngOut).webp({ quality: 88 }).toFile(primaryOut);
        rmSync(pngOut, { force: true });
      } else if (fmt === "jpg") {
        primaryOut = `${stem}.jpg`;
        await sharp(pngOut).jpeg({ quality: 92, mozjpeg: true }).toFile(primaryOut);
        rmSync(pngOut, { force: true });
      }
      report.outputs.push(primaryOut);
      if (o.web) {
        const webOut = `${stem}-web.webp`;
        await sharp(primaryOut).resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 86 }).toFile(webOut);
        report.outputs.push(webOut);
        log(`✓ ${basename(webOut)}`);
      }
      report.qa.push(...res.qa);
      log(`✓ ${basename(primaryOut)}`);
      for (const n of res.qa) log(`${n.level === "warn" ? "⚠" : "·"} item ${n.item}: ${n.msg}`);
    }

    if (o.motion && shot.motion) {
      const m = shot.motion;
      const idx = m.item ?? 0;
      const src = assets[idx]!.source;
      if (layout.rotate) throw new Error(`Shot "${shot.id}": motion can't be combined with a rotated layout.`);
      const video = join(ROOT, "raw", recipe.project, `${shot.id}-${idx}-${captureVariant(src, theme)}.motion.mp4`);
      ensureParent(video);
      if (m.path) {
        const p = resolvePath(m.path, recipe.dir);
        await Bun.write(video, Bun.file(p));
      } else if (!(o.reuse && existsSync(video))) {
        if (src.type === "web") await recordScroll(src, theme, (src as any).dpr ?? Math.max(2, dprs[idx]!), m, video, recipe.dir);
        else if (src.type === "ios") await recordIos(src, theme, m.record ?? 6, video);
        else if (src.type === "mac") await recordMac(src, m.record ?? 6, video);
        else throw new Error(`Shot "${shot.id}": motion needs a web/ios/mac source or motion.path`);
      }
      const ms = SCALE.motion;
      const input: RenderInput = { layout, theme, W, H, scale: ms, frameOpts, canvas, backdrop };
      const plate = video.replace(/\.mp4$/, ".plate.png");
      const top = video.replace(/\.mp4$/, ".top.png");
      const { screens } = await render(input, plate, { kind: "plate", video: idx });
      await render(input, top, { kind: "top", video: idx });
      const out = join(outDir, `${shot.id}-${theme}.mp4`);
      await composite({ plate, top, video, screen: screens[idx]!, renderScale: ms, out, fps: m.fps });
      report.outputs.push(out);
      log(`✓ ${basename(out)}`);
      if (o.web) {
        const webOut = join(outDir, `${shot.id}-${theme}-web.mp4`);
        await encodeWebVideo(out, webOut, false);
        report.outputs.push(webOut);
        log(`✓ ${basename(webOut)}`);
      }
      if (o.poster || o.web) {
        const posterOut = join(outDir, `${shot.id}-${theme}-poster.webp`);
        await extractPoster(out, posterOut, 0, m.fps ?? 60);
        report.outputs.push(posterOut);
        log(`✓ ${basename(posterOut)}`);
      }
    }
    reports.push(report);
  }
  return reports;
}
