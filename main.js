// ---------------------------------------------------------------------------
// Launch config. Everything that should change at launch lives here.
//
// - TALLY_FORM_URL: your Tally share link, e.g. "https://tally.so/r/abc123".
//   "Talk to us" opens it in a modal; while empty, the button is a plain link.
// - LAUNCHED: set to true to show the GitHub links (nav, footer) and the
//   `pip install` snippet. While false, nothing links to GitHub or PyPI.
// ---------------------------------------------------------------------------
const CONFIG = {
  TALLY_FORM_URL: "https://tally.so/r/o9MA8e",
  LAUNCHED: false,
  GITHUB_URL: "https://github.com/oncerhq/oncer",
  INSTALL_COMMAND: "pip install oncer",
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

// --- Launch-only links ------------------------------------------------------
if (CONFIG.LAUNCHED) {
  const github = `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 16 16" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg>`;
  const copyIcons = `<svg class="copy__icon" aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 5.5v-2a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2"/></svg><svg class="copy__done" aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75"><path d="m3.5 8.5 3 3 6-7"/></svg>`;

  $('[data-slot="nav"]').insertAdjacentHTML("afterbegin",
    `<a class="nav__link" href="${CONFIG.GITHUB_URL}">${github}GitHub</a>`);
  $('[data-slot="hero"]').insertAdjacentHTML("afterbegin",
    `<div class="install"><code><span class="install__prompt" aria-hidden="true">$</span> <span id="install-cmd">${CONFIG.INSTALL_COMMAND}</span></code>` +
    `<button class="copy" type="button" data-copy="install-cmd" aria-label="Copy install command">${copyIcons}</button></div>`);
  $('[data-slot="footer"]').insertAdjacentHTML("afterbegin", `<a href="${CONFIG.GITHUB_URL}">GitHub</a>`);
}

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
// Wheel and trackpad scrolling eases toward its target (lerp 0.1). Touch scrolling stays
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
    lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true, syncTouch: false, autoRaf: true });
  }
  function destroy() {
    if (lenis) { lenis.destroy(); lenis = null; }
  }
  create();
  reduce.addEventListener("change", () => (reduce.matches ? destroy() : create()));
  return {
    get lenis() { return lenis; },
    stop() { if (lenis) lenis.stop(); },
    start() { if (lenis) lenis.start(); },
  };
})();

