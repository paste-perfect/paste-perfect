import { execFileSync } from "node:child_process";
import release, { getLogger, resolveConfig, resolveEnvCi } from "@semantic-release/core";

// Publish only the validated GitHub Actions checkout. Preflight can only dry-run.
const { env, stdout, stderr } = process;
const cwd = process.cwd();
const branch = env.RELEASE_BRANCH;
const dryRun = process.argv[2] === "--dry-run";
const envCi = resolveEnvCi({ env, cwd });
if (
  !envCi.isCi ||
  envCi.isPr ||
  env.GITHUB_ACTIONS !== "true" ||
  !["dev", "main"].includes(branch) ||
  envCi.branch !== branch ||
  env.GITHUB_EVENT_NAME !== "push" ||
  execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim() !== env.RELEASE_SHA ||
  process.argv.length !== (dryRun ? 3 : 2)
) {
  throw new Error("Release requires an exact validated branch checkout");
}
const context = { cwd, env, stdout, stderr, envCi };
context.logger = getLogger(context);
const { options, plugins } = await resolveConfig(context, dryRun ? { dryRun: true, branches: [branch] } : {}, { buildPlugins: true });
context.options = options;
await release({ context, plugins });
