"use client";

import { useState } from "react";
import { CheckCircle, CircleNotch, Copy } from "@phosphor-icons/react";
import { buildAcceptanceCriteria } from "@/core/acceptance/build";
import { buildWorkPack } from "@/core/work-pack/build";
import { briefToPlainText } from "@/lib/engine";
import { copyText } from "@/lib/clipboard";
import { sfxConfirm } from "@/lib/sfx";
import { cn } from "@/lib/utils";
import {
  requirementStatusTone,
  statusToneClass,
} from "../statusStyles";
import { useWorkspace } from "../WorkspaceStore";

export function BriefStage() {
  const { state, dispatch } = useWorkspace();
  const { result, checklistDone, copied, acceptance, workPack, snapshot } =
    state;
  const [exporting, setExporting] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  if (!result) {
    return (
      <div className="flex min-h-[16rem] items-center justify-center border border-dashed border-line p-8 text-sm text-muted">
        Analyse a request to generate a Confirmed-only brief.
      </div>
    );
  }

  const briefText = briefToPlainText(result.original_request, result.brief);
  const criteria =
    acceptance.length > 0 ? acceptance : buildAcceptanceCriteria(result);
  const pack = workPack ?? buildWorkPack(result);

  const ensureAcceptance = async () => {
    const res = await fetch("/api/acceptance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ analysis: result, action: "build" }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? "Acceptance build failed");
    const list = data.criteria ?? data.acceptance ?? [];
    dispatch({ type: "SET_ACCEPTANCE", acceptance: list });
    return list;
  };

  const setCriterionStatus = (id: string, action: "confirm" | "reject") => {
    const current = acceptance.length ? acceptance : criteria;
    dispatch({
      type: "SET_ACCEPTANCE",
      acceptance: current.map((c) =>
        c.id === id
          ? {
              ...c,
              status: action === "confirm" ? "confirmed" : "rejected",
            }
          : c,
      ),
    });
    if (action === "confirm") {
      sfxConfirm();
    }
  };

  const loadWorkPack = async () => {
    const res = await fetch("/api/work-pack", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ analysis: result }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? "Work pack failed");
    dispatch({ type: "SET_WORK_PACK", workPack: data.workPack ?? data });
  };

  const download = async (format: "txt" | "docx" | "pdf") => {
    setExporting(format);
    setExportError(null);
    try {
      let acc = acceptance;
      if (!acc.length) acc = await ensureAcceptance();
      const res = await fetch("/api/export", {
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
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "Export failed");
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight">
            Plan and deliver
          </h2>
          <p className="text-sm text-muted">
            Edit the brief, confirm acceptance criteria, download the work pack
            and export.
          </p>
        </div>
        <button
          type="button"
          onClick={async () => {
            const ok = await copyText(briefText);
            if (ok) {
              dispatch({ type: "SET_COPIED", copied: "brief" });
              setTimeout(
                () => dispatch({ type: "SET_COPIED", copied: null }),
                1800,
              );
            }
          }}
          className="inline-flex min-h-11 items-center gap-1.5 border border-line px-3 text-sm hover:border-ink"
        >
          {copied === "brief" ? <CheckCircle size={16} /> : <Copy size={16} />}
          {copied === "brief" ? "Copied" : "Copy brief"}
        </button>
      </div>

      <div className="space-y-4">
        {result.brief.map((section) => (
          <div key={section.id} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">{section.heading}</h3>
              <span
                className={cn(
                  statusToneClass(
                    requirementStatusTone(section.status),
                  ),
                  "text-[11px] uppercase tracking-[0.12em]",
                )}
              >
                {section.status === "confirmed" ? "Confirmed" : "To be confirmed"}
              </span>
            </div>
            <textarea
              value={section.body}
              onChange={(e) =>
                dispatch({
                  type: "UPDATE_BRIEF_SECTION",
                  id: section.id,
                  body: e.target.value,
                })
              }
              rows={Math.max(2, section.body.split("\n").length + 1)}
              className="w-full border border-line bg-surface p-3 text-sm leading-relaxed outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            />
          </div>
        ))}
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold">Deliverables checklist</h3>
        <ul className="space-y-1.5">
          {result.checklist.map((item) => {
            const done = checklistDone[item.id] ?? false;
            return (
              <li key={item.id}>
                <button
                  type="button"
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
                        statusToneClass(
                          requirementStatusTone(item.status),
                        ),
                        "ml-2 text-xs",
                      )}
                    >
                      {item.status === "confirmed"
                        ? "Confirmed"
                        : "To be confirmed"}
                      {done ? " · done" : ""}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <section className="space-y-3 border border-line p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Acceptance / DoD</h3>
          <button
            type="button"
            className="min-h-11 border border-line px-3 text-sm"
            onClick={() => void ensureAcceptance().catch((e) => setExportError(String(e)))}
          >
            Build proposed criteria
          </button>
        </div>
        <ul className="space-y-2">
          {criteria.map((c) => (
            <li key={c.id} className="border-b border-line py-2 text-sm last:border-0">
              <p className="font-medium">{c.title}</p>
              <p className="text-muted">{c.description}</p>
              <p
                className={cn(
                  statusToneClass(
                    requirementStatusTone(
                      c.status === "rejected" ? "conflicted" : c.status,
                    ),
                  ),
                  "mt-1 text-[11px] uppercase tracking-[0.12em]",
                )}
              >
                {c.status}
              </p>
              {c.status === "proposed" && (
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    className="min-h-11 border border-line px-3 text-xs"
                    onClick={() => setCriterionStatus(c.id, "confirm")}
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    className="min-h-11 border border-line px-3 text-xs"
                    onClick={() => setCriterionStatus(c.id, "reject")}
                  >
                    Reject
                  </button>
                </div>
              )}
            </li>
          ))}
          {criteria.length === 0 && (
            <li className="text-sm text-muted">
              No Confirmed deliverables/features to seed criteria yet.
            </li>
          )}
        </ul>
      </section>

      <section className="space-y-3 border border-line p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">
            Work pack ({pack.tasks.length} tasks)
          </h3>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="min-h-11 border border-line px-3 text-sm"
              onClick={() =>
                void loadWorkPack().catch((e) => setExportError(String(e)))
              }
            >
              Refresh from Confirmed
            </button>
            <button
              type="button"
              className="min-h-11 border border-line px-3 text-sm"
              onClick={() => {
                const blob = new Blob([JSON.stringify(pack, null, 2)], {
                  type: "application/json",
                });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "briefready-work-pack.json";
                a.click();
                URL.revokeObjectURL(url);
              }}
            >
              Download JSON
            </button>
            <button
              type="button"
              className="min-h-11 border border-line px-3 text-sm"
              onClick={() => {
                const md = pack.tasks
                  .map(
                    (t, i) =>
                      `## ${i + 1}. ${t.title}\n\n- Requirements: ${t.requirement_ids.join(", ")}\n- Evidence: ${t.evidence_quotes.join(" | ")}\n`,
                  )
                  .join("\n");
                const blob = new Blob([md], { type: "text/markdown" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "briefready-work-pack.md";
                a.click();
                URL.revokeObjectURL(url);
              }}
            >
              Download Markdown
            </button>
          </div>
        </div>
        <ul className="max-h-48 space-y-2 overflow-y-auto text-sm">
          {pack.tasks.map((t) => (
            <li key={t.id} className="border-b border-line py-2 last:border-0">
              <p className="font-medium">{t.title}</p>
              <p className="font-mono text-[11px] text-muted">
                {t.evidence_quotes[0]}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3 border border-line p-4">
        <h3 className="text-sm font-semibold">Export</h3>
        {snapshot && (
          <p className="break-all font-mono text-[11px] text-brand">
            Fingerprint {snapshot.hash}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {(["txt", "docx", "pdf"] as const).map((format) => (
            <button
              key={format}
              type="button"
              disabled={!!exporting}
              onClick={() => void download(format)}
              className="inline-flex min-h-11 items-center gap-2 rounded-[2px] border border-brand bg-brand px-4 text-sm uppercase tracking-[0.08em] text-paper transition-colors enabled:hover:border-brand-hover enabled:hover:bg-brand-hover focus-visible:outline-brand disabled:opacity-40"
            >
              {exporting === format ? (
                <CircleNotch size={16} className="animate-spin" />
              ) : null}
              {format}
            </button>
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
