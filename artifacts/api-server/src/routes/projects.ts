import { and, desc, eq, gte, ilike, isNotNull, or, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { Router, type IRouter, type Request, type Response } from "express";
import {
  AddProgressBody,
  AddProgressParams,
  AddProgressResponse,
  CreateProjectBody,
  CreateProjectResponse,
  DeleteProjectParams,
  SetProjectCardPhotoBody,
  SetProjectCardPhotoParams,
  SetProjectCardPhotoResponse,
  SetProjectCounterBody,
  SetProjectCounterParams,
  SetProjectCounterResponse,
  SetProjectTotalsBody,
  SetProjectTotalsParams,
  SetProjectTotalsResponse,
  StarProjectParams,
  UnstarProjectParams,
  DeleteProgressParams,
  DeleteProgressPhotoParams,
  GetDashboardResponse,
  GetProjectParams,
  GetProjectResponse,
  GetProjectsQueryParams,
  GetProjectsResponse,
  GetProjectsResponseItem,
  GetProgressPhotoParams,
  RequestProgressPhotoUploadBody,
  RequestProgressPhotoUploadParams,
  RequestProgressPhotoUploadResponse,
  PreviewDesignerWebsiteTitleBody,
  PreviewDesignerWebsiteTitleResponse,
  UpdateProgressBody,
  UpdateProgressParams,
  UpdateProgressResponse,
  UpdateProjectBody,
  UpdateProjectParams,
  UpdateProjectResponse,
} from "@workspace/api-zod";
import {
  db,
  progressEntriesTable,
  projectYarnsTable,
  projectsTable,
  starsTable,
  type ProgressSection,
  type Project,
} from "@workspace/db";
import { requireAuth } from "../middlewares/requireAuth";
import { deleteStoredObject, signedObjectUrl, storageLocation } from "../lib/objectStorage";
import { buildDashboardCharts, progressChartStart } from "../lib/dashboardCharts";
import { averageDaysToFinish, mostUsedYarnBrands } from "../lib/dashboardStats";
import { checkProgressSettings, workOutProgress } from "../lib/progressMethods";
import { recordCraftActivity } from "../lib/craftActivity";
import {
  checkProjectYarns,
  linkProjectYarnsToStash,
  moveOldProjectYarns,
  projectYarnsFor,
  saveProjectYarns,
  StashYarnNotFound,
  suggestSkeinsLeft,
  withdrawSkeinSuggestions,
  type CheckedProjectYarn,
  type ProjectYarnView,
} from "../lib/projectYarns";
import {
  normalizeDesignerPageTitle,
  previewWebsitePageTitle,
  WebsiteTitlePreviewError,
} from "../lib/websiteTitlePreview";

const router: IRouter = Router();
router.use(requireAuth);
router.use(async (_req, res, next) => {
  try {
    await moveOldProjectYarns(getOwnerId(res));
    await linkProjectYarnsToStash(getOwnerId(res));
    next();
  } catch (error) {
    next(error);
  }
});
const allowedPhotoTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maxPhotoSize = 10 * 1024 * 1024;

function dateOnly(value: Date | null | undefined): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

type ProjectStatus = Project["status"];

// Keeps the completed date in step with the status: finishing a project
// fills in today's date unless one is already set, and reopening a
// finished project clears it.
function completedDateChanges(
  current: { status: ProjectStatus; completedAt: string | null },
  nextStatus: ProjectStatus,
): { completedAt?: string | null; completedAtPrecision?: "day" } {
  if (nextStatus === "completed" && !current.completedAt) {
    return { completedAt: today(), completedAtPrecision: "day" };
  }
  if (nextStatus !== "completed" && current.status === "completed") {
    return { completedAt: null };
  }
  return {};
}

function serializeProject(project: Project, starred: boolean, yarns: ProjectYarnView[]) {
  const validated = GetProjectsResponseItem.parse({ ...project, starred, yarns });
  return {
    ...validated,
    designerPageTitle: project.designerPageTitle
      ? normalizeDesignerPageTitle(project.designerPageTitle)
      : null,
    startedAt: project.startedAt,
    targetDate: project.targetDate,
    completedAt: project.completedAt,
  };
}

function getOwnerId(res: Response): string {
  return res.locals.userId as string;
}

async function starredProjectIds(ownerId: string): Promise<Set<string>> {
  const rows = await db
    .select({ projectId: starsTable.projectId })
    .from(starsTable)
    .where(eq(starsTable.userId, ownerId));
  return new Set(rows.map((row) => row.projectId));
}

async function isStarred(ownerId: string, projectId: string): Promise<boolean> {
  const [star] = await db
    .select({ projectId: starsTable.projectId })
    .from(starsTable)
    .where(and(eq(starsTable.userId, ownerId), eq(starsTable.projectId, projectId)));
  return Boolean(star);
}

async function findOwnedProjectId(ownerId: string, projectId: string): Promise<string | null> {
  const [project] = await db
    .select({ id: projectsTable.id })
    .from(projectsTable)
    .where(and(eq(projectsTable.id, projectId), eq(projectsTable.ownerId, ownerId)));
  return project?.id ?? null;
}

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

// Saves the project and its yarn list together. Returns null when the
// response has already been sent (a stash yarn that isn't the maker's).
async function findProjectForProgress(ownerId: string, projectId: string) {
  const [project] = await db
    .select({
      id: projectsTable.id,
      status: projectsTable.status,
      completedAt: projectsTable.completedAt,
      progressMethod: projectsTable.progressMethod,
      progressTotal: projectsTable.progressTotal,
      progressSections: projectsTable.progressSections,
    })
    .from(projectsTable)
    .where(and(eq(projectsTable.id, projectId), eq(projectsTable.ownerId, ownerId)));
  return project ?? null;
}

type ProgressProject = NonNullable<Awaited<ReturnType<typeof findProjectForProgress>>>;

async function findProgressEntry(projectId: string, entryId: string) {
  const [entry] = await db
    .select({ id: progressEntriesTable.id, photoPath: progressEntriesTable.photoPath })
    .from(progressEntriesTable)
    .where(and(eq(progressEntriesTable.id, entryId), eq(progressEntriesTable.projectId, projectId)));
  return entry ?? null;
}

// The newest note, in the order the journal shows them, sets the project's progress.
async function latestProgressEntry(tx: Transaction, projectId: string) {
  const [latest] = await tx
    .select({ id: progressEntriesTable.id, completionPercent: progressEntriesTable.completionPercent })
    .from(progressEntriesTable)
    .where(eq(progressEntriesTable.projectId, projectId))
    .orderBy(desc(progressEntriesTable.createdAt), desc(progressEntriesTable.id))
    .limit(1);
  return latest ?? null;
}

function isProgressPhotoPath(projectId: string, photoPath: string): boolean {
  return new RegExp(`^/objects/progress/${projectId}/[0-9a-f-]{36}$`, "i").test(photoPath);
}

// Moves the project to a note's progress: 100% finishes it, and anything less
// reopens a finished project.
async function setProjectProgress(
  tx: Transaction,
  ownerId: string,
  project: ProgressProject,
  completionPercent: number,
  progressSections?: ProgressSection[],
): Promise<void> {
  const nextStatus: ProjectStatus =
    completionPercent === 100
      ? "completed"
      : project.status === "completed"
        ? "in_progress"
        : project.status;
  await tx
    .update(projectsTable)
    .set({
      completionPercent,
      ...(progressSections ? { progressSections } : {}),
      status: nextStatus,
      ...completedDateChanges(project, nextStatus),
    })
    .where(eq(projectsTable.id, project.id));
  if (nextStatus === "completed" && project.status !== "completed") {
    await suggestSkeinsLeft(tx, ownerId, project.id);
  } else if (nextStatus !== "completed" && project.status === "completed") {
    await withdrawSkeinSuggestions(tx, project.id);
  }
}

async function removeStoredProgressPhoto(req: Request, projectId: string, photoPath: string): Promise<void> {
  const prefix = `/objects/progress/${projectId}/`;
  if (!photoPath.startsWith(prefix)) return;
  try {
    await deleteStoredObject(photoPath.slice("/objects/".length));
  } catch (error) {
    req.log.error({ err: error, projectId, photoPath }, "Could not delete stored progress photo");
  }
}

// A card can only show a photo that is still there, so the card goes back to
// the name tile when its note or the note's photo goes. Leaves updatedAt alone
// so the projects list keeps its order.
async function clearCardPhoto(tx: Transaction | typeof db, projectId: string, entryId: string): Promise<void> {
  await tx
    .update(projectsTable)
    .set({ cardPhotoEntryId: null, updatedAt: sql`${projectsTable.updatedAt}` })
    .where(and(eq(projectsTable.id, projectId), eq(projectsTable.cardPhotoEntryId, entryId)));
}

async function saveWithYarns(
  res: Response,
  ownerId: string,
  yarns: CheckedProjectYarn[] | undefined,
  save: (tx: Transaction) => Promise<{ project: Project; finished: boolean } | undefined>,
): Promise<Project | undefined | null> {
  try {
    return await db.transaction(async (tx) => {
      const saved = await save(tx);
      if (!saved) return undefined;
      if (yarns) await saveProjectYarns(tx, ownerId, saved.project.id, yarns);
      if (saved.finished) await suggestSkeinsLeft(tx, ownerId, saved.project.id);
      return saved.project;
    });
  } catch (error) {
    if (!(error instanceof StashYarnNotFound)) throw error;
    res.status(400).json({ error: "That yarn isn't in your stash any more. Choose it again." });
    return null;
  }
}

router.post("/projects/designer-website-title-preview", async (req, res): Promise<void> => {
  const parsed = PreviewDesignerWebsiteTitleBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Enter a valid designer website link." });
    return;
  }

  try {
    const preview = await previewWebsitePageTitle(parsed.data.websiteUrl);
    res.json(PreviewDesignerWebsiteTitleResponse.parse(preview));
  } catch (error) {
    if (error instanceof WebsiteTitlePreviewError && error.statusCode === 400) {
      res.status(400).json({ error: error.message });
      return;
    }
    req.log.warn({ err: error }, "Could not preview a designer website title");
    res.status(502).json({ error: "Could not load that page title. Check the link and try again." });
  }
});

