/*
===============================================================================
Datei: neey_display_ui_feed_v7.js
Zweck: Reale SMA/openHAB-Werte fuer das NEEY Display v7 aufbereiten
===============================================================================
*/

const { rules, triggers, items, log } = require('openhab');

const logger = log('neey-ui-feed-v7');

const NOMINAL_PACK_KWH = 10.24;
const FALLBACK_PACK_VOLTAGE = 51.2;
const SMA_STATE_MAP = {
  '35': 'Fehler',
  '303': 'Aus',
  '307': 'OK',
  '308': 'Ein',
  '455': 'Warnung',
  '2291': 'Standby',
  '2292': 'Laden',
  '2293': 'Entladen',
  '2294': 'Fehler',
  '2295': 'Test'
};

let lastBleOnlineMs = 0;
let previousBleOnline = null;
let reconnectCount = 0;

function getItem(name) {
  try {
    return items.getItem(name);
  } catch (e) {
    logger.warn(`Item fehlt: ${name}`);
    return null;
  }
}

function textState(name, fallback = '') {
  const item = getItem(name);
  if (!item) return fallback;

  const state = String(item.state ?? '').trim();
  if (!state || state === 'NULL' || state === 'UNDEF') return fallback;
  return state;
}

function numberState(name, fallback = null) {
  const item = getItem(name);
  if (!item) return fallback;

  const raw = String(item.state ?? '').trim();
  if (!raw || raw === 'NULL' || raw === 'UNDEF') return fallback;

  const parsed = Number(raw.replace(',', '.').replace(/[^\d.+-]/g, ''));
  return Number.isFinite(parsed) ? parsed : fallback;
}

function energyStateKWh(name, fallbackKWh) {
  const item = getItem(name);
  if (!item) return fallbackKWh;

  const raw = String(item.state ?? '').trim();
  if (!raw || raw === 'NULL' || raw === 'UNDEF') return fallbackKWh;

  const parsed = Number(raw.replace(',', '.').replace(/[^\d.+-]/g, ''));
  if (!Number.isFinite(parsed)) return fallbackKWh;

  const lower = raw.toLowerCase();
  if (lower.includes('kwh')) return parsed;
  if (lower.includes('wh')) return parsed / 1000;
  return parsed > 1000 ? parsed / 1000 : parsed;
}

