/**
 * Client-safe re-exports. Avoid importing `@/core` barrel (Node-only hashing).
 */
export type {
  AnalysisResult,
  Requirement,
  RequirementStatus,
  BriefSection,
  ChecklistItem,
  ClarificationQuestion,
  GapRadarCell,
} from "@/core/domain";
export { briefToPlainText } from "@/core/artifacts/brief";
export {
  MAX_REQUEST_CHARS,
  MIN_REQUEST_CHARS,
} from "@/core/domain/schemas";
