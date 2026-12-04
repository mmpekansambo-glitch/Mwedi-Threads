import { and, asc, desc, eq, ilike, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { Router, type IRouter, type Request, type Response } from "express";
import {
  AddSewingProjectEntryBody,
  AddSewingProjectEntryParams,
  CreateSewingProjectBody,
  DeleteSewingProjectEntryParams,
  DeleteSewingProjectParams,
  GetSewingEntryPhotoParams,
  GetSewingOverviewResponse,
  GetSewingProjectParams,
  GetSewingProjectResponse,
  GetSewingProjectsQueryParams,
  RequestSewingEntryPhotoUploadBody,
  RequestSewingEntryPhotoUploadParams,
  RequestSewingEntryPhotoUploadResponse,
  SetSewingProjectCardPhotoBody,
  SetSewingProjectCardPhotoParams,
  SetSewingProjectCardPhotoResponse,
  SetSewingProjectTotalsBody,
  SetSewingProjectTotalsParams,
  SetSewingProjectTotalsResponse,
  UpdateSewingProjectBody,
  UpdateSewingProjectEntryBody,
  UpdateSewingProjectEntryParams,
  UpdateSewingProjectParams,
} from "@workspace/api-zod";
import {
  db,
  sewingProjectEntriesTable,
  sewingProjectFabricsTable,
  sewingProjectMachineSettingsTable,
  sewingProjectToolsTable,
  sewingPatternsTable,
  sewingPresserFootEnum,
  sewingProjectsTable,
  sewingStitchEnum,
  sewingToolsTable,
  stashFabricsTable,
  type SewingProject,
  type SewingProjectEntry,
} from "@workspace/db";
import { requireAuth } from "../middlewares/requireAuth";
import { deleteStoredObject, signedObjectUrl, storageLocation } from "../lib/objectStorage";
import { recordCraftActivity } from "../lib/craftActivity";
import { checkFabricLinks, checkMachineSettings, checkToolIds, fabricTypeCounts, sewingStages, stashLength, statusChanges, type MachineSetting } from "../lib/sewingProjects";
import { serializeFabric } from "./fabricStash";
import { serializeTool } from "./sewingTools";
import { findOrAddPattern, moveTypedPatterns } from "../lib/sewingPatterns";

const router: IRouter = Router();

function getOwnerId(res: Response): string {
  return res.locals.userId as string;
}

function tidyText(value: string | null | undefined): string | null {
  return value?.trim() || null;
}

const allowedPhotoTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maxPhotoSize = 10 * 1024 * 1024;

// Note photos live under sewing-notes/<project id>/, so a note can only use a
// photo uploaded for its own project.
function isNotePhotoPath(projectId: string, photoPath: string): boolean {
  return new RegExp(`^/objects/sewing-notes/${projectId}/[0-9a-f-]{36}$`, "i").test(photoPath);
}

async function removeStoredNotePhoto(req: Request, projectId: string, photoPath: string): Promise<void> {
  if (!photoPath.startsWith(`/objects/sewing-notes/${projectId}/`)) return;
  try {
    await deleteStoredObject(photoPath.slice("/objects/".length));
  } catch (error) {
    req.log.error({ err: error, projectId, photoPath }, "Could not delete stored sewing note photo");
  }
}

function serializeEntry(entry: SewingProjectEntry) {
  const { projectId: _projectId, ...rest } = entry;
  return rest;
}

// A day of leeway so a maker ahead of the server's clock can still pick today.
function inFuture(date: Date | undefined): boolean {
  return !!date && date.getTime() > Date.now() + 24 * 60 * 60 * 1000;
}

// Adds each project's stash fabric, tools, machine settings and notes, in the order the maker
// listed them (notes newest first).
async function withFabrics(projects: SewingProject[]) {
  const ids = projects.map((project) => project.id);
  const patternIds = [...new Set(projects.map((project) => project.patternId).filter((id): id is string => !!id))];
  const patterns = patternIds.length
    ? await db
        .select({ id: sewingPatternsTable.id, name: sewingPatternsTable.name, designer: sewingPatternsTable.designer })
        .from(sewingPatternsTable)
        .where(inArray(sewingPatternsTable.id, patternIds))
    : [];
  const entries = ids.length
    ? await db
        .select()
        .from(sewingProjectEntriesTable)
        .where(inArray(sewingProjectEntriesTable.projectId, ids))
        .orderBy(desc(sewingProjectEntriesTable.createdAt))
    : [];
  const tools = ids.length
    ? await db
        .select({ projectId: sewingProjectToolsTable.projectId, tool: sewingToolsTable })
        .from(sewingProjectToolsTable)
        .innerJoin(sewingToolsTable, eq(sewingToolsTable.id, sewingProjectToolsTable.sewingToolId))
        .where(inArray(sewingProjectToolsTable.projectId, ids))
        .orderBy(asc(sewingProjectToolsTable.position))
    : [];
  const settings = ids.length
    ? await db
        .select()
        .from(sewingProjectMachineSettingsTable)
        .where(inArray(sewingProjectMachineSettingsTable.projectId, ids))
        .orderBy(asc(sewingProjectMachineSettingsTable.position))
    : [];
  const links = ids.length
    ? await db
        .select({ link: sewingProjectFabricsTable, fabric: stashFabricsTable })
        .from(sewingProjectFabricsTable)
        .innerJoin(stashFabricsTable, eq(stashFabricsTable.id, sewingProjectFabricsTable.stashFabricId))
        .where(inArray(sewingProjectFabricsTable.projectId, ids))
        .orderBy(asc(sewingProjectFabricsTable.position))
    : [];
  return projects.map((project) => {
    const { ownerId: _ownerId, ...rest } = project;
    // A linked pattern's name and designer come from the pattern stash.
    const pattern = patterns.find((item) => item.id === project.patternId);
    const projectEntries = entries.filter((entry) => entry.projectId === project.id);
    const projectLinks = links.filter(({ link }) => link.projectId === project.id);
    // Only a choice that still has a photo counts; otherwise the card shows
    // the first fabric's print, as before the maker picked.
    const cardEntry = projectEntries.find((entry) => entry.id === project.cardPhotoEntryId && entry.photoPath);
    const cardFabric = projectLinks.find(({ fabric }) => fabric.id === project.cardPhotoFabricId && fabric.photoPaths.length > 0);
    const parsed = GetSewingProjectResponse.parse({
      ...rest,
      patternName: pattern ? pattern.name : project.patternName,
      patternDesigner: pattern ? pattern.designer : project.patternDesigner,
      fabrics: projectLinks
        .map(({ link, fabric }) => ({
          stashFabricId: link.stashFabricId,
          amountUsed: link.amountUsed,
          fabric: serializeFabric(fabric),
        })),
      tools: tools.filter((row) => row.projectId === project.id).map((row) => serializeTool(row.tool)),
      machineSettings: settings
        .filter((setting) => setting.projectId === project.id)
        .map(({ id: _id, projectId: _projectId, position: _position, ...setting }) => setting),
      entries: projectEntries.map(serializeEntry),
      cardPhotoEntryId: cardEntry?.id ?? null,
      cardPhotoFabricId: cardEntry ? null : cardFabric?.fabric.id ?? null,
    });
    // The schema reads dates as Date; send the plain YYYY-MM-DD date back.
    return { ...parsed, completedAt: project.completedAt };
  });
}

type LinksResult = { ok: true; links: { stashFabricId: string; amountUsed: number | null }[] } | { ok: false; error: string };

// A project can only use fabric from its owner's own stash.
async function checkLinks(ownerId: string, sent: { stashFabricId: string; amountUsed?: number | null }[]): Promise<LinksResult> {
  const checked = checkFabricLinks(sent);
  if (!checked.ok || checked.links.length === 0) return checked;
  const owned = await db
    .select({ id: stashFabricsTable.id })
    .from(stashFabricsTable)
    .where(and(
      eq(stashFabricsTable.ownerId, ownerId),
      inArray(stashFabricsTable.id, checked.links.map((link) => link.stashFabricId)),
    ));
  if (owned.length !== checked.links.length) return { ok: false, error: "Choose fabric from your stash." };
  return checked;
}

type ToolsResult = { ok: true; ids: string[] } | { ok: false; error: string };

// A project can only list tools from its owner's own Sewing room.
async function checkTools(ownerId: string, sent: string[]): Promise<ToolsResult> {
  const checked = checkToolIds(sent);
  if (!checked.ok || checked.ids.length === 0) return checked;
  const owned = await db
    .select({ id: sewingToolsTable.id })
    .from(sewingToolsTable)
    .where(and(eq(sewingToolsTable.ownerId, ownerId), inArray(sewingToolsTable.id, checked.ids)));
  if (owned.length !== checked.ids.length) return { ok: false, error: "Choose tools from your Sewing room." };
  return checked;
}

async function saveTools(projectId: string, toolIds: string[]) {
  await db.delete(sewingProjectToolsTable).where(eq(sewingProjectToolsTable.projectId, projectId));
  if (toolIds.length) {
    await db
      .insert(sewingProjectToolsTable)
      .values(toolIds.map((sewingToolId, position) => ({ projectId, sewingToolId, position })));
  }
}

type MachineSettings = MachineSetting<
  (typeof sewingStitchEnum.enumValues)[number],
  (typeof sewingPresserFootEnum.enumValues)[number]
>[];

async function saveMachineSettings(projectId: string, sets: MachineSettings) {
  await db.delete(sewingProjectMachineSettingsTable).where(eq(sewingProjectMachineSettingsTable.projectId, projectId));
  if (sets.length) {
    await db
      .insert(sewingProjectMachineSettingsTable)
      .values(sets.map((set, position) => ({ ...set, projectId, position })));
  }
}

async function saveLinks(projectId: string, links: { stashFabricId: string; amountUsed: number | null }[]) {
  await db.delete(sewingProjectFabricsTable).where(eq(sewingProjectFabricsTable.projectId, projectId));
  if (links.length) {
    await db
      .insert(sewingProjectFabricsTable)
      .values(links.map((link, position) => ({ ...link, projectId, position })));
  }
}

type PatternChoice = { patternId?: string | null; patternName?: string | null; patternDesigner?: string | null };
type PatternResult = { ok: true; patternId: string | null | undefined } | { ok: false; error: string };

// Works out which stash pattern a project uses. A patternId must be one of
// the maker's own; a typed name without an id is found in the stash or added
// to it. undefined keeps the project's pattern as it is.
async function choosePattern(ownerId: string, sent: PatternChoice): Promise<PatternResult> {
  if (sent.patternId) {
    const [own] = await db
      .select({ id: sewingPatternsTable.id })
      .from(sewingPatternsTable)
      .where(and(eq(sewingPatternsTable.id, sent.patternId), eq(sewingPatternsTable.ownerId, ownerId)));
    return own ? { ok: true, patternId: own.id } : { ok: false, error: "Choose a pattern from your pattern stash." };
  }
  if (sent.patternId === undefined && sent.patternName === undefined) return { ok: true, patternId: undefined };
  const name = sent.patternName?.trim();
  if (!name) return { ok: true, patternId: null };
  return { ok: true, patternId: await findOrAddPattern(ownerId, name, sent.patternDesigner ?? null) };
}

async function findOwn(ownerId: string, projectId: string) {
  const [project] = await db
    .select()
    .from(sewingProjectsTable)
    .where(and(eq(sewingProjectsTable.id, projectId), eq(sewingProjectsTable.ownerId, ownerId)));
  return project;
}

router.get("/sewing-projects", requireAuth, async (req, res): Promise<void> => {
  const parsed = GetSewingProjectsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid sewing project filters." });
    return;
  }

  const ownerId = getOwnerId(res);
  await moveTypedPatterns(ownerId);
  const filters = [eq(sewingProjectsTable.ownerId, ownerId)];
  const search = parsed.data.search?.trim();
  if (search) {
    const matchingPatterns = db
      .select({ id: sewingPatternsTable.id })
      .from(sewingPatternsTable)
      .where(and(
        eq(sewingPatternsTable.ownerId, ownerId),
        or(ilike(sewingPatternsTable.name, `%${search}%`), ilike(sewingPatternsTable.designer, `%${search}%`)),
      ));
    filters.push(or(
      ilike(sewingProjectsTable.title, `%${search}%`),
      inArray(sewingProjectsTable.patternId, matchingPatterns),
      ilike(sewingProjectsTable.sizeMade, `%${search}%`),
    )!);
  }
  if (parsed.data.status) filters.push(eq(sewingProjectsTable.status, parsed.data.status));

  const projects = await db
    .select()
    .from(sewingProjectsTable)
    .where(and(...filters))
    .orderBy(desc(sewingProjectsTable.updatedAt));
  res.json(await withFabrics(projects));
});

