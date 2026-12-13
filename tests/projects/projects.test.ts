import { createClient } from "@libsql/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { analyzeRequest } from "@/core/pipeline/analyze";
import { applyReply } from "@/core/reply/apply";
import { assembleEvidence } from "@/core/evidence/sources";
import { canonicalizeConfirmedScope } from "@/core/snapshot/canonicalize";
import { hashCanonical } from "@/core/snapshot/hash-node";
import { createEmptyDraft, draftV2Schema } from "@/lib/storage";
import { projectEdited } from "@/lib/projects";
import { createProjectStore } from "@/server/projects/store";
import {
  projectInput,
  scopeApproved,
  verifiedDraft,
} from "@/server/projects/validate";
import { hashConfirmedScope } from "@/lib/snapshot-hash";
import { projectResult } from "@/mcp/tools";
import { projectsEnabled } from "@/server/projects/config";

function sample() {
  const request = "Build a website with a contact form. No payment gateway.";
  return { ...createEmptyDraft(), request, result: analyzeRequest(request) };
}

describe("project availability", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });
  it("keeps guest mode available without Clerk and requires remote storage on Vercel", () => {
    vi.stubEnv("VERCEL", undefined);
    vi.stubEnv("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "public");
    vi.stubEnv("CLERK_SECRET_KEY", "");
    expect(projectsEnabled()).toBe(false);
    vi.stubEnv("CLERK_SECRET_KEY", "secret");
    expect(projectsEnabled()).toBe(true);
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("BRIEFREADY_DATABASE_URL", "file:ephemeral.db");
    vi.stubEnv("BRIEFREADY_DATABASE_AUTH_TOKEN", "token");
    expect(projectsEnabled()).toBe(false);
    vi.stubEnv("BRIEFREADY_DATABASE_URL", "libsql://db.example.com");
    expect(projectsEnabled()).toBe(true);
    vi.stubEnv("BRIEFREADY_DATABASE_AUTH_TOKEN", "");
    expect(projectsEnabled()).toBe(false);
  });
});

describe("private project SQL boundaries", () => {
  let client: ReturnType<typeof createClient>;
  let db: Awaited<ReturnType<typeof createProjectStore>>;
  const open = async (url = "file::memory:") => {
    client = createClient({ url });
    return createProjectStore(client);
  };
  beforeEach(async () => {
    db = await open();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    client?.close();
  });

  it("survives reopening the database and isolates every operation by owner", async () => {
    client.close();
    mkdirSync("test-results/projects", { recursive: true });
    const url = "file:test-results/projects/" + randomUUID() + ".db";
    db = await open(url);
    const draft = sample();
    const created = await db.create("alice", "Website", draft);
    client.close();
    db = await open(url);
    const { id } = created;
    expect(await db.list("alice")).toEqual([created]);
    expect(await db.list("bob")).toEqual([]);
    expect(await db.get("bob", id)).toBeNull();
    expect(await db.update("bob", id, 1, "Moved", draft)).toBeNull();
    expect(await db.access("bob", id, 1, true)).toBeNull();
    expect(await db.remove("bob", id, 1)).toBe(false);
    expect((await db.get("alice", id))?.draft.result?.original_request).toBe(
      draft.request,
    );
  });

  it("rejects stale writes, deletions and authorisations and ends access on save", async () => {
    const draft = sample();
    const { id } = await db.create("alice", "Old", draft);
    const grant = await db.access("alice", id, 1, true);
    expect((await db.update("alice", id, 1, "New", draft))?.revision).toBe(2);
    expect(await db.update("alice", id, 1, "Lost", draft)).toBeNull();
    expect(await db.access("alice", id, 1, true)).toBeNull();
    expect(await db.remove("alice", id, 1)).toBe(false);
    expect(await db.readAnalysis(grant!.token!)).toBeNull();
    expect((await db.get("alice", id))?.name).toBe("New");
  });

  it("restricts read access to one project and enforces rotation, expiry and revocation", async () => {
    const draft = sample();
    const { id } = await db.create("alice", "Test", draft);
    const grant = async () => (await db.access("alice", id, 1, true))!.token!;
    const first = await grant();
    expect((await db.readAnalysis(first))?.original_request).toBe(
      draft.request,
    );
    const { rows } = await client.execute("SELECT access_hash FROM projects");
    expect(rows[0].access_hash).not.toBe(first);
    const second = await grant();
    expect(await db.readAnalysis(first)).toBeNull();
    await db.access("alice", id, 1, false);
    expect(await db.readAnalysis(second)).toBeNull();
    const third = await grant();
    vi.spyOn(Date, "now").mockReturnValue(Date.now() + 3600_001);
    expect(await db.readAnalysis(third)).toBeNull();
    const last = await grant();
    expect(await db.remove("alice", id, 1)).toBe(true);
    expect(await db.readAnalysis(last)).toBeNull();
  });
});

