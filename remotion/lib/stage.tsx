import { CameraMotionBlur } from "@remotion/motion-blur";
import type React from "react";
import { AbsoluteFill, Audio, Freeze, Img, staticFile, useCurrentFrame } from "remotion";
import { CANVASES, type VideoProps } from "./presets";

/**
 * Camera motion blur for seamless loops. `<CameraMotionBlur>` drops to one sample near frame 0 (it
 * can't render negative frames), which makes frame 0 look slightly different from the last frame and
 * pops at the loop seam. In a loop every frame is periodic, so sub-frames before 0 wrap to the end and
 * every frame gets all its samples.
 */
const LoopMotionBlur: React.FC<{ loop: number; samples?: number; shutterAngle?: number; children: React.ReactNode }> = ({
  loop,
  samples = 8,
  shutterAngle = 180,
  children,
}) => {
  const frame = useCurrentFrame();
  const shutter = shutterAngle / 360;
  return (
    <AbsoluteFill style={{ isolation: "isolate" }}>
      {Array.from({ length: samples }, (_, i) => {
        const f = (((frame - (shutter * i) / samples) % loop) + loop) % loop;
        return (
          <AbsoluteFill key={i} style={{ mixBlendMode: "plus-lighter", filter: `opacity(${1 / samples})` }}>
            <Freeze frame={f}>{children}</Freeze>
          </AbsoluteFill>
        );
      })}
    </AbsoluteFill>
  );
};

/**
 * The stage every pshot video sits on: a canvas preset or a painting backdrop, the scene with camera
 * motion blur (screen-space overlays such as the cursor go inside it, so they blur with the scene), and
 * optional audio and sound effects (`sounds`, kept outside the blur so they play once).
 *
 * `parallax` is how far the backdrop has zoomed in (1 = not at all); pass a small fraction of the camera
 * zoom so the painting drifts with the camera without competing with it. `loop` (frames) makes the blur
 * wrap around the loop seam.
 */
export const Stage: React.FC<
  Pick<VideoProps, "backdrop" | "motionBlur" | "audio"> & { parallax?: number; loop?: number; sounds?: React.ReactNode; children: React.ReactNode }
> = ({ backdrop, motionBlur, audio, parallax = 1, loop, sounds, children }) => {
  const canvas = CANVASES[backdrop as keyof typeof CANVASES];
  const scene = <AbsoluteFill style={{ overflow: "hidden" }}>{children}</AbsoluteFill>;
  return (
    <AbsoluteFill style={{ backgroundColor: canvas ?? "#0A0A0A", overflow: "hidden" }}>
      {!canvas && (
        <AbsoluteFill style={{ transform: `scale(${parallax})`, transformOrigin: "50% 50%" }}>
          <Img src={staticFile(backdrop)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </AbsoluteFill>
      )}
      {!motionBlur ? (
        scene
      ) : loop ? (
        <LoopMotionBlur loop={loop}>{scene}</LoopMotionBlur>
      ) : (
        <CameraMotionBlur shutterAngle={180} samples={8}>
          {scene}
        </CameraMotionBlur>
      )}
      {audio && <Audio src={staticFile(audio)} />}
      {sounds}
    </AbsoluteFill>
  );
};
