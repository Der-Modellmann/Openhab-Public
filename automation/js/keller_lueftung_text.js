/*
===============================================================================
Datei: keller_lueftung_text.js
Zweck: Textliche Keller-Lueftungsempfehlung auf Basis echter Item-Updates
Stand: 2026-07-30
===============================================================================
*/

const { rules, triggers, items, log } = require('openhab');

const URL = Java.type('java.net.URL');
const Scanner = Java.type('java.util.Scanner');

const logger = log('keller-lueftung-text');

const REST_BASE = 'http://127.0.0.1:8080/rest/items/';
const FRESHNESS_LIMIT_MS = 15 * 60 * 1000;
const MESSAGE_ITEM = 'ShowMessageLueften';

const SOURCE_ITEMS = {
  outsideTemp: 'WS3500OutTemp',
  outsideHum: 'WS3500OutHum',
  cellarTemp: 'KellerKlimaSensor_Temp',
  cellarHum: 'KellerKlimaSensor_Hum'
};

function readUrl(urlText) {
  let scanner = null;
  try {
    scanner = new Scanner(new URL(urlText).openStream(), 'UTF-8').useDelimiter('\\A');
    return scanner.hasNext() ? String(scanner.next()) : '';
  } finally {
    if (scanner) {
      scanner.close();
    }
  }
}

function rawState(itemName) {
  try {
    return String(items.getItem(itemName).state ?? '').trim();
  } catch (e) {
    logger.warn(`Item ${itemName} konnte nicht gelesen werden: ${e}`);
    return '';
  }
}

function postMessage(message) {
  try {
    items.getItem(MESSAGE_ITEM).postUpdate(String(message));
  } catch (e) {
    logger.warn(`Konnte ${MESSAGE_ITEM} nicht schreiben: ${e}`);
  }
}

function isUnset(value) {
  return value === '' || value === 'NULL' || value === 'UNDEF';
}

