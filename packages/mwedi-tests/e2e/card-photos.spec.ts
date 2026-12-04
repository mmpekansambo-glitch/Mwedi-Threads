import { expect, test, type Page, type Route } from "@playwright/test";

// The maker picks which photo a project's card shows (#125).
const shots = process.env.CARD_PHOTO_SCREENSHOTS;

// Drawn stand-ins for a maker's photos.
function granny() {
  const colors = [["#B8496A", "#F2C14E", "#4E8F7B"], ["#4E8F7B", "#F6EFE2", "#B8496A"], ["#F2C14E", "#B8496A", "#F6EFE2"], ["#7C5BA6", "#F2C14E", "#4E8F7B"]];
  let body = "<rect width='300' height='360' fill='#3a2f2a'/>";
  let i = 0;
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const set = colors[i++ % 4]!;
    const X = x * 76 - 4, Y = y * 92 - 6;
    body += `<rect x='${X}' y='${Y}' width='74' height='90' fill='#F6EFE2' rx='3'/>`;
    set.forEach((color, k) => { const p = 8 + k * 11; body += `<rect x='${X + p}' y='${Y + p}' width='${74 - 2 * p}' height='${90 - 2 * p}' fill='${color}' rx='4'/>`; });
  }
  return body;
}
function quilt() {
  const colors = ["#D8A23A", "#7C5BA6", "#F4EBDD", "#3E6E8E", "#C25B4E", "#F4EBDD"];
  let body = "";
  let i = 0;
  for (let y = 0; y < 360; y += 60) for (let x = 0; x < 300; x += 60) {
    body += `<rect x='${x}' y='${y}' width='60' height='60' fill='${colors[i % 6]}'/><path d='M${x} ${y} L${x + 60} ${y + 60} L${x} ${y + 60}Z' fill='${colors[(i + 2) % 6]}'/>`;
    i++;
  }
  return body;
}
const svg = (body: string) => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 360' width='300' height='360'>${body}</svg>`;
const photo = (route: Route, body: string) => route.fulfill({ contentType: "image/svg+xml", body: svg(body) });

type Call = { method: string; path: string; body?: unknown };

const yarnId = "aaaaaaaa-1111-4000-8000-000000000001";
const otherYarnId = "aaaaaaaa-1111-4000-8000-000000000002";
const photoNote = { id: "11111111-1111-4111-8111-111111111111", projectId: yarnId, notes: "Joined the first row of squares.", photoPath: `/objects/progress/${yarnId}/one`, completionPercent: 40, progressValue: null, createdAt: "2026-11-26T18:00:00.000Z" };
const plainNote = { id: "22222222-2222-4222-8222-222222222222", projectId: yarnId, notes: "Counted squares for the border.", photoPath: null, completionPercent: 30, progressValue: null, createdAt: "2026-11-20T18:00:00.000Z" };

function yarnProject(id: string, title: string, cardPhotoEntryId: string | null, progress: unknown[] = []) {
  return {
    id, title, craft: "crochet", status: "in_progress",
    description: null, patternName: null, patternDesigner: null, designerWebsite: null, designerPageTitle: null,
    yarn: null, yarns: [], tools: null, hookSize: null, secondHookSize: null,
    needleSize: null, needleType: null, needleCableLength: null, secondNeedleSize: null, secondNeedleType: null, secondNeedleCableLength: null,
    startedAt: null, startedAtPrecision: "day", targetDate: null, targetDatePrecision: "day",
    completedAt: null, completedAtPrecision: "day", starred: false,
    progressMethod: "estimate", progressTotal: null, progressSections: [],
    completionPercent: 40, counter: 0, totalSpendCents: null, hoursSpent: null, cardPhotoEntryId,
    createdAt: "2026-11-01T12:00:00.000Z", updatedAt: "2026-11-01T12:00:00.000Z", progress,
  };
}

async function mockYarn(page: Page, calls: Call[]) {
  let card: string | null = null;
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (pathname.endsWith("/photo")) return photo(route, granny());
    if (pathname === `/api/projects/${yarnId}/card-photo`) {
      const body = request.postDataJSON() as { cardPhotoEntryId: string | null };
      calls.push({ method: request.method(), path: pathname, body });
      card = body.cardPhotoEntryId;
      return route.fulfill({ json: body });
    }
    if (pathname === `/api/projects/${yarnId}`) return route.fulfill({ json: yarnProject(yarnId, "Roxanne's blanket", card, [photoNote, plainNote]) });
    if (pathname === "/api/projects") return route.fulfill({ json: [yarnProject(yarnId, "Roxanne's blanket", card), yarnProject(otherYarnId, "Sunday cardigan", null)] });
    return route.fulfill({ json: [] });
  });
}

