"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SAMPLE_DETAILED, SAMPLE_REQUEST } from "@/lib/samples";
import { setCeremonyRequest } from "@/lib/storage";

const MIN_REQUEST_LENGTH = 12;
const MAX_REQUEST_LENGTH = 20_000;

const LEDGER_ROWS = [
  {
    label: "Confirmed",
    detail: "Contact form with email delivery",
    marker: "Exact quote · line 2",
  },
  {
    label: "Unclear",
    detail: "A fast turnaround",
    marker: "Needs a calendar date",
  },
  {
    label: "Missing",
    detail: "Who supplies final copy?",
    marker: "Question prepared",
  },
] as const;

function LedgerPoster() {
  return (
    <div className="border border-line bg-surface">
      <div className="flex items-center justify-between border-b border-line px-4 py-3 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
        <span>Evidence ledger</span>
        <span>03 cells</span>
      </div>
      {LEDGER_ROWS.map((row) => (
        <div
          key={row.label}
          className="grid gap-2 border-b border-line p-4 last:border-b-0 sm:grid-cols-[6rem_1fr_auto] sm:items-center"
        >
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
            {row.label}
          </span>
          <span className="text-sm font-medium">{row.detail}</span>
          <span className="text-xs text-muted">{row.marker}</span>
        </div>
      ))}
    </div>
  );
}

