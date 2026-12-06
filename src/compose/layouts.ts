import type { Asset, LayoutKind } from "../types";
import { FRAMES, type Rect } from "./frames";

export interface Placed {
  asset: Asset;
  rect: Rect;
  z?: number;
}

export interface LayoutResult {
  items: Placed[];
  /** Optional rotation (deg) applied to the whole group around the canvas center. */
  rotate?: number;
}

type Opts = Record<string, any>;
type LayoutFn = (assets: Asset[], W: number, H: number, o: Opts) => LayoutResult;

const aspectOf = (a: Asset) => FRAMES[a.source.frame ?? "none"].aspect(a);

function fit(aspect: number, maxW: number, maxH: number) {
  const w = Math.min(maxW, maxH * aspect);
  return { w, h: w / aspect };
}

const center = (W: number, H: number, w: number, h: number, dy = 0): Rect => ({
  x: (W - w) / 2,
  y: (H - h) / 2 + dy,
  w,
  h,
});

/**
 * One screen, centered. `fill` = fraction of the canvas the screen may occupy; `height` sizes it by
 * canvas height instead (a consistent scale across a brand set). `optical: true` centers the artwork's
 * visual mass (half-way between geometric and alpha-weighted center), so lopsided marks look centered.
 */
const single: LayoutFn = ([a], W, H, o) => {
  const asset = a!;
  const aspect = aspectOf(asset);
  const fill = o.fill ?? (asset.source.frame && asset.source.frame !== "none" ? 0.84 : 0.8);
  const { w, h } = isComponent(asset) && o.fill === undefined && o.height === undefined
    ? componentSize(asset, W, H, o)
    : o.height
      ? fit(aspect, W * 0.9, H * o.height)
      : fit(aspect, W * (o.fillX ?? fill), H * (o.fillY ?? fill));
  const rect = center(W, H, w, h, (o.offsetY ?? 0) * H);
  rect.x += (o.offsetX ?? 0) * W;
  if (o.optical && asset.centroid) {
    rect.x += (0.5 - asset.centroid.x) * w * 0.5;
    rect.y += (0.5 - asset.centroid.y) * h * 0.5;
  }
  return { items: [{ asset, rect }] };
};

const detail: LayoutFn = (assets, W, H, o) => single(assets, W, H, { fill: 0.88, ...o });

const isComponent = (a: Asset) => a.source.type === "web" && !!a.source.component;

/** Default zoom for components: CSS px → canvas px on the 1600-wide grid. */
export const COMPONENT_ZOOM = 2.5;

/**
 * Components keep their real proportions to each other: drawn at `zoom` × their CSS size (so a button
 * stays button-sized next to a card), only shrunk if that would overflow `maxFill` of the canvas.
 */
function componentSize(a: Asset, W: number, H: number, o: Opts) {
  const aspect = a.width / a.height;
  const max = fit(aspect, W * (o.maxFill ?? 0.76), H * (o.maxFill ?? 0.76));
  const w = Math.min(uiWidth(a) * (o.zoom ?? COMPONENT_ZOOM), max.w);
  return { w, h: w / aspect };
}

/** Width of the UI in its own CSS px (what "100%" means for `zoom`). */
function uiWidth(a: Asset): number {
  const src = a.source;
  if (src.type === "web" && src.component) return a.width / (a.density ?? 2);
  if (src.type === "web" && src.viewport) return parseInt(src.viewport);
  if (src.type === "figma") return a.width / Math.min(src.scale ?? 4, 4);
  if (src.type === "ios") return a.width / 3;
  if (src.type === "file") return a.width / (src.density ?? 2);
  return a.width / 2; // Retina window captures
}

/**
 * Screen runs off the canvas. `edge` names the sides it runs off: bottom | top | left | right, a corner
 * (bottom-right, bottom-left, top-right, top-left; `corner` is bottom-right), or `all` (a close-up that
 * fills the canvas, with no window edge in view).
 * `zoom` sizes the screen relative to its real UI size (1 = UI at 1 canvas px per CSS px), so the UI
 * reads big and the rest runs off the edge; otherwise `size` is a fraction of the canvas.
 * `inset` (or `insetX` / `insetY`) is where the visible corner sits, measured from its own canvas edge.
 * `focus: [x, y]` (0–1 of the UI) is the point placed at the canvas center for `all`, and along the
 * centered axis for a single edge (default the middle).
 */