router.get("/dashboard", async (req, res): Promise<void> => {
  const ownerId = getOwnerId(res);
  const now = new Date();
  const [allProjects, recentProjects, recentProgress, chartProgress] = await Promise.all([
    db
      .select({
        status: projectsTable.status,
        startedAt: projectsTable.startedAt,
        completedAt: projectsTable.completedAt,
      })
      .from(projectsTable)
      .where(eq(projectsTable.ownerId, ownerId)),
    db
      .select()
      .from(projectsTable)
      .where(eq(projectsTable.ownerId, ownerId))
      .orderBy(desc(projectsTable.updatedAt))
      .limit(5),
    db
      .select({
        projectTitle: projectsTable.title,
        projectId: projectsTable.id,
        notes: progressEntriesTable.notes,
        completionPercent: progressEntriesTable.completionPercent,
        createdAt: progressEntriesTable.createdAt,
      })
      .from(progressEntriesTable)
      .innerJoin(
        projectsTable,
        eq(progressEntriesTable.projectId, projectsTable.id),
      )
      .where(eq(projectsTable.ownerId, ownerId))
      .orderBy(desc(progressEntriesTable.createdAt))
      .limit(6),
    db
      .select({ createdAt: progressEntriesTable.createdAt })
      .from(progressEntriesTable)
      .innerJoin(
        projectsTable,
        eq(progressEntriesTable.projectId, projectsTable.id),
      )
      .where(
        and(
          eq(projectsTable.ownerId, ownerId),
          gte(progressEntriesTable.createdAt, progressChartStart(now)),
        ),
      ),
  ]);
  const [starredIds, recentYarns, brandRows] = await Promise.all([
    starredProjectIds(ownerId),
    projectYarnsFor(recentProjects.map((project) => project.id)),
    db
      .select({ projectId: projectYarnsTable.projectId, brand: projectYarnsTable.brand })
      .from(projectYarnsTable)
      .innerJoin(projectsTable, eq(projectYarnsTable.projectId, projectsTable.id))
      .where(eq(projectsTable.ownerId, ownerId)),
  ]);
  const topBrand = mostUsedYarnBrands(brandRows);
  const serializedRecent = recentProjects.map((project) =>
    serializeProject(project, starredIds.has(project.id), recentYarns.get(project.id) ?? []),
  );

  const dashboard = GetDashboardResponse.parse({
    totalProjects: allProjects.length,
    activeProjects: allProjects.filter(
      (project) => project.status === "in_progress",
    ).length,
    completedProjects: allProjects.filter(
      (project) => project.status === "completed",
    ).length,
    recentProjects: serializedRecent,
    recentProgress,
    charts: buildDashboardCharts(
      allProjects,
      chartProgress.map((entry) => entry.createdAt),
      now,
    ),
    mostUsedYarnBrands: topBrand.brands,
    mostUsedYarnBrandProjects: topBrand.projectCount,
    averageDaysToFinish: averageDaysToFinish(allProjects),
  });
  res.json({ ...dashboard, recentProjects: serializedRecent });
  req.log.debug({ ownerId }, "Loaded Mwedi Threads dashboard");
});

