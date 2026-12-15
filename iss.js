"use strict";

// Live-Position der ISS: Die API liefert alle 5 Minuten einen Punkt der Flugbahn,
// dazwischen wird die Position berechnet. Das spart Anfragen und läuft flüssig.
// Nutzt den Helfer $ aus script.js.

const ISS_API = "https://api.wheretheiss.at/v1/satellites/25544/positions";
const BERN = { latitude: 46.948, longitude: 7.447 };
const EARTH_RADIUS = 6371;
const EARTH_ROTATION = 360 / 86164; // Grad pro Sekunde

const RANGE = 45 * 60; // Der Regler reicht 45 Minuten zurück und voraus
const STEP = 5 * 60;
const RELOAD_AFTER = 45 * 60;
const POINTS_PER_REQUEST = 10;

const iss = {
    panel: $("#iss"),
    time: $("#iss-time"),
    toggle: $("#iss-toggle"),
    range: $("#iss-range"),
    marker: $("#iss-marker"),
};

let track = [];
let loadedAt = 0;
let pausedAt = null; // null heisst: live
let hasStarted = false;
let timer;

const now = () => Date.now() / 1000;
const toRadians = (degrees) => degrees * Math.PI / 180;
const toDegrees = (radians) => radians * 180 / Math.PI;
const wrapLongitude = (longitude) => ((longitude + 540) % 360 + 360) % 360 - 180;


// --- Daten laden ---

const fetchPositions = async (times) => {
    const response = await fetch(`${ISS_API}?timestamps=${times.join(",")}&units=kilometers`);

    if (!response.ok) {
        throw new Error(`ISS-API: Status ${response.status}`);
    }

    return response.json();
};

const loadTrack = async () => {
    const start = Math.floor(now());
    const requests = [];
    let times = [];

    for (let time = start - RANGE; time <= start + RELOAD_AFTER + RANGE; time += STEP) {
        times.push(time);

        if (times.length === POINTS_PER_REQUEST) {
            requests.push(fetchPositions(times));
            times = [];
        }
    }

    if (times.length > 0) {
        requests.push(fetchPositions(times));
    }

    track = (await Promise.all(requests)).flat();
    loadedAt = start;
};


// --- Geometrie ---

// Punkt auf der Einheitskugel. Die Erddrehung wird herausgerechnet,
// weil die Bahn nur im ruhenden Raum ein gleichmässiger Kreis ist.
const toVector = ({ latitude, longitude, timestamp }) => {
    const lat = toRadians(latitude);
    const lon = toRadians(longitude + EARTH_ROTATION * (timestamp - loadedAt));

    return [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
};

const positionAt = (time) => {
    const step = Math.floor((time - track[0].timestamp) / STEP);
    const index = Math.min(Math.max(step, 0), track.length - 2);
    const from = track[index];
    const to = track[index + 1];
    const progress = (time - from.timestamp) / STEP;
    const mix = (key) => from[key] + (to[key] - from[key]) * progress;

    // Auf dem Kreisbogen zwischen den beiden Punkten interpolieren
    const a = toVector(from);
    const b = toVector(to);
    const angle = Math.acos(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]);
    const weightA = Math.sin((1 - progress) * angle) / Math.sin(angle);
    const weightB = Math.sin(progress * angle) / Math.sin(angle);
    const [x, y, z] = a.map((value, i) => value * weightA + b[i] * weightB);

    return {
        latitude: toDegrees(Math.asin(z)),
        longitude: wrapLongitude(toDegrees(Math.atan2(y, x)) - EARTH_ROTATION * (time - loadedAt)),
        altitude: mix("altitude"),
        velocity: mix("velocity"),
    };
};

const distanceToBern = ({ latitude, longitude }) => {
    const lat = toRadians(latitude);
    const bernLat = toRadians(BERN.latitude);
    const cosine = Math.sin(lat) * Math.sin(bernLat)
        + Math.cos(lat) * Math.cos(bernLat) * Math.cos(toRadians(longitude - BERN.longitude));

    return EARTH_RADIUS * Math.acos(cosine);
};

// Kartenkoordinaten: ein Grad entspricht einer Einheit im SVG
const toMap = ({ latitude, longitude }) => [longitude + 180, 90 - latitude];

