// TALLY_FORM_URL: the Tally share link, e.g. "https://tally.so/r/abc123". Every
// [data-talk] link opens it in a modal; while empty, they stay plain mailto links.
// data-talk="<source>" fills the form's hidden field "source" with that value.
const CONFIG = {
  TALLY_FORM_URL: "https://tally.so/r/o9MA8e",
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

// --- Copy buttons -------------------------------------------------------------
document.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-copy]");
  if (!button) return;
  const source = document.getElementById(button.dataset.copy);
  if (!source) return;
  try {
    await navigator.clipboard.writeText(source.textContent.trim());
  } catch {
    return;
  }
  const label = $(".copy__label", button);
  const original = button.getAttribute("aria-label");
  button.classList.add("is-copied");
  button.setAttribute("aria-label", "Copied");
  if (label) label.textContent = "Copied";
  clearTimeout(button._timer);
  button._timer = setTimeout(() => {
    button.classList.remove("is-copied");
    button.setAttribute("aria-label", original);
    if (label) label.textContent = "Copy";
  }, 1600);
});

// --- Smooth scrolling (Lenis) ---------------------------------------------------------
// Wheel and trackpad scrolling eases toward its target (lerp 0.13). Touch scrolling stays
// native, and with reduced motion Lenis is never created. Lenis moves the real window
// scroll position, so sticky pinning, scroll listeners, IntersectionObservers and
// keyboard scrolling keep working as they are.
const smooth = (() => {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  let lenis = null;
  // A refresh always opens at the hero: the browser doesn't restore the old scroll position.
  // A URL opened with a hash on purpose (a shared oncer.dev/#how link) still lands on it.
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  const id = decodeURIComponent(location.hash.slice(1));
  const anchor = id && document.getElementById(id);
  if (anchor) anchor.scrollIntoView({ block: "start" });
  else window.scrollTo(0, 0);
  function create() {
    if (lenis || reduce.matches || typeof window.Lenis !== "function") return;
    lenis = new window.Lenis({ lerp: 0.13, smoothWheel: true, syncTouch: false, autoRaf: true, autoResize: true });
  }
  // Lenis keeps the page height to know where the bottom is. Its own observer watches the
  // window and the document; on top of that, re-measure whenever the content changes size
  // (fonts arriving, sections growing), so the wheel always reaches the real bottom.
  // Only the measurements: lenis.resize() would also reset the scroll target, cutting short
  // a wheel scroll that is still easing in.
  const resize = () => { if (lenis) lenis.dimensions.resize(); };
  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(document.getElementById("main") || document.body);
  if (document.fonts) document.fonts.ready.then(resize);
  window.addEventListener("load", resize);
  function destroy() {
    if (lenis) { lenis.destroy(); lenis = null; }
  }
  create();
  reduce.addEventListener("change", () => (reduce.matches ? destroy() : create()));
  return {
    get lenis() { return lenis; },
    stop() { if (lenis) lenis.stop(); },
    start() { if (lenis) lenis.start(); },
    resize,
  };
})();

// While an in-page link glides the page (see "In-page links" below), nothing driven by
// scroll position runs: the How section keeps its step, the play-once demos don't start
// and the ledger labels wait. So the sections passed on the way can't change the page's
// height (which would move the destination) or add work to the glide's frames. Each one
// catches up on "glide:end".
const glide = { active: false };

