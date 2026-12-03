/**
 * Shared UI interactions for Ionrift Workshop v2:
 * 1. Mobile navigation drawer toggle
 * 2. Responsive paginated carousels ([data-carousel])
 * 3. Search input clear button + filter pill bars ([data-filter-root])
 */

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

    function render() {
      const perPage = getPerPage();
      const totalPages = Math.max(1, Math.ceil(items.length / perPage));
      if (page >= totalPages) page = totalPages - 1;
      if (page < 0) page = 0;

      const start = page * perPage;
      const end = start + perPage;

      items.forEach((el, idx) => {
        el.hidden = idx < start || idx >= end;
      });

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
        page = (page - 1 + totalPages) % totalPages;
        render();
      });
    });

    nextBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const totalPages = Math.max(1, Math.ceil(items.length / getPerPage()));
        page = (page + 1) % totalPages;
        render();
      });
    });

    pipsHost?.addEventListener("click", (e) => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      const pip = target.closest("[data-pip-index]");
      if (!pip) return;
      page = Number(pip.getAttribute("data-pip-index") || 0);
      render();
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
        render();
      },
      { passive: true },
    );

    let resizeTimer = null;
    window.addEventListener(
      "resize",
      () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(render, 100);
      },
      { passive: true },
    );

    render();
  });
}

function initFilterRoots() {
  document.querySelectorAll("[data-filter-root]").forEach((root) => {
    const searchInput = root.querySelector("[data-filter-search]");
    const clearBtn = root.querySelector("[data-filter-clear]");
    const pills = Array.from(root.querySelectorAll("[data-filter-pill]"));
    const emptyMsg = root.querySelector("[data-filter-empty]");

    let activeFilter = "all";

    function applyFilter() {
      const items = Array.from(root.querySelectorAll("[data-filter-item]"));
      const q = searchInput instanceof HTMLInputElement ? searchInput.value.trim().toLowerCase() : "";
      if (clearBtn instanceof HTMLElement) {
        clearBtn.hidden = !q;
      }

      let visible = 0;
      items.forEach((item) => {
        const tags = (item.getAttribute("data-filter-tags") || "all").split(/\s+/);
        const text = (item.getAttribute("data-filter-text") || item.textContent || "").toLowerCase();
        const matchTag = activeFilter === "all" || tags.includes(activeFilter);
        const matchQuery = !q || text.includes(q);
        const show = matchTag && matchQuery;
        item.hidden = !show;
        if (show) visible += 1;
      });

      if (emptyMsg instanceof HTMLElement) {
        emptyMsg.hidden = visible > 0;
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
        activeFilter = pill.getAttribute("data-filter-pill") || "all";
        pills.forEach((p) => {
          const on = p === pill;
          p.classList.toggle("is-selected", on);
          p.setAttribute("aria-pressed", on ? "true" : "false");
        });
        applyFilter();
      });
    });

    if (searchInput instanceof HTMLInputElement) {
      searchInput.addEventListener("input", applyFilter);
    }

    clearBtn?.addEventListener("click", () => {
      if (searchInput instanceof HTMLInputElement) {
        searchInput.value = "";
        searchInput.focus();
      }
      applyFilter();
    });

    root.addEventListener("ionrift:items-rendered", () => {
      refreshCounts();
      applyFilter();
    });

    refreshCounts();
    applyFilter();
  });
}

initMobileNav();
initCarousels();
initFilterRoots();
