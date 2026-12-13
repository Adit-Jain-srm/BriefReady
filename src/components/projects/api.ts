import type { Project, ProjectSummary } from "@/lib/projects";
import type { DraftV2 } from "@/lib/storage";
import type { browserProjects } from "@/lib/browser-projects";

export function projectApi(sessionId: string) {
  async function send<T>(
    path = "",
    method = "GET",
    body?: unknown,
  ): Promise<T> {
    const response = await fetch("/api/projects" + path, {
      method,
      signal: AbortSignal.timeout(30_000),
      cache: "no-store",
      headers: {
        "X-BriefReady-Session": sessionId,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await response.json();
    if (!response.ok) throw Error(data.error || "Project unavailable.");
    return data;
  }

  return {
    kind: "private" as const,
    list: () => send<ProjectSummary[]>(),
    get: (id: string) => send<Project>("/" + encodeURIComponent(id)),
    create: (name: string, draft: DraftV2) =>
      send<ProjectSummary>("", "POST", { name, draft }),
    save: ({ id, revision, name, draft }: Project, approvedScope?: string) =>
      send<ProjectSummary>("/" + id, "PUT", {
        revision,
        name,
        draft,
        approvedScope,
      }),
    remove: ({ id, revision }: ProjectSummary) =>
      send("/" + id, "DELETE", { revision }),
    access: ({ id, revision }: ProjectSummary, enabled: boolean) =>
      send<{ token: string | null; accessUntil: number | null }>(
        "/" + id + "/access",
        enabled ? "POST" : "DELETE",
        { revision },
      ),
  };
}

export type ProjectApi = ReturnType<typeof projectApi> | typeof browserProjects;
export function projectUrl(kind: ProjectApi["kind"], id?: string) {
  const query = new URLSearchParams();
  if (id) query.set("id", id);
  if (kind === "browser") query.set("storage", "browser");
  return "/projects" + (query.size ? "?" + query : "");
}
export function errorText(err: unknown) {
  if (err instanceof DOMException)
    return err.name === "QuotaExceededError"
      ? "Browser storage is full. Export your work before freeing space."
      : "Browser storage is unavailable. Check site permissions and try again.";
  return err instanceof Error ? err.message : "Please try again.";
}
