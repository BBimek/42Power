// The game's screens. main.js puts them into the Leader Hub page at #/duty (styles: web/css/duty.css).
// Text comes from i18n.js through the data-t attributes; the hub's language switch drives the language.
export const MARKUP = `
<div class="duty-screens">
  <!-- Journey (home) -->
  <section id="screen-journey" class="screen" hidden>
    <header class="topbar duty-head">
      <div class="brand"><span class="brand-star" aria-hidden="true">★</span> <h1 data-t="appName"></h1></div>
      <nav class="top-actions" aria-label="Leader on Duty">
        <button class="btn ghost small" type="button" data-go="contacts" data-t="contacts"></button>
        <button class="btn ghost small" type="button" data-go="handbook" data-t="handbook"></button>
        <a class="btn ghost small" id="admin-link" href="/web/duty/admin.html" hidden data-t="admin"></a>
      </nav>
    </header>
    <main class="journey-wrap">
      <div class="journey-main">
        <h2 id="journey-title"></h2>
        <p class="muted" id="journey-subtitle"></p>
        <section class="card xp-goal" id="xp-goal" aria-labelledby="xp-goal-title"></section>
        <div class="test-strip">
          <span data-t="testStrip"></span>
          <a class="btn small" href="#test-card" data-t="goToTest"></a>
        </div>
        <ol id="level-path" class="level-path"></ol>
      </div>
      <aside class="journey-side">
        <div class="card duck">
          <div class="duck-face" aria-hidden="true">🦆</div>
          <div>
            <h3 data-t="duckTitle"></h3>
            <p id="duck-tip"></p>
          </div>
        </div>
        <div class="card test-card" id="test-card"></div>
        <div class="card voucher-card" id="voucher-card"></div>
        <div class="card"><h3 data-t="badges"></h3><div id="badge-list" class="badge-list"></div></div>
        <div class="card stats-mini" id="progress-mini"></div>
      </aside>
    </main>
  </section>

  <!-- Contacts / handbook -->
  <section id="screen-library" class="screen" hidden>
    <header class="topbar sub-head">
      <button class="btn ghost small" type="button" data-go="journey">← <span data-t="back"></span></button>
      <h2 id="library-title"></h2>
    </header>
    <main id="library-list" class="library"></main>
  </section>

  <!-- Knowledge test -->
  <section id="screen-test" class="screen" hidden>
    <header class="topbar sub-head">
      <button class="btn ghost small" type="button" id="test-quit">← <span data-t="back"></span></button>
      <h2 id="test-title"></h2>
    </header>
    <main id="test-main" class="test-wrap"></main>
  </section>

  <!-- Game -->
  <section id="screen-game" class="screen game" hidden>
    <header class="hud">
      <button class="btn ghost icon" type="button" id="quit-level" title="Back" aria-label="Back">←</button>
      <div class="hud-title" id="hud-title"></div>
      <div class="hud-clock"><span id="hud-clock">08:00</span><small id="hud-end"></small></div>
      <div class="speed" role="group" aria-label="Speed">
        <button type="button" data-speed="0" title="Pause" aria-label="Pause">⏸</button>
        <button type="button" data-speed="1">1×</button>
        <button type="button" data-speed="2">2×</button>
        <button type="button" data-speed="4">4×</button>
      </div>
      <button class="btn small attention-btn" type="button" id="hud-attention" hidden></button>
      <button class="btn small mail-btn" type="button" id="hud-mail" hidden></button>
      <div class="hud-stats" id="hud-stats"></div>
      <button class="btn ghost small" type="button" id="end-day" data-t="endDay"></button>
    </header>
    <div class="game-body">
      <aside class="panel team-panel">
        <h3 data-t="team"></h3>
        <ul id="staff-list" class="staff-list"></ul>
      </aside>
      <div class="map-wrap"><svg id="plant-map" role="img" aria-label="Plant map"></svg></div>
      <aside class="panel side-panel">
        <div id="event-detail" hidden></div>
        <div class="feed-tabs" role="tablist">
          <button type="button" role="tab" id="tab-tasks" data-tab="tasks" aria-controls="feed">🗺️ <span data-t="tasksTab"></span> <b class="count" id="count-tasks"></b></button>
          <button type="button" role="tab" id="tab-inbox" data-tab="inbox" aria-controls="inbox">📧 <span data-t="inboxTab"></span> <b class="count" id="count-inbox"></b></button>
        </div>
        <ul id="feed" class="feed" role="tabpanel" aria-labelledby="tab-tasks"></ul>
        <ul id="inbox" class="feed inbox" role="tabpanel" aria-labelledby="tab-inbox" hidden></ul>
      </aside>
    </div>
  </section>

</div>

  <!-- Dialogs and messages stay outside .duty-screens (a size container), so they cover the window -->
  <!-- Modal -->
  <div id="modal" class="modal" hidden>
    <div class="modal-card" role="dialog" aria-modal="true" id="modal-card"></div>
  </div>
  <div id="toasts" class="toasts" aria-live="polite"></div>
`;
