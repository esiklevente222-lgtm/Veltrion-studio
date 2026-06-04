/* =========================================================
   VELTRION STUDIO — Cinematic motion engine
   Lenis · GSAP ScrollTrigger · MotionPathPlugin
   Golden hummingbird that flies through every section.
   ========================================================= */

import Lenis from "https://cdn.jsdelivr.net/npm/@studio-freight/lenis@1.0.42/dist/lenis.mjs";
import gsap from "https://cdn.jsdelivr.net/npm/gsap@3.12.5/index.js";
import { ScrollTrigger } from "https://cdn.jsdelivr.net/npm/gsap@3.12.5/ScrollTrigger.js";
import { MotionPathPlugin } from "https://cdn.jsdelivr.net/npm/gsap@3.12.5/MotionPathPlugin.js";
import { initBird3D } from "./bird3d.js?v=25";
import { initAmbient } from "./ambient.js?v=25";
import { initHero3D } from "./hero3d.js?v=25";

gsap.registerPlugin(ScrollTrigger, MotionPathPlugin);

/* Living atmospheric background (gold ember clouds behind everything) */
const ambient = initAmbient(document.querySelector(".ambient"));

/* Liquid-metal hero centerpiece (black chrome, crimson reflections) */
const hero3d = initHero3D(document.querySelector("#hero3d"));
window.__hero3d = hero3d;   // exposed for tuning

/* Optional hero video — only load it if assets/hero.mp4 actually exists (avoids 404) */
(async () => {
  const v = document.querySelector("[data-hero-video]");
  if (!v) return;
  try {
    const res = await fetch("assets/hero.mp4", { method: "HEAD" });
    if (res.ok) { v.src = "assets/hero.mp4"; v.play().catch(() => {}); }
  } catch (_) { /* no video — ambient/haze remains */ }
})();

/* Browser scroll restoration off */
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
window.scrollTo(0, 0);

const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isTouch = window.matchMedia("(pointer: coarse)").matches;
const isMobile = window.matchMedia("(max-width: 800px)").matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

const releaseLoad = () => document.body.classList.remove("is-loading");
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => requestAnimationFrame(() => setTimeout(releaseLoad, 80)));
} else {
  window.addEventListener("load", releaseLoad);
}
setTimeout(releaseLoad, 1800);

/* ------------------------------------------------------------
   Lenis smooth scroll + GSAP ticker integration
   ------------------------------------------------------------ */
let lenis = null;
if (!reduced) {
  lenis = new Lenis({
    duration: 1.15,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
    smoothTouch: false,
    wheelMultiplier: 1,
    touchMultiplier: 1.4,
  });
  window.__lenis = lenis;
  lenis.on("scroll", ScrollTrigger.update);
  lenis.on("scroll", ({ scroll }) => { if (ambient) ambient.setScroll(scroll); });
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  requestAnimationFrame(() => lenis.scrollTo(0, { immediate: true, force: true }));

  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      const id = a.getAttribute("href");
      if (id.length > 1) {
        const target = document.querySelector(id);
        if (target) {
          e.preventDefault();
          lenis.scrollTo(target, { offset: -60, duration: 1.4 });
        }
      }
    });
  });
} else {
  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      const id = a.getAttribute("href");
      if (id.length > 1) {
        const t = document.querySelector(id);
        if (t) { e.preventDefault(); t.scrollIntoView({ behavior: "auto", block: "start" }); }
      }
    });
  });
}

/* ------------------------------------------------------------
   Custom cursor
   ------------------------------------------------------------ */
