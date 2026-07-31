import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const args = process.argv.slice(2);

function readArg(flag) {
  const prefix = flag + "=";
  const found = args.find((arg) => arg.startsWith(prefix));
  return found ? found.slice(prefix.length) : "";
}

function defaultConfigPath() {
  return path.join(__dirname, "google-tasks-config.json");
}

function defaultOutputPath() {
  return path.join(__dirname, "google-tasks-shopping-feed.json");
}

async function loadConfig(configPath) {
  const raw = await fs.readFile(configPath, "utf8");
  return JSON.parse(raw);
}

function ensureString(value, label) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(label + " fehlt in der Konfiguration.");
  }
  return value.trim();
}

async function refreshAccessToken(clientId, clientSecret, refreshToken) {
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
    grant_type: "refresh_token"
  });

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body
  });

  const payload = await response.json();
  if (!response.ok || !payload.access_token) {
    throw new Error("Access-Token konnte nicht geholt werden: " + JSON.stringify(payload));
  }

  return payload.access_token;
}

async function tasksFetch(accessToken, resourcePath, query = {}) {
  const url = new URL("https://tasks.googleapis.com/tasks/v1/" + resourcePath.replace(/^\//, ""));
  Object.keys(query).forEach((key) => {
    if (query[key] === undefined || query[key] === null || query[key] === "") {
      return;
    }
    url.searchParams.set(key, String(query[key]));
  });

  const response = await fetch(url, {
    headers: {
      Authorization: "Bearer " + accessToken,
      Accept: "application/json"
    }
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error("Google Tasks API Fehler fuer " + resourcePath + ": " + JSON.stringify(payload));
  }

  return payload;
}

async function listTaskLists(accessToken) {
  const items = [];
  let pageToken = "";

  while (true) {
    const payload = await tasksFetch(accessToken, "users/@me/lists", {
      maxResults: 100,
      pageToken
    });

    if (Array.isArray(payload.items)) {
      items.push(...payload.items);
    }

    if (!payload.nextPageToken) {
      return items;
    }
    pageToken = payload.nextPageToken;
  }
}

async function findTaskListByTitle(accessToken, tasklistTitle) {
  const lists = await listTaskLists(accessToken);
  return lists.find((entry) => String(entry.title || "").trim() === tasklistTitle) || null;
}

async function listTasks(accessToken, tasklistId) {
  const items = [];
  let pageToken = "";

  while (true) {
    const payload = await tasksFetch(accessToken, "lists/" + encodeURIComponent(tasklistId) + "/tasks", {
      maxResults: 100,
      pageToken,
      showCompleted: true,
      showHidden: true,
      showDeleted: false
    });

    if (Array.isArray(payload.items)) {
      items.push(...payload.items);
    }

    if (!payload.nextPageToken) {
      return items;
    }
    pageToken = payload.nextPageToken;
  }
}

function normalizePosition(value) {
  return typeof value === "string" && value ? value : "zzzzzzzz";
}

function sortTasks(entries) {
  return entries.slice().sort((left, right) => {
    const byPosition = normalizePosition(left.position).localeCompare(normalizePosition(right.position));
    if (byPosition !== 0) {
      return byPosition;
    }
    return String(left.id || "").localeCompare(String(right.id || ""));
  });
}

function buildHierarchy(tasks) {
  const visibleTasks = tasks.filter((task) => {
    return !task.deleted && typeof task.title === "string" && task.title.trim().length > 0;
  });
  const byId = new Map();
  const children = new Map();

  visibleTasks.forEach((task) => {
    byId.set(String(task.id), task);
  });

  visibleTasks.forEach((task) => {
    const parentId = task.parent ? String(task.parent) : "";
    if (!parentId || !byId.has(parentId)) {
      return;
    }
    if (!children.has(parentId)) {
      children.set(parentId, []);
    }
    children.get(parentId).push(task);
  });

  const roots = visibleTasks.filter((task) => {
    return !task.parent || !byId.has(String(task.parent));
  });

  const flattened = [];

  function visit(task, level) {
    flattened.push({
      id: String(task.id),
      label: String(task.title || "").trim(),
      level,
      done: String(task.status || "") === "completed"
    });

    const childItems = sortTasks(children.get(String(task.id)) || []);
    childItems.forEach((child) => {
      visit(child, level + 1);
    });
  }

  sortTasks(roots).forEach((task) => {
    visit(task, 0);
  });

  return flattened;
}

async function main() {
  const configPath = path.resolve(readArg("--config") || defaultConfigPath());
  const outputPath = path.resolve(readArg("--out") || defaultOutputPath());
  const config = await loadConfig(configPath);
  const tasksConfig = config.googleTasks || {};

  const clientId = ensureString(tasksConfig.clientId, "googleTasks.clientId");
  const clientSecret = ensureString(tasksConfig.clientSecret, "googleTasks.clientSecret");
  const refreshToken = ensureString(tasksConfig.refreshToken, "googleTasks.refreshToken");
  const tasklistId = String(tasksConfig.tasklistId || "").trim();
  const tasklistTitle = String(tasksConfig.tasklistTitle || "").trim();

  if (!tasklistId && !tasklistTitle) {
    throw new Error("Bitte googleTasks.tasklistId oder googleTasks.tasklistTitle in der Konfiguration setzen.");
  }

  const accessToken = await refreshAccessToken(clientId, clientSecret, refreshToken);
  let taskList = null;

  if (tasklistId) {
    taskList = await tasksFetch(accessToken, "users/@me/lists/" + encodeURIComponent(tasklistId));
  } else {
    taskList = await findTaskListByTitle(accessToken, tasklistTitle);
    if (!taskList) {
      throw new Error("Keine Google-Tasks-Liste mit dem Titel '" + tasklistTitle + "' gefunden.");
    }
  }

  const tasks = await listTasks(accessToken, taskList.id);
  const payload = {
    enabled: true,
    source: "Google Tasks",
    title: taskList.title || "Einkaufsliste",
    tasklistId: taskList.id || "",
    updated: taskList.updated || null,
    syncedAt: new Date().toISOString(),
    items: buildHierarchy(tasks)
  };

  await fs.writeFile(outputPath, JSON.stringify(payload, null, 2) + "\n", "utf8");

  console.log("Google-Tasks-Liste synchronisiert:");
  console.log("- Titel: " + payload.title);
  console.log("- Liste: " + payload.tasklistId);
  console.log("- Eintraege: " + String(payload.items.length));
  console.log("- Datei: " + outputPath);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exitCode = 1;
});
