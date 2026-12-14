"use client";

import { useEffect, useRef, useState } from "react";
import { unzipSync } from "fflate";
import { Brand } from "@/components/Brand";
import { WorkspaceShell } from "@/components/workspace/WorkspaceShell";
import { useWorkspace } from "@/components/workspace/WorkspaceStore";
import { createEmptyDraft, type DraftV2 } from "@/lib/storage";
import { documentsSchema } from "@/core/evidence/sources";

const names = ["proposal.pdf", "scope.docx", "chat.png", "scan.pdf"];
const hints = {
  analyse:
    "Compare the budget quotes and contact form excerpts. Open Deposit in the risk radar to see where the two documents disagree.",
  resolve:
    "Try a client answer of 35% for Deposit. Apply answers and check which decisions remain open.",
  brief:
    "Check what made it into the brief. Export a copy or build a work pack from the confirmed items.",
  protect:
    "Record a scope fingerprint, then compare a new login request. Review the changes before adopting anything.",
};

function DemoGuide() {
  const { state, dispatch, analyse } = useWorkspace();
  const started = useRef(false);
  useEffect(() => {
    if (state.hydrated && !started.current) {
      started.current = true;
      void analyse();
    }
  }, [state.hydrated, analyse]);

  function showEvidence(key: string) {
    const req = state.result?.requirements.find(
      (r) => r.claim_key.startsWith(key) && r.status === "confirmed",
    );
    if (req) {
      dispatch({ type: "SET_ACTIVE_REQ", req });
      document.getElementById("source-archive")?.focus();
    }
  }

  return (
    <aside aria-label="Demo guide" className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 text-sm md:px-6">
        <div className="min-w-0 flex-1 basis-96">
          <strong className="text-brand">
            Four-source demo · Refresh to restart
          </strong>
          <p>{hints[state.stage]}</p>
        </div>
        {state.result && !state.loading && state.stage === "analyse" && (
          <div className="flex flex-wrap gap-x-4 font-semibold text-brand underline underline-offset-4">
            {["budget:", "feature:contact-form"].map((key, i) =>
              state.result?.requirements.some(
                (r) => r.claim_key.startsWith(key) && r.status === "confirmed",
              ) ? (
                <button
                  type="button"
                  className="min-h-10"
                  key={key}
                  onClick={() => showEvidence(key)}
                >
                  {i === 0 ? "Check budget" : "Trace contact form"}
                </button>
              ) : null,
            )}
            <button
              type="button"
              className="min-h-10"
              onClick={() => {
                const target = document.getElementById("radar-title");
                target?.scrollIntoView({ block: "start" });
                target
                  ?.closest("section")
                  ?.querySelector<HTMLButtonElement>(".radar-list button")
                  ?.focus({ preventScroll: true });
              }}
            >
              Review risks
            </button>
          </div>
        )}
        {state.stage === "protect" && !state.protectRevision && (
          <button
            type="button"
            className="min-h-10 text-brand underline"
            onClick={() =>
              dispatch({
                type: "SET_PROTECT_REVISION",
                value: state.protectBaseline + "\nInclude client login.",
              })
            }
          >
            Add a sample revision
          </button>
        )}
      </div>
    </aside>
  );
}

export function DemoWorkspace() {
  const [draft, setDraft] = useState<DraftV2>();
  const [progress, setProgress] = useState("Opening the four sample files…");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const timer = setTimeout(() => {
      controller.abort();
      setFailed(true);
    }, 120_000);
    async function load() {
      const res = await fetch("/intake/briefready-sources.zip", { signal });
      if (!res.ok) throw Error("Sample download failed.");
      const bundle = unzipSync(new Uint8Array(await res.arrayBuffer()));
      const { extractFile } = await import("@/lib/intake/extract");
      const sources = [];
      for (const name of names) {
        signal.throwIfAborted();
        const file = new File([new Uint8Array(bundle[name])], name);
        const { source } = await extractFile(file, signal, (step) => {
          if (!signal.aborted) setProgress(name + " · " + step);
        });
        sources.push(source);
      }
      signal.throwIfAborted();
      setDraft({
        ...createEmptyDraft(),
        sources: documentsSchema.parse(sources),
      });
    }
    void load()
      .catch(() => {
        if (!signal.aborted) setFailed(true);
      })
      .finally(() => clearTimeout(timer));
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, []);

  // Supplying a separate project draft bypasses guest hydration and autosave.
  if (draft)
    return (
      <WorkspaceShell demo projectDraft={draft} controls={<DemoGuide />} />
    );
  return (
    <main className="mx-auto my-auto w-full max-w-2xl px-6 py-12">
      <Brand />
      <h1 className="mt-12 font-display text-5xl">Four files. One project.</h1>
      <p className="mt-4 text-muted">
        This demo reads the original documents and screenshots in your browser.
        Your saved work stays separate.
      </p>
      <ol className="my-6 grid gap-2 font-mono text-sm">
        {names.map((name, index) => (
          <li className="border-b border-line py-2" key={name}>
            0{index + 1}　{name}
          </li>
        ))}
      </ol>
      {failed ? (
        <div role="alert">
          <p>
            We couldn’t read the sample. Check your connection and try again.
          </p>
          <button
            className="mt-4 bg-ink p-3 text-paper"
            onClick={() => location.reload()}
          >
            Retry demo
          </button>
        </div>
      ) : (
        <p className="text-brand" role="status">
          {progress}
        </p>
      )}
    </main>
  );
}
