// Run after npm run build. Only synthetic text leaves this machine in --live mode.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import * as docx from "docx";
import Pdf from "pdfkit";
import { host, runChecks, readExport } from "./browser-checks.mjs";

const live = process.argv.includes("--live");
const output = path.resolve("test-results", "intake", live ? "live" : "rules");
fs.mkdirSync(output, { recursive: true });
await runChecks(exercise, live);

function verifyLedger(result) {
  assert.equal(result.meta.mode, live ? "hybrid" : "rules-only");
  if (live)
    assert.equal(
      result.meta.provider_ok,
      true,
      "Provider fallback is not proof of hybrid analysis",
    );
  const {
    source_pages: pages,
    original_request: text,
    requirements: rows,
  } = result;
  assert.deepEqual(
    pages.map((p) => [p.name, p.page]),
    [
      ["proposal.pdf", 1],
      ["proposal.pdf", 2],
      ["scope.docx", 1],
      ["scope.docx", 2],
      ["chat.png", 1],
      ["scan.pdf", 1],
      ["scan.pdf", 2],
    ],
  );
  for (const page of pages.slice(4))
    assert(page.confidence >= 65, "Expected readable OCR");
  assert.match(text, /June 20/);
  assert.match(text, /Client feedback/);
  assert(
    pages.slice(5).every((page) => page.ocr_start > 0),
    "PDF scan boundaries are missing",
  );
  const term = (id) => result.commercial.items.find((item) => item.id === id);
  assert.equal(term("deposit").status, "Conflict");
  assert.equal(term("milestones").status, "Unclear");
  assert(
    !result.coverage.unused.some((span) =>
      /Deposit|Maintenance billed separately/.test(span.text),
    ),
  );
  assert.deepEqual(
    term("deposit").evidence.map((hit) => hit.source),
    ["proposal.pdf · p. 2", "scope.docx · p. 2"],
  );
  assert.equal(term("payment").status, "Stated");
  assert.equal(term("payment").evidence[0].source, "scan.pdf · p. 1");
  assert.equal(term("maintenance").status, "Stated");
  assert.equal(term("maintenance").evidence[0].source, "scan.pdf · p. 2 · OCR");
  for (const hit of result.commercial.items.flatMap((item) => item.evidence)) {
    assert.equal(text.slice(hit.start, hit.end), hit.quote);
  }
  let verified = 0;
  for (const row of rows) {
    if (row.status === "missing") continue;
    assert(row.evidence_spans?.length > 0, row.title);
    for (const span of row.evidence_spans) {
      assert.equal(text.slice(span.start, span.end), span.quote);
      assert.equal(
        pages.filter((p) => p.start <= span.start && p.end >= span.end).length,
        1,
      );
      verified++;
    }
  }
  const old = rows.find(
    (r) => r.status === "superseded" && r.source_quote === "$5000",
  );
  assert(old);
  const current = rows.find((r) => r.id === old.superseded_by);
  assert.equal(current?.source_quote, "$7500");
  assert.equal(current.status, "confirmed");
  assert.equal(
    rows.find((r) => r.claim_key === "feature:contact-form")?.evidence_spans
      .length,
    3,
  );
  assert.equal(
    rows.find((r) => r.claim_key === "feature:payment")?.status,
    "confirmed",
  );
  assert.equal(
    rows.find((r) => r.claim_key === "acceptance:mentioned")?.status,
    "unclear",
  );
  assert.deepEqual(result.conflicts.map((c) => c.family).sort(), [
    "feature:dashboard",
    "timeline",
  ]);
  for (const conflict of result.conflicts) {
    assert.equal(conflict.resolution, "open");
    for (const side of conflict.sides) assert.equal(side.status, "unclear");
  }
  assert(
    !rows.some(
      (r) =>
        ["excluded", "confirmed"].includes(r.status) &&
        /dashboard|\$5000|May 12|June 20/i.test(r.source_quote),
    ),
  );
  assert(
    !result.brief.some(
      (section) =>
        section.status === "confirmed" &&
        /dashboard|\$5000|May 12|June 20/i.test(section.body),
    ),
  );
  console.log(
    result.meta.mode,
    result.meta.provider_ok ? result.meta.provider_id : "offline",
    "verified excerpts",
    verified,
    "confirmed",
    current.source_quote,
    "superseded",
    old.source_quote,
    "conflicts",
    result.conflicts.map((c) => c.family),
  );
}

