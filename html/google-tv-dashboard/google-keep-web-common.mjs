import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const WINDOWS_BROWSER_CANDIDATES = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
];

const LINUX_BROWSER_CANDIDATES = [
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/snap/bin/chromium"
];

export function readArg(flag, args = process.argv.slice(2)) {
  const prefix = flag + "=";
  const found = args.find((arg) => arg.startsWith(prefix));
  return found ? found.slice(prefix.length) : "";
}

export function defaultConfigPath() {
  return path.join(__dirname, "google-keep-config.json");
}

export function defaultOutputPath() {
  return path.join(__dirname, "google-keep-shopping-feed.json");
}

export async function loadConfig(configPath) {
  const raw = await fs.readFile(configPath, "utf8");
  return JSON.parse(raw);
}

export function ensureString(value, label) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(label + " fehlt in der Konfiguration.");
  }
  return value.trim();
}

export function defaultUserDataDir() {
  if (process.platform === "win32") {
    const localAppData = process.env.LOCALAPPDATA
      || path.join(os.homedir(), "AppData", "Local");
    return path.join(localAppData, "google-tv-dashboard", "google-keep-browser-profile");
  }

  return path.join(os.homedir(), ".config", "google-tv-dashboard", "google-keep-browser-profile");
}

async function pathExists(candidatePath) {
  try {
    await fs.access(candidatePath);
    return true;
  } catch {
    return false;
  }
}

export async function resolveBrowserPath(configuredPath) {
  const explicit = String(configuredPath || "").trim();
  if (explicit) {
    const resolved = path.resolve(explicit);
    if (!(await pathExists(resolved))) {
      throw new Error("Browser nicht gefunden: " + resolved);
    }
    return resolved;
  }

  const candidates = process.platform === "win32"
    ? WINDOWS_BROWSER_CANDIDATES
    : LINUX_BROWSER_CANDIDATES;

  for (const candidate of candidates) {
    if (await pathExists(candidate)) {
      return candidate;
    }
  }

  throw new Error("Kein kompatibler Browser gefunden. Bitte googleKeep.browserPath setzen.");
}

export async function resolveKeepRuntime(config) {
  const keepConfig = config.googleKeep || {};
  const noteTitle = ensureString(keepConfig.noteTitle, "googleKeep.noteTitle");
  const browserPath = await resolveBrowserPath(keepConfig.browserPath);
  const userDataDir = path.resolve(String(keepConfig.userDataDir || defaultUserDataDir()));
  const timeoutMs = Number.isFinite(Number(keepConfig.timeoutMs))
    ? Math.max(10000, Math.round(Number(keepConfig.timeoutMs)))
    : 60000;

  return {
    browserPath,
    headless: keepConfig.headless !== false,
    keepConfig,
    noteTitle,
    timeoutMs,
    userDataDir
  };
}

export async function launchKeepContext(runtime, options = {}) {
  const { chromium } = await import("playwright-core");
  const headless = typeof options.headless === "boolean" ? options.headless : runtime.headless;
  const linuxBrowserArgs = process.platform === "linux"
    ? [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage"
    ]
    : [];

  await fs.mkdir(runtime.userDataDir, { recursive: true });

  return chromium.launchPersistentContext(runtime.userDataDir, {
    executablePath: runtime.browserPath,
    chromiumSandbox: process.platform !== "linux",
    headless,
    ignoreDefaultArgs: [
      "--enable-automation"
    ],
    viewport: {
      width: 1440,
      height: 1024
    },
    args: [
      "--no-first-run",
      "--no-default-browser-check",
      ...linuxBrowserArgs
    ]
  });
}

