"use strict";
// Archiv von wheretheiss.at, 16.12.2026. Breite, Länge und Höhe in km alle fünf Minuten.
const startTime = 1797447288;
const sampleInterval = 300;
const halfWindow = 45 * 60;
const refreshAfter = sampleInterval - 45;
const archive = [
  [-51.614351, 10.856226, 437.815],
  [-49.272177, 39.823163, 437.939],
  [-40.299929, 62.788812, 434.857],
  [-27.556559, 79.149373, 429.831],
  [-13.033005, 91.635513, 424.63],
  [2.164913, 102.570573, 420.81],
  [17.273022, 113.764899, 419.102],
  [31.467753, 127.129671, 419.189],
  [43.426627, 145.229257, 419.965],
  [50.779609, 170.494653, 420.156],
  [50.744577, -159.94065, 418.981],
  [43.331593, -134.722618, 416.577],
  [31.32573, -116.660043, 413.98],
  [17.090042, -103.307598, 412.677],
  [1.945862, -92.103326, 413.915],
  [-13.27844, -81.133763, 418.058],
  [-27.808605, -68.577156, 424.319],
  [-40.520632, -52.090637, 431.007],
  [-49.396097, -28.954747, 436.158],
].map(([latitude, longitude, altitude], i) => ({
  latitude,
  longitude,
  altitude,
  timestamp: startTime + i * sampleInterval,
}));

const now = () => Date.now() / 1000;
const api = "https://api.wheretheiss.at/v1/satellites/25544/positions?units=kilometers&timestamps=";
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let track = archive,
  base = startTime + halfWindow,
  live = false,
  updating = false;
let timer = null,
  pauseTime = null,
  session = 0;
