const STORE_KEY = "x-bookmark-library-state-v1";
const LEGACY_STORE_KEY = "x-bookmark-cosmos-state-v1";
const PAGE_SIZE = 48;
const MENTORS = new Set(["featured_author", "codex_demo"]);

const THEME_LABELS = {
  All: "全部书签",
  featured_author: "重点作者 A",
  codex_demo: "重点作者 B",
  Codex与AI编程: "Codex 与 AI 编程",
  AI工具与内容: "AI 工具与内容",
  银行卡电话卡与身份资源: "银行卡/电话卡/身份资源",
  VPN与网络环境: "VPN 与网络环境",
  二级市场交易: "二级市场交易",
  一级链上与Meme: "一级链上与 Meme",
  空投套利与搬砖: "空投/套利/搬砖",
  副业与商业变现: "副业与商业变现",
  推特账号运营: "推特账号运营",
  项目研究与信息源: "项目研究与信息源",
  安全风控与防骗: "安全风控与防骗",
  软件效率与设备: "软件效率与设备",
  教程资源与方法论: "教程资源与方法论",
  宏观叙事与认知: "宏观叙事与认知",
  图片视频资料: "图片视频资料",
  待人工分类: "待人工分类",
  待分类: "待分类",
};

const state = {
  base: Array.isArray(window.BOOKMARKS_DATA) ? window.BOOKMARKS_DATA : [],
  custom: [],
  deleted: [],
  themeOverrides: {},
  query: "",
  theme: "All",
  visibleLimit: PAGE_SIZE,
  scrollTicking: false,
};

const $ = (id) => document.getElementById(id);

function loadState() {
  try {
    const saved =
      JSON.parse(localStorage.getItem(STORE_KEY) || "null") ||
      JSON.parse(localStorage.getItem(LEGACY_STORE_KEY) || "{}");
    state.custom = Array.isArray(saved.custom) ? saved.custom : [];
    state.deleted = Array.isArray(saved.deleted) ? saved.deleted : [];
    state.themeOverrides =
      saved.themeOverrides && typeof saved.themeOverrides === "object" ? saved.themeOverrides : {};
  } catch {
    state.custom = [];
    state.deleted = [];
    state.themeOverrides = {};
  }
}

function saveState() {
  localStorage.setItem(
    STORE_KEY,
    JSON.stringify({ custom: state.custom, deleted: state.deleted, themeOverrides: state.themeOverrides }),
  );
}

function allBookmarks() {
  const deleted = new Set(state.deleted);
  return [...state.custom, ...state.base]
    .filter((item) => !deleted.has(item.id))
    .map((item) => {
      const override = state.themeOverrides[item.id];
      return override ? { ...item, theme: override, manualTheme: true } : item;
    });
}

