import { ClerkProvider } from "@clerk/nextjs";
import { notFound } from "next/navigation";
import { ThemeAttribute } from "@/components/ThemeAttribute";
import { ProjectSpace } from "@/components/projects/ProjectSpace";
import { projectsEnabled } from "@/server/projects/config";

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  if (!projectsEnabled()) notFound();
  const { id } = await searchParams;
  return (
    <ClerkProvider afterSignOutUrl="/app">
      <div
        data-theme="workspace"
        className="flex min-h-full flex-1 flex-col bg-paper text-ink"
      >
        <ThemeAttribute theme="workspace" />
        <ProjectSpace id={typeof id === "string" ? id : undefined} />
      </div>
    </ClerkProvider>
  );
}
