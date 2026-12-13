import { projectsEnabled } from "@/server/projects/config";
import { projects } from "@/server/projects/store";
import { connectedInput, projectResult } from "@/mcp/tools";

export async function POST(request: Request) {
  const respond = (body: unknown, status: number) =>
    Response.json(body, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  const denied = () => respond({ error: "Reconnect this saved project." }, 401);
  const token = /^Bearer ([\w-]{43})$/.exec(
    request.headers.get("authorization") ?? "",
  )?.[1];
  if (!projectsEnabled() || !token) return denied();
  const input = connectedInput.safeParse(
    await request.json().catch(() => null),
  );
  if (
    !input.success ||
    (input.data.tool === "briefready_compare") !== Boolean(input.data.revised)
  )
    return respond({ error: "Invalid tool request." }, 400);
  try {
    const result = await (await projects()).readAnalysis(token);
    if (!result) return denied();
    return respond(
      projectResult(input.data.tool, result, input.data.revised),
      200,
    );
  } catch {
    return respond({ error: "Cannot read this project." }, 503);
  }
}
