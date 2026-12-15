"use strict";

// Kurze Helfer, um Elemente auszuwählen
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

$("#year").textContent = String(new Date().getFullYear());


// --- Helles und dunkles Design ---

const root = document.documentElement;
const themeToggle = $("#theme-toggle");
const systemDark = matchMedia("(prefers-color-scheme: dark)");

const isDark = () => (root.dataset.theme ?? (systemDark.matches ? "dark" : "light")) === "dark";

const syncTheme = () => {
    themeToggle.setAttribute("aria-pressed", String(isDark()));
    $('meta[name="theme-color"]').content = getComputedStyle(document.body).backgroundColor;
};

themeToggle.addEventListener("click", () => {
    const theme = isDark() ? "light" : "dark";

    // Übergänge kurz abschalten, damit alle Farben gleichzeitig wechseln
    root.classList.add("switching-theme");
    root.dataset.theme = theme;
    syncTheme();
    requestAnimationFrame(() => root.classList.remove("switching-theme"));

    try {
        localStorage.setItem("theme", theme);
    } catch {
        // Ohne Speicher gilt die Wahl nur bis zum Neuladen
    }
});

systemDark.addEventListener("change", syncTheme);
syncTheme();


// --- Navigation ---

const navLinks = $$('.nav-list a[href^="#"]');
const sections = navLinks.map((link) => $(link.getAttribute("href")));

const setActiveLink = (id) => {
    navLinks.forEach((link) => {
        if (link.getAttribute("href") === `#${id}`) {
            link.setAttribute("aria-current", "true");
        } else {
            link.removeAttribute("aria-current");
        }
    });
};

// Aktiv ist die Sektion, die das obere Drittel des Fensters kreuzt
const sectionObserver = new IntersectionObserver((entries) => {
    entries
        .filter((entry) => entry.isIntersecting)
        .forEach((entry) => setActiveLink(entry.target.id));
}, { rootMargin: "-30% 0px -60% 0px" });

sections.forEach((section) => sectionObserver.observe(section));

// Am Seitenende die letzte Sektion markieren, auch wenn sie kurz ist
new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
        setActiveLink(sections.at(-1).id);
    }
}, { threshold: 1 }).observe($(".site-footer"));

// "Nach oben" erst zeigen, wenn der Einstieg aus dem Bild gescrollt ist
new IntersectionObserver(([entry]) => {
    $("#to-top").classList.toggle("is-visible", !entry.isIntersecting);
}).observe($("#about"));


// --- "Mehr über mich" auf- und zuklappen, die Darstellung übernimmt das CSS ---

const aboutToggle = $("#about-toggle");

aboutToggle.addEventListener("click", () => {
    const isOpen = aboutToggle.getAttribute("aria-expanded") === "true";

    aboutToggle.setAttribute("aria-expanded", String(!isOpen));
});


// --- GitHub-API: letzte Aktualisierung und Sprachen der Projekte ---

// Antworten bis zum Schliessen des Tabs merken, weil GitHub nur 60 Anfragen pro Stunde erlaubt
const fetchFromGitHub = async (path) => {
    const url = `https://api.github.com/repos/Gideon-py/${path}`;
    const cached = sessionStorage.getItem(url);

    if (cached) {
        return JSON.parse(cached);
    }

    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(`GitHub-API: Status ${response.status}`);
    }

    const data = await response.json();

    sessionStorage.setItem(url, JSON.stringify(data));
    return data;
};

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
        const { pushed_at: pushedAt } = await fetchFromGitHub(element.dataset.repo);
        const time = document.createElement("time");

        time.dateTime = pushedAt;
        time.textContent = formatRelative(new Date(pushedAt));
        element.append("Zuletzt aktualisiert: ", time);
    } catch {
        // Ohne Antwort der API bleibt das Projekt einfach ohne Datum
        element.hidden = true;
    }
};

const percent = new Intl.NumberFormat("de-CH", { style: "percent" });

const showLanguages = async (panel) => {
    const bar = panel.querySelector(".language-bar");
    const list = panel.querySelector(".language-list");

    try {
        const languages = Object.entries(await fetchFromGitHub(`${panel.dataset.languages}/languages`));
        const total = languages.reduce((sum, [, bytes]) => sum + bytes, 0);

        // Sprachen unter einem Prozent wären im Balken nicht sichtbar
        languages
            .filter(([, bytes]) => bytes / total >= 0.01)
            .forEach(([name, bytes]) => {
                const segment = document.createElement("span");
                const item = document.createElement("li");
                const share = document.createElement("strong");

                segment.style.flexGrow = bytes;
                share.textContent = percent.format(bytes / total);
                item.append(`${name} `, share);
                bar.append(segment);
                list.append(item);
            });
    } catch {
        bar.hidden = true;
        list.replaceWith("Die Daten von GitHub sind gerade nicht erreichbar.");
    }
};

$$("[data-repo]").forEach(showLastUpdate);
$$("[data-languages]").forEach(showLanguages);


// --- Skills: zeigen, in welchen Projekten ein Skill vorkommt ---

const skillButtons = $$(".skill");
const skillResult = $("#skill-result");
const listFormat = new Intl.ListFormat("de");

const projectLink = (id) => {
    const link = document.createElement("a");

    link.href = `#${id}`;
    link.textContent = $(`#${id} h3`).textContent;
    return link;
};

const showSkill = (button) => {
    const ids = button.dataset.usedIn.split(" ");
    const places = ids.map((id) => (id === "main" ? "auf dieser Seite" : projectLink(id)));

    // formatToParts liefert Kommas und "und", die Elemente setzen wir selbst ein
    const parts = listFormat
        .formatToParts(ids)
        .map(({ type, value }) => (type === "element" ? places.shift() : value));

    skillButtons.forEach((other) => other.setAttribute("aria-pressed", String(other === button)));
    skillResult.replaceChildren(`${button.textContent} kommt hier vor: `, ...parts);
};

skillButtons.forEach((button) => {
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => showSkill(button));
});


// --- Kontakt und Footer ---

const copyButton = $("#copy-link");
const copyStatus = $("#copy-status");
let copyTimer;

copyButton.addEventListener("click", async () => {
    try {
        await navigator.clipboard.writeText($("#github-profile").href);
        copyStatus.textContent = "Link kopiert";
        copyButton.classList.add("is-done");
    } catch {
        copyStatus.textContent = "Kopieren nicht möglich";
    }

    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
        copyStatus.textContent = "";
        copyButton.classList.remove("is-done");
    }, 3000);
});

$("#print-page").addEventListener("click", () => print());

// Screenreader vorwarnen, dass externe Links einen neuen Tab öffnen
$$('a[target="_blank"]').forEach((link) => {
    const hint = document.createElement("span");

    hint.className = "visually-hidden";
    hint.textContent = " (öffnet in neuem Tab)";
    link.append(hint);
});
