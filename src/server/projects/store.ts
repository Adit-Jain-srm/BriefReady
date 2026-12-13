import { createClient, type Client, type Row } from "@libsql/client";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { Project, ProjectSummary } from "@/lib/projects";
import { draftV2Schema, type DraftV2 } from "@/lib/storage";

const columns = "id, name, revision, updated_at, access_until";
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");

function summary(row: Row): ProjectSummary {
  return {
    id: String(row.id),
    name: String(row.name),
    revision: Number(row.revision),
    updatedAt: String(row.updated_at),
    accessUntil: row.access_until == null ? null : Number(row.access_until),
  };
}

export async function createProjectStore(db: Client) {
  await db.executeMultiple(`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY, owner TEXT NOT NULL, name TEXT NOT NULL,
      draft TEXT NOT NULL, updated_at TEXT NOT NULL, revision INTEGER NOT NULL,
      access_hash TEXT UNIQUE, access_until INTEGER
    );
    CREATE INDEX IF NOT EXISTS owner_projects ON projects(owner, updated_at DESC);
  `);
  return {
    async list(owner: string) {
      const { rows } = await db.execute({
        sql: `SELECT ${columns} FROM projects WHERE owner = ? ORDER BY updated_at DESC, id`,
        args: [owner],
      });
      return rows.map(summary);
    },

    async get(owner: string, id: string): Promise<Project | null> {
      const {
        rows: [row],
      } = await db.execute({
        sql: `SELECT ${columns}, draft FROM projects WHERE owner = ? AND id = ?`,
        args: [owner, id],
      });
      return row
        ? {
            ...summary(row),
            draft: draftV2Schema.parse(JSON.parse(String(row.draft))),
          }
        : null;
    },

    async create(owner: string, name: string, draft: DraftV2) {
      const { rows } = await db.execute({
        sql: `INSERT INTO projects (owner, id, name, draft, updated_at, revision)
              VALUES (?, ?, ?, ?, ?, 1) RETURNING ${columns}`,
        args: [
          owner,
          randomUUID(),
          name,
          JSON.stringify(draft),
          new Date().toISOString(),
        ],
      });
      return summary(rows[0]);
    },

    // Saving a new version atomically retires access to the previous one.
    async update(
      owner: string,
      id: string,
      revision: number,
      name: string,
      draft: DraftV2,
    ) {
      const { rows } = await db.execute({
        sql: `UPDATE projects SET name = ?, draft = ?, updated_at = ?, revision = revision + 1,
                access_hash = NULL, access_until = NULL
              WHERE owner = ? AND id = ? AND revision = ? RETURNING ${columns}`,
        args: [
          name,
          JSON.stringify(draft),
          new Date().toISOString(),
          owner,
          id,
          revision,
        ],
      });
      return rows.length ? summary(rows[0]) : null;
    },

    async remove(owner: string, id: string, revision: number) {
      const result = await db.execute({
        sql: "DELETE FROM projects WHERE owner = ? AND id = ? AND revision = ?",
        args: [owner, id, revision],
      });
      return result.rowsAffected === 1;
    },

    async access(owner: string, id: string, revision: number, enable: boolean) {
      const token = enable ? randomBytes(32).toString("base64url") : null;
      const accessUntil = enable ? Date.now() + 3600_000 : null;
      const result = await db.execute({
        sql: `UPDATE projects SET access_hash = ?, access_until = ?
              WHERE owner = ? AND id = ? AND revision = ?`,
        args: [token ? digest(token) : null, accessUntil, owner, id, revision],
      });
      return result.rowsAffected ? { token, accessUntil } : null;
    },

    // The capability grants only the saved analysis, never edits or other projects.
    async readAnalysis(token: string) {
      const { rows } = await db.execute({
        sql: "SELECT draft FROM projects WHERE access_hash = ? AND access_until > ?",
        args: [digest(token), Date.now()],
      });
      if (!rows.length) return null;
      return draftV2Schema.parse(JSON.parse(String(rows[0].draft))).result;
    },
  };
}

let connection: ReturnType<typeof createProjectStore> | undefined;
export function projects() {
  if (!connection) {
    const url = process.env.BRIEFREADY_DATABASE_URL || "file:briefready.db";
    const db = createClient({
      url,
      authToken: process.env.BRIEFREADY_DATABASE_AUTH_TOKEN || undefined,
    });
    connection = createProjectStore(db).catch((error) => {
      db.close();
      connection = undefined;
      throw error;
    });
  }
  return connection;
}
