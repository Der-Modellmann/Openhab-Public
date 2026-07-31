/*
===============================================================================
Datei: roborock_auto_recovery.js
Zweck: Roborock bei Verbindungsverlust automatisch neu initialisieren und
       Telegram-Benachrichtigung senden
Stand: 2026-07-24
===============================================================================
*/

const { rules, triggers, things, actions, log, osgi, items } = require('openhab');

const logger = log('roborock-auto-recovery');

const Files = Java.type('java.nio.file.Files');
const Paths = Java.type('java.nio.file.Paths');
const StandardCharsets = Java.type('java.nio.charset.StandardCharsets');
const StandardOpenOption = Java.type('java.nio.file.StandardOpenOption');
const FileTime = Java.type('java.nio.file.attribute.FileTime');
const RandomAccessFile = Java.type('java.io.RandomAccessFile');
const JavaString = Java.type('java.lang.String');
const JavaByte = Java.type('java.lang.Byte');
const JavaArray = Java.type('java.lang.reflect.Array');
const System = Java.type('java.lang.System');
const HashMap = Java.type('java.util.HashMap');
const ThingUID = Java.type('org.openhab.core.thing.ThingUID');
const ThingBuilder = Java.type('org.openhab.core.thing.binding.builder.ThingBuilder');
const BridgeBuilder = Java.type('org.openhab.core.thing.binding.builder.BridgeBuilder');

const ACCOUNT_UID = 'roborock:account:594f832e1f';
const VACUUM_UID = 'roborock:vacuum:594f832e1f:6FiJjNQWDG0vhLm3wxu7F9';
const VACUUM_LABEL = 'RoboCock';
const TELEGRAM_THING_UID = 'telegram:telegramBot:Telegram_Bot';
const WATCHDOG_ITEM_NAMES = [
  'RoboCock_Battery',
  'RoboCock_StateId',
  'RoboCock_RSSI',
  'RoboCock_ErrorId'
];

const STARTUP_DELAY_MS = 2 * 60 * 1000;
const ACCOUNT_RESAVE_DELAY_MS = 2 * 1000;
const ACCOUNT_TO_VACUUM_RESAVE_DELAY_MS = 5 * 1000;
const RECOVERY_TIMEOUT_MS = 4 * 60 * 1000;
const COOLDOWN_MS = 10 * 60 * 1000;
const CHANNEL_STALE_THRESHOLD_MS = 30 * 60 * 1000;
const POST_RECOVERY_GRACE_MS = 3 * 60 * 1000;
const AUTH_ERROR_LOOKBACK_BYTES = 256 * 1024;
const AUTH_ERROR_WINDOW_MS = 15 * 60 * 1000;
const AUTH_ERROR_COOLDOWN_MS = 60 * 60 * 1000;
const PERIODIC_CHECK_CRON = '0/15 * * * * ?';

let recoveryInProgress = false;
let recoveryStartedAtMs = 0;
let cooldownUntilMs = 0;
let startupCheckTimer = null;
let enableAccountTimer = null;
let enableVacuumTimer = null;
let activeRecoveryReason = '';
let activeRecoveryNeedsChannelRefresh = false;

function detectConfDir() {
  const candidates = [
    System.getenv('OPENHAB_CONF'),
    System.getProperty('openhab.conf'),
    '/etc/openhab',
    '/openhab/conf'
  ].filter(value => value !== null && value !== '');

  for (const candidate of candidates) {
    try {
      const path = Paths.get(candidate);
      if (Files.exists(path)) {
        return candidate;
      }
    } catch (e) {
      logger.debug(`Pfadpruefung fehlgeschlagen fuer ${candidate}: ${e}`);
    }
  }

  return null;
}

function detectLogDir() {
  const candidates = [
    System.getenv('OPENHAB_LOGDIR'),
    System.getProperty('openhab.logdir'),
    '/var/log/openhab',
    '/openhab/userdata/logs'
  ].filter(value => value !== null && value !== '');

  for (const candidate of candidates) {
    try {
      const path = Paths.get(candidate);
      if (Files.exists(path)) {
        return candidate;
      }
    } catch (e) {
      logger.debug(`Logpfad-Pruefung fehlgeschlagen fuer ${candidate}: ${e}`);
    }
  }

  return null;
}

