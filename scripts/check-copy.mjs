#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const SITE_COPY_RULES = [
  {
    category: "DASH_SEPARATOR",
    label: "Em dash, en dash, or spaced hyphen separator",
    re: /(?:—|–|&mdash;|&ndash;|[a-zA-Z0-9)\]}]\s+-\s+[a-zA-Z0-9(\[{])/,
    advice: "Use a colon, comma, or period instead of an em dash, en dash, or spaced hyphen."
  },
  {
    category: "UNICODE_ARROW",
    label: "Unicode arrow in copy",
    re: /→/,
    advice: "Use plain text or '>' instead of Unicode arrows."
  },
  {
    category: "MARKETING_SUPERLATIVE",
    label: "Marketing superlative or buzzword",
    re: /\b(?:powerful|seamless(?:ly)?|optimized|robust|streamlined|revolutionary|unleash(?:ing)?|state-of-the-art|next-generation|cutting-edge|effortlessly|game-changer|dive\s+into|delve|intelligent|(?:curse|loot|premium)\s+engine|full\s+(?:lifecycle|automation|cooking|workshop))\b/i,
    advice: "Drop the hype adjective or name the concrete feature directly."
  },
  {
    category: "PHRASE_STYLE",
    label: "Awkward keyword phrasing or ad hook",
    re: /\b(?:For\s+(?:attacks,\s+)?Foundry\s+VTT\s+(?:automatic\s+)?combat|in\s+the\s+spirit\s+of\s+delicious|play\s+themselves|has\s+been\s+missing)\b/i,
    advice: "Rewrite as a plain, direct tabletop statement."
  },
  {
    category: "WORD_CHOICE",
    label: "Overused fantasy filler or negation phrasing",
    re: /\b(?:ancient|alien|sacred|crystalline|arcane|echoing|prismatic|resonant|obsidian|rather\s+than\s+stat\s+sticks|designed\s+for\s+discovery)\b/i,
    advice: "Replace with concrete physical or mechanical descriptions."
  },
  {
    category: "TECHNICAL_JARGON",
    label: "Technical or internal jargon in public copy",
    re: /(?:\b(?:slug|regex|payload|endpoint|boolean|proposal\s+and\s+conclusion\s+model|sound\s+keys?|core\s+fallback|budget\s+windows?|sound\s+bindings|hook(?:s)?\s+in\s+natively|with\s+hooks\s+for|water\s+shader|heuristically|shared\s+concerns|abstracts?\s+concerns|Cached\s+(?:overlay\s+)?bundles?)\b|Minting\.\.\.)/i,
    advice: "Use plain tabletop or user-facing terminology."
  },
  {
    category: "RECOMMENDED_TAG",
    label: "Unnecessary 'recommended' tag",
    re: /(?:\[\s*recommended[^\]]*\]|\(\s*recommended[^\)]*\))/i,
    advice: "State the option plainly without '(recommended)' or '[recommended]'."
  },
  {
    category: "WORKFLOW_METAPHOR",
    label: "Avoided metaphor ('cockpit' or workflow 'wizard')",
    re: /\b(?:cockpit|(?:setup|import|configuration|creation|install|workflow)\s+wizard)\b/i,
    advice: "Use 'workbench', 'overview', 'panel', 'setup', or 'walkthrough'."
  },
  {
    category: "TERMINOLOGY",
    label: "Disallowed terminology",
    re: /\b(?:Male|Female|Gender|Sex)\b/,
    advice: "Use 'Masculine', 'Feminine', 'Presentation', or 'Identity'."
  },
  {
    category: "CLICHE_PHRASE",
    label: "Melodramatic or cliché phrasing",
    re: /\b(?:tapestry|kaleidoscope|destitute\s+souls|myriad|let's\s+dive\s+in|here's\s+the\s+thing|it's\s+worth\s+noting|in\s+conclusion|at\s+the\s+end\s+of\s+the\s+day)\b/i,
    advice: "State concrete facts without melodrama."
  }
];

const SKIP_NJK = new Set([
  "blog/manifest.njk",
  "blog/feed.njk",
  "sitemap.njk",
  "robots.njk"
]);

const FRONTMATTER_KEYS = new Set([
  "title",
  "description",
  "ogTitle",
  "ogDescription",
  "twitterDescription",
  "seoTitle",
  "patreonLinkText"
]);

function blankPreservingNewlines(text) {
  return text.replace(/[^\r\n]/g, " ");
}

