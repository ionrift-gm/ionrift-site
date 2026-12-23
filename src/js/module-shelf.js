/**
 * Module Shelf: searchable 3-column workshop catalogue + Foundry manifest install desk.
 */

import {
  getSession,
  connectPatreon,
  clearToken,
  mintFoundryInstallToken,
  tierAtLeast,
  onSessionChange,
} from "./sigil-auth.js";
import { track } from "./track.js";

const PATREON_HOME = "https://www.patreon.com/c/Ionrift";
const PATREON_PATH =
  "M19.14 6.025C19.14 3.471 17.15 1.378 14.82 0.623C11.92 -0.315 8.10 -0.179 5.33 1.127C1.98 2.709 0.93 6.176 0.89 9.633C0.85 12.476 1.14 19.963 5.36 20.016C8.50 20.056 8.97 16.013 10.42 14.066C11.45 12.680 12.78 12.289 14.42 11.884C17.23 11.187 19.15 8.967 19.14 6.025Z";
const PATREON_ICON = `<svg width="12" height="12" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="${PATREON_PATH}"/></svg>`;
const PATREON_BTN_ICON = `<svg width="14" height="14" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="${PATREON_PATH}"/></svg>`;

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function readCatalog() {
  const el = document.getElementById("module-shelf-catalog");
  if (!el) return [];
  try {
    const data = JSON.parse(el.textContent || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function renderAuthChrome(session = getSession()) {
  const slot = document.getElementById("module-shelf-auth-slot");
  if (!slot) return;
  if (session.authenticated) {
    const tierName = String(session.tier || "Free").trim() || "Free";
    slot.innerHTML = `
      <span class="v2-auth-chip" id="module-shelf-auth-chip">
        ${PATREON_BTN_ICON}
        <span class="v2-auth-tier">Connected: ${escapeHtml(tierName)} tier</span>
        <button type="button" class="v2-auth-disconnect" id="module-shelf-disconnect-btn">Disconnect</button>
      </span>`;
  } else {
    slot.innerHTML = `
      <button type="button" class="btn btn-patreon" id="module-shelf-connect-btn">
        ${PATREON_BTN_ICON}
        <span>Connect to Patreon</span>
      </button>`;
  }
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const area = document.createElement("textarea");
  area.value = text;
  document.body.appendChild(area);
  area.select();
  document.execCommand("copy");
  area.remove();
}

function setPageNote(message, { error = false } = {}) {
  const note = document.getElementById("module-shelf-note");
  if (!note) return;
  if (!message) {
    note.hidden = true;
    note.textContent = "";
    note.classList.toggle("v2-shelf-feedback--error", false);
    return;
  }
  note.hidden = false;
  note.textContent = message;
  note.classList.toggle("v2-shelf-feedback--error", error);
}

/** GA access value for a card: the module's own gate, never the visitor's tier. */
function rowAccess(row) {
  if (row.method !== "patreon-manifest") return "public";
  return String(row.minTier || "Acolyte").toLowerCase();
}

function filterTagsForRow(row) {
  const tags = ["all"];
  if (row.status === "roadmap") {
    tags.push("roadmap");
    return tags.join(" ");
  }
  if (row.status === "ea") tags.push("ea");
  if (row.method === "foundry" || row.method === "github") {
    tags.push("free");
  } else if (row.method === "patreon-manifest") {
    if (row.minTier === "Free") tags.push("members");
    else tags.push("subscribers");
  }
  return tags.join(" ");
}

function renderBadges(row) {
  const badges = [];
  if (row.method === "patreon-manifest") {
    const label = row.minTier === "Free" ? "Patreon | Member" : "Patreon Subscribers";
    badges.push(`<span class="ui-badge ui-badge--patreon-blue">${PATREON_ICON}<span>${escapeHtml(label)}</span></span>`);
  } else if (row.status !== "roadmap") {
    badges.push(`<span class="ui-badge ui-badge--free">Free</span>`);
  } else {
    badges.push(`<span class="ui-badge ui-badge--patreon-blue">${PATREON_ICON}<span>Patreon</span></span>`);
  }

  if (row.status === "ea") {
    badges.push(`<span class="ui-badge ui-badge--neon">Early access</span>`);
  } else if (row.status === "roadmap") {
    badges.push(`<span class="ui-badge ui-badge--gold">In development</span>`);
  } else {
    badges.push(`<span class="ui-badge ui-badge--teal">Released</span>`);
  }
  return badges.join("");
}

function renderInstallControl(row, session) {
  if (row.status === "roadmap") return "";
  if (row.method === "foundry" || row.method === "github") {
    if (row.manifest) {
      return `<button type="button" class="btn btn-secondary btn-sm" data-copy-manifest="${escapeHtml(row.manifest)}">Copy Foundry install link</button>`;
    }
    if (row.github) {
      return `<a class="btn btn-secondary btn-sm" href="${escapeHtml(row.github)}" target="_blank" rel="noopener" data-install-github data-track-skip>GitHub</a>`;
    }
  } else if (row.method === "patreon-manifest") {
    const need = row.minTier || "Acolyte";
    const tierReqText = need === "Free" ? "Free Patreon member" : `${need} tier & above`;
    if (session.authenticated && tierAtLeast(session.tier, need)) {
      return `<button type="button" class="btn btn-primary btn-sm" data-mint-module="${escapeHtml(row.packageId)}">Copy Foundry install link</button>`;
    }
    if (!session.authenticated) {
      return `<button type="button" class="btn btn-secondary btn-sm" data-prompt-connect>Unlock (${escapeHtml(tierReqText)})</button>`;
    }
    return `<a class="btn btn-secondary btn-sm" href="${PATREON_HOME}" target="_blank" rel="noopener">Upgrade (${escapeHtml(tierReqText)})</a>`;
  }
  return "";
}

function renderCard(row, session) {
  const icon = row.icon
    ? `<img src="${escapeHtml(row.icon)}" alt="" width="48" height="48" loading="lazy" decoding="async">`
    : "";

  const chips = [];
  if (Array.isArray(row.highlights) && row.highlights.length) {
    for (const h of row.highlights) chips.push(`<span class="v2-chip">${escapeHtml(h)}</span>`);
  } else if (row.compatibility) {
    chips.push(`<span class="v2-chip">Foundry ${escapeHtml(row.compatibility)}</span>`);
  }
  const chipHtml = chips.length ? `<div class="v2-chip-row">${chips.join("")}</div>` : "";

  const viewLink = row.detailUrl
    ? `<a class="v2-card-link" href="${escapeHtml(row.detailUrl)}">View module <span aria-hidden="true">&rarr;</span></a>`
    : row.github
      ? `<a class="v2-card-link" href="${escapeHtml(row.github)}" target="_blank" rel="noopener">GitHub <span aria-hidden="true">&rarr;</span></a>`
      : `<span class="v2-card-link v2-card-link--muted">${row.status === "roadmap" ? "In development" : "Patreon utility"}</span>`;

  const installBtn = renderInstallControl(row, session);
  const searchText = [row.name, row.tagline, row.description, ...(row.highlights || [])].join(" ");

  return `
    <article class="v2-module-card" data-filter-item data-filter-tags="${escapeHtml(filterTagsForRow(row))}" data-filter-text="${escapeHtml(searchText)}" data-module-id="${escapeHtml(row.id)}" data-access="${escapeHtml(rowAccess(row))}">
      <div class="v2-module-card-top">
        <div class="v2-module-icon">${icon}</div>
        <div class="v2-module-badges">${renderBadges(row)}</div>
      </div>
      <h3 class="v2-module-title">${escapeHtml(row.name)}</h3>
      <p class="v2-module-tagline">${escapeHtml(row.tagline)}</p>
      <p class="v2-module-desc">${escapeHtml(row.description || "Foundry VTT utility module from Ionrift Workshop.")}</p>
      ${chipHtml}
      <div class="v2-module-foot">
        ${viewLink}
        ${installBtn}
      </div>
    </article>`;
}

function renderList() {
  const host = document.getElementById("module-shelf-list");
  if (!host) return;
  const catalog = readCatalog();
  const session = getSession();
  if (!catalog.length) {
    host.innerHTML = `<p class="shelf-empty">No modules in the catalogue yet.</p>`;
    return;
  }
  host.innerHTML = catalog.map((row) => renderCard(row, session)).join("");
  document.getElementById("module-shelf-filter-root")?.dispatchEvent(new CustomEvent("ionrift:items-rendered"));
}

async function runConnect() {
  const btn = document.getElementById("module-shelf-connect-btn");
  if (btn instanceof HTMLButtonElement) {
    btn.disabled = true;
    btn.textContent = "Waiting for Patreon...";
  }
  try {
    const result = await connectPatreon();
    if (!result.ok) {
      if (result.error === "popup-blocked" && result.authUrl) {
        window.open(result.authUrl, "_blank", "noopener");
      }
      renderAuthChrome(getSession());
      return;
    }
    renderAuthChrome(getSession());
    renderList();
    setPageNote("Connected. Personal Foundry install links unlocked for your tier.");
  } catch (err) {
    console.warn("Module Shelf: Connect failed", err);
    renderAuthChrome(getSession());
  }
}

function wireUi() {
  renderAuthChrome();
  renderList();

  document.getElementById("module-shelf-auth-slot")?.addEventListener("click", async (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.id === "module-shelf-connect-btn" || target.closest("#module-shelf-connect-btn")) {
      await runConnect();
      return;
    }
    if (target.id === "module-shelf-disconnect-btn" || target.closest("#module-shelf-disconnect-btn")) {
      clearToken();
      renderAuthChrome();
      renderList();
      setPageNote("");
    }
  });

  document.getElementById("module-shelf-list")?.addEventListener("click", async (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    const moduleId = (el) => el.closest("[data-module-id]")?.getAttribute("data-module-id") || undefined;
    const access = (el) => el.closest("[data-access]")?.getAttribute("data-access") || undefined;

    if (target.closest("[data-prompt-connect]")) {
      await runConnect();
      return;
    }

    const githubBtn = target.closest("a[data-install-github]");
    if (githubBtn) {
      track("module_install", { module_id: moduleId(githubBtn), method: "github", access: access(githubBtn) });
      return;
    }

    const copyBtn = target.closest("[data-copy-manifest]");
    if (copyBtn instanceof HTMLButtonElement) {
      const url = copyBtn.getAttribute("data-copy-manifest");
      if (!url) return;
      try {
        await copyText(url);
        track("module_install", { module_id: moduleId(copyBtn), method: "copy_manifest", access: access(copyBtn) });
        const prev = copyBtn.textContent;
        copyBtn.textContent = "Copied!";
        setPageNote("Copied public manifest URL. Paste into Foundry Add-on Modules.");
        setTimeout(() => {
          copyBtn.textContent = prev || "Copy Foundry install link";
        }, 1800);
      } catch (err) {
        setPageNote(String(err?.message || err), { error: true });
      }
      return;
    }

    const mintBtn = target.closest("[data-mint-module]");
    if (!(mintBtn instanceof HTMLButtonElement)) return;
    const packageId = mintBtn.getAttribute("data-mint-module");
    if (!packageId) return;
    mintBtn.disabled = true;
    const prev = mintBtn.textContent;
    mintBtn.textContent = "Generating link...";
    try {
      const data = await mintFoundryInstallToken(packageId);
      if (!data?.manifestUrl) throw new Error("missing-manifest-url");
      await copyText(data.manifestUrl);
      track("module_install", { module_id: moduleId(mintBtn), method: "install_link", access: access(mintBtn) });
      mintBtn.textContent = "Copied!";
      setPageNote(
        data.rotated
          ? "Copied. Previous install link for this module was replaced. Paste into Foundry Add-on Modules. Personal key: please do not post publicly."
          : "Copied. Paste into Foundry Add-on Modules. Personal key: please do not post publicly.",
      );
    } catch (err) {
      console.warn("Module Shelf: mint failed", err);
      mintBtn.textContent = prev || "Copy Foundry install link";
      setPageNote(String(err?.message || err), { error: true });
      if (String(err?.message) === "unauthorized" || String(err?.message) === "not-authenticated") {
        await runConnect();
      }
      return;
    } finally {
      setTimeout(() => {
        mintBtn.disabled = false;
        if (mintBtn.textContent === "Copied!" || mintBtn.textContent === "Generating link...") {
          mintBtn.textContent = "Copy Foundry install link";
        }
      }, 2000);
    }
  });

  onSessionChange(() => {
    renderAuthChrome();
    renderList();
  });
}

wireUi();
