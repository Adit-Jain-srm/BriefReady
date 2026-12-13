"use client";

import { isAnalysisStale } from "../workspace-state";

import { useEffect, useRef, useState } from "react";
import { FeedbackButton } from "@/components/FeedbackButton";
import { DownloadSimple, CheckCircle, X } from "@phosphor-icons/react";
import { buildAcceptanceCriteria } from "@/core/acceptance/build";
import { buildWorkPack } from "@/core/work-pack/build";
import {
  commercialAppendix,
  commercialHeading,
  openTerms,
} from "@/core/commercial/summary";
import { evidenceAppendix } from "@/core/evidence/citations";
import { briefToPlainText } from "@/lib/engine";
import { CopyButton } from "@/components/CopyButton";
import { downloadBlob } from "@/lib/download";
import { sfxConfirm } from "@/lib/sfx";
import { cn } from "@/lib/utils";
import { requirementStatusTone, statusToneClass } from "../statusStyles";
import { TermQuotes } from "../CommercialRadar";
import { WorkPackPanel } from "../WorkPackPanel";
import { useWorkspace } from "../WorkspaceStore";

export function BriefStage({ onResolve }: { onResolve: (id: string) => void }) {
  const { state, dispatch } = useWorkspace();
  const { result, checklistDone, acceptance, workPack, snapshot } = state;
  const [exporting, setExporting] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [savingCriteria, setSavingCriteria] = useState(false);
  const [savingDecision, setSavingDecision] = useState<string | null>(null);
  const [criteriaError, setCriteriaError] = useState<string | null>(null);
  const [exportFlash, setExportFlash] = useState<string | null>(null);
  const exportFlashTimerRef = useRef<number | null>(null);
  const stale = isAnalysisStale(state);

  useEffect(() => {
    return () => {
      if (exportFlashTimerRef.current !== null) {
        window.clearTimeout(exportFlashTimerRef.current);
      }
    };
  }, []);

  if (!result) {
    return (
      <div className="flex min-h-[16rem] items-center justify-center border border-dashed border-line p-8 text-sm text-muted">
        Analyse a request to generate a Confirmed-only brief.
      </div>
    );
  }

  const briefText =
    briefToPlainText(result.original_request, result.brief) +
    commercialAppendix(result.commercial) +
    evidenceAppendix(result);
  const criteria =
    acceptance.length > 0 ? acceptance : buildAcceptanceCriteria(result);
  const pack = workPack ?? buildWorkPack(result);

  const ensureAcceptance = async () => {
    const res = await fetch("/api/acceptance", {
      signal: AbortSignal.timeout(45_000),
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ analysis: result, action: "build", criteria: acceptance }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? "Acceptance build failed");
    const list = data.criteria ?? data.acceptance ?? [];
    dispatch({ type: "SET_ACCEPTANCE", acceptance: list, source: result });
    return list;
  };

  const setCriterionStatus = async (
    id: string,
    action: "confirm" | "reject",
  ) => {
    setCriteriaError(null);
    setSavingDecision(action + id);
    setSavingCriteria(true);
    try {
      const res = await fetch("/api/acceptance", {
        signal: AbortSignal.timeout(45_000),
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          analysis: result,
          action,
          ids: [id],
          criteria,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Acceptance update failed");
      const list = data.criteria ?? data.acceptance ?? [];
      dispatch({ type: "SET_ACCEPTANCE", acceptance: list, source: result });
      if (action === "confirm") {
        sfxConfirm();
      }
    } catch (err) {
      setCriteriaError(
        err instanceof Error ? err.message : "Acceptance update failed",
      );
    } finally {
      setSavingDecision(null);
      setSavingCriteria(false);
    }
  };

  const download = async (format: "txt" | "docx" | "pdf") => {
    if (stale) {
      setExportError("Request changed — re-analyse before exporting.");
      return;
    }
    setExportFlash(null);
    setExporting(format);
    setExportError(null);
    try {
      let acc = acceptance;
      if (!acc.length) acc = await ensureAcceptance();
      const res = await fetch("/api/export", {
        signal: AbortSignal.timeout(45_000),
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          format,
          analysis: result,
          snapshotHash: snapshot?.hash,
          acceptance: acc.filter((c) => c.status === "confirmed"),
          workPack: pack,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? `Export ${format} failed`);
      }
      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition") ?? "";
      const match = /filename="([^"]+)"/.exec(disposition);
      const filename = match?.[1] ?? `briefready-brief.${format}`;
      downloadBlob(blob, filename);
      setExportFlash(format.toUpperCase());
      if (exportFlashTimerRef.current !== null) {
        window.clearTimeout(exportFlashTimerRef.current);
      }
      exportFlashTimerRef.current = window.setTimeout(() => {
        setExportFlash(null);
        exportFlashTimerRef.current = null;
      }, 1600);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "Export failed");
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {stale && (
        <p role="status" className="border border-line bg-surface p-3 text-sm">
          Request text changed since analysis. Re-analyse before exporting.
        </p>
      )}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-3xl">Plan and deliver</h2>
          <p className="text-sm text-muted">
            Check the wording and confirm how each deliverable will be accepted.
          </p>
        </div>
        <CopyButton text={briefText} label="Copy brief" />
      </div>

      <details className="border-l-2 border-brand bg-surface px-4 py-2">
        <summary className="py-2 font-semibold">
          {commercialHeading(result.commercial)}
        </summary>
        <p className="py-1 text-sm text-muted">
          Included in the copied brief and downloads. Review these terms
          separately from confirmed scope.
        </p>
        <ul className="divide-y divide-line text-sm [overflow-wrap:anywhere]">
          {result.commercial.items.map((term) => (
            <li className="space-y-1 py-3" key={term.id}>
              <div className="flex items-center justify-between gap-2">
                <strong>{term.title}</strong>
                <span className="font-mono text-xs text-muted">
                  {term.question && "P" + term.priority + " · "}
                  {term.status}
                </span>
              </div>
              {term.caution && <p className="font-medium">{term.caution}</p>}
              <TermQuotes term={term} />
              {term.question && (
                <>
                  <p className="text-muted">{term.impact}</p>
                  <button
                    className="min-h-11 text-left text-brand underline decoration-brand/40 underline-offset-4 hover:decoration-brand"
                    type="button"
                    onClick={() => onResolve(term.question_id)}
                  >
                    {term.question}
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
        {result.commercial.open > 0 && (
          <button
            type="button"
            className="min-h-11 text-sm font-semibold text-brand underline"
            onClick={() =>
              onResolve(openTerms(result.commercial)[0].question_id)
            }
          >
            Resolve commercial terms
          </button>
        )}
      </details>
      <nav
        aria-label="Brief sections"
        className="flex flex-wrap items-center gap-x-5 border-y border-line"
      >
        {["Checklist", "Acceptance", "Work pack", "Export"].map((section) => (
          <button
            type="button"
            key={section}
            className="min-h-11 text-sm font-medium text-brand underline-offset-4 hover:underline"
            onClick={() => {
              const target = document.getElementById(section.replace(" ", "-"));
              target?.focus({ preventScroll: true });
              target?.scrollIntoView({ block: "start" });
            }}
          >
            {section}
          </button>
        ))}
      </nav>
      <div className="space-y-4">
        {result.brief.map((section, index) => {
          const tbc = section.status !== "confirmed";
          return (
            <div
              key={section.id}
              className={cn(
                "brief-section-enter space-y-1.5",
                tbc && "border border-dashed border-line p-3",
              )}
              style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">{section.heading}</h3>
                <span
                  className={cn(
                    "text-[11px] uppercase tracking-[0.12em]",
                    tbc ? "text-ink" : "text-muted",
                  )}
                >
                  {tbc ? "To be confirmed" : "Confirmed"}
                </span>
              </div>
              <textarea
                aria-label={section.heading}
                value={section.body}
                onChange={(e) =>
                  dispatch({
                    type: "UPDATE_BRIEF_SECTION",
                    id: section.id,
                    body: e.target.value,
                  })
                }
                rows={Math.max(2, section.body.split("\n").length + 1)}
                className={cn(
                  "w-full border border-line bg-surface p-3 text-sm leading-relaxed outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
                  tbc && "border-dashed",
                )}
              />
            </div>
          );
        })}
      </div>

      <div id="Checklist" tabIndex={-1}>
        <h3 className="mb-2 text-sm font-semibold">Deliverables checklist</h3>
        <ul className="space-y-1.5">
          {result.checklist.map((item) => {
            const done = checklistDone[item.id] ?? false;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  aria-pressed={done}
                  onClick={() =>
                    dispatch({ type: "TOGGLE_CHECKLIST", id: item.id })
                  }
                  className="flex min-h-11 w-full items-start gap-2 border-b border-line py-2 text-left text-sm last:border-0"
                >
                  <span
                    className={cn(
                      "mt-0.5 size-3.5 shrink-0 border border-ink",
                      done
                        ? "bg-ink"
                        : item.status === "confirmed"
                          ? "border-confirmed bg-confirmed"
                          : "bg-transparent",
                    )}
                    aria-hidden
                  />
                  <span>
                    {item.label}
                    <span
                      className={cn(
                        statusToneClass(requirementStatusTone(item.status)),
                        "ml-2 text-xs",
                      )}
                    >
                      {item.status === "confirmed"
                        ? "Confirmed"
                        : "To be confirmed"}
                      {done ? " · checked" : ""}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <section
        id="Acceptance"
        tabIndex={-1}
        className="space-y-3 border border-line p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Acceptance criteria</h3>
          <button
            type="button"
            className="min-h-11 border border-line px-3 text-sm"
            disabled={savingCriteria || !!exporting}
            onClick={() => {
              setCriteriaError(null);
              setSavingCriteria(true);
              void ensureAcceptance()
                .catch((e) => setCriteriaError(String(e)))
                .finally(() => setSavingCriteria(false));
            }}
          >
            Build proposed criteria
          </button>
        </div>
        {criteriaError && (
          <p role="alert" className="text-sm text-danger">
            {criteriaError}
          </p>
        )}
        <ul className="space-y-2">
          {criteria.map((c) => (
            <li
              key={c.id}
              className="border-b border-line py-2 text-sm last:border-0"
            >
              <p className="font-medium">{c.title}</p>
              <p className="text-muted">{c.description}</p>
              <div className="decision-actions mt-2">
                {c.status !== "rejected" && (
                  <FeedbackButton
                    label={c.status === "confirmed" ? "Confirmed" : "Confirm"}
                    icon={<CheckCircle size={18} />}
                    busy={savingDecision === "confirm" + c.id}
                    onClick={() => void setCriterionStatus(c.id, "confirm")}
                    disabled={
                      c.status !== "proposed" || savingCriteria || !!exporting
                    }
                    success={c.status === "confirmed" ? "Confirmed" : undefined}
                  />
                )}
                {c.status !== "confirmed" && (
                  <FeedbackButton
                    className="reject-action"
                    label={c.status === "rejected" ? "Rejected" : "Reject"}
                    icon={<X size={17} />}
                    busy={savingDecision === "reject" + c.id}
                    onClick={() => void setCriterionStatus(c.id, "reject")}
                    disabled={
                      c.status !== "proposed" || savingCriteria || !!exporting
                    }
                    success={c.status === "rejected" ? "Rejected" : undefined}
                  />
                )}
                {c.status !== "proposed" && (
                  <button
                    type="button"
                    disabled={savingCriteria || !!exporting}
                    className="min-h-11 px-2 text-sm underline"
                    onClick={() => dispatch({
                      type: "SET_ACCEPTANCE",
                      source: result,
                      acceptance: criteria.map(item =>
                        item.id === c.id ? { ...item, status: "proposed" } : item
                      ),
                    })}
                  >
                    Reopen
                  </button>
                )}
              </div>
            </li>
          ))}
          {criteria.length === 0 && (
            <li className="text-sm text-muted">
              No Confirmed deliverables/features to seed criteria yet.
            </li>
          )}
        </ul>
      </section>

      <WorkPackPanel pack={pack} result={result} />

      <section
        id="Export"
        tabIndex={-1}
        className="space-y-3 border border-line p-4"
      >
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold">Export</h3>
          <p role="status" className="text-sm text-confirmed">
            {exportFlash && <>{exportFlash} download started</>}
          </p>
        </div>
        {snapshot ? (
          <p className="break-all font-mono text-[11px] text-brand">
            Fingerprint {snapshot.hash}
          </p>
        ) : (
          <p className="text-xs text-muted">
            No signed fingerprint yet — export will mark scope unsigned. Sign in
            Protect for a verifiable hash.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {(["txt", "docx", "pdf"] as const).map((format) => (
            <FeedbackButton
              key={format}
              label={format.toUpperCase()}
              icon={<DownloadSimple size={18} />}
              className="primary-action download-action"
              busy={exporting === format}
              success={
                exportFlash === format.toUpperCase() ? exportFlash : undefined
              }
              disabled={!!exporting || savingCriteria || stale}
              onClick={() => void download(format)}
            />
          ))}
        </div>
        {exportError && (
          <p className={cn(statusToneClass("conflict"), "text-sm")}>
            {exportError}
          </p>
        )}
      </section>
    </div>
  );
}
