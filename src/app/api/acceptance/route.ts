import { readJson } from "@/server/http/read-json";
import { NextResponse } from "next/server";
import { runAcceptance } from "@/server/usecases/acceptance";

export async function POST(request: Request) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;

  const outcome = runAcceptance(parsed.body);
  if (!outcome.ok) {
    return NextResponse.json(
      { error: outcome.error },
      { status: outcome.status },
    );
  }

  return NextResponse.json({ criteria: outcome.criteria });
}
