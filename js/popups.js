// ═══════════════════════════════════════════════════════════════════════════════
// POPUPS — feuille du bas, « Merci ! », « À une prochaine fois », « Bravo ! ».
// Une seule couche à la fois (#popup-layer) ; Échap et toucher le fond ferment. Textes insérés par textContent.
// ═══════════════════════════════════════════════════════════════════════════════
let popupOpener = null;
let bravoTimer = null;

function makeElement(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function makeButton(label, className, handler) {
  const btn = makeElement('button', 'btn ' + className, label);
  btn.type = 'button';
  btn.addEventListener('click', handler);
  return btn;
}

function closeSheet() {
  const layer = document.getElementById('popup-layer');
  if (!layer.hidden) {
    layer.replaceChildren();
    layer.hidden = true;
    if (popupOpener?.isConnected) popupOpener.focus();
    popupOpener = null;
  }
}

function openLayer(kind, dialog) {
  const layer = document.getElementById('popup-layer');
  closeSheet();
  popupOpener = document.activeElement;
  layer.className = 'popup-layer popup-layer--' + kind;
  layer.replaceChildren(dialog);
  layer.hidden = false;
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.tabIndex = -1;
  dialog.focus();
}

// Feuille du bas : titre collant + croix. `content` = nœud DOM (ou plusieurs). Renvoie le corps pour qu'on le remplisse.
function openSheet(title, ...content) {
  const sheet = makeElement('div', 'sheet');
  const head = makeElement('div', 'sheet__head');
  const heading = makeElement('h2', '', title);
  heading.id = 'sheet-title';
  const close = makeButton('✕', 'sheet__close', closeSheet);
  close.setAttribute('aria-label', 'Fermer');
  head.append(heading, close);
  const body = makeElement('div', 'sheet__body');
  body.append(...content);
  sheet.append(head, body);
  sheet.setAttribute('aria-labelledby', 'sheet-title');
  openLayer('sheet', sheet);
  return body;
}

function openPopup(icon, title, lines, buttons) {
  const popup = makeElement('div', 'popup');
  const heading = makeElement('h2', '', title);
  heading.id = 'popup-title';
  popup.setAttribute('aria-labelledby', 'popup-title');
  popup.append(icon, heading);
  if (lines.length) {
    const recap = makeElement('div', 'popup__recap');
    recap.append(...lines.map(line => makeElement('p', '', line)));
    popup.append(recap);
  }
  const row = makeElement('div', 'btn-row');
  row.append(...buttons);
  popup.append(row);
  openLayer('center', popup);
}

// Coche verte + confettis, « Merci <prénom> ! », résumé de la tâche ou du créneau pris.
// onMine (facultatif) : bouton « Mes coups de pouce ».
function showThanks(lines, onMine) {
  const icon = makeElement('div', 'popup__icon', '✓');
  for (let i = 0; i < 8; i++) {
    const spark = makeElement('span', 'burst');
    spark.style.setProperty('--angle', i * 45 + 'deg');
    icon.append(spark);
  }
  const buttons = [makeButton('Super !', 'btn--accent', closeSheet)];
  if (onMine) buttons.unshift(makeButton('Mes coups de pouce', '', () => { closeSheet(); onMine(); }));
  openPopup(icon, `Merci ${currentProfile.firstname} !`, lines, buttons);
}

// Ton sans reproche. onStay : « Finalement, je reste » (reprend la tâche ou le créneau).
function showBye(lines, onStay) {
  const icon = makeElement('div', 'popup__icon popup__icon--wave');
  icon.append(makeElement('span', '', '👋'));
  openPopup(icon, 'C\'est noté, à une prochaine fois !', lines, [
    makeButton('Finalement, je reste', '', () => { closeSheet(); onStay(); }),
    makeButton('D\'accord', 'btn--accent', closeSheet)
  ]);
}

// Bandeau au-dessus de la barre du bas ; disparaît seul. onUndo : « Annuler » (décoche).
function showBravo(onUndo) {
  clearTimeout(bravoTimer);
  document.getElementById('bravo')?.remove();
  const banner = makeElement('div', 'bravo');
  banner.id = 'bravo';
  banner.setAttribute('role', 'status');
  banner.append(makeElement('span', '', 'Bravo !'), makeButton('Annuler', '', () => { banner.remove(); onUndo(); }));
  document.body.append(banner);
  bravoTimer = setTimeout(() => banner.remove(), 6000);
}

document.getElementById('popup-layer').addEventListener('click', event => {
  if (event.target === event.currentTarget) closeSheet();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeSheet();
});