async function launchKeepContextViaCdp(chromium, runtime) {
  const debugPort = 40000 + Math.floor(Math.random() * 10000);
  const args = [
    "--user-data-dir=" + runtime.userDataDir,
    "--profile-directory=Default",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-session-crashed-bubble",
    "--disable-features=Translate",
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--disable-dev-shm-usage",
    "--remote-debugging-port=" + String(debugPort),
    "--window-size=1440,1024",
    "https://keep.google.com/"
  ];

  const child = spawn(runtime.browserPath, args, {
    detached: false,
    stdio: "ignore"
  });

  const browserUrl = "http://127.0.0.1:" + String(debugPort);
  const deadline = Date.now() + Math.max(runtime.timeoutMs, 60000);
  let lastError = null;

  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error("Chromium wurde vorzeitig beendet (Exit-Code " + String(child.exitCode) + ").");
    }

    try {
      const response = await fetch(browserUrl + "/json/version");
      if (response.ok) {
        const browser = await chromium.connectOverCDP(browserUrl);
        const context = browser.contexts()[0];

        if (!context) {
          await browser.close().catch(() => {});
          throw new Error("Kein Chromium-Kontext ueber CDP verfuegbar.");
        }

        const originalClose = context.close.bind(context);
        context.close = async () => {
          try {
            await originalClose();
          } catch {
          }

          try {
            await browser.close();
          } catch {
          }

          if (child.exitCode === null) {
            try {
              child.kill("SIGTERM");
            } catch {
            }
          }
        };

        return context;
      }
    } catch (error) {
      lastError = error;
    }

    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  if (child.exitCode === null) {
    try {
      child.kill("SIGTERM");
    } catch {
    }
  }

  throw new Error("Chromium-CDP konnte nicht gestartet werden: " + String(lastError?.message || lastError || "unbekannter Fehler"));
}

export async function getKeepPage(context) {
  const page = context.pages()[0] || await context.newPage();
  await page.goto("https://keep.google.com/", { waitUntil: "domcontentloaded" });
  return page;
}

export async function readKeepState(page) {
  return page.evaluate(() => {
    const bodyText = document.body ? String(document.body.innerText || "") : "";
    const href = String(window.location.href || "");
    const keepShell = Boolean(document.querySelector(".notes-container"))
      || bodyText.includes("Notiz schreiben")
      || bodyText.includes("Listeneintrag")
      || bodyText.includes("Take a note");
    const loginPage = href.includes("accounts.google.com")
      || bodyText.includes("Über Google anmelden")
      || bodyText.includes("Anmeldung")
      || bodyText.includes("Sign in")
      || bodyText.includes("mit Ihrem Google-Konto");

    return {
      bodyText,
      href,
      keepShell,
      loginPage
    };
  });
}

export async function waitForKeepReady(page, timeoutMs) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    const state = await readKeepState(page);

    if (state.keepShell) {
      return true;
    }

    await page.waitForTimeout(state.loginPage ? 1000 : 800);
  }

  throw new Error("Google Keep wurde nicht rechtzeitig geladen oder ist nicht angemeldet.");
}

export async function waitForKeepOrLogin(page, timeoutMs) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    const state = await readKeepState(page);

    if (state.keepShell || state.loginPage) {
      return state;
    }

    await page.waitForTimeout(500);
  }

  throw new Error("Google Keep oder die Google-Anmeldung wurde nicht rechtzeitig geladen.");
}

export async function dismissKeepOverlays(page) {
  const buttonLabels = ["Ok", "OK", "Alles klar", "Verstanden"];
  for (const label of buttonLabels) {
    const locator = page.getByRole("button", { name: label });
    if ((await locator.count()) > 0) {
      try {
        await locator.click({ timeout: 1000 });
        await page.waitForTimeout(250);
      } catch {
      }
    }
  }

  try {
    await page.keyboard.press("Escape");
  } catch {
  }
}

export async function searchKeepNote(page, noteTitle) {
  const searchBox = page.locator([
    'input[aria-label="Suche"]',
    'textarea[aria-label="Suche"]',
    'input[placeholder="Suche"]',
    '[role="search"] input',
    '[role="search"] textarea'
  ].join(", "));

  if ((await searchBox.count()) < 1) {
    throw new Error("Suchfeld in Google Keep nicht gefunden.");
  }

  await searchBox.first().fill(noteTitle);
  await searchBox.first().press("Enter");
  await page.waitForTimeout(1200);
}

