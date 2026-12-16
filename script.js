"use strict";
const $ = (selector) => document.querySelector(selector);
const all = (selector) => Array.from(document.querySelectorAll(selector));
const root = document.documentElement;
const themeButton = $("#theme");

function reflectTheme() {
  const dark = root.dataset.theme === "dark";
  themeButton.setAttribute("aria-pressed", String(dark));
  $("#theme use").setAttribute("href", dark ? "#sun" : "#moon");
  $("meta[name=theme-color]").content = dark ? "#0e1014" : "#ffffff";
}
themeButton.addEventListener("click", () => {
  root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
  try {
    localStorage.setItem("theme", root.dataset.theme);
  } catch {
    // Bei gesperrtem Speicher bleibt die Auswahl für diese Sitzung erhalten.
  }
  reflectTheme();
});
reflectTheme();

function select(buttons, active) {
  buttons.forEach((button) => button.setAttribute("aria-pressed", String(button === active)));
}
const views = all("[data-view]");
for (const button of views) {
  button.addEventListener("click", () => {
    select(views, button);
    $("#projects").classList.toggle("list", button.dataset.view === "list");
  });
}
$("#print").addEventListener("click", () => window.print());

// Die Projektkarte dient auch als interaktive Vorschau im Dialog.
const map = $("#bern-poster").cloneNode(true);
map.removeAttribute("id");
map.removeAttribute("aria-hidden");
map.setAttribute("role", "img");
map.setAttribute("aria-label", "Beispielweg in Bern zum Schulhaus Spitalacker");
$("#map-slot").append(map);
const calm = map.querySelector(".route-line").getAttribute("d");
const quick =
  "M231 419 281 372 399 267 423 248 439 245 514 240 568 235 580 229 589 206 599 189 609 185 697 213 823 260 843 197 874 181";
const routes = all("[data-route]");
function changeRoute(button) {
  const fast = button.dataset.route === "fast";
  select(routes, button);
  map
    .querySelectorAll(".route-line,.route-halo")
    .forEach((item) => item.setAttribute("d", fast ? quick : calm));
  map.querySelector(".duration-number").textContent = fast ? "11 Min." : "12 Min.";
  $("#summary").textContent = fast
    ? "Die kürzere Variante dauert 11 Minuten und folgt länger der Viktoriastrasse. Im Beispiel gibt es vier Strassenquerungen."
    : "Der Weg durch die Nebenstrassen dauert 12 Minuten. Im Beispiel gibt es zwei Strassenquerungen.";
}
for (const button of routes) {
  button.addEventListener("click", () => changeRoute(button));
}
changeRoute(routes[0]);

// Ohne Dialogunterstützung öffnen die Projektlinks direkt den Quellcode.
for (const trigger of all("[data-open]")) {
  const modal = document.getElementById(trigger.dataset.open);
  trigger.addEventListener("click", (event) => {
    if (!modal.showModal || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (modal.id === "safe") changeRoute(routes[0]);
    modal.showModal();
    modal.scrollTop = 0;
  });
  modal.querySelector(".close").addEventListener("click", () => modal.close());
  modal.addEventListener("click", (event) => {
    if (event.target !== modal) return;
    const { left, right, top, bottom } = modal.getBoundingClientRect();
    const { clientX: x, clientY: y } = event;
    if (x < left || x > right || y < top || y > bottom) modal.close();
  });
}
