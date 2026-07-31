/*
===============================================================================
Datei: google_keep_dashboard_refresh.js
Zweck: Startet den Google-Keep-Refresh fuer das TV-Dashboard direkt in openHAB
Stand: 2026-07-29
===============================================================================
*/

const { rules, triggers, log } = require('openhab');

const Files = Java.type('java.nio.file.Files');
const Paths = Java.type('java.nio.file.Paths');
const File = Java.type('java.io.File');
const Duration = Java.type('java.time.Duration');
const System = Java.type('java.lang.System');
const JavaString = Java.type('java.lang.String');
const StandardCharsets = Java.type('java.nio.charset.StandardCharsets');
const StandardOpenOption = Java.type('java.nio.file.StandardOpenOption');
const TimeUnit = Java.type('java.util.concurrent.TimeUnit');

const logger = log('google-keep-dashboard-refresh');

const SCRIPT_CANDIDATES = [
  '/etc/openhab/html/google-tv-dashboard/refresh-google-keep-lists.sh',
  '/opt/openhab/conf/html/google-tv-dashboard/refresh-google-keep-lists.sh'
];

const STARTUP_GUARD_MS = 60 * 1000;
const COMMAND_TIMEOUT = Duration.ofMinutes(4);
const STATUS_FILE_CANDIDATES = [
  '/etc/openhab/html/google-tv-dashboard/google-keep-refresh-status.json',
  '/opt/openhab/conf/html/google-tv-dashboard/google-keep-refresh-status.json'
];

let lastRunStartedAtMs = 0;
let runInProgress = false;

function resolveScriptPath() {
  const openhabConf = String(System.getenv('OPENHAB_CONF') || '').trim();
  const candidates = [...SCRIPT_CANDIDATES];

  if (openhabConf) {
    candidates.unshift(`${openhabConf}/html/google-tv-dashboard/refresh-google-keep-lists.sh`);
  }

  for (const candidate of candidates) {
    try {
      const path = Paths.get(candidate);
      if (Files.exists(path) && Files.isRegularFile(path)) {
        return candidate;
      }
    } catch (e) {
      logger.debug(`Pfadpruefung fehlgeschlagen fuer ${candidate}: ${e}`);
    }
  }

  return null;
}

function formatError(error) {
  if (error === null || error === undefined) {
    return 'unbekannter Fehler';
  }

  if (error.stack) {
    return String(error.stack);
  }

  if (error.message) {
    return String(error.message);
  }

  return String(error);
}

function quoteShell(value) {
  return `'${String(value).replace(/'/g, `'\"'\"'`)}'`;
}

function resolveStatusPath(scriptPath) {
  if (scriptPath) {
    try {
      return String(Paths.get(scriptPath).getParent().resolve('google-keep-refresh-status.json'));
    } catch (e) {
      logger.debug(`Statuspfad aus Skriptpfad fehlgeschlagen: ${e}`);
    }
  }

  for (const candidate of STATUS_FILE_CANDIDATES) {
    try {
      const path = Paths.get(candidate);
      const parent = path.getParent();
      if (parent && Files.exists(parent)) {
        return candidate;
      }
    } catch (e) {
      logger.debug(`Statuspfadpruefung fehlgeschlagen fuer ${candidate}: ${e}`);
    }
  }

  return null;
}

function writeStatusFile(statusPath, payload) {
  if (statusPath === null) {
    return;
  }

  try {
    const path = Paths.get(statusPath);
    const parent = path.getParent();
    if (parent) {
      Files.createDirectories(parent);
    }

    const json = JSON.stringify(payload, null, 2) + '\n';
    Files.writeString(
      path,
      json,
      StandardCharsets.UTF_8,
      StandardOpenOption.CREATE,
      StandardOpenOption.TRUNCATE_EXISTING,
      StandardOpenOption.WRITE
    );
  } catch (e) {
    logger.warn(`Statusdatei konnte nicht geschrieben werden: ${formatError(e)}`);
  }
}

function executeShellCommand(command, timeout, workingDirectory) {
  const processBuilder = new java.lang.ProcessBuilder(['/usr/bin/env', 'bash', '-lc', String(command)]);
  processBuilder.redirectErrorStream(true);

  if (workingDirectory) {
    processBuilder.directory(new File(String(workingDirectory)));
  }

  const process = processBuilder.start();
  const finished = process.waitFor(timeout.toMillis(), TimeUnit.MILLISECONDS);

  if (!finished) {
    process.destroyForcibly();
    throw new Error(`Befehl nach ${timeout.toMinutes()} Minuten abgebrochen: ${command}`);
  }

  const outputBytes = process.getInputStream().readAllBytes();
  const output = String(new JavaString(outputBytes, StandardCharsets.UTF_8) || '').trim();

  return {
    exitCode: Number(process.exitValue()),
    output
  };
}

rules.JSRule({
  name: 'Google Keep Dashboard Refresh',
  description: 'Aktualisiert die Keep-Feeds fuer Einkaufsliste und ToDo direkt aus openHAB.',
  triggers: [
    triggers.SystemStartlevelTrigger(100),
    triggers.GenericCronTrigger('0 0/5 * * * ?')
  ],
  execute: (input) => {
    const nowMs = Date.now();

    if (runInProgress) {
      logger.info('Refresh uebersprungen, weil noch ein vorheriger Lauf aktiv ist.');
      return;
    }

    if (nowMs - lastRunStartedAtMs < STARTUP_GUARD_MS) {
      logger.debug('Refresh uebersprungen, um einen direkten Doppellauf zu vermeiden.');
      return;
    }

    const scriptPath = resolveScriptPath();
    const statusPath = resolveStatusPath(scriptPath);
    if (scriptPath === null) {
      logger.warn('Refresh-Skript nicht gefunden. Erwartet unter /etc/openhab/html/google-tv-dashboard.');
      writeStatusFile(statusPath, {
        ok: false,
        lastAttemptAt: new Date().toISOString(),
        message: 'Refresh-Skript nicht gefunden.'
      });
      return;
    }

    runInProgress = true;
    lastRunStartedAtMs = nowMs;

    try {
      const scriptDir = String(Paths.get(scriptPath).getParent() || '');
      const result = executeShellCommand(`bash ${quoteShell(scriptPath)}`, COMMAND_TIMEOUT, scriptDir);
      const lines = String(result.output || '')
        .trim()
        .split(/\r?\n/)
        .filter((line) => line);
      const summary = lines
        .slice(-4)
        .join(' | ');

      writeStatusFile(statusPath, {
        ok: result.exitCode === 0,
        exitCode: result.exitCode,
        lastAttemptAt: new Date().toISOString(),
        scriptPath,
        summary,
        lines
      });

      if (result.exitCode === 0) {
        if (summary) {
          logger.info(`Keep-Refresh erfolgreich: ${summary}`);
        } else {
          logger.info('Keep-Refresh erfolgreich beendet.');
        }
      } else if (summary) {
        logger.warn(`Keep-Refresh mit Fehler beendet: ${summary}`);
      } else {
        logger.warn(`Keep-Refresh mit Exit-Code ${result.exitCode} beendet.`);
      }
    } catch (e) {
      logger.error(`Keep-Refresh fehlgeschlagen: ${formatError(e)}`);
      writeStatusFile(statusPath, {
        ok: false,
        lastAttemptAt: new Date().toISOString(),
        scriptPath,
        message: formatError(e)
      });
    } finally {
      runInProgress = false;
    }
  }
});
