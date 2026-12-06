import type React from "react";
import { Img } from "remotion";
import { MONO } from "../../lib/fonts";
import { mix } from "../../lib/spring";
import lake from "./assets/lake-george.jpg";
import { ctaBox, DESIGN_BUTTON, PAGE, WIN } from "./layout";

export { ctaBox, DESIGN_BUTTON, PAGE, PANEL, WIN } from "./layout";

/**
 * Gui's interface (dark), drawn from the app's own tokens and the usegui.com page it previews. All
 * sizes are window px: the window is 1280 × 800, like a 1280 × 800 capture.
 */
export const T = {
  canvas: "#0e0e0f",
  surface: "#18181a",
  raised: "#202023",
  overlay: "#2a2a2d",
  line: "rgba(255,255,255,0.08)",
  lineStrong: "rgba(255,255,255,0.15)",
  fill: "rgba(255,255,255,0.08)",
  edge: "rgba(255,255,255,0.35)",
  fg: "#ededef",
  muted: "#c4c4c9",
  subtle: "#8e8e94",
  accent: "#5c9dff",
  accentFg: "#04122b",
  accentSoft: "rgba(92,157,255,0.16)",
  accentText: "#99c0ff",
  success: "#4ade80",
  danger: "#fb9894",
  // usegui.com, dark
  pageBg: "#161616",
  pageFg: "#f2f2f2",
  pageMuted: "#b3b3b3",
  cta: "#1f6bff",
};


const ICONS = {
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  rotateCw: '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>',
  monitor: '<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8"/><path d="M12 17v4"/>',
  camera:
    '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  record: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3" fill="currentColor"/>',
  pointer:
    '<path d="M4.037 4.688a.495.495 0 0 1 .651-.651l16 6.5a.5.5 0 0 1-.063.947l-6.124 1.58a2 2 0 0 0-1.438 1.435l-1.579 6.126a.5.5 0 0 1-.947.063z"/>',
  message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  newChat:
    '<path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z"/>',
  panelRight: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M15 3v18"/>',
  more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  paperclip:
    '<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  reply: '<path d="M20 18v-2a4 4 0 0 0-4-4H4"/><path d="m9 17-5-5 5-5"/>',
  folder:
    '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  chevronRight: '<path d="m9 18 6-6-6-6"/>',
  arrowUp: '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
  download: '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
} as const;

export const Icon: React.FC<{ name: keyof typeof ICONS; size?: number; color?: string; style?: React.CSSProperties }> = ({
  name,
  size = 14,
  color = "currentColor",
  style,
}) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke={color}
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    style={{ flex: "none", display: "block", ...style }}
    dangerouslySetInnerHTML={{ __html: ICONS[name] }}
  />
);

const Kbd: React.FC<{ children: React.ReactNode; pressed?: number }> = ({ children, pressed = 0 }) => (
  <span
    style={{
      display: "inline-grid",
      placeItems: "center",
      minWidth: 18,
      height: 18,
      padding: "0 4px",
      borderRadius: 4,
      background: `rgba(255,255,255,${mix(0.08, 0.22, pressed)})`,
      boxShadow: `inset 0 -1px 0 rgba(255,255,255,0.06)`,
      color: T.fg,
      fontSize: 11,
      fontWeight: 500,
      transform: `translateY(${pressed}px)`,
    }}
  >
    {children}
  </span>
);

/* ─────────────────────────── Title bar ─────────────────────────── */


