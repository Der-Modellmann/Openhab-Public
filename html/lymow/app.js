const gatewayBase = window.LYMOW_GATEWAY_BASE;
const canvas = document.getElementById('map');
const ctx = canvas.getContext('2d');
const statusPill = document.getElementById('status-pill');
const batteryEl = document.getElementById('battery');
const workStatusEl = document.getElementById('work-status');
const currentZoneEl = document.getElementById('current-zone');
const rtkQualityEl = document.getElementById('rtk-quality');
const zoneListEl = document.getElementById('zone-list');
const variantButtons = Array.from(document.querySelectorAll('.variant-btn'));
const variantNoteEl = document.getElementById('map-variant-note');

let state = null;
let selectedZone = null;
let drag = null;
let mapKey = null;
let experimentalMapKey = null;
let activeMapVariant = 'base';
const mapVariantNotes = {
  base: 'Originale HA-Karte ohne Referenzraster.',
  experimental: 'Experiment glättet testweise nur den grünen Mähweg aus derselben HA-Karte.',
};
const mapImage = new Image();
const transform = { scale: 1, offsetX: 0, offsetY: 0, fitted: false };

mapImage.addEventListener('load', () => {
  transform.fitted = false;
  fitIfNeeded();
  render();
});

function resizeCanvas() {
  canvas.width = canvas.clientWidth * devicePixelRatio;
  canvas.height = canvas.clientHeight * devicePixelRatio;
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  render();
}

function parseState(data) {
  state = data;
  const summary = data.summary || {};
  statusPill.textContent = summary.online ? 'online' : 'offline';
  batteryEl.textContent = summary.battery == null ? '-' : `${summary.battery}%`;
  workStatusEl.textContent = summary.work_status || '-';
  currentZoneEl.textContent = summary.current_zone || '-';
  rtkQualityEl.textContent = summary.rtk_quality || '-';
  renderZoneList(data.zones || []);
  refreshMapImage(data.map || {});
  fitIfNeeded();
  render();
}

function refreshMapImage(mapState) {
  if (!mapState.image_url) return;
  const nextKey = mapState.cache_key || 'static';
  const nextExperimentalKey = mapState.experimental_cache_key || nextKey;
  const nextUrl = activeMapVariant === 'experimental' && mapState.experimental_image_url
    ? mapState.experimental_image_url
    : mapState.image_url;
  const currentKey = activeMapVariant === 'experimental' ? experimentalMapKey : mapKey;
  if (currentKey === (activeMapVariant === 'experimental' ? nextExperimentalKey : nextKey) && mapImage.complete) return;
  mapKey = nextKey;
  experimentalMapKey = nextExperimentalKey;
  mapImage.src = `${nextUrl}?ts=${encodeURIComponent(activeMapVariant === 'experimental' ? nextExperimentalKey : nextKey)}`;
  variantNoteEl.textContent = mapVariantNotes[activeMapVariant] || '';
}

function renderZoneList(zones) {
  zoneListEl.innerHTML = '';
  zones.forEach(zone => {
    const wrap = document.createElement('div');
    wrap.className = 'zone-entry' + (selectedZone === zone.hash_id ? ' active' : '');
    const label = zone.display_name || zone.name || zone.hash_id;
    const areaText = zone.area == null ? '-' : `${Math.round(zone.area)} m²`;
    wrap.innerHTML = `
      <div class="top">
        <strong>${label}</strong>
        <button type="button">Start</button>
      </div>
      <div>Fläche: ${areaText}</div>
      <small>${zone.hash_id}</small>
    `;
    wrap.addEventListener('click', () => {
      selectedZone = zone.hash_id;
      renderZoneList(zones);
      render();
    });
    wrap.querySelector('button').addEventListener('click', async ev => {
      ev.stopPropagation();
      await postJson('/api/command/start_zones', { zones: [zone.hash_id || zone.name] });
    });
    zoneListEl.appendChild(wrap);
  });
}

async function fetchState() {
  try {
    const res = await fetch('./data/state.json?ts=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    parseState(await res.json());
  } catch (err) {
    statusPill.textContent = 'keine Daten';
    console.error(err);
  }
}

async function postJson(path, payload) {
  const res = await fetch(gatewayBase + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const text = await res.text();
    alert('Befehl fehlgeschlagen: ' + text);
  } else {
    setTimeout(fetchState, 800);
  }
}

document.querySelectorAll('.actions button').forEach(btn => {
  btn.addEventListener('click', () => postJson('/api/command/action', { action: btn.dataset.action }));
});

variantButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    activeMapVariant = btn.dataset.mapVariant;
    variantButtons.forEach(other => other.classList.toggle('active', other === btn));
    if (state?.map) {
      mapImage.src = '';
      refreshMapImage(state.map);
      render();
    }
  });
});

function hasGeometry() {
  const zones = state?.zones || [];
  const channels = state?.channels || [];
  return zones.some(z => (z.polygon_points || []).length) || channels.some(ch => (ch.polygon_points || []).length);
}

function fitIfNeeded() {
  if (!state || transform.fitted) return;
  const bounds = collectBounds();
  if (!bounds) return;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const scale = Math.min(width / Math.max(bounds.w, 1), height / Math.max(bounds.h, 1)) * 0.92;
  transform.scale = scale;
  transform.offsetX = width / 2 - (bounds.x + bounds.w / 2) * scale;
  transform.offsetY = height / 2 - (bounds.y + bounds.h / 2) * scale;
  transform.fitted = true;
}

