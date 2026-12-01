// From primer/octicons (@primer/octicons@19.42.0): icons/x-16.svg; MIT, GitHub Inc.
// The page layout cases' in-page half, imported into test/fixtures/layout.html: it fills the body
// with a header and main and measures the page's geometry under each page type, with main's
// content as it is and grown past the viewport, as plain JSON for evaluate(); the constants are
// also read on node.
// See docs/testing.md

import { declarations } from "./computed-styles.js";

/** The sheet under test, whose every declaration drops() drops in turn. */
export const SHEET = "layout.css";

/** The page types, each a body class. */
export const TYPES = ["page-app", "page-prose"];

const X =
  `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 16 16" ` +
  `aria-hidden="true" focusable="false"><path fill="currentColor" d="M3.72 3.72a.75.75 0 0 1 ` +
  `1.06 0L8 6.94l3.22-3.22a.749.749 0 0 1 1.275.326a.75.75 0 0 1-.215.734L9.06 8l3.22 3.22a.749` +
  `.749 0 0 1-.326 1.275a.75.75 0 0 1-.734-.215L8 9.06l-3.22 3.22a.75.75 0 0 1-1.042-.018a.75.75 ` +
  `0 0 1-.018-1.042L6.94 8L3.72 4.78a.75.75 0 0 1 0-1.06"/></svg>`;

const glyphButton = (name, key) =>
  `<button type="button" class="glyph-button" aria-label="${name}" data-part="button">${X}` +
  (key ? `<span aria-hidden="true"><kbd>${key}</kbd></span>` : "") +
  `</button>`;

/** The case: the body's header and main, and a fixed probe that reads the tokens, 80ch, and 100dvh. */
export const MARKUP = `
  <header data-part="header">
    <strong data-part="title">Layout</strong>
    <div class="header-actions" data-part="actions">
      ${glyphButton("Help", "?")}${glyphButton("Settings", "S")}${glyphButton("Pages", "P")}${glyphButton("Close")}
    </div>
  </header>
  <main data-part="main">
    <h1 data-part="heading">A page</h1>
    <p data-part="lede">A lede, one short line.</p>
    <section data-part="section"><h2>One</h2><p>The first section.</p></section>
    <section data-part="section"><h2>Two</h2><p>The second section.</p></section>
    <div class="app-full" data-part="full">On the full lines.</div>
  </main>
  <div data-part="probe" aria-hidden="true" style="position: fixed; visibility: hidden; inline-size: 80ch; block-size: 100dvh; padding: var(--space-m) var(--space-s) var(--space-2xs) var(--space-xl); margin-block-start: var(--space-2xl)"></div>
`;

/** Fills the body with the case. */
export function fill() {
  document.body.innerHTML = MARKUP;
}

const round = (n) => Math.round(n * 64) / 64;
const unit = (n) => Math.floor(n * 64) / 64;

const box = (element) => {
  const r = element.getBoundingClientRect();
  return { left: round(r.left), top: round(r.top), right: round(r.right), bottom: round(r.bottom) };
};

const region = (element) => {
  const r = box(element);
  const inline = element.offsetWidth - element.clientWidth;
  const block = element.offsetHeight - element.clientHeight;
  return { left: r.left, top: r.top, right: r.right - inline, bottom: r.bottom - block };
};

const part = (name) => document.querySelector(`[data-part="${name}"]`);
const parts = (name) => [...document.querySelectorAll(`[data-part="${name}"]`)];

function under(type, read) {
  const { classList } = document.body;
  const before = TYPES.filter((t) => classList.contains(t));
  classList.remove(...TYPES);
  classList.add(type);
  const out = read();
  classList.remove(type);
  classList.add(...before);
  return out;
}

const page = (type) =>
  under(type, () => {
    const root = document.documentElement;
    return {
      viewport: { width: root.clientWidth, height: root.clientHeight },
      scroll: { width: root.scrollWidth, height: root.scrollHeight },
      body: box(document.body),
      header: box(part("header")),
      title: box(part("title")),
      actions: box(part("actions")),
      buttons: parts("button").map(box),
      main: box(part("main")),
      region: region(part("main")),
      heading: box(part("heading")),
      lede: box(part("lede")),
      sections: parts("section").map(box),
      full: box(part("full")),
    };
  });

const CROWD = Array.from({ length: 8 }, (_, i) => glyphButton(`Action ${i + 1}`, `${i + 1}`)).join(
  "",
);

function crowded(type) {
  part("actions").insertAdjacentHTML("beforeend", CROWD);
  const out = page(type);
  for (const button of parts("button").slice(4)) button.remove();
  return out;
}

const TALL = `<div data-part="tall" style="block-size: 200vh"></div>`;

const tall = (type) =>
  under(type, () => {
    const main = part("main");
    main.insertAdjacentHTML("beforeend", TALL);
    const root = document.documentElement;
    const to = (top) => {
      for (const scroller of [main, root]) scroller.scrollTo({ top, behavior: "instant" });
    };
    to(1e6);
    const out = {
      viewport: { width: root.clientWidth, height: root.clientHeight },
      scroll: { width: root.scrollWidth, height: root.scrollHeight },
      scrolled: { document: root.scrollTop, main: main.scrollTop },
      main: { scroll: main.scrollHeight, client: main.clientHeight },
      header: box(part("header")),
    };
    to(0);
    part("tall").remove();
    return out;
  });