const confDir = detectConfDir();
const logDir = detectLogDir();
const debugLogPath = confDir !== null ? Paths.get(confDir, 'misc', 'roborock_auto_recovery.log') : null;
const stateFilePath = confDir !== null ? Paths.get(confDir, 'misc', 'roborock_auto_recovery_state.json') : null;
const openhabLogPath = logDir !== null ? Paths.get(logDir, 'openhab.log') : null;
const roborockThingsFilePath = confDir !== null ? Paths.get(confDir, 'things', 'RoboCock.things') : null;

function appendDebug(message) {
  const line = `${new Date().toISOString()} ${message}\n`;
  logger.info(message);

  if (debugLogPath === null) {
    return;
  }

  try {
    const bytes = String(line).getBytes(StandardCharsets.UTF_8);
    Files.write(
      debugLogPath,
      bytes,
      StandardOpenOption.CREATE,
      StandardOpenOption.WRITE,
      StandardOpenOption.APPEND
    );
  } catch (e) {
    logger.warn(`Debug-Log konnte nicht geschrieben werden: ${e}`);
  }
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

function readState() {
  if (stateFilePath === null || !Files.exists(stateFilePath)) {
    return {
      pendingOnlineNotice: false,
      lastReason: '',
      lastTransitionAt: ''
    };
  }

  try {
    const raw = String(Files.readString(stateFilePath, StandardCharsets.UTF_8));
    return JSON.parse(raw);
  } catch (e) {
    appendDebug(`State-Datei konnte nicht gelesen werden: ${formatError(e)}`);
    return {
      pendingOnlineNotice: false,
      lastReason: '',
      lastTransitionAt: ''
    };
  }
}

function writeState(state) {
  if (stateFilePath === null) {
    return;
  }

  try {
    const content = JSON.stringify(state, null, 2);
    const bytes = String(content).getBytes(StandardCharsets.UTF_8);
    Files.write(
      stateFilePath,
      bytes,
      StandardOpenOption.CREATE,
      StandardOpenOption.TRUNCATE_EXISTING,
      StandardOpenOption.WRITE
    );
  } catch (e) {
    appendDebug(`State-Datei konnte nicht geschrieben werden: ${formatError(e)}`);
  }
}

function markPendingOnlineNotice(reason) {
  writeState({
    pendingOnlineNotice: true,
    lastReason: reason,
    lastTransitionAt: new Date().toISOString()
  });
}

function clearPendingOnlineNotice() {
  writeState({
    pendingOnlineNotice: false,
    lastReason: '',
    lastTransitionAt: new Date().toISOString()
  });
}

function pendingNoticeNeedsChannelRefresh(state) {
  return String(state.lastReason || '').includes('Cloud-Token ungueltig');
}

function readLogTail(path, maxBytes) {
  if (path === null || !Files.exists(path)) {
    return '';
  }

  let raf = null;
  try {
    raf = new RandomAccessFile(String(path.toFile()), 'r');
    const length = Number(raf.length());
    const start = Math.max(0, length - maxBytes);
    raf.seek(start);
    const bytes = JavaArray.newInstance(JavaByte.TYPE, length - start);
    raf.readFully(bytes);
    return String(new JavaString(bytes, StandardCharsets.UTF_8));
  } catch (e) {
    appendDebug(`Log-Tail konnte nicht gelesen werden: ${formatError(e)}`);
    return '';
  } finally {
    if (raf !== null) {
      try {
        raf.close();
      } catch (e) {
        logger.debug(`RandomAccessFile konnte nicht geschlossen werden: ${e}`);
      }
    }
  }
}

function parseOpenHabTimestamp(line) {
  const match = /^(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})\.(\d{3})/.exec(line);
  if (match === null) {
    return null;
  }

  return new Date(`${match[1].replace(' ', 'T')}.${match[2]}`).getTime();
}

