"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useRouter } from "next/navigation";
import { SfxMuteToggle } from "@/components/SfxMuteToggle";
import { SAMPLE_DETAILED, SAMPLE_REQUEST } from "@/lib/samples";
import { WORKSPACE_STAGES } from "@/lib/stages";
import {
  isSfxEnabled,
  startLandingAmbient,
  subscribeSfxEnabled,
} from "@/lib/sfx";
import { setCeremonyRequest } from "@/lib/storage";

const MIN_REQUEST_LENGTH = 12;
const MAX_REQUEST_LENGTH = 20_000;
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

const CHAPTER_SEALS = {
  analyse: "TRACE VERIFIED",
  resolve: "REPLY FILED",
  brief: "BRIEF ISSUED",
  protect: "SCOPE SEALED",
} as const;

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
          <span
            className={`font-mono text-[10px] uppercase tracking-[0.16em] ${
              row.label === "Confirmed" ? "text-confirmed" : "text-muted"
            }`}
          >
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

  useEffect(() => {
    if (reducedMotion) return;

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

          const buildTimeline = (scrub: number) => {
            const chapters = gsap.utils.toArray<HTMLElement>(
              "[data-chapter]",
              stage,
            );
            if (chapters.length === 0) return;

            gsap.set(chapters, { autoAlpha: 0, y: 22 });
            gsap.set(chapters[0], { autoAlpha: 1, y: 0 });

            const timeline = gsap.timeline({
              defaults: { ease: "none" },
              scrollTrigger: {
                trigger: spacer,
                start: "top top",
                end: "bottom bottom",
                scrub,
                pin: stage,
                pinSpacing: false,
                invalidateOnRefresh: true,
                onUpdate: (self) => keepStageInSync(self.progress),
              },
            });

            timeline.to({}, { duration: 0.56 });
            chapters.slice(1).forEach((chapter, index) => {
              timeline
                .to(chapters[index], {
                  autoAlpha: 0,
                  y: -12,
                  duration: 0.2,
                })
                .fromTo(
                  chapter,
                  { autoAlpha: 0, y: 22 },
                  { autoAlpha: 1, y: 0, duration: 0.28 },
                  "<0.08",
                )
                .to({}, { duration: 0.56 });
            });

            timeline.to(
              "[data-playhead]",
              { scaleX: 1, duration: timeline.duration() },
              0,
            );
          };

          media.add("(min-width: 768px)", () => buildTimeline(0.7));
          media.add("(max-width: 767px)", () => buildTimeline(0.55));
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
  }, [reducedMotion]);

  useEffect(() => {
    if (reducedMotion || !soundEnabled) return;
    return startLandingAmbient();
  }, [reducedMotion, soundEnabled]);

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
    if (reducedMotion || !ceremonyRef.current || !leaveOverlayRef.current) {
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
    <main className="relative isolate overflow-clip bg-background text-ink">
      <div className="landing-grain pointer-events-none fixed inset-0 z-40" aria-hidden />

      <section className="relative flex min-h-[100dvh] items-center px-4 pb-10 pt-16 sm:px-8 lg:px-14">
        <div
          className="pointer-events-none absolute -right-52 top-[14%] hidden aspect-square w-[42rem] rounded-full border border-line/50 lg:block"
          aria-hidden
        >
          <div className="absolute inset-8 rounded-full border border-line/35" />
          <div className="absolute inset-16 rounded-full border border-line/25" />
        </div>
        <div className="relative z-10 mx-auto w-full max-w-7xl">
          <h1 className="font-display text-6xl font-medium leading-[0.9] sm:text-8xl lg:text-9xl">
            BriefReady
          </h1>
          <p className="mt-8 font-display text-4xl leading-none sm:mt-10 sm:text-6xl">
            Vague <span className="text-confirmed">→</span> verified.
          </p>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-muted sm:text-lg">
            Keep client language intact. Turn evidence into scope before delivery.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2">
            <a
              href="#ceremony"
              className="inline-flex min-h-12 cursor-pointer items-center bg-brand px-5 text-sm font-medium text-paper transition-colors hover:bg-brand-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper"
            >
              Enter the archive
            </a>
            <SfxMuteToggle />
          </div>
        </div>
      </section>

      <section
        ref={filmSpacerRef}
        className="relative hidden h-[420svh] motion-safe:block"
        aria-label="BriefReady stage archive"
      >
        <div
          ref={filmStageRef}
          className="relative z-10 h-[100dvh] overflow-hidden bg-background px-4 sm:px-8 lg:px-14"
        >
          <div
            className="pointer-events-none absolute inset-x-4 top-[18%] h-px bg-line/70 sm:inset-x-8 lg:inset-x-14"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute inset-x-4 top-[82%] h-px bg-line/45 sm:inset-x-8 lg:inset-x-14"
            aria-hidden
          />
          <div className="pointer-events-none absolute inset-y-0 left-[14%] hidden w-px bg-line/30 lg:block" aria-hidden />
          <div className="relative mx-auto h-full max-w-7xl">
            <div className="absolute inset-x-0 top-[18%] h-px bg-line">
              <div
                data-playhead
                className="h-px origin-left scale-x-0 bg-confirmed will-change-transform"
              />
            </div>
            {WORKSPACE_STAGES.map((stage, index) => (
              <article
                key={stage.id}
                data-chapter={stage.id}
                className={`absolute inset-0 grid grid-cols-1 items-center gap-3 py-16 md:grid-cols-[minmax(0,1.05fr)_minmax(16rem,0.95fr)] md:gap-12 md:py-20 ${
                  index === 0 ? "visible" : "invisible"
                }`}
              >
                <div className="max-w-2xl">
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
                    Evidence in sequence
                  </p>
                  <h2 className="mt-5 text-5xl font-medium leading-[0.94] sm:text-7xl">
                    {stage.label}
                  </h2>
                  <p className="mt-4 font-mono text-xs uppercase tracking-[0.14em] text-confirmed">
                    {stage.blurb}
                  </p>
                  <p className="mt-6 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
                    {stage.summary}
                  </p>
                </div>

                <div className="relative flex items-center justify-center md:justify-end">
                  <div
                    data-stage-seal
                    className="relative flex aspect-square w-44 rotate-[-8deg] flex-col items-center justify-center border border-line text-center text-muted sm:w-56 md:w-64"
                    aria-hidden
                  >
                    <span className="absolute inset-2 border border-line/70" />
                    <span className="font-mono text-5xl leading-none sm:text-6xl">
                      {stage.num}
                    </span>
                    <span className="mt-4 max-w-[9rem] font-mono text-[9px] uppercase tracking-[0.16em] sm:text-[10px]">
                      {CHAPTER_SEALS[stage.id]}
                    </span>
                  </div>
                  <span className="absolute bottom-[-1.5rem] right-0 font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
                    BriefReady / {stage.label}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="hidden px-4 py-16 motion-reduce:block sm:px-8 sm:py-24">
        <div className="mx-auto max-w-5xl">
          <h2 className="text-3xl font-semibold">Evidence ledger</h2>
          <p className="mb-8 mt-4 max-w-2xl text-base leading-relaxed text-muted">
            Confirm what the source says, name what remains open, and keep assumptions out of scope.
          </p>
          <LedgerPoster />
        </div>
      </section>

      <section
        id="ceremony"
        className="relative z-20 border-t border-line bg-background px-4 py-20 sm:px-8 sm:py-28"
      >
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div>
            <h2 className="font-display text-4xl tracking-[-0.045em] sm:text-6xl">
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
                  Source stays unchanged
                </span>
              </div>
              <textarea
                id="landing-request"
                value={request}
                onChange={(event) => updateRequest(event.target.value)}
                rows={8}
                maxLength={MAX_REQUEST_LENGTH}
                placeholder="Paste the email, message, or request exactly as received..."
                aria-invalid={error ? true : undefined}
                aria-describedby={
                  error
                    ? "landing-request-error landing-request-count"
                    : "landing-request-count"
                }
                className="mt-3 w-full resize-y border border-line bg-background p-4 text-sm leading-relaxed outline-none placeholder:text-muted/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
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
                className="inline-flex min-h-11 cursor-pointer items-center bg-brand px-5 text-sm font-medium text-paper transition-colors hover:bg-brand-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-wait disabled:opacity-50"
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
