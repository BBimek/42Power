// Shared modal and toast helpers.
const modal = () => document.getElementById('modal');

export function openModal(html, wire) {
  const card = document.getElementById('modal-card');
  card.innerHTML = html;
  modal().hidden = false;
  if (wire) wire(card);
  // Focus the dialog itself so no answer looks pre-selected.
  card.setAttribute('tabindex', '-1');
  card.focus();
}

export function closeModal() { modal().hidden = true; }

export function toast(text, kind = '') {
  const box = document.getElementById('toasts');
  const n = document.createElement('div');
  n.className = `toast ${kind}`;
  n.textContent = text;
  box.appendChild(n);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => n.remove(), 4000);
}