export const TitleBar: React.FC<{ design: number; tooltip: number }> = ({ design, tooltip }) => {
  const tool = (name: keyof typeof ICONS, x: number, active = 0) => (
    <div
      style={{
        position: "absolute",
        left: x - 14,
        top: 6,
        width: 28,
        height: 28,
        borderRadius: 7,
        display: "grid",
        placeItems: "center",
        background: `rgba(92,157,255,${0.16 * active})`,
        color: active > 0.5 ? T.accentText : T.muted,
      }}
    >
      <Icon name={name} size={16} />
    </div>
  );
  return (
    <div
      style={{
        position: "absolute",
        inset: `0 0 auto 0`,
        height: WIN.bar,
        background: T.surface,
        borderBottom: `1px solid ${T.line}`,
        color: T.muted,
        fontSize: 13,
      }}
    >
      {["#ff5f57", "#febc2e", "#28c840"].map((c, i) => (
        <span key={c} style={{ position: "absolute", left: 16 + i * 20, top: 14, width: 12, height: 12, borderRadius: 6, background: c }} />
      ))}
      <div style={{ position: "absolute", left: 88, top: 0, height: WIN.bar, display: "flex", alignItems: "center", gap: 7 }}>
        <Icon name="folder" size={14} />
        <span style={{ color: T.fg }}>gui-www</span>
        <span style={{ color: T.subtle }}>· main</span>
        <Icon name="chevronDown" size={12} />
      </div>
      <div
        style={{
          position: "absolute",
          left: 640 - 220,
          top: 7,
          width: 440,
          height: 26,
          borderRadius: 7,
          background: T.fill,
          display: "flex",
          alignItems: "center",
          gap: 9,
          padding: "0 10px 0 12px",
          boxSizing: "border-box",
        }}
      >
        <span style={{ width: 7, height: 7, borderRadius: 4, background: T.success }} />
        <span style={{ fontFamily: MONO, fontSize: 12, color: T.fg, flex: 1 }}>http://localhost:4321/</span>
        <Icon name="rotateCw" size={13} />
      </div>
      <div style={{ position: "absolute", left: 1062, top: 6, height: 28, display: "flex", alignItems: "center", gap: 3, color: T.muted }}>
        <Icon name="monitor" size={16} />
        <Icon name="chevronDown" size={11} />
      </div>
      {tool("paperclip", 1122)}
      {tool("pointer", DESIGN_BUTTON.x, design)}
      {tool("camera", 1194)}
      {tool("record", 1226)}
      {tool("message", 1258)}
      {/* Tooltip under the Design mode button */}
      <div
        style={{
          position: "absolute",
          left: DESIGN_BUTTON.x - 120,
          top: 42,
          width: 140,
          display: "flex",
          justifyContent: "flex-end",
          opacity: tooltip,
          transform: `translateY(${(1 - tooltip) * -3}px)`,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            height: 26,
            padding: "0 6px 0 10px",
            borderRadius: 6,
            background: T.overlay,
            boxShadow: `inset 0 0 0 1px ${T.line}, 0 8px 24px rgba(0,0,0,.5), 0 1px 3px rgba(0,0,0,.3)`,
            color: T.fg,
            fontSize: 12,
            whiteSpace: "nowrap",
          }}
        >
          Design mode <Kbd>⌘D</Kbd>
        </div>
      </div>
    </div>
  );
};

/* ─────────────────────────── usegui.com ─────────────────────────── */



export const Cta: React.FC<{ t: number }> = ({ t }) => {
  const b = ctaBox(t);
  return (
    <span
      style={{
        flex: "none",
        width: b.w,
        height: b.h,
        borderRadius: 999,
        background: T.cta,
        color: "#fff",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        fontSize: mix(14, 15, t),
        fontWeight: 500,
        letterSpacing: "-0.005em",
        boxShadow: "inset 0 1px 0 rgba(255,255,255,.18)",
      }}
    >
      <Icon name="download" size={mix(15, 16, t)} color="#fff" />
      Download for Mac
    </span>
  );
};

export const SecondaryCta: React.FC = () => (
  <span
    style={{
      flex: "none",
      height: 40,
      padding: "0 18px",
      boxSizing: "border-box",
      borderRadius: 999,
      boxShadow: "inset 0 0 0 1px rgba(255,255,255,.2)",
      color: T.pageFg,
      display: "inline-flex",
      alignItems: "center",
      fontSize: 15,
      fontWeight: 450,
    }}
  >
    View on GitHub
  </span>
);