function getRecentAuthError() {
  const tail = readLogTail(openhabLogPath, AUTH_ERROR_LOOKBACK_BYTES);
  if (tail === '') {
    return null;
  }

  const now = Date.now();
  const lines = tail.split(/\r?\n/);
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const line = lines[i];
    if (
      !line.includes('roborock.internal.RoborockWebTargets') ||
      !line.includes('"msg":"invalid token"')
    ) {
      continue;
    }

    const timestampMs = parseOpenHabTimestamp(line);
    if (timestampMs === null || now - timestampMs > AUTH_ERROR_WINDOW_MS) {
      continue;
    }

    return {
      timestampMs,
      line
    };
  }

  return null;
}

function clearTimer(timerRef) {
  if (timerRef !== null) {
    try {
      clearTimeout(timerRef);
    } catch (e) {
      appendDebug(`Timer konnte nicht gecleart werden: ${formatError(e)}`);
    }
  }
  return null;
}

function clearRecoveryTimers() {
  startupCheckTimer = clearTimer(startupCheckTimer);
  enableAccountTimer = clearTimer(enableAccountTimer);
  enableVacuumTimer = clearTimer(enableVacuumTimer);
}

function getTelegramAction() {
  return actions.get('telegram', TELEGRAM_THING_UID);
}

function getThingRegistry() {
  try {
    return osgi.getService('org.openhab.core.thing.ThingRegistry');
  } catch (e) {
    appendDebug(`ThingRegistry konnte nicht geladen werden: ${formatError(e)}`);
    return null;
  }
}

function usesFileBasedRoborockThings() {
  return roborockThingsFilePath !== null && Files.exists(roborockThingsFilePath);
}

function touchRoborockThingsFile() {
  if (!usesFileBasedRoborockThings()) {
    throw new Error('RoboCock.things nicht gefunden');
  }

  Files.setLastModifiedTime(roborockThingsFilePath, FileTime.fromMillis(Date.now()));
  appendDebug(`RoboCock.things wurde fuer Handler-Neuladen angetoucht: ${roborockThingsFilePath}`);
}

function sendTelegram(message) {
  const telegramAction = getTelegramAction();
  if (telegramAction === null) {
    appendDebug(`Telegram-Aktion ${TELEGRAM_THING_UID} nicht verfuegbar`);
    return;
  }

  try {
    telegramAction.sendTelegram(message);
    appendDebug(`Telegram-Versand angestossen: ${message.split('\n')[0]}`);
  } catch (e) {
    appendDebug(`Telegram-Versand fehlgeschlagen: ${formatError(e)}`);
  }
}

function getAccountThing() {
  return things.getThing(ACCOUNT_UID);
}

function getVacuumThing() {
  const directThing = things.getThing(VACUUM_UID);
  if (directThing !== null) {
    return directThing;
  }

  const candidates = things.getThings().filter(thing => thing.bridgeUID === ACCOUNT_UID);
  if (candidates.length === 0) {
    return null;
  }

  return candidates.find(thing => thing.label === VACUUM_LABEL) || candidates[0];
}

function getThingSnapshot(thing) {
  if (thing === null || thing === undefined) {
    return {
      uid: 'missing',
      label: 'missing',
      status: 'MISSING',
      statusInfo: ''
    };
  }

  return {
    uid: String(thing.uid || ''),
    label: String(thing.label || ''),
    status: String(thing.status || 'UNKNOWN'),
    statusInfo: String(thing.statusInfo || '').trim()
  };
}

function getItemLastUpdateMs(itemName) {
  const item = items.getItem(itemName, true);
  if (item === null || item.rawItem === null) {
    return null;
  }

  const timestamp = item.rawItem.getLastStateUpdate();
  if (timestamp === null) {
    return null;
  }

  return Number(timestamp.toInstant().toEpochMilli());
}

function getChannelWatchdogStatus() {
  let freshestItemName = '';
  let freshestUpdateMs = null;
  let missingItems = 0;

  for (const itemName of WATCHDOG_ITEM_NAMES) {
    const updateMs = getItemLastUpdateMs(itemName);
    if (updateMs === null) {
      missingItems += 1;
      continue;
    }

    if (freshestUpdateMs === null || updateMs > freshestUpdateMs) {
      freshestUpdateMs = updateMs;
      freshestItemName = itemName;
    }
  }

  if (freshestUpdateMs === null) {
    return {
      stale: true,
      summary: 'keines der Watchdog-Items liefert ein Last-Update'
    };
  }

  const ageMs = Date.now() - freshestUpdateMs;
  return {
    stale: ageMs >= CHANNEL_STALE_THRESHOLD_MS,
    summary:
      `${freshestItemName} zuletzt vor ${Math.round(ageMs / 60000)} Min aktualisiert` +
      (missingItems > 0 ? ` | fehlende Watchdog-Items: ${missingItems}` : '')
  };
}