function parseNumberState(stateText) {
  const normalized = String(stateText).replace(',', '.').replace(/[^0-9.+-]/g, '');
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

function fetchItemSnapshot(itemName) {
  const payload = JSON.parse(readUrl(REST_BASE + encodeURIComponent(itemName)));
  return {
    name: itemName,
    state: String(payload.state ?? '').trim(),
    lastStateUpdateMs: Number(payload.lastStateUpdate ?? 0)
  };
}

function saturationPressureHpa(tempC) {
  const tempK = tempC + 273.15;
  const theta = tempK - (
    0.49313580 +
    (-0.46094296e-2 * tempK) +
    (0.13746454e-4 * tempK * tempK) +
    (-0.12743214e-7 * tempK * tempK * tempK)
  );

  return Math.exp(
    (-0.58002206e4 / theta) +
    0.13914993e1 +
    (-0.48640239e-1 * theta) +
    (0.41764768e-4 * theta * theta) +
    (-0.14452093e-7 * theta * theta * theta) +
    (6.5459673 * Math.log(theta))
  ) / 100.0;
}

function dewPointFromVaporPressure(pwHpa) {
  if (!(pwHpa > 0)) {
    return -80.0;
  }

  let low = -80.0;
  let high = 80.0;
  for (let i = 0; i < 35; i += 1) {
    const mid = (low + high) / 2.0;
    const midPw = saturationPressureHpa(mid);
    if (midPw > pwHpa) {
      high = mid;
    } else {
      low = mid;
    }
  }

  return (low + high) / 2.0;
}

function determineMessage() {
  const outsideTemp = fetchItemSnapshot(SOURCE_ITEMS.outsideTemp);
  const outsideHum = fetchItemSnapshot(SOURCE_ITEMS.outsideHum);
  const cellarTemp = fetchItemSnapshot(SOURCE_ITEMS.cellarTemp);
  const cellarHum = fetchItemSnapshot(SOURCE_ITEMS.cellarHum);
  const snapshots = [outsideTemp, outsideHum, cellarTemp, cellarHum];

  const missingItems = snapshots.filter(snapshot => isUnset(snapshot.state));
  if (missingItems.length > 0) {
    logger.warn(`Keller-Lueftung: fehlende Sensordaten bei ${missingItems.map(s => s.name).join(', ')}`);
    return 'Kellerhinweis: warte auf Sensordaten';
  }

  const nowMs = Date.now();
  const staleItems = snapshots.filter(snapshot => !snapshot.lastStateUpdateMs || (nowMs - snapshot.lastStateUpdateMs) > FRESHNESS_LIMIT_MS);
  if (staleItems.length > 0) {
    logger.warn(`Keller-Lueftung: unplausible Werte wegen alter Updates bei ${staleItems.map(s => s.name).join(', ')}`);
    return 'Werte nicht plausibel';
  }

  const outsideTempValue = parseNumberState(outsideTemp.state);
  const outsideHumValue = parseNumberState(outsideHum.state);
  const cellarTempValue = parseNumberState(cellarTemp.state);
  const cellarHumValue = parseNumberState(cellarHum.state);

  if ([outsideTempValue, outsideHumValue, cellarTempValue, cellarHumValue].some(value => value === null)) {
    logger.warn('Keller-Lueftung: mindestens ein Zahlenwert konnte nicht geparst werden.');
    return 'Werte nicht plausibel';
  }

  const outsideTempK = outsideTempValue + 273.15;
  const cellarTempK = cellarTempValue + 273.15;
  const outsideSaturationPressureHpa = saturationPressureHpa(outsideTempValue);
  const cellarSaturationPressureHpa = saturationPressureHpa(cellarTempValue);
  const outsideVaporPressureHpa = outsideHumValue / 100.0 * outsideSaturationPressureHpa;
  const cellarVaporPressureHpa = cellarHumValue / 100.0 * cellarSaturationPressureHpa;
  const outsideDewPoint = dewPointFromVaporPressure(outsideVaporPressureHpa);
  const outsideAbsHum = 216.679 * outsideVaporPressureHpa / outsideTempK;
  const cellarAbsHum = 216.679 * cellarVaporPressureHpa / cellarTempK;

  const assumedSurface = cellarTempValue - 2.0;
  const openAbsDelta = 0.7;
  const closeAbsDelta = 0.3;
  const openDewReserve = 1.0;
  const closeDewReserve = 0.3;

  const currentMessage = rawState(MESSAGE_ITEM);
  const currentlyOpenRecommended = currentMessage.startsWith('Keller lueften empfohlen');

  let shouldRecommendOpen = false;
  if (currentlyOpenRecommended) {
    shouldRecommendOpen =
      outsideAbsHum <= (cellarAbsHum - closeAbsDelta) &&
      outsideDewPoint <= (assumedSurface - closeDewReserve);
  } else {
    shouldRecommendOpen =
      outsideAbsHum <= (cellarAbsHum - openAbsDelta) &&
      outsideDewPoint <= (assumedSurface - openDewReserve);
  }

  if (shouldRecommendOpen) {
    return `Keller lueften empfohlen (aussen ${outsideAbsHum.toFixed(1).replace('.', ',')} < innen ${cellarAbsHum.toFixed(1).replace('.', ',')} g/m3, Taupunkt ${outsideDewPoint.toFixed(1).replace('.', ',')} < ${assumedSurface.toFixed(1).replace('.', ',')} C)`;
  }

  if (outsideDewPoint > assumedSurface) {
    return `Kellerfenster geschlossen halten (Taupunkt kritisch: ${outsideDewPoint.toFixed(1).replace('.', ',')} >= ${assumedSurface.toFixed(1).replace('.', ',')} C)`;
  }

  return `Kellerfenster geschlossen halten (aussen ${outsideAbsHum.toFixed(1).replace('.', ',')}, innen ${cellarAbsHum.toFixed(1).replace('.', ',')} g/m3)`;
}

rules.JSRule({
  name: 'Keller Lueftung Text',
  description: 'Berechnet die Keller-Lueftungsempfehlung aus frischen WS3500- und KellerKlimaSensor-Werten.',
  triggers: [
    triggers.SystemStartlevelTrigger(100),
    triggers.GenericCronTrigger('0 * * * * ?'),
    triggers.ItemStateUpdateTrigger(SOURCE_ITEMS.outsideTemp),
    triggers.ItemStateUpdateTrigger(SOURCE_ITEMS.outsideHum),
    triggers.ItemStateUpdateTrigger(SOURCE_ITEMS.cellarTemp),
    triggers.ItemStateUpdateTrigger(SOURCE_ITEMS.cellarHum)
  ],
  execute: () => {
    try {
      postMessage(determineMessage());
    } catch (e) {
      logger.error(`Keller-Lueftung fehlgeschlagen: ${e}`);
      postMessage('Werte nicht plausibel');
    }
  }
});
