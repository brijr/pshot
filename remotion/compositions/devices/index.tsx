import type React from "react";
import { Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Camera, cameraAt } from "../../lib/camera";
import { MONO, SANS } from "../../lib/fonts";
import type { VideoProps } from "../../lib/presets";
import { Stage } from "../../lib/stage";
import { DESKTOP, L, MOBILE, cameraScript } from "./timeline";

type DevicesData = {
  desktop?: string;
  mobile?: string;
  theme?: "dark" | "light";
};

const FallbackDesktop: React.FC<{ dark: boolean }> = ({ dark }) => {
  const bg = dark ? "#111113" : "#FFFFFF";
  const fg = dark ? "#FAFAFA" : "#0A0A0A";
  const dim = dark ? "#8A8A8F" : "#6B6B70";
  const border = dark ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.08)";
  return (
    <div style={{ width: "100%", height: "100%", background: bg, color: fg, fontFamily: SANS, padding: 48, boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <div style={{ display: "flex", gap: 8 }}>
          {[0, 1, 2].map((i) => (
            <div key={i} style={{ width: 10, height: 10, borderRadius: 99, background: border }} />
          ))}
        </div>
        <div style={{ fontFamily: MONO, fontSize: 13, color: dim }}>desktop · 16:10</div>
      </div>
      <div>
        <div style={{ fontSize: 48, fontWeight: 600, letterSpacing: "-0.03em", lineHeight: 1.08 }}>
          Desktop & mobile,<br />in one seamless loop.
        </div>
        <div style={{ fontSize: 19, color: dim, marginTop: 14, maxWidth: 620, lineHeight: 1.5 }}>
          Pass --prop desktop=a.png --prop mobile=b.png or configure both in videos.yaml.
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
        {["Capture", "Compose", "Publish"].map((label, i) => (
          <div key={label} style={{ padding: 20, borderRadius: 12, border: `1px solid ${border}` }}>
            <div style={{ fontFamily: MONO, fontSize: 12, color: dim }}>0{i + 1}</div>
            <div style={{ fontSize: 20, fontWeight: 500, marginTop: 6 }}>{label}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

const FallbackMobile: React.FC<{ dark: boolean }> = ({ dark }) => {
  const bg = dark ? "#141416" : "#FAFAFA";
  const fg = dark ? "#FAFAFA" : "#0A0A0A";
  const dim = dark ? "#8A8A8F" : "#6B6B70";
  const border = dark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)";
  return (
    <div style={{ width: "100%", height: "100%", background: bg, color: fg, fontFamily: SANS, padding: "24px 20px", boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 600 }}>
        <span>9:41</span>
        <span style={{ color: dim }}>5G</span>
      </div>
      <div>
        <div style={{ fontSize: 12, fontFamily: MONO, color: dim }}>Mobile view</div>
        <div style={{ fontSize: 26, fontWeight: 600, letterSpacing: "-0.025em", marginTop: 6, lineHeight: 1.15 }}>
          Sharp at phone scale.
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {["Dark & light", "60fps H.264", "Zero upscaling"].map((row) => (
          <div key={row} style={{ padding: "14px 16px", borderRadius: 12, border: `1px solid ${border}`, fontSize: 14, fontWeight: 500 }}>
            {row}
          </div>
        ))}
      </div>
    </div>
  );
};

export const Devices: React.FC<VideoProps> = (props) => {
  const frame = useCurrentFrame();
  const vp = useVideoConfig();
  const data = (props.data ?? {}) as DevicesData;
  const dark = (data.theme ?? "dark") === "dark";
  const cam = cameraAt(frame, cameraScript, vp);

  return (
    <Stage backdrop={props.backdrop} motionBlur={props.motionBlur} audio={props.audio} loop={L} parallax={1 + (cam.scale - 1) * 0.08}>
      <Camera cam={cam} vp={vp}>
        {/* Desktop card */}
        <div
          style={{
            position: "absolute",
            left: DESKTOP.x,
            top: DESKTOP.y,
            width: DESKTOP.w,
            height: DESKTOP.h,
            borderRadius: DESKTOP.r,
            overflow: "hidden",
            boxShadow: "0 36px 96px rgba(0,0,0,0.42), 0 8px 24px rgba(0,0,0,0.22)",
            border: dark ? "1px solid rgba(255,255,255,0.12)" : "1px solid rgba(0,0,0,0.1)",
            background: dark ? "#111113" : "#FFFFFF",
          }}
        >
          {data.desktop ? (
            <Img src={staticFile(data.desktop)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          ) : (
            <FallbackDesktop dark={dark} />
          )}
        </div>

        {/* Mobile bezel + screen overlapping cleanly on the lower-right */}
        <div
          style={{
            position: "absolute",
            left: MOBILE.x,
            top: MOBILE.y,
            width: MOBILE.w,
            height: MOBILE.h,
            borderRadius: MOBILE.r,
            padding: 10,
            boxSizing: "border-box",
            background: "#0B0B0D",
            boxShadow: "0 42px 100px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.16)",
          }}
        >
          <div style={{ position: "relative", width: "100%", height: "100%", borderRadius: MOBILE.r - 9, overflow: "hidden", background: dark ? "#141416" : "#FAFAFA" }}>
            {data.mobile ? (
              <Img src={staticFile(data.mobile)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            ) : (
              <FallbackMobile dark={dark} />
            )}
          </div>
        </div>
      </Camera>
    </Stage>
  );
};
