import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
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
  async function verify(client, http = false) {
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
    if (http)
      assert(tools.every((t) => !("project" in t.inputSchema.properties)));
    const revision = await call("analyze", {
      request: "Build a website. Budget $5000. Revised budget is $7500.",
    });
    assert.deepEqual(
      revision.requirements
        .filter((r) => r.category === "budget")
        .map((r) => [r.source_quote, r.status]),
      [
        ["$5000", "superseded"],
        ["$7500", "confirmed"],
      ],
    );
    const mixed = {
      request:
        "Build a website. Budget $5,000 to $7,500. Deposit $500 or $750. Add a calendar in phase 2.",
    };
    const review = await call("analyze", mixed);
    assert.deepEqual(
      review.requirements
        .filter((r) => r.category === "budget")
        .map((r) => [r.source_quote, r.status]),
      [["$5,000 to $7,500", "unclear"]],
    );
    const launch = await call("get_work_pack", mixed);
    assert.deepEqual(
      launch.tasks.map((t) => t.title),
      ["Website"],
    );
    console.log(
      (http ? "MCP HTTP" : "MCP stdio") +
        " passed. Five read-only tools, verified excerpts, commercial risk, scope diff, work pack and invalid inputs.",
    );
  }
  await withMcp({}, verify);
  const index = process.argv.indexOf("--http");
  if (index !== -1) {
    const url = new URL("/api/mcp", process.argv[index + 1]);
    const client = new Client({ name: "briefready-web-check", version: "1.0" });
    try {
      await client.connect(new StreamableHTTPClientTransport(url));
      await verify(client, true);
    } finally {
      await client.close();
    }
    const denied = await fetch(url, {
      method: "POST",
      headers: { Origin: "https://unrelated.invalid" },
      body: "{}",
    });
    assert.equal(denied.status, 403);
    const huge = await fetch(url, {
      method: "POST",
      body: "x".repeat(256 * 1024 + 1),
    });
    assert.equal(huge.status, 413);
  }
}
