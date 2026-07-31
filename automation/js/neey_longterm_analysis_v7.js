/*
===============================================================================
Datei: neey_longterm_analysis_v7.js
Zweck: Langzeitbewertung fuer NEEY-Zellen ueber 7 und 30 Tage
===============================================================================
*/

const { rules, triggers, items, time, log } = require('openhab');

const logger = log('neey-longterm-v7');
const CELL_COUNT = 16;

function getItem(name) {
  try {
    return items.getItem(name);
  } catch (e) {
    logger.warn(`Item fehlt: ${name}`);
    return null;
  }
}

function numeric(value) {
  if (value === null || value === undefined) return null;

  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }

  if (value.numericState !== undefined && value.numericState !== null) {
    const n = Number(value.numericState);
    return Number.isFinite(n) ? n : null;
  }

  const raw = String(value.state ?? value).trim();
  if (!raw || raw === 'NULL' || raw === 'UNDEF') return null;

  const parsed = Number(raw.replace(',', '.').replace(/[^\d.+-]/g, ''));
  return Number.isFinite(parsed) ? parsed : null;
}

function formatCell(index) {
  return `Z${String(index).padStart(2, '0')}`;
}

function sendNumber(name, value, digits = 0) {
  if (!Number.isFinite(value)) return;
  const item = getItem(name);
  if (!item) return;

  const factor = Math.pow(10, digits);
  const normalized = digits > 0 ? Math.round(value * factor) / factor : Math.round(value);
  item.sendCommandIfDifferent(normalized);
}

function sendText(name, value) {
  const item = getItem(name);
  if (!item) return;
  item.sendCommandIfDifferent(String(value ?? ''));
}

function readStates(itemName, days) {
  const item = getItem(itemName);
  if (!item) return [];

  const end = time.toZDT();
  const start = end.minusDays(days);
  const persisted = item.persistence.getAllStatesBetween(start, end);
  const values = [];

  for (const entry of persisted) {
    const n = numeric(entry);
    if (n !== null) values.push(n);
  }

  if (!values.length) {
    const current = numeric(item);
    if (current !== null) values.push(current);
  }

  return values;
}

function countCellHits(itemName, days) {
  const values = readStates(itemName, days);
  const hits = {};

  for (let i = 1; i <= CELL_COUNT; i++) {
    hits[i] = 0;
  }

  for (const value of values) {
    const rounded = Math.round(value);
    if (rounded >= 1 && rounded <= CELL_COUNT) {
      hits[rounded]++;
    }
  }

  return hits;
}

function average(values) {
  const valid = values.filter(v => Number.isFinite(v));
  if (!valid.length) return null;
  return valid.reduce((sum, value) => sum + value, 0) / valid.length;
}

function buildLongtermScores(days) {
  const minHits = countCellHits('Neey_Min_Voltage_Cell', days);
  const maxHits = countCellHits('Neey_Max_Voltage_Cell', days);
  const resistanceAvg = {};
  const result = [];

  for (let i = 1; i <= CELL_COUNT; i++) {
    const id = String(i).padStart(2, '0');
    resistanceAvg[i] = average(readStates(`Neey_Cell_${id}_Resistance`, days));
  }

  let maxVoltageHits = 0;
  let minResistance = Number.POSITIVE_INFINITY;
  let maxResistance = Number.NEGATIVE_INFINITY;

  for (let i = 1; i <= CELL_COUNT; i++) {
    const totalHits = (minHits[i] || 0) + (maxHits[i] || 0);
    if (totalHits > maxVoltageHits) maxVoltageHits = totalHits;

    if (Number.isFinite(resistanceAvg[i])) {
      if (resistanceAvg[i] < minResistance) minResistance = resistanceAvg[i];
      if (resistanceAvg[i] > maxResistance) maxResistance = resistanceAvg[i];
    }
  }

  for (let i = 1; i <= CELL_COUNT; i++) {
    const totalHits = (minHits[i] || 0) + (maxHits[i] || 0);
    const voltageScore = maxVoltageHits > 0 ? (totalHits / maxVoltageHits) * 100 : 0;
    const resistanceScore = Number.isFinite(resistanceAvg[i]) && Number.isFinite(minResistance) && Number.isFinite(maxResistance) && maxResistance > minResistance
      ? ((resistanceAvg[i] - minResistance) / (maxResistance - minResistance)) * 100
      : 0;
    const overallScore = (voltageScore * 0.65) + (resistanceScore * 0.35);

    result.push({
      index: i,
      totalHits,
      minHits: minHits[i] || 0,
      maxHits: maxHits[i] || 0,
      resistanceAvg: Number.isFinite(resistanceAvg[i]) ? resistanceAvg[i] : null,
      voltageScore,
      resistanceScore,
      overallScore
    });
  }

  return result;
}

