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
  evidenceCorpus,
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
export { conflictFamily } from "./semantic";
export { auditBriefInvention } from "./artifacts/invention-audit";
export type {
  InventionAuditReport,
  InventionAuditItem,
  InventionVerdict,
} from "./artifacts/invention-audit";
export { analyzeImpact } from "./impact/analyze";
export type {
  ImpactChangedClaim,
  ImpactReport,
  ImpactRiskCode,
  ImpactRiskFlag,
  ImpactSeverity,
} from "./impact/analyze";
export { canonicalizeConfirmedScope } from "./snapshot/canonicalize";
export { hashCanonical } from "./snapshot/hash-node";
export {
  askOrder,
  buildDependencyGraph,
  detectCycles,
  topoOrder,
} from "./dependencies/graph";
export type {
  DecisionEdge,
  DecisionEdgeKind,
  DecisionNode,
  DecisionNodeKind,
  DecisionNodeStatus,
  DependencyGraph,
} from "./dependencies/graph";
export { optimizeClarifications } from "./clarification/optimize";
export type { ClarificationPlan } from "./clarification/optimize";
export { buildAcceptanceCriteria } from "./acceptance/build";
export type {
  AcceptanceCriterion,
  AcceptanceCriterionStatus,
} from "./acceptance/build";
export { buildWorkPack } from "./work-pack/build";
export type { WorkPack, WorkTask } from "./work-pack/build";
export { buildClientMessage } from "./compose/message";
export type { ClientMessage } from "./compose/message";
export { buildExportDocument } from "./export/document";
export type {
  BuildExportDocumentOptions,
  ExportBlockNode,
  ExportDocument,
  ExportListItemNode,
  ExportListNode,
  ExportParagraphNode,
  ExportSectionNode,
} from "./export/document";
