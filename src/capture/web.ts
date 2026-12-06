import { chmodSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join, resolve } from "node:path";
import { chromium, type Page } from "playwright";
import { getBrowser } from "../browser";
import { parseSize, resolveScheme } from "../tokens";
import type { Action, Theme, WebSource } from "../types";
import { ensureParent, expandEnv, expandHome } from "../util";

/** Common cookie / consent / chat overlays. Recipes add their own via `hide`. */
const DEFAULT_HIDE = [
  "#onetrust-consent-sdk",
  "#CybotCookiebotDialog",
  ".cky-consent-container",
  "[class*='cookie-banner']",
  "[id*='cookie-banner']",
  "#intercom-container",
  ".intercom-lightweight-app",
  "#crisp-chatbox",
  "[data-nextjs-toast]",
  "nextjs-portal",
  "vercel-live-feedback",
];

const STILL_CSS = `
  *, *::before, *::after {
    animation-play-state: paused !important;
    animation-delay: -0.0001s !important;
    transition: none !important;
    caret-color: transparent !important;
  }
`;

const BASE_CSS = `
  html { scroll-behavior: auto !important; }
  ::-webkit-scrollbar { display: none !important; }
  html, body { scrollbar-width: none !important; }
`;

export interface OpenedPage {
  page: Page;
  close: () => Promise<void>;
}

function resolveAuthPath(auth: string, baseDir?: string): string {
  const expanded = expandHome(auth);
  if (isAbsolute(expanded)) return expanded;
  const local = baseDir ? resolve(baseDir, expanded) : undefined;
  return local && existsSync(local) ? local : resolve(expanded);
}

/** Open a headed browser so the user can sign in once, then save Playwright storageState JSON (0600). */
export async function loginWeb(url: string, outPath?: string): Promise<string> {
  let host = "session";
  try {
    host = new URL(url).hostname.replace(/[^a-z0-9.-]+/gi, "-");
  } catch {
    throw new Error(`Invalid URL: ${url}`);
  }
  const dest = resolve(expandHome(outPath ?? join(homedir(), ".pshot", "auth", `${host}.json`)));
  ensureParent(dest);
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({ viewport: { width: 1280, height: 840 } });
  const page = await context.newPage();
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60_000 });
    console.log(`\nOpened ${url} in Chromium.`);
    console.log("Sign in in the browser window, then press Enter here to save the session (Ctrl+C to cancel)...");
    await new Promise<void>((res) => {
      process.stdin.resume();
      process.stdin.once("data", () => {
        process.stdin.pause();
        res();
      });
    });
    await context.storageState({ path: dest });
    try {
      chmodSync(dest, 0o600);
    } catch {}
  } finally {
    await browser.close();
  }
  const displayPath = dest.startsWith(homedir()) ? `~${dest.slice(homedir().length)}` : dest;
  console.log(`\n✓ saved auth session → ${dest}`);
  console.log(`  Add to shots.yaml:\n    defaults:\n      web:\n        auth: ${displayPath}`);
  return dest;
}