const tracker = document.querySelector("#iss");
const range = tracker.querySelector("#minutes");
const liveButton = tracker.querySelector("#live");
const clock = tracker.querySelector("#clock");
const trackNote = tracker.querySelector("#track-note");
const degrees = Math.PI / 180;
// Für die Interpolation im Inertialsystem die Erddrehung berücksichtigen.
const rotation = 360 / 86164;
function unitVector(point) {
  const lat = point.latitude * degrees;
  const lon = (point.longitude + (point.timestamp - base) * rotation) * degrees;
  return [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
}
function position(time) {
  const n = Math.max(
    0,
    Math.min(track.length - 2, Math.floor((time - track[0].timestamp) / sampleInterval))
  );
  const from = track[n],
    to = track[n + 1],
    f = (time - from.timestamp) / (to.timestamp - from.timestamp);
  const a = unitVector(from),
    b = unitVector(to);
  const angle = Math.acos(
    Math.max(
      -1,
      Math.min(
        1,
        a.reduce((sum, x, i) => sum + x * b[i], 0)
      )
    )
  );
  const [x, y, z] = a.map((item, i) =>
    angle < 1e-6
      ? item
      : (item * Math.sin((1 - f) * angle) + b[i] * Math.sin(f * angle)) / Math.sin(angle)
  );
  const lon = ((Math.atan2(y, x) / degrees - (time - base) * rotation + 540) % 360) - 180;
  const lat = Math.asin(z) / degrees;
  return {
    lon,
    lat,
    x: 180 + lon,
    y: 90 - lat,
    altitude: Math.round(from.altitude + (to.altitude - from.altitude) * f),
  };
}
function route(from, to) {
  let d = "",
    prevX = null;
  for (let t = from; t <= to; t += 30) {
    const { x, y } = position(t);
    d += (prevX === null || Math.abs(x - prevX) > 180 ? "M" : "L") + x.toFixed(2) + " " + y.toFixed(2);
    prevX = x;
  }
  return d;
}
const dateFormat = new Intl.DateTimeFormat("de-CH", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const timeFormat = new Intl.DateTimeFormat("de-CH", { timeStyle: "medium" });
const coord = (value) => Math.abs(value).toFixed(1) + "°";
function showTrack() {
  const center = live ? (pauseTime ?? now()) : base;
  const at = center + Number(range.value) * 60;
  const p = position(at);
  document.querySelector("#past").setAttribute("d", route(center - halfWindow, at));
  document.querySelector("#future").setAttribute("d", route(at, center + halfWindow));
  document.querySelector("#marker").setAttribute("transform", "translate(" + p.x + " " + p.y + ")");
  document.querySelector("#tracked").textContent =
    coord(p.lat) + (p.lat < 0 ? " S" : " N") + "  " + coord(p.lon) + (p.lon < 0 ? " W" : " O");
  document.querySelector("#altitude").textContent = p.altitude + " km Höhe";
  const prefix = !live ? "Archiv" : pauseTime === null ? "Live" : "Pausiert";
  clock.value = prefix + " · " + timeFormat.format(at * 1000) + " Uhr";
  range.setAttribute("aria-valuetext", clock.value);
  if (!updating) {
    liveButton.textContent = !live ? "Live laden" : pauseTime === null ? "Pausieren" : "Zurück zu live";
  }
  const note =
    (live ? "Bahndaten vom " : "Gespeicherte Bahndaten vom ") +
    dateFormat.format(at * 1000) +
    ". Alle Zeiten in deiner Ortszeit.";
  if (note !== trackNote.textContent) trackNote.textContent = note;
}

function useArchive() {
  clearInterval(timer);
  track = archive;
  base = startTime + halfWindow;
  pauseTime = null;
  live = false;
  range.value = 0;
}

async function loadLive() {
  const token = ++session;
  updating = true;
  clearInterval(timer);
  liveButton.disabled = true;
  liveButton.textContent = "Lade …";
  // Die API erlaubt zehn Zeitpunkte pro Anfrage. Der zusätzliche Punkt deckt
  // die Zeit bis zur nächsten Aktualisierung der Live-Ansicht ab.
  const start = Math.floor(now());
  try {
    const points = [];
    for (const offset of [-halfWindow, sampleInterval]) {
      if (points.length) await wait(1100);
      if (session !== token) return;
      const stamps = Array.from({ length: 10 }, (_, k) => start + offset + sampleInterval * k);
      const res = await fetch(api + stamps.join(","), {
        signal: AbortSignal.timeout(6500),
        referrerPolicy: "no-referrer",
      });
      if (!res.ok) throw new Error("ISS service unavailable");
      const data = await res.json();
      if (
        data.length !== stamps.length ||
        !data.every(
          (p, j) =>
            p.timestamp === stamps[j] && [p.latitude, p.longitude, p.altitude].every(Number.isFinite)
        )
      )
        throw new Error("Missing positions");
      if (session !== token) return;
      points.push(...data);
    }
    track = points;
    base = start;
    live = true;
    pauseTime = null;
    range.value = 0;
    timer = setInterval(() => {
      if (pauseTime !== null || document.hidden) return;
      if (now() - base > refreshAfter) loadLive();
      else showTrack();
    }, 1000);
  } catch {
    if (session !== token) return;
    useArchive();
  } finally {
    if (session === token) {
      updating = false;
      liveButton.disabled = false;
      showTrack();
      if (!live) trackNote.textContent = "Live-Daten gerade nicht verfügbar. " + trackNote.textContent;
    }
  }
}
liveButton.addEventListener("click", () => {
  if (!live || (pauseTime !== null && now() - base > refreshAfter)) return loadLive();
  if (pauseTime === null) pauseTime = now();
  else {
    pauseTime = null;
    range.value = 0;
  }
  showTrack();
});
range.addEventListener("input", () => {
  if (live && pauseTime === null) pauseTime = now();
  showTrack();
});
tracker.addEventListener("close", () => {
  // Spät eintreffende Antworten dürfen die nächste Sitzung nicht überschreiben.
  session++;
  updating = false;
  liveButton.disabled = false;
  useArchive();
  showTrack();
});
showTrack();
