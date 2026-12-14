import {
  analyzeInputSchema,
  type AnalysisResult,
  type AzureProposal,
  type CandidateRequirement,
} from "@/core/domain";
import { evaluateCommercial } from "@/core/commercial/evaluate";
import { reconcileEvidence } from "@/core/evidence/reconcile";
import { assembleEvidence, evidenceRegions, type SourcePage } from "@/core/evidence/sources";
import { buildBrief, buildChecklist } from "@/core/artifacts/brief";
import { auditBriefInvention } from "@/core/artifacts/invention-audit";
import { buildQuestions } from "@/core/artifacts/questions";
import { optimizeClarifications } from "@/core/clarification/optimize";
import { buildConflictLedger } from "@/core/conflicts/ledger";
import { buildCoverageLedger } from "@/core/coverage/ledger";
import { buildDependencyGraph } from "@/core/dependencies/graph";
import { buildGapsAndMissing } from "@/core/gaps/missing";
import { mergeAndVerify } from "@/core/merge";
import { scoreReadiness } from "@/core/readiness/score";
import { extractRuleCandidates } from "@/core/rules/extract-rules";
import { detectVagueTerms } from "@/core/rules/vague";

export {
  analyzeInputSchema,
  MAX_REQUEST_CHARS,
  MIN_REQUEST_CHARS,
} from "@/core/domain";

export interface AnalyzeOptions {
  sourcePages?: SourcePage[];
  azureProposal?: AzureProposal | null;
  azureAttempted?: boolean;
  azureOk?: boolean;
  azureError?: string | null;
  providerId?: string;
  providerOk?: boolean;
  mode?: "hybrid" | "rules-only";
  quoteRepairAttempted?: boolean;
  quoteRepairFixed?: number;
}

/**
 * Core analysis pipeline.
 * Azure may supply candidates/questions; verification engine decides Confirmed.
 */
export function analyzeRequest(
  rawRequest: string,
  options: AnalyzeOptions = {},
): AnalysisResult {
  const request = options.sourcePages?.length
    ? rawRequest
    : analyzeInputSchema.parse({ request: rawRequest }).request;
  const regions = options.sourcePages?.length
    ? options.sourcePages
    : assembleEvidence(request).pages;
  const pages = regions.length ? regions : undefined;
  const azureCandidates: CandidateRequirement[] = (
    options.azureProposal?.candidates ?? []
  ).map((c) => ({
    ...c,
    explanation: c.explanation ?? "",
    provenance: "azure" as const,
  }));

  const { requirements: merged, stats } = pages
    ? reconcileEvidence(request, pages, azureCandidates)
    : mergeAndVerify(request, extractRuleCandidates(request), azureCandidates);

  // A short vague term can repeat across documents. Check it in its own
  // page and never look ahead into the next document for a qualifying date.
  const ambiguities = pages
    ? evidenceRegions(pages).flatMap((page) =>
        detectVagueTerms(request.slice(page.start, page.end)).map((hit) => ({
          ...hit,
          id: `amb-${page.start + hit.start}`,
          start: page.start + hit.start,
          end: page.start + hit.end,
        })),
      )
    : detectVagueTerms(request);

  const ambiguityReqs = ambiguities.map((a, i) => ({
    id: `amb-req-${i + 1}`,
    title: `Vague wording: "${a.term}"`,
    category: "ambiguity" as const,
    status: "unclear" as const,
    source_quote: a.quote,
    ...(pages
      ? { evidence_spans: [{ start: a.start, end: a.end, quote: a.quote }] }
      : {}),
    source_start: a.start,
    source_end: a.end,
    explanation: a.explanation,
    missing_details: [] as string[],
    provenance: "rules" as const,
    polarity: "include" as const,
    claim_key: `ambiguity:${a.term}:${a.start}`,
  }));

  const { gaps, missing } = buildGapsAndMissing(
    merged.filter((r) => r.status !== "superseded"),
  );
  const requirements = [...merged, ...ambiguityReqs, ...missing];

  requirements.forEach((r, i) => {
    r.id = `req-${String(i + 1).padStart(3, "0")}`;
  });

  const conflicts = buildConflictLedger(requirements);
  const questions = buildQuestions(
    requirements,
    ambiguities,
    options.azureProposal?.questions,
    conflicts,
  );
  const brief = buildBrief(requirements, conflicts);
  const checklist = buildChecklist(requirements);
  const commercial = evaluateCommercial({
    original_request: request,
    source_pages: pages,
  });
  const coverage = buildCoverageLedger(request, requirements, commercial);
  const invention_audit = auditBriefInvention(brief, requirements);
  const readiness = scoreReadiness(gaps);

  const mode = options.mode ?? (options.azureOk ? "hybrid" : "rules-only");

  // Build graph/plan against the result shape before attaching them.
  const partial: AnalysisResult = {
    original_request: request,
    commercial,
    ...(pages ? { source_pages: pages } : {}),
    requirements,
    conflicts,
    ambiguities,
    gaps,
    questions,
    brief,
    checklist,
    coverage,
    invention_audit,
    readiness,
    dependency_graph: { nodes: [], edges: [], cycles: [] },
    clarification_plan: {
      question_ids: [],
      estimated_score: readiness.score,
      target_band: readiness.band,
    },
    meta: {
      mode,
      azure_attempted: options.azureAttempted ?? false,
      azure_ok: options.azureOk ?? false,
      azure_error: options.azureError ?? null,
      provider_id: options.providerId ?? "none",
      provider_ok: options.providerOk ?? options.azureOk ?? false,
      dropped_unverified: stats.dropped_unverified,
      demoted_to_unclear: stats.demoted_to_unclear,
      open_conflicts: conflicts.filter((c) => c.resolution === "open").length,
      input_length: request.length,
      analysed_at: new Date().toISOString(),
      quote_repair_attempted: options.quoteRepairAttempted ?? false,
      quote_repair_fixed: options.quoteRepairFixed ?? 0,
      unused_clause_count: coverage.unused.length,
    },
  };

  const dependency_graph = buildDependencyGraph(partial);
  const clarification_plan = optimizeClarifications(partial);

  return {
    ...partial,
    dependency_graph,
    clarification_plan,
  };
}
