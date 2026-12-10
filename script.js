"use strict";

const button = document.getElementById("helloButton");

// Nur ausführen, wenn der Button auf der Seite existiert
if (button) {
    button.addEventListener("click", function () {
        alert("Danke für deinen Besuch auf meinem Portfolio!");
    });
}
