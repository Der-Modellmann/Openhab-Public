/*
===============================================================================
Datei: webcam_exampleregion_refresh.js
Zweck: Haelt das ExampleRegion-Webcam-Bild fuer die Home-Sitemap aktuell
Stand: 2026-07-30
===============================================================================
*/

const { rules, triggers, items, log } = require('openhab');

const Files = Java.type('java.nio.file.Files');
const Paths = Java.type('java.nio.file.Paths');
const StandardCopyOption = Java.type('java.nio.file.StandardCopyOption');
const StandardCharsets = Java.type('java.nio.charset.StandardCharsets');
const StandardOpenOption = Java.type('java.nio.file.StandardOpenOption');
const URL = Java.type('java.net.URL');
const HttpURLConnection = Java.type('java.net.HttpURLConnection');
const SimpleDateFormat = Java.type('java.text.SimpleDateFormat');
const TimeZone = Java.type('java.util.TimeZone');
const DateJava = Java.type('java.util.Date');

const logger = log('webcam-exampleregion-refresh');

const TARGET_FILE = '/etc/openhab/html/webcam-exampleregion-priority.jpg';
const META_FILE = '/etc/openhab/html/webcam-exampleregion-priority.txt';
const TEMP_FILE = '/etc/openhab/html/webcam-exampleregion-priority.tmp';
const DISPLAY_BASE_URL = 'http://192.0.2.10:8080/static/webcam-exampleregion-priority.jpg';
const TARGET_URL_ITEM = 'WebcamExampleRegionPriorityUrl';
const SOURCE_PRIMARY = 'https://wetterstationen.wetter-sauerland.de/webcamexamplevillage2/cam_current.jpg';
const SOURCE_SECONDARY = 'https://wetterstationen.wetter-sauerland.de/webcamexampletown/cam_current.jpg';
const STALE_LIMIT_MS = 3 * 60 * 60 * 1000;

let runInProgress = false;
let lastSummary = '';

function createUtcDateFormat() {
  const format = new SimpleDateFormat("yyyy-MM-dd HH:mm:ss 'UTC'");
  format.setTimeZone(TimeZone.getTimeZone('UTC'));
  return format;
}

function safeDisconnect(connection) {
  if (connection !== null) {
    try {
      connection.disconnect();
    } catch (e) {
      logger.debug(`Disconnect fehlgeschlagen: ${e}`);
    }
  }
}

function openHeadConnection(urlText) {
  const http = new URL(urlText).openConnection();
  http.setRequestMethod('HEAD');
  http.setConnectTimeout(10000);
  http.setReadTimeout(10000);
  http.setUseCaches(false);
  http.setRequestProperty('Cache-Control', 'no-cache');
  http.setRequestProperty('Pragma', 'no-cache');
  http.setRequestProperty('User-Agent', 'openHAB-webcam-priority/1.0');
  return http;
}

function openGetConnection(urlText) {
  const http = new URL(urlText).openConnection();
  http.setRequestMethod('GET');
  http.setConnectTimeout(10000);
  http.setReadTimeout(10000);
  http.setUseCaches(false);
  http.setRequestProperty('Cache-Control', 'no-cache');
  http.setRequestProperty('Pragma', 'no-cache');
  http.setRequestProperty('User-Agent', 'openHAB-webcam-priority/1.0');
  return http;
}

function checkSource(urlText) {
  let connection = null;

  try {
    connection = openHeadConnection(urlText);
    connection.connect();

    const responseCode = Number(connection.getResponseCode());
    if (responseCode < 200 || responseCode >= 400) {
      return {
        ok: false,
        error: `HEAD ${responseCode}`,
        lastModified: 0
      };
    }

    return {
      ok: true,
      error: '',
      lastModified: Number(connection.getLastModified() || 0)
    };
  } catch (e) {
    return {
      ok: false,
      error: String(e),
      lastModified: 0
    };
  } finally {
    safeDisconnect(connection);
  }
}

function writeFileFromUrl(sourceUrl) {
  let connection = null;
  let inputStream = null;

  try {
    connection = openGetConnection(sourceUrl);
    connection.connect();

    const responseCode = Number(connection.getResponseCode());
    if (responseCode < 200 || responseCode >= 400) {
      throw new Error(`Bilddownload fehlgeschlagen: GET ${responseCode}`);
    }

    inputStream = connection.getInputStream();

    const targetPath = Paths.get(TARGET_FILE);
    const tempPath = Paths.get(TEMP_FILE);
    const parent = targetPath.getParent();

    if (parent) {
      Files.createDirectories(parent);
    }

    Files.copy(inputStream, tempPath, StandardCopyOption.REPLACE_EXISTING);
    Files.move(tempPath, targetPath, StandardCopyOption.REPLACE_EXISTING);
  } finally {
    if (inputStream !== null) {
      inputStream.close();
    }

    safeDisconnect(connection);
  }
}

