#!/usr/bin/env node
// Runs every pre-push check in order and stops at the FIRST failure (exit code 1).
// It never pushes. Push only when this exits 0:  node scripts/ship-check.mjs --message-file msg.txt && git push
// Usage: node scripts/ship-check.mjs [--message-file <file>] [--skip-ci-install]
import { spawnSync } from "node:child_process";
import fs from "node:fs";

const args = process.argv.slice(2);
const mi = args.indexOf("--message-file");
const messageFile = mi >= 0 ? args[mi + 1] : undefined;
const skipInstall = args.includes("--skip-ci-install");

const steps = [
  ...(skipInstall ? [] : [["npm ci", "npm", ["ci"]]]),
  ["guard", "npm", ["run", "guard"]],
  ["lint", "npm", ["run", "lint"]],
  ["typecheck", "npm", ["run", "typecheck"]],
  ["prettier check", "npm", ["run", "format:check"]],
  ["tests", "npm", ["test"]],
  ["build", "npm", ["run", "build"]],
];

function run(label, cmd, cmdArgs, input) {
  console.log(`\n=== ${label} ===`);
  const r = spawnSync(cmd, cmdArgs, {
    stdio: input ? ["pipe", "inherit", "inherit"] : "inherit",
    input,
  });
  if (r.status !== 0) {
    console.error(
      `\nSHIP CHECK FAILED at "${label}" (exit ${r.status ?? "signal"}). Nothing was pushed.`,
    );
    process.exit(1);
  }
}

for (const [label, cmd, cmdArgs] of steps) run(label, cmd, cmdArgs);
if (messageFile) {
  run(
    "guard on commit message",
    "node",
    ["scripts/leak-guard.mjs", "--stdin"],
    fs.readFileSync(messageFile),
  );
}
console.log("\nSHIP CHECK OK: all checks passed.");