if (!isTouch) {
  const cursor = document.querySelector("[data-cursor]");
  if (cursor) {
    let x = innerWidth / 2, y = innerHeight / 2, tx = x, ty = y;
    addEventListener("mousemove", (e) => { tx = e.clientX; ty = e.clientY; });
    const tick = () => {
      x += (tx - x) * 0.22; y += (ty - y) * 0.22;
      cursor.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    document.querySelectorAll(
      "[data-cursor-hover], a, button, .work-card, .service, input, textarea"
    ).forEach((el) => {
      el.addEventListener("mouseenter", () => cursor.classList.add("is-hover"));
      el.addEventListener("mouseleave", () => cursor.classList.remove("is-hover"));
    });
    document.addEventListener("mouseleave", () => { cursor.style.opacity = "0"; });
    document.addEventListener("mouseenter", () => { cursor.style.opacity = "1"; });
  }
}

/* CTA haptic feedback on press (mobile) — subtle, confirmations only */
document.querySelectorAll(".btn, .topbar__cta, .work-card__arrow--cta").forEach((b) => {
  b.addEventListener("pointerdown", () => { if (navigator.vibrate) navigator.vibrate(8); });
});

/* ------------------------------------------------------------
   Split chars for [data-reveal-chars]
   ------------------------------------------------------------ */
const splitChars = (el) => {
  const walk = (node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent;
      if (!text.trim()) return;
      const frag = document.createDocumentFragment();
      text.split(/(\s+)/).forEach((word) => {
        if (/^\s+$/.test(word)) frag.appendChild(document.createTextNode(word));
        else {
          const w = document.createElement("span");
          w.className = "word-wrap";
          w.style.display = "inline-block";
          w.style.whiteSpace = "nowrap";
          [...word].forEach((ch) => {
            const s = document.createElement("span");
            s.className = "char";
            s.style.display = "inline-block";
            s.textContent = ch;
            w.appendChild(s);
          });
          frag.appendChild(w);
        }
      });
      node.parentNode.replaceChild(frag, node);
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      [...node.childNodes].forEach(walk);
    }
  };
  walk(el);
  el.querySelectorAll(".char").forEach((c, i) => { c.style.transitionDelay = `${i * 22}ms`; });
};
document.querySelectorAll("[data-reveal-chars]").forEach(splitChars);

const revealObserver = new IntersectionObserver(
  (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in-view"); revealObserver.unobserve(e.target); } }),
  { threshold: 0.25, rootMargin: "0px 0px -10% 0px" }
);
document.querySelectorAll("[data-reveal-chars]").forEach((el) => revealObserver.observe(el));

/* ------------------------------------------------------------
   Whole-page scroll reveals — content rises in as it enters view
   ------------------------------------------------------------ */
const REVEAL_SEL = [
  ".scene-marker", ".section-title", ".manifesto__title", ".manifesto__lead",
  ".manifesto__list li", ".work-card", ".service", ".process__step",
  ".stat", ".quote", ".cta__sub", ".cta__fineprint",
  ".foot__brand", ".foot__nav", ".foot__contact", ".foot__bottom"
].join(",");
const upEls = [...document.querySelectorAll(REVEAL_SEL)];
upEls.forEach((el) => {
  el.classList.add("r-up");
  // gentle stagger by position among same-type siblings
  const sibs = el.parentElement ? [...el.parentElement.children].filter((c) => c.className === el.className) : [el];
  const i = Math.max(0, sibs.indexOf(el));
  el.style.transitionDelay = `${Math.min(i * 0.07, 0.42)}s`;
});
const upObserver = new IntersectionObserver(
  (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("r-in"); upObserver.unobserve(e.target); } }),
  { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
);
upEls.forEach((el) => upObserver.observe(el));

/* ------------------------------------------------------------
   Scene tracker (right rail)
   ------------------------------------------------------------ */
const sceneEl = document.querySelector("[data-scene]");
const sceneObserver = new IntersectionObserver(
  (entries) => {
    let best = null, bestRatio = 0;
    entries.forEach((entry) => { if (entry.intersectionRatio > bestRatio) { bestRatio = entry.intersectionRatio; best = entry.target; } });
    if (best && sceneEl) {
      const id = best.getAttribute("data-scene-id");
      if (sceneEl.textContent !== id) sceneEl.textContent = id;
    }
  },
  { threshold: [0.15, 0.35, 0.55, 0.75] }
);
document.querySelectorAll("[data-scene-id]").forEach((s) => sceneObserver.observe(s));

/* ------------------------------------------------------------
   Progress fill
   ------------------------------------------------------------ */
const progressEl = document.querySelector("[data-progress]");
ScrollTrigger.create({
  start: 0,
  end: "max",
  onUpdate: (self) => { if (progressEl) progressEl.style.height = `${self.progress * 100}%`; }
});

/* ------------------------------------------------------------
   Topbar — always visible (no auto-hide; keeps the nav easy to click)
   ------------------------------------------------------------ */
/* (auto-hide removed — it was catching the bar half-hidden behind the letterbox) */

/* ===================================================================
   THE BIRD — Real-time 3D golden hummingbird (Three.js)
   Flies through EVERY section, driven by scroll.
   Director: each section owns a flight path (viewport fractions + depth).
   Hero is special: a dramatic approach → hover big → turn → shrink-off.
   =================================================================== */
