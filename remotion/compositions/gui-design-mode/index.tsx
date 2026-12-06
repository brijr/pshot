import type React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { Camera, cameraAt, frame as framing, project } from "../../lib/camera";
import { Cursor, cursorAt } from "../../lib/cursor";
import { SANS } from "../../lib/fonts";
import type { VideoProps } from "../../lib/presets";
import { clamp, mix, value } from "../../lib/spring";
import { clickCues, keyCues, Sfx } from "../../lib/sfx";
import { Stage } from "../../lib/stage";
import { stretchRect } from "../../lib/stretch";
import { SwapText, typed } from "../../lib/text";
import { grid } from "./beats";
import { PAGE, PANEL, WIN } from "./layout";
import { b, cameraScript, ctaBefore, cursorScript, ENTER_AT, headlineBox, L, loop, NOTE, PANEL_BOTTOM, PANEL_X, REPLY, tracks, TYPING, WIDE } from "./timeline";
import { Button, Chip, Composer, DiffCard, NotePopover, Page, PanelHeader, PickOutline, Step, T, TitleBar } from "./ui";

const SFX = [
  ...clickCues(cursorScript.clicks ?? []),
  ...keyCues(NOTE, TYPING.start, grid.fps, TYPING.cps),
  { at: ENTER_AT, sound: "enter" as const },
];

export const GuiDesignMode: React.FC<VideoProps> = ({ backdrop, motionBlur, audio, sfx }) => {
  const t = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const vp = { width, height };
  const v = (k: keyof typeof tracks) => value(tracks[k], t);

  const cam = cameraAt(t, cameraScript, vp);
  const wide = framing(WIDE, vp).scale;
  const cursor = cursorAt(t, cursorScript);
  const pointer = project(cursor, cam, vp);
  const cta = v("cta");

  const outlineBox = stretchRect(t, headlineBox, [
    { at: b(5) + 2, ...ctaBefore },
    { at: b(12), ...headlineBox },
  ], loop);

  const panelH = mix(PANEL.collapsed, PANEL.open, v("panel"));
  const enter = (k: keyof typeof tracks): React.CSSProperties => {
    const p = clamp(v(k));
    return { opacity: p, transform: `translateY(${(1 - p) * 6}px)` };
  };

  return (
    <Stage backdrop={backdrop} motionBlur={motionBlur} audio={audio} sounds={sfx && <Sfx cues={SFX} />} loop={L} parallax={1 + 0.05 * (cam.scale / wide - 1)}>
      <div style={{ position: "absolute", inset: 0, fontFamily: SANS, WebkitFontSmoothing: "antialiased", color: T.fg, fontSize: 13, lineHeight: "18px" }}>
        <Camera cam={cam} vp={vp}>
          <div
            style={{
              position: "relative",
              width: WIN.w,
              height: WIN.h,
              borderRadius: 12,
              overflow: "hidden",
              background: T.pageBg,
              boxShadow: "0 0 0 1px rgba(0,0,0,.5), 0 2px 6px rgba(0,0,0,.25), 0 24px 60px rgba(0,0,0,.35), 0 60px 140px rgba(0,0,0,.25)",
            }}
          >
            <Page cta={cta} />
            <TitleBar design={v("design")} tooltip={v("tooltip")} />

            <PickOutline
              box={outlineBox}
              opacity={v("outline")}
              badge={v("picked")}
              label={
                <SwapText
                  frame={t}
                  exit={4}
                  gap={1}
                  cues={[
                    { at: 0, node: <span>h1 <span style={{ fontWeight: 400 }}>790 × 92</span></span> },
                    { at: b(5) + 2, node: <span>a <span style={{ fontWeight: 400 }}>172 × 32</span></span> },
                  ]}
                />
              }
            />
            <NotePopover
              x={PAGE.left - 4}
              y={ctaBefore.y + ctaBefore.h + 14}
              show={v("popover")}
              text={typed(NOTE, t, TYPING.start, grid.fps, TYPING.cps)}
              caret={t < b(10) + 2}
              enter={v("enterKey")}
            />

            {/* Floating chat: the composer alone, growing into the panel when the note is sent. */}
            <div
              style={{
                position: "absolute",
                left: PANEL_X,
                top: PANEL_BOTTOM - panelH,
                width: PANEL.w,
                height: panelH,
                borderRadius: 12,
                overflow: "hidden",
                background: T.raised,
                boxShadow: `inset 0 0 0 1px ${T.lineStrong}, 0 4px 14px rgba(0,0,0,.55), 0 18px 48px rgba(0,0,0,.35)`,
              }}
            >
              <div style={{ position: "absolute", left: 0, bottom: 0, width: PANEL.w, height: PANEL.open, display: "flex", flexDirection: "column" }}>
                <div style={enter("header")}>
                  <PanelHeader />
                </div>
                <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 10, padding: 12, overflow: "hidden" }}>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6, ...enter("you") }}>
                    <Chip />
                    <p style={{ margin: 0, maxWidth: "87.5%", padding: "6px 12px", borderRadius: 8, background: T.fill, color: T.fg }}>{NOTE}</p>
                  </div>
                  <div style={enter("read")}>
                    <Step frame={t} done={v("readDone")} verb="Read" file="src/components/Hero.astro" />
                  </div>
                  <div style={enter("edit")}>
                    <Step frame={t} done={v("editDone")} verb="Edit" file="src/components/Hero.astro" diff />
                  </div>
                  <p style={{ margin: 0, color: T.fg, ...enter("reply") }}>{REPLY}</p>
                  <div style={enter("card")}>
                    <DiffCard
                      actions={
                        <SwapText
                          frame={t}
                          exit={6}
                          gap={2}
                          style={{ justifyItems: "end" }}
                          cues={[
                            {
                              at: 0,
                              node: (
                                <span style={{ display: "flex", gap: 6 }}>
                                  <Button icon="reply" label="Follow up" quiet />
                                  <Button icon="undo" label="Undo" hover={v("undoHover")} press={cursor.pressed * v("undoHover")} />
                                </span>
                              ),
                            },
                            {
                              at: b(17) + 6,
                              node: (
                                <span style={{ display: "flex", gap: 6, alignItems: "center" }}>
                                  <span style={{ height: 26, padding: "0 8px", borderRadius: 6, background: T.fill, color: T.muted, fontSize: 12, fontWeight: 500, display: "inline-flex", alignItems: "center" }}>
                                    Undone
                                  </span>
                                  <Button icon="redo" label="Redo" />
                                </span>
                              ),
                            },
                          ]}
                        />
                      }
                    />
                  </div>
                </div>
                <div style={{ padding: 8, flex: "none" }}>
                  <Composer />
                </div>
              </div>
            </div>
          </div>
        </Camera>
        <Cursor x={pointer.x} y={pointer.y} scale={cursor.scale} size={(36 * (width + height)) / 3120} />
      </div>
    </Stage>
  );
};