function normalizeKeepText(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function canonicalizeKeepTitle(value) {
  return normalizeKeepText(value)
    .toLocaleLowerCase("de-DE")
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

function parseGermanKeepUpdatedText(value) {
  const text = normalizeKeepText(value);
  if (!text) {
    return 0;
  }

  const cleaned = text
    .replace(/^Bearbeitet:\s*/i, "")
    .replace(/^Edited:\s*/i, "")
    .trim();

  const now = new Date();
  const absoluteDateTime = cleaned.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})(?:,\s*(\d{1,2}):(\d{2}))?$/);
  if (absoluteDateTime) {
    const year = Number(absoluteDateTime[3].length === 2 ? "20" + absoluteDateTime[3] : absoluteDateTime[3]);
    const month = Number(absoluteDateTime[2]) - 1;
    const day = Number(absoluteDateTime[1]);
    const hours = Number(absoluteDateTime[4] || 0);
    const minutes = Number(absoluteDateTime[5] || 0);
    return new Date(year, month, day, hours, minutes, 0, 0).getTime();
  }

  const timeOnly = cleaned.match(/^(\d{1,2}):(\d{2})$/);
  if (timeOnly) {
    return new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      Number(timeOnly[1]),
      Number(timeOnly[2]),
      0,
      0
    ).getTime();
  }

  const yesterdayTime = cleaned.match(/^gestern,\s*(\d{1,2}):(\d{2})$/i);
  if (yesterdayTime) {
    return new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - 1,
      Number(yesterdayTime[1]),
      Number(yesterdayTime[2]),
      0,
      0
    ).getTime();
  }

  const todayWord = cleaned.match(/^heute,\s*(\d{1,2}):(\d{2})$/i);
  if (todayWord) {
    return new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      Number(todayWord[1]),
      Number(todayWord[2]),
      0,
      0
    ).getTime();
  }

  return 0;
}

function parseIsoDateScore(value) {
  const score = Date.parse(String(value || ""));
  return Number.isFinite(score) ? score : 0;
}

function isKeepNoteTrashed(note) {
  const trashedValue = String(note?.timestamps?.trashed || "");
  return Boolean(trashedValue && !trashedValue.startsWith("1970-01-01"));
}

