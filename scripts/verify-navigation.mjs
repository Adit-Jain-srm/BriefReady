import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { runChecks } from "./browser-checks.mjs";

const live = process.argv.includes("--public");
const host = live
  ? "https://briefready-tan.vercel.app"
  : "http://localhost:4193";
const docs = "/docs/mcp";
const button = (page, name) => page.getByRole("button", { name, exact: true });
const link = (page, name) => page.getByRole("link", { name, exact: true });

async function check(browser, mobile) {
  const folder =
    "test-results/navigation/" +
    (live ? "public" : "guest") +
    (mobile ? "-mobile" : "-desktop");
  mkdirSync(folder, { recursive: true });
  const context = await browser.newContext({
    viewport: mobile
      ? { width: 375, height: 812 }
      : { width: 1440, height: 900 },
    reducedMotion: mobile ? "reduce" : "no-preference",
  });
  const page = await context.newPage();
  const problems = [];
  context.on("page", (tab) =>
    tab.on("pageerror", (e) => problems.push(e.name)),
  );
  page.on("pageerror", (e) => problems.push(e.name));
  context.on("request", (r) => {
    const { hostname, pathname } = new URL(r.url());
    if (/clerk/i.test(hostname) || /^\/api\/(projects|mcp\/context)\b/.test(pathname))
      problems.push("Unexpected private request: " + pathname);
  });
  page.setDefaultTimeout(live ? 90000 : 14000);
  const shot = async (name) => {
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      name + " overflow",
    );
    await page.screenshot({
      path: folder + "/" + name + ".png",
      animations: "disabled",
    });
  };
  const guest = () =>
    page.evaluate(() => localStorage.getItem("briefready:draft:v2"));
  const checkDocs = async () => {
    const guide = link(page, "MCP docs");
    await guide.waitFor();
    assert.equal(await guide.getAttribute("href"), docs);
    assert.equal(await guide.getAttribute("target"), "_blank");
  };
  const checkProjects = async () => {
    await checkDocs();
    assert.equal(
      await link(page, "Projects").getAttribute("href"),
      "/projects",
    );
  };
  const library = () =>
    page
      .getByRole("heading", { name: "Browser projects", exact: true })
      .waitFor();
  const saved = () => page.getByText("Saved", { exact: true }).waitFor();
  const cancelBack = async () => {
    const name = page.getByLabel("Project name");
    const original = await name.inputValue();
    await name.fill("Unsaved edit");
    await page.getByText("Unsaved changes", { exact: true }).waitFor();
    const dialog = page
      .waitForEvent("dialog", { timeout: 5000 })
      .then(async (d) => {
        await d.dismiss();
        assert.equal(d.type(), "beforeunload");
      });
    await Promise.all([dialog, page.evaluate(() => window.history.back())]);
    assert.equal(await name.inputValue(), "Unsaved edit");
    await name.fill(original);
    await saved();
  };
  const goBack = async () => {
    await link(page, "My projects").click();
    await library();
  };
  try {
    const old = await context.request.get(
      host + "/app/projects?id=bookmark&stage=brief",
      { maxRedirects: 0 },
    );
    assert.equal(old.status(), 308);
    const location = new URL(old.headers().location, host);
    assert.equal(location.pathname, "/projects");
    assert.equal(location.searchParams.get("id"), "bookmark");
    assert.equal(location.searchParams.get("stage"), "brief");
    await page.goto(host);
    await checkProjects();
    await shot("home");
    if (!mobile) {
      const [guide] = await Promise.all([
        page.waitForEvent("popup"),
        link(page, "MCP docs").click(),
      ]);
      await guide
        .getByRole("heading", { name: "Run the MCP server", exact: true })
        .first()
        .waitFor();
      await button(guide, "Run all 5 tools").click();
      await guide.getByText("5 of 5 returned").waitFor();
      await guide.close();
    }
    await link(page, "Projects").click();
    await library();
    await checkDocs();
    await page.getByText("Saved projects (0)").waitFor();
    await shot("library");
    await link(page, "Browser draft").click();
    await page.getByLabel("Project request").waitFor();
    await checkProjects();
    await shot("workspace");
    await page
      .getByLabel("Project request")
      .fill("Build a website with a contact form. Deposit 25%. Deposit 40%.");
    await button(page, "Analyse request").click();
    await page.locator(".risk-radar").waitFor();
    const original = await guest();
    assert(
      JSON.parse(original).result.requirements.some(
        (r) => r.title === "Contact form" && r.status === "confirmed",
      ),
    );
    await link(page, "Projects").click();
    await library();
    await page.getByLabel("New project").fill("Studio brief");
    await page.getByRole("checkbox").check();
    await button(page, "Create project").click();
    await page.locator("#ledger-title").waitFor();
    await saved();
    await checkDocs();
    assert.equal(await button(page, "MCP").count(), 0);
    assert.equal(new URL(page.url()).searchParams.get("storage"), "browser");
    await button(page, "Continue to Resolve").click();
    await button(page, "Continue to Brief").click();
    const section = page.locator(".brief-section-enter textarea").first();
    await section.fill("This copy belongs to this browser.");
    await page.getByLabel("Project name").fill("Studio final");
    await button(page, "Save changes").click();
    await saved();
    await page.reload();
    await saved();
    assert.equal(
      await section.inputValue(),
      "This copy belongs to this browser.",
    );
    await shot("project");
    const url = page.url();
    const stale = await context.newPage();
    await stale.goto(url);
    await stale.getByLabel("Project name").waitFor();
    await page.getByLabel("Project name").fill("Studio v2");
    await button(page, "Save changes").click();
    await saved();
    await stale.getByLabel("Project name").fill("Stale copy");
    await button(stale, "Save changes").click();
    await stale.getByText(/saved version has changed/).waitFor();
    await stale.close();
    const stranger = await browser.newPage();
    await stranger.goto(url);
    await stranger.getByText(/isn't saved in this browser/).waitFor();
    await stranger.close();
    await goBack();
    await page.getByText("Studio v2", { exact: true }).waitFor();
    await page.getByLabel("New project").fill("Blank");
    await button(page, "Create project").click();
    await saved();
    assert.equal(await page.getByLabel("Project request").inputValue(), "");
    await cancelBack();
    if (!live) {
      await page
        .getByLabel("Project request")
        .fill("Build a website with a contact form.");
      await button(page, "Analyse request").click();
      await page.locator("#ledger-title").waitFor();
      const decide = async (accept) => {
        const response = page.waitForEvent("dialog").then(async (d) => {
          const message = d.message();
          if (accept) await d.accept();
          else await d.dismiss();
          assert.match(message, /confirmed scope/);
        });
        await Promise.all([response, button(page, "Save changes").click()]);
      };
      await decide(false);
      await page.getByText("Unsaved changes", { exact: true }).waitFor();
      const reopened = await context.newPage();
      await reopened.goto(page.url());
      assert.equal(
        await reopened.getByLabel("Project request").inputValue(),
        "",
      );
      await reopened.close();
      await decide(true);
      await saved();
      await page.reload();
      await page.locator("#ledger-title").waitFor();
    }
    await goBack();
    await page.getByText("Saved projects (2)").waitFor();
    await shot("saved");
    await page.getByText("Studio v2", { exact: true }).click();
    await saved();
    await cancelBack();
    assert.equal(
      await section.inputValue(),
      "This copy belongs to this browser.",
    );
    await goBack();
    for (const name of ["Studio v2", "Blank"]) {
      page.once("dialog", (d) => d.accept());
      await button(page, "Delete " + name).click();
      await button(page, "Delete " + name).waitFor({ state: "detached" });
    }
    await page.getByText("Saved projects (0)").waitFor();
    assert.equal(await guest(), original);
    assert.deepEqual(problems, []);
    console.log(
      folder,
      "passed. Links, preserved bookmark, draft copy, edit, reload, stale tab, profile isolation, blank project and deletion.",
    );
  } catch (error) {
    await page.screenshot({ path: folder + "/failure.png" });
    console.error("Browser issues", problems);
    throw error;
  } finally {
    await context.close();
  }
}

if (live) {
  const browser = await chromium.launch(
    process.env.CHROME_PATH
      ? { executablePath: process.env.CHROME_PATH }
      : { channel: "chrome" },
  );
  try {
    for (const mobile of [false, true]) await check(browser, mobile);
  } finally {
    await browser.close();
  }
} else {
  // Exercise the guest deployment even on a developer machine linked to Clerk.
  process.env.CLERK_SECRET_KEY = "";
  await runChecks(check, false, "localhost");
}
