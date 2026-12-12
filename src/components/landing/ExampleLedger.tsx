"use client";

import { useRef, useState, type PointerEvent } from "react";
import { ArrowUpRight } from "@phosphor-icons/react";
import { SAMPLE_REQUEST } from "@/lib/samples";

const examples = [
  { label: "Confirmed", quote: "a contact form", note: "Include the form" },
  { label: "Unclear", quote: "Launch ASAP if possible.", note: "Which date?" },
  {
    label: "Excluded",
    quote: "No payment gateway for now.",
    note: "Out of scope",
  },
] as const;
const stageSelection = [0, 1, 0, 2];
const deliverables = {
  label: "Confirmed",
  quote: "a contact form and an admin dashboard",
  note: "Two deliverables",
};

function PaperClip() {
  return (
    <svg
      className="paper-clip"
      aria-hidden="true"
      viewBox="0 0 44 118"
      fill="none"
    >
      <defs>
        <linearGradient id="wire" x2="1" y2=".3">
          <stop stopColor="#535a55" />
          <stop offset=".19" stopColor="white" />
          <stop offset=".47" stopColor="#626762" />
          <stop offset=".75" stopColor="#fcfffb" />
          <stop offset="1" stopColor="#606962" />
        </linearGradient>
        <path
          id="bend"
          d="M40 28V21C40 -3 5 -3 5 21V94C5 116 34 116 34 94V30C34 14 14 14 14 30V87"
        />
      </defs>
      <use
        href="#bend"
        stroke="#423e34"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <use
        href="#bend"
        stroke="url(#wire)"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <use
        href="#bend"
        stroke="#fff"
        strokeOpacity=".68"
        strokeWidth="1"
        transform="translate(-1 -1)"
      />
    </svg>
  );
}

type Props = { onUse: () => void; step: number; still: boolean };

export function ExampleLedger({ onUse, step, still }: Props) {
  const [manual, setManual] = useState<{ step: number; index: number } | null>(
    null,
  );
  const [uses, setUses] = useState(0);
  const drag = useRef<{ start: number; id: number } | null>(null);
  const custom = manual?.step === step;
  const selected = custom ? manual.index : (stageSelection[step] ?? 1);
  const entry = !custom && step === 2 ? deliverables : examples[selected];
  const index = SAMPLE_REQUEST.indexOf(entry.quote);

  function inspect(next: number) {
    setManual({ step, index: next });
    setUses((n) => Math.min(4, n + 1));
  }

  function start(event: PointerEvent<HTMLElement>) {
    if (
      !event.isPrimary ||
      event.button !== 0 ||
      (event.target as HTMLElement).closest("button")
    )
      return;
    drag.current = { start: event.clientX, id: event.pointerId };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.dataset.dragging = "true";
  }

  function move(event: PointerEvent<HTMLElement>) {
    if (drag.current?.id !== event.pointerId || still) return;
    const dx = event.clientX - drag.current.start;
    const edge =
      (selected === 0 && dx > 0) ||
      (selected === examples.length - 1 && dx < 0);
    const limit = edge ? 17 : 48;
    const distance = limit * Math.tanh(dx / (limit * 1.5));
    event.currentTarget.style.setProperty("--drag", distance.toFixed(2));
  }

  function end(event: PointerEvent<HTMLElement>) {
    if (drag.current?.id !== event.pointerId) return;
    const dx = event.clientX - drag.current.start;
    drag.current = null;
    delete event.currentTarget.dataset.dragging;
    event.currentTarget.style.removeProperty("--drag");
    if (event.type === "pointerup" && Math.abs(dx) >= 36) {
      const next = selected - Math.sign(dx);
      if (examples[next]) inspect(next);
    }
  }

  return (
    <section
      aria-label="Sample client request"
      className="paper-scene"
      data-frequent={uses >= 3}
    >
      <div className="desk-folder" aria-hidden="true" />
      <div className="desk-sheet" aria-hidden="true" />
      <div
        className="request-sheet"
        data-status={entry.label}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onLostPointerCapture={end}
        onPointerCancel={end}
      >
        <PaperClip />
        <div className="paper-metadata">
          <span>Client request</span>
          <span>Sample / 01</span>
        </div>
        <blockquote>
          {SAMPLE_REQUEST.slice(0, index)}
          <mark className="example-quote" key={entry.quote}>
            {entry.quote}
          </mark>
          {SAMPLE_REQUEST.slice(index + entry.quote.length)}
        </blockquote>
        <div
          className="evidence-tabs"
          role="group"
          aria-label="Inspect sample evidence"
        >
          {examples.map((item, i) => (
            <button
              type="button"
              key={item.label}
              aria-pressed={selected === i}
              onClick={() => inspect(i)}
              data-label={item.label}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="trace-receipt">
          <span className="trace-barcode" aria-hidden="true" />
          <span>
            Source {index}–{index + entry.quote.length}
          </span>
        </div>
        <button type="button" onClick={onUse} className="use-sheet">
          Use sample <ArrowUpRight size={17} weight="bold" aria-hidden />
        </button>
        <div className="margin-note">
          <span key={entry.note}>{entry.note}</span>
          <svg aria-hidden="true" viewBox="0 0 150 14">
            <path
              d="M4 10Q69 -2 145 5Q100 4 88 10"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>
      <p className="sr-only" aria-live="polite">
        {entry.label}. {entry.quote} {entry.note}
      </p>
    </section>
  );
}