router.get("/projects", async (req, res): Promise<void> => {
  const parsedQuery = GetProjectsQueryParams.safeParse(req.query);
  if (!parsedQuery.success) {
    res.status(400).json({ error: "Invalid project filters." });
    return;
  }

  const ownerId = getOwnerId(res);
  const filters = [eq(projectsTable.ownerId, ownerId)];
  const search = parsedQuery.data.search?.trim();
  if (search) {
    filters.push(
      or(
        ilike(projectsTable.title, `%${search}%`),
        ilike(projectsTable.patternName, `%${search}%`),
        ilike(projectsTable.patternDesigner, `%${search}%`),
        ilike(projectsTable.yarn, `%${search}%`),
        sql`exists (select 1 from ${projectYarnsTable} where ${projectYarnsTable.projectId} = ${projectsTable.id} and concat_ws(' ', ${projectYarnsTable.brand}, ${projectYarnsTable.subBrand}, ${projectYarnsTable.color}) ilike ${`%${search}%`})`,
      )!,
    );
  }
  if (parsedQuery.data.status) {
    filters.push(eq(projectsTable.status, parsedQuery.data.status));
  }
  if (parsedQuery.data.craft) {
    filters.push(eq(projectsTable.craft, parsedQuery.data.craft));
  }

  const [rows, starredIds] = await Promise.all([
    db
      .select()
      .from(projectsTable)
      .where(and(...filters))
      .orderBy(desc(projectsTable.updatedAt)),
    starredProjectIds(ownerId),
  ]);
  // The generated query schema turns any value into true, so only the exact
  // text "true" turns the Starred filter on.
  const onlyStarred = req.query.starred === "true";
  const shown = rows.filter((project) => !onlyStarred || starredIds.has(project.id));
  const yarns = await projectYarnsFor(shown.map((project) => project.id));
  res.json(
    shown.map((project) => serializeProject(project, starredIds.has(project.id), yarns.get(project.id) ?? [])),
  );
});