test("a yarn maker puts a note photo on the project card and takes it off", async ({ page }) => {
  const calls: Call[] = [];
  await mockYarn(page, calls);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/projects/${yarnId}`);

  // Only a note with a photo offers the card.
  await page.getByTestId(`button-note-menu-${plainNote.id}`).click();
  await expect(page.getByTestId(`button-card-photo-${plainNote.id}`)).toHaveCount(0);
  await page.keyboard.press("Escape");

  await page.getByTestId(`button-note-menu-${photoNote.id}`).click();
  await page.getByTestId(`button-card-photo-${photoNote.id}`).click();
  await expect.poll(() => calls).toEqual([{ method: "PUT", path: `/api/projects/${yarnId}/card-photo`, body: { cardPhotoEntryId: photoNote.id } }]);
  await expect(page.getByTestId(`text-card-photo-${photoNote.id}`)).toBeVisible();
  await expect(page.locator(".detail-pinned img")).toBeVisible();
  if (shots) await page.screenshot({ path: `${shots}/yarn-project-page-web.png` });

  await page.goto("/projects");
  await expect(page.getByTestId(`img-card-photo-${yarnId}`)).toBeVisible();
  // The card is the photo only, with no name on it.
  await expect(page.getByTestId(`card-project-${yarnId}`).locator(".name-tile")).toHaveCount(0);
  await expect(page.getByTestId(`card-project-${otherYarnId}`).locator(".name-tile")).toBeVisible();
  if (shots) { await page.waitForTimeout(1500); await page.screenshot({ path: `${shots}/yarn-projects-web.png` }); }

  await page.goto(`/projects/${yarnId}`);
  await page.getByTestId(`button-note-menu-${photoNote.id}`).click();
  await expect(page.getByTestId(`button-card-photo-${photoNote.id}`)).toHaveText("Take off the card");
  await page.getByTestId(`button-card-photo-${photoNote.id}`).click();
  await expect.poll(() => calls.at(-1)).toEqual({ method: "PUT", path: `/api/projects/${yarnId}/card-photo`, body: { cardPhotoEntryId: null } });
  await expect(page.locator(".detail-pinned .name-tile")).toBeVisible();
});

const sewingId = "bbbbbbbb-2222-4000-8000-000000000001";
const fabricA = "cccccccc-3333-4000-8000-000000000001";
const fabricB = "cccccccc-3333-4000-8000-000000000002";
const sewingNote = { id: "33333333-3333-4333-8333-333333333333", notes: "Pieced the first row of blocks.", photoPath: `/objects/sewing-notes/${sewingId}/one`, createdAt: "2026-11-25T18:00:00.000Z", updatedAt: "2026-11-25T18:00:00.000Z" };

function fabric(id: string, color: string) {
  return {
    id, fabricType: "cotton", construction: "woven", print: "solid", generalColor: color, unit: "meters", amount: 2, amountLeft: null,
    width: null, brand: null, notes: null, photoCount: 1, preWashed: false, careWash: null, careBleach: null, careDry: null, careIron: null, careDryClean: null,
    archivedAt: null, createdAt: "2026-11-01T12:00:00.000Z", updatedAt: "2026-11-01T12:00:00.000Z",
  };
}

async function mockSewing(page: Page, calls: Call[]) {
  let entries = [{ ...sewingNote }];
  let card = { cardPhotoEntryId: null as string | null, cardPhotoFabricId: null as string | null };
  const project = () => ({
    id: sewingId, title: "Patchwork quilt", status: "in_progress", stage: "sew", patternId: null, patternName: null, patternDesigner: null,
    sizeMade: null, fitChanges: null, needleType: null, needleSize: null, threadColor: null, notes: null, completedAt: null,
    totalSpendCents: null, hoursSpent: null,
    fabrics: [{ stashFabricId: fabricA, amountUsed: null, fabric: fabric(fabricA, "yellow") }, { stashFabricId: fabricB, amountUsed: null, fabric: fabric(fabricB, "blue") }],
    tools: [], machineSettings: [], entries, ...card, createdAt: "2026-11-01T12:00:00.000Z", updatedAt: "2026-11-02T12:00:00.000Z",
  });
  await page.route("**/storage.test/**", (route) => { calls.push({ method: route.request().method(), path: "upload" }); return route.fulfill({ status: 200 }); });
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (pathname === "/api/me/crafts") return route.fulfill({ json: { yarn: false, sewing: true, needsChoice: false } });
    if (pathname.endsWith("/photo") || pathname.includes("/photos/")) return photo(route, quilt());
    if (pathname === `/api/sewing-projects/${sewingId}/entry-photo-upload`) {
      return route.fulfill({ json: { uploadURL: "https://storage.test/upload", photoPath: `/objects/sewing-notes/${sewingId}/two` } });
    }
    if (pathname === `/api/sewing-projects/${sewingId}/card-photo`) {
      card = request.postDataJSON() as typeof card;
      calls.push({ method: "PUT", path: pathname, body: card });
      return route.fulfill({ json: card });
    }
    if (pathname === `/api/sewing-projects/${sewingId}/entries` && request.method() === "POST") {
      const body = request.postDataJSON() as { notes: string; photoPath?: string };
      calls.push({ method: "POST", path: pathname, body });
      const added = { id: "44444444-4444-4444-8444-444444444444", notes: body.notes, photoPath: body.photoPath ?? null, createdAt: "2026-11-28T18:00:00.000Z", updatedAt: "2026-11-28T18:00:00.000Z" };
      entries = [added, ...entries];
      return route.fulfill({ status: 201, json: added });
    }
    if (pathname === `/api/sewing-projects/${sewingId}`) return route.fulfill({ json: project() });
    if (pathname === "/api/sewing-projects") return route.fulfill({ json: [project()] });
    return route.fulfill({ json: [] });
  });
}

test("a sewing maker adds a note photo and picks the card photo from a note or a fabric", async ({ page }) => {
  const calls: Call[] = [];
  await mockSewing(page, calls);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/sewing/projects/${sewingId}`);

  await expect(page.getByTestId(`img-sewing-note-photo-${sewingNote.id}`)).toBeVisible();
  await page.getByTestId("button-add-sewing-note").click();
  await page.getByTestId("input-sewing-note").fill("Quilted the first block.");
  await page.getByTestId("input-sewing-note-photo").setInputFiles({ name: "block.png", mimeType: "image/png", buffer: Buffer.from("89504e470d0a1a0a", "hex") });
  if (shots) await page.locator(".sewing-journal").screenshot({ path: `${shots}/sewing-note-photo-form-web.png` });
  await page.getByTestId("button-save-sewing-note").click();
  await expect.poll(() => calls.find((call) => call.method === "POST")).toEqual({ method: "POST", path: `/api/sewing-projects/${sewingId}/entries`, body: { notes: "Quilted the first block.", photoPath: `/objects/sewing-notes/${sewingId}/two` } });

  await page.getByTestId(`button-note-menu-${sewingNote.id}`).click();
  await page.getByTestId(`button-card-photo-${sewingNote.id}`).click();
  await expect.poll(() => calls.at(-1)).toEqual({ method: "PUT", path: `/api/sewing-projects/${sewingId}/card-photo`, body: { cardPhotoEntryId: sewingNote.id, cardPhotoFabricId: null } });
  await expect(page.getByTestId(`text-card-photo-${sewingNote.id}`)).toBeVisible();
  if (shots) await page.screenshot({ path: `${shots}/sewing-project-page-web.png` });

  await page.getByTestId(`button-card-fabric-${fabricB}`).click();
  await expect.poll(() => calls.at(-1)).toEqual({ method: "PUT", path: `/api/sewing-projects/${sewingId}/card-photo`, body: { cardPhotoEntryId: null, cardPhotoFabricId: fabricB } });
  await expect(page.getByTestId(`button-card-fabric-${fabricB}`)).toHaveText("Card photo");
  await expect(page.getByTestId(`text-card-photo-${sewingNote.id}`)).toHaveCount(0);
  if (shots) await page.getByTestId("sewing-detail-supplies").screenshot({ path: `${shots}/sewing-fabric-card-web.png` });

  await page.getByTestId(`button-note-menu-${sewingNote.id}`).click();
  await page.getByTestId(`button-card-photo-${sewingNote.id}`).click();
  await page.goto("/sewing/projects");
  await expect(page.getByTestId(`img-card-photo-${sewingId}`)).toBeVisible();
  if (shots) { await page.waitForTimeout(1500); await page.screenshot({ path: `${shots}/sewing-projects-web.png` }); }
});
