import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzeRequest } from "@/core";
import {
  analyzeRequestStream,
  parseSseFrame,
} from "@/lib/analyze-stream-client";
import { encodeSseFrame } from "@/server/usecases/analyze-stream";

describe("SSE analyse framing", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    [200, "text/html"],
    [404, "application/json"],
    [405, "application/json"],
  ] as const)(
    "recovers from a non-stream response (%i, %s)",
    async (status, contentType) => {
      const request = "Build a website with a contact form.";
      const expected = analyzeRequest(request);
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          new Response("Unavailable", {
            status,
            headers: { "Content-Type": contentType },
          }),
        )
        .mockResolvedValueOnce(Response.json(expected));
      vi.stubGlobal("fetch", fetchMock);
      expect(await analyzeRequestStream(request)).toEqual(expected);
      expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
        "/api/analyze/stream",
        "/api/analyze",
      ]);
    },
  );

  it("surfaces rate limiting without repeating the request", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        Response.json({ error: "Try again later" }, { status: 429 }),
      );
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      analyzeRequestStream("Build a website with a contact form."),
    ).rejects.toMatchObject({ status: 429 });
    expect(fetchMock).toHaveBeenCalledOnce();
  });
  it("bounds stalled requests and does not retry after timing out", async () => {
    const timeout = vi
      .spyOn(AbortSignal, "timeout")
      .mockReturnValue(
        AbortSignal.abort(new DOMException("Time elapsed", "TimeoutError")),
      );
    const fetchMock = vi.fn(async (_url, init) => {
      init.signal?.throwIfAborted();
      throw new Error("No request deadline");
    });
    vi.stubGlobal("fetch", fetchMock);
    try {
      await expect(
        analyzeRequestStream("Build a website with a contact form."),
      ).rejects.toMatchObject({ status: 504 });
      expect(fetchMock).toHaveBeenCalledOnce();
    } finally {
      timeout.mockRestore();
    }
  });
  it("stops at the terminal result even if the transport stays open", async () => {
    const expected = analyzeRequest("Build a website with a contact form.");
    const cancelled = vi.fn();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(
          new TextEncoder().encode(
            encodeSseFrame({ event: "result", data: expected }),
          ),
        );
      },
      cancel: cancelled,
    });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(stream, {
          headers: { "Content-Type": "text/event-stream" },
        }),
      ),
    );
    expect(await analyzeRequestStream(expected.original_request)).toEqual(
      expected,
    );
    await vi.waitFor(() => expect(cancelled).toHaveBeenCalledOnce());
  }, 1000);
  it("round-trips stage frames", () => {
    const raw = encodeSseFrame({
      event: "stage",
      data: {
        id: "rules",
        label: "Building rules ledger…",
        index: 2,
        total: 7,
      },
    });
    expect(raw).toContain("event: stage\n");
    expect(raw.endsWith("\n\n")).toBe(true);

    const frame = parseSseFrame(raw.trimEnd());
    expect(frame?.event).toBe("stage");
    expect(frame?.data).toEqual({
      id: "rules",
      label: "Building rules ledger…",
      index: 2,
      total: 7,
    });
  });

  it("parses multi-line data payloads", () => {
    const frame = parseSseFrame(
      'event: error\ndata: {"error":"boom","status":400}',
    );
    expect(frame?.event).toBe("error");
    expect(frame?.data).toEqual({ error: "boom", status: 400 });
  });

  it("returns null when data is missing", () => {
    expect(parseSseFrame("event: stage\n")).toBeNull();
  });

  it("parses result frames with original_request payload", () => {
    const frame = parseSseFrame(
      'event: result\ndata: {"original_request":"hi","requirements":[]}',
    );
    expect(frame?.event).toBe("result");
    expect(frame?.data).toMatchObject({ original_request: "hi" });
  });

  it("reassembles frames split across chunk boundaries", () => {
    const full = encodeSseFrame({
      event: "stage",
      data: { id: "rules", label: "Building…", index: 2, total: 7 },
    });
    const mid = Math.floor(full.length / 2);
    const chunkA = full.slice(0, mid);
    const chunkB = full.slice(mid);
    let buffer = chunkA.replace(/\r\n/g, "\n");
    expect(buffer.includes("\n\n")).toBe(false);
    buffer += chunkB.replace(/\r\n/g, "\n");
    const sep = buffer.indexOf("\n\n");
    expect(sep).toBeGreaterThan(-1);
    const frame = parseSseFrame(buffer.slice(0, sep));
    expect(frame?.event).toBe("stage");
    expect(frame?.data).toMatchObject({ id: "rules", index: 2 });
  });
});
