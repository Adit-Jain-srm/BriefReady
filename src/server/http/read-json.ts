import { requestClientKey } from "./client-key";
import { checkRateLimit } from "./rate-limit";

const limits = { analyze: 8, compare: 10, reply: 20, export: 12 } as const;

type ParsedBody =
  { ok: true; body: unknown } | { ok: false; response: Response };

/** JSON and SSE analyse share one budget. Charge before reading the request body. */
export async function readJson(
  request: Request,
  operation?: keyof typeof limits,
): Promise<ParsedBody> {
  if (operation) {
    const limit = checkRateLimit(
      `${operation}:${requestClientKey(request)}`,
      limits[operation],
      60_000,
    );
    if (!limit.ok) {
      const label = operation === "analyze" ? "analyse" : operation;
      const response = Response.json(
        {
          error: `Too many ${label} requests. Retry in ${limit.retryAfterSec}s.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(limit.retryAfterSec) },
        },
      );
      return { ok: false, response };
    }
  }

  try {
    return { ok: true, body: await request.json() };
  } catch {
    return {
      ok: false,
      response: Response.json({ error: "Invalid JSON body" }, { status: 400 }),
    };
  }
}
