(() => {
  "use strict";

  const DATA_URL = "/data/processed/documents.json";
  const FILTERS_URL = "/data/processed/filters.json";
  const MANIFEST_URL = "/data/processed/manifest.json";
  const PAGE_SIZE = 12;

  const state = {
    documents: [],
    filters: {},
    manifest: null,
    filtered: [],
    page: 1,
    activeTag: "",
    loaded: false
  };

  const elements = {};
  const byId = (id) => document.getElementById(id);

  function cacheElements() {
    [
      "languageFilter", "segmentFilter", "categoryFilter", "formatFilter", "statusFilter",
      "sortFilter", "searchInput", "documentGrid", "loadingState", "errorState",
      "emptyState", "resultDescription", "activeFilters", "statTotal", "statReady",
      "statTopics", "statAttention", "lastUpdated", "paginationRow", "paginationInfo",
      "previousPage", "nextPage", "refreshButton", "retryLoadButton", "clearFilters",
      "emptyClearButton", "mobileFilterToggle", "filters-heading", "documentDialog",
      "detailTitle", "detailKicker", "detailBody", "closeDialog"
    ].forEach((id) => { elements[id] = byId(id); });
  }

  function createElement(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function safeArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function formatBytes(bytes) {
    const value = Number(bytes);
    if (!Number.isFinite(value) || value < 0) return "Unknown size";
    if (value < 1024) return `${value} B`;
    if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
    if (value < 1024 * 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`;
    return `${(value / (1024 * 1024 * 1024)).toFixed(1)} GB`;
  }

  function formatDate(value) {
    if (!value) return "Unknown";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleString();
  }

  function humanise(value) {
    return String(value || "")
      .replaceAll("_", " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase());
  }

  function getCategoryLabel(categoryId, document) {
    const found = safeArray(state.filters.categories).find((item) => item.id === categoryId);
    if (!found) return humanise(categoryId);
    if (document && document.language === "CS" && found.label_cs) return found.label_cs;
    return found.label || humanise(categoryId);
  }

  function getSegmentLabel(segmentId, document) {
    const found = safeArray(state.filters.segments).find((item) => item.id === segmentId);
    if (!found) return humanise(segmentId);
    if (document && document.language === "CS" && found.label_cs) return found.label_cs;
    return found.label || humanise(segmentId);
  }

  function addOptions(select, items, allLabel) {
    const currentValue = select.value;
    select.replaceChildren(new Option(allLabel, ""));
    safeArray(items).forEach((item) => {
      const option = new Option(`${item.label || humanise(item.id)} (${item.count ?? 0})`, item.id);
      select.add(option);
    });
    if ([...select.options].some((option) => option.value === currentValue)) select.value = currentValue;
  }

  async function fetchJson(url) {
    const response = await fetch(`${url}?v=${Date.now()}`, { cache: "no-store" });
    if (response.status === 401) {
      window.location.href = "/web/";  // log in on the journey page first
      throw new Error("Login required");
    }
    if (!response.ok) throw new Error(`${url} returned HTTP ${response.status}`);
    return response.json();
  }

  async function loadData() {
    showLoading(true);
    elements.errorState.hidden = true;
    try {
      const [documentsPayload, filtersPayload, manifestPayload] = await Promise.all([
        fetchJson(DATA_URL), fetchJson(FILTERS_URL), fetchJson(MANIFEST_URL).catch(() => null)
      ]);
      const documents = documentsPayload && documentsPayload.documents;
      if (!Array.isArray(documents)) throw new Error("documents.json does not contain a documents array.");

      state.documents = documents;
      state.filters = filtersPayload || {};
      state.manifest = manifestPayload;
      state.loaded = true;
      populateFilters();
      updateStats();
      elements.lastUpdated.textContent = `Index generated ${formatDate(documentsPayload.generated_at)}`;
      state.page = 1;
      applyFilters();
      showLoading(false);
    } catch (error) {
      console.error("Could not load Leader Hub data:", error);
      showLoading(false);
      elements.errorState.hidden = false;
      elements.documentGrid.replaceChildren();
      elements.paginationRow.hidden = true;
      elements.resultDescription.textContent = "The processed index is unavailable.";
    }
  }

  function showLoading(show) {
    elements.loadingState.hidden = !show;
    if (show) {
      elements.errorState.hidden = true;
      elements.emptyState.hidden = true;
      elements.documentGrid.replaceChildren();
      elements.paginationRow.hidden = true;
    }
  }

  function populateFilters() {
    addOptions(elements.languageFilter, state.filters.languages, "All languages");
    addOptions(elements.segmentFilter, state.filters.segments, "All areas");
    addOptions(elements.categoryFilter, state.filters.categories, "All topics");
    addOptions(elements.formatFilter, state.filters.file_formats, "All formats");
  }

  function updateStats() {
    const documents = state.documents;
    const ready = documents.filter((document) => document.processing_status === "processed").length;
    const attention = documents.filter((document) => document.processing_status !== "processed").length;
    const topics = new Set(documents.flatMap((document) => safeArray(document.categories)));
    elements.statTotal.textContent = documents.length.toLocaleString();
    elements.statReady.textContent = ready.toLocaleString();
    elements.statTopics.textContent = topics.size.toLocaleString();
    elements.statAttention.textContent = attention.toLocaleString();
  }

  function selectedFilters() {
    return {
      query: elements.searchInput.value.trim().toLocaleLowerCase(),
      language: elements.languageFilter.value,
      segment: elements.segmentFilter.value,
      category: elements.categoryFilter.value,
      format: elements.formatFilter.value,
      status: elements.statusFilter.value,
      tag: state.activeTag
    };
  }

  function documentMatches(document, filters) {
    const languages = safeArray(document.languages);
    const tags = safeArray(document.tags);
    const categories = safeArray(document.categories);
    const segments = safeArray(document.segments);

    if (filters.language && document.language !== filters.language && !languages.includes(filters.language) && !tags.includes(filters.language)) return false;
    if (filters.segment && !segments.includes(filters.segment)) return false;
    if (filters.category && !categories.includes(filters.category)) return false;
    if (filters.format && document.file_format !== filters.format) return false;
    if (filters.status && document.processing_status !== filters.status) return false;
    if (filters.tag && !tags.includes(filters.tag)) return false;

    if (filters.query) {
      const searchable = [
        document.title,
        document.summary,
        document.content,
        document.source && document.source.filename,
        document.source && document.source.relative_path,
        document.file_format,
        document.language,
        ...languages,
        ...categories,
        ...segments,
        ...tags,
        ...Object.values(document.matched_keywords || {}).flat()
      ].filter(Boolean).join(" ").toLocaleLowerCase();
      if (!searchable.includes(filters.query)) return false;
    }
    return true;
  }

  function sortDocuments(documents) {
    const mode = elements.sortFilter.value;
    const sorted = [...documents];
    if (mode === "format") {
      sorted.sort((a, b) => String(a.file_format).localeCompare(String(b.file_format)) || String(a.title).localeCompare(String(b.title)));
    } else if (mode === "review") {
      const rank = { needs_attention: 0, needs_review: 1, processed: 2 };
      sorted.sort((a, b) => (rank[a.processing_status] ?? 3) - (rank[b.processing_status] ?? 3) || String(a.title).localeCompare(String(b.title)));
    } else {
      sorted.sort((a, b) => String(a.title || "").localeCompare(String(b.title || ""), undefined, { sensitivity: "base" }));
    }
    return sorted;
  }

  function applyFilters() {
    const filters = selectedFilters();
    state.filtered = sortDocuments(state.documents.filter((document) => documentMatches(document, filters)));
    state.page = Math.min(state.page, Math.max(1, Math.ceil(state.filtered.length / PAGE_SIZE)));
    renderActiveFilters(filters);
    renderDocuments();
  }

  function renderActiveFilters(filters) {
    elements.activeFilters.replaceChildren();
    const selected = [
      [filters.language, `Language: ${filters.language}`, () => { elements.languageFilter.value = ""; }],
      [filters.segment, `Area: ${getSegmentLabel(filters.segment)}`, () => { elements.segmentFilter.value = ""; }],
      [filters.category, `Topic: ${getCategoryLabel(filters.category)}`, () => { elements.categoryFilter.value = ""; }],
      [filters.format, `Format: ${filters.format}`, () => { elements.formatFilter.value = ""; }],
      [filters.status, `Status: ${humanise(filters.status)}`, () => { elements.statusFilter.value = ""; }],
      [filters.tag, `Tag: ${filters.tag}`, () => { state.activeTag = ""; }]
    ];
    selected.forEach(([value, label, clear]) => {
      if (!value) return;
      const chip = createElement("button", "active-filter", `${label} ×`);
      chip.type = "button";
      chip.addEventListener("click", () => { clear(); state.page = 1; applyFilters(); });
      elements.activeFilters.append(chip);
    });
  }

  function statusLabel(status) {
    return ({ processed: "Ready", needs_review: "Needs review", needs_attention: "Needs attention" })[status] || humanise(status || "Unknown status");
  }

  function shortFormat(format) {
    return String(format || "FILE").toUpperCase().replace("DOCX", "WORD").replace("PPTX", "SLIDES").replace("XLSX", "EXCEL");
  }

  function createCard(document) {
    const card = createElement("article", "document-card");
    const top = createElement("div", "card-topline");
    const kind = createElement("span", "file-kind");
    kind.append(createElement("span", "file-kind-mark", shortFormat(document.file_format).slice(0, 5)));
    kind.append(createElement("span", "", document.file_type || "RESOURCE"));
    const status = createElement("span", `status-pill status-${document.processing_status || "needs_attention"}`, statusLabel(document.processing_status));
    top.append(kind, status);

    const source = document.source || {};
    const title = createElement("h3", "", document.title || source.filename || "Untitled resource");
    const sourcePath = source.relative_path || source.filename || "Source path unavailable";
    const path = createElement("p", "card-path", sourcePath);
    path.title = sourcePath;

    // A resource is listed even when text extraction or transcription failed.
    const fallback = document.content
      ? String(document.content).trim().slice(0, 190)
      : "Original file available. Text preview has not been generated for this resource.";
    const summary = createElement("p", "card-summary", document.summary || fallback);

    const categories = createElement("div", "card-categories");
    safeArray(document.categories).slice(0, 3).forEach((categoryId) => {
      categories.append(createElement("span", "category-chip", getCategoryLabel(categoryId, document)));
    });
    if (!categories.childElementCount) categories.append(createElement("span", "category-chip category-chip-muted", "Not categorised yet"));

    const footer = createElement("div", "card-footer");
    const language = safeArray(document.languages).length
      ? safeArray(document.languages).join(" + ")
      : (document.language || "Language unknown");
    footer.append(createElement("span", "card-language", `${language} · ${formatBytes(source.size_bytes)}`));

    const actions = createElement("div", "card-actions");
    const rawUrl = makeRawFileUrl(document);
    if (rawUrl) {
      const openFile = createElement("a", "card-open-button", "Open file ↗");
      openFile.href = rawUrl;
      openFile.target = "_blank";
      openFile.rel = "noopener noreferrer";
      actions.append(openFile);
    }
    const details = createElement("button", "details-button", "Details");
    details.type = "button";
    details.addEventListener("click", () => openDetails(document));
    actions.append(details);

    footer.append(actions);
    card.append(top, title, path, summary, categories, footer);
    return card;
  }

  function renderDocuments() {
    elements.documentGrid.replaceChildren();
    const total = state.filtered.length;
    const start = (state.page - 1) * PAGE_SIZE;
    const visible = state.filtered.slice(start, start + PAGE_SIZE);
    elements.emptyState.hidden = total !== 0;
    elements.documentGrid.hidden = total === 0;
    elements.paginationRow.hidden = total <= PAGE_SIZE;
    elements.resultDescription.textContent = `${total.toLocaleString()} resource${total === 1 ? "" : "s"} found`;

    visible.forEach((document) => elements.documentGrid.append(createCard(document)));
    elements.paginationInfo.textContent = `Showing ${start + 1}–${Math.min(start + PAGE_SIZE, total)} of ${total}`;
    elements.previousPage.disabled = state.page <= 1;
    elements.nextPage.disabled = start + PAGE_SIZE >= total;
  }

  function addDetailSection(container, heading, body, className = "") {
    const section = createElement("section", `detail-section ${className}`.trim());
    section.append(createElement("h3", "", heading));
    if (body instanceof Node) section.append(body);
    else section.append(createElement("p", "", body || "Not available."));
    container.append(section);
  }

  function makeRawFileUrl(document) {
    // Raw files are served by the app server at /media/<document id> (login required).
    if (document.media_url) return document.media_url;
    return /^doc_[0-9a-f]{16}$/.test(String(document.id || "")) ? `/media/${document.id}` : "";
  }

  function getFileExtension(document) {
    const source = document.source || {};
    const fromSource = String(source.extension || "").toLowerCase().replace(/^\./, "");
    if (fromSource) return fromSource;
    const filename = String(source.filename || source.relative_path || "");
    return filename.includes(".") ? filename.split(".").pop().toLowerCase() : String(document.file_format || "").toLowerCase();
  }

  function createOriginalPreview(document, rawUrl) {
    const extension = getFileExtension(document);
    const preview = createElement("div", "original-preview");
    let mediaElement = null;

    if (extension === "pdf") {
      mediaElement = createElement("iframe", "original-preview-frame");
      mediaElement.src = rawUrl;
      mediaElement.title = document.title || "PDF preview";
      mediaElement.loading = "lazy";
    } else if (["mp4", "webm", "mov", "m4v"].includes(extension)) {
      mediaElement = createElement("video", "original-preview-media");
      mediaElement.controls = true;
      mediaElement.preload = "metadata";
      mediaElement.playsInline = true;
      mediaElement.src = rawUrl;
    } else if (["wav", "mp3", "m4a", "ogg", "flac", "aac"].includes(extension)) {
      mediaElement = createElement("audio", "original-preview-audio");
      mediaElement.controls = true;
      mediaElement.preload = "metadata";
      mediaElement.src = rawUrl;
    } else if (["png", "jpg", "jpeg", "gif", "webp", "svg"].includes(extension)) {
      mediaElement = createElement("img", "original-preview-image");
      mediaElement.src = rawUrl;
      mediaElement.alt = document.title || "Original resource";
    }

    if (mediaElement) {
      preview.append(mediaElement);
      return preview;
    }

    const note = createElement("p", "preview-unavailable",
      "This file format does not have an in-browser preview here. You can still open or download the original file.");
    preview.append(note);
    return preview;
  }

  function openDetails(document) {
    const source = document.source || {};
    elements.detailTitle.textContent = document.title || source.filename || "Untitled resource";
    elements.detailKicker.textContent = `${document.file_format || "FILE"} RESOURCE`;
    elements.detailBody.replaceChildren();

    const meta = createElement("div", "detail-meta");
    [document.file_format, document.file_type, document.language, statusLabel(document.processing_status)].filter(Boolean)
      .forEach((value) => meta.append(createElement("span", "detail-badge", value)));
    elements.detailBody.append(meta);

    addDetailSection(elements.detailBody, "Summary", document.summary || "No summary is available. The original file can still be opened below.");

    const categories = safeArray(document.categories).map((id) => getCategoryLabel(id, document)).join(" · ");
    addDetailSection(elements.detailBody, "Topics", categories || "Not categorised yet");
    const segments = safeArray(document.segments).map((id) => getSegmentLabel(id, document)).join(" · ");
    addDetailSection(elements.detailBody, "Areas", segments || "Not assigned to an area yet");
    addDetailSection(elements.detailBody, "Tags", safeArray(document.tags).join(" · ") || "No tags assigned");

    const rawUrl = makeRawFileUrl(document);
    if (rawUrl) {
      addDetailSection(elements.detailBody, "Original file", createOriginalPreview(document, rawUrl));
    }

    if (document.content && String(document.content).trim()) {
      const content = createElement("pre", "content-preview", document.content);
      addDetailSection(elements.detailBody, "Extracted text", content);
    } else {
      const extractionNote = createElement("div", "preview-unavailable",
        "Text extraction or transcription is not available for this file. This does not affect access to the original resource.");
      addDetailSection(elements.detailBody, "Text extraction", extractionNote);
    }

    if (document.review_required || safeArray(document.warnings).length) {
      const warnings = createElement("div", "warning-box");
      const warningLines = [];
      if (document.review_required) warningLines.push("This document is flagged for classification review.");
      warningLines.push(...safeArray(document.warnings));
      warnings.textContent = warningLines.join("\n");
      addDetailSection(elements.detailBody, "Review notes", warnings);
    }

    const sourceInfo = `${source.relative_path || source.filename || "Unknown path"}\n${formatBytes(source.size_bytes)}${source.sha256 ? ` · SHA-256 ${source.sha256.slice(0, 12)}…` : ""}`;
    addDetailSection(elements.detailBody, "File information", sourceInfo);

    const actions = createElement("div", "detail-actions");
    if (rawUrl) {
      const link = createElement("a", "detail-link", "Open original file ↗");
      link.href = rawUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      actions.append(link);
    }
    if (document.content && String(document.content).trim()) {
      const copyButton = createElement("button", "secondary-button", "Copy extracted text");
      copyButton.type = "button";
      copyButton.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(document.content);
          copyButton.textContent = "Copied";
        } catch (error) {
          console.error("Clipboard access failed:", error);
          copyButton.textContent = "Clipboard unavailable";
        }
      });
      actions.append(copyButton);
    }
    if (actions.childElementCount) elements.detailBody.append(actions);

    if (typeof elements.documentDialog.showModal === "function") elements.documentDialog.showModal();
    else elements.documentDialog.setAttribute("open", "");
  }

  function clearFilters() {
    elements.languageFilter.value = "";
    elements.segmentFilter.value = "";
    elements.categoryFilter.value = "";
    elements.formatFilter.value = "";
    elements.statusFilter.value = "";
    elements.searchInput.value = "";
    state.activeTag = "";
    state.page = 1;
    applyFilters();
  }

  function bindEvents() {
    [elements.languageFilter, elements.segmentFilter, elements.categoryFilter, elements.formatFilter, elements.statusFilter]
      .forEach((select) => select.addEventListener("change", () => { state.activeTag = ""; state.page = 1; applyFilters(); }));
    elements.searchInput.addEventListener("input", () => { state.activeTag = ""; state.page = 1; applyFilters(); });
    elements.sortFilter.addEventListener("change", applyFilters);
    elements.clearFilters.addEventListener("click", clearFilters);
    elements.emptyClearButton.addEventListener("click", clearFilters);
    elements.refreshButton.addEventListener("click", loadData);
    elements.retryLoadButton.addEventListener("click", loadData);
    elements.previousPage.addEventListener("click", () => { state.page = Math.max(1, state.page - 1); renderDocuments(); });
    elements.nextPage.addEventListener("click", () => { state.page += 1; renderDocuments(); });
    elements.closeDialog.addEventListener("click", () => elements.documentDialog.close());
    elements.documentDialog.addEventListener("click", (event) => {
      if (event.target === elements.documentDialog) elements.documentDialog.close();
    });
    // On phones the filters live in the navigation drawer (shell.js).
    elements.mobileFilterToggle.addEventListener("click", () => {
      if (window.LeaderHubShell) window.LeaderHubShell.open();
      const heading = document.getElementById("filters-heading");
      if (heading) heading.scrollIntoView({ block: "start" });
    });
    document.addEventListener("keydown", (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        elements.searchInput.focus();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    cacheElements();
    bindEvents();
    loadData();
  });
})();