// --- "Talk to us" modal (Tally) -----------------------------------------------
(() => {
  const dialog = $("#talk");
  const embedUrl = tallyEmbedUrl(CONFIG.TALLY_FORM_URL);
  if (!dialog || !embedUrl || typeof dialog.showModal !== "function") return; // keep the plain link

  const slot = $("[data-form-slot]", dialog);
  const receipt = $("[data-receipt]");
  const setReceipt = (state) => {
    if (!receipt || receipt.dataset.state === "committed") return;
    receipt.dataset.state = state;
    $$(".rc", receipt).forEach((chip) => chip.setAttribute("aria-hidden", String(!chip.classList.contains(`rc--${state}`))));
  };
  dialog.addEventListener("close", () => { setReceipt("pending"); smooth.start(); });
  const thanks = $("[data-thanks]", dialog);

  function open(event) {
    event.preventDefault();
    if (!slot.firstChild) {
      // Created on first open, so nothing loads from Tally until someone asks for the form.
      // Tally's embed script sizes the iframe to the form.
      const frame = document.createElement("iframe");
      frame.dataset.tallySrc = embedUrl;
      frame.title = "Talk to us form";
      frame.height = "380";
      slot.append(frame);
      const script = document.createElement("script");
      script.src = "https://tally.so/widgets/embed.js";
      script.onload = () => window.Tally ? window.Tally.loadEmbeds() : (frame.src = embedUrl);
      // If Tally's script can't load (blocked or offline), email instead.
      script.onerror = () => {
        dialog.close();
        slot.replaceChildren();
        window.location.href = "mailto:jay@oncer.dev";
      };
      document.head.append(script);
    }
    smooth.stop(); // the page behind stays put while the form is open
    dialog.showModal();
    // Focus the dialog itself (the form's fields live in Tally's iframe), so nothing
    // inside shows a ring until the keyboard moves; Tab goes to Close, then the form.
    dialog.focus({ preventScroll: true });
    setReceipt("inflight");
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
      setReceipt("committed");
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
// block is as tall as its content; the section adds ~2 screens of scroll. The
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

  // The section's height depends on the pinned block's height.
  new ResizeObserver(() => how.style.setProperty("--pin-h", `${pin.offsetHeight}px`)).observe(pin);

  let active = -1, queued = false, listening = false, visible = false, gliding = false;
  function set(n, play) {
    if (n === active) return;
    active = n;
    steps.forEach((s, i) => s.classList.toggle("is-active", i === n));
    panel.dataset.step = String(n + 1);
    if (gliding) return; // arriving by the link: the step stays finished until arrival
    panel.classList.remove("is-fast");
    if (play && motionOK.matches) startAnim(panel);
  }
  // "See how it works": while the page glides here, the panel shows its finished state;
  // on arrival the active step plays compressed (everything in within 0.6s).
  document.addEventListener("how:glide", () => { gliding = true; finishAnim(panel); });
  document.addEventListener("how:arrive", () => {
    gliding = false;
    if (!pinned.matches || !motionOK.matches) return;
    panel.classList.add("is-fast");
    startAnim(panel);
  });
  function update() {
    queued = false;
    const rect = how.getBoundingClientRect();
    const cs = getComputedStyle(how);
    const padTop = parseFloat(cs.paddingTop), padBottom = parseFloat(cs.paddingBottom);
    const moved = pin.getBoundingClientRect().top - rect.top - padTop; // how far the pinned block has travelled
    const range = rect.height - padTop - padBottom - pin.offsetHeight;
    const p = range > 0 ? Math.min(1, Math.max(0, moved / range)) : 0;
    const n = Math.min(steps.length - 1, Math.floor(p * steps.length));
    set(n, true);
    bars[n].style.transform = `scaleX(${Math.min(1, p * steps.length - n)})`;
  }
  const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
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
//   COMMITTED  the section's bottom has passed 35% of the viewport
// Scrolling back up reverses it. Every change is meant to be seen: a label that comes into
// view starts as PENDING, and a label holds each state for at least 700ms before it moves
// on (the tags crossfade over 300ms). A label that fades in on scroll counts as in view
// only once its fade has ended, so its PENDING is seen for the full 700ms too. On desktop the labels are sticky in the margin, so
// they stay on screen while their section is read; a 1px line joins them, from the hero
// down to the receipt card.
(() => {
  const main = $("#main");
  const rail = $(".rail", main);
  const nav = $(".nav");
  const HOLD = 700;
  const entries = $$("[data-rail]").map((label) => ({ label, section: label.closest("section"), visible: false, since: 0, timer: 0 }));
  const receipt = $("[data-receipt]");
  if (!entries.length) return;

  function place() {
    if (nav) document.documentElement.style.setProperty("--nav-h", `${nav.offsetHeight}px`);
    if (!rail || !receipt) return;
    const base = main.getBoundingClientRect().top;
    const hero = $(".hero", main) || entries[0].label;
    const top = hero.getBoundingClientRect().top + 8 - base;
    const end = receipt.getBoundingClientRect().top - base - 12; // the tick sits level with its top rule
    main.style.setProperty("--rail-top", `${Math.round(top)}px`);
    main.style.setProperty("--rail-h", `${Math.max(0, Math.round(end - top))}px`);
  }

  // Where each label should be, from scroll position alone.
  function targets() {
    const vh = window.innerHeight;
    let reading = false;
    return entries.map(({ section }) => {
      const r = section.getBoundingClientRect();
      const seen = Math.min(r.bottom, vh) - Math.max(r.top, 0);
      const onScreen = seen >= 0.3 * Math.min(r.height, vh);
      const heading = $("h2", section);
      const started = (heading || section).getBoundingClientRect().top < vh * 0.65;
      if (r.bottom < vh * 0.35) return { state: "committed", onScreen };
      if (started && !reading) { reading = true; return { state: "inflight", onScreen }; }
      return { state: "pending", onScreen };
    });
  }

  let queued = false;
  function update() {
    queued = false;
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
      label.dataset.state = t.state;
      e.since = now;
      clearTimeout(e.timer);
      e.timer = setTimeout(schedule, HOLD + 5); // re-check once this state has been held
    });
  }
  const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", () => { place(); schedule(); });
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
    $$(":scope > .rl, :scope > h2, :scope > .section__sub, :scope > .duo > *, .vs__head, .vs__list > li, .bench__main, .bench__chart > .strip__also, .bench__chart > .bench__note, :scope > .tiles > *, .close > h2, .receipt__rows > div, .receipt__btn, .close__email, .close__text, .how__left > h2, .how__steps > li, .how__intro, .how__pin > .how__stage", section))];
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
      if (!played && enoughInView(entry)) {
        played = true;
        startAnim(el);
        countUp(el);
      } else if (played && !entry.isIntersecting) {
        outTimer = setTimeout(() => { played = false; finishAnim(el); }, 1000);
      }
    }, { threshold: steps21 }).observe(el);
  });
})();