function isWithinPostRecoveryGrace() {
  const state = readState();
  if (!state.lastTransitionAt) {
    return false;
  }

  const lastTransitionMs = Date.parse(state.lastTransitionAt);
  if (Number.isNaN(lastTransitionMs)) {
    return false;
  }

  return Date.now() - lastTransitionMs < POST_RECOVERY_GRACE_MS;
}

function copyConfigurationMap(rawThing) {
  const copy = new HashMap();
  const configuration = rawThing.getConfiguration();
  if (configuration === null) {
    return copy;
  }

  const properties = configuration.getProperties();
  if (properties === null) {
    return copy;
  }

  const iterator = properties.entrySet().iterator();
  while (iterator.hasNext()) {
    const entry = iterator.next();
    copy.put(String(entry.getKey()), entry.getValue());
  }

  return copy;
}

function rebuildAccountBridge(rawThing) {
  return BridgeBuilder
    .create(rawThing.getThingTypeUID(), rawThing.getUID())
    .withLabel(rawThing.getLabel())
    .withConfiguration(rawThing.getConfiguration())
    .withProperties(rawThing.getProperties())
    .build();
}

function resaveThingViaRegistryUpdate(thing) {
  const thingRegistry = getThingRegistry();
  if (thingRegistry === null) {
    throw new Error('ThingRegistry nicht verfuegbar');
  }

  const rebuiltThing = String(thing.uid) === ACCOUNT_UID
    ? rebuildAccountBridge(thing.rawThing)
    : ThingBuilder.create(thing.rawThing).build();
  thingRegistry.update(rebuiltThing);
}

function resaveThingViaConfigurationUpdate(thing) {
  const thingRegistry = getThingRegistry();
  if (thingRegistry === null) {
    throw new Error('ThingRegistry nicht verfuegbar');
  }

  thingRegistry.updateConfiguration(
    new ThingUID(String(thing.uid)),
    copyConfigurationMap(thing.rawThing)
  );
}

function resaveThing(thing, label) {
  if (thing === null) {
    throw new Error(`${label} nicht gefunden`);
  }

  try {
    resaveThingViaRegistryUpdate(thing);
    appendDebug(`${label} wurde per ThingRegistry.update() neu gespeichert`);
  } catch (registryError) {
    appendDebug(
      `${label} ThingRegistry.update() fehlgeschlagen, versuche updateConfiguration(): ` +
      `${formatError(registryError)}`
    );
    resaveThingViaConfigurationUpdate(thing);
    appendDebug(`${label} wurde per ThingRegistry.updateConfiguration() neu gespeichert`);
  }
}

function formatThingSnapshot(snapshot) {
  const suffix = snapshot.statusInfo ? ` | ${snapshot.statusInfo}` : '';
  return `${snapshot.label} (${snapshot.uid}) = ${snapshot.status}${suffix}`;
}

function isOnlineSnapshot(snapshot) {
  return snapshot.status === 'ONLINE';
}

function isDisabledSnapshot(snapshot) {
  return snapshot.status === 'UNINITIALIZED' && snapshot.statusInfo.includes('DISABLED');
}

function getCurrentSnapshots() {
  return {
    account: getThingSnapshot(getAccountThing()),
    vacuum: getThingSnapshot(getVacuumThing())
  };
}

function areBothOnline(accountSnapshot, vacuumSnapshot) {
  return isOnlineSnapshot(accountSnapshot) && isOnlineSnapshot(vacuumSnapshot);
}

