import { loadFont } from "@remotion/fonts";
import geistMono from "../fonts/GeistMono-Variable.woff2";
import geist from "../fonts/Geist-Variable.woff2";

/** Geist and Geist Mono (SIL OFL, remotion/fonts/), bundled (no network at render time). Import this module once per composition. */
export const SANS = "Geist, system-ui, sans-serif";
export const MONO = "'Geist Mono', ui-monospace, monospace";

loadFont({ family: "Geist", url: geist, weight: "100 900" });
loadFont({ family: "Geist Mono", url: geistMono, weight: "100 900" });