router.post("/sewing-projects", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateSewingProjectBody.safeParse(req.body);
  if (!parsed.success || !parsed.data.title.trim()) {
    res.status(400).json({ error: "Check the project details and try again." });
    return;
  }

  const ownerId = getOwnerId(res);
  const links = await checkLinks(ownerId, parsed.data.fabrics ?? []);
  if (!links.ok) {
    res.status(400).json({ error: links.error });
    return;
  }
  const tools = await checkTools(ownerId, parsed.data.toolIds ?? []);
  if (!tools.ok) {
    res.status(400).json({ error: tools.error });
    return;
  }
  const settings = checkMachineSettings(parsed.data.machineSettings ?? []);
  if (!settings.ok) {
    res.status(400).json({ error: settings.error });
    return;
  }
  const pattern = await choosePattern(ownerId, parsed.data);
  if (!pattern.ok) {
    res.status(400).json({ error: pattern.error });
    return;
  }

  const status = parsed.data.status ?? "planning";
  const [created] = await db
    .insert(sewingProjectsTable)
    .values({
      ownerId,
      title: parsed.data.title.trim(),
      status,
      stage: parsed.data.stage ?? "prep",
      patternId: pattern.patternId ?? null,
      sizeMade: tidyText(parsed.data.sizeMade),
      fitChanges: tidyText(parsed.data.fitChanges),
      needleType: parsed.data.needleType ?? null,
      needleSize: parsed.data.needleSize ?? null,
      threadColor: parsed.data.threadColor ?? null,
      notes: tidyText(parsed.data.notes),
      ...statusChanges({ status: "planning", completedAt: null }, status),
    })
    .returning();
  await saveLinks(created!.id, links.links);
  await saveTools(created!.id, tools.ids);
  await saveMachineSettings(created!.id, settings.sets);
  res.status(201).json((await withFabrics([created!]))[0]);
});