const bird3d = reduced ? null : initBird3D(document.querySelector("#bird3d"));
window.__bird3d = bird3d;             // exposed for tuning

if (bird3d) {
  const VIEW = -0.62;                 // 3/4 presentation yaw
  const lerp1 = (a, b, t) => a + (b - a) * t;

  /* Interpolate a path of keyframes {fx,fy,z,yaw?} by local progress t (0..1) */
  const flyPath = (path, t) => {
    const n = path.length - 1;
    const f = clamp(t, 0, 1) * n;
    const i = Math.min(Math.floor(f), n - 1);
    const k = f - i;
    const a = path[i], b = path[i + 1];
    const out = {
      fx: lerp1(a.fx, b.fx, k),
      fy: lerp1(a.fy, b.fy, k),
      z:  lerp1(a.z,  b.z,  k),
      scale: lerp1(a.scale ?? 1, b.scale ?? 1, k),
      alpha: lerp1(a.alpha ?? 1, b.alpha ?? 1, k)
    };
    if (a.yaw != null && b.yaw != null) out.yaw = lerp1(a.yaw, b.yaw, k);
    return out;
  };
  const drive = (p) => bird3d.setScreen(p.fx, p.fy, p.z, { yaw: p.yaw, scale: p.scale, alpha: p.alpha });

  /* ---- HERO: approach (faces camera) → hover big → turn away → shrink off ----
     yaw convention: 0=+X(right), -π/2=toward camera, +π/2=away. */
  const FACE_CAM = -1.15;   // beak toward viewer, slight 3/4 from the right
  const FACE_AWAY = 1.5;    // turned around, flying into the screen
  const heroPath = [
    { fx: 0.18, fy: 0.64, z: -12, yaw: FACE_CAM, alpha: 0 },
    { fx: 0.42, fy: 0.48, z: -2,  yaw: FACE_CAM, alpha: 1 },
    { fx: 0.50, fy: 0.45, z: 2.4, yaw: FACE_CAM, alpha: 1 },   // hover BIG, looking at you
    { fx: 0.54, fy: 0.45, z: 2.2, yaw: FACE_AWAY, alpha: 1 },  // turn around
    { fx: 0.66, fy: 0.38, z: -3,  yaw: FACE_AWAY, alpha: 1 },
    { fx: 0.86, fy: 0.24, z: -9,  yaw: FACE_AWAY, alpha: 0 }   // shrink off + fade out
  ];
  ScrollTrigger.create({
    trigger: "#hero", start: "top top", end: "bottom top", scrub: true,
    onUpdate: (self) => { drive(flyPath(heroPath, self.progress)); if (hero3d) hero3d.setScroll(self.progress); },
    onToggle: (self) => { bird3d.setActive(self.isActive); if (hero3d) hero3d.setActive(self.isActive); }
  });

  /* ---- Companion sections ----
     Each section: bird FADES IN from one off-screen edge, flies across, then
     FADES OUT at a DIFFERENT edge — so it "leaves and comes back" every section,
     always exiting somewhere new. alpha:0 keyframes = off-screen/invisible. */
  const Z = -2.6;     // companion depth — further back = smaller, like a darting hummingbird
  const POP = -2.0;   // a slightly closer "focal" beat (kept modest so it stays small)
  const sectionPaths = {
    // enter top-right → exit bottom-left
    "#manifesto": [
      { fx: 1.2, fy: -0.12, z: -2, alpha: 0 }, { fx: 0.74, fy: 0.22, z: Z, alpha: 1 },
      { fx: 0.44, fy: 0.5, z: POP, alpha: 1 }, { fx: 0.14, fy: 0.74, z: Z, alpha: 1 },
      { fx: -0.2, fy: 0.92, z: -2, alpha: 0 }
    ],
    // enter bottom-left → exit top-right
    "#work": [
      { fx: -0.2, fy: 1.1, z: -2, alpha: 0 }, { fx: 0.32, fy: 0.32, z: Z, alpha: 1 },
      { fx: 0.7, fy: 0.55, z: POP, alpha: 1 }, { fx: 0.3, fy: 0.78, z: Z, alpha: 1 },
      { fx: 0.76, fy: 0.9, z: Z, alpha: 1 }, { fx: 1.2, fy: 0.0, z: -2, alpha: 0 }
    ],
    // enter top-left → exit bottom-right
    "#services": [
      { fx: -0.2, fy: -0.1, z: -2, alpha: 0 }, { fx: 0.24, fy: 0.3, z: Z, alpha: 1 },
      { fx: 0.5, fy: 0.55, z: POP, alpha: 1 }, { fx: 0.78, fy: 0.42, z: Z, alpha: 1 },
      { fx: 1.2, fy: 1.05, z: -2, alpha: 0 }
    ],
    // enter right → zigzag → exit bottom-left
    "#process": [
      { fx: 1.2, fy: 0.08, z: -2, alpha: 0 }, { fx: 0.16, fy: 0.22, z: Z, alpha: 1 },
      { fx: 0.46, fy: 0.36, z: Z, alpha: 1 }, { fx: 0.16, fy: 0.54, z: Z, alpha: 1 },
      { fx: 0.46, fy: 0.7, z: Z, alpha: 1 }, { fx: 0.16, fy: 0.84, z: Z, alpha: 1 },
      { fx: -0.2, fy: 1.05, z: -2, alpha: 0 }
    ],
    // enter top-left → exit top-right
    "#proof": [
      { fx: -0.2, fy: -0.08, z: -2, alpha: 0 }, { fx: 0.3, fy: 0.26, z: Z, alpha: 1 },
      { fx: 0.56, fy: 0.42, z: POP, alpha: 1 }, { fx: 0.22, fy: 0.66, z: Z, alpha: 1 },
      { fx: 0.7, fy: 0.84, z: Z, alpha: 1 }, { fx: 1.2, fy: -0.05, z: -2, alpha: 0 }
    ]
  };
  Object.entries(sectionPaths).forEach(([sel, path]) => {
    ScrollTrigger.create({
      trigger: sel, start: "top bottom", end: "bottom top", scrub: true,
      onUpdate: (self) => drive(flyPath(path, self.progress)),
      onToggle: (self) => { if (self.isActive) bird3d.setActive(true); }
    });
  });

  /* ---- CTA: fly in → circle the email button → PERCH on it → lift away ---- */
  const ctaBtn = document.querySelector("#contact .btn--accent");
  const btnFrac = () => {
    const r = ctaBtn.getBoundingClientRect();
    return { fx: (r.left + r.width / 2) / innerWidth, fy: (r.top + r.height / 2) / innerHeight, topFy: (r.top) / innerHeight };
  };
  ScrollTrigger.create({
    trigger: "#contact", start: "top bottom", end: "bottom top", scrub: true,
    onToggle: (self) => { if (self.isActive) bird3d.setActive(true); },
    onUpdate: (self) => {
      const t = self.progress;
      if (!ctaBtn) return;
      if (t < 0.38) {
        // fly in from upper-right
        const k = t / 0.38;
        drive({ fx: lerp1(1.2, 0.55, k), fy: lerp1(-0.1, 0.3, k), z: lerp1(-2, Z, k), alpha: lerp1(0, 1, clamp(k * 2, 0, 1)) });
      } else if (t < 0.68) {
        // circle the button ~1.25 turns
        const b = btnFrac();
        const a = ((t - 0.38) / 0.3) * Math.PI * 2 * 1.25 - Math.PI / 2;
        const rad = isMobile ? 0.16 : 0.12;
        drive({ fx: b.fx + Math.cos(a) * rad, fy: b.fy + Math.sin(a) * rad * (innerWidth / innerHeight), z: 0.2, alpha: 1 });
      } else if (t < 0.9) {
        // settle / perch just above the button
        const b = btnFrac();
        const k = (t - 0.68) / 0.22;
        drive({ fx: lerp1(b.fx + 0.1, b.fx - 0.18, k), fy: lerp1(b.fy, b.topFy - 0.04, k), z: lerp1(0.2, 0.4, k), alpha: 1 });
      } else {
        // lift away upward, fading
        const b = btnFrac();
        const k = (t - 0.9) / 0.1;
        drive({ fx: lerp1(b.fx - 0.18, b.fx - 0.05, k), fy: lerp1(b.topFy - 0.04, -0.2, k), z: lerp1(0.4, -2, k), alpha: lerp1(1, 0, k) });
      }
    }
  });

  /* Prime first frame */
  drive(flyPath(heroPath, 0));
}

/* Refresh ScrollTriggers on resize */
let refreshTo;
window.addEventListener("resize", () => {
  clearTimeout(refreshTo);
  refreshTo = setTimeout(() => ScrollTrigger.refresh(), 200);
}, { passive: true });
