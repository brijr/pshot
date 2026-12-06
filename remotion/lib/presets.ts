/** Aspect-ratio and canvas presets. Pure data, shared by the compositions and the CLI. */

export const RATIOS = {
  "16:9": { width: 1920, height: 1080 },
  "16:10": { width: 1920, height: 1200 },
  "1:1": { width: 1440, height: 1440 },
} as const;
export type Ratio = keyof typeof RATIOS;

/** Monochrome studio canvases. Anything else passed as a backdrop is an image in the public dir. */
export const CANVASES = {
  "warm-gray": "#F5F4F0",
  dark: "#0A0A0A",
  light: "#FAFAFA",
} as const;
export type Canvas = keyof typeof CANVASES;

export type VideoProps = {
  ratio: Ratio;
  /** A canvas preset name, or an image path relative to the public dir (the CLI copies it there). */
  backdrop: string;
  /** Off for QA stills, so each beat is a single crisp sample. */
  motionBlur: boolean;
  /** Optional audio, relative to the public dir. Silent by default (X autoplays muted). */
  audio: string | null;
  /** UI sound effects (clicks, keys) on the motion's exact frames. Off by default. */
  sfx: boolean;
  /** Composition-specific props (e.g. template images/labels from videos.yaml or --prop). */
  data?: Record<string, unknown>;
};

export const DEFAULT_PROPS: VideoProps = { ratio: "16:10", backdrop: "warm-gray", motionBlur: true, audio: null, sfx: false };

export const ratioSlug = (r: Ratio) => r.replace(":", "x");
export const isRatio = (r: string): r is Ratio => r in RATIOS;
