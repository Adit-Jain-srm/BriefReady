"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from "react";
import type { AnalysisResult, Requirement } from "@/lib/engine";
import type { DriftReport } from "@/core/drift/compare";
import type { ImpactReport } from "@/core/impact/analyze";
import type { AcceptanceCriterion } from "@/core/acceptance/build";
import type { WorkPack } from "@/core/work-pack/build";
import {
  clearDraft,
  createEmptyDraft,
  loadDraft,
  saveDraft,
  takeCeremonyRequest,
  type ScopeSnapshot,
  type WorkspaceStage,
  workspaceStageSchema,
} from "@/lib/storage";
import {
  sfxAnalyseError,
  sfxConfirm,
  sfxConflict,
} from "@/lib/sfx";

export type ProtectCompareState = {
  report: DriftReport;
  baseline: AnalysisResult;
  revised: AnalysisResult;
  impact: ImpactReport | null;
} | null;

export type WorkspaceState = {
  request: string;
  result: AnalysisResult | null;
  stage: WorkspaceStage;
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
  error: string | null;
  toast: string | null;
  copied: string | null;
  hydrated: boolean;
};

type Action =
  | { type: "HYDRATE"; state: Partial<WorkspaceState> }
  | { type: "SET_REQUEST"; request: string }
  | { type: "SET_STAGE"; stage: WorkspaceStage }
  | { type: "SET_LOADING"; loading: boolean }
  | { type: "SET_ERROR"; error: string | null }
  | { type: "SET_TOAST"; toast: string | null }
  | { type: "SET_COPIED"; copied: string | null }
  | { type: "SET_RESULT"; result: AnalysisResult | null }
  | { type: "SET_ACTIVE_REQ"; req: Requirement | null }
  | { type: "SET_PROTECT_BASELINE"; value: string }
  | { type: "SET_PROTECT_REVISION"; value: string }
  | { type: "SET_PROTECT_COMPARE"; value: ProtectCompareState }
  | { type: "SET_REPLY_ANSWER"; questionId: string; answer: string }
  | { type: "TOGGLE_CHECKLIST"; id: string }
  | { type: "UPDATE_BRIEF_SECTION"; id: string; body: string }
  | { type: "SET_SNAPSHOT"; snapshot: ScopeSnapshot | null }
  | { type: "SET_ACCEPTANCE"; acceptance: AcceptanceCriterion[] }
  | { type: "SET_WORK_PACK"; workPack: WorkPack | null }
  | { type: "CLEAR" };

function initialState(): WorkspaceState {
  return {
    request: "",
    result: null,
    stage: "analyse",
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
    error: null,
    toast: null,
    copied: null,
    hydrated: false,
  };
}

function reducer(state: WorkspaceState, action: Action): WorkspaceState {
  switch (action.type) {
    case "HYDRATE":
      return { ...state, ...action.state, hydrated: true };
    case "SET_REQUEST":
      return { ...state, request: action.request };
    case "SET_STAGE":
      return { ...state, stage: action.stage };
    case "SET_LOADING":
      return { ...state, loading: action.loading };
    case "SET_ERROR":
      return { ...state, error: action.error };
    case "SET_TOAST":
      return { ...state, toast: action.toast };
    case "SET_COPIED":
      return { ...state, copied: action.copied };
    case "SET_RESULT":
      return {
        ...state,
        result: action.result,
        activeReq: null,
        // Invalidate derived artefacts tied to the previous ledger
        snapshot: null,
        acceptance: [],
        workPack: null,
        protectCompare: null,
      };
    case "SET_ACTIVE_REQ":
      return { ...state, activeReq: action.req };
    case "SET_PROTECT_BASELINE":
      return { ...state, protectBaseline: action.value };
    case "SET_PROTECT_REVISION":
      return { ...state, protectRevision: action.value };
    case "SET_PROTECT_COMPARE":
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
      return {
        ...state,
        result: {
          ...state.result,
          brief: state.result.brief.map((s) =>
            s.id === action.id
              ? {
                  ...s,
                  body: action.body,
                  status:
                    action.body.trim().toLowerCase() === "to be confirmed"
                      ? "to_be_confirmed"
                      : s.status,
                }
              : s,
          ),
        },
      };
    }
    case "SET_SNAPSHOT":
      return { ...state, snapshot: action.snapshot };
    case "SET_ACCEPTANCE":
      return { ...state, acceptance: action.acceptance };
    case "SET_WORK_PACK":
      return { ...state, workPack: action.workPack };
    case "CLEAR":
      return { ...initialState(), hydrated: true };
    default:
      return state;
  }
}

