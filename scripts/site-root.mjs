/* Locate the Hugo site root when a theme script is launched from inside the
 * theme directory, the site root, or an unrelated working directory.
 */
import { existsSync } from "node:fs";
import path from "node:path";

const MARKERS = [
  "hugo.toml",
  "hugo.yaml",
  "hugo.json",
  "config.toml",
  "config.yaml",
  "config.json",
  path.join("config", "_default", "hugo.toml"),
];

export function findSiteRoot(start) {
  let dir = path.resolve(start);
  while (true) {
    if (MARKERS.some((marker) => existsSync(path.join(dir, marker)))) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

export function resolveSiteRoot(scriptDir) {
  return (
    (process.env.HUGO_SITE_ROOT && path.resolve(process.env.HUGO_SITE_ROOT)) ||
    findSiteRoot(process.cwd()) ||
    findSiteRoot(scriptDir) ||
    process.cwd()
  );
}
