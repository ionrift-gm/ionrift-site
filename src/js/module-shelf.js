/**
 * Module Shelf: searchable 3-column workshop catalogue + Foundry manifest install desk.
 */

import {
  getSession,
  connectPatreon,
  clearToken,
  mintFoundryInstallToken,
  tierAtLeast,
  isNonMemberTier,
  PATREON_HOME,
  onSessionChange,
} from "./sigil-auth.js";
import { track } from "./track.js";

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
  if (session.authenticated && isNonMemberTier(session.tier)) {
    slot.innerHTML = `
      <span class="v2-auth-chip" id="module-shelf-auth-chip">
        ${PATREON_BTN_ICON}
        <span class="v2-auth-tier">Connected: not an Ionrift member yet</span>
        <a class="v2-auth-join" href="${PATREON_HOME}" target="_blank" rel="noopener">Join free</a>
        <button type="button" class="v2-auth-disconnect" data-check-membership>Check again</button>
        <button type="button" class="v2-auth-disconnect" id="module-shelf-disconnect-btn">Disconnect</button>
      </span>`;
  } else if (session.authenticated) {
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
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      /* permission or focus refused; try the older path */
    }
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.left = "-9999px";
  document.body.appendChild(area);
  area.select();
  const ok = document.execCommand("copy");
  area.remove();
  if (!ok) throw new Error("copy failed");
}

function cardFor(moduleId) {
  return document.querySelector(`[data-module-id="${CSS.escape(moduleId)}"]`);
}

/** Scroll only when the message is off screen or behind the fixed nav or cookie banner. */
function revealFeedback(box) {
  const rect = box.getBoundingClientRect();
  const top = document.getElementById("nav")?.getBoundingClientRect().bottom ?? 0;
  const banner = document.getElementById("consent-banner")?.getBoundingClientRect();
  const bottom = banner?.height ? banner.top : window.innerHeight;
  if (rect.top < top || rect.bottom > bottom) {
    const middle = (Math.max(top, 0) + bottom) / 2;
    window.scrollBy({ top: rect.top + rect.height / 2 - middle });
  }
}

/**
 * Show a message on the module's own card, next to the button that caused it.
 * @param {string} moduleId
 * @param {string} html - trusted markup; escape any dynamic value before passing it
 * @param {{ tone?: "ok"|"warn"|"error" }} [opts]
 * @returns {HTMLElement|null}
 */
function setCardFeedback(moduleId, html, { tone = "ok" } = {}) {
  const box = cardFor(moduleId)?.querySelector("[data-card-feedback]");
  if (!(box instanceof HTMLElement)) return null;
  box.className = `v2-module-feedback v2-module-feedback--${tone}`;
  box.innerHTML = html;
  box.hidden = !html;
  if (html) revealFeedback(box);
  return box;
}

const PASTE_STEPS = "Paste it into Foundry's Install Module box. The link is personal, so keep it out of posts and screenshots.";
const REPLACED_WARNING = "The previous link for this module no longer works. Any Foundry install using it needs this new one to update.";

function showConfirmReplace(moduleId) {
  const box = setCardFeedback(moduleId, `
    <p><strong>There is already an active install link for this module.</strong></p>
    <p>A new link stops the current one. Any Foundry install using the current link will need the new one to update.</p>
    <div class="v2-module-feedback-actions">
      <button type="button" class="btn btn-secondary btn-sm" data-keep-link>Keep current link</button>
      <button type="button" class="btn btn-primary btn-sm" data-replace-link>Replace link</button>
    </div>`, { tone: "warn" });
  box?.querySelector("[data-keep-link]")?.focus({ preventScroll: true });
}

/** The link is already live at this point, so it must stay on screen until copied. */
function showLinkInline(moduleId, url, rotated) {
  const box = setCardFeedback(moduleId, `
    <p><strong>The browser blocked the copy. Here is the new install link.</strong></p>
    ${rotated ? `<p>${REPLACED_WARNING}</p>` : ""}
    <input type="text" class="v2-module-link-field" readonly value="${escapeHtml(url)}" aria-label="Install link">
    <div class="v2-module-feedback-actions">
      <button type="button" class="btn btn-primary btn-sm" data-copy-inline>Copy link</button>
    </div>
    <p>${PASTE_STEPS}</p>`, { tone: "warn" });
  const field = box?.querySelector("input");
  field?.focus({ preventScroll: true });
  field?.select();
}

function showJoinPrompt(moduleId, { checked = false } = {}) {
  setCardFeedback(moduleId, `
    <p><strong>${checked ? "Patreon does not show an Ionrift membership for this account yet." : "This module needs an Ionrift membership on Patreon."}</strong></p>
    <p>Joining is free. Join on Patreon, then check again here.</p>
    <div class="v2-module-feedback-actions">
      <a class="btn btn-patreon btn-sm" href="${PATREON_HOME}" target="_blank" rel="noopener">Join free on Patreon</a>
      <button type="button" class="btn btn-secondary btn-sm" data-check-membership>Check again</button>
    </div>`, { tone: "warn" });
}

