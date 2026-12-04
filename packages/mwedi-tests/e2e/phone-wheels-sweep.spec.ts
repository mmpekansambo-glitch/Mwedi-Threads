import { expect, test, type Page } from "@playwright/test";

// Opens every wheel popup on every form at three phone widths and checks it
// sits fully on screen, with a small gap, and that the page never scrolls sideways.
const yarnId = "sweep-yarn-project";
const sewingId = "aaaaaaaa-2222-4000-8000-000000000777";
const GAP = 8;

const yarnProject = {
  id: yarnId, title: "Juniper cardigan", craft: "crochet", status: "completed",
  description: null, patternName: null, patternDesigner: null, designerWebsite: null, designerPageTitle: null,
  yarn: null, yarns: [], tools: null, hookSize: null, secondHookSize: null,
  needleSize: null, needleType: null, needleCableLength: null, secondNeedleSize: null, secondNeedleType: null, secondNeedleCableLength: null,
  startedAt: null, startedAtPrecision: "day", targetDate: null, targetDatePrecision: "day",
  completedAt: "2026-11-30", completedAtPrecision: "day", starred: false, hoursSpent: null, totalSpendCents: null,
  progressMethod: "estimate", progressTotal: null, progressSections: [], counter: 0,
  completionPercent: 100, createdAt: "2026-10-01T12:00:00.000Z", updatedAt: "2026-10-01T12:00:00.000Z", progress: [],
};
const sewingProject = {
  id: sewingId, title: "Charis baby dress", status: "completed", stage: "finish", patternId: null, patternName: null, patternDesigner: null,
  sizeMade: null, fitChanges: null, needleType: null, needleSize: null, threadColor: null, notes: null,
  completedAt: "2026-11-30T12:00:00.000Z", hoursSpent: null, totalSpendCents: null,
  fabrics: [], tools: [], machineSettings: [], entries: [], createdAt: "2026-11-01T12:00:00.000Z", updatedAt: "2026-11-30T12:00:00.000Z",
};

async function mockApi(page: Page) {
  await page.route("**/api/**", (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/api/me/crafts") return route.fulfill({ json: { yarn: true, sewing: true, needsChoice: false } });
    if (pathname === "/api/yarn-catalog") return route.fulfill({ json: { brands: [], subBrands: [], colors: [], fibers: [], suggestions: { brand: null, subBrand: null, color: null } } });
    if (pathname === `/api/projects/${yarnId}`) return route.fulfill({ json: yarnProject });
    if (pathname === `/api/sewing-projects/${sewingId}`) return route.fulfill({ json: sewingProject });
    return route.fulfill({ json: [] });
  });
}

const pages: { path: string; prepare?: (page: Page) => Promise<void>; ready: string }[] = [
  { path: "/projects/new", ready: "input-start-date" },
  { path: `/projects/${yarnId}`, ready: "button-edit-details", prepare: (page) => page.getByTestId("button-edit-details").click() },
  { path: "/stash/new", ready: "input-stash-weight", prepare: (page) => page.getByTestId("button-stash-more").click() },
  { path: "/tools/new", ready: "" },
  { path: "/sewing/projects/new", ready: "button-add-machine-settings", prepare: (page) => page.getByTestId("button-add-machine-settings").click() },
  { path: `/sewing/projects/${sewingId}/edit`, ready: "button-add-machine-settings", prepare: (page) => page.getByTestId("button-add-machine-settings").click() },
  { path: `/sewing/projects/${sewingId}`, ready: "button-hours" },
  { path: "/sewing/fabric/new", ready: "button-add-care", prepare: (page) => page.getByTestId("button-add-care").click() },
  { path: "/sewing/tools/new", ready: "" },
  { path: "/sewing/patterns/new", ready: "" },
];

for (const width of [360, 390, 440]) {
  for (const { path, prepare, ready } of pages) {
    test(`every wheel on ${path} stays on screen at ${width}px`, async ({ page }) => {
      await mockApi(page);
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      if (ready) await page.getByTestId(ready).first().waitFor();
      else await page.waitForLoadState("networkidle");
      if (prepare) await prepare(page);

      const triggers = page.locator('button[aria-haspopup="dialog"]:visible');
      const count = await triggers.count();
      const problems: string[] = [];
      let opened = 0;
      for (let i = 0; i < count; i++) {
        const trigger = triggers.nth(i);
        const name = (await trigger.getAttribute("data-testid")) ?? (await trigger.innerText()).slice(0, 30);
        await trigger.scrollIntoViewIfNeeded();
        await trigger.click();
        const panel = page.locator(".date-wheel-panel:visible").last();
        if (!(await panel.count())) continue;
        opened++;
        await page.waitForTimeout(50);
        const box = (await panel.boundingBox())!;
        if (box.x < GAP || box.x + box.width > width - GAP) problems.push(`${name}: ${Math.round(box.x)}–${Math.round(box.x + box.width)}`);
        if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)) problems.push(`${name}: page scrolls sideways`);
        const cancel = panel.getByRole("button", { name: "Cancel" });
        if (await cancel.count()) await cancel.click();
        else await trigger.click();
        await expect(page.locator(".date-wheel-panel:visible")).toHaveCount(0);
      }
      console.log(`${path} @${width}: opened ${opened} wheel popups`);
      expect(opened).toBeGreaterThan(0);
      expect(problems).toEqual([]);
    });
  }
}
