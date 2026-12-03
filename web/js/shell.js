// Shared app shell for every Leader Hub page: the mobile navigation drawer.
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
  window.LeaderHubShell = { open: () => setOpen(true), close: () => setOpen(false) };
})();