router.get("/sewing-projects/:sewingProjectId", requireAuth, async (req, res): Promise<void> => {
  const params = GetSewingProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid project ID." });
    return;
  }
  await moveTypedPatterns(getOwnerId(res));
  const project = await findOwn(getOwnerId(res), params.data.sewingProjectId);
  if (!project) {
    res.status(404).json({ error: "Project not found." });
    return;
  }
  res.json((await withFabrics([project]))[0]);
});

router.patch("/sewing-projects/:sewingProjectId", requireAuth, async (req, res): Promise<void> => {
  const params = UpdateSewingProjectParams.safeParse(req.params);
  const parsed = UpdateSewingProjectBody.safeParse(req.body);
  if (!params.success || !parsed.success || Object.keys(parsed.data).length === 0 || parsed.data.title?.trim() === "") {
    res.status(400).json({ error: "Check the project details and try again." });
    return;
  }

  const ownerId = getOwnerId(res);
  const current = await findOwn(ownerId, params.data.sewingProjectId);
  if (!current) {
    res.status(404).json({ error: "Project not found." });
    return;
  }
  const changes = parsed.data;
  const links = changes.fabrics ? await checkLinks(ownerId, changes.fabrics) : undefined;
  if (links && !links.ok) {
    res.status(400).json({ error: links.error });
    return;
  }
  const tools = changes.toolIds ? await checkTools(ownerId, changes.toolIds) : undefined;
  if (tools && !tools.ok) {
    res.status(400).json({ error: tools.error });
    return;
  }
  const settings = changes.machineSettings ? checkMachineSettings(changes.machineSettings) : undefined;
  if (settings && !settings.ok) {
    res.status(400).json({ error: settings.error });
    return;
  }
  const pattern = await choosePattern(ownerId, changes);
  if (!pattern.ok) {
    res.status(400).json({ error: pattern.error });
    return;
  }

  const text = (value: string | null | undefined, existing: string | null) =>
    value !== undefined ? tidyText(value) : existing;
  const [updated] = await db
    .update(sewingProjectsTable)
    .set({
      title: changes.title?.trim() ?? current.title,
      status: changes.status ?? current.status,
      stage: changes.stage ?? current.stage,
      ...(pattern.patternId !== undefined ? { patternId: pattern.patternId, patternName: null, patternDesigner: null } : {}),
      sizeMade: text(changes.sizeMade, current.sizeMade),
      fitChanges: text(changes.fitChanges, current.fitChanges),
      needleType: changes.needleType !== undefined ? changes.needleType : current.needleType,
      needleSize: changes.needleSize !== undefined ? changes.needleSize : current.needleSize,
      threadColor: changes.threadColor !== undefined ? changes.threadColor : current.threadColor,
      notes: text(changes.notes, current.notes),
      ...statusChanges(current, changes.status),
    })
    .where(and(eq(sewingProjectsTable.id, current.id), eq(sewingProjectsTable.ownerId, ownerId)))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Project not found." });
    return;
  }
  if (links?.ok) await saveLinks(updated.id, links.links);
  if (tools?.ok) await saveTools(updated.id, tools.ids);
  if (settings?.ok) await saveMachineSettings(updated.id, settings.sets);
  res.json((await withFabrics([updated]))[0]);
});

