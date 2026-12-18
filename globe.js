"use strict";
(function initGlobe() {
  const canvas = document.getElementById("earth"),
    ctx = canvas.getContext("2d");
  const art = canvas.closest(".space"),
    satellite = document.getElementById("station");
  const play = document.getElementById("simulate"),
    north = document.getElementById("north");
  const TAU = Math.PI * 2,
    deg = Math.PI / 180,
    sin = Math.sin,
    cos = Math.cos;
  const R = 189,
    X = 325,
    Y = 225,
    defaultLon = 10,
    defaultLat = 27,
    initialPhase = -0.25;
  let lon = defaultLon,
    lat = defaultLat,
    phase = initialPhase,
    running = false;
  let dragging = false,
    velocity = 0,
    lastFrame = 0,
    frame = null,
    visible = true,
    covered = false;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  // Aus der Weltkarte im ISS-Dialog entsteht eine Maske mit vier Pixeln pro Grad.
  const texture = document.createElement("canvas"),
    t = texture.getContext("2d");
  texture.width = 1440;
  texture.height = 720;
  t.scale(4, 4);
  t.fill(new Path2D(document.getElementById("continents").getAttribute("d")), "evenodd");
  const mask = t.getImageData(0, 0, 1440, 720).data;
  const land = [],
    water = [];
  function point(a, b) {
    const c = cos(b * deg);
    return [c * sin(a * deg), sin(b * deg), c * cos(a * deg)];
  }
  for (let b = -89.5; b < 90; b += 1.12) {
    const count = Math.round((360 * cos(b * deg)) / 1.12);
    for (let j = 0; j < count; j++) {
      const a = (360 * (j + 0.5)) / count - 180;
      const ink = mask[(Math.floor((90 - b) * 4) * 1440 + Math.floor((a + 180) * 4)) * 4 + 3] > 120;
      if (ink) land.push(point(a, b));
      else if (j % 2 === 0 && Math.round((b + 89.5) / 1.12) % 2 === 0) water.push(point(a, b));
    }
  }
  const lines = [];
  for (let a = 0; a < 180; a += 15) lines.push(Array.from({ length: 242 }, (_, i) => point(a, i * 1.5)));
  for (let b = -75; b <= 75; b += 15)
    lines.push(Array.from({ length: 242 }, (_, i) => point(i * 1.5, b)));
  const posBern = point(7.447, 46.948);
  const tilt = -13 * deg,
    c = cos(tilt),
    s = sin(tilt);
  // Die Erdkugel wird nur bei einer Änderung der Ansicht neu gezeichnet.
  const layer = document.createElement("canvas");
  layer.width = canvas.width;
  layer.height = canvas.height;
  const g = layer.getContext("2d");
  let lastLon, lastLat, lastMode;
  function paintEarth(isDark) {
    const ca = cos(lon * deg),
      sa = sin(lon * deg),
      cb = cos(lat * deg),
      sb = sin(lat * deg);
    function project([u, v, w]) {
      const x = u * ca - w * sa,
        z = u * sa + w * ca,
        y = z * sb - v * cb;
      return [X + R * (c * x - s * y), Y + R * (s * x + c * y), sb * v + cb * z];
    }
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.clearRect(0, 0, 660, 480);
    g.save();
    g.beginPath();
    g.arc(X, Y, R, 0, TAU);
    g.clip();
    const ocean = g.createRadialGradient(X - 82, Y - 80, 7, X - 56, Y - 59, R * 1.5);
    const colors = isDark
      ? ["#1a305c", "#142747", "#0e1b37", "#0b1224", "#243f78"]
      : ["#ffffff", "#f9fcff", "#eaf2ff", "#c6daff", "#e3eeff"];
    [0, 0.36, 0.68, 0.88, 1].forEach((p, i) => ocean.addColorStop(p, colors[i]));
    g.fillStyle = ocean;
    g.fillRect(0, 0, 660, 480);
    g.lineWidth = 0.78;
    g.strokeStyle = isDark ? "rgba(147,184,255,.23)" : "rgba(70,117,217,.25)";
    g.beginPath();
    for (const path of lines) {
      let started = false;
      for (const p of path) {
        const [x, y, z] = project(p);
        if (z <= 0) {
          started = false;
          continue;
        }
        if (started) g.lineTo(x, y);
        else g.moveTo(x, y);
        started = true;
      }
    }
    g.stroke();
    function dots(array, size, fill) {
      g.beginPath();
      for (const p of array) {
        const [x, y, z] = project(p);
        if (z <= 0) continue;
        const r = size * (0.51 + 0.49 * Math.sqrt(z));
        g.moveTo(x + r, y);
        g.arc(x, y, r, 0, TAU);
      }
      g.fillStyle = fill;
      g.fill();
    }
    dots(water, 0.69, isDark ? "rgba(141,170,245,.28)" : "rgba(72,112,221,.29)");
    const ink = g.createLinearGradient(X - R, Y - R, X + R * 0.8, Y + R);
    ink.addColorStop(0, isDark ? "#d6e9ff" : "#3568ff");
    ink.addColorStop(0.54, isDark ? "#86abff" : "#1648ff");
    ink.addColorStop(1, isDark ? "#4268ef" : "#0a2ad0");
    dots(land, 1.56, ink);
    const rim = g.createRadialGradient(X, Y, R * 0.84, X, Y, R);
    rim.addColorStop(0, "rgba(130,178,255,0)");
    rim.addColorStop(0.9, "rgba(116,165,255,.05)");
    rim.addColorStop(1, "rgba(124,177,255,.26)");
    g.fillStyle = rim;
    g.fillRect(0, 0, 660, 480);
    g.restore();
    g.beginPath();
    g.arc(X, Y, R, 0, TAU);
    g.strokeStyle = isDark ? "#31589e" : "#a6c0fb";
    g.lineWidth = 0.88;
    g.stroke();
    const [x, y, z] = project(posBern);
    if (z > 0.04) {
      g.beginPath();
      g.arc(x, y, 12, 0, TAU);
      g.fillStyle = "#ed302736";
      g.fill();
      g.beginPath();
      g.arc(x, y, 6.3, 0, TAU);
      g.fillStyle = "#ee3129";
      g.fill();
      g.strokeStyle = "#ffffff";
      g.lineWidth = 2.6;
      g.stroke();
      const left = x < X + 30;
      let dx = left ? -1 : 1;
      g.beginPath();
      g.moveTo(x + dx * 6, y - 5);
      g.lineTo(x + dx * 41, y - 46);
      g.lineTo(x + dx * 75, y - 46);
      g.strokeStyle = isDark ? "#0d1425aa" : "#ffffffcc";
      g.lineWidth = 3.2;
      g.stroke();
      g.strokeStyle = isDark ? "#bed4ff" : "#344b92";
      g.lineWidth = 1.1;
      g.stroke();
      const size = Math.min(22, Math.max(15, 7920 / canvas.clientWidth));
      const labelX = x + dx * (73 + size * 1.63);
      g.beginPath();
      g.roundRect(labelX - size * 1.68, y - 46 - size * 0.83, 3.36 * size, 1.66 * size, 5);
      g.fillStyle = isDark ? "#18284c" : "#ffffff";
      g.fill();
      g.font = "500 " + size + "px Plex, monospace";
      g.fillStyle = isDark ? "#d5e2ff" : "#172650";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("Bern", labelX, y - 45.5);
    }
    lastLon = lon;
    lastLat = lat;
    lastMode = isDark;
  }
  // Die schematische Umlaufbahn besteht aus einem vorderen und einem hinteren Bogen.
  const inclination = -26 * deg,
    major = 302,
    minor = 102;
  function orbit(t) {
    const u = major * cos(t),
      v = minor * sin(t);
    return [
      X + u * cos(inclination) - v * sin(inclination),
      Y + u * sin(inclination) + v * cos(inclination),
    ];
  }
  function paint() {
    const dark = !printMode && document.documentElement.dataset.theme === "dark";
    if (lon !== lastLon || lat !== lastLat || dark !== lastMode) paintEarth(dark);
    const blue = dark ? "#8db3ff" : "#1747fa";
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, 660, 480);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(X, Y, major, minor, inclination, Math.PI, TAU);
    ctx.setLineDash([4, 5]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = dark ? "#819de3" : "#6382e7";
    ctx.stroke();
    ctx.restore();
    ctx.drawImage(layer, 0, 0, 660, 480);
    ctx.beginPath();
    ctx.ellipse(X, Y, major, minor, inclination, 0, Math.PI);
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = dark ? "#101c39cc" : "#ffffffd9";
    ctx.stroke();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = blue;
    ctx.stroke();
    for (const i of [0.4, 1.36, 2.86, 3.6, 5.83]) {
      const [x, y] = orbit(i);
      if (sin(i) < 0 && Math.hypot(x - X, y - Y) < R) continue;
      ctx.beginPath();
      ctx.arc(x, y, 3.35, 0, TAU);
      ctx.fillStyle = blue;
      ctx.fill();
      ctx.strokeStyle = dark ? "#0d1425" : "white";
      ctx.lineWidth = 1.25;
      ctx.stroke();
    }
    const [u, v] = orbit(phase);
    satellite.style.left = u / 6.6 + "%";
    satellite.style.top = v / 4.8 + "%";
    const hidden = sin(phase) < 0 && Math.hypot(u - X, v - Y) < R - 8;
    satellite.style.opacity = hidden ? "0" : "1";
    satellite.style.pointerEvents = hidden ? "none" : "auto";
    satellite.tabIndex = hidden ? -1 : 0;
    if (!dragging && (lastDegree !== Math.round(lon) || lastLatitude !== Math.round(lat))) describe();
  }
  let lastDegree, lastLatitude;
  function describe() {
    const d = Math.round(lon);
    lastDegree = d;
    lastLatitude = Math.round(lat);
    canvas.setAttribute("aria-valuenow", d);
    canvas.setAttribute(
      "aria-valuetext",
      Math.abs(d) +
        " Grad " +
        (d >= 0 ? "Ost" : "West") +
        ", " +
        Math.abs(Math.round(lat)) +
        " Grad " +
        (lat >= 0 ? "Nord" : "Süd")
    );
  }
  function queue() {
    if (!frame && visible && !document.hidden && !covered && !printMode)
      frame = requestAnimationFrame(step);
  }
  function rotate(x, y) {
    lon = ((lon + x + 540) % 360) - 180;
    lat = Math.max(-68, Math.min(68, lat + y));
  }
  function step(now) {
    frame = null;
    if (!visible || document.hidden || covered || printMode) return;
    if (running && now - lastFrame < 30) {
      queue();
      return;
    }
    const dt = Math.min((now - lastFrame) / 1000, 0.1);
    lastFrame = now;
    if (running) {
      phase = (phase + (dt * TAU) / 26) % TAU;
      rotate(dt * 2.6, 0);
    }
    if (!dragging && Math.abs(velocity) > 0.25) {
      rotate(velocity * dt, 0);
      velocity *= Math.pow(0.007, dt);
    }
    paint();
    if (running || (!dragging && Math.abs(velocity) > 0.25)) queue();
  }
  function run(start) {
    running = start;
    play.querySelector("use").setAttribute("href", start ? "#pause" : "#play");
    play.setAttribute("aria-pressed", String(start));
    play.title = start ? "Umlauf pausieren" : "Umlauf starten";
    play.setAttribute("aria-label", play.title);
    queue();
  }
  function reset() {
    run(false);
    velocity = 0;
    lon = defaultLon;
    lat = defaultLat;
    phase = initialPhase;
    queue();
  }
  play.addEventListener("click", () => run(!running));
  north.addEventListener("click", reset);
  satellite.addEventListener("focus", () => {
    if (satellite.matches(":focus-visible")) run(false);
  });
  satellite.addEventListener("click", () => {
    run(false);
    const modal = document.getElementById("iss");
    modal.showModal();
    modal.scrollTop = 0;
  });
  let px, py, time;
  canvas.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    run(false);
    velocity = 0;
    dragging = true;
    px = e.clientX;
    py = e.clientY;
    time = e.timeStamp;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging || !e.isPrimary) return;
    const factor = 230 / canvas.clientWidth;
    const dx = (px - e.clientX) * factor,
      dy = (e.clientY - py) * factor;
    rotate(dx, dy);
    velocity = Math.max(-100, Math.min(100, (dx * 650) / Math.max(10, e.timeStamp - time)));
    px = e.clientX;
    py = e.clientY;
    time = e.timeStamp;
    queue();
  });
  function release(e) {
    if (!dragging || !e.isPrimary) return;
    dragging = false;
    if (e.timeStamp - time > 70 || e.type === "pointercancel" || motion.matches) velocity = 0;
    queue();
  }
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("lostpointercapture", release);
  canvas.addEventListener("keydown", (e) => {
    const moves = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, 9], ArrowDown: [0, -9] };
    if (e.key === "Home") {
      e.preventDefault();
      reset();
      return;
    }
    if (!Object.hasOwn(moves, e.key)) return;
    e.preventDefault();
    run(false);
    velocity = 0;
    rotate(...moves[e.key]);
    paint();
  });
  const observer = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    if (visible) {
      lastFrame = performance.now();
      queue();
    }
  });
  observer.observe(art);
  new ResizeObserver(() => {
    lastLat = null;
    queue();
  }).observe(canvas);
  document.addEventListener("visibilitychange", () => {
    lastFrame = performance.now();
    queue();
  });
  const dialogObserver = new MutationObserver(() => {
    covered = !!document.querySelector("dialog[open]");
    lastFrame = performance.now();
    queue();
  });
  for (const dialog of document.querySelectorAll("dialog"))
    dialogObserver.observe(dialog, { attributes: true, attributeFilter: ["open"] });
  new MutationObserver(queue).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  let printMode = false;
  window.addEventListener("beforeprint", () => {
    printMode = true;
    lastLat = null;
    paint();
  });
  window.addEventListener("afterprint", () => {
    printMode = false;
    lastLat = null;
    queue();
  });
  document.fonts.load("500 15px Plex").then(() => {
    lastLat = null;
    queue();
  });
  paint();
  run(!motion.matches);
  motion.addEventListener("change", (e) => {
    if (e.matches) {
      velocity = 0;
      run(false);
    }
  });
})();
