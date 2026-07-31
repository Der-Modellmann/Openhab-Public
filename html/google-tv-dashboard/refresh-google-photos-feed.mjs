import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright-core";
import { resolveBrowserPath, readArg } from "./google-keep-web-common.mjs";

const DEFAULT_ALBUM_URL = "https://photos.app.goo.gl/8aKgFmiVwnTgAB4ZA";
const DEFAULT_OUTPUT_PATH = path.resolve("O:\\html\\google-tv-dashboard\\google-photos-feed.json");
const DEFAULT_MAX_SCROLL_ROUNDS = 420;
const DEFAULT_STABLE_ROUNDS = 45;
const DEFAULT_WAIT_MS = 220;

function parseBoolean(value, fallback) {
  if (!value) {
    return fallback;
  }

  const normalized = String(value).trim().toLowerCase();
  if (["1", "true", "yes", "ja", "on"].includes(normalized)) {
    return true;
  }
  if (["0", "false", "no", "nein", "off"].includes(normalized)) {
    return false;
  }
  return fallback;
}

function parsePositiveInt(value, fallback) {
  const numeric = Number.parseInt(String(value || ""), 10);
  return Number.isFinite(numeric) && numeric > 0 ? numeric : fallback;
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractPhotoUrlsFromText(value) {
  if (typeof value !== "string" || !value) {
    return [];
  }

  const matches = value.match(/https:\/\/lh3\.googleusercontent\.com\/pw\/[A-Za-z0-9_-]+/g);
  return matches ? Array.from(new Set(matches)) : [];
}

async function collectPhotoUrls(page) {
  return page.evaluate(() => {
    const result = new Set();
    const regex = /https:\/\/lh3\.googleusercontent\.com\/pw\/[A-Za-z0-9_-]+/g;

    function addCandidate(value) {
      if (typeof value !== "string" || !value) {
        return;
      }

      const normalized = value.replace(/\\u0026/g, "&").replace(/\\\//g, "/");
      const matches = normalized.match(regex);
      if (!matches) {
        return;
      }

      for (const match of matches) {
        result.add(match);
      }
    }

    const html = document.documentElement ? document.documentElement.outerHTML : "";
    addCandidate(html);

    for (const image of Array.from(document.images || [])) {
      addCandidate(image.currentSrc || image.src || "");
      addCandidate(image.getAttribute("src") || "");
      addCandidate(image.getAttribute("data-src") || "");
    }

    for (const element of Array.from(document.querySelectorAll("*"))) {
      const style = window.getComputedStyle(element);
      addCandidate(style.backgroundImage || "");
      addCandidate(element.getAttribute("style") || "");
    }

    return Array.from(result);
  });
}

async function advanceAlbum(page) {
  await page.evaluate(() => {
    const candidates = Array.from(document.querySelectorAll("*")).filter((element) => {
      return element.scrollHeight > element.clientHeight + 80 && element.clientHeight > 0;
    });
    const scrollTarget = candidates.sort((left, right) => {
      return (right.scrollHeight - right.clientHeight) - (left.scrollHeight - left.clientHeight);
    })[0];

    if (scrollTarget) {
      scrollTarget.scrollBy(0, Math.max(600, scrollTarget.clientHeight * 0.92));
      return;
    }

    window.scrollBy(0, Math.max(600, window.innerHeight * 0.92));
  });

  await page.keyboard.press("PageDown").catch(() => {});
}

async function loadAlbumUrls(page, options) {
  const responsePhotoUrls = new Set();
  const responseTasks = new Set();

  page.on("response", (response) => {
    if (!/batchexecute/i.test(response.url())) {
      return;
    }

    const task = response.text()
      .then((text) => {
        for (const url of extractPhotoUrlsFromText(text)) {
          responsePhotoUrls.add(url);
        }
      })
      .catch(() => {})
      .finally(() => {
        responseTasks.delete(task);
      });

    responseTasks.add(task);
  });

  const allUrls = new Set();
  let stableRounds = 0;

  for (let round = 0; round < options.maxScrollRounds; round += 1) {
    const before = allUrls.size;

     for (const url of responsePhotoUrls) {
      allUrls.add(url);
    }

    const batch = await collectPhotoUrls(page);

    for (const url of batch) {
      allUrls.add(url);
    }

    const after = allUrls.size;
    stableRounds = after > before ? 0 : stableRounds + 1;

    if (stableRounds >= options.stableRounds) {
      break;
    }

    await advanceAlbum(page);
    await wait(options.waitMs);
  }

  await wait(Math.max(1500, options.waitMs * 2));
  await Promise.allSettled(Array.from(responseTasks));

  for (const url of responsePhotoUrls) {
    allUrls.add(url);
  }

  return Array.from(allUrls);
}

async function main() {
  const albumUrl = readArg("--album-url") || DEFAULT_ALBUM_URL;
  const outputPath = path.resolve(readArg("--output") || DEFAULT_OUTPUT_PATH);
  const browserPath = await resolveBrowserPath(readArg("--browser-path"));
  const headless = parseBoolean(readArg("--headless"), true);
  const maxScrollRounds = parsePositiveInt(readArg("--max-scroll-rounds"), DEFAULT_MAX_SCROLL_ROUNDS);
  const stableRounds = parsePositiveInt(readArg("--stable-rounds"), DEFAULT_STABLE_ROUNDS);
  const waitMs = parsePositiveInt(readArg("--wait-ms"), DEFAULT_WAIT_MS);
  const linuxBrowserArgs = process.platform === "linux"
    ? [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage"
    ]
    : [];

  const browser = await chromium.launch({
    executablePath: browserPath,
    headless,
    chromiumSandbox: process.platform !== "linux",
    args: [
      "--no-first-run",
      "--no-default-browser-check",
      ...linuxBrowserArgs
    ]
  });

  try {
    const context = await browser.newContext({
      viewport: {
        width: 1440,
        height: 1024
      }
    });
    const page = await context.newPage();

    await page.goto(albumUrl, {
      waitUntil: "domcontentloaded",
      timeout: 120000
    });
    await wait(2500);

    const photos = await loadAlbumUrls(page, {
      maxScrollRounds,
      stableRounds,
      waitMs
    });

    if (!photos.length) {
      throw new Error("Keine Bild-URLs im Album gefunden.");
    }

    const payload = {
      source: albumUrl,
      updatedAt: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
      photos
    };

    await fs.writeFile(outputPath, JSON.stringify(payload, null, 2), "utf8");
    console.log("Feed aktualisiert:", outputPath, "(" + String(photos.length) + " Bilder)");
  } finally {
    await browser.close().catch(() => {});
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
