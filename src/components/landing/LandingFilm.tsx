"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { SfxMuteToggle } from "@/components/SfxMuteToggle";
import { SAMPLE_DETAILED, SAMPLE_REQUEST } from "@/lib/samples";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Pause, Play } from "@phosphor-icons/react";
import { Brand } from "@/components/Brand";
import { ProjectLinks } from "@/components/ProjectLinks";
import { TraceField } from "./TraceField";
import { StageTour } from "./StageTour";
import {
  isSfxEnabled,
  startLandingAmbient,
  subscribeSfxEnabled,
} from "@/lib/sfx";
import { setCeremonyRequest } from "@/lib/storage";
import { intakeSchema, MAX_REQUEST_CHARS } from "@/core/domain/schemas";
import {
  assembleEvidence,
  MAX_EVIDENCE_CHARS,
  type EvidenceFile,
} from "@/core/evidence/sources";
import { SourceIntake } from "@/components/SourceIntake";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

// The server preview has no change handlers yet. Avoid losing an early paste.
const subscribeToHydration = () => () => {};

function subscribeReducedMotion(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  const media = window.matchMedia(REDUCED_MOTION_QUERY);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

function getReducedMotion(): boolean {
  return (
    typeof window === "undefined" ||
    window.matchMedia(REDUCED_MOTION_QUERY).matches
  );
}

export function LandingFilm() {
  const router = useRouter();
  const [paused, setPaused] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const leaveTimerRef = useRef<number | null>(null);
  const [request, setRequest] = useState("");
  const [sources, setSources] = useState<EvidenceFile[]>([]);
  const [busy, setBusy] = useState(false);
  const count = assembleEvidence(request, sources).text.length;
  const [committing, setCommitting] = useState(false);
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false,
  );
  const locked = !hydrated || committing;
  const [error, setError] = useState<string | null>(null);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotion,
    () => true,
  );
  const soundEnabled = useSyncExternalStore(
    subscribeSfxEnabled,
    isSfxEnabled,
    () => false,
  );

  const still = reducedMotion || paused;

  useEffect(() => {
    if (still || !soundEnabled) return;
    return startLandingAmbient();
  }, [still, soundEnabled]);

  useEffect(() => {
    const restore = () => setCommitting(false);
    window.addEventListener("pageshow", restore);
    return () => {
      window.removeEventListener("pageshow", restore);
      if (leaveTimerRef.current !== null)
        window.clearTimeout(leaveTimerRef.current);
    };
  }, []);

  function startWriting() {
    inputRef.current?.focus({ preventScroll: true });
    inputRef.current?.scrollIntoView({
      block: "center",
      behavior: still ? "instant" : "smooth",
    });
  }

  const updateRequest = (value: string) => {
    setRequest(value);
    if (error) setError(null);
  };

  const startAnalysis = () => {
    if (locked || busy) return;
    const input = intakeSchema.safeParse({ request, sources });
    if (!input.success) {
      setError(input.error.issues[0].message);
      return;
    }
    if (!setCeremonyRequest(input.data.request, sources)) {
      setError(
        "This browser could not save your request. Copy it, open the workspace and paste it there.",
      );
      return;
    }
    setError(null);
    setCommitting(true);

    leaveTimerRef.current = window.setTimeout(
      () => router.push("/app?stage=analyse"),
      still ? 0 : 285,
    );
  };

  return (
    <main
      className="landing"
      data-still={still}
      data-paused={paused}
      data-leaving={committing}
    >
      <TraceField />
      <header className="landing-frame masthead">
        <Brand />
        <nav aria-label="Main">
          <ProjectLinks />
          {!reducedMotion && (
            <button
              type="button"
              className="motion-control"
              aria-label={paused ? "Resume motion" : "Pause motion"}
              title={paused ? "Resume motion" : "Pause motion"}
              onClick={() => setPaused((value) => !value)}
            >
              <span className="toggle-glyph" data-active={paused} aria-hidden>
                <Pause weight="fill" size={15} />
                <Play weight="fill" size={15} />
              </span>
            </button>
          )}
          <Link href="/app" className="open-workspace">
            Open workspace <ArrowUpRight size={17} aria-hidden />
          </Link>
        </nav>
      </header>
      <StageTour
        still={still}
        onStart={startWriting}
        onUse={() => {
          updateRequest(SAMPLE_REQUEST);
          startWriting();
        }}
      />

      <section id="ceremony" className="request-entry">
        <div className="landing-frame entry-layout">
          <div className="entry-heading">
            <h2>Your turn.</h2>
            <p>
              Add a proposal, a thread of screenshots or the original email.
              Trace each decision to the client’s words.
            </p>
          </div>
          <form
            className="entry-form"
            onSubmit={(event) => {
              event.preventDefault();
              void startAnalysis();
            }}
          >
            <div className="px-4 sm:px-0">
              <div className="flex items-center justify-between gap-4">
                <label
                  htmlFor="landing-request"
                  className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted"
                >
                  Client request
                </label>
              </div>
              <textarea
                id="landing-request"
                ref={inputRef}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" &&
                    (event.ctrlKey || event.metaKey)
                  ) {
                    event.preventDefault();
                    startAnalysis();
                  }
                }}
                value={request}
                disabled={!hydrated}
                readOnly={committing}
                onChange={(event) => updateRequest(event.target.value)}
                rows={5}
                placeholder={
                  hydrated
                    ? "Paste the email, message, or request exactly as received..."
                    : "Loading request editor…"
                }
                aria-invalid={error ? true : undefined}
                aria-describedby={
                  error
                    ? "landing-request-error landing-request-count"
                    : "landing-request-count"
                }
                className="mt-3 w-full resize-y border border-line bg-background p-4 text-base leading-relaxed outline-none placeholder:text-muted/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              />
              {error ? (
                <p
                  id="landing-request-error"
                  role="alert"
                  className="mt-2 border-l-2 border-ink pl-3 text-sm text-ink"
                >
                  {error}
                </p>
              ) : null}
              <p
                id="landing-request-count"
                className="mt-2 text-xs tabular-nums text-muted"
                aria-live="polite"
              >
                {count.toLocaleString()} /{" "}
                {(sources.length
                  ? MAX_EVIDENCE_CHARS
                  : MAX_REQUEST_CHARS
                ).toLocaleString()}{" "}
                characters
              </p>
              <SourceIntake
                files={sources}
                hasText={!!request.trim()}
                onChange={(value) => {
                  setSources(value);
                  setError(null);
                }}
                disabled={locked}
                setBusy={setBusy}
              />
            </div>

            <div className="entry-actions">
              <div className="flex flex-wrap items-center gap-1">
                <span className="mr-1 text-sm text-muted">Try</span>
                <button
                  type="button"
                  disabled={locked}
                  className="inline-flex min-h-11 cursor-pointer items-center px-3 text-sm font-bold text-ink underline-offset-2 transition-colors hover:text-ink hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-50"
                  onClick={() => updateRequest(SAMPLE_REQUEST)}
                >
                  Sample
                </button>
                <button
                  type="button"
                  disabled={locked}
                  className="inline-flex min-h-11 cursor-pointer items-center px-3 text-sm font-bold text-ink underline-offset-2 transition-colors hover:text-ink hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-50"
                  onClick={() => updateRequest(SAMPLE_DETAILED)}
                >
                  Detailed
                </button>
              </div>
              <button
                type="submit"
                disabled={locked || busy}
                aria-busy={locked || busy}
                className="start-request"
              >
                {committing ? "Opening workspace…" : "Analyse request"}
                <ArrowRight aria-hidden size={20} weight="bold" />
              </button>
            </div>
          </form>
        </div>
      </section>

      <div aria-hidden className="page-wipe" />
      <footer className="landing-frame landing-footer">
        <Brand />
        <SfxMuteToggle />
      </footer>
    </main>
  );
}
