import type React from "react";
import { Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Camera, cameraAt, project } from "../../lib/camera";
import { Cursor, cursorAt } from "../../lib/cursor";
import { MONO, SANS } from "../../lib/fonts";
import type { VideoProps } from "../../lib/presets";
import { Sfx, clickCues } from "../../lib/sfx";
import { Stage } from "../../lib/stage";
import { CARD, HANDLE_Y, L, cameraScript, cursorScript, dragDownFrames, splitAt } from "./timeline";

type BeforeAfterData = {
  before?: string;
  after?: string;
  beforeLabel?: string;
  afterLabel?: string;
  theme?: "dark" | "light";
};

/** Built-in fallback card so `pshot video before-after --beats` looks crisp even before passing images. */
const FallbackSurface: React.FC<{ variant: "before" | "after"; dark: boolean }> = ({ variant, dark }) => {
  const after = variant === "after";
  const bg = dark ? (after ? "#101012" : "#161618") : after ? "#FFFFFF" : "#F3F3F1";
  const fg = dark ? "#FAFAFA" : "#0A0A0A";
  const dim = dark ? "#8A8A8F" : "#6B6B70";
  const border = dark ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.09)";
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        background: bg,
        color: fg,
        fontFamily: SANS,
        padding: after ? "84px 56px 56px" : "84px 48px 48px",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontSize: 15, fontFamily: MONO, color: dim }}>
          {after ? "v2.4 · refined layout" : "v2.0 · previous layout"}
        </div>
        <div
          style={{
            padding: "6px 12px",
            borderRadius: 99,
            border: `1px solid ${border}`,
            fontSize: 13,
            color: after ? fg : dim,
            background: after ? (dark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)") : "transparent",
          }}
        >
          {after ? "Shipped" : "Draft"}
        </div>
      </div>

      <div style={{ maxWidth: 740 }}>
        <div
          style={{
            fontSize: after ? 56 : 44,
            fontWeight: 600,
            letterSpacing: after ? "-0.035em" : "-0.015em",
            lineHeight: 1.06,
          }}
        >
          {after ? "Sharp hierarchy, room to breathe." : "Dense controls fighting for attention."}
        </div>
        <div style={{ fontSize: 21, color: dim, marginTop: 18, lineHeight: 1.5 }}>
          {after
            ? "Pass --prop before=a.png --prop after=b.png or a videos.yaml to compare your own screens."
            : "Every panel competes at the same weight. Tighter spacing, lower contrast, heavier borders."}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: after ? 20 : 10 }}>
        {[
          { k: "Latency", v: after ? "14 ms" : "142 ms" },
          { k: "Bundle", v: after ? "6.8 KB" : "48.2 KB" },
          { k: "Frame time", v: after ? "1.9 ms" : "11.4 ms" },
        ].map((m) => (
          <div
            key={m.k}
            style={{
              padding: after ? "22px 24px" : "16px 16px",
              borderRadius: after ? 14 : 6,
              border: `1px solid ${border}`,
              background: dark ? (after ? "#161619" : "#1E1E22") : after ? "#FAF9F7" : "#EBEBE7",
            }}
          >
            <div style={{ fontSize: 13, color: dim }}>{m.k}</div>
            <div style={{ fontSize: after ? 30 : 24, fontWeight: 600, marginTop: 6, letterSpacing: "-0.02em" }}>{m.v}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const BeforeAfter: React.FC<VideoProps> = (props) => {
  const frame = useCurrentFrame();
  const vp = useVideoConfig();
  const data = (props.data ?? {}) as BeforeAfterData;
  const dark = (data.theme ?? "dark") === "dark";
  const beforeLabel = data.beforeLabel ?? "Before";
  const afterLabel = data.afterLabel ?? "After";

  const cam = cameraAt(frame, cameraScript, vp);
  const split = splitAt(frame);
  const splitPx = CARD.w * split;

  // Use pointer from cursorScript, locked to the split handle during the drag so there's zero sub-pixel drift.
  const ptr = cursorAt(frame, cursorScript);
  const screenPtr = project(ptr, cam, vp);

  const labelStyle: React.CSSProperties = {
    position: "absolute",
    top: 20,
    padding: "6px 12px",
    borderRadius: 99,
    fontFamily: SANS,
    fontSize: 13,
    fontWeight: 500,
    letterSpacing: "-0.01em",
    background: dark ? "rgba(10,10,10,0.78)" : "rgba(255,255,255,0.88)",
    color: dark ? "#FAFAFA" : "#0A0A0A",
    border: dark ? "1px solid rgba(255,255,255,0.14)" : "1px solid rgba(0,0,0,0.1)",
    backdropFilter: "blur(10px)",
  };

  return (
    <Stage
      backdrop={props.backdrop}
      motionBlur={props.motionBlur}
      audio={props.audio}
      loop={L}
      parallax={1 + (cam.scale - 1) * 0.08}
      sounds={props.sfx ? <Sfx cues={clickCues(dragDownFrames)} /> : undefined}
    >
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
            background: dark ? "#101012" : "#FFFFFF",
          }}
        >
          {/* After layer (base, revealed on the right of the divider) */}
          <div style={{ position: "absolute", inset: 0 }}>
            {data.after ? (
              <Img src={staticFile(data.after)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            ) : (
              <FallbackSurface variant="after" dark={dark} />
            )}
          </div>

          {/* Before layer (clipped to left of the divider) */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              clipPath: `inset(0 ${Math.max(0, CARD.w - splitPx)}px 0 0)`,
            }}
          >
            {data.before ? (
              <Img src={staticFile(data.before)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            ) : (
              <FallbackSurface variant="before" dark={dark} />
            )}
          </div>

          {/* Labels (fade cleanly when the divider gets too close so they never collide) */}
          <div style={{ ...labelStyle, left: 20, opacity: Math.min(1, Math.max(0, (split - 0.1) / 0.08)) }}>{beforeLabel}</div>
          <div style={{ ...labelStyle, right: 20, opacity: Math.min(1, Math.max(0, (0.9 - split) / 0.08)) }}>{afterLabel}</div>

          {/* Hairline divider + tactile handle */}
          <div
            style={{
              position: "absolute",
              left: splitPx - 1,
              top: 0,
              bottom: 0,
              width: 2,
              background: "rgba(255,255,255,0.92)",
              boxShadow: "0 0 0 1px rgba(0,0,0,0.25)",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: splitPx - 20,
              top: HANDLE_Y - CARD.y - 20,
              width: 40,
              height: 40,
              borderRadius: 99,
              background: "#FAFAFA",
              color: "#0A0A0A",
              border: "1px solid rgba(0,0,0,0.16)",
              boxShadow: "0 8px 24px rgba(0,0,0,0.32)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transform: `scale(${1 - 0.08 * ptr.pressed})`,
            }}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M5.5 4.5L2.5 8L5.5 11.5M10.5 4.5L13.5 8L10.5 11.5" stroke="#0A0A0A" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </div>
      </Camera>
      <Cursor x={screenPtr.x} y={screenPtr.y} scale={ptr.scale} />
    </Stage>
  );
};
