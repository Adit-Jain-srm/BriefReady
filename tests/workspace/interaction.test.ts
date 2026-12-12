/* @vitest-environment jsdom */

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FeedbackButton } from "@/components/FeedbackButton";
import { ExampleLedger } from "@/components/landing/ExampleLedger";
import { SAMPLE_REQUEST } from "@/lib/samples";

describe("motion and interaction contracts", () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  });

  it("retains the original action through progress, success and retry, then reduces feedback", () => {
    const action = vi.fn();
    const render = (busy = false, success?: string) => {
      act(() =>
        root.render(
          createElement(FeedbackButton, {
            label: "Copy brief",
            icon: "copy",
            onClick: action,
            busy,
            success,
          }),
        ),
      );
    };
    render();
    const target = host.querySelector("button")!;
    const originalGlyph = target.querySelector('[data-icon="ready"]');
    act(() => target.click());
    render(true);
    expect(target.disabled).toBe(true);
    expect(target.dataset.phase).toBe("busy");
    act(() => target.click());
    expect(action).toHaveBeenCalledTimes(1);
    render(false, "Copied");
    expect(host.querySelector("button")).toBe(target);
    expect(target.querySelector('[data-icon="ready"]')).toBe(originalGlyph);
    expect(target.dataset.phase).toBe("done");
    expect(target.textContent).toContain("Copied");
    render();
    expect(target.dataset.phase).toBe("ready");
    act(() => target.click());
    expect(target.dataset.frequent).toBe("false");
    act(() => target.click());
    expect(target.dataset.frequent).toBe("true");
  });

  it("keeps the same paper and matches every chapter to real source offsets in either direction", () => {
    const show = (step: number) => {
      act(() =>
        root.render(
          createElement(ExampleLedger, { step, still: false, onUse: vi.fn() }),
        ),
      );
    };
    show(-1);
    const page = host.querySelector("blockquote");
    for (const [step, expected] of [
      [0, "a contact form"],
      [1, "Launch ASAP if possible."],
      [2, "a contact form and an admin dashboard"],
      [3, "No payment gateway for now."],
      [2, "a contact form and an admin dashboard"],
      [1, "Launch ASAP if possible."],
      [0, "a contact form"],
    ] as const) {
      show(step);
      expect(host.querySelector("blockquote")).toBe(page);
      expect(page?.textContent).toBe(SAMPLE_REQUEST);
      expect(page?.querySelector("mark")?.textContent).toBe(expected);
      const [start, end] = host
        .querySelector(".trace-receipt")!
        .textContent!.match(/\d+/g)!
        .map(Number);
      expect(SAMPLE_REQUEST.slice(start, end)).toBe(expected);
    }
  });

  it("keeps all annotations selectable when motion is off", () => {
    const onUse = vi.fn();
    act(() =>
      root.render(
        createElement(ExampleLedger, { step: -1, still: true, onUse }),
      ),
    );
    const tabs = host.querySelectorAll<HTMLButtonElement>("[aria-pressed]");
    expect(tabs).toHaveLength(3);
    for (const button of tabs) {
      act(() => button.click());
      expect(host.querySelectorAll('[aria-pressed="true"]')).toHaveLength(1);
      expect(button.getAttribute("aria-pressed")).toBe("true");
      expect(
        host.querySelector(".request-sheet")?.getAttribute("data-status"),
      ).toBe(button.textContent);
    }
    act(() => host.querySelector<HTMLButtonElement>(".use-sheet")!.click());
    expect(onUse).toHaveBeenCalledOnce();
  });

  it("resists a drag beyond the edge, releases it and keeps the first quote selected", () => {
    act(() =>
      root.render(
        createElement(ExampleLedger, {
          step: -1,
          still: false,
          onUse: vi.fn(),
        }),
      ),
    );
    const sheet = host.querySelector<HTMLElement>(".request-sheet")!;
    sheet.setPointerCapture = vi.fn();
    function gesture(type: string, clientX: number) {
      const event = new PointerEvent(type, {
        pointerId: 1,
        isPrimary: true,
        bubbles: true,
        clientX,
      });
      act(() => {
        sheet.dispatchEvent(event);
      });
    }
    function dragRight() {
      gesture("pointerdown", 0);
      gesture("pointermove", 90);
      const distance = Number(sheet.style.getPropertyValue("--drag"));
      gesture("pointerup", 90);
      expect(sheet.style.getPropertyValue("--drag")).toBe("");
      return distance;
    }
    const normal = dragRight();
    const atEdge = dragRight();
    expect(normal).toBeGreaterThan(atEdge);
    expect(atEdge).toBeGreaterThan(0);
    expect(sheet.dataset.status).toBe("Confirmed");
  });
});
