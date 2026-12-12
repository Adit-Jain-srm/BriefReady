import { readJson } from "@/server/http/read-json";
import { NextResponse } from "next/server";
import { runCompare } from "@/server/usecases/compare";

export async function POST(req: Request) {
  const parsed = await readJson(req, "compare");
  if (!parsed.ok) return parsed.response;

  const outcome = await runCompare(parsed.body);
  if (!outcome.ok) {
    return NextResponse.json(
      { error: outcome.error },
      { status: outcome.status },
    );
  }

  return NextResponse.json({
    report: outcome.report,
    baseline: outcome.baseline,
    revised: outcome.revised,
    impact: outcome.impact,
  });
}
