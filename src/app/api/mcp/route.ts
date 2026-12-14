import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { createMcpServer } from "@/mcp/server";
import { requestClientKey } from "@/server/http/client-key";
import { checkRateLimit } from "@/server/http/rate-limit";

export const runtime = "nodejs";
const MAX_BYTES = 256 * 1024;

async function boundedBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let bytes = 0;
  let raw = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > MAX_BYTES) {
      await reader.cancel();
      return undefined;
    }
    raw += decoder.decode(value, { stream: true });
  }
  return JSON.parse(raw + decoder.decode());
}

// Each request has an independent server. This route never accepts saved projects.
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  // Next can expose localhost as the internal request URL for a 127.0.0.1
  // listener. Allow only the actual loopback host and the deployed aliases.
  const host = request.headers.get("host") ?? "";
  const allowed = process.env.VERCEL
    ? [
        process.env.VERCEL_URL,
        process.env.VERCEL_PROJECT_PRODUCTION_URL,
        "briefready-tan.vercel.app",
      ].some((alias) => alias && origin === "https://" + alias)
    : /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) &&
      (origin === "http://" + host || origin === "https://" + host);
  if (origin !== null && !allowed)
    return new Response("Origin not allowed", { status: 403 });
  const limit = checkRateLimit("mcp:" + requestClientKey(request), 90, 60_000);
  if (!limit.ok)
    return new Response("Retry later", {
      status: 429,
      headers: { "Retry-After": String(limit.retryAfterSec) },
    });
  if (Number(request.headers.get("content-length")) > MAX_BYTES)
    return new Response("Request too large", { status: 413 });
  const message = await boundedBody(request).catch(() => null);
  if (message === undefined)
    return new Response("Request too large", { status: 413 });
  if (!message || typeof message !== "object" || Array.isArray(message))
    return Response.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32600, message: "Expected a JSON-RPC object." },
      },
      { status: 400 },
    );

  const server = createMcpServer(true);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  try {
    await server.connect(transport);
    const response = await transport.handleRequest(request, {
      parsedBody: message,
    });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } finally {
    await server.close();
  }
}
