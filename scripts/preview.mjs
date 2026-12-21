#!/usr/bin/env node
/* Live preview for password-protected pages.
 *
 * Usage (from the Hugo site root):
 *   scripts/preview.sh [options] [hugo server flags]
 *   node themes/daisilia/scripts/preview.mjs [options] [hugo server flags]
 *
 * A Hugo server is started on an internal port with plaintext markers enabled.
 * This script listens on the preview port and encrypts protected HTML
 * responses on the fly, so `?passwd=...` and Hugo's live reload both work
 * locally without ever writing protected content to disk.
 */
import { spawn } from "node:child_process";
import { promises as fs } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { transformHtml } from "./encrypt-pages.mjs";
import { resolveSiteRoot } from "./site-root.mjs";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const root = resolveSiteRoot(scriptDir);

const HELP = `Usage: scripts/preview.sh [options] [hugo server flags]
       node themes/daisilia/scripts/preview.mjs [options] [hugo server flags]

Options:
  --port <port>         preview server port (default: 1314)
  --hugo-port <port>    internal Hugo server port (default: 1313)
  -h, --help            show this help

Environment:
  HUGO_PREVIEW_PORT, HUGO_SERVER_PORT, HUGO_SITE_ROOT

All other arguments are passed to \`hugo server\`, except that this script
forces the internal port and binds the internal Hugo server to 127.0.0.1.
`;

