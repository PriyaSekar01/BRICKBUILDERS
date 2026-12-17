/* =========================================================
   BRICKBUILDERS: INTERACTIONS
   GSAP, ScrollTrigger, SplitText and Lenis are vendored in
   js/vendor. The page stays complete and usable without them
   and for visitors who prefer reduced motion.
   ========================================================= */

"use strict";

const root = document.documentElement;
const siteHeader = document.getElementById("siteHeader");
const menuToggle = document.getElementById("menuToggle");
const mainNav = document.getElementById("mainNav");
const contactForm = document.getElementById("contactForm");
const yearElement = document.getElementById("year");

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
const hasMotion = !reducedMotion && Boolean(window.gsap && window.ScrollTrigger);
const wideScreen = window.matchMedia("(min-width: 821px)");

const MAX_SHOWCASE_PROJECTS = 6;
const PROJECT_HASH = "#project/";

let lenis;
let projects = [];

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const lerp = (from, to, amount) => from + (to - from) * amount;
const span = (value, start, end) => clamp((value - start) / (end - start));
const easeOut = (value) => 1 - (1 - value) ** 4;

/* ---------------------------------------------------------
   SMOOTH SCROLL AND IN-PAGE LINKS
   --------------------------------------------------------- */

function initSmoothScroll() {
    if (hasMotion && finePointer && window.Lenis) {
        lenis = new window.Lenis({ lerp: 0.12 });
        lenis.on("scroll", window.ScrollTrigger.update);
        window.gsap.ticker.add((time) => lenis.raf(time * 1000));
        window.gsap.ticker.lagSmoothing(0);
    }

    document.addEventListener("click", (event) => {
        const link = event.target.closest('a[href^="#"]');
        if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey) return;
        const hash = link.getAttribute("href");
        if (hash.startsWith(PROJECT_HASH)) return; /* handled by the project viewer */

        const target = document.getElementById(hash.slice(1));
        closeMobileMenu();
        if (!target || !lenis) return; /* native anchor behaviour */

        event.preventDefault();
        history.pushState(null, "", hash);
        lenis.scrollTo(target, { duration: 1.5 });
        target.setAttribute("tabindex", "-1");
        target.style.outline = "none";
        target.focus({ preventScroll: true });
    });
}

/* ---------------------------------------------------------
   HEADER
   --------------------------------------------------------- */

function initHeader() {
    let lastY = window.scrollY;

    function updateHeader() {
        const y = window.scrollY;
        siteHeader?.classList.toggle("scrolled", y > 30);
        if (Math.abs(y - lastY) > 6) {
            siteHeader?.classList.toggle("tucked", y > lastY && y > window.innerHeight * 0.6);
            lastY = y;
        }
    }

    window.addEventListener("scroll", updateHeader, { passive: true });
    updateHeader();

    if (!("IntersectionObserver" in window)) return;
    const links = new Map(
        [...document.querySelectorAll("#mainNav a:not(.btn)")].map((link) => [link.hash.slice(1), link])
    );
    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            const link = links.get(entry.target.id);
            link?.classList.toggle("is-current", entry.isIntersecting);
            if (entry.isIntersecting) link?.setAttribute("aria-current", "true");
            else link?.removeAttribute("aria-current");
        });
    }, { rootMargin: "-50% 0px -50% 0px" });
    links.forEach((_, id) => {
        const section = document.getElementById(id);
        if (section) observer.observe(section);
    });
}

/* ---------------------------------------------------------
   MOBILE MENU
   --------------------------------------------------------- */

function setMenuState(open) {
    if (!mainNav || !menuToggle) return;

    mainNav.classList.toggle("open", open);
    menuToggle.setAttribute("aria-expanded", String(open));
    menuToggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    document.body.classList.toggle("menu-open", open);
    if (open) lenis?.stop();
    else lenis?.start();
}

function closeMobileMenu() {
    if (mainNav?.classList.contains("open")) setMenuState(false);
}

function initMobileMenu() {
    [...(mainNav?.children || [])].forEach((link, index) => link.style.setProperty("--i", index));

    menuToggle?.addEventListener("click", () => {
        setMenuState(!mainNav?.classList.contains("open"));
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
   HERO WALL
   The hero is a brick wall drawn on canvas. Every brick is a
   window onto a photograph of the house under construction.
   1. On load the first bricks are laid around the headline.
   2. Scrolling lays the rest until the wall fills the screen.
   3. Course by course, each brick turns to the design view.
   --------------------------------------------------------- */

function loadImage(src) {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error(`Unable to load ${src}`));
        image.src = src;
    });
}

