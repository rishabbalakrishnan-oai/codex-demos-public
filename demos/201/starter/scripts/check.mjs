import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

function run(command, args) {
  const result = spawnSync(command, args, { stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run(process.execPath, ["scripts/contract-check.mjs"]);
if (existsSync("tests/checkoutRecovery.test.mjs")) {
  run(process.execPath, ["--test", "tests/checkoutRecovery.test.mjs"]);
}
run(process.execPath, ["--test"]);
run(process.execPath, ["scripts/verify-scenario.mjs"]);
