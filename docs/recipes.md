# Recipes

A recipe (`shots.yaml`) describes a set of product shots. Each shot has one or more **sources** (what to
capture) and a **layout** (how to compose them). Every shot renders in dark and light at 4:3, 3200×2400.

```yaml
project: my-site            # names the output folder: ~/Projects/pshot/output/my-site/
defaults:
  themes: [dark, light]     # the default; set one theme to render only that
  web:                      # merged into every web source
    url: https://my-site.com
    viewport: 1280x800
shots:
  - id: home
    source: { type: web }
    layout: single
```

## CLI

```
pshot [recipe] [options]       Render a recipe. Defaults to ./shots.yaml.
pshot init [url]               Write a starter ./shots.yaml
pshot check [recipe]           Validate a recipe without capturing (typos get a "did you mean")
pshot login <url> [--out file] Sign in in Chromium and save Playwright auth state
pshot contact [project]        Rebuild a contact sheet, in recipe order
pshot windows                  List on-screen macOS windows (for mac sources)
pshot sims                     List iOS simulators
pshot doctor                   What's installed, what isn't, and the fix for each

--shot a,b           Only these shot ids          --reuse        Reuse raw captures (fast layout iteration)
--theme dark         Only one theme               --no-motion    Skip videos
--format png|webp|jpg Still output format         --motion-only  Only videos
--web                Also write 1600px web exports --no-contact  Skip the contact sheet
--poster             Write 1600px .webp video poster
--backdrop <path>    Canvas backdrop image
--out <dir>          Also copy finals into <dir>
--xl                 4800×3600
```

Outputs: `~/Projects/pshot/output/<project>/<shot>-<theme>.png|.mp4`, plus `_contact.png` and
`_report.json` (outputs, QA notes and failures per shot, for scripts and agents). Finals for shots you
remove from a recipe are deleted on the next run.

Every run validates the recipe first: unknown layouts, frames, source types, edges and themes stop the run
with a suggestion before anything is captured; unknown keys (which would be ignored) print a warning.
Keys starting with `_` are left alone, so they can hold YAML anchors.

## Sources

### `web`

