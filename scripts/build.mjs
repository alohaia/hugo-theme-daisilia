#!/usr/bin/env node
/* Build the site and encrypt protected pages before writing public/.
 *
 * Usage (from the Hugo site root):
 *   node themes/daisilia/scripts/build.mjs [extra hugo flags]
 *
 * Hugo writes to a temporary directory with plaintext markers enabled; this
 * script then encrypts those pages while copying to public/.  A bare `hugo`
 * build (without this script) emits locked placeholders and never leaks the
 * protected content.
 */
import { spawnSync } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { encryptDirectory } from "./encrypt-pages.mjs";
import { resolveSiteRoot } from "./site-root.mjs";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const root = resolveSiteRoot(scriptDir);
const publicDir = path.join(root, "public");
const hugoArgs = process.argv.slice(2);

async function main() {
  if (hugoArgs.length === 0) {
    hugoArgs.push("--gc", "--minify");
  }
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "hugo-encrypt-"));
  let cacheDir = null;
  const env = { ...process.env, HUGO_ENCRYPT_PLAINTEXT: "1" };
  if (!env.HUGO_CACHEDIR) {
    // Keep the cache writable even in restricted environments (and leave no
    // cache artifacts behind).
    cacheDir = await fs.mkdtemp(path.join(os.tmpdir(), "hugo-cache-"));
    env.HUGO_CACHEDIR = cacheDir;
  }
  try {
    const result = spawnSync(process.env.HUGO_BIN || "hugo", [...hugoArgs, "-d", tmpDir], {
      cwd: root,
      stdio: "inherit",
      env: env,
    });
    if (result.error) throw result.error;
    if (result.status !== 0) {
      throw new Error(`hugo exited with code ${result.status}`);
    }

    const stats = await encryptDirectory(tmpDir, publicDir);
    console.log(
      `[build] Encrypted ${stats.protectedPages.length} protected page(s) ` +
        `(${stats.blocks} block(s)) into ${path.relative(root, publicDir)}/.`
    );
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
    if (cacheDir) {
      await fs.rm(cacheDir, { recursive: true, force: true });
    }
  }
}

main().catch((err) => {
  console.error(`[build] ${err.stack || err.message}`);
  process.exitCode = 1;
});