// --- "Talk to us" modal (Tally) -----------------------------------------------
(() => {
  const dialog = $("#talk");
  const embedUrl = tallyEmbedUrl(CONFIG.TALLY_FORM_URL);
  if (!dialog || !embedUrl || typeof dialog.showModal !== "function") return; // keep the plain link

  const slot = $("[data-form-slot]", dialog);
  dialog.addEventListener("close", () => smooth.start());
  const thanks = $("[data-thanks]", dialog);

  let script = null, submitted = false;
  const load = (frame) => (window.Tally ? window.Tally.loadEmbeds() : (frame.src = frame.dataset.tallySrc));
  function open(event) {
    event.preventDefault();
    // The button's data-talk value goes to the form's hidden "source" field. The form
    // reloads only when a different button opens it, and not once it has been sent.
    const source = event.currentTarget.dataset.talk || "";
    const current = $("iframe", slot);
    if (!submitted && (!current || current.dataset.source !== source)) {
      // Created on first open, so nothing loads from Tally until someone asks for the form.
      // Tally's embed script sizes the iframe to the form.
      const frame = document.createElement("iframe");
      frame.dataset.tallySrc = source ? `${embedUrl}&source=${encodeURIComponent(source)}` : embedUrl;
      frame.dataset.source = source;
      frame.title = "Talk to us form";
      frame.addEventListener("load", smooth.resize); // the embed can shift layout as it loads
      frame.height = "380";
      slot.replaceChildren(frame);
      if (!script) {
        script = document.createElement("script");
        script.src = "https://tally.so/widgets/embed.js";
        script.onload = () => { script.loaded = true; load($("iframe", slot)); };
        // If Tally's script can't load (blocked or offline), email instead.
        script.onerror = () => {
          dialog.close();
          slot.replaceChildren();
          script = null;
          window.location.href = "mailto:jay@oncer.dev";
        };
        document.head.append(script);
      } else if (script.loaded) load(frame);
    }
    smooth.stop(); // the page behind stays put while the form is open
    dialog.showModal();
    // Focus the dialog itself (the form's fields live in Tally's iframe), so nothing
    // inside shows a ring until the keyboard moves; Tab goes to Close, then the form.
    dialog.focus({ preventScroll: true });
  }

  $$("[data-talk]").forEach((link) => link.addEventListener("click", open));
  $("[data-close]", dialog).addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close(); // click on the backdrop
  });

  // Tally posts events from the iframe; on submit, show our own thank-you line.
  window.addEventListener("message", (event) => {
    if (event.origin !== "https://tally.so") return;
    let data = event.data;
    if (typeof data === "string") {
      try { data = JSON.parse(data); } catch { return; }
    }
    if (!data || typeof data.event !== "string") return;
    if (data.event === "Tally.FormSubmitted") {
      submitted = true;
      slot.hidden = true;
      $(".modal__sub", dialog).hidden = true;
      $("#modal-title", dialog).hidden = true;
      dialog.removeAttribute("aria-labelledby"); // its title is hidden now
      dialog.setAttribute("aria-label", "Thanks");
      thanks.hidden = false;
    }
  });

  function tallyEmbedUrl(url) {
    const match = /^https:\/\/tally\.so\/(?:r|embed)\/([A-Za-z0-9]+)/.exec(url || "");
    if (!match) return "";
    return `https://tally.so/embed/${match[1]}?alignLeft=1&hideTitle=1&transparentBackground=1&dynamicHeight=1`;
  }
})();

// --- Animations: final state first ---------------------------------------------------
// The markup is always the finished state, so nothing is ever blank. Motion starts
// only once an IntersectionObserver says it is on screen: start() jumps every .a
// element to its first frame and runs it in the same frame. Going back to the
// finished state is just removing the classes. Reduced motion: never started.
const motionOK = window.matchMedia("(prefers-reduced-motion: no-preference)");
function startAnim(el) {
  el.classList.remove("is-armed", "is-playing");
  void el.offsetWidth; // restart every CSS animation from its first frame
  el.classList.add("is-armed", "is-playing");
}
function finishAnim(el) { el.classList.remove("is-armed", "is-playing"); }
// "On screen": at least half of it, or most of the screen if it is taller.
const enoughInView = (entry) => entry.isIntersecting && entry.intersectionRect.height >=
  Math.min(entry.boundingClientRect.height * 0.5, window.innerHeight * 0.6) - 1;
const steps21 = Array.from({ length: 21 }, (_, i) => i / 20);