const GuiMark: React.FC<{ size: number }> = ({ size }) => (
  <svg viewBox="0 0 92 92" width={size} height={size} style={{ display: "block" }}>
    <rect x="0" y="0" width="30.67" height="30.67" fill="#0066FF" />
    <rect x="61.33" y="0" width="30.67" height="30.67" fill="#1F78FF" />
    <rect x="0" y="30.67" width="30.67" height="30.67" fill="#7CB0FF" />
    <rect x="61.33" y="30.67" width="30.67" height="30.67" fill="#5A9CFF" />
    <rect x="0" y="61.33" width="30.67" height="30.67" fill="#4590FF" />
    <rect x="30.67" y="61.33" width="30.67" height="30.67" fill="#1E78FF" />
  </svg>
);

export const Page: React.FC<{ cta: number }> = ({ cta }) => (
  <div style={{ position: "absolute", left: 0, top: WIN.bar, width: WIN.w, height: WIN.h - WIN.bar, background: T.pageBg, overflow: "hidden" }}>
    <div style={{ position: "absolute", left: PAGE.left, top: 118 - WIN.bar, display: "flex", alignItems: "center", gap: 12 }}>
      <GuiMark size={34} />
      <span style={{ color: T.pageFg, fontSize: 30, fontWeight: 600, letterSpacing: "-0.03em" }}>Gui</span>
    </div>
    <span
      style={{
        position: "absolute",
        right: 1280 - 1138,
        top: 122 - WIN.bar,
        height: 26,
        padding: "0 12px",
        borderRadius: 999,
        boxShadow: "inset 0 0 0 1px rgba(255,255,255,.18)",
        color: T.pageFg,
        fontSize: 13,
        display: "flex",
        alignItems: "center",
      }}
    >
      Alpha
    </span>
    <h1
      style={{
        position: "absolute",
        left: PAGE.headline.x,
        top: PAGE.headline.y - WIN.bar,
        width: PAGE.headline.w,
        height: PAGE.headline.h,
        margin: 0,
        color: T.pageFg,
        fontSize: 40,
        lineHeight: "46px",
        fontWeight: 300,
        letterSpacing: "-0.035em",
      }}
    >
      Design on your real app.
      <br />
      Tell your AI coding agent what to change.
    </h1>
    <p
      style={{
        position: "absolute",
        left: PAGE.left,
        top: 306 - WIN.bar,
        width: 600,
        margin: 0,
        color: T.pageMuted,
        fontSize: 16,
        lineHeight: "25px",
        fontWeight: 300,
      }}
    >
      Gui runs on Mac and Linux. Select an element, describe a change, and your AI coding agent edits the code.
      Start with a canvas or open a project.
    </p>
    <div
      style={{
        position: "absolute",
        left: PAGE.left,
        top: PAGE.ctaRowY - WIN.bar,
        height: PAGE.ctaRowH,
        display: "flex",
        alignItems: "center",
        gap: 12,
      }}
    >
      <Cta t={cta} />
      <SecondaryCta />
    </div>
    <p style={{ position: "absolute", left: PAGE.left, top: 448 - WIN.bar, margin: 0, color: T.pageMuted, fontSize: 14, fontWeight: 300 }}>
      Gui is <span style={{ textDecoration: "underline", textUnderlineOffset: 3, color: T.pageFg }}>open source</span>. Windows
      soon.
    </p>
    <ShowcaseCard />
  </div>
);

