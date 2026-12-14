"use client";

import { useRef, useState } from "react";

const sample =
  "Build a website with a contact form. No payment gateway. Deposit 25%. Deposit 40%.";
const calls = [
  ["analyze", "Trace requirements"],
  ["get_gaps", "Inspect open terms"],
  ["get_questions", "Ask the client"],
  ["compare", "Preview a revision"],
  ["get_work_pack", "Build a work pack"],
];

export function ToolDemo() {
  const [results, setResults] = useState<Record<string, unknown>>({});
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const busy = useRef(false);
  async function run() {
    if (busy.current) return;
    busy.current = true;
    setRunning(true);
    setResults({});
    setError("");
    try {
      const { Client } =
        await import("@modelcontextprotocol/sdk/client/index.js");
      const { StreamableHTTPClientTransport } =
        await import("@modelcontextprotocol/sdk/client/streamableHttp.js");
      const client = new Client({ name: "briefready-guide", version: "1.0.0" });
      const transport = new StreamableHTTPClientTransport(
        new URL("/api/mcp", window.location.origin),
      );
      try {
        await client.connect(transport, { timeout: 15000 });
        for (const [tool] of calls) {
          const result = await client.callTool(
            {
              name: "briefready_" + tool,
              arguments:
                tool === "compare"
                  ? { baseline: sample, revised: sample + " Include login." }
                  : { request: sample },
            },
            undefined,
            { timeout: 15000 },
          );
          if (result.isError || !result.structuredContent) throw Error();
          setResults((previous) => ({
            ...previous,
            [tool]: result.structuredContent,
          }));
        }
      } finally {
        await client.close();
      }
    } catch {
      setError(
        "The server didn’t complete the check. Wait a minute and try again.",
      );
    } finally {
      busy.current = false;
      setRunning(false);
    }
  }
  const count = Object.keys(results).length;
  return (
    <section
      aria-label="Try the MCP tools"
      className="min-w-0 border border-line bg-surface p-5 md:p-7"
    >
      <h2 className="font-display text-4xl">Try all five tools</h2>
      <p className="my-4 text-sm text-muted">
        Each call reads the same sample. The comparison adds a login request.
        Expand a result to see its actual JSON response.
      </p>
      <blockquote className="border-l-2 border-brand bg-paper p-4">
        {sample}
      </blockquote>
      <div className="my-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={running}
          onClick={run}
          className="min-h-12 bg-brand px-5 font-semibold text-white disabled:opacity-70"
        >
          {running ? "Checking…" : "Run all 5 tools"}
        </button>
        <span role="status" className="text-sm text-brand">
          {count} of 5 returned
        </span>
      </div>
      {error && (
        <p role="alert" className="mb-3 text-danger">
          {error}
        </p>
      )}
      {calls.map(([tool, title]) => (
        <details key={tool} className="border-t border-line py-3">
          <summary className="cursor-pointer">
            <strong>{title}</strong>
            {results[tool] !== undefined && (
              <span className="text-brand"> · Verified response</span>
            )}
            <code className="mt-1 block break-all text-xs text-muted">
              briefready_{tool}
            </code>
          </summary>
          <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap bg-paper p-3 text-xs [overflow-wrap:anywhere]">
            {results[tool]
              ? JSON.stringify(results[tool], null, 2)
              : "Run the tools to load a result."}
          </pre>
        </details>
      ))}
    </section>
  );
}
