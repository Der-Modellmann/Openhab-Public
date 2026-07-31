/*
===============================================================================
Datei: google_hub_timer_bridge.js
Zweck: Zerlegt den JSON-Output des Nest-Hub-Timer-Pollers in openHAB-Items
Stand: 2026-07-27
===============================================================================
*/

const { rules, triggers, items, log } = require('openhab');

const logger = log('google-hub-timer-bridge');

const RAW_ITEM = 'NestHubKueche_TimerRaw';
const SLOT_COUNT = 5;

function rawState(name) {
  try {
    return String(items.getItem(name).state ?? '').trim();
  } catch (e) {
    logger.warn(`Item fehlt: ${name}`);
    return '';
  }
}

function sendValue(name, value) {
  try {
    items.getItem(name).sendCommand(String(value));
  } catch (e) {
    logger.warn(`Konnte ${name} nicht schreiben: ${e}`);
  }
}

function clearSlot(index) {
  sendValue(`NestHubKueche_Timer${index}_Id`, '');
  sendValue(`NestHubKueche_Timer${index}_Label`, '');
  sendValue(`NestHubKueche_Timer${index}_FireTime`, '');
  sendValue(`NestHubKueche_Timer${index}_RemainingSeconds`, '0');
  sendValue(`NestHubKueche_Timer${index}_Status`, '');
  sendValue(`NestHubKueche_Timer${index}_Active`, 'OFF');
}

function fillSlot(index, timer) {
  sendValue(`NestHubKueche_Timer${index}_Id`, timer.id || '');
  sendValue(`NestHubKueche_Timer${index}_Label`, timer.label || `Timer ${index}`);
  sendValue(`NestHubKueche_Timer${index}_FireTime`, timer.fireTime || '');
  sendValue(`NestHubKueche_Timer${index}_RemainingSeconds`, Number.isFinite(timer.remainingSeconds) ? Math.max(0, Math.round(timer.remainingSeconds)) : 0);
  sendValue(`NestHubKueche_Timer${index}_Status`, timer.status || '');
  sendValue(`NestHubKueche_Timer${index}_Active`, timer.active ? 'ON' : 'OFF');
}

rules.JSRule({
  name: 'Google Hub Kueche Timer Bridge',
  description: 'Uebernimmt bis zu 5 aktive Timer vom Kueche Display in echte openHAB-Items.',
  triggers: [
    triggers.ItemStateUpdateTrigger(RAW_ITEM),
    triggers.SystemStartlevelTrigger(100)
  ],
  execute: () => {
    try {
      const raw = rawState(RAW_ITEM);
      if (!raw || raw === 'NULL' || raw === 'UNDEF') {
        sendValue('NestHubKueche_TimerActive', 'OFF');
        sendValue('NestHubKueche_TimerCount', '0');
        sendValue('NestHubKueche_TimerSummary', '');
        sendValue('NestHubKueche_TimerError', 'Kein JSON vom Timer-Poller erhalten.');
        for (let index = 1; index <= SLOT_COUNT; index += 1) {
          clearSlot(index);
        }
        return;
      }

      const payload = JSON.parse(raw);
      const timers = Array.isArray(payload.timers) ? payload.timers.slice(0, SLOT_COUNT) : [];

      sendValue('NestHubKueche_TimerActive', timers.length > 0 ? 'ON' : 'OFF');
      sendValue('NestHubKueche_TimerCount', String(timers.length));
      sendValue('NestHubKueche_TimerSummary', timers.map(timer => timer.label || 'Timer').join(' | '));
      sendValue('NestHubKueche_TimerError', payload.error || '');
      sendValue('NestHubKueche_TimerLastSync', payload.fetchedAt || '');

      for (let index = 1; index <= SLOT_COUNT; index += 1) {
        const timer = timers[index - 1];
        if (timer) {
          fillSlot(index, timer);
        } else {
          clearSlot(index);
        }
      }
    } catch (e) {
      logger.error(`Google Hub Timer Bridge fehlgeschlagen: ${e}`);
      sendValue('NestHubKueche_TimerError', String(e));
      sendValue('NestHubKueche_TimerActive', 'OFF');
      sendValue('NestHubKueche_TimerCount', '0');
      for (let index = 1; index <= SLOT_COUNT; index += 1) {
        clearSlot(index);
      }
    }
  }
});