router.post("/projects", async (req, res): Promise<void> => {
  const parsed = CreateProjectBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Check the project details and try again." });
    return;
  }

  const ownerId = getOwnerId(res);
  const { startedAt, targetDate, progressMethod, progressTotal, progressSections, yarns: yarnInputs, ...fields } = parsed.data;
  const yarnsCheck = checkProjectYarns(yarnInputs ?? []);
  if (!yarnsCheck.ok) {
    res.status(400).json({ error: yarnsCheck.error });
    return;
  }
  const progressSettings = checkProgressSettings({
    progressMethod: progressMethod ?? "estimate",
    progressTotal: progressTotal ?? null,
    progressSections: progressSections ?? [],
  });
  if (!progressSettings.ok) {
    res.status(400).json({ error: progressSettings.error });
    return;
  }
  const created = await saveWithYarns(res, ownerId, yarnsCheck.yarns, async (tx) => {
    const [row] = await tx
    .insert(projectsTable)
    .values({
      description: null,
      patternName: null,
      patternDesigner: null,
      designerWebsite: null,
      designerPageTitle: null,
      yarn: null,
      tools: null,
      hookSize: null,
      secondHookSize: null,
      needleSize: null,
      needleType: null,
      needleCableLength: null,
      secondNeedleSize: null,
      secondNeedleType: null,
      secondNeedleCableLength: null,
      status: "planning",
      startedAtPrecision: "day",
      targetDatePrecision: "day",
      completedAt: null,
      completedAtPrecision: "day",
      ...fields,
      ...progressSettings.settings,
      title: fields.title.trim(),
      ownerId,
      startedAt: dateOnly(startedAt),
      targetDate: dateOnly(targetDate),
      ...completedDateChanges(
        { status: "planning", completedAt: null },
        fields.status ?? "planning",
      ),
    })
    .returning();
    return { project: row, finished: row.status === "completed" };
  });
  if (!created) return;
  const yarns = await projectYarnsFor([created.id]);
  res.status(201).json(serializeProject(created, false, yarns.get(created.id) ?? []));
});

router.get("/projects/:projectId", async (req, res): Promise<void> => {
  const params = GetProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid project ID." });
    return;
  }

  const ownerId = getOwnerId(res);
  const [project] = await db
    .select()
    .from(projectsTable)
    .where(
      and(
        eq(projectsTable.id, params.data.projectId),
        eq(projectsTable.ownerId, ownerId),
      ),
    );
  if (!project) {
    res.status(404).json({ error: "Project not found." });
    return;
  }

  const progress = await db
    .select()
    .from(progressEntriesTable)
    .where(eq(progressEntriesTable.projectId, project.id))
    .orderBy(desc(progressEntriesTable.createdAt));
  const [starred, yarns] = await Promise.all([isStarred(ownerId, project.id), projectYarnsFor([project.id])]);
  res.json({
    ...serializeProject(project, starred, yarns.get(project.id) ?? []),
    progress,
  });
});