function createHeroWall() {
    const stage = document.querySelector(".hero-stage");
    const canvas = document.querySelector(".hero-canvas");
    const copy = document.querySelector(".hero-copy");
    const title = document.querySelector(".hero-title");
    const context = canvas?.getContext("2d");
    if (!stage || !copy || !title || !context) return null;

    const state = { intro: 0, progress: 0 };
    const pointer = { x: -9999, y: -9999, strength: 0 };
    let shell;
    let design;
    let width = 0;
    let height = 0;
    let bricks = [];
    let shellStart;
    let shellFull;
    let designFull;
    let queued = false;

    /* Deterministic noise, so the wall is identical on every visit */
    const noise = (row, column) => {
        const value = Math.sin(row * 127.1 + column * 311.7) * 43758.5453;
        return value - Math.floor(value);
    };

    /* Cover `area` with the image, centring the focus point as far as the edges allow */
    function cover(image, area, focusX, focusY) {
        const scale = Math.max(area.width / image.naturalWidth, area.height / image.naturalHeight);
        const drawnWidth = image.naturalWidth * scale;
        const drawnHeight = image.naturalHeight * scale;
        const x = area.x + area.width / 2 - focusX * drawnWidth;
        const y = area.y + area.height / 2 - focusY * drawnHeight;
        return {
            scale,
            x: clamp(x, area.x + area.width - drawnWidth, area.x),
            y: clamp(y, area.y + area.height - drawnHeight, area.y)
        };
    }

    function layout() {
        const ratio = Math.min(window.devicePixelRatio || 1, 1.75);
        width = stage.clientWidth;
        height = stage.clientHeight;
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        context.setTransform(ratio, 0, 0, ratio, 0, 0);

        const stacked = !wideScreen.matches;
        const rows = stacked ? 13 : 11;
        const brickHeight = height / rows;
        const brickWidth = brickHeight * (stacked ? 2.25 : 2.7);

        /* Offsets ignore transforms, so a relayout mid-scroll is still correct */
        const copyTop = stacked ? copy.offsetTop : copy.offsetTop - copy.offsetHeight / 2;
        const copyBottom = copyTop + copy.offsetHeight;
        const copyRight = copy.offsetLeft + copy.offsetWidth;

        bricks = [];
        for (let row = 0; row < rows; row += 1) {
            const y = height - (row + 1) * brickHeight;
            let column = 0;
            for (let x = row % 2 ? -brickWidth / 2 : 0; x < width; x += brickWidth) {
                let laid;
                if (stacked) {
                    const steps = (x + brickWidth / 2 < width * 0.62 ? 1 : 0) +
                        (x + brickWidth / 2 < width * 0.28 ? 1 : 0);
                    laid = y >= copyBottom + 10 + steps * brickHeight;
                } else {
                    const besideCopy = y < copyBottom + 14;
                    const recess = Math.max(0, row - (rows - 4)) * brickWidth * 0.8;
                    /* The top course stays open so the navigation reads on charcoal */
                    laid = y >= (siteHeader?.offsetHeight || 0) && x >= (besideCopy ? copyRight + 20 + recess : width * 0.14);
                }
                bricks.push({
                    x, y, row, column, laid,
                    width: brickWidth,
                    height: brickHeight,
                    noise: noise(row, column),
                    solid: false
                });
                column += 1;
            }
        }

        /* A few bricks on the unfinished edge stay amber until the photograph reaches them */
        const edge = bricks.filter((brick) => brick.laid && !bricks.some((other) =>
            other.laid && other.row === brick.row && other.x < brick.x));
        edge.filter((brick, index) => index % 4 === 2 && brick.y > height * 0.2).forEach((brick) => { brick.solid = true; });

        const order = bricks
            .map((brick) => ({ brick, key: brick.row + brick.noise * 1.4 + (brick.x / width) * 0.6 }))
            .sort((left, right) => left.key - right.key);
        const laidFirst = order.filter(({ brick }) => brick.laid);
        const laidLater = order.filter(({ brick }) => !brick.laid);
        laidFirst.forEach(({ brick }, index) => { brick.lay = index / laidFirst.length; });
        laidLater.forEach(({ brick }, index) => { brick.lay = index / laidLater.length; });
        order.forEach(({ brick }, index) => { brick.turn = index / order.length; });

        const full = { x: 0, y: 0, width, height };
        const opening = stacked
            ? { x: 0, y: Math.min(copyBottom, height * 0.72), width, height: Math.max(height - copyBottom, height * 0.28) }
            : { x: copyRight, y: 0, width: width - copyRight, height };
        shellStart = shell && cover(shell, opening, 0.6, 0.56);
        shellFull = shell && cover(shell, full, stacked ? 0.55 : 0.47, 0.5);
        designFull = design && cover(design, full, stacked ? 0.56 : 0.51, 0.5);
        draw();
    }

    function paint(image, view, x, y, paintWidth, paintHeight, offset) {
        context.drawImage(
            image,
            (x - view.x) / view.scale, (y - view.y) / view.scale,
            paintWidth / view.scale, paintHeight / view.scale,
            x, y + offset, paintWidth, paintHeight
        );
    }

    function draw() {
        queued = false;
        if (!shell || !shellStart) return;
        const { intro, progress } = state;
        const fill = span(progress, 0.06, 0.44);
        const turn = span(progress, 0.5, 0.84);
        const pan = easeOut(span(progress, 0, 0.3));
        const joint = lerp(2.5, 0, span(progress, 0.78, 0.92));
        const view = {
            scale: lerp(shellStart.scale, shellFull.scale, pan),
            x: lerp(shellStart.x, shellFull.x, pan),
            y: lerp(shellStart.y, shellFull.y, pan)
        };

        context.clearRect(0, 0, width, height);

        bricks.forEach((brick) => {
            const laid = easeOut(brick.laid
                ? span(intro, brick.lay * 0.72, brick.lay * 0.72 + 0.28)
                : span(fill, brick.lay * 0.8, brick.lay * 0.8 + 0.2));
            if (laid <= 0) return;

            const distance = Math.hypot(
                brick.x + brick.width / 2 - pointer.x,
                brick.y + brick.height / 2 - pointer.y
            );
            const lift = clamp(1 - distance / 260) ** 2 * pointer.strength * (1 - fill);
            const offset = -(1 - laid) * brick.height * 1.6 - lift * 12;

            /* +0.6 hides hairline seams once the joints have closed */
            const overlap = joint > 0 ? 0 : 0.6;
            const x = brick.x + joint / 2;
            const y = brick.y + joint / 2;
            const brickWidth = brick.width - joint + overlap;
            const brickHeight = brick.height - joint + overlap;

            context.globalAlpha = Math.min(1, laid * 1.6);
            const turned = design && designFull
                ? easeOut(span(turn, brick.turn * 0.8, brick.turn * 0.8 + 0.2))
                : 0;

            if (turned < 1) {
                if (brick.solid && fill < 0.35) {
                    context.fillStyle = "#f7a012";
                    context.fillRect(x, y + offset, brickWidth, brickHeight);
                    if (fill > 0) {
                        context.globalAlpha = fill / 0.35;
                        paint(shell, view, x, y, brickWidth, brickHeight, offset);
                        context.globalAlpha = 1;
                    }
                } else {
                    paint(shell, view, x, y, brickWidth, brickHeight, offset);
                }
            }
            if (turned > 0) {
                const turnedHeight = brickHeight * turned;
                const top = y + brickHeight - turnedHeight;
                paint(design, designFull, x, top, brickWidth, turnedHeight, offset);
                if (turned < 1) {
                    context.fillStyle = "#f7a012";
                    context.fillRect(x, top + offset - 2, brickWidth, 3);
                }
            }
        });
        context.globalAlpha = 1;

        /* Ground the closing line against the bright facade */
        const shade = span(progress, 0.76, 0.88);
        if (shade > 0) {
            const gradient = context.createLinearGradient(0, height, 0, height * 0.35);
            gradient.addColorStop(0, `rgba(16, 17, 18, ${0.82 * shade})`);
            gradient.addColorStop(0.45, `rgba(16, 17, 18, ${0.52 * shade})`);
            gradient.addColorStop(1, "rgba(16, 17, 18, 0)");
            context.fillStyle = gradient;
            context.fillRect(0, 0, width, height);
        }
    }

    function requestDraw() {
        if (queued) return;
        queued = true;
        requestAnimationFrame(draw);
    }

    async function load() {
        const suffix = wideScreen.matches ? "" : "-sm";
        shell = await loadImage(`images/site/hero-shell${suffix}.webp`);
        layout();
        root.classList.add("has-wall");

        let lastWidth = width;
        let lastHeight = height;
        new ResizeObserver(() => {
            if (stage.clientWidth === lastWidth && stage.clientHeight === lastHeight) return;
            lastWidth = stage.clientWidth;
            lastHeight = stage.clientHeight;
            layout();
        }).observe(stage);

        if (!hasMotion) return;
        loadImage(`images/site/hero-design${suffix}.webp`)
            .then((image) => { design = image; layout(); })
            .catch((error) => console.error(error));
    }

    if (hasMotion && finePointer) {
        stage.addEventListener("pointermove", (event) => {
            if (state.progress > 0.4) return;
            const bounds = canvas.getBoundingClientRect();
            pointer.x = event.clientX - bounds.left;
            pointer.y = event.clientY - bounds.top;
            window.gsap.to(pointer, { strength: 1, duration: 0.4, overwrite: true, onUpdate: requestDraw });
            requestDraw();
        }, { passive: true });
        stage.addEventListener("pointerleave", () => {
            window.gsap.to(pointer, { strength: 0, duration: 0.7, overwrite: true, onUpdate: requestDraw });
        });
    }

    return { state, load, draw: requestDraw };
}

