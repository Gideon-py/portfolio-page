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

// Ohne Dialogunterstützung öffnen die Projektlinks direkt den Quellcode.
for (const trigger of all("[data-open]")) {
  const modal = document.getElementById(trigger.dataset.open);
  trigger.addEventListener("click", (event) => {
    if (!modal.showModal || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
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
