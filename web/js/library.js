// Knowledge library inside Leader Hub (#/library, #/library/<document id>). The markup is the
// <template id="libraryTemplate"> in index.html; this file fills it from data/processed/.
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
    loaded: false,
    linkedId: ""  // document to open after loading (#/library/<id>)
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
      "detailTitle", "detailKicker", "detailBody", "detailActions", "closeDialog",
      "openUpload", "uploadDialog", "closeUpload", "uploadInput", "uploadTopic", "uploadList", "dropZone", "uploadFormats", "libraryFilters",
      "methodFilter"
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

  async function loadData(keepPage) {
    if (keepPage !== true) showLoading(true);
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
      const page = state.page;
      state.page = 1;
      applyFilters();
      if (keepPage === true) { state.page = page; renderDocuments(); }
      showLoading(false);
      openLinkedDocument();
    } catch (error) {
      console.error("Could not load Leader Hub data:", error);
      showLoading(false);
      elements.errorState.hidden = false;
      elements.documentGrid.replaceChildren();
      elements.paginationRow.hidden = true;
      elements.resultDescription.textContent = "The processed index is unavailable.";
    }
  }

  // #/library/<id> (a shared link, or a card opened in a new tab) shows that document straight away.
  function openLinkedDocument() {
    const id = state.linkedId;
    state.linkedId = "";
    const linked = id && state.documents.find((item) => item.id === id);
    if (!linked || elements.documentDialog.open) return;
    openDetails(linked);
  }

  const libraryHash = (id) => `#/library${id ? `/${encodeURIComponent(id)}` : ""}`;
  // Show the open document in the address bar without re-rendering the view.
  function setHash(id) {
    if (window.location.hash !== libraryHash(id)) window.history.replaceState(null, "", libraryHash(id));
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
      method: elements.methodFilter.value,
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
    if (filters.method && aiState(document) !== filters.method) return false;
    if (filters.tag && !tags.includes(filters.tag)) return false;

    if (filters.query) {
      const searchable = [
        document.title,
        document.summary,
        ...Object.values(document.title_i18n || {}),
        ...Object.values(document.summary_i18n || {}),
        ...safeArray(document.questions),
        document.text || document.content,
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
    if (mode === "uploads") {
      sorted.sort((a, b) => Number(isUpload(b)) - Number(isUpload(a)) || String(a.title).localeCompare(String(b.title)));
    } else if (mode === "format") {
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

  function isUpload(document) {
    return Boolean(document.source && document.source.origin === "upload");
  }

  function readableText(document) {
    return String(document.text || document.content || "").trim();
  }

  function shortFormat(format) {
    return String(format || "FILE").toUpperCase().replace("DOCX", "WORD").replace("PPTX", "SLIDES").replace("XLSX", "EXCEL");
  }

  // AI-processed documents carry their title and summary in Czech and English: follow the app language.
  const appLang = () => (window.LeaderHub && window.LeaderHub.S.lang) || "en";
  const docTitle = (document) => (document.title_i18n && document.title_i18n[appLang()]) || document.title;
  const docSummary = (document) => (document.summary_i18n && document.summary_i18n[appLang()]) || document.summary;
  // "ai", "outdated" (AI with an older prompt) or "python"; the prompt version comes from the manifest.
  function aiState(document) {
    if (document.ingest_method !== "ai") return "python";
    const current = (state.manifest && state.manifest.ai_prompt_version) || 1;
    return ((document.ai && document.ai.prompt_version) || 0) >= current ? "ai" : "outdated";
  }

  function createCard(document) {
    const card = createElement("article", "document-card");
    const top = createElement("div", "card-topline");
    const kind = createElement("span", "file-kind");
    kind.append(createElement("span", "file-kind-mark", shortFormat(document.file_format).slice(0, 5)));
    kind.append(createElement("span", "", document.file_type || "RESOURCE"));
    const status = createElement("span", `status-pill status-${document.processing_status || "needs_attention"}`, statusLabel(document.processing_status));
    const pills = createElement("span", "card-pills");
    if (aiState(document) !== "python") {
      const ai = createElement("span", "ai-pill", "✦ AI");
      ai.title = aiState(document) === "ai" ? "Processed by AI" : "Processed by an older AI version";
      if (aiState(document) === "outdated") ai.classList.add("ai-pill-outdated");
      pills.append(ai);
    }
    pills.append(status);
    top.append(kind, pills);

    const source = document.source || {};
    // The whole card is one link (stretched over the card in CSS). A click opens the details here;
    // the href still works for "open in new tab" and for sharing.
    const title = createElement("h3", "");
    const link = createElement("a", "card-link", docTitle(document) || source.filename || "Untitled resource");
    link.href = libraryHash(document.id);
    link.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return;
      event.preventDefault();
      openDetails(document);
    });
    title.append(link);
    const sourcePath = isUpload(document) ? `Uploaded · ${source.filename}` : (source.relative_path || source.filename || "Source path unavailable");
    const path = createElement("p", "card-path", sourcePath);
    path.title = sourcePath;
    if (isUpload(document)) card.classList.add("document-card-upload");

    // A resource is listed even when text extraction or transcription failed.
    const fallback = readableText(document)
      ? readableText(document).slice(0, 190)
      : "Original file available. Text preview has not been generated for this resource.";
    const summary = createElement("p", "card-summary", docSummary(document) || fallback);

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
    if (rawUrl) actions.append(fileLink(document, rawUrl, "card-open-button", canShowInBrowser(document)));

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

  // Formats the browser can show in a tab; everything else (Word, PowerPoint, Excel...) is downloaded.
  const BROWSER_FORMATS = new Set(["pdf", "mp4", "webm", "m4v", "wav", "mp3", "m4a", "ogg", "aac", "flac",
    "png", "jpg", "jpeg", "gif", "webp", "txt", "md", "csv", "json"]);

  function canShowInBrowser(document) {
    return BROWSER_FORMATS.has(getFileExtension(document));
  }

  function fileLink(document, rawUrl, className, open) {
    const link = createElement("a", className, open ? "Open in new tab ↗" : "Download ⬇");
    if (open) {
      link.href = rawUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    } else {
      link.href = `${rawUrl}?download=1`;
      link.setAttribute("download", (document.source && document.source.filename) || "");
    }
    link.setAttribute("aria-label", `${open ? "Open in new tab" : "Download"}: ${document.title || "file"}`);
    return link;
  }

  function openDetails(document) {
    setHash(document.id);
    const source = document.source || {};
    elements.detailTitle.textContent = docTitle(document) || source.filename || "Untitled resource";
    elements.detailKicker.textContent = `${document.file_format || "FILE"} RESOURCE`;
    elements.detailBody.replaceChildren();

    const meta = createElement("div", "detail-meta");
    [document.file_format, document.file_type, document.language, statusLabel(document.processing_status)].filter(Boolean)
      .forEach((value) => meta.append(createElement("span", "detail-badge", value)));
    elements.detailBody.append(meta);

    addDetailSection(elements.detailBody, "Summary", docSummary(document) || "No summary is available. The original file can still be opened below.");
    if (safeArray(document.questions).length) {
      const list = createElement("ul", "detail-questions");
      safeArray(document.questions).forEach((question) => list.append(createElement("li", "", question)));
      addDetailSection(elements.detailBody, "Questions it answers", list);
    }
    if (document.leader_relevant === false) {
      addDetailSection(elements.detailBody, "Relevance", createElement("div", "warning-box", "AI thinks this file is not about leading people or working at the company."));
    }

    const categories = safeArray(document.categories).map((id) => getCategoryLabel(id, document)).join(" · ");
    addDetailSection(elements.detailBody, "Topics", categories || "Not categorised yet");
    const segments = safeArray(document.segments).map((id) => getSegmentLabel(id, document)).join(" · ");
    addDetailSection(elements.detailBody, "Areas", segments || "Not assigned to an area yet");
    addDetailSection(elements.detailBody, "Tags", safeArray(document.tags).join(" · ") || "No tags assigned");

    const rawUrl = makeRawFileUrl(document);
    if (rawUrl) {
      addDetailSection(elements.detailBody, "Original file", createOriginalPreview(document, rawUrl));
    }

    if (readableText(document)) {
      const content = createElement("div", "content-preview content-readable");
      readableText(document).split(/\n{2,}/).forEach((paragraph) => {
        content.append(createElement("p", paragraph.startsWith("- ") ? "content-bullet" : "", paragraph.replace(/^- /, "")));
      });
      addDetailSection(elements.detailBody, "Text", content);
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

    const ai = document.ai || {};
    const processed = aiState(document) === "python"
      ? "Python rules (text extraction, keyword topics)"
      : `AI · ${ai.model || "Claude"} · prompt version ${ai.prompt_version || "?"}${ai.processed_at ? ` · ${formatDate(ai.processed_at)}` : ""}${aiState(document) === "outdated" ? " · older version" : ""}`;
    addDetailSection(elements.detailBody, "Processed by", processed);

    const sourceInfo = `${isUpload(document) ? `Uploaded file (data/uploads/${source.filename})` : (source.relative_path || source.filename || "Unknown path")}\n${formatBytes(source.size_bytes)}${source.sha256 ? ` · SHA-256 ${source.sha256.slice(0, 12)}…` : ""}`;
    addDetailSection(elements.detailBody, "File information", sourceInfo);

    // File actions sit in a toolbar under the title, so they stay visible while the text scrolls.
    const actions = elements.detailActions;
    actions.replaceChildren();
    // While an open challenge runs, documents can be pinned to its case file (web/js/challenges.js).
    const pin = window.LeaderHub && window.LeaderHub.casePinButton
      ? window.LeaderHub.casePinButton("doc", document.id, docTitle(document) || source.filename) : null;
    if (pin) actions.append(pin);
    if (rawUrl) {
      if (canShowInBrowser(document)) actions.append(fileLink(document, rawUrl, "detail-link detail-link-main", true));
      actions.append(fileLink(document, rawUrl, "detail-link", false));
    }
    if (readableText(document)) {
      const copyButton = createElement("button", "secondary-button", "Copy text");
      copyButton.type = "button";
      copyButton.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(readableText(document));
          copyButton.textContent = "Copied";
        } catch (error) {
          console.error("Clipboard access failed:", error);
          copyButton.textContent = "Clipboard unavailable";
        }
      });
      actions.append(copyButton);
    }
    if (isUpload(document)) {
      const remove = createElement("button", "secondary-button danger-button", "Delete upload");
      remove.type = "button";
      remove.addEventListener("click", () => deleteUpload(document, remove));
      actions.append(remove);
    }
    if (aiPanel.enabled) {
      const label = { python: "✦ Improve with AI", outdated: "✦ Redo with AI", ai: "✦ Redo with AI" }[aiState(document)];
      const improve = createElement("button", "secondary-button ai-button", label);
      improve.type = "button";
      improve.addEventListener("click", () => startAi([document.id], improve));
      actions.append(improve);
    }
    actions.hidden = !actions.childElementCount;
    elements.detailBody.scrollTop = 0;

    if (typeof elements.documentDialog.showModal === "function") elements.documentDialog.showModal();
    else elements.documentDialog.setAttribute("open", "");
  }

  // ------------------------------------------------------------------ AI processing (admins, with LLM_API_KEY)
  // /api/library/ai: counts by method, and a job that redoes documents with AI one at a time.
  const aiPanel = { enabled: false, timer: null, lastDone: -1, wasBusy: false };

  async function aiRequest(method, path = "", body) {
    const response = await fetch(`/api/library/ai${path}`, {
      method, credentials: "same-origin",
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
    return data;
  }

  function renderAiPanel(status) {
    const panel = byId("aiPanel");
    if (!panel) return;
    const { counts } = status;
    const waiting = counts.python + counts.outdated;
    const busy = status.running || status.indexing;
    const line = createElement("p", "ai-panel-text");
    const strong = createElement("strong", "", "✦ AI processing");
    line.append(strong, ` · ${counts.ai} by AI · ${counts.python} by Python`);
    if (counts.outdated) line.append(` · ${counts.outdated} older AI version`);
    const actions = createElement("div", "ai-panel-actions");
    if (status.running) {
      const progress = createElement("progress", "ai-progress");
      progress.max = Math.max(status.total, 1);
      progress.value = status.done + status.failed.length;
      progress.setAttribute("aria-label", "AI processing progress");
      const current = status.current && state.documents.find((d) => d.id === status.current);
      const label = createElement("span", "ai-panel-progress",
        `${status.stopping ? "Stopping after" : "Processing"} ${Math.min(status.done + status.failed.length + 1, status.total)} of ${status.total}${current ? `: ${docTitle(current)}` : ""}`);
      const stop = createElement("button", "secondary-button", "Stop");
      stop.type = "button";
      stop.disabled = status.stopping;
      stop.addEventListener("click", async () => { stop.disabled = true; renderAiPanel(await aiRequest("POST", "/stop", {})); });
      actions.append(label, progress, stop);
    } else {
      if (status.failed.length) actions.append(createElement("span", "ai-panel-failed", `${status.failed.length} could not be processed`));
      if (status.indexing) actions.append(createElement("span", "ai-panel-progress", "Updating the library…"));
      if (waiting) {
        const all = createElement("button", "primary-button ai-button", `✦ Improve ${waiting} with AI`);
        all.type = "button";
        all.disabled = busy;
        all.addEventListener("click", () => startAi(null, all));
        actions.append(all);
      } else {
        actions.append(createElement("span", "ai-panel-progress", "✓ Every document is processed by AI"));
      }
    }
    panel.replaceChildren(line, actions);
    panel.hidden = false;
  }

  async function pollAi() {
    clearTimeout(aiPanel.timer);
    let status;
    try { status = await aiRequest("GET"); } catch { return; }
    aiPanel.enabled = status.enabled;
    if (!status.enabled) { const panel = byId("aiPanel"); if (panel) panel.hidden = true; return; }
    const busy = status.running || status.indexing;
    // A finished document is in the cards once the index has been rebuilt (indexing is false again).
    if (aiPanel.lastDone !== -1 && status.done !== aiPanel.lastDone) aiPanel.reload = true;
    if ((aiPanel.reload || (aiPanel.wasBusy && !busy)) && !status.indexing && state.loaded) {
      aiPanel.reload = false;
      await loadData(true);
    }
    aiPanel.lastDone = status.done;
    aiPanel.wasBusy = busy;
    renderAiPanel(status);
    if (busy && byId("aiPanel")) aiPanel.timer = setTimeout(pollAi, 2000);
  }

  async function startAi(ids, button) {
    if (button) button.disabled = true;
    try {
      const status = await aiRequest("POST", "", ids ? { ids } : {});
      aiPanel.lastDone = status.done;
      renderAiPanel(status);
      if (ids && elements.documentDialog.open) elements.documentDialog.close();
      aiPanel.timer = setTimeout(pollAi, 1500);
    } catch (error) {
      if (button) { button.disabled = false; button.textContent = error.message; }
    }
  }

  function mountAiPanel(page) {
    const session = window.LeaderHub && window.LeaderHub.S.session;
    if (!session || session.role !== "admin" || session.assistant_mode !== "ai") return;
    const panel = createElement("section", "ai-panel");
    panel.id = "aiPanel";
    panel.hidden = true;
    panel.setAttribute("aria-live", "polite");
    page.querySelector(".library-tabs").after(panel);
    aiPanel.lastDone = -1;
    pollAi();
  }

  // ------------------------------------------------------------------ uploads
  const upload = { topics: [], extensions: [], maxBytes: 50 * 1024 * 1024, rows: new Map(), polling: null };

  async function prepareUpload() {
    try {
      const [topics, info] = await Promise.all([
        fetch("/api/categories", { credentials: "same-origin" }).then((r) => r.json()),
        fetch("/api/library/uploads", { credentials: "same-origin" }).then((r) => r.json())
      ]);
      upload.topics = Array.isArray(topics) ? topics : [];
      upload.extensions = info.extensions || [];
      upload.maxBytes = info.max_bytes || upload.maxBytes;
      elements.uploadInput.accept = upload.extensions.join(",");
      const keep = elements.uploadTopic.value;
      elements.uploadTopic.replaceChildren(new Option("Detect automatically from the content", ""));
      upload.topics.forEach((topic) => elements.uploadTopic.append(new Option(topic.name.en, topic.id)));
      elements.uploadTopic.value = keep;
      (info.jobs || []).forEach((job) => showJob(job));
      if ((info.jobs || []).some((job) => ["queued", "processing"].includes(job.status))) startPolling();
    } catch (error) {
      console.error("Upload setup failed:", error);
    }
  }

  function topicName(id) {
    const topic = upload.topics.find((item) => item.id === id);
    return topic ? topic.name.en : getCategoryLabel(id);
  }

  function uploadRow(key, fileName, size) {
    if (upload.rows.has(key)) return upload.rows.get(key);
    const item = createElement("li", "upload-item");
    const name = createElement("strong", "upload-name", fileName);
    const meta = createElement("span", "upload-meta", size ? formatBytes(size) : "");
    const status = createElement("span", "status-pill upload-status", "");
    const bar = createElement("span", "upload-bar");
    const fill = createElement("span", "upload-bar-fill");
    bar.append(fill);
    const detail = createElement("span", "upload-detail", "");
    item.append(name, status, meta, bar, detail);
    elements.uploadList.prepend(item);
    const row = { item, status, meta, fill, detail, bar };
    upload.rows.set(key, row);
    return row;
  }

  function setRow(row, state, label, detail, progress) {
    row.status.className = `status-pill upload-status upload-${state}`;
    row.status.textContent = label;
    row.detail.textContent = detail || "";
    row.bar.hidden = progress === null;
    if (progress !== null) row.fill.style.width = `${Math.round(progress * 100)}%`;
  }

  function showJob(job) {
    const row = uploadRow(job.id, job.file_name);
    if (job.status === "queued" || job.status === "processing") {
      setRow(row, "busy", "Indexing", "Reading the text and choosing topics…", 1);
      row.bar.classList.add("upload-bar-indeterminate");
    } else if (job.status === "done") {
      row.bar.classList.remove("upload-bar-indeterminate");
      const topics = (job.categories || []).map(topicName).join(" · ") || "No topic detected – choose one in the next upload";
      const how = { manual: "chosen by you", claude: "detected by AI", content_keyword_rules_v2: "detected from the content" }[job.classification_method] || "";
      setRow(row, "done", "Ready", `${topics}${how ? ` (${how})` : ""}`, null);
    } else {
      row.bar.classList.remove("upload-bar-indeterminate");
      setRow(row, "failed", job.status === "needs_attention" ? "No text" : "Failed", job.error || "The file could not be indexed.", null);
    }
  }

  function sendFile(file, topic, row) {
    return new Promise((resolve, reject) => {
      const request = new XMLHttpRequest();
      const query = new URLSearchParams({ name: file.name });
      if (topic) query.set("topic", topic);
      request.open("POST", `/api/library/uploads?${query}`);
      request.setRequestHeader("Content-Type", "application/octet-stream");
      request.upload.addEventListener("progress", (event) => {
        if (event.lengthComputable) setRow(row, "busy", "Uploading", "", event.loaded / event.total);
      });
      request.addEventListener("load", () => {
        let body = null;
        try { body = JSON.parse(request.responseText); } catch { /* empty */ }
        if (request.status >= 200 && request.status < 300) resolve(body);
        else reject(new Error((body && body.error) || `Upload failed (HTTP ${request.status}).`));
      });
      request.addEventListener("error", () => reject(new Error("Network error during upload.")));
      request.send(file);
    });
  }

  async function uploadFiles(files) {
    const topic = elements.uploadTopic.value;
    for (const file of files) {
      const key = `local-${file.name}-${file.size}-${Date.now()}`;
      const row = uploadRow(key, file.name, file.size);
      const extension = `.${file.name.split(".").pop().toLowerCase()}`;
      if (upload.extensions.length && !upload.extensions.includes(extension)) {
        setRow(row, "failed", "Not supported", `Use one of: ${upload.extensions.join(" ")}`, null);
        continue;
      }
      if (file.size > upload.maxBytes) {
        setRow(row, "failed", "Too large", `The limit is ${formatBytes(upload.maxBytes)}.`, null);
        continue;
      }
      try {
        setRow(row, "busy", "Uploading", "", 0);
        const job = await sendFile(file, topic, row);
        upload.rows.delete(key);
        upload.rows.set(job.id, row);
        showJob(job);
        startPolling();
      } catch (error) {
        setRow(row, "failed", "Failed", error.message, null);
      }
    }
  }

  function startPolling() {
    if (upload.polling) return;
    upload.polling = setInterval(async () => {
      if (!elements.documentGrid || !elements.documentGrid.isConnected) {  // the library view was left
        clearInterval(upload.polling);
        upload.polling = null;
        return;
      }
      try {
        const info = await fetch("/api/library/uploads", { credentials: "same-origin" }).then((r) => r.json());
        const jobs = info.jobs || [];
        jobs.forEach((job) => { if (upload.rows.has(job.id)) showJob(job); });
        if (!info.busy && !jobs.some((job) => ["queued", "processing"].includes(job.status))) {
          clearInterval(upload.polling);
          upload.polling = null;
          loadData();  // show the new documents in the grid
        }
      } catch (error) {
        console.error("Upload status failed:", error);
      }
    }, 1500);
  }

  async function deleteUpload(document, button) {
    if (!window.confirm(`Delete “${document.title}” from the library? The uploaded file is removed from data/uploads.`)) return;
    button.disabled = true;
    try {
      const response = await fetch(`/api/library/uploads/${encodeURIComponent(document.id)}`, { method: "DELETE", credentials: "same-origin" });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "Delete failed.");
      button.textContent = "Deleted – updating the index…";
      startPolling();
      setTimeout(() => elements.documentDialog.close(), 900);
    } catch (error) {
      button.disabled = false;
      button.textContent = error.message;
    }
  }

  function openUploadDialog() {
    prepareUpload();
    if (typeof elements.uploadDialog.showModal === "function") elements.uploadDialog.showModal();
    else elements.uploadDialog.setAttribute("open", "");
  }

  function bindUpload() {
    elements.openUpload.addEventListener("click", openUploadDialog);
    elements.closeUpload.addEventListener("click", () => elements.uploadDialog.close());
    elements.uploadDialog.addEventListener("click", (event) => {
      if (event.target === elements.uploadDialog) elements.uploadDialog.close();
    });
    elements.uploadInput.addEventListener("change", () => {
      uploadFiles([...elements.uploadInput.files]);
      elements.uploadInput.value = "";
    });
    ["dragenter", "dragover"].forEach((type) => elements.dropZone.addEventListener(type, (event) => {
      event.preventDefault();
      elements.dropZone.classList.add("drop-zone-active");
    }));
    ["dragleave", "drop"].forEach((type) => elements.dropZone.addEventListener(type, () => elements.dropZone.classList.remove("drop-zone-active")));
    elements.dropZone.addEventListener("drop", (event) => {
      event.preventDefault();
      uploadFiles([...event.dataTransfer.files]);
    });
  }

  function clearFilters() {
    elements.languageFilter.value = "";
    elements.segmentFilter.value = "";
    elements.categoryFilter.value = "";
    elements.formatFilter.value = "";
    elements.statusFilter.value = "";
    elements.methodFilter.value = "";
    elements.searchInput.value = "";
    state.activeTag = "";
    state.page = 1;
    applyFilters();
  }

  function bindEvents() {
    [elements.languageFilter, elements.segmentFilter, elements.categoryFilter, elements.formatFilter, elements.statusFilter, elements.methodFilter]
      .forEach((select) => select.addEventListener("change", () => { state.activeTag = ""; state.page = 1; applyFilters(); }));
    elements.searchInput.addEventListener("input", () => { state.activeTag = ""; state.page = 1; applyFilters(); });
    elements.sortFilter.addEventListener("change", applyFilters);
    elements.clearFilters.addEventListener("click", clearFilters);
    elements.emptyClearButton.addEventListener("click", clearFilters);
    elements.refreshButton.addEventListener("click", () => loadData());
    elements.retryLoadButton.addEventListener("click", () => loadData());
    elements.previousPage.addEventListener("click", () => { state.page = Math.max(1, state.page - 1); renderDocuments(); });
    elements.nextPage.addEventListener("click", () => { state.page += 1; renderDocuments(); });
    elements.closeDialog.addEventListener("click", () => elements.documentDialog.close());
    elements.documentDialog.addEventListener("close", () => {
      setHash("");  // back to the plain library
      window.document.title = "Leader Hub · Knowledge library";
    });
    elements.documentDialog.addEventListener("click", (event) => {
      if (event.target === elements.documentDialog) elements.documentDialog.close();
    });
    // On narrow screens the filters fold away behind the "Filters" button.
    elements.mobileFilterToggle.addEventListener("click", () => {
      const open = elements.libraryFilters.classList.toggle("open");
      elements.mobileFilterToggle.setAttribute("aria-expanded", String(open));
      if (open) elements.libraryFilters.scrollIntoView({ block: "start", behavior: "smooth" });
    });
  }

  // Ctrl/⌘ K focuses the search while the library is shown.
  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k" && elements.searchInput && elements.searchInput.isConnected) {
      event.preventDefault();
      elements.searchInput.focus();
    }
  });

  // The hub view. A language switch re-renders the view: keep the open library as it is.
  function mountLibrary(docId) {
    const L = window.LeaderHub;
    const existing = document.querySelector(".library-page");
    if (existing && existing.isConnected) {
      document.querySelector(".library-tabs").replaceWith(L.libraryTabs("browse")); // language switch
      if (state.loaded) renderDocuments(); // AI titles and summaries follow the language
      if (docId) { state.linkedId = docId; if (state.loaded) openLinkedDocument(); }
      return;
    }
    const page = document.getElementById("libraryTemplate").content.firstElementChild.cloneNode(true);
    page.querySelector(".page-intro").after(L.libraryTabs("browse")); // below the banner, where people look
    L.show(page);
    mountAiPanel(page);
    cacheElements();
    bindEvents();
    bindUpload();
    state.linkedId = docId || "";
    // A challenge hint can open the library with a search already typed in (web/js/challenges.js).
    const query = L.takeLibraryQuery ? L.takeLibraryQuery() : "";
    loadData().then(() => {
      if (!query || !elements.searchInput) return;
      elements.searchInput.value = query;
      applyFilters();
      elements.searchInput.scrollIntoView({ block: "center" });
    });
  }

  if (window.LeaderHub) window.LeaderHub.VIEWS.library = (arg) => mountLibrary(arg ? decodeURIComponent(arg) : "");
})();