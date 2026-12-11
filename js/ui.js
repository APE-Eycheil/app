// ═══════════════════════════════════════════════════════════════════════════════
// UI HELPERS — helpers DOM partagés entre les vues
// ═══════════════════════════════════════════════════════════════════════════════

// ── Messages de formulaire ────────────────────────────────────────────────────
// Texte vide = message masqué.
function showMessage(elementId, text) {
  const el = document.getElementById(elementId);
  el.textContent = text;
  el.hidden = !text;
}

// ── Réordonnancement (même API que ChooseYourScore) ──────────────────────────
function makeReorderBtns(upHandler, downHandler) {
  const wrap = document.createElement('div');
  wrap.className = 'reorder-wrap';
  const up = document.createElement('button');
  up.type = 'button'; up.className = 'btn reorder-up'; up.title = 'Monter'; up.setAttribute('aria-label', 'Monter'); up.textContent = '↑';
  up.addEventListener('click', upHandler);
  const dn = document.createElement('button');
  dn.type = 'button'; dn.className = 'btn reorder-dn'; dn.title = 'Descendre'; dn.setAttribute('aria-label', 'Descendre'); dn.textContent = '↓';
  dn.addEventListener('click', downHandler);
  wrap.append(up, dn);
  return { wrap, up, dn };
}

function setReorderDisabled(btn, disabled) {
  if (btn) btn.disabled = disabled;
}

function syncReorderBtns(wrappers) {
  const n = wrappers.length;
  wrappers.forEach((el, i) => {
    setReorderDisabled(el.querySelector('.reorder-up'), i === 0);
    setReorderDisabled(el.querySelector('.reorder-dn'), i === n - 1);
  });
}

// ── Rôles (affichage seulement : les droits réels sont dans les RLS) ──────────
function isAdmin() {
  return currentProfile.role === 'admin';
}

function isBureau() {
  return currentProfile.role === 'bureau' || isAdmin();
}

// ── Champ avec son <label for> ────────────────────────────────────────────────
let fieldCount = 0;
function makeField(labelText, control) {
  fieldCount += 1;
  control.id = 'field-' + fieldCount;
  control.classList.add('form-input');
  const label = makeElement('label', '', labelText);
  label.htmlFor = control.id;
  const field = makeElement('div', 'field');
  field.append(label, control);
  return field;
}

// ── Action destructive confirmée en place ─────────────────────────────────────
// Un bouton ; au toucher, la question + « confirmLabel » / « Annuler » le remplacent.
function makeConfirmedAction(label, question, confirmLabel, action) {
  const wrap = makeElement('div', 'confirm-action');
  const showStart = () => wrap.replaceChildren(makeButton(label, 'btn--danger', showQuestion));
  const showQuestion = () => {
    const row = makeElement('div', 'btn-row');
    row.append(makeButton(confirmLabel, 'btn--danger', action), makeButton('Annuler', '', showStart));
    wrap.replaceChildren(makeElement('p', 'form-note', question), row);
  };
  showStart();
  return wrap;
}

// ── Échéance en J-x : −1 j / +1 j / Sans date ─────────────────────────────────
// `label` : texte déjà formaté ; `onChange(offset | null)` enregistre puis redessine (le libellé est refait par l'appelant).
function makeOffsetEditor(offset, label, onChange) {
  const wrap = makeElement('div', 'offset-editor');
  const noDate = makeButton('Sans date', '', () => onChange(null));
  noDate.disabled = offset === null;
  wrap.append(
    makeButton('−1 j', '', () => onChange((offset ?? 0) - 1)),
    makeElement('span', 'offset-editor__label', label),
    makeButton('+1 j', '', () => onChange((offset ?? 0) + 1)),
    noDate
  );
  return wrap;
}