// --- Hero mock: without Oncer, then with, on a loop -----------------------------------
// Plays while at least half of the demo is on screen: Without (run, hold 2s), then
// With (run, hold 3s), then again. Pauses on mouse hover and in a hidden tab. After
// 1s fully out of view it goes back to the finished "With" state. The toggle shows
// a scene (and plays it, with motion).
(() => {
  const mock = $('[data-anim="hero"]');
  if (!mock) return;
  const buttons = $$("[data-scene-btn]", mock);
  const scenes = {
    without: { run: 4300, hold: 2000, next: "with" },
    with: { run: 5400, hold: 3000, next: "without" },
  };
  let scene = "with", next = "without", started = false;
  let elapsed = 0, since = 0, running = false, timer = 0, outTimer = 0;
  let inView = false, hovered = false, firstHold = 2400;

  function setScene(name) {
    scene = name;
    mock.dataset.scene = name;
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.sceneBtn === name)));
  }
  function pause() {
    clearTimeout(timer);
    if (!running) return;
    elapsed += performance.now() - since;
    running = false;
    mock.classList.remove("is-playing"); // CSS animations hold where they are
  }
  function stop(show) { // back to a finished state
    pause();
    finishAnim(mock);
    started = false;
    elapsed = 0;
    setScene(show);
  }
  // A still copy of the finished scene on top of the card, fading out while the next
  // scene builds underneath it.
  let ghost = null;
  function makeGhost() {
    const body = $(".mock__body", mock);
    const g = body.cloneNode(true);
    g.classList.add("mock__ghost");
    g.setAttribute("aria-hidden", "true");
    g.querySelectorAll(".a").forEach((el) => el.classList.remove("a"));
    g.querySelectorAll(".scene-with, .scene-without").forEach((el) => {
      el.style.visibility = el.classList.contains(`scene-${scene}`) ? "visible" : "hidden";
    });
    g.querySelectorAll("button, a").forEach((el) => el.setAttribute("tabindex", "-1"));
    Object.assign(g.style, { left: `${body.offsetLeft}px`, top: `${body.offsetTop}px`, width: `${body.offsetWidth}px`, height: `${body.offsetHeight}px` });
    return g;
  }
  function showGhost(g) {
    $$(".mock__ghost", mock).forEach((old) => old.remove());
    mock.append(g);
    const done = () => g.remove();
    g.addEventListener("animationend", done, { once: true });
    setTimeout(done, 400);
  }
  function run() {
    if (firstHold) { // the page has just loaded: show the finished demo first
      running = true;
      since = performance.now();
      timer = setTimeout(() => { firstHold = 0; running = false; sync(); }, firstHold);
      return;
    }
    if (!started) { const g = ghost || makeGhost(); ghost = null; setScene(next); startAnim(mock); showGhost(g); started = true; elapsed = 0; }
    else mock.classList.add("is-playing");
    running = true;
    since = performance.now();
    const { run: length, hold } = scenes[scene];
    timer = setTimeout(() => { next = scenes[scene].next; stop(scene); sync(); }, length + hold - elapsed);
  }
  const shouldRun = () => motionOK.matches && inView && !document.hidden && !hovered;
  function sync() {
    if (!shouldRun()) pause();
    else if (!running) run();
  }

  new IntersectionObserver(([entry]) => {
    inView = enoughInView(entry);
    clearTimeout(outTimer);
    if (!entry.isIntersecting && motionOK.matches) {
      pause();
      outTimer = setTimeout(() => { next = "without"; stop("with"); }, 1000);
    }
    sync();
  }, { threshold: steps21 }).observe(mock);

  document.addEventListener("visibilitychange", sync);
  mock.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { hovered = true; sync(); } });
  mock.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { hovered = false; sync(); } });
  buttons.forEach((button) => button.addEventListener("click", () => {
    const name = button.dataset.sceneBtn;
    ghost = motionOK.matches ? makeGhost() : null;
    stop(name);
    next = name;
    hovered = false; // the pointer is on the toggle: play what was asked for
    sync();
  }));
  motionOK.addEventListener("change", () => { next = "without"; stop("with"); sync(); });
})();

