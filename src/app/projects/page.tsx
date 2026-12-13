import { ClerkProvider } from "@clerk/nextjs";
import { ThemeAttribute } from "@/components/ThemeAttribute";
import {
  BrowserProjects,
  ProjectSpace,
} from "@/components/projects/ProjectSpace";
import { projectsEnabled } from "@/server/projects/config";

export const metadata = { title: "Projects · BriefReady" };

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; storage?: string }>;
}) {
  const { id: raw, storage } = await searchParams;
  const id = typeof raw === "string" ? raw : undefined;
  const configured = projectsEnabled();
  return (
    <div
      data-theme="workspace"
      className="flex min-h-full flex-1 flex-col bg-paper text-ink"
    >
      <ThemeAttribute theme="workspace" />
      {configured && storage !== "browser" ? (
        <ClerkProvider afterSignOutUrl="/app">
          <ProjectSpace id={id} />
        </ClerkProvider>
      ) : (
        <BrowserProjects id={id} privateAvailable={configured} />
      )}
    </div>
  );
}