async function exercise(browser, mobile) {
  const folder = path.join(output, mobile ? "mobile" : "desktop");
  fs.mkdirSync(folder, { recursive: true });
  const context = await browser.newContext({
    viewport: mobile
      ? { width: 375, height: 812 }
      : { width: 1440, height: 900 },
    reducedMotion: mobile ? "reduce" : "no-preference",
    acceptDownloads: true,
  });
  const page = await context.newPage(),
    errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  const shot = (name) =>
    page.screenshot({
      animations: "disabled",
      path: path.join(folder, name + ".png"),
    });
  const btn = (name) => page.getByRole("button", { name, exact: true });
  const go = async (label) => {
    await btn("Continue to " + label).click();
    await page.waitForURL("**/app?stage=" + label.toLowerCase());
    await page.locator('main[aria-label="' + label + '"]').waitFor();
  };
  const draft = () =>
    page.evaluate(() =>
      JSON.parse(localStorage.getItem("briefready:draft:v2")),
    );
  await page.goto(host);
  page.setDefaultTimeout(live ? 90000 : 30000);

  const makePdf = async (pages) =>
    new Promise((resolve, reject) => {
      const doc = new Pdf({ autoFirstPage: false }),
        chunks = [];
      doc.on("error", reject);
      doc.on("data", (d) => chunks.push(d));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      for (const p of pages) {
        doc.addPage();
        if (Buffer.isBuffer(p)) {
          doc
            .fontSize(13)
            .text(
              "Client feedback and sign-off notes from the project review. Net 30.",
              40,
              40,
            );
          doc.image(p, 40, 100, { width: 525 });
        } else doc.fontSize(16).text(p);
      }
      doc.end();
    });
  const word = await docx.Packer.toBuffer(
    new docx.Document({
      sections: [
        {
          children: [
            new docx.Paragraph("A website with a contact form."),
            new docx.Paragraph({
              children: [
                new docx.PageBreak(),
                new docx.TextRun(
                  "No admin dashboard. Launch by May 12. Deposit 40%.",
                ),
              ],
            }),
          ],
        },
      ],
    }),
  );
  const pic = async (lines) =>
    Buffer.from(
      await page.evaluate((lines) => {
        const c = document.createElement("canvas");
        c.width = 1020;
        c.height = 60 + lines.length * 67;
        const g = c.getContext("2d");
        g.fillStyle = "#fff";
        g.fillRect(0, 0, c.width, c.height);
        g.fillStyle = "#111";
        g.font = "36px Arial";
        lines.forEach((l, i) => g.fillText(l, 38, 64 + i * 67));
        return c.toDataURL().split(",")[1];
      }, lines),
      "base64",
    );
  const screenshot = await pic([
    "Revised budget is $7500.",
    "Include a contact form.",
  ]);
  const scan = await pic(["Launch by June 20.", "Include a payment gateway."]);
  const batch = [
    {
      name: "proposal.pdf",
      mimeType: "application/pdf",
      buffer: await makePdf([
        "Build a website with an admin dashboard.",
        "Budget is $5000. Include a contact form. Deposit 25%.",
      ]),
    },
    {
      name: "scope.docx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      buffer: word,
    },
    { name: "chat.png", mimeType: "image/png", buffer: screenshot },
    {
      name: "scan.pdf",
      mimeType: "application/pdf",
      buffer: await makePdf([
        scan,
        await pic([
          "Maintenance billed separately.",
          "Client handles deployment.",
        ]),
      ]),
    },
  ];
  page.on("console", (msg) => {
    if (msg.type() === "error" || msg.type() === "warning")
      console.log("console", msg.text().slice(0, 130));
  });
  const external = [];
  const submitted = [];
  page.on("request", (req) => {
    if (req.method() === "POST" && req.url().includes("/api/analyze")) {
      submitted.push({
        mime: req.headers()["content-type"],
        body: req.postDataJSON(),
      });
    }
  });
  page.on("request", (r) => {
    if (/^https?:/.test(r.url()) && !r.url().startsWith(host))
      external.push(new URL(r.url()).host);
  });
  const add = async (files) => {
    await page.locator(".source-drop").first().waitFor();
    await page.locator(".source-intake input[type=file]").setInputFiles(files);
    await page.waitForFunction(
      () =>
        document.querySelector(".source-intake [role=alert]") ||
        document.querySelector(".source-file"),
    );
    await page.locator("button.source-drop").waitFor();
  };
  for (const file of batch)
    fs.writeFileSync(path.join(folder, file.name), file.buffer);
  await add(batch);
  assert.equal(await page.locator(".source-file").count(), 4);
  await page
    .locator(".source-intake")
    .first()
    .evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
  await shot("files");
  assert.deepEqual(external, []);
  await btn("Analyse request").click();
  await page.getByRole("heading", { name: "Requirement ledger" }).waitFor();
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem("briefready:draft:v2"))?.result,
  );
  const d = await draft();
  verifyLedger(d.result);
  assert(submitted.length > 0);
  for (const { mime, body } of submitted) {
    assert.match(mime, /application\/json/);
    assert.deepEqual(body.sources, d.sources);
    assert.equal(body.request, "");
    assert(!JSON.stringify(body).includes("base64,"));
  }
  fs.writeFileSync(
    path.join(folder, "ledger.json"),
    JSON.stringify(
      {
        sources: d.result.source_pages,
        original: d.result.original_request,
        requirements: d.result.requirements,
        conflicts: d.result.conflicts,
        commercial: d.result.commercial,
      },
      null,
      2,
    ),
  );
  const ledger = page.locator("#ledger-title");
  const contact = page
    .locator("[id^=ledger-]")
    .filter({ hasText: "Contact form" })
    .first();
  const fit = async () =>
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "horizontal scroll",
    );
  await fit();
  await contact.click();
  const chooser = page.getByRole("combobox", { name: "Matching excerpts" });
  for (const [v, prefix] of [
    "proposal.pdf · p. 2",
    "scope.docx · p. 1",
    "chat.png · OCR",
  ].entries()) {
    await chooser.selectOption(String(v));
    const selected = await chooser.locator("option:checked").innerText();
    assert(selected.includes(prefix), selected);
    assert.equal(
      await page.locator("#source-archive mark").innerText(),
      "contact form",
    );
  }
  await fit();
  await page
    .locator("#source-archive")
    .evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
  await shot("evidence");
  await btn("Back to ledger").click();
  await page
    .getByRole("combobox", { name: "Filter requirements by status" })
    .selectOption("superseded");
  await page.locator("button[id^=ledger-]").first().click();
  assert.equal(await page.locator("#source-archive mark").innerText(), "$5000");
  assert(
    (await page.locator("#source-archive").innerText()).includes(
      "proposal.pdf · p. 2",
    ),
  );
  await page.reload();
  await ledger.waitFor();
  await contact.click();
  await chooser.selectOption("1");
  assert(
    (await chooser.locator("option:checked").innerText()).includes(
      "scope.docx · p. 1",
    ),
  );
  assert.equal(
    await page.locator("#source-archive mark").innerText(),
    "contact form",
  );
  await go("Resolve");
  const conflict = page
    .locator("[id^=conflict-conflict]")
    .filter({ hasText: "No admin dashboard" })
    .first();
  await conflict.evaluate((el) =>
    el.scrollIntoView({ block: "center", behavior: "instant" }),
  );
  await fit();
  const body = await conflict.innerText();

  assert(
    body.includes("proposal.pdf") &&
      body.includes("scope.docx") &&
      body.includes("No admin dashboard"),
  );
  await shot("file-resolve");
  await go("Brief");
  await fit();
  for (const format of ["TXT", "DOCX", "PDF"]) {
    const button = page
      .getByRole("button", { name: new RegExp(format, "i") })
      .first();
    const wait = page.waitForEvent("download");
    await button.click();
    const file = await wait;
    const data = fs.readFileSync(await file.path());
    assert(data.length > 500);
    const extracted = await readExport(format, data);
    fs.writeFileSync(path.join(folder, file.suggestedFilename()), data);
    for (const label of [
      "proposal.pdf",
      "scope.docx",
      "chat.png",
      "scan.pdf",
      "superseded",
      "$7500",
      "$5000",
      "No admin dashboard",
      "p. 2",
      "Launch by June 20",
      "Commercial review",
      "Deposit (Conflict)",
      "Maintenance billed separately",
    ])
      assert(extracted.includes(label), format + " missing " + label);
    console.log(format, "parsed", data.length, "bytes");
  }
  assert.deepEqual(external, []);

  await go("Protect");
  await btn("Sign scope").click();
  await page.waitForFunction(
    () =>
      JSON.parse(localStorage.getItem("briefready:draft:v2")).snapshot?.hash,
  );
  const snapshot = (await draft()).snapshot;
  assert(snapshot.claimKeys.some((k) => k.includes("7500")));
  assert(
    !snapshot.claimKeys.some((k) =>
      /5000|dashboard|timeline|acceptance/.test(k),
    ),
  );
  await btn("Verify").click();
  await page
    .getByText("Verified. Confirmed scope matches signature.")
    .waitFor();
  await shot("signed");
  fs.writeFileSync(
    path.join(folder, "snapshot.json"),
    JSON.stringify(snapshot, null, 2),
  );
  const stage = (name) =>
    page
      .getByRole("navigation", { name: "Workflow stages" })
      .getByRole("button", { name });
  await stage(/Analyse/).click();
  const radar = page.locator(".risk-radar");
  await radar.getByRole("button", { name: /Deposit/ }).click();
  const detail = await page.locator("#risk-detail").innerText();
  assert(detail.includes("scope.docx") && detail.includes("proposal.pdf"));
  await radar.evaluate((el) =>
    el.scrollIntoView({ block: "center", behavior: "instant" }),
  );
  await shot("cross-source-risk");
  await btn("Answer in Resolve").click();
  await page.locator("#answer-commercial-deposit").fill("35%");
  const deadline = d.result.questions.find(
    (q) => q.category === "timeline" && q.related_requirement_ids.length > 1,
  );
  assert(deadline);
  await page.locator("#answer-" + deadline.id).fill("Launch by June 20.");
  await btn("Apply answers").click();
  await page.waitForFunction(
    () =>
      JSON.parse(localStorage.getItem("briefready:draft:v2")).result
        ?.commercial_answers?.deposit === "35%",
  );
  await page.reload();
  await page.locator("#commercial-answers").waitFor();
  const resolved = await draft();
  assert.equal(resolved.snapshot, null);
  assert.deepEqual(
    resolved.result.conflicts.map((c) => c.family),
    ["feature:dashboard"],
  );
  assert.equal(resolved.result.commercial_answers.deposit, "35%");
  const chosen = resolved.result.requirements.find(
    (r) => r.category === "timeline" && r.status === "confirmed",
  );
  assert.equal(chosen?.provenance, "client_reply");
  assert.equal(chosen?.evidence_spans.length, 2);
  assert(
    resolved.result.requirements.some(
      (r) => r.source_quote.includes("May 12") && r.superseded_by === chosen.id,
    ),
  );
  fs.writeFileSync(
    path.join(folder, "resolved.json"),
    JSON.stringify(resolved.result, null, 2),
  );
  console.log(
    "Combined reply and reload verified. Deposit 35%, deadline June 20, dashboard still open.",
  );
  if (!live) {
    await stage(/Analyse/).click();
    await page
      .getByText(/Edit request/)
      .first()
      .click();
    const analysisResponse = page.waitForResponse((r) =>
      r.url().endsWith("/api/analyze/stream"),
    );
    await btn("Analyse request").click();
    assert((await analysisResponse).ok());
    await page.locator("#ledger-title").waitFor();
    await page.waitForFunction(
      (stamp) =>
        JSON.parse(localStorage.getItem("briefready:draft:v2")).result.meta
          .analysed_at !== stamp,
      resolved.result.meta.analysed_at,
    );
    const refreshed = await draft();
    assert.equal(
      refreshed.result.reply_evidence,
      resolved.result.reply_evidence,
    );
    assert.equal(refreshed.result.commercial_answers.deposit, "35%");
    assert.deepEqual(
      refreshed.result.conflicts.map((c) => c.family),
      ["feature:dashboard"],
    );
    console.log("Re-analysis preserved the bound deadline answer and deposit.");
    await stage(/Protect/).click();
    const revision = "Build a website with a contact form. Budget is $7500.";
    await page.getByLabel("Revised", { exact: true }).fill(revision);
    const response = page.waitForResponse((r) =>
      r.url().endsWith("/api/compare"),
    );
    await btn("Compare scope").click();
    const compared = await (await response).json();
    assert.deepEqual(
      compared.baseline.source_pages,
      resolved.result.source_pages,
    );
    assert(
      !compared.report.items.some((item) => item.claim_key.includes("5000")),
    );
    const adopt = btn("Adopt revised analysis as current scope");
    page.once("dialog", (d) => d.dismiss());
    await adopt.click();
    assert.equal((await draft()).sources.length, 4);
    page.once("dialog", (d) => d.accept());
    await adopt.click();
    await page.waitForFunction(
      () =>
        JSON.parse(localStorage.getItem("briefready:draft:v2")).sources
          .length === 0,
    );
    const adopted = await draft();
    assert.equal(adopted.result.original_request, revision);
    assert.equal(adopted.request, revision);
    assert.equal(adopted.result.commercial_answers, undefined);
    await page.reload();
    await btn("Sign scope").waitFor();
    assert(await btn("Sign scope").isEnabled());
    console.log(
      "Reviewed baseline, cancelled adoption and replacement draft verified.",
    );
  }
  assert.deepEqual(errors, []);
  await context.close();
  console.log("Verified signed scope. Evidence written to", folder);
}