const trackPath = (from, to) => {
    let path = "";
    let previousX = null;

    for (let time = from; time <= to; time += 60) {
        const [x, y] = toMap(positionAt(time));
        // Am Kartenrand neu ansetzen, statt quer über die Karte zu zeichnen
        const startsNewLine = previousX === null || Math.abs(x - previousX) > 180;

        path += `${startsNewLine ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
        previousX = x;
    }

    return path;
};

// Fläche, auf der gerade Nacht ist
const nightPath = (time) => {
    const { solar_lat: sunLatitude, solar_lon: startLongitude, timestamp } = track[0];
    const sunLongitude = startLongitude - (time - timestamp) / 240; // 1 Grad in 4 Minuten
    const tilt = Math.tan(toRadians(sunLatitude || 0.01));
    const points = [];

    for (let x = 0; x <= 360; x += 4) {
        const edge = Math.atan(-Math.cos(toRadians(x - 180 - sunLongitude)) / tilt);

        points.push(`${x} ${(90 - toDegrees(edge)).toFixed(1)}`);
    }

    // Steht die Sonne im Norden, liegt die Nacht unterhalb der Linie, sonst oberhalb
    const pole = sunLatitude > 0 ? 180 : 0;

    return `M0 ${pole}L${points.join("L")}L360 ${pole}Z`;
};


// --- Anzeige ---

const wholeNumber = new Intl.NumberFormat("de-CH", { maximumFractionDigits: 0 });
const coordinate = new Intl.NumberFormat("de-CH", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const clock = new Intl.DateTimeFormat("de-CH", { timeStyle: "medium" });
const minutesFromNow = new Intl.RelativeTimeFormat("de");

const describeTime = (time, offset) => {
    let label = pausedAt === null ? "Live" : "Pausiert";

    if (offset !== 0) {
        label = minutesFromNow.format(offset, "minute");
        label = label[0].toUpperCase() + label.slice(1);
    }

    return `${label}, ${clock.format(time * 1000)} Uhr`;
};

const formatPosition = ({ latitude, longitude }) => {
    const northSouth = latitude >= 0 ? "N" : "S";
    const eastWest = longitude >= 0 ? "O" : "W";

    // Geschützte Leerzeichen, damit die Himmelsrichtung nicht allein umbricht
    return `${coordinate.format(Math.abs(latitude))}°\u00a0${northSouth}, ${coordinate.format(Math.abs(longitude))}°\u00a0${eastWest}`;
};

const render = () => {
    const base = pausedAt ?? now();
    const offset = Number(iss.range.value);
    const time = base + offset * 60;
    const position = positionAt(time);

    $("#iss-past").setAttribute("d", trackPath(base - RANGE, base));
    $("#iss-future").setAttribute("d", trackPath(base, base + RANGE));
    $("#iss-night").setAttribute("d", nightPath(time));
    iss.marker.setAttribute("transform", `translate(${toMap(position).join(" ")})`);

    iss.time.textContent = describeTime(time, offset);
    iss.range.setAttribute("aria-valuetext", iss.time.textContent);
    $("#iss-position").textContent = formatPosition(position);
    $("#iss-altitude").textContent = `${wholeNumber.format(position.altitude)} km`;
    $("#iss-velocity").textContent = `${wholeNumber.format(position.velocity)} km/h`;
    $("#iss-distance").textContent = `${wholeNumber.format(distanceToBern(position))} km`;
};

const setPaused = (paused) => {
    pausedAt = paused ? (pausedAt ?? now()) : null;
    iss.panel.dataset.state = paused ? "paused" : "live";
    iss.toggle.textContent = paused ? "Zurück zu live" : "Pausieren";
};

const start = async () => {
    hasStarted = true;
    iss.panel.dataset.state = "loading";
    iss.toggle.disabled = true;

    try {
        await loadTrack();
        iss.range.disabled = false;
        setPaused(false);
        render();
    } catch {
        iss.panel.dataset.state = "error";
        iss.time.textContent = "Die Live-Daten sind gerade nicht erreichbar.";
        iss.toggle.textContent = "Erneut versuchen";
    }

    iss.toggle.disabled = false;
};

const tick = () => {
    if (iss.panel.dataset.state !== "live" || document.hidden) {
        return;
    }

    if (now() - loadedAt > RELOAD_AFTER) {
        start();
    } else {
        render();
    }
};

iss.toggle.addEventListener("click", () => {
    if (iss.panel.dataset.state === "error") {
        start();
        return;
    }

    setPaused(pausedAt === null);
    iss.range.value = 0;
    render();
});

iss.range.addEventListener("input", () => {
    setPaused(true);
    render();
});

// Erst laden, wenn die Karte in die Nähe kommt, und nur rechnen, solange sie sichtbar ist
new IntersectionObserver(([entry]) => {
    clearInterval(timer);

    if (!entry.isIntersecting) {
        return;
    }

    if (!hasStarted) {
        start();
    }

    timer = setInterval(tick, 1000);
}, { rootMargin: "200px" }).observe(iss.panel);
