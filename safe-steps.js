"use strict";
(function initSafeSteps() {
  const dialog = $("#safe"),
    slot = $("#map-slot");
  // Der Dialog verwendet dieselbe Karte wie die Projektübersicht.
  const map = $("#bern-poster").cloneNode(true);
  map.removeAttribute("id");
  map.removeAttribute("aria-hidden");
  map.querySelector(".route-cue").remove();
  map.querySelector(".duration").remove();
  slot.append(map);
  const streets = map.querySelector(".streets");
  streets.setAttribute("aria-hidden", "true");
  const line = streets.querySelector(".route-line");
  const track = line.cloneNode(false);
  track.setAttribute("class", "walk-track");
  track.setAttribute("stroke", "#9bb4fd");
  line.before(track);
  // Fiktive Hinweise. Die Position ist ein Anteil der Weglänge entlang des SVG-Pfads.
  const routes = {
    calm: {
      minutes: 12,
      path: line.getAttribute("d"),
      summary:
        "Über die Nebenstrassen dauert der Weg 12 Minuten. Für eine Minute mehr Gehzeit fallen zwei Strassenquerungen weg.",
      hazards: [
        {
          at: 0.25,
          title: "Sicht verdeckt",
          text: "Parkierte Autos verdecken den Blick auf den Übergang.",
        },
        {
          at: 0.7,
          title: "Kreuzung ohne Ampel",
          text: "Hier kreuzen abbiegende Autos den Weg zur Schule.",
        },
      ],
      middle: ["Durch die Nebenstrassen", "Hier verläuft der Schulweg abseits der Hauptstrasse."],
    },
    fast: {
      minutes: 11,
      path: "M231 419 281 372 399 267 423 248 439 245 514 240 568 235 580 229 589 206 599 189 609 185 697 213 823 260 843 197 874 181",
      summary:
        "Über die Viktoriastrasse dauert der Weg 11 Minuten. Das spart eine Minute, erfordert aber zwei zusätzliche Strassenquerungen.",
      hazards: [
        {
          at: 0.28,
          title: "Sicht verdeckt",
          text: "Parkierte Autos verdecken den Blick auf den Übergang.",
        },
        { at: 0.51, title: "Einfahrt zum Parkplatz", text: "Ausfahrende Autos kreuzen das Trottoir." },
        {
          at: 0.8,
          title: "Starker Verkehr",
          text: "Am Übergang fahren viele Autos in beide Richtungen.",
        },
      ],
      middle: ["Entlang der Hauptstrasse", "Der kürzere Weg folgt länger einer befahrenen Strasse."],
    },
  };
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const seeker = $("#walk-seek"),
    play = $("#walk-play"),
    notice = $("#walk-notice");
  const counter = $("#walk-counter"),
    title = $("#walk-title"),
    note = $("#walk-note");
  const choices = all("#safe [data-route]");
  const marker = document.createElementNS(streets.namespaceURI, "g");
  marker.innerHTML =
    '<circle r="37" fill="#154aff" fill-opacity=".18"/><circle r="22" fill="#154aff" stroke="white" stroke-width="6"/><circle r="6.5" fill="white"/>';
  streets.append(marker);
  const holdSeconds = 2.3;
  let route,
    length,
    distance,
    seconds,
    elapsed,
    duration,
    frame,
    last,
    running = false;

  function clock(s) {
    return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
  }
  function message(kind, heading, detail) {
    if (heading === title.textContent && detail === note.textContent) return;
    notice.dataset.kind = kind;
    title.textContent = heading;
    note.textContent = detail;
  }
  function update(fraction) {
    distance = Math.min(1, Math.max(0, fraction));
    const point = line.getPointAtLength(distance * length);
    line.style.strokeDashoffset = String(length * (1 - distance));
    marker.setAttribute("transform", "translate(" + point.x + " " + point.y + ")");
    const readout = distance === 1 ? seconds : Math.floor(seconds * distance + 0.00001);
    if (counter.dataset.time !== String(readout) || counter.dataset.total !== String(seconds)) {
      seeker.value = readout;
      counter.textContent = clock(readout) + " / " + clock(seconds);
      counter.dataset.time = readout;
      counter.dataset.total = seconds;
      seeker.setAttribute(
        "aria-valuetext",
        Math.floor(readout / 60) +
          " Minuten " +
          (readout % 60) +
          " Sekunden von " +
          route.minutes +
          " Minuten"
      );
    }
    seeker.style.setProperty("--fill", distance * 100 + "%");
    const warning = route.hazards.find((h) => distance >= h.at - 0.065 && distance < h.at + 0.054);
    route.hazards.forEach((h) => {
      if (warning === h) h.button.setAttribute("aria-current", "step");
      else h.button.removeAttribute("aria-current");
      h.button.classList.toggle("past", distance >= h.at + 0.054);
    });
    if (warning) message("alert", warning.title, warning.text);
    else if (distance === 1)
      message(
        "finish",
        "Schule erreicht",
        route.minutes + " Minuten Gehzeit bis zum Schulhaus Spitalacker."
      );
    else if (distance < route.hazards[0].at)
      message("way", "Auf dem Schulweg", "Wähle ein Warnzeichen, um direkt zur Stelle zu springen.");
    else if (distance > route.hazards.at(-1).at)
      message("way", "Kurz vor dem Ziel", "Der letzte Abschnitt führt bis zum Schulhaus Spitalacker.");
    else message("way", ...route.middle);
  }
  function schedule() {
    if (running && dialog.open && !document.hidden && !frame) frame = requestAnimationFrame(tick);
  }
  function playback(start) {
    cancelAnimationFrame(frame);
    frame = null;
    running = start;
    last = performance.now();
    const action = running
      ? "Route pausieren"
      : distance === 1
        ? "Route erneut abspielen"
        : distance > 0
          ? "Route fortsetzen"
          : "Route abspielen";
    play.title = action;
    play.setAttribute("aria-label", action);
    play
      .querySelector("use")
      .setAttribute("href", running ? "#pause" : distance === 1 ? "#spin" : "#play");
    schedule();
  }
  // Eine Sekunde entspricht einer Gehminute. Lesepausen zählen nicht zur Gehzeit.
  function tick(now) {
    frame = null;
    if (!running || !dialog.open || document.hidden) return;
    elapsed += Math.min(0.15, Math.max(0, (now - last) / 1000));
    last = now;
    if (elapsed >= duration) {
      update(1);
      playback(false);
      return;
    }
    let walking = elapsed;
    for (const h of route.hazards) {
      const arrival = h.at * route.minutes;
      if (walking < arrival) break;
      if (walking <= arrival + holdSeconds) {
        walking = arrival;
        break;
      }
      walking -= holdSeconds;
    }
    update(walking / route.minutes);
    schedule();
  }
  function seek(fraction) {
    elapsed =
      fraction * route.minutes + route.hazards.filter((h) => fraction >= h.at).length * holdSeconds;
    update(fraction);
    playback(false);
  }
  function hazardButton(h, index) {
    const pos = line.getPointAtLength(h.at * length);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "walk-point";
    button.title = h.title;
    button.setAttribute("aria-label", "Hinweis " + (index + 1) + " anzeigen – " + h.title);
    button.style.left = pos.x / 12 + "%";
    button.style.top = pos.y / 7.1 + "%";
    button.innerHTML =
      '<svg viewBox="0 0 32 32" aria-hidden="true"><path class="warn-bg" d="M13.4 4.9a3 3 0 0 1 5.2 0l11 19a3 3 0 0 1-2.6 4.5H5a3 3 0 0 1-2.6-4.5z" fill="#ffbc46" stroke="white" stroke-width="2.3"/><path d="M16 11.5v6.7M16 22.7v.2" stroke="currentColor" stroke-linecap="round" stroke-width="3"/></svg>';
    button.addEventListener("click", () => seek(h.at));
    map.append(button);
    h.button = button;
  }
  function choose(button, autoplay) {
    route = routes[button.dataset.route];
    select(choices, button);
    for (const item of streets.querySelectorAll(".route-line,.walk-track,.route-halo"))
      item.setAttribute("d", route.path);
    length = line.getTotalLength();
    line.style.strokeDasharray = length + " " + length;
    seconds = route.minutes * 60;
    seeker.max = seconds;
    elapsed = 0;
    duration = route.minutes + route.hazards.length * holdSeconds;
    map.querySelectorAll(".walk-point").forEach((b) => b.remove());
    route.hazards.forEach(hazardButton);
    $("#summary").textContent = route.summary;
    update(0);
    playback(autoplay);
  }
  for (const button of choices)
    button.addEventListener("click", () => {
      if (route !== routes[button.dataset.route])
        choose(button, running || (!motion.matches && distance === 1));
    });
  play.addEventListener("click", () => {
    if (distance >= 1) seek(0);
    playback(!running);
  });
  $("#walk-reset").addEventListener("click", () => seek(0));
  seeker.addEventListener("pointerdown", () => playback(false));
  seeker.addEventListener("input", () => seek(Number(seeker.value) / seconds));
  motion.addEventListener("change", (e) => {
    if (e.matches) playback(false);
  });
  document.addEventListener("visibilitychange", () => {
    cancelAnimationFrame(frame);
    frame = null;
    last = performance.now();
    schedule();
  });
  new MutationObserver(() => {
    if (dialog.open) choose(choices[0], !motion.matches);
    else playback(false);
  }).observe(dialog, { attributes: true, attributeFilter: ["open"] });
})();
