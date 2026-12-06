import type React from "react";
import { Composition } from "remotion";
import { BeforeAfter } from "./compositions/before-after";
import { Devices } from "./compositions/devices";
import { GuiDesignMode } from "./compositions/gui-design-mode";
import { Showcase } from "./compositions/showcase";
import { durationInFrames } from "./lib/beats";
import { DEFAULT_PROPS, RATIOS, type VideoProps } from "./lib/presets";
import { VIDEOS } from "./registry";

const COMPONENTS: Record<keyof typeof VIDEOS, React.FC<VideoProps>> = {
  "gui-design-mode": GuiDesignMode,
  "before-after": BeforeAfter,
  showcase: Showcase,
  devices: Devices,
};

export const Root: React.FC = () => (
  <>
    {Object.entries(VIDEOS).map(([id, video]) => (
      <Composition
        key={id}
        id={id}
        component={COMPONENTS[id]!}
        durationInFrames={durationInFrames(video.grid)}
        fps={video.grid.fps}
        width={RATIOS["16:10"].width}
        height={RATIOS["16:10"].height}
        defaultProps={{ ...DEFAULT_PROPS, backdrop: video.backdrop ?? DEFAULT_PROPS.backdrop }}
        calculateMetadata={({ props }) => RATIOS[props.ratio] ?? RATIOS["16:10"]}
      />
    ))}
  </>
);
