/**
 * BriefReady domain types.
 * Safeguard contract: Azure proposes; verification engine decides; user retains final control.
 */

export type RequirementStatus =
  "confirmed" | "unclear" | "missing" | "excluded" | "superseded";

export type RequirementCategory =
  | "deliverable"
  | "pages"
  | "feature"
  | "timeline"
  | "content"
  | "responsibility"
  | "constraint"
  | "budget"
  | "acceptance"
  | "design"
  | "audience"
  | "hosting"
  | "ambiguity"
  | "other";

export type Provenance =
  "rules" | "azure" | "azure+verified" | "manual" | "client_reply";

export type Polarity = "include" | "exclude";

/** Wave 1 intent ontology (partial now; fully used in Wave 1). */
export type RequirementIntent =
  | "deliverable"
  | "feature"
  | "constraint"
  | "exclusion"
  | "preference"
  | "current_state"
  | "deferred"
  | "other";

export interface SourceSpan {
  start: number;
  end: number;
  quote: string;
}

export interface Requirement {
  id: string;
  title: string;
  category: RequirementCategory;
  status: RequirementStatus;
  /** Verbatim substring of the original request. Empty only for Missing. */
  source_quote: string;
  /** Every verified occurrence, including corroborating documents. */
  evidence_spans?: SourceSpan[];
  superseded_by?: string;
  source_start: number | null;
  source_end: number | null;
  explanation: string;
  missing_details: string[];
  provenance: Provenance;
  polarity: Polarity;
  /** Stable key for merge / drift (e.g. feature:contact-form). */
  claim_key: string;
  intent?: RequirementIntent;
}

export interface AmbiguityHit {
  id: string;
  term: string;
  quote: string;
  start: number;
  end: number;
  explanation: string;
  clarification: string;
  priority: 1 | 2 | 3;
}

export interface ClarificationQuestion {
  id: string;
  priority: 1 | 2 | 3;
  question: string;
  addresses: string;
  category: RequirementCategory;
  related_requirement_ids: string[];
  editable: boolean;
}

export interface BriefSection {
  id: string;
  heading: string;
  body: string;
  status: "confirmed" | "to_be_confirmed";
  related_requirement_ids: string[];
}

export interface ChecklistItem {
  id: string;
  label: string;
  status: "confirmed" | "to_be_confirmed";
  source_quote: string;
  related_requirement_id: string | null;
  done: boolean;
}

export interface GapRadarCell {
  category: RequirementCategory;
  label: string;
  coverage: "confirmed" | "unclear" | "missing" | "excluded";
  note: string;
}

export type ConflictResolution =
  "open" | "chosen_by_user" | "confirmed_by_client";

export interface ConflictSide {
  requirement_id: string;
  title: string;
  claim_key: string;
  source_quote: string;
  source_start: number | null;
  source_end: number | null;
  polarity: Polarity;
  status: RequirementStatus;
}

export interface Conflict {
  id: string;
  family: string;
  category: RequirementCategory;
  resolution: ConflictResolution;
  sides: ConflictSide[];
  explanation: string;
  /** Index into sides when resolution is chosen_by_user or confirmed_by_client. */
  chosen_side_index: number | null;
}

export interface AnalysisMeta {
  mode: "hybrid" | "rules-only";
  azure_attempted: boolean;
  azure_ok: boolean;
  azure_error: string | null;
  /** Additive provider identity (azure | openai | none). */
  provider_id: string;
  provider_ok: boolean;
  dropped_unverified: number;
  demoted_to_unclear: number;
  open_conflicts: number;
  input_length: number;
  analysed_at: string;
  quote_repair_attempted: boolean;
  quote_repair_fixed: number;
  unused_clause_count: number;
}

export interface CoverageSpan {
  start: number;
  end: number;
  text: string;
  covered: boolean;
  related_requirement_ids: string[];
  related_term_ids?: import("../commercial/terms").TermId[];
}

export interface CoverageReport {
  spans: CoverageSpan[];
  covered_chars: number;
  total_meaningful_chars: number;
  coverage_ratio: number;
  unused: CoverageSpan[];
}

export type InventionVerdict =
  "backed" | "partial" | "invented" | "contradictory" | "placeholder";

export interface InventionAuditItem {
  section_id: string;
  line: string;
  verdict: InventionVerdict;
  related_requirement_ids: string[];
  note: string;
}

export interface InventionAuditReport {
  items: InventionAuditItem[];
  summary: Record<InventionVerdict, number>;
}

export interface ReadinessScore {
  score: number;
  band: "not_ready" | "needs_clarification" | "ready_to_plan";
  confirmed_weight: number;
  total_weight: number;
  open_labels: string[];
}

/** Attached resolve graph — mirrors DependencyGraph without importing it here. */
export interface AnalysisDependencyGraph {
  nodes: Array<{
    id: string;
    ref_id: string;
    kind: "requirement" | "question" | "conflict";
    label: string;
    status: "resolved" | "unresolved" | "blocked";
  }>;
  edges: Array<{
    from: string;
    to: string;
    kind: "resolves" | "blocks";
  }>;
  cycles?: string[][];
}

export interface AnalysisClarificationPlan {
  question_ids: string[];
  estimated_score: number;
  target_band: ReadinessScore["band"];
}

export interface AnalysisResult {
  original_request: string;
  source_pages?: import("../evidence/sources").SourcePage[];
  /**
   * Verbatim client follow-up text used as reply evidence.
   * Highlight offsets for provenance=client_reply are relative to
   * original_request + "\\n\\n[Client Follow-Up Reply]\\n" + reply_evidence.
   */
  reply_evidence?: string;
  commercial_answers?: import("../commercial/terms").CommercialAnswers;
  commercial: import("../commercial/evaluate").CommercialReport;
  requirements: Requirement[];
  conflicts: Conflict[];
  ambiguities: AmbiguityHit[];
  gaps: GapRadarCell[];
  questions: ClarificationQuestion[];
  brief: BriefSection[];
  checklist: ChecklistItem[];
  coverage: CoverageReport;
  invention_audit: InventionAuditReport;
  readiness: ReadinessScore;
  /** Ask/resolve order graph derived after merge. */
  dependency_graph: AnalysisDependencyGraph;
  /** Minimum clarification set toward ready-to-plan. */
  clarification_plan: AnalysisClarificationPlan;
  meta: AnalysisMeta;
}

export interface CandidateRequirement {
  title: string;
  category: RequirementCategory;
  proposed_status: RequirementStatus;
  source_quote: string;
  explanation: string;
  missing_details?: string[];
  provenance?: "rules" | "azure";
  polarity?: Polarity;
  claim_key?: string;
  intent?: RequirementIntent;
}

export interface AzureProposal {
  candidates: Array<
    Omit<CandidateRequirement, "provenance"> & {
      provenance?: "azure";
    }
  >;
  questions?: Array<{
    question: string;
    priority?: 1 | 2 | 3;
    addresses?: string;
    category?: RequirementCategory;
  }>;
}
