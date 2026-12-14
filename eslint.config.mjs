import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "public/intake/**",
    "test-results/**",
    // Study corpus — not part of the product lint surface
    "Reference/**",
    // Agent tooling — not product source
    ".agents/**",
    // Agent skill installs — not product source
    ".cursor/**",
  ]),
]);

export default eslintConfig;
