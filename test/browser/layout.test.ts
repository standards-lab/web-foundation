import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";

import { launch } from "@standards-lab/web-tooling/browser.js";
import { serve } from "@standards-lab/web-tooling/server.js";
import type { Browser, Page } from "@standards-lab/web-tooling/browser.js";
import type { Server } from "@standards-lab/web-tooling/server.js";

const root = join(import.meta.dirname, "../..");
const fixture = "/test/fixtures/layout.html";

const SPACES = ["regular", "compact"];
const TYPES = ["mono", "sans"];

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
interface Laid {
  viewport: { width: number; height: number };
  scroll: { width: number; height: number };
  body: Box;
  header: Box;
  title: Box;
  actions: Box;
  buttons: Box[];
  main: Box;
  region: Box;
  heading: Box;
  lede: Box;
  sections: Box[];
  full: Box;
}
interface Tall {
  viewport: { width: number; height: number };
  scroll: { width: number; height: number };
  scrolled: { document: number; main: number };
  main: { scroll: number; client: number };
  header: Box;
}
interface Scroller extends Box {
  scroll: number;
  client: number;
}
interface Rows {
  viewport: { width: number; height: number };
  scroll: { width: number; height: number };
  scrolled: { document: number; main: number; frames: number[] };
  main: Scroller & { region: Box };
  rows: Box;
  toolbar: Box;
  foot: Box;
  frames: Scroller[];
  outer?: Scroller;
  inner?: Box;
  bar?: Box;
  status?: Box;
}
interface Measured {
  tokens: {
    m: number;
    s: number;
    "2xs": number;
    xl: number;
    "2xl": number;
    ch80: number;
    dvh: number;
  };
  "page-app": Laid;
  "page-prose": Laid;
  crowded: { "page-app": Laid; "page-prose": Laid };
  tall: { "page-app": Tall; "page-prose": Tall };
  rows: { one: Rows; two: Rows; short: Rows; nested: Rows };
  regions: {
    placed: { scroll: number; offsetParent: string | null };
    spilled: { width: number };
    overscroll: string;
  };
}
interface Drop {
  selector: string;
  declaration: string;
  differs: boolean;
}

const WITH_MODULE = (body: string) =>
  `import("/test/browser/support/layout.js").then(async (m) => ${body})`;

const view = (page: Page, width: number) =>
  page.cdp("Emulation.setDeviceMetricsOverride", {
    width,
    height: 720,
    deviceScaleFactor: 1,
    mobile: false,
  });
const wide = (page: Page) => view(page, 1280);
const bars = (page: Page, difference: number) =>
  page.cdp("Emulation.setSmallViewportHeightDifferenceOverride", { difference });
const BARS = 100;
const narrow = (page: Page) => view(page, 390);

const center = (box: Box) => (box.top + box.bottom) / 2;

function onContent(laid: Laid, box: Box, ch80: number, name: string) {
  const { region } = laid;
  const width = Math.min(ch80, region.right - region.left);
  assert.equal(box.right - box.left, width, `${name} isn't the content's width`);
  assert.equal(box.left - region.left, region.right - box.right, `${name} isn't centered`);
}

function heldRows(rows: Rows) {
  const { viewport, scroll, scrolled, main } = rows;
  assert.deepEqual(scroll, viewport, "the document scrolls");
  assert.deepEqual([scrolled.document, scrolled.main], [0, 0], "the document or main scrolled");
  assert.equal(main.scroll, main.client, "main's content passes its foot");
  assert.deepEqual(
    [rows.rows.top, rows.rows.bottom],
    [main.top, main.bottom],
    "the rows don't fill main",
  );
  assert.equal(rows.toolbar.top, main.top, "the toolbar isn't at main's top");
  assert.equal(rows.foot.bottom, main.bottom, "the foot isn't at main's foot");
  assert.ok(main.bottom <= viewport.height, "the foot is past the viewport");
}

function scrolls(frame: Scroller, scrolled: number, name: string) {
  assert.ok(frame.scroll > frame.client, `${name} doesn't scroll`);
  assert.equal(scrolled, frame.scroll - frame.client, `${name} doesn't scroll to its end`);
}

