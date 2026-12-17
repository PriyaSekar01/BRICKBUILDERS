/* =========================================================
   BRICKBUILDERS: opening sequence, scroll motion, project
   gallery and enquiry form. No libraries. All motion is
   switched off for visitors who prefer reduced motion.
   ========================================================= */

"use strict";

const menuToggle = document.getElementById("menuToggle");
const mainNav = document.getElementById("mainNav");
const contactForm = document.getElementById("contactForm");
const yearElement = document.getElementById("year");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
const root = document.documentElement;

const PROJECT_HASH = "#project/";

let projects = [];

/* ---------------------------------------------------------
   MOBILE MENU
   --------------------------------------------------------- */

function setMenuState(open) {
    if (!mainNav || !menuToggle) return;

    mainNav.classList.toggle("open", open);
    menuToggle.setAttribute("aria-expanded", String(open));
    menuToggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    document.body.classList.toggle("menu-open", open);
}

function closeMobileMenu() {
    if (mainNav?.classList.contains("open")) setMenuState(false);
}

function initMobileMenu() {
    menuToggle?.addEventListener("click", () => {
        setMenuState(!mainNav?.classList.contains("open"));
    });
    mainNav?.addEventListener("click", (event) => {
        if (event.target.closest("a")) closeMobileMenu();
    });
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && mainNav?.classList.contains("open")) {
            closeMobileMenu();
            menuToggle?.focus();
        }
    });
    window.matchMedia("(min-width: 941px)").addEventListener("change", closeMobileMenu);
}

/* ---------------------------------------------------------
   PROJECTS
   --------------------------------------------------------- */

const imagePath = (name) => `/images/${name}`;

/* Shown only when /api/projects cannot be reached */
const FALLBACK_PROJECTS = [
    {
        id: "project-1",
        title: "Construction #1",
        imageUrls: [6, 1, 2, 3, 4, 5, 7, 8].map((number) => imagePath(`first_project_image_0${number}.jpeg`)),
        videoUrls: []
    },
    {
        id: "project-2",
        title: "Construction #2",
        imageUrls: [2, 1, 4, 5, 7].map((number) => imagePath(`second_project_0${number}.jpeg`)),
        videoUrls: [imagePath("second_project_03.mp4")]
    },
    {
        id: "project-3",
        title: "Construction #3",
        imageUrls: [1, 2, 3].map((number) => imagePath(`third_project_0${number}.jpeg`)),
        videoUrls: []
    }
];

function getSlides(project) {
    return [
        ...project.imageUrls.map((url) => ({ url, type: "image" })),
        ...(project.videoUrls || []).map((url) => ({ url, type: "video" }))
    ];
}

function describeMedia(project) {
    const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;
    const videos = (project.videoUrls || []).length;
    return [
        project.imageUrls.length ? plural(project.imageUrls.length, "photo") : "",
        videos ? plural(videos, "video") : ""
    ].filter(Boolean).join(", ");
}

function isValidProject(project) {
    return Boolean(project) &&
        typeof project.id === "string" &&
        typeof project.title === "string" &&
        Array.isArray(project.imageUrls) &&
        Array.isArray(project.videoUrls || []) &&
        project.imageUrls.every((url) => typeof url === "string") &&
        (project.videoUrls || []).every((url) => typeof url === "string") &&
        getSlides(project).length > 0;
}

function createVideo(url, title, poster) {
    const video = document.createElement("video");
    video.muted = true;
    video.controls = true;
    video.playsInline = true;
    video.preload = "metadata";
    if (poster) video.poster = poster;
    video.setAttribute("aria-label", title);
    const source = document.createElement("source");
    source.src = url;
    source.type = "video/mp4";
    video.append(source);
    return video;
}

