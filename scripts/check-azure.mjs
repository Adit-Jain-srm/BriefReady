import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function loadEnv(path) {
  const text = readFileSync(path, "utf8");
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i < 0) continue;
    const k = t.slice(0, i).trim();
    const v = t.slice(i + 1).trim();
    if (!process.env[k]) process.env[k] = v;
  }
}

loadEnv(resolve(process.cwd(), ".env"));

const base = (process.env.AZURE_OPENAI_BASE_URL || "").replace(/\/$/, "");
const endpoint = (process.env.AZURE_OPENAI_ENDPOINT || "").replace(/\/$/, "");
const key = process.env.AZURE_OPENAI_API_KEY;
const deployment = process.env.AZURE_OPENAI_DEPLOYMENT;
const chatUrl = `${base || `${endpoint}/openai/v1`}/chat/completions`;

if (!key || !deployment) {
  console.error("FAIL: missing AZURE_OPENAI_API_KEY or AZURE_OPENAI_DEPLOYMENT");
  process.exit(1);
}

const res = await fetch(chatUrl, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "api-key": key,
    Authorization: `Bearer ${key}`,
  },
  body: JSON.stringify({
    model: deployment,
    messages: [
      { role: "system", content: "Return JSON only." },
      {
        role: "user",
        content: 'Return {"ok":true,"candidates":[],"questions":[]}',
      },
    ],
    response_format: { type: "json_object" },
    max_completion_tokens: 200,
  }),
});

const text = await res.text();
console.log("url:", chatUrl);
console.log("deployment:", deployment);
console.log("status:", res.status, res.statusText);
console.log("body:", text.slice(0, 600));
process.exit(res.ok ? 0 : 1);
