"use client";

import { useEffect, useRef, useState } from "react";
import { Copy } from "@phosphor-icons/react";
import { copyText } from "@/lib/clipboard";
import { FeedbackButton } from "./FeedbackButton";

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [phase, setPhase] = useState<"idle" | "busy" | "copied" | "error">(
    "idle",
  );
  const reset = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(reset.current), []);

  return (
    <div className="copy-action">
      <FeedbackButton
        label={label}
        icon={<Copy size={18} />}
        disabled={!text.trim()}
        busy={phase === "busy"}
        success={phase === "copied" ? "Copied" : undefined}
        onClick={async (event) => {
          const button = event.currentTarget;
          window.clearTimeout(reset.current);
          setPhase("busy");
          const ok = await copyText(text);
          if (!button.isConnected) return;
          setPhase(ok ? "copied" : "error");
          reset.current = window.setTimeout(() => setPhase("idle"), 2200);
        }}
      />
      {phase === "error" && (
        <p role="alert" className="mt-1 text-sm text-danger">
          Couldn’t copy. Select the text to copy it manually.
        </p>
      )}
    </div>
  );
}
