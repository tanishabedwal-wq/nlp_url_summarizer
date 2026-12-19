const STORAGE_HISTORY_KEY = "tldr_summary_history_v1";
const STORAGE_THEME_KEY = "tldr_theme_v1";
const MAX_HISTORY = 5;

const form = document.getElementById("summarizeForm");
const urlInput = document.getElementById("urlInput");
const sentenceRange = document.getElementById("sentenceRange");
const sentenceValue = document.getElementById("sentenceValue");
const submitBtn = document.getElementById("submitBtn");
const btnLabel = submitBtn.querySelector(".btn-label");
const spinner = submitBtn.querySelector(".spinner");
const errorBox = document.getElementById("errorBox");

const resultCard = document.getElementById("resultCard");
const sourceLink = document.getElementById("sourceLink");
const articleTitle = document.getElementById("articleTitle");
const statReduction = document.getElementById("statReduction");
const statSaved = document.getElementById("statSaved");
const statSummaryWords = document.getElementById("statSummaryWords");
const statOriginalWords = document.getElementById("statOriginalWords");
const summaryParagraph = document.getElementById("summaryParagraph");
const summaryBullets = document.getElementById("summaryBullets");
const viewParagraphBtn = document.getElementById("viewParagraphBtn");
const viewBulletsBtn = document.getElementById("viewBulletsBtn");
const copyBtn = document.getElementById("copyBtn");
const clearBtn = document.getElementById("clearBtn");

const historySection = document.getElementById("historySection");
const historyList = document.getElementById("historyList");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");
const themeToggle = document.getElementById("themeToggle");

let currentResult = null;
let viewMode = "paragraph";

function initTheme() {
  const saved = localStorage.getItem(STORAGE_THEME_KEY);
  if (saved === "dark" || saved === "light") {
    document.documentElement.setAttribute("data-theme", saved);
  }
}

themeToggle.addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme");
  const next = current === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem(STORAGE_THEME_KEY, next);
});

sentenceRange.addEventListener("input", () => {
  sentenceValue.textContent = sentenceRange.value;
});

document.querySelectorAll(".chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    urlInput.value = chip.dataset.url;
    urlInput.focus();
  });
});

function setLoading(isLoading) {
  submitBtn.disabled = isLoading;
  urlInput.disabled = isLoading;
  sentenceRange.disabled = isLoading;
  btnLabel.textContent = isLoading ? "Summarizing..." : "Summarize";
  spinner.hidden = !isLoading;
}

function showError(message) {
  errorBox.textContent = message;
  errorBox.hidden = false;
}

function hideError() {
  errorBox.hidden = true;
  errorBox.textContent = "";
}

function formatReadTime(minutes) {
  if (!minutes || minutes < 1) {
    return "< 1 min";
  }
  return `${minutes} min`;
}

function applyViewMode() {
  const isParagraph = viewMode === "paragraph";
  summaryParagraph.hidden = !isParagraph;
  summaryBullets.hidden = isParagraph;
  viewParagraphBtn.classList.toggle("active", isParagraph);
  viewBulletsBtn.classList.toggle("active", !isParagraph);
}

viewParagraphBtn.addEventListener("click", () => {
  viewMode = "paragraph";
  applyViewMode();
});

viewBulletsBtn.addEventListener("click", () => {
  viewMode = "bullets";
  applyViewMode();
});

function renderResult(data) {
  currentResult = data;
  sourceLink.textContent = data.domain || data.url;
  sourceLink.href = data.url;
  articleTitle.textContent = data.title || data.domain || "Summary";

  statReduction.textContent = `${data.reduction_pct}%`;
  statSaved.textContent = formatReadTime(data.read_time_saved_min);
  statSummaryWords.textContent = data.summary_words.toLocaleString();
  statOriginalWords.textContent = data.original_words.toLocaleString();

  summaryParagraph.textContent = data.summary_text;
  summaryBullets.textContent = "";
  for (const sentence of data.summary) {
    const li = document.createElement("li");
    li.textContent = sentence;
    summaryBullets.appendChild(li);
  }

  copyBtn.textContent = "Copy";
  applyViewMode();
  resultCard.hidden = false;
}

copyBtn.addEventListener("click", async () => {
  if (!currentResult) return;
  const text =
    viewMode === "bullets"
      ? currentResult.summary.map((s) => `- ${s}`).join("\n")
      : currentResult.summary_text;
  try {
    await navigator.clipboard.writeText(text);
    copyBtn.textContent = "Copied!";
    setTimeout(() => {
      copyBtn.textContent = "Copy";
    }, 1800);
  } catch {
    showError("Could not copy automatically. Please select and copy the text.");
  }
});

clearBtn.addEventListener("click", () => {
  currentResult = null;
  resultCard.hidden = true;
  hideError();
});

function loadHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveHistory(items) {
  try {
    localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(items.slice(0, MAX_HISTORY)));
  } catch {
    // Ignore storage quota errors
  }
}

function addToHistory(data) {
  const existing = loadHistory().filter((item) => item.url !== data.url);
  existing.unshift(data);
  saveHistory(existing);
  renderHistory();
}

function renderHistory() {
  const items = loadHistory();
  historyList.textContent = "";
  if (items.length === 0) {
    historySection.hidden = true;
    return;
  }

  for (const item of items) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "history-item";

    const titleEl = document.createElement("span");
    titleEl.className = "history-item-title";
    titleEl.textContent = item.title || item.url;

    const metaEl = document.createElement("span");
    metaEl.className = "history-item-meta";
    metaEl.textContent = `${item.domain || ""} · ${item.summary.length} sent.`;

    btn.appendChild(titleEl);
    btn.appendChild(metaEl);
    btn.addEventListener("click", () => {
      hideError();
      urlInput.value = item.url;
      sentenceRange.value = String(item.summary.length);
      sentenceValue.textContent = sentenceRange.value;
      renderResult(item);
      resultCard.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    historyList.appendChild(btn);
  }
  historySection.hidden = false;
}

clearHistoryBtn.addEventListener("click", () => {
  localStorage.removeItem(STORAGE_HISTORY_KEY);
  renderHistory();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  hideError();

  const url = urlInput.value.trim();
  if (!url) {
    showError("Please enter an article URL.");
    urlInput.focus();
    return;
  }

  setLoading(true);
  try {
    const response = await fetch("/api/summarize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url,
        sentences: Number(sentenceRange.value),
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      showError(data.error || "Something went wrong while summarizing.");
      return;
    }
    renderResult(data);
    addToHistory(data);
    resultCard.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch {
    showError("Could not reach the local server. Make sure app.py is running.");
  } finally {
    setLoading(false);
  }
});

initTheme();
renderHistory();
