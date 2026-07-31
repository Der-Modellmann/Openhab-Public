/*
===============================================================================
Datei: google_tv_dashboard_feed.js
Zweck: Schreibt einen auth-freien JSON-Feed fuer das Google-TV-Dashboard
Stand: 2026-07-30
===============================================================================
*/

const { rules, triggers, items, log } = require('openhab');

const Files = Java.type('java.nio.file.Files');
const Paths = Java.type('java.nio.file.Paths');
const StandardCharsets = Java.type('java.nio.charset.StandardCharsets');
const StandardOpenOption = Java.type('java.nio.file.StandardOpenOption');
const System = Java.type('java.lang.System');

const logger = log('google-tv-dashboard-feed');

const FEED_CANDIDATES = [
  '/etc/openhab/html/google-tv-dashboard/openhab-dashboard-feed.json',
  '/opt/openhab/conf/html/google-tv-dashboard/openhab-dashboard-feed.json'
];

const WEATHER_ITEMS = [
  'WS3500OutTempSmoothed',
  'WS3500OutTempFiltered',
  'WS3500OutTemp',
  'Weather_Forecast3h_AppTemp',
  'Weather_Today_ApparentDay',
  'Weather_Today_DayTemp',
  'Weather_Forecast3h_Cond',
  'Weather_Forecast3h_Time',
  'Weather_Today_Condition',
  'Weather_Today_WindSpeed',
  'WS3500WindSpd',
  'Weather_Today_Sunrise',
  'Weather_Today_Sunset',
  'Sonnenuntergang',
  'Weather_Today_UV',
  'Weather_Today_Humidity',
  'WS3500OutHum',
  'Weather_Today_Time',
  'Weather_Today_MaxTemp',
  'Weather_Today_MinTemp',
  'Weather_Tomorrow_Time',
  'Weather_Tomorrow_Condition',
  'Weather_Tomorrow_MaxTemp',
  'Weather_Tomorrow_MinTemp',
  'Weather_Day2_Time',
  'Weather_Day2_Condition',
  'Weather_Day2_MaxTemp',
  'Weather_Day2_MinTemp',
  'Weather_Day3_Time',
  'Weather_Day3_Condition',
  'Weather_Day3_MaxTemp',
  'Weather_Day3_MinTemp'
];

function resolveFeedPath() {
  const openhabConf = String(System.getenv('OPENHAB_CONF') || '').trim();
  const candidates = FEED_CANDIDATES.slice();

  if (openhabConf) {
    candidates.unshift(openhabConf + '/html/google-tv-dashboard/openhab-dashboard-feed.json');
  }

  for (let index = 0; index < candidates.length; index += 1) {
    const candidate = candidates[index];
    try {
      const path = Paths.get(candidate);
      const parent = path.getParent();
      if (parent && Files.exists(parent)) {
        return candidate;
      }
    } catch (e) {
      logger.debug('Feed-Pfadpruefung fehlgeschlagen fuer ' + candidate + ': ' + e);
    }
  }

  return candidates.length ? candidates[0] : '/etc/openhab/html/google-tv-dashboard/openhab-dashboard-feed.json';
}

function getItem(name) {
  try {
    return items.getItem(name);
  } catch (e) {
    return null;
  }
}

function rawState(name) {
  const item = getItem(name);
  if (!item) {
    return 'NULL';
  }
  const value = item.state === null || item.state === undefined ? 'NULL' : String(item.state);
  const trimmed = String(value).trim();
  return trimmed || 'NULL';
}

function addUnique(target, seen, name) {
  if (!name || seen[name]) {
    return;
  }
  seen[name] = true;
  target.push(name);
}

function buildItemNames() {
  const names = [];
  const seen = Object.create(null);

  WEATHER_ITEMS.forEach(function (name) {
    addUnique(names, seen, name);
  });

  addUnique(names, seen, 'NestHubKueche_TimerActive');
  addUnique(names, seen, 'NestHubKueche_TimerCount');
  addUnique(names, seen, 'NestHubKueche_TimerSummary');
  addUnique(names, seen, 'NestHubKueche_TimerLastSync');

  for (let index = 1; index <= 5; index += 1) {
    ['Id', 'Label', 'FireTime', 'RemainingSeconds', 'Status', 'Active'].forEach(function (field) {
      addUnique(names, seen, 'NestHubKueche_Timer' + String(index) + '_' + field);
    });
  }

  ['gb', 'blue', 'orange', 'green'].forEach(function (prefix) {
    for (let index = 1; index <= 10; index += 1) {
      addUnique(names, seen, prefix + '_upcoming_' + String(index) + '_title');
      addUnique(names, seen, prefix + '_upcoming_' + String(index) + '_begin');
      addUnique(names, seen, prefix + '_upcoming_' + String(index) + '_end');
    }
  });

  return names;
}

function writeFeed() {
  const feedPath = resolveFeedPath();
  const itemNames = buildItemNames();
  const payload = {
    updatedAt: new Date().toISOString(),
    items: {}
  };

  itemNames.forEach(function (name) {
    payload.items[name] = rawState(name);
  });

  const path = Paths.get(feedPath);
  const parent = path.getParent();
  if (parent) {
    Files.createDirectories(parent);
  }

  Files.writeString(
    path,
    JSON.stringify(payload, null, 2) + '\n',
    StandardCharsets.UTF_8,
    StandardOpenOption.CREATE,
    StandardOpenOption.TRUNCATE_EXISTING,
    StandardOpenOption.WRITE
  );

  return {
    feedPath,
    count: itemNames.length
  };
}

rules.JSRule({
  name: 'Google TV Dashboard Feed',
  description: 'Schreibt einen lokalen JSON-Feed fuer das TV-Dashboard ohne REST-Login.',
  triggers: [
    triggers.SystemStartlevelTrigger(100),
    triggers.ItemStateUpdateTrigger('NestHubKueche_TimerRaw'),
    triggers.ItemStateUpdateTrigger('NestHubKueche_TimerActive'),
    triggers.ItemStateUpdateTrigger('NestHubKueche_Timer1_RemainingSeconds'),
    triggers.ItemStateUpdateTrigger('Weather_Today_Condition'),
    triggers.ItemStateUpdateTrigger('Weather_Today_DayTemp'),
    triggers.ItemStateUpdateTrigger('WS3500OutTemp'),
    triggers.ItemStateUpdateTrigger('gb_upcoming_1_title'),
    triggers.GenericCronTrigger('0/15 * * * * ?')
  ],
  execute: function () {
    try {
      const result = writeFeed();
      logger.debug('Dashboard-Feed aktualisiert: ' + result.count + ' Items -> ' + result.feedPath);
    } catch (e) {
      logger.warn('Dashboard-Feed konnte nicht geschrieben werden: ' + e);
    }
  }
});
