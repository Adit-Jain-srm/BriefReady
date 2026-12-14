import Link from "next/link";
import { ThemeAttribute } from "@/components/ThemeAttribute";
import { DemoWorkspace } from "./DemoWorkspace";

export const metadata = { title: "Four-source demo · BriefReady" };

export default function DemoPage() {
  return (
    <div
      data-theme="workspace"
      className="flex min-h-full flex-1 flex-col bg-paper text-ink"
    >
      <ThemeAttribute theme="workspace" />
      <DemoWorkspace />
      <Link
        className="p-4 text-center text-sm text-brand underline"
        href="/app"
      >
        Return to my workspace
      </Link>
    </div>
  );
}