/** Open a page fully prepared for capture (viewport, scheme, auth/headers/cookies, overlays hidden, fonts loaded). */
export async function openWebPage(
  src: WebSource,
  theme: Theme,
  dpr: number,
  opts: { still: boolean; baseDir?: string },
): Promise<OpenedPage> {
  const [width, height] = parseSize(src.viewport ?? "1440x900");
  const scheme = resolveScheme(src.scheme, theme);
  const browser = await getBrowser();

  let storageState: string | undefined;
  if (src.auth) {
    storageState = resolveAuthPath(src.auth, opts.baseDir);
    if (!existsSync(storageState)) {
      throw new Error(`Auth file not found: ${storageState}. Create it with \`pshot login ${src.url}\`.`);
    }
  }

  let extraHTTPHeaders: Record<string, string> | undefined;
  if (src.headers) {
    extraHTTPHeaders = {};
    for (const [k, v] of Object.entries(src.headers)) {
      extraHTTPHeaders[k] = expandEnv(String(v), `headers.${k}`);
    }
  }

  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: src.dpr ?? dpr,
    colorScheme: scheme,
    reducedMotion: opts.still && !src.animations ? "reduce" : "no-preference",
    isMobile: width < 600,
    hasTouch: width < 600,
    ...(storageState ? { storageState } : {}),
    ...(extraHTTPHeaders ? { extraHTTPHeaders } : {}),
  });
  if (src.cookies?.length) {
    await context.addCookies(
      src.cookies.map((c) => {
        const value = expandEnv(c.value, `cookies.${c.name}`);
        if (c.domain) {
          return {
            name: c.name,
            value,
            domain: c.domain,
            path: c.path ?? "/",
            ...(c.httpOnly !== undefined ? { httpOnly: c.httpOnly } : {}),
            ...(c.secure !== undefined ? { secure: c.secure } : {}),
            ...(c.sameSite ? { sameSite: c.sameSite } : {}),
          };
        }
        return {
          name: c.name,
          value,
          url: c.url ?? src.url,
          ...(c.httpOnly !== undefined ? { httpOnly: c.httpOnly } : {}),
          ...(c.secure !== undefined ? { secure: c.secure } : {}),
          ...(c.sameSite ? { sameSite: c.sameSite } : {}),
        };
      }),
    );
  }
  if (src.storage) {
    const entries = Object.entries(src.storage).map(([k, v]) => [k, v.replaceAll("{theme}", scheme)]);
    await context.addInitScript((entries) => {
      for (const [k, v] of entries) localStorage.setItem(k!, v!);
    }, entries);
  }
  const page = await context.newPage();
  await page.goto(src.url, { waitUntil: "load", timeout: 60_000 });
  await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});

  // One rule per selector: an invalid one (e.g. Playwright's `:has-text()`) only drops itself.
  const hide = [...DEFAULT_HIDE, ...(src.hide ?? [])];
  await page.addStyleTag({
    content: `${BASE_CSS}\n${hide.map((s) => `${s} { display: none !important; }`).join("\n")}\n${src.css ?? ""}`,
  });

  // Trigger lazy-loaded content and scroll-reveal animations, then return to the top.
  await page.evaluate(async () => {
    const step = window.innerHeight * 0.75;
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});

  for (const action of src.actions ?? []) await runAction(page, action);
  if (src.waitFor) await page.waitForSelector(src.waitFor, { timeout: 20_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(src.delay ?? 800);
  // Recipe selectors again through Playwright, for `:has-text()` and elements mounted late.
  for (const sel of src.hide ?? []) {
    await page
      .locator(sel)
      .evaluateAll((els) => els.forEach((e) => (e as HTMLElement).style.setProperty("display", "none", "important")))
      .catch(() => {});
  }
  if (opts.still && !src.animations) await page.addStyleTag({ content: STILL_CSS });

  return { page, close: () => context.close() };
}

async function runAction(page: Page, a: Action) {
  if ("click" in a) await page.click(a.click);
  else if ("hover" in a) await page.hover(a.hover);
  else if ("type" in a) await page.fill(a.type[0], a.type[1]);
  else if ("press" in a) await page.keyboard.press(a.press);
  else if ("wait" in a) await page.waitForTimeout(a.wait);
  else if ("scroll" in a) await scrollTo(page, a.scroll);
  else if ("eval" in a) await page.evaluate(a.eval);
  await page.waitForTimeout(250);
}

export async function scrollTo(page: Page, target: number | string) {
  if (typeof target === "number") await page.evaluate((y) => window.scrollTo(0, y), target);
  else await page.locator(target).first().evaluate((el) => el.scrollIntoView({ block: "start" }));
  await page.waitForTimeout(400);
}

export async function captureWeb(src: WebSource, theme: Theme, dpr: number, out: string, baseDir?: string) {
  const { page, close } = await openWebPage(src, theme, dpr, { still: true, baseDir });
  try {
    if (src.scrollTo !== undefined) await scrollTo(page, src.scrollTo);
    if (src.hideFixed ?? !!src.fullPage) await hideFixed(page);
    if (src.component) {
      await captureComponent(page, src.component, src.dpr ?? dpr, out);
    } else if (src.selector) {
      await page.locator(src.selector).first().screenshot({ path: out, animations: "disabled" });
    } else {
      await page.screenshot({ path: out, fullPage: !!src.fullPage, animations: src.animations ? "allow" : "disabled" });
    }
  } finally {
    await close();
  }
}

/** CSS px around a component, so its own shadow and focus ring are kept (trimmed back to the alpha later). */
const COMPONENT_MARGIN = 48;

/**
 * Capture one or more elements alone on a transparent background. Everything else is hidden with
 * `visibility` (layout stays exactly as it was), and Chrome renders just that region at `density` device
 * px per CSS px, so a small component can be captured far sharper than the page's DPR allows.
 */
async function captureComponent(page: Page, component: string | string[], density: number, out: string) {
  const selectors = Array.isArray(component) ? component : [component];
  const handles = [];
  for (const sel of selectors) {
    const loc = page.locator(sel).first();
    await loc.waitFor({ state: "visible", timeout: 20_000 }).catch(() => {
      throw new Error(`component "${sel}" matched nothing visible on ${page.url()}`);
    });
    handles.push(await loc.elementHandle());
  }
  await handles[0]!.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const box = await page.evaluate((els) => {
    const root = document.documentElement;
    for (const n of [root, document.body]) {
      n.style.setProperty("visibility", "hidden", "important");
      n.style.setProperty("background", "transparent", "important");
    }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const el of els as HTMLElement[]) {
      el.style.setProperty("visibility", "visible", "important");
      const r = el.getBoundingClientRect();
      x0 = Math.min(x0, r.left + scrollX);
      y0 = Math.min(y0, r.top + scrollY);
      x1 = Math.max(x1, r.right + scrollX);
      y1 = Math.max(y1, r.bottom + scrollY);
    }
    return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
  }, handles);
  if (!box.width || !box.height) throw new Error(`component "${selectors.join(", ")}" has no size`);

  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
  const m = COMPONENT_MARGIN;
  const { data } = await cdp.send("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: true,
    clip: { x: Math.max(0, box.x - m), y: Math.max(0, box.y - m), width: box.width + 2 * m, height: box.height + 2 * m, scale: density },
  });
  await Bun.write(out, Buffer.from(data, "base64"));
  await Bun.write(`${out}.json`, JSON.stringify({ density }));
}

/** Hide position:fixed elements, which otherwise float mid-page in full-page captures. */
export async function hideFixed(page: Page) {
  await page.evaluate(() => {
    for (const el of document.querySelectorAll<HTMLElement>("body *")) {
      if (getComputedStyle(el).position === "fixed") el.style.setProperty("visibility", "hidden", "important");
    }
  });
}