// Nav "Talk to us" stays hidden while the hero's own button is on screen; "See how it
// works" scrolls to the How section (instantly under reduced motion).
(() => {
  const navCta = document.querySelector("[data-nav-cta]");
  const heroCta = document.querySelector("[data-hero-cta]");
  const closeCta = document.querySelector(".receipt__btn");
  if (navCta && heroCta && "IntersectionObserver" in window) {
    const nav = document.querySelector(".nav");
    const set = (inView) => {
      if (inView) { navCta.setAttribute("data-hidden", ""); navCta.setAttribute("tabindex", "-1"); navCta.setAttribute("aria-hidden", "true"); }
      else { navCta.removeAttribute("data-hidden"); navCta.removeAttribute("tabindex"); navCta.removeAttribute("aria-hidden"); }
    };
    set(true);
    const top = nav ? Math.round(nav.getBoundingClientRect().height) : 0;
    const showing = new Map([[heroCta, true]]);
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => showing.set(e.target, e.isIntersecting));
      set([...showing.values()].some(Boolean));
    }, { rootMargin: `-${top}px 0px 0px 0px` });
    io.observe(heroCta);
    if (closeCta) io.observe(closeCta);
  }
  const how = document.querySelector(".hero__how");
  const target = document.getElementById("how");
  if (how && target) how.addEventListener("click", (e) => {
    e.preventDefault();
    // #how's scroll-margin-top clears the sticky top bar; Lenis and the browser both honour it.
    // Everything between here and the landing screen is shown in its final state first,
    // so the glide never passes blank space; the How section holds step 1 still until
    // arrival, then plays it compressed.
    const landing = target.getBoundingClientRect().top + window.scrollY + window.innerHeight;
    $$(".rv").forEach((el) => { if (el.getBoundingClientRect().top + window.scrollY < landing) el.classList.remove("rv"); });
    if (smooth.lenis) {
      document.dispatchEvent(new CustomEvent("how:glide"));
      smooth.lenis.scrollTo(target, {
        duration: 0.9,
        easing: (t) => 1 - Math.pow(1 - t, 3), // easeOutCubic: fast start, gentle stop
        onComplete: () => document.dispatchEvent(new CustomEvent("how:arrive")),
      });
    } else {
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    }
    // No #how in the URL, so a refresh after the glide opens at the hero again.
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  });
})();
