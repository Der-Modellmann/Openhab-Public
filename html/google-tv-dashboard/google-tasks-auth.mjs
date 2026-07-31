import http from "node:http";
import { spawn } from "node:child_process";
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

function hasArg(flag) {
  return args.includes(flag);
}

function defaultConfigPath() {
  return path.join(__dirname, "google-tasks-config.json");
}

async function loadConfig(configPath) {
  const raw = await fs.readFile(configPath, "utf8");
  return JSON.parse(raw);
}

async function saveConfig(configPath, config) {
  await fs.writeFile(configPath, JSON.stringify(config, null, 2) + "\n", "utf8");
}

function ensureString(value, label) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(label + " fehlt in der Konfiguration.");
  }
  return value.trim();
}

function buildAuthUrl(clientId, redirectUri) {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "https://www.googleapis.com/auth/tasks.readonly",
    access_type: "offline",
    prompt: "consent"
  });
  return "https://accounts.google.com/o/oauth2/v2/auth?" + params.toString();
}

function openUrl(url) {
  let command = null;
  let commandArgs = [];

  if (process.platform === "win32") {
    command = "rundll32";
    commandArgs = ["url.dll,FileProtocolHandler", url];
  } else if (process.platform === "darwin") {
    command = "open";
    commandArgs = [url];
  } else {
    command = "xdg-open";
    commandArgs = [url];
  }

  const child = spawn(command, commandArgs, {
    detached: true,
    stdio: "ignore"
  });

  child.on("error", (error) => {
    console.warn("Browser konnte nicht automatisch geoeffnet werden:", error.message || error);
  });
  child.unref();
}

async function exchangeCode(clientId, clientSecret, redirectUri, code) {
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
    code
  });

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error("OAuth-Token konnte nicht geholt werden: " + JSON.stringify(payload));
  }

  if (!payload.refresh_token) {
    throw new Error("Google hat keinen refresh_token geliefert. Bitte erneut mit neuem Consent versuchen.");
  }

  return payload;
}

async function main() {
  const configPath = path.resolve(readArg("--config") || defaultConfigPath());
  const port = Number(readArg("--port") || "8766");
  const writeConfig = hasArg("--write-config");
  const config = await loadConfig(configPath);
  const tasksConfig = config.googleTasks || {};
  const clientId = ensureString(tasksConfig.clientId, "googleTasks.clientId");
  const clientSecret = ensureString(tasksConfig.clientSecret, "googleTasks.clientSecret");
  const redirectUri = "http://127.0.0.1:" + String(port) + "/oauth2callback";
  const authUrl = buildAuthUrl(clientId, redirectUri);

  console.log("");
  console.log("Google-Tasks-Autorisierung wird vorbereitet.");
  console.log("Falls sich der Browser nicht automatisch oeffnet, diese URL manuell aufrufen:");
  console.log(authUrl);
  console.log("");
  openUrl(authUrl);

  await new Promise((resolve, reject) => {
    const server = http.createServer(async (request, response) => {
      try {
        const requestUrl = new URL(request.url || "/", redirectUri);
        if (requestUrl.pathname !== "/oauth2callback") {
          response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
          response.end("Nicht gefunden.");
          return;
        }

        const error = requestUrl.searchParams.get("error");
        const code = requestUrl.searchParams.get("code");

        if (error) {
          response.writeHead(400, { "Content-Type": "text/html; charset=utf-8" });
          response.end("<h1>Autorisierung abgebrochen</h1><p>" + error + "</p>");
          server.close();
          reject(new Error("Autorisierung wurde abgebrochen: " + error));
          return;
        }

        if (!code) {
          response.writeHead(400, { "Content-Type": "text/html; charset=utf-8" });
          response.end("<h1>Kein Code empfangen</h1>");
          server.close();
          reject(new Error("Kein Autorisierungscode empfangen."));
          return;
        }

        const tokenPayload = await exchangeCode(clientId, clientSecret, redirectUri, code);

        if (writeConfig) {
          config.googleTasks = Object.assign({}, tasksConfig, {
            clientId,
            clientSecret,
            refreshToken: tokenPayload.refresh_token
          });
          await saveConfig(configPath, config);
        }

        response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        response.end("<h1>Google Tasks verbunden</h1><p>Du kannst dieses Fenster jetzt schliessen.</p>");

        console.log("refresh_token:");
        console.log(tokenPayload.refresh_token);
        console.log("");
        if (writeConfig) {
          console.log("Der refresh_token wurde in " + configPath + " gespeichert.");
        } else {
          console.log("Tipp: Mit --write-config wird der refresh_token direkt in die Konfigurationsdatei geschrieben.");
        }

        server.close();
        resolve();
      } catch (error) {
        response.writeHead(500, { "Content-Type": "text/html; charset=utf-8" });
        response.end("<h1>Fehler</h1><pre>" + String(error.message || error) + "</pre>");
        server.close();
        reject(error);
      }
    });

    server.on("error", (error) => {
      reject(error);
    });

    server.listen(port, "127.0.0.1", () => {
      console.log("Warte auf Google-Callback unter " + redirectUri);
    });
  });
}

main().catch((error) => {
  console.error(error.message || error);
  process.exitCode = 1;
});
