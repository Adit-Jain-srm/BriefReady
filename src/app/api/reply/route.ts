import { readJson } from "@/server/http/read-json";
import { NextResponse } from "next/server";
import { runReply } from "@/server/usecases/reply";

export async function POST(req: Request) {
  const parsed = await readJson(req, "reply");
  if (!parsed.ok) return parsed.response;

  const outcome = await runReply(parsed.body);
  if (!outcome.ok) {
    return NextResponse.json(
      { error: outcome.error },
      { status: outcome.status },
    );
  }

  return NextResponse.json(outcome.result);
}
