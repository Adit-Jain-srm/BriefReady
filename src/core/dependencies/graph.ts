/**
 * Dependency graph for requirements, clarification questions, and conflicts.
 * Edges point from a blocking decision to the item it unlocks.
 */

import type { AnalysisResult } from "@/core/domain";

export type DecisionNodeKind = "requirement" | "question" | "conflict";
export type DecisionNodeStatus = "resolved" | "unresolved" | "blocked";
export type DecisionEdgeKind = "resolves" | "blocks";

export interface DecisionNode {
  id: string;
  ref_id: string;
  kind: DecisionNodeKind;
  label: string;
  status: DecisionNodeStatus;
}

export interface DecisionEdge {
  from: string;
  to: string;
  kind: DecisionEdgeKind;
}

export interface DependencyGraph {
  nodes: DecisionNode[];
  edges: DecisionEdge[];
  cycles?: string[][];
}

function nodeId(kind: DecisionNodeKind, id: string): string {
  return `${kind}:${id}`;
}

function adjacency(graph: DependencyGraph): Map<string, string[]> {
  const outgoing = new Map<string, string[]>();
  for (const node of graph.nodes) outgoing.set(node.id, []);
  for (const edge of graph.edges) {
    if (!outgoing.has(edge.from) || !outgoing.has(edge.to)) continue;
    outgoing.get(edge.from)!.push(edge.to);
  }
  for (const targets of outgoing.values()) {
    targets.sort((a, b) => a.localeCompare(b));
  }
  return outgoing;
}

/**
 * Find directed cycles. Each cycle repeats its first node at the end.
 */
export function detectCycles(graph: DependencyGraph): string[][] {
  const outgoing = adjacency(graph);
  const state = new Map<string, 0 | 1 | 2>();
  const stack: string[] = [];
  const cycles: string[][] = [];
  const seen = new Set<string>();

  const visit = (id: string): void => {
    state.set(id, 1);
    stack.push(id);

    for (const next of outgoing.get(id) ?? []) {
      const nextState = state.get(next) ?? 0;
      if (nextState === 0) {
        visit(next);
      } else if (nextState === 1) {
        const start = stack.lastIndexOf(next);
        const cycle = [...stack.slice(start), next];
        const key = [...new Set(cycle)]
          .sort((a, b) => a.localeCompare(b))
          .join("|");
        if (!seen.has(key)) {
          seen.add(key);
          cycles.push(cycle);
        }
      }
    }

    stack.pop();
    state.set(id, 2);
  };

  const ids = graph.nodes
    .map((node) => node.id)
    .sort((a, b) => a.localeCompare(b));
  for (const id of ids) {
    if ((state.get(id) ?? 0) === 0) visit(id);
  }

  return cycles;
}

/**
 * Return a deterministic topological order, or null when the graph is cyclic.
 */
export function topoOrder(graph: DependencyGraph): string[] | null {
  const outgoing = adjacency(graph);
  const indegree = new Map(graph.nodes.map((node) => [node.id, 0]));

  for (const edge of graph.edges) {
    if (!indegree.has(edge.from) || !indegree.has(edge.to)) continue;
    indegree.set(edge.to, (indegree.get(edge.to) ?? 0) + 1);
  }

  const available = [...indegree.entries()]
    .filter(([, degree]) => degree === 0)
    .map(([id]) => id)
    .sort((a, b) => a.localeCompare(b));
  const order: string[] = [];

  while (available.length > 0) {
    const id = available.shift()!;
    order.push(id);
    for (const next of outgoing.get(id) ?? []) {
      const degree = (indegree.get(next) ?? 0) - 1;
      indegree.set(next, degree);
      if (degree === 0) {
        available.push(next);
        available.sort((a, b) => a.localeCompare(b));
      }
    }
  }

  return order.length === graph.nodes.length ? order : null;
}

export function buildDependencyGraph(
  analysis: AnalysisResult,
): DependencyGraph {
  const nodes: DecisionNode[] = [];
  const edges: DecisionEdge[] = [];
  const edgeKeys = new Set<string>();
  const requirementsById = new Map(
    analysis.requirements.map((requirement) => [requirement.id, requirement]),
  );

  for (const requirement of analysis.requirements) {
    nodes.push({
      id: nodeId("requirement", requirement.id),
      ref_id: requirement.id,
      kind: "requirement",
      label: requirement.title,
      status:
        requirement.status === "confirmed" || requirement.status === "excluded" || requirement.status === "superseded"
          ? "resolved"
          : "unresolved",
    });
  }

  const addEdge = (edge: DecisionEdge): void => {
    const key = `${edge.from}|${edge.to}|${edge.kind}`;
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);
    edges.push(edge);
  };

  for (const question of analysis.questions) {
    const questionNode = nodeId("question", question.id);
    nodes.push({
      id: questionNode,
      ref_id: question.id,
      kind: "question",
      label: question.question,
      status: "unresolved",
    });
    for (const requirementId of question.related_requirement_ids) {
      if (!requirementsById.has(requirementId)) continue;
      addEdge({
        from: questionNode,
        to: nodeId("requirement", requirementId),
        kind: "resolves",
      });
    }
  }

  for (const conflict of analysis.conflicts) {
    const conflictNode = nodeId("conflict", conflict.id);
    nodes.push({
      id: conflictNode,
      ref_id: conflict.id,
      kind: "conflict",
      label: conflict.explanation,
      status: conflict.resolution === "open" ? "unresolved" : "resolved",
    });
    if (conflict.resolution !== "open") continue;
    const sideIds = new Set(
      conflict.sides.map((side) => side.requirement_id),
    );
    for (const side of conflict.sides) {
      if (!requirementsById.has(side.requirement_id)) continue;
      addEdge({
        from: conflictNode,
        to: nodeId("requirement", side.requirement_id),
        kind: "blocks",
      });
    }
    // Open conflicts also block clarification questions that target those sides.
    for (const question of analysis.questions) {
      const overlaps = question.related_requirement_ids.some((id) =>
        sideIds.has(id),
      );
      if (!overlaps) continue;
      addEdge({
        from: conflictNode,
        to: nodeId("question", question.id),
        kind: "blocks",
      });
    }
  }

  const blockedNodeIds = new Set(
    edges.filter((edge) => edge.kind === "blocks").map((edge) => edge.to),
  );
  for (const node of nodes) {
    if (blockedNodeIds.has(node.id)) node.status = "blocked";
  }

  nodes.sort((a, b) => a.id.localeCompare(b.id));
  edges.sort(
    (a, b) =>
      a.from.localeCompare(b.from) ||
      a.to.localeCompare(b.to) ||
      a.kind.localeCompare(b.kind),
  );

  const graph: DependencyGraph = { nodes, edges, cycles: [] };
  graph.cycles = detectCycles(graph);
  return graph;
}

/** Human-readable ask/resolve order: open questions and conflicts only. */
export function askOrder(graph: DependencyGraph): DecisionNode[] {
  const ids = topoOrder(graph) ?? graph.nodes.map((node) => node.id);
  const byId = new Map(graph.nodes.map((node) => [node.id, node]));
  return ids
    .map((id) => byId.get(id))
    .filter((node): node is DecisionNode => {
      if (!node) return false;
      if (node.kind === "requirement") return false;
      return node.status !== "resolved";
    });
}