async function initHero() {
    const wall = createHeroWall();
    const started = performance.now();

    await Promise.race([
        Promise.all([wall?.load(), document.fonts?.ready]),
        new Promise((resolve) => setTimeout(resolve, 3500))
    ]).catch((error) => console.error("Hero imagery failed to load:", error));

    if (!hasMotion) {
        if (wall) {
            wall.state.intro = 1;
            wall.draw();
        }
        hideLoader();
        return;
    }

    const { gsap } = window;

    gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom bottom", scrub: 0.5 }
    })
        .to(wall ? wall.state : {}, { progress: 1, duration: 1, onUpdate: () => wall?.draw() }, 0)
        .to(".hero-copy", { y: () => -window.innerHeight * 0.22, duration: 0.26 }, 0)
        .to(".hero-copy", { autoAlpha: 0, duration: 0.12 }, 0.08)
        .set('[data-caption="site"]', { autoAlpha: 0 }, 0.66)
        .set('[data-caption="design"]', { autoAlpha: 1 }, 0.66)
        .set(".hero-finale", { autoAlpha: 1 }, 0.8)
        .fromTo(".hero-finale span",
            { clipPath: "inset(0 0 110% 0)", yPercent: 50 },
            { clipPath: "inset(0 0 -20% 0)", yPercent: 0, duration: 0.1, stagger: 0.03, ease: "power2.out" }, 0.8);

    const lines = document.querySelectorAll(".hero-line > span");
    const supporting = document.querySelectorAll(".hero-text, .hero-actions, .hero-caption, .brand, .menu-toggle");
    const navItems = window.matchMedia("(min-width: 961px)").matches ? [...mainNav.children] : [];
    gsap.set(lines, { yPercent: 115 });
    gsap.set([...supporting, ...navItems], { autoAlpha: 0 });

    /* Let the loader finish its little wall on a first visit */
    const minimum = root.classList.contains("seen") ? 0 : 1250;
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, minimum - (performance.now() - started))));
    hideLoader();

    const intro = gsap.timeline();
    if (wall) intro.to(wall.state, { intro: 1, duration: 2.1, ease: "power1.inOut", onUpdate: wall.draw }, 0.1);
    intro
        .to(lines, { yPercent: 0, duration: 1.25, stagger: 0.11, ease: "expo.out" }, 0.45)
        .to([...supporting, ...navItems], { autoAlpha: 1, duration: 0.8, stagger: 0.05, ease: "power2.out", clearProps: "opacity,visibility" }, 1);
}

