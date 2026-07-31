/*
===============================================================================
Datei: robocock_clean_percent_scale.js
Zweck: Skaliert den Roborock-Fortschritt fuer die UI von Basispunkten auf Prozent
Stand: 2026-07-30
===============================================================================
*/

const { rules, triggers, items, log } = require('openhab');

const logger = log('robocock-clean-percent-scale');

const SOURCE_ITEM = 'RoboCock_CleanPercent';
const TARGET_ITEM = 'RoboCock_CleanPercentUi';

function getItemState(itemName) {
  try {
    return String(items.getItem(itemName).state ?? '').trim();
  } catch (e) {
    logger.warn(`Item ${itemName} konnte nicht gelesen werden: ${e}`);
    return '';
  }
}

function updateScaledPercent(rawValue) {
  if (!rawValue || rawValue === 'NULL' || rawValue === 'UNDEF') {
    items.getItem(TARGET_ITEM).postUpdate(rawValue || 'NULL');
    return;
  }

  const normalized = rawValue.replace(',', '.').replace(/[^0-9.+-]/g, '');
  const numericValue = Number(normalized);
  if (!Number.isFinite(numericValue)) {
    logger.warn(`Fortschritt konnte nicht skaliert werden: ${rawValue}`);
    return;
  }

  const scaledValue = numericValue > 100 ? numericValue / 100 : numericValue;
  items.getItem(TARGET_ITEM).postUpdate(String(Math.round(scaledValue)));
}

rules.JSRule({
  name: 'RoboCock - Clean Percent Scale',
  description: 'Skaliert den Roborock-Fortschritt fuer die Anzeige.',
  triggers: [
    triggers.SystemStartlevelTrigger(100),
    triggers.ItemStateChangeTrigger(SOURCE_ITEM),
    triggers.ItemStateUpdateTrigger(SOURCE_ITEM)
  ],
  execute: event => {
    try {
      const rawValue = event && event.itemName ? String(event.newState || event.receivedState || getItemState(SOURCE_ITEM)) : getItemState(SOURCE_ITEM);
      updateScaledPercent(rawValue);
    } catch (e) {
      logger.error(`Fortschritt-Skalierung fehlgeschlagen: ${e}`);
    }
  }
});
