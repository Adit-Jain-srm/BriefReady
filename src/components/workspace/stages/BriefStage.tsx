"use client";

import { CheckCircle, Copy } from "@phosphor-icons/react";
import { briefToPlainText } from "@/lib/engine";
import { copyText } from "@/lib/clipboard";
import { cn } from "@/lib/utils";
import { useWorkspace } from "../WorkspaceStore";

export function BriefStage() {
  const { state, dispatch } = useWorkspace();
  const { result, checklistDone, copied, acceptance, workPack } = state;

  if (!result) {
    return (
      <div className="flex min-h-[16rem] items-center justify-center border border-dashed border-line p-8 text-sm text-muted">
        Analyse a request to generate a Confirmed-only brief.
      </div>
    );
  }

  const briefText = briefToPlainText(result.original_request, result.brief);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight">
            Plan and deliver
          </h2>
          <p className="text-sm text-muted">
            Edit the brief. Evidence pane stays immutable. Export and work pack
            follow in later waves.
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
              <span className="text-[11px] uppercase tracking-[0.12em] text-muted">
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
                      done || item.status === "confirmed"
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
                      {done ? " · done" : ""}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="grid gap-3 border border-dashed border-line p-4 text-sm text-muted md:grid-cols-3">
        <p>
          Acceptance criteria:{" "}
          {acceptance.length
            ? `${acceptance.length} loaded`
            : "builder pending"}
        </p>
        <p>
          Work pack: {workPack ? `${workPack.tasks.length} tasks` : "pending"}
        </p>
        <p>Export PDF/DOCX/TXT: pending</p>
      </div>
    </div>
  );
}
