"use strict";

// Kurze Helfer, um Elemente auszuwählen
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

// Jahr im Footer automatisch aktuell halten
const yearElement = $("#year");

if (yearElement) {
    yearElement.textContent = String(new Date().getFullYear());
}

// Aktiven Navigationslink beim Scrollen markieren
const navLinks = $$('.nav-list a[href^="#"]');
const sections = navLinks
    .map((link) => $(link.getAttribute("href")))
    .filter(Boolean);

const setActiveLink = (id) => {
    navLinks.forEach((link) => {
        if (link.getAttribute("href") === `#${id}`) {
            link.setAttribute("aria-current", "true");
        } else {
            link.removeAttribute("aria-current");
        }
    });
};

if ("IntersectionObserver" in window && sections.length > 0) {
    // Aktiv ist die Sektion, die das obere Drittel des Fensters kreuzt
    const sectionObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                setActiveLink(entry.target.id);
            }
        });
    }, { rootMargin: "-30% 0px -60% 0px" });

    sections.forEach((section) => sectionObserver.observe(section));

    // Am Seitenende die letzte Sektion markieren, auch wenn sie kurz ist
    const footer = $("footer");

    if (footer) {
        const footerObserver = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) {
                setActiveLink(sections.at(-1).id);
            }
        }, { threshold: 1 });

        footerObserver.observe(footer);
    }
}

// "Mehr über mich" auf- und zuklappen; die Darstellung übernimmt das CSS
const aboutToggle = $("#about-toggle");

if (aboutToggle) {
    aboutToggle.addEventListener("click", () => {
        const isOpen = aboutToggle.getAttribute("aria-expanded") === "true";

        aboutToggle.setAttribute("aria-expanded", String(!isOpen));
    });
}
