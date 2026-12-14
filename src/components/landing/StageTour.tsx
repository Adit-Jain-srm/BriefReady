"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowDownRight, ArrowRight } from "@phosphor-icons/react";
import { WORKSPACE_STAGES } from "@/lib/stages";
import { ExampleLedger } from "./ExampleLedger";

const steps = {
  analyse: [
    "Find the evidence.",
    "The client asked for a contact form. Select a requirement to see exactly where the client said it.",
  ],
  resolve: [
    "Pin down “ASAP”.",
    "Ask for a launch date. Each reply stays alongside the original message so you can trace the decision later.",
  ],
  brief: [
    "Write the brief.",
    "Put the form and dashboard into the deliverables. Keep unanswered questions separate when you export the brief.",
  ],
  protect: [
    "Catch scope creep.",
    "Payment processing is out for now. Sign the confirmed scope and compare the next request to see what changed.",
  ],
};

type Props = {
  still: boolean;
  onUse: () => void;
  onStart: () => void;
};

export function StageTour({ still, onUse, onStart }: Props) {
  const story = useRef<HTMLDivElement>(null);
  const [chapter, setChapter] = useState(-1);

  useEffect(() => {
    const root = story.current;
    if (!root || still) return;
    const rows = Array.from(
      root.querySelectorAll<HTMLElement>("[data-chapter]"),
    );
    const desktop = window.matchMedia(
      "(min-width: 900px) and (min-height: 610px)",
    );
    const surface = root.closest<HTMLElement>(".landing");
    let frame = 0;
    let last = -2;
    const draw = () => {
      frame = 0;
      const height = window.innerHeight;
      const positions = rows.map((row) => row.getBoundingClientRect());
      const next = desktop.matches
        ? positions.reduce(
            (active, box, i) => (box.top < height * 0.57 ? i : active),
            -1,
          )
        : -1;
      const travel = Math.min(
        1,
        Math.max(0, window.scrollY / (root.offsetHeight - height)),
      );
      surface?.style.setProperty("--travel", travel.toFixed(4));
      positions.forEach((box, i) => {
        const shown = Math.min(
          1,
          Math.max(0, (height - box.top) / (height * 0.24)),
        );
        rows[i].style.setProperty("--reveal", shown.toFixed(4));
      });
      if (next !== last) {
        last = next;
        setChapter(next);
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    draw();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const resize = new ResizeObserver(schedule);
    resize.observe(root);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      surface?.style.removeProperty("--travel");
      rows.forEach((row) => row.style.removeProperty("--reveal"));
    };
  }, [still]);

  const step = still ? -1 : chapter;
  return (
    <div ref={story} className="request-story landing-frame" data-step={step}>
      <section className="request-intro" aria-labelledby="request-headline">
        <div className="request-intro-copy">
          <h1 id="request-headline">
            <span>Turn client</span> <span>requests into</span>{" "}
            <span>clear briefs.</span>
          </h1>
          <p>
            Compare client messages, documents and screenshots. Trace each decision to its source before you quote.
          </p>
          <button className="start-request" onClick={onStart} type="button">
            Analyse a request <ArrowRight aria-hidden size={23} weight="bold" />
          </button>
          <Link href="/demo" className="demo-link">
            Try the complete demo <ArrowDownRight aria-hidden size={19} weight="bold" />
          </Link>
        </div>
        <a href="#workflow" className="story-cue">
          <ArrowDown size={16} aria-hidden /> How it works
        </a>
      </section>

      <div className="request-prop">
        <ExampleLedger step={step} onUse={onUse} still={still} />
      </div>

      <section
        id="workflow"
        className="story-steps"
        aria-label="Project workflow"
      >
        <a href="#ceremony" className="skip-story">
          Skip to request <ArrowDownRight size={17} aria-hidden />
        </a>
        {WORKSPACE_STAGES.map(({ id, num, label }, i) => (
          <article key={id} data-chapter={id} data-current={step === i}>
            <div className="step-copy">
              <p className="step-number">
                {num} / {label}
              </p>
              <h2>{steps[id][0]}</h2>
              <p>{steps[id][1]}</p>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