function createProjectCard(project) {
    const card = document.createElement("article");
    card.className = "project-card";
    const link = document.createElement("a");
    link.className = "project-link";
    link.href = `${PROJECT_HASH}${encodeURIComponent(project.id)}`;

    const media = document.createElement("div");
    media.className = "project-media";
    if (project.imageUrls.length) {
        const image = document.createElement("img");
        image.alt = "";
        image.loading = "lazy";
        image.decoding = "async";
        /* An image removed from storage falls through to the next one */
        let index = 0;
        image.addEventListener("error", () => {
            index += 1;
            if (project.imageUrls[index]) image.src = project.imageUrls[index];
        });
        image.src = project.imageUrls[0];
        media.append(image);
    } else {
        const video = createVideo(project.videoUrls[0], project.title);
        video.controls = false;
        video.tabIndex = -1;
        media.append(video);
    }

    const caption = document.createElement("div");
    caption.className = "project-caption";
    const title = document.createElement("h3");
    title.textContent = project.title;
    const meta = document.createElement("span");
    meta.className = "project-meta";
    meta.textContent = describeMedia(project);
    const open = document.createElement("span");
    open.className = "project-open";
    open.setAttribute("aria-hidden", "true");
    open.textContent = "View project";
    caption.append(title, meta, open);

    link.append(media, caption);
    card.append(link);
    return card;
}

/* The gallery has no category field, so the project name decides: "Elevation designs" is a design */
const CATEGORIES = [
    { label: "All work", includes: () => true },
    { label: "On site", includes: (project) => !isDesign(project) },
    { label: "Designs", includes: (project) => isDesign(project) }
];

function isDesign(project) {
    return /\b(design|designs|elevation|elevations|plan|plans|3d)\b/i.test(project.title);
}

function renderProjects(category = CATEGORIES[0]) {
    const grid = document.querySelector(".projects-grid");
    if (!grid) return;
    grid.replaceChildren(...projects.filter(category.includes).map(createProjectCard));
    updateTally();
}

function initFilters() {
    const filters = document.querySelector(".filters");
    if (!filters || !CATEGORIES.every(({ includes }) => projects.some(includes))) return;

    filters.replaceChildren(...CATEGORIES.map((category, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = category.label;
        button.setAttribute("aria-pressed", String(index === 0));
        button.addEventListener("click", () => {
            [...filters.children].forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
            if (document.startViewTransition && !reducedMotion) {
                document.startViewTransition(() => renderProjects(category));
            } else {
                renderProjects(category);
            }
        });
        return button;
    }));
    filters.hidden = false;
}

/* Real figures only: counted from the gallery */
function updateTally() {
    const figures = {
        projects: projects.length,
        media: projects.reduce((total, project) => total + getSlides(project).length, 0)
    };
    document.querySelectorAll("[data-count]").forEach((element) => {
        element.textContent = String(figures[element.dataset.count]);
    });
}