const PLACED =
  `<section data-part="placed"><div style="block-size: 200vh"></div>` +
  `<h2 class="visually-hidden" data-part="hidden">A hidden heading</h2></section>`;
const SPILL =
  `<div data-part="spill" style="position: absolute; inset-block-start: 300vh; ` +
  `inline-size: 1px; block-size: 1px"></div>`;

const regions = () =>
  under("page-app", () => {
    const main = part("main");
    const root = document.documentElement;
    main.insertAdjacentHTML("beforeend", PLACED);
    const placed = {
      scroll: root.scrollHeight,
      offsetParent: part("hidden").offsetParent?.dataset.part ?? null,
    };
    part("placed").remove();
    document.body.insertAdjacentHTML("beforeend", SPILL);
    const spilled = { width: root.clientWidth };
    part("spill").remove();
    return { placed, spilled, overscroll: getComputedStyle(main).overscrollBehaviorBlock };
  });

const ROW = (name) => `<div data-part="${name}">${name}</div>`;
const FRAME = (size) =>
  `<div class="scroll-frame" data-part="frame"><div style="block-size: ${size}"></div></div>`;
/** The fixed-rows cases, each main's whole content in a page-app page. */
export const ROWS = {
  one: `<div class="fixed-rows" data-part="rows">${ROW("toolbar")}${FRAME("200vh")}${ROW("foot")}</div>`,
  two:
    `<div class="fixed-rows" data-part="rows">${ROW("toolbar")}${FRAME("200vh")}` +
    `${FRAME("100vh")}${ROW("foot")}</div>`,
  short: `<div class="fixed-rows" data-part="rows">${ROW("toolbar")}${FRAME("1lh")}${ROW("foot")}</div>`,
  nested:
    `<div class="fixed-rows" data-part="rows">${ROW("toolbar")}` +
    `<div class="scroll-frame" data-part="outer"><div class="fixed-rows" data-part="inner">` +
    `${ROW("bar")}${FRAME("200vh")}${ROW("status")}</div></div>${ROW("foot")}</div>`,
};

const scroller = (element) => ({
  ...box(element),
  scroll: element.scrollHeight,
  client: element.clientHeight,
});

const rows = (markup) =>
  under("page-app", () => {
    const main = part("main");
    const held = main.innerHTML;
    main.innerHTML = markup;
    const root = document.documentElement;
    const frames = parts("frame");
    const to = (top) => {
      for (const element of [...frames, main, root]) element.scrollTo({ top, behavior: "instant" });
    };
    to(1e6);
    const out = {
      viewport: { width: root.clientWidth, height: root.clientHeight },
      scroll: { width: root.scrollWidth, height: root.scrollHeight },
      scrolled: {
        document: root.scrollTop,
        main: main.scrollTop,
        frames: frames.map((frame) => frame.scrollTop),
      },
      main: { ...scroller(main), region: region(main) },
      rows: box(part("rows")),
      toolbar: box(part("toolbar")),
      foot: box(part("foot")),
      frames: frames.map(scroller),
      ...(part("inner") && {
        outer: scroller(part("outer")),
        inner: box(part("inner")),
        bar: box(part("bar")),
        status: box(part("status")),
      }),
    };
    to(0);
    main.innerHTML = held;
    return out;
  });

/**
 * Each page type's geometry, by type; each with a crowded header under crowded; each with tall
 * content, scrolled to its end, under tall; each fixed-rows case, its frames scrolled to their
 * end, under rows; a page-app page's main with a hidden heading past its foot, and its document
 * with content spilling past the viewport, under regions; and the tokens the probe reads, in px.
 */
export function measure() {
  const probe = part("probe");
  const style = getComputedStyle(probe);
  return {
    tokens: {
      m: unit(parseFloat(style.paddingTop)),
      s: unit(parseFloat(style.paddingRight)),
      "2xs": unit(parseFloat(style.paddingBottom)),
      xl: unit(parseFloat(style.paddingLeft)),
      "2xl": unit(parseFloat(style.marginTop)),
      ch80: round(probe.getBoundingClientRect().width),
      dvh: round(probe.getBoundingClientRect().height),
    },
    ...Object.fromEntries(TYPES.map((type) => [type, page(type)])),
    crowded: Object.fromEntries(TYPES.map((type) => [type, crowded(type)])),
    tall: Object.fromEntries(TYPES.map((type) => [type, tall(type)])),
    rows: Object.fromEntries(Object.entries(ROWS).map(([name, markup]) => [name, rows(markup)])),
    regions: regions(),
  };
}

function* rules(list) {
  for (const rule of list) {
    yield rule;
    if (rule.cssRules) yield* rules(rule.cssRules);
  }
}

/** Drops each declaration of the sheet under test in turn, reporting whether measure() differs. */
export function drops(reference) {
  const tried = [];
  const sheet = [...document.styleSheets].find((s) => s.href?.endsWith(`/${SHEET}`));
  for (const rule of rules(sheet.cssRules)) {
    if (!(rule instanceof CSSStyleRule)) continue;
    const whole = rule.style.cssText;
    const list = declarations(whole);
    for (const [i, declaration] of list.entries()) {
      rule.style.cssText = list.filter((_, j) => j !== i).join("; ");
      try {
        const differs = JSON.stringify(measure()) !== JSON.stringify(reference);
        tried.push({ selector: rule.selectorText, declaration, differs });
      } finally {
        rule.style.cssText = whole;
      }
    }
  }
  return tried;
}
