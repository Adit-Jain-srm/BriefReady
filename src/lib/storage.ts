import { z } from "zod";
import { analysisResultSchema, intakeSchema } from "@/core/domain/schemas";
import { documentsSchema, type EvidenceFile } from "@/core/evidence/sources";
import { restoreReplyEvidence } from "@/core/evidence/corpus";

export const DRAFT_KEY_V1 = "briefready:draft:v1";
export const DRAFT_KEY_V2 = "briefready:draft:v2";
/** sessionStorage key written by landing ceremony → consumed once on /app hydrate */
export const CEREMONY_REQUEST_KEY = "briefready:ceremony:request";

export const workspaceStageSchema = z.enum([
  "analyse",
  "protect",
  "resolve",
  "brief",
]);

export type WorkspaceStage = z.infer<typeof workspaceStageSchema>;

export const scopeSnapshotSchema = z.object({
  hash: z.string().min(1),
  createdAt: z.string().min(1),
  claimKeys: z.array(z.string()),
});

export type ScopeSnapshot = z.infer<typeof scopeSnapshotSchema>;

const draftAcceptanceSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  description: z.string(),
  status: z.enum(["proposed", "confirmed", "rejected"]),
  requirement_ids: z.array(z.string()),
  evidence_quotes: z.array(z.string()),
});

const draftWorkPackSchema = z.object({
  tasks: z.array(
    z.object({
      id: z.string().min(1),
      title: z.string(),
      requirement_ids: z.array(z.string()),
      evidence_quotes: z.array(z.string()),
    }),
  ),
});

export const draftV2Schema = z.object({
  version: z.literal(2),
  sources: documentsSchema.default([]),
  request: z.string(),
  result: analysisResultSchema.nullable(),
  stage: workspaceStageSchema,
  protectBaseline: z.string().default(""),
  protectRevision: z.string().default(""),
  briefEdits: z.record(z.string(), z.string()).default({}),
  checklistDone: z.record(z.string(), z.boolean()).default({}),
  replyAnswers: z.record(z.string(), z.string()).default({}),
  snapshot: scopeSnapshotSchema.nullable().default(null),
  acceptance: z.array(draftAcceptanceSchema).default([]),
  workPack: draftWorkPackSchema.nullable().default(null),
  updatedAt: z.string(),
});

export type DraftV2 = z.infer<typeof draftV2Schema>;

/** @deprecated Use DraftV2 — kept for migration typing */
export interface DraftState {
  request: string;
  result: z.infer<typeof analysisResultSchema> | null;
  updatedAt: string;
}

export type SaveDraftResult =
  { ok: true } | { ok: false; reason: "quota" | "private" };

function emptyDraft(partial?: Partial<DraftV2>): DraftV2 {
  return draftV2Schema.parse({
    version: 2,
    request: "",
    result: null,
    stage: "analyse",
    protectBaseline: "",
    protectRevision: "",
    briefEdits: {},
    checklistDone: {},
    replyAnswers: {},
    snapshot: null,
    acceptance: [],
    workPack: null,
    updatedAt: new Date().toISOString(),
    ...partial,
  });
}

export function parseDraftV2(raw: unknown): DraftV2 | null {
  const parsed = draftV2Schema.safeParse(raw);
  if (!parsed.success) return null;
  const draft = parsed.data;
  if (draft.result && !draft.result.source_pages)
    draft.result = restoreReplyEvidence(draft.request, draft.result);
  return draft;
}

export function migrateV1ToV2(raw: unknown): DraftV2 | null {
  if (!raw || typeof raw !== "object") return null;
  const v1 = raw as Record<string, unknown>;
  if (typeof v1.request !== "string") return null;

  let result = null;
  if (v1.result != null) {
    const r = analysisResultSchema.safeParse(v1.result);
    if (!r.success) return null;
    result = restoreReplyEvidence(v1.request, r.data);
  }

  return emptyDraft({
    request: v1.request,
    result,
    updatedAt:
      typeof v1.updatedAt === "string"
        ? v1.updatedAt
        : new Date().toISOString(),
  });
}

/**
 * Load draft from localStorage. Migrates v1 → v2 once, then removes v1.
 * Invalid / corrupt JSON returns null (caller should toast).
 */
export function loadDraft(): DraftV2 | null {
  if (typeof window === "undefined") return null;
  try {
    const v2raw = localStorage.getItem(DRAFT_KEY_V2);
    if (v2raw) {
      const parsed = parseDraftV2(JSON.parse(v2raw));
      return parsed;
    }

    const v1raw = localStorage.getItem(DRAFT_KEY_V1);
    if (!v1raw) return null;

    const migrated = migrateV1ToV2(JSON.parse(v1raw));
    if (!migrated) return null;

    const saved = saveDraft(migrated);
    if (saved.ok) {
      try {
        localStorage.removeItem(DRAFT_KEY_V1);
      } catch {
        // ignore
      }
    }
    return migrated;
  } catch {
    return null;
  }
}

export function saveDraft(draft: DraftV2): SaveDraftResult {
  if (typeof window === "undefined") return { ok: true };
  try {
    const normalized = draftV2Schema.parse({ ...draft, version: 2 });
    localStorage.setItem(DRAFT_KEY_V2, JSON.stringify(normalized));
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (/quota/i.test(message)) return { ok: false, reason: "quota" };
    return { ok: false, reason: "private" };
  }
}

export function clearDraft(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(DRAFT_KEY_V2);
    localStorage.removeItem(DRAFT_KEY_V1);
  } catch {
    // ignore
  }
}

export function createEmptyDraft(): DraftV2 {
  return emptyDraft();
}

export function takeCeremonyRequest(): string | null {
  return takeCeremonyIntake()?.request ?? null;
}

const FILE_HANDOFF = "briefready:intake:v1:";

export function takeCeremonyIntake() {
  if (typeof window === "undefined") return null;
  try {
    const value = sessionStorage.getItem(CEREMONY_REQUEST_KEY);
    sessionStorage.removeItem(CEREMONY_REQUEST_KEY);
    if (!value) return null;
    const input = intakeSchema.safeParse(
      value.startsWith(FILE_HANDOFF)
        ? JSON.parse(value.slice(FILE_HANDOFF.length))
        : { request: value },
    );
    return input.success ? input.data : null;
  } catch {
    return null;
  }
}

export function setCeremonyRequest(
  request: string,
  sources: EvidenceFile[] = [],
): boolean {
  if (typeof window === "undefined") return false;
  try {
    const input = intakeSchema.safeParse({ request, sources });
    if (!input.success) return false;
    sessionStorage.setItem(
      CEREMONY_REQUEST_KEY,
      sources.length || request.trim().startsWith(FILE_HANDOFF)
        ? FILE_HANDOFF + JSON.stringify(input.data)
        : input.data.request,
    );
    return true;
  } catch {
    return false;
  }
}