router.patch("/projects/:projectId", async (req, res): Promise<void> => {
  const params = UpdateProjectParams.safeParse(req.params);
  const parsed = UpdateProjectBody.safeParse(req.body);
  if (!params.success || !parsed.success) {
    res.status(400).json({ error: "Check the project details and try again." });
    return;
  }

  const ownerId = getOwnerId(res);
  const {
    startedAt, targetDate, completedAt, title,
    progressMethod, progressTotal, progressSections, yarns: yarnInputs,
    ...otherChanges
  } = parsed.data;
  const yarnsCheck = yarnInputs !== undefined ? checkProjectYarns(yarnInputs) : undefined;
  if (yarnsCheck && !yarnsCheck.ok) {
    res.status(400).json({ error: yarnsCheck.error });
    return;
  }
  const changes: Partial<Project> & typeof otherChanges = {
    ...otherChanges,
    ...(title !== undefined ? { title: title.trim() } : {}),
    ...(startedAt !== undefined ? { startedAt: dateOnly(startedAt) } : {}),
    ...(targetDate !== undefined ? { targetDate: dateOnly(targetDate) } : {}),
    ...(completedAt !== undefined ? { completedAt: dateOnly(completedAt) } : {}),
  };
  const changesStatus = changes.status !== undefined && completedAt === undefined;
  const changesProgress =
    progressMethod !== undefined || progressTotal !== undefined || progressSections !== undefined;
  if (Object.keys(changes).length === 0 && !changesProgress && !yarnsCheck) {
    res.status(400).json({ error: "Check the project details and try again." });
    return;
  }

  let previousStatus: ProjectStatus;
  // Checking the project first means another maker's project is never
  // written to.
  {
    const [current] = await db
      .select({
        status: projectsTable.status,
        completedAt: projectsTable.completedAt,
        progressMethod: projectsTable.progressMethod,
        progressTotal: projectsTable.progressTotal,
        progressSections: projectsTable.progressSections,
      })
      .from(projectsTable)
      .where(
        and(
          eq(projectsTable.id, params.data.projectId),
          eq(projectsTable.ownerId, ownerId),
        ),
      );
    if (!current) {
      res.status(404).json({ error: "Project not found." });
      return;
    }
    previousStatus = current.status;
    // A completed date sent with the change wins over the automatic one.
    if (changesStatus && changes.status) {
      Object.assign(changes, completedDateChanges(current, changes.status));
    }
    // Switching methods keeps the current percentage until the next note.
    if (changesProgress) {
      const progressSettings = checkProgressSettings({
        progressMethod: progressMethod ?? current.progressMethod,
        progressTotal: progressTotal !== undefined ? progressTotal : current.progressTotal,
        progressSections: progressSections ?? current.progressSections,
      });
      if (!progressSettings.ok) {
        res.status(400).json({ error: progressSettings.error });
        return;
      }
      Object.assign(changes, progressSettings.settings);
    }
  }

  const updated = await saveWithYarns(res, ownerId, yarnsCheck?.yarns, async (tx) => {
    const [row] = Object.keys(changes).length
      ? await tx
        .update(projectsTable)
        .set(changes)
        .where(
          and(
            eq(projectsTable.id, params.data.projectId),
            eq(projectsTable.ownerId, ownerId),
          ),
        )
        .returning()
      : await tx
        .select()
        .from(projectsTable)
        .where(
          and(
            eq(projectsTable.id, params.data.projectId),
            eq(projectsTable.ownerId, ownerId),
          ),
        );
    if (!row) return undefined;
    if (previousStatus === "completed" && row.status !== "completed") {
      await withdrawSkeinSuggestions(tx, row.id);
    }
    return { project: row, finished: previousStatus !== "completed" && row.status === "completed" };
  });
  if (updated === null) return;
  if (!updated) {
    res.status(404).json({ error: "Project not found." });
    return;
  }
  const [starred, yarns] = await Promise.all([isStarred(ownerId, updated.id), projectYarnsFor([updated.id])]);
  res.json(serializeProject(updated, starred, yarns.get(updated.id) ?? []));
});

router.delete("/projects/:projectId", async (req, res): Promise<void> => {
  const params = DeleteProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid project ID." });
    return;
  }

  const ownerId = getOwnerId(res);
  const photos = await db
    .select({ photoPath: progressEntriesTable.photoPath })
    .from(progressEntriesTable)
    .innerJoin(projectsTable, eq(progressEntriesTable.projectId, projectsTable.id))
    .where(
      and(
        eq(progressEntriesTable.projectId, params.data.projectId),
        eq(projectsTable.ownerId, ownerId),
      ),
    );
  const [project] = await db
    .delete(projectsTable)
    .where(
      and(
        eq(projectsTable.id, params.data.projectId),
        eq(projectsTable.ownerId, ownerId),
      ),
    )
    .returning({ id: projectsTable.id });
  if (!project) {
    res.status(404).json({ error: "Project not found." });
    return;
  }

  // The database rows are gone, so the photos can no longer be reached
  // through the app. Removing the stored files is cleanup: a failure is
  // logged and the delete still succeeds.
  const expectedPrefix = `/objects/progress/${project.id}/`;
  for (const photoPath of new Set(
    photos.flatMap(({ photoPath }) => photoPath ? [photoPath] : []),
  )) {
    const objectName = photoPath.slice(expectedPrefix.length);
    if (
      !photoPath.startsWith(expectedPrefix) ||
      !objectName ||
      objectName.includes("/") ||
      objectName.includes("\\")
    ) {
      req.log.error(
        { projectId: project.id, photoPath },
        "Could not delete progress photo because its stored path is invalid",
      );
      continue;
    }

    try {
      await deleteStoredObject(`progress/${project.id}/${objectName}`);
    } catch (error) {
      req.log.error(
        { err: error, projectId: project.id, photoPath },
        "Could not delete stored progress photo",
      );
    }
  }
  res.sendStatus(204);
});

