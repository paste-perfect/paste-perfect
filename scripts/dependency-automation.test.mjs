import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const renovate = JSON.parse(read("renovate.json"));
const maintenance = read(".github/workflows/dependency-maintenance.yml");
const [prepare, commit] = maintenance.split(/^ {2}commit:$/m);

test("only the job without PR code receives the App credential", () => {
  // Earlier steps can rewrite later steps' environment (GITHUB_ENV, GITHUB_PATH), so isolation must be per job.
  assert.ok(commit, "the commit job exists");
  assert.doesNotMatch(prepare, /secrets\./);
  assert.doesNotMatch(commit, /\.\/\.github\/actions\/|\bnpm\b|\bnpx\b|\bnode\b/);
  assert.match(commit, /permission-contents: write/);
});

test("maintenance commits are preserved until a rebase is requested", () => {
  // Ignoring the App's commits would let Renovate regenerate the branch on every run and drop them each time.
  assert.equal(renovate.gitIgnoredAuthors, undefined);
  assert.equal(renovate.rebaseLabel ?? "rebase", "rebase");
});

test("Renovate can resolve the registry lock without remote URL exceptions", () => {
  assert.equal(renovate.npmrc, undefined);
  const { packages } = JSON.parse(read("package-lock.json"));
  for (const [path, entry] of Object.entries(packages)) {
    assert.ok(!entry.inBundle, path);
    if (entry.resolved) assert.equal(new URL(entry.resolved).origin, "https://registry.npmjs.org", path);
  }
});

test("routine updates share a weekly branch and majors require approval", () => {
  const weekly = renovate.packageRules.at(-1);
  assert.deepEqual(renovate.schedule, ["before 6am on monday"]);
  assert.equal(weekly.groupSlug, renovate.lockFileMaintenance.groupSlug);
  assert.ok(weekly.matchUpdateTypes.includes("patch"));
  assert.ok(!weekly.matchUpdateTypes.includes("major"));
  assert.ok(renovate.packageRules.some((rule) => rule.matchUpdateTypes?.includes("major") && rule.dependencyDashboardApproval));
  assert.ok(renovate.postUpdateOptions.includes("npmInstallTwice"));
  assert.match(prepare, /npm ls --all/);
});
