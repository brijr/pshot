#!/usr/bin/env bun
/**
 * Builds pshot.dev: the README rendered as a single monospace page, with an example contact sheet.
 *
 *   bun site/build.ts        → site/dist/
 *   bunx wrangler deploy     (from site/) to publish
 */
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const SITE = import.meta.dir;
const ROOT = join(SITE, "..");
const DIST = join(SITE, "dist");

const copyBtn = `<button class="copy" type="button" aria-label="Copy code" title="Copy"><svg class="icon-copy" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M3.5 10.5H3a1.5 1.5 0 0 1-1.5-1.5V3A1.5 1.5 0 0 1 3 1.5h6A1.5 1.5 0 0 1 10.5 3v.5"/></svg><svg class="icon-check" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5 6.2 11.7 13 4.8"/></svg></button>`;

const readme = await Bun.file(join(ROOT, "README.md")).text();
// The README's own image paths point into site/assets; on the site they're served from the root.
const body = Bun.markdown.html(
  readme
    .replace(" [pshot.dev](https://pshot.dev)", "")
    .replaceAll("site/assets/", "/")
    // Repo-relative doc links go to GitHub.
    .replaceAll("](docs/", "](https://github.com/brijr/pshot/blob/main/docs/"),
)
  // On GitHub a video is a poster image linking to the mp4; here it plays inline, muted and looping.
  .replace(
    /<a href="https:\/\/pshot\.dev(\/[\w-]+\.mp4)"><img src="([^"]+)" alt="([^"]*)" \/><\/a>/g,
    '<video src="$1" poster="$2" aria-label="$3" autoplay muted loop playsinline preload="auto"></video>',
  )
  // Wrap code blocks with a copy button: inline on single-line commands, subtle header on multi-line blocks.
  .replace(
    /<pre><code(?: class="language-([^"]+)")?>([\s\S]*?)<\/code><\/pre>/g,
    (_, lang: string | undefined, inner: string) => {
      const multiline = inner.trimEnd().includes("\n");
      const cls = lang ? ` class="language-${lang}"` : "";
      if (!multiline) {
        return `<div class="code-block single"><pre><code${cls}>${inner}</code></pre>${copyBtn}</div>`;
      }
      const label = lang ? `<span class="code-lang">${lang}</span>` : "<span></span>";
      return `<div class="code-block"><div class="code-head">${label}${copyBtn}</div><pre><code${cls}>${inner}</code></pre></div>`;
    },
  );

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>pshot · product shots of your work</title>
<meta name="description" content="Product shots of your work, made by your AI agent.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://pshot.dev">
<meta property="og:title" content="pshot">
<meta property="og:description" content="Product shots of your work, made by your AI agent.">
<meta property="og:image" content="https://pshot.dev/og.png">
<meta property="og:image:width" content="2400">
<meta property="og:image:height" content="1260">
<meta property="og:image:alt" content="A pshot contact sheet: a close-up on a painting backdrop, a MacBook and iPhone, a brand color field, and frames from two product videos and an animated logo.">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="pshot">
<meta name="twitter:description" content="Product shots of your work, made by your AI agent.">
<meta name="twitter:image" content="https://pshot.dev/og.png">
<meta name="twitter:image:alt" content="A pshot contact sheet: a close-up on a painting backdrop, a MacBook and iPhone, a brand color field, and frames from two product videos and an animated logo.">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' fill='%230A0A0A'/><text x='16' y='22' font-family='monospace' font-size='18' fill='%23FAFAFA' text-anchor='middle'>p</text></svg>">
<style>
  :root { --bg: #FAFAFA; --fg: #0A0A0A; --dim: #6b6b6b; --line: rgba(0,0,0,.1); --code: rgba(0,0,0,.045); color-scheme: light dark; }
  @media (prefers-color-scheme: dark) {
    :root { --bg: #0A0A0A; --fg: #FAFAFA; --dim: #8a8a8a; --line: rgba(255,255,255,.12); --code: rgba(255,255,255,.06); }
  }
  * { box-sizing: border-box; }
  html { background: var(--bg); color: var(--fg); }
  body {
    margin: 0 auto; max-width: 86ch; padding: 9vh 24px 12vh;
    font: 14px/1.7 ui-monospace, "SF Mono", SFMono-Regular, Menlo, Consolas, monospace;
    -webkit-font-smoothing: antialiased;
  }
  h1 { font-size: 14px; font-weight: 700; margin: 0 0 1.4em; }
  h1::before { content: "$ "; color: var(--dim); }
  h2 { font-size: 14px; font-weight: 700; margin: 3em 0 .8em; }
  h2::before { content: "## "; color: var(--dim); }
  p, ul { margin: 0 0 1.2em; }
  ul { padding-left: 2ch; }
  a { color: inherit; text-underline-offset: 3px; text-decoration-color: var(--line); }
  a:hover { text-decoration-color: currentColor; }
  code { font: inherit; background: var(--code); padding: .1em .35em; border-radius: 3px; }
  pre { background: var(--code); padding: 14px 16px; border-radius: 4px; overflow-x: auto; margin: 0 0 1.4em; line-height: 1.6; }
  pre code { background: none; padding: 0; }
  .code-block { background: var(--code); border-radius: 4px; margin: 0 0 1.4em; overflow: hidden; }
  .code-block pre { background: none; margin: 0; border-radius: 0; }
  .code-block.single { display: flex; align-items: center; gap: 12px; padding-right: 11px; }
  .code-block.single pre { flex: 1; min-width: 0; padding: 14px 4px 14px 16px; }
  .code-head {
    display: flex; align-items: center; justify-content: space-between;
    padding: 6px 11px 6px 16px; border-bottom: 1px solid var(--line);
  }
  .code-lang { font-size: 12px; color: var(--dim); user-select: none; }
  .copy {
    flex-shrink: 0;
    display: inline-flex; align-items: center; justify-content: center;
    width: 28px; height: 28px; padding: 0;
    color: var(--dim); background: var(--bg);
    border: 1px solid var(--line); border-radius: 4px;
    cursor: pointer; user-select: none;
    transition: color .12s ease, border-color .12s ease;
  }
  .copy svg { display: block; }
  .copy .icon-check { display: none; }
  .copy[data-copied] .icon-copy { display: none; }
  .copy[data-copied] .icon-check { display: block; }
  .copy:hover, .copy:focus-visible { color: var(--fg); border-color: color-mix(in srgb, var(--fg) 30%, transparent); outline: none; }
  .copy[data-copied] { color: var(--fg); border-color: color-mix(in srgb, var(--fg) 30%, transparent); }
  p:has(> a > img), p:has(> video) { margin: 2.6em -12ch 3em; }
  p img, p video { display: block; width: 100%; height: auto; border-radius: 4px; outline: 1px solid var(--line); }
  blockquote { margin: 0 0 1.2em; padding-left: 2ch; border-left: 1px solid var(--line); color: var(--dim); }
  blockquote p { margin: 0; }
  table { border-collapse: collapse; margin: 0 0 1.4em; }
  footer { margin-top: 5em; color: var(--dim); }
  @media (max-width: 1100px) { p:has(> a > img), p:has(> video) { margin-left: 0; margin-right: 0; } }
</style>
</head>
<body>
<main>
${body}
</main>
<footer><a href="https://github.com/brijr/pshot">github.com/brijr/pshot</a> · MIT</footer>
<script>
document.addEventListener("click", async (e) => {
  const btn = e.target.closest(".copy");
  if (!btn) return;
  const code = btn.closest(".code-block")?.querySelector("pre code");
  if (!code) return;
  const text = code.textContent.replace(/\\n$/, "");
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = Object.assign(document.createElement("textarea"), { value: text, style: "position:fixed;opacity:0" });
    document.body.append(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
  clearTimeout(btn._t);
  btn.dataset.copied = "";
  btn.setAttribute("aria-label", "Copied");
  btn._t = setTimeout(() => {
    delete btn.dataset.copied;
    btn.setAttribute("aria-label", "Copy code");
  }, 1400);
});
</script>
</body>
</html>
`;

rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });
await Bun.write(join(DIST, "index.html"), html);
cpSync(join(SITE, "assets"), DIST, { recursive: true });
// `curl -fsSL https://pshot.dev/install | bash`: the installer, copied from the repo on every build.
const installer = await Bun.file(join(ROOT, "install.sh")).text();
await Bun.write(join(DIST, "install"), installer);
await Bun.write(join(DIST, "install.sh"), installer);
await Bun.write(join(DIST, "_headers"), "/install\n  Content-Type: text/plain; charset=utf-8\n  Cache-Control: no-cache\n/install.sh\n  Content-Type: text/plain; charset=utf-8\n  Cache-Control: no-cache\n");
console.log(`✓ built ${DIST}`);