function writeMetaFile(payload) {
  const metaPath = Paths.get(META_FILE);
  const parent = metaPath.getParent();
  if (parent) {
    Files.createDirectories(parent);
  }

  Files.writeString(
    metaPath,
    payload,
    StandardCharsets.UTF_8,
    StandardOpenOption.CREATE,
    StandardOpenOption.TRUNCATE_EXISTING,
    StandardOpenOption.WRITE
  );
}

function updateDisplayUrl(nowMs) {
  try {
    items.getItem(TARGET_URL_ITEM).postUpdate(`${DISPLAY_BASE_URL}?ts=${nowMs}`);
  } catch (e) {
    logger.warn(`URL-Item ${TARGET_URL_ITEM} konnte nicht aktualisiert werden: ${e}`);
  }
}

function refreshWebcam() {
  if (runInProgress) {
    logger.debug('Webcam-Refresh uebersprungen, weil noch ein Lauf aktiv ist.');
    return;
  }

  runInProgress = true;

  try {
    const nowMs = Date.now();
    const dateFormat = createUtcDateFormat();

    const preferred = checkSource(SOURCE_PRIMARY);
    let selectedUrl = SOURCE_PRIMARY;
    let selectedLabel = 'ExampleVillage';
    let selectedLastModified = preferred.lastModified;
    let reason = '';

    if (preferred.ok) {
      const ageMs = preferred.lastModified > 0 ? nowMs - preferred.lastModified : Number.MAX_SAFE_INTEGER;

      if (ageMs <= STALE_LIMIT_MS) {
        reason = `ExampleVillage frisch (${Math.round(ageMs / 60000)} min alt)`;
      } else {
        const fallback = checkSource(SOURCE_SECONDARY);

        if (fallback.ok) {
          selectedUrl = SOURCE_SECONDARY;
          selectedLabel = 'ExampleTown';
          selectedLastModified = fallback.lastModified;
          const preferredDate = preferred.lastModified > 0 ? dateFormat.format(new DateJava(preferred.lastModified)) : '--';
          reason = `ExampleVillage veraltet seit ${preferredDate}, daher Fallback auf ExampleTown`;
        } else {
          reason = `ExampleTown nicht erreichbar (${fallback.error}), daher letzter verfuegbarer ExampleVillage-Stand`;
        }
      }
    } else {
      const fallback = checkSource(SOURCE_SECONDARY);
      if (!fallback.ok) {
        throw new Error(`Keine Webcam erreichbar. ExampleVillage: ${preferred.error} | ExampleTown: ${fallback.error}`);
      }

      selectedUrl = SOURCE_SECONDARY;
      selectedLabel = 'ExampleTown';
      selectedLastModified = fallback.lastModified;
      reason = `ExampleVillage nicht erreichbar (${preferred.error}), daher Fallback auf ExampleTown`;
    }

    writeFileFromUrl(selectedUrl);

    const selectedLastModifiedText = selectedLastModified > 0
      ? String(dateFormat.format(new DateJava(selectedLastModified)))
      : '--';

    writeMetaFile(
      `active_source=${selectedLabel}\n` +
      `reason=${reason}\n` +
      `source_url=${selectedUrl}\n` +
      `source_last_modified=${selectedLastModifiedText}\n` +
      `updated_at=${dateFormat.format(new DateJava(nowMs))}\n`
    );

    updateDisplayUrl(nowMs);

    const summary = `${selectedLabel} | ${reason}`;
    if (summary !== lastSummary) {
      logger.info(`Aktive Webcam: ${summary}`);
      lastSummary = summary;
    } else {
      logger.debug(`Webcam aktualisiert: ${summary}`);
    }
  } catch (e) {
    logger.warn(`Webcam-Aktualisierung fehlgeschlagen: ${e}`);
  } finally {
    runInProgress = false;
  }
}

rules.JSRule({
  name: 'Webcam ExampleRegion Refresh',
  description: 'Aktualisiert das Webcam-Bild fuer die Home-Sitemap inklusive Cache-Buster-URL.',
  triggers: [
    triggers.SystemStartlevelTrigger(100),
    triggers.GenericCronTrigger('0 0/5 * * * ?')
  ],
  execute: () => {
    refreshWebcam();
  }
});

try {
  refreshWebcam();
} catch (e) {
  logger.warn(`Initialer Webcam-Refresh fehlgeschlagen: ${e}`);
}
