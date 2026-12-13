import { openDB, type DBSchema } from "idb";
import { isAnalysisStale, type Project, type ProjectSummary } from "./projects";
import { draftV2Schema, type DraftV2 } from "./storage";

interface BrowserLibrary extends DBSchema {
  summaries: { key: string; value: ProjectSummary };
  drafts: { key: string; value: DraftV2 };
}

function library() {
  return openDB<BrowserLibrary>("briefready-library", 1, {
    upgrade(db) {
      db.createObjectStore("summaries", { keyPath: "id" });
      db.createObjectStore("drafts");
    },
  });
}

function checked(draft: DraftV2) {
  if (isAnalysisStale(draft)) {
    throw Error("Analyse the edited request before saving this project.");
  }
  return draftV2Schema.parse(draft);
}

// Listing a library should never read every source document. Keep the name
// and revision separate, but commit both stores in the same transaction.
async function write(
  id: string,
  expected: number,
  change?: { name: string; draft: DraftV2 },
) {
  const draft = change && checked(change.draft);
  const db = await library();
  try {
    const tx = db.transaction(["summaries", "drafts"], "readwrite");
    const summaries = tx.objectStore("summaries");
    const drafts = tx.objectStore("drafts");
    const current = await summaries.get(id);
    if ((current?.revision ?? 0) !== expected)
      throw Error("The saved version has changed. Reopen the project first.");
    if (!change || !draft) {
      await Promise.all([summaries.delete(id), drafts.delete(id), tx.done]);
      return;
    }
    const summary: ProjectSummary = {
      id,
      name: change.name.trim(),
      revision: expected + 1,
      updatedAt: new Date().toISOString(),
      accessUntil: null,
    };
    await Promise.all([summaries.put(summary), drafts.put(draft, id), tx.done]);
    return summary;
  } finally {
    db.close();
  }
}

export const browserProjects = {
  kind: "browser" as const,
  async list() {
    const db = await library();
    try {
      const records = await db.getAll("summaries");
      return records.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    } finally {
      db.close();
    }
  },
  async get(id: string) {
    const db = await library();
    try {
      const tx = db.transaction(["summaries", "drafts"]);
      const [summary, draft] = await Promise.all([
        tx.objectStore("summaries").get(id),
        tx.objectStore("drafts").get(id),
        tx.done,
      ]);
      if (!summary || !draft)
        throw Error("This project isn't saved in this browser.");
      return { ...summary, draft: checked(draft) };
    } finally {
      db.close();
    }
  },
  async create(name: string, draft: DraftV2) {
    return (await write(crypto.randomUUID(), 0, { name, draft }))!;
  },
  async save(project: Project) {
    return (await write(project.id, project.revision, project))!;
  },
  async remove(project: ProjectSummary) {
    await write(project.id, project.revision);
  },
};