function lineNumberAt(content, index) {
  let line = 1;
  for (let i = 0; i < index; i += 1) {
    if (content.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

function scanText(text, file, line, violations) {
  if (!text || typeof text !== "string") return;
  const trimmed = text.trim();
  if (!trimmed) return;
  for (const rule of SITE_COPY_RULES) {
    if (rule.re.test(trimmed)) {
      violations.push({
        file,
        line,
        category: rule.category,
        label: rule.label,
        text: trimmed.slice(0, 140),
        advice: rule.advice
      });
    }
  }
}

function stripQuoted(raw) {
  const s = raw.trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  return s;
}

function scanFrontmatter(rawFm, file, violations) {
  const lines = rawFm.split(/\r?\n/);
  lines.forEach((line, idx) => {
    if (/^\s*#/.test(line)) return;
    const match = line.match(/^([A-Za-z0-9_]+)\s*:\s*(.+)$/);
    if (!match) return;
    const [, key, rawVal] = match;
    if (!FRONTMATTER_KEYS.has(key)) return;
    scanText(stripQuoted(rawVal), file, idx + 2, violations);
  });
}

function walkFiles(dir, predicate) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, predicate));
    } else if (predicate(full)) {
      out.push(full);
    }
  }
  return out;
}

function findJsonStringLine(raw, value, fromIdx = 0) {
  const encoded = JSON.stringify(value);
  const idx = raw.indexOf(encoded, fromIdx);
  return idx === -1 ? 1 : lineNumberAt(raw, idx);
}

function scanModulesJson(siteRoot, violations) {
  const rel = "src/_data/modules.json";
  const full = path.join(siteRoot, rel);
  if (!fs.existsSync(full)) return;
  const raw = fs.readFileSync(full, "utf8");
  const modules = JSON.parse(raw);

  const simpleFields = [
    "name",
    "tagline",
    "detailTagline",
    "seoTitle",
    "seoDescription",
    "description",
    "previewAlt",
    "previewCaption",
    "accessLabel"
  ];

  for (const mod of modules) {
    for (const key of simpleFields) {
      if (typeof mod[key] === "string") {
        scanText(mod[key], rel, findJsonStringLine(raw, mod[key]), violations);
      }
    }
    for (const listKey of ["highlights", "detailBody"]) {
      if (Array.isArray(mod[listKey])) {
        for (const item of mod[listKey]) {
          if (typeof item === "string") {
            scanText(item, rel, findJsonStringLine(raw, item), violations);
          }
        }
      }
    }
    if (Array.isArray(mod.seoSections)) {
      for (const sec of mod.seoSections) {
        if (typeof sec.heading === "string") {
          scanText(sec.heading, rel, findJsonStringLine(raw, sec.heading), violations);
        }
        if (Array.isArray(sec.paragraphs)) {
          for (const para of sec.paragraphs) {
            if (typeof para === "string") {
              scanText(para, rel, findJsonStringLine(raw, para), violations);
            }
          }
        }
      }
    }
    if (Array.isArray(mod.detailSections)) {
      for (const sec of mod.detailSections) {
        if (typeof sec.heading === "string") {
          scanText(sec.heading, rel, findJsonStringLine(raw, sec.heading), violations);
        }
        if (Array.isArray(sec.items)) {
          for (const it of sec.items) {
            if (typeof it?.text === "string") {
              scanText(it.text, rel, findJsonStringLine(raw, it.text), violations);
            }
          }
        }
      }
    }
    if (Array.isArray(mod.gallery)) {
      for (const img of mod.gallery) {
        for (const key of ["caption", "alt"]) {
          if (typeof img?.[key] === "string") {
            scanText(img[key], rel, findJsonStringLine(raw, img[key]), violations);
          }
        }
      }
    }
  }
}

function scanPacksJson(siteRoot, rel, violations) {
  const full = path.join(siteRoot, rel);
  if (!fs.existsSync(full)) return;
  const raw = fs.readFileSync(full, "utf8");
  const packs = JSON.parse(raw);
  for (const pack of packs) {
    for (const key of ["name", "description"]) {
      if (typeof pack?.[key] === "string") {
        scanText(pack[key], rel, findJsonStringLine(raw, pack[key]), violations);
      }
    }
  }
}