/** The painting card under the hero, with a small Gui window on it (as on usegui.com). */
const ShowcaseCard: React.FC = () => (
  <div
    style={{
      position: "absolute",
      left: PAGE.left,
      top: 508 - WIN.bar,
      width: 996,
      height: 420,
      borderRadius: 12,
      overflow: "hidden",
      boxShadow: `inset 0 0 0 1px ${T.line}`,
    }}
  >
    <Img src={lake} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
    <div
      style={{
        position: "absolute",
        left: 150,
        top: 64,
        width: 696,
        height: 400,
        borderRadius: 10,
        background: T.canvas,
        boxShadow: `inset 0 0 0 1px ${T.lineStrong}, 0 18px 50px rgba(0,0,0,.35)`,
        overflow: "hidden",
      }}
    >
      <div style={{ height: 22, borderBottom: `1px solid ${T.line}`, background: T.surface, position: "relative" }}>
        {["#ff5f57", "#febc2e", "#28c840"].map((c, i) => (
          <span key={c} style={{ position: "absolute", left: 9 + i * 11, top: 7.5, width: 7, height: 7, borderRadius: 4, background: c }} />
        ))}
        <span style={{ position: "absolute", left: 238, top: 5, width: 220, height: 12, borderRadius: 4, background: T.fill }} />
      </div>
      <div style={{ position: "absolute", left: 56, top: 70, color: T.pageFg, fontSize: 26, fontWeight: 600, letterSpacing: "-0.03em", lineHeight: 1.1 }}>
        The file system for
        <br />
        teams and their agents.
      </div>
      {[0, 1, 2].map((i) => (
        <span key={i} style={{ position: "absolute", left: 56, top: 150 + i * 14, width: [300, 270, 180][i], height: 6, borderRadius: 3, background: T.fill }} />
      ))}
      <span style={{ position: "absolute", left: 56, top: 206, width: 92, height: 24, borderRadius: 6, background: "#f5d443" }} />
    </div>
  </div>
);

/* ─────────────────────────── Design mode overlay ─────────────────────────── */

export type Box = { x: number; y: number; w: number; h: number };

export const PickOutline: React.FC<{ box: Box; opacity: number; label: React.ReactNode; badge: number }> = ({ box, opacity, label, badge }) => (
  <div style={{ position: "absolute", left: box.x - 4, top: box.y - 4, width: box.w + 8, height: box.h + 8, opacity, pointerEvents: "none" }}>
    <div style={{ position: "absolute", inset: 0, borderRadius: 6, border: `2px solid ${T.accent}`, boxShadow: `0 0 0 4px ${T.accentSoft}` }} />
    <div
      style={{
        position: "absolute",
        left: -2,
        bottom: "calc(100% + 6px)",
        height: 20,
        padding: "0 6px",
        borderRadius: 4,
        background: T.accent,
        color: T.accentFg,
        display: "flex",
        alignItems: "center",
        gap: 6,
        fontSize: 11,
        fontWeight: 500,
        whiteSpace: "nowrap",
        fontVariantNumeric: "tabular-nums",
        opacity: 1 - badge,
      }}
    >
      {label}
    </div>
    <Counter n={1} style={{ position: "absolute", left: -9, top: -9, opacity: badge, transform: `scale(${mix(0.6, 1, badge)})` }} />
  </div>
);

const Counter: React.FC<{ n: number; style?: React.CSSProperties }> = ({ n, style }) => (
  <span
    style={{
      width: 18,
      height: 18,
      borderRadius: 9,
      background: T.accent,
      color: T.accentFg,
      display: "grid",
      placeItems: "center",
      fontSize: 11,
      fontWeight: 600,
      boxShadow: `0 0 0 2px ${T.pageBg}`,
      ...style,
    }}
  >
    {n}
  </span>
);