function collectBounds() {
  if (hasGeometry()) {
    const zones = state?.zones || [];
    const channels = state?.channels || [];
    const points = [];
    zones.forEach(z => (z.polygon_points || []).forEach(p => points.push(p)));
    channels.forEach(ch => (ch.polygon_points || []).forEach(p => points.push(p)));
    if (!points.length) return null;
    const xs = points.map(p => p[0]);
    const ys = points.map(p => p[1]);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
  }
  if (mapImage.complete && mapImage.naturalWidth > 0) {
    return { x: 0, y: 0, w: mapImage.naturalWidth, h: mapImage.naturalHeight };
  }
  return null;
}

function worldToScreen(x, y) {
  return {
    x: x * transform.scale + transform.offsetX,
    y: canvas.clientHeight - (y * transform.scale + transform.offsetY),
  };
}

function drawPolygon(points, fill, stroke, lineWidth = 1.5) {
  if (!points?.length) return;
  ctx.beginPath();
  points.forEach((p, i) => {
    const pt = worldToScreen(p[0], p[1]);
    if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
  });
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

function drawMapImage() {
  if (!mapImage.complete || mapImage.naturalWidth <= 0) return;
  ctx.save();
  ctx.translate(transform.offsetX, transform.offsetY);
  ctx.scale(transform.scale, transform.scale);
  ctx.drawImage(mapImage, 0, 0);
  ctx.restore();
}

function renderImageMode() {
  drawMapImage();
  if (!mapImage.complete || mapImage.naturalWidth <= 0) {
    ctx.fillStyle = '#2d3b2d';
    ctx.font = '16px Georgia';
    ctx.fillText('Karte wird geladen ...', 24, 36);
  }
}

function renderGeometryMode() {
  const zones = state.zones || [];
  const channels = state.channels || [];
  const currentZoneName = state.summary?.current_zone;

  channels.forEach(ch => {
    drawPolygon(ch.polygon_points, 'rgba(96, 163, 187, 0.12)', 'rgba(77, 128, 152, 0.65)', ch.is_docking_channel ? 2 : 1);
  });

  zones.forEach(zone => {
    const isCurrent = zone.name === currentZoneName;
    const isTask = !!zone.in_current_task;
    const isSelected = zone.hash_id === selectedZone;
    let fill = 'rgba(61, 78, 54, 0.04)';
    let stroke = 'rgba(83, 93, 77, 0.75)';
    let width = 1.2;
    if (isTask) {
      fill = 'rgba(98, 169, 101, 0.12)';
      stroke = 'rgba(76, 144, 78, 0.95)';
      width = 2;
    }
    if (isCurrent) {
      fill = 'rgba(222, 137, 52, 0.18)';
      stroke = 'rgba(211, 115, 30, 0.98)';
      width = 2.6;
    }
    if (isSelected) {
      width += 1.2;
    }
    drawPolygon(zone.polygon_points, fill, stroke, width);
    const labelPoint = zone.text_pos || centroid(zone.polygon_points);
    const pt = worldToScreen(labelPoint[0], labelPoint[1]);
    const text = zone.display_name || zone.name;
    const m = ctx.measureText(text);
    ctx.fillStyle = 'rgba(253, 251, 244, 0.86)';
    ctx.fillRect(pt.x - m.width / 2 - 6, pt.y - 16, m.width + 12, 20);
    ctx.fillStyle = '#223120';
    ctx.fillText(text, pt.x - m.width / 2, pt.y - 2);
  });
}

function renderSelectionBadge() {
  if (!selectedZone) return;
  ctx.fillStyle = 'rgba(32, 43, 27, 0.82)';
  ctx.fillRect(18, 18, 220, 34);
  ctx.fillStyle = '#f7f4eb';
  ctx.font = '14px Georgia';
  ctx.fillText(`Ausgewählte Zone: ${selectedZone}`, 28, 40);
}

function render() {
  ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  if (!state) return;
  if (hasGeometry()) {
    renderGeometryMode();
  } else {
    renderImageMode();
  }
  renderSelectionBadge();
}

function centroid(points) {
  let x = 0, y = 0;
  points.forEach(p => { x += p[0]; y += p[1]; });
  return [x / points.length, y / points.length];
}

canvas.addEventListener('wheel', ev => {
  ev.preventDefault();
  const factor = ev.deltaY < 0 ? 1.08 : 0.92;
  transform.scale *= factor;
  render();
}, { passive: false });

canvas.addEventListener('mousedown', ev => {
  drag = { x: ev.clientX, y: ev.clientY, ox: transform.offsetX, oy: transform.offsetY };
});
window.addEventListener('mouseup', () => { drag = null; });
window.addEventListener('mousemove', ev => {
  if (!drag) return;
  transform.offsetX = drag.ox + (ev.clientX - drag.x);
  transform.offsetY = drag.oy + (ev.clientY - drag.y);
  render();
});

window.addEventListener('resize', () => {
  transform.fitted = false;
  resizeCanvas();
  fitIfNeeded();
});

resizeCanvas();
fetchState();
setInterval(fetchState, 2000);
