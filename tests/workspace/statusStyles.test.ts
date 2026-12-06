import { describe, expect, it } from "vitest";
import { statusToneClass } from "@/components/workspace/statusStyles";

describe("statusToneClass", () => {
  it("maps semantic tones to their workspace text colors", () => {
    expect(statusToneClass("confirmed")).toBe("text-confirmed");
    expect(statusToneClass("conflict")).toBe("text-danger");
    expect(statusToneClass("protect")).toBe("text-brand");
    expect(statusToneClass("unclear")).toBe("text-muted");
  });
});
