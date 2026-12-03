/**
 * Shared UI interactions for Ionrift Workshop v2:
 * 1. Mobile navigation drawer toggle
 * 2. Responsive paginated carousels ([data-carousel]) with staggered card cascade
 * 3. Search input clear button + filter pill bars ([data-filter-root]) with staggered card cascade
 * 4. Accordion pack reveal cascade on user expand
 */

function cascadeElements(elements) {
  if (!elements.length) return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

  const valid = elements.filter((el) => el instanceof HTMLElement);
  if (!valid.length) return;

  valid.forEach((el, idx) => {
    el.classList.remove("v2-cascade-in");
    el.style.setProperty("--v2-stagger", String(Math.min(idx, 8)));
  });

  // Single batch reflow so repeated pagination or filter clicks cleanly restart the keyframe.
  void valid[0].offsetWidth;

  valid.forEach((el) => {
    el.classList.add("v2-cascade-in");
    el.addEventListener(
      "animationend",
      () => {
        el.classList.remove("v2-cascade-in");
        el.style.removeProperty("--v2-stagger");
      },
      { once: true },
    );
  });
}

function initMobileNav() {
  const toggle = document.getElementById("nav-toggle");
  const links = document.getElementById("nav-links");
  if (!toggle || !links) return;

  const setOpen = (open) => {
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    links.classList.toggle("is-open", open);
    document.body.classList.toggle("nav-drawer-open", open);
  };

  toggle.addEventListener("click", () => {
    const isOpen = toggle.getAttribute("aria-expanded") === "true";
    setOpen(!isOpen);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") setOpen(false);
  });

  links.addEventListener("click", (e) => {
    if (e.target instanceof HTMLElement && e.target.closest("a")) {
      setOpen(false);
    }
  });
}

function initCarousels() {
  const roots = document.querySelectorAll("[data-carousel]");
  if (!roots.length) return;

  roots.forEach((root) => {
    const items = Array.from(root.querySelectorAll("[data-carousel-item]"));
    const pipsHost = root.querySelector("[data-carousel-pips]");
    const controlsBar = root.querySelector("[data-carousel-controls]");
    const prevBtns = root.querySelectorAll("[data-carousel-prev], [data-carousel-prev-inline]");
    const nextBtns = root.querySelectorAll("[data-carousel-next], [data-carousel-next-inline]");

    if (!items.length) return;

    const perDesktop = Number(root.getAttribute("data-per-page-desktop") || 6);
    const perTablet = Number(root.getAttribute("data-per-page-tablet") || 2);
    const perMobile = Number(root.getAttribute("data-per-page-mobile") || 1);

    let page = 0;

    function getPerPage() {
      const w = window.innerWidth;
      if (w < 720) return perMobile;
      if (w < 1060) return perTablet;
      return perDesktop;
    }

    function render({ animate = false } = {}) {
      const perPage = getPerPage();
      const totalPages = Math.max(1, Math.ceil(items.length / perPage));
      if (page >= totalPages) page = totalPages - 1;
      if (page < 0) page = 0;

      const start = page * perPage;
      const end = start + perPage;
      const visibleItems = [];

      items.forEach((el, idx) => {
        const show = idx >= start && idx < end;
        el.hidden = !show;
        if (show) visibleItems.push(el);
      });

      if (animate) {
        cascadeElements(visibleItems);
      }

      const hideControls = totalPages <= 1;
      if (controlsBar instanceof HTMLElement) controlsBar.hidden = hideControls;
      prevBtns.forEach((b) => {
        if (b instanceof HTMLButtonElement) b.hidden = hideControls;
      });
      nextBtns.forEach((b) => {
        if (b instanceof HTMLButtonElement) b.hidden = hideControls;
      });

      if (pipsHost && !hideControls) {
        const maxDots = 5;
        let indices = [];
        if (totalPages <= maxDots) {
          indices = Array.from({ length: totalPages }, (_, i) => i);
        } else {
          let first = Math.max(0, page - Math.floor(maxDots / 2));
          if (first + maxDots > totalPages) first = totalPages - maxDots;
          indices = Array.from({ length: maxDots }, (_, i) => first + i);
        }
        pipsHost.innerHTML = indices
          .map((idx) => {
            const active = idx === page;
            return `<button type="button" class="v2-carousel-pip${active ? " is-active" : ""}" data-pip-index="${idx}" aria-label="Page ${idx + 1} of ${totalPages}" aria-current="${active ? "true" : "false"}"></button>`;
          })
          .join("");
      }
    }

    prevBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const totalPages = Math.max(1, Math.ceil(items.length / getPerPage()));
        if (totalPages <= 1) return;
        page = (page - 1 + totalPages) % totalPages;
        render({ animate: true });
      });
    });

    nextBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const totalPages = Math.max(1, Math.ceil(items.length / getPerPage()));
        if (totalPages <= 1) return;
        page = (page + 1) % totalPages;
        render({ animate: true });
      });
    });

    pipsHost?.addEventListener("click", (e) => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      const pip = target.closest("[data-pip-index]");
      if (!pip) return;
      const nextPage = Number(pip.getAttribute("data-pip-index") || 0);
      if (nextPage === page) return;
      page = nextPage;
      render({ animate: true });
    });

    let touchStartX = 0;
    root.addEventListener(
      "touchstart",
      (e) => {
        touchStartX = e.changedTouches[0]?.screenX || 0;
      },
      { passive: true },
    );
    root.addEventListener(
      "touchend",
      (e) => {
        const dx = (e.changedTouches[0]?.screenX || 0) - touchStartX;
        if (Math.abs(dx) < 48) return;
        const totalPages = Math.max(1, Math.ceil(items.length / getPerPage()));
        if (totalPages <= 1) return;
        page = dx < 0 ? (page + 1) % totalPages : (page - 1 + totalPages) % totalPages;
        render({ animate: true });
      },
      { passive: true },
    );

    let resizeTimer = null;
    window.addEventListener(
      "resize",
      () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => render({ animate: false }), 100);
      },
      { passive: true },
    );

    render({ animate: false });
  });
}

