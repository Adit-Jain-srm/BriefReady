import Link from "next/link";
import { Brand } from "@/components/Brand";
import { ThemeAttribute } from "@/components/ThemeAttribute";

export const metadata = {
  title: "Watch the pitch · BriefReady",
  description:
    "Follow a freelancer from conflicting quotes to an agreed scope in 76 seconds.",
};

export default function PitchPage() {
  return (
    <div data-theme="workspace" className="min-h-screen bg-paper text-ink">
      <ThemeAttribute theme="workspace" />
      <header className="border-b border-line">
        <nav className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4">
          <Link href="/">
            <Brand />
          </Link>
          <Link
            className="text-sm font-semibold text-brand underline"
            href="/demo"
          >
            Try the complete demo
          </Link>
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-7">
        <h1 className="mb-5 font-display text-4xl sm:text-6xl">
          Four files. Two prices. One brief.
        </h1>
        <video
          aria-label="BriefReady product walkthrough"
          className="aspect-video w-full bg-black"
          poster="/film/poster.jpg"
          controls
          playsInline
          preload="metadata"
        >
          <source src="/film/briefready.mp4" type="video/mp4" />
          <track
            kind="captions"
            src="/film/english.vtt"
            srcLang="en"
            label="English"
            default
          />
        </video>
        <div className="mt-5 flex flex-wrap items-baseline justify-between gap-4">
          <p>76 seconds · English narration and captions</p>
          <a
            href="/film/briefready.mp4"
            download="BriefReady_Pitch.mp4"
            className="font-semibold text-brand underline"
          >
            Download MP4
          </a>
        </div>
        <p className="mt-6 border-t border-line pt-5">
          Trace the revised budget, resolve the deposit and review a new request
          in the{" "}
          <Link className="font-semibold text-brand underline" href="/demo">
            four-file demo
          </Link>
          . Or try the{" "}
          <Link className="font-semibold text-brand underline" href="/docs/mcp">
            five live MCP tools
          </Link>
          .
        </p>
      </main>
    </div>
  );
}
