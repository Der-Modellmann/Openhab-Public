/*
===============================================================================
Datei: neey_display_history_bridge_v7.js
Zweck: openHAB liefert historische Graphdaten an das ESP32-Display v7 Max-Ausbau
===============================================================================

Kurz gesagt:
------------
Der ESP32 fragt "Gib mir den Verlauf von X für Zeitraum Y".
openHAB liest aus Persistence und sendet eine kleine, komprimierte Datenreihe.

Beispiel:
---------
ESP sendet:
  Neey_History_Request = "delta|4h"

openHAB antwortet:
  Neey_History_Response =
  "delta|4h|V|0.006|0.061|0.024|0.012|0.010,0.011,..."

Warum so?
---------
Ein ESP32 soll nicht hunderte Graphen dauerhaft im RAM halten.
Darum gibt es nur einen Universalgraphen. Die Daten kommen bei Bedarf aus
openHAB.

Voraussetzungen:
----------------
1. openHAB JS Scripting Add-on ist installiert.
2. Die Items unten im METRICS-Block existieren.
3. Die Items sind in Persistence enthalten.
4. Neey_History_Request und Neey_History_Response existieren.

===============================================================================
*/

const { rules, triggers, items, time, log } = require('openhab');

const logger = log('neey-history-v7');


// -----------------------------------------------------------------------------
// Metrik-Mapping
// -----------------------------------------------------------------------------
//
// Links:  Name, den der ESP anfragt.
// Rechts: openHAB-Item, aus dem historische Werte gelesen werden.
//
// Beispiel:
//   ESP fragt "power_w|4h"
//   openHAB liest Item "Neey_UI_Power_W"
// -----------------------------------------------------------------------------

const METRICS = {
  soc:                 { item: 'Neey_UI_SOC', unit: '%' },
  energy_kwh:          { item: 'Neey_UI_Energy_kWh', unit: 'kWh' },
  power_w:             { item: 'Neey_UI_Power_W', unit: 'W' },
  current_a:           { item: 'Neey_UI_Current_A', unit: 'A' },

  pack_v:              { item: 'Neey_Total_Voltage', unit: 'V' },
  delta:               { item: 'Neey_Delta_Cell_Voltage', unit: 'V' },
  avg_cell_v:          { item: 'Neey_Average_Cell_Voltage', unit: 'V' },
  min_cell_v:          { item: 'Neey_Min_Cell_Voltage', unit: 'V' },
  max_cell_v:          { item: 'Neey_Max_Cell_Voltage', unit: 'V' },
  balancer_a:          { item: 'Neey_Balancing_Current', unit: 'A' },
  temp1:               { item: 'Neey_Temperature_1', unit: 'C' },
  temp2:               { item: 'Neey_Temperature_2', unit: 'C' },

  cabinet_temp:        { item: 'Neey_UI_Cabinet_Temp', unit: 'C' },
  cabinet_humidity:    { item: 'Neey_UI_Cabinet_Humidity', unit: '%' },
  dewpoint:            { item: 'Neey_UI_Dewpoint', unit: 'C' },
  rssi:                { item: 'Neey_ESP_RSSI', unit: 'dBm' },

  soh:                 { item: 'Neey_UI_SOH', unit: '%' },
  capacity_kwh:        { item: 'Neey_UI_Capacity_kWh', unit: 'kWh' },
  capacity_ah:         { item: 'Neey_UI_Capacity_Ah', unit: 'Ah' },
  efficiency:          { item: 'Neey_UI_Efficiency', unit: '%' },
  efc:                 { item: 'Neey_UI_EFC', unit: '' },

  charged_today_kwh:   { item: 'Neey_UI_Charged_Today_kWh', unit: 'kWh' },
  discharged_today_kwh:{ item: 'Neey_UI_Discharged_Today_kWh', unit: 'kWh' },
  max_delta_today:     { item: 'Neey_UI_Max_Delta_Today', unit: 'V' },
  balancer_time_today_h:{ item: 'Neey_UI_Balancer_Time_Today_h', unit: 'h' },

  pv_power_w:          { item: 'Neey_UI_PV_Power_W', unit: 'W' },
  house_power_w:       { item: 'Neey_UI_House_Power_W', unit: 'W' },
  grid_power_w:        { item: 'Neey_UI_Grid_Power_W', unit: 'W' },
  health_score:        { item: 'Neey_UI_Health_Score', unit: '%' },
  data_age_s:          { item: 'Neey_UI_Data_Age_s', unit: 's' },
  balance_score:       { item: 'Neey_UI_Balance_Score', unit: '%' },
  balance_window_pct:  { item: 'Neey_UI_Balance_Window_Pct', unit: '%' },
  captest_progress:    { item: 'Neey_UI_CapTest_Progress_Pct', unit: '%' },
  captest_kwh:         { item: 'Neey_UI_CapTest_Discharged_kWh', unit: 'kWh' },
  captest_ah:          { item: 'Neey_UI_CapTest_Ah', unit: 'Ah' }
};


