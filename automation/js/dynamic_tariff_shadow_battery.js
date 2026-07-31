/*
===============================================================================
Datei: dynamic_tariff_shadow_battery.js
Zweck: Dynamischen Stromtarif ohne Login abrufen und 30-kWh-Schattenakku simulieren
===============================================================================
*/

const { rules, triggers, items, actions, log } = require('openhab');

const URL = Java.type('java.net.URL');
const Scanner = Java.type('java.util.Scanner');
const ZonedDateTime = Java.type('java.time.ZonedDateTime');
const Instant = Java.type('java.time.Instant');
const ZoneId = Java.type('java.time.ZoneId');
const DateTimeFormatter = Java.type('java.time.format.DateTimeFormatter');

const logger = log('dynamic-tariff-shadow');
const systemZone = ZoneId.systemDefault();
const stampFormatter = DateTimeFormatter.ofPattern('yyyy-MM-dd HH:mm:ss');
const dayFormatter = DateTimeFormatter.ofPattern('yyyy-MM-dd');
const hourFormatter = DateTimeFormatter.ofPattern('dd.MM HH:mm');

const SOURCE_AWATTAR_DE = 'AWATTAR_DE';
const SOURCE_AWATTAR_AT = 'AWATTAR_AT';
const SOURCE_MANUAL = 'MANUAL';
const DEFAULT_API_URLS = {
  [SOURCE_AWATTAR_DE]: 'https://api.awattar.de/v1/marketdata',
  [SOURCE_AWATTAR_AT]: 'https://api.awattar.at/v1/marketdata'
};
const TELEGRAM_THING_UID = 'telegram:telegramBot:Telegram_Bot';
const TARIFF_DISPLAY_HOURS = 24;
const TARIFF_CONTROL_HOURS = 12;
const WEATHER_STALE_LIMIT_MS = 6 * 3600000;
const FORECAST_STALE_LIMIT_MS = 8 * 3600000;
const SAVINGS_LOGIC_VERSION = '2026-07-22-fixpreis-import-only-v2';
const SOLAR_BRIDGE_MAX_HOURS = 2.0;
const SOLAR_PRIORITY_MARGIN_HOURS = 1.5;
const LOAD_PROFILE_CACHE_MS = 15 * 60000;
const DECISION_TELEGRAM_MIN_INTERVAL_MS = 20 * 60000;

const WEATHER_FRESHNESS_ITEMS = [
  'Weather_Today_Sunrise',
  'Weather_Today_Sunset',
  'Weather_Tomorrow_Sunrise',
  'Weather_Tomorrow_Sunset',
  'Weather_Forecast3h_Time',
  'Weather_Forecast3h_Cond',
  'Weather_Forecast3h_Clouds',
  'Weather_Forecast3h_PrecipProb',
  'Weather_Forecast6h_Time',
  'Weather_Forecast6h_Cond',
  'Weather_Forecast9h_Time',
  'Weather_Forecast9h_Cond',
  'Weather_Tomorrow_Clouds',
  'Weather_Tomorrow_PrecipProb',
  'Weather_Tomorrow_Rain',
  'Weather_Tomorrow_Snow',
  'Weather_Tomorrow_Condition',
  'Sonnenaufgang',
  'Sonnenuntergang'
];

const FORECAST_FRESHNESS_ITEMS = [
  'Forecast_Energy_Today',
  'Forecast_Energy_Remain',
  'Forecast_Energy_Tomorrow'
];

let tariffCache = [];
let lastSimulationMs = null;
let lastWeatherUpdateMs = 0;
let lastForecastUpdateMs = 0;
let weatherStaleAlarmActive = false;
let forecastStaleAlarmActive = false;
let lastWeatherSignature = '';
let lastForecastSignature = '';
let lastDecisionTelegramMode = '';
let lastDecisionTelegramReason = '';
let lastDecisionTelegramMs = 0;
const loadProfileCache = new Map();

function getItem(name) {
  try {
    return items.getItem(name);
  } catch (e) {
    logger.warn(`Item fehlt: ${name}`);
    return null;
  }
}

function rawState(name) {
  const item = getItem(name);
  if (!item) return '';
  return String(item.state ?? '').trim();
}

function isUnset(value) {
  return value === '' || value === 'NULL' || value === 'UNDEF';
}

function textState(name, fallback = '') {
  const value = rawState(name);
  return isUnset(value) ? fallback : value;
}

function numberState(name, fallback = null) {
  const raw = rawState(name);
  if (isUnset(raw)) return fallback;

  const parsed = Number(raw.replace(',', '.').replace(/[^\d.+-]/g, ''));
  return Number.isFinite(parsed) ? parsed : fallback;
}

function switchState(name, fallback = false) {
  const raw = textState(name, fallback ? 'ON' : 'OFF').toUpperCase();
  return raw === 'ON';
}

