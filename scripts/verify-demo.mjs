import { strict as assert } from "node:assert";
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { host, runChecks } from "./browser-checks.mjs";

const origin = process.argv.includes("--public")
  ? "https://briefready-tan.vercel.app"
  : process.env.BRIEFREADY_CHECK_ORIGIN || host;

async function exercise(browser, mobile) {
  const folder = "test-results/demo/" + (mobile ? "mobile" : "desktop");
  mkdirSync(folder, { recursive: true });
  const ctx = await browser.newContext({
    viewport: mobile
      ? { width: 375, height: 812 }
      : { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.setDefaultTimeout(30000);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const stage = (name) =>
    page
      .getByRole("navigation", { name: "Workflow stages" })
      .getByRole("button", { name });
  const shot = async (name) => {
    await page.screenshot({ path: folder + "/" + name + ".png" });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
      name + " overflow",
    );
  };
  const guest = () =>
    page.evaluate(() => localStorage.getItem("briefready:draft:v2"));
  try {
    await page.goto(origin + "/pitch");
    const player = page.locator("video");
    await player.evaluate(async (video) => {
      video.muted = true;
      await video.play();
    });
    await page.waitForFunction(() => {
      const video = document.querySelector("video");
      return video.currentTime > 0 && video.textTracks[0]?.cues?.length === 34;
    });
    assert.equal(
      Math.round(await player.evaluate((video) => video.duration)),
      76,
    );
    await player.evaluate((video) => video.pause());
    await shot("pitch");
    await page.goto(origin + "/app");
    const draft = "This existing guest request must survive the demo.";
    await page.getByRole("textbox", { name: "Project request" }).fill(draft);
    await page.waitForFunction(
      (value) =>
        JSON.parse(localStorage.getItem("briefready:draft:v2"))?.request ===
        value,
      draft,
    );
    const before = await guest();
    await page.goto(origin);
    await shot("home");
    await page
      .getByRole("link", { name: "Try the complete demo", exact: true })
      .click();
    await page.locator("#radar-title").waitFor({ timeout: 130000 });
    await shot("overview");
    await button("Check budget").click();
    assert.equal(
      await page.locator("#source-archive mark").innerText(),
      "$7500",
    );
    await button("Trace contact form").click();
    const selector = page.getByRole("combobox", { name: "Matching excerpts" });
    assert.equal(await selector.locator("option").count(), 3);
    await selector.selectOption({ index: 1 });
    await shot("evidence");
    await button("Review risks").click();
    const radar = page.locator(".risk-radar");
    await radar.getByText(/Agreement summary/).click();
    await radar.getByRole("button", { name: /Deposit/ }).click();
    const risk = await page.locator("#risk-detail").innerText();
    assert.match(risk, /25%/);
    assert.match(risk, /40%/);
    await button("Answer in Resolve").click();
    await page.locator("#answer-commercial-deposit").fill("35%");
    const reply = page.waitForResponse((r) => r.url().endsWith("/api/reply"));
    await button("Apply answers").click();
    const response = await reply;
    assert(response.ok());
    await stage(/Analyse/).click();
    await radar.getByRole("button", { name: /Deposit.*Stated/i }).click();
    assert.match(await page.locator("#risk-detail").innerText(), /35%/);
    await stage(/Brief/).click();
    await shot("brief");
    await stage(/Protect/).click();
    await button("Add a sample revision").click();
    const compare = page.waitForResponse((r) =>
      r.url().endsWith("/api/compare"),
    );
    await button("Compare scope").click();
    const compared = await (await compare).json();
    assert(
      compared.report.items.some(
        (v) => v.kind === "added" && /login/i.test(v.claim_key),
      ),
      JSON.stringify(compared.report.items.map((v) => v.claim_key)),
    );
    await shot("comparison");
    assert.equal(await guest(), before);
    await page.goto(origin + "/docs/mcp");
    await button("Run all 5 tools").click();
    await page.getByText("5 of 5 returned").waitFor();
    await shot("tools");
    assert.equal(await guest(), before);
    assert.deepEqual(errors, []);
    console.log(
      mobile ? "Mobile" : "Desktop",
      "four documents, citations, deposit, comparison, guest isolation and five tools verified.",
    );
  } catch (err) {
    console.log("Errors", errors);
    await page.screenshot({ path: folder + "/failed.png" });
    throw err;
  } finally {
    await ctx.close();
  }
}
if (origin === host) await runChecks(exercise);
else {
  const browser = await chromium.launch(
    process.env.CHROME_PATH
      ? { executablePath: process.env.CHROME_PATH }
      : { channel: "chrome" },
  );
  try {
    for (const mobile of [false, true]) await exercise(browser, mobile);
  } finally {
    await browser.close();
  }
}