function formatKeepUpdatedText(timestampValue) {
  const timestamp = Date.parse(String(timestampValue || ""));
  if (!Number.isFinite(timestamp)) {
    return null;
  }

  const date = new Date(timestamp);
  const now = new Date();
  const sameDay = date.getFullYear() === now.getFullYear()
    && date.getMonth() === now.getMonth()
    && date.getDate() === now.getDate();

  const formatter = new Intl.DateTimeFormat("de-DE", sameDay
    ? { hour: "2-digit", minute: "2-digit" }
    : { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

  return "Bearbeitet: " + formatter.format(date);
}

function extractJsonParseStringLiterals(scriptText) {
  const matches = [];
  const regex = /JSON\.parse\(('(?:[^'\\]|\\.)*')\)/gs;
  let match = null;

  while ((match = regex.exec(String(scriptText || "")))) {
    matches.push(match[1]);
  }

  return matches;
}

function decodeJavaScriptStringLiteral(stringLiteral) {
  return Function("\"use strict\"; return " + stringLiteral + ";")();
}

function collectKeepNotesFromPayload(payload) {
  if (Array.isArray(payload)) {
    return payload.filter((entry) => entry && typeof entry === "object" && typeof entry.title === "string");
  }

  if (payload && Array.isArray(payload.nodes)) {
    return payload.nodes.filter((entry) => entry && typeof entry === "object" && typeof entry.title === "string");
  }

  return [];
}

function parseKeepCommandList(serializedValue) {
  if (!serializedValue) {
    return [];
  }

  let parsed = null;
  try {
    parsed = JSON.parse(String(serializedValue));
  } catch {
    return [];
  }

  if (Array.isArray(parsed) && parsed[0] === "docs-mlti" && Array.isArray(parsed[1])) {
    return parsed[1];
  }

  return Array.isArray(parsed) ? parsed : [];
}

function extractKeepItemsFromNoteData(note) {
  const commands = [];
  const serializedChunks = Array.isArray(note?.serverChanges?.snapshot?.serializedChunks)
    ? note.serverChanges.snapshot.serializedChunks
    : [];

  serializedChunks.forEach((chunk) => {
    commands.push(...parseKeepCommandList(chunk));
  });

  if (!commands.length && note?.previewData?.serializedCommands) {
    commands.push(...parseKeepCommandList(note.previewData.serializedCommands));
  }

  const itemsById = new Map();
  let sequence = 0;

  const ensureItem = (rawId) => {
    const itemId = String(rawId || "");
    if (!itemId) {
      return null;
    }

    if (!itemsById.has(itemId)) {
      itemsById.set(itemId, {
        done: false,
        label: "",
        level: 0,
        order: Number.MAX_SAFE_INTEGER,
        rawId: itemId,
        sequence: sequence += 1
      });
    }

    return itemsById.get(itemId);
  };

  commands.forEach((command, commandIndex) => {
    if (!Array.isArray(command) || !command.length) {
      return;
    }

    const operation = command[0];
    if (operation === "cbx-add") {
      const item = ensureItem(command[2]);
      if (!item) {
        return;
      }

      const order = Array.isArray(command[3]) ? Number(command[3][0]) : Number.NaN;
      item.order = Number.isFinite(order) ? order : Math.min(item.order, commandIndex);
      return;
    }

    if (operation === "docs-nestedModel") {
      const itemPath = Array.isArray(command[1]) ? command[1] : [];
      const item = ensureItem(itemPath[itemPath.length - 1]);
      if (!item) {
        return;
      }

      const label = normalizeKeepText(command[2]?.s);
      if (label) {
        item.label = label;
      }
      return;
    }

    if (operation === "cbx-p") {
      const item = ensureItem(command[2]);
      if (!item) {
        return;
      }

      command
        .slice(3)
        .filter(Array.isArray)
        .forEach((propertyChange) => {
          if (propertyChange[0] === "cb:ck") {
            item.done = Boolean(propertyChange[1]);
          }
          if (propertyChange[0] === "cb:lv") {
            item.level = Number.isFinite(Number(propertyChange[1]))
              ? Math.max(0, Math.round(Number(propertyChange[1])))
              : item.level;
          }
        });
    }
  });

  return Array.from(itemsById.values())
    .filter((item) => item.label)
    .sort((left, right) => {
      if (left.done !== right.done) {
        return Number(left.done) - Number(right.done);
      }
      if (left.order !== right.order) {
        return left.order - right.order;
      }
      return left.sequence - right.sequence;
    })
    .map((item, index) => ({
      done: item.done,
      id: "keep-" + item.rawId + "-" + String(index + 1),
      label: item.label,
      level: item.level
    }));
}

async function extractKeepChecklistFromInitialSync(page, noteTitle) {
  const scriptContents = await page.evaluate(() => Array.from(document.scripts).map((script) => script.textContent || ""));
  const allNotes = [];

  scriptContents.forEach((scriptText) => {
    extractJsonParseStringLiterals(scriptText).forEach((stringLiteral) => {
      try {
        const decoded = decodeJavaScriptStringLiteral(stringLiteral);
        const parsed = JSON.parse(decoded);
        allNotes.push(...collectKeepNotesFromPayload(parsed));
      } catch {
      }
    });
  });

  const expectedCanonical = canonicalizeKeepTitle(noteTitle);
  const note = allNotes
    .filter((entry) => !isKeepNoteTrashed(entry))
    .filter((entry) => {
      const currentTitle = normalizeKeepText(entry?.title);
      return currentTitle === noteTitle || canonicalizeKeepTitle(currentTitle) === expectedCanonical;
    })
    .sort((left, right) => {
      const rightScore = Math.max(
        parseIsoDateScore(right?.timestamps?.userEdited),
        parseIsoDateScore(right?.timestamps?.updated)
      );
      const leftScore = Math.max(
        parseIsoDateScore(left?.timestamps?.userEdited),
        parseIsoDateScore(left?.timestamps?.updated)
      );

      if (rightScore !== leftScore) {
        return rightScore - leftScore;
      }

      return String(left?.id || "").localeCompare(String(right?.id || ""), "de-DE");
    })[0] || null;

  if (!note) {
    return null;
  }

  const items = extractKeepItemsFromNoteData(note);
  if (!items.length) {
    return null;
  }

  return {
    items,
    title: normalizeKeepText(note.title),
    updatedText: formatKeepUpdatedText(note?.timestamps?.userEdited || note?.timestamps?.updated)
  };
}

async function extractKeepChecklistFromVisibleCards(page, noteTitle) {
  return page.evaluate((expectedTitle) => {
    function normalize(value) {
      return String(value || "").replace(/\s+/g, " ").trim();
    }

    function canonicalizeTitle(value) {
      return normalize(value)
        .toLocaleLowerCase("de-DE")
        .replace(/[^\p{L}\p{N}]+/gu, "");
    }

    function parseUpdated(value) {
      const text = normalize(value);
      if (!text) {
        return 0;
      }

      const cleaned = text
        .replace(/^Bearbeitet:\s*/i, "")
        .replace(/^Edited:\s*/i, "")
        .trim();

      const now = new Date();
      const absoluteDateTime = cleaned.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})(?:,\s*(\d{1,2}):(\d{2}))?$/);
      if (absoluteDateTime) {
        const year = Number(absoluteDateTime[3].length === 2 ? "20" + absoluteDateTime[3] : absoluteDateTime[3]);
        const month = Number(absoluteDateTime[2]) - 1;
        const day = Number(absoluteDateTime[1]);
        const hours = Number(absoluteDateTime[4] || 0);
        const minutes = Number(absoluteDateTime[5] || 0);
        return new Date(year, month, day, hours, minutes, 0, 0).getTime();
      }

      const timeOnly = cleaned.match(/^(\d{1,2}):(\d{2})$/);
      if (timeOnly) {
        return new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate(),
          Number(timeOnly[1]),
          Number(timeOnly[2]),
          0,
          0
        ).getTime();
      }

      return 0;
    }

    const cards = Array.from(document.querySelectorAll(".IZ65Hb-TBnied"));
    const expectedCanonical = canonicalizeTitle(expectedTitle);
    const matchingCards = cards.filter((entry) => {
      const titleNode = entry.querySelector(".IZ65Hb-YPqjbf");
      const currentTitle = normalize(titleNode && titleNode.textContent);
      return currentTitle === expectedTitle || canonicalizeTitle(currentTitle) === expectedCanonical;
    });

    const card = matchingCards
      .map((entry, index) => {
        const updatedNode = entry.querySelector(".IZ65Hb-jfdpUb-fmcmS");
        const updatedText = normalize(updatedNode && updatedNode.textContent);
        const openCount = entry.querySelectorAll(".IZ65Hb-vIzZGf-bVEB4e-qJTHM > div:not(.NYTeh):not(.NYTeh-tJHJj) .bVEB4e-rymPhb-ibnC6b").length;
        const doneCount = entry.querySelectorAll(".NYTeh .bVEB4e-rymPhb-ibnC6b").length;
        return {
          entry,
          index,
          updatedScore: parseUpdated(updatedText),
          updatedText,
          itemCount: openCount + doneCount
        };
      })
      .sort((left, right) => {
        if (right.updatedScore !== left.updatedScore) {
          return right.updatedScore - left.updatedScore;
        }
        if (right.itemCount !== left.itemCount) {
          return right.itemCount - left.itemCount;
        }
        return left.index - right.index;
      })[0]?.entry || null;

    if (!card) {
      return null;
    }

    const titleNode = card.querySelector(".IZ65Hb-YPqjbf");
    const updatedNode = card.querySelector(".IZ65Hb-jfdpUb-fmcmS");
    const openLabels = Array.from(
      card.querySelectorAll(".IZ65Hb-vIzZGf-bVEB4e-qJTHM > div:not(.NYTeh):not(.NYTeh-tJHJj) .bVEB4e-rymPhb-ibnC6b")
    ).map((node) => normalize(node.textContent)).filter(Boolean);
    const doneLabels = Array.from(card.querySelectorAll(".NYTeh .bVEB4e-rymPhb-ibnC6b"))
      .map((node) => normalize(node.textContent))
      .filter(Boolean);

    return {
      items: openLabels.map((label, index) => ({
        done: false,
        id: "keep-open-" + String(index + 1),
        label,
        level: 0
      })).concat(doneLabels.map((label, index) => ({
        done: true,
        id: "keep-done-" + String(index + 1),
        label,
        level: 0
      }))),
      title: normalize(titleNode && titleNode.textContent),
      updatedText: normalize(updatedNode && updatedNode.textContent)
    };
  }, noteTitle);
}

export async function extractKeepChecklist(page, noteTitle) {
  const payload = await extractKeepChecklistFromInitialSync(page, noteTitle)
    || await extractKeepChecklistFromVisibleCards(page, noteTitle);

  if (!payload) {
    throw new Error("Keine Keep-Notiz mit dem Titel '" + noteTitle + "' gefunden.");
  }

  if (!Array.isArray(payload.items) || !payload.items.length) {
    throw new Error("Die Keep-Notiz '" + noteTitle + "' enthaelt keine lesbaren Listeneintraege.");
  }

  return payload;
}
