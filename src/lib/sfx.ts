export const STORAGE_KEY = "briefready:sfx:v1";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const SFX_CHANGE_EVENT = "briefready:sfx-change";
const SILENT_GAIN = 0.0001;
const NOOP = () => {};

type Tone = {
  freq: number;
  dur: number;
  gain?: number;
  type?: OscillatorType;
};

let audioContext: AudioContext | null = null;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (typeof window.matchMedia !== "function") return false;
  try {
    return window.matchMedia(REDUCED_MOTION_QUERY).matches;
  } catch {
    return true;
  }
}

export function isSfxEnabled(): boolean {
  if (typeof window === "undefined" || prefersReducedMotion()) return false;
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setSfxEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(STORAGE_KEY, enabled ? "1" : "0");
  } catch {
    // Storage can be unavailable in private browsing or restricted contexts.
  }

  try {
    window.dispatchEvent(new Event(SFX_CHANGE_EVENT));
  } catch {
    // Preference persistence still succeeds if event dispatch is unavailable.
  }
}

export function subscribeSfxEnabled(listener: () => void): () => void {
  if (typeof window === "undefined") return NOOP;

  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) listener();
  };
  let media: MediaQueryList | null = null;
  if (typeof window.matchMedia === "function") {
    try {
      media = window.matchMedia(REDUCED_MOTION_QUERY);
    } catch {
      media = null;
    }
  }

  window.addEventListener(SFX_CHANGE_EVENT, listener);
  window.addEventListener("storage", handleStorage);
  if (media) {
    if (typeof media.addEventListener === "function") {
      media.addEventListener("change", listener);
    } else {
      media.addListener(listener);
    }
  }

  return () => {
    window.removeEventListener(SFX_CHANGE_EVENT, listener);
    window.removeEventListener("storage", handleStorage);
    if (media) {
      if (typeof media.removeEventListener === "function") {
        media.removeEventListener("change", listener);
      } else {
        media.removeListener(listener);
      }
    }
  };
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;

  const AudioContextConstructor =
    window.AudioContext ??
    (
      window as typeof window & {
        webkitAudioContext?: typeof AudioContext;
      }
    ).webkitAudioContext;

  if (!AudioContextConstructor) return null;
  if (audioContext?.state === "closed") audioContext = null;

  if (!audioContext) {
    try {
      audioContext = new AudioContextConstructor();
    } catch {
      return null;
    }
  }

  return audioContext;
}

function resumeAudio(audio: AudioContext): void {
  if (audio.state === "suspended") {
    void audio.resume().catch(() => undefined);
  }
}

function playTones(tones: readonly Tone[]): void {
  if (!isSfxEnabled()) return;

  const audio = getAudioContext();
  if (!audio) return;

  resumeAudio(audio);
  let startAt = audio.currentTime + 0.01;

  for (const tone of tones) {
    let oscillator: OscillatorNode | null = null;
    let gain: GainNode | null = null;

    try {
      const oscillatorNode = audio.createOscillator();
      const gainNode = audio.createGain();
      oscillator = oscillatorNode;
      gain = gainNode;
      const stopAt = startAt + tone.dur;

      oscillatorNode.type = tone.type ?? "sine";
      oscillatorNode.frequency.setValueAtTime(tone.freq, startAt);
      gainNode.gain.setValueAtTime(SILENT_GAIN, startAt);
      gainNode.gain.exponentialRampToValueAtTime(
        tone.gain ?? 0.035,
        startAt + Math.min(0.02, tone.dur / 2),
      );
      gainNode.gain.exponentialRampToValueAtTime(SILENT_GAIN, stopAt);

      oscillatorNode.connect(gainNode);
      gainNode.connect(audio.destination);
      oscillatorNode.addEventListener(
        "ended",
        () => {
          oscillatorNode.disconnect();
          gainNode.disconnect();
        },
        { once: true },
      );
      oscillatorNode.start(startAt);
      oscillatorNode.stop(stopAt + 0.02);

      startAt += tone.dur * 0.55;
    } catch {
      oscillator?.disconnect();
      gain?.disconnect();
      // Sound cues are optional and must never interrupt the interaction.
    }
  }
}

export function sfxStageTick(): void {
  playTones([{ freq: 520, dur: 0.06, gain: 0.028, type: "triangle" }]);
}

/** Soft resolve chord when analyse completes. */
export function sfxAnalyseDone(): void {
  playTones([
    { freq: 392, dur: 0.09, gain: 0.03, type: "sine" },
    { freq: 523, dur: 0.12, gain: 0.032, type: "sine" },
  ]);
}

export function sfxAnalyseError(): void {
  playTones([{ freq: 220, dur: 0.14, gain: 0.03, type: "triangle" }]);
}

export function sfxConfirm(): void {
  playTones([
    { freq: 523, dur: 0.07, gain: 0.03, type: "sine" },
    { freq: 659, dur: 0.09, gain: 0.028, type: "sine" },
  ]);
}

export function sfxConflict(): void {
  playTones([{ freq: 196, dur: 0.16, gain: 0.032, type: "triangle" }]);
}

export function startLandingAmbient(): () => void {
  if (!isSfxEnabled()) return NOOP;

  const audio = getAudioContext();
  if (!audio) return NOOP;

  const oscillators: OscillatorNode[] = [];
  let ambientGain: GainNode | null = null;

  try {
    const startAt = audio.currentTime + 0.01;
    ambientGain = audio.createGain();
    ambientGain.gain.setValueAtTime(SILENT_GAIN, startAt);
    ambientGain.gain.exponentialRampToValueAtTime(0.012, startAt + 0.8);
    ambientGain.connect(audio.destination);

    for (const detune of [-6, 6]) {
      const oscillator = audio.createOscillator();
      oscillators.push(oscillator);
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(55, startAt);
      oscillator.detune.setValueAtTime(detune, startAt);
      oscillator.connect(ambientGain);
      oscillator.start(startAt);
    }

    resumeAudio(audio);
  } catch {
    for (const oscillator of oscillators) {
      try {
        oscillator.stop();
      } catch {
        // The oscillator may not have started.
      }
      oscillator.disconnect();
    }
    ambientGain?.disconnect();
    return NOOP;
  }

  let disposed = false;

  return () => {
    if (disposed) return;
    disposed = true;

    const stopAt = audio.currentTime + 0.2;
    if (audio.state !== "closed" && ambientGain) {
      ambientGain.gain.cancelScheduledValues(audio.currentTime);
      ambientGain.gain.setValueAtTime(
        Math.max(ambientGain.gain.value, SILENT_GAIN),
        audio.currentTime,
      );
      ambientGain.gain.exponentialRampToValueAtTime(SILENT_GAIN, stopAt);
    }

    for (const oscillator of oscillators) {
      try {
        oscillator.stop(stopAt + 0.01);
      } catch {
        oscillator.disconnect();
      }
    }

    window.setTimeout(() => {
      for (const oscillator of oscillators) oscillator.disconnect();
      ambientGain?.disconnect();
    }, 250);
  };
}
