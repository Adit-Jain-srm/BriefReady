import { auth } from "@clerk/nextjs/server";
import { z } from "zod";
import { projectsEnabled } from "./config";
import { projects } from "./store";
import {
  projectInput,
  revisionInput,
  scopeApproved,
  updateInput,
  verifiedDraft,
} from "./validate";

export const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const missing = () => json({ error: "Project not found." }, 404);
const invalid = () =>
  json({ error: "Check the project data and analyse the request again." }, 400);
const stale = () =>
  json(
    {
      error: "The saved version has changed. Reopen the project before saving.",
    },
    409,
  );

export type ProjectContext = { params: Promise<{ id: string }> };

export async function handleProject(req: Request, id?: string, access = false) {
  if (!projectsEnabled()) return missing();
  try {
    const { userId, sessionId } = await auth();
    if (!userId || !sessionId)
      return json({ error: "Sign in to access your projects." }, 401);
    // A tab left open during an account switch must never save into another session.
    if (req.headers.get("x-briefready-session") !== sessionId)
      return json({ error: "Your session changed. Reload this page." }, 403);
    if (id !== undefined && !z.uuid().safeParse(id).success) return missing();
    const store = await projects();
    if (req.method === "GET") {
      if (!id) return json(await store.list(userId));
      const project = await store.get(userId, id);
      return project ? json(project) : missing();
    }
    if (req.headers.get("content-type")?.split(";")[0] !== "application/json")
      return invalid();
    const raw = await req.text();
    if (Buffer.byteLength(raw) > 3_000_000)
      return json({ error: "Project exceeds 3 MB." }, 413);
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return invalid();
    }
    const existing = id ? await store.get(userId, id) : null;
    if (id && !existing) return missing();
    if (existing && (access || req.method === "DELETE")) {
      const parsed = revisionInput.safeParse(body);
      if (!parsed.success) return invalid();
      const { revision } = parsed.data;
      if (access) {
        const enable = req.method === "POST";
        if (enable && !existing.draft.result) return invalid();
        const grant = await store.access(userId, existing.id, revision, enable);
        return grant ? json(grant) : stale();
      }
      return (await store.remove(userId, existing.id, revision))
        ? json({ deleted: true })
        : stale();
    }
    if (!existing) {
      const parsed = projectInput.safeParse(body);
      if (!parsed.success) return invalid();
      const checked = verifiedDraft(parsed.data.draft);
      if (!checked) return invalid();
      return json(await store.create(userId, parsed.data.name, checked), 201);
    }
    const parsed = updateInput.safeParse(body);
    if (!parsed.success) return invalid();
    const { name, draft, revision, approvedScope } = parsed.data;
    if (revision !== existing.revision) return stale();
    const checked = verifiedDraft(draft);
    if (!checked) return invalid();
    if (!scopeApproved(existing.draft, checked, approvedScope))
      return json(
        { error: "Review and confirm the new scope before saving." },
        409,
      );
    const saved = await store.update(
      userId,
      existing.id,
      existing.revision,
      name,
      checked,
    );
    return saved ? json(saved) : stale();
  } catch {
    return json(
      { error: "Private projects are unavailable. Please try again." },
      503,
    );
  }
}
