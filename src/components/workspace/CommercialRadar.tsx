"use client";

import { useState } from "react";
import { ArrowRight, Check, Warning, CaretRight } from "@phosphor-icons/react";
import type {
  CommercialReport,
  CommercialTerm,
} from "@/core/commercial/evaluate";
import { CopyButton } from "@/components/CopyButton";
import { commercialQuestionsText } from "@/core/commercial/summary";

export function TermQuotes({ term }: { term: CommercialTerm }) {
  if (!term.evidence.length) return null;
  return (
    <div className="space-y-2">
      {term.evidence.map((hit, index) => (
        <blockquote
          className="border-l-2 border-line pl-3 text-sm [overflow-wrap:anywhere]"
          key={index}
        >
          <div className="mb-0.5 text-xs text-muted">
            {hit.source}
            {hit.previous && " · earlier wording"}
            {hit.lowConfidence && " · check the scan"}
          </div>
          <div className="max-h-32 overflow-y-auto whitespace-pre-wrap">
            “{hit.quote}”
          </div>
        </blockquote>
      ))}
    </div>
  );
}

function TermState({ term }: { term: CommercialTerm }) {
  return (
    <span
      className="radar-state"
      data-priority={term.question ? term.priority : 0}
    >
      {term.status === "Stated" ? (
        <Check size={13} weight="bold" />
      ) : term.status === "Conflict" || term.status === "Review" ? (
        <Warning size={13} weight="bold" />
      ) : null}
      {term.question && `P${term.priority} · `}
      {term.status}
    </span>
  );
}

export function CommercialRadar({
  report,
  onResolve,
}: {
  report: CommercialReport;
  onResolve: (id: string) => void;
}) {
  const [selected, select] = useState<string>();
  const term = report.items.find((t) => t.id === selected) ?? report.items[0];

  return (
    <section aria-labelledby="radar-title" className="risk-radar">
      <header>
        <svg className="radar-meter" viewBox="0 0 50 50" aria-hidden="true">
          {report.items.map((item, i) => (
            <circle
              key={item.id}
              cx="25"
              cy="25"
              r="21"
              pathLength={report.items.length}
              strokeDasharray={`0.88 ${report.items.length - 0.88}`}
              transform={`rotate(${(360 * i) / report.items.length - 90} 25 25)`}
              data-priority={item.question ? item.priority : 0}
            />
          ))}
          <text x="25" y="31" textAnchor="middle">
            {report.open}
          </text>
        </svg>
        <div>
          <h3 id="radar-title" className="font-display text-2xl">
            Commercial risk radar
          </h3>
          <p className="text-sm text-muted">
            {report.open} open · {report.urgent} high priority · {report.stated}{" "}
            stated
          </p>
        </div>
        {report.open > 0 && (
          <CopyButton
            label="Copy commercial questions"
            text={commercialQuestionsText(report)}
          />
        )}
      </header>
      <details className="border-b border-line px-4 py-2 text-sm">
        <summary className="cursor-pointer font-semibold text-brand">
          Agreement summary · {report.urgent ? "Resolve priority terms before quoting" : report.open ? "Review outstanding terms" : "All terms stated"}
        </summary>
        <dl className="mt-2 grid gap-2 pb-2 sm:grid-cols-3">
          {[
            { label: "Priority 1", terms: report.items.filter(t => t.question && t.priority === 1) },
            { label: "Still open", terms: report.items.filter(t => t.question && t.priority !== 1) },
            { label: "Stated", terms: report.items.filter(t => !t.question) },
          ].map(({ label, terms }) => (
            <div key={label}>
              <dt className="font-semibold">{label} · {terms.length}</dt>
              <dd className="text-muted">{terms.map(t => t.title).join(", ") || "None"}</dd>
            </div>
          ))}
        </dl>
      </details>
      <div className="radar-layout">
        <div className="radar-list" role="group" aria-label="Commercial terms">
          {report.items.map((item) => (
            <button
              type="button"
              key={item.id}
              aria-controls="risk-detail"
              aria-pressed={item === term}
              onClick={() => select(item.id)}
            >
              <span>{item.title}</span>
              <TermState term={item} />
              <CaretRight size={12} aria-hidden="true" />
            </button>
          ))}
        </div>
        <div id="risk-detail" aria-live="polite" aria-atomic="true">
          <div key={term.id} className="radar-detail">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="font-display text-2xl">{term.title}</h4>
              <TermState term={term} />
            </div>
            {term.caution && <p className="font-semibold">{term.caution}</p>}
            <TermQuotes term={term} />
            {term.question ? (
              <>
                <p className="text-muted">{term.impact}</p>
                <div className="border-t border-line pt-3">
                  <p className="mb-1 font-mono text-[10px] uppercase tracking-widest text-muted">
                    Ask the client
                  </p>
                  <p className="font-semibold">{term.question}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onResolve(term.question_id)}
                  className="inline-flex min-h-11 items-center justify-center gap-2 self-start bg-brand px-4 font-medium text-paper transition-colors hover:bg-brand-hover"
                >
                  Answer in Resolve <ArrowRight size={16} />
                </button>
              </>
            ) : (
              <p className="text-muted">
                Check that this wording matches your understanding before
                committing.
              </p>
            )}
          </div>
        </div>
      </div>
      <p className="border-t border-line px-4 py-2 text-xs text-muted">
        Agreement readiness is tracked separately from project readiness. Stated
        terms still need your review.
      </p>
    </section>
  );
}
