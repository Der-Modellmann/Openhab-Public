import fs from "node:fs/promises";
import path from "node:path";
import {
  defaultConfigPath,
  dismissKeepOverlays,
  extractKeepChecklist,
  getKeepPage,
  launchKeepContext,
  loadConfig,
  readArg,
  resolveKeepRuntime,
  searchKeepNote,
  waitForKeepReady
} from "./google-keep-web-common.mjs";

function defaultTodoOutputPath(configPath) {
  return path.join(path.dirname(configPath), "google-keep-todo-feed.json");
}

async function main() {
  const configPath = path.resolve(readArg("--config") || defaultConfigPath());
  const outputPath = path.resolve(readArg("--out") || defaultTodoOutputPath(configPath));
  const config = await loadConfig(configPath);

  if (!config.googleKeep) {
    config.googleKeep = {};
  }
  config.googleKeep.noteTitle = String(config.googleKeep.todoNoteTitle || "ToDo");

  const runtime = await resolveKeepRuntime(config);
  const context = await launchKeepContext(runtime);
  let extracted = null;

  try {
    const page = await getKeepPage(context);
    await waitForKeepReady(page, runtime.timeoutMs);
    await dismissKeepOverlays(page);
    try {
      extracted = await extractKeepChecklist(page, runtime.noteTitle);
    } catch {
      await searchKeepNote(page, runtime.noteTitle);
      extracted = await extractKeepChecklist(page, runtime.noteTitle);
    }
  } finally {
    await context.close();
  }

  const payload = {
    enabled: true,
    source: "Google Keep (Web Sync)",
    title: extracted.title || runtime.noteTitle,
    noteName: "",
    noteUpdateTime: extracted.updatedText || null,
    syncedAt: new Date().toISOString(),
    items: extracted.items
  };

  await fs.writeFile(outputPath, JSON.stringify(payload, null, 2) + "\n", "utf8");

  console.log("Google-Keep-Liste synchronisiert:");
  console.log("- Titel: " + payload.title);
  console.log("- Eintraege: " + String(payload.items.length));
  console.log("- Datei: " + outputPath);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exitCode = 1;
});
