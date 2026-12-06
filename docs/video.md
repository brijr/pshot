# Product videos (Remotion)

`pshot video` renders beat-synced, 60fps UI motion videos from React compositions in `remotion/`. Stills and
scroll recordings (`pshot <recipe>`) are unchanged; this is the engine for choreographed product motion:
a cursor that clicks and drags, a camera that frames each state, text that types, panels that morph.

```
pshot video --list                         built-in + local ./video/ compositions, beats, length
pshot video init [name]                    scaffold a project-local composition in ./video/<name>/
pshot video <id|path> --grid               print the beat-grid state list
pshot video <id|path> --beats              1-frame-per-beat QA sheet → output/<id>/_beats-16x10.png
pshot video <id|path>                      final MP4 → output/<id>/<id>-16x10.mp4
pshot video videos.yaml                    several compositions / ratios / backdrops / props
pshot studio [id|path]                     Remotion Studio, for live scrubbing

  --ratio 16:10        16:9 (1920×1080), 16:10 (1920×1200, X), 1:1 (1440×1440, Dribbble); comma list ok
  --backdrop <x>       a painting (any image path) or a canvas: warm-gray #F5F4F0, dark #0A0A0A, light #FAFAFA
  --prop key=value     pass template/composition props (repeatable; local image paths are staged automatically)
  --sfx                UI sound effects (clicks, key taps, Enter) on the motion's exact frames → <id>-<ratio>-sound.mp4
  --audio <file>       optional soundtrack; videos are silent by default (X autoplays muted)
  --web                also write a lightweight 1600px CRF 26 -web.mp4 and 1600px -poster.webp
  --poster             also write a 1600px -poster.webp (--poster-frame <n>, default 0)
  --frames 120-240     render a range while iterating
  --no-blur            skip camera motion blur
  --out <dir>          also copy the outputs there
```

Video is the optional half of pshot: `pshot setup video` (or `install.sh --video`) installs the Remotion
packages into `remotion/node_modules` and Remotion's headless Chrome. Remotion has its own license (free
for individuals and small companies; larger companies need a company license: remotion.dev/license).

