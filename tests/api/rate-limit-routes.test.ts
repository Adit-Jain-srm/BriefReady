import { afterEach, describe, expect, it } from "vitest";
import { POST as analyzePost } from "@/app/api/analyze/route";
import { POST as analyzeStreamPost } from "@/app/api/analyze/stream/route";
import { POST as exportPost } from "@/app/api/export/route";
import { POST as replyPost } from "@/app/api/reply/route";
import { POST as comparePost } from "@/app/api/compare/route";
import { resetRateLimitsForTests } from "@/server/http/rate-limit";
import { analyzeRequest } from "@/core";

afterEach(() => {
  resetRateLimitsForTests();
});

function jsonRequest(url: string, body: unknown, ip = "203.0.113.50"): Request {
  return new Request(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": ip,
    },
    body: JSON.stringify(body),
  });
}

describe("API route rate limits", () => {
  it("analyze returns 429 after the per-IP window is exceeded", async () => {
    process.env.BRIEFREADY_FORCE_RULES = "1";
    const body = {
      request: "Build a marketing website with a contact form by March 2026.",
    };
    let last: Response | null = null;
    for (let i = 0; i < 9; i++) {
      last = await analyzePost(jsonRequest("http://localhost/api/analyze", body));
    }
    expect(last?.status).toBe(429);
    const data = await last!.json();
    expect(data.error).toMatch(/too many analyse/i);
    expect(last!.headers.get("Retry-After")).toBeTruthy();
  });

  it("analyze JSON and stream share the same per-IP bucket", async () => {
    process.env.BRIEFREADY_FORCE_RULES = "1";
    const body = {
      request: "Build a marketing website with a contact form by March 2026.",
    };
    const ip = "203.0.113.77";
    for (let i = 0; i < 7; i++) {
      const res = await analyzePost(jsonRequest("http://localhost/api/analyze", body, ip));
      expect(res.status).not.toBe(429);
    }
    // 8th slot via stream should still be allowed
    const streamOk = await analyzeStreamPost(
      jsonRequest("http://localhost/api/analyze/stream", body, ip),
    );
    expect(streamOk.status).not.toBe(429);
    // 9th (either route) trips the shared limit
    const blocked = await analyzePost(
      jsonRequest("http://localhost/api/analyze", body, ip),
    );
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("Retry-After")).toBeTruthy();
  });

  it("stream 429 includes Retry-After like the JSON analyse route", async () => {
    process.env.BRIEFREADY_FORCE_RULES = "1";
    const body = {
      request: "Build a marketing website with a contact form by March 2026.",
    };
    const ip = "203.0.113.88";
    for (let i = 0; i < 8; i++) {
      await analyzeStreamPost(
        jsonRequest("http://localhost/api/analyze/stream", body, ip),
      );
    }
    const blocked = await analyzeStreamPost(
      jsonRequest("http://localhost/api/analyze/stream", body, ip),
    );
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("Retry-After")).toMatch(/^\d+$/);
    const data = await blocked.json();
    expect(data.error).toMatch(/too many analyse/i);
  });

  it("reply and compare share independent buckets", async () => {
    const analysis = analyzeRequest(
      "Build a website with a contact form by March 1 for about $5000.",
    );
    const replyBody = { analysis, answers: [] };
    const compareBody = {
      baseline: "Build a website with a contact form.",
      revised: "Build a website with a contact form and a blog.",
    };

    for (let i = 0; i < 20; i++) {
      const res = await replyPost(
        jsonRequest("http://localhost/api/reply", replyBody, "198.51.100.7"),
      );
      expect(res.status).not.toBe(429);
    }
    const blockedReply = await replyPost(
      jsonRequest("http://localhost/api/reply", replyBody, "198.51.100.7"),
    );
    expect(blockedReply.status).toBe(429);

    // Fresh IP still allowed on compare
    const compare = await comparePost(
      jsonRequest("http://localhost/api/compare", compareBody, "198.51.100.8"),
    );
    expect(compare.status).not.toBe(429);
  });

  it("export returns 429 after the per-IP window is exceeded", async () => {
    const analysis = analyzeRequest(
      "Build a website with a contact form by March 1 for about $5000.",
    );
    const body = { format: "txt", analysis };
    let last: Response | null = null;
    for (let i = 0; i < 13; i++) {
      last = await exportPost(
        jsonRequest("http://localhost/api/export", body, "192.0.2.44"),
      );
    }
    expect(last?.status).toBe(429);
  });
});