function countUp() {
    const tally = document.querySelector(".tally");
    if (!tally || reducedMotion || !("IntersectionObserver" in window)) return;
    new IntersectionObserver((entries, observer) => {
        if (!entries[0].isIntersecting) return;
        observer.disconnect();
        const items = [...tally.querySelectorAll("[data-count]")].map((element) => [element, Number(element.textContent)]);
        const start = performance.now();
        const step = (now) => {
            const progress = Math.min(1, (now - start) / 1400);
            items.forEach(([element, value]) => {
                element.textContent = String(Math.round(value * (1 - (1 - progress) ** 3)));
            });
            if (progress < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    }, { threshold: 0.6 }).observe(tally);
}

async function loadUploadedProjects() {
    projects = FALLBACK_PROJECTS;

    try {
        const isLocalPreview = ["localhost", "127.0.0.1"].includes(window.location.hostname);
        const projectsEndpoint = isLocalPreview
            ? "https://www.brickbuilders.in/api/projects"
            : "/api/projects";
        const response = await fetch(projectsEndpoint, { cache: "no-store" });
        if (!response.ok) {
            throw new Error(`Project list request failed (HTTP ${response.status}).`);
        }
        const data = await response.json();
        if (!Array.isArray(data.projects)) {
            throw new Error("Project list has an invalid format.");
        }

        projects = data.projects.filter((project) => {
            const valid = isValidProject(project);
            if (!valid) console.error("Skipping invalid uploaded project entry:", project);
            return valid;
        });
    } catch (error) {
        console.error("Unable to load uploaded gallery projects:", error);
    }

    renderProjects();
}

/* ---------------------------------------------------------
   PROJECT VIEWER: each project has its own link, #project/<id>
   --------------------------------------------------------- */

const viewer = {
    dialog: document.getElementById("projectViewer"),
    slides: [],
    current: 0,
    project: null,
    openedFromPage: false,

    init() {
        if (!this.dialog) return;
        this.stage = this.dialog.querySelector(".viewer-stage");
        this.bricks = this.dialog.querySelector(".viewer-bricks");
        this.count = this.dialog.querySelector(".viewer-count");
        this.previous = this.dialog.querySelector("[data-slide-prev]");
        this.next = this.dialog.querySelector("[data-slide-next]");

        this.previous.addEventListener("click", () => this.show(this.current - 1));
        this.next.addEventListener("click", () => this.show(this.current + 1));
        this.dialog.querySelector("[data-viewer-close]").addEventListener("click", () => this.requestClose());
        this.dialog.addEventListener("cancel", (event) => {
            event.preventDefault();
            this.requestClose();
        });
        this.dialog.addEventListener("keydown", (event) => {
            if (event.target.closest("video")) return;
            if (event.key === "ArrowLeft") this.show(this.current - 1);
            if (event.key === "ArrowRight") this.show(this.current + 1);
        });

        let startX;
        let startY;
        this.stage.addEventListener("pointerdown", (event) => {
            startX = event.target.closest("video") ? undefined : event.clientX;
            startY = event.clientY;
        });
        this.stage.addEventListener("pointerup", (event) => {
            if (startX === undefined) return;
            const distance = event.clientX - startX;
            if (Math.abs(distance) > 45 && Math.abs(distance) > Math.abs(event.clientY - startY)) {
                this.show(this.current + (distance < 0 ? 1 : -1));
            }
            startX = undefined;
        });

        document.addEventListener("click", (event) => {
            if (event.target.closest(`a[href^="${PROJECT_HASH}"]`)) this.openedFromPage = true;
        });
        window.addEventListener("hashchange", () => this.sync());
        window.addEventListener("popstate", () => this.sync());
        this.sync();
    },

    /* The address bar decides whether the viewer is open */
    sync() {
        let id = "";
        if (window.location.hash.startsWith(PROJECT_HASH)) {
            try {
                id = decodeURIComponent(window.location.hash.slice(PROJECT_HASH.length));
            } catch {
                id = "";
            }
        }
        const project = id && projects.find((item) => item.id === id);
        if (project && project !== this.project) this.open(project);
        else if (!project && this.project) this.close();
    },

    requestClose() {
        if (this.openedFromPage) {
            history.back();
        } else {
            history.replaceState(null, "", window.location.pathname + window.location.search);
            this.close();
        }
        this.openedFromPage = false;
    },

    open(project) {
        if (!this.project) this.returnTo = window.scrollY;
        this.project = project;
        this.slides = getSlides(project);
        this.dialog.querySelector("#viewerTitle").textContent = project.title;
        this.stage.replaceChildren();
        this.renderBricks();
        if (!this.dialog.open) this.dialog.showModal();
        document.body.classList.add("viewer-open");
        this.show(0);
    },

    close() {
        this.project = null;
        this.dialog.close();
        this.stage.replaceChildren();
        document.body.classList.remove("viewer-open");
        /* Going back in history can jump to an earlier section: stay at the gallery */
        const position = this.returnTo;
        requestAnimationFrame(() => setTimeout(() => window.scrollTo({ top: position, behavior: "instant" }), 0));
    },

    renderBricks() {
        this.bricks.replaceChildren(...this.slides.map((slide, index) => {
            const button = document.createElement("button");
            button.type = "button";
            button.setAttribute("aria-label", `${slide.type === "video" ? "Video" : "Photo"} ${index + 1}`);
            button.addEventListener("click", () => this.show(index));
            return button;
        }));
        const single = this.slides.length < 2;
        this.previous.disabled = single;
        this.next.disabled = single;
    },

    /* Media that no longer exists is skipped rather than shown as a broken frame */
    drop(slide) {
        const index = this.slides.indexOf(slide);
        if (index === -1) return;
        this.slides.splice(index, 1);
        this.renderBricks();
        if (!this.slides.length) {
            this.stage.replaceChildren();
            this.count.textContent = "Media unavailable";
            return;
        }
        if (index === this.current) this.show(index);
        else this.show(index < this.current ? this.current - 1 : this.current, true);
    },

    show(index, labelsOnly = false) {
        const total = this.slides.length;
        if (!total) return;
        this.current = (index + total) % total;
        const slide = this.slides[this.current];
        const pad = (number) => String(number).padStart(2, "0");
        this.count.textContent = `${pad(this.current + 1)} / ${pad(total)}`;
        [...this.bricks.children].forEach((button, buttonIndex) => {
            if (buttonIndex === this.current) button.setAttribute("aria-current", "true");
            else button.removeAttribute("aria-current");
        });
        if (labelsOnly) return;

        const { title, imageUrls } = this.project;
        const figure = document.createElement("figure");
        figure.className = "viewer-slide";
        let media;
        if (slide.type === "video") {
            media = createVideo(slide.url, `${title}, video ${this.current + 1}`, imageUrls[0]);
            media.querySelector("source").addEventListener("error", () => this.drop(slide));
        } else {
            media = document.createElement("img");
            media.alt = `${title}, photo ${this.current + 1}`;
            media.decoding = "async";
            media.draggable = false;
            media.addEventListener("error", () => this.drop(slide));
            media.src = slide.url;
        }
        figure.append(media);

        this.stage.replaceChildren(figure);

        if (slide.type === "video" && !reducedMotion) {
            media.play().catch((error) => console.warn("Unable to autoplay project video:", error));
        }

        const upcoming = this.slides[(this.current + 1) % total];
        if (upcoming.type === "image") new Image().src = upcoming.url;
    }
};

/* ---------------------------------------------------------
   CONTACT FORM
   --------------------------------------------------------- */

function initContactForm() {
    if (!(contactForm instanceof HTMLFormElement)) return;

    const status = document.getElementById("contactFormStatus");
    const submitButton = contactForm.querySelector('button[type="submit"]');
    if (!(status instanceof HTMLElement) || !(submitButton instanceof HTMLButtonElement)) return;

    const setStatus = (message, state = "") => {
        status.textContent = message;
        status.dataset.state = state;
    };

    contactForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        submitButton.disabled = true;
        setStatus("Sending your enquiry…");

        try {
            const response = await fetch(contactForm.action, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Accept: "application/json"
                },
                body: JSON.stringify(Object.fromEntries(new FormData(contactForm)))
            });
            const responseText = await response.text();
            let result;

            try {
                result = JSON.parse(responseText);
            } catch (error) {
                console.error("Contact API returned an invalid response:", response.status, error);
                setStatus("The enquiry service returned an unexpected response. Please call +91 9003758369.", "error");
                return;
            }

            if (!response.ok || result.success !== true) {
                setStatus(typeof result.message === "string"
                    ? result.message
                    : "We couldn't send your enquiry. Please call +91 9003758369.", "error");
                return;
            }

            contactForm.reset();
            setStatus("Thank you. Your enquiry has been sent.", "success");
        } catch (error) {
            console.error("Contact form submission failed:", error);
            setStatus("Couldn't connect to the enquiry service. Please try again or call +91 9003758369.", "error");
        } finally {
            submitButton.disabled = false;
        }
    });

    /* "Discuss a project" arrives at the form with the project type already chosen */
    document.querySelectorAll("[data-project-type]").forEach((link) => {
        link.addEventListener("click", () => {
            contactForm.elements.projectType.value = link.dataset.projectType;
        });
    });
}