// --- How Oncer finds out ---------------------------------------------------------------
// Pinned (desktop-sized screen, motion; the same query as the CSS): the pinned
// block is as tall as its content; the section adds about 1.1 screens of scroll. The
// progress through it picks the step, in both directions, and fills the line under
// the active step. Each step change replays the panel for that step. The scroll
// listener only runs while the section is on screen, once per frame.
// Stacked (mobile, reduced motion): a copy of the panel sits under each step, in
// that step's finished state; each plays once as it comes into view.
(() => {
  const how = $("[data-how]");
  if (!how) return;
  const pin = $(".how__pin", how);
  const steps = $$("[data-how-step]", how);
  const bars = steps.map((s) => $(".how__bar i", s));
  const panel = $(".how__panel", how);
  const pinned = window.matchMedia("(min-width: 960px) and (min-height: 640px) and (prefers-reduced-motion: no-preference)");

  steps.forEach((step, i) => {
    const copy = panel.cloneNode(true);
    copy.classList.remove("how__panel");
    copy.dataset.step = String(i + 1);
    copy.dataset.anim = "once";
    step.append(copy);
  });

  // The section's height and the pin's offset depend on the pinned block's height, which
  // varies a little with the active step (each step's text is a different length). Use
  // the tallest of the steps, so the page height stays fixed while the steps change.
  function measure() {
    const was = steps.findIndex((s) => s.classList.contains("is-active"));
    let tallest = 0;
    steps.forEach((step, i) => {
      steps.forEach((s, j) => s.classList.toggle("is-active", i === j));
      tallest = Math.max(tallest, pin.offsetHeight);
    });
    steps.forEach((s, j) => s.classList.toggle("is-active", j === was));
    how.style.setProperty("--pin-h", `${tallest}px`);
  }
  let measuredWidth = 0;
  new ResizeObserver(() => {
    if (pin.offsetWidth === measuredWidth && how.style.getPropertyValue("--pin-h")) return; // only a step change
    measuredWidth = pin.offsetWidth;
    measure();
  }).observe(pin);
  if (document.fonts) document.fonts.ready.then(measure);

  let active = -1, queued = false, listening = false, visible = false;
  function set(n, play) {
    if (n === active) return;
    active = n;
    steps.forEach((s, i) => s.classList.toggle("is-active", i === n));
    panel.dataset.step = String(n + 1);
    panel.classList.remove("is-fast");
    if (play && motionOK.matches) startAnim(panel);
  }
  // A glide holds the panel still, in its finished state. Arriving here (#how), the step
  // for this position plays compressed (everything in within 0.6s); passing through, the
  // step is simply brought up to date once the glide is over.
  document.addEventListener("glide:start", () => finishAnim(panel));
  document.addEventListener("glide:end", (e) => {
    if (!listening) return;
    if (e.detail.target !== how) { update(); return; }
    update(false);
    if (!motionOK.matches) return;
    panel.classList.add("is-fast");
    startAnim(panel);
  });
  function update(play = true) {
    queued = false;
    if (glide.active) return;
    const rect = how.getBoundingClientRect();
    const cs = getComputedStyle(how);
    const padTop = parseFloat(cs.paddingTop), padBottom = parseFloat(cs.paddingBottom);
    const moved = pin.getBoundingClientRect().top - rect.top - padTop; // how far the pinned block has travelled
    const pinH = parseFloat(how.style.getPropertyValue("--pin-h")) || pin.offsetHeight; // fixed: the tallest step
    const range = rect.height - padTop - padBottom - pinH;
    const p = range > 0 ? Math.min(1, Math.max(0, moved / range)) : 0;
    const n = Math.min(steps.length - 1, Math.floor(p * steps.length));
    set(n, play);
    bars[n].style.transform = `scaleX(${Math.min(1, p * steps.length - n)})`;
  }
  const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(() => update()); } };
  function listen(on) {
    if (on === listening) return;
    listening = on;
    window[on ? "addEventListener" : "removeEventListener"]("scroll", onScroll, { passive: true });
    window[on ? "addEventListener" : "removeEventListener"]("resize", onScroll);
    if (on) { active = -1; update(); }
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    listen(visible && pinned.matches);
    if (!visible) { finishAnim(panel); panel.classList.remove("is-fast"); } // nothing runs off-screen
  }).observe(how);
  pinned.addEventListener("change", () => listen(visible && pinned.matches));
  set(0, false);
})();

