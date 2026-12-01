// The scroll region cases' in-page half, imported into test/fixtures/regions.html: it lays out one
// region, a .scroll-frame, a page-app page's main, or a dialog's .dialog-body, with content past
// its end, and reads the document's, the outer region's, and the region's scroll, as plain JSON
// for evaluate().
// See docs/testing.md

const TALL = (size) => `<div style="block-size: ${size}"></div>`;
const HIDDEN = `<h2 class="visually-hidden" data-part="hidden">A hidden heading</h2>`;
const SPILL =
  `<div data-part="spill" style="position: absolute; inset-block-start: 300vh; ` +
  `inline-size: 1px; block-size: 1px"></div>`;
const HEADER = `<header data-part="header"><strong>Regions</strong></header>`;
const DIALOG = (content) =>
  `<dialog data-part="dialog"><div class="dialog-body" data-part="region">${content}</div></dialog>`;

/** Each case, by name: its body's page type and its body's markup. */
export const CASES = {
  frame: [
    "",
    `<div style="display: flex; flex-direction: column; block-size: 50vh">` +
      `<div class="scroll-frame" data-part="region">${TALL("300vh")}${HIDDEN}</div></div>`,
  ],
  main: [
    "page-app",
    `${HEADER}<main data-part="region"><section>${TALL("300vh")}${HIDDEN}</section></main>`,
  ],
  dialog: ["", DIALOG(`${TALL("300vh")}${HIDDEN}`)],
  nested: [
    "page-app",
    `${HEADER}<main data-part="outer">` +
      `<div style="display: flex; flex-direction: column; block-size: 10lh">` +
      `<div class="scroll-frame" data-part="region">${TALL("40lh")}</div></div>` +
      `${TALL("200vh")}</main>`,
  ],
  "main-spill": ["page-app", `${HEADER}<main data-part="region">${TALL("200vh")}</main>${SPILL}`],
  "dialog-spill": ["", `${TALL("300vh")}${DIALOG(TALL("200vh"))}`],
  "root-spill": ["page-app", `${HEADER}<main data-part="region"><p>Short.</p></main>${SPILL}`],
};

const part = (name) => document.querySelector(`[data-part="${name}"]`);

const middle = (element) => {
  const r = element.getBoundingClientRect();
  const root = document.documentElement;
  const bottom = Math.min(r.bottom, root.clientHeight);
  return { x: Math.round((r.left + r.right) / 2), y: Math.round((r.top + bottom) / 2) };
};

/**
 * Lays out the case, its dialog open, the root scrollable by the page's own layer where
 * scrollable, everything scrolled to the top; returns the middle of the region's box in view, and
 * of the header's.
 */
export function layout(name, scrollable = false) {
  const [type, markup] = CASES[name];
  const root = document.documentElement;
  root.classList.toggle("app-scrollable", scrollable);
  document.body.className = type;
  document.body.innerHTML = markup;
  part("dialog")?.showModal();
  window.scrollTo({ top: 0, behavior: "instant" });
  return { region: middle(part("region")), header: part("header") && middle(part("header")) };
}

/** Scrolls the region to its end, returning how far it scrolled. */
export function toEnd() {
  const region = part("region");
  region.scrollTo({ top: 1e6, behavior: "instant" });
  return region.scrollTop;
}

/** The document's size, the hidden heading's offset parent, and whether the dialog scrolls. */
export function placed() {
  const root = document.documentElement;
  const parent = part("hidden").offsetParent;
  const dialog = part("dialog");
  return {
    document: { scroll: root.scrollHeight, client: root.clientHeight },
    offsetParent: parent?.dataset.part ?? parent?.localName ?? null,
    dialogScrolls: dialog ? dialog.scrollHeight > dialog.clientHeight : null,
  };
}

/** The window's, the outer region's, and the region's scroll, and their computed rules. */
export function scrolled() {
  const root = document.documentElement;
  const region = part("region");
  return {
    window: window.scrollY,
    outer: part("outer")?.scrollTop ?? null,
    region: region.scrollTop,
    spills: root.scrollHeight > root.clientHeight,
    overscroll: getComputedStyle(region).overscrollBehaviorBlock,
    overflow: getComputedStyle(root).overflowY,
  };
}

/** Resolves after twenty frames, once a wheel's scroll has run its course. */
export const settled = () =>
  new Promise((resolve) => {
    let frames = 0;
    const tick = () => (++frames >= 20 ? resolve(true) : requestAnimationFrame(tick));
    requestAnimationFrame(tick);
  });