function themes() {
  const counts = new Map();
  for (const item of allBookmarks()) {
    const theme = item.theme || "待分类";
    counts.set(theme, (counts.get(theme) || 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => {
      const pin = ["featured_author", "codex_demo"];
      const pa = pin.indexOf(a[0]);
      const pb = pin.indexOf(b[0]);
      if (pa !== -1 || pb !== -1) return (pa === -1 ? 99 : pa) - (pb === -1 ? 99 : pb);
      return b[1] - a[1];
    })
    .map(([name, count]) => ({ name, count }));
}

function filteredBookmarks() {
  const query = state.query.trim().toLowerCase();
  return allBookmarks().filter((item) => {
    const themeOk = state.theme === "All" || item.theme === state.theme;
    if (!themeOk) return false;
    if (!query) return true;
    return [item.text, item.displayTitle, item.displayText, item.screenName, item.name, item.theme, item.note, ...(item.tags || [])]
      .join(" ")
      .toLowerCase()
      .includes(query);
  });
}

function fmtNumber(value) {
  const n = Number(value || 0);
  if (n >= 10000) return `${(n / 10000).toFixed(n >= 100000 ? 0 : 1)}万`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

function shortDate(value) {
  return String(value || "").replace(" +08:00", "").slice(0, 16);
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function thumbnail(item) {
  const media = item.media && item.media[0];
  return media ? media.thumbnail || media.original || "" : "";
}

function themeLabel(theme) {
  return THEME_LABELS[theme] || theme || "待分类";
}

function themeOptions() {
  const known = Object.keys(THEME_LABELS).filter((name) => name !== "All");
  const fromData = themes().map((theme) => theme.name);
  return [...new Set([...fromData, ...known])].filter(Boolean);
}

function mainTitle(item) {
  if (item.displayTitle) return item.displayTitle;
  const text = item.text || "";
  if (/^https?:\/\/t\.co\/\S+$/.test(text.trim()) && item.expandedUrl) return item.expandedUrl;
  return text;
}

function mainText(item) {
  if (item.displayText) return item.displayText;
  if (item.displayTitle && item.articleText) return item.articleText;
  const text = item.text || "";
  if (/^https?:\/\/t\.co\/\S+$/.test(text.trim())) return item.expandedUrl || text;
  return text;
}

function themeSelectHtml(item) {
  return `
    <label class="theme-editor">
      <span>主题</span>
      <select class="theme-select" data-id="${escapeHtml(item.id)}" aria-label="修改主题">
        ${themeOptions()
          .map((theme) => `<option value="${escapeHtml(theme)}"${theme === item.theme ? " selected" : ""}>${escapeHtml(themeLabel(theme))}</option>`)
          .join("")}
      </select>
    </label>`;
}

function renderFilters() {
  const opts = [{ name: "All", count: allBookmarks().length }, ...themes()];
  $("themeFilter").innerHTML = opts
    .map((theme) => `<option value="${escapeHtml(theme.name)}">${escapeHtml(themeLabel(theme.name))} (${theme.count})</option>`)
    .join("");
  $("themeFilter").value = state.theme;
  $("formTheme").innerHTML = themes()
    .map((theme) => `<option value="${escapeHtml(theme.name)}">${escapeHtml(themeLabel(theme.name))}</option>`)
    .join("");
}

function renderStats() {
  const all = allBookmarks();
  const visible = filteredBookmarks();
  $("totalCount").textContent = all.length;
  $("visibleCount").textContent = visible.length;
  $("mediaCount").textContent = all.filter((item) => item.flags?.hasMedia || thumbnail(item)).length;
  $("mentorCount").textContent = all.filter((item) => MENTORS.has(String(item.screenName || "").toLowerCase())).length;
}

function cardHtml(item, index = 0) {
  const image = thumbnail(item);
  const title = mainTitle(item);
  const body = mainText(item);
  return `
    <article class="bookmark-card" data-id="${escapeHtml(item.id)}">
      <header class="tweet-head">
        <img class="avatar" src="${escapeHtml(item.avatar || "")}" alt="" loading="lazy" decoding="async" />
        <div>
          <strong>${escapeHtml(item.name || item.screenName || "未知作者")}</strong>
          <span>@${escapeHtml(item.screenName || "unknown")} · ${escapeHtml(shortDate(item.createdAt))}</span>
        </div>
        <div class="theme-tools">
          <span class="theme-chip">${escapeHtml(themeLabel(item.theme || "待分类"))}${item.manualTheme ? " · 手动" : ""}</span>
          ${themeSelectHtml(item)}
        </div>
      </header>
      ${item.displayTitle ? `<h2 class="content-title">${escapeHtml(title)}</h2>` : ""}
      <p class="tweet-text">${escapeHtml(body)}</p>
      ${image ? `<img class="media-thumb" src="${escapeHtml(image)}" alt="" loading="${index < 12 ? "eager" : "lazy"}" decoding="async" />` : ""}
      <footer class="card-footer">
        <div class="metric-row">
          <span>♡ ${fmtNumber(item.metrics?.likes)}</span>
          <span>↻ ${fmtNumber(item.metrics?.retweets)}</span>
          <span>◇ ${fmtNumber(item.metrics?.bookmarks)}</span>
        </div>
        <div class="card-actions">
          <a class="mini-btn" href="${escapeHtml(item.url || "#")}" target="_blank" rel="noreferrer">查看原推文</a>
          <button class="mini-btn danger" type="button" data-action="delete" data-id="${escapeHtml(item.id)}">删除</button>
        </div>
      </footer>
    </article>`;
}

function loadMoreHtml(remaining) {
  if (!remaining) return "";
  const next = Math.min(PAGE_SIZE, remaining);
  return `<div class="load-more-wrap"><button id="loadMoreBtn" class="load-more-btn" type="button">加载更多 ${next} 条 / 剩余 ${remaining} 条</button></div>`;
}

function renderList() {
  const items = filteredBookmarks();
  const visibleItems = items.slice(0, state.visibleLimit);
  const remaining = Math.max(0, items.length - visibleItems.length);
  $("bookmarkList").innerHTML = items.length
    ? visibleItems.map((item, index) => cardHtml(item, index)).join("") + loadMoreHtml(remaining)
    : `<div class="bookmark-card"><p class="tweet-text">没有匹配的书签。</p></div>`;
  $("bookmarkList").querySelectorAll("button[data-action='delete']").forEach((button) => {
    button.addEventListener("click", () => deleteBookmark(button.dataset.id));
  });
  $("bookmarkList").querySelectorAll(".theme-select").forEach((select) => {
    select.addEventListener("change", () => changeBookmarkTheme(select.dataset.id, select.value));
  });
  const loadMore = $("loadMoreBtn");
  if (loadMore) loadMore.addEventListener("click", showMoreBookmarks);
}

function showMoreBookmarks() {
  state.visibleLimit += PAGE_SIZE;
  renderList();
}

function changeBookmarkTheme(id, theme) {
  const original = [...state.custom, ...state.base].find((item) => item.id === id);
  if (original && original.theme === theme) delete state.themeOverrides[id];
  else state.themeOverrides[id] = theme;
  saveState();
  render();
  toast("主题已更新。");
}

function deleteBookmark(id) {
  if (!state.deleted.includes(id)) state.deleted.push(id);
  saveState();
  render();
  toast("已删除。可在添加窗口里清空本地改动恢复。");
}

function toast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => $("toast").classList.remove("show"), 2300);
}

function render() {
  renderFilters();
  renderStats();
  renderList();
}

function wireEvents() {
  $("searchInput").addEventListener("input", (event) => {
    state.query = event.target.value;
    state.visibleLimit = PAGE_SIZE;
    render();
  });
  $("themeFilter").addEventListener("change", (event) => {
    state.theme = event.target.value;
    state.visibleLimit = PAGE_SIZE;
    render();
  });
  window.addEventListener("scroll", () => {
    if (state.scrollTicking) return;
    state.scrollTicking = true;
    requestAnimationFrame(() => {
      state.scrollTicking = false;
      if (window.innerHeight + window.scrollY < document.body.offsetHeight - 900) return;
      const total = filteredBookmarks().length;
      if (state.visibleLimit >= total) return;
      state.visibleLimit += PAGE_SIZE;
      renderList();
    });
  }, { passive: true });
  $("addBtn").addEventListener("click", () => $("modalBackdrop").classList.remove("hidden"));
  $("closeModalBtn").addEventListener("click", () => $("modalBackdrop").classList.add("hidden"));
  $("modalBackdrop").addEventListener("click", (event) => {
    if (event.target.id === "modalBackdrop") $("modalBackdrop").classList.add("hidden");
  });
  $("resetLocalBtn").addEventListener("click", () => {
    state.custom = [];
    state.deleted = [];
    state.themeOverrides = {};
    localStorage.removeItem(LEGACY_STORE_KEY);
    saveState();
    render();
    toast("已清空本地新增、删除和主题修改。");
  });
  $("bookmarkForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const handle = $("formHandle").value.trim().replace(/^@/, "");
    const now = new Date();
    state.custom.unshift({
      id: `local-${Date.now()}`,
      createdAt: now.toISOString().slice(0, 16).replace("T", " "),
      text: $("formText").value.trim(),
      screenName: handle,
      name: $("formName").value.trim() || handle,
      avatar: "",
      userId: "",
      url: $("formUrl").value.trim(),
      media: [],
      theme: $("formTheme").value || "待分类",
      quotedStatus: "",
      inReplyTo: "",
      metrics: { likes: 0, retweets: 0, bookmarks: 0, quotes: 0, replies: 0, views: 0 },
      flags: { favorited: false, retweeted: false, bookmarked: true, hasMedia: false },
      tags: [],
      note: $("formNote").value.trim(),
    });
    saveState();
    event.target.reset();
    $("modalBackdrop").classList.add("hidden");
    state.theme = "All";
    state.visibleLimit = PAGE_SIZE;
    render();
    toast("已添加到本地书签库。");
  });
}

loadState();
wireEvents();
render();