function headerRow(laid: Laid, gutter: number) {
  const end = laid.viewport.width - gutter;
  assert.deepEqual([laid.header.left, laid.header.right], [gutter, end], "the header's gutters");
  assert.equal(laid.title.left, gutter, "the name isn't at the inline start");
  assert.equal(laid.actions.right, end, "the actions aren't at the inline end");
  const lines = new Map<number, number>();
  for (const button of laid.buttons) {
    assert.ok(button.left >= gutter && button.right <= end, "a button is out of the gutters");
    lines.set(center(button), Math.max(lines.get(center(button)) ?? 0, button.right));
  }
  for (const right of lines.values()) assert.equal(right, end, "a line doesn't keep the end");
  return lines.size;
}

describe("foundation page layout", () => {
  let server: Server;
  let browser: Browser;
  let page: Page;
  let atWide: Measured;
  let atNarrow: Measured;
  let atBars: Measured;

  const measure = (): Promise<Measured> => page.evaluate(WITH_MODULE(`m.measure()`));

  before(async () => {
    server = await serve({ root });
    browser = await launch();
    page = await browser.open(`${server.origin}${fixture}`);
    await page.evaluate(WITH_MODULE(`m.fill()`));
    await narrow(page);
    atNarrow = await measure();
    await wide(page);
    await bars(page, BARS);
    atBars = await measure();
    await bars(page, 0);
    atWide = await measure();
  });
  after(async () => {
    await page?.close();
    await browser?.close();
    await server?.stop();
  });

  test("the sheet is one block in its own layer, and imports nothing", () => {
    const text = readFileSync(join(root, "dist/layout.css"), "utf8").replace(
      /\/\*[\s\S]*?\*\//g,
      "",
    );
    assert.doesNotMatch(text, /@import/);
    assert.deepEqual(
      [...text.matchAll(/@layer\s+([^{;]+)/g)].map((m) => m[1].trim()),
      ["foundation.layout"],
    );
  });

  test("the application page is the dynamic viewport tall exactly: the header, then main to a gutter above the foot", () => {
    const { tokens } = atWide;
    const app = atWide["page-app"];
    assert.equal(tokens.dvh, app.viewport.height);
    assert.deepEqual(app.scroll, app.viewport, "the page scrolls");
    assert.deepEqual([app.body.top, app.body.bottom], [0, app.viewport.height]);
    assert.equal(app.header.top, 0);
    assert.equal(app.main.top, app.header.bottom, "main doesn't start under the header");
    assert.equal(app.main.bottom, app.viewport.height - tokens.m, "main doesn't take the rest");
    assert.equal(app.heading.top, app.main.top, "main's rows don't pack at the top");
  });

  test("where the small viewport is shorter, the application page is the dynamic viewport tall", () => {
    const { tokens } = atBars;
    const app = atBars["page-app"];
    assert.equal(tokens.dvh, app.viewport.height + BARS, "the emulated bars took no effect");
    assert.equal(app.body.bottom, tokens.dvh, "the body isn't 100dvh tall");
    assert.equal(app.main.bottom, tokens.dvh - tokens.m, "main doesn't take the rest");
  });

  for (const [at, measured] of [
    ["1280px", () => atWide],
    ["390px", () => atNarrow],
  ] as const) {
    test(`at ${at}, the application page's gutters are --page-gutter, --space-m, at the inline sides`, () => {
      const { tokens, "page-app": app } = measured();
      assert.deepEqual([app.main.left, app.viewport.width - app.main.right], [tokens.m, tokens.m]);
      assert.deepEqual(app.scroll.width, app.viewport.width, "the page scrolls sideways");
    });

    test(`at ${at}, main's children sit on its content lines, at most 80ch and centered; full spans main's region`, () => {
      const { tokens, "page-app": app } = measured();
      for (const [name, box] of [
        ["the heading", app.heading],
        ["the lede", app.lede],
        ...app.sections.map((section, i) => [`section ${i + 1}`, section] as const),
      ] as const) {
        onContent(app, box, tokens.ch80, name);
      }
      assert.deepEqual([app.full.left, app.full.right], [app.region.left, app.region.right]);
    });

    test(`at ${at}, main holds its scrollbar's gutter: its region is main less a scrollbar's width at the inline end`, () => {
      const { "page-app": app } = measured();
      assert.deepEqual([app.region.left, app.region.top], [app.main.left, app.main.top]);
      assert.ok(app.region.right < app.main.right, "main holds no gutter while nothing overflows");
    });

    test(`at ${at}, the application page with tall content never scrolls: main does, under the header`, () => {
      const { "page-app": app, tall } = measured();
      const { viewport, scroll, scrolled, main, header } = tall["page-app"];
      assert.deepEqual([viewport, scroll], [app.viewport, app.viewport], "the document scrolls");
      assert.equal(scrolled.document, 0, "the document scrolled");
      assert.ok(main.scroll > main.client, "main's content doesn't pass its foot");
      assert.equal(scrolled.main, main.scroll - main.client, "main doesn't scroll to its end");
      assert.deepEqual(header, app.header, "the header moved as main scrolled");
    });

    test(`at ${at}, a .fixed-rows, main's one child, fills main: its rows stay in view and its frame scrolls`, () => {
      const { one } = measured().rows;
      heldRows(one);
      const [frame] = one.frames;
      assert.deepEqual([frame.top, frame.bottom], [one.toolbar.bottom, one.foot.top]);
      scrolls(frame, one.scrolled.frames[0], "the frame");
    });

    test(`at ${at}, two frames in a .fixed-rows share the height its rows leave, equally`, () => {
      const { two } = measured().rows;
      heldRows(two);
      const [first, second] = two.frames;
      assert.deepEqual(
        [first.top, first.bottom, second.bottom],
        [two.toolbar.bottom, second.top, two.foot.top],
        "the frames don't take the rest between the rows",
      );
      assert.equal(first.bottom - first.top, second.bottom - second.top, "the shares differ");
      two.frames.forEach((frame, i) => scrolls(frame, two.scrolled.frames[i], `frame ${i + 1}`));
    });

    test(`at ${at}, a .fixed-rows with short content fills main, its foot at main's foot`, () => {
      const { short } = measured().rows;
      heldRows(short);
      const [frame] = short.frames;
      assert.deepEqual([frame.top, frame.bottom], [short.toolbar.bottom, short.foot.top]);
      assert.equal(frame.scroll, frame.client, "the short frame scrolls");
    });

    test(`at ${at}, a .fixed-rows nested in a .scroll-frame fills that frame, and its own frame scrolls`, () => {
      const { nested } = measured().rows;
      heldRows(nested);
      const { outer, inner, bar, status } = nested as Required<Rows>;
      assert.deepEqual([outer.top, outer.bottom], [nested.toolbar.bottom, nested.foot.top]);
      assert.equal(outer.scroll, outer.client, "the outer frame scrolls");
      const { left, top, right, bottom } = outer;
      assert.deepEqual(inner, { left, top, right, bottom }, "the nested rows don't fill the frame");
      const [frame] = nested.frames;
      assert.deepEqual(
        [bar.top, frame.top, frame.bottom, status.bottom],
        [inner.top, bar.bottom, status.top, inner.bottom],
      );
      scrolls(frame, nested.scrolled.frames[0], "the inner frame");
    });

    test(`at ${at}, the reading page with tall content scrolls the document, as it is`, () => {
      const { "page-prose": prose, tall } = measured();
      const { viewport, scroll, scrolled, main } = tall["page-prose"];
      assert.equal(viewport.height, prose.viewport.height);
      assert.equal(scroll.width, viewport.width, "the page scrolls sideways");
      assert.ok(scroll.height > viewport.height, "the document doesn't scroll");
      assert.equal(scrolled.document, scroll.height - viewport.height);
      assert.deepEqual([scrolled.main, main.scroll], [0, main.client], "main scrolls");
    });

    test(`at ${at}, the reading page is an 80ch column centered in the gutters`, () => {
      const { tokens, "page-prose": prose } = measured();
      const width = Math.min(tokens.ch80, prose.viewport.width - 2 * tokens.m);
      assert.equal(prose.main.right - prose.main.left, width);
      assert.equal(prose.main.left, prose.viewport.width - prose.main.right, "not centered");
      assert.deepEqual(prose.scroll.width, prose.viewport.width, "the page scrolls sideways");
      for (const box of [prose.heading, prose.lede, prose.full, ...prose.sections]) {
        assert.deepEqual([box.left, box.right], [prose.main.left, prose.main.right]);
      }
    });

    test(`at ${at}, the reading page's sections are --space-xl apart, with --space-2xl below main`, () => {
      const { tokens, "page-prose": prose } = measured();
      const [one, two] = prose.sections;
      assert.equal(one.top - prose.lede.bottom, tokens.xl);
      assert.equal(two.top - one.bottom, tokens.xl);
      assert.equal(prose.main.bottom - prose.full.bottom, tokens["2xl"]);
    });
  }

  test("at 1280px, each page's header is one row: the name at the start, the actions at the end, centers aligned", () => {
    const { tokens } = atWide;
    for (const type of ["page-app", "page-prose"] as const) {
      const laid = atWide[type];
      assert.equal(headerRow(laid, tokens.m), 1, `${type}: the buttons wrap`);
      assert.equal(center(laid.actions), center(laid.title), `${type}: the centers differ`);
      assert.deepEqual(
        [laid.title.top - laid.header.top, laid.header.bottom - laid.title.bottom].map(
          (space) => space >= tokens.s,
        ),
        [true, true],
        `${type}: the row has less than --space-s above or below`,
      );
    }
  });

  test("at 390px, each page's header keeps its gutters, the actions at the inline end, and never scrolls sideways", () => {
    const { tokens } = atNarrow;
    for (const type of ["page-app", "page-prose"] as const) {
      const laid = atNarrow[type];
      assert.equal(laid.scroll.width, laid.viewport.width, `${type}: the page scrolls sideways`);
      headerRow(laid, tokens.m);
    }
  });

  test("at 390px, a crowded header's actions take a line of their own and wrap at the inline end, and nothing scrolls sideways", () => {
    const { tokens } = atNarrow;
    for (const type of ["page-app", "page-prose"] as const) {
      const laid = atNarrow.crowded[type];
      assert.equal(laid.scroll.width, laid.viewport.width, `${type}: the page scrolls sideways`);
      assert.ok(headerRow(laid, tokens.m) > 1, `${type}: the actions don't wrap`);
      assert.equal(laid.actions.top - laid.title.bottom, tokens["2xs"], `${type}: the row gap`);
    }
  });

  for (const space of SPACES) {
    for (const type of TYPES) {
      test(`${space} ${type}: the gutters are that profile's --space-m, the content 80ch, the screen filled`, async () => {
        await page.evaluate(`(() => {
          document.documentElement.dataset.space = "${space}";
          document.documentElement.dataset.type = "${type}";
        })()`);
        const { tokens, "page-app": app, "page-prose": prose } = await measure();
        await page.evaluate(`(() => {
          delete document.documentElement.dataset.space;
          delete document.documentElement.dataset.type;
        })()`);
        assert.deepEqual([app.main.left, prose.header.left], [tokens.m, tokens.m]);
        assert.equal(app.main.bottom, app.viewport.height - tokens.m);
        onContent(app, app.lede, tokens.ch80, "the lede");
        assert.equal(prose.main.right - prose.main.left, tokens.ch80);
      });
    }
  }

  test("every declaration of the sheet, dropped, changes the layout at 1280px, at 390px, or with bars", async () => {
    await narrow(page);
    const narrowDrops: Drop[] = await page.evaluate(
      WITH_MODULE(`m.drops(${JSON.stringify(atNarrow)})`),
    );
    await wide(page);
    await bars(page, BARS);
    const barsDrops: Drop[] = await page.evaluate(
      WITH_MODULE(`m.drops(${JSON.stringify(atBars)})`),
    );
    await bars(page, 0);
    const wideDrops: Drop[] = await page.evaluate(
      WITH_MODULE(`m.drops(${JSON.stringify(atWide)})`),
    );
    assert.ok(wideDrops.length > 0, "no declaration tried");
    const missed = wideDrops
      .filter(({ differs }, i) => !differs && !narrowDrops[i].differs && !barsDrops[i].differs)
      .map(({ selector, declaration }) => `${selector} { ${declaration} }`);
    assert.deepEqual(missed, []);
  });

  test("a page's own later layer wins: its --page-gutter spaces the gutters", async () => {
    const { tokens, "page-app": app } = await page.evaluate(
      WITH_MODULE(`(() => {
        document.body.classList.add("app-gutter");
        const out = m.measure();
        document.body.classList.remove("app-gutter");
        return out;
      })()`),
    );
    assert.deepEqual(
      [app.main.left, app.viewport.height - app.main.bottom],
      [tokens.xl, tokens.xl],
    );
  });
});
