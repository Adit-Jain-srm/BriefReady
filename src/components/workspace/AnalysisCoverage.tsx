import type { AnalysisResult, Requirement } from "@/lib/engine";
import { StatusBadge } from "@/components/StatusBadge";
import { cn } from "@/lib/utils";
import { requirementStatusTone, statusToneClass } from "./statusStyles";
import { useWorkspace } from "./WorkspaceStore";

export function AnalysisCoverage({
  result,
  inspect,
}: {
  result: AnalysisResult;
  inspect: (row: Requirement) => void;
}) {
  const {
    state: { loading },
    analyse,
  } = useWorkspace();
  const unused = result.coverage.unused.length;
  const recoveryBlocked =
    !result.meta.provider_ok || result.meta.mode !== "hybrid";

  return (
    <>
      <details className="border-y border-line">
        <summary className="py-3 text-sm font-medium">
          Gap radar · {result.readiness.open_labels.length} areas to clarify
        </summary>
        <div className="grid gap-2 pb-4 sm:grid-cols-2 xl:grid-cols-3">
          {result.gaps.map((g) => {
            const related = result.requirements.find(
              (r) => r.category === g.category,
            );
            return (
              <button
                key={g.category}
                type="button"
                disabled={!related}
                aria-controls="source-archive"
                onClick={() => related && inspect(related)}
                className="gap-radar-cell border border-line bg-surface p-3 text-left transition hover:border-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                title={
                  related
                    ? `Inspect source for ${related.title}`
                    : "No ledger row in this category yet"
                }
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
                    className={cn(
                      statusToneClass(requirementStatusTone(g.coverage)),
                      g.coverage === "confirmed" &&
                        "border-confirmed bg-transparent",
                      g.coverage === "excluded" &&
                        "border-danger bg-transparent",
                    )}
                  />
                </div>
                <p className="text-xs text-muted">{g.note}</p>
              </button>
            );
          })}
        </div>
      </details>

      {unused > 0 && (
        <div className="space-y-2 border border-line p-3 text-sm">
          <p className="font-medium">Unused clauses ({unused})</p>
          <p className="text-muted">
            {recoveryBlocked
              ? "Review these passages manually. Automatic recovery requires a successful hybrid analysis."
              : "Check up to 20 uncovered passages for additional evidence."}
          </p>
          <ul className="space-y-1 text-xs text-muted">
            {result.coverage.unused.slice(0, 5).map((span) => (
              <li key={`${span.start}-${span.end}`} className="font-mono">
                “{span.text.slice(0, 120)}
                {span.text.length > 120 ? "…" : ""}”
              </li>
            ))}
            {unused > 5 && <li>+{unused - 5} more uncovered clause(s)</li>}
          </ul>
          <button
            type="button"
            disabled={loading || recoveryBlocked}
            onClick={() => void analyse({ recover: true })}
            className="inline-flex min-h-11 items-center gap-2 border border-line px-4 text-sm disabled:opacity-40"
            title={
              recoveryBlocked
                ? "Recovery needs a successful hybrid (LLM) analysis first"
                : "Retry Azure/OpenAI over unused clauses (engine still verifies)"
            }
          >
            Recover unused clauses
          </button>
        </div>
      )}
    </>
  );
}
