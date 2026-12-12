"use client";

import { useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Check, CircleNotch } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: ReactNode;
  label: string;
  busy?: boolean;
  success?: string;
};

/** Keep the control and its hit area in place as the action progresses. */
export function FeedbackButton({
  icon,
  label,
  busy = false,
  success,
  className,
  onClick,
  disabled,
  ...props
}: Props) {
  const [uses, setUses] = useState(0);
  return (
    <button
      type="button"
      {...props}
      aria-label={label}
      aria-busy={busy}
      disabled={disabled || busy}
      className={cn("feedback-button", className)}
      data-phase={busy ? "busy" : success ? "done" : "ready"}
      data-frequent={uses >= 3}
      onClick={(event) => {
        setUses((n) => Math.min(3, n + 1));
        onClick?.(event);
      }}
    >
      <span className="action-glyph" aria-hidden="true">
        <span data-icon="ready">{icon}</span>
        <span data-icon="busy">
          <CircleNotch weight="bold" size={18} />
        </span>
        <span data-icon="done">
          <Check weight="bold" size={18} />
        </span>
      </span>
      <span className="action-caption" aria-live="polite">
        <span aria-hidden="true">{label}</span>
        <span>{success && !busy ? success : label}</span>
      </span>
    </button>
  );
}
