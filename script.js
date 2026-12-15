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

// Letzte Aktualisierung der Projekte über die öffentliche GitHub-API anzeigen
const DAY_IN_MS = 24 * 60 * 60 * 1000;
const relativeTime = new Intl.RelativeTimeFormat("de", { numeric: "auto" });

const formatRelative = (date) => {
    const days = Math.floor((Date.now() - date.getTime()) / DAY_IN_MS);

    if (days >= 365) {
        return relativeTime.format(-Math.floor(days / 365), "year");
    }

    if (days >= 30) {
        return relativeTime.format(-Math.floor(days / 30), "month");
    }

    return relativeTime.format(-days, "day");
};

const showLastUpdate = async (element) => {
    try {
        const response = await fetch(`https://api.github.com/repos/Gideon-py/${element.dataset.repo}`);

        if (!response.ok) {
            throw new Error(`GitHub-API: Status ${response.status}`);
        }

        const { pushed_at: pushedAt } = await response.json();
        const time = document.createElement("time");

        time.dateTime = pushedAt;
        time.textContent = formatRelative(new Date(pushedAt));
        element.append("Zuletzt aktualisiert: ", time);
    } catch {
        // Ohne Antwort der API bleibt die Karte einfach ohne Datum
        element.hidden = true;
    }
};

$$("[data-repo]").forEach(showLastUpdate);