function hideLoader() {
    const loader = document.getElementById("loader");
    try {
        sessionStorage.setItem("brickbuilders-seen", "1");
    } catch {
        /* Private browsing: the loader simply plays again next time */
    }
    if (!loader) return;
    if (!hasMotion) {
        loader.remove();
        return;
    }
    window.gsap.to(loader, { autoAlpha: 0, duration: 0.45, onComplete: () => loader.remove() });
}

/* ---------------------------------------------------------
   SCROLL MOTION
   --------------------------------------------------------- */

function initScrollMotion() {
    if (!hasMotion) return;
    const { gsap, ScrollTrigger, SplitText } = window;

    if (SplitText) {
        document.querySelectorAll("[data-split]").forEach((heading) => {
            SplitText.create(heading, {
                type: "lines",
                mask: "lines",
                linesClass: "split-line",
                autoSplit: true,
                onSplit: (split) => gsap.from(split.lines, {
                    yPercent: 118,
                    duration: 1.2,
                    stagger: 0.1,
                    ease: "expo.out",
                    scrollTrigger: { trigger: heading, start: "top 88%", once: true }
                })
            });
        });

        document.querySelectorAll("[data-scrub-text]").forEach((statement) => {
            SplitText.create(statement, {
                type: "words",
                autoSplit: true,
                onSplit: (split) => gsap.fromTo(split.words,
                    { opacity: 0.16 },
                    {
                        opacity: 1,
                        stagger: 0.1,
                        ease: "none",
                        scrollTrigger: { trigger: statement, start: "top 80%", end: "bottom 45%", scrub: 0.4 }
                    })
            });
        });
    }

    document.querySelectorAll("[data-reveal]").forEach((frame) => {
        gsap.fromTo(frame,
            { clipPath: "inset(100% 0% 0% 0%)" },
            {
                clipPath: "inset(0% 0% 0% 0%)",
                duration: 1.5,
                ease: "expo.inOut",
                clearProps: "clipPath",
                scrollTrigger: { trigger: frame, start: "top 82%", once: true }
            });
    });

    document.querySelectorAll("[data-parallax]").forEach((image) => {
        gsap.fromTo(image,
            { yPercent: -7, scale: 1.16 },
            {
                yPercent: 7,
                ease: "none",
                scrollTrigger: { trigger: image.parentElement, start: "top bottom", end: "bottom top", scrub: true }
            });
    });

    gsap.from(".service-row", {
        y: 60, opacity: 0, duration: 1, stagger: 0.09, ease: "expo.out", clearProps: "all",
        scrollTrigger: { trigger: ".service-list", start: "top 82%", once: true }
    });

    gsap.from(".why-list li", {
        clipPath: "inset(0 100% 0 0)", duration: 1.1, stagger: 0.12, ease: "expo.inOut", clearProps: "clipPath",
        scrollTrigger: { trigger: ".why-list", start: "top 86%", once: true }
    });

    /* Process: each pier rises in turn, then its amber course is laid */
    const media = gsap.matchMedia();
    const pier = (step, timeline, at) => timeline
        .from(step.querySelector(".process-media"), { clipPath: "inset(100% 0% 0% 0%)", duration: 1, ease: "power2.out" }, at)
        .from(step.querySelector("img"), { scale: 1.25, duration: 1, ease: "power2.out" }, at)
        .from(step.querySelector(".process-course"), { scaleX: 0, duration: 0.5, ease: "power2.inOut" }, at + 0.45)
        .from(step.querySelectorAll("h3, p"), { y: 24, opacity: 0, duration: 0.5, stagger: 0.1 }, at + 0.55);

    media.add("(min-width: 821px)", () => {
        const timeline = gsap.timeline({
            scrollTrigger: { trigger: ".process-grid", start: "top 78%", end: "bottom 96%", scrub: 0.6 }
        });
        document.querySelectorAll(".process-step").forEach((step, index) => pier(step, timeline, index * 0.6));
    });
    media.add("(max-width: 820px)", () => {
        document.querySelectorAll(".process-step").forEach((step) => pier(step, gsap.timeline({
            scrollTrigger: { trigger: step, start: "top 80%", once: true }
        }), 0));
    });

    /* Late images and fonts change the page height */
    window.addEventListener("load", () => ScrollTrigger.refresh(), { once: true });
}

