// Typecheck and tests cover the video half too, which is its own package in remotion/.
import { existsSync } from "node:fs";
import { join } from "node:path";

if (!existsSync(join(import.meta.dir, "..", "remotion", "node_modules", "remotion"))) {
  console.error("The video half isn't installed, and typecheck/tests cover it. Run: (cd remotion && bun install)");
  process.exit(1);
}