function mappedState(name, fallback = '--') {
  const raw = textState(name, fallback);
  return SMA_STATE_MAP[raw] ?? raw;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function round(value, digits) {
  const factor = Math.pow(10, digits);
  return Math.round(value * factor) / factor;
}

function sendNumber(name, value, digits = 0) {
  if (!Number.isFinite(value)) return;

  const item = getItem(name);
  if (!item) return;

  const normalized = digits > 0 ? round(value, digits) : Math.round(value);
  item.sendCommandIfDifferent(normalized);
}

function sendText(name, value) {
  const item = getItem(name);
  if (!item) return;

  item.sendCommandIfDifferent(String(value ?? ''));
}

function formatCellNumber(index) {
  return String(index).padStart(2, '0');
}

function collectCellData() {
  const cells = [];

  for (let i = 1; i <= 16; i++) {
    const id = formatCellNumber(i);
    const voltage = numberState(`Neey_Cell_${id}_Voltage`, null);
    const resistance = numberState(`Neey_Cell_${id}_Resistance`, null);

    cells.push({
      index: i,
      voltage,
      resistance
    });
  }

  return cells;
}

function averageOf(values) {
  const valid = values.filter(v => Number.isFinite(v));
  if (!valid.length) return null;
  return valid.reduce((sum, value) => sum + value, 0) / valid.length;
}

function rankLabel(entry, formatter) {
  return `Z${formatCellNumber(entry.index)} ${formatter(entry)}`;
}

function buildRanking(entries, key, formatter, descending = true, limit = 3) {
  return entries
    .filter(entry => Number.isFinite(entry[key]))
    .sort((a, b) => descending ? b[key] - a[key] : a[key] - b[key])
    .slice(0, limit)
    .map(entry => rankLabel(entry, formatter))
    .join(' | ');
}

function balanceScoreFromDelta(delta) {
  if (!Number.isFinite(delta)) return 0;
  if (delta <= 0.003) return 96;
  if (delta <= 0.006) return 90;
  if (delta <= 0.010) return 80;
  if (delta <= 0.015) return 68;
  if (delta <= 0.020) return 55;
  return 35;
}

function healthFromState(bleOnline, delta, ovp, uvp, lineR) {
  if (!bleOnline) {
    return {
      state: 'BLE OFF',
      reason: 'Keine BLE Daten vom Balancer',
      score: 0
    };
  }

  if (ovp > 0 || uvp > 0) {
    return {
      state: 'WARN',
      reason: 'Spannungs-Schutzbit aktiv',
      score: 25
    };
  }

  if (delta >= 0.030) {
    return {
      state: 'WARN',
      reason: `Hohe Zelldifferenz ${delta.toFixed(3)}V`,
      score: 30
    };
  }

  if (lineR > 0 || delta >= 0.015) {
    return {
      state: 'CHECK',
      reason: `Pack beobachten, Delta ${delta.toFixed(3)}V`,
      score: 62
    };
  }

  return {
    state: 'OK',
    reason: 'Daten frisch und plausibel',
    score: clamp(100 - Math.round(delta * 2500), 82, 100)
  };
}

function updateUi() {
  const nowMs = Date.now();

  const operationStatus = textState('Neey_Operation_Status', '');
  const bleOnline = operationStatus.toLowerCase() === 'online' || textState('Neey_BLE_Online', 'OFF') === 'ON';
  const balancing = textState('Neey_Balancing', 'OFF') === 'ON';

  if (bleOnline) {
    if (previousBleOnline === false) reconnectCount++;
    lastBleOnlineMs = nowMs;
  }
  previousBleOnline = bleOnline;

  const soc = numberState('SunnyIsland_Battery_SOC', 0);
  const chargeW = numberState('SunnyIsland_Battery_ChargePower', 0);
  const dischargeW = numberState('SunnyIsland_Battery_DischargePower', 0);
  const batteryPowerW = chargeW - dischargeW;
  const totalVoltage = numberState('Neey_Total_Voltage', FALLBACK_PACK_VOLTAGE);
  const batteryCurrentA = totalVoltage > 1 ? batteryPowerW / totalVoltage : 0;

  const capacityKWh = energyStateKWh('SunnyIsland_Battery_NominalCapacity', NOMINAL_PACK_KWH);
  const capacityAh = totalVoltage > 1 ? (capacityKWh * 1000) / totalVoltage : (capacityKWh * 1000 / FALLBACK_PACK_VOLTAGE);
  const energyKWh = capacityKWh * soc / 100;
  const soh = clamp((capacityKWh / NOMINAL_PACK_KWH) * 100, 0, 100);

  const pvPowerW = numberState('Tripower_AC_ActivePower',
    (numberState('Tripower_DC_A_Power', 0) + numberState('Tripower_DC_B_Power', 0)));
  const housePowerW = numberState('TotalPowerConsumption', numberState('PowerConsumptionBatIncl', 0));
  const gridImportW = numberState('Netzbezug_Filtered', numberState('Netzbezug', 0));
  const gridExportW = numberState('Einspeisung', 0);
  const gridPowerW = gridImportW - gridExportW;

  const deltaCellV = numberState('Neey_Delta_Cell_Voltage', 0);
  const minCellV = numberState('Neey_Min_Cell_Voltage', 0);
  const balancerCurrentA = numberState('Neey_Balancing_Current', 0);
  const tempBattery = numberState('SunnyIsland_Battery_Temperature', numberState('Neey_Temperature_1', 0));

  const ovp = numberState('Neey_OVP_Bitmask', 0);
  const uvp = numberState('Neey_UVP_Bitmask', 0);
  const lineR = numberState('Neey_LineR_Bitmask', 0);

  const health = healthFromState(bleOnline, deltaCellV, ovp, uvp, lineR);
  const balanceScore = balanceScoreFromDelta(deltaCellV);
  const balanceWindowPct = clamp(Math.round((soc - 70) * 3.3), 0, 100);
  const dataAgeS = bleOnline ? 0 : (lastBleOnlineMs > 0 ? Math.floor((nowMs - lastBleOnlineMs) / 1000) : 9999);

  let balanceAdvice = 'Pack wirkt unauffaellig';
  if (!bleOnline) {
    balanceAdvice = 'NEEY zuerst per BLE verbinden';
  } else if (deltaCellV >= 0.020) {
    balanceAdvice = 'Erst voll laden, dann Balancing laufen lassen';
  } else if (soc < 90) {
    balanceAdvice = 'Fuer Balancing SOC ueber 90 Prozent anstreben';
  } else if (balancing) {
    balanceAdvice = 'Balancer laufen lassen, Delta sinkt';
  }

  const sunnyIslandState = mappedState('SunnyIsland_Battery_Status', mappedState('SunnyIsland_Status', '--'));
  const tripowerState = mappedState('Tripower_Status', '--');
  const climateReason = tempBattery > 0 ? `Packtemp ${tempBattery.toFixed(1)}C` : 'Kein separates Klimasignal';
  const gridText = gridPowerW < 0
    ? `Einspeisung ${Math.abs(Math.round(gridPowerW))}W`
    : `Bezug ${Math.round(gridPowerW)}W`;

  const cells = collectCellData();
  const averageCellVoltage = numberState('Neey_Average_Cell_Voltage', averageOf(cells.map(cell => cell.voltage)));
  const averageResistance = averageOf(cells.map(cell => cell.resistance));
  const enrichedCells = cells.map(cell => {
    const voltageDeviationV = Number.isFinite(cell.voltage) && Number.isFinite(averageCellVoltage)
      ? Math.abs(cell.voltage - averageCellVoltage)
      : null;
    const resistanceScore = Number.isFinite(cell.resistance) && Number.isFinite(averageResistance) && averageResistance > 0
      ? cell.resistance / averageResistance
      : null;
    const voltageScore = Number.isFinite(voltageDeviationV)
      ? voltageDeviationV * 1000
      : null;
    const combinedScore = Number.isFinite(voltageScore) || Number.isFinite(resistanceScore)
      ? (Number.isFinite(voltageScore) ? voltageScore : 0) + (Number.isFinite(resistanceScore) ? resistanceScore * 8 : 0)
      : null;

    return {
      ...cell,
      voltageDeviationV,
      resistanceScore,
      combinedScore
    };
  });

  const validVoltageCells = enrichedCells.filter(cell => Number.isFinite(cell.voltageDeviationV));
  const validResistanceCells = enrichedCells.filter(cell => Number.isFinite(cell.resistance));
  const validOverallCells = enrichedCells.filter(cell => Number.isFinite(cell.combinedScore));

  const worstVoltageCell = validVoltageCells.slice().sort((a, b) => b.voltageDeviationV - a.voltageDeviationV)[0];
  const bestVoltageCell = validVoltageCells.slice().sort((a, b) => a.voltageDeviationV - b.voltageDeviationV)[0];
  const worstResistanceCell = validResistanceCells.slice().sort((a, b) => b.resistance - a.resistance)[0];
  const bestResistanceCell = validResistanceCells.slice().sort((a, b) => a.resistance - b.resistance)[0];
  const worstOverallCell = validOverallCells.slice().sort((a, b) => b.combinedScore - a.combinedScore)[0];
  const bestOverallCell = validOverallCells.slice().sort((a, b) => a.combinedScore - b.combinedScore)[0];

  const voltageRanking = buildRanking(
    validVoltageCells,
    'voltageDeviationV',
    entry => `${(entry.voltageDeviationV * 1000).toFixed(1)}mV`,
    true
  ) || 'Keine Spannungsdaten';
  const resistanceRanking = buildRanking(
    validResistanceCells,
    'resistance',
    entry => `${entry.resistance.toFixed(3)}`,
    true
  ) || 'Keine Widerstandsdaten';
  const overallRanking = buildRanking(
    validOverallCells,
    'combinedScore',
    entry => `Score ${entry.combinedScore.toFixed(1)}`,
    true
  ) || 'Keine Bewertungsdaten';
  const analysisSummary = worstOverallCell && bestOverallCell
    ? `Schlecht Z${formatCellNumber(worstOverallCell.index)} | Gut Z${formatCellNumber(bestOverallCell.index)}`
    : 'Analyse wartet auf Daten';

  sendNumber('Neey_UI_SOC', soc, 1);
  sendNumber('Neey_UI_Energy_kWh', energyKWh, 2);
  sendNumber('Neey_UI_Power_W', batteryPowerW, 0);
  sendNumber('Neey_UI_Current_A', batteryCurrentA, 2);
  sendNumber('Neey_UI_SOH', soh, 1);
  sendNumber('Neey_UI_Capacity_kWh', capacityKWh, 2);
  sendNumber('Neey_UI_Capacity_Ah', capacityAh, 1);
  sendNumber('Neey_UI_EFC', 0, 1);
  sendNumber('Neey_UI_Efficiency', 100, 1);
  sendNumber('Neey_UI_Cabinet_Temp', tempBattery, 1);
  sendNumber('Neey_UI_Cabinet_Humidity', 0, 1);
  sendNumber('Neey_UI_Dewpoint', 0, 1);
  sendNumber('Neey_UI_Charged_Today_kWh', 0, 2);
  sendNumber('Neey_UI_Discharged_Today_kWh', 0, 2);
  sendNumber('Neey_UI_Max_Delta_Today', deltaCellV, 3);
  sendNumber('Neey_UI_Balancer_Time_Today_h', 0, 2);
  sendNumber('Neey_UI_Health_Score', health.score, 0);
  sendNumber('Neey_UI_Data_Age_s', dataAgeS, 0);
  sendNumber('Neey_UI_BLE_Reconnects', reconnectCount, 0);
  sendNumber('Neey_UI_MQTT_Latency_ms', 0, 0);
  sendNumber('Neey_UI_PV_Power_W', pvPowerW, 0);
  sendNumber('Neey_UI_House_Power_W', housePowerW, 0);
  sendNumber('Neey_UI_Grid_Power_W', gridPowerW, 0);
  sendNumber('Neey_UI_Balance_Score', balanceScore, 0);
  sendNumber('Neey_UI_Balance_Window_Pct', balanceWindowPct, 0);
  sendNumber('Neey_UI_CapTest_Progress_Pct', 0, 0);
  sendNumber('Neey_UI_CapTest_Discharged_kWh', 0, 2);
  sendNumber('Neey_UI_CapTest_Ah', 0, 1);
  sendNumber('Neey_UI_CapTest_Min_Cell_V', minCellV, 2);
  sendNumber('Neey_Analysis_Min_Cell', numberState('Neey_Min_Voltage_Cell', 0), 0);
  sendNumber('Neey_Analysis_Max_Cell', numberState('Neey_Max_Voltage_Cell', 0), 0);
  sendNumber('Neey_Analysis_Worst_Voltage_Cell', worstVoltageCell ? worstVoltageCell.index : 0, 0);
  sendNumber('Neey_Analysis_Best_Voltage_Cell', bestVoltageCell ? bestVoltageCell.index : 0, 0);
  sendNumber('Neey_Analysis_Worst_Resistance_Cell', worstResistanceCell ? worstResistanceCell.index : 0, 0);
  sendNumber('Neey_Analysis_Best_Resistance_Cell', bestResistanceCell ? bestResistanceCell.index : 0, 0);
  sendNumber('Neey_Analysis_Worst_Overall_Cell', worstOverallCell ? worstOverallCell.index : 0, 0);
  sendNumber('Neey_Analysis_Best_Overall_Cell', bestOverallCell ? bestOverallCell.index : 0, 0);
  sendNumber('Neey_Analysis_Worst_Voltage_Deviation_mV', (worstVoltageCell ? worstVoltageCell.voltageDeviationV : 0) * 1000, 1);
  sendNumber('Neey_Analysis_Best_Voltage_Deviation_mV', (bestVoltageCell ? bestVoltageCell.voltageDeviationV : 0) * 1000, 1);
  sendNumber('Neey_Analysis_Worst_Resistance_Value', worstResistanceCell ? worstResistanceCell.resistance : 0, 3);
  sendNumber('Neey_Analysis_Best_Resistance_Value', bestResistanceCell ? bestResistanceCell.resistance : 0, 3);

  sendText('Neey_UI_Health_State', health.state);
  sendText('Neey_UI_Health_Reason', bleOnline ? health.reason : `${health.reason} | ${climateReason}`);
  sendText('Neey_UI_Balance_Advice', balanceAdvice);
  sendText('Neey_UI_CapTest_State', 'INAKTIV');
  sendText('Neey_UI_SunnyIsland_State', sunnyIslandState);
  sendText('Neey_UI_Tripower_State', tripowerState);
  sendText('Neey_UI_Event_1', bleOnline ? 'OK BLE online' : 'WARN BLE offline');
  sendText('Neey_UI_Event_2', `Delta ${deltaCellV.toFixed(3)}V | Bal ${balancerCurrentA.toFixed(1)}A`);
  sendText('Neey_UI_Event_3', `SOC ${soc.toFixed(0)}% | Pack ${totalVoltage.toFixed(2)}V`);
  sendText('Neey_UI_Event_4', `PV ${Math.round(pvPowerW)}W | Haus ${Math.round(housePowerW)}W`);
  sendText('Neey_UI_Event_5', `Netz ${gridText}`);
  sendText('Neey_UI_Event_6', `SI ${sunnyIslandState} | TP ${tripowerState}`);
  sendText('Neey_Analysis_Voltage_Ranking', voltageRanking);
  sendText('Neey_Analysis_Resistance_Ranking', resistanceRanking);
  sendText('Neey_Analysis_Overall_Ranking', overallRanking);
  sendText('Neey_Analysis_Summary', analysisSummary);
}

rules.JSRule({
  name: 'NEEY Display v7 UI Feed',
  description: 'Mappt reale SMA/openHAB-Werte auf die MQTT-UI-Items fuer das NEEY Display.',
  triggers: [
    triggers.GenericCronTrigger('0/5 * * * * ?'),
    triggers.ItemStateChangeTrigger('Neey_BLE_Online'),
    triggers.ItemStateChangeTrigger('Netzbezug'),
    triggers.ItemStateChangeTrigger('Netzbezug_Filtered'),
    triggers.ItemStateChangeTrigger('Einspeisung'),
    triggers.ItemStateChangeTrigger('Tripower_AC_ActivePower'),
    triggers.ItemStateChangeTrigger('TotalPowerConsumption'),
    triggers.ItemStateChangeTrigger('PowerConsumptionBatIncl'),
    triggers.ItemStateChangeTrigger('SunnyIsland_Battery_ChargePower'),
    triggers.ItemStateChangeTrigger('SunnyIsland_Battery_DischargePower')
  ],
  execute: () => {
    try {
      updateUi();
    } catch (e) {
      logger.error(`UI feed failed: ${e}`);
    }
  }
});
