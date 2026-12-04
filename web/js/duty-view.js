// "Leader on Duty" (Alex and Denis's plant-map game) inside Leader Hub: #/duty puts the game from web/duty/js
// into the hub page (no frame). It uses the Leader Hub login and saves progress on the hub server (/api/duty/...).
// Styles: web/css/duty.css, scoped to .duty-app.
(() => {
  "use strict";
  const L = window.LeaderHub;
  if (!L) return;
  const { S, h, t, api, show, VIEWS } = L;

  L.addText({
    en: { dutyTitle: "Leader on Duty", dutyLead: "Run real shifts on a plant map: send the right people, answer emails and make calls by company rules.",
      dutyTileLead: "Run a shift on the plant map: send the right people, and handle minor and major conflicts as they come.",
      dutyStars: "stars", dutyDesktop: "Best on a computer: the plant map needs a wide screen.", dutyLoading: "Opening the plant…" },
    cs: { dutyTitle: "Lídr ve službě", dutyLead: "Odřiďte skutečné směny na mapě závodu: pošlete správné lidi, odpovězte na e-maily a rozhodujte podle firemních pravidel.",
      dutyTileLead: "Odřiďte směnu na mapě závodu: pošlete správné lidi a řešte malé i velké konflikty, jak přicházejí.",
      dutyStars: "hvězd", dutyDesktop: "Nejlépe na počítači: mapa závodu potřebuje širokou obrazovku.", dutyLoading: "Otevírám závod…" },
  });

  let game = null;   // the loaded module (web/duty/js/main.js)
  let host = null;   // the element the game runs in

  VIEWS.duty = async () => {
    if (game && host && host.isConnected) { // language switch: keep the running game, just redraw its text
      game.setLanguage(S.lang);
      host.parentElement.querySelector(".duty-note").textContent = `💻 ${t("dutyDesktop")}`;
      return;
    }
    host = h("div", { class: "duty-app" },
      h("div", { class: "state-panel" }, h("div", { class: "spinner", "aria-hidden": "true" }), h("span", null, t("dutyLoading"))));
    show(h("div", { class: "duty-page" }, h("p", { class: "muted small-print duty-note" }, `💻 ${t("dutyDesktop")}`), host));
    const mine = host;
    try {
      game = game || await import("/web/duty/js/main.js");
    } catch (err) {
      mine.replaceChildren(h("div", { class: "state-panel", role: "alert" }, h("strong", null, err.message)));
      return;
    }
    if (mine === host && mine.isConnected) await game.mount(mine, S.lang);
  };

  // Leaving #/duty stops a running level (its clock and keyboard shortcuts).
  window.addEventListener("hashchange", () => {
    if (!/^#\/duty(\/|$)/.test(location.hash) && game) { game.unmount(); host = null; }
  });

  // Summary for the Games tile: XP, stars and levels played.
  L.dutySummary = () => api("GET", "/api/duty/summary");
})();
