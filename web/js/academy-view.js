// "Škoda Training Academy" (johtadro's driving campus game) inside Leader Hub: #/academy shows web/academy/ in a frame.
// The game uses the Leader Hub login, saves progress on the hub server and asks Claude through /api/academy/coach.
(() => {
  "use strict";
  const L = window.LeaderHub;
  if (!L) return;
  const { S, h, t, api, show, VIEWS } = L;

  L.addText({
    en: { academyTitle: "Škoda Training Academy", academyLead: "Drive around the campus to 100 checkpoints and keep budget, health and team in balance.",
      academyFrame: "Škoda Training Academy game", academyChapters: "chapters", academyTasks: "tasks",
      academyDesktop: "Best on a computer: you drive with the keyboard (W A S D) on a wide map." },
    cs: { academyTitle: "Škoda Training Academy", academyLead: "Projeďte kampus ke 100 zastávkám a udržte v rovnováze rozpočet, zdraví i tým.",
      academyFrame: "Hra Škoda Training Academy", academyChapters: "kapitol", academyTasks: "úkolů",
      academyDesktop: "Nejlépe na počítači: řídíte klávesnicí (W A S D) na široké mapě." },
  });

  const frame = () => document.querySelector(".academy-frame");

  VIEWS.academy = () => {
    const existing = frame();
    if (existing && existing.isConnected) { // language switch: keep the running game, just tell it
      existing.contentWindow?.postMessage({ type: "lang", lang: S.lang }, window.location.origin);
      existing.title = t("academyFrame");
      return;
    }
    const iframe = h("iframe", { class: "academy-frame", src: `/web/academy/?lang=${encodeURIComponent(S.lang)}`, title: t("academyFrame") });
    show(h("div", { class: "duty-page" },
      h("p", { class: "muted small-print duty-note" }, "💻 ", t("academyDesktop")),
      iframe));
  };

  // Summary for the Games tile: chapters and tasks done.
  L.academySummary = () => api("GET", "/api/academy/summary");

  window.addEventListener("message", (event) => {
    if (event.origin !== window.location.origin || !frame() || event.source !== frame().contentWindow) return;
    if (event.data?.type === "academy-progress") document.dispatchEvent(new Event("leaderhub:academy-progress"));
    // The game reports its height; the frame grows to fit it.
    const height = Number(event.data?.height);
    if (event.data?.type === "academy-size" && height > 0) frame().style.height = `${Math.min(height, 20000)}px`;
  });
})();