router.put("/projects/:projectId/star", async (req, res): Promise<void> => {
  const params = StarProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid project ID." });
    return;
  }

  const ownerId = getOwnerId(res);
  const projectId = await findOwnedProjectId(ownerId, params.data.projectId);
  if (!projectId) {
    res.status(404).json({ error: "Project not found." });
    return;
  }

  await db
    .insert(starsTable)
    .values({ userId: ownerId, projectId })
    .onConflictDoNothing();
  res.sendStatus(204);
});

// Saves the counter on its own, without touching progress or updatedAt, so
// counting doesn't reorder the projects list.
router.put("/projects/:projectId/counter", async (req, res): Promise<void> => {
  const params = SetProjectCounterParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid project ID." });
    return;
  }
  const body = SetProjectCounterBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "The count must be a whole number from 0 up." });
    return;
  }

  const ownerId = getOwnerId(res);
  const [updated] = await db
    .update(projectsTable)
    .set({ counter: body.data.count, updatedAt: sql`${projectsTable.updatedAt}` })
    .where(and(eq(projectsTable.id, params.data.projectId), eq(projectsTable.ownerId, ownerId)))
    .returning({ count: projectsTable.counter });
  if (!updated) {
    res.status(404).json({ error: "Project not found." });
    return;
  }
  await recordCraftActivity(ownerId, "yarn");
  res.json(SetProjectCounterResponse.parse(updated));
});

// Saves total spend and hours on their own, without touching updatedAt, so the projects
// list keeps its order. Only the fields sent change; null clears one.
router.put("/projects/:projectId/totals", async (req, res): Promise<void> => {
  const params = SetProjectTotalsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid project ID." });
    return;
  }
  const body = SetProjectTotalsBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Enter an amount from 0 up, and hours in half-hour steps." });
    return;
  }

  const ownerId = getOwnerId(res);
  const changes = {
    ...(body.data.totalSpendCents !== undefined ? { totalSpendCents: body.data.totalSpendCents } : {}),
    ...(body.data.hoursSpent !== undefined ? { hoursSpent: body.data.hoursSpent } : {}),
  };
  const [updated] = await db
    .update(projectsTable)
    .set({ ...changes, updatedAt: sql`${projectsTable.updatedAt}` })
    .where(and(eq(projectsTable.id, params.data.projectId), eq(projectsTable.ownerId, ownerId)))
    .returning({ totalSpendCents: projectsTable.totalSpendCents, hoursSpent: projectsTable.hoursSpent });
  if (!updated) {
    res.status(404).json({ error: "Project not found." });
    return;
  }
  res.json(SetProjectTotalsResponse.parse(updated));
});

router.delete("/projects/:projectId/star", async (req, res): Promise<void> => {
  const params = UnstarProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid project ID." });
    return;
  }

  const ownerId = getOwnerId(res);
  const projectId = await findOwnedProjectId(ownerId, params.data.projectId);
  if (!projectId) {
    res.status(404).json({ error: "Project not found." });
    return;
  }

  await db
    .delete(starsTable)
    .where(and(eq(starsTable.userId, ownerId), eq(starsTable.projectId, projectId)));
  res.sendStatus(204);
});

// The maker picks which note photo the card shows; null goes back to the name tile.
router.put("/projects/:projectId/card-photo", async (req, res): Promise<void> => {
  const params = SetProjectCardPhotoParams.safeParse(req.params);
  const body = SetProjectCardPhotoBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Choose a note photo for the card." });
    return;
  }
  const ownerId = getOwnerId(res);
  const projectId = await findOwnedProjectId(ownerId, params.data.projectId);
  if (!projectId) {
    res.status(404).json({ error: "Project not found." });
    return;
  }
  const entryId = body.data.cardPhotoEntryId;
  if (entryId) {
    const [entry] = await db
      .select({ id: progressEntriesTable.id })
      .from(progressEntriesTable)
      .where(and(
        eq(progressEntriesTable.id, entryId),
        eq(progressEntriesTable.projectId, projectId),
        isNotNull(progressEntriesTable.photoPath),
      ));
    if (!entry) {
      res.status(400).json({ error: "Choose a note of this project that has a photo." });
      return;
    }
  }
  await db
    .update(projectsTable)
    .set({ cardPhotoEntryId: entryId, updatedAt: sql`${projectsTable.updatedAt}` })
    .where(and(eq(projectsTable.id, projectId), eq(projectsTable.ownerId, ownerId)));
  res.json(SetProjectCardPhotoResponse.parse({ cardPhotoEntryId: entryId }));
});

