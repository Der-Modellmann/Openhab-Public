/*
===============================================================================
Datei: robocock_room_selection.js
Zweck: Mehrfachauswahl von Roborock-Raeumen ueber einzelne Schalter
Stand: 2026-07-29
===============================================================================
*/

const { rules, triggers, items, log } = require('openhab');

const logger = log('robocock-room-selection');

const ROOM_SWITCHES = [
  { itemName: 'RoboCock_Room_Flur2', segmentId: 16, label: 'Flur2' },
  { itemName: 'RoboCock_Room_Kueche1', segmentId: 17, label: 'Kueche1' },
  { itemName: 'RoboCock_Room_Speisekammer', segmentId: 18, label: 'Speisekammer' },
  { itemName: 'RoboCock_Room_Schlafzimmer', segmentId: 19, label: 'Schlafzimmer' },
  { itemName: 'RoboCock_Room_Flur1', segmentId: 20, label: 'Flur1' },
  { itemName: 'RoboCock_Room_Bad1', segmentId: 21, label: 'Bad1' },
  { itemName: 'RoboCock_Room_KellerEG', segmentId: 22, label: 'Keller EG' },
  { itemName: 'RoboCock_Room_Flur', segmentId: 23, label: 'Flur' }
];

const START_ITEM = 'RoboCock_RoomSelectionStart';
const RESET_ITEM = 'RoboCock_RoomSelectionReset';
const STATUS_ITEM = 'RoboCock_RoomSelectionStatus';
const COMMANDS_ITEM = 'RoboCock_Commands';

function getItemState(itemName) {
  try {
    const item = items.getItem(itemName);
    return String(item.state ?? '').trim();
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

function getSelectedRooms() {
  return ROOM_SWITCHES.filter(room => getItemState(room.itemName) === 'ON');
}

function updateSelectionStatus(customMessage) {
  if (customMessage) {
    postUpdate(STATUS_ITEM, customMessage);
    return;
  }

  const selectedRooms = getSelectedRooms();
  if (selectedRooms.length === 0) {
    postUpdate(STATUS_ITEM, 'Keine Raeume ausgewaehlt');
    return;
  }

  const labels = selectedRooms.map(room => room.label).join(', ');
  postUpdate(STATUS_ITEM, `Ausgewaehlt: ${labels}`);
}

function resetSelection() {
  for (const room of ROOM_SWITCHES) {
    postUpdate(room.itemName, 'OFF');
  }

  postUpdate(START_ITEM, 'OFF');
  postUpdate(RESET_ITEM, 'OFF');
  updateSelectionStatus('Keine Raeume ausgewaehlt');
}

function startSegmentCleaning() {
  const selectedRooms = getSelectedRooms();
  postUpdate(START_ITEM, 'OFF');

  if (selectedRooms.length === 0) {
    updateSelectionStatus('Keine Raeume ausgewaehlt');
    return;
  }

  const segments = selectedRooms.map(room => room.segmentId);
  const labels = selectedRooms.map(room => room.label).join(', ');
  const payload = `app_segment_clean,[{"segments":[${segments.join(',')}],"repeat":1}]`;

  try {
    sendCommand(COMMANDS_ITEM, payload);
    updateSelectionStatus(`Gestartet: ${labels}`);
    logger.info(`Mehrraum-Reinigung gestartet: ${payload}`);
  } catch (e) {
    const details = String(e && e.message ? e.message : e);
    updateSelectionStatus(`Start fehlgeschlagen: ${details}`);
    logger.error(`Mehrraum-Reinigung fehlgeschlagen: ${details}`);
  }
}

rules.JSRule({
  name: 'RoboCock - Mehrraum Status',
  description: 'Aktualisiert den Status der Mehrfachauswahl fuer Roborock.',
  triggers: [
    triggers.SystemStartlevelTrigger(100),
    ...ROOM_SWITCHES.map(room => triggers.ItemStateChangeTrigger(room.itemName))
  ],
  execute: () => {
    try {
      updateSelectionStatus();
    } catch (e) {
      logger.error(`Status-Regel fehlgeschlagen: ${e}`);
    }
  }
});

rules.JSRule({
  name: 'RoboCock - Mehrraum Reset',
  description: 'Loescht die ausgewaehlten Roborock-Raeume.',
  triggers: [
    triggers.ItemStateChangeTrigger(RESET_ITEM)
  ],
  execute: event => {
    try {
      const newState = event && event.newState ? String(event.newState) : getItemState(RESET_ITEM);
      if (newState !== 'ON') {
        return;
      }

      resetSelection();
    } catch (e) {
      logger.error(`Reset-Regel fehlgeschlagen: ${e}`);
    }
  }
});

rules.JSRule({
  name: 'RoboCock - Mehrraum Start',
  description: 'Startet eine Roborock-Reinigung fuer mehrere ausgewaehlte Raeume.',
  triggers: [
    triggers.ItemStateChangeTrigger(START_ITEM)
  ],
  execute: event => {
    try {
      const newState = event && event.newState ? String(event.newState) : getItemState(START_ITEM);
      if (newState !== 'ON') {
        return;
      }

      startSegmentCleaning();
    } catch (e) {
      logger.error(`Start-Regel fehlgeschlagen: ${e}`);
      updateSelectionStatus('Start fehlgeschlagen');
      postUpdate(START_ITEM, 'OFF');
    }
  }
});
