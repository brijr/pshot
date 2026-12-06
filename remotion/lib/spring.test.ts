import { describe, expect, test } from "bun:test";
import { cameraScript, cursorScript, tracks } from "../compositions/gui-design-mode/timeline";
import { durationInFrames } from "./beats";
import { cameraAt } from "./camera";
import { cursorAt } from "./cursor";
import { grid } from "../compositions/gui-design-mode/beats";
import { springProgress, track, value, velocity } from "./spring";

const L = durationInFrames(grid);

describe("closed-form spring", () => {
  test("starts at 0, settles at 1, overshoot stays tiny", () => {
    const cfg = { duration: 24, bounce: 0.12 };
    expect(springProgress(0, cfg)).toBe(0);
    expect(springProgress(24 * 3, cfg)).toBeCloseTo(1, 4);
    let peak = 0;
    for (let t = 0; t < 120; t += 0.25) peak = Math.max(peak, springProgress(t, cfg));
    expect(peak).toBeLessThan(1.01);
  });

  test("retargeting keeps position and velocity continuous", () => {
    const tr = track(0, [[0, 100], [10, -50]]);
    expect(value(tr, 10 - 1e-6)).toBeCloseTo(value(tr, 10 + 1e-6), 3);
    expect(velocity(tr, 10 - 1e-6)).toBeCloseTo(velocity(tr, 10 + 1e-6), 3);
  });

  test("a looping track must return to its start", () => {
    expect(() => value(track(0, [[0, 1]], { loop: 100 }), 0)).toThrow();
  });
});

describe("gui-design-mode loops seamlessly", () => {
  test("every track: frame L === frame 0 in value and velocity", () => {
    for (const [name, tr] of Object.entries(tracks)) {
      expect([name, value(tr, L)]).toEqual([name, expect.closeTo(value(tr, 0), 6)]);
      expect([name, velocity(tr, L)]).toEqual([name, expect.closeTo(velocity(tr, 0), 6)]);
    }
  });

  test("cursor and camera: frame L === frame 0", () => {
    const vp = { width: 1920, height: 1200 };
    const a = cursorAt(0, cursorScript);
    const b = cursorAt(L, cursorScript);
    for (const k of ["x", "y", "vx", "vy", "scale"] as const) expect(b[k]).toBeCloseTo(a[k], 6);
    const c0 = cameraAt(0, cameraScript, vp);
    const c1 = cameraAt(L, cameraScript, vp);
    for (const k of ["cx", "cy", "scale"] as const) expect(c1[k]).toBeCloseTo(c0[k], 6);
  });
});
