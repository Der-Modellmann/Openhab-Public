import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import {
  defaultConfigPath,
  dismissKeepOverlays,
  getKeepPage,
  loadConfig,
  launchKeepContext,
  readArg,
  resolveKeepRuntime,
  waitForKeepReady
} from "./google-keep-web-common.mjs";

function hasFlag(flag, args = process.argv.slice(2)) {
  return args.includes(flag);
}

async function waitForEnter(message) {
  process.stdout.write(message);
  process.stdin.resume();

  return new Promise((resolve) => {
    process.stdin.once("data", () => {
      process.stdin.pause();
      resolve();
    });
  });
}

async function startManualChrome(runtime) {
  await fs.mkdir(runtime.userDataDir, { recursive: true });

  const args = [
    "--user-data-dir=" + runtime.userDataDir,
    "--profile-directory=Default",
    "--no-first-run",
    "--no-default-browser-check",
    "--window-size=1400,1000",
    "--app=https://keep.google.com/"
  ];

  const child = spawn(runtime.browserPath, args, {
    detached: true,
    stdio: "ignore"
  });

  child.unref();
}

async function verifyKeepProfile(runtime) {
  const context = await launchKeepContext(runtime, { headless: true });

  try {
    const page = await getKeepPage(context);
    await waitForKeepReady(page, runtime.timeoutMs);
    await dismissKeepOverlays(page);
  } finally {
    await context.close();
  }
}

async function main() {
  const args = process.argv.slice(2);
  const configPath = path.resolve(readArg("--config", args) || defaultConfigPath());
  const config = await loadConfig(configPath);
  const runtime = await resolveKeepRuntime(config);
  const launchOnly = hasFlag("--launch-only", args);
  const verifyOnly = hasFlag("--verify-only", args);

  console.log("Google-Keep-Web-Anmeldung wird gestartet.");
  console.log("- Browser: " + runtime.browserPath);
  console.log("- Profilordner: " + runtime.userDataDir);
  console.log("- Liste: " + runtime.noteTitle);

  if (verifyOnly) {
    await verifyKeepProfile(runtime);
    console.log("Keep-Profil ist gueltig und angemeldet.");
    return;
  }

  await startManualChrome(runtime);

  if (launchOnly) {
    console.log("Chrome wurde fuer das Keep-Profil gestartet.");
    return;
  }

  console.log("");
  console.log("Ein normales Chrome-Fenster wurde fuer das Keep-Profil geoeffnet.");
  console.log("Bitte dort mit deinem Google-Konto anmelden und warten, bis Keep mit deinen Notizen sichtbar ist.");
  console.log("Danach dieses spezielle Chrome-Fenster bitte wieder schliessen.");
  await waitForEnter("> Wenn das Fenster geschlossen ist: Enter ");

  await verifyKeepProfile(runtime);
  console.log("Keep-Profil gespeichert. Danach kann der Sync ohne OAuth und ohne Master-Token laufen.");
}

main().catch((error) => {
  console.error(error.message || error);
  process.exitCode = 1;
});
