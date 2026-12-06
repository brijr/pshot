---
name: pshot
description: Make high-end product shots and product videos of websites, local dev servers, Figma frames, and Mac/iOS apps with the `pshot` CLI. Use whenever the user asks for product shots, portfolio images, case-study visuals, mockups, device shots, screenshots "for the portfolio", to "shoot" a page, or for a product/UI motion video, demo loop, or Dribbble/X video, from any project.
---

# pshot: product shots

`pshot` is a global CLI (installed in `~/Projects/pshot` by default; pshot.dev). If it lives elsewhere,
`pshot doctor` prints the location; read the files below from there. Before the first shot in a
session, read `~/Projects/pshot/CLAUDE.md` (how to work) and `~/Projects/pshot/docs/recipes.md` (every option).
The user's own preferences, from memory or instructions, override pshot's defaults.

## Defaults

- Near-black `#0A0A0A` / off-white `#FAFAFA` canvases. No captions, logos, or watermarks.
- 4:3 at 3200×2400. Every shot in dark and light.
- Minimal framing by default; device frames (`iphone`, `ipad`, `macbook`, `display`) when they help.
  Close-ups: `layout: bleed` with `edge: corner, zoom: 1.3–1.5`.
- Single components (a card, button, menu, form): `source: { type: web, component: "<selector>" }`. A list
  shows a trigger with its popover; `layout: row` shows a set at one scale; `actions` set hover/open/focus.
- Never upscale. Real, fully loaded content. Every shot in a set shows different content.

## Workflow

1. **Scout** the site or app (live URL, or the project's dev server; start it if needed). Pick 4–8 views.
2. **Recipe**: `pshot init <url>` writes `./shots.yaml`. Edit it, then `pshot check` (validates in a second,
   with "did you mean" hints). Sites with their own theme toggle need `storage: { theme: "{theme}" }`.
   Logged-in apps can use `pshot login <url>` (`auth: ~/.pshot/auth/<host>.json`), `headers` (with `${ENV_VAR}`),
   or `cookies`. Inner scroll containers use `motion: { kind: scroll, container: "<selector>" }`.
3. **Render**: `pshot`. Iterate with `pshot --shot <id> --reuse`. Add `--web` for 1600px WebP / web MP4 + poster
   exports alongside the masters, or `--format webp|jpg`. It prints the finals folder and contact
   sheet as absolute paths; `_report.json` there lists outputs, QA notes and failures. If something
   environmental fails (Chromium, Screen Recording, Simulator, Figma token), run `pshot doctor`.
4. **Review** `~/Projects/pshot/output/<project>/_contact.png` and full-resolution crops. Fix anything off and
   resolve every QA warning.
5. **Show** the contact sheet and wait for feedback.
6. **Deliver** only what's approved, where the user wants it. Use `--out <dir>` only when asked.

```
pshot [recipe] [--shot a,b] [--theme dark] [--format png|webp|jpg] [--web] [--poster] [--out dir] [--xl] [--reuse]
pshot init [url]   pshot check [recipe]   pshot login <url>   pshot doctor   pshot windows   pshot sims   pshot contact
```

Don't commit `shots.yaml`, auth files, or rendered images into a project unless the user asks.

## Product videos (Remotion)

For UI motion (a cursor that clicks and drags, typing, camera moves, beat-synced seamless loops), read
`~/Projects/pshot/docs/video.md` first. If `pshot video` says video isn't installed, run `pshot setup video`.
Use built-in YAML templates (`before-after`, `showcase`, `devices`) for fast capture-driven videos, or run
`pshot video init <name>` in the user's project to create a custom project-local composition in `./video/<name>/`
(importing from `"pshot/video"`, without touching `~/Projects/pshot/remotion/`). `gui-design-mode` is the bespoke reference.

1. **Gather inputs**: the real app or captures, its design tokens and component CSS, and visual refs.
   Rebuild the UI in React from the tokens (sharp at any zoom); don't animate screenshots.
2. **Present the beat-grid state list** (`beats.ts`, one line per state, about 1s each: 60 BPM, half-time of
   120) and get the story right first: `pshot video <id> --grid`. Half a second per state is too fast.
3. **Render the 1-frame-per-beat QA sheet**: `pshot video <id> --beats --backdrop <painting|warm-gray|dark>`.
   Inspect every beat (and the full-res stills in `.cache/beats/`); fix cramped, clipped, off-grid,
   overlapping or unreadable states; re-render until clean.
4. **Render the final**: `pshot video <id> --ratio 16:10` (X) or `1:1` (Dribbble), 60fps H.264, yuv420p, bt709,
   `+faststart`. Watch through the loop point.

Rules: motion is a pure function of the frame (no CSS transitions, timers or state); closed-form springs
with tiny overshoot at most; every track loops back to its start; no `will-change` on camera-scaled
containers; text in morphing containers exits before the container moves and enters after; Geist type;
silent by default with a `--sfx` version alongside; camera motion blur on the scene (pass `loop` to `<Stage>` for loops). Iterate live with `pshot studio <id>`.

```
pshot video --list   pshot video init [name]   pshot video <id|path> --grid   pshot video <id|path> --beats
pshot video <id|path|yaml> [--ratio 16:9,16:10,1:1] [--backdrop <path|warm-gray|dark|light>] [--prop k=v] [--sfx] [--web] [--poster]
pshot studio [id|path]   --audio <file>   --frames a-b   --no-blur
```
