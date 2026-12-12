"use client";

import { useSyncExternalStore } from "react";
import { SpeakerHigh, SpeakerSlash } from "@phosphor-icons/react";
import { isSfxEnabled, setSfxEnabled, subscribeSfxEnabled } from "@/lib/sfx";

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
      aria-label={enabled ? "Sound on" : "Sound off"}
      title={enabled ? "Mute sound" : "Enable sound"}
      aria-pressed={enabled}
      onClick={() => {
        setSfxEnabled(!enabled);
      }}
      className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 px-2 text-sm font-medium text-muted hover:text-ink"
    >
      <span className="toggle-glyph" data-active={enabled} aria-hidden="true">
        <SpeakerSlash size={19} />
        <SpeakerHigh size={19} />
      </span>
      <span className="hidden sm:inline">Sound {enabled ? "on" : "off"}</span>
    </button>
  );
}
