"use client";

import { UserButton } from "@clerk/nextjs";
import { useEffect, useRef, useState } from "react";
import { canonicalizeConfirmedScope } from "@/core/snapshot/canonicalize";
import { useWorkspace } from "@/components/workspace/WorkspaceStore";
import { isAnalysisStale, projectEdited, type Project } from "@/lib/projects";
import type { DraftV2 } from "@/lib/storage";
import { errorText, type ProjectApi } from "./api";

function confirmed(draft: DraftV2) {
  return draft.result ? canonicalizeConfirmedScope(draft.result) : "[]";
}

export function ProjectControls({
  project,
  api,
}: {
  project: Project;
  api: ProjectApi;
}) {
  const { draft, state } = useWorkspace();
  const [saved, setSaved] = useState(project);
  const [name, setName] = useState(saved.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [token, setToken] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const dirty =
    state.hydrated &&
    (name !== saved.name || projectEdited(draft, saved.draft));
  const blocked = busy || state.loading || state.importing || !state.hydrated;
  const stale = isAnalysisStale(state);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function save() {
    const changed = confirmed(saved.draft) !== confirmed(draft);
    if (
      changed &&
      !window.confirm(
        "Save this version of confirmed scope? This replaces the previous saved version and ends any MCP access.",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      const summary = await api.save({ ...saved, draft, name });
      setSaved({ ...summary, draft });
      setName(summary.name);
      setToken(null);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function access(enable: boolean) {
    setBusy(true);
    setError("");
    try {
      const grant = await api.access(saved, enable);
      setSaved({ ...saved, accessUntil: grant.accessUntil });
      setToken(grant.token);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="projects mx-auto w-full max-w-[1400px] px-4 py-2 md:px-6">
      <div className="flex flex-wrap items-center gap-3">
        <a
          href="/app/projects"
          className="text-sm font-bold text-brand underline"
        >
          My projects
        </a>
        <input
          className="min-h-11 min-w-0 flex-[1_1_12rem] border-b border-line px-1 font-bold"
          aria-label="Project name"
          maxLength={100}
          value={name}
          disabled={busy}
          onChange={(event) => setName(event.target.value)}
        />
        <span role="status" className="text-sm text-muted">
          {stale
            ? "Analyse before saving"
            : dirty
              ? "Unsaved changes"
              : "Saved"}
        </span>
        <button
          disabled={blocked || stale || !dirty || !name.trim()}
          onClick={() => void save()}
          className="project-primary"
        >
          {busy ? "Working…" : "Save changes"}
        </button>
        <button
          className="min-h-11 px-2 text-sm underline"
          onClick={() => dialog.current?.showModal()}
        >
          MCP
        </button>
        <UserButton />
      </div>
      {error && (
        <p role="alert" className="mt-1 text-danger">
          {error}
        </p>
      )}
      <dialog
        ref={dialog}
        className="m-auto w-[min(30rem,94vw)] bg-surface p-6 text-ink backdrop:bg-black/40"
        aria-labelledby="connect-mcp"
        onClose={() => setToken(null)}
      >
        <h2 className="font-display text-3xl" id="connect-mcp">
          Connect an assistant
        </h2>
        <p className="my-3 text-sm">
          Anyone with this token can read the saved analysis, quotes, questions
          and work pack for one hour. Saving a change or revoking access ends
          the connection.
        </p>
        {(!saved.draft.result || dirty) && (
          <p className="my-3 font-bold">
            Analyse and save your changes before connecting.
          </p>
        )}
        {saved.accessUntil && (
          <p className="my-3 text-sm">
            Token expiry · {new Date(saved.accessUntil).toLocaleString()}
          </p>
        )}
        {token && (
          <label className="block text-sm font-bold">
            Copy these settings now into your MCP client’s private environment.
            <textarea
              readOnly
              className="my-2 block w-full resize-none border border-line bg-paper p-2 font-mono text-xs"
              rows={5}
              onFocus={(event) => event.target.select()}
              value={`BRIEFREADY_ORIGIN=${window.location.origin}\nBRIEFREADY_PROJECT_TOKEN=${token}`}
            />
          </label>
        )}
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
          <button
            className="project-primary"
            disabled={blocked || dirty || !saved.draft.result}
            onClick={() => void access(true)}
          >
            {saved.accessUntil ? "Replace token" : "Allow read access"}
          </button>
          {saved.accessUntil && (
            <button
              disabled={busy}
              className="min-h-11 text-danger"
              onClick={() => void access(false)}
            >
              Revoke access
            </button>
          )}
          <button
            className="min-h-11 underline"
            disabled={busy}
            onClick={() => dialog.current?.close()}
          >
            Close
          </button>
        </div>
      </dialog>
    </div>
  );
}
