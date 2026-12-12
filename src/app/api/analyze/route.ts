import { readJson } from "@/server/http/read-json";
import { NextResponse } from "next/server";
import { runAnalyze } from "@/server/usecases/analyze";

export async function POST(req: Request) {
  const parsed = await readJson(req, "analyze");
  if (!parsed.ok) return parsed.response;

  const outcome = await runAnalyze(parsed.body);
  if (!outcome.ok) {
    return NextResponse.json(
      { error: outcome.error },
      { status: outcome.status },
    );
  }

  return NextResponse.json(outcome.result);
}
