"use client";

import { useSyncExternalStore } from "react";
import {
  isSfxEnabled,
  setSfxEnabled,
  subscribeSfxEnabled,
} from "@/lib/sfx";

const getServerSnapshot = () => false;

export function SfxMuteToggle() {
  const enabled = useSyncExternalStore(
    subscribeSfxEnabled,
    isSfxEnabled,
    getServerSnapshot,
  );

  return (
    <button
      type="button"
      aria-pressed={enabled}
      onClick={() => {
        setSfxEnabled(!enabled);
      }}
      className="min-h-11 px-2 font-mono text-[10px] uppercase tracking-[0.14em] text-muted transition hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
    >
      Sound {enabled ? "on" : "off"}
    </button>
  );
}