router.post(
  "/projects/:projectId/progress-photo-upload",
  async (req, res): Promise<void> => {
    const params = RequestProgressPhotoUploadParams.safeParse(req.params);
    const parsed = RequestProgressPhotoUploadBody.safeParse(req.body);
    if (
      !params.success ||
      !parsed.success ||
      !allowedPhotoTypes.has(parsed.data.contentType) ||
      parsed.data.size > maxPhotoSize
    ) {
      res.status(400).json({ error: "Choose a JPEG, PNG, or WebP photo up to 10 MB." });
      return;
    }

    const ownerId = getOwnerId(res);
    const [project] = await db
      .select({ id: projectsTable.id })
      .from(projectsTable)
      .where(
        and(
          eq(projectsTable.id, params.data.projectId),
          eq(projectsTable.ownerId, ownerId),
        ),
      );
    if (!project) {
      res.status(404).json({ error: "Project not found." });
      return;
    }

    try {
      const relativePath = `progress/${project.id}/${randomUUID()}`;
      const { bucketName, objectName } = storageLocation(relativePath);
      const uploadURL = await signedObjectUrl(bucketName, objectName, "PUT");
      res.json(
        RequestProgressPhotoUploadResponse.parse({
          uploadURL,
          photoPath: `/objects/${relativePath}`,
        }),
      );
    } catch (error) {
      req.log.error({ err: error, projectId: project.id }, "Could not create progress photo upload URL");
      res.status(500).json({ error: "Could not prepare the photo upload." });
    }
  },
);

router.get(
  "/projects/:projectId/progress/:entryId/photo",
  async (req, res): Promise<void> => {
    const params = GetProgressPhotoParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: "Invalid progress photo request." });
      return;
    }

    const ownerId = getOwnerId(res);
    const [entry] = await db
      .select({ photoPath: progressEntriesTable.photoPath })
      .from(progressEntriesTable)
      .innerJoin(projectsTable, eq(progressEntriesTable.projectId, projectsTable.id))
      .where(
        and(
          eq(progressEntriesTable.id, params.data.entryId),
          eq(progressEntriesTable.projectId, params.data.projectId),
          eq(projectsTable.ownerId, ownerId),
        ),
      );
    const expectedPrefix = `/objects/progress/${params.data.projectId}/`;
    if (!entry?.photoPath || !entry.photoPath.startsWith(expectedPrefix)) {
      res.status(404).json({ error: "Progress photo not found." });
      return;
    }

    try {
      const { bucketName, objectName } = storageLocation(entry.photoPath.slice("/objects/".length));
      res.redirect(302, await signedObjectUrl(bucketName, objectName, "GET"));
    } catch (error) {
      req.log.error(
        { err: error, projectId: params.data.projectId, entryId: params.data.entryId },
        "Could not serve progress photo",
      );
      res.status(500).json({ error: "Could not load the progress photo." });
    }
  },
);

router.delete(
  "/projects/:projectId/progress/:entryId/photo",
  async (req, res): Promise<void> => {
    const params = DeleteProgressPhotoParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: "Invalid progress photo request." });
      return;
    }

    const ownerId = getOwnerId(res);
    const [entry] = await db
      .select({ id: progressEntriesTable.id, projectId: progressEntriesTable.projectId })
      .from(progressEntriesTable)
      .innerJoin(projectsTable, eq(progressEntriesTable.projectId, projectsTable.id))
      .where(
        and(
          eq(progressEntriesTable.id, params.data.entryId),
          eq(progressEntriesTable.projectId, params.data.projectId),
          eq(projectsTable.ownerId, ownerId),
        ),
      );
    if (!entry) {
      res.status(404).json({ error: "Progress photo not found." });
      return;
    }

    const [updated] = await db
      .update(progressEntriesTable)
      .set({ photoPath: null })
      .where(
        and(
          eq(progressEntriesTable.id, entry.id),
          eq(progressEntriesTable.projectId, entry.projectId),
        ),
      )
      .returning({ id: progressEntriesTable.id });
    if (!updated) {
      res.status(404).json({ error: "Progress photo not found." });
      return;
    }
    await clearCardPhoto(db, entry.projectId, entry.id);
    res.sendStatus(204);
  },
);

