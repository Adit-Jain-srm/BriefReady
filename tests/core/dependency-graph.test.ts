import { describe, expect, it } from "vitest";
import {
  analyzeRequest,
  buildDependencyGraph,
  detectCycles,
  topoOrder,
  type DependencyGraph,
} from "@/core";

describe("dependency graph", () => {
  it("builds a deterministic acyclic graph from analysis decisions", () => {
    const graph = buildDependencyGraph(
      analyzeRequest("Build a website with a contact form."),
    );
    const order = topoOrder(graph);

    expect(graph.nodes.length).toBeGreaterThan(0);
    expect(graph.nodes.some((node) => node.kind === "question")).toBe(true);
    expect(graph.cycles).toEqual([]);
    expect(order).not.toBeNull();
    expect(order).toHaveLength(graph.nodes.length);

    for (const edge of graph.edges) {
      expect(order!.indexOf(edge.from)).toBeLessThan(
        order!.indexOf(edge.to),
      );
    }
  });

  it("lets open conflicts block related clarification questions", () => {
    const analysis = analyzeRequest(
      "Build a website. Launch by December 10. Deliver by December 25.",
    );
    const openConflict = analysis.conflicts.find(
      (conflict) => conflict.resolution === "open",
    );
    expect(openConflict).toBeTruthy();

    const sideIds = new Set(
      openConflict!.sides.map((side) => side.requirement_id),
    );
    let relatedQuestion = analysis.questions.find((question) =>
      question.related_requirement_ids.some((id) => sideIds.has(id)),
    );
    if (!relatedQuestion) {
      relatedQuestion = {
        id: "q-conflict-related",
        question: "Which timeline should we keep?",
        priority: 1,
        addresses: "conflict",
        category: "timeline",
        related_requirement_ids: [...sideIds],
        editable: true,
      };
      analysis.questions.push(relatedQuestion);
    }

    const graph = buildDependencyGraph(analysis);
    const conflictNode = `conflict:${openConflict!.id}`;
    const questionNode = `question:${relatedQuestion.id}`;

    expect(
      graph.edges.some(
        (edge) =>
          edge.from === conflictNode &&
          edge.to === questionNode &&
          edge.kind === "blocks",
      ),
    ).toBe(true);
    expect(
      graph.nodes.find((node) => node.id === questionNode)?.status,
    ).toBe("blocked");
  });

  it("detects cycles and refuses a topological order", () => {
    const graph: DependencyGraph = {
      nodes: [
        {
          id: "requirement:a",
          ref_id: "a",
          kind: "requirement",
          label: "A",
          status: "unresolved",
        },
        {
          id: "requirement:b",
          ref_id: "b",
          kind: "requirement",
          label: "B",
          status: "unresolved",
        },
      ],
      edges: [
        { from: "requirement:a", to: "requirement:b", kind: "blocks" },
        { from: "requirement:b", to: "requirement:a", kind: "blocks" },
      ],
      cycles: [],
    };

    expect(detectCycles(graph)).toHaveLength(1);
    expect(topoOrder(graph)).toBeNull();
  });
});