type WorkspaceContextValue = {
  state: WorkspaceState;
  dispatch: React.Dispatch<Action>;
  setStage: (stage: WorkspaceStage) => void;
  /** Set by WorkspaceShell so stages keep ?stage= in sync. */
  navigateStage: (stage: WorkspaceStage) => void;
  registerNavigate: (fn: (stage: WorkspaceStage) => void) => void;
  analyse: (opts?: { recover?: boolean }) => Promise<void>;
  compare: () => Promise<void>;
  submitReplies: () => Promise<void>;
  chooseConflict: (conflictId: string, sideIndex: number) => Promise<void>;
  clearAll: () => void;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function parseStageParam(raw: string | null): WorkspaceStage {
  const parsed = workspaceStageSchema.safeParse(raw);
  return parsed.success ? parsed.data : "analyse";
}

export function WorkspaceProvider({
  children,
  initialStage = "analyse",
}: {
  children: ReactNode;
  initialStage?: WorkspaceStage;
}) {
  const [state, dispatch] = useReducer(reducer, undefined, initialState);
  const hydratedRef = useRef(false);
  const navigateRef = useRef<(stage: WorkspaceStage) => void>((stage) => {
    dispatch({ type: "SET_STAGE", stage });
  });

  const registerNavigate = useCallback(
    (fn: (stage: WorkspaceStage) => void) => {
      navigateRef.current = fn;
    },
    [],
  );

  const navigateStage = useCallback((stage: WorkspaceStage) => {
    navigateRef.current(stage);
  }, []);

  // localStorage + ceremony restore (external system sync)
  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;
    const draft = loadDraft();
    const ceremony = takeCeremonyRequest();
    if (ceremony) {
      // New landing request must not keep a stale ledger/snapshot from a prior draft.
      dispatch({
        type: "HYDRATE",
        state: {
          request: ceremony,
          result: null,
          stage: "analyse",
          protectBaseline: "",
          protectRevision: "",
          checklistDone: {},
          snapshot: null,
          acceptance: [],
          workPack: null,
          protectCompare: null,
          replyAnswers: {},
          toast: draft
            ? "Loaded ceremony request — prior draft ledger cleared."
            : null,
        },
      });
      return;
    }
    dispatch({
      type: "HYDRATE",
      state: {
        request: draft?.request ?? "",
        result: draft?.result ?? null,
        stage: draft?.stage ?? initialStage,
        protectBaseline: draft?.protectBaseline ?? "",
        protectRevision: draft?.protectRevision ?? "",
        checklistDone: draft?.checklistDone ?? {},
        replyAnswers: draft?.replyAnswers ?? {},
        snapshot: draft?.snapshot ?? null,
        acceptance: (draft?.acceptance as WorkspaceState["acceptance"]) ?? [],
        workPack: (draft?.workPack as WorkspaceState["workPack"]) ?? null,
        toast: (() => {
          if (draft !== null || typeof window === "undefined") return null;
          try {
            const stale =
              window.localStorage.getItem("briefready:draft:v2") != null ||
              window.localStorage.getItem("briefready:draft:v1") != null;
            return stale
              ? "Saved draft was invalid and was discarded."
              : null;
          } catch {
            return null;
          }
        })(),
      },
    });
  }, [initialStage]);

  useEffect(() => {
    if (!state.hydrated) return;
    const result = saveDraft({
      ...createEmptyDraft(),
      request: state.request,
      result: state.result,
      stage: state.stage,
      protectBaseline: state.protectBaseline,
      protectRevision: state.protectRevision,
      checklistDone: state.checklistDone,
      replyAnswers: state.replyAnswers,
      snapshot: state.snapshot,
      acceptance: state.acceptance,
      workPack: state.workPack,
      updatedAt: new Date().toISOString(),
    });
    if (!result.ok) {
      dispatch({
        type: "SET_TOAST",
        toast: "Could not save draft in this browser (storage blocked or full).",
      });
    }
  }, [
    state.hydrated,
    state.request,
    state.result,
    state.stage,
    state.protectBaseline,
    state.protectRevision,
    state.checklistDone,
    state.replyAnswers,
    state.snapshot,
    state.acceptance,
    state.workPack,
  ]);

  const setStage = useCallback((stage: WorkspaceStage) => {
    dispatch({ type: "SET_STAGE", stage });
  }, []);

  const analyse = useCallback(async (opts?: { recover?: boolean }) => {
    dispatch({ type: "SET_ERROR", error: null });
    dispatch({ type: "SET_LOADING", loading: true });
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          request: state.request,
          recover: opts?.recover === true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Analysis failed");
      const analysis = data as AnalysisResult;
      dispatch({ type: "SET_RESULT", result: analysis });
      if (!state.protectBaseline.trim()) {
        dispatch({ type: "SET_PROTECT_BASELINE", value: state.request });
      }
      if (analysis.conflicts.some((conflict) => conflict.resolution === "open")) {
        sfxConflict();
      }
    } catch (err) {
      dispatch({
        type: "SET_ERROR",
        error: err instanceof Error ? err.message : "Analysis failed",
      });
      sfxAnalyseError();
    } finally {
      dispatch({ type: "SET_LOADING", loading: false });
    }
  }, [state.request, state.protectBaseline]);

  const compare = useCallback(async () => {
    dispatch({ type: "SET_ERROR", error: null });
    dispatch({ type: "SET_LOADING", loading: true });
    try {
      const res = await fetch("/api/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseline: state.protectBaseline,
          revised: state.protectRevision,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Compare failed");
      dispatch({
        type: "SET_PROTECT_COMPARE",
        value: {
          report: data.report,
          baseline: data.baseline,
          revised: data.revised,
          impact: data.impact ?? null,
        },
      });
      if (data.report.summary.conflicted > 0) {
        sfxConflict();
      }
    } catch (err) {
      dispatch({
        type: "SET_ERROR",
        error: err instanceof Error ? err.message : "Compare failed",
      });
    } finally {
      dispatch({ type: "SET_LOADING", loading: false });
    }
  }, [state.protectBaseline, state.protectRevision]);

  const submitReplies = useCallback(async () => {
    if (!state.result) return;
    dispatch({ type: "SET_ERROR", error: null });
    dispatch({ type: "SET_LOADING", loading: true });
    try {
      const answers = Object.entries(state.replyAnswers)
        .filter(([, text]) => text.trim())
        .map(([question_id, answer_text]) => ({ question_id, answer_text }));
      const res = await fetch("/api/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ analysis: state.result, answers }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Reply failed");
      const next = data.result?.analysis ?? data.analysis;
      if (!next) throw new Error("Reply returned no analysis");
      dispatch({ type: "SET_RESULT", result: next as AnalysisResult });
      dispatch({ type: "SET_TOAST", toast: "Replies applied where verifiable." });
      sfxConfirm();
    } catch (err) {
      dispatch({
        type: "SET_ERROR",
        error: err instanceof Error ? err.message : "Reply failed",
      });
    } finally {
      dispatch({ type: "SET_LOADING", loading: false });
    }
  }, [state.result, state.replyAnswers]);

  const chooseConflict = useCallback(
    async (conflictId: string, sideIndex: number) => {
      if (!state.result) return;
      dispatch({ type: "SET_ERROR", error: null });
      dispatch({ type: "SET_LOADING", loading: true });
      try {
        const res = await fetch("/api/reply", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            analysis: state.result,
            choose_conflict: { conflict_id: conflictId, side_index: sideIndex },
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Conflict choice failed");
        const next = data.result?.analysis ?? data.analysis;
        if (!next) throw new Error("No analysis returned");
        dispatch({ type: "SET_RESULT", result: next as AnalysisResult });
      } catch (err) {
        dispatch({
          type: "SET_ERROR",
          error: err instanceof Error ? err.message : "Conflict choice failed",
        });
      } finally {
        dispatch({ type: "SET_LOADING", loading: false });
      }
    },
    [state.result],
  );

  const clearAll = useCallback(() => {
    clearDraft();
    dispatch({ type: "CLEAR" });
    navigateRef.current("analyse");
  }, []);

  const value = useMemo(
    () => ({
      state,
      dispatch,
      setStage,
      navigateStage,
      registerNavigate,
      analyse,
      compare,
      submitReplies,
      chooseConflict,
      clearAll,
    }),
    [
      state,
      setStage,
      navigateStage,
      registerNavigate,
      analyse,
      compare,
      submitReplies,
      chooseConflict,
      clearAll,
    ],
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used within WorkspaceProvider");
  return ctx;
}
