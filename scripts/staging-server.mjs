import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_ROOT = path.resolve(process.env.SITE_DIR || path.join(__dirname, "_site"));
const PORT = Number(process.env.PORT || 8080);
const PASSCODE = (process.env.STAGING_PASSCODE || "").trim();
const COOKIE_NAME = "ionrift_staging_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".mp4": "video/mp4",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webm": "video/webm",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".xml": "application/xml; charset=utf-8",
};

function timingSafeMatch(candidate, expected) {
  if (!expected || typeof candidate !== "string") return false;
  const a = crypto.createHash("sha256").update(candidate, "utf8").digest();
  const b = crypto.createHash("sha256").update(expected, "utf8").digest();
  return crypto.timingSafeEqual(a, b);
}

function signToken(expSeconds) {
  const payload = String(expSeconds);
  const sig = crypto
    .createHmac("sha256", `ionrift-staging:${PASSCODE}`)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifyCookieToken(token) {
  if (!token || typeof token !== "string") return false;
  const dot = token.indexOf(".");
  if (dot <= 0) return false;
  const expStr = token.slice(0, dot);
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp * 1000 < Date.now()) return false;
  const expected = signToken(exp);
  return timingSafeMatch(token, expected);
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    out[k] = decodeURIComponent(v);
  }
  return out;
}

function isAuthenticated(req) {
  const cookies = parseCookies(req.headers.cookie);
  if (verifyCookieToken(cookies[COOKIE_NAME])) return true;

  const authHeader = req.headers.authorization || "";
  if (authHeader.startsWith("Basic ")) {
    try {
      const decoded = Buffer.from(authHeader.slice(6), "base64").toString("utf8");
      const sep = decoded.indexOf(":");
      const pwd = sep >= 0 ? decoded.slice(sep + 1) : decoded;
      if (timingSafeMatch(pwd, PASSCODE)) return true;
    } catch {
      return false;
    }
  }
  return false;
}

function sanitizeNextPath(raw) {
  if (typeof raw !== "string" || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/";
  }
  if (raw.startsWith("/_staging/")) return "/";
  return raw;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function setSecurityHeaders(res) {
  res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "same-origin");
}

function renderLoginPage(nextPath, hasError = false) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <title>Ionrift Staging</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 1.5rem;
      background: radial-gradient(circle at 50% 0%, #1d2233 0%, #0e1018 70%);
      color: #e7eaf3;
      font-family: Inter, system-ui, -apple-system, sans-serif;
    }
    .card {
      width: 100%;
      max-width: 380px;
      padding: 2rem;
      border-radius: 12px;
      background: rgba(20, 23, 34, 0.92);
      border: 1px solid rgba(255, 255, 255, 0.1);
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
    }
    .eyebrow {
      font-size: 0.72rem;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #d4a45a;
      margin: 0 0 0.5rem;
      font-weight: 600;
    }
    h1 {
      font-size: 1.25rem;
      margin: 0 0 0.5rem;
      font-weight: 600;
    }
    p {
      margin: 0 0 1.25rem;
      font-size: 0.9rem;
      line-height: 1.5;
      color: #9ba3b8;
    }
    label {
      display: block;
      font-size: 0.8rem;
      color: #bac2d6;
      margin-bottom: 0.4rem;
    }
    input[type="password"] {
      width: 100%;
      padding: 0.7rem 0.85rem;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.16);
      background: #0c0e15;
      color: #f4f6fb;
      font-size: 0.95rem;
      margin-bottom: 1rem;
    }
    input[type="password"]:focus {
      outline: 2px solid #d4a45a;
      outline-offset: 1px;
      border-color: transparent;
    }
    button {
      width: 100%;
      padding: 0.72rem 1rem;
      border-radius: 8px;
      border: 0;
      background: #d4a45a;
      color: #11131b;
      font-weight: 600;
      font-size: 0.92rem;
      cursor: pointer;
    }
    button:hover { filter: brightness(1.06); }
    .err {
      margin: 0 0 1rem;
      padding: 0.6rem 0.75rem;
      border-radius: 6px;
      background: rgba(220, 76, 76, 0.14);
      border: 1px solid rgba(220, 76, 76, 0.4);
      color: #f5a3a3;
      font-size: 0.84rem;
    }
  </style>
</head>
<body>
  <form class="card" method="POST" action="/_staging/login">
    <p class="eyebrow">Ionrift Workshop</p>
    <h1>Staging Preview</h1>
    <p>Enter the staging passcode to view unpublished design builds.</p>
    ${hasError ? '<div class="err">Incorrect passcode. Try again.</div>' : ""}
    <input type="hidden" name="next" value="${escapeHtml(nextPath)}">
    <label for="passcode">Passcode</label>
    <input id="passcode" name="passcode" type="password" autocomplete="current-password" autofocus required>
    <button type="submit">Unlock Staging</button>
  </form>