function shouldRecover(accountSnapshot, vacuumSnapshot) {
  if (areBothOnline(accountSnapshot, vacuumSnapshot)) {
    if (isWithinPostRecoveryGrace()) {
      return false;
    }

    return getChannelWatchdogStatus().stale;
  }

  if (!recoveryInProgress && isDisabledSnapshot(accountSnapshot) && isDisabledSnapshot(vacuumSnapshot)) {
    const state = readState();
    return state.pendingOnlineNotice === true;
  }

  return true;
}

function enableThingIfDisabled(thing, label) {
  if (thing === null) {
    throw new Error(`${label} nicht gefunden`);
  }

  if (!isDisabledSnapshot(getThingSnapshot(thing))) {
    return;
  }

  thing.setEnabled(true);
  appendDebug(`${label} wurde zuerst wieder aktiviert`);
}

function resetRecoveryState() {
  recoveryInProgress = false;
  recoveryStartedAtMs = 0;
  activeRecoveryReason = '';
  activeRecoveryNeedsChannelRefresh = false;
  clearRecoveryTimers();
}

function sendSuccessTelegram(triggerReason, accountSnapshot, vacuumSnapshot) {
  sendTelegram(
    `Roborock wieder sauber online.\n` +
    `Grund: ${triggerReason}\n` +
    `${formatThingSnapshot(accountSnapshot)}\n` +
    `${formatThingSnapshot(vacuumSnapshot)}`
  );
}

function sendFailureTelegram(triggerReason, accountSnapshot, vacuumSnapshot) {
  sendTelegram(
    `Roborock Auto-Recovery fehlgeschlagen.\n` +
    `Grund: ${triggerReason}\n` +
    `${formatThingSnapshot(accountSnapshot)}\n` +
    `${formatThingSnapshot(vacuumSnapshot)}`
  );
}

function handleAuthError(triggerReason) {
  const snapshots = getCurrentSnapshots();
  const manualAction = usesFileBasedRoborockThings()
    ? 'Bitte RoboCock.things mit einem frischen 2FA-Code speichern.'
    : 'Bitte das Thing \'Account\' im UI neu speichern und den frischen 2FA-Code aus der E-Mail eintragen.';
  const reason =
    `${triggerReason} | Roborock Cloud-Token ungueltig (API-Code 2010). ` +
    manualAction;

  appendDebug(
    `Auto-Recovery gestoppt wegen Auth-Fehler: ${formatThingSnapshot(snapshots.account)} | ` +
    `${formatThingSnapshot(snapshots.vacuum)}`
  );
  sendTelegram(
    `Roborock Auto-Recovery braucht manuelle Anmeldung.\n` +
    `Grund: ${reason}\n` +
    `${formatThingSnapshot(snapshots.account)}\n` +
    `${formatThingSnapshot(snapshots.vacuum)}`
  );
  markPendingOnlineNotice(reason);
  cooldownUntilMs = Date.now() + AUTH_ERROR_COOLDOWN_MS;
  resetRecoveryState();
}

function notifyIfRecovered(source) {
  const state = readState();
  if (!state.pendingOnlineNotice) {
    return;
  }

  const snapshots = getCurrentSnapshots();
  if (!areBothOnline(snapshots.account, snapshots.vacuum)) {
    return;
  }

  if (pendingNoticeNeedsChannelRefresh(state)) {
    const watchdogStatus = getChannelWatchdogStatus();
    if (watchdogStatus.stale) {
      return;
    }
  }

  if (recoveryInProgress && activeRecoveryNeedsChannelRefresh) {
    const watchdogStatus = getChannelWatchdogStatus();
    if (watchdogStatus.stale) {
      return;
    }
  }

  const reason = state.lastReason || `Recovery erkannt via ${source}`;
  appendDebug(
    `Beide Things wieder online via ${source}: ${formatThingSnapshot(snapshots.account)} | ` +
    `${formatThingSnapshot(snapshots.vacuum)}`
  );
  sendSuccessTelegram(reason, snapshots.account, snapshots.vacuum);
  clearPendingOnlineNotice();
  resetRecoveryState();
}

