/** Node-only SHA-256 — do not import from client components. */
import { createHash } from "node:crypto";

export function hashCanonical(canonical: string): string {
  return createHash("sha256").update(canonical, "utf8").digest("hex");
}