router.delete("/sewing-projects/:sewingProjectId", requireAuth, async (req, res): Promise<void> => {
  const params = DeleteSewingProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid project ID." });
    return;
  }
  const project = await findOwn(getOwnerId(res), params.data.sewingProjectId);
  if (!project) {
    res.status(404).json({ error: "Project not found." });
    return;
  }
  const photos = await db
    .select({ photoPath: sewingProjectEntriesTable.photoPath })
    .from(sewingProjectEntriesTable)
    .where(and(eq(sewingProjectEntriesTable.projectId, project.id), isNotNull(sewingProjectEntriesTable.photoPath)));
  const [deleted] = await db
    .delete(sewingProjectsTable)
    .where(and(eq(sewingProjectsTable.id, project.id), eq(sewingProjectsTable.ownerId, getOwnerId(res))))
    .returning({ id: sewingProjectsTable.id });
  if (!deleted) {
    res.status(404).json({ error: "Project not found." });
    return;
  }
  // The notes are gone, so their photos can no longer be reached.
  for (const { photoPath } of photos) if (photoPath) await removeStoredNotePhoto(req, project.id, photoPath);
  res.sendStatus(204);
});

// Saves total spend and hours on their own, without touching updatedAt, so the projects
// list keeps its order. Only the fields sent change; null clears one.
router.put("/sewing-projects/:sewingProjectId/totals", requireAuth, async (req, res): Promise<void> => {
  const params = SetSewingProjectTotalsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid project ID." });
    return;
  }
  const body = SetSewingProjectTotalsBody.safeParse(req.body);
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
    .update(sewingProjectsTable)
    .set({ ...changes, updatedAt: sql`${sewingProjectsTable.updatedAt}` })
    .where(and(eq(sewingProjectsTable.id, params.data.sewingProjectId), eq(sewingProjectsTable.ownerId, ownerId)))
    .returning({ totalSpendCents: sewingProjectsTable.totalSpendCents, hoursSpent: sewingProjectsTable.hoursSpent });
  if (!updated) {
    res.status(404).json({ error: "Project not found." });
    return;
  }
  res.json(SetSewingProjectTotalsResponse.parse(updated));
});

