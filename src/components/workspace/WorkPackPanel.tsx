import { useState } from "react";
import type { WorkPack } from "@/core/work-pack/build";
import type { AnalysisResult } from "@/core/domain";
import { downloadBlob } from "@/lib/download";
import { useWorkspace } from "./WorkspaceStore";

export function WorkPackPanel({
  pack,
  result,
}: {
  pack: WorkPack;
  result: AnalysisResult;
}) {
  const { dispatch } = useWorkspace();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const loadWorkPack = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/work-pack", {
        signal: AbortSignal.timeout(45_000),
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ analysis: result }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Work pack failed");
      dispatch({
        type: "SET_WORK_PACK",
        workPack: data.workPack ?? data,
        source: result,
      });
    } catch (error) {
      setError(error instanceof Error ? error.message : "Work pack failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      id="Work-pack"
      tabIndex={-1}
      className="space-y-3 border border-line p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">
          Work pack ({pack.tasks.length} tasks)
        </h3>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="min-h-11 border border-line px-3 text-sm"
            onClick={() => void loadWorkPack()}
            disabled={loading}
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
              downloadBlob(blob, "briefready-work-pack.json");
            }}
          >
            Download JSON
          </button>
          <button
            type="button"
            className="min-h-11 border border-line px-3 text-sm"
            disabled={pack.tasks.length === 0}
            onClick={() => {
              const grounded = pack.tasks.filter(
                (t) =>
                  t.requirement_ids.length > 0 &&
                  t.evidence_quotes.some((q) => q.trim()),
              );
              if (!grounded.length) {
                setError(
                  "No grounded work-pack tasks — refresh from Confirmed first.",
                );
                return;
              }
              const md = [
                "# BriefReady work pack",
                "",
                "Tasks are Confirmed-ledger only. Each evidence quote is verbatim.",
                "",
                ...grounded.flatMap((t, i) => [
                  `## ${i + 1}. ${t.title}`,
                  "",
                  `- Requirement IDs: ${t.requirement_ids.join(", ")}`,
                  ...t.evidence_quotes.map((q) => `- Evidence: “${q.trim()}”`),
                  "",
                ]),
              ].join("\n");
              const blob = new Blob([md], {
                type: "text/markdown;charset=utf-8",
              });
              downloadBlob(blob, "briefready-work-pack.md");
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
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
