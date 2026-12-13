// Exercise destructive edge cases only with synthetic drafts in a new local profile.
import assert from "node:assert/strict";
import { host, runChecks } from "./browser-checks.mjs";

await runChecks(async (browser, mobile) => {
  // A delayed bundle must not expose an editable form that loses early input.
  const preview = await browser.newPage({ javaScriptEnabled: false });
  try {
    await preview.goto(host);
    assert(await preview.locator("#landing-request").isDisabled());
    assert(
      await preview.locator(".entry-form button[type=submit]").isDisabled(),
    );
  } finally {
    await preview.close();
  }
  const page = await browser.newPage({
    viewport: mobile
      ? { width: 375, height: 812 }
      : { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(12_000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const button = (name) => page.getByRole("button", { name, exact: true });
  const editor = page.getByLabel("Project request");
  const analyse = button("Analyse request");
  const draft = () =>
    page.evaluate(() =>
      JSON.parse(localStorage.getItem("briefready:draft:v2")),
    );
  const persisted = (status) =>
    page.waitForFunction(
      (value) =>
        JSON.parse(localStorage.getItem("briefready:draft:v2"))?.acceptance[0]
          ?.status === value,
      status,
    );
  try {
    await page.goto(host);
    const entry = page.locator("#landing-request");
    await entry.fill("Build a contact form.");
    await page
      .locator("#landing-request-count")
      .filter({ hasText: /21 \/ / })
      .waitFor();
    assert.equal(await entry.inputValue(), "Build a contact form.");
    await page.goto(host + "/app");
    await editor.waitFor();
    for (const text of ["", "   ", "tiny", "x".repeat(20001)]) {
      await editor.fill(text);
      assert(await analyse.isDisabled(), "Should reject length " + text.length);
    }
    await editor.fill("");
    const picker = page.locator(".source-intake input[type=file]");
    const invalid = (name, bytes) => ({
      name,
      mimeType: "application/octet-stream",
      buffer: Buffer.from(bytes),
    });
    await picker.setInputFiles([
      invalid("empty.pdf", ""),
      invalid("invalid.docx", "bad contents"),
    ]);
    const alert = page.locator(".source-intake [role=alert]");
    await alert.waitFor();
    assert.match(await alert.innerText(), /empty.pdf/);
    assert.match(await alert.innerText(), /invalid.docx/);
    assert(await analyse.isDisabled());
    await picker.setInputFiles(
      Array.from({ length: 9 }, (_, i) => invalid(i + ".pdf", "invalid")),
    );
    await page.getByText(/attach up to 8 files/).waitFor();
    const request =
      "Build a website. Do not remove the dashboard and do not remove the contact form. " +
      "Deposit 25%. Deposit 40%. Cancellation fee $500 or $750.";
    await editor.fill(request);
    // One rejection, then a successful retry after the user chooses to resubmit.
    let calls = 0;
    await page.route("**/api/analyze/stream", async (route) => {
      calls++;
      if (calls === 1)
        await route.fulfill({
          status: 429,
          json: { error: "Please retry the request." },
        });
      else await route.continue();
    });
    await analyse.click();
    await page
      .getByText("Please retry the request.", { exact: true })
      .waitFor();
    assert.equal(calls, 1);
    assert.equal(await editor.inputValue(), request);
    await analyse.click();
    await page.locator("#ledger-title").waitFor();
    assert.equal(calls, 2);
    await page.waitForFunction(() =>
      Boolean(JSON.parse(localStorage.getItem("briefready:draft:v2"))?.result),
    );
    const { result } = await draft();
    for (const feature of ["feature:dashboard", "feature:contact-form"]) {
      assert.equal(
        result.requirements.find((r) => r.claim_key === feature)?.status,
        "confirmed",
      );
    }
    const cancellation = result.commercial.items.find(
      (t) => t.id === "cancellation",
    );
    assert.equal(cancellation?.status, "Unclear");
    assert(cancellation?.question);
    await button("Continue to Resolve").click();
    await button("Continue to Brief").click();
    await button("Build proposed criteria").click();
    await persisted("proposed");
    await button("Confirm").first().click();
    await persisted("confirmed");
    const reviewed = (await draft()).acceptance;
    await button("Build proposed criteria").click();
    await page.locator("#Acceptance button:enabled").first().waitFor();
    await page.reload();
    await button("Reopen").first().waitFor();
    assert.deepEqual((await draft()).acceptance, reviewed);
    await button("Reopen").first().click();
    await persisted("proposed");
    await button("Reject").first().click();
    await persisted("rejected");
    await page.reload();
    await button("Reopen").first().waitFor();
    assert.equal((await draft()).acceptance[0].status, "rejected");
    assert.deepEqual(errors, []);
    console.log(
      mobile ? "Mobile" : "Desktop",
      "passed. Invalid input, file count, retry, retained features, open fee, rebuild, reopen, rejection and reload.",
    );
  } finally {
    await page.close();
  }
});