/* ---------------------------------------------------------
   OPENING: loader, then the house lights come on
   --------------------------------------------------------- */

async function playOpening() {
    const loader = document.getElementById("loader");
    const heroImage = document.querySelector(".hero-scene img");
    const firstVisit = !root.classList.contains("seen") && !reducedMotion;
    const started = performance.now();

    const ring = loader?.querySelector(".loader-ring");
    const count = loader?.querySelector(".loader-count");
    const essentials = [
        document.fonts?.load('1em "Marcellus"'),
        document.fonts?.load('1em "Archivo"'),
        heroImage?.decode()
    ];
    let done = 0;
    const advance = () => {
        done += 1;
        const share = done / essentials.length;
        if (ring) ring.style.strokeDashoffset = String(100 - share * 100);
        if (count) count.textContent = `${Math.round(share * 100)}%`;
    };
    const ready = Promise.all(essentials.map((item) => Promise.resolve(item).catch(() => {}).then(advance)));

    await Promise.race([ready, new Promise((resolve) => setTimeout(resolve, 3500))]);
    if (firstVisit) {
        /* Long enough for the ring to close, never longer */
        await new Promise((resolve) => setTimeout(resolve, Math.max(0, 1100 - (performance.now() - started))));
    }
    root.classList.add("lit");
    try {
        sessionStorage.setItem("brickbuilders-seen", "1");
    } catch {
        /* Private browsing: the loader simply shows again */
    }
    setTimeout(() => loader?.remove(), 1200);
}

