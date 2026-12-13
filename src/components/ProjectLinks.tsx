import Link from "next/link";
import { ArrowUpRight } from "@phosphor-icons/react";

const guide = "https://briefready-mcp.mintlify.site/";

export function McpGuide({ connect = false }: { connect?: boolean }) {
  return (
    <a
      className="project-link"
      href={connect ? guide + "connect" : guide}
      target="_blank"
      rel="noopener noreferrer"
    >
      {connect ? "Connection guide" : "MCP docs"}
      <ArrowUpRight size={15} aria-hidden />
    </a>
  );
}

export function ProjectLinks() {
  return (
    <div className="project-links">
      <Link href="/projects" prefetch={false} className="project-link">
        Projects
      </Link>
      <McpGuide />
    </div>
  );
}
