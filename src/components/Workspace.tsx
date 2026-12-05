"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle,
  Copy,
  CircleNotch,
  Trash,
  WarningCircle,
} from "@phosphor-icons/react";
import type { AnalysisResult, Requirement } from "@/lib/engine";
import { briefToPlainText, MAX_REQUEST_CHARS, MIN_REQUEST_CHARS } from "@/lib/engine";
import { copyText } from "@/lib/clipboard";
import { clearDraft, loadDraft, saveDraft } from "@/lib/storage";
import { SAMPLE_DETAILED, SAMPLE_REQUEST } from "@/lib/samples";
import { EvidencePane } from "@/components/EvidencePane";
import { StatusBadge } from "@/components/StatusBadge";
import { cn } from "@/lib/utils";

type Tab = "ledger" | "gaps" | "brief" | "questions";

export function Workspace() {
  const [request, setRequest] = useState("");
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("ledger");
  const [activeReq, setActiveReq] = useState<Requirement | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const draft = loadDraft();
    if (draft) {
      setRequest(draft.request);
      setResult(draft.result);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveDraft({
      request,
      result,
      updatedAt: new Date().toISOString(),
    });
  }, [request, result, hydrated]);

  const highlight = useMemo(() => {
    if (!activeReq || activeReq.source_start == null || activeReq.source_end == null) {
      return null;
    }
    return { start: activeReq.source_start, end: activeReq.source_end };
  }, [activeReq]);

  const onAnalyse = useCallback(async () => {
    setError(null);
    setLoading(true);
    setActiveReq(null);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Analysis failed");
      }
      setResult(data as AnalysisResult);
      setTab("ledger");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analysis failed");
    } finally {
      setLoading(false);
    }
  }, [request]);

  const handleCopy = async (label: string, text: string) => {
    const ok = await copyText(text);
    if (ok) {
      setCopied(label);
      setTimeout(() => setCopied(null), 1800);
    }
  };

  const questionsText =
    result?.questions.map((q, i) => `${i + 1}. ${q.question}`).join("\n") ?? "";

  const briefText = result
    ? briefToPlainText(result.original_request, result.brief)
    : "";

  const updateBriefSection = (id: string, body: string) => {
    if (!result) return;
    setResult({
      ...result,
      brief: result.brief.map((s) =>
        s.id === id
          ? {
              ...s,
              body,
              status:
                body.trim().toLowerCase() === "to be confirmed"
                  ? "to_be_confirmed"
                  : s.status,
            }
          : s,
      ),
    });
  };

  const updateQuestion = (id: string, question: string) => {
    if (!result) return;
    setResult({
      ...result,
      questions: result.questions.map((q) =>
        q.id === id ? { ...q, question } : q,
      ),
    });
  };

  const clearAll = () => {
    setRequest("");
    setResult(null);
    setActiveReq(null);
    setError(null);
    clearDraft();
  };

  const len = request.trim().length;
  const tooShort = len > 0 && len < MIN_REQUEST_CHARS;
  const tooLong = len > MAX_REQUEST_CHARS;

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-4 py-4 md:px-6">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-muted">
              BriefReady
            </p>
            <h1 className="text-lg font-semibold tracking-tight md:text-xl">
              From vague requests to verified expectations
            </h1>
          </div>
          <button
            type="button"
            onClick={clearAll}
            className="inline-flex items-center gap-1.5 border border-line px-3 py-2 text-sm text-muted transition hover:border-ink hover:text-ink active:scale-[0.98]"
          >
            <Trash size={16} />
            Clear
          </button>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-[1400px] flex-1 gap-6 px-4 py-6 md:px-6 lg:grid-cols-2">
        {/* Capture */}
        <section className="flex flex-col gap-3">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold tracking-tight">
                1. Capture
              </h2>
              <p className="text-sm text-muted">
                Paste one project request. Original wording is preserved.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                className="text-xs text-muted underline-offset-2 hover:text-ink hover:underline"
                onClick={() => setRequest(SAMPLE_REQUEST)}
              >
                Sample
              </button>
              <button
                type="button"
                className="text-xs text-muted underline-offset-2 hover:text-ink hover:underline"
                onClick={() => setRequest(SAMPLE_DETAILED)}
              >
                Detailed
              </button>
            </div>
          </div>

          <textarea
            value={request}
            onChange={(e) => setRequest(e.target.value)}
            placeholder="Paste the client email or chat request…"
            rows={12}
            className="w-full resize-y border border-line bg-surface p-4 text-sm leading-relaxed outline-none placeholder:text-muted/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            aria-label="Project request"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p
              className={cn(
                "text-xs tabular-nums text-muted",
                (tooShort || tooLong) && "text-ink",
              )}
            >
              {len.toLocaleString()} / {MAX_REQUEST_CHARS.toLocaleString()} chars
              {tooShort ? ` · min ${MIN_REQUEST_CHARS}` : ""}
            </p>
            <button
              type="button"
              disabled={loading || len < MIN_REQUEST_CHARS || tooLong}
              onClick={onAnalyse}
              className="inline-flex items-center gap-2 bg-ink px-5 py-2.5 text-sm font-medium text-paper transition enabled:hover:opacity-90 enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {loading ? (
                <>
                  <CircleNotch size={18} className="animate-spin" />
                  Analysing…
                </>
              ) : (
                <>Analyse request</>
              )}
            </button>
          </div>

          {error && (
            <p
              role="alert"
              className="flex items-start gap-2 border border-line bg-surface p-3 text-sm"
            >
              <WarningCircle size={18} className="mt-0.5 shrink-0" />
              {error}
            </p>
          )}

          {result && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                <span className="border border-line px-2 py-1 uppercase tracking-[0.12em]">
                  {result.meta.mode}
                </span>
                {result.meta.azure_attempted && !result.meta.azure_ok && (
                  <span>Azure unavailable — rules-only path used</span>
                )}
                {result.meta.dropped_unverified > 0 && (
                  <span>
                    Dropped {result.meta.dropped_unverified} unverifiable
                    proposal{result.meta.dropped_unverified === 1 ? "" : "s"}
                  </span>
                )}
              </div>
              <EvidencePane text={result.original_request} highlight={highlight} />
              <p className="text-xs text-muted">
                Select a Confirmed or Unclear item to highlight its source quote.
              </p>
            </div>
          )}
        </section>

        {/* Results */}
        <section className="flex min-h-[28rem] flex-col gap-3">
          <div>
            <h2 className="text-base font-semibold tracking-tight">
              2–4. Analyse · Resolve · Generate
            </h2>
            <p className="text-sm text-muted">
              Azure proposes. Verification decides. You edit and copy.
            </p>
          </div>

          {!result ? (
            <div className="flex flex-1 items-center justify-center border border-dashed border-line p-8 text-center text-sm text-muted">
              Run analysis to see the evidence ledger, gap radar, brief and
              questions.
            </div>
          ) : (
            <>
              <div
                role="tablist"
                className="flex flex-wrap gap-1 border-b border-line"
              >
                {(
                  [
                    ["ledger", "Ledger"],
                    ["gaps", "Gap radar"],
                    ["brief", "Brief"],
                    ["questions", "Questions"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    role="tab"
                    type="button"
                    aria-selected={tab === id}
                    onClick={() => setTab(id)}
                    className={cn(
                      "px-3 py-2 text-sm transition",
                      tab === id
                        ? "border-b-2 border-ink font-medium text-ink"
                        : "text-muted hover:text-ink",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {tab === "ledger" && (
                <div className="space-y-2 overflow-y-auto max-h-[70vh] pr-1">
                  {result.requirements.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setActiveReq(r)}
                      className={cn(
                        "w-full border border-line bg-surface p-3 text-left transition hover:border-ink",
                        activeReq?.id === r.id && "border-ink",
                      )}
                    >
                      <div className="mb-1.5 flex flex-wrap items-center gap-2">
                        <StatusBadge status={r.status} />
                        <span className="text-[11px] uppercase tracking-[0.12em] text-muted">
                          {r.category}
                        </span>
                        <span className="text-[11px] text-muted">
                          {r.provenance}
                        </span>
                      </div>
                      <p className="font-medium">{r.title}</p>
                      <p className="mt-1 text-sm text-muted">{r.explanation}</p>
                      {r.source_quote ? (
                        <p className="mt-2 font-mono text-[12px] text-ink/80">
                          “{r.source_quote}”
                          {r.source_start != null && (
                            <span className="text-muted">
                              {" "}
                              [{r.source_start}:{r.source_end}]
                            </span>
                          )}
                        </p>
                      ) : (
                        <p className="mt-2 text-xs text-muted">
                          No source quote (Missing)
                        </p>
                      )}
                      {r.missing_details.length > 0 && (
                        <ul className="mt-2 list-inside list-disc text-xs text-muted">
                          {r.missing_details.map((d) => (
                            <li key={d}>{d}</li>
                          ))}
                        </ul>
                      )}
                    </button>
                  ))}
                </div>
              )}

              {tab === "gaps" && (
                <div className="grid gap-2 sm:grid-cols-2">
                  {result.gaps.map((g) => (
                    <div
                      key={g.category}
                      className="border border-line bg-surface p-3"
                    >
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <p className="text-sm font-medium">{g.label}</p>
                        <StatusBadge
                          status={
                            g.coverage === "confirmed"
                              ? "confirmed"
                              : g.coverage === "excluded"
                                ? "excluded"
                                : g.coverage === "unclear"
                                  ? "unclear"
                                  : "missing"
                          }
                        />
                      </div>
                      <p className="text-xs text-muted">{g.note}</p>
                    </div>
                  ))}
                </div>
              )}

              {tab === "brief" && (
                <div className="space-y-4">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleCopy("brief", briefText)}
                      className="inline-flex items-center gap-1.5 border border-line px-3 py-1.5 text-sm hover:border-ink active:scale-[0.98]"
                    >
                      {copied === "brief" ? (
                        <CheckCircle size={16} />
                      ) : (
                        <Copy size={16} />
                      )}
                      {copied === "brief" ? "Copied" : "Copy brief"}
                    </button>
                  </div>
                  {result.brief.map((section) => (
                    <div key={section.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold">
                          {section.heading}
                        </h3>
                        <span className="text-[11px] uppercase tracking-[0.12em] text-muted">
                          {section.status === "confirmed"
                            ? "Confirmed"
                            : "To be confirmed"}
                        </span>
                      </div>
                      <textarea
                        value={section.body}
                        onChange={(e) =>
                          updateBriefSection(section.id, e.target.value)
                        }
                        rows={Math.max(2, section.body.split("\n").length + 1)}
                        className="w-full border border-line bg-surface p-3 text-sm leading-relaxed outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                      />
                    </div>
                  ))}
                  <div>
                    <h3 className="mb-2 text-sm font-semibold">
                      Deliverables checklist
                    </h3>
                    <ul className="space-y-1.5">
                      {result.checklist.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-start gap-2 border-b border-line py-2 text-sm last:border-0"
                        >
                          <span
                            className={cn(
                              "mt-0.5 size-3.5 shrink-0 border border-ink",
                              item.status === "confirmed"
                                ? "bg-ink"
                                : "bg-transparent",
                            )}
                            aria-hidden
                          />
                          <span>
                            {item.label}
                            <span className="ml-2 text-xs text-muted">
                              {item.status === "confirmed"
                                ? "Confirmed"
                                : "To be confirmed"}
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {tab === "questions" && (
                <div className="space-y-3">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleCopy("questions", questionsText)}
                      className="inline-flex items-center gap-1.5 border border-line px-3 py-1.5 text-sm hover:border-ink active:scale-[0.98]"
                    >
                      {copied === "questions" ? (
                        <CheckCircle size={16} />
                      ) : (
                        <Copy size={16} />
                      )}
                      {copied === "questions" ? "Copied" : "Copy questions"}
                    </button>
                  </div>
                  {result.questions.map((q) => (
                    <div
                      key={q.id}
                      className="border border-line bg-surface p-3"
                    >
                      <div className="mb-1.5 flex items-center gap-2 text-[11px] uppercase tracking-[0.12em] text-muted">
                        <span>P{q.priority}</span>
                        <span>{q.addresses}</span>
                      </div>
                      <textarea
                        value={q.question}
                        onChange={(e) =>
                          updateQuestion(q.id, e.target.value)
                        }
                        rows={2}
                        className="w-full border-0 bg-transparent p-0 text-sm leading-relaxed outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                      />
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      </main>

      <footer className="mt-auto border-t border-line">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-muted md:px-6">
          <span>
            Azure proposes · Verification engine decides · You retain final
            control
          </span>
          <span>No account required · Drafts stay in this browser</span>
        </div>
      </footer>
    </div>
  );
}
