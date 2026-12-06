import { ThemeAttribute } from "@/components/ThemeAttribute";
import { WorkspaceShell } from "@/components/workspace/WorkspaceShell";

export default function AppPage() {
  return (
    <div
      data-theme="workspace"
      className="flex min-h-full flex-1 flex-col bg-paper text-ink"
    >
      <ThemeAttribute theme="workspace" />
      <WorkspaceShell />
    </div>
  );
}
