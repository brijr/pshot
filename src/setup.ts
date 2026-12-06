import { existsSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./capture";
import { cleanEnv } from "./util";

/**
 * `pshot setup photos|video|all`: install (or add later) either half of pshot.
 *
 * - photos: Playwright's Chromium for capture, plus Apple's device bezels (skip with PSHOT_SKIP_BEZELS=1).
 * - video:  the Remotion packages (their own package in remotion/, ~250 MB with webpack/babel, so a
 *           photos-only install skips them) and Remotion's headless Chrome.
 *
 * install.sh calls this; run it yourself to add the half you skipped.
 */
export type Part = "photos" | "video";

export const hasVideo = () => existsSync(join(ROOT, "remotion", "node_modules", "@remotion", "renderer"));

async function sh(cmd: string[], cwd = ROOT) {
  console.log(`\x1b[1m▸ ${cmd.join(" ")}\x1b[0m`);
  const proc = Bun.spawn(cmd, { cwd, stdio: ["inherit", "inherit", "inherit"], env: cleanEnv() });
  if ((await proc.exited) !== 0) throw new Error(`Failed: ${cmd.join(" ")}`);
}

export async function setup(what: string | undefined) {
  const parts: Part[] = !what || what === "all" ? ["photos", "video"] : what === "photos" || what === "video" ? [what] : [];
  if (!parts.length) throw new Error("Usage: pshot setup [photos|video|all]");

  if (parts.includes("photos")) {
    await sh(["bunx", "playwright", "install", "chromium"]);
    if (process.env.PSHOT_SKIP_BEZELS) console.log("  Skipping Apple bezels (PSHOT_SKIP_BEZELS); CSS frames will be used.");
    else if (existsSync(join(ROOT, "assets", "bezels", "bezels.json"))) console.log("  Apple bezels already installed.");
    else {
      console.log("  Downloading Apple product bezels (accepts Apple's bezel license; ~230 MB)");
      await sh(["bun", "scripts/setup-bezels.ts"]).catch(() =>
        console.log("  ! Bezel setup failed; CSS frames will be used. Retry: bun scripts/setup-bezels.ts"),
      );
    }
  }

  if (parts.includes("video")) {
    const dir = join(ROOT, "remotion");
    await sh(["bun", "install", "--frozen-lockfile"], dir).catch(() => sh(["bun", "install"], dir));
    await sh([join(dir, "node_modules", ".bin", "remotion"), "browser", "ensure"], dir);
  }

  console.log(`\n✓ pshot ${parts.join(" + ")} ready`);
}

/** The error to show when a command needs a half that isn't installed. */
export const notInstalled = (part: Part) =>
  new Error(`pshot ${part} isn't installed. Add it with: pshot setup ${part}`);
