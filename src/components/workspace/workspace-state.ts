import { withCommercial } from "@/core/commercial/evaluate";
import { restoreSelections } from "@/core/reply/selection";
import type { EvidenceFile } from "@/core/evidence/sources";
import { isAnalysisStale } from "@/lib/projects";
export { isAnalysisStale };
import type { AnalysisResult, Requirement } from "@/lib/engine";
import type { DriftReport } from "@/core/drift/compare";
import type { ImpactReport } from "@/core/impact/analyze";
import type { AcceptanceCriterion } from "@/core/acceptance/build";
import type { WorkPack } from "@/core/work-pack/build";
import type {
  AnalyzeStreamPartial,
  AnalyzeStreamStage,
} from "@/lib/analyze-stream-client";
import {
  workspaceStageSchema,
  type WorkspaceStage,
  type ScopeSnapshot,
} from "@/lib/storage";

export type ProtectCompareState = {
  report: DriftReport;
  baseline: AnalysisResult;
  revised: AnalysisResult;
  impact: ImpactReport | null;
} | null;

export type WorkspaceState = {
  sources: EvidenceFile[];
  importing: boolean;
  request: string;
  result: AnalysisResult | null;
  stage: WorkspaceStage;
  stageChanges: number;
  protectBaseline: string;
  protectRevision: string;
  protectCompare: ProtectCompareState;
  replyAnswers: Record<string, string>;
  checklistDone: Record<string, boolean>;
  snapshot: ScopeSnapshot | null;
  acceptance: AcceptanceCriterion[];
  workPack: WorkPack | null;
  activeReq: Requirement | null;
  loading: boolean;
  streamStage: AnalyzeStreamStage | null;
  streamPartial: AnalyzeStreamPartial | null;
  error: string | null;
  toast: string | null;
  hydrated: boolean;
};

export type Action =
  | { type: "SET_SOURCES"; sources: EvidenceFile[] }
  | { type: "SET_IMPORTING"; importing: boolean }
  | { type: "HYDRATE"; state: Partial<WorkspaceState> }
  | { type: "SET_REQUEST"; request: string }
  | { type: "SET_STAGE"; stage: WorkspaceStage }
  | { type: "SET_LOADING"; loading: boolean }
  | { type: "SET_STREAM_STAGE"; stage: AnalyzeStreamStage | null }
  | { type: "SET_STREAM_PARTIAL"; partial: AnalyzeStreamPartial | null }
  | { type: "CLEAR_STREAM" }
  | { type: "SET_ERROR"; error: string | null }
  | { type: "SET_TOAST"; toast: string | null }
  | {
      type: "SET_RESULT";
      result: AnalysisResult | null;
      /** Keep draft clarification answers (e.g. conflict choose-side). */
      preserveReplies?: boolean;
      refresh?: boolean;
    }
  | { type: "SET_COMMERCIAL"; result: AnalysisResult }
  | { type: "SET_ACTIVE_REQ"; req: Requirement | null }
  | { type: "SET_PROTECT_BASELINE"; value: string }
  | { type: "SET_PROTECT_REVISION"; value: string }
  | { type: "SET_PROTECT_COMPARE"; value: ProtectCompareState }
  | { type: "SET_REPLY_ANSWER"; questionId: string; answer: string }
  | { type: "TOGGLE_CHECKLIST"; id: string }
  | { type: "UPDATE_BRIEF_SECTION"; id: string; body: string }
  | {
      type: "SET_SNAPSHOT";
      snapshot: ScopeSnapshot | null;
      source: AnalysisResult;
    }
  | {
      type: "SET_ACCEPTANCE";
      acceptance: AcceptanceCriterion[];
      source: AnalysisResult;
    }
  | { type: "SET_WORK_PACK"; workPack: WorkPack | null; source: AnalysisResult }
  | { type: "CLEAR" };