Finals are H.264, yuv420p, bt709, CRF 14, `+faststart`, rendered from PNG frames on the GPU (ANGLE on
macOS; Chrome's software path bands large shadow blurs). A `--frames` preview gets its own filename.

```yaml
# videos.yaml
project: my-launch
videos:
  - composition: before-after
    ratio: 16:10,1:1
    backdrop: warm-gray
    props:
      before: ./shots/v1.png
      after: ./shots/v2.png
      beforeLabel: Before
      afterLabel: After

  - composition: showcase
    ratio: 16:10
    backdrop: dark
    props:
      slides:
        - { image: ./shots/home.png, focus: [0.05, 0.08, 0.55, 0.55] }
        - { image: ./shots/editor.png, focus: [0.35, 0.15, 0.58, 0.58] }
        - { image: ./shots/diff.png, focus: [0.12, 0.30, 0.62, 0.58] }

  - composition: devices
    ratio: 16:10
    props:
      desktop: ./shots/desktop.png
      mobile: ./shots/mobile.png

  - composition: ./video/my-demo    # project-local composition (created with `pshot video init`)
    ratio: 16:10
```

## Built-in templates

You don't have to write React to render a beat-synced video from existing captures:

- **`before-after`** (8s loop): spring-driven cursor grabs and drags a Before/After divider across two images (`before`, `after`, `beforeLabel`, `afterLabel`, `theme`).
- **`showcase`** (12s loop): multi-screen camera tour that pushes into normalized `focus: [x, y, w, h]` regions across 2–3 slides (`slides`, `theme`, `cursor`).
- **`devices`** (8s loop): desktop + mobile paired hero with spring camera push into desktop, glide across to mobile, and return (`desktop`, `mobile`, `theme`).

Any local image path inside `props` or `--prop key=value` is staged automatically into Remotion's public directory.

## Workflow

1. **Gather inputs.** Real UI references: the app itself, captures (`output/<project>-raw/`), the product's
   own design tokens and component CSS. Rebuild the UI in React from those tokens rather than animating
   screenshots, so text stays sharp at any camera zoom. Pick the backdrop (a public-domain painting, or a canvas).
2. **Write the beat grid first**, in `remotion/compositions/<id>/beats.ts`: one line per beat saying what
   the viewer sees by the end of it. Give each state about a second: 60 BPM (half-time of 120, so it still
   lands on a 120 BPM track) at 60fps = 60 frames a state; 20 states is 20s. Half a second per state (one
   state per 120 BPM beat) is too fast to follow. Print it with `pshot video <id> --grid` and get the story
   right before animating anything.
3. **Choreograph in beats** (`timeline.ts`): every cue is `b(n)` (`b(6.5)` is the "and" of beat 6).
   Actions trigger on the beat and land within it.
4. **Render the beat sheet** (`--beats`): one crisp still per beat (motion blur off), sampled 75% through
   each beat (`--beat-offset` to change), labelled with beat, time, frame and state. Inspect every tile, then
   open the full-res stills in `.cache/beats/<id>/<ratio>/` for detail. Fix anything cramped, clipped,
   off-grid, unreadable or overlapping, and re-render until every beat is clean.
5. **Render the final** at 60fps and watch it through the loop point at least twice.

## Primitives (`remotion/lib/`)

| Module | What it gives you |
| --- | --- |
| `spring.ts` | Closed-form springs (`duration` in frames + `bounce`, clamped to 0.25), `track()` multi-target spring sums that keep velocity across retargets, `presence()` enter/exit tracks, and `loop` for exact seamless loops. |
| `stretch.ts` | Dual-spring edges: the leading edge snaps, the trailing edge follows (`stretch`, `stretchRect`) for tab indicators, toggle knobs, selection outlines. |
| `cursor.tsx` | `cursorAt()` springs between targets on a slight arc, presses/releases on clicks, holds through drags; `dragValue()` drives a value from the pointer while held and springs on release; `<Cursor>` draws the macOS arrow. |
| `camera.tsx` | `cameraAt()` springs between framings (rects in scene px, zoom in log space), resolved against the real viewport so one script works at every ratio; `project()` maps scene points to screen for overlays. |
| `text.tsx` | `<SwapText>` (exit fully, then enter: never overlapping), `typed()` deterministic human typing. |
| `stage.tsx` | Backdrop (canvas or painting with gentle parallax), camera motion blur (`<CameraMotionBlur>`, or a loop-aware equivalent when `loop` is set), optional `<Audio>`. |
| `beats.ts` | Beat-grid types and math, shared with the CLI. |
| `sfx.tsx` | `<Sfx>`, `clickCues()`, `keyCues()`: sound effects on the motion's exact frames. |
| `fonts.ts` | Geist + Geist Mono, bundled. |

## Rules

- **Pure frame-driven motion.** Everything is a function of `useCurrentFrame()`: no CSS transitions or
  animations, no timers, no state carried between frames. Motion blur renders fractional sub-frames, so
  every function must accept non-integer frames.
- **Springs, not easing curves.** Tiny overshoot at most (`bounce` ≤ 0.15 for UI). No bouncy easing,
  particle bursts, glows, UI-chrome gradients or template looks.
- **Seamless loops.** Pass `loop: L` to every track (and the cursor and camera scripts) and end each where
  it started. The math wraps unsettled springs into the next pass, so frame `L` equals frame 0 in value
  and velocity. `remotion/lib/spring.test.ts` checks this; add your composition to it.
  Pass `loop` to `<Stage>` too: Remotion's `<CameraMotionBlur>` takes fewer samples near frame 0, which
  pops at the seam; the loop-aware blur wraps sub-frames around the end instead. Verify the seam on the
  final file: the frame-0 vs last-frame difference should be no bigger than a normal frame step.
- **Never put `will-change` on a camera-scaled container.** Chrome would scale a cached bitmap and soften
  every glyph. Without it each frame re-rasterizes text at the final scale.
- **Text inside morphing containers** gets separate timing: the container moves first, then its content
  enters; on the way out, content exits before the container collapses. `<SwapText>` never overlaps strings.
- **One idea per state, about a second each; hold what needs reading.** Motion takes ~0.6–0.9s and the
  rest of the state is hold. Type at ~18 characters a second, then hold a beat after the last key; give a
  Before/After card two.
- **Frame for legibility.** UI text should read at phone size: push the camera so body text is ~24px+ on
  screen. Wide shots establish; framings show. Keep a framing on screen for at least one beat.
- **Silent by default** (X autoplays muted); render a `--sfx` version alongside for places with sound.
  SFX are synthesized by `scripts/make-sfx.ts` and cued from the same data as the motion (`lib/sfx.tsx`:
  `clickCues` from the cursor's clicks, `keyCues` from the typing), so they can't drift. Music via `--audio`
  stays on the beat grid.
- **Geist** for UI type unless the product's own font is the point.

## Project-local compositions (recommended)

Keep your project's custom videos in **your own repo** so `~/Projects/pshot` stays clean and updatable:

```sh
cd your-project
pshot video init my-demo         # writes ./video/my-demo/{beats.ts,index.tsx,tsconfig.json}
pshot video my-demo --grid       # print the beat grid
pshot video my-demo --beats      # 1-frame-per-beat QA contact sheet
pshot studio my-demo             # scrub live in Remotion Studio
pshot video my-demo --web        # 60fps master + 1600px web MP4 + WebP poster
```

Local compositions import all primitives (`Stage`, `Camera`, `Cursor`, `track`, `value`, `Sfx`, `useCurrentFrame`, …) directly from `"pshot/video"`, with zero dependencies to install in your project.

## Adding a built-in composition to pshot itself

1. `remotion/compositions/<id>/beats.ts` (the grid), `layout.ts` (geometry), `timeline.ts` (cues, pure),
   `ui.tsx` (components), `index.tsx` (the composition).
2. Register it in `remotion/registry.ts` (data) and `remotion/Root.tsx` (component).
3. `pshot video <id> --grid`, then `--beats`, then the final.

`remotion/compositions/gui-design-mode/` is the reference: Gui's Design mode pick → inline note → Enter →
live edit → Before/After → Undo, 20 one-second states, seamless.
