import { NextResponse } from "next/server";
import { runCompare } from "@/server/usecases/compare";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const outcome = await runCompare(body);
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