// --- The ledger rail ---------------------------------------------------------------------
// Each section's label is a ledger entry. Its state follows the reader:
//   PENDING    the section isn't being read yet
//   IN_FLIGHT  the section is being read: its heading has risen above 65% of the
//              viewport; only one at a time (the first such section not yet committed)
//   COMMITTED  the section's bottom has passed 35% of the viewport, or the page is
//              scrolled to its end with the whole section above the bottom edge (the
//              last section can never pass 35%)
// Scrolling back up reverses it. A label on screen moves one state at a time. Every change is meant to be seen: a label that comes into
// view starts as PENDING, and a label holds each state for at least 700ms before it moves
// on (the tags crossfade over 300ms). A label that fades in on scroll counts as in view
// only once its fade has ended, so its PENDING is seen for the full 700ms too. On desktop the labels are sticky in the margin, so
// they stay on screen while their section is read; a 1px line joins them, from the hero
// down to the end of the last section.
(() => {
  const main = $("#main");
  const rail = $(".rail", main);
  const nav = $(".nav");
  const HOLD = 700;
  const entries = $$("[data-rail]").map((label) => ({ label, section: label.closest("section"), visible: false, since: 0, timer: 0 }));
  const railEnd = $("[data-rail-end]"); // the teams cards: the tick sits in the space below them
  if (!entries.length) return;

  function place() {
    if (nav) document.documentElement.style.setProperty("--nav-h", `${nav.offsetHeight}px`);
    if (!rail || !railEnd) return;
    const base = main.getBoundingClientRect().top;
    const hero = $(".hero", main) || entries[0].label;
    const top = hero.getBoundingClientRect().top + 8 - base;
    const end = railEnd.getBoundingClientRect().bottom - base + 28;
    main.style.setProperty("--rail-top", `${Math.round(top)}px`);
    main.style.setProperty("--rail-h", `${Math.max(0, Math.round(end - top))}px`);
  }

  // Where each label should be, from scroll position alone.
  function targets() {
    const vh = window.innerHeight;
    const atEnd = window.scrollY + vh >= document.documentElement.scrollHeight - 2;
    let reading = false;
    return entries.map(({ section }) => {
      const r = section.getBoundingClientRect();
      const seen = Math.min(r.bottom, vh) - Math.max(r.top, 0);
      const onScreen = seen >= 0.3 * Math.min(r.height, vh);
      const heading = $("h2", section);
      const started = (heading || section).getBoundingClientRect().top < vh * 0.65;
      // The last section has nothing after it to scroll into: it is read once its bottom is on screen.
      const last = section === entries[entries.length - 1].section;
      const contentBottom = r.bottom - (last ? parseFloat(getComputedStyle(section).paddingBottom) : 0);
      if (r.bottom < vh * 0.35 || (atEnd && r.bottom <= vh) || (last && contentBottom <= vh)) return { state: "committed", onScreen };
      if (started && !reading) { reading = true; return { state: "inflight", onScreen }; }
      return { state: "pending", onScreen };
    });
  }

  let queued = false;
  function update() {
    queued = false;
    if (glide.active) return;
    const now = performance.now();
    const top = nav ? nav.offsetHeight : 0, vh = window.innerHeight;
    targets().forEach((t, i) => {
      const e = entries[i], { label } = e;
      label.toggleAttribute("data-live", t.onScreen);
      const r = label.getBoundingClientRect();
      const visible = r.height > 0 && r.bottom > top && r.top < vh && !label.classList.contains("rv");
      if (visible && !e.visible) {
        // Coming into view: start from PENDING, shown without a fade. The hold starts once
        // the label is fully on screen (after its fade-in, if it has one).
        label.classList.add("rl--snap");
        label.dataset.state = "pending";
        e.since = Math.max(now, label.rvDone || 0);
        void label.offsetWidth;
        label.classList.remove("rl--snap");
      }
      e.visible = visible;
      if (label.dataset.state === t.state) return;
      if (!visible) { label.dataset.state = t.state; return; } // off screen: nothing to show
      const wait = e.since + HOLD - now;
      if (wait > 0) {
        clearTimeout(e.timer);
        e.timer = setTimeout(schedule, wait + 5);
        return;
      }
      // One step at a time, so PENDING -> COMMITTED is always seen through IN_FLIGHT.
      const order = ["pending", "inflight", "committed"];
      const from = order.indexOf(label.dataset.state), to = order.indexOf(t.state);
      label.dataset.state = order[from + Math.sign(to - from)];
      e.since = now;
      clearTimeout(e.timer);
      e.timer = setTimeout(schedule, HOLD + 5); // re-check once this state has been held
    });
  }
  const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", () => { place(); schedule(); });
  document.addEventListener("glide:end", schedule);
  new ResizeObserver(() => { place(); schedule(); }).observe(main);
  place();
  update();
})();

