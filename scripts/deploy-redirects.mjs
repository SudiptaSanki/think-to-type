import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, ".cf-redirect");
const ALIAS_PROJECTS = ["think-to-type", "think2type", "readandtype", "read-and-type"];

function run(command, args) {
  execFileSync(command, args, {
    cwd: ROOT,
    stdio: "inherit",
    shell: process.platform === "win32",
    env: process.env,
  });
}

run("node", [
  "scripts/build-redirector.mjs",
  "--out",
  ".cf-redirect",
  "--target",
  "https://thinktotype.pages.dev",
  "--cloudflare",
]);

try {
  for (const project of ALIAS_PROJECTS) {
    console.log(`\nDeploying instant redirector -> ${project}.pages.dev`);
    run("npx", [
      "wrangler",
      "pages",
      "deploy",
      ".cf-redirect",
      "--project-name",
      project,
      "--branch",
      "main",
    ]);
  }
} finally {
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
}
