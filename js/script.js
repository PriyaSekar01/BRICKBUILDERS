/* =========================================================
   BRICKBUILDERS: menu, project gallery and enquiry form.
   No libraries and no page animation.
   ========================================================= */

"use strict";

const menuToggle = document.getElementById("menuToggle");
const mainNav = document.getElementById("mainNav");
const contactForm = document.getElementById("contactForm");
const yearElement = document.getElementById("year");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
    window.matchMedia("(min-width: 961px)").addEventListener("change", closeMobileMenu);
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
    caption.append(title, meta);

    link.append(media, caption);
    card.append(link);
    return card;
}

function renderProjects() {
    document.querySelector(".projects-grid")?.replaceChildren(...projects.map(createProjectCard));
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
        requestAnimationFrame(() => setTimeout(() => window.scrollTo(0, position), 0));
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
   INIT
   --------------------------------------------------------- */

if (yearElement) yearElement.textContent = String(new Date().getFullYear());
initMobileMenu();
initContactForm();
loadUploadedProjects().then(() => viewer.init());
