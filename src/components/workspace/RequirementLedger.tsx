"use client";

import { useState } from "react";
import type { Requirement, RequirementStatus } from "@/lib/engine";
import { citations, excerpt } from "@/core/evidence/citations";
import { evidenceCorpus } from "@/core/evidence/corpus";
import { StatusBadge } from "@/components/StatusBadge";
import { cn } from "@/lib/utils";
import { useWorkspace } from "./WorkspaceStore";

const filters = [
  "all",
  "confirmed",
  "unclear",
  "missing",
  "excluded",
  "superseded",
] as const;

export function RequirementLedger({
  requirements,
  inspect,
}: {
  requirements: Requirement[];
  inspect: (row: Requirement) => void;
}) {
  const { state } = useWorkspace();
  const [filter, setFilter] = useState<"all" | RequirementStatus>("all");
  const pages = state.result?.source_pages;
  const text = state.result ? evidenceCorpus(state.result) : "";
  const visible = requirements.filter(
    (row) => filter === "all" || row.status === filter,
  );

  return (
    <section
      className="min-w-0 border border-line bg-surface"
      aria-labelledby="ledger-title"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2 sm:px-4">
        <h3
          tabIndex={-1}
          id="ledger-title"
          className="font-display text-xl sm:text-2xl"
        >
          Requirement ledger
        </h3>
        <label className="min-w-0">
          <span className="sr-only">Filter requirements by status</span>
          <select
            value={filter}
            className="min-h-11 max-w-full border border-line bg-paper px-2 text-sm capitalize"
            onChange={(event) => setFilter(event.target.value as typeof filter)}
          >
            {filters
              .filter((status) => status !== "superseded" || pages)
              .map((status) => (
                <option key={status} value={status}>
                  {status === "all" ? "All statuses" : status}
                </option>
              ))}
          </select>
        </label>
      </div>
      <p className="px-4 py-2 text-xs text-muted" role="status">
        {visible.length} of {requirements.length} requirements · Select a row to
        see its source
      </p>
      <ul className="max-h-[48svh] divide-y divide-line overflow-y-auto">
        {visible.map((row) => {
          const refs = citations(row, pages);
          const ref = refs[0];
          return (
            <li key={row.id}>
              <button
                type="button"
                id={`ledger-${row.id}`}
                aria-controls="source-archive"
                aria-pressed={state.activeReq?.id === row.id}
                onClick={() => inspect(row)}
                className={cn(
                  "w-full border-l-2 border-transparent px-4 py-3 text-left transition-colors hover:bg-paper",
                  state.activeReq?.id === row.id && "border-brand bg-paper",
                )}
              >
                <span className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={row.status} />
                  <span className="text-xs capitalize text-muted">
                    {row.category}
                  </span>
                </span>
                <span className="mt-2 block font-medium">{row.title}</span>
                <span className="mt-1 block text-sm text-muted">
                  {row.explanation}
                </span>
                {row.source_quote && (
                  <span className="mt-2 block [overflow-wrap:anywhere] border-l border-line pl-2 font-mono text-xs">
                    {ref && (
                      <span className="mb-1 block font-bold text-brand">
                        {ref.label}
                        {refs.length > 1 ? ` · +${refs.length - 1} more` : ""}
                      </span>
                    )}
                    “
                    {ref ? excerpt(text, ref.span, ref.page) : row.source_quote}
                    ”
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      {!visible.length && (
        <p className="p-4 text-sm">No {filter} requirements in this request.</p>
      )}
    </section>
  );
}