function scanOverlayShelfArt(siteRoot, violations) {
  const rel = "src/_data/overlayShelfArt.js";
  const full = path.join(siteRoot, rel);
  if (!fs.existsSync(full)) return;
  const raw = fs.readFileSync(full, "utf8");
  const re = /\b(?:name|description)\s*:\s*(["'])((?:\\.|(?!\1)[\s\S])*?)\1/g;
  let match;
  while ((match = re.exec(raw)) !== null) {
    scanText(match[2], rel, lineNumberAt(raw, match.index), violations);
  }
}

function scanNjkFile(full, siteRoot, violations) {
  const rel = path.relative(siteRoot, full).replace(/\\/g, "/");
  const innerRel = rel.replace(/^src\//, "");
  if (SKIP_NJK.has(innerRel)) return;

  let content = fs.readFileSync(full, "utf8");
  const fmMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (fmMatch) {
    scanFrontmatter(fmMatch[1], rel, violations);
    content = blankPreservingNewlines(fmMatch[0]) + content.slice(fmMatch[0].length);
  }

  content = content
    .replace(/<!--[\s\S]*?-->/g, blankPreservingNewlines)
    .replace(/\{#[\s\S]*?#\}/g, blankPreservingNewlines)
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, blankPreservingNewlines)
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, blankPreservingNewlines);

  const lines = content.split(/\r?\n/);
  lines.forEach((line, idx) => {
    const lineNum = idx + 1;
    const attrRe = /\b(?:placeholder|aria-label|title)\s*=\s*(["'])((?:\\.|(?!\1)[\s\S])*?)\1/g;
    let attrMatch;
    while ((attrMatch = attrRe.exec(line)) !== null) {
      const cleanedAttr = attrMatch[2]
        .replace(/\{\{[\s\S]*?\}\}/g, "VAR")
        .replace(/\{%[\s\S]*?%\}/g, "");
      scanText(cleanedAttr, rel, lineNum, violations);
    }

    const textOnly = line
      .replace(/\{\{[\s\S]*?\}\}/g, " ")
      .replace(/\{%[\s\S]*?%\}/g, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/\s+/g, " ")
      .trim();
    if (textOnly.length > 2) {
      scanText(textOnly, rel, lineNum, violations);
    }
  });
}

function cleanJsSnippet(raw) {
  return raw
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, " ")
    .replace(/\bd="[^"]*"/g, " ")
    .replace(/\$\{[^}]*\}/g, "VAR")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function scanJsUiFile(siteRoot, rel, violations) {
  const full = path.join(siteRoot, rel);
  if (!fs.existsSync(full)) return;
  const raw = fs.readFileSync(full, "utf8");

  const callRe = /\b(?:setPageNote|setDownloadNotice)\s*\(([\s\S]*?)\);/g;
  let match;
  while ((match = callRe.exec(raw)) !== null) {
    const block = match[1];
    const litRe = /(["'`])((?:\\.|(?!\1)[\s\S])*?)\1/g;
    let lit;
    while ((lit = litRe.exec(block)) !== null) {
      scanText(cleanJsSnippet(lit[2]), rel, lineNumberAt(raw, match.index + lit.index), violations);
    }
  }

  const textAssignRe = /\.textContent\s*=\s*(?:[^;\n]*?)(["'`])((?:\\.|(?!\1)[\s\S])*?)\1/g;
  while ((match = textAssignRe.exec(raw)) !== null) {
    scanText(cleanJsSnippet(match[2]), rel, lineNumberAt(raw, match.index), violations);
  }

  const htmlTplRe = /`((?:\\.|[^`])*)`/g;
  while ((match = htmlTplRe.exec(raw)) !== null) {
    if (!/<[a-zA-Z]/.test(match[1])) continue;
    scanText(cleanJsSnippet(match[1]), rel, lineNumberAt(raw, match.index), violations);
  }
}

function scanPostFile(full, siteRoot, violations) {
  const rel = path.relative(siteRoot, full).replace(/\\/g, "/");
  const raw = fs.readFileSync(full, "utf8");
  const fmMatch = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  let body = raw;
  let bodyLineOffset = 0;

  if (fmMatch) {
    const fm = fmMatch[1];
    // Pre-20-Oct-2026 archived Patreon mirrors stay verbatim.
    if (/^patreonContentHash:/m.test(fm)) return;
    scanFrontmatter(fm, rel, violations);
    body = raw.slice(fmMatch[0].length);
    bodyLineOffset = fmMatch[0].split(/\r?\n/).length - 1;
  }

  body = body
    .replace(/<!--[\s\S]*?-->/g, blankPreservingNewlines)
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, blankPreservingNewlines);

  const lines = body.split(/\r?\n/);
  lines.forEach((line, idx) => {
    const cleaned = line
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (cleaned.length > 2) {
      scanText(cleaned, rel, bodyLineOffset + idx + 1, violations);
    }
  });
}

export function scanIonriftSite(siteRoot) {
  const violations = [];
  const srcRoot = path.join(siteRoot, "src");

  scanModulesJson(siteRoot, violations);
  scanPacksJson(siteRoot, "src/_data/packs.catalog.json", violations);
  scanPacksJson(siteRoot, "src/_data/packs.json", violations);
  scanOverlayShelfArt(siteRoot, violations);

  for (const file of walkFiles(srcRoot, (f) => f.endsWith(".njk"))) {
    scanNjkFile(file, siteRoot, violations);
  }

  for (const rel of ["src/js/module-shelf.js", "src/js/overlay-shelf.js", "src/js/consent.js"]) {
    scanJsUiFile(siteRoot, rel, violations);
  }

  const postsDir = path.join(srcRoot, "posts");
  for (const file of walkFiles(postsDir, (f) => f.endsWith(".md"))) {
    scanPostFile(file, siteRoot, violations);
  }

  return violations;
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const siteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const violations = scanIonriftSite(siteRoot);
  if (violations.length > 0) {
    for (const v of violations) {
      console.error(`${v.file}:${v.line} [${v.category}] ${v.text}`);
      console.error(`  Advice: ${v.advice}`);
    }
    console.error(`\nCopy check FAILED: ${violations.length} violation(s) in ionrift-site.`);
    process.exit(1);
  }
  console.log("Copy check PASSED: 0 violations in ionrift-site.");
}
