import { describe, expect, it } from "vitest";
import {
  analyzeRequest,
  canonicalizeConfirmedScope,
  hashCanonical,
} from "@/core";

describe("confirmed scope canonicalization", () => {
  it("is deterministic and excludes non-confirmed requirements", () => {
    const analysis = analyzeRequest(
      "Build a website with a contact form by March 15.",
    );
    const reversed = {
      ...analysis,
      requirements: [...analysis.requirements].reverse(),
    };

    const canonical = canonicalizeConfirmedScope(analysis);
    expect(canonicalizeConfirmedScope(reversed)).toBe(canonical);

    const parsed = JSON.parse(canonical) as Array<{
      claim_key: string;
      title: string;
    }>;
    expect(parsed.length).toBeGreaterThan(0);
    expect(parsed.map((item) => item.claim_key)).toEqual(
      [...parsed]
        .map((item) => item.claim_key)
        .sort((a, b) => a.localeCompare(b)),
    );
    for (const requirement of analysis.requirements.filter(
      (item) => item.status !== "confirmed",
    )) {
      expect(parsed.some((item) => item.title === requirement.title)).toBe(
        false,
      );
    }
  });

  it("creates a stable SHA-256 digest", () => {
    const canonical = canonicalizeConfirmedScope(
      analyzeRequest("Build a website with a contact form."),
    );
    expect(hashCanonical(canonical)).toMatch(/^[a-f0-9]{64}$/);
    expect(hashCanonical(canonical)).toBe(hashCanonical(canonical));
  });

  it("changes digest when Confirmed set changes", () => {
    const analysis = analyzeRequest(
      "Build a website with a contact form by March 15.",
    );
    const before = hashCanonical(canonicalizeConfirmedScope(analysis));
    const demoted = {
      ...analysis,
      requirements: analysis.requirements.map((requirement, index) =>
        index === 0 && requirement.status === "confirmed"
          ? { ...requirement, status: "unclear" as const }
          : requirement,
      ),
    };
    const after = hashCanonical(canonicalizeConfirmedScope(demoted));
    expect(after).not.toBe(before);
  });
});
