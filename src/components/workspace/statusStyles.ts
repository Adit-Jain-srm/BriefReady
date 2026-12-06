export type StatusTone =
  | "confirmed"
  | "conflict"
  | "unclear"
  | "missing"
  | "protect"
  | "neutral";

export function statusToneClass(tone: StatusTone): string {
  switch (tone) {
    case "confirmed":
      return "text-confirmed";
    case "conflict":
      return "text-danger";
    case "protect":
      return "text-brand";
    case "unclear":
    case "missing":
    case "neutral":
    default:
      return "text-muted";
  }
}

export function requirementStatusTone(status: string): StatusTone {
  if (status === "confirmed") return "confirmed";
  if (status === "conflicted" || status === "excluded") return "conflict";
  if (status === "unclear") return "unclear";
  if (status === "missing") return "missing";
  return "neutral";
}