function finishRecovery(successful, reasonOverride) {
  const snapshots = getCurrentSnapshots();
  const triggerReason = reasonOverride || activeRecoveryReason || 'Unbekannt';

  if (successful) {
    appendDebug(
      `Auto-Recovery erfolgreich: ${formatThingSnapshot(snapshots.account)} | ` +
      `${formatThingSnapshot(snapshots.vacuum)}`
    );
    sendSuccessTelegram(triggerReason, snapshots.account, snapshots.vacuum);
    clearPendingOnlineNotice();
  } else {
    appendDebug(
      `Auto-Recovery fehlgeschlagen: ${formatThingSnapshot(snapshots.account)} | ` +
      `${formatThingSnapshot(snapshots.vacuum)}`
    );
    sendFailureTelegram(triggerReason, snapshots.account, snapshots.vacuum);
    markPendingOnlineNotice(triggerReason);
  }

  resetRecoveryState();
}

function checkRecoveryProgress(source) {
  if (!recoveryInProgress) {
    notifyIfRecovered(source);
    return;
  }

  const snapshots = getCurrentSnapshots();
  const watchdogStatus = getChannelWatchdogStatus();
  appendDebug(
    `Recovery-Check via ${source}: ${formatThingSnapshot(snapshots.account)} | ` +
    `${formatThingSnapshot(snapshots.vacuum)}`
  );

  if (
    areBothOnline(snapshots.account, snapshots.vacuum) &&
    (!activeRecoveryNeedsChannelRefresh || !watchdogStatus.stale)
  ) {
    finishRecovery(true);
    return;
  }

  if (Date.now() - recoveryStartedAtMs >= RECOVERY_TIMEOUT_MS) {
    finishRecovery(false, `${activeRecoveryReason} | Timeout nach ${Math.round(RECOVERY_TIMEOUT_MS / 60000)} Min`);
  }
}