export function initialState(): WorkspaceState {
  return {
    request: "",
    sources: [],
    importing: false,
    result: null,
    stage: "analyse",
    stageChanges: 0,
    protectBaseline: "",
    protectRevision: "",
    protectCompare: null,
    replyAnswers: {},
    checklistDone: {},
    snapshot: null,
    acceptance: [],
    workPack: null,
    activeReq: null,
    loading: false,
    streamStage: null,
    streamPartial: null,
    error: null,
    toast: null,
    hydrated: false,
  };
}

function ledgerKey(result: AnalysisResult) {
  return JSON.stringify(
    result.requirements.map((r) => [
      r.id,
      r.category,
      r.claim_key,
      r.title,
      r.polarity,
      r.status,
      r.intent,
      r.source_start,
      r.source_end,
      r.superseded_by,
    ]),
  );
}

export function reducer(state: WorkspaceState, action: Action): WorkspaceState {
  switch (action.type) {
    case "HYDRATE":
      return { ...state, ...action.state, hydrated: true };
    case "SET_IMPORTING":
      return { ...state, importing: action.importing };
    case "SET_SOURCES":
      // Discard derived copies when a file is removed or its authority changes.
      return {
        ...state,
        sources: action.sources,
        result: null,
        activeReq: null,
        checklistDone: {},
        replyAnswers: {},
        snapshot: null,
        acceptance: [],
        workPack: null,
        protectCompare: null,
        protectBaseline:
          state.protectBaseline === state.result?.original_request
            ? ""
            : state.protectBaseline,
        error: null,
      };
    case "SET_REQUEST": {
      const request = action.request;
      const diverged = isAnalysisStale({
        request,
        sources: state.sources,
        result: state.result,
      });
      if (!diverged) {
        return { ...state, request };
      }
      // Source text no longer matches the analysed corpus — drop derived
      // artefacts so Protect/Export cannot ship a stale fingerprint.
      return {
        ...state,
        request,
        activeReq: null,
        checklistDone: {},
        snapshot: null,
        acceptance: [],
        workPack: null,
        protectCompare: null,
      };
    }
    case "SET_STAGE":
      if (state.stage === action.stage) return state;
      return {
        ...state,
        stage: action.stage,
        stageChanges: state.stageChanges + 1,
        toast: null,
        error: null,
      };
    case "SET_LOADING":
      return { ...state, loading: action.loading };
    case "SET_STREAM_STAGE":
      return { ...state, streamStage: action.stage };
    case "SET_STREAM_PARTIAL":
      // Preview only — never written to draft.result / snapshot / export.
      return { ...state, streamPartial: action.partial };
    case "CLEAR_STREAM":
      return { ...state, streamStage: null, streamPartial: null };
    case "SET_ERROR":
      return { ...state, error: action.error };
    case "SET_TOAST":
      return { ...state, toast: action.toast };
    case "SET_RESULT": {
      // Re-running extraction against identical evidence should not undo
      // client decisions. Changed sources and adopted comparisons start fresh.
      let result = action.result;
      const previous = state.result;
      if (
        action.refresh &&
        previous &&
        result &&
        !isAnalysisStale(state) &&
        !isAnalysisStale({ ...state, result })
      ) {
        // A response without our submitted replies cannot replace a reviewed draft.
        if (
          previous.reply_evidence &&
          previous.reply_evidence !== result.reply_evidence
        )
          return {
            ...state,
            error:
              "The analysis omitted your replies. Your reviewed draft was kept.",
          };
        if (previous.commercial_answers)
          result = withCommercial({
            ...result,
            commercial_answers: previous.commercial_answers,
          });
        result = restoreSelections(previous, result);
        // Keep edited sections, pending answers, the fingerprint and task state
        // when the same ledger and questions are returned on a retry.
        if (ledgerKey(previous) === ledgerKey(result)) {
          const refreshedQuestions = result.questions;
          const pending = Object.fromEntries(
            Object.entries(state.replyAnswers).filter(([id]) => {
              if (id.startsWith("commercial-")) return true;
              const question = previous.questions.find((q) => q.id === id);
              return (
                question &&
                refreshedQuestions.some(
                  (q) => q.id === id && q.question === question.question,
                )
              );
            }),
          );
          return {
            ...state,
            replyAnswers: pending,
            result: { ...result, brief: previous.brief },
          };
        }
      }
      return {
        ...state,
        result,
        activeReq: null,
        // Follow the analysed request until the user customises the comparison.
        protectBaseline:
          action.result &&
          (!state.protectBaseline.trim() ||
            state.protectBaseline.trim() === state.result?.original_request)
            ? action.result.original_request
            : state.protectBaseline,
        // Invalidate derived artefacts tied to the previous ledger
        checklistDone: {},
        snapshot: null,
        acceptance: [],
        workPack: null,
        protectCompare: null,
        replyAnswers: action.preserveReplies ? state.replyAnswers : {},
      };
    }
    case "SET_COMMERCIAL": {
      if (!state.result) return state;
      const { commercial, commercial_answers } = action.result;
      // These answers leave the confirmed project ledger and its signature intact.
      const replyAnswers = { ...state.replyAnswers };
      for (const item of commercial.items)
        if (!item.question) delete replyAnswers[item.question_id];
      return {
        ...state,
        result: { ...state.result, commercial, commercial_answers },
        replyAnswers,
      };
    }
    case "SET_ACTIVE_REQ":
      return { ...state, activeReq: action.req };
    case "SET_PROTECT_BASELINE":
      return {
        ...state,
        protectBaseline: action.value,
        protectCompare: null,
      };
    case "SET_PROTECT_REVISION":
      return {
        ...state,
        protectRevision: action.value,
        protectCompare: null,
      };
    case "SET_PROTECT_COMPARE":
      if (
        action.value &&
        (state.protectBaseline.trim() !==
          action.value.baseline.original_request ||
          state.protectRevision.trim() !==
            action.value.revised.original_request)
      )
        return state;
      return { ...state, protectCompare: action.value };
    case "SET_REPLY_ANSWER":
      return {
        ...state,
        replyAnswers: {
          ...state.replyAnswers,
          [action.questionId]: action.answer,
        },
      };
    case "TOGGLE_CHECKLIST":
      return {
        ...state,
        checklistDone: {
          ...state.checklistDone,
          [action.id]: !state.checklistDone[action.id],
        },
      };
    case "UPDATE_BRIEF_SECTION": {
      if (!state.result) return state;
      const section = state.result.brief.find((s) => s.id === action.id);
      if (!section || section.body === action.body) return state;
      return {
        ...state,
        result: {
          ...state.result,
          brief: state.result.brief.map((s) =>
            s.id === action.id
              ? {
                  ...s,
                  body: action.body,
                  // Edits are no longer engine-confirmed evidence
                  status: "to_be_confirmed" as const,
                }
              : s,
          ),
        },
        snapshot: null,
        acceptance: [],
        workPack: null,
      };
    }
    case "SET_SNAPSHOT":
      if (state.result !== action.source || isAnalysisStale(state))
        return state;
      return { ...state, snapshot: action.snapshot };
    case "SET_ACCEPTANCE":
      if (state.result !== action.source || isAnalysisStale(state))
        return state;
      return { ...state, acceptance: action.acceptance };
    case "SET_WORK_PACK":
      if (state.result !== action.source || isAnalysisStale(state))
        return state;
      return { ...state, workPack: action.workPack };
    case "CLEAR":
      return { ...initialState(), hydrated: true };
    default:
      return state;
  }
}

export function parseStageParam(raw: string | null): WorkspaceStage {
  const parsed = workspaceStageSchema.safeParse(raw);
  return parsed.success ? parsed.data : "analyse";
}