const bleed: LayoutFn = ([a], W, H, o) => {
  const asset = a!;
  const aspect = aspectOf(asset);
  const edge: string = o.edge === "corner" ? "bottom-right" : (o.edge ?? "bottom");
  const all = edge === "all";
  const offX = all ? "both" : edge.includes("right") ? "right" : edge.includes("left") ? "left" : null;
  const offY = all ? "both" : edge.includes("bottom") ? "bottom" : edge.includes("top") ? "top" : null;
  const inset = o.inset ?? 0.12;
  const ix = W * (o.insetX ?? inset);
  const iy = H * (o.insetY ?? inset);
  const [fx, fy] = (o.focus as [number, number] | undefined) ?? [0.5, 0.5];

  let w: number;
  if (o.zoom) w = uiWidth(asset) * o.zoom * (aspect / (asset.width / asset.height));
  else if (all) w = Math.max(W, H * aspect) * (o.size ?? 1.5);
  else if (offX && offY) w = W * (o.size ?? 0.94);
  else if (offX) w = H * (o.size ?? 0.8) * aspect;
  else w = W * (o.size ?? 0.84);

  if (all) {
    // Cover the whole canvas, then keep the focus point centered as far as the edges allow.
    w = Math.max(w, W, H * aspect);
  } else if (offX && offY && o.zoom) {
    // A corner bleed must run off both of its edges, by at least `bleedMin`.
    const m = 1 + (o.bleedMin ?? 0.06);
    w = Math.max(w, W * m - ix, (H * m - iy) * aspect);
  }
  const h = w / aspect;
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const along = (span: number, size: number, f: number) => clamp(span / 2 - f * size, Math.min(0, span - size), Math.max(0, span - size));

  const x = offX === "right" ? ix : offX === "left" ? W - ix - w : offX === "both" ? along(W, w, fx) : o.focus ? along(W, w, fx) : (W - w) / 2;
  const y = offY === "bottom" ? iy : offY === "top" ? H - iy - h : offY === "both" ? along(H, h, fy) : o.focus ? along(H, h, fy) : (H - h) / 2;
  return { items: [{ asset, rect: { x, y, w, h } }] };
};

/** Equal-height row, centered (desktop + mobile, three phones, …). */
const row: LayoutFn = (assets, W, H, o) => {
  const gap = W * (o.gap ?? 0.03);
  if (assets.every(isComponent) && o.fill === undefined && o.fillY === undefined) {
    // Components side by side at one shared CSS scale, centered on a common line: a button stays
    // smaller than the card next to it. Shrunk together only if the row would overflow.
    const sizes = assets.map((a) => ({ w: uiWidth(a) * (o.zoom ?? COMPONENT_ZOOM), aspect: a.width / a.height }));
    const total = sizes.reduce((s, z) => s + z.w, 0) + gap * (assets.length - 1);
    const tallest = Math.max(...sizes.map((z) => z.w / z.aspect));
    const k = Math.min(1, (W * (o.maxFill ?? 0.84)) / total, (H * (o.maxFill ?? 0.76)) / tallest);
    let x = (W - (total - gap * (assets.length - 1)) * k - gap * (assets.length - 1)) / 2;
    return {
      items: assets.map((asset, i) => {
        const w = sizes[i]!.w * k;
        const h = w / sizes[i]!.aspect;
        const rect = { x, y: (H - h) / 2, w, h };
        x += w + gap;
        return { asset, rect };
      }),
    };
  }
  const aspects = assets.map(aspectOf);
  const sum = aspects.reduce((s, a) => s + a, 0);
  const maxW = W * (o.fill ?? 0.84);
  const h = Math.min(H * (o.fillY ?? 0.78), (maxW - gap * (assets.length - 1)) / sum);
  const total = h * sum + gap * (assets.length - 1);
  let x = (W - total) / 2;
  const y = (H - h) / 2;
  return {
    items: assets.map((asset, i) => {
      const w = h * aspects[i]!;
      const rect = { x, y, w, h };
      x += w + gap;
      return { asset, rect };
    }),
  };
};

/**
 * Two screens. Unframed → equal-height row. With device frames → a scene where the
 * second device (phone) sits in front of the first at real-world-ish scale.
 */