// -----------------------------------------------------------------------------
// Zellspannungen C01-C16 automatisch ergänzen
// -----------------------------------------------------------------------------
//
// ESP fragt z.B.:
//   cell07|4h
//
// openHAB liest:
//   Neey_Cell_07_Voltage
// -----------------------------------------------------------------------------

for (let i = 1; i <= 16; i++) {
  const n = String(i).padStart(2, '0');
  METRICS[`cell${n}`] = {
    item: `Neey_Cell_${n}_Voltage`,
    unit: 'V'
  };
}

// Zellwiderstände C01-C16 für die Max-Ausbau-Seite.
// ESP fragt z.B. res07|4h -> openHAB liest Neey_Cell_07_Resistance.
for (let i = 1; i <= 16; i++) {
  const n = String(i).padStart(2, '0');
  METRICS[`res${n}`] = {
    item: `Neey_Cell_${n}_Resistance`,
    unit: 'mOhm'
  };
}


// -----------------------------------------------------------------------------
// Erlaubte Zeiträume
// -----------------------------------------------------------------------------
//
// 7d und 30d sind auf Wunsch absichtlich NICHT enthalten.
// -----------------------------------------------------------------------------

const RANGE_HOURS = {
  '1h': 1,
  '4h': 4,
  '12h': 12,
  '24h': 24
};


// -----------------------------------------------------------------------------
// Maximale Punktzahl
// -----------------------------------------------------------------------------
//
// Der ESP braucht keine tausenden Punkte.
// 120 Punkte reichen für 480 Pixel Breite sehr gut.
// -----------------------------------------------------------------------------

const MAX_POINTS = 120;


// -----------------------------------------------------------------------------
// numeric()
// -----------------------------------------------------------------------------
//
// Wandelt openHAB-States in einfache JavaScript-Zahlen um.
// Funktioniert für Number-Items und viele QuantityType-Werte.
// -----------------------------------------------------------------------------

function numeric(v) {
  if (v === null || v === undefined) return null;

  if (typeof v === 'number') {
    return Number.isFinite(v) ? v : null;
  }

  if (v.numericState !== undefined && v.numericState !== null) {
    return Number(v.numericState);
  }

  const s = String(v.state ?? v);
  const n = Number(s.replace(',', '.').replace(/[^\d.+-]/g, ''));

  return Number.isFinite(n) ? n : null;
}


// -----------------------------------------------------------------------------
// downsample()
// -----------------------------------------------------------------------------
//
// Reduziert viele historische Werte auf maximal MAX_POINTS.
// Es wird blockweise gemittelt.
// -----------------------------------------------------------------------------