router.post("/sewing-projects/:sewingProjectId/entries", requireAuth, async (req, res): Promise<void> => {
  const params = AddSewingProjectEntryParams.safeParse(req.params);
  const parsed = AddSewingProjectEntryBody.safeParse(req.body);
  const notes = parsed.success ? parsed.data.notes.trim() : "";
  if (!params.success || !parsed.success || !notes) {
    res.status(400).json({ error: "Write a note first." });
    return;
  }
  if (inFuture(parsed.data.createdAt)) {
    res.status(400).json({ error: "The date can't be in the future." });
    return;
  }
  const project = await findOwn(getOwnerId(res), params.data.sewingProjectId);
  if (!project) {
    res.status(404).json({ error: "Project not found." });
    return;
  }
  const photoPath = parsed.data.photoPath ?? null;
  if (photoPath && !isNotePhotoPath(project.id, photoPath)) {
    res.status(400).json({ error: "The photo must belong to this project." });
    return;
  }
  const [entry] = await db
    .insert(sewingProjectEntriesTable)
    .values({ projectId: project.id, notes, photoPath, ...(parsed.data.createdAt ? { createdAt: parsed.data.createdAt } : {}) })
    .returning();
  await recordCraftActivity(getOwnerId(res), "sewing", entry.createdAt);
  res.status(201).json(serializeEntry(entry));
});

async function findOwnEntry(ownerId: string, projectId: string, entryId: string) {
  const project = await findOwn(ownerId, projectId);
  if (!project) return undefined;
  const [entry] = await db
    .select()
    .from(sewingProjectEntriesTable)
    .where(and(eq(sewingProjectEntriesTable.id, entryId), eq(sewingProjectEntriesTable.projectId, project.id)));
  return entry;
}