/** The inline note under a pick: ↵ Send, ⇧↵ Add more, Esc Close. */
export const NotePopover: React.FC<{ x: number; y: number; show: number; text: string; caret: boolean; enter: number }> = ({
  x,
  y,
  show,
  text,
  caret,
  enter,
}) => (
  <div
    style={{
      position: "absolute",
      left: x,
      top: y,
      width: 288,
      boxSizing: "border-box",
      padding: 8,
      borderRadius: 8,
      background: T.overlay,
      boxShadow: `inset 0 0 0 1px ${T.line}, 0 6px 18px rgba(0,0,0,.36), 0 1px 3px rgba(0,0,0,.3)`,
      display: "flex",
      flexDirection: "column",
      gap: 6,
      opacity: show,
      transform: `translateY(${(1 - show) * -4}px) scale(${mix(0.97, 1, show)})`,
      transformOrigin: "0 0",
      color: T.fg,
      fontSize: 13,
    }}
  >
    <div style={{ display: "flex", gap: 8, alignItems: "flex-start", minHeight: 36 }}>
      <Counter n={1} style={{ marginTop: 1, boxShadow: "none" }} />
      <div style={{ flex: 1, lineHeight: "18px" }}>
        {text ? text : <span style={{ color: T.subtle }}>Add a note…</span>}
        {caret && <span style={{ display: "inline-block", width: 1.5, height: 15, marginLeft: 1, verticalAlign: -3, background: T.fg }} />}
      </div>
    </div>
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        borderTop: `1px solid ${T.line}`,
        paddingTop: 6,
        color: T.subtle,
        fontSize: 11.5,
        whiteSpace: "nowrap",
      }}
    >
      <span style={{ display: "inline-flex", alignItems: "center", gap: 4, color: enter > 0.1 ? T.fg : T.subtle }}>
        <Kbd pressed={enter}>↵</Kbd> Send
      </span>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
        <Kbd>⇧↵</Kbd> Add more
      </span>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
        <Kbd>Esc</Kbd> Close
      </span>
      <span style={{ flex: 1 }} />
      <Icon name="trash" size={13} />
    </div>
  </div>
);

/* ─────────────────────────── Floating chat ─────────────────────────── */


export const Spinner: React.FC<{ frame: number }> = ({ frame }) => (
  <span
    style={{
      width: 12,
      height: 12,
      boxSizing: "border-box",
      borderRadius: 6,
      border: `1.6px solid ${T.lineStrong}`,
      borderTopColor: T.accent,
      transform: `rotate(${(frame / 60) * (360 / 0.7)}deg)`,
    }}
  />
);

export const Composer: React.FC = () => (
  <div style={{ borderRadius: 8, background: T.raised, boxShadow: `inset 0 0 0 1px ${T.edge}`, height: 76, boxSizing: "border-box" }}>
    <div style={{ padding: "9px 11px 0", color: T.subtle, height: 34, boxSizing: "border-box" }}>Ask Claude Code…</div>
    <div style={{ display: "flex", alignItems: "center", gap: 4, padding: "0 7px", height: 38, color: T.muted }}>
      <span style={{ width: 28, height: 28, display: "grid", placeItems: "center" }}>
        <Icon name="paperclip" size={14} />
      </span>
      <span style={{ width: 28, height: 28, display: "grid", placeItems: "center", borderRadius: 7, boxShadow: `inset 0 0 0 1px ${T.line}` }}>
        <Icon name="shield" size={13} />
      </span>
      <span style={{ flex: 1 }} />
      <span style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, padding: "0 6px" }}>
        Opus <Icon name="chevronDown" size={11} />
      </span>
      <span style={{ width: 28, height: 28, borderRadius: 7, background: T.accent, color: T.accentFg, display: "grid", placeItems: "center" }}>
        <Icon name="arrowUp" size={14} />
      </span>
    </div>
  </div>
);

export const PanelHeader: React.FC = () => (
  <div
    style={{
      height: 36,
      flex: "none",
      display: "flex",
      alignItems: "center",
      gap: 6,
      padding: "0 8px 0 12px",
      borderBottom: `1px solid ${T.line}`,
      color: T.muted,
    }}
  >
    <span style={{ width: 6, height: 6, borderRadius: 3, background: T.success }} />
    <b style={{ color: T.fg, fontWeight: 500 }}>Claude Code</b>
    <Icon name="chevronDown" size={11} />
    <span style={{ flex: 1 }} />
    <Icon name="newChat" size={14} style={{ margin: "0 4px" }} />
    <Icon name="panelRight" size={14} style={{ margin: "0 4px" }} />
    <Icon name="more" size={14} style={{ margin: "0 4px" }} />
  </div>
);

