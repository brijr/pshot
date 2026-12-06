import { chromium, type Browser } from "playwright";
import { notInstalled } from "./setup";

let browser: Browser | undefined;

export async function getBrowser(): Promise<Browser> {
  browser ??= await chromium.launch({ args: ["--force-color-profile=srgb", "--hide-scrollbars"] }).catch((e: Error) => {
    // A video-only install skips Playwright's Chromium.
    throw /Executable doesn't exist|playwright install/i.test(e.message) ? notInstalled("photos") : e;
  });
  return browser;
}

export async function closeBrowser() {
  await browser?.close();
  browser = undefined;
}
