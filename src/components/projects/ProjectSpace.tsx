"use client";

import { SignIn, UserButton, useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Brand } from "@/components/Brand";
import { McpGuide } from "@/components/ProjectLinks";
import { browserProjects } from "@/lib/browser-projects";
import { WorkspaceShell } from "@/components/workspace/WorkspaceShell";
import { createEmptyDraft, loadDraft } from "@/lib/storage";
import type { Project, ProjectSummary } from "@/lib/projects";
import { errorText, projectApi, projectUrl, type ProjectApi } from "./api";
import { ProjectControls } from "./ProjectControls";

export function ProjectSpace({ id }: { id?: string }) {
  const { isLoaded, isSignedIn, sessionId } = useAuth();
  const api = useMemo(
    () => (sessionId ? projectApi(sessionId) : null),
    [sessionId],
  );
  if (!isLoaded)
    return (
      <p role="status" className="m-auto p-8">
        Checking your account…
      </p>
    );
  if (!isSignedIn || !api)
    return (
      <main className="mx-auto flex min-h-screen max-w-full flex-col items-center justify-center gap-5 px-3 py-8">
        <Link href="/">
          <Brand />
        </Link>
        <h1 className="font-display text-3xl">Sign in for private projects</h1>
        <SignIn
          routing="hash"
          fallbackRedirectUrl={projectUrl("private", id)}
        />
        <Link
          className="underline"
          href={projectUrl("browser")}
          prefetch={false}
        >
          Browser projects
        </Link>
        <Link className="underline" href="/app">
          Continue with browser draft
        </Link>
        <McpGuide />
      </main>
    );
  return (
    <Library key={sessionId + ":" + id} api={api} id={id} privateAvailable />
  );
}

export function BrowserProjects({
  id,
  privateAvailable,
}: {
  id?: string;
  privateAvailable: boolean;
}) {
  return (
    <Library
      key={id}
      api={browserProjects}
      id={id}
      privateAvailable={privateAvailable}
    />
  );
}

function Library({
  api,
  id,
  privateAvailable,
}: {
  api: ProjectApi;
  id?: string;
  privateAvailable: boolean;
}) {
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
        <Link href={projectUrl(api.kind)} className="underline">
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
        Opening projects…
      </p>
    );
  if (!Array.isArray(data))
    return (
      <WorkspaceShell
        projectDraft={data.draft}
        projectKind={api.kind}
        controls={<ProjectControls project={data} api={api} />}
      />
    );
  return (
    <ProjectList initial={data} api={api} privateAvailable={privateAvailable} />
  );
}

function ProjectList({
  initial,
  api,
  privateAvailable,
}: {
  initial: ProjectSummary[];
  api: ProjectApi;
  privateAvailable: boolean;
}) {
  const connected = api.kind === "private";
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
      router.push(projectUrl(api.kind, project.id));
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  async function remove(item: ProjectSummary) {
    if (
      !window.confirm(
        `Delete “${item.name}” and its saved brief?` +
          (connected ? " This also revokes MCP access." : ""),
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
      <header className="flex flex-wrap items-center justify-between gap-x-4 border-b border-line py-3">
        <Link className="mr-auto" href="/">
          <Brand />
        </Link>
        <nav className="library-links" aria-label="Project navigation">
          <Link href="/app" className="project-link">
            Browser draft
          </Link>
          <McpGuide />
        </nav>
        {connected && <UserButton />}
      </header>
      <div className="mt-10 flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-[clamp(2.5rem,12vw,3rem)] leading-none">
          {connected ? "Private projects" : "Browser projects"}
        </h1>
        {privateAvailable && (
          <Link
            href={projectUrl(connected ? "browser" : "private")}
            prefetch={false}
            className="project-link"
          >
            {connected ? "Browser projects" : "Private projects"}
          </Link>
        )}
      </div>
      <p className="mt-2 text-muted">
        {connected
          ? "Only your account can open these briefs. Your browser draft stays separate."
          : "These projects stay in this browser. Anyone using this profile can open them. Export a copy before clearing site data."}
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
            {connected
              ? "This saves a private copy on the server."
              : "This saves a separate copy in this browser."}{" "}
            Your original draft stays unchanged.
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
            href={projectUrl(api.kind, item.id)}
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