describe("evidence in a private draft", () => {
  it("binds a scope change to the approved replacement including clearing all claims", async () => {
    const before = sample();
    const changed = analyzeRequest(
      "Build an online shop with login and a dashboard.",
    );
    const after = {
      ...before,
      result: changed,
      request: changed.original_request,
    };
    expect(scopeApproved(before, before)).toBe(true);
    expect(scopeApproved(before, after)).toBe(false);
    expect(
      scopeApproved(before, after, await hashConfirmedScope(before.result)),
    ).toBe(false);
    expect(
      scopeApproved(before, after, await hashConfirmedScope(changed)),
    ).toBe(true);
    expect(scopeApproved(before, createEmptyDraft())).toBe(false);
    expect(
      scopeApproved(before, createEmptyDraft(), await hashConfirmedScope(null)),
    ).toBe(true);
  });
  it("rejects false citations even on unconfirmed rows returned by MCP", () => {
    const draft = sample();
    const row = draft.result.requirements.find((r) => r.status === "missing")!;
    row.source_quote = "An invented quote";
    expect(verifiedDraft(draft)).toBeNull();
    row.status = "unclear";
    row.source_start = 0;
    row.source_end = row.source_quote.length;
    expect(verifiedDraft(draft)).toBeNull();
  });
  it("allows read access after a reload or stage change but detects a project edit", () => {
    const saved = sample();
    expect(
      projectEdited(
        { ...saved, stage: "brief", briefEdits: {}, updatedAt: "later" },
        saved,
      ),
    ).toBe(false);
    expect(
      projectEdited({ ...saved, replyAnswers: { q: "June 20" } }, saved),
    ).toBe(true);
  });
  it("rejects client owner IDs, stale requests, forged hashes and invented titles with real quotes", () => {
    const draft = sample();
    expect(
      projectInput.safeParse({ owner: "bob", name: "A", draft }).success,
    ).toBe(false);
    expect(
      verifiedDraft({ ...draft, request: "An unrelated page" }),
    ).toBeNull();
    expect(
      verifiedDraft({
        ...draft,
        snapshot: { hash: "bad", createdAt: "now", claimKeys: [] },
      }),
    ).toBeNull();
    draft.result.requirements.find((r) => r.status === "confirmed")!.title =
      "Unrequested mobile app";
    expect(verifiedDraft(draft)).toBeNull();
  });

  it("rebuilds work from evidence while preserving decisions and edited prose", () => {
    const draft = sample();
    draft.workPack = {
      tasks: [
        {
          id: "forged",
          title: "Hidden work",
          requirement_ids: [],
          evidence_quotes: [],
        },
      ],
    };
    draft.result.brief[0].body = "A personal delivery note";
    const checked = verifiedDraft(draftV2Schema.parse(draft))!;
    expect(checked.result!.brief[0]).toMatchObject({
      body: "A personal delivery note",
      status: "to_be_confirmed",
    });
    expect(checked.workPack!.tasks.map((t) => t.title)).toContain(
      "Contact form",
    );
    expect(JSON.stringify(checked.workPack)).not.toContain("Hidden work");
    expect(
      JSON.stringify(projectResult("briefready_analyze", checked.result!)),
    ).not.toContain("personal delivery");
  });

  it("keeps explicit replies, supersession and file citations through storage", () => {
    const sources = [
      {
        id: "a",
        kind: "pdf" as const,
        name: "proposal.pdf",
        pages: [
          {
            page: 1,
            text: "Build a website with a contact form. Budget $5000. Launch by May 12.",
          },
        ],
      },
      {
        id: "b",
        kind: "image" as const,
        name: "chat.png",
        pages: [
          {
            page: 1,
            text: "Revised budget is $7500. Launch by June 20.",
            confidence: 94,
          },
        ],
      },
    ];
    const { text, pages } = assembleEvidence("", sources);
    const analysis = analyzeRequest(text, { sourcePages: pages });
    const q = analysis.questions.find(
      (question) => question.category === "timeline",
    )!;
    const result = applyReply({
      analysis,
      answers: [{ question_id: q.id, answer_text: "Launch by June 20." }],
    }).analysis;
    const snapshot = {
      hash: hashCanonical(canonicalizeConfirmedScope(result)),
      createdAt: "now",
      claimKeys: [],
    };
    const checked = verifiedDraft(
      draftV2Schema.parse({ ...createEmptyDraft(), sources, result, snapshot }),
    );
    expect(checked?.snapshot?.hash).toBe(snapshot.hash);
    expect(
      checked?.result?.requirements.some((r) => r.status === "superseded"),
    ).toBe(true);
    expect(
      JSON.stringify(projectResult("briefready_analyze", checked!.result!)),
    ).toContain("proposal.pdf");
  });
});
