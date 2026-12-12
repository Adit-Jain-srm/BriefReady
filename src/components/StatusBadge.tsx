import { cn } from "@/lib/utils";
import type { RequirementStatus } from "@/lib/engine";

const LABELS: Record<RequirementStatus, string> = {
  confirmed: "Confirmed",
  unclear: "Unclear",
  missing: "Missing",
  superseded: "Superseded",
  excluded: "Excluded",
};

export function StatusBadge({
  status,
  className,
}: {
  status: RequirementStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center border border-line px-2 py-0.5 text-[11px] uppercase tracking-[0.14em] font-medium",
        status === "confirmed" && "bg-ink text-paper border-ink",
        status === "unclear" && "bg-surface text-ink",
        status === "missing" && "bg-transparent text-muted",
        (status === "excluded" || status === "superseded") &&
          "bg-surface text-muted line-through",
        className,
      )}
    >
      {LABELS[status]}
    </span>
  );
}