function ranking(entries, key, formatter, limit = 3, descending = true) {
  return entries
    .filter(entry => Number.isFinite(entry[key]))
    .sort((a, b) => descending ? b[key] - a[key] : a[key] - b[key])
    .slice(0, limit)
    .map(entry => `${formatCell(entry.index)} ${formatter(entry)}`)
    .join(' | ');
}

function updatePeriod(days, suffix) {
  const scores = buildLongtermScores(days);
  const byOverallWorst = scores.slice().sort((a, b) => b.overallScore - a.overallScore);
  const byOverallBest = scores.slice().sort((a, b) => a.overallScore - b.overallScore);
  const byVoltageWorst = scores.slice().sort((a, b) => b.totalHits - a.totalHits);
  const byResistanceWorst = scores
    .filter(entry => Number.isFinite(entry.resistanceAvg))
    .sort((a, b) => b.resistanceAvg - a.resistanceAvg);

  const worstOverall = byOverallWorst[0];
  const bestOverall = byOverallBest[0];
  const worstVoltage = byVoltageWorst[0];
  const worstResistance = byResistanceWorst[0];

  sendNumber(`Neey_Longterm_Worst_Overall_Cell_${suffix}`, worstOverall ? worstOverall.index : 0, 0);
  sendNumber(`Neey_Longterm_Best_Overall_Cell_${suffix}`, bestOverall ? bestOverall.index : 0, 0);
  sendNumber(`Neey_Longterm_Worst_Voltage_Cell_${suffix}`, worstVoltage ? worstVoltage.index : 0, 0);
  sendNumber(`Neey_Longterm_Worst_Resistance_Cell_${suffix}`, worstResistance ? worstResistance.index : 0, 0);

  sendText(
    `Neey_Longterm_Voltage_Ranking_${suffix}`,
    ranking(scores, 'totalHits', entry => `${entry.totalHits}x`, 4, true) || 'Keine Langzeitdaten'
  );
  sendText(
    `Neey_Longterm_Resistance_Ranking_${suffix}`,
    ranking(scores, 'resistanceAvg', entry => entry.resistanceAvg.toFixed(3), 4, true) || 'Keine Langzeitdaten'
  );
  sendText(
    `Neey_Longterm_Overall_Ranking_${suffix}`,
    ranking(scores, 'overallScore', entry => `Score ${entry.overallScore.toFixed(1)}`, 4, true) || 'Keine Langzeitdaten'
  );

  return {
    worstOverall,
    bestOverall,
    worstVoltage,
    worstResistance
  };
}

function updateLongtermAnalysis() {
  const sevenDays = updatePeriod(7, '7d');
  const thirtyDays = updatePeriod(30, '30d');

  let summary = 'Langzeitdaten werden gesammelt';
  if (sevenDays.worstOverall && thirtyDays.worstOverall) {
    if (sevenDays.worstOverall.index === thirtyDays.worstOverall.index) {
      summary = `${formatCell(thirtyDays.worstOverall.index)} ist ueber 7d und 30d der staendigste Ausreisser`;
    } else {
      summary = `7d kritisch ${formatCell(sevenDays.worstOverall.index)} | 30d kritisch ${formatCell(thirtyDays.worstOverall.index)}`;
    }
  }

  sendText('Neey_Longterm_Trend_Summary', summary);
}

rules.JSRule({
  name: 'NEEY Longterm Analysis v7',
  description: 'Berechnet 7- und 30-Tage-Zellrankings fuer Spannungs- und Widerstandstrends.',
  triggers: [
    triggers.GenericCronTrigger('0 17 0/6 * * ?')
  ],
  execute: () => {
    try {
      updateLongtermAnalysis();
    } catch (e) {
      logger.error(`Longterm analysis failed: ${e}`);
    }
  }
});

try {
  updateLongtermAnalysis();
} catch (e) {
  logger.warn(`Initial longterm analysis skipped: ${e}`);
}
