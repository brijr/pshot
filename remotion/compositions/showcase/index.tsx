import type React from "react";
import { Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Camera, cameraAt, project } from "../../lib/camera";
import { Cursor, cursorAt } from "../../lib/cursor";
import { MONO, SANS } from "../../lib/fonts";
import type { VideoProps } from "../../lib/presets";
import { Stage } from "../../lib/stage";
import { CARD, type FocusNorm, L, buildCameraScript, buildCursorScript, slideProgress } from "./timeline";

type SlideInput = {
  image?: string;
  focus?: FocusNorm;
  label?: string;
};

type ShowcaseData = {
  slides?: SlideInput[];
  theme?: "dark" | "light";
  cursor?: boolean;
};

const DEMO_SLIDES = [
  { tag: "01 · Capture", heading: "Real app, real scale.", body: "Web, Figma, Mac, and iOS shots composed at 4:3 with zero upscaling.", metric: "3200 × 2400" },
  { tag: "02 · Compose", heading: "Frame each state cleanly.", body: "Pass slides in videos.yaml with normalized focus rects to tour your product.", metric: "60 fps · bt709" },
  { tag: "03 · Deliver", heading: "Ready for X and web.", body: "Add --web for a lightweight MP4 and WebP poster alongside the master.", metric: "CRF 14 + Web" },
];

const FallbackSlide: React.FC<{ idx: number; dark: boolean }> = ({ idx, dark }) => {
  const s = DEMO_SLIDES[idx % DEMO_SLIDES.length]!;
  const bg = dark ? "#111113" : "#FFFFFF";
  const fg = dark ? "#FAFAFA" : "#0A0A0A";
  const dim = dark ? "#8A8A8F" : "#6B6B70";
  const border = dark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.09)";
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        background: bg,
        color: fg,
        fontFamily: SANS,
        padding: 58,
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontFamily: MONO, fontSize: 15, color: dim }}>{s.tag}</span>
        <span style={{ fontFamily: MONO, fontSize: 14, color: dim, padding: "6px 12px", borderRadius: 99, border: `1px solid ${border}` }}>
          {s.metric}
        </span>
      </div>
      <div style={{ maxWidth: 820 }}>
        <div style={{ fontSize: 58, fontWeight: 600, letterSpacing: "-0.035em", lineHeight: 1.06 }}>{s.heading}</div>
        <div style={{ fontSize: 23, color: dim, marginTop: 18, lineHeight: 1.48 }}>{s.body}</div>
      </div>
      <div style={{ display: "flex", gap: 12 }}>
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            style={{
              height: 4,
              width: i === idx ? 56 : 20,
              borderRadius: 99,
              background: i === idx ? fg : border,
            }}
          />
        ))}
      </div>
    </div>
  );
};

export const Showcase: React.FC<VideoProps> = (props) => {
  const frame = useCurrentFrame();
  const vp = useVideoConfig();
  const data = (props.data ?? {}) as ShowcaseData;
  const dark = (data.theme ?? "dark") === "dark";
  const showCursor = data.cursor !== false;

  const rawSlides = data.slides && data.slides.length ? data.slides : [{}, {}, {}];
  // Normalize to 3 slots cleanly (2 slides repeat slide 0 on slot 2, 1 slide focuses 3 regions).
  const slides: [SlideInput, SlideInput, SlideInput] = [
    rawSlides[0]!,
    rawSlides[1] ?? rawSlides[0]!,
    rawSlides[2] ?? rawSlides[1] ?? rawSlides[0]!,
  ];

  const focuses = slides.map((s) => s.focus);
  const cam = cameraAt(frame, buildCameraScript(focuses), vp);
  const ptr = cursorAt(frame, buildCursorScript(focuses));
  const screenPtr = project(ptr, cam, vp);
  const pos = slideProgress(frame);

  return (
    <Stage backdrop={props.backdrop} motionBlur={props.motionBlur} audio={props.audio} loop={L} parallax={1 + (cam.scale - 1) * 0.08}>
      <Camera cam={cam} vp={vp}>
        <div
          style={{
            position: "absolute",
            left: CARD.x,
            top: CARD.y,
            width: CARD.w,
            height: CARD.h,
            borderRadius: CARD.r,
            overflow: "hidden",
            boxShadow: "0 36px 96px rgba(0,0,0,0.42), 0 8px 24px rgba(0,0,0,0.22)",
            border: dark ? "1px solid rgba(255,255,255,0.12)" : "1px solid rgba(0,0,0,0.1)",
            background: dark ? "#111113" : "#FFFFFF",
          }}
        >
          {slides.map((slide, idx) => {
            const dist = Math.abs(pos - idx);
            const opacity = Math.max(0, 1 - dist * 1.15);
            const translateX = (idx - pos) * 36;
            if (opacity <= 0.001) return null;
            return (
              <div
                key={idx}
                style={{
                  position: "absolute",
                  inset: 0,
                  opacity,
                  transform: `translateX(${translateX}px)`,
                }}
              >
                {slide.image ? (
                  <Img src={staticFile(slide.image)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : (
                  <FallbackSlide idx={idx} dark={dark} />
                )}
              </div>
            );
          })}
        </div>
      </Camera>
      {showCursor && <Cursor x={screenPtr.x} y={screenPtr.y} scale={ptr.scale} />}
    </Stage>
  );
};