function setPageNote(message) {
  const note = document.getElementById("module-shelf-note");
  if (!note) return;
  if (!message) {
    note.hidden = true;
    note.textContent = "";
    return;
  }
  note.hidden = false;
  note.textContent = message;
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
    if (need === "Free") {
      return `<button type="button" class="btn btn-secondary btn-sm" data-show-join>Join free to unlock</button>`;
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
      <div class="v2-module-feedback" data-card-feedback hidden></div>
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

/**
 * @param {string} [moduleId] - card to report on when the account is still not a member
 */
async function runConnect(moduleId) {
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
    if (isNonMemberTier(getSession().tier)) {
      if (moduleId) showJoinPrompt(moduleId, { checked: true });
      else setPageNote("Patreon does not show an Ionrift membership for this account yet. Joining is free. Join on Patreon, then check again.");
      return;
    }
    setPageNote("Connected. Install links for this tier are unlocked.");
  } catch (err) {
    console.warn("Module Shelf: Connect failed", err);
    renderAuthChrome(getSession());
  }
}

const MINT_LABEL = "Copy Foundry install link";

/** Mint an install link and copy it. An existing link is only replaced when `replace` is set. */
async function mintLink(card, { replace = false } = {}) {
  const mintBtn = card.querySelector("[data-mint-module]");
  const moduleId = card.getAttribute("data-module-id");
  if (!(mintBtn instanceof HTMLButtonElement) || mintBtn.disabled || !moduleId) return;
  setCardFeedback(moduleId, "");
  mintBtn.disabled = true;
  mintBtn.textContent = "Generating link...";
  try {
    const data = await mintFoundryInstallToken(mintBtn.getAttribute("data-mint-module"), { replace });
    if (!data?.manifestUrl) throw new Error("No link came back. Try again.");
    track("module_install", { module_id: moduleId, method: "install_link", access: card.getAttribute("data-access") || undefined });
    try {
      await copyText(data.manifestUrl);
    } catch {
      showLinkInline(moduleId, data.manifestUrl, data.rotated);
      return;
    }
    setCardFeedback(
      moduleId,
      `<p><strong>New install link copied.</strong> ${PASTE_STEPS}</p>${data.rotated ? `<p>${REPLACED_WARNING}</p>` : ""}`,
      { tone: data.rotated ? "warn" : "ok" },
    );
  } catch (err) {
    if (err?.code === "ACTIVE_LINK_EXISTS") {
      showConfirmReplace(moduleId);
      return;
    }
    if (err?.code === "MEMBERSHIP_REQUIRED") {
      showJoinPrompt(moduleId);
      return;
    }
    const message = String(err?.message || err);
    console.warn("Module Shelf: mint failed", message);
    if (message === "unauthorized" || message === "not-authenticated") {
      setCardFeedback(moduleId, "<p>The Patreon connection has expired. Connect again, then copy the link.</p>", { tone: "error" });
      return;
    }
    setCardFeedback(moduleId, `<p>Could not get an install link. ${escapeHtml(message)}</p>`, { tone: "error" });
  } finally {
    mintBtn.disabled = false;
    mintBtn.textContent = MINT_LABEL;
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
    if (target.closest("[data-check-membership]")) {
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
      await runConnect(moduleId(target));
      return;
    }

    const card = target.closest("[data-module-id]");
    if (card && target.closest("[data-check-membership]")) {
      await runConnect(moduleId(card));
      return;
    }
    if (card && target.closest("[data-show-join]")) {
      showJoinPrompt(moduleId(card));
      return;
    }
    if (card && target.closest("[data-keep-link]")) {
      setCardFeedback(moduleId(card), "<p>Nothing changed. The current link still works.</p>");
      return;
    }
    if (card && target.closest("[data-replace-link]")) {
      await mintLink(card, { replace: true });
      return;
    }
    const inlineBtn = target.closest("[data-copy-inline]");
    if (card && inlineBtn) {
      const field = card.querySelector(".v2-module-link-field");
      if (!(field instanceof HTMLInputElement)) return;
      try {
        await copyText(field.value);
        inlineBtn.textContent = "Copied!";
      } catch {
        inlineBtn.textContent = "Copy with Ctrl+C or Cmd+C";
      }
      field.focus({ preventScroll: true });
      field.select();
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
        setCardFeedback(moduleId(copyBtn), "<p>Install link copied. Paste it into Foundry's Install Module box.</p>");
        setTimeout(() => {
          copyBtn.textContent = prev || "Copy Foundry install link";
        }, 1800);
      } catch (err) {
        console.warn("Module Shelf: copy failed", err);
        setCardFeedback(moduleId(copyBtn), `<p>The browser blocked the copy. Here is the install link.</p>
          <input type="text" class="v2-module-link-field" readonly value="${escapeHtml(url)}" aria-label="Install link">`, { tone: "warn" });
      }
      return;
    }

    if (card && target.closest("[data-mint-module]")) await mintLink(card);
  });

  onSessionChange(() => {
    renderAuthChrome();
    renderList();
  });
}

wireUi();
