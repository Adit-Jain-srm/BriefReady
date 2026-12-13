import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { fileURLToPath } from "node:url";

export async function withMcp(env, verify) {
  const client = new Client({ name: "briefready-check", version: "1.0" });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: ["--import", "tsx", "src/mcp/stdio.ts"],
    cwd: fileURLToPath(new URL("..", import.meta.url)),
    env,
  });
  try {
    await client.connect(transport);
    await verify(client);
  } finally {
    await client.close();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await withMcp({}, async (client) => {
    const { tools } = await client.listTools();
    assert.equal(tools.length, 5);
    assert(
      tools.every(
        (t) => t.annotations?.readOnlyHint && !t.annotations.destructiveHint,
      ),
    );
    const request =
      "Build a website with a contact form. No payment gateway. Deposit 25%. Deposit 40%.";
    const call = async (name, args = { request }) => {
      const out = await client.callTool({
        name: "briefready_" + name,
        arguments: args,
      });
      assert(!out.isError, out.content[0].text);
      assert.deepEqual(JSON.parse(out.content[0].text), out.structuredContent);
      return out.structuredContent;
    };
    const analysis = await call("analyze");
    for (const r of analysis.requirements.filter(
      (r) => r.status === "confirmed",
    ))
      assert.equal(request.slice(r.start, r.end), r.source_quote);
    const gaps = await call("get_gaps");
    assert(gaps.gaps.some((g) => g.coverage === "missing"));
    assert.equal(gaps.commercial[0].status, "Conflict");
    const questions = await call("get_questions");
    assert(
      questions.questions.length &&
        questions.commercial[0].question.includes("deposit"),
    );
    const pack = await call("get_work_pack");
    assert(pack.tasks.some((t) => t.title === "Contact form"));
    assert(!pack.tasks.some((t) => /payment/i.test(t.title)));
    const change = await call("compare", {
      baseline: request,
      revised: request + " Include login.",
    });
    assert(change.summary.added > 0 && change.impact.changed_claims.length > 0);
    assert.deepEqual(await call("get_work_pack"), pack);
    for (const args of [
      {},
      { project: true },
      { request, project: true },
      { request, analysis },
      { request: "tiny" },
    ]) {
      const bad = await client.callTool({
        name: "briefready_analyze",
        arguments: args,
      });
      assert(bad.isError, "Expected a tool error");
    }
    console.log(
      "MCP stdio passed. Five read-only tools, verified excerpts, commercial risk, scope diff, work pack and invalid inputs.",
    );
  });
}