/* ---------------------------------------------------------
   COUNTERS: figures come from the gallery and the page itself
   --------------------------------------------------------- */

function updateCounters() {
    const photos = projects.reduce((total, project) => total + getSlides(project).length, 0);
    const figures = {
        projects: projects.length,
        media: photos,
        services: document.querySelectorAll(".service-row").length,
        stages: document.querySelectorAll(".process-step").length
    };

    document.querySelectorAll("[data-count]").forEach((element) => {
        const value = figures[element.dataset.count];
        if (!value) return;
        element.dataset.value = String(value);
        if (!hasMotion || element.dataset.counted) element.textContent = String(value);
    });
}

function initCounters() {
    updateCounters();
    if (!hasMotion) return;

    window.ScrollTrigger.create({
        trigger: ".stats",
        start: "top 84%",
        once: true,
        onEnter: () => document.querySelectorAll("[data-count]").forEach((element, index) => {
            const counter = { value: 0 };
            window.gsap.to(counter, {
                value: 1,
                duration: 1.6,
                delay: index * 0.1,
                ease: "expo.out",
                onUpdate: () => {
                    element.textContent = String(Math.round(counter.value * Number(element.dataset.value)));
                },
                onComplete: () => {
                    element.dataset.counted = "true";
                    element.textContent = element.dataset.value;
                }
            });
        })
    });
}

