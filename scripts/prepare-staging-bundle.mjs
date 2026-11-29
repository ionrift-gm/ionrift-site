import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SITE_OUT = path.join(ROOT, "_site");
const BUNDLE_OUT = path.join(ROOT, ".staging-dist");

fs.rmSync(SITE_OUT, { recursive: true, force: true });
fs.rmSync(BUNDLE_OUT, { recursive: true, force: true });

const npxBin = process.platform === "win32" ? "npx.cmd" : "npx";
execFileSync(npxBin, ["@11ty/eleventy"], {
  cwd: ROOT,
  stdio: "inherit",
  shell: process.platform === "win32",
  env: {
    ...process.env,
    STAGING: "1",
    SITE_URL: process.env.SITE_URL || "https://staging.ionrift.cloud",
  },
});

fs.mkdirSync(BUNDLE_OUT, { recursive: true });
fs.cpSync(SITE_OUT, path.join(BUNDLE_OUT, "_site"), { recursive: true });
fs.copyFileSync(
  path.join(ROOT, "scripts", "staging-server.mjs"),
  path.join(BUNDLE_OUT, "server.mjs"),
);

const dockerfile = [
  "FROM node:22-alpine",
  "WORKDIR /app",
  "ENV NODE_ENV=production PORT=8080 SITE_DIR=/app/_site",
  "COPY --chown=node:node server.mjs ./server.mjs",
  "COPY --chown=node:node _site ./_site",
  "USER node",
  "EXPOSE 8080",
  'CMD ["node", "server.mjs"]',
  "",
].join("\n");

fs.writeFileSync(path.join(BUNDLE_OUT, "Dockerfile"), dockerfile, "utf8");
console.log(`[staging] Bundle ready in ${BUNDLE_OUT}`);
