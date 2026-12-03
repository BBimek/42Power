// Shared app shell for every Leader Hub page: mobile navigation drawer and
// links to team prototypes (prototypes/*/prototype.json, see prototypes/README.md).
(() => {
  "use strict";

  const body = document.body;
  const sidebar = document.getElementById("sidebar");
  const scrim = document.querySelector("[data-shell-scrim]");
  const menuButtons = () => document.querySelectorAll("[data-shell-menu]");

  function setOpen(open) {
    body.classList.toggle("nav-open", open);
    if (scrim) scrim.hidden = !open;
    menuButtons().forEach((button) => button.setAttribute("aria-expanded", String(open)));
    if (open && sidebar) {
      const first = sidebar.querySelector("a, button, select, input");
      if (first) first.focus();
    }
  }

  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-shell-menu]")) setOpen(!body.classList.contains("nav-open"));
    else if (event.target.closest("[data-shell-scrim]")) setOpen(false);
    else if (body.classList.contains("nav-open") && event.target.closest(".sidebar a[href]")) setOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && body.classList.contains("nav-open")) {
      setOpen(false);
      const button = menuButtons()[0];
      if (button) button.focus();
    }
  });
  window.addEventListener("resize", () => { if (window.innerWidth > 820) setOpen(false); });

  // Other pages can open the drawer, e.g. the library's "Filters" button on mobile.
  window.LeaderHubShell = { open: () => setOpen(true), close: () => setOpen(false), loadPrototypes };

  function lang() {
    return document.documentElement.lang === "cs" ? "cs" : "en";
  }

  async function loadPrototypes() {
    const list = document.querySelector("[data-prototype-list]");
    if (!list) return;
    let items = [];
    try {
      const response = await fetch("/api/prototypes", { credentials: "same-origin" });
      if (response.ok) items = await response.json();
    } catch { /* no prototypes, or not logged in */ }
    const links = items.map((item) => {
      const link = document.createElement("a");
      link.className = "nav-link nav-link-prototype";
      link.href = item.href;
      link.target = "_blank";
      link.rel = "noopener";
      const icon = document.createElement("span");
      icon.className = "nav-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = "↗";
      const text = document.createElement("span");
      text.className = "nav-text";
      text.textContent = (item.title && item.title[lang()]) || item.id;
      const meta = document.createElement("small");
      meta.textContent = item.external && item.run ? `${item.author} · ${item.run}` : item.author;
      text.append(meta);
      link.title = (item.description && item.description[lang()]) || "";
      link.append(icon, text);
      return link;
    });
    list.replaceChildren(...links);
    document.querySelectorAll("[data-prototypes]").forEach((el) => { el.hidden = links.length === 0; });
  }

  if (!body.classList.contains("guest")) loadPrototypes();
  // The journey page logs in without reloading; refresh the list when the session appears.
  document.addEventListener("leaderhub:session", loadPrototypes);
})();