router.post(
  "/projects/:projectId/progress",
  async (req, res): Promise<void> => {
    const params = AddProgressParams.safeParse(req.params);
    const parsed = AddProgressBody.safeParse(req.body);
    if (!params.success || !parsed.success) {
      res.status(400).json({ error: "Check the progress update and try again." });
      return;
    }

    const ownerId = getOwnerId(res);
    const project = await findProjectForProgress(ownerId, params.data.projectId);
    if (!project) {
      res.status(404).json({ error: "Project not found." });
      return;
    }
    const photoPath = parsed.data.photoPath;
    if (photoPath && !isProgressPhotoPath(project.id, photoPath)) {
      res.status(400).json({ error: "The photo must belong to this project." });
      return;
    }

    const progress = workOutProgress(project, parsed.data);
    if (!progress.ok) {
      res.status(400).json({ error: progress.error });
      return;
    }

    const [entry] = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(progressEntriesTable)
        .values({
          projectId: project.id,
          notes: parsed.data.notes.trim(),
          photoPath: parsed.data.photoPath ?? null,
          completionPercent: progress.completionPercent,
          progressValue: progress.progressValue,
        })
        .returning();
      await setProjectProgress(tx, ownerId, project, progress.completionPercent, progress.progressSections);
      return [created];
    });
    await recordCraftActivity(ownerId, "yarn", entry.createdAt);

    const validated = AddProgressResponse.parse(entry);
    res.status(201).json(validated);
  },
);

router.patch(
  "/projects/:projectId/progress/:entryId",
  async (req, res): Promise<void> => {
    const params = UpdateProgressParams.safeParse(req.params);
    const parsed = UpdateProgressBody.safeParse(req.body);
    if (!params.success || !parsed.success || !parsed.data.notes.trim()) {
      res.status(400).json({ error: "Check the progress note and try again." });
      return;
    }

    const ownerId = getOwnerId(res);
    const project = await findProjectForProgress(ownerId, params.data.projectId);
    const entry = project && (await findProgressEntry(project.id, params.data.entryId));
    if (!project || !entry) {
      res.status(404).json({ error: "Progress note not found." });
      return;
    }

    const { photoPath, createdAt } = parsed.data;
    if (photoPath && photoPath !== entry.photoPath && !isProgressPhotoPath(project.id, photoPath)) {
      res.status(400).json({ error: "The photo must belong to this project." });
      return;
    }
    // A day of leeway so a maker ahead of the server's clock can still pick today.
    if (createdAt && createdAt.getTime() > Date.now() + 24 * 60 * 60 * 1000) {
      res.status(400).json({ error: "The date can't be in the future." });
      return;
    }

    // Progress fields are only sent when the maker changed them, so a note
    // written under an older tracking method keeps what it recorded.
    const changesProgress =
      parsed.data.completionPercent !== undefined ||
      parsed.data.progressValue !== undefined ||
      parsed.data.sectionsDone !== undefined;
    const progress = changesProgress ? workOutProgress(project, parsed.data) : null;
    if (progress && !progress.ok) {
      res.status(400).json({ error: progress.error });
      return;
    }

    const updated = await db.transaction(async (tx) => {
      const before = await latestProgressEntry(tx, project.id);
      const [row] = await tx
        .update(progressEntriesTable)
        .set({
          notes: parsed.data.notes.trim(),
          ...(photoPath !== undefined ? { photoPath } : {}),
          ...(createdAt ? { createdAt } : {}),
          ...(progress?.ok
            ? { completionPercent: progress.completionPercent, progressValue: progress.progressValue }
            : {}),
        })
        .where(eq(progressEntriesTable.id, entry.id))
        .returning();
      if (photoPath === null) await clearCardPhoto(tx, project.id, entry.id);
      const after = await latestProgressEntry(tx, project.id);
      const sections = progress?.ok && after?.id === entry.id ? progress.progressSections : undefined;
      if (before?.id !== after?.id || before?.completionPercent !== after?.completionPercent || sections) {
        await setProjectProgress(tx, ownerId, project, after?.completionPercent ?? 0, sections);
      }
      return row;
    });

    if (photoPath !== undefined && entry.photoPath && photoPath !== entry.photoPath) {
      await removeStoredProgressPhoto(req, project.id, entry.photoPath);
    }
    res.json(UpdateProgressResponse.parse(updated));
  },
);

router.delete(
  "/projects/:projectId/progress/:entryId",
  async (req, res): Promise<void> => {
    const params = DeleteProgressParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: "Invalid progress note request." });
      return;
    }

    const ownerId = getOwnerId(res);
    const project = await findProjectForProgress(ownerId, params.data.projectId);
    const entry = project && (await findProgressEntry(project.id, params.data.entryId));
    if (!project || !entry) {
      res.status(404).json({ error: "Progress note not found." });
      return;
    }

    await db.transaction(async (tx) => {
      const before = await latestProgressEntry(tx, project.id);
      await tx.delete(progressEntriesTable).where(eq(progressEntriesTable.id, entry.id));
      await clearCardPhoto(tx, project.id, entry.id);
      const after = await latestProgressEntry(tx, project.id);
      if (before?.id !== after?.id) {
        await setProjectProgress(tx, ownerId, project, after?.completionPercent ?? 0);
      }
    });

    if (entry.photoPath) {
      await removeStoredProgressPhoto(req, project.id, entry.photoPath);
    }
    res.sendStatus(204);
  },
);

export default router;
