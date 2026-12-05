/**
 * Labelled eval harness — run with `npm run eval`.
 * Exit 0 only when every fixture passes.
 */

import { EVAL_CASES } from "./cases";
import { runEvalCase } from "./assert";
import type { EvalCaseResult } from "./types";

export function runAllEvals(): {
  passed: number;
  failed: number;
  results: EvalCaseResult[];
} {
  const results = EVAL_CASES.map(runEvalCase);
  const passed = results.filter((r) => r.ok).length;
  const failed = results.length - passed;
  return { passed, failed, results };
}

function main(): void {
  const { passed, failed, results } = runAllEvals();
  for (const r of results) {
    const mark = r.ok ? "PASS" : "FAIL";
    console.log(`${mark}  ${r.id} — ${r.title}`);
    for (const f of r.failures) {
      console.log(`      · ${f.check}: ${f.detail}`);
    }
  }
  console.log("");
  console.log(
    `Eval summary: ${passed} passed, ${failed} failed (${results.length} total)`,
  );
  if (failed > 0) {
    process.exitCode = 1;
  }
}

const isDirect =
  typeof process !== "undefined" &&
  process.argv[1] &&
  /evals[\\/]run\.(ts|js|mjs|cjs)$/.test(process.argv[1].replace(/\\/g, "/"));

if (isDirect) {
  main();
}