/* ---------------------------------------------------------
   SERVICES
   --------------------------------------------------------- */

function initServices() {
    const rows = [...document.querySelectorAll(".service-row")];
    const images = [...document.querySelectorAll("[data-service-image]")];

    function activate(row) {
        if (row.classList.contains("is-active")) return;
        rows.forEach((item) => item.classList.toggle("is-active", item === row));
        images.forEach((image) => {
            const active = image.dataset.serviceImage === row.dataset.service;
            image.classList.toggle("was-active", image.classList.contains("is-active") && !active);
            image.classList.toggle("is-active", active);
        });
    }

    rows.forEach((row) => {
        if (finePointer) row.addEventListener("pointerenter", () => activate(row));
        row.addEventListener("focusin", () => activate(row));
        row.addEventListener("click", () => activate(row));
    });

    /* "Discuss a project" arrives at the form with the project type already chosen */
    document.querySelectorAll("[data-project-type]").forEach((link) => {
        link.addEventListener("click", () => {
            const select = document.getElementById("projectType");
            if (select) select.value = link.dataset.projectType;
        });
    });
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

/* Horizontal showcase: vertical scroll moves the track sideways on wide screens */
const showcase = {
    tween: null,

    distance() {
        return Math.max(0, document.querySelector(".showcase-track").scrollWidth - window.innerWidth);
    },

    size() {
        const section = document.querySelector(".projects");
        const stage = document.querySelector(".showcase-stage");
        const horizontal = hasMotion && wideScreen.matches;
        let wrapper = stage.parentElement;
        if (!wrapper.classList.contains("showcase-runway")) {
            wrapper = document.createElement("div");
            wrapper.className = "showcase-runway";
            section.insertBefore(wrapper, stage);
            wrapper.append(stage);
        }
        wrapper.style.height = horizontal ? `${this.distance() + window.innerHeight}px` : "";
    },

    init() {
        if (!hasMotion) return;
        const { gsap, ScrollTrigger } = window;
        this.size();
        ScrollTrigger.addEventListener("refreshInit", () => this.size());

        gsap.matchMedia().add("(min-width: 821px)", () => {
            const track = document.querySelector(".showcase-track");
            this.tween = gsap.timeline({
                defaults: { ease: "none", duration: 1 },
                scrollTrigger: {
                    trigger: ".showcase-runway",
                    start: "top top",
                    end: "bottom bottom",
                    scrub: 0.4,
                    invalidateOnRefresh: true
                }
            })
                .to(track, { x: () => -this.distance() }, 0)
                .to(".showcase-progress i", { scaleX: 1 }, 0);
            this.drift();

            /* Keyboard: bring a focused card into view through the page scroll */
            const onFocus = (event) => {
                const card = event.target.closest(".project-card");
                if (viewer.restoring || !card || !event.target.matches(":focus-visible")) return;
                document.querySelector(".showcase-stage").scrollLeft = 0;
                const runway = document.querySelector(".showcase-runway");
                const left = card.getBoundingClientRect().left - track.getBoundingClientRect().left;
                const offset = clamp(left - (window.innerWidth - card.offsetWidth) / 2, 0, this.distance());
                const top = runway.getBoundingClientRect().top + window.scrollY + offset;
                if (lenis) lenis.scrollTo(top, { duration: 0.6 });
                else window.scrollTo({ top });
            };
            track.addEventListener("focusin", onFocus);
            return () => {
                track.removeEventListener("focusin", onFocus);
                this.tween = null;
                gsap.set(track, { clearProps: "transform" });
            };
        });
    },

    /* Photographs drift against the direction of travel */
    drift() {
        if (!this.tween) return;
        const { gsap } = window;
        const images = document.querySelectorAll(".projects-grid .project-media img");
        this.drifts?.forEach((tween) => tween.kill());
        this.drifts = [...images].map((image) => gsap.fromTo(image,
            { x: () => -image.parentElement.offsetWidth * 0.06 },
            {
                x: () => image.parentElement.offsetWidth * 0.06,
                ease: "none",
                scrollTrigger: {
                    trigger: ".showcase-runway",
                    start: "top top",
                    end: "bottom bottom",
                    scrub: 0.4,
                    invalidateOnRefresh: true
                }
            }));
    },

    refresh() {
        if (!hasMotion) return;
        this.drift();
        window.ScrollTrigger.refresh();
    }
};

function renderProjects() {
    const grid = document.querySelector(".projects-grid");
    const more = document.querySelector(".more-projects");
    if (!grid || !more) return;

    grid.replaceChildren(...projects.slice(0, MAX_SHOWCASE_PROJECTS).map(createProjectCard));
    const remaining = projects.slice(MAX_SHOWCASE_PROJECTS);
    more.hidden = remaining.length === 0;
    more.querySelector(".more-projects-grid").replaceChildren(...remaining.map(createProjectCard));

    updateCounters();
    showcase.refresh();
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

        this.previous.addEventListener("click", () => this.show(this.current - 1, -1));
        this.next.addEventListener("click", () => this.show(this.current + 1, 1));
        this.dialog.querySelector("[data-viewer-close]").addEventListener("click", () => this.requestClose());
        this.dialog.addEventListener("cancel", (event) => {
            event.preventDefault();
            this.requestClose();
        });
        this.dialog.addEventListener("keydown", (event) => {
            if (event.target.closest("video")) return;
            if (event.key === "ArrowLeft") this.show(this.current - 1, -1);
            if (event.key === "ArrowRight") this.show(this.current + 1, 1);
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
                this.show(this.current + (distance < 0 ? 1 : -1), distance < 0 ? 1 : -1);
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
        this.project = project;
        this.slides = getSlides(project);
        this.dialog.querySelector("#viewerTitle").textContent = project.title;
        this.stage.replaceChildren();
        this.renderBricks();
        this.dialog.classList.remove("is-closing");
        if (!this.dialog.open) this.dialog.showModal();
        document.body.classList.add("viewer-open");
        lenis?.stop();
        this.show(0, 0);
    },

    close() {
        this.project = null;
        this.stage.querySelectorAll("video").forEach((video) => video.pause());
        const finish = () => {
            if (this.project) return; /* reopened while closing */
            this.dialog.classList.remove("is-closing");
            this.restoring = true; /* focus returns to the card: keep the page where it was */
            this.dialog.close();
            this.restoring = false;
            this.stage.replaceChildren();
            document.body.classList.remove("viewer-open");
            lenis?.start();
        };
        if (!hasMotion) {
            finish();
            return;
        }
        this.dialog.classList.add("is-closing");
        setTimeout(finish, 480);
    },

    renderBricks() {
        this.bricks.replaceChildren(...this.slides.map((slide, index) => {
            const button = document.createElement("button");
            button.type = "button";
            button.setAttribute("aria-label", `${slide.type === "video" ? "Video" : "Photo"} ${index + 1}`);
            button.addEventListener("click", () => this.show(index, index >= this.current ? 1 : -1));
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
        if (index === this.current) this.show(index, 1);
        else this.show(index < this.current ? this.current - 1 : this.current, 0, true);
    },

    show(index, direction, labelsOnly = false) {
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

        const outgoing = [...this.stage.children];
        outgoing.forEach((item) => item.querySelector("video")?.pause());
        this.stage.append(figure);
        const clear = () => outgoing.forEach((item) => item.remove());

        if (hasMotion && direction && outgoing.length) {
            window.gsap.fromTo(figure,
                { clipPath: direction > 0 ? "inset(0% 0% 0% 100%)" : "inset(0% 100% 0% 0%)" },
                { clipPath: "inset(0% 0% 0% 0%)", duration: 0.8, ease: "expo.inOut", onComplete: clear });
            window.gsap.fromTo(media,
                { xPercent: direction * 14 },
                { xPercent: 0, duration: 0.8, ease: "expo.inOut" });
        } else {
            clear();
        }

        if (slide.type === "video" && !reducedMotion) {
            media.play().catch((error) => console.warn("Unable to autoplay project video:", error));
        }

        const upcoming = this.slides[(this.current + 1) % total];
        if (upcoming.type === "image") new Image().src = upcoming.url;
    }
};

/* ---------------------------------------------------------
   TESTIMONIALS
   --------------------------------------------------------- */

function initQuotes() {
    const quotes = [...document.querySelectorAll(".quote")];
    if (quotes.length < 2) return;
    let current = 0;

    function show(index) {
        const next = (index + quotes.length) % quotes.length;
        if (next === current) return;
        quotes[current].classList.remove("is-active");
        quotes[next].classList.add("is-active");
        current = next;

        if (!hasMotion || !window.SplitText) return;
        const text = quotes[next].querySelector("blockquote");
        const split = window.SplitText.create(text, { type: "lines", mask: "lines", linesClass: "split-line" });
        window.gsap.from(split.lines, {
            yPercent: 115, duration: 0.9, stagger: 0.07, ease: "expo.out", onComplete: () => split.revert()
        });
        window.gsap.fromTo(quotes[next].querySelector("figcaption"),
            { opacity: 0 }, { opacity: 1, duration: 0.6, delay: 0.35 });
    }

    document.querySelector("[data-quote-prev]")?.addEventListener("click", () => show(current - 1));
    document.querySelector("[data-quote-next]")?.addEventListener("click", () => show(current + 1));
}

/* ---------------------------------------------------------
   POINTER DETAILS (mouse and trackpad only)
   --------------------------------------------------------- */

function initPointerDetails() {
    if (!hasMotion || !finePointer) return;
    const { gsap } = window;

    document.querySelectorAll("[data-magnetic]").forEach((button) => {
        const moveX = gsap.quickTo(button, "x", { duration: 0.5, ease: "power3" });
        const moveY = gsap.quickTo(button, "y", { duration: 0.5, ease: "power3" });
        button.addEventListener("pointermove", (event) => {
            const bounds = button.getBoundingClientRect();
            moveX((event.clientX - bounds.left - bounds.width / 2) * 0.22);
            moveY((event.clientY - bounds.top - bounds.height / 2) * 0.32);
        });
        button.addEventListener("pointerleave", () => {
            moveX(0);
            moveY(0);
        });
    });

    const tag = document.querySelector(".cursor-tag");
    if (tag) {
        gsap.set(tag, { xPercent: -50, yPercent: -50 });
        const moveX = gsap.quickTo(tag, "x", { duration: 0.35, ease: "power3" });
        const moveY = gsap.quickTo(tag, "y", { duration: 0.35, ease: "power3" });
        let visible = false;
        const toggle = (show) => {
            if (show === visible) return;
            visible = show;
            gsap.to(tag, { autoAlpha: show ? 1 : 0, scale: show ? 1 : 0.6, duration: 0.3, ease: "power3.out" });
        };
        document.addEventListener("pointermove", (event) => {
            moveX(event.clientX);
            moveY(event.clientY);
            toggle(Boolean(event.target.closest?.(".project-media")));
        }, { passive: true });
        window.addEventListener("hashchange", () => toggle(false));
    }

    /* Footer wordmark: letters widen as the pointer passes */
    const wordmark = document.querySelector(".footer-wordmark");
    const letters = [...(wordmark?.children || [])];
    const weights = letters.map((letter) => gsap.quickTo(letter, "--near", { duration: 0.5, ease: "power3" }));
    wordmark?.addEventListener("pointermove", (event) => {
        letters.forEach((letter, index) => {
            const bounds = letter.getBoundingClientRect();
            const distance = Math.abs(event.clientX - bounds.left - bounds.width / 2);
            weights[index](clamp(1 - distance / (window.innerWidth * 0.16)));
        });
    }, { passive: true });
    wordmark?.addEventListener("pointerleave", () => weights.forEach((move) => move(0)));
}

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
}

/* ---------------------------------------------------------
   INIT
   --------------------------------------------------------- */

function init() {
    if (hasMotion) {
        root.classList.add("motion");
        window.gsap.registerPlugin(window.ScrollTrigger);
        if (window.SplitText) window.gsap.registerPlugin(window.SplitText);
        /* Mobile address bars resize the viewport constantly; ignore them */
        window.ScrollTrigger.config({ ignoreMobileResize: true });
    }
    if (yearElement) yearElement.textContent = String(new Date().getFullYear());

    initSmoothScroll();
    initHeader();
    initMobileMenu();
    initServices();
    initQuotes();
    initContactForm();
    initHero();
    showcase.init();
    initScrollMotion();
    initPointerDetails();
    loadUploadedProjects().then(() => {
        initCounters();
        viewer.init();
    });
}

init();