export function LandingFilm() {
  const router = useRouter();
  const filmSpacerRef = useRef<HTMLElement>(null);
  const filmStageRef = useRef<HTMLDivElement>(null);
  const ceremonyRef = useRef<HTMLFormElement>(null);
  const leaveOverlayRef = useRef<HTMLDivElement>(null);
  const leaveTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const [request, setRequest] = useState("");
  const [committing, setCommitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    let cancelled = false;
    let cleanup = () => undefined;

    void Promise.all([import("gsap"), import("gsap/ScrollTrigger")])
      .then(([{ gsap }, { ScrollTrigger }]) => {
        const spacer = filmSpacerRef.current;
        const stage = filmStageRef.current;
        if (cancelled || !spacer || !stage) return;

        gsap.registerPlugin(ScrollTrigger);
        ScrollTrigger.config({ ignoreMobileResize: true });
        const media = gsap.matchMedia();
        const context = gsap.context(() => {
          const keepStageInSync = (progress: number) => {
            stage.style.visibility = progress >= 0.999 ? "hidden" : "visible";
          };

          media.add("(min-width: 768px)", () => {
            gsap.set(stage, { position: "fixed" });
            const timeline = gsap.timeline({
              defaults: { ease: "none" },
              scrollTrigger: {
                trigger: spacer,
                start: "top top",
                end: "bottom bottom",
                scrub: 0.7,
                invalidateOnRefresh: true,
                onUpdate: (self) => keepStageInSync(self.progress),
              },
            });

            timeline
              .fromTo(
                "[data-fog]",
                { opacity: 0.86, scale: 1.08, xPercent: -2 },
                { opacity: 0.05, scale: 1, xPercent: 2, duration: 1.25 },
              )
              .fromTo(
                "[data-request]",
                { y: 28, opacity: 0.38 },
                { y: 0, opacity: 1, duration: 0.9 },
                "<",
              )
              .fromTo(
                "[data-source-rule]",
                { scaleX: 0.08, opacity: 0.35 },
                { scaleX: 1, opacity: 1, duration: 0.9 },
                "<",
              )
              .fromTo(
                "[data-ledger]",
                { y: 64, opacity: 0 },
                { y: 0, opacity: 1, duration: 0.8 },
                ">-0.1",
              )
              .fromTo(
                "[data-cell]",
                { y: 18, opacity: 0 },
                { y: 0, opacity: 1, stagger: 0.18, duration: 0.56 },
                "<0.12",
              )
              .to("[data-playhead]", { scaleX: 1, duration: 2.8 }, 0)
              .to(
                "[data-film-copy]",
                { y: -18, opacity: 0, duration: 0.45 },
                ">0.35",
              )
              .to(
                "[data-film-ledger]",
                { y: -12, opacity: 0, duration: 0.45 },
                "<",
              )
              .to(stage, { opacity: 0, duration: 0.45 }, "<");
          });

          media.add("(max-width: 767px)", () => {
            gsap.set(stage, { position: "fixed" });
            const timeline = gsap.timeline({
              defaults: { ease: "none" },
              scrollTrigger: {
                trigger: spacer,
                start: "top top",
                end: "bottom bottom",
                scrub: 0.55,
                invalidateOnRefresh: true,
                onUpdate: (self) => keepStageInSync(self.progress),
              },
            });

            timeline
              .fromTo(
                "[data-fog]",
                { opacity: 0.68, scale: 1.06 },
                { opacity: 0.03, scale: 1, duration: 0.9 },
              )
              .fromTo(
                "[data-request]",
                { y: 18, opacity: 0.46 },
                { y: 0, opacity: 1, duration: 0.7 },
                "<",
              )
              .fromTo(
                "[data-source-rule]",
                { scaleX: 0.1, opacity: 0.3 },
                { scaleX: 1, opacity: 1, duration: 0.7 },
                "<",
              )
              .to(
                "[data-film-copy]",
                { y: -24, opacity: 0, duration: 0.38 },
                ">0.12",
              )
              .fromTo(
                "[data-film-ledger]",
                { y: 48, opacity: 0 },
                {
                  y: () => -Math.min(260, window.innerHeight * 0.32),
                  opacity: 1,
                  duration: 0.58,
                },
                "<0.06",
              )
              .fromTo(
                "[data-cell='essential']",
                { y: 12, opacity: 0 },
                { y: 0, opacity: 1, stagger: 0.16, duration: 0.48 },
                "<0.1",
              )
              .to("[data-playhead]", { scaleX: 1, duration: 2.2 }, 0)
              .to(
                "[data-film-ledger]",
                { y: "-=10", opacity: 0, duration: 0.35 },
                ">0.25",
              )
              .to(stage, { opacity: 0, duration: 0.35 }, "<");
          });
        }, spacer);

        cleanup = () => {
          media.revert();
          context.revert();
        };
      })
      .catch(() => {
        filmStageRef.current?.style.removeProperty("position");
        filmStageRef.current?.style.removeProperty("visibility");
      });

    return () => {
      cancelled = true;
      cleanup();
    };
  }, []);

  useEffect(() => {
    mountedRef.current = true;

    const handlePageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;

      setCommitting(false);
      ceremonyRef.current?.removeAttribute("style");
      leaveOverlayRef.current?.removeAttribute("style");
      leaveOverlayRef.current
        ?.querySelectorAll<HTMLElement>("[data-commit-wave], [data-commit-label]")
        .forEach((element) => element.removeAttribute("style"));
    };

    window.addEventListener("pageshow", handlePageShow);
    return () => {
      mountedRef.current = false;
      window.removeEventListener("pageshow", handlePageShow);
      if (leaveTimerRef.current !== null) {
        window.clearTimeout(leaveTimerRef.current);
      }
    };
  }, []);

  const updateRequest = (value: string) => {
    setRequest(value);
    if (error) setError(null);
  };

  const navigateAfterPaint = () => {
    window.requestAnimationFrame(() => {
      if (!mountedRef.current) return;
      leaveTimerRef.current = window.setTimeout(() => {
        if (mountedRef.current) {
          router.push("/app?stage=analyse");
        }
      }, 120);
    });
  };

  const startAnalysis = async () => {
    if (committing) return;

    const trimmed = request.trim();
    if (trimmed.length < MIN_REQUEST_LENGTH) {
      setError(`Enter at least ${MIN_REQUEST_LENGTH} characters.`);
      return;
    }

    setError(null);
    setCommitting(true);
    setCeremonyRequest(trimmed);

    const navigate = () => {
      if (mountedRef.current) {
        router.push("/app?stage=analyse");
      }
    };
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !ceremonyRef.current ||
      !leaveOverlayRef.current
    ) {
      navigateAfterPaint();
      return;
    }

    try {
      const { gsap } = await import("gsap");
      if (!mountedRef.current) return;

      const overlay = leaveOverlayRef.current;
      const ceremony = ceremonyRef.current;
      if (!overlay || !ceremony) {
        navigateAfterPaint();
        return;
      }

      gsap.set(overlay, { opacity: 1 });
      gsap
        .timeline({ defaults: { ease: "power2.inOut" }, onComplete: navigate })
        .to(ceremony, {
          opacity: 0.58,
          y: -6,
          duration: 0.22,
        })
        .to(
          "[data-commit-wave='lead']",
          { scaleY: 1, duration: 0.42 },
          0.08,
        )
        .to(
          "[data-commit-wave='ink']",
          { scaleY: 1, duration: 0.48 },
          0.14,
        )
        .fromTo(
          "[data-commit-label]",
          { y: 12, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.22, ease: "power3.out" },
          0.38,
        )
        .to(ceremony, {
          opacity: 0,
          duration: 0.18,
        }, 0.36);
    } catch {
      navigateAfterPaint();
    }
  };

  return (
    <main className="bg-paper text-ink">
      <h1 className="sr-only">
        BriefReady — make vague client work accountable
      </h1>

      <header className="fixed inset-x-0 top-0 z-30 border-b border-line bg-paper/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between px-4 sm:px-8 lg:px-14">
          <span className="text-sm font-semibold tracking-tight">
            BriefReady
          </span>
          <a
            href="#analyse"
            className="inline-flex min-h-11 cursor-pointer items-center font-mono text-[10px] uppercase tracking-[0.16em] text-muted transition-colors hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            Analyse a request
          </a>
        </div>
      </header>

      <section
        ref={filmSpacerRef}
        className="relative hidden h-[230svh] motion-safe:block md:h-[340svh]"
        aria-label="How BriefReady resolves a request"
      >
        <div
          ref={filmStageRef}
          className="pointer-events-none sticky inset-0 z-10 h-svh overflow-hidden bg-paper px-4 pb-8 pt-20 will-change-[transform,opacity] sm:px-8 lg:px-14"
        >
          <div
            data-fog
            className="absolute inset-0 will-change-[transform,opacity]"
            aria-hidden
          >
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_16%_38%,color-mix(in_srgb,var(--ink)_18%,transparent),transparent_35%),radial-gradient(circle_at_78%_58%,color-mix(in_srgb,var(--ink)_12%,transparent),transparent_32%)]" />
            <div className="absolute inset-x-0 top-[22%] h-px bg-ink/15" />
            <div className="absolute inset-x-0 top-[68%] h-px bg-ink/10" />
          </div>

          <div
            className="absolute inset-0 bg-[linear-gradient(to_right,color-mix(in_srgb,var(--line)_38%,transparent)_1px,transparent_1px),linear-gradient(to_bottom,color-mix(in_srgb,var(--line)_38%,transparent)_1px,transparent_1px)] bg-[size:clamp(3rem,7vw,7rem)_clamp(3rem,7vw,7rem)] opacity-35"
            aria-hidden
          />

          <div className="relative mx-auto grid min-h-[calc(100svh-7rem)] max-w-7xl items-center gap-6 md:grid-cols-[minmax(0,1.08fr)_minmax(22rem,0.92fr)] md:gap-10">
            <div data-film-copy className="relative z-10">
              <div className="mb-4 flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.22em] text-muted md:mb-5">
                <span>Source</span>
                <span className="h-px w-8 bg-line" aria-hidden />
                <span>Evidence</span>
              </div>
              <h2 className="max-w-4xl text-[clamp(3.1rem,5vw,6.5rem)] font-semibold leading-[0.84] tracking-[-0.075em]">
                Make vague work
                <br />
                <span className="text-muted">accountable.</span>
              </h2>
              <p className="mt-5 max-w-xl text-sm leading-relaxed text-muted sm:text-base md:mt-7 md:text-lg">
                Client language stays intact. What is confirmed, unclear, or
                missing becomes visible before it becomes scope.
              </p>

              <div
                data-request
                className="mt-6 max-w-xl border-l-2 border-ink bg-surface/90 p-3 font-mono text-xs leading-6 shadow-[0_1px_0_var(--line)] will-change-[transform,opacity] sm:p-4 sm:text-sm sm:leading-7 md:mt-9"
              >
                <p>
                  “We need a clean website with a contact form. Ideally soon.
                  We will send the content later.”
                </p>
                <div className="mt-3 flex items-center justify-between gap-4 border-t border-line pt-2 text-[9px] uppercase tracking-[0.16em] text-muted">
                  <span>Original request · unchanged</span>
                  <span>43 words</span>
                </div>
              </div>
            </div>

            <div
              data-film-ledger
              className="relative z-10 self-end pb-3 md:self-center md:pb-0"
            >
              <div data-ledger className="will-change-[transform,opacity]">
                <div className="mb-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                  <span>Resolution playhead</span>
                  <span>03 evidence cells</span>
                </div>
                <div className="mb-4 h-px bg-line md:mb-7">
                  <div
                    data-playhead
                    className="h-px origin-left scale-x-0 bg-ink will-change-transform"
                  />
                </div>
                <div
                  data-source-rule
                  className="mb-2 h-0.5 origin-left bg-ink"
                />
                <div className="border-y border-line bg-surface/95">
                  {LEDGER_ROWS.map((row, index) => (
                    <div
                      key={row.label}
                      data-cell={index === 1 ? "optional" : "essential"}
                      className={`grid gap-1 border-b border-line p-3 last:border-b-0 sm:p-4 md:grid-cols-[5.5rem_1fr] md:gap-x-4 ${
                        index === 1 ? "hidden md:grid" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4 md:block">
                        <span className="font-mono text-[10px] uppercase tracking-[0.18em]">
                          {row.label}
                        </span>
                        <span className="font-mono text-[10px] text-muted md:mt-2 md:block">
                          0{index + 1}
                        </span>
                      </div>
                      <div>
                        <p className="text-sm font-medium">{row.detail}</p>
                        <p className="mt-1 text-xs text-muted">{row.marker}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="mt-3 font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
                  Scroll to resolve · reverse to inspect
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="hidden min-h-screen px-4 pb-16 pt-28 motion-reduce:block sm:px-8">
        <div className="mx-auto max-w-5xl">
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            Resolved evidence ledger
          </p>
          <h2 className="mt-5 max-w-4xl text-5xl font-semibold leading-[0.9] tracking-[-0.055em] sm:text-7xl">
            Make vague work accountable.
          </h2>
          <p className="mb-10 mt-6 max-w-2xl text-lg leading-relaxed text-muted">
            Trace every decision to the client’s words, expose missing details,
            and protect delivery from accidental assumptions.
          </p>
          <LedgerPoster />
        </div>
      </section>

      <section
        id="analyse"
        className="relative z-20 border-t border-line bg-paper px-4 py-20 sm:px-8 sm:py-28"
      >
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
              The analyse ceremony
            </p>
            <h2 className="mt-4 text-4xl font-semibold tracking-[-0.045em] sm:text-6xl">
              Commit the source.
              <br />
              Verify the scope.
            </h2>
            <p className="mt-5 max-w-md leading-relaxed text-muted">
              Your wording remains the immutable evidence layer. Confirmed,
              unclear, and missing items stay visibly distinct.
            </p>
            <div className="mt-8 hidden border-t border-line pt-3 font-mono text-[10px] uppercase tracking-[0.16em] text-muted lg:flex lg:justify-between">
              <span>Input / exact language</span>
              <span>Output / verified ledger</span>
            </div>
          </div>

          <form
            ref={ceremonyRef}
            className="border-y border-line bg-surface py-4 sm:p-6"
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
                <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">
                  Source remains unchanged
                </span>
              </div>
              <textarea
                id="landing-request"
                value={request}
                onChange={(event) => updateRequest(event.target.value)}
                rows={8}
                maxLength={MAX_REQUEST_LENGTH}
                placeholder="Paste the email, message, or request exactly as received…"
                aria-invalid={error ? true : undefined}
                aria-describedby={
                  error
                    ? "landing-request-error landing-request-count"
                    : "landing-request-count"
                }
                className="mt-3 w-full resize-y border border-line bg-paper p-4 text-sm leading-relaxed outline-none placeholder:text-muted/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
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
                {request.trim().length.toLocaleString()} /{" "}
                {MAX_REQUEST_LENGTH.toLocaleString()} characters
              </p>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 pt-4 sm:px-0">
              <div className="flex flex-wrap items-center gap-1">
                <span className="mr-2 text-xs text-muted">Try an example:</span>
                <button
                  type="button"
                  disabled={committing}
                  className="inline-flex min-h-11 cursor-pointer items-center px-3 text-xs text-muted underline-offset-2 transition-colors hover:text-ink hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-50"
                  onClick={() => updateRequest(SAMPLE_REQUEST)}
                >
                  Sample
                </button>
                <button
                  type="button"
                  disabled={committing}
                  className="inline-flex min-h-11 cursor-pointer items-center px-3 text-xs text-muted underline-offset-2 transition-colors hover:text-ink hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-50"
                  onClick={() => updateRequest(SAMPLE_DETAILED)}
                >
                  Detailed
                </button>
              </div>
              <button
                type="submit"
                disabled={committing}
                aria-busy={committing}
                className="inline-flex min-h-11 cursor-pointer items-center bg-ink px-5 text-sm font-medium text-paper transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-wait disabled:opacity-50"
              >
                {committing ? "████████████" : "Analyse request"}
              </button>
            </div>
          </form>
        </div>
      </section>

      <div
        ref={leaveOverlayRef}
        className="pointer-events-none fixed inset-0 z-50 opacity-0"
        aria-hidden
      >
        <div
          data-commit-wave="lead"
          className="absolute inset-0 origin-bottom scale-y-0 bg-muted"
        />
        <div
          data-commit-wave="ink"
          className="absolute inset-0 origin-bottom scale-y-0 bg-ink"
        />
        <p
          data-commit-label
          className="absolute inset-0 z-10 flex items-center justify-center font-mono text-[10px] uppercase tracking-[0.24em] text-paper opacity-0"
        >
          Evidence locked · opening workspace
        </p>
      </div>

      <footer className="flex flex-wrap justify-between gap-3 border-t border-line px-4 py-5 font-mono text-[10px] uppercase tracking-[0.16em] text-muted sm:px-8">
        <span>BriefReady</span>
        <span>Evidence before assumption</span>
      </footer>
    </main>
  );
}
