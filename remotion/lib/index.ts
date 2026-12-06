/**
 * Public barrel for pshot's Remotion motion primitives.
 * Project-local compositions import directly from `"pshot/video"`.
 */
export { AbsoluteFill, Audio, Freeze, Img, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
export { type BeatGrid, type BeatState, durationInFrames, framesPerBeat, sampleFrame } from "./beats";
export { Camera, type CameraScript, type CameraState, type Framing, type Viewport, cameraAt, frame, project } from "./camera";
export { Cursor, type CursorScript, type Point, cursorAt, dragValue } from "./cursor";
export { MONO, SANS } from "./fonts";
export { CANVASES, DEFAULT_PROPS, RATIOS, type Canvas, type Ratio, type VideoProps, isRatio, ratioSlug } from "./presets";
export { Sfx, type Cue, clickCues, keyCues } from "./sfx";
export { GLIDE, SNAP, SPRING, type SpringConfig, type Track, presence, springProgress, track, value, velocity } from "./spring";
export { Stage } from "./stage";
export { type Rect, stretch, stretchRect } from "./stretch";
export { SwapText, typed } from "./text";