function round(value, digits = 0) {
  const factor = Math.pow(10, digits);
  return Math.round(value * factor) / factor;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function sendNumber(name, value, digits = 0) {
  if (!Number.isFinite(value)) return;

  const item = getItem(name);
  if (!item) return;

  item.sendCommandIfDifferent(round(value, digits));
}

function sendText(name, value) {
  const item = getItem(name);
  if (!item) return;

  item.sendCommandIfDifferent(String(value ?? ''));
}

function sendSwitch(name, enabled) {
  const item = getItem(name);
  if (!item) return;

  item.sendCommandIfDifferent(enabled ? 'ON' : 'OFF');
}

function sendDateTime(name, epochMs) {
  if (!Number.isFinite(epochMs)) return;

  const item = getItem(name);
  if (!item) return;

  item.sendCommandIfDifferent(Instant.ofEpochMilli(epochMs).atZone(systemZone).toString());
}

function freshnessSignature(itemNames) {
  return itemNames.map(name => `${name}=${rawState(name)}`).join('|');
}

function ensureDefaultNumber(name, defaultValue, digits = 0) {
  if (numberState(name, null) === null) {
    sendNumber(name, defaultValue, digits);
  }
}

function ensureDefaultText(name, defaultValue) {
  if (isUnset(rawState(name))) {
    sendText(name, defaultValue);
  }
}

function ensureDefaultSwitch(name, defaultValue) {
  if (isUnset(rawState(name))) {
    sendSwitch(name, defaultValue);
  }
}

function zdtNow() {
  return ZonedDateTime.now(systemZone);
}

function dayKeyNow() {
  return zdtNow().format(dayFormatter);
}

function stampNow() {
  return zdtNow().format(stampFormatter);
}

function formatHour(epochMs) {
  return Instant.ofEpochMilli(epochMs).atZone(systemZone).format(hourFormatter);
}

function formatReasonHour(epochMs) {
  if (!Number.isFinite(epochMs)) return 'unbekannt';
  return formatHour(epochMs);
}

function quantile(values, q) {
  if (!values.length) return null;
  const sorted = values.slice().sort((a, b) => a - b);
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;

  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

function incrementNumber(name, delta, digits = 4) {
  if (!Number.isFinite(delta) || Math.abs(delta) < 1e-9) return;
  const current = numberState(name, 0);
  sendNumber(name, current + delta, digits);
}

function sendTelegram(message) {
  try {
    const telegramAction = actions.get('telegram', TELEGRAM_THING_UID);
    if (telegramAction === null) {
      logger.warn(`Telegram Action nicht verfuegbar: ${message}`);
      return;
    }
    telegramAction.sendTelegram(message);
  } catch (e) {
    logger.warn(`Telegram Versand fehlgeschlagen: ${e}`);
  }
}

function resetDailyCounters() {
  [
    'ShadowBattery_BaselineImportToday_kWh',
    'ShadowBattery_BaselineExportToday_kWh',
    'ShadowBattery_ShadowImportToday_kWh',
    'ShadowBattery_ShadowExportToday_kWh',
    'ShadowBattery_GridChargeToday_kWh',
    'ShadowBattery_PVChargeToday_kWh',
    'ShadowBattery_DischargeToday_kWh',
    'ShadowBattery_BaselineCostToday_EUR',
    'ShadowBattery_ShadowCostToday_EUR',
    'ShadowBattery_SavingsToday_EUR'
  ].forEach(name => sendNumber(name, 0, 4));

  sendText('ShadowBattery_Internal_DayKey', dayKeyNow());
}

function ensureSavingsLogicVersion() {
  const storedVersion = textState('ShadowBattery_Internal_SavingsVersion', '');
  if (storedVersion === SAVINGS_LOGIC_VERSION) return;

  sendNumber('ShadowBattery_SavingsToday_EUR', 0, 4);
  sendNumber('ShadowBattery_SavingsTotal_EUR', 0, 4);
  sendText('ShadowBattery_Internal_SavingsVersion', SAVINGS_LOGIC_VERSION);
  logger.info(`Ersparniszaehler auf neue Logik umgestellt: ${SAVINGS_LOGIC_VERSION}`);
}

function resetDailyCountersIfNeeded() {
  const today = dayKeyNow();
  const stored = textState('ShadowBattery_Internal_DayKey', '');

  if (stored !== today) {
    resetDailyCounters();
  }
}

function touchWeatherUpdate(updateMs = Date.now()) {
  lastWeatherUpdateMs = updateMs;
  sendDateTime('ShadowBattery_WeatherLastUpdate', updateMs);
}

function touchForecastUpdate(updateMs = Date.now()) {
  lastForecastUpdateMs = updateMs;
  sendDateTime('ShadowBattery_ForecastLastUpdate', updateMs);
}

function syncWeatherFreshness(updateMs = Date.now()) {
  const signature = freshnessSignature(WEATHER_FRESHNESS_ITEMS);
  if (!lastWeatherSignature) {
    lastWeatherSignature = signature;
    if (lastWeatherUpdateMs <= 0) touchWeatherUpdate(updateMs);
    return;
  }
  if (signature !== lastWeatherSignature) {
    lastWeatherSignature = signature;
    touchWeatherUpdate(updateMs);
  }
}

function syncForecastFreshness(updateMs = Date.now()) {
  const signature = freshnessSignature(FORECAST_FRESHNESS_ITEMS);
  if (!lastForecastSignature) {
    lastForecastSignature = signature;
    if (lastForecastUpdateMs <= 0) touchForecastUpdate(updateMs);
    return;
  }
  if (signature !== lastForecastSignature) {
    lastForecastSignature = signature;
    touchForecastUpdate(updateMs);
  }
}

function ensureFreshnessDefaults() {
  const nowMs = Date.now();
  const storedWeatherMs = dateStateMs('ShadowBattery_WeatherLastUpdate', null);
  const storedForecastMs = dateStateMs('ShadowBattery_ForecastLastUpdate', null);

  if (lastWeatherUpdateMs <= 0) {
    lastWeatherUpdateMs = storedWeatherMs !== null ? storedWeatherMs : nowMs;
  }
  if (lastForecastUpdateMs <= 0) {
    lastForecastUpdateMs = storedForecastMs !== null ? storedForecastMs : nowMs;
  }

  weatherStaleAlarmActive = switchState('ShadowBattery_WeatherStaleAlarmActive', weatherStaleAlarmActive);
  forecastStaleAlarmActive = switchState('ShadowBattery_ForecastStaleAlarmActive', forecastStaleAlarmActive);

  if (!lastWeatherSignature) lastWeatherSignature = freshnessSignature(WEATHER_FRESHNESS_ITEMS);
  if (!lastForecastSignature) lastForecastSignature = freshnessSignature(FORECAST_FRESHNESS_ITEMS);

  sendDateTime('ShadowBattery_WeatherLastUpdate', lastWeatherUpdateMs);
  sendDateTime('ShadowBattery_ForecastLastUpdate', lastForecastUpdateMs);
}

function staleStatus(nowMs = Date.now()) {
  ensureFreshnessDefaults();

  const weatherAgeMs = nowMs - lastWeatherUpdateMs;
  const forecastAgeMs = nowMs - lastForecastUpdateMs;

  return {
    weatherStale: weatherAgeMs > WEATHER_STALE_LIMIT_MS,
    forecastStale: forecastAgeMs > FORECAST_STALE_LIMIT_MS,
    weatherAgeHours: round(weatherAgeMs / 3600000, 1),
    forecastAgeHours: round(forecastAgeMs / 3600000, 1)
  };
}

function shouldSendDecisionTelegram(mode, reason, nowMs = Date.now()) {
  const interestingModes = new Set([
    'BILLIG-VOLLADEN',
    'BILLIG-BRUECKE',
    'GRID-CHARGE'
  ]);

  if (!interestingModes.has(mode)) return false;

  const modeChanged = mode !== lastDecisionTelegramMode;
  const reasonChanged = reason !== lastDecisionTelegramReason;
  if (modeChanged) return true;
  if (!reasonChanged) return false;

  return nowMs - lastDecisionTelegramMs >= DECISION_TELEGRAM_MIN_INTERVAL_MS;
}

function notifyDecisionIfNeeded(mode, reason, nowMs = Date.now()) {
  if (!shouldSendDecisionTelegram(mode, reason, nowMs)) return;

  const message = `Schattenakku Entscheidung:\nModus: ${mode}\n${reason}`;
  sendTelegram(message);
  logger.info(`Entscheidungs-Telegram gesendet: ${mode} | ${reason}`);
  lastDecisionTelegramMode = mode;
  lastDecisionTelegramReason = reason;
  lastDecisionTelegramMs = nowMs;
}

function monitorDataFreshness() {
  const status = staleStatus();

  if (status.weatherStale && !weatherStaleAlarmActive) {
    weatherStaleAlarmActive = true;
    sendSwitch('ShadowBattery_WeatherStaleAlarmActive', true);
    sendTelegram(`Warnung Schattenakku: Wetterdaten stehen seit ${status.weatherAgeHours} h. Fallback aktiv, Wetterkorrektur ist deaktiviert.`);
  } else if (!status.weatherStale && weatherStaleAlarmActive) {
    weatherStaleAlarmActive = false;
    sendSwitch('ShadowBattery_WeatherStaleAlarmActive', false);
    sendTelegram('Entwarnung Schattenakku: Wetterdaten werden wieder aktualisiert. Wetterkorrektur ist wieder aktiv.');
  }

  if (status.forecastStale && !forecastStaleAlarmActive) {
    forecastStaleAlarmActive = true;
    sendSwitch('ShadowBattery_ForecastStaleAlarmActive', true);
    sendTelegram(`Warnung Schattenakku: PV-Forecast steht seit ${status.forecastAgeHours} h. Konservativer Fallback aktiv, Ziel-SOC wird defensiv gesetzt.`);
  } else if (!status.forecastStale && forecastStaleAlarmActive) {
    forecastStaleAlarmActive = false;
    sendSwitch('ShadowBattery_ForecastStaleAlarmActive', false);
    sendTelegram('Entwarnung Schattenakku: PV-Forecast wird wieder aktualisiert. Normale Ladeplanung ist wieder aktiv.');
  }

  let freshnessText = 'OK';
  if (status.weatherStale && status.forecastStale) {
    freshnessText = `WEATHER+PV STALE | Wetter ${status.weatherAgeHours} h | PV ${status.forecastAgeHours} h`;
  } else if (status.weatherStale) {
    freshnessText = `WEATHER STALE | ${status.weatherAgeHours} h`;
  } else if (status.forecastStale) {
    freshnessText = `PV STALE | ${status.forecastAgeHours} h`;
  }
  sendText('ShadowBattery_DataFreshness', freshnessText);

  return status;
}

function ensureDefaults() {
  ensureFreshnessDefaults();
  ensureSavingsLogicVersion();
  ensureDefaultSwitch('ShadowBattery_Enabled', true);
  ensureDefaultSwitch('ShadowBattery_GridCharge_Enabled', true);
  ensureDefaultSwitch('ShadowTariff_AutoRefresh', true);

  ensureDefaultText('ShadowTariff_Source', SOURCE_AWATTAR_DE);
  ensureDefaultText('ShadowTariff_ApiUrl', DEFAULT_API_URLS[SOURCE_AWATTAR_DE]);
  ensureDefaultText('ShadowTariff_Status', 'INIT');
  ensureDefaultText('ShadowTariff_CurrentBand', 'UNKNOWN');
  ensureDefaultText('ShadowTariff_NextCheapWindow', 'warte auf Preise');
  ensureDefaultText('ShadowBattery_Mode', 'INIT');
  ensureDefaultText('ShadowBattery_DataFreshness', 'INIT');
  ensureDefaultSwitch('ShadowBattery_WeatherStaleAlarmActive', false);
  ensureDefaultSwitch('ShadowBattery_ForecastStaleAlarmActive', false);

  ensureDefaultNumber('ShadowTariff_FixedImport_Ct', 30.0, 2);
  ensureDefaultNumber('ShadowTariff_Markup_Ct', 16.0, 2);
  ensureDefaultNumber('ShadowTariff_VAT_Pct', 19.0, 0);
  ensureDefaultNumber('ShadowTariff_FeedIn_Ct', 8.0, 2);
  ensureDefaultNumber('ShadowTariff_ManualImport_Ct', 30.0, 2);

  ensureDefaultNumber('ShadowBattery_Capacity_kWh', 30.0, 1);
  ensureDefaultNumber('ShadowBattery_MinSOC_Pct', 10.0, 0);
  ensureDefaultNumber('ShadowBattery_TargetSOC_Pct', 60.0, 0);
  ensureDefaultNumber('ShadowBattery_MaxCharge_W', 5000.0, 0);
  ensureDefaultNumber('ShadowBattery_MaxDischarge_W', 5000.0, 0);
  ensureDefaultNumber('ShadowBattery_RoundtripEff_Pct', 90.0, 0);
  ensureDefaultNumber('ShadowBattery_PriceSpreadTrigger_Ct', 8.0, 1);

  const capacity = numberState('ShadowBattery_Capacity_kWh', 30.0);
  const liveSoc = numberState('SunnyIsland_Battery_SOC', 50.0);
  ensureDefaultNumber('ShadowBattery_SOC_Pct', liveSoc, 1);
  ensureDefaultNumber('ShadowBattery_Energy_kWh', capacity * liveSoc / 100, 2);

  ensureDefaultText('ShadowBattery_Internal_DayKey', dayKeyNow());
  ensureDefaultText('ShadowBattery_Internal_SavingsVersion', SAVINGS_LOGIC_VERSION);
  resetDailyCountersIfNeeded();
}

function httpGet(url) {
  let connection = null;
  let scanner = null;

  try {
    connection = new URL(url).openConnection();
    connection.setConnectTimeout(10000);
    connection.setReadTimeout(10000);
    connection.setRequestProperty('Accept', 'application/json');
    scanner = new Scanner(connection.getInputStream(), 'UTF-8').useDelimiter('\\A');
    return scanner.hasNext() ? scanner.next() : '';
  } finally {
    if (scanner !== null) scanner.close();
    if (connection !== null && connection.disconnect) connection.disconnect();
  }
}

function buildAwattarUrl(baseUrl) {
  const start = zdtNow().withHour(0).withMinute(0).withSecond(0).withNano(0).minusHours(1);
  const end = start.plusHours(48);
  return `${baseUrl}?start=${start.toInstant().toEpochMilli()}&end=${end.toInstant().toEpochMilli()}`;
}

function importPriceFromSpot(spotCt) {
  const markupCt = numberState('ShadowTariff_Markup_Ct', 16.0);
  const vatPct = numberState('ShadowTariff_VAT_Pct', 19.0);
  return (spotCt + markupCt) * (1 + vatPct / 100);
}

function normalizeTariffs(payload) {
  const data = Array.isArray(payload.data) ? payload.data : [];

  return data
    .map(entry => {
      const spotCt = Number(entry.marketprice) / 10.0;
      if (!Number.isFinite(spotCt)) return null;

      const startMs = Number(entry.start_timestamp);
      const endMs = Number(entry.end_timestamp);
      if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return null;

      return {
        startMs,
        endMs,
        spotCt,
        importCt: importPriceFromSpot(spotCt)
      };
    })
    .filter(entry => entry !== null)
    .sort((a, b) => a.startMs - b.startMs);
}

function findCurrentTariff(nowMs) {
  return tariffCache.find(entry => nowMs >= entry.startMs && nowMs < entry.endMs) || null;
}

function nextTariffs(nowMs, hours) {
  const endMs = nowMs + hours * 3600000;
  return tariffCache.filter(entry => entry.endMs > nowMs && entry.startMs < endMs);
}

function tariffSlotsBetween(startMs, endMs) {
  if (endMs <= startMs) return [];

  return tariffCache
    .filter(entry => entry.endMs > startMs && entry.startMs < endMs)
    .map(entry => {
      const overlapStartMs = Math.max(startMs, entry.startMs);
      const overlapEndMs = Math.min(endMs, entry.endMs);
      const durationHours = Math.max(0, overlapEndMs - overlapStartMs) / 3600000;

      return {
        startMs: entry.startMs,
        endMs: entry.endMs,
        overlapStartMs,
        overlapEndMs,
        durationHours,
        importCt: entry.importCt
      };
    })
    .filter(entry => entry.durationHours > 0);
}

function buildCheapWindowSummary(upcoming, cheapThreshold) {
  const cheap = upcoming
    .filter(entry => entry.importCt <= cheapThreshold)
    .slice(0, 4)
    .map(entry => `${formatHour(entry.startMs)} ${entry.importCt.toFixed(1)} ct`);

  if (!cheap.length) return 'keine Stunden unter Fixpreis - 2 ct';
  return cheap.join(' | ');
}

function currentTariffContext() {
  const nowMs = Date.now();
  const source = textState('ShadowTariff_Source', SOURCE_AWATTAR_DE).toUpperCase();
  const fixedImportCt = numberState('ShadowTariff_FixedImport_Ct', 30.0);
  const manualImportCt = numberState('ShadowTariff_ManualImport_Ct', fixedImportCt);

  if (source === SOURCE_MANUAL) {
    sendNumber('ShadowTariff_SpotCurrent_Ct', 0, 2);
    sendNumber('ShadowTariff_CurrentImport_Ct', manualImportCt, 2);
    sendNumber('ShadowTariff_MinNext12h_Ct', manualImportCt, 2);
    sendNumber('ShadowTariff_MaxNext12h_Ct', manualImportCt, 2);
    sendNumber('ShadowTariff_AvgNext12h_Ct', manualImportCt, 2);
    sendText('ShadowTariff_CurrentBand', 'MANUELL');
    sendText('ShadowTariff_NextCheapWindow', 'manueller Preis aktiv');
    return {
      currentImportCt: manualImportCt,
      cheapThreshold: manualImportCt,
      expensiveThreshold: manualImportCt,
      minNext12hCt: manualImportCt,
      maxNext12hCt: manualImportCt,
      avgNext12hCt: manualImportCt,
      hasSchedule: false
    };
  }

  const current = findCurrentTariff(nowMs);
  const upcomingDisplay = nextTariffs(nowMs, TARIFF_DISPLAY_HOURS);
  const upcomingControl = nextTariffs(nowMs, TARIFF_CONTROL_HOURS);

  if (!current || !upcomingDisplay.length || !upcomingControl.length) {
    sendNumber('ShadowTariff_CurrentImport_Ct', fixedImportCt, 2);
    sendText('ShadowTariff_CurrentBand', 'FALLBACK');
    sendText('ShadowTariff_NextCheapWindow', 'Fallback auf Fixpreis');
    return {
      currentImportCt: fixedImportCt,
      cheapThreshold: fixedImportCt,
      expensiveThreshold: fixedImportCt,
      minNext12hCt: fixedImportCt,
      maxNext12hCt: fixedImportCt,
      avgNext12hCt: fixedImportCt,
      hasSchedule: false
    };
  }

  const displayPrices = upcomingDisplay.map(entry => entry.importCt);
  const controlPrices = upcomingControl.map(entry => entry.importCt);
  const minNext12hCt = Math.min(...displayPrices);
  const maxNext12hCt = Math.max(...displayPrices);
  const avgNext12hCt = displayPrices.reduce((sum, value) => sum + value, 0) / displayPrices.length;
  const cheapThreshold = quantile(controlPrices, 0.35);
  const expensiveThreshold = quantile(controlPrices, 0.70);
  const displayCheapThresholdCt = fixedImportCt - 2;
  const displayExpensiveThresholdCt = fixedImportCt + 2;

  let band = 'NORMAL';
  if (current.importCt < displayCheapThresholdCt) band = 'GUENSTIG';
  else if (current.importCt > displayExpensiveThresholdCt) band = 'TEUER';

  sendNumber('ShadowTariff_SpotCurrent_Ct', current.spotCt, 2);
  sendNumber('ShadowTariff_CurrentImport_Ct', current.importCt, 2);
  sendNumber('ShadowTariff_MinNext12h_Ct', minNext12hCt, 2);
  sendNumber('ShadowTariff_MaxNext12h_Ct', maxNext12hCt, 2);
  sendNumber('ShadowTariff_AvgNext12h_Ct', avgNext12hCt, 2);
  sendText('ShadowTariff_CurrentBand', band);
  sendText('ShadowTariff_NextCheapWindow', buildCheapWindowSummary(upcomingDisplay, displayCheapThresholdCt));

  return {
    currentImportCt: current.importCt,
    cheapThreshold,
    expensiveThreshold,
    minNext12hCt,
    maxNext12hCt,
    avgNext12hCt,
    hasSchedule: true
  };
}

function refreshTariffs() {
  ensureDefaults();

  const source = textState('ShadowTariff_Source', SOURCE_AWATTAR_DE).toUpperCase();
  if (source === SOURCE_MANUAL) {
    tariffCache = [];
    sendText('ShadowTariff_Status', 'MANUAL');
    sendText('ShadowTariff_LastRefresh', stampNow());
    currentTariffContext();
    return;
  }

  if (!switchState('ShadowTariff_AutoRefresh', true)) {
    sendText('ShadowTariff_Status', 'AUTOREFRESH AUS');
    currentTariffContext();
    return;
  }

  try {
    const configured = textState('ShadowTariff_ApiUrl', '').trim();
    const apiUrl = configured || DEFAULT_API_URLS[source] || DEFAULT_API_URLS[SOURCE_AWATTAR_DE];
    sendText('ShadowTariff_ApiUrl', apiUrl);

    const response = httpGet(buildAwattarUrl(apiUrl));
    const payload = JSON.parse(response);
    const normalized = normalizeTariffs(payload);

    if (!normalized.length) {
      throw new Error('keine Tarifdaten erhalten');
    }

    tariffCache = normalized;
    sendText('ShadowTariff_Status', `OK ${normalized.length} Slots`);
    sendText('ShadowTariff_LastRefresh', stampNow());
    currentTariffContext();
  } catch (e) {
    logger.error(`Tarifabruf fehlgeschlagen: ${e}`);
    sendText('ShadowTariff_Status', `FEHLER ${String(e).slice(0, 60)}`);
    currentTariffContext();
  }
}

function forecastTomorrowKWh() {
  const tomorrow = numberState('Forecast_Energy_Tomorrow', null);
  if (tomorrow !== null) return tomorrow;

  const today = numberState('Forecast_Energy_Today', null);
  return today !== null ? today : 0;
}

function forecastRemainTodayKWh() {
  return Math.max(numberState('Forecast_Energy_Remain', 0), 0);
}

function weatherAdjustedTomorrowKWh() {
  const freshness = staleStatus();
  if (freshness.weatherStale || freshness.forecastStale) {
    return Math.max(forecastTomorrowKWh(), 0);
  }

  const forecastKWh = Math.max(forecastTomorrowKWh(), 0);
  const cloudsPct = clamp(numberState('Weather_Tomorrow_Clouds', 0), 0, 100);
  const precipPct = clamp(numberState('Weather_Tomorrow_PrecipProb', 0), 0, 100);
  const rainMm = Math.max(numberState('Weather_Tomorrow_Rain', 0), 0);
  const snowMm = Math.max(numberState('Weather_Tomorrow_Snow', 0), 0);
  const condition = textState('Weather_Tomorrow_Condition', '').toLowerCase();

  let factor = 1.0;
  factor -= cloudsPct * 0.0035;
  factor -= precipPct * 0.0020;
  factor -= Math.min(rainMm, 10) * 0.025;
  factor -= Math.min(snowMm, 5) * 0.050;

  if (condition.includes('rain') || condition.includes('regen')) factor -= 0.08;
  if (condition.includes('snow') || condition.includes('schnee')) factor -= 0.12;
  if (condition.includes('storm') || condition.includes('gewitter')) factor -= 0.10;
  if (condition.includes('clear') || condition.includes('klar') || condition.includes('sonn')) factor += 0.03;

  return forecastKWh * clamp(factor, 0.20, 1.05);
}

function dateStateMs(name, fallback = null) {
  const raw = rawState(name);
  if (isUnset(raw)) return fallback;

  const parsedMs = Date.parse(raw);
  if (Number.isFinite(parsedMs)) return parsedMs;

  try {
    return ZonedDateTime.parse(raw).toInstant().toEpochMilli();
  } catch (e) {
    return fallback;
  }
}

function nextSunriseMs(nowMs) {
  const soonMs = nowMs + 15 * 60000;
  const candidates = [];

  const weatherTomorrow = dateStateMs('Weather_Tomorrow_Sunrise', null);
  if (weatherTomorrow !== null && weatherTomorrow > soonMs) candidates.push(weatherTomorrow);

  const weatherToday = dateStateMs('Weather_Today_Sunrise', null);
  if (weatherToday !== null) {
    if (weatherToday > soonMs) candidates.push(weatherToday);
    candidates.push(weatherToday + 24 * 3600000);
  }

  const astroSunrise = dateStateMs('Sonnenaufgang', null);
  if (astroSunrise !== null) {
    if (astroSunrise > soonMs) candidates.push(astroSunrise);
    candidates.push(astroSunrise + 24 * 3600000);
  }

  const valid = candidates.filter(value => Number.isFinite(value) && value > soonMs);
  if (valid.length) return Math.min(...valid);

  return nowMs + 12 * 3600000;
}

function nextSunsetMs(nowMs) {
  const soonMs = nowMs + 15 * 60000;
  const candidates = [];

  const weatherToday = dateStateMs('Weather_Today_Sunset', null);
  if (weatherToday !== null && weatherToday > soonMs) candidates.push(weatherToday);

  const weatherTomorrow = dateStateMs('Weather_Tomorrow_Sunset', null);
  if (weatherTomorrow !== null && weatherTomorrow > soonMs) candidates.push(weatherTomorrow);

  const astroSunset = dateStateMs('Sonnenuntergang', null);
  if (astroSunset !== null) {
    if (astroSunset > soonMs) candidates.push(astroSunset);
    candidates.push(astroSunset + 24 * 3600000);
  }

  const valid = candidates.filter(value => Number.isFinite(value) && value > soonMs);
  if (valid.length) return Math.min(...valid);

  return nowMs + 6 * 3600000;
}

function estimateLoadForAutonomyW(houseW) {
  return clamp(houseW, 400, 2500);
}

function numericValue(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (value.numericState !== undefined && value.numericState !== null) {
    const numeric = Number(value.numericState);
    return Number.isFinite(numeric) ? numeric : null;
  }

  const raw = String(value.state ?? value);
  const parsed = Number(raw.replace(',', '.').replace(/[^\d.+-]/g, ''));
  return Number.isFinite(parsed) ? parsed : null;
}

function average(values) {
  if (!values.length) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function readPersistedNumericValues(itemName, startZdt, endZdt) {
  try {
    const item = getItem(itemName);
    if (!item || !item.persistence || !item.persistence.getAllStatesBetween) return [];

    const persisted = item.persistence.getAllStatesBetween(startZdt, endZdt);
    const values = [];

    for (const entry of persisted) {
      const numeric = numericValue(entry);
      if (numeric !== null) values.push(numeric);
    }

    return values;
  } catch (e) {
    logger.warn(`Persistenz-Lesen fehlgeschlagen fuer ${itemName}: ${e}`);
    return [];
  }
}

function historicalWindowAverageLoadW(itemName, nowMs, targetMs, lookbackDays = 3) {
  const bucketStartMs = Math.floor(nowMs / LOAD_PROFILE_CACHE_MS) * LOAD_PROFILE_CACHE_MS;
  const bucketDurationMinutes = Math.max(15, Math.round((targetMs - nowMs) / 60000));
  const cacheKey = `${itemName}|${bucketStartMs}|${bucketDurationMinutes}|${lookbackDays}`;
  const cached = loadProfileCache.get(cacheKey);
  if (cached && cached.expiresMs > nowMs) {
    return cached.value;
  }

  const startNow = Instant.ofEpochMilli(nowMs).atZone(systemZone);
  const values = [];

  for (let dayOffset = 1; dayOffset <= lookbackDays; dayOffset++) {
    const start = startNow.minusDays(dayOffset);
    const end = start.plusMinutes(bucketDurationMinutes);
    values.push(...readPersistedNumericValues(itemName, start, end));
  }

  const result = average(values);
  loadProfileCache.set(cacheKey, {
    value: result,
    expiresMs: nowMs + LOAD_PROFILE_CACHE_MS
  });
  return result;
}

function estimatePlanningLoadW(nowMs, targetMs, currentHouseW) {
  const historicalMain = historicalWindowAverageLoadW('TotalPowerConsumption', nowMs, targetMs, 3);
  const historicalAlt = historicalWindowAverageLoadW('PowerConsumptionBatIncl', nowMs, targetMs, 3);
  const historical = historicalMain ?? historicalAlt;

  if (historical === null) {
    return estimateLoadForAutonomyW(currentHouseW);
  }

  // Historische Nachtlast als Hauptsignal, aktueller Verbrauch als Feinkorrektur.
  const blended = historical * 0.7 + Math.max(currentHouseW, 0) * 0.3;
  return clamp(blended, 350, 2500);
}

function cheapGridChargeThresholdCt(fixedImportCt) {
  return fixedImportCt - 2;
}

function allowedMorningGridBridgeHours(forecastTomorrowKWh, freshness) {
  if (freshness.weatherStale || freshness.forecastStale) return 0;
  if (forecastTomorrowKWh >= 20) return 2.0;
  if (forecastTomorrowKWh >= 12) return 1.5;
  if (forecastTomorrowKWh >= 8) return 1.0;
  return 0;
}

function conditionPenaltyMinutes(conditionText, weight = 1.0) {
  const condition = String(conditionText || '').toLowerCase();
  let minutes = 0;

  if (condition.includes('storm') || condition.includes('gewitter')) minutes += 25;
  else if (condition.includes('rain') || condition.includes('regen')) minutes += 18;
  else if (condition.includes('snow') || condition.includes('schnee')) minutes += 25;
  else if (condition.includes('cloud') || condition.includes('bew')) minutes += 8;
  else if (condition.includes('clear') || condition.includes('klar') || condition.includes('sonn')) minutes -= 8;

  return minutes * weight;
}

function hourlyForecastSolarPenaltyMinutes(sunriseMs) {
  const specs = [
    {
      timeItem: 'Weather_Forecast3h_Time',
      condItem: 'Weather_Forecast3h_Cond',
      cloudsItem: 'Weather_Forecast3h_Clouds',
      precipItem: 'Weather_Forecast3h_PrecipProb',
      windowHours: 4,
      weight: 1.0
    },
    {
      timeItem: 'Weather_Forecast6h_Time',
      condItem: 'Weather_Forecast6h_Cond',
      windowHours: 7,
      weight: 0.7
    },
    {
      timeItem: 'Weather_Forecast9h_Time',
      condItem: 'Weather_Forecast9h_Cond',
      windowHours: 10,
      weight: 0.45
    }
  ];

  let penaltyMinutes = 0;

  for (const spec of specs) {
    const timeMs = dateStateMs(spec.timeItem, null);
    if (timeMs === null) continue;
    if (timeMs < sunriseMs || timeMs > sunriseMs + spec.windowHours * 3600000) continue;

    penaltyMinutes += conditionPenaltyMinutes(textState(spec.condItem, ''), spec.weight);

    if (spec.cloudsItem) {
      penaltyMinutes += clamp(numberState(spec.cloudsItem, 0), 0, 100) * 0.08 * spec.weight;
    }
    if (spec.precipItem) {
      penaltyMinutes += clamp(numberState(spec.precipItem, 0), 0, 100) * 0.05 * spec.weight;
    }
  }

  return penaltyMinutes;
}

function firstUsableSolarMs(nowMs) {
  const sunriseMs = nextSunriseMs(nowMs);
  const freshness = staleStatus(nowMs);
  const forecastTomorrow = weatherAdjustedTomorrowKWh();
  const cloudsPct = clamp(numberState('Weather_Tomorrow_Clouds', 0), 0, 100);
  const precipPct = clamp(numberState('Weather_Tomorrow_PrecipProb', 0), 0, 100);
  const condition = textState('Weather_Tomorrow_Condition', '').toLowerCase();

  let offsetMinutes = 90;

  if (!freshness.weatherStale && !freshness.forecastStale) {
    if (forecastTomorrow >= 20) offsetMinutes = 35;
    else if (forecastTomorrow >= 12) offsetMinutes = 50;
    else if (forecastTomorrow >= 8) offsetMinutes = 65;
    else if (forecastTomorrow >= 5) offsetMinutes = 85;
    else offsetMinutes = 110;

    offsetMinutes += cloudsPct * 0.18;
    offsetMinutes += precipPct * 0.10;

    offsetMinutes += hourlyForecastSolarPenaltyMinutes(sunriseMs);

    if (condition.includes('rain') || condition.includes('regen')) offsetMinutes += 20;
    if (condition.includes('snow') || condition.includes('schnee')) offsetMinutes += 30;
    if (condition.includes('storm') || condition.includes('gewitter')) offsetMinutes += 25;
    if (condition.includes('clear') || condition.includes('klar') || condition.includes('sonn')) offsetMinutes -= 10;
  }

  return sunriseMs + clamp(offsetMinutes, 20, 180) * 60000;
}

function buildGridChargePlan(nowMs, tariff, houseW, pvW, energyKWh, capacityKWh, minSocPct, adaptiveTargetSoc, maxChargeW, etaCharge, fixedImportCt) {
  const freshness = staleStatus(nowMs);
  const reserveKWh = capacityKWh * minSocPct / 100;
  const adaptiveTargetKWh = capacityKWh * adaptiveTargetSoc / 100;
  const sunriseMs = nextSunriseMs(nowMs);
  const usableSolarMs = Math.max(sunriseMs, firstUsableSolarMs(nowMs));
  const sunsetMs = nextSunsetMs(nowMs);
  const hoursToUsableSolar = clamp((usableSolarMs - nowMs) / 3600000, 0, 24);
  const estimatedLoadW = estimatePlanningLoadW(nowMs, usableSolarMs, houseW);
  const usableEnergyKWh = Math.max(0, energyKWh - reserveKWh);
  const autonomyHours = estimatedLoadW > 0 ? usableEnergyKWh * 1000 / estimatedLoadW : 24;
  const autonomyUntilMs = nowMs + autonomyHours * 3600000;
  const forecastTomorrow = weatherAdjustedTomorrowKWh();
  const forecastRemain = forecastRemainTodayKWh();
  const solarPriorityActive = !freshness.weatherStale
    && !freshness.forecastStale
    && forecastTomorrow >= 2.0;
  const hoursToSolarPriorityPoint = Math.max(0, hoursToUsableSolar - SOLAR_PRIORITY_MARGIN_HOURS);
  const reachesSolarPriorityPoint = autonomyHours >= hoursToSolarPriorityPoint;
  const cheapGridCt = cheapGridChargeThresholdCt(fixedImportCt);
  const currentTariffIsCheap = tariff.currentImportCt <= cheapGridCt;
  const solarPriorityTargetKWh = clamp(
    reserveKWh + Math.max(0, estimatedLoadW * hoursToSolarPriorityPoint / 1000),
    reserveKWh,
    capacityKWh
  );

  const overnightNeedKWh = estimatedLoadW * hoursToUsableSolar / 1000;
  const allowedBridgeHours = Math.min(
    hoursToUsableSolar,
    allowedMorningGridBridgeHours(forecastTomorrow, freshness),
    SOLAR_BRIDGE_MAX_HOURS
  );
  const allowedBridgeKWh = estimatedLoadW * allowedBridgeHours / 1000;
  const solarReliefKWh = clamp(
    Math.max(forecastTomorrow - 6, 0) * (freshness.forecastStale ? 0.10 : 0.20)
      + Math.min(forecastRemain, 4) * (freshness.forecastStale ? 0.05 : 0.15),
    0,
    capacityKWh * (freshness.forecastStale ? 0.15 : 0.30)
  );
  const autonomyTargetKWh = reserveKWh + Math.max(0, overnightNeedKWh - solarReliefKWh - allowedBridgeKWh);
  const cheapBridgeChargeAllowed = currentTariffIsCheap
    && solarPriorityActive
    && !reachesSolarPriorityPoint;
  const cheapFullChargeAllowed = currentTariffIsCheap && !solarPriorityActive;
  const targetEnergyKWh = cheapFullChargeAllowed
    ? capacityKWh
    : cheapBridgeChargeAllowed
      ? solarPriorityTargetKWh
      : clamp(Math.max(adaptiveTargetKWh, autonomyTargetKWh), reserveKWh, capacityKWh);
  const requiredStoredKWh = Math.max(0, targetEnergyKWh - energyKWh);
  const requiredGridEnergyKWh = etaCharge > 0 ? requiredStoredKWh / etaCharge : 0;

  const slots = tariffSlotsBetween(nowMs, usableSolarMs)
    .map(entry => ({
      ...entry,
      chargeableKWh: maxChargeW * entry.durationHours / 1000
    }))
    .filter(entry => entry.chargeableKWh > 0);

  const selectedSlotStarts = new Set();
  let remainingGridEnergyKWh = requiredGridEnergyKWh;
  slots
    .slice()
    .sort((a, b) => a.importCt - b.importCt || a.overlapStartMs - b.overlapStartMs)
    .forEach(entry => {
      if (remainingGridEnergyKWh <= 0) return;
      if (entry.importCt > cheapGridCt) return;
      selectedSlotStarts.add(entry.startMs);
      remainingGridEnergyKWh -= entry.chargeableKWh;
    });

  const currentSlot = slots.find(entry => nowMs >= entry.startMs && nowMs < entry.endMs) || null;
  const selectedSlotsChronological = slots
    .filter(entry => selectedSlotStarts.has(entry.startMs))
    .sort((a, b) => a.overlapStartMs - b.overlapStartMs);
  const nextSelectedSlot = selectedSlotsChronological.find(entry => entry.overlapEndMs > nowMs) || null;

  const pvLikelyToHelpSoon = !freshness.weatherStale
    && sunsetMs > nowMs + 30 * 60000
    && (pvW > 300 || forecastRemain > 1.0);
  const currentSlotSelected = currentSlot !== null && selectedSlotStarts.has(currentSlot.startMs);
  const mustChargeBeforeNextCheapSlot = nextSelectedSlot !== null && autonomyUntilMs < nextSelectedSlot.overlapStartMs;
  const shouldPreferSolarOverGrid = solarPriorityActive && reachesSolarPriorityPoint;
  const shouldChargeNow = requiredGridEnergyKWh > 0.05
    && currentSlot !== null
    && currentTariffIsCheap
    && (currentSlotSelected || mustChargeBeforeNextCheapSlot)
    && !shouldPreferSolarOverGrid
    && (!pvLikelyToHelpSoon || mustChargeBeforeNextCheapSlot);

  return {
    shouldChargeNow,
    requiredGridEnergyKWh,
    targetEnergyKWh,
    autonomyHours,
    nextSelectedSlotStartMs: nextSelectedSlot ? nextSelectedSlot.overlapStartMs : null,
    allowedBridgeHours,
    cheapBridgeChargeAllowed,
    cheapFullChargeAllowed,
    shouldPreferSolarOverGrid,
    currentTariffIsCheap,
    estimatedLoadW,
    usableSolarMs
  };
}

function buildDecisionReason(mode, chargePlan, tariff, fixedImportCt, forecastTomorrow, forecastRemain, freshness) {
  const priceText = `${round(tariff.currentImportCt, 1)} ct`;
  const cheapThresholdText = `${round(cheapGridChargeThresholdCt(fixedImportCt), 1)} ct`;
  const solarText = formatReasonHour(chargePlan.usableSolarMs);
  const autonomyText = `${round(chargePlan.autonomyHours, 1)} h`;
  const targetText = `${round(chargePlan.targetEnergyKWh, 1)} kWh`;
  const pvTomorrowText = `${round(forecastTomorrow, 1)} kWh`;
  const pvRemainText = `${round(forecastRemain, 1)} kWh`;

  if (freshness.weatherStale || freshness.forecastStale) {
    return `Fallback aktiv. Wetter/PV-Daten nicht frisch genug, Planung konservativ. Ziel ${targetText}, Autonomie ${autonomyText}.`;
  }

  switch (mode) {
    case 'BILLIG-VOLLADEN':
      return `Strom ist billig (${priceText} <= ${cheapThresholdText}), morgen wenig nutzbare PV erwartet. Deshalb Volladen bis ${targetText}.`;
    case 'BILLIG-BRUECKE':
      return `Strom ist billig (${priceText} <= ${cheapThresholdText}), Akku reicht nur ${autonomyText}. Deshalb Brueckenladung bis etwa ${targetText}, nutzbare PV ab ${solarText}.`;
    case 'PV-VORRANG':
      return `Akku reicht voraussichtlich bis kurz vor nutzbarer PV um ${solarText}. Deshalb kein Netzladen, PV hat Vorrang. Forecast morgen ${pvTomorrowText}, Rest heute ${pvRemainText}.`;
    case 'WAIT-CHEAP':
      return `Netzladen waere spaeter sinnvoll, aber nicht zu diesem Preis. Es wird auf eine billigere Stunde vor ${solarText} gewartet.`;
    case 'GRID-NEEDED':
      return `Akku reicht nicht mehr lange genug und vor nutzbarer PV um ${solarText} wurde noch keine billige Stunde erreicht. Kurzfristige Netzbruecke wahrscheinlich noetig.`;
    case 'GRID-CHARGE':
      return `Gezielte Netzladung aktiv, um das geplante Ziel von ${targetText} vor der nutzbaren PV um ${solarText} zu erreichen.`;
    case 'DISCHARGE':
      return `Akkustrom wird genutzt, weil der aktuelle Preis mit ${priceText} im teuren Bereich liegt.`;
    case 'PV-CHARGE':
      return `PV-Ueberschuss laedt den Akku kostenlos.`;
    case 'EXPORT':
      return `PV-Ueberschuss vorhanden, Akku ist fuer diese Minute nicht weiter zu laden.`;
    case 'WAIT':
      return `Kein Netzladen und keine Entladung. Preis ${priceText}, Forecast morgen ${pvTomorrowText}, Ziel ${targetText}.`;
    case 'READY':
      return 'Simulation bereit, warte auf den ersten regulaeren Berechnungslauf.';
    case 'OFF':
      return 'Schattenakku ist deaktiviert.';
    default:
      return `Modus ${mode}. Ziel ${targetText}, nutzbare PV ab ${solarText}, Forecast morgen ${pvTomorrowText}.`;
  }
}

function targetSocFromForecast() {
  const freshness = staleStatus();
  if (freshness.forecastStale) return 85;

  const pvTomorrow = weatherAdjustedTomorrowKWh();

  if (pvTomorrow >= 20) return 35;
  if (pvTomorrow >= 12) return 50;
  if (pvTomorrow >= 6) return 65;
  return 80;
}

function livePowerContext() {
  const pvW = Math.max(numberState('Tripower_AC_ActivePower', 0), 0);
  const batteryDischargeW = Math.max(numberState('SunnyIsland_Battery_DischargePower', 0), 0);
  const batteryChargeW = Math.max(numberState('SunnyIsland_Battery_ChargePower', 0), 0);
  const tripowerGridDrawW = Math.max(numberState('Tripower_GridDrawPower', 0), 0);
  const sunnyGridDrawW = Math.max(numberState('SunnyIsland_GridDrawPower', tripowerGridDrawW), 0);
  const tripowerGridFeedInW = Math.max(numberState('Tripower_GridFeedInPower', 0), 0);
  const sunnyGridFeedInW = Math.max(numberState('SunnyIsland_GridFeedInPower', tripowerGridFeedInW), 0);
  const gridDrawW = Math.max(tripowerGridDrawW, sunnyGridDrawW);
  const gridFeedInW = Math.max(tripowerGridFeedInW, sunnyGridFeedInW);
  const meteredNetLoadW = batteryDischargeW + gridDrawW - batteryChargeW - gridFeedInW;
  const fallbackHouseW = Math.max(numberState('TotalPowerConsumption', numberState('PowerConsumptionBatIncl', 0)), 0);
  const fallbackNetLoadW = fallbackHouseW - pvW;
  const rawFlowActive = batteryDischargeW > 10
    || batteryChargeW > 10
    || gridDrawW > 10
    || gridFeedInW > 10;
  const netLoadW = rawFlowActive ? meteredNetLoadW : fallbackNetLoadW;
  const houseW = Math.max(0, pvW + netLoadW);

  return {
    pvW,
    houseW,
    netLoadW
  };
}

function simulateShadowBattery() {
  ensureDefaults();
  resetDailyCountersIfNeeded();
  monitorDataFreshness();

  const nowMs = Date.now();
  const tariff = currentTariffContext();
  const freshness = staleStatus(nowMs);

  if (lastSimulationMs === null) {
    lastSimulationMs = nowMs;
    sendText('ShadowBattery_Mode', 'READY');
    sendText('ShadowBattery_DecisionReason', 'Simulation bereit, warte auf den ersten regulaeren Berechnungslauf.');
    return;
  }

  const dtHours = clamp((nowMs - lastSimulationMs) / 3600000, 0, 0.25);
  lastSimulationMs = nowMs;

  if (dtHours <= 0) return;

  const enabled = switchState('ShadowBattery_Enabled', true);
  const gridChargeEnabled = switchState('ShadowBattery_GridCharge_Enabled', true);
  const capacityKWh = Math.max(numberState('ShadowBattery_Capacity_kWh', 30.0), 0.1);
  const minSocPct = clamp(numberState('ShadowBattery_MinSOC_Pct', 10.0), 0, 95);
  const maxChargeW = Math.max(numberState('ShadowBattery_MaxCharge_W', 5000.0), 0);
  const maxDischargeW = Math.max(numberState('ShadowBattery_MaxDischarge_W', 5000.0), 0);
  const spreadTriggerCt = Math.max(numberState('ShadowBattery_PriceSpreadTrigger_Ct', 8.0), 0);
  const roundtripEffPct = clamp(numberState('ShadowBattery_RoundtripEff_Pct', 90.0), 50, 100);
  const etaCharge = Math.sqrt(roundtripEffPct / 100);
  const etaDischarge = etaCharge;

  let energyKWh = clamp(numberState('ShadowBattery_Energy_kWh', capacityKWh * 0.5), 0, capacityKWh);
  let socPct = clamp(numberState('ShadowBattery_SOC_Pct', energyKWh / capacityKWh * 100), 0, 100);

  const livePower = livePowerContext();
  const pvW = livePower.pvW;
  const houseW = livePower.houseW;
  const netLoadW = livePower.netLoadW;
  const feedInCt = numberState('ShadowTariff_FeedIn_Ct', 8.0);
  const fixedImportCt = numberState('ShadowTariff_FixedImport_Ct', 30.0);

  const baselineImportKWh = Math.max(netLoadW, 0) * dtHours / 1000;
  const baselineExportKWh = Math.max(-netLoadW, 0) * dtHours / 1000;
  const baselineCostDelta = baselineImportKWh * tariff.currentImportCt / 100
    - baselineExportKWh * feedInCt / 100;

  let shadowImportKWh = baselineImportKWh;
  let shadowExportKWh = baselineExportKWh;
  let pvChargeW = 0;
  let gridChargeW = 0;
  let dischargeW = 0;
  let mode = 'OFF';

  const adaptiveTargetSoc = targetSocFromForecast();
  sendNumber('ShadowBattery_TargetSOC_Pct', adaptiveTargetSoc, 0);

  const forecastTomorrow = weatherAdjustedTomorrowKWh();
  const forecastRemain = forecastRemainTodayKWh();

  const chargePlan = buildGridChargePlan(
    nowMs,
    tariff,
    houseW,
    pvW,
    energyKWh,
    capacityKWh,
    minSocPct,
    adaptiveTargetSoc,
    maxChargeW,
    etaCharge,
    fixedImportCt
  );

  if (enabled) {
    mode = 'IDLE';

    if (netLoadW < 0) {
      const headroomKWh = Math.max(0, capacityKWh - energyKWh);
      const chargeHeadroomW = headroomKWh > 0
        ? (headroomKWh / etaCharge) * 1000 / dtHours
        : 0;
      pvChargeW = Math.min(-netLoadW, maxChargeW, chargeHeadroomW);

      const pvChargeKWh = pvChargeW * dtHours / 1000;
      energyKWh = clamp(energyKWh + pvChargeKWh * etaCharge, 0, capacityKWh);
      shadowExportKWh = Math.max(0, (-netLoadW - pvChargeW)) * dtHours / 1000;
      shadowImportKWh = 0;

      if (pvChargeW > 0) mode = 'PV-CHARGE';
      else if (shadowExportKWh > 0) mode = 'EXPORT';
    }

    if (netLoadW > 0) {
      const reserveKWh = capacityKWh * minSocPct / 100;
      const availableKWh = Math.max(0, energyKWh - reserveKWh);
      const dischargeEnergyToLoadKWh = availableKWh * etaDischarge;
      const dischargeHeadroomW = dischargeEnergyToLoadKWh > 0
        ? dischargeEnergyToLoadKWh * 1000 / dtHours
        : 0;
      const shouldDischarge = availableKWh > 0
        && (
          tariff.currentImportCt >= tariff.expensiveThreshold
          || tariff.currentImportCt >= tariff.minNext12hCt + spreadTriggerCt
          || (!tariff.hasSchedule && tariff.currentImportCt >= numberState('ShadowTariff_FixedImport_Ct', 30.0))
        );

      if (shouldDischarge) {
        dischargeW = Math.min(netLoadW, maxDischargeW, dischargeHeadroomW);
        const dischargeToLoadKWh = dischargeW * dtHours / 1000;
        energyKWh = clamp(energyKWh - dischargeToLoadKWh / etaDischarge, 0, capacityKWh);
        shadowImportKWh = Math.max(0, netLoadW - dischargeW) * dtHours / 1000;
        shadowExportKWh = 0;
        if (dischargeW > 0) mode = 'DISCHARGE';
      } else {
        mode = 'WAIT';
      }
    }

    const belowPlannedTarget = energyKWh < chargePlan.targetEnergyKWh - 0.05;
    const shouldGridCharge = gridChargeEnabled
      && tariff.hasSchedule
      && chargePlan.shouldChargeNow
      && belowPlannedTarget;

    if (shouldGridCharge) {
      const headroomKWh = Math.max(0, capacityKWh - energyKWh);
      const chargeHeadroomW = headroomKWh > 0
        ? (headroomKWh / etaCharge) * 1000 / dtHours
        : 0;
      gridChargeW = Math.min(Math.max(0, maxChargeW - pvChargeW), chargeHeadroomW);

      const gridChargeKWh = gridChargeW * dtHours / 1000;
      energyKWh = clamp(energyKWh + gridChargeKWh * etaCharge, 0, capacityKWh);
      shadowImportKWh += gridChargeKWh;

      if (gridChargeW > 0) {
        mode = chargePlan.cheapFullChargeAllowed
          ? 'BILLIG-VOLLADEN'
          : chargePlan.cheapBridgeChargeAllowed
            ? 'BILLIG-BRUECKE'
            : 'GRID-CHARGE';
      }
    } else if (gridChargeEnabled && chargePlan.requiredGridEnergyKWh > 0.05 && chargePlan.nextSelectedSlotStartMs !== null && mode === 'IDLE') {
      mode = chargePlan.autonomyHours <= 0.5 ? 'GRID-NEEDED' : 'WAIT-CHEAP';
    } else if (gridChargeEnabled && chargePlan.shouldPreferSolarOverGrid && mode === 'IDLE') {
      mode = 'PV-VORRANG';
    } else if (gridChargeEnabled && chargePlan.allowedBridgeHours > 0 && mode === 'IDLE') {
      mode = 'PV-BRUECKE';
    }

    socPct = capacityKWh > 0 ? clamp((energyKWh / capacityKWh) * 100, 0, 100) : 0;
  } else {
    shadowImportKWh = baselineImportKWh;
    shadowExportKWh = baselineExportKWh;
    pvChargeW = 0;
    gridChargeW = 0;
    dischargeW = 0;
  }

  const shadowCostDelta = shadowImportKWh * tariff.currentImportCt / 100
    - shadowExportKWh * feedInCt / 100;
  // Ersparnis nur fuer echten Netzbezug: Vergleich dynamischer Tarif gegen Fixpreis.
  const staticImportCostDelta = baselineImportKWh * fixedImportCt / 100;
  const dynamicImportCostDelta = baselineImportKWh * tariff.currentImportCt / 100;
  const savingsDelta = Math.max(0, staticImportCostDelta - dynamicImportCostDelta);

  sendNumber('ShadowBattery_NetLoad_W', netLoadW, 0);
  sendNumber('ShadowBattery_PVChargePower_W', pvChargeW, 0);
  sendNumber('ShadowBattery_GridChargePower_W', gridChargeW, 0);
  sendNumber('ShadowBattery_DischargePower_W', dischargeW, 0);
  sendNumber('ShadowBattery_Power_W', pvChargeW + gridChargeW - dischargeW, 0);
  sendNumber('ShadowBattery_Energy_kWh', energyKWh, 3);
  sendNumber('ShadowBattery_SOC_Pct', socPct, 2);
  sendText('ShadowBattery_Mode', mode);
  const decisionReason = buildDecisionReason(mode, chargePlan, tariff, fixedImportCt, forecastTomorrow, forecastRemain, freshness);
  sendText('ShadowBattery_DecisionReason', decisionReason);
  notifyDecisionIfNeeded(mode, decisionReason, nowMs);

  incrementNumber('ShadowBattery_BaselineImportToday_kWh', baselineImportKWh, 4);
  incrementNumber('ShadowBattery_BaselineExportToday_kWh', baselineExportKWh, 4);
  incrementNumber('ShadowBattery_ShadowImportToday_kWh', shadowImportKWh, 4);
  incrementNumber('ShadowBattery_ShadowExportToday_kWh', shadowExportKWh, 4);
  incrementNumber('ShadowBattery_GridChargeToday_kWh', gridChargeW * dtHours / 1000, 4);
  incrementNumber('ShadowBattery_PVChargeToday_kWh', pvChargeW * dtHours / 1000, 4);
  incrementNumber('ShadowBattery_DischargeToday_kWh', dischargeW * dtHours / 1000, 4);
  incrementNumber('ShadowBattery_BaselineCostToday_EUR', baselineCostDelta, 4);
  incrementNumber('ShadowBattery_ShadowCostToday_EUR', shadowCostDelta, 4);
  incrementNumber('ShadowBattery_SavingsToday_EUR', savingsDelta, 4);
  incrementNumber('ShadowBattery_SavingsTotal_EUR', savingsDelta, 4);
}

rules.JSRule({
  name: 'Dynamic Tariff - Data Freshness',
  description: 'Ueberwacht Wetter- und PV-Forecast-Daten auf Stillstand und alarmiert per Telegram.',
  triggers: [
    triggers.SystemStartlevelTrigger(100),
    triggers.GenericCronTrigger('0 0/15 * * * ?'),
    triggers.ItemStateUpdateTrigger('Forecast_Energy_Today'),
    triggers.ItemStateUpdateTrigger('Forecast_Energy_Remain'),
    triggers.ItemStateUpdateTrigger('Forecast_Energy_Tomorrow'),
    triggers.ItemStateUpdateTrigger('Weather_Today_Sunrise'),
    triggers.ItemStateUpdateTrigger('Weather_Today_Sunset'),
    triggers.ItemStateUpdateTrigger('Weather_Tomorrow_Sunrise'),
    triggers.ItemStateUpdateTrigger('Weather_Tomorrow_Sunset'),
    triggers.ItemStateUpdateTrigger('Weather_Forecast3h_Time'),
    triggers.ItemStateUpdateTrigger('Weather_Forecast3h_Cond'),
    triggers.ItemStateUpdateTrigger('Weather_Forecast3h_Clouds'),
    triggers.ItemStateUpdateTrigger('Weather_Forecast3h_PrecipProb'),
    triggers.ItemStateUpdateTrigger('Weather_Forecast6h_Time'),
    triggers.ItemStateUpdateTrigger('Weather_Forecast6h_Cond'),
    triggers.ItemStateUpdateTrigger('Weather_Forecast9h_Time'),
    triggers.ItemStateUpdateTrigger('Weather_Forecast9h_Cond'),
    triggers.ItemStateUpdateTrigger('Weather_Tomorrow_Clouds'),
    triggers.ItemStateUpdateTrigger('Weather_Tomorrow_PrecipProb'),
    triggers.ItemStateUpdateTrigger('Weather_Tomorrow_Rain'),
    triggers.ItemStateUpdateTrigger('Weather_Tomorrow_Snow'),
    triggers.ItemStateUpdateTrigger('Weather_Tomorrow_Condition'),
    triggers.ItemStateUpdateTrigger('Sonnenaufgang'),
    triggers.ItemStateUpdateTrigger('Sonnenuntergang')
  ],
  execute: event => {
    try {
      const itemName = event && event.itemName ? String(event.itemName) : '';
      if (itemName.startsWith('Forecast_')) {
        syncForecastFreshness();
      }
      if (itemName.startsWith('Weather_') || itemName === 'Sonnenaufgang' || itemName === 'Sonnenuntergang') {
        syncWeatherFreshness();
      }
      if (!itemName) {
        syncWeatherFreshness();
        syncForecastFreshness();
      }
      monitorDataFreshness();
    } catch (e) {
      logger.error(`Freshness-Regel fehlgeschlagen: ${e}`);
    }
  }
});

rules.JSRule({
  name: 'Dynamic Tariff - Refresh',
  description: 'Laedt dynamische Strompreise ohne Login und bereitet Kennzahlen auf.',
  triggers: [
    triggers.SystemStartlevelTrigger(100),
    triggers.GenericCronTrigger('0 0/30 * * * ?'),
    triggers.ItemStateChangeTrigger('ShadowTariff_Source'),
    triggers.ItemStateChangeTrigger('ShadowTariff_ApiUrl'),
    triggers.ItemStateChangeTrigger('ShadowTariff_AutoRefresh'),
    triggers.ItemStateChangeTrigger('ShadowTariff_Markup_Ct'),
    triggers.ItemStateChangeTrigger('ShadowTariff_VAT_Pct'),
    triggers.ItemStateChangeTrigger('ShadowTariff_ManualImport_Ct')
  ],
  execute: () => {
    try {
      refreshTariffs();
    } catch (e) {
      logger.error(`Refresh-Regel fehlgeschlagen: ${e}`);
    }
  }
});

rules.JSRule({
  name: 'Dynamic Tariff - Daily Reset',
  description: 'Setzt die Tageszaehler fuer den Schattenakku zurueck.',
  triggers: [
    triggers.SystemStartlevelTrigger(100),
    triggers.GenericCronTrigger('0 0 0 * * ?')
  ],
  execute: () => {
    try {
      ensureDefaults();
      resetDailyCountersIfNeeded();
    } catch (e) {
      logger.error(`Reset-Regel fehlgeschlagen: ${e}`);
    }
  }
});

rules.JSRule({
  name: 'Dynamic Tariff - Shadow Battery Simulation',
  description: 'Simuliert einen preisgefuehrten 30-kWh-Akku im Schattenbetrieb.',
  triggers: [
    triggers.SystemStartlevelTrigger(100),
    triggers.GenericCronTrigger('0 * * * * ?'),
    triggers.ItemStateChangeTrigger('Tripower_AC_ActivePower'),
    triggers.ItemStateChangeTrigger('TotalPowerConsumption'),
    triggers.ItemStateChangeTrigger('PowerConsumptionBatIncl'),
    triggers.ItemStateChangeTrigger('Forecast_Energy_Remain'),
    triggers.ItemStateChangeTrigger('Forecast_Energy_Tomorrow'),
    triggers.ItemStateChangeTrigger('Weather_Forecast3h_Time'),
    triggers.ItemStateChangeTrigger('Weather_Forecast3h_Cond'),
    triggers.ItemStateChangeTrigger('Weather_Forecast3h_Clouds'),
    triggers.ItemStateChangeTrigger('Weather_Forecast3h_PrecipProb'),
    triggers.ItemStateChangeTrigger('Weather_Forecast6h_Time'),
    triggers.ItemStateChangeTrigger('Weather_Forecast6h_Cond'),
    triggers.ItemStateChangeTrigger('Weather_Forecast9h_Time'),
    triggers.ItemStateChangeTrigger('Weather_Forecast9h_Cond'),
    triggers.ItemStateChangeTrigger('Weather_Tomorrow_Clouds'),
    triggers.ItemStateChangeTrigger('Weather_Tomorrow_PrecipProb'),
    triggers.ItemStateChangeTrigger('Weather_Tomorrow_Rain'),
    triggers.ItemStateChangeTrigger('Weather_Tomorrow_Snow'),
    triggers.ItemStateChangeTrigger('Weather_Tomorrow_Condition'),
    triggers.ItemStateChangeTrigger('Weather_Today_Sunset'),
    triggers.ItemStateChangeTrigger('Weather_Tomorrow_Sunrise'),
    triggers.ItemStateChangeTrigger('ShadowBattery_Enabled'),
    triggers.ItemStateChangeTrigger('ShadowBattery_GridCharge_Enabled'),
    triggers.ItemStateChangeTrigger('ShadowBattery_Capacity_kWh'),
    triggers.ItemStateChangeTrigger('ShadowBattery_MinSOC_Pct'),
    triggers.ItemStateChangeTrigger('ShadowBattery_MaxCharge_W'),
    triggers.ItemStateChangeTrigger('ShadowBattery_MaxDischarge_W'),
    triggers.ItemStateChangeTrigger('ShadowBattery_RoundtripEff_Pct'),
    triggers.ItemStateChangeTrigger('ShadowBattery_PriceSpreadTrigger_Ct'),
    triggers.ItemStateChangeTrigger('ShadowTariff_CurrentImport_Ct')
  ],
  execute: () => {
    try {
      simulateShadowBattery();
    } catch (e) {
      logger.error(`Simulationsregel fehlgeschlagen: ${e}`);
    }
  }
});

try {
  ensureDefaults();
  refreshTariffs();
  syncWeatherFreshness();
  syncForecastFreshness();
  monitorDataFreshness();
} catch (e) {
  logger.error(`Initialisierung beim Script-Reload fehlgeschlagen: ${e}`);
}
