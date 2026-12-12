import { readJson } from "@/server/http/read-json";
import { NextResponse } from "next/server";
import { runWorkPack } from "@/server/usecases/work-pack";

export async function POST(request: Request) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;

  const outcome = runWorkPack(parsed.body);
  if (!outcome.ok) {
    return NextResponse.json(
      { error: outcome.error },
      { status: outcome.status },
    );
  }

  return NextResponse.json(outcome.workPack);
}