// --- Reveal on scroll -----------------------------------------------------------------
// Each section's parts and ledger rows arrive once, 80ms apart, when ~20% of them is on
// screen: a 6px rise. The rules between sections draw left to right. Only what starts below the fold is hidden, and only
// with motion allowed, so nothing on screen is ever blank.
(() => {
  // Only on a page that is visible at load: a background tab shows everything in place.
  if (!motionOK.matches || !("IntersectionObserver" in window) || document.visibilityState !== "visible") return;
  const parts = [...$$("main > .sep"), ...$$("main > .section").flatMap((section) =>
    $$(":scope > .rl, :scope > h2, :scope > .section__sub, :scope > .duo > *, .bench__main, .bench__chart > .strip__also, .bench__chart > .bench__note, .bench__chart > .bench__link, :scope > .tiles > *, :scope > .plans > *, .how__left > h2, .how__steps > li, .how__intro, .how__pin > .how__stage", section))];
  const below = parts.filter((el) => el.getBoundingClientRect().top > window.innerHeight);
  below.forEach((el) => el.classList.add("rv"));
  const io = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting)
      .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left)
      .forEach((entry, i) => {
        const el = entry.target;
        io.unobserve(el);
        el.style.setProperty("--rv-d", `${i * 80}ms`);
        el.rvDone = performance.now() + i * 80 + 500; // when its fade-in ends (the rail reads it)
        el.classList.add("rv-in");
        void el.offsetWidth;
        el.classList.remove("rv");
      });
  }, { threshold: 0.2 });
  below.forEach((el) => io.observe(el));
})();

// --- Benchmark strip: exact counts ----------------------------------------------------
// Each mark shows its count on hover or keyboard focus (CSS). A tap toggles it; a tap
// elsewhere or Escape closes it.
(() => {
  const marks = $$(".strip [data-tip]");
  if (!marks.length) return;
  const close = (except) => marks.forEach((m) => { if (m !== except) m.classList.remove("is-tip"); });
  marks.forEach((m) => m.addEventListener("click", (e) => { e.stopPropagation(); close(m); m.classList.toggle("is-tip"); }));
  document.addEventListener("click", () => close());
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
})();

// --- Play once on view -------------------------------------------------------------------
// [data-anim="once"]: plays when on screen and holds the end; after 1s fully out of
// view it goes back to the finished state, so it plays again next time.
// [data-count] numbers count up while it plays.
(() => {
  // cubic-bezier(0.22, 1, 0.36, 1), the page's one easing, for the count-up.
  const ease = (x) => {
    let lo = 0, hi = 1, u = x;
    for (let i = 0; i < 24; i++) {
      u = (lo + hi) / 2;
      const bx = 3 * u * (1 - u) ** 2 * 0.22 + 3 * u ** 2 * (1 - u) * 0.36 + u ** 3;
      if (bx < x) lo = u; else hi = u;
    }
    return 3 * u * (1 - u) ** 2 + 3 * u ** 2 * (1 - u) + u ** 3;
  };
  function countUp(el) {
    $$("[data-count]", el).forEach((n) => {
      const end = Number(n.dataset.count), start = performance.now(), length = 900;
      const tick = (now) => {
        const t = Math.min(1, (now - start) / length);
        n.textContent = String(Math.round(end * ease(t)));
        if (t < 1) requestAnimationFrame(tick);
      };
      n.textContent = "0";
      requestAnimationFrame(tick);
    });
  }
  $$('[data-anim="once"]').forEach((el) => {
    let played = false, outTimer = 0;
    new IntersectionObserver(([entry]) => {
      clearTimeout(outTimer);
      if (!motionOK.matches) return;
      if (!played && !glide.active && enoughInView(entry)) {
        played = true;
        startAnim(el);
        countUp(el);
      } else if (played && !entry.isIntersecting) {
        outTimer = setTimeout(() => { played = false; finishAnim(el); }, 1000);
      }
    }, { threshold: steps21 }).observe(el);
  });
})();