</body>
</html>`;
}

function readFormBody(req, maxBytes = 8192) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      resolve(new URLSearchParams(raw));
    });
    req.on("error", reject);
  });
}

function serveFile(req, res, filePath, statusCode = 200) {
  const stat = fs.statSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";

  res.setHeader("Content-Type", contentType);
  res.setHeader("Accept-Ranges", "bytes");
  res.setHeader("Cache-Control", "private, no-cache");

  const range = req.headers.range;
  if (range && statusCode === 200 && stat.size > 0) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (match) {
      const start = match[1] ? parseInt(match[1], 10) : 0;
      const end = match[2] ? Math.min(parseInt(match[2], 10), stat.size - 1) : stat.size - 1;
      if (start <= end && start < stat.size) {
        res.statusCode = 206;
        res.setHeader("Content-Range", `bytes ${start}-${end}/${stat.size}`);
        res.setHeader("Content-Length", end - start + 1);
        if (req.method === "HEAD") {
          res.end();
          return;
        }
        fs.createReadStream(filePath, { start, end }).pipe(res);
        return;
      }
    }
  }

  res.statusCode = statusCode;
  res.setHeader("Content-Length", stat.size);
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  setSecurityHeaders(res);

  const reqUrl = new URL(req.url || "/", "http://localhost");
  const pathname = reqUrl.pathname;

  if (pathname === "/_healthz") {
    res.statusCode = 200;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end("ok");
    return;
  }

  // Fail closed if STAGING_PASSCODE is ever missing in runtime configuration.
  if (!PASSCODE) {
    res.statusCode = 503;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end("Staging passcode is not configured.");
    return;
  }

  if (pathname === "/_staging/logout") {
    res.statusCode = 303;
    res.setHeader(
      "Set-Cookie",
      `${COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`,
    );
    res.setHeader("Location", "/");
    res.end();
    return;
  }

  if (pathname === "/_staging/login" && req.method === "POST") {
    try {
      const form = await readFormBody(req);
      const candidate = form.get("passcode") || "";
      const nextPath = sanitizeNextPath(form.get("next") || "/");

      if (timingSafeMatch(candidate, PASSCODE)) {
        const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
        const token = encodeURIComponent(signToken(exp));
        const isHttps =
          req.headers["x-forwarded-proto"] === "https" || process.env.NODE_ENV === "production";
        const secureFlag = isHttps ? " Secure;" : "";
        res.statusCode = 303;
        res.setHeader(
          "Set-Cookie",
          `${COOKIE_NAME}=${token}; Path=/; Max-Age=${SESSION_TTL_SECONDS}; HttpOnly;${secureFlag} SameSite=Lax`,
        );
        res.setHeader("Location", nextPath);
        res.end();
        return;
      }

      res.statusCode = 401;
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      res.end(renderLoginPage(nextPath, true));
      return;
    } catch {
      res.statusCode = 400;
      res.end("Invalid login request.");
      return;
    }
  }

  if (!isAuthenticated(req)) {
    res.statusCode = 401;
    res.setHeader("Cache-Control", "no-store");
    const nextTarget = sanitizeNextPath(reqUrl.pathname + reqUrl.search);
    const acceptsHtml = (req.headers.accept || "").includes("text/html") || req.method === "GET";
    if (acceptsHtml) {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.end(renderLoginPage(nextTarget, false));
    } else {
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.end("Unauthorized");
    }
    return;
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.statusCode = 405;
    res.end("Method Not Allowed");
    return;
  }

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    res.statusCode = 400;
    res.end("Bad Request");
    return;
  }

  const candidate = path.resolve(SITE_ROOT, "." + decodedPath);
  if (candidate !== SITE_ROOT && !candidate.startsWith(SITE_ROOT + path.sep)) {
    res.statusCode = 403;
    res.end("Forbidden");
    return;
  }

  if (fs.existsSync(candidate)) {
    const stat = fs.statSync(candidate);
    if (stat.isDirectory()) {
      if (!pathname.endsWith("/")) {
        res.statusCode = 301;
        res.setHeader("Location", pathname + "/" + reqUrl.search);
        res.end();
        return;
      }
      const indexFile = path.join(candidate, "index.html");
      if (fs.existsSync(indexFile) && fs.statSync(indexFile).isFile()) {
        serveFile(req, res, indexFile, 200);
        return;
      }
    } else if (stat.isFile()) {
      serveFile(req, res, candidate, 200);
      return;
    }
  }

  const htmlFallback = candidate + ".html";
  if (fs.existsSync(htmlFallback) && fs.statSync(htmlFallback).isFile()) {
    serveFile(req, res, htmlFallback, 200);
    return;
  }

  const custom404 = path.join(SITE_ROOT, "404.html");
  if (fs.existsSync(custom404) && fs.statSync(custom404).isFile()) {
    serveFile(req, res, custom404, 404);
    return;
  }

  res.statusCode = 404;
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.end("Not Found");
});

server.listen(PORT, () => {
  console.log(`[staging] Serving ${SITE_ROOT} on :${PORT}`);
});