export const Chip: React.FC = () => (
  <span
    style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 5,
      height: 22,
      padding: "0 7px",
      borderRadius: 5,
      background: T.fill,
      color: T.muted,
      fontSize: 11,
    }}
  >
    <Icon name="pointer" size={11} />
    <b style={{ color: T.fg, fontWeight: 500 }}>Link</b>
    <code style={{ fontFamily: MONO, fontSize: 10.5 }}>Hero.astro:18</code>
  </span>
);

export const Step: React.FC<{ frame: number; done: number; verb: string; file: string; diff?: boolean }> = ({ frame, done, verb, file, diff }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 8, color: T.muted, fontSize: 12 }}>
    <span style={{ width: 16, height: 16, display: "grid", placeItems: "center", flex: "none" }}>
      <span style={{ gridArea: "1/1", opacity: 1 - done, display: "grid" }}>
        <Spinner frame={frame} />
      </span>
      <span style={{ gridArea: "1/1", opacity: done, transform: `scale(${mix(0.6, 1, done)})`, display: "grid" }}>
        <Icon name="check" size={13} color={T.success} />
      </span>
    </span>
    {verb} <code style={{ fontFamily: MONO, fontSize: 11, color: T.fg }}>{file}</code>
    {diff && (
      <span style={{ marginLeft: "auto", fontFamily: MONO, fontSize: 11, opacity: done }}>
        <span style={{ color: T.success }}>+2</span> <span style={{ color: T.danger }}>−1</span>
      </span>
    )}
  </div>
);

/** Before/After tile: a crop of the CTA row at `t`. */
const Shot: React.FC<{ t: number }> = ({ t }) => (
  <div
    style={{
      position: "relative",
      height: 50,
      marginTop: 5,
      borderRadius: 6,
      background: T.pageBg,
      boxShadow: `inset 0 0 0 1px ${T.line}`,
      overflow: "hidden",
    }}
  >
    <div style={{ position: "absolute", left: "50%", top: "50%", display: "flex", transform: "translate(-50%, -50%) scale(0.56)" }}>
      <Cta t={t} />
    </div>
  </div>
);

export const DiffCard: React.FC<{ actions: React.ReactNode }> = ({ actions }) => (
  <div style={{ padding: 10, borderRadius: 8, background: T.surface, boxShadow: `inset 0 0 0 1px ${T.line}` }}>
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 10 }}>
      <figure style={{ margin: 0, color: T.muted, fontSize: 11 }}>
        Before
        <Shot t={0} />
      </figure>
      <figure style={{ margin: 0, color: T.muted, fontSize: 11 }}>
        After
        <Shot t={1} />
      </figure>
    </div>
    <div style={{ display: "flex", alignItems: "center", gap: 5, color: T.muted, fontSize: 12, height: 22 }}>
      <Icon name="chevronRight" size={12} />1 file changed
      <span style={{ fontFamily: MONO, fontSize: 11, marginLeft: 2 }}>
        <span style={{ color: T.success }}>+2</span> <span style={{ color: T.danger }}>−1</span>
      </span>
    </div>
    <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 6 }}>{actions}</div>
  </div>
);

export const Button: React.FC<{ icon: keyof typeof ICONS; label: string; quiet?: boolean; hover?: number; press?: number }> = ({
  icon,
  label,
  quiet,
  hover = 0,
  press = 0,
}) => (
  <span
    style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 5,
      height: 26,
      padding: "0 8px",
      borderRadius: 6,
      color: quiet ? T.muted : T.fg,
      background: quiet ? "transparent" : `rgba(255,255,255,${mix(0.0, 0.08, hover)})`,
      boxShadow: quiet ? "none" : `inset 0 0 0 1px ${T.lineStrong}, 0 1px 1px rgba(0,0,0,.3)`,
      fontSize: 12,
      whiteSpace: "nowrap",
      transform: `scale(${1 - 0.04 * press})`,
    }}
  >
    <Icon name={icon} size={12} />
    {label}
  </span>
);

