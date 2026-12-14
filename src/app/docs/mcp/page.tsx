import Link from "next/link";
import { Brand } from "@/components/Brand";
import { ThemeAttribute } from "@/components/ThemeAttribute";
import { ToolDemo } from "./ToolDemo";

export const metadata = { title: "MCP tools and setup · BriefReady" };
const repo = "https://github.com/Adit-Jain-srm/BriefReady";
const code =
  "my-4 overflow-auto whitespace-pre-wrap break-all border border-line bg-surface p-4 font-mono text-sm";

export default function Guide() {
  return (
    <div data-theme="workspace" className="min-h-screen bg-paper text-ink">
      <ThemeAttribute theme="workspace" />
      <header className="border-b border-line">
        <nav className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-5">
          <Link href="/">
            <Brand />
          </Link>
          <Link
            className="text-sm font-semibold text-brand underline"
            href="/app"
          >
            Open workspace
          </Link>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-10 md:py-16">
        <p className="mb-4 font-mono text-xs tracking-widest text-brand">
          DEVELOPER GUIDE　 /　 MODEL CONTEXT PROTOCOL
        </p>
        <h1 className="font-display text-6xl md:text-8xl">
          Run the MCP server
        </h1>
        <p className="mt-4 max-w-2xl text-lg">
          Give your assistant five read-only tools to check client requests.
          Only a person in the workspace can approve a scope change.
        </p>
        <div className="mt-10 grid items-start gap-9 lg:grid-cols-2">
          <div className="min-w-0 space-y-8 leading-relaxed">
            <section>
              <h2 className="mb-3 font-display text-4xl">Connect over HTTP</h2>
              <p>
                Choose Streamable HTTP in a compatible MCP client. Enter the
                public endpoint below. No account or API key is required.
              </p>
              <pre className={code}>
                https://briefready-tan.vercel.app/api/mcp
              </pre>
              <p>
                Send a <code>request</code> with 12–20,000 characters. For
                comparison use <code>baseline</code> and <code>revised</code>.
                This endpoint applies rules to submitted text. It cannot open
                saved projects. Remove confidential details before sending.
              </p>
            </section>
            <section>
              <h2 className="mb-3 font-display text-4xl">Use local stdio</h2>
              <p>
                From a{" "}
                <a className="text-brand underline" href={repo}>
                  repository checkout
                </a>{" "}
                with Node.js 24, install dependencies and verify all five tools.
              </p>
              <pre className={code}>npm ci{"\n"}npm run verify:mcp</pre>
              <p>
                Set your client’s working directory to the checkout and use this
                command. Text analysis runs locally without a web server or a
                model key.
              </p>
              <pre className={code}>node --import tsx src/mcp/stdio.ts</pre>
            </section>
            <section id="connect">
              <h2 className="mb-3 font-display text-4xl">
                Connect a private project
              </h2>
              <p>
                On a{" "}
                <a
                  className="text-brand underline"
                  href={repo + "#save-a-private-project"}
                >
                  local Clerk installation
                </a>
                , sign in, analyse a request and save the project. Select{" "}
                <strong>MCP → Allow read access</strong>. Set{" "}
                <code className="break-all">BRIEFREADY_ORIGIN</code> and{" "}
                <code className="break-all">BRIEFREADY_PROJECT_TOKEN</code> in
                the local stdio client’s private environment and restart it.
              </p>
              <p className="mt-3">
                Pass <code>{'{"project":true}'}</code> instead of text. Access
                ends after one hour or earlier on save, deletion, replacement or
                revocation. Browser projects have no server token.
              </p>
            </section>
          </div>
          <ToolDemo />
        </div>
        <footer className="mt-12 flex flex-wrap gap-6 border-t border-line pt-6 text-brand underline">
          <a href={repo + "/blob/main/developer/tools.mdx"}>Tool reference</a>
          <a href={repo + "/blob/main/developer/verification.mdx"}>
            Troubleshooting
          </a>
          <Link href="/demo">Try the four-file demo</Link>
        </footer>
      </main>
    </div>
  );
}
