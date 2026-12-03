// main.ts — Boost make.fun's newest posts on X (boost-x-daily-20261203-0800).
// Reads POSTS.json at the repo root, validates the list of our X quote posts,
// and writes a deterministic report to the output directory.
// Runs twice under the harness; must exit 0 and write identical bytes both times.

import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = process.env.MAKEFUN_OUTPUT_DIR
  ? join(ROOT, process.env.MAKEFUN_OUTPUT_DIR)
  : join(ROOT, "out");

const STATUS_RE =
  /^https?:\/\/(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/([A-Za-z0-9_]{1,15})\/(?:i\/web\/)?status\/(\d{15,20})(?:[?#].*)?$/;
const EXPECTED_ACCOUNT = "pumagin";

function fail(message: string): never {
  console.error(`error: ${message}`);
  process.exit(1);
}

function main(): void {
  const raw = readFileSync(join(ROOT, "POSTS.json"), "utf8");
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    fail("POSTS.json is not valid JSON");
  }
  if (typeof data !== "object" || data === null || !("posts" in data)) {
    fail('POSTS.json must be an object with a "posts" array');
  }
  const posts = (data as { posts: unknown }).posts;
  if (!Array.isArray(posts)) fail('"posts" must be an array');
  if (posts.length < 1 || posts.length > 4) {
    fail(`"posts" must hold 1 to 4 entries, got ${posts.length}`);
  }

  const seen = new Set<string>();
  let handle: string | null = null;
  const ids: string[] = [];
  for (const entry of posts) {
    if (typeof entry !== "string") fail("every post entry must be a URL string");
    const m = STATUS_RE.exec(entry.trim());
    if (!m) fail(`not an X status URL: ${entry}`);
    const [, entryHandle, id] = m;
    if (entryHandle !== EXPECTED_ACCOUNT) {
      fail(`posts must come from @${EXPECTED_ACCOUNT}, got @${entryHandle}`);
    }
    if (handle === null) handle = entryHandle;
    if (entryHandle !== handle) {
      fail(`all posts must come from one account, got ${handle} and ${entryHandle}`);
    }
    if (seen.has(id)) fail(`duplicate post id: ${id}`);
    seen.add(id);
    ids.push(id);
  }

  // Prepare the output directory without removing the mount point itself.
  mkdirSync(OUT, { recursive: true });
  for (const child of readdirSync(OUT)) {
    rmSync(join(OUT, child), { recursive: true, force: true });
  }

  const report = {
    competition: "boost-x-daily-20261203-0800",
    account: handle,
    count: ids.length,
    post_ids: ids,
    posts: posts as string[],
    valid: true,
  };
  writeFileSync(join(OUT, "posts.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
  console.log(`validated ${ids.length} post(s) from @${handle}`);
}

main();
