import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { closeBrowser } from "./browser";
import { ROOT } from "./capture";
import { recordScroll } from "./motion";
import { runShot } from "./pipeline";
import type { Recipe } from "./types";
import { initVideo, resolveVideo } from "./video";

const tmpRoot = mkdtempSync(join(tmpdir(), "pshot-e2e-"));
const project = `e2e-${Date.now()}`;

const server = Bun.serve({
  port: 0,
  fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === "/protected") {
      const token = req.headers.get("x-test-token");
      const cookie = req.headers.get("cookie") ?? "";
      if (token !== "secret-42" || !cookie.includes("sid=ok")) {
        return new Response("Unauthorized", { status: 401 });
      }
      return new Response(
        `<!doctype html><html><body style="margin:0;background:#101012;color:#fafafa;font:600 32px system-ui;display:grid;place-items:center;height:100vh"><div id="ok">Authenticated</div></body></html>`,
        { headers: { "content-type": "text/html" } },
      );
    }
    return new Response(
      `<!doctype html><html><body style="margin:0;background:#0a0a0a;color:#fafafa;font-family:system-ui;padding:48px">
        <div class="card" style="width:420px;padding:32px;border-radius:16px;background:#17171a;border:1px solid rgba(255,255,255,0.12)">
          <h1 style="margin:0 0 8px;font-size:28px">pshot smoke</h1>
          <p style="margin:0;color:#9a9a9a">Crisp card component.</p>
        </div>
        <div id="pane" style="margin-top:32px;width:420px;height:220px;overflow-y:auto;border:1px solid #333;padding:16px">
          <div style="height:600px;background:linear-gradient(#222,#444)">Top of pane</div>
          <div id="pane-end" style="padding:24px;background:#fafafa;color:#0a0a0a;font-weight:700">Bottom reached</div>
        </div>
      </body></html>`,
      { headers: { "content-type": "text/html" } },
    );
  },
});

const baseUrl = `http://127.0.0.1:${server.port}`;

async function hasChromium(): Promise<boolean> {
  try {
    const { chromium } = await import("playwright");
    return existsSync(chromium.executablePath());
  } catch {
    return false;
  }
}

const hasFfmpeg = () => Bun.spawnSync(["which", "ffmpeg"]).exitCode === 0;

afterAll(async () => {
  await closeBrowser();
  server.stop(true);
  rmSync(tmpRoot, { recursive: true, force: true });
  rmSync(join(ROOT, "raw", project), { recursive: true, force: true });
  rmSync(join(ROOT, "output", project), { recursive: true, force: true });
});

describe("e2e smoke", () => {
  test("project-local video init + resolve works outside pshot repo", async () => {
    const dir = join(tmpRoot, "my-demo");
    await initVideo(dir);
    expect(existsSync(join(dir, "beats.ts"))).toBe(true);
    expect(existsSync(join(dir, "index.tsx"))).toBe(true);
    expect(existsSync(join(dir, "tsconfig.json"))).toBe(true);
    const v = await resolveVideo(dir);
    expect(v.local).toBe(true);
    expect(v.id).toBe("my-demo");
    expect(v.grid.beats).toBe(6);
    expect(v.grid.loop).toBe(true);
  });

  test(
    "capture + compose + component + auth headers/cookies + --web export",
    async () => {
      if (!(await hasChromium())) {
        console.log("  · skipping browser e2e (Playwright Chromium not installed)");
        return;
      }
      process.env.PSHOT_E2E_TOKEN = "secret-42";
      const recipe: Recipe = {
        project,
        shots: [
          {
            id: "card",
            source: { type: "web", url: baseUrl, viewport: "1000x700", component: ".card" },
            themes: ["dark"],
          },
          {
            id: "protected",
            source: {
              type: "web",
              url: `${baseUrl}/protected`,
              viewport: "1000x700",
              headers: { "x-test-token": "${PSHOT_E2E_TOKEN}" },
              cookies: [{ name: "sid", value: "ok" }],
              waitFor: "#ok",
            },
            layout: "single",
            themes: ["dark"],
          },
        ],
      };

      const cardReports = await runShot(recipe, recipe.shots[0]!, {
        xl: false,
        reuse: false,
        motion: false,
        stills: true,
        web: true,
      });
      expect(cardReports).toHaveLength(1);
      const [master, web] = cardReports[0]!.outputs;
      expect(master?.endsWith("card-dark.png")).toBe(true);
      expect(web?.endsWith("card-dark-web.webp")).toBe(true);
      const masterMeta = await sharp(master!).metadata();
      const webMeta = await sharp(web!).metadata();
      expect(masterMeta.width).toBe(3200);
      expect(masterMeta.height).toBe(2400);
      expect(webMeta.width).toBe(1600);

      const authReports = await runShot(recipe, recipe.shots[1]!, {
        xl: false,
        reuse: false,
        motion: false,
        stills: true,
        format: "webp",
      });
      expect(authReports[0]!.outputs[0]?.endsWith("protected-dark.webp")).toBe(true);
      expect(existsSync(authReports[0]!.outputs[0]!)).toBe(true);

      if (hasFfmpeg()) {
        const videoOut = join(tmpRoot, "inner-scroll.mp4");
        await recordScroll(
          { type: "web", url: baseUrl, viewport: "800x600" },
          "dark",
          1,
          { kind: "scroll", container: "#pane", to: "#pane-end", duration: 0.3, hold: 0.1, fps: 10 },
          videoOut,
        );
        expect(existsSync(videoOut)).toBe(true);
        expect(Bun.file(videoOut).size).toBeGreaterThan(1000);
      }
    },
    30_000,
  );
});
