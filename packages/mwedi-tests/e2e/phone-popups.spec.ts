import { expect, test, type Locator, type Page } from "@playwright/test";

// Wheel popups must open fully on a phone-width screen, with no sideways page scroll.
const shots = process.env.PHONE_POPUP_SCREENSHOTS;
const projectId = "aaaaaaaa-2222-4000-8000-000000000124";

async function expectOnScreen(page: Page, panel: Locator) {
  await expect(panel).toBeVisible();
  const width = page.viewportSize()!.width;
  await expect.poll(async () => {
    const box = (await panel.boundingBox())!;
    return box.x >= 0 && box.x + box.width <= width;
  }).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
});

test("the Hours wheel on a finished sewing project stays on screen", async ({ page }) => {
  await page.route("**/api/**", (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/api/me/crafts") return route.fulfill({ json: { yarn: false, sewing: true, needsChoice: false } });
    if (pathname === `/api/sewing-projects/${projectId}`) return route.fulfill({ json: {
      id: projectId, title: "Charis baby dress", status: "completed", stage: "finish", patternName: null, patternDesigner: null,
      sizeMade: null, fitChanges: null, needleType: null, needleSize: null, threadColor: null, notes: null,
      completedAt: "2026-11-30T12:00:00.000Z", hoursSpent: null, totalSpendCents: null,
      fabrics: [], tools: [], machineSettings: [], entries: [], createdAt: "2026-11-01T12:00:00.000Z", updatedAt: "2026-11-30T12:00:00.000Z",
    } });
    return route.fulfill({ json: [] });
  });
  await page.goto(`/sewing/projects/${projectId}`);
  await page.getByTestId("button-hours").click();
  const panel = page.getByRole("dialog", { name: "Hours" });
  await expectOnScreen(page, panel);
  await expect(page.getByTestId("button-save-hours")).toBeInViewport({ ratio: 1 });
  if (shots) await page.screenshot({ path: `${shots}/hours-wheel-phone.png` });
});

test("the start date wheel on the new project form stays on screen", async ({ page }) => {
  await page.route("**/api/**", (route) => route.fulfill({ json: [] }));
  await page.goto("/projects/new");
  await page.getByTestId("input-start-date").click();
  await expectOnScreen(page, page.getByRole("dialog", { name: "Started on" }));
  await page.getByTestId("input-start-date-done").scrollIntoViewIfNeeded();
  await expect(page.getByTestId("input-start-date-done")).toBeInViewport({ ratio: 1 });
  if (shots) await page.screenshot({ path: `${shots}/start-date-phone.png` });
});