function downsample(values, maxPoints) {
  if (values.length <= maxPoints) return values;

  const out = [];
  const step = values.length / maxPoints;

  for (let i = 0; i < maxPoints; i++) {
    const start = Math.floor(i * step);
    const end = Math.max(start + 1, Math.floor((i + 1) * step));

    let sum = 0;
    let count = 0;

    for (let j = start; j < end && j < values.length; j++) {
      if (Number.isFinite(values[j])) {
        sum += values[j];
        count++;
      }
    }

    out.push(count ? sum / count : NaN);
  }

  return out;
}


// -----------------------------------------------------------------------------
// readHistory()
// -----------------------------------------------------------------------------
//
// Liest historische Daten aus openHAB Persistence.
// Wenn noch keine Historie existiert, wird wenigstens der aktuelle Wert geliefert.
// -----------------------------------------------------------------------------

function readHistory(itemName, hours) {
  const item = items.getItem(itemName);
  const end = time.toZDT();
  const start = end.minusHours(hours);

  const persisted = item.persistence.getAllStatesBetween(start, end);
  const values = [];

  for (const p of persisted) {
    const n = numeric(p);
    if (n !== null) values.push(n);
  }

  if (values.length === 0) {
    const n = numeric(item);
    if (n !== null) values.push(n);
  }

  return values;
}


// -----------------------------------------------------------------------------
// buildPayload()
// -----------------------------------------------------------------------------
//
// Baut die Antwort für den ESP.
//
// Format:
// metric|range|unit|min|max|avg|current|v1,v2,v3,...
// -----------------------------------------------------------------------------

function buildPayload(metric, range) {
  const def = METRICS[metric];

  if (!def) {
    throw new Error(`Unknown metric ${metric}`);
  }

  const hours = RANGE_HOURS[range] ?? 4;

  let vals = readHistory(def.item, hours);
  vals = downsample(vals, MAX_POINTS).filter(v => Number.isFinite(v));

  // 1h hat bei sparsamer Persistence teils nur einen einzigen Messpunkt.
  // Dann senden wir denselben Wert doppelt, damit der ESP trotzdem
  // eine sichtbare flache Linie zeichnen kann.
  if (vals.length === 1) {
    vals = [vals[0], vals[0]];
  }

  if (vals.length === 0) {
    return `${metric}|${range}|${def.unit}|nan|nan|nan|nan|`;
  }

  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  const current = vals[vals.length - 1];

  const compact = vals.map(v => {
    if (Math.abs(v) >= 100) return v.toFixed(0);
    if (Math.abs(v) >= 10) return v.toFixed(1);
    return v.toFixed(3);
  }).join(',');

  return `${metric}|${range}|${def.unit}|${min.toFixed(3)}|${max.toFixed(3)}|${avg.toFixed(3)}|${current.toFixed(3)}|${compact}`;
}

function requestText(event) {
  const fallbackItem = items.getItem('Neey_History_Request');
  const fallbackState = fallbackItem?.state ?? fallbackItem;
  const raw = event?.receivedState ?? event?.itemState ?? event?.newState ?? fallbackState ?? '';

  return String(raw).trim();
}


// -----------------------------------------------------------------------------
// Hauptregel
// -----------------------------------------------------------------------------

rules.JSRule({
  name: 'NEEY Display v7 History Request',
  description: 'Beantwortet History Requests vom ESP32-Display mit komprimierten Zeitreihen.',
  triggers: [
    triggers.ItemStateUpdateTrigger('Neey_History_Request')
  ],
  execute: (event) => {
    try {
      const req = requestText(event);

      if (!req || req === 'NULL' || req === 'UNDEF') {
        logger.warn('History request ignored: empty payload');
        return;
      }

      const parts = req.split('|');
      const metric = parts[0];
      const range = parts[1] || '4h';

      if (!RANGE_HOURS[range]) {
        logger.warn(`Ungültiger Zeitraum vom ESP: ${range}`);
        return;
      }

      const payload = buildPayload(metric, range);

      items.getItem('Neey_History_Response').sendCommand(payload);

      logger.info(`History response sent: ${metric}/${range}`);
    } catch (e) {
      logger.error(`History request failed: ${e}`);
    }
  }
});