/* ---------------------------------------------------------
   SCROLL: header, reveals, parallax
   --------------------------------------------------------- */

function initHeader() {
    const header = document.getElementById("siteHeader");
    const hero = document.querySelector(".hero");
    if (!header || !hero || !("IntersectionObserver" in window)) {
        header?.classList.add("solid");
        return;
    }
    const sentinel = document.createElement("div");
    sentinel.className = "header-sentinel";
    hero.prepend(sentinel);
    new IntersectionObserver(([entry]) => header.classList.toggle("solid", !entry.isIntersecting)).observe(sentinel);

    const links = [...document.querySelectorAll("#mainNav a:not(.btn)")];
    const spy = new IntersectionObserver((entries) => entries.forEach((entry) => {
        const link = links.find((item) => item.hash === `#${entry.target.id}`);
        if (entry.isIntersecting) link?.setAttribute("aria-current", "true");
        else link?.removeAttribute("aria-current");
    }), { rootMargin: "-45% 0px -55% 0px" });
    links.forEach((link) => {
        const section = document.querySelector(link.hash);
        if (section) spy.observe(section);
    });
}

function initReveals() {
    if (reducedMotion || !("IntersectionObserver" in window)) return;
    root.classList.add("motion");
    const observer = new IntersectionObserver((entries) => {
        entries.filter((entry) => entry.isIntersecting).forEach((entry, index) => {
            entry.target.style.setProperty("--delay", `${Math.min(index, 5) * 90}ms`);
            entry.target.classList.add("in");
            observer.unobserve(entry.target);
        });
    }, { rootMargin: "0px 0px -9% 0px" });
    document.querySelectorAll("[data-reveal]").forEach((element) => observer.observe(element));
}

