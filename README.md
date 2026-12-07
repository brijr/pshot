# pshot

Product shots of your work, made by your AI agent. [pshot.dev](https://pshot.dev)

[![A pshot contact sheet: a close-up on a painting backdrop, a MacBook and iPhone, an iPhone on a painting, Bodo cards, Shape brand sheets, and frames from a product video and an animated logo.](site/assets/contact-sheet.webp)](site/assets/contact-sheet.png)

pshot captures websites, local dev servers, Figma frames, and Mac/iOS apps, then composes them into
high-resolution product shots, short scroll videos, recorded web animations, and choreographed product videos. It's opinionated on purpose: near-black and
off-white canvases (or a painting behind the work), 4:3 at 3200×2400, every shot in both dark and light, minimal framing or real Apple
device frames, and never an upscaled pixel. It's built to be driven by an AI agent (it ships a Claude Code
skill), and works just as well by hand.

## Install

```sh
curl -fsSL https://pshot.dev/install | bash
```

It asks what you want: **photos** (product shots), **video** (product videos), or both. To choose up
front, for an agent or a script:

```sh
curl -fsSL https://pshot.dev/install | bash -s -- --photos   # product shots only
curl -fsSL https://pshot.dev/install | bash -s -- --video    # product videos only
curl -fsSL https://pshot.dev/install | bash -s -- --all      # both (the default)
```

This installs Bun and ffmpeg if needed, clones pshot to `~/Projects/pshot` (set `PSHOT_DIR` to change
that), links the global `pshot` command, and installs the Claude Code skill. Photos adds Chromium and
Apple's product bezels from Apple's Design Resources; downloading the bezels accepts Apple's bezel license
(set `PSHOT_SKIP_BEZELS=1` to skip it and use CSS frames instead). Video adds Remotion and its headless
Chrome. Add the other half any time with `pshot setup photos` or `pshot setup video`. `pshot doctor`
shows what's installed and how to fix anything missing. Re-run the install command to update.

**Requirements.** macOS. Websites and Figma work out of the box. Mac app capture needs Screen Recording
permission for your terminal and the Xcode Command Line Tools (`xcode-select --install`). iOS capture needs
Xcode with a Simulator. Figma exports need a `FIGMA_TOKEN` in `~/Projects/pshot/.env`.

## Use it with your agent

With the skill installed, ask Claude Code from any project:

> take product shots of https://your-site.com

The agent scouts the site, writes a recipe, renders every shot in dark and light, reviews the results, and
shows you a contact sheet before delivering anything.

## Use it by hand

```sh
cd your-project
pshot init https://your-site.com   # writes ./shots.yaml
pshot check                        # validates it (typos get a "did you mean")
pshot                              # renders every shot, dark + light
pshot --shot home --reuse          # iterate on one shot without recapturing
pshot --out public/work            # also copy the finals into this project
```

Finals and a contact sheet are written to pshot's own folder, `~/Projects/pshot/output/<project>/`.
`--out` copies them into your project as well.

A recipe is a list of shots. Each one has a source and a layout:

```yaml
project: my-site
defaults:
  web: { url: https://my-site.com, viewport: 1280x800 }

shots:
  # The page, unframed.
  - id: home
    source: { type: web }
    layout: single

  # Big UI running off the right and bottom edges.
  - id: close-up
    source: { type: web }
    layout: bleed
    options: { edge: corner, zoom: 1.4 }

  # MacBook + iPhone, a different page on each.
  - id: devices
    sources:
      - { type: web, frame: macbook }
      - { type: web, url: https://my-site.com/work, frame: iphone }
    layout: duo

  # One component alone: real corners, crisp at any size.
  - id: card
    source: { type: web, component: ".pricing-card" }

  # A Figma frame, exported at 4×.
  - id: figma
    source: { type: figma, url: "https://figma.com/design/FILE/NAME?node-id=1-2" }
    layout: single

  # The booted iOS Simulator, with a clean 9:41 status bar.
  - id: ios
    source: { type: ios, url: https://my-site.com, frame: iphone }
    layout: single

  # A smooth 60fps scroll video.
  - id: scroll
    source: { type: web, frame: iphone }
    layout: single
    motion: { kind: scroll, duration: 5, to: "#work" }

  # A CSS or SVG animation (here, a logo reveal), recorded frame by frame.
  - id: logo
    source: { type: file, path: ./logo.svg }
    layout: single
    motion: { kind: record, hold: 0.35, holdEnd: 1.4 }

  # Any shot can sit on a painting or photo instead of the plain canvas.
  - id: hero
    source: { type: web, frame: macbook }
    layout: single
    options: { backdrop: ./painting.jpg }
```

**Layouts:** `single`, `detail`, `bleed`, `duo`, `row`, `grid`, `stagger`.
**Frames:** `iphone`, `ipad`, `macbook`, `display`.
**Motion:** `scroll` for a page, `record` for CSS, SVG, and Web Animations on a `web`, `html`, or `.svg`
source (add `realtime: true` for JS or canvas motion).

Device screens are always filled exactly, and nothing is ever upscaled: web captures re-render at the
density each layout needs, and QA flags anything that would be soft or cropped.

Every option is in [docs/recipes.md](docs/recipes.md).

## Product videos

For motion beyond a scroll (a cursor that clicks and drags, typing, a camera that frames each state,
seamless loops on a beat grid), pshot renders [Remotion](https://www.remotion.dev) compositions:

[![A pshot product video: Gui's Design mode. The cursor picks a button, types a note, and the agent edits the code live, then shows Before and After.](site/assets/gui-design-mode.webp)](https://pshot.dev/gui-design-mode.mp4)

```sh
pshot video --list                     # compositions
pshot video <id> --grid                # the beat-grid state list
pshot video <id> --beats               # one still per beat, to check every state first
pshot video <id> --ratio 16:10,1:1     # 60fps H.264 for X and Dribbble
pshot video <id> --sfx                 # with UI sound effects (silent by default)
pshot studio <id>                      # scrub it live in Remotion Studio
```

Backdrops are a painting (`--backdrop path/to/image.jpg`) or a studio canvas (`warm-gray`, `dark`,
`light`). Compositions are React, built from reusable motion primitives (springs, cursor, camera, loops).
How to write one is in [docs/video.md](docs/video.md).

## Contributing

Issues and pull requests are welcome. pshot is Bun + TypeScript; `CLAUDE.md` is the guide for agents and
people alike (how pshot is laid out and how it's meant to be used).

```sh
git clone https://github.com/brijr/pshot && cd pshot
bun install && (cd remotion && bun install)   # the video half is its own package
bun run typecheck && bun run test
```

## License

MIT. Apple's product bezels are not included in this repository. They are downloaded from Apple and are
subject to Apple's terms.

Product videos use [Remotion](https://www.remotion.dev), which has its own license: free for individuals,
small companies, and non-profits; larger companies need a [Remotion company license](https://www.remotion.dev/license).
Photos don't use Remotion.

The example video's backdrop is a painting from the [National Gallery of Art on Unsplash](https://unsplash.com/photos/8t9BPs8082I).
The bundled example backdrop, *Lake George*, is from The Met's Open Access collection (public domain).
Geist and Geist Mono are bundled under the SIL Open Font License.