function startRecovery(triggerReason) {
  if (recoveryInProgress) {
    appendDebug(`Recovery laeuft bereits, neuer Ausloeser wird ignoriert: ${triggerReason}`);
    return;
  }

  const now = Date.now();
  if (now < cooldownUntilMs) {
    appendDebug(`Recovery innerhalb Cooldown unterdrueckt: ${triggerReason}`);
    notifyIfRecovered('cooldown');
    return;
  }

  const snapshots = getCurrentSnapshots();
  const watchdogStatus = getChannelWatchdogStatus();
  const authError = getRecentAuthError();
  let effectiveTriggerReason = triggerReason;

  if (authError !== null) {
    handleAuthError(triggerReason);
    return;
  }

  if (areBothOnline(snapshots.account, snapshots.vacuum) && watchdogStatus.stale) {
    effectiveTriggerReason =
      `${triggerReason} | Thing online, aber Channel-Updates stale: ${watchdogStatus.summary}`;
  }

  if (!shouldRecover(snapshots.account, snapshots.vacuum)) {
    appendDebug('Roborock ist bereits online oder bewusst deaktiviert, kein Recovery noetig');
    notifyIfRecovered('already-online');
    return;
  }

  const accountThing = getAccountThing();
  const vacuumThing = getVacuumThing();
  if (accountThing === null || vacuumThing === null) {
    appendDebug(
      `Roborock-Thing nicht gefunden: ${formatThingSnapshot(snapshots.account)} | ` +
      `${formatThingSnapshot(snapshots.vacuum)}`
    );
    sendTelegram(
      `Roborock Auto-Recovery konnte nicht starten.\n` +
      `Grund: ${triggerReason}\n` +
      `${formatThingSnapshot(snapshots.account)}\n` +
      `${formatThingSnapshot(snapshots.vacuum)}`
    );
    markPendingOnlineNotice(triggerReason);
    return;
  }

  recoveryInProgress = true;
  recoveryStartedAtMs = now;
  activeRecoveryReason = effectiveTriggerReason;
  activeRecoveryNeedsChannelRefresh = areBothOnline(snapshots.account, snapshots.vacuum) && watchdogStatus.stale;
  cooldownUntilMs = now + COOLDOWN_MS;
  clearRecoveryTimers();
  markPendingOnlineNotice(effectiveTriggerReason);

  appendDebug(
    `Starte Auto-Recovery: ${effectiveTriggerReason} | ` +
    `${formatThingSnapshot(snapshots.account)} | ${formatThingSnapshot(snapshots.vacuum)}`
  );
  sendTelegram(
    `Roborock Verbindung verloren. Starte Auto-Recovery.\n` +
    `Grund: ${effectiveTriggerReason}\n` +
    `${formatThingSnapshot(snapshots.account)}\n` +
    `${formatThingSnapshot(snapshots.vacuum)}`
  );

  if (usesFileBasedRoborockThings()) {
    enableAccountTimer = setTimeout(() => {
      try {
        touchRoborockThingsFile();
      } catch (e) {
        const details = formatError(e);
        appendDebug(`Fehler beim Reload der RoboCock.things: ${details}`);
        sendTelegram(`Roborock Auto-Recovery Fehler beim Reload der RoboCock.things: ${details}`);
        markPendingOnlineNotice(activeRecoveryReason || triggerReason);
        resetRecoveryState();
      }
    }, ACCOUNT_RESAVE_DELAY_MS);

    enableVacuumTimer = setTimeout(() => {
      try {
        checkRecoveryProgress('thingsFileTouchTimer');
      } catch (e) {
        const details = formatError(e);
        appendDebug(`Fehler beim Recovery-Check nach File-Reload: ${details}`);
        sendTelegram(`Roborock Auto-Recovery Fehler nach File-Reload: ${details}`);
        markPendingOnlineNotice(activeRecoveryReason || triggerReason);
        resetRecoveryState();
      }
    }, ACCOUNT_RESAVE_DELAY_MS + ACCOUNT_TO_VACUUM_RESAVE_DELAY_MS);
    return;
  }

  enableAccountTimer = setTimeout(() => {
    try {
      const refreshedAccountThing = getAccountThing();
      enableThingIfDisabled(refreshedAccountThing, 'Account');
      resaveThing(refreshedAccountThing, 'Account');
    } catch (e) {
      const details = formatError(e);
      appendDebug(`Fehler beim Resave des Accounts: ${details}`);
      sendTelegram(`Roborock Auto-Recovery Fehler beim Resave des Accounts: ${details}`);
      markPendingOnlineNotice(activeRecoveryReason || triggerReason);
      resetRecoveryState();
    }
  }, ACCOUNT_RESAVE_DELAY_MS);

  enableVacuumTimer = setTimeout(() => {
    try {
      const refreshedVacuumThing = getVacuumThing();
      enableThingIfDisabled(refreshedVacuumThing, 'Vacuum');
      resaveThing(refreshedVacuumThing, 'Vacuum');
      checkRecoveryProgress('vacuumResaveTimer');
    } catch (e) {
      const details = formatError(e);
      appendDebug(`Fehler beim Resave des Vacuums: ${details}`);
      sendTelegram(`Roborock Auto-Recovery Fehler beim Resave des Vacuums: ${details}`);
      markPendingOnlineNotice(activeRecoveryReason || triggerReason);
      resetRecoveryState();
    }
  }, ACCOUNT_RESAVE_DELAY_MS + ACCOUNT_TO_VACUUM_RESAVE_DELAY_MS);
}

rules.JSRule({
  name: 'Roborock - Auto Recovery',
  description: 'Initialisiert Roborock bei OFFLINE oder UNKNOWN neu und sendet Telegram.',
  triggers: [
    triggers.SystemStartlevelTrigger(100),
    triggers.GenericCronTrigger(PERIODIC_CHECK_CRON)
  ],
  execute: event => {
    try {
      const triggerType = String(event.triggerType || '');

      if (triggerType === 'SystemStartlevelTrigger') {
        startupCheckTimer = clearTimer(startupCheckTimer);
        startupCheckTimer = setTimeout(() => startRecovery('Startup-Check'), STARTUP_DELAY_MS);
        appendDebug('Startup-Check wurde geplant');
        return;
      }

      notifyIfRecovered('periodic');

      if (recoveryInProgress) {
        checkRecoveryProgress('periodic');
        return;
      }

      startRecovery('Periodischer Check');
    } catch (e) {
      const details = formatError(e);
      appendDebug(`Regel Roborock - Auto Recovery fehlgeschlagen: ${details}`);
      sendTelegram(`Roborock Auto-Recovery Fehler: ${details}`);
      resetRecoveryState();
    }
  }
});
