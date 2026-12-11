"use strict";

// Jahr im Footer automatisch aktuell halten
const yearElement = document.getElementById("year");

if (yearElement) {
    yearElement.textContent = String(new Date().getFullYear());
}

const button = document.getElementById("helloButton");

// Aktiven Navigationslink beim Scrollen markieren
const navLinks = document.querySelectorAll('.nav-list a[href^="#"]');
const sections = Array.from(navLinks)
    .map(function (link) {
        return document.querySelector(link.getAttribute("href"));
    })
    .filter(Boolean);

function setActiveLink(id) {
    navLinks.forEach(function (link) {
        if (link.getAttribute("href") === "#" + id) {
            link.setAttribute("aria-current", "true");
        } else {
            link.removeAttribute("aria-current");
        }
    });
}

if ("IntersectionObserver" in window && sections.length > 0) {
    // Aktiv ist die Sektion, die das obere Drittel des Fensters kreuzt
    const sectionObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
            if (entry.isIntersecting) {
                setActiveLink(entry.target.id);
            }
        });
    }, { rootMargin: "-30% 0px -60% 0px" });

    sections.forEach(function (section) {
        sectionObserver.observe(section);
    });

    // Am Seitenende die letzte Sektion markieren, auch wenn sie kurz ist
    const footer = document.querySelector("footer");

    if (footer) {
        const footerObserver = new IntersectionObserver(function (entries) {
            if (entries[0].isIntersecting) {
                setActiveLink(sections[sections.length - 1].id);
            }
        }, { threshold: 1 });

        footerObserver.observe(footer);
    }
}

// Nur ausführen, wenn der Button auf der Seite existiert
if (button) {
    button.addEventListener("click", function () {
        alert("Danke für deinen Besuch auf meinem Portfolio!");
    });
}
