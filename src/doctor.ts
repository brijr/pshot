import { existsSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { ROOT } from "./capture";
import { hasVideo } from "./setup";

/**
 * `pshot doctor`: what's installed, what's missing, and the one command that fixes each. Built for an
 * agent to run first when something fails, so every line is a fact plus a fix.
 */

type Check = { ok: boolean | "warn"; label: string; fix?: string };

const which = (cmd: string) => Bun.spawnSync(["which", cmd]).exitCode === 0;
const out = (cmd: string[]) => {
  const p = Bun.spawnSync(cmd, { stderr: "pipe" });
  return p.exitCode === 0 ? p.stdout.toString().trim() : undefined;
};

export async function doctor() {
  const checks: Check[] = [];
  const add = (ok: Check["ok"], label: string, fix?: string) => checks.push({ ok, label, fix });

  add(true, `pshot at ${ROOT}`);
  add(true, `bun ${Bun.version}`);
  add(which("ffmpeg"), "ffmpeg (videos, contact sheets with motion)", "brew install ffmpeg");

  // Photos
  let chromium: string | undefined;
  try {
    const { chromium: c } = await import("playwright");
    chromium = c.executablePath();
  } catch {}
  const photos = !!chromium && existsSync(chromium);
  // Either half alone is a valid install; only having neither is an error.
  const need = (ok: boolean) => ok || (photos || hasVideo() ? "warn" : false);
  add(need(photos), photos ? "photos: Playwright Chromium" : "photos: not installed (needed for product shots)", "pshot setup photos");
  const bezels = existsSync(join(ROOT, "assets", "bezels", "bezels.json"));
  if (photos) add(bezels || "warn", bezels ? "photos: Apple device bezels" : "photos: Apple device bezels missing (CSS frames are used instead)", "bun scripts/setup-bezels.ts");

  // Video
  add(need(hasVideo()), hasVideo() ? "video: Remotion" : "video: not installed (only needed for `pshot video`)", "pshot setup video");

  // Sources
  add(!!process.env.FIGMA_TOKEN || "warn", process.env.FIGMA_TOKEN ? "figma: FIGMA_TOKEN set" : "figma: no FIGMA_TOKEN (only needed for figma sources)", `echo FIGMA_TOKEN=… >> ${join(ROOT, ".env")}`);
  const xcode = out(["xcode-select", "-p"]);
  add(!!xcode || "warn", xcode ? "mac: Xcode Command Line Tools" : "mac: no Xcode Command Line Tools (needed for mac sources)", "xcode-select --install");
  if (xcode && which("swift")) {
    const granted = out(["swift", "-e", "import CoreGraphics; print(CGPreflightScreenCaptureAccess())"]);
    add(
      granted === "true" || "warn",
      granted === "true" ? "mac: Screen Recording granted" : "mac: Screen Recording not granted to this terminal (needed for mac sources)",
      "System Settings → Privacy & Security → Screen Recording: enable your terminal app (toggle off/on if it's stale), then restart it",
    );
  }
  const sims = out(["xcrun", "simctl", "list", "devices", "booted"]);
  add(sims !== undefined || "warn", sims !== undefined ? `ios: Simulator available${/Booted/.test(sims) ? " (one booted)" : " (none booted)"}` : "ios: no Simulator (needed for ios sources)", "Install Xcode, then boot a Simulator");

  // Agent skills (Claude Code, ~/.agents standard, and Codex when installed)
  const skillSrc = join(ROOT, "skills", "pshot");
  const targets: Array<{ name: string; dest: string }> = [
    { name: "Claude Code skill", dest: join(homedir(), ".claude", "skills", "pshot") },
    { name: "Agents skill (~/.agents)", dest: join(homedir(), ".agents", "skills", "pshot") },
  ];
  if (existsSync(join(homedir(), ".codex"))) {
    targets.push({ name: "Codex skill", dest: join(homedir(), ".codex", "skills", "pshot") });
  }
  for (const t of targets) {
    let linked = false;
    try {
      linked = realpathSync(t.dest) === realpathSync(skillSrc);
    } catch {}
    add(linked || "warn", linked ? `agent: ${t.name} linked` : `agent: ${t.name} not linked to this checkout`, `mkdir -p ${join(t.dest, "..")} && ln -sfn ${skillSrc} ${t.dest}`);
  }

  for (const c of checks) {
    const paint = (code: number, ch: string) => (process.stdout.isTTY ? `\x1b[${code}m${ch}\x1b[0m` : ch);
    const mark = c.ok === true ? paint(32, "✓") : c.ok === "warn" ? paint(33, "·") : paint(31, "✗");
    console.log(`${mark} ${c.label}${c.ok !== true && c.fix ? `\n    → ${c.fix}` : ""}`);
  }
  const failed = checks.filter((c) => c.ok === false).length;
  if (failed) process.exitCode = 1;
  console.log(failed ? `\n${failed} required item(s) missing.` : "\nReady.");
}
