/** Public core API — pure TypeScript analysis engine. */
export * from "./domain";
export {
  analyzeRequest,
  type AnalyzeOptions,
} from "./pipeline/analyze";
export { verifyExactQuote, verifyOffsets } from "./evidence/verify-quote";
export { buildBrief, buildChecklist, briefToPlainText } from "./artifacts/brief";
export { detectVagueTerms } from "./rules/vague";
export { extractRuleCandidates } from "./rules/extract-rules";
export { mergeAndVerify } from "./merge";
export {
  buildConflictLedger,
  openConflictCategories,
} from "./conflicts/ledger";
export { compareAnalyses } from "./drift/compare";
export type { DriftReport, DriftItem, DriftKind } from "./drift/compare";
export {
  applyReply,
  chooseConflictSide,
} from "./reply/apply";
export type {
  ApplyReplyInput,
  ApplyReplyResult,
  ReplyAnswer,
} from "./reply/apply";
export { scoreReadiness } from "./readiness/score";
export type { ReadinessScore } from "./readiness/score";
export {
  buildCoverageLedger,
  segmentMeaningfulClauses,
} from "./coverage/ledger";
export type { CoverageReport, CoverageSpan } from "./coverage/ledger";
export { extractOpenVocabCandidates } from "./rules/open-vocab";
export { auditBriefInvention } from "./artifacts/invention-audit";
export type {
  InventionAuditReport,
  InventionAuditItem,
  InventionVerdict,
} from "./artifacts/invention-audit";