function initParallax() {
    if (reducedMotion || !("IntersectionObserver" in window)) return;
    const items = [...document.querySelectorAll("[data-parallax]")].map((element) => ({
        element,
        box: element.parentElement,
        rate: Number(element.dataset.parallax),
        visible: false
    }));
    let queued = false;

    const update = () => {
        queued = false;
        const middle = window.innerHeight / 2;
        const active = items.filter((item) => item.visible);
        /* Read everything first, then write: no layout thrashing */
        const offsets = active.map(({ box, rate }) => {
            const bounds = box.getBoundingClientRect();
            return rate < 0 ? bounds.top * rate : (bounds.top + bounds.height / 2 - middle) * -rate;
        });
        active.forEach(({ element }, index) => {
            element.style.setProperty("--shift", `${offsets[index].toFixed(1)}px`);
        });
    };
    const request = () => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(update);
    };
    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            items.filter((item) => item.box === entry.target).forEach((item) => { item.visible = entry.isIntersecting; });
        });
        request();
    }, { rootMargin: "10% 0px" });
    items.forEach(({ box }) => observer.observe(box));
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request, { passive: true });
}

/* ---------------------------------------------------------
   LIGHT: gold motes in the hero, a soft lantern at the pointer
   --------------------------------------------------------- */

function initMotes() {
    const canvas = document.querySelector(".hero-motes");
    const context = canvas?.getContext("2d");
    if (!context || reducedMotion || !("IntersectionObserver" in window)) return;

    const motes = Array.from({ length: finePointer ? 44 : 22 }, () => ({
        x: Math.random(),
        y: Math.random(),
        radius: 0.6 + Math.random() * 1.7,
        rise: 0.006 + Math.random() * 0.012,
        sway: Math.random() * Math.PI * 2,
        pulse: 0.4 + Math.random() * 0.8
    }));
    let width = 0;
    let height = 0;
    let frame = 0;
    let previous = 0;

    const resize = () => {
        const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
        width = canvas.clientWidth;
        height = canvas.clientHeight;
        canvas.width = width * ratio;
        canvas.height = height * ratio;
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    const draw = (now) => {
        const elapsed = Math.min(0.05, (now - previous) / 1000);
        previous = now;
        const seconds = now / 1000;
        context.clearRect(0, 0, width, height);
        context.fillStyle = "#f0d9a6";
        motes.forEach((mote) => {
            mote.y -= mote.rise * elapsed;
            if (mote.y < -0.02) mote.y = 1.02;
            context.globalAlpha = (0.16 + 0.4 * (0.5 + 0.5 * Math.sin(seconds * mote.pulse + mote.sway))) * Math.min(1, mote.y * 3);
            context.beginPath();
            context.arc(mote.x * width + Math.sin(seconds * 0.22 + mote.sway) * 22, mote.y * height, mote.radius, 0, Math.PI * 2);
            context.fill();
        });
        frame = requestAnimationFrame(draw);
    };
    resize();
    new ResizeObserver(resize).observe(canvas);
    new IntersectionObserver(([entry]) => {
        cancelAnimationFrame(frame);
        if (!entry.isIntersecting) return;
        previous = performance.now();
        frame = requestAnimationFrame(draw);
    }).observe(canvas);
}

function initLantern() {
    const lantern = document.querySelector(".lantern");
    if (!lantern || reducedMotion || !finePointer) return;
    let x = 0;
    let y = 0;
    let targetX = 0;
    let targetY = 0;
    let running = false;

    const follow = () => {
        x += (targetX - x) * 0.12;
        y += (targetY - y) * 0.12;
        lantern.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        running = Math.abs(targetX - x) + Math.abs(targetY - y) > 0.5;
        if (running) requestAnimationFrame(follow);
    };
    document.addEventListener("pointermove", (event) => {
        targetX = event.clientX;
        targetY = event.clientY;
        lantern.classList.toggle("on", Boolean(event.target.closest?.("[data-dark]")));
        if (!running) {
            running = true;
            requestAnimationFrame(follow);
        }
    }, { passive: true });
    root.addEventListener("pointerleave", () => lantern.classList.remove("on"));
}

/* ---------------------------------------------------------
   INIT
   --------------------------------------------------------- */

if (yearElement) yearElement.textContent = String(new Date().getFullYear());
playOpening();
initHeader();
initMobileMenu();
initReveals();
initParallax();
initMotes();
initLantern();
initContactForm();
loadUploadedProjects().then(() => {
    initFilters();
    countUp();
    viewer.init();
});
