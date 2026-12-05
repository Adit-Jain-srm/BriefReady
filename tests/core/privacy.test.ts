import { describe, expect, it } from "vitest";
import { redactPii, restorePii, restorePiiDeep } from "@/server/privacy/redact";

describe("PII redaction lifecycle", () => {
  it("redacts email and restores", () => {
    const input = "Email results to hello@example.com please.";
    const { text, map } = redactPii(input);
    expect(text).not.toContain("hello@example.com");
    expect(Object.keys(map).length).toBeGreaterThan(0);
    expect(restorePii(text, map)).toBe(input);
  });

  it("restores nested Azure-like proposal objects", () => {
    const { text, map } = redactPii("Reach me at a@b.co");
    const proposal = {
      candidates: [
        {
          title: `Send to ${text.includes("[[") ? Object.keys(map)[0] : "x"}`,
          explanation: text,
          missing_details: [text],
        },
      ],
    };
    const restored = restorePiiDeep(proposal, map);
    expect(JSON.stringify(restored)).toContain("a@b.co");
    expect(JSON.stringify(restored)).not.toMatch(/\[\[EMAIL_/);
  });

  it("is a no-op when map is empty", () => {
    const obj = { a: "keep" };
    expect(restorePiiDeep(obj, {})).toEqual(obj);
  });

  it("does not redact short digit sequences as cards", () => {
    const input = "Budget is 4500 dollars.";
    const { text } = redactPii(input);
    expect(text).toContain("4500");
  });
});