function parsePort(value, label) {
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${label} must be a valid port, got ${JSON.stringify(value)}`);
  }
  return port;
}

let previewPort = parsePort(
  process.env.HUGO_PREVIEW_PORT || 1314,
  "preview port"
);
let hugoPort = parsePort(
  process.env.HUGO_SERVER_PORT || 1313,
  "Hugo server port"
);
const hugoArgs = [];

const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const arg = argv[i];
  if (arg === "-h" || arg === "--help") {
    process.stdout.write(HELP);
    process.exit(0);
  } else if (arg === "--port" || arg === "--preview-port") {
    previewPort = parsePort(argv[++i], "preview port");
  } else if (arg.startsWith("--port=")) {
    previewPort = parsePort(arg.slice("--port=".length), "preview port");
  } else if (arg.startsWith("--preview-port=")) {
    previewPort = parsePort(arg.slice("--preview-port=".length), "preview port");
  } else if (arg === "--hugo-port") {
    hugoPort = parsePort(argv[++i], "Hugo server port");
  } else if (arg.startsWith("--hugo-port=")) {
    hugoPort = parsePort(arg.slice("--hugo-port=".length), "Hugo server port");
  } else {
    hugoArgs.push(arg);
  }
}

if (previewPort === hugoPort) {
  console.error("[preview] preview port and Hugo server port must be different");
  process.exit(1);
}

let previewServer = null;
let hugoProcess = null;
let cacheDir = null;
let stopping = false;

function stopAll() {
  if (stopping) return;
  stopping = true;
  try {
    previewServer?.close();
    previewServer?.closeAllConnections?.();
  } catch (err) {
    // Ignore shutdown errors.
  }
  try {
    if (hugoProcess && hugoProcess.exitCode === null) {
      hugoProcess.kill("SIGTERM");
    }
  } catch (err) {
    // Ignore shutdown errors.
  }
  if (cacheDir) {
    fs.rm(cacheDir, { recursive: true, force: true }).catch(() => {});
  }
}

process.on("SIGINT", () => {
  stopAll();
  process.exit(0);
});
process.on("SIGTERM", () => {
  stopAll();
  process.exit(0);
});

function waitForHugo(port, timeoutMs) {
  return new Promise((resolve, reject) => {
    const deadline = Date.now() + timeoutMs;
    let settled = false;
    let timer = null;
    const finish = (err) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      if (err) reject(err);
      else resolve();
    };
    const retry = () => {
      if (settled) return;
      if (stopping) return finish(new Error("preview stopped"));
      if (Date.now() >= deadline) {
        return finish(new Error(`timed out waiting for Hugo server on port ${port}`));
      }
      timer = setTimeout(attempt, 200);
    };
    const attempt = () => {
      if (settled) return;
      let handled = false;
      const fail = () => {
        if (handled) return;
        handled = true;
        retry();
      };
      const req = http.get(
        {
          host: "127.0.0.1",
          port,
          path: "/",
          timeout: 1000,
        },
        (res) => {
          res.resume();
          if (handled) return;
          handled = true;
          if (res.statusCode && res.statusCode < 500) finish();
          else retry();
        }
      );
      req.on("error", fail);
      req.on("timeout", () => {
        req.destroy();
        fail();
      });
    };
    attempt();
  });
}

function createProxy() {
  return http.createServer((req, res) => {
    const requestPath = req.url || "/";
    const headers = { ...req.headers, host: `127.0.0.1:${hugoPort}` };
    // We must see uncompressed HTML to encrypt it, and we should not let the
    // browser reuse a cached plaintext or stale response.
    delete headers["accept-encoding"];
    delete headers["if-none-match"];
    delete headers["if-modified-since"];

    const proxyReq = http.request(
      {
        host: "127.0.0.1",
        port: hugoPort,
        method: req.method,
        path: requestPath,
        headers: headers,
      },
      (proxyRes) => {
        const contentType = String(proxyRes.headers["content-type"] || "");
        const isHtml = contentType.toLowerCase().startsWith("text/html");

        if (isHtml && req.method !== "HEAD") {
          const chunks = [];
          proxyRes.on("data", (chunk) => chunks.push(chunk));
          proxyRes.on("end", () => {
            try {
              const original = Buffer.concat(chunks).toString("utf8");
              const result = transformHtml(original, requestPath);
              const body = Buffer.from(result.html, "utf8");
              const responseHeaders = { ...proxyRes.headers };
              delete responseHeaders["content-length"];
              delete responseHeaders["content-encoding"];
              delete responseHeaders["transfer-encoding"];
              delete responseHeaders["etag"];
              delete responseHeaders["last-modified"];
              responseHeaders["cache-control"] = "no-store";
              responseHeaders["content-length"] = String(body.length);
              res.writeHead(proxyRes.statusCode || 200, responseHeaders);
              res.end(body);
            } catch (err) {
              console.error(
                `[preview] failed to encrypt ${requestPath}: ${err.message}`
              );
              if (!res.headersSent) {
                res.writeHead(500, {
                  "content-type": "text/plain; charset=utf-8",
                  "cache-control": "no-store",
                });
              }
              if (!res.writableEnded) {
                res.end(`Failed to encrypt preview response: ${err.message}`);
              }
            }
          });
        } else {
          res.writeHead(proxyRes.statusCode || 200, proxyRes.headers);
          proxyRes.pipe(res);
        }
      }
    );

    proxyReq.on("error", (err) => {
      if (!res.headersSent) {
        res.writeHead(502, {
          "content-type": "text/plain; charset=utf-8",
          "cache-control": "no-store",
        });
      }
      if (!res.writableEnded) {
        res.end(`Hugo preview server error: ${err.message}`);
      }
    });
    req.on("aborted", () => proxyReq.destroy());
    req.pipe(proxyReq);
  });
}

async function main() {
  const env = { ...process.env, HUGO_ENCRYPT_PLAINTEXT: "1" };
  if (!env.HUGO_CACHEDIR) {
    cacheDir = await fs.mkdtemp(path.join(os.tmpdir(), "hugo-preview-cache-"));
    env.HUGO_CACHEDIR = cacheDir;
  }

  hugoProcess = spawn(
    process.env.HUGO_BIN || "hugo",
    [
      "server",
      ...hugoArgs,
      "--port",
      String(hugoPort),
      "--bind",
      "127.0.0.1",
      "--disableFastRender",
    ],
    {
      cwd: root,
      env: env,
      stdio: "inherit",
    }
  );

  hugoProcess.on("error", (err) => {
    console.error(`[preview] failed to start Hugo: ${err.message}`);
    stopAll();
    process.exit(1);
  });
  hugoProcess.on("exit", (code, signal) => {
    if (stopping) return;
    console.error(
      `[preview] Hugo server exited (${code === null ? signal : code})`
    );
    stopAll();
    process.exit(code || 1);
  });

  await waitForHugo(hugoPort, 60000);

  previewServer = createProxy();
  previewServer.on("error", (err) => {
    console.error(
      `[preview] cannot listen on http://127.0.0.1:${previewPort}/: ${err.message}`
    );
    stopAll();
    process.exit(1);
  });
  previewServer.listen(previewPort, "127.0.0.1", () => {
    console.log(`[preview] Preview URL: http://localhost:${previewPort}/`);
    console.log(
      `[preview] Internal Hugo server: http://127.0.0.1:${hugoPort}/ (proxy only, do not open directly)`
    );
    console.log(
      "[preview] Append ?passwd=<password> to protected pages to unlock; press Ctrl+C to stop."
    );
  });
}

main().catch((err) => {
  console.error(`[preview] ${err.stack || err.message}`);
  stopAll();
  process.exitCode = 1;
});
