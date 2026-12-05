import { NextResponse } from "next/server";
import { runExport } from "@/server/usecases/export";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let requestBody: unknown;
  try {
    requestBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const outcome = await runExport(requestBody);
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
