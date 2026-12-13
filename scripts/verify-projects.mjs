// Use a development instance only. No developer drafts or databases are used.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import nextEnv from "@next/env";
import { createClerkClient } from "@clerk/backend";
import {
  clerk,
  clerkSetup,
  setupClerkTestingToken,
} from "@clerk/testing/playwright";
import { runChecks } from "./browser-checks.mjs";
import { withMcp } from "./verify-mcp.mjs";

nextEnv.loadEnvConfig(process.cwd());
// Clerk rewrites to the canonical Next.js localhost origin in development.
const host = "http://localhost:4193";
const {
  CLERK_SECRET_KEY: secretKey,
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: publishableKey,
} = process.env;
assert(
  secretKey?.startsWith("sk_test_") && publishableKey?.startsWith("pk_test_"),
  "Use a Clerk development instance and rebuild with those keys.",
);
const folder = "test-results/projects";
mkdirSync(folder, { recursive: true });
const run = randomUUID();
process.env.BRIEFREADY_DATABASE_URL = `file:${folder}/${run}.db`;
delete process.env.BRIEFREADY_DATABASE_AUTH_TOKEN;
const backend = createClerkClient({ secretKey, publishableKey });
const users = [];
const btn = (page, name) => page.getByRole("button", { name, exact: true });

async function login(page, index) {
  await setupClerkTestingToken({ page });
  if (index === 0) {
    await page.getByRole("link", { name: "Projects", exact: true }).click();
    await page.waitForURL(host + "/projects");
  } else {
    await page.goto(host + "/projects");
  }
  await clerk.loaded({ page });
  await clerk.signIn({
    page,
    emailAddress: users[index].emailAddresses[0].emailAddress,
  });
  await page.getByRole("heading", { name: "Private projects" }).waitFor();
}

async function status(page, url, method = "GET", body) {
  return page.evaluate(
    async ({ url, method, body }) => {
      const response = await fetch(url, {
        method,
        body: JSON.stringify(body),
        headers: {
          "X-BriefReady-Session": window.Clerk.session.id,
          "Content-Type": "application/json",
        },
      });
      return response.status;
    },
    { url, method, body },
  );
}

