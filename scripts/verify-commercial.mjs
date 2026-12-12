import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { host, runChecks, readExport } from "./browser-checks.mjs";

const live = process.argv.includes("--live");
await runChecks(async (browser, mobile) => {
  const folder = path.resolve(
    "test-results",
    "commercial",
    live ? "live" : mobile ? "mobile" : "desktop",
  );
  fs.mkdirSync(folder, { recursive: true });
  const context = await browser.newContext({
    viewport: mobile
      ? { width: 375, height: 812 }
      : { width: 1440, height: 900 },
    reducedMotion: mobile ? "reduce" : "no-preference",
    acceptDownloads: true,
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  page.setDefaultTimeout(live ? 90000 : 12000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const btn = (name) => page.getByRole("button", { name, exact: true });
  const draft = () =>
    page.evaluate(() =>
      JSON.parse(localStorage.getItem("briefready:draft:v2")),
    );
  const shot = async (name) => {
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "horizontal overflow",
    );
    await page.screenshot({
      animations: "disabled",
      path: path.join(folder, name + ".png"),
    });
  };
  await page.goto(host);
  await btn("Use sample").click();
  await page
    .locator("textarea")
    .first()
    .fill(
      "Build a website with a contact form. Budget $5900. Launch by June 20. Payment terms are net 30. Deposit 25%. Deposit 40%. Two revision rounds included. No ongoing maintenance. Client owns the final work.",
    );
  await btn("Analyse request").click();
  const radar = page.locator(".risk-radar");
  await radar.waitFor();
  const initial = (await draft()).result;
  if (live) assert(initial.meta.provider_ok);
  const report = initial.commercial;
  console.log(
    "Initial review",
    initial.meta.mode,
    report.items.map((t) => t.id + " " + t.status),
  );
  assert.equal(report.open, 5);
  assert.equal(report.items[0].status, "Conflict");
  await radar.evaluate((e) =>
    e.scrollIntoView({ block: "center", behavior: "instant" }),
  );
  await shot("radar");
  await radar.getByRole("button", { name: /Revision limits/ }).click();
  assert.match(
    await page.locator("#risk-detail").innerText(),
    /Two revision rounds/,
  );
  await radar.getByRole("button", { name: /Deposit/ }).click();
  const detail = await page.locator("#risk-detail").innerText();
  assert(detail.includes("25%") && detail.includes("40%"));
  await btn("Copy commercial questions").click();
  const clipboard = () => page.evaluate(() => navigator.clipboard.readText());
  await page.waitForFunction(async () =>
    (await navigator.clipboard.readText()).includes("percentage"),
  );
  assert.equal((await clipboard()).split("\n").length, 5);
  await btn("Answer in Resolve").click();
  const deposit = page.locator("#answer-commercial-deposit");
  await deposit.waitFor();
  await page.waitForFunction(
    () => document.activeElement.id === "answer-commercial-deposit",
  );
  await shot("answer");
  await btn("Compose client message").click();
  const message = page.locator("#client-message");
  await message.waitFor();
  assert((await message.inputValue()).includes(report.items[0].question));
  const toggle = page.getByRole("checkbox", { name: /Include .*commercial/ });
  await toggle.uncheck();
  await btn("Compose client message").click();
  await message.waitFor();
  assert(!(await message.inputValue()).includes(report.items[0].question));
  await toggle.check();
  await deposit.fill("35%");
  const cancel = page.locator("#answer-commercial-cancellation");
  await cancel.fill("TBD");
  await btn("Apply answers").click();
  await page.waitForFunction(
    () =>
      JSON.parse(localStorage.getItem("briefready:draft:v2")).result.commercial
        .open === 4,
  );
  assert.equal(await cancel.inputValue(), "TBD");
  const applied = (await draft()).result;
  assert.deepEqual(applied.readiness, initial.readiness);
  assert.deepEqual(applied.requirements, initial.requirements);
  await page.reload();
  await page.locator("#commercial-answers").waitFor();
  assert.equal((await draft()).result.commercial_answers.deposit, "35%");
  await btn("Continue to Brief").click();
  await page
    .getByText(/Commercial review .*4 open/)
    .first()
    .click();
  await btn("Copy brief").click();
  await page.waitForFunction(async () =>
    (await navigator.clipboard.readText()).includes("35%"),
  );
  await shot("brief");
  for (const format of ["TXT", "DOCX", "PDF"]) {
    const download = page.waitForEvent("download");
    await page
      .getByRole("button", { name: new RegExp(format, "i") })
      .first()
      .click();
    const file = await download;
    const data = fs.readFileSync(await file.path());
    const extracted = (await readExport(format, data)).replace(/\s+/g, " ");
    fs.writeFileSync(path.join(folder, file.suggestedFilename()), data);
    for (const phrase of [
      "Commercial review",
      "4 open",
      "35%",
      "Cancellation",
      "IP ownership",
      "Maintenance",
      "Licensing",
      "Revision limits",
      "Handover",
      "Milestones",
      "Payment terms",
    ])
      assert(extracted.includes(phrase), format + " missing " + phrase);
  }
  await btn("Resolve commercial terms").click();
  await cancel.waitFor();
  assert.equal(await cancel.inputValue(), "TBD");
  await cancel.fill("Pay for completed work and expenses.");
  await page.locator("#answer-commercial-milestones").fill("No milestones.");
  await page
    .locator("#answer-commercial-licensing")
    .fill("Client pays for stock licences.");
  await page
    .locator("#answer-commercial-handover")
    .fill("Developer delivers source files and credentials.");
  await btn("Apply answers").click();
  await page.waitForFunction(
    () =>
      JSON.parse(localStorage.getItem("briefready:draft:v2")).result.commercial
        .open === 0,
  );
  await page.getByText(/All 9 commercial terms/).waitFor();
  await page
    .getByRole("navigation", { name: "Workflow stages" })
    .getByRole("button", { name: /Analyse/ })
    .click();
  await radar.getByText(/0 open .*9 stated/).waitFor();
  assert.equal(await btn("Answer in Resolve").count(), 0);
  if (!live) {
    const beforeRefresh = (await draft()).result;
    await page.locator("summary").filter({ hasText: "Edit request" }).click();
    await btn("Analyse request").click();
    await page.waitForFunction(
      (stamp) =>
        JSON.parse(localStorage.getItem("briefready:draft:v2")).result?.meta
          .analysed_at !== stamp,
      beforeRefresh.meta.analysed_at,
    );
    await radar.getByText(/0 open .*9 stated/).waitFor();
    assert.deepEqual(
      (await draft()).result.commercial_answers,
      beforeRefresh.commercial_answers,
    );
  }
  await radar.evaluate((el) =>
    el.scrollIntoView({ block: "center", behavior: "instant" }),
  );
  await shot("answered");
  assert.deepEqual(errors, []);
  console.log(
    "Verified questions, answers, reload and TXT/DOCX/PDF for",
    folder,
  );
  await context.close();
}, live);
