/**
 * BriefReady domain types.
 * Safeguard contract: Azure proposes; verification engine decides; user retains final control.
 */

export type RequirementStatus = "confirmed" | "unclear" | "missing" | "excluded";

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
  | "rules"
  | "azure"
  | "azure+verified"
  | "manual"
  | "client_reply";

export type Polarity = "include" | "exclude";

/** Wave 1 intent ontology (partial now; fully used in Wave 1). */
export type RequirementIntent =
  | "deliverable"
  | "feature"
  | "constraint"
  | "exclusion"
  | "preference"
  | "current_state"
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

export interface AnalysisMeta {
  mode: "hybrid" | "rules-only";
  azure_attempted: boolean;
  azure_ok: boolean;
  azure_error: string | null;
  dropped_unverified: number;
  demoted_to_unclear: number;
  input_length: number;
  analysed_at: string;
}

export interface AnalysisResult {
  original_request: string;
  requirements: Requirement[];
  ambiguities: AmbiguityHit[];
  gaps: GapRadarCell[];
  questions: ClarificationQuestion[];
  brief: BriefSection[];
  checklist: ChecklistItem[];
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
