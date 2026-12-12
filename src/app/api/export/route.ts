import { readJson } from "@/server/http/read-json";
import { NextResponse } from "next/server";
import { runExport } from "@/server/usecases/export";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const parsed = await readJson(request, "export");
  if (!parsed.ok) return parsed.response;

  const outcome = await runExport(parsed.body);
  if (!outcome.ok) {
    return NextResponse.json(
      { error: outcome.error },
      { status: outcome.status },
    );
  }

  const responseBody = new ArrayBuffer(outcome.data.byteLength);
  new Uint8Array(responseBody).set(outcome.data);

  return new Response(responseBody, {
    status: 200,
    headers: {
      "Content-Type": outcome.contentType,
      "Content-Disposition": `attachment; filename="${outcome.filename}"`,
      "Content-Length": String(outcome.data.byteLength),
      "Cache-Control": "no-store",
      "X-BriefReady-Fingerprint": outcome.fingerprint,
    },
  });
}
