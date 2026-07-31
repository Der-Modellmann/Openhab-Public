(function () {
  "use strict";

  const query = new URLSearchParams(window.location.search);
  const savedToken = query.get("saveToken");
  const scaleParam = query.get("scale");
  if (savedToken) {
    localStorage.setItem("openhab.tv.token", savedToken);
  }

  function parseScale(value) {
    const numeric = Number(String(value || "").replace(",", "."));
    if (!Number.isFinite(numeric) || numeric <= 0) {
      return 1;
    }
    return numeric;
  }

  const CONFIG = {
    title: "Smart-Home-Dashboard",
    familyLabel: query.get("family") || "Smart Home",
    roomLabel: query.get("room") || "Display",
    refreshMs: 10000,
    photoRotateMs: 12000,
    backgroundUrl: query.get("bg") || "../webcam-exampleregion-priority.jpg",
    webcamImageUrl: query.get("cam") || "../webcam-exampleregion-priority.jpg",
    webcamMetaUrl: query.get("camMeta") || "../webcam-exampleregion-priority.txt",
    photoFeedUrl: "./google-photos-feed.json",
    dashboardFeedUrl: "./openhab-dashboard-feed.json",
    todoFeedUrl: "./google-keep-todo-feed.json",
    shoppingFeedUrl: "./google-keep-shopping-feed.json",
    baseUrl: query.get("base") || (window.location.protocol === "file:" ? "" : window.location.origin),
    iconVersion: "20260730-58",
    uiScale: scaleParam ? parseScale(scaleParam) : 1,
    token: query.get("token") || localStorage.getItem("openhab.tv.token") || "",
    checklistStorageKeys: {
      todo: "openhab.tv.todoChecklist",
      shopping: "openhab.tv.shoppingChecklist"
    },
    lists: {
      todo: [
        { id: "todo-1", label: "Steuerbelege sortieren", done: true },
        { id: "todo-2", label: "Auto zur Inspektion bringen", done: true },
        { id: "todo-3", label: "Geburtstagsgeschenk klarmachen", done: true },
        { id: "todo-4", label: "Keller kurz aufr\u00e4umen", done: false },
        { id: "todo-5", label: "Unterlagen f\u00fcr die Woche bereitlegen", done: false }
      ],
      shopping: [
        { id: "shop-1", label: "Milch", done: true },
        { id: "shop-2", label: "Eier", done: true },
        { id: "shop-3", label: "Bananen", done: true },
        { id: "shop-4", label: "Tomaten", done: false },
        { id: "shop-5", label: "Brot", done: false },
        { id: "shop-6", label: "K\u00e4se", done: false },
        { id: "shop-7", label: "H\u00e4hnchen", done: false },
        { id: "shop-8", label: "Reis", done: false },
        { id: "shop-9", label: "Nudeln", done: false },
        { id: "shop-10", label: "Paprika", done: false }
      ]
    },
    items: {
      currentTemp: ["WS3500OutTempSmoothed", "WS3500OutTempFiltered", "WS3500OutTemp", "Weather_Forecast3h_Temp", "Weather_Today_DayTemp"],
      feelsLike: ["Weather_Forecast3h_AppTemp", "Weather_Today_ApparentDay", "Weather_Today_DayTemp"],
      currentCondition: ["Weather_Forecast3h_Cond", "Weather_Today_Condition"],
      currentConditionTime: ["Weather_Forecast3h_Time"],
      currentWind: ["Weather_Today_WindSpeed", "WS3500WindSpd"],
      sunrise: ["Weather_Today_Sunrise"],
      sunset: ["Weather_Today_Sunset", "Sonnenuntergang"],
      uv: ["Weather_Today_UV"],
      humidity: ["Weather_Today_Humidity", "WS3500OutHum"],
      timerCards: [
        { labelItem: "NestHubKueche_Timer1_Label", fireTimeItem: "NestHubKueche_Timer1_FireTime", remainingItem: "NestHubKueche_Timer1_RemainingSeconds", statusItem: "NestHubKueche_Timer1_Status", activeItem: "NestHubKueche_Timer1_Active" },
        { labelItem: "NestHubKueche_Timer2_Label", fireTimeItem: "NestHubKueche_Timer2_FireTime", remainingItem: "NestHubKueche_Timer2_RemainingSeconds", statusItem: "NestHubKueche_Timer2_Status", activeItem: "NestHubKueche_Timer2_Active" },
        { labelItem: "NestHubKueche_Timer3_Label", fireTimeItem: "NestHubKueche_Timer3_FireTime", remainingItem: "NestHubKueche_Timer3_RemainingSeconds", statusItem: "NestHubKueche_Timer3_Status", activeItem: "NestHubKueche_Timer3_Active" },
        { labelItem: "NestHubKueche_Timer4_Label", fireTimeItem: "NestHubKueche_Timer4_FireTime", remainingItem: "NestHubKueche_Timer4_RemainingSeconds", statusItem: "NestHubKueche_Timer4_Status", activeItem: "NestHubKueche_Timer4_Active" },
        { labelItem: "NestHubKueche_Timer5_Label", fireTimeItem: "NestHubKueche_Timer5_FireTime", remainingItem: "NestHubKueche_Timer5_RemainingSeconds", statusItem: "NestHubKueche_Timer5_Status", activeItem: "NestHubKueche_Timer5_Active" }
      ],
      agendaEvents: [
        { titleItem: "gb_upcoming_1_title", beginItem: "gb_upcoming_1_begin", endItem: "gb_upcoming_1_end", accent: "#a771ff", calendarLabel: "Familie" },
        { titleItem: "gb_upcoming_2_title", beginItem: "gb_upcoming_2_begin", endItem: "gb_upcoming_2_end", accent: "#a771ff", calendarLabel: "Familie" },
        { titleItem: "gb_upcoming_3_title", beginItem: "gb_upcoming_3_begin", endItem: "gb_upcoming_3_end", accent: "#a771ff", calendarLabel: "Familie" },
        { titleItem: "gb_upcoming_4_title", beginItem: "gb_upcoming_4_begin", endItem: "gb_upcoming_4_end", accent: "#a771ff", calendarLabel: "Familie" },
        { titleItem: "gb_upcoming_5_title", beginItem: "gb_upcoming_5_begin", endItem: "gb_upcoming_5_end", accent: "#a771ff", calendarLabel: "Familie" },
        { titleItem: "gb_upcoming_6_title", beginItem: "gb_upcoming_6_begin", endItem: "gb_upcoming_6_end", accent: "#a771ff", calendarLabel: "Familie" },
        { titleItem: "gb_upcoming_7_title", beginItem: "gb_upcoming_7_begin", endItem: "gb_upcoming_7_end", accent: "#a771ff", calendarLabel: "Familie" },
        { titleItem: "gb_upcoming_8_title", beginItem: "gb_upcoming_8_begin", endItem: "gb_upcoming_8_end", accent: "#a771ff", calendarLabel: "Familie" },
        { titleItem: "gb_upcoming_9_title", beginItem: "gb_upcoming_9_begin", endItem: "gb_upcoming_9_end", accent: "#a771ff", calendarLabel: "Familie" },
        { titleItem: "gb_upcoming_10_title", beginItem: "gb_upcoming_10_begin", endItem: "gb_upcoming_10_end", accent: "#a771ff", calendarLabel: "Familie" },
        { titleItem: "blue_upcoming_1_title", beginItem: "blue_upcoming_1_begin", endItem: "blue_upcoming_1_end", accent: "#58b6ff", calendarLabel: "Muell" },
        { titleItem: "blue_upcoming_2_title", beginItem: "blue_upcoming_2_begin", endItem: "blue_upcoming_2_end", accent: "#58b6ff", calendarLabel: "Muell" },
        { titleItem: "blue_upcoming_3_title", beginItem: "blue_upcoming_3_begin", endItem: "blue_upcoming_3_end", accent: "#58b6ff", calendarLabel: "Muell" },
        { titleItem: "blue_upcoming_4_title", beginItem: "blue_upcoming_4_begin", endItem: "blue_upcoming_4_end", accent: "#58b6ff", calendarLabel: "Muell" },
        { titleItem: "blue_upcoming_5_title", beginItem: "blue_upcoming_5_begin", endItem: "blue_upcoming_5_end", accent: "#58b6ff", calendarLabel: "Muell" },
        { titleItem: "blue_upcoming_6_title", beginItem: "blue_upcoming_6_begin", endItem: "blue_upcoming_6_end", accent: "#58b6ff", calendarLabel: "Muell" },
        { titleItem: "blue_upcoming_7_title", beginItem: "blue_upcoming_7_begin", endItem: "blue_upcoming_7_end", accent: "#58b6ff", calendarLabel: "Muell" },
        { titleItem: "blue_upcoming_8_title", beginItem: "blue_upcoming_8_begin", endItem: "blue_upcoming_8_end", accent: "#58b6ff", calendarLabel: "Muell" },
        { titleItem: "blue_upcoming_9_title", beginItem: "blue_upcoming_9_begin", endItem: "blue_upcoming_9_end", accent: "#58b6ff", calendarLabel: "Muell" },
        { titleItem: "blue_upcoming_10_title", beginItem: "blue_upcoming_10_begin", endItem: "blue_upcoming_10_end", accent: "#58b6ff", calendarLabel: "Muell" },
        { titleItem: "orange_upcoming_1_title", beginItem: "orange_upcoming_1_begin", endItem: "orange_upcoming_1_end", accent: "#ffab2d", calendarLabel: "Orange" },
        { titleItem: "orange_upcoming_2_title", beginItem: "orange_upcoming_2_begin", endItem: "orange_upcoming_2_end", accent: "#ffab2d", calendarLabel: "Orange" },
        { titleItem: "orange_upcoming_3_title", beginItem: "orange_upcoming_3_begin", endItem: "orange_upcoming_3_end", accent: "#ffab2d", calendarLabel: "Orange" },
        { titleItem: "orange_upcoming_4_title", beginItem: "orange_upcoming_4_begin", endItem: "orange_upcoming_4_end", accent: "#ffab2d", calendarLabel: "Orange" },
        { titleItem: "orange_upcoming_5_title", beginItem: "orange_upcoming_5_begin", endItem: "orange_upcoming_5_end", accent: "#ffab2d", calendarLabel: "Orange" },
        { titleItem: "orange_upcoming_6_title", beginItem: "orange_upcoming_6_begin", endItem: "orange_upcoming_6_end", accent: "#ffab2d", calendarLabel: "Orange" },
        { titleItem: "orange_upcoming_7_title", beginItem: "orange_upcoming_7_begin", endItem: "orange_upcoming_7_end", accent: "#ffab2d", calendarLabel: "Orange" },
        { titleItem: "orange_upcoming_8_title", beginItem: "orange_upcoming_8_begin", endItem: "orange_upcoming_8_end", accent: "#ffab2d", calendarLabel: "Orange" },
        { titleItem: "orange_upcoming_9_title", beginItem: "orange_upcoming_9_begin", endItem: "orange_upcoming_9_end", accent: "#ffab2d", calendarLabel: "Orange" },
        { titleItem: "orange_upcoming_10_title", beginItem: "orange_upcoming_10_begin", endItem: "orange_upcoming_10_end", accent: "#ffab2d", calendarLabel: "Orange" },
        { titleItem: "green_upcoming_1_title", beginItem: "green_upcoming_1_begin", endItem: "green_upcoming_1_end", accent: "#8ada5b", calendarLabel: "Gruen" },
        { titleItem: "green_upcoming_2_title", beginItem: "green_upcoming_2_begin", endItem: "green_upcoming_2_end", accent: "#8ada5b", calendarLabel: "Gruen" },
        { titleItem: "green_upcoming_3_title", beginItem: "green_upcoming_3_begin", endItem: "green_upcoming_3_end", accent: "#8ada5b", calendarLabel: "Gruen" },
        { titleItem: "green_upcoming_4_title", beginItem: "green_upcoming_4_begin", endItem: "green_upcoming_4_end", accent: "#8ada5b", calendarLabel: "Gruen" },
        { titleItem: "green_upcoming_5_title", beginItem: "green_upcoming_5_begin", endItem: "green_upcoming_5_end", accent: "#8ada5b", calendarLabel: "Gruen" },
        { titleItem: "green_upcoming_6_title", beginItem: "green_upcoming_6_begin", endItem: "green_upcoming_6_end", accent: "#8ada5b", calendarLabel: "Gruen" },
        { titleItem: "green_upcoming_7_title", beginItem: "green_upcoming_7_begin", endItem: "green_upcoming_7_end", accent: "#8ada5b", calendarLabel: "Gruen" },
        { titleItem: "green_upcoming_8_title", beginItem: "green_upcoming_8_begin", endItem: "green_upcoming_8_end", accent: "#8ada5b", calendarLabel: "Gruen" },
        { titleItem: "green_upcoming_9_title", beginItem: "green_upcoming_9_begin", endItem: "green_upcoming_9_end", accent: "#8ada5b", calendarLabel: "Gruen" },
        { titleItem: "green_upcoming_10_title", beginItem: "green_upcoming_10_begin", endItem: "green_upcoming_10_end", accent: "#8ada5b", calendarLabel: "Gruen" }
      ],
      forecastCards: [
        { label: "Heute", dateItem: "Weather_Today_Time", condItem: "Weather_Today_Condition", highItem: "Weather_Today_MaxTemp", lowItem: "Weather_Today_MinTemp" },
        { label: "Morgen", dateItem: "Weather_Tomorrow_Time", condItem: "Weather_Tomorrow_Condition", highItem: "Weather_Tomorrow_MaxTemp", lowItem: "Weather_Tomorrow_MinTemp" },
        { dateItem: "Weather_Day2_Time", condItem: "Weather_Day2_Condition", highItem: "Weather_Day2_MaxTemp", lowItem: "Weather_Day2_MinTemp" },
        { dateItem: "Weather_Day3_Time", condItem: "Weather_Day3_Condition", highItem: "Weather_Day3_MaxTemp", lowItem: "Weather_Day3_MinTemp" }
      ]
    }
  };

  const stateCache = Object.create(null);
  const checklistState = {
    todo: null,
    shopping: null
  };
  let webcamMeta = {
    active_source: "ExampleRegion",
    reason: "Livebild",
    source_url: ""
  };
  let photoFeed = [];
  let todoFeed = null;
  let shoppingFeed = null;
  let currentPhotoIndices = [0, 1];
  let photoShuffleDeck = [];
  let photoFeedSignature = "";
  let photoRotationStarted = false;
  const photoTransitionTimers = Object.create(null);
  let lastRenderContext = {
    entries: [],
    timers: []
  };

  const ACCENT_COLORS = [
    "#a771ff",
    "#58b6ff",
    "#ffbf47",
    "#8ada5b",
    "#d87cff"
  ];

  function setText(id, value) {
    const node = document.getElementById(id);
    if (node) {
      node.textContent = value;
    }
  }

  function setClassText(id, value, className) {
    const node = document.getElementById(id);
    if (!node) {
      return;
    }
    node.textContent = value;
    node.className = className;
  }

  function ensurePhotoLayers(node) {
    let layerA = node.querySelector(".photo-media-layer[data-layer='a']");
    let layerB = node.querySelector(".photo-media-layer[data-layer='b']");

    if (!layerA) {
      layerA = document.createElement("div");
      layerA.className = "photo-media-layer photo-media-layer-a";
      layerA.dataset.layer = "a";
      node.appendChild(layerA);
    }

    if (!layerB) {
      layerB = document.createElement("div");
      layerB.className = "photo-media-layer photo-media-layer-b";
      layerB.dataset.layer = "b";
      node.appendChild(layerB);
    }

    if (!node.dataset.activeLayer) {
      node.dataset.activeLayer = "a";
    }

    return {
      a: layerA,
      b: layerB
    };
  }

  function setImage(id, src, alt) {
    const node = document.getElementById(id);
    if (!node) {
      return;
    }
    if (node.tagName === "IMG") {
      node.src = src;
      node.alt = alt || "";
      return;
    }

    if (node.classList.contains("photo-media")) {
      const nextBackground = src ? 'url("' + String(src).replace(/"/g, '\\"') + '")' : "";
      const layers = ensurePhotoLayers(node);
      const activeKey = node.dataset.activeLayer === "b" ? "b" : "a";
      const nextKey = activeKey === "a" ? "b" : "a";
      const activeLayer = layers[activeKey];
      const nextLayer = layers[nextKey];

      if (photoTransitionTimers[id]) {
        window.clearTimeout(photoTransitionTimers[id]);
      }

      if (activeLayer.style.backgroundImage === nextBackground) {
        activeLayer.classList.add("is-visible");
        nextLayer.classList.remove("is-visible");
      } else if (!activeLayer.style.backgroundImage) {
        activeLayer.style.backgroundImage = nextBackground;
        activeLayer.classList.add("is-visible");
        nextLayer.classList.remove("is-visible");
      } else {
        nextLayer.style.backgroundImage = nextBackground;
        void nextLayer.offsetWidth;
        nextLayer.classList.add("is-visible");
        activeLayer.classList.remove("is-visible");
        node.dataset.activeLayer = nextKey;
        photoTransitionTimers[id] = window.setTimeout(function () {
          photoTransitionTimers[id] = 0;
        }, 3100);
      }
    } else {
      node.style.backgroundImage = src ? 'url("' + String(src).replace(/"/g, '\\"') + '")' : "";
    }

    if (alt) {
      node.setAttribute("aria-label", alt);
    }
  }

  function applyViewportScale() {
    const width = window.innerWidth || 0;
    const height = window.innerHeight || 0;
    const useUnifiedLandscape = width >= height && width >= 800 && height >= 560;

    document.body.classList.toggle("is-unified-landscape", useUnifiedLandscape);

    if (useUnifiedLandscape) {
      const designWidth = 1366;
      const designHeight = 768;
      const fitScale = Math.min(width / designWidth, height / designHeight);

      document.documentElement.style.setProperty("--dashboard-fit-width", String(designWidth));
      document.documentElement.style.setProperty("--dashboard-fit-height", String(designHeight));
      document.documentElement.style.setProperty("--dashboard-fit-scale", String(fitScale));
      document.body.classList.add("is-dashboard-fitted");
      document.body.classList.remove("is-ui-scaled");
      return;
    }

    const scaled = Math.abs(CONFIG.uiScale - 1) > 0.01;
    document.body.classList.remove("is-dashboard-fitted");
    document.documentElement.style.setProperty("--ui-scale", String(CONFIG.uiScale));
    document.body.classList.toggle("is-ui-scaled", scaled);
  }

  function withAuth(headers) {
    if (CONFIG.token) {
      headers.Authorization = "Bearer " + CONFIG.token;
    }
    return headers;
  }

  async function fetchItem(itemName) {
    const url = CONFIG.baseUrl.replace(/\/$/, "") + "/rest/items/" + encodeURIComponent(itemName);
    const response = await fetch(url, {
      headers: withAuth({
        Accept: "application/json"
      })
    });

    if (!response.ok) {
      throw new Error(itemName + ": HTTP " + response.status);
    }

    return response.json();
  }

  function uniqueNames() {
    const names = [];
    const seen = Object.create(null);

    function addName(name) {
      if (!name || seen[name]) {
        return;
      }
      seen[name] = true;
      names.push(name);
    }

    Object.keys(CONFIG.items).forEach(function (key) {
      const value = CONFIG.items[key];
      if (!Array.isArray(value)) {
        return;
      }

      value.forEach(function (entry) {
        if (typeof entry === "string") {
          addName(entry);
          return;
        }

        if (!entry || typeof entry !== "object") {
          return;
        }

        Object.keys(entry).forEach(function (entryKey) {
          if (entryKey.slice(-4) === "Item" && typeof entry[entryKey] === "string") {
            addName(entry[entryKey]);
          }
        });
      });
    });

    return names;
  }

  async function refreshItems() {
    const names = uniqueNames();
    const results = await Promise.allSettled(names.map(fetchItem));
    let successCount = 0;

    results.forEach(function (result, index) {
      if (result.status === "fulfilled") {
        stateCache[names[index]] = result.value;
        successCount += 1;
      }
    });

    return {
      total: names.length,
      success: successCount
    };
  }

  function applyDashboardFeed(payload) {
    if (!payload || typeof payload !== "object" || !payload.items || typeof payload.items !== "object") {
      throw new Error("dashboard feed invalid");
    }

    const names = Object.keys(payload.items);
    names.forEach(function (name) {
      stateCache[name] = {
        state: String(payload.items[name] ?? "")
      };
    });

    return {
      total: names.length,
      success: names.length
    };
  }

  async function refreshDashboardFeed() {
    const response = await fetch(CONFIG.dashboardFeedUrl + "?v=" + encodeURIComponent(Date.now()), {
      cache: "no-store"
    });
    if (!response.ok) {
      throw new Error("dashboard feed HTTP " + response.status);
    }

    return applyDashboardFeed(await response.json());
  }

  async function refreshWebcamMeta() {
    const url = CONFIG.webcamMetaUrl + "?v=" + encodeURIComponent(Date.now());
    const response = await fetch(url, {
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error("webcam meta HTTP " + response.status);
    }

    const text = await response.text();
    const parsed = {
      active_source: "ExampleRegion",
      reason: "Livebild",
      source_url: ""
    };

    text.split(/\r?\n/).forEach(function (line) {
      const idx = line.indexOf("=");
      if (idx === -1) {
        return;
      }
      const key = line.slice(0, idx).trim();
      const value = line.slice(idx + 1).trim();
      if (key) {
        parsed[key] = value;
      }
    });

    webcamMeta = parsed;
  }

  async function refreshPhotoFeed() {
    const response = await fetch(CONFIG.photoFeedUrl + "?v=" + encodeURIComponent(Date.now()), {
      cache: "no-store"
    });
    if (!response.ok) {
      throw new Error("photo feed HTTP " + response.status);
    }

    const payload = await response.json();
    if (!payload || !Array.isArray(payload.photos)) {
      throw new Error("photo feed invalid");
    }

    photoFeed = payload.photos.filter(function (entry) {
      return typeof entry === "string" && entry.indexOf("https://lh3.googleusercontent.com/") === 0;
    });
    syncPhotoShuffleState();
  }

  function parseChecklistFeed(payload, fallbackIdPrefix) {
    if (!payload || payload.enabled === false || !Array.isArray(payload.items)) {
      return null;
    }

    return {
      title: typeof payload.title === "string" ? payload.title : "",
      source: typeof payload.source === "string" ? payload.source : "",
      items: payload.items.map(function (item, index) {
        const level = item && Number.isFinite(Number(item.level)) ? Math.max(0, Math.floor(Number(item.level))) : 0;
        return {
          id: item && item.id ? String(item.id) : fallbackIdPrefix + String(index + 1),
          label: item && item.label ? String(item.label) : "",
          level: level,
          done: Boolean(item && item.done)
        };
      }).filter(function (item) {
        return item.label.trim().length > 0;
      })
    };
  }

  async function refreshTodoFeed() {
    const response = await fetch(CONFIG.todoFeedUrl + "?v=" + encodeURIComponent(Date.now()), {
      cache: "no-store"
    });
    if (!response.ok) {
      throw new Error("todo feed HTTP " + response.status);
    }

    todoFeed = parseChecklistFeed(await response.json(), "keep-todo-");
  }

  async function refreshShoppingFeed() {
    const response = await fetch(CONFIG.shoppingFeedUrl + "?v=" + encodeURIComponent(Date.now()), {
      cache: "no-store"
    });
    if (!response.ok) {
      throw new Error("shopping feed HTTP " + response.status);
    }

    shoppingFeed = parseChecklistFeed(await response.json(), "keep-shopping-");
  }

  function firstAvailable(candidates) {
    for (let i = 0; i < candidates.length; i += 1) {
      if (stateCache[candidates[i]]) {
        return stateCache[candidates[i]];
      }
    }
    return null;
  }

  function itemState(candidates) {
    const item = firstAvailable(candidates);
    return item ? String(item.state || "").trim() : "";
  }

  function parseNumber(raw) {
    const match = String(raw || "").replace(",", ".").match(/-?\d+(?:\.\d+)?/);
    return match ? Number(match[0]) : null;
  }

  function switchState(candidates) {
    return itemState(candidates).toUpperCase() === "ON";
  }

  function parseDate(raw) {
    if (!raw) {
      return null;
    }
    const date = new Date(raw);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function iconUrl(iconName) {
    return "./weather-icons/" + encodeURIComponent(iconName) + ".svg?v=" + encodeURIComponent(CONFIG.iconVersion);
  }

  function formatTime(date) {
    if (!date) {
      return "--:--";
    }
    return new Intl.DateTimeFormat("de-DE", {
      hour: "2-digit",
      minute: "2-digit"
    }).format(date);
  }

  function formatTempShort(raw) {
    const value = parseNumber(raw);
    return value === null ? "--" : Math.round(value) + "\u00b0";
  }

  function formatTimeWithUnit(date) {
    return date ? formatTime(date) + " Uhr" : "--";
  }

  function formatDateLine(date) {
    return new Intl.DateTimeFormat("de-DE", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric"
    }).format(date);
  }

  function formatMonthLabel(date) {
    return new Intl.DateTimeFormat("de-DE", {
      month: "long",
      year: "numeric"
    }).format(date);
  }

  function formatMonthName(date) {
    return new Intl.DateTimeFormat("de-DE", {
      month: "long"
    }).format(date);
  }

  function formatWeekdayShort(date) {
    return new Intl.DateTimeFormat("de-DE", {
      weekday: "short"
    }).format(date).replace(".", "");
  }

  function formatWeekdayUpper(date) {
    return formatWeekdayShort(date).toUpperCase();
  }

  function isSameDay(left, right) {
    return left.getFullYear() === right.getFullYear()
      && left.getMonth() === right.getMonth()
      && left.getDate() === right.getDate();
  }

  function atStartOfDay(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  function isAllDayRange(begin, end) {
    if (!begin || !end) {
      return false;
    }
    return begin.getHours() === 0
      && begin.getMinutes() === 0
      && end.getHours() === 0
      && end.getMinutes() === 0
      && (end.getTime() - begin.getTime()) >= 24 * 60 * 60 * 1000;
  }

  function formatRange(begin, end, allDay) {
    if (allDay) {
      return "Ganzt\u00e4gig";
    }
    if (!begin) {
      return "--";
    }
    if (!end) {
      return formatTime(begin);
    }
    return formatTime(begin) + " - " + formatTime(end);
  }

  function greetingForDate(date) {
    const hour = date.getHours();
    if (hour < 5) {
      return "Gute Nacht";
    }
    if (hour < 11) {
      return "Guten Morgen";
    }
    if (hour < 18) {
      return "Guten Tag";
    }
    return "Guten Abend";
  }

  function conditionIconName(text) {
    const value = String(text || "").toLowerCase();
    const isNight = value.indexOf("nacht") >= 0 || value.indexOf("night") >= 0;

    if (value.indexOf("gewitter") >= 0 || value.indexOf("storm") >= 0 || value.indexOf("thunder") >= 0) {
      return isNight ? "weather-night-storm" : "weather-storm";
    }
    if (value.indexOf("schnee") >= 0 || value.indexOf("snow") >= 0) {
      return isNight ? "weather-night-snow" : "weather-snow";
    }
    if (value.indexOf("regen") >= 0 || value.indexOf("rain") >= 0 || value.indexOf("drizzle") >= 0 || value.indexOf("shower") >= 0) {
      return isNight ? "weather-night-rain" : "weather-rain";
    }
    if (value.indexOf("nebel") >= 0 || value.indexOf("fog") >= 0 || value.indexOf("mist") >= 0) {
      return isNight ? "weather-night-fog" : "weather-fog";
    }
    if (value.indexOf("wind") >= 0 || value.indexOf("b\u00f6") >= 0 || value.indexOf("boe") >= 0 || value.indexOf("gust") >= 0) {
      return "weather-wind";
    }
    if (value.indexOf("klar") >= 0 || value.indexOf("clear") >= 0 || value.indexOf("sonn") >= 0) {
      return isNight ? "weather-night-clear" : "weather-clear";
    }
    if (value.indexOf("few") >= 0 || value.indexOf("teil") >= 0) {
      return isNight ? "weather-night-partly-cloudy" : "weather-partly-cloudy";
    }
    if (value.indexOf("scattered") >= 0 || value.indexOf("broken") >= 0 || value.indexOf("cloud") >= 0 || value.indexOf("bew\u00f6lkt") >= 0 || value.indexOf("bewolkt") >= 0) {
      return isNight ? "weather-night-cloudy" : "weather-cloudy";
    }
    return "weather-cloudy";
  }

  function forecastLabel(card) {
    if (card.label) {
      return card.label;
    }
    const date = parseDate(itemState([card.dateItem]));
    return date ? formatWeekdayShort(date) : "--";
  }

  function forecastRange(card) {
    const high = itemState([card.highItem]);
    const low = itemState([card.lowItem]);
    if (!high && !low) {
      return "--";
    }
    return formatTempShort(high) + " / " + formatTempShort(low);
  }

  function colorForIndex(index) {
    return ACCENT_COLORS[index % ACCENT_COLORS.length];
  }

  function collectTimers() {
    const now = Date.now();
    const timers = [];

    CONFIG.items.timerCards.forEach(function (card, index) {
      if (!switchState([card.activeItem])) {
        return;
      }

      const label = itemState([card.labelItem]) || ("Timer " + String(index + 1));
      const fireTime = parseDate(itemState([card.fireTimeItem]));
      const status = itemState([card.statusItem]).toLowerCase();
      const remainingItem = parseNumber(itemState([card.remainingItem]));
      let remainingSeconds = remainingItem !== null ? Math.max(0, Math.round(remainingItem)) : 0;

      if (fireTime) {
        remainingSeconds = Math.max(0, Math.round((fireTime.getTime() - now) / 1000));
      }

      timers.push({
        label: label,
        status: status,
        fireTime: fireTime,
        remainingSeconds: remainingSeconds
      });
    });

    timers.sort(function (left, right) {
      return left.remainingSeconds - right.remainingSeconds;
    });

    return timers;
  }

  function collectAgendaEntries() {
    const entries = [];

    CONFIG.items.agendaEvents.forEach(function (entry) {
      const title = itemState([entry.titleItem]);
      const begin = parseDate(itemState([entry.beginItem]));
      const end = parseDate(itemState([entry.endItem]));

      if (!title || title === "NULL" || title === "UNDEF" || !begin) {
        return;
      }

      entries.push({
        title: title,
        begin: begin,
        end: end,
        allDay: isAllDayRange(begin, end),
        accent: entry.accent || "",
        calendarLabel: entry.calendarLabel || ""
      });
    });

    entries.sort(function (left, right) {
      return left.begin.getTime() - right.begin.getTime();
    });

    return entries;
  }

  function countConflicts(entries, date) {
    const sameDay = entries.filter(function (entry) {
      return isSameDay(entry.begin, date);
    });

    let conflicts = 0;
    for (let i = 0; i < sameDay.length; i += 1) {
      for (let j = i + 1; j < sameDay.length; j += 1) {
        const left = sameDay[i];
        const right = sameDay[j];
        if (!left.end || !right.end) {
          continue;
        }
        if (left.end.getTime() > right.begin.getTime() && right.end.getTime() > left.begin.getTime()) {
          conflicts += 1;
        }
      }
    }
    return conflicts;
  }

  function focusDateForEntries(entries, now) {
    const todayEntries = entries.filter(function (entry) {
      return isSameDay(entry.begin, now);
    });
    if (todayEntries.length) {
      return atStartOfDay(now);
    }

    const next = entries.find(function (entry) {
      return entry.begin.getTime() >= now.getTime();
    });
    if (next) {
      return atStartOfDay(next.begin);
    }
    return atStartOfDay(now);
  }

  function eventsForDate(entries, date) {
    return entries.filter(function (entry) {
      return isSameDay(entry.begin, date);
    });
  }

  function nextEvent(entries, now) {
    return entries.find(function (entry) {
      if (entry.end) {
        return entry.end.getTime() >= now.getTime();
      }
      return entry.begin.getTime() >= now.getTime();
    }) || null;
  }

  function buildUpcomingGroups(entries, focusDate) {
    const groups = [];
    const seen = Object.create(null);

    entries.forEach(function (entry) {
      const day = atStartOfDay(entry.begin);
      const key = day.toISOString().slice(0, 10);
      if (day.getTime() <= focusDate.getTime() || seen[key]) {
        return;
      }
      seen[key] = true;
      groups.push({
        date: day,
        items: eventsForDate(entries, day)
      });
    });

    return groups.slice(0, 4);
  }

  function buildMonthCells(baseDate, entries, focusDate, today) {
    const first = new Date(baseDate.getFullYear(), baseDate.getMonth(), 1);
    const startShift = (first.getDay() + 6) % 7;
    const start = new Date(first);
    start.setDate(first.getDate() - startShift);
    const monthEventMap = Object.create(null);

    entries.forEach(function (entry) {
      if (entry.begin.getFullYear() === baseDate.getFullYear() && entry.begin.getMonth() === baseDate.getMonth()) {
        const key = String(entry.begin.getDate());
        if (!monthEventMap[key]) {
          monthEventMap[key] = [];
        }
        monthEventMap[key].push(entry);
      }
    });

    const cells = [];
    for (let i = 0; i < 42; i += 1) {
      const cellDate = new Date(start);
      cellDate.setDate(start.getDate() + i);
      const dayEntries = monthEventMap[String(cellDate.getDate())] || [];
      const dayColors = [];
      dayEntries.forEach(function (entry) {
        const color = entry.accent || "";
        if (color && dayColors.indexOf(color) === -1) {
          dayColors.push(color);
        }
      });
      cells.push({
        date: cellDate,
        dayNumber: cellDate.getDate(),
        isMuted: cellDate.getMonth() !== baseDate.getMonth(),
        isFocus: isSameDay(cellDate, focusDate),
        isToday: isSameDay(cellDate, today),
        eventCount: cellDate.getMonth() === baseDate.getMonth() ? dayEntries.length : 0,
        colors: cellDate.getMonth() === baseDate.getMonth() ? dayColors.slice(0, 3) : []
      });
    }
    return cells;
  }

  function buildDayMessage(condition, temp, wind) {
    const value = String(condition || "").toLowerCase();
    const numericTemp = parseNumber(temp);
    const numericWind = parseNumber(wind);
    const stormy = value.indexOf("gewitter") >= 0 || value.indexOf("storm") >= 0 || value.indexOf("thunder") >= 0;
    const rainy = value.indexOf("regen") >= 0 || value.indexOf("rain") >= 0 || value.indexOf("drizzle") >= 0 || value.indexOf("shower") >= 0;
    const snowy = value.indexOf("schnee") >= 0 || value.indexOf("snow") >= 0;
    const foggy = value.indexOf("nebel") >= 0 || value.indexOf("fog") >= 0 || value.indexOf("mist") >= 0;
    const sunny = value.indexOf("klar") >= 0 || value.indexOf("clear") >= 0 || value.indexOf("sonn") >= 0;

    if (!value && numericTemp === null && numericWind === null) {
      return {
        title: "Wetterbericht l\u00e4dt noch",
        subtitle: "Sobald Daten da sind, gibt es eine Empfehlung.",
        note: "Bitte warten."
      };
    }

    if (stormy) {
      return {
        title: "Heute besser drinnen planen",
        subtitle: "Gewitter oder Sturmb\u00f6en sind m\u00f6glich.",
        note: "Vorsicht drau\u00dfen."
      };
    }

    if (snowy) {
      return {
        title: "Winterlich unterwegs",
        subtitle: "Warm anziehen und extra Zeit einplanen.",
        note: "Rutschig m\u00f6glich."
      };
    }

    if (rainy) {
      if (numericWind !== null && numericWind >= 25) {
        return {
          title: "Regen und Wind heute",
          subtitle: "Lieber Jacke statt Schirm einplanen.",
          note: "Es wird ungem\u00fctlich."
        };
      }

      return {
        title: "Heute mit Regen rechnen",
        subtitle: "Schirm oder Kapuze besser dabeihaben.",
        note: numericTemp !== null ? Math.round(numericTemp) + "\u00b0 drau\u00dfen." : "Bleib trocken."
      };
    }

    if (foggy) {
      return {
        title: "Sicht heute eingeschr\u00e4nkt",
        subtitle: "Drau\u00dfen lieber etwas vorsichtiger sein.",
        note: "Nebel liegt in der Luft."
      };
    }

    if (numericTemp !== null && numericTemp >= 28) {
      return {
        title: "Heute wird es richtig warm",
        subtitle: "Wasser, Schatten und kurze Pausen helfen.",
        note: "Sonnenschutz sinnvoll."
      };
    }

    if (numericTemp !== null && numericTemp <= 8) {
      return {
        title: "Heute eher frisch",
        subtitle: "Jacke oder Pulli lieber direkt einplanen.",
        note: numericTemp !== null ? Math.round(numericTemp) + "\u00b0 aktuell." : "K\u00fchl drau\u00dfen."
      };
    }

    if (numericWind !== null && numericWind >= 30) {
      return {
        title: "Heute ist es windig",
        subtitle: "Drau\u00dfen flattert heute fast alles.",
        note: "Wind im Blick behalten."
      };
    }

    if (sunny) {
      return {
        title: "Heute freundlich und trocken",
        subtitle: "Gute Bedingungen f\u00fcr drau\u00dfen.",
        note: numericTemp !== null ? Math.round(numericTemp) + "\u00b0 angenehm." : "L\u00e4sst sich sehen."
      };
    }

    return {
      title: "Heute meist ruhig drau\u00dfen",
      subtitle: "Eine leichte Jacke sollte gut reichen.",
      note: numericTemp !== null ? Math.round(numericTemp) + "\u00b0 aktuell." : "Ganz entspannt."
    };
  }

  function humanCondition(text) {
    if (!text) {
      return "Wetterdaten";
    }
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  function formatCountdown(totalSeconds) {
    const safe = Math.max(0, Math.round(Number(totalSeconds) || 0));
    const hours = Math.floor(safe / 3600);
    const minutes = Math.floor((safe % 3600) / 60);
    const seconds = safe % 60;

    if (hours > 0) {
      return String(hours) + ":" + String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");
    }
    return String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");
  }

  function timerSnapshot(timer, now) {
    const remainingSeconds = timer.fireTime
      ? Math.max(0, Math.round((timer.fireTime.getTime() - now.getTime()) / 1000))
      : Math.max(0, Math.round(Number(timer.remainingSeconds) || 0));

    return {
      countdown: formatCountdown(remainingSeconds),
      endText: "Ende " + (timer.fireTime ? formatTime(timer.fireTime) : "--:--")
    };
  }

  function renderTopTimerCard(timers, now) {
    const countdownNode = document.getElementById("top-timer-countdown");
    const labelNode = document.getElementById("top-timer-label");
    const metaNode = document.getElementById("top-timer-meta");
    if (!countdownNode || !labelNode || !metaNode) {
      return;
    }

    if (!Array.isArray(timers) || !timers.length) {
      countdownNode.textContent = "--:--";
      labelNode.textContent = "Keine aktiven Timer";
      metaNode.textContent = "Nest Hub Küche";
      return;
    }

    const timer = timers[0];
    const extraCount = Math.max(0, timers.length - 1);
    const snapshot = timerSnapshot(timer, now);

    countdownNode.textContent = snapshot.countdown;
    labelNode.textContent = timer.label || "Timer";
    metaNode.textContent = "Ende "
      + (timer.fireTime ? formatTime(timer.fireTime) : "--:--")
      + (extraCount ? " • +" + String(extraCount) + " weitere" : "");
  }

  function renderTopTimerList(timers, now) {
    const container = document.getElementById("top-timer-list");
    if (!container) {
      return;
    }

    container.innerHTML = "";
    if (!Array.isArray(timers) || !timers.length) {
      return;
    }

    timers.slice(0, 4).forEach(function (timer, index) {
      const snapshot = timerSnapshot(timer, now);
      const row = document.createElement("div");
      const countdown = document.createElement("span");
      const label = document.createElement("span");
      const end = document.createElement("span");

      row.className = "timer-board-row";
      countdown.className = "timer-board-countdown";
      label.className = "timer-board-label";
      end.className = "timer-board-end";

      countdown.textContent = snapshot.countdown;
      label.textContent = timer.label || ("Timer " + String(index + 1));
      end.textContent = snapshot.endText;

      row.appendChild(countdown);
      row.appendChild(label);
      row.appendChild(end);
      container.appendChild(row);
    });
  }

  function loadChecklist(listName) {
    if (checklistState[listName]) {
      return checklistState[listName];
    }

    const defaults = CONFIG.lists[listName].map(function (item) {
      return Object.assign({}, item);
    });
    try {
      const saved = localStorage.getItem(CONFIG.checklistStorageKeys[listName]);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          defaults.forEach(function (item) {
            const match = parsed.find(function (entry) {
              return entry && entry.id === item.id;
            });
            if (match && typeof match.done === "boolean") {
              item.done = match.done;
            }
          });
        }
      }
    } catch (error) {
      console.warn("Checklist restore failed", error);
    }

    checklistState[listName] = defaults;
    return defaults;
  }

  function checklistItems(listName) {
    if (listName === "todo" && todoFeed && Array.isArray(todoFeed.items)) {
      return todoFeed.items;
    }
    if (listName === "shopping" && shoppingFeed && Array.isArray(shoppingFeed.items)) {
      return shoppingFeed.items;
    }
    return loadChecklist(listName);
  }

  function saveChecklist(listName) {
    try {
      localStorage.setItem(CONFIG.checklistStorageKeys[listName], JSON.stringify(checklistState[listName]));
    } catch (error) {
      console.warn("Checklist save failed", error);
    }
  }

  function renderChecklist(listName, containerId) {
    const items = checklistItems(listName);
    const isReadOnly = (listName === "todo" && todoFeed && Array.isArray(todoFeed.items))
      || (listName === "shopping" && shoppingFeed && Array.isArray(shoppingFeed.items));
    const container = document.getElementById(containerId);
    if (!container) {
      return;
    }

    container.innerHTML = "";
    items.forEach(function (item) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "check-row" + (item.done ? " is-done" : "") + (isReadOnly ? " is-readonly" : "");
      if (!isReadOnly) {
        button.addEventListener("click", function () {
          item.done = !item.done;
          renderChecklist(listName, containerId);
          saveChecklist(listName);
        });
      }

      const box = document.createElement("span");
      box.className = "check-box";
      const label = document.createElement("span");
      label.className = "check-label";
      label.textContent = item.label;
      label.style.paddingInlineStart = String(Math.max(0, Number(item.level) || 0) * 16) + "px";

      button.appendChild(box);
      button.appendChild(label);
      container.appendChild(button);
    });
  }

  function renderClock(now) {
    setText("greeting-title", greetingForDate(now) + " " + CONFIG.familyLabel + " \uD83E\uDDE1");
    setText("welcome-date", formatDateLine(now));
    setText("welcome-time-inline", formatTime(now));
    setText("webcam-time", formatTime(now));
  }

  function isCompactTvLandscape() {
    if (document.body.classList.contains("is-unified-landscape")) {
      return false;
    }

    return window.matchMedia("(max-width: 1100px) and (orientation: landscape)").matches;
  }

  function renderTopStatus(entries, now) {
    const todayEntries = eventsForDate(entries, now);
    const conflicts = countConflicts(entries, now);
    const message = buildDayMessage(
      itemState(CONFIG.items.currentCondition),
      itemState(CONFIG.items.currentTemp),
      itemState(CONFIG.items.currentWind)
    );

    setText("day-message-title", message.title);
    setText("day-message-sub", message.subtitle);
    setText("day-message-note", message.note);
    setText("today-count", todayEntries.length + " " + (todayEntries.length === 1 ? "Event heute" : "Events heute"));
    setText("today-conflicts", conflicts ? conflicts + " " + (conflicts === 1 ? "Konflikt" : "Konflikte") : "Keine Konflikte");

    const healthNode = document.getElementById("event-health");
    if (healthNode) {
      healthNode.className = "status-state" + (conflicts ? " warn" : " ok");
    }
  }

  function renderAgenda(entries, now) {
    const focusDate = focusDateForEntries(entries, now);
    const focusItems = eventsForDate(entries, focusDate);
    const compactTv = isCompactTvLandscape();
    const focusLimit = compactTv ? 2 : 5;
    const container = document.getElementById("day-agenda");
    const template = document.getElementById("agenda-item-template");

    setText("focus-weekday", formatWeekdayUpper(focusDate));
    setText("focus-date", String(focusDate.getDate()).padStart(2, "0"));
    setText("focus-month", formatMonthName(focusDate));
    setText("month-label", formatMonthLabel(focusDate));

    container.innerHTML = "";
    if (!focusItems.length) {
      const empty = document.createElement("div");
      empty.className = "agenda-empty";
      empty.textContent = "Keine Termine f\u00fcr diesen Tag.";
      container.appendChild(empty);
    } else {
      focusItems.slice(0, focusLimit).forEach(function (entry, index) {
        const node = template.content.firstElementChild.cloneNode(true);
        node.querySelector(".agenda-accent").style.background = entry.accent || colorForIndex(index);
        node.querySelector(".agenda-time-main").textContent = entry.allDay ? "Ganzt\u00e4gig" : formatTime(entry.begin);
        node.querySelector(".agenda-time-sub").textContent = entry.allDay || !entry.end ? formatWeekdayShort(entry.begin) : formatTime(entry.end);
        node.querySelector(".agenda-title").textContent = entry.title;
        node.querySelector(".agenda-meta").textContent = formatRange(entry.begin, entry.end, entry.allDay);
        container.appendChild(node);
      });
    }

    renderUpcoming(entries, focusDate);
    renderMonth(entries, focusDate, now);
  }

  function renderUpcoming(entries, focusDate) {
    const container = document.getElementById("upcoming-list");
    const template = document.getElementById("upcoming-row-template");
    const compactTv = isCompactTvLandscape();
    const groups = buildUpcomingGroups(entries, focusDate).slice(0, compactTv ? 2 : 4);

    container.innerHTML = "";
    if (!groups.length) {
      const empty = document.createElement("div");
      empty.className = "agenda-empty";
      empty.textContent = "Keine weiteren Termine in den geladenen Daten.";
      container.appendChild(empty);
      return;
    }

    groups.forEach(function (group) {
      const node = template.content.firstElementChild.cloneNode(true);
      const parts = group.items.slice(0, compactTv ? 1 : 2).map(function (entry) {
        const timeLabel = entry.allDay ? "Ganzt\u00e4gig" : formatTime(entry.begin);
        const style = entry.accent ? " style=\"color: " + escapeHtml(entry.accent) + "\"": "";
        return "<span class=\"upcoming-highlight\"" + style + ">" + timeLabel + "</span> " + escapeHtml(entry.title);
      });
      if (group.items.length > (compactTv ? 1 : 2)) {
        parts.push("+" + String(group.items.length - (compactTv ? 1 : 2)) + " weitere");
      }

      node.querySelector(".upcoming-day").textContent = formatWeekdayUpper(group.date) + " " + String(group.date.getDate()).padStart(2, "0") + " " + formatMonthName(group.date).slice(0, 3);
      node.querySelector(".upcoming-summary").innerHTML = parts.join(" \u2022 ");
      container.appendChild(node);
    });
  }

  function renderMonth(entries, focusDate, now) {
    const container = document.getElementById("month-grid");
    const cells = buildMonthCells(focusDate, entries, focusDate, now);

    container.innerHTML = "";
    cells.forEach(function (cell) {
      const node = document.createElement("div");
      node.className = "month-cell"
        + (cell.isMuted ? " is-muted" : "")
        + (cell.isFocus ? " is-focus" : "")
        + (cell.isToday ? " is-today" : "");
      node.textContent = String(cell.dayNumber);
      if (cell.eventCount) {
        node.dataset.eventCount = String(cell.eventCount);
        const dots = document.createElement("span");
        dots.className = "month-dots";
        cell.colors.forEach(function (color) {
          const dot = document.createElement("span");
          dot.className = "month-dot";
          dot.style.background = color;
          dots.appendChild(dot);
        });
        node.appendChild(dots);
      }
      container.appendChild(node);
    });
  }

  function renderWeather() {
    const currentCondition = itemState(CONFIG.items.currentCondition);
    const currentConditionTime = parseDate(itemState(CONFIG.items.currentConditionTime));
    const currentTemp = itemState(CONFIG.items.currentTemp);
    const feelsLike = itemState(CONFIG.items.feelsLike);
    const sunrise = parseDate(itemState(CONFIG.items.sunrise));
    const sunset = parseDate(itemState(CONFIG.items.sunset));
    const uv = parseNumber(itemState(CONFIG.items.uv));
    const wind = parseNumber(itemState(CONFIG.items.currentWind));

    setImage("weather-icon", iconUrl(conditionIconName(currentCondition)), currentCondition || "Wetter");
    setText("weather-temp", formatTempShort(currentTemp));
    setText("weather-condition", humanCondition(currentCondition));
    setText("weather-condition-time", currentConditionTime ? "Vorhersage " + formatTime(currentConditionTime) + " Uhr" : "");
    setText("weather-feels-like", formatTempShort(feelsLike));
    setText("weather-sunrise", formatTime(sunrise));
    setText("weather-sunset", formatTime(sunset));
    setText("weather-uv", uv === null ? "--" : new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 }).format(uv));
    setText("weather-wind", wind === null ? "--" : new Intl.NumberFormat("de-DE", { maximumFractionDigits: wind >= 10 ? 0 : 1 }).format(wind) + " km/h");
    renderForecast();
  }

  function renderForecast() {
    const container = document.getElementById("forecast-list");
    const template = document.getElementById("forecast-row-template");
    const compactTv = isCompactTvLandscape();
    container.innerHTML = "";

    CONFIG.items.forecastCards.slice(0, compactTv ? 2 : CONFIG.items.forecastCards.length).forEach(function (card) {
      const node = template.content.firstElementChild.cloneNode(true);
      const condition = itemState([card.condItem]);

      node.querySelector(".forecast-day").textContent = forecastLabel(card);
      node.querySelector(".forecast-icon").src = iconUrl(conditionIconName(condition));
      node.querySelector(".forecast-icon").alt = condition || "Vorhersage";
      node.querySelector(".forecast-text").textContent = humanCondition(condition);
      node.querySelector(".forecast-range").textContent = forecastRange(card);
      container.appendChild(node);
    });
  }

  function renderWebcam() {
    const title = webcamMeta.active_source || "ExampleRegion";
    const liveSource = String(webcamMeta.source_url || "").trim();
    const imageBase = liveSource || CONFIG.webcamImageUrl;
    const cacheBusted = imageBase + (imageBase.indexOf("?") >= 0 ? "&" : "?") + "v=" + encodeURIComponent(Date.now());

    setText("webcam-location", title);
    setText("webcam-source", "Webcam");
    setImage("webcam-image", cacheBusted, "Webcam " + title);
  }

  function sizedPhotoUrl(baseUrl) {
    if (!baseUrl) {
      return CONFIG.backgroundUrl;
    }
    return baseUrl;
  }

  function shuffleList(values) {
    const shuffled = values.slice();

    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = shuffled[i];
      shuffled[i] = shuffled[j];
      shuffled[j] = tmp;
    }

    return shuffled;
  }

  function syncPhotoShuffleState() {
    const nextSignature = photoFeed.join("|");

    if (nextSignature !== photoFeedSignature) {
      photoFeedSignature = nextSignature;
      photoShuffleDeck = [];
    }
  }

  function refillPhotoShuffleDeck(excludedIndices) {
    const excluded = new Set(Array.isArray(excludedIndices) ? excludedIndices : []);
    const allIndices = photoFeed.map(function (_entry, index) {
      return index;
    });
    let candidates = allIndices.filter(function (index) {
      return !excluded.has(index);
    });

    if (!candidates.length) {
      candidates = allIndices.slice();
    }

    photoShuffleDeck = photoShuffleDeck.concat(shuffleList(candidates));
  }

  function takeNextPhotoIndex(excludedIndices) {
    const excluded = Array.isArray(excludedIndices) ? excludedIndices : [];

    for (let attempt = 0; attempt < 4; attempt += 1) {
      if (!photoShuffleDeck.length) {
        refillPhotoShuffleDeck(excluded);
      }

      const deckIndex = photoShuffleDeck.findIndex(function (candidate) {
        return excluded.indexOf(candidate) === -1 || photoFeed.length === 1;
      });

      if (deckIndex !== -1) {
        return photoShuffleDeck.splice(deckIndex, 1)[0];
      }

      photoShuffleDeck = [];
    }

    const fallback = photoFeed.findIndex(function (_entry, index) {
      return excluded.indexOf(index) === -1;
    });

    return fallback === -1 ? 0 : fallback;
  }

  function pickPhotoIndices() {
    syncPhotoShuffleState();

    if (!photoFeed.length) {
      return [0, 1];
    }

    if (photoFeed.length === 1) {
      return [0, 0];
    }

    const first = takeNextPhotoIndex(photoFeed.length > 2 ? currentPhotoIndices : []);
    const second = takeNextPhotoIndex([first]);

    return [first, second];
  }

  function renderPhotoWall() {
    if (!photoFeed.length) {
      setImage("photo-0", CONFIG.backgroundUrl + "?v=" + encodeURIComponent(Date.now()), "Fallback-Foto");
      setImage("photo-1", CONFIG.backgroundUrl + "?v=" + encodeURIComponent(Date.now()), "Fallback-Foto");
      return;
    }

    const leftIndex = currentPhotoIndices[0] % photoFeed.length;
    const rightIndex = currentPhotoIndices[1] % photoFeed.length;
    const leftUrl = sizedPhotoUrl(photoFeed[leftIndex]);
    const rightUrl = sizedPhotoUrl(photoFeed[rightIndex]);

    setImage("photo-0", leftUrl, "Google Photos Bild " + String(leftIndex + 1));
    setImage("photo-1", rightUrl, "Google Photos Bild " + String(rightIndex + 1));
  }

  function startPhotoRotation() {
    if (photoRotationStarted) {
      return;
    }
    photoRotationStarted = true;
    window.setInterval(function () {
      if (!photoFeed.length) {
        return;
      }
      currentPhotoIndices = pickPhotoIndices();
      renderPhotoWall();
    }, CONFIG.photoRotateMs);
  }

  function renderConnection(ok) {
    setClassText("connection-state", ok ? "Live verbunden" : "Offline oder Auth fehlt", "connection-state " + (ok ? "live" : "offline"));
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function renderAll() {
    const now = new Date();
    const entries = collectAgendaEntries();
    const timers = collectTimers();

    lastRenderContext.entries = entries;
    lastRenderContext.timers = timers;

    renderClock(now);
    renderTopTimerCard(timers, now);
    renderTopTimerList(timers, now);
    renderTopStatus(entries, now);
    renderAgenda(entries, now);
    renderWeather();
    renderWebcam();
    renderPhotoWall();
    renderChecklist("todo", "todo-list");
    renderChecklist("shopping", "shopping-list");
  }

  async function refreshLoop() {
    let anyLive = false;

    if (CONFIG.token) {
      try {
        const itemResult = await refreshItems();
        anyLive = itemResult.success > 0;
      } catch (error) {
        console.error(error);
      }
    }

    if (!anyLive) {
      try {
        const feedResult = await refreshDashboardFeed();
        anyLive = feedResult.success > 0;
      } catch (error) {
        console.error(error);
      }
    }

    try {
      await refreshWebcamMeta();
    } catch (error) {
      console.error(error);
    }

    try {
      await refreshPhotoFeed();
      currentPhotoIndices = pickPhotoIndices();
    } catch (error) {
      console.error(error);
    }

    try {
      await refreshTodoFeed();
    } catch (error) {
      todoFeed = null;
      console.error(error);
    }

    try {
      await refreshShoppingFeed();
    } catch (error) {
      shoppingFeed = null;
      console.error(error);
    }

    renderAll();
    renderConnection(anyLive);
  }

  function startClock() {
    renderClock(new Date());
    window.setInterval(function () {
      const now = new Date();
      const timers = collectTimers();
      renderClock(now);
      renderTopTimerCard(timers, now);
      renderTopTimerList(timers, now);
    }, 1000);
  }

  function bootstrapChecklists() {
    renderChecklist("todo", "todo-list");
    renderChecklist("shopping", "shopping-list");
  }

  document.title = CONFIG.title + " | OpenHAB";
  applyViewportScale();
  window.addEventListener("resize", applyViewportScale);
  bootstrapChecklists();
  startClock();
  startPhotoRotation();
  refreshLoop();
  window.setInterval(refreshLoop, CONFIG.refreshMs);
}());
