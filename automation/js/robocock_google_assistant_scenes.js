/*
===============================================================================
Datei: robocock_google_assistant_scenes.js
Zweck: Google-Assistant-Szenen fuer direkte Roborock-Raumreinigung
Stand: 2026-07-29
===============================================================================
*/

const { rules, triggers, items, log } = require('openhab');

const logger = log('robocock-google-scenes');

const COMMANDS_ITEM = 'RoboCock_Commands';
const STATUS_ITEM = 'RoboCock_RoomSelectionStatus';

const GOOGLE_ROOM_SCENES = [
  { itemName: 'RoboCock_GA_Flur2Sauber', segmentId: 16, label: 'Flur2' },
  { itemName: 'RoboCock_GA_KuecheSauber', segmentId: 17, label: 'Kueche1' },
  { itemName: 'RoboCock_GA_SpeisekammerSauber', segmentId: 18, label: 'Speisekammer' },
  { itemName: 'RoboCock_GA_SchlafzimmerSauber', segmentId: 19, label: 'Schlafzimmer' },
  { itemName: 'RoboCock_GA_Flur1Sauber', segmentId: 20, label: 'Flur1' },
  { itemName: 'RoboCock_GA_BadSauber', segmentId: 21, label: 'Bad1' },
  { itemName: 'RoboCock_GA_KellerEGSauber', segmentId: 22, label: 'Keller EG' },
  { itemName: 'RoboCock_GA_FlurSauber', segmentId: 23, label: 'Flur' }
];

function getItemState(itemName) {
  try {
    return String(items.getItem(itemName).state ?? '').trim();
  } catch (e) {
    logger.warn(`Item ${itemName} konnte nicht gelesen werden: ${e}`);
    return '';
  }
}

function postUpdate(itemName, value) {
  items.getItem(itemName).postUpdate(String(value));
}

function sendCommand(itemName, value) {
  items.getItem(itemName).sendCommand(String(value));
}

function triggerRoomScene(scene) {
  const payload = `app_segment_clean,[${scene.segmentId}]`;

  try {
    sendCommand(COMMANDS_ITEM, payload);
    postUpdate(STATUS_ITEM, `Google Szene gestartet: ${scene.label}`);
    logger.info(`Google Raum-Szene gestartet (${scene.label}): ${payload}`);
  } catch (e) {
    const details = String(e && e.message ? e.message : e);
    postUpdate(STATUS_ITEM, `Google Szene fehlgeschlagen: ${scene.label}`);
    logger.error(`Google Raum-Szene fehlgeschlagen (${scene.label}): ${details}`);
  } finally {
    postUpdate(scene.itemName, 'OFF');
  }
}

rules.JSRule({
  name: 'RoboCock - Google Raum Szenen',
  description: 'Startet Roborock-Raumreinigungen ueber Google-Assistant-Szenen.',
  triggers: GOOGLE_ROOM_SCENES.map(scene => triggers.ItemStateChangeTrigger(scene.itemName)),
  execute: event => {
    try {
      const itemName = event && event.itemName ? String(event.itemName) : '';
      if (!itemName) {
        return;
      }

      const newState = event && event.newState ? String(event.newState) : getItemState(itemName);
      if (newState !== 'ON') {
        return;
      }

      const scene = GOOGLE_ROOM_SCENES.find(entry => entry.itemName === itemName);
      if (!scene) {
        return;
      }

      triggerRoomScene(scene);
    } catch (e) {
      logger.error(`Google-Szenen-Regel fehlgeschlagen: ${e}`);
    }
  }
});