router.patch("/sewing-projects/:sewingProjectId/entries/:entryId", requireAuth, async (req, res): Promise<void> => {
  const params = UpdateSewingProjectEntryParams.safeParse(req.params);
  const parsed = UpdateSewingProjectEntryBody.safeParse(req.body);
  const notes = parsed.success ? parsed.data.notes.trim() : "";
  if (!params.success || !parsed.success || !notes) {
    res.status(400).json({ error: "Write a note first." });
    return;
  }
  if (inFuture(parsed.data.createdAt)) {
    res.status(400).json({ error: "The date can't be in the future." });
    return;
  }
  const entry = await findOwnEntry(getOwnerId(res), params.data.sewingProjectId, params.data.entryId);
  if (!entry) {
    res.status(404).json({ error: "Note not found." });
    return;
  }
  // Left out keeps the photo, null removes it, and a new path replaces it.
  const { photoPath } = parsed.data;
  if (photoPath && photoPath !== entry.photoPath && !isNotePhotoPath(entry.projectId, photoPath)) {
    res.status(400).json({ error: "The photo must belong to this project." });
    return;
  }
  const [updated] = await db
    .update(sewingProjectEntriesTable)
    .set({
      notes,
      ...(photoPath !== undefined ? { photoPath } : {}),
      ...(parsed.data.createdAt ? { createdAt: parsed.data.createdAt } : {}),
    })
    .where(eq(sewingProjectEntriesTable.id, entry.id))
    .returning();
  if (photoPath !== undefined && entry.photoPath && photoPath !== entry.photoPath) {
    await removeStoredNotePhoto(req, entry.projectId, entry.photoPath);
  }
  res.json(serializeEntry(updated));
});

router.delete("/sewing-projects/:sewingProjectId/entries/:entryId", requireAuth, async (req, res): Promise<void> => {
  const params = DeleteSewingProjectEntryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid note ID." });
    return;
  }
  const entry = await findOwnEntry(getOwnerId(res), params.data.sewingProjectId, params.data.entryId);
  if (!entry) {
    res.status(404).json({ error: "Note not found." });
    return;
  }
  await db.delete(sewingProjectEntriesTable).where(eq(sewingProjectEntriesTable.id, entry.id));
  if (entry.photoPath) await removeStoredNotePhoto(req, entry.projectId, entry.photoPath);
  res.sendStatus(204);
});

router.post("/sewing-projects/:sewingProjectId/entry-photo-upload", requireAuth, async (req, res): Promise<void> => {
  const params = RequestSewingEntryPhotoUploadParams.safeParse(req.params);
  const parsed = RequestSewingEntryPhotoUploadBody.safeParse(req.body);
  if (!params.success || !parsed.success || !allowedPhotoTypes.has(parsed.data.contentType) || parsed.data.size > maxPhotoSize) {
    res.status(400).json({ error: "Choose a JPEG, PNG, or WebP photo up to 10 MB." });
    return;
  }
  const project = await findOwn(getOwnerId(res), params.data.sewingProjectId);
  if (!project) {
    res.status(404).json({ error: "Project not found." });
    return;
  }
  try {
    const relativePath = `sewing-notes/${project.id}/${randomUUID()}`;
    const { bucketName, objectName } = storageLocation(relativePath);
    const uploadURL = await signedObjectUrl(bucketName, objectName, "PUT");
    res.json(RequestSewingEntryPhotoUploadResponse.parse({ uploadURL, photoPath: `/objects/${relativePath}` }));
  } catch (error) {
    req.log.error({ err: error, projectId: project.id }, "Could not create sewing note photo upload URL");
    res.status(500).json({ error: "Could not prepare the photo upload." });
  }
});

router.get("/sewing-projects/:sewingProjectId/entries/:entryId/photo", requireAuth, async (req, res): Promise<void> => {
  const params = GetSewingEntryPhotoParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid note photo request." });
    return;
  }
  const entry = await findOwnEntry(getOwnerId(res), params.data.sewingProjectId, params.data.entryId);
  if (!entry?.photoPath || !isNotePhotoPath(entry.projectId, entry.photoPath)) {
    res.status(404).json({ error: "Note photo not found." });
    return;
  }
  try {
    const { bucketName, objectName } = storageLocation(entry.photoPath.slice("/objects/".length));
    res.redirect(302, await signedObjectUrl(bucketName, objectName, "GET"));
  } catch (error) {
    req.log.error({ err: error, entryId: entry.id }, "Could not serve sewing note photo");
    res.status(500).json({ error: "Could not load the note photo." });
  }
});

