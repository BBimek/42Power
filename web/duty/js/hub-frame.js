// Leader on Duty inside Leader Hub (#/duty): the frame is as tall as the current screen, so the hub page
// scrolls instead of a box inside it. The map screen gets the height of the hub window, and dialogs and
// toasts are kept in the part of the frame you can see.
const inHub = window.parent !== window;
let lastHeight = 0;

function reportHeight() {
  const screen = document.querySelector('.screen:not([hidden])');
  if (!screen) return;
  const height = Math.ceil(screen.getBoundingClientRect().bottom + window.scrollY);
  if (Math.abs(height - lastHeight) < 2) return;
  lastHeight = height;
  window.parent.postMessage({ type: 'duty-size', height }, window.location.origin);
}

// Height of the hub's top bar when it stays pinned (on phones); dialogs keep clear of it.
function pinnedTop() {
  const bar = window.parent.document.getElementById('topbar');
  return bar && window.parent.getComputedStyle(bar).position === 'sticky' ? bar.getBoundingClientRect().bottom : 0;
}

function setViewHeight() {
  document.documentElement.style.setProperty('--hub-view', `${Math.max(480, window.parent.innerHeight - pinnedTop() - 24)}px`);
}

function placeOverlays() {
  const frame = window.frameElement;
  if (!frame) return;
  const box = frame.getBoundingClientRect();
  const top = Math.max(0, pinnedTop() - box.top);
  const bottom = Math.min(box.height, window.parent.innerHeight - box.top);
  const modal = document.getElementById('modal');
  Object.assign(modal.style, { top: `${top}px`, bottom: 'auto', height: `${Math.max(0, bottom - top)}px` });
  document.getElementById('toasts').style.bottom = `${Math.max(16, box.height - bottom + 16)}px`;
}

export function setupHubFrame() {
  if (!inHub) return;
  const onResize = () => { setViewHeight(); placeOverlays(); reportHeight(); };
  setViewHeight();
  placeOverlays();
  const observer = new ResizeObserver(reportHeight);
  document.querySelectorAll('.screen').forEach((s) => observer.observe(s));
  new MutationObserver(placeOverlays).observe(document.getElementById('modal'), { attributes: true, attributeFilter: ['hidden'] });
  window.parent.addEventListener('resize', onResize);
  window.parent.addEventListener('scroll', placeOverlays, { passive: true });
  window.addEventListener('pagehide', () => { // the hub page lives on; do not leave our listeners on it
    window.parent.removeEventListener('resize', onResize);
    window.parent.removeEventListener('scroll', placeOverlays);
  });
}

// Called when the game shows another screen; the hub brings the map screen fully into view.
export function screenShown(name) {
  if (!inHub) return;
  lastHeight = 0;
  reportHeight();
  window.parent.postMessage({ type: 'duty-screen', screen: name }, window.location.origin);
}
