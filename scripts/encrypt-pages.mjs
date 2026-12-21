#!/usr/bin/env node
/* Encrypt password-protected page content in a built Hugo site.
 *
 * Hugo marks each protected content block with `data-encrypt-page`,
 * a base64 `data-passwd` attribute (only in the temporary encryption build),
 * and a `data-encrypt-end` delimiter.  This script replaces the plaintext
 * between the opening tag and the delimiter with an AES-256-GCM ciphertext
 * payload; the password itself never reaches the final output.
 */
import { createCipheriv, pbkdf2Sync, randomBytes } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ITERATIONS = 250000;
const KEY_LENGTH = 32;
const SALT_LENGTH = 16;
const IV_LENGTH = 12;

const OPEN_PATTERN = /<div\b[^>]*\bdata-encrypt-page\b[^>]*>/i;
const END_PATTERN = /<(div|span|p|template)\b[^>]*\bdata-encrypt-end\b[^>]*>\s*<\/\1>/i;
const ATTR_PATTERN = /\bdata-passwd\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i;

function attrValue(tag, pattern) {
  const match = tag.match(pattern);
  if (!match) return null;
  return match[1] ?? match[2] ?? match[3] ?? null;
}

function encryptContent(html, password) {
  const salt = randomBytes(SALT_LENGTH);
  const iv = randomBytes(IV_LENGTH);
  const key = pbkdf2Sync(password, salt, ITERATIONS, KEY_LENGTH, "sha256");
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(html, "utf8"), cipher.final()]);
  // Web Crypto expects the GCM authentication tag appended to the ciphertext.
  const data = Buffer.concat([ciphertext, cipher.getAuthTag()]);
  const payload = {
    v: 1,
    kdf: "PBKDF2-SHA256",
    hash: "SHA-256",
    iter: ITERATIONS,
    salt: salt.toString("base64"),
    iv: iv.toString("base64"),
    data: data.toString("base64"),
  };
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64");
}

function lockedMarkup(payload) {
  return [
    '<div class="encrypt-locked" data-encrypt-prompt>',
    '  <div class="encrypt-lock-icon" aria-hidden="true">🔒</div>',
    '  <p class="encrypt-locked-title">Encrypted page</p>',
    '  <p class="encrypt-locked-desc">Please enter password, or append <code>?passwd=xxxxxx</code> to URL</p>',
    '  <form class="encrypt-form" data-encrypt-form autocomplete="off">',
    '    <input type="password" name="passwd" placeholder="Enter password" aria-label="page password" autocomplete="current-password" required>',
    '    <button type="submit">Unlock</button>',
    "  </form>",
    '  <p class="encrypt-error" data-encrypt-error role="alert" hidden></p>',
    "</div>",
    '<div class="encrypt-content" data-encrypt-output hidden></div>',
    `<script type="application/json" data-encrypt-payload>${payload}</script>`,
  ].join("\n");
}

export function transformHtml(html, filename) {
  let cursor = 0;
  let output = "";
  let blocks = 0;

  while (true) {
    const rest = html.slice(cursor);
    const openMatch = rest.match(OPEN_PATTERN);
    if (!openMatch) break;

    const openStart = cursor + openMatch.index;
    const openTag = openMatch[0];
    const openEnd = openStart + openTag.length;
    const afterOpen = html.slice(openEnd);
    const endMatch = afterOpen.match(END_PATTERN);
    if (!endMatch) {
      throw new Error(
        `Missing data-encrypt-end marker after protected content in ${filename}`
      );
    }
    const endStart = openEnd + endMatch.index;
    const endEnd = endStart + endMatch[0].length;

    const passwdBase64 = attrValue(openTag, ATTR_PATTERN);
    if (!passwdBase64) {
      throw new Error(`Missing data-passwd attribute in ${filename}`);
    }
    const password = Buffer.from(passwdBase64, "base64").toString("utf8");
    if (!password) {
      throw new Error(`Empty password on a protected page in ${filename}`);
    }

    const plaintext = html.slice(openEnd, endStart);
    const payload = encryptContent(plaintext, password);

    output += html.slice(cursor, openStart);
    output += `<div class="article-content encrypted-content" data-encrypted-page data-encrypt-state="locked">\n${lockedMarkup(payload)}\n`;
    // The original closing </div> that followed the end marker stays in place.
    cursor = endEnd;
    blocks += 1;
  }

  if (blocks === 0) {
    return { html, blocks: 0 };
  }
  output += html.slice(cursor);
  return { html: output, blocks };
}

async function walk(srcDir, destDir, stats, relative = "") {
  const entries = await fs.readdir(path.join(srcDir, relative), {
    withFileTypes: true,
  });
  for (const entry of entries) {
    const rel = path.join(relative, entry.name);
    const src = path.join(srcDir, rel);
    const dest = path.join(destDir, rel);
    if (entry.isDirectory()) {
      await fs.mkdir(dest, { recursive: true });
      await walk(srcDir, destDir, stats, rel);
      continue;
    }
    if (entry.isSymbolicLink()) {
      await fs.copyFile(await fs.realpath(src), dest);
      continue;
    }
    if (path.extname(entry.name).toLowerCase() !== ".html") {
      await fs.copyFile(src, dest);
      continue;
    }
    const html = await fs.readFile(src, "utf8");
    const result = transformHtml(html, rel);
    if (result.blocks > 0) {
      stats.protectedPages.add(rel);
      stats.blocks += result.blocks;
    }
    if (
      result.blocks > 0 &&
      (result.html.includes("data-encrypt-page") ||
        result.html.includes("data-passwd"))
    ) {
      throw new Error(`Unprocessed encryption marker left in ${rel}`);
    }
    await fs.writeFile(dest, result.html, "utf8");
    stats.htmlFiles += 1;
  }
}

export async function encryptDirectory(srcDir, destDir) {
  await fs.rm(destDir, { recursive: true, force: true });
  await fs.mkdir(destDir, { recursive: true });
  const stats = {
    htmlFiles: 0,
    blocks: 0,
    protectedPages: new Set(),
  };
  await walk(srcDir, destDir, stats);
  return {
    htmlFiles: stats.htmlFiles,
    blocks: stats.blocks,
    protectedPages: [...stats.protectedPages].sort(),
  };
}

async function main() {
  const [srcDir, destDir] = process.argv.slice(2);
  if (!srcDir || !destDir) {
    console.error(
      "Usage: node themes/daisilia/scripts/encrypt-pages.mjs <built-dir> <output-dir>"
    );
    process.exitCode = 1;
    return;
  }
  const result = await encryptDirectory(
    path.resolve(srcDir),
    path.resolve(destDir)
  );
  console.log(
    `[encrypt-pages] ${result.protectedPages.length} protected page(s), ` +
      `${result.blocks} encrypted block(s), ${result.htmlFiles} HTML file(s) copied.`
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(`[encrypt-pages] ${err.stack || err.message}`);
    process.exitCode = 1;
  });
}
