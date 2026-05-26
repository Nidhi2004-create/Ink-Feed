    /* =========================
       API & App State
    ========================== */
    const API_KEY = "097d732d96004496b2f3216aef2e5bb1";
    const PAGE_SIZE = 8;

    const categories = [
      { label: "All", value: "all" },
      { label: "Technology", value: "technology" },
      { label: "Sports", value: "sports" },
      { label: "Business", value: "business" },
      { label: "Health", value: "health" },
      { label: "Science", value: "science" },
      { label: "Entertainment", value: "entertainment" }
    ];

    const categoryVisuals = {
      technology: { gradient: "linear-gradient(135deg,#667EEA,#764BA2)", emoji: "??" },
      sports: { gradient: "linear-gradient(135deg,#11998E,#38EF7D)", emoji: "??" },
      business: { gradient: "linear-gradient(135deg,#F093FB,#F5576C)", emoji: "??" },
      health: { gradient: "linear-gradient(135deg,#4FACFE,#00F2FE)", emoji: "??" },
      science: { gradient: "linear-gradient(135deg,#43E97B,#38F9D7)", emoji: "??" },
      entertainment: { gradient: "linear-gradient(135deg,#FA709A,#FEE140)", emoji: "??" },
      default: { gradient: "linear-gradient(135deg,#F59E0B,#EF4444)", emoji: "??" }
    };

    const state = {
      activeTab: "top",
      activeCategory: "all",
      query: "",
      page: 1,
      loading: false,
      hasMore: true,
      articles: [],
      savedMap: {}
    };

    /* =========================
       DOM References
    ========================== */
    const body = document.body;
    const categoryPills = document.getElementById("categoryPills");
    const heroWrap = document.getElementById("heroWrap");
    const gridWrap = document.getElementById("gridWrap");
    const loadMoreBtn = document.getElementById("loadMoreBtn");
    const searchInput = document.getElementById("searchInput");
    const themeToggle = document.getElementById("themeToggle");
    const savedCount = document.getElementById("savedCount");
    const savedContent = document.getElementById("savedContent");
    const topView = document.getElementById("topView");
    const savedView = document.getElementById("savedView");
    const tabButtons = [...document.querySelectorAll(".tab-btn")];

    /* =========================
       Utility Helpers
    ========================== */
    function debounce(fn, delay = 500) {
      let t;
      return (...args) => {
        clearTimeout(t);
        t = setTimeout(() => fn(...args), delay);
      };
    }

    function escapeHtml(str = "") {
      return String(str)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
    }

    function capitalize(value) {
      if (!value || value === "all") return "general";
      return value.charAt(0).toUpperCase() + value.slice(1);
    }

    function timeAgo(dateStr) {
      const then = new Date(dateStr).getTime();
      if (Number.isNaN(then)) return "just now";

      const diffSec = Math.max(0, Math.floor((Date.now() - then) / 1000));

      if (diffSec < 30) return "just now";
      if (diffSec < 60) return `${diffSec} seconds ago`;

      const mins = Math.floor(diffSec / 60);
      if (mins < 60) return mins === 1 ? "1 minute ago" : `${mins} minutes ago`;

      const hours = Math.floor(mins / 60);
      if (hours < 24) return hours === 1 ? "1 hour ago" : `${hours} hours ago`;

      const days = Math.floor(hours / 24);
      if (days < 30) return days === 1 ? "1 day ago" : `${days} days ago`;

      const months = Math.floor(days / 30);
      if (months < 12) return months === 1 ? "1 month ago" : `${months} months ago`;

      const years = Math.floor(months / 12);
      return years === 1 ? "1 year ago" : `${years} years ago`;
    }

    function getVisual(category) {
      return categoryVisuals[category] || categoryVisuals.default;
    }

    function normalizeArticle(article) {
      return {
        source: { name: article?.source?.name || "Unknown Source" },
        title: article?.title || "Untitled story",
        description: article?.description || "No description available yet.",
        url: article?.url || "#",
        urlToImage: article?.urlToImage || "",
        publishedAt: article?.publishedAt || new Date().toISOString(),
        content: article?.content || "",
        author: article?.author || "",
        category: article?.category || state.activeCategory
      };
    }

    function isSaved(article) {
      return Boolean(state.savedMap[article.url]);
    }

    /* =========================
       Storage (Bookmarks + Theme)
    ========================== */
    function saveBookmarks() {
      localStorage.setItem("inkfeed-bookmarks", JSON.stringify(Object.values(state.savedMap)));
    }

    function loadBookmarks() {
      try {
        const raw = localStorage.getItem("inkfeed-bookmarks");
        const list = raw ? JSON.parse(raw) : [];
        state.savedMap = {};
        list.forEach((item) => {
          if (item && item.url) state.savedMap[item.url] = item;
        });
      } catch {
        state.savedMap = {};
      }
      updateSavedCount();
    }

    function updateSavedCount() {
      savedCount.textContent = Object.keys(state.savedMap).length;
    }

    function toggleBookmark(article) {
      if (!article.url || article.url === "#") return;

      if (isSaved(article)) {
        delete state.savedMap[article.url];
      } else {
        state.savedMap[article.url] = article;
      }

      saveBookmarks();
      updateSavedCount();
      renderTopStories();
      if (state.activeTab === "saved") renderSavedStories();
    }

    function applyTheme(mode) {
      const isDark = mode === "dark";
      body.classList.toggle("dark", isDark);
      themeToggle.textContent = isDark ? "??" : "??";
      localStorage.setItem("inkfeed-theme", mode);
    }

    function initTheme() {
      const stored = localStorage.getItem("inkfeed-theme");
      applyTheme(stored === "dark" ? "dark" : "light");
    }

    /* =========================
       API Endpoint Builder
    ========================== */
    function buildEndpoint({ page = 1, query = "", category = "all" }) {
      const key = encodeURIComponent(API_KEY);

      if (query.trim()) {
        const q = encodeURIComponent(query.trim());
        return `https://newsapi.org/v2/everything?q=${q}&pageSize=${PAGE_SIZE}&page=${page}&sortBy=publishedAt&apiKey=${key}`;
      }

      if (category === "all") {
        return `https://newsapi.org/v2/top-headlines?country=in&pageSize=${PAGE_SIZE}&page=${page}&apiKey=${key}`;
      }

      return `https://newsapi.org/v2/top-headlines?country=in&category=${encodeURIComponent(category)}&pageSize=${PAGE_SIZE}&page=${page}&apiKey=${key}`;
    }

    function buildFallbackSearchEndpoint({ page = 1, category = "all" }) {
      const key = encodeURIComponent(API_KEY);
      const q = category === "all" ? "India" : `${category} India`;
      return `https://newsapi.org/v2/everything?q=${encodeURIComponent(q)}&pageSize=${PAGE_SIZE}&page=${page}&sortBy=publishedAt&apiKey=${key}`;
    }

    /* =========================
       Friendly Error Messages
    ========================== */
    function getFriendlyError(message = "", context = "default") {
      const lower = message.toLowerCase();

      if (!navigator.onLine) {
        return "You're offline. Check your connection 📡";
      }

      if (lower.includes("rate") || lower.includes("limit") || lower.includes("maximum")) {
        return "You've hit the API limit. Try again later 😅";
      }

      if (lower.includes("api key") || lower.includes("apikey")) {
        return "Invalid or missing NewsAPI key. Add your key in API_KEY.";
      }

      if (lower.includes("cors") || lower.includes("failed to fetch")) {
        return "Open this site on localhost (not file://) and try again.";
      }

      if (context === "empty-search") {
        return `No results found for "${escapeHtml(state.query)}" 😕`;
      }

      if (context === "empty-category") {
        return "No stories here yet. Try another category 👀";
      }

      return "Something went wrong while loading stories. Please try again.";
    }

    function getSetupError() {
      if (!API_KEY || API_KEY === "YOUR_API_KEY_HERE") {
        return "Add your NewsAPI key in API_KEY before loading stories.";
      }
      if (location.protocol === "file:") {
        return "NewsAPI free tier blocks file://. Run this on localhost.";
      }
      return "";
    }

    /* =========================
       UI Render: Categories
    ========================== */
    function renderCategoryPills() {
      categoryPills.innerHTML = categories
        .map((cat) => {
          const active = cat.value === state.activeCategory ? "active" : "";
          return `<button class="cat-pill ${active}" data-category="${cat.value}">${cat.label}</button>`;
        })
        .join("");
    }

    /* =========================
       UI Render: Skeletons
    ========================== */
    function renderSkeletons() {
      heroWrap.innerHTML = `
        <article class="card hero skeleton">
          <div class="media"></div>
          <div class="card-body">
            <div class="chip"></div>
            <div class="line w-80"></div>
            <div class="line w-60"></div>
            <div class="line w-40"></div>
          </div>
        </article>
      `;

      gridWrap.innerHTML = Array.from({ length: 4 })
        .map(
          () => `
          <article class="card news-card skeleton">
            <div class="media"></div>
            <div class="card-body">
              <div class="chip"></div>
              <div class="line w-80"></div>
              <div class="line w-60"></div>
            </div>
          </article>
        `
        )
        .join("");
    }

    /* =========================
       UI Render: Cards
    ========================== */
    function mediaTemplate(article) {
      const visual = getVisual(article.category || state.activeCategory);
      const fallback = `<div class="fallback" style="background:${visual.gradient};">${visual.emoji}</div>`;

      if (!article.urlToImage) {
        return `<div class="media">${fallback}</div>`;
      }

      return `
        <div class="media">
          <img src="${article.urlToImage}" alt="${escapeHtml(article.title)}" loading="lazy" />
        </div>
      `;
    }

    function cardTemplate(article, isHero = false) {
      const saved = isSaved(article);
      const source = escapeHtml(article.source?.name || "Unknown Source");
      const title = escapeHtml(article.title);
      const desc = escapeHtml(article.description || "No description available yet.");
      const when = escapeHtml(timeAgo(article.publishedAt));
      const categoryLabel = escapeHtml(capitalize(article.category || state.activeCategory));
      const wrapperClass = isHero ? "card hero" : "card news-card";

      return `
        <article class="${wrapperClass}">
          ${mediaTemplate(article)}
          <div class="card-body">
            <div class="meta">
              <span class="source-dot"></span>
              <span class="source-name">${source}</span>
              <span>•</span>
              <span>${when}</span>
            </div>

            <h2 class="title">${title}</h2>
            <p class="desc">${desc}</p>

            <div class="card-footer">
              <div class="left-footer">
                <a class="read-more" href="${article.url}" target="_blank" rel="noopener noreferrer">Read full story →</a>
                <span class="tag-pill">${categoryLabel}</span>
              </div>
              <button class="heart-btn ${saved ? "saved" : ""}" data-bookmark="${escapeHtml(article.url)}" aria-label="Toggle bookmark">${saved ? "❤️" : "🤍"}</button>
            </div>
          </div>
        </article>
      `;
    }

    function attachImageFallbacks(scope) {
      const imgs = scope.querySelectorAll("img");

      imgs.forEach((img) => {
        img.addEventListener(
          "error",
          () => {
            const card = img.closest(".card");
            const url = card?.querySelector(".heart-btn")?.dataset?.bookmark || "";
            const allArticles = [...state.articles, ...Object.values(state.savedMap)];
            const found = allArticles.find((a) => a.url === url) || { category: state.activeCategory };
            const visual = getVisual(found.category || state.activeCategory);

            const fallback = document.createElement("div");
            fallback.className = "fallback";
            fallback.style.background = visual.gradient;
            fallback.textContent = visual.emoji;

            const media = img.parentElement;
            media.innerHTML = "";
            media.appendChild(fallback);
          },
          { once: true }
        );
      });
    }

    /* =========================
       UI Render: Main Views
    ========================== */
    function renderTopStories() {
      if (!state.articles.length) {
        heroWrap.innerHTML = "";
        gridWrap.innerHTML = `<div class="message-card">${getFriendlyError("", state.query ? "empty-search" : "empty-category")}</div>`;
        return;
      }

      const [hero, ...rest] = state.articles;
      heroWrap.innerHTML = cardTemplate(hero, true);
      gridWrap.innerHTML = rest.map((item) => cardTemplate(item, false)).join("");

      attachImageFallbacks(heroWrap);
      attachImageFallbacks(gridWrap);
    }

    function renderSavedStories() {
      const savedList = Object.values(state.savedMap);

      if (!savedList.length) {
        savedContent.innerHTML = `
          <div class="message-card">
            <div class="empty-big">🤍</div>
            <div style="font-weight:700; color:var(--text); margin-bottom:6px;">Nothing saved yet</div>
            <div>Bookmark stories using the heart icon to see them here.</div>
          </div>
        `;
        return;
      }

      const [hero, ...rest] = savedList;
      savedContent.innerHTML = `
        <div class="section-label">✦ Saved highlight</div>
        ${cardTemplate(hero, true)}
        <div class="section-label" style="margin-top:18px;">✦ Saved stories</div>
        <div class="grid">${rest.map((item) => cardTemplate(item, false)).join("")}</div>
      `;

      attachImageFallbacks(savedContent);
    }

    function setActiveTab(tab) {
      state.activeTab = tab;

      tabButtons.forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.tab === tab);
      });

      topView.classList.toggle("active", tab === "top");
      savedView.classList.toggle("active", tab === "saved");

      if (tab === "saved") {
        renderSavedStories();
      }

      loadMoreBtn.style.display = tab === "top" && state.hasMore ? "block" : "none";
    }

    /* =========================
       Data Fetching
    ========================== */
    async function fetchNews({ reset = false } = {}) {
      if (state.loading) return;
      state.loading = true;

      if (reset) {
        state.page = 1;
        state.hasMore = true;
        state.articles = [];
        renderSkeletons();
      }

      loadMoreBtn.classList.add("loading");
      loadMoreBtn.textContent = "Loading...";

      const endpoint = buildEndpoint({
        page: state.page,
        query: state.query,
        category: state.activeCategory
      });

      const setupError = getSetupError();
      if (setupError) {
        heroWrap.innerHTML = "";
        gridWrap.innerHTML = `<div class="message-card">${setupError}</div>`;
        state.hasMore = false;
        state.loading = false;
        loadMoreBtn.classList.remove("loading");
        loadMoreBtn.textContent = "Load more stories ↓";
        loadMoreBtn.style.display = "none";
        return;
      }

      try {
        const response = await fetch(endpoint);
        const data = await response.json();

        if (!response.ok || data.status === "error") {
          throw new Error(data.message || "Unable to fetch stories");
        }

        let incoming = Array.isArray(data.articles)
          ? data.articles.map((article) => normalizeArticle({ ...article, category: state.activeCategory }))
          : [];

        if (!state.query && incoming.length === 0) {
          const fallbackEndpoint = buildFallbackSearchEndpoint({
            page: state.page,
            category: state.activeCategory
          });
          const fallbackResponse = await fetch(fallbackEndpoint);
          const fallbackData = await fallbackResponse.json();

          if (fallbackResponse.ok && fallbackData.status !== "error") {
            incoming = Array.isArray(fallbackData.articles)
              ? fallbackData.articles.map((article) =>
                  normalizeArticle({ ...article, category: state.activeCategory })
                )
              : [];
          }
        }

        if (reset) {
          state.articles = incoming;
        } else {
          state.articles = [...state.articles, ...incoming];
        }

        if (incoming.length < PAGE_SIZE) {
          state.hasMore = false;
        }

        renderTopStories();

        if (!state.articles.length) {
          gridWrap.innerHTML = `<div class="message-card">${getFriendlyError("", state.query ? "empty-search" : "empty-category")}</div>`;
        }
      } catch (error) {
        heroWrap.innerHTML = "";
        gridWrap.innerHTML = `<div class="message-card">${getFriendlyError(error.message)}</div>`;
        state.hasMore = false;
      } finally {
        state.loading = false;
        loadMoreBtn.classList.remove("loading");
        loadMoreBtn.textContent = "Load more stories ↓";
        loadMoreBtn.style.display = state.activeTab === "top" && state.hasMore ? "block" : "none";
      }
    }

    /* =========================
       Events
    ========================== */
    categoryPills.addEventListener("click", (event) => {
      const btn = event.target.closest(".cat-pill");
      if (!btn) return;

      const category = btn.dataset.category;
      if (!category || category === state.activeCategory) return;

      state.activeCategory = category;
      state.query = "";
      searchInput.value = "";
      renderCategoryPills();
      fetchNews({ reset: true });
    });

    loadMoreBtn.addEventListener("click", () => {
      if (state.loading || !state.hasMore) return;
      state.page += 1;
      fetchNews({ reset: false });
    });

    document.addEventListener("click", (event) => {
      const heart = event.target.closest(".heart-btn");
      if (!heart) return;

      const url = heart.dataset.bookmark;
      const allArticles = [...state.articles, ...Object.values(state.savedMap)];
      const article = allArticles.find((item) => item.url === url);
      if (article) toggleBookmark(article);
    });

    tabButtons.forEach((button) => {
      button.addEventListener("click", () => setActiveTab(button.dataset.tab));
    });

    themeToggle.addEventListener("click", () => {
      const next = body.classList.contains("dark") ? "light" : "dark";
      applyTheme(next);
    });

    const handleSearch = debounce(() => {
      state.query = searchInput.value.trim();
      state.page = 1;
      state.hasMore = true;
      fetchNews({ reset: true });
    }, 500);

    searchInput.addEventListener("input", handleSearch);

    window.addEventListener("online", () => {
      if (state.activeTab === "top") fetchNews({ reset: true });
    });

    /* =========================
       App Init
    ========================== */
    function init() {
      initTheme();
      loadBookmarks();
      renderCategoryPills();
      fetchNews({ reset: true });
    }

    init();
  
