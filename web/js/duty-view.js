// "Leader on Duty" (Alex's plant-map game) inside Leader Hub: #/duty shows the game from web/duty/ in a frame.
// The game uses the Leader Hub login and saves progress on the hub server (/api/duty/...).
// A frame keeps the game's own styles and screens apart from the hub page.
(() => {
  "use strict";
  const L = window.LeaderHub;
  if (!L) return;
  const { S, h, t, api, show, VIEWS } = L;

  L.addText({
    en: { dutyTitle: "Leader on Duty", dutyLead: "Run real shifts on a plant map: send the right people, answer emails and make calls by company rules.",
      dutyFrame: "Leader on Duty game", dutyStars: "stars", dutyDesktop: "Best on a computer: the plant map needs a wide screen." },
    cs: { dutyTitle: "Lídr ve službě", dutyLead: "Odřiďte skutečné směny na mapě závodu: pošlete správné lidi, odpovězte na e-maily a rozhodujte podle firemních pravidel.",
      dutyFrame: "Hra Lídr ve službě", dutyStars: "hvězd", dutyDesktop: "Nejlépe na počítači: mapa závodu potřebuje širokou obrazovku." },
  });

  const frame = () => document.querySelector(".duty-frame");

  VIEWS.duty = () => {
    const existing = frame();
    if (existing && existing.isConnected) { // language switch: keep the running game, just tell it
      existing.contentWindow?.postMessage({ type: "lang", lang: S.lang }, window.location.origin);
      existing.title = t("dutyFrame");
      return;
    }
    const iframe = h("iframe", { class: "duty-frame", src: `/web/duty/?lang=${encodeURIComponent(S.lang)}`, title: t("dutyFrame") });
    show(h("div", { class: "duty-page" },
      h("p", { class: "muted small-print duty-note" }, "💻 ", t("dutyDesktop")),
      iframe));
  };

  // Summary for the Games tile: XP, stars and levels played.
  L.dutySummary = () => api("GET", "/api/duty/summary");

  // The game reports saved progress; refresh the hub's own numbers if needed later.
  window.addEventListener("message", (event) => {
    if (event.origin !== window.location.origin || !frame() || event.source !== frame().contentWindow) return;
    if (event.data?.type === "duty-progress") document.dispatchEvent(new Event("leaderhub:duty-progress"));
  });
})();
