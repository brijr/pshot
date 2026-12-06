import { describe, expect, test } from "bun:test";
import type { Asset } from "../types";
import { COMPONENT_ZOOM, LAYOUTS } from "./layouts";

const component = (cssW: number, cssH: number, density = 5): Asset => ({
  path: "x.png",
  width: cssW * density,
  height: cssH * density,
  density,
  source: { type: "web", url: "x", component: ".x" },
});

describe("component layouts", () => {
  test("single draws a component at zoom × its CSS size, centered", () => {
    const [it] = LAYOUTS.single([component(400, 200)], 1600, 1200, {}).items;
    expect(it!.rect.w).toBeCloseTo(400 * COMPONENT_ZOOM);
    expect(it!.rect.x + it!.rect.w / 2).toBeCloseTo(800);
    expect(it!.rect.y + it!.rect.h / 2).toBeCloseTo(600);
  });

  test("single shrinks a big component to fit, and `fill` still wins", () => {
    const big = LAYOUTS.single([component(1200, 300)], 1600, 1200, {}).items[0]!.rect;
    expect(big.w).toBeCloseTo(1600 * 0.76);
    const filled = LAYOUTS.single([component(100, 40)], 1600, 1200, { fill: 0.5 }).items[0]!.rect;
    expect(filled.w).toBeCloseTo(800);
  });

  test("row keeps components at one shared scale on a common center line", () => {
    const items = LAYOUTS.row([component(400, 200), component(120, 36)], 1600, 1200, {}).items;
    expect(items[0]!.rect.w / items[1]!.rect.w).toBeCloseTo(400 / 120);
    expect(items[0]!.rect.y + items[0]!.rect.h / 2).toBeCloseTo(items[1]!.rect.y + items[1]!.rect.h / 2);
  });
});
