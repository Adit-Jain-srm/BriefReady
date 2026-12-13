import type { Project, ProjectSummary } from "@/lib/projects";
import type { DraftV2 } from "@/lib/storage";

export function projectApi(sessionId: string) {
  async function send<T>(
    path = "",
    method = "GET",
    body?: unknown,
  ): Promise<T> {
    const response = await fetch("/api/projects" + path, {
      method,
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
    list: () => send<ProjectSummary[]>(),
    get: (id: string) => send<Project>("/" + encodeURIComponent(id)),
    create: (name: string, draft: DraftV2) =>
      send<ProjectSummary>("", "POST", { name, draft }),
    save: ({ id, revision, name, draft }: Project) =>
      send<ProjectSummary>("/" + id, "PUT", { revision, name, draft }),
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

export type ProjectApi = ReturnType<typeof projectApi>;
export function errorText(err: unknown) {
  return err instanceof Error ? err.message : "Please try again.";
}
