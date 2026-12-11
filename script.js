"use strict";

// Jahr im Footer automatisch aktuell halten
const yearElement = document.getElementById("year");

if (yearElement) {
    yearElement.textContent = String(new Date().getFullYear());
}

const button = document.getElementById("helloButton");

// Nur ausführen, wenn der Button auf der Seite existiert
if (button) {
    button.addEventListener("click", function () {
        alert("Danke für deinen Besuch auf meinem Portfolio!");
    });
}