// The maker picks what the card shows: one of the project's note photos or
// one of its fabrics' prints. Sending both as null goes back to the first
// fabric's print. Leaves updatedAt alone so the projects list keeps its order.
router.put("/sewing-projects/:sewingProjectId/card-photo", requireAuth, async (req, res): Promise<void> => {
  const params = SetSewingProjectCardPhotoParams.safeParse(req.params);
  const body = SetSewingProjectCardPhotoBody.safeParse(req.body);
  if (!params.success || !body.success || (body.data.cardPhotoEntryId && body.data.cardPhotoFabricId)) {
    res.status(400).json({ error: "Choose one photo for the card." });
    return;
  }
  const ownerId = getOwnerId(res);
  const project = await findOwn(ownerId, params.data.sewingProjectId);
  if (!project) {
    res.status(404).json({ error: "Project not found." });
    return;
  }
  const { cardPhotoEntryId, cardPhotoFabricId } = body.data;
  if (cardPhotoEntryId) {
    const [entry] = await db
      .select({ id: sewingProjectEntriesTable.id })
      .from(sewingProjectEntriesTable)
      .where(and(
        eq(sewingProjectEntriesTable.id, cardPhotoEntryId),
        eq(sewingProjectEntriesTable.projectId, project.id),
        isNotNull(sewingProjectEntriesTable.photoPath),
      ));
    if (!entry) {
      res.status(400).json({ error: "Choose a note of this project that has a photo." });
      return;
    }
  }
  if (cardPhotoFabricId) {
    const [link] = await db
      .select({ id: sewingProjectFabricsTable.id })
      .from(sewingProjectFabricsTable)
      .where(and(
        eq(sewingProjectFabricsTable.projectId, project.id),
        eq(sewingProjectFabricsTable.stashFabricId, cardPhotoFabricId),
      ));
    if (!link) {
      res.status(400).json({ error: "Choose a fabric this project uses." });
      return;
    }
  }
  await db
    .update(sewingProjectsTable)
    .set({ cardPhotoEntryId, cardPhotoFabricId, updatedAt: sql`${sewingProjectsTable.updatedAt}` })
    .where(and(eq(sewingProjectsTable.id, project.id), eq(sewingProjectsTable.ownerId, ownerId)));
  res.json(SetSewingProjectCardPhotoResponse.parse({ cardPhotoEntryId, cardPhotoFabricId }));
});

router.get("/sewing-overview", requireAuth, async (_req, res): Promise<void> => {
  const ownerId = getOwnerId(res);
  await moveTypedPatterns(ownerId);
  const [projects, pieces] = await Promise.all([
    db
      .select()
      .from(sewingProjectsTable)
      .where(eq(sewingProjectsTable.ownerId, ownerId))
      .orderBy(desc(sewingProjectsTable.updatedAt)),
    db
      .select({ unit: stashFabricsTable.unit, amount: stashFabricsTable.amount, amountLeft: stashFabricsTable.amountLeft, fabricType: stashFabricsTable.fabricType })
      .from(stashFabricsTable)
      // Fabric in the Archive is used up, so it's left out of the stash counts.
      .where(and(eq(stashFabricsTable.ownerId, ownerId), isNull(stashFabricsTable.archivedAt))),
  ]);
  const inProgress = projects.filter((project) => project.status === "in_progress");
  // The stash length is what's still there.
  const { length, unit } = stashLength(pieces.map((piece) => ({ ...piece, amount: piece.amountLeft ?? piece.amount })));
  res.json(GetSewingOverviewResponse.parse({
    inProgress: inProgress.length,
    finished: projects.filter((project) => project.status === "completed").length,
    fabricPieces: pieces.length,
    fabricLength: length,
    fabricUnit: unit,
    stages: sewingStages.map((stage) => ({
      stage,
      count: inProgress.filter((project) => project.stage === stage).length,
    })),
    fabricTypes: fabricTypeCounts(pieces),
    recentProjects: await withFabrics(projects.slice(0, 4)),
  }));
});

export default router;
