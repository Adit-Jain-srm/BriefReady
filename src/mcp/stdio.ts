import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createMcpServer } from "./server";

// stdout belongs to the protocol. Never log client inputs or environment values.
createMcpServer()
  .connect(new StdioServerTransport())
  .catch(() => {
    console.error("Could not start the BriefReady MCP server.");
    process.exitCode = 1;
  });
