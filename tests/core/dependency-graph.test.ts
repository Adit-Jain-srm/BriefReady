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
