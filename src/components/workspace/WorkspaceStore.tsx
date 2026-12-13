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
import type { AnalysisResult } from "@/lib/engine";
import { MIN_REQUEST_CHARS } from "@/lib/engine";
import type { ApplyReplyResult } from "@/core/reply/apply";
import {
  AnalyzeStreamError,
  analyzeRequestStream,
} from "@/lib/analyze-stream-client";
import {
  sfxAnalyseDone,
  sfxAnalyseError,
  sfxConfirm,
  sfxConflict,
  sfxStageTick,
} from "@/lib/sfx";
import {
  clearDraft,
  createEmptyDraft,
  loadDraft,
  saveDraft,
  takeCeremonyIntake,
  type DraftV2,
  type WorkspaceStage,
} from "@/lib/storage";

import {
  initialState,
  reducer,
  isAnalysisStale,
  type WorkspaceState,
  type Action,
} from "./workspace-state";

type WorkspaceContextValue = {
  state: WorkspaceState;
  draft: DraftV2;
  dispatch: React.Dispatch<Action>;
  analyse: (opts?: { recover?: boolean }) => Promise<void>;
  compare: () => Promise<void>;
  submitReplies: () => Promise<void>;
  chooseConflict: (conflictId: string, sideIndex: number) => Promise<void>;
  clearAll: () => void;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function useWorkspaceDraft(state: WorkspaceState): DraftV2 {
  const {
    request,
    sources,
    result,
    stage,
    protectBaseline,
    protectRevision,
    checklistDone,
    replyAnswers,
    snapshot,
    acceptance,
    workPack,
  } = state;
  return useMemo(
    () => ({
      ...createEmptyDraft(),
      request,
      sources,
      result,
      stage,
      protectBaseline,
      protectRevision,
      checklistDone,
      replyAnswers,
      snapshot,
      acceptance,
      workPack,
    }),
    [
      request,
      sources,
      result,
      stage,
      protectBaseline,
      protectRevision,
      checklistDone,
      replyAnswers,
      snapshot,
      acceptance,
      workPack,
    ],
  );
}

export function WorkspaceProvider({
  children,
  initialStage = "analyse",
  projectDraft,
}: {
  children: ReactNode;
  initialStage?: WorkspaceStage;
  projectDraft?: DraftV2;
}) {
  const [state, dispatch] = useReducer(reducer, undefined, initialState);
  const hydratedRef = useRef(false);
  const autoAnalyseCeremonyRef = useRef(false);

  // localStorage + ceremony restore (external system sync)
  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;
    if (projectDraft) {
      dispatch({ type: "HYDRATE", state: projectDraft });
      return;
    }
    const draft = loadDraft();
    const ceremony = takeCeremonyIntake();
    if (ceremony) {
      // New landing request must not keep a stale ledger/snapshot from a prior draft.
      autoAnalyseCeremonyRef.current = true;
      dispatch({
        type: "HYDRATE",
        state: {
          request: ceremony.request,
          sources: ceremony.sources,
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
          streamStage: null,
          streamPartial: null,
          loading: false,
          error: null,
          toast: null,
        },
      });
      return;
    }
    const request = draft?.request ?? "";
    const result = draft?.result ?? null;
    const sources = draft?.sources ?? [];
    const diverged = isAnalysisStale({ request, sources, result });
    dispatch({
      type: "HYDRATE",
      state: {
        request,
        sources,
        result,
        stage: diverged ? "analyse" : (draft?.stage ?? initialStage),
        protectBaseline: draft?.protectBaseline ?? "",
        protectRevision: draft?.protectRevision ?? "",
        checklistDone: diverged ? {} : (draft?.checklistDone ?? {}),
        replyAnswers: diverged ? {} : (draft?.replyAnswers ?? {}),
        snapshot: diverged ? null : (draft?.snapshot ?? null),
        acceptance: diverged
          ? []
          : ((draft?.acceptance as WorkspaceState["acceptance"]) ?? []),
        workPack: diverged
          ? null
          : ((draft?.workPack as WorkspaceState["workPack"]) ?? null),
        protectCompare: null,
        toast: (() => {
          if (diverged) {
            return "Saved draft request no longer matches the ledger — re-analyse.";
          }
          if (draft !== null || typeof window === "undefined") return null;
          try {
            const stale =
              window.localStorage.getItem("briefready:draft:v2") != null ||
              window.localStorage.getItem("briefready:draft:v1") != null;
            return stale ? "Saved draft was invalid and was discarded." : null;
          } catch {
            return null;
          }
        })(),
      },
    });
  }, [initialStage, projectDraft]);

  const draft = useWorkspaceDraft(state);
  useEffect(() => {
    if (!state.hydrated || projectDraft) return;
    const result = saveDraft(draft);
    if (!result.ok) {
      dispatch({
        type: "SET_TOAST",
        toast:
          "Could not save draft in this browser (storage blocked or full).",
      });
    }
  }, [state.hydrated, projectDraft, draft]);

  const operationRef = useRef(0);
  const analyseAbortRef = useRef<AbortController | null>(null);
  const lastStageIdRef = useRef<string | null>(null);

  const cancelOperations = useCallback(() => {
    operationRef.current++;
    analyseAbortRef.current?.abort();
  }, []);

  useEffect(() => cancelOperations, [cancelOperations]);

  const analyse = useCallback(
    async (opts?: { recover?: boolean }) => {
      const gen = ++operationRef.current;
      analyseAbortRef.current?.abort();
      const abort = new AbortController();
      analyseAbortRef.current = abort;
      lastStageIdRef.current = null;

      dispatch({ type: "SET_ERROR", error: null });
      dispatch({ type: "CLEAR_STREAM" });
      dispatch({ type: "SET_LOADING", loading: true });
      try {
        const previous = state.result;
        const replies =
          previous?.reply_evidence &&
          !isAnalysisStale({
            request: state.request,
            sources: state.sources,
            result: previous,
          })
            ? {
                text: previous.reply_evidence,
                decisions: previous.source_pages?.find(
                  (p) => p.kind === "reply",
                )?.decisions,
              }
            : undefined;
        const data = await analyzeRequestStream(state.request, {
          replies,
          sources: state.sources.length ? state.sources : undefined,
          recover: opts?.recover === true,
          signal: abort.signal,
          onStage: (stage) => {
            if (gen !== operationRef.current) return;
            if (lastStageIdRef.current !== stage.id) {
              lastStageIdRef.current = stage.id;
              sfxStageTick();
            }
            dispatch({ type: "SET_STREAM_STAGE", stage });
          },
          onPartial: (partial) => {
            if (gen !== operationRef.current) return;
            dispatch({ type: "SET_STREAM_PARTIAL", partial });
          },
        });
        if (gen !== operationRef.current) return;
        dispatch({ type: "SET_RESULT", result: data, refresh: true });
        dispatch({ type: "SET_TOAST", toast: null });
        sfxAnalyseDone();
        if (data.conflicts.some((conflict) => conflict.resolution === "open")) {
          sfxConflict();
        }
        if (opts?.recover === true) {
          const unusedAfter = data.coverage?.unused?.length ?? 0;
          dispatch({
            type: "SET_TOAST",
            toast:
              unusedAfter > 0
                ? `Recovery finished — ${unusedAfter} clause(s) still unused (engine decides).`
                : "Recovery finished — unused clauses cleared or confirmed.",
          });
        }
        // Hold stream chrome one frame so the ledger paints over the preview.
        requestAnimationFrame(() => {
          if (gen === operationRef.current) {
            dispatch({ type: "CLEAR_STREAM" });
          }
        });
      } catch (err) {
        if (gen !== operationRef.current) return;
        if (
          (err instanceof DOMException && err.name === "AbortError") ||
          (err instanceof AnalyzeStreamError && err.status === 499)
        ) {
          dispatch({ type: "CLEAR_STREAM" });
          return;
        }
        sfxAnalyseError();
        dispatch({
          type: "SET_ERROR",
          error: err instanceof Error ? err.message : "Analysis failed",
        });
        dispatch({ type: "CLEAR_STREAM" });
      } finally {
        if (gen === operationRef.current) {
          dispatch({ type: "SET_LOADING", loading: false });
        }
      }
    },
    [state.request, state.sources, state.result],
  );

  // Ceremony → auto-start streaming analyse once request is hydrated.
  useEffect(() => {
    if (!state.hydrated || !autoAnalyseCeremonyRef.current) return;
    if (state.result || state.loading) return;
    const len = state.request.trim().length;
    if (!state.sources.length && len < MIN_REQUEST_CHARS) {
      autoAnalyseCeremonyRef.current = false;
      return;
    }
    autoAnalyseCeremonyRef.current = false;
    void analyse();
  }, [
    state.hydrated,
    state.request,
    state.sources,
    state.result,
    state.loading,
    analyse,
  ]);

  const compare = useCallback(async () => {
    const gen = ++operationRef.current;
    dispatch({ type: "SET_ERROR", error: null });
    dispatch({ type: "SET_LOADING", loading: true });
    try {
      const res = await fetch("/api/compare", {
        signal: AbortSignal.timeout(45_000),
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseline:
            (state.result?.source_pages || state.result?.reply_evidence) &&
            state.protectBaseline.trim() === state.result.original_request
              ? state.result
              : state.protectBaseline,
          revised: state.protectRevision,
        }),
      });
      const data = await res.json();
      if (gen !== operationRef.current) return;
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
      if (gen !== operationRef.current) return;
      dispatch({
        type: "SET_ERROR",
        error: err instanceof Error ? err.message : "Compare failed",
      });
    } finally {
      if (gen === operationRef.current) {
        dispatch({ type: "SET_LOADING", loading: false });
      }
    }
  }, [state.protectBaseline, state.protectRevision, state.result]);

  const submitReplies = useCallback(async () => {
    if (!state.result) return;
    const gen = ++operationRef.current;
    dispatch({ type: "SET_ERROR", error: null });
    dispatch({ type: "SET_LOADING", loading: true });
    try {
      const answers = Object.entries(state.replyAnswers)
        .filter(([, text]) => text.trim())
        .map(([question_id, answer_text]) => ({ question_id, answer_text }));
      const res = await fetch("/api/reply", {
        signal: AbortSignal.timeout(45_000),
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ analysis: state.result, answers }),
      });
      const data = await res.json();
      if (gen !== operationRef.current) return;
      if (!res.ok) throw new Error(data.error ?? "Reply failed");
      const payload = data.result ?? data;
      const next = payload.analysis ?? data.analysis;
      if (!next) throw new Error("Reply returned no analysis");
      const before = payload.readiness_before?.score;
      const after = payload.readiness_after?.score;
      const applied: ApplyReplyResult["applied"] = payload.applied ?? [];
      const okCount = applied.filter((answer) => answer.ok).length;
      const failCount = applied.length - okCount;
      if (okCount > 0) {
        const commercialOnly = applied.every(
          (a) => !a.ok || a.question_id.startsWith("commercial-"),
        );
        if (commercialOnly) dispatch({ type: "SET_COMMERCIAL", result: next });
        else dispatch({ type: "SET_RESULT", result: next });
        for (const answer of applied.filter((answer) => !answer.ok)) {
          const question = state.result.questions.find(
            (q) => q.id === answer.question_id,
          );
          const term = (next as AnalysisResult).commercial.items.find(
            (item) => item.question && item.question_id === answer.question_id,
          );
          const remaining = term
            ? { id: term.question_id }
            : (next as AnalysisResult).questions.find(
                (q) =>
                  q.category === question?.category &&
                  q.question === question.question,
              );
          if (remaining)
            dispatch({
              type: "SET_REPLY_ANSWER",
              questionId: remaining.id,
              answer: state.replyAnswers[answer.question_id],
            });
        }
        sfxConfirm();
      }
      const delta = applied.some((a) => a.question_id.startsWith("commercial-"))
        ? ` ${next.commercial.open} commercial terms open.`
        : typeof before === "number" && typeof after === "number"
          ? ` Readiness ${before} → ${after}.`
          : "";
      dispatch({
        type: "SET_TOAST",
        toast: `Replies: ${okCount} applied, ${failCount} rejected.${delta} ${applied.find((a) => !a.ok)?.reason ?? ""}`,
      });
    } catch (err) {
      if (gen !== operationRef.current) return;
      dispatch({
        type: "SET_ERROR",
        error: err instanceof Error ? err.message : "Reply failed",
      });
    } finally {
      if (gen === operationRef.current)
        dispatch({ type: "SET_LOADING", loading: false });
    }
  }, [state.result, state.replyAnswers]);

  const chooseConflict = useCallback(
    async (conflictId: string, sideIndex: number) => {
      if (!state.result) return;
      const gen = ++operationRef.current;
      dispatch({ type: "SET_ERROR", error: null });
      dispatch({ type: "SET_LOADING", loading: true });
      try {
        const res = await fetch("/api/reply", {
          signal: AbortSignal.timeout(45_000),
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            analysis: state.result,
            choose_conflict: { conflict_id: conflictId, side_index: sideIndex },
          }),
        });
        const data = await res.json();
        if (gen !== operationRef.current) return;
        if (!res.ok) throw new Error(data.error ?? "Conflict choice failed");
        const next = data.result?.analysis ?? data.analysis;
        if (!next) throw new Error("No analysis returned");
        dispatch({
          type: "SET_RESULT",
          result: next as AnalysisResult,
          preserveReplies: true,
        });
      } catch (err) {
        if (gen !== operationRef.current) return;
        dispatch({
          type: "SET_ERROR",
          error: err instanceof Error ? err.message : "Conflict choice failed",
        });
      } finally {
        if (gen === operationRef.current)
          dispatch({ type: "SET_LOADING", loading: false });
      }
    },
    [state.result],
  );

  const clearAll = useCallback(() => {
    cancelOperations();
    if (!projectDraft) clearDraft();
    dispatch({ type: "CLEAR" });
  }, [cancelOperations, projectDraft]);

  const value = useMemo(
    () => ({
      state,
      draft,
      dispatch,
      analyse,
      compare,
      submitReplies,
      chooseConflict,
      clearAll,
    }),
    [state, draft, analyse, compare, submitReplies, chooseConflict, clearAll],
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx)
    throw new Error("useWorkspace must be used within WorkspaceProvider");
  return ctx;
}