const duo: LayoutFn = (assets, W, H, o) => {
  const [a, b] = assets as [Asset, Asset];
  const framed = (a.source.frame ?? "none") !== "none" || (b.source.frame ?? "none") !== "none";
  if (!framed && (o.style ?? "row") === "row") return row(assets, W, H, o);

  const scale2 = o.scale ?? 0.62; // second item height relative to the first
  const overlap = o.overlap ?? 0.07; // fraction of canvas width
  const aA = aspectOf(a);
  const aB = aspectOf(b);
  // Solve for first-item height hA so the group fits the box.
  const boxW = W * (o.fill ?? 0.86);
  const boxH = H * (o.fillY ?? 0.78);
  const ov = W * overlap;
  const hA = Math.min(boxH, (boxW + ov) / (aA + aB * scale2));
  const wA = hA * aA;
  const hB = hA * scale2;
  const wB = hB * aB;
  const total = wA + wB - ov;
  const x0 = (W - total) / 2;
  const y0 = (H - hA) / 2;
  return {
    items: [
      { asset: a, rect: { x: x0, y: y0, w: wA, h: hA }, z: 1 },
      { asset: b, rect: { x: x0 + wA - ov, y: y0 + hA - hB + (o.dropB ?? 0.04) * H, w: wB, h: hB }, z: 2 },
    ],
  };
};

/**
 * Uniform grid. cols defaults by count. `equalHeight` gives every item the same height (a logo family
 * at one type size) instead of fitting each to its cell; `align: left` lines items up on the left.
 */
const grid: LayoutFn = (assets, W, H, o) => {
  const n = assets.length;
  const cols = o.cols ?? (n <= 3 ? n : n === 4 ? 2 : 3);
  const rows = Math.ceil(n / cols);
  const gap = W * (o.gap ?? 0.028);
  const aspects = assets.map(aspectOf);
  const boxW = W * (o.fill ?? 0.86);
  const boxH = H * (o.fillY ?? o.fill ?? 0.84);
  if (o.equalHeight) {
    // Height limited by the widest item fitting a column and all rows fitting the box.
    const colW = (boxW - gap * (cols - 1)) / cols;
    const h = Math.min(colW / Math.max(...aspects), (boxH - gap * (rows - 1)) / rows);
    const colWidths = Array.from({ length: cols }, (_, c) =>
      Math.max(...aspects.filter((_, i) => i % cols === c).map((a) => a * h)),
    );
    const totalW = colWidths.reduce((a, b) => a + b, 0) + gap * (cols - 1);
    const totalH = rows * h + gap * (rows - 1);
    const x0 = (W - totalW) / 2;
    const y0 = (H - totalH) / 2;
    return {
      items: assets.map((asset, i) => {
        const c = i % cols;
        const r = Math.floor(i / cols);
        const w = aspects[i]! * h;
        const colX = x0 + colWidths.slice(0, c).reduce((a, b) => a + b, 0) + gap * c;
        const x = o.align === "left" ? colX : colX + (colWidths[c]! - w) / 2;
        return { asset, rect: { x, y: y0 + r * (h + gap), w, h } };
      }),
    };
  }
  const a = aspects[0]!;
  const cellW = Math.min((boxW - gap * (cols - 1)) / cols, ((boxH - gap * (rows - 1)) / rows) * a);
  const cellH = cellW / a;
  const totalW = cols * cellW + gap * (cols - 1);
  const totalH = rows * cellH + gap * (rows - 1);
  const x0 = (W - totalW) / 2;
  const y0 = (H - totalH) / 2;
  return {
    items: assets.map((asset, i) => {
      const c = i % cols;
      const r = Math.floor(i / cols);
      // Center a short last row.
      const inRow = r === rows - 1 ? n - r * cols : cols;
      const rowOffset = ((cols - inRow) * (cellW + gap)) / 2;
      const { w, h } = fit(aspects[i]!, cellW, cellH);
      return {
        asset,
        rect: {
          x: x0 + rowOffset + c * (cellW + gap) + (cellW - w) / 2,
          y: y0 + r * (cellH + gap) + (cellH - h) / 2,
          w,
          h,
        },
      };
    }),
  };
};

/** Cascade of screens with alternating vertical offsets; optional group rotation. */
const stagger: LayoutFn = (assets, W, H, o) => {
  const h = H * (o.size ?? 0.8);
  const gap = W * (o.gap ?? 0.025);
  const off = H * (o.offset ?? 0.08);
  const widths = assets.map((a) => h * aspectOf(a));
  const total = widths.reduce((s, w) => s + w, 0) + gap * (assets.length - 1);
  // Alternate up/down, re-centered so odd counts stay balanced.
  const offsets = assets.map((_, i) => (i % 2 ? off : -off));
  const mean = offsets.reduce((s, v) => s + v, 0) / offsets.length;
  let x = (W - total) / 2;
  return {
    rotate: o.rotate ?? 0,
    items: assets.map((asset, i) => {
      const w = widths[i]!;
      const rect = { x, y: (H - h) / 2 + offsets[i]! - mean, w, h };
      x += w + gap;
      return { asset, rect };
    }),
  };
};

export const LAYOUTS: Record<LayoutKind, LayoutFn> = { single, detail, bleed, duo, row, grid, stagger };
