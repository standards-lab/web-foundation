import assert from "node:assert/strict";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";

import { launch } from "@standards-lab/web-tooling/browser.js";
import { serve } from "@standards-lab/web-tooling/server.js";
import type { Browser, Page } from "@standards-lab/web-tooling/browser.js";
import type { Server } from "@standards-lab/web-tooling/server.js";

const root = join(import.meta.dirname, "../..");
const fixture = "/test/fixtures/regions.html";

interface Point {
  x: number;
  y: number;
}
interface Laid {
  region: Point;
  header: Point | null;
}
interface Placed {
  document: { scroll: number; client: number };
  offsetParent: string | null;
  dialogScrolls: boolean | null;
}
interface Scrolled {
  window: number;
  outer: number | null;
  region: number;
  spills: boolean;
  overscroll: string;
  overflow: string;
}

const WITH_MODULE = (body: string) =>
  `import("/test/browser/support/regions.js").then(async (m) => ${body})`;

describe("foundation scroll regions", () => {
  let server: Server;
  let browser: Browser;
  let page: Page;

  const layout = (name: string, scrollable = false): Promise<Laid> =>
    page.evaluate(WITH_MODULE(`m.layout(${JSON.stringify(name)}, ${scrollable})`));
  const placed = (): Promise<Placed> => page.evaluate(WITH_MODULE(`m.placed()`));
  const scrolled = (): Promise<Scrolled> => page.evaluate(WITH_MODULE(`m.scrolled()`));
  const toEnd = (): Promise<number> => page.evaluate(WITH_MODULE(`m.toEnd()`));

  async function wheel(at: Point) {
    await page.cdp("Input.dispatchMouseEvent", { type: "mouseMoved", ...at });
    await page.cdp("Input.dispatchMouseEvent", {
      type: "mouseWheel",
      ...at,
      deltaX: 0,
      deltaY: 400,
    });
    await page.evaluate(WITH_MODULE(`m.settled()`));
  }

  async function contained(name: string, scrollable = false) {
    const { region } = await layout(name, scrollable);
    await wheel(region);
    assert.ok((await scrolled()).region > 0, `${name}: the wheel doesn't scroll the region`);
    assert.ok((await toEnd()) > 0, `${name}: the region doesn't scroll`);
    const before = await scrolled();
    await wheel(region);
    const after = await scrolled();
    assert.deepEqual(
      [after.window, after.outer, after.region],
      [before.window, before.outer, before.region],
      `${name}: a wheel past the region's end scrolled past it`,
    );
    assert.equal(after.overscroll, "contain", `${name}: the region doesn't contain its scroll`);
    return after;
  }

  before(async () => {
    server = await serve({ root });
    browser = await launch();
    page = await browser.open(`${server.origin}${fixture}`);
  });
  after(async () => {
    await page?.close();
    await browser?.close();
    await server?.stop();
  });

  for (const [name, region] of [
    ["frame", ".scroll-frame"],
    ["main", "a page-app page's main"],
    ["dialog", "a .dialog-body"],
  ] as const) {
    test(`a .visually-hidden heading at the end of ${region} is placed inside it, and the document stays the viewport's height`, async () => {
      await layout(name);
      const { document, offsetParent, dialogScrolls } = await placed();
      assert.equal(offsetParent, "region", "the heading isn't placed against the region");
      assert.equal(document.scroll, document.client, "the heading lengthens the document");
      assert.notEqual(dialogScrolls, true, "the heading scrolls the dialog");
    });
  }

  test("a wheel past a .scroll-frame's end in main moves neither main nor the window", async () => {
    const { outer } = await contained("nested");
    assert.equal(outer, 0);
  });

  test("a wheel past main's end leaves the window where it was, even where the root could scroll", async () => {
    await layout("main-spill", true);
    assert.equal((await scrolled()).spills, true, "the document doesn't spill");
    const { window } = await contained("main-spill", true);
    assert.equal(window, 0);
  });

  test("a wheel past a .dialog-body's end leaves the page behind the dialog where it was", async () => {
    await layout("dialog-spill");
    assert.equal((await scrolled()).spills, true, "the document doesn't spill");
    const { window } = await contained("dialog-spill");
    assert.equal(window, 0);
  });

  test("a page-app page's window doesn't scroll, even with content spilling past the viewport", async () => {
    const { header } = await layout("root-spill");
    const before = await scrolled();
    assert.equal(before.spills, true, "the document doesn't spill");
    await wheel(header as Point);
    const after = await scrolled();
    assert.equal(after.window, 0, "a wheel over the page scrolled the window");
    assert.equal(after.overflow, "hidden", "the root doesn't hide its overflow");
  });

  test("a page-prose page's window still scrolls", async () => {
    await page.evaluate(`(() => {
      document.documentElement.classList.remove("app-scrollable");
      document.body.className = "page-prose";
      document.body.innerHTML =
        '<header data-part="header"><strong>Reading</strong></header>' +
        '<main><div style="block-size: 300vh"></div></main>';
      window.scrollTo({ top: 0, behavior: "instant" });
    })()`);
    await wheel({ x: 640, y: 360 });
    assert.ok((await page.evaluate(`window.scrollY`)) > 0, "the reading page doesn't scroll");
  });
});