function initFilterRoots() {
  document.querySelectorAll("[data-filter-root]").forEach((root) => {
    const searchInput = root.querySelector("[data-filter-search]");
    const clearBtn = root.querySelector("[data-filter-clear]");
    const pills = Array.from(root.querySelectorAll("[data-filter-pill]"));
    const emptyMsg = root.querySelector("[data-filter-empty]");

    let activeFilter = "all";
    let lastVisibleSet = null;

    function applyFilter({ animate = false, onlyIfChanged = false } = {}) {
      const items = Array.from(root.querySelectorAll("[data-filter-item]"));
      const q = searchInput instanceof HTMLInputElement ? searchInput.value.trim().toLowerCase() : "";
      if (clearBtn instanceof HTMLElement) {
        clearBtn.hidden = !q;
      }

      const shownItems = [];
      items.forEach((item) => {
        const tags = (item.getAttribute("data-filter-tags") || "all").split(/\s+/);
        const text = (item.getAttribute("data-filter-text") || item.textContent || "").toLowerCase();
        const matchTag = activeFilter === "all" || tags.includes(activeFilter);
        const matchQuery = !q || text.includes(q);
        const show = matchTag && matchQuery;
        item.hidden = !show;
        if (show) shownItems.push(item);
      });

      if (emptyMsg instanceof HTMLElement) {
        emptyMsg.hidden = shownItems.length > 0;
      }

      const changed =
        !lastVisibleSet ||
        lastVisibleSet.length !== shownItems.length ||
        shownItems.some((el, idx) => el !== lastVisibleSet[idx]);
      lastVisibleSet = shownItems;

      if (animate && (!onlyIfChanged || changed)) {
        cascadeElements(shownItems);
      }
    }

    function refreshCounts() {
      const items = Array.from(root.querySelectorAll("[data-filter-item]"));
      pills.forEach((pill) => {
        const key = pill.getAttribute("data-filter-pill") || "all";
        const countEl = pill.querySelector("[data-pill-count]");
        if (!countEl) return;
        const n =
          key === "all"
            ? items.length
            : items.filter((el) => (el.getAttribute("data-filter-tags") || "").split(/\s+/).includes(key)).length;
        countEl.textContent = `(${n})`;
        if (items.length > 0 && key !== "all") {
          pill.hidden = n === 0;
        }
      });
    }

    pills.forEach((pill) => {
      pill.addEventListener("click", () => {
        const nextFilter = pill.getAttribute("data-filter-pill") || "all";
        activeFilter = nextFilter;
        pills.forEach((p) => {
          const on = p === pill;
          p.classList.toggle("is-selected", on);
          p.setAttribute("aria-pressed", on ? "true" : "false");
        });
        applyFilter({ animate: true });
      });
    });

    if (searchInput instanceof HTMLInputElement) {
      searchInput.addEventListener("input", () => {
        applyFilter({ animate: true, onlyIfChanged: true });
      });
    }

    clearBtn?.addEventListener("click", () => {
      if (searchInput instanceof HTMLInputElement) {
        searchInput.value = "";
        searchInput.focus();
      }
      applyFilter({ animate: true });
    });

    root.addEventListener("ionrift:items-rendered", () => {
      refreshCounts();
      applyFilter({ animate: false });
    });

    refreshCounts();
    applyFilter({ animate: false });
  });
}

function initAccordionCascade() {
  let lastSummaryInteractAt = 0;

  document.addEventListener(
    "pointerdown",
    (e) => {
      if (e.target instanceof HTMLElement && e.target.closest("summary.shelf-module-summary")) {
        lastSummaryInteractAt = performance.now();
      }
    },
    { passive: true },
  );

  document.addEventListener("keydown", (e) => {
    if (
      (e.key === "Enter" || e.key === " ") &&
      e.target instanceof HTMLElement &&
      e.target.closest("summary.shelf-module-summary")
    ) {
      lastSummaryInteractAt = performance.now();
    }
  });

  document.addEventListener(
    "toggle",
    (e) => {
      const el = e.target;
      if (!(el instanceof HTMLDetailsElement) || !el.classList.contains("shelf-module-block")) return;
      if (!el.open) return;
      if (performance.now() - lastSummaryInteractAt > 450) return;
      const tiles = Array.from(el.querySelectorAll(".shelf-tile"));
      cascadeElements(tiles);
    },
    true,
  );
}

initMobileNav();
initCarousels();
initFilterRoots();
initAccordionCascade();
