/**
 * The Remotion APIs pshot's CLI uses, re-exported from here so they resolve from remotion/node_modules
 * (installed only for video: `pshot setup video`). src/video imports this file lazily.
 */
export { bundle } from "@remotion/bundler";
export { openBrowser, renderMedia, renderStill, selectComposition } from "@remotion/renderer";
