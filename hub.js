/* =========================================================================
 * Rahul's Resource Hub — Catalog & Filter Logic
 * To add a new guide later, append one entry to RESOURCES below.
 * Each guide page lives in its own folder (e.g. ./my-guide/index.html).
 * ========================================================================= */
const PROFILE = {
  name: "Rahul Jha",
  handle: "@rahul_3rj",
  role: "FULL-STACK & UI/UX DEVELOPER",
  location: "India",
  bio: "Full-Stack Developer | MERN & UI/UX Specialist | Building Scalable Web Experiences — React, Node, MongoDB, PostgreSQL & visual developer guides.",
  stack: ["React", "Node.js", "MongoDB", "PostgreSQL", "UI/UX"],
  xUrl: "https://x.com/rahul_3rj",
  githubUrl: "https://github.com/rahul3rj",
  avatar: "./assets/avatar.jpg",
};

const RESOURCES = [
  {
    id: "20-ai-concepts",
    title: "20 Essential AI Concepts",
    subtitle: "A Practical Field Guide",
    slug: "/20-ai-concepts",
    href: "./20-ai-concepts/",
    category: "AI & ML",
    pages: 23,
    size: "3.6 MB",
    theme: "warm",
    coverType: "ai-book",
    coverImg: "./assets/tiger.png",
    coverAlt: "Tiger illustration on 20 Essential AI Concepts",
    topics: ["Foundations & RAG", "Fine-Tuning", "Agents", "Inference & Safety"],
    summary:
      "Clear visual diagrams, practical trade-offs, and 60+ curated links in one concise, printable field guide.",
    ctaLabel: "Get Free PDF",
  },
  {
    id: "blood-lang",
    title: "Blood — The Language Reference",
    subtitle: "25-Chapter Visual Docs",
    slug: "/blood-lang",
    href: "./blood-lang/",
    category: "Systems & Languages",
    pages: 27,
    size: "4.6 MB",
    theme: "crimson",
    coverType: "poster",
    coverImg: "./assets/blood-cover.png",
    coverAlt: "Cover artwork for Blood — The Language Reference",
    topics: ["Zero-GC Ownership", "Typed Effects", "Native GPU UI", "Wasm & Verify"],
    summary:
      "25-chapter visual reference for the Blood language: 16 ownership rules, structured concurrency, HTTP/SQL, FFI, and compiler internals.",
    ctaLabel: "Get Free PDF",
  },
];

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderCoverPreview(item) {
  if (item.coverType === "ai-book") {
    return `
      <div class="mini-book mini-book-warm" aria-hidden="true">
        <div class="mini-book-edge"></div>
        <div class="mini-ai-cover">
          <div class="mini-ai-t1">20 Essential</div>
          <div class="mini-ai-t2">AI Concepts</div>
          <div class="mini-ai-sub">A Practical Field Guide</div>
          <div class="mini-ai-dark"></div>
          <img class="mini-ai-img" src="${escapeHtml(item.coverImg)}" alt="${escapeHtml(item.coverAlt)}" />
        </div>
      </div>
    `;
  }

  return `
    <div class="mini-book mini-book-crimson" aria-hidden="true">
      <div class="mini-book-edge mini-edge-dark"></div>
      <div class="mini-poster-cover">
        <img class="mini-poster-img" src="${escapeHtml(item.coverImg)}" alt="${escapeHtml(item.coverAlt)}" />
      </div>
    </div>
  `;
}

function renderGuideCard(item) {
  const isCrimson = item.theme === "crimson";
  const topicsHtml = item.topics
    .map((topic) => `<span class="topic-chip">${escapeHtml(topic)}</span>`)
    .join("");

  return `
    <article class="guide-card ${isCrimson ? "is-crimson" : "is-warm"}">
      <a class="guide-stage" href="${escapeHtml(item.href)}" tabindex="-1" aria-hidden="true">
        <span class="stage-route">${escapeHtml(item.slug)}</span>
        ${renderCoverPreview(item)}
      </a>

      <div class="guide-body">
        <div class="guide-meta-top">
          <span class="guide-cat">${escapeHtml(item.category)}</span>
          <span class="guide-specs">${item.pages} pages &nbsp;·&nbsp; ${escapeHtml(item.size)}</span>
        </div>

        <h3 class="guide-title">
          <a href="${escapeHtml(item.href)}">${escapeHtml(item.title)}</a>
        </h3>

        <p class="guide-summary">${escapeHtml(item.summary)}</p>

        <div class="guide-topics">${topicsHtml}</div>

        <div class="guide-actions">
          <a class="guide-cta" href="${escapeHtml(item.href)}">
            <span>${escapeHtml(item.ctaLabel)}</span>
            <span class="cta-arrow" aria-hidden="true">→</span>
          </a>
          <span class="guide-path">${escapeHtml(item.slug)}</span>
        </div>
      </div>
    </article>
  `;
}

function hydrateHub() {
  const totalPages = RESOURCES.reduce((sum, item) => sum + item.pages, 0);
  const statGuides = document.getElementById("statGuides");
  const statPages = document.getElementById("statPages");
  const guideCountLabel = document.getElementById("guideCountLabel");
  const filterRow = document.getElementById("filterRow");
  const guidesGrid = document.getElementById("guidesGrid");

  if (statGuides) statGuides.textContent = String(RESOURCES.length);
  if (statPages) statPages.textContent = String(totalPages);

  const categories = ["All", ...new Set(RESOURCES.map((item) => item.category))];
  let activeCategory = "All";

  function updateGrid() {
    const filtered =
      activeCategory === "All"
        ? RESOURCES
        : RESOURCES.filter((item) => item.category === activeCategory);

    if (guidesGrid) {
      guidesGrid.innerHTML = filtered.map(renderGuideCard).join("");
    }
    if (guideCountLabel) {
      const noun = filtered.length === 1 ? "guide" : "guides";
      guideCountLabel.textContent = `Showing ${filtered.length} ${noun}`;
    }
    if (filterRow) {
      filterRow.querySelectorAll(".filter-pill").forEach((btn) => {
        const isSelected = btn.getAttribute("data-category") === activeCategory;
        btn.classList.toggle("is-active", isSelected);
        btn.setAttribute("aria-pressed", String(isSelected));
      });
    }
  }

  if (filterRow) {
    filterRow.innerHTML = categories
      .map((category) => {
        const isActive = category === activeCategory;
        return `<button type="button" class="filter-pill${isActive ? " is-active" : ""}" data-category="${escapeHtml(category)}" aria-pressed="${isActive}">${escapeHtml(category)}</button>`;
      })
      .join("");

    filterRow.addEventListener("click", (event) => {
      const btn = event.target.closest(".filter-pill");
      if (!btn) return;
      const next = btn.getAttribute("data-category");
      if (!next || next === activeCategory) return;
      activeCategory = next;
      updateGrid();
    });
  }

  updateGrid();
}

hydrateHub();
