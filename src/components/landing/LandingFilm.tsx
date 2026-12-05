"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SAMPLE_DETAILED, SAMPLE_REQUEST } from "@/lib/samples";
import { setCeremonyRequest } from "@/lib/storage";

const MIN_REQUEST_LENGTH = 12;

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
  const filmRef = useRef<HTMLElement>(null);
  const ceremonyRef = useRef<HTMLDivElement>(null);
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
        if (cancelled || !filmRef.current) return;

        gsap.registerPlugin(ScrollTrigger);
        const media = gsap.matchMedia();
        const context = gsap.context(() => {
          media.add("(min-width: 768px)", () => {
            const timeline = gsap.timeline({
              scrollTrigger: {
                trigger: filmRef.current,
                start: "top top",
                end: "+=2400",
                pin: true,
                scrub: 0.8,
              },
            });

            timeline
              .fromTo(
                "[data-fog]",
                { opacity: 0.72, filter: "blur(18px)" },
                { opacity: 0.08, filter: "blur(2px)", duration: 1.2 },
              )
              .fromTo(
                "[data-request]",
                { filter: "blur(7px)", opacity: 0.45 },
                { filter: "blur(0px)", opacity: 1, duration: 1 },
                "<",
              )
              .fromTo(
                "[data-ledger]",
                { y: 80, opacity: 0 },
                { y: 0, opacity: 1, duration: 0.9 },
              )
              .fromTo(
                "[data-cell]",
                { y: 22, opacity: 0 },
                { y: 0, opacity: 1, stagger: 0.22, duration: 0.7 },
              )
              .to("[data-playhead]", { scaleX: 1, duration: 1 }, 0);
          });

          media.add("(max-width: 767px)", () => {
            gsap
              .timeline({
                scrollTrigger: {
                  trigger: filmRef.current,
                  start: "top 75%",
                  end: "bottom 35%",
                  scrub: 0.6,
                },
              })
              .fromTo(
                "[data-fog]",
                { opacity: 0.48, filter: "blur(12px)" },
                { opacity: 0, filter: "blur(0px)", duration: 0.8 },
              )
              .fromTo(
                "[data-ledger]",
                { y: 36, opacity: 0 },
                { y: 0, opacity: 1, duration: 1 },
                "<0.2",
              )
              .to("[data-playhead]", { scaleX: 1, duration: 1 }, 0);
          });
        }, filmRef);

        cleanup = () => {
          media.revert();
          context.revert();
        };
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
      cleanup();
    };
  }, []);

  const startAnalysis = async () => {
    const trimmed = request.trim();
    if (trimmed.length < MIN_REQUEST_LENGTH) {
      setError(`Enter at least ${MIN_REQUEST_LENGTH} characters.`);
      return;
    }

    setError(null);
    setCommitting(true);
    setCeremonyRequest(trimmed);

    const navigate = () => router.push("/app?stage=analyse");
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !ceremonyRef.current
    ) {
      navigate();
      return;
    }

    try {
      const { gsap } = await import("gsap");
      gsap
        .timeline({ onComplete: navigate })
        .to(ceremonyRef.current, {
          clipPath: "inset(48% 0 48% 0)",
          duration: 0.24,
          ease: "power2.in",
        })
        .to(ceremonyRef.current, {
          clipPath: "inset(0% 0 0% 0)",
          duration: 0.18,
          ease: "power2.out",
        })
        .to(ceremonyRef.current, {
          opacity: 0,
          y: -8,
          duration: 0.2,
          ease: "power2.in",
        });
    } catch {
      navigate();
    }
  };

  return (
    <main className="bg-paper text-ink">
      <header className="fixed inset-x-0 top-0 z-30 flex items-center justify-between border-b border-line bg-paper/95 px-4 py-3 backdrop-blur-sm sm:px-8">
        <span className="text-sm font-semibold tracking-tight">BriefReady</span>
        <a
          href="#analyse"
          className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted hover:text-ink"
        >
          Analyse a request
        </a>
      </header>

      <section
        ref={filmRef}
        className="relative hidden min-h-screen overflow-hidden px-4 pb-12 pt-24 motion-safe:block sm:px-8 lg:px-14"
        aria-label="How BriefReady resolves a request"
      >
        <div
          data-fog
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_22%_36%,color-mix(in_srgb,var(--ink)_15%,transparent),transparent_38%),radial-gradient(circle_at_76%_62%,color-mix(in_srgb,var(--ink)_10%,transparent),transparent_34%)]"
          aria-hidden
        />
        <div className="relative mx-auto grid min-h-[calc(100vh-9rem)] max-w-7xl items-center gap-10 md:grid-cols-[minmax(0,1.05fr)_minmax(22rem,0.95fr)]">
          <div className="relative z-10">
            <p className="mb-5 font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
              From request to verified scope
            </p>
            <h1 className="max-w-4xl text-[clamp(3.2rem,8vw,8.5rem)] font-semibold leading-[0.84] tracking-[-0.075em]">
              Make vague work
              <br />
              <span className="text-muted">accountable.</span>
            </h1>
            <p className="mt-7 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
              BriefReady separates what the client said from what the project
              still needs—without turning assumptions into scope.
            </p>

            <div
              data-request
              className="mt-9 max-w-xl border-l-2 border-ink bg-surface p-4 font-mono text-sm leading-7 shadow-[0_1px_0_var(--line)]"
            >
              “We need a clean website with a contact form. Ideally soon. We
              will send the content later.”
            </div>
          </div>

          <div data-ledger className="relative z-10">
            <div className="mb-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
              <span>Resolution playhead</span>
              <span>Evidence locked</span>
            </div>
            <div className="mb-7 h-px bg-line">
              <div
                data-playhead
                className="h-px origin-left scale-x-0 bg-ink"
              />
            </div>
            <div className="border border-line bg-surface">
              {LEDGER_ROWS.map((row, index) => (
                <div
                  key={row.label}
                  data-cell
                  className={`border-b border-line p-4 last:border-b-0 ${
                    index === 1 ? "hidden sm:block" : ""
                  }`}
                >
                  <div className="mb-2 flex items-center justify-between gap-4">
                    <span className="font-mono text-[10px] uppercase tracking-[0.18em]">
                      {row.label}
                    </span>
                    <span className="font-mono text-[10px] text-muted">
                      0{index + 1}
                    </span>
                  </div>
                  <p className="text-sm font-medium">{row.detail}</p>
                  <p className="mt-1 text-xs text-muted">{row.marker}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="hidden min-h-screen px-4 pb-16 pt-28 motion-reduce:block sm:px-8">
        <div className="mx-auto max-w-5xl">
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            A resolved ledger, without motion
          </p>
          <h1 className="mt-5 max-w-4xl text-5xl font-semibold leading-[0.9] tracking-[-0.055em] sm:text-7xl">
            Make vague work accountable.
          </h1>
          <p className="mb-10 mt-6 max-w-2xl text-lg leading-relaxed text-muted">
            Trace every decision to the client’s words, expose missing details,
            and protect delivery from accidental assumptions.
          </p>
          <LedgerPoster />
        </div>
      </section>

      <section
        id="analyse"
        className="border-t border-line px-4 py-20 sm:px-8 sm:py-28"
      >
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[0.8fr_1.2fr]">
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
              Your original wording remains the immutable evidence layer.
              Confirmed, unclear, and missing items stay visibly distinct.
            </p>
          </div>

          <div
            ref={ceremonyRef}
            className="border border-line bg-surface p-4 sm:p-6"
          >
            <label
              htmlFor="landing-request"
              className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted"
            >
              Client request
            </label>
            <textarea
              id="landing-request"
              value={request}
              onChange={(event) => setRequest(event.target.value)}
              rows={8}
              maxLength={20_000}
              placeholder="Paste the email, message, or request exactly as received…"
              className="mt-3 w-full resize-y border border-line bg-paper p-4 text-sm leading-relaxed outline-none placeholder:text-muted/70"
            />
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  className="text-xs text-muted underline-offset-2 hover:text-ink hover:underline"
                  onClick={() => setRequest(SAMPLE_REQUEST)}
                >
                  Sample
                </button>
                <button
                  type="button"
                  className="text-xs text-muted underline-offset-2 hover:text-ink hover:underline"
                  onClick={() => setRequest(SAMPLE_DETAILED)}
                >
                  Detailed
                </button>
                <p className="text-xs text-muted" aria-live="polite">
                  {error ??
                    `${request.trim().length.toLocaleString()} characters`}
                </p>
              </div>
              <button
                type="button"
                disabled={committing}
                onClick={() => void startAnalysis()}
                className="min-h-11 bg-ink px-5 text-sm font-medium text-paper transition hover:opacity-90 active:scale-[0.98] disabled:cursor-wait disabled:opacity-50"
              >
                {committing ? "Committing…" : "Analyse request"}
              </button>
            </div>
          </div>
        </div>
      </section>

      <footer className="flex flex-wrap justify-between gap-3 border-t border-line px-4 py-5 font-mono text-[10px] uppercase tracking-[0.16em] text-muted sm:px-8">
        <span>BriefReady</span>
        <span>Evidence before assumption</span>
      </footer>
    </main>
  );
}
