import { readJson } from "@/server/http/read-json";
import {
  encodeSseFrame,
  runAnalyzeStream,
} from "@/server/usecases/analyze-stream";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const parsed = await readJson(req, "analyze");
  if (!parsed.ok) return parsed.response;

  const encoder = new TextEncoder();
  const signal = req.signal;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const push = (chunk: string) => {
        if (signal.aborted) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          /* controller already closed */
        }
      };

      try {
        for await (const event of runAnalyzeStream(parsed.body, { signal })) {
          if (signal.aborted) {
            push(
              encodeSseFrame({
                event: "error",
                data: { error: "Analysis cancelled", status: 499 },
              }),
            );
            break;
          }
          push(encodeSseFrame(event));
          if (event.event === "error" || event.event === "result") {
            break;
          }
        }
      } catch (err) {
        if (signal.aborted) {
          push(
            encodeSseFrame({
              event: "error",
              data: { error: "Analysis cancelled", status: 499 },
            }),
          );
        } else {
          const message =
            err instanceof Error ? err.message : "Analysis stream failed";
          push(
            encodeSseFrame({
              event: "error",
              data: { error: message, status: 500 },
            }),
          );
        }
      } finally {
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }
    },
    cancel() {
      /* client disconnect — AbortSignal on req handles generator checks */
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