| option | |
|---|---|
| `url` | Page to capture. Local dev servers (`http://localhost:3000`) work too. |
| `viewport` | CSS size, e.g. `1280x800`. Smaller viewports make UI read bigger. With a `frame`, it's computed from the device screen. |
| `scheme` | `match` (default: dark UI for dark shots, if the site supports it), `dark`, `light`, or `cross` (light UI on the dark canvas and vice versa). |
| `storage` | localStorage set before the page loads, e.g. `{ theme: "{theme}" }` for sites with their own theme toggle. |
| `auth` | Path to a Playwright `storageState` JSON file (create one with `pshot login <url>`). Supports `~/`. |
| `headers` | Extra HTTP headers (e.g. `Authorization`, `x-vercel-protection-bypass`). Supports `${ENV_VAR}`. |
| `cookies` | List of `{ name, value, url?, domain?, path? }` cookies injected before navigation. Supports `${ENV_VAR}` in `value`. |
| `fullPage` | Capture the whole page (pairs with the `bleed` layout). |
| `component` | Shoot a component on its own (see [Components](#components)). A selector, or a list (a trigger and its popover). |
| `selector` | Capture one element's box, page background included. For a clean component shot use `component`. |
| `scrollTo` | Scroll to a y position or selector first. |
| `hide` | Extra selectors to hide (cookie banners and common chat widgets are hidden already). |
| `hideFixed` | Hide fixed-position elements. On by default for `fullPage`. |
| `actions` | Steps before capture: `{ click: sel }`, `{ hover: sel }`, `{ type: [sel, text] }`, `{ press: key }`, `{ wait: ms }`, `{ scroll: y }`, `{ eval: js }`. |
| `css`, `waitFor`, `delay` | Inject CSS, wait for a selector, extra settle time (ms). |
| `dpr` | Force a capture density. Normally automatic. |

### `figma`

`url` with a `?node-id=` (or `node: "104:52"` to pick a different node in the same file). Exported at
`scale` (default and maximum 4) through Figma's API using `FIGMA_TOKEN` from `~/Projects/pshot/.env`.
Frames with no fill need `background` (and usually `pad`).

`format: svg` exports vectors instead and rasterizes them at `rasterWidth` (default 5000px), so logos and
icons stay perfectly sharp at any size. Exports are cached for an hour (always, with `--reuse`), and pshot
backs off when Figma rate-limits.

### `mac`

`app` (and optionally `title`) captures that app's window at Retina, keeping its native corners. `size`
resizes the window first (needs Accessibility permission). Needs Screen Recording permission. Mac apps
follow the system appearance, so they don't switch per theme.

### `ios`

`device` (a Simulator name or UDID; defaults to the booted one), `url` or `app` (bundle id), `delay`.
pshot sets the Simulator's appearance per theme and overrides the status bar (9:41, full signal and battery).

### `html`

Renders an HTML template to an image. Use it for brand material: a palette, a type specimen, an app icon on
a home screen, a favicon in a browser tab.

| option | |
|---|---|
| `template` | A template next to the recipe, or a built-in: `palette`, `type-specimen`, `size-ladder`, `browser-tab`, `home-screen`. |
| `params` | Values for the template's `{{key}}` placeholders (also available to its scripts as `{{json}}`). |
| `assets` | Images the template needs, as sources (e.g. a Figma icon); they're captured first and passed in as file URLs. |
| `viewport` | Template size. With a `frame`, it's computed from the device screen. |
| `transparent` | Keep the template's transparent background (pair with `bare: true`). |

```yaml
source:
  type: html
  template: home-screen
  frame: iphone
  params: { label: Shape }
  assets:
    icon: { type: figma, url: "https://figma.com/design/FILE/Brand?node-id=1-2", format: svg }
```

### `file`

`path` to an image (or an SVG, rasterized at `rasterWidth`), relative to the recipe. `{theme}` in the path
picks a per-theme file. `window: true`
treats it as a native window capture (alpha corners, drop shadow). `density` (default 2) says what pixel
density it was captured at.

### Components

`component: <selector>` shoots one piece of UI instead of the page: a card, a button, an input, a menu.

```yaml
- id: card
  source: { type: web, url: http://localhost:6006/iframe.html?id=card--default, component: ".card" }

- id: menu-open
  source:
    type: web
    actions: [{ click: 'button:has-text("Columns")' }]
    component: ['button:has-text("Columns")', '[role="menu"]']   # the trigger and its portal

- id: set                         # several at one shared scale
  sources:
    - { type: web, component: ".card" }
    - { type: web, component: "button.primary" }
  layout: row
```

What it does differently from `selector`:

- **Alone, on transparent.** Everything else on the page is hidden (layout untouched), so the component's
  real rounded corners and its own shadow come through, with no square of page background behind them.
- **Sharp at any size.** Only the component's box is rendered, at whatever density the shot needs (up to
  16×), so a 100px button is as crisp as a full page. Page captures stop at 5×.
- **No double frame.** It's drawn straight on the canvas with a soft shadow that follows its shape, not
  inside pshot's card. A component with no surface of its own (a bare table, a text link) gets no shadow.
- **Real scale.** It's drawn at `zoom` × its CSS size (default 2.5 on the 1600-wide grid), so a button stays
  button-sized and a set keeps its proportions in a `row`. Big components shrink to fit (`maxFill`, default
  0.76). `fill` sizes it like any other screen instead.

States: `actions` run first, so `{ hover: sel }`, `{ click: sel }`, `{ press: Tab }` (focus ring), or
`{ type: [sel, text] }` capture hover, open, focus and filled states. The cleanest source is the component
on its own: a Storybook story's `iframe.html?id=…` URL, or a page in the project's dev server. Use
`scheme: cross` for a light component on the dark canvas.

### Options for every source

`frame` (`iphone`, `ipad`, `macbook`, `display`), `crop: [x, y, w, h]` (pixels or 0–1 fractions),
`aspect: "16:10"` (crops from the top), `radius`, `background`, `pad` (fraction of width).

`bare: true` draws the artwork straight on the canvas, with no card, radius, or shadow, and trims its
transparent margins so the visible artwork is what gets centered. Use it for logos.

`outline: 0.2` overrides the hairline's opacity, e.g. to separate dark tiles on the dark canvas.

`dark: { … }` and `light: { … }` override any option for that theme only, e.g. a light logo on the dark
canvas and a dark one on the light canvas:

```yaml
source:
  type: figma
  url: "https://figma.com/design/FILE/Brand?node-id=1-2"
  format: svg
  bare: true
  dark: { node: "104:52" }    # light-on-dark logo
  light: { node: "104:51" }   # dark-on-light logo
```

## Layouts

| layout | | options |
|---|---|---|
| `single` | One screen, centered. `height` sizes by canvas height (a consistent scale across a set); `optical` centers the artwork's visual mass instead of its box. Components are drawn at real scale (`zoom`). | `fill`, `height`, `optical`, `offsetX`, `offsetY`, `zoom`, `maxFill` |
| `detail` | Like single, tighter. Pair with `crop` or `selector`. | `fill` |
| `bleed` | The screen runs off the canvas. `edge` names the sides it runs off: an edge, a corner, or `all`. A corner with `zoom` makes close-ups where the UI reads big; pick the corner that keeps the part you want in view (`bottom-left` shows a right-hand panel). `all` fills the canvas with no window edge in view, centered on `focus` (`[x, y]`, 0–1 of the UI). With `size` and `bare` it makes a giant mark running off the corner. | `edge` (`bottom`, `top`, `left`, `right`, `corner` = `bottom-right`, `bottom-left`, `top-right`, `top-left`, `all`), `focus`, `size`, `zoom`, `inset`, `insetX`, `insetY` |
| `duo` | Two screens. Unframed: an equal-height row. With frames: the second device sits in front of the first. | `scale`, `overlap`, `dropB` |
| `row` | Equal-height row. Components keep one shared scale instead, centered on a line. | `gap`, `fill`, `zoom` |
| `grid` | Uniform grid. `equalHeight` gives every item the same height (a logo family at one type size). | `cols`, `gap`, `equalHeight`, `align: left` |
| `stagger` | Cascade with alternating offsets. | `size`, `offset`, `gap`, `rotate` |

Any shot can override its canvas color with `options: { canvas: "#FACC15" }` (or `{ dark: …, light: … }`),
e.g. one brand-color field in an otherwise black-and-white set.

Any shot (or `defaults.backdrop` for the whole recipe, or `--backdrop <path>` on the CLI) can place a
background image behind the layout:

```yaml
defaults:
  backdrop: ./bg-{theme}.png          # or a single path, or { dark: …, light: … }

shots:
  - id: hero
    source: { type: file, path: "./app-{theme}.png", window: true }
    layout: single
    options:
      backdrop:
        dark:  { image: "./bg-dark.png", blur: 6, dim: 0.15 }
        light: { image: "./bg-light.png", position: "50% 40%" }
  - id: plain
    source: { type: file, path: "./app-{theme}.png", window: true }
    layout: single
    options: { backdrop: false }      # opt out of defaults.backdrop
```

Backdrop options: `image` (supports `{theme}`), `fit` (`cover` | `contain`, default `cover`), `position`
(CSS `object-position`, default `center`), `opacity` (0–1), `blur` (CSS px on the 1600px grid), and `dim`
(0–1 black scrim, or any CSS color). Pass `--backdrop none` on the CLI to render without backdrops.

## Frames

`iphone` (iPhone 18 Pro), `ipad` (iPad Pro 13", portrait or landscape from the viewport), `macbook`
(MacBook Pro 14"), `display` (Studio Display). They use Apple's official product bezels, downloaded by the
installer; without them, CSS-drawn frames are used.

For web sources, the viewport is computed so the capture fills the device screen exactly: iPhone 402×812
(plus pshot's status bar), iPad 1032×1376 or 1376×1032, MacBook 1512×950 (content starts below the notch),
Studio Display 1600×900. Images from other sources that don't match the screen's shape get a QA warning.

Frame options (in the shot's `options`): `finish: black | silver` and `statusBar: false`.

## Motion

```yaml
motion: { kind: scroll, duration: 5, from: 0, to: "#work", hold: 1 }
# Or inside a custom scroll container (Lenis, app shell pane):
motion: { kind: scroll, container: "main", to: "end", duration: 4 }
```

On a web source, `scroll` records an eased scroll frame by frame, so there are no dropped frames, and
composites it into the layout as 2400×1800, 60fps H.264. `to` and `from` take pixels, a selector, or `end`.
Pass `container: <selector>` for sites or app shells that scroll inside an element instead of `window`.
For `ios` and `mac` sources, `record: <seconds>` makes a real-time recording. `path:` composites an existing
video. Keep scrolls short and slow: one section, four to six seconds. Add `--web` for a 1600px CRF 26
`-web.mp4` and `-poster.webp` alongside the master.

For choreographed product motion (cursor, clicks, typing, camera moves, beat-synced loops), use
`pshot video` and Remotion compositions instead: see [video.md](video.md).

## Quality checks

Every render reports problems in the terminal and in `_report.json`:

- **Upscaling.** Web sources automatically re-capture at the density the layout needs. Other sources
  get a warning; capture them larger.
- **Cropping.** Device screens must match exactly. Unframed screens warn on heavy crops.
- **Transparency.** Sources with transparent pixels (like Figma frames with no fill) get a note.
