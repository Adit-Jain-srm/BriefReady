import { afterEach, describe, expect, it } from "vitest";
import {
  checkRateLimit,
  resetRateLimitsForTests,
} from "@/server/http/rate-limit";

afterEach(() => {
  resetRateLimitsForTests();
});

describe("checkRateLimit", () => {
  it("allows up to the limit then blocks", () => {
    const key = "test:analyze";
    for (let i = 0; i < 3; i++) {
      expect(checkRateLimit(key, 3, 60_000).ok).toBe(true);
    }
    const blocked = checkRateLimit(key, 3, 60_000);
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.retryAfterSec).toBeGreaterThan(0);
    }
  });
});
