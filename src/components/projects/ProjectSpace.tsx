"use client";

import { SignIn, UserButton, useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Brand } from "@/components/Brand";
import { WorkspaceShell } from "@/components/workspace/WorkspaceShell";
import { createEmptyDraft, loadDraft } from "@/lib/storage";
import type { Project, ProjectSummary } from "@/lib/projects";
import { errorText, projectApi, type ProjectApi } from "./api";
import { ProjectControls } from "./ProjectControls";

export function ProjectSpace({ id }: { id?: string }) {
  const { isLoaded, isSignedIn, sessionId } = useAuth();
  if (!isLoaded)
    return (
      <p role="status" className="m-auto p-8">
        Checking your account…
      </p>
    );
  if (!isSignedIn)
    return (
      <main className="mx-auto flex min-h-screen max-w-full flex-col items-center justify-center gap-5 px-3 py-8">
        <Brand />
        <h1 className="font-display text-3xl">Sign in for private projects</h1>
        <SignIn routing="hash" fallbackRedirectUrl="/app/projects" />
        <Link className="underline" href="/app">
          Continue with browser draft
        </Link>
      </main>
    );
  return <Library key={sessionId + ":" + id} sessionId={sessionId} id={id} />;
}

function Library({ sessionId, id }: { sessionId: string; id?: string }) {
  const api = useMemo(() => projectApi(sessionId), [sessionId]);
  const [data, setData] = useState<Project | ProjectSummary[]>();
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    (id ? api.get(id) : api.list())
      .then((value) => {
        if (active) setData(value);
      })
      .catch((err) => {
        if (active) setError(errorText(err));
      });
    return () => {
      active = false;
    };
  }, [api, id]);

  if (error)
    return (
      <main className="m-auto space-y-4 p-8">
        <p role="alert">{error}</p>
        <Link href="/app/projects" className="underline">
          My projects
        </Link>
        <Link href="/app" className="ml-4 underline">
          Browser draft
        </Link>
      </main>
    );
  if (!data)
    return (
      <p role="status" className="m-auto p-8">
        Opening private projects…
      </p>
    );
  if (!Array.isArray(data))
    return (
      <WorkspaceShell
        privateDraft={data.draft}
        controls={<ProjectControls project={data} api={api} />}
      />
    );
  return <ProjectList initial={data} api={api} />;
}

function ProjectList({
  initial,
  api,
}: {
  initial: ProjectSummary[];
  api: ProjectApi;
}) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copy, setCopy] = useState(false);
  async function create(form: FormData) {
    setBusy(true);
    setError("");
    try {
      const draft = copy ? loadDraft() : createEmptyDraft();
      if (!draft || (copy && !draft.request.trim() && !draft.sources.length))
        throw Error(
          "Your browser draft is empty. Start a blank project or analyse a request first.",
        );
      const project = await api.create(String(form.get("name")).trim(), draft);
      router.push("/app/projects?id=" + project.id);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  async function remove(item: ProjectSummary) {
    if (
      !window.confirm(
        `Delete “${item.name}” and its saved brief? This also revokes MCP access.`,
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      await api.remove(item);
      setItems((all) => all.filter((entry) => entry.id !== item.id));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="projects mx-auto w-full max-w-4xl px-4 pb-16 sm:px-8">
      <header className="flex items-center justify-between gap-2 border-b border-line py-5">
        <Brand />
        <Link href="/app" className="ml-auto mr-3 text-sm underline">
          Browser draft
        </Link>
        <UserButton />
      </header>
      <h1 className="font-display mt-10 text-5xl">Private projects</h1>
      <p className="mt-2 text-muted">
        Only your account can open these briefs. Your browser draft stays
        separate.
      </p>
      <form
        action={create}
        className="my-8 border-y border-line bg-surface p-5"
      >
        <label htmlFor="new-project" className="font-bold">
          New project
        </label>
        <div className="my-3 flex flex-wrap gap-2">
          <input
            id="new-project"
            name="name"
            maxLength={100}
            required
            pattern=".*\S.*"
            autoComplete="off"
            className="min-h-11 min-w-0 flex-[1_1_15rem] border border-line bg-white px-3"
            placeholder="Project name"
          />
          <button className="project-primary" disabled={busy}>
            Create project
          </button>
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={copy}
            onChange={(event) => setCopy(event.target.checked)}
          />
          Copy my browser draft, including extracted text and answers
        </label>
        {copy && (
          <p className="text-sm text-muted">
            This saves a private copy on the server. The original browser draft
            stays on this device.
          </p>
        )}
      </form>
      {error && (
        <p role="alert" className="py-2 text-danger">
          {error}
        </p>
      )}
      <h2 className="font-display mb-3 text-2xl">
        Saved projects ({items.length})
      </h2>
      {!items.length && (
        <p className="text-muted">
          Create a project above to save your first brief.
        </p>
      )}
      {items.map((item) => (
        <div
          className="flex items-center gap-4 border-t border-line py-3"
          key={item.id}
        >
          <Link
            className="min-w-0 flex-1 py-1 hover:underline"
            prefetch={false}
            href={"/app/projects?id=" + item.id}
          >
            <strong className="block truncate">{item.name}</strong>
            <span className="text-sm text-muted">
              Saved {new Date(item.updatedAt).toLocaleString()}
            </span>
          </Link>
          <button
            className="min-h-11 px-2 text-sm text-danger hover:underline"
            disabled={busy}
            aria-label={"Delete " + item.name}
            onClick={() => void remove(item)}
          >
            Delete
          </button>
        </div>
      ))}
    </main>
  );
}
