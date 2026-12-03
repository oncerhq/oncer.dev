// ---------------------------------------------------------------------------
// Launch config. Everything that should change at launch lives here.
//
// - TALLY_FORM_URL: your Tally share link, e.g. "https://tally.so/r/abc123".
//   While empty, "Request access" falls back to its mailto: link.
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
  $('[data-slot="footer"]').innerHTML =
    `© 2026 Oncer <span aria-hidden="true">·</span> <a href="${CONFIG.GITHUB_URL}">GitHub</a> <span aria-hidden="true">·</span> ` +
    `<a href="mailto:jay@oncer.dev">jay@oncer.dev</a> <span aria-hidden="true">·</span> ` +
    `<a href="${CONFIG.GITHUB_URL}/blob/main/LICENSE">Apache-2.0</a>`;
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

// --- Early access modal (Tally) ---------------------------------------------
(() => {
  const dialog = $("#early-access");
  const embedUrl = tallyEmbedUrl(CONFIG.TALLY_FORM_URL);
  if (!dialog || !embedUrl || typeof dialog.showModal !== "function") return; // keep mailto: fallback

  const slot = $("[data-form-slot]", dialog);
  const thanks = $("[data-thanks]", dialog);

  function open(event) {
    event.preventDefault();
    const fallback = event.currentTarget.href; // mailto:jay@oncer.dev?subject=Oncer%20early%20access
    if (!slot.firstChild) {
      // Created on first open, so nothing loads from Tally until someone asks for the form.
      // Tally's embed script sizes the iframe to the form.
      const frame = document.createElement("iframe");
      frame.dataset.tallySrc = embedUrl;
      frame.title = "Request access form";
      frame.height = "380";
      slot.append(frame);
      const script = document.createElement("script");
      script.src = "https://tally.so/widgets/embed.js";
      script.onload = () => window.Tally ? window.Tally.loadEmbeds() : (frame.src = embedUrl);
      // If Tally's script can't load (blocked or offline), use the link's mailto: instead.
      script.onerror = () => {
        dialog.close();
        slot.replaceChildren();
        window.location.href = fallback;
      };
      document.head.append(script);
    }
    dialog.showModal();
  }

  $$("[data-early-access]").forEach((link) => link.addEventListener("click", open));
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

// --- Demo card: tabs ("What happens" / "Code") ---------------------------------
const demo = $("[data-demo]");
const tabs = $$('[role="tab"]', demo);
let onTabChange = () => {};

function selectTab(tab, focus) {
  tabs.forEach((t) => {
    const selected = t === tab;
    t.setAttribute("aria-selected", String(selected));
    t.tabIndex = selected ? 0 : -1;
    document.getElementById(t.getAttribute("aria-controls")).classList.toggle("is-active", selected);
  });
  demo.classList.toggle("is-code", tab.id === "tab-code");
  if (focus) tab.focus();
  onTabChange();
}
tabs.forEach((tab, i) => {
  tab.addEventListener("click", () => selectTab(tab));
  tab.addEventListener("keydown", (event) => {
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    selectTab(tabs[(next + tabs.length) % tabs.length], true);
  });
});

// --- Story: "Without Oncer", then "With Oncer", on a loop -----------------------
// Steps are pre-rendered dimmed and light up in sequence; the final state holds 2.5s.
// The Without | With switch jumps to a sequence and pauses the loop for 10s.
// Without JS, or with reduced motion, both final states show stacked, no animation.
(() => {
  const story = $("[data-story]");
  const switchButtons = $$("[data-switch] [data-scene]");
  const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
  const scenes = $$(".scene", story);
  const at = [250, 950, 1950, 2850, 3750]; // when each of the 5 steps lights up (ms)
  const hold = 2500;                        // after the final step (DUPLICATE / COMMITTED)
  const pauseAfterClick = 10000;
  let timers = [];
  let pausedUntil = 0;

  const clear = () => { timers.forEach(clearTimeout); timers = []; };
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const markSwitch = (index) =>
    switchButtons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === index)));

  function playScene(index) {
    clear();
    const rows = $$(".row", scenes[index]);
    rows.forEach((row) => row.classList.remove("is-lit"));
    scenes.forEach((scene, i) => scene.classList.toggle("is-active", i === index));
    markSwitch(index);
    rows.forEach((row, i) => later(() => row.classList.add("is-lit"), at[i]));
    const next = Math.max(at[at.length - 1] + hold, pausedUntil - Date.now());
    later(() => playScene((index + 1) % scenes.length), next);
  }

  function start() {
    story.classList.add("is-playing");
    playScene(0);
  }
  function stop() {
    clear();
    story.classList.remove("is-playing");
    scenes.forEach((scene) => scene.classList.remove("is-active"));
    $$(".row", story).forEach((row) => row.classList.remove("is-lit"));
    markSwitch(1); // the paused view shows "With"
  }

  switchButtons.forEach((button) => button.addEventListener("click", () => {
    if (!story.classList.contains("is-playing")) return;
    pausedUntil = Date.now() + pauseAfterClick;
    playScene(Number(button.dataset.scene));
  }));

  let visible = false;
  const sync = () => {
    const run = motion.matches && visible && !document.hidden && !demo.classList.contains("is-code");
    run ? start() : stop();
  };
  onTabChange = sync;
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting === visible) return;
    visible = entry.isIntersecting;
    sync();
  }).observe(story);
  document.addEventListener("visibilitychange", sync);
  motion.addEventListener("change", () => {
    document.documentElement.classList.toggle("motion", motion.matches);
    sync();
  });
})();