// Nav "Talk to us" stays hidden while the hero's buttons or the teams section's own
// "Talk to us" are on screen.
(() => {
  const navCta = document.querySelector("[data-nav-cta]");
  const ctas = [...document.querySelectorAll("[data-hero-cta], [data-teams-cta]")];
  if (!navCta || !ctas.length || !("IntersectionObserver" in window)) return;
  const nav = document.querySelector(".nav");
  const set = (inView) => {
    if (inView) { navCta.setAttribute("data-hidden", ""); navCta.setAttribute("tabindex", "-1"); navCta.setAttribute("aria-hidden", "true"); }
    else { navCta.removeAttribute("data-hidden"); navCta.removeAttribute("tabindex"); navCta.removeAttribute("aria-hidden"); }
  };
  set(true);
  const top = nav ? Math.round(nav.getBoundingClientRect().height) : 0;
  const showing = new Map(ctas.map((el) => [el, el.hasAttribute("data-hero-cta")]));
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => showing.set(e.target, e.isIntersecting));
    set([...showing.values()].some(Boolean));
  }, { rootMargin: `-${top}px 0px 0px 0px` });
  ctas.forEach((el) => io.observe(el));
})();

// In-page links ([data-glide], e.g. "Oncer for teams" -> #teams): a real anchor, so it
// works without JavaScript. With it, the browser's own jump is prevented and Lenis
// scrolls there once, in 0.9s whatever the distance (a speed-based glide over ~6,000px
// would be slow). The target's scroll-margin-top clears the sticky top bar; Lenis reads
// it too. Before the glide, everything between here and the landing screen is shown in
// its final state, so nothing on arrival is still waiting to fade in; during it,
// scroll-driven work is paused (see `glide` above). The URL keeps no hash, so a refresh
// still opens at the hero. From the keyboard, focus moves to the section, as a native
// jump would.
$$("a[data-glide]").forEach((link) => link.addEventListener("click", (e) => {
  const target = document.getElementById(decodeURIComponent(link.hash.slice(1)));
  if (!target) return;
  e.preventDefault();
  const fromKeyboard = e.detail === 0;
  // Where to stop: the target's top under the nav (its scroll-margin-top). A target with
  // data-glide-fit goes a little further if that brings the named part fully into view,
  // as long as the target's heading stays clear of the nav.
  let dest = target.getBoundingClientRect().top + window.scrollY - (parseFloat(getComputedStyle(target).scrollMarginTop) || 0);
  const fit = target.dataset.glideFit && $(target.dataset.glideFit, target);
  const navH = $(".nav") ? $(".nav").offsetHeight : 0;
  if (fit && fit.offsetHeight + navH + 24 < window.innerHeight) { // only when it can fit at all
    const heading = $("h2", target) || target;
    const show = fit.getBoundingClientRect().bottom + window.scrollY + 24 - window.innerHeight;
    const most = heading.getBoundingClientRect().top + window.scrollY - navH - 24;
    dest = Math.max(dest, Math.min(show, most));
  }
  dest = Math.max(0, Math.min(dest, document.documentElement.scrollHeight - window.innerHeight));
  const landing = dest + window.innerHeight;
  $$(".rv").forEach((el) => { if (el.getBoundingClientRect().top + window.scrollY < landing) el.classList.remove("rv"); });

  let timer = 0;
  const end = () => {
    if (!glide.active) return;
    glide.active = false;
    clearTimeout(timer);
    document.documentElement.classList.remove("is-gliding");
    document.dispatchEvent(new CustomEvent("glide:end", { detail: { target } }));
    if (fromKeyboard) {
      if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
    }
  };
  glide.active = true;
  // Pinned blocks (the How panel) scroll with the page during a glide, so passing them
  // doesn't look like a stop. The section keeps its height, so nothing else moves.
  document.documentElement.classList.add("is-gliding");
  document.dispatchEvent(new CustomEvent("glide:start", { detail: { target } }));
  const lenis = smooth.lenis;
  if (lenis) {
    const duration = 0.9;
    lenis.scrollTo(dest, {
      duration,
      easing: (t) => 1 - Math.pow(1 - t, 3), // easeOutCubic: fast start, gentle stop
      force: true, // even if Lenis was stopped, e.g. by the modal
      onComplete: end,
    });
    // A wheel or touch during the glide takes over from it and onComplete never comes.
    timer = setTimeout(end, duration * 1000 + 300);
  } else {
    // Reduced motion (or Lenis missing): the browser's own jump, made here, at once.
    window.scrollTo(0, dest);
    end();
  }
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
}));