async function exercise(browser, mobile) {
  if (mobile) return;
  const page = await browser.newPage({
    viewport: { width: 1366, height: 860 },
  });
  const other = await browser.newPage({
    viewport: { width: 375, height: 812 },
  });
  page.setDefaultTimeout(25000);
  const errors = [];
  for (const tab of [page, other])
    tab.on("pageerror", (error) => errors.push(error.name));
  assert.equal((await page.request.get(host + "/api/projects")).status(), 401);
  await page.goto(host);
  await btn(page, "Use sample").click();
  await page
    .locator("textarea")
    .first()
    .fill(
      "Build a website with a contact form. No payment gateway. Deposit 25%. Deposit 40%.",
    );
  await btn(page, "Analyse request").click();
  await page.locator("#ledger-title").waitFor();
  const guest = () =>
    page.evaluate(() => localStorage.getItem("briefready:draft:v2"));
  const original = await guest();
  assert(original);
  await login(page, 0);
  await page.getByLabel("New project").fill("Studio brief");
  await page.getByRole("checkbox").check();
  await btn(page, "Create project").click();
  await page.waitForURL("**/projects?id=**");
  await page.locator("#ledger-title").waitFor();
  const id = new URL(page.url()).searchParams.get("id");
  const endpoint = "/api/projects/" + id;
  assert.equal(await status(page, endpoint), 200);
  const readProject = () =>
    page.evaluate(async (url) => {
      const res = await fetch(url, {
        headers: { "X-BriefReady-Session": window.Clerk.session.id },
      });
      return res.json();
    }, endpoint);
  const created = await readProject();
  const write = {
    name: created.name,
    revision: created.revision,
    draft: created.draft,
  };
  const removed = { ...write, draft: { ...write.draft, result: null } };
  assert.equal(await status(page, endpoint, "PUT", removed), 409);
  assert.equal(
    await status(page, endpoint, "PUT", {
      ...removed,
      approvedScope: "0".repeat(64),
    }),
    409,
  );
  const forged = structuredClone(write);
  forged.draft.result.requirements.find((r) => r.status === "confirmed").title =
    "Unrequested mobile app";
  assert.equal(await status(page, endpoint, "PUT", forged), 400);
  assert.deepEqual(await readProject(), created);
  console.log(
    "Missing or mismatched scope approval and a fabricated claim were rejected without a write.",
  );
  await login(other, 1);
  for (const [path, method] of [
    ["", "GET"],
    ["", "PUT"],
    ["", "DELETE"],
    ["/access", "POST"],
  ]) {
    assert.equal(
      await status(
        other,
        endpoint + path,
        method,
        method === "GET" ? undefined : { revision: 1 },
      ),
      404,
    );
  }
  assert.equal(await other.getByText("Studio brief").count(), 0);
  assert(
    await other.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await other.screenshot({ path: folder + "/library-mobile.png" });
  console.log(
    "Clerk sign-in, guest copy, anonymous denial, second-owner isolation and mobile layout passed.",
  );
  await btn(page, "Continue to Resolve").click();
  await btn(page, "Continue to Brief").click();
  const section = page.locator(".brief-section-enter textarea").first();
  await section.fill("Owner-only delivery note");
  await page.getByLabel("Project name").fill("Studio final");
  await btn(page, "Save changes").click();
  await page.getByText("Saved", { exact: true }).waitFor();
  await page.reload();
  await page.getByLabel("Project name").waitFor();
  assert.equal(await section.inputValue(), "Owner-only delivery note");
  assert.equal(
    await page.getByLabel("Project name").inputValue(),
    "Studio final",
  );
  assert.equal(await guest(), original);
  await page.getByText("Saved", { exact: true }).waitFor();
  await page.screenshot({
    path: folder + "/saved-brief.png",
    animations: "disabled",
  });
  await btn(page, "MCP").click();
  assert.equal(
    await page
      .getByRole("link", { name: "Connection guide" })
      .getAttribute("href"),
    "https://briefready-mcp.mintlify.site/connect",
  );
  await btn(page, "Allow read access").click();
  const settings = await page
    .getByRole("dialog")
    .locator("textarea")
    .inputValue();
  const env = Object.fromEntries(
    settings.split("\n").map((line) => line.split("=")),
  );
  await btn(page, "Close").click();
  await withMcp(env, async (client) => {
    const before = await readProject();
    assert.equal(await status(page, endpoint, "PUT", write), 409);
    assert(
      (await client.listTools()).tools.every(
        (t) => t.annotations?.readOnlyHint && t.annotations?.openWorldHint,
      ),
    );
    const call = (tool, args = {}) =>
      client.callTool({
        name: "briefready_" + tool,
        arguments: { project: true, ...args },
      });
    for (const tool of [
      "analyze",
      "get_gaps",
      "get_questions",
      "get_work_pack",
      "compare",
    ]) {
      const result = await call(
        tool,
        tool === "compare"
          ? { revised: "Build a website with a contact form and login." }
          : {},
      );
      assert(!result.isError, tool + " unavailable");
      assert(!JSON.stringify(result).includes("Owner-only delivery note"));
      const data = result.structuredContent;
      if (tool === "analyze")
        assert(
          data.requirements.some(
            (r) =>
              r.status === "confirmed" &&
              r.title === "Contact form" &&
              before.draft.request.slice(r.start, r.end) === r.source_quote,
          ),
        );
      if (tool === "get_gaps")
        assert(
          data.commercial.some(
            (term) => term.id === "deposit" && term.status === "Conflict",
          ),
        );
      if (tool === "get_questions")
        assert(
          data.commercial.some((term) => term.question.includes("deposit")),
        );
      if (tool === "compare") assert(data.summary.added > 0);
      if (tool === "get_work_pack")
        assert(
          result.structuredContent.tasks.some(
            (t) => t.title === "Contact form",
          ),
        );
    }
    assert.deepEqual(await readProject(), before);
    await btn(page, "MCP").click();
    await btn(page, "Revoke access").click();
    await btn(page, "Allow read access").waitFor();
    assert((await call("get_work_pack")).isError);
    await btn(page, "Close").click();
  });
  await page.locator(".stage-rail__btn").filter({ hasText: "Analyse" }).click();
  await page.locator("summary").filter({ hasText: "Edit request" }).click();
  const revised = "Build a website with a contact form and a dashboard.";
  await page.getByLabel("Project request").fill(revised);
  assert(await btn(page, "Save changes").isDisabled());
  await btn(page, "Analyse request").click();
  await page.getByText("Unsaved changes", { exact: true }).waitFor();
  const savedRequest = () =>
    page.evaluate(async (url) => {
      const res = await fetch(url, {
        headers: { "X-BriefReady-Session": window.Clerk.session.id },
      });
      return (await res.json()).draft.request;
    }, endpoint);
  for (const approve of [false, true]) {
    const decision = page.waitForEvent("dialog").then(async (dialog) => {
      const prompt = dialog.message();
      if (approve) await dialog.accept();
      else await dialog.dismiss();
      assert.match(prompt, /confirmed scope/);
    });
    await Promise.all([decision, btn(page, "Save changes").click()]);
    if (approve) await page.getByText("Saved", { exact: true }).waitFor();
    assert.equal(
      await savedRequest(),
      approve ? revised : JSON.parse(original).request,
    );
  }
  console.log(
    "Cancelling preserved the saved scope. Approval saved the new version.",
  );
  await page.getByRole("link", { name: "My projects", exact: true }).click();
  await page.getByText("Studio final").waitFor();
  await page.screenshot({ path: folder + "/library.png" });
  page.once("dialog", (d) => d.accept());
  await btn(page, "Delete Studio final").click();
  await page.getByText("Saved projects (0)").waitFor();
  assert.equal(await status(page, endpoint), 404);
  assert.equal(await guest(), original);
  assert.deepEqual(errors, []);
  console.log(
    "Edit, rename, reload, all five connected tools, revocation, deletion and unchanged browser draft passed.",
  );
}

try {
  await clerkSetup({ secretKey, publishableKey, dotenv: false });
  for (const i of [1, 2]) {
    users.push(
      await backend.users.createUser({
        emailAddress: [`briefready-${run}-${i}+clerk_test@example.com`],
        password: randomUUID() + "Aa1!",
      }),
    );
  }
  await runChecks(exercise, false, "localhost");
} finally {
  await Promise.all(users.map((user) => backend.users.deleteUser(user.id)));
}
