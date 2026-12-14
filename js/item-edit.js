// ═══════════════════════════════════════════════════════════════════════════════
// TÂCHE — une ligne de check-list : rendu, cocher, prendre / rendre, édition en place.
// État partagé avec checklist.js : openItemId, refreshSection(section). Messages : #event-error.
// Les droits réels sont dans les RLS ; ici on grise ou cache seulement.
// ═══════════════════════════════════════════════════════════════════════════════

// ── Règles d'affichage (miroir des RLS, supabase/CLAUDE.md) ──────────────────
const isMe = person => person.id === currentProfile.id;
const hasNoOwner = item => item.assignees.length === 0 && item.other_people.length === 0;
const canCheckItem = item => isAdmin() || item.assignees.some(isMe) || hasNoOwner(item);
const canClaimItem = item => !item.done && (hasNoOwner(item) || (item.open_to_all && !item.assignees.some(isMe)));
const canDeleteItem = item => isBureau() || item.created_by === currentProfile.id;
const listOwners = item => [...item.assignees.map(person => person.firstname), ...item.other_people];

// « J-3 · mar. 8 déc. », « Sans date », « J-13 · date quand le jour J sera fixé »
function formatDue(item) {
  let label = 'Sans date';
  if (item.offset_days !== null) {
    label = formatOffset(item.offset_days) + ' · ' + (item.due_date ? formatShortDate(item.due_date) : 'date quand le jour J sera fixé');
  }
  return label;
}

function reportItemError(error) {
  showMessage('event-error', error.message);
}

// Enregistre des champs de la tâche ; `redraw` faux pour un champ de l'éditeur (ne pas lui retirer le focus).
// Les champs sont posés sur la tâche avant l'attente : un redessin qui arrive avant la réponse (Fermer, autre tâche) montre le nouveau texte.
async function saveItemFields(item, section, fields, redraw = true) {
  showMessage('event-error', '');
  Object.assign(item, fields);
  try {
    Object.assign(item, await saveItem({ id: item.id, ...fields }));
  } catch (e) {
    reportItemError(e);
    reloadEvent(); // la base garde l'ancienne valeur : tout relire
    return;
  }
  if (redraw) refreshSection(section);
}

// Retrouve une tâche (et sa check-list) dans l'événement affiché : la page a pu être rechargée depuis.
function findCurrentItem(itemId) {
  const section = currentEvent.sections.find(entry => entry.items.some(item => item.id === itemId));
  return { section, item: section && section.items.find(item => item.id === itemId) };
}

// ── Cocher ───────────────────────────────────────────────────────────────────
async function toggleItemDone(item, section) {
  showMessage('event-error', '');
  if (canCheckItem(item)) {
    const done = !item.done;
    item.done = done; // optimiste
    refreshSection(section);
    try {
      const row = await setItemDone(item.id, done);
      Object.assign(item, { done_by: row.done_by, done_at: row.done_at, done_by_name: done ? currentProfile.firstname : null });
      refreshSection(section);
      if (done) {
        showBravo(() => {
          const current = findCurrentItem(item.id); // « Annuler » : la page a pu être rechargée entre-temps
          if (current.item) toggleItemDone(current.item, current.section);
        });
      }
    } catch (e) {
      item.done = !done;
      refreshSection(section);
      reportItemError(e);
    }
  } else {
    showMessage('event-error', `Seuls ${listOwners(item).join(', ')} ou un administrateur peuvent cocher cette tâche.`);
  }
}

// ── Prendre / rendre ─────────────────────────────────────────────────────────
async function claimForMe(item, section) {
  showMessage('event-error', '');
  try {
    await claimItem(item.id);
    item.assignees.push({ id: currentProfile.id, firstname: currentProfile.firstname });
    refreshSection(section);
    showThanks([item.text, formatDue(item)], VIEWS.pouce ? () => showView('pouce', 'mine') : undefined);
  } catch (e) {
    reportItemError(e);
  }
}

async function releaseForMe(item, section) {
  showMessage('event-error', '');
  try {
    await unclaimItem(item.id);
    item.assignees = item.assignees.filter(person => !isMe(person));
    refreshSection(section);
    showBye([item.text], () => claimForMe(item, section));
  } catch (e) {
    reportItemError(e);
  }
}

// ── Feuille « Qui s'en occupe… » (admin) ─────────────────────────────────────
async function openAssigneesSheet(item, section) {
  const body = openSheet('Qui s\'en occupe ?');
  try {
    const profiles = await loadProfiles();
    const form = makeElement('form', 'sheet-form');
    const boxes = profiles.map(profile => {
      const box = Object.assign(document.createElement('input'), { type: 'checkbox', checked: item.assignees.some(person => person.id === profile.id) });
      const label = makeElement('label', 'check-line');
      label.append(box, makeElement('span', '', profile.firstname));
      form.append(label);
      return { box, profile };
    });
    const others = Object.assign(document.createElement('input'), { type: 'text', value: item.other_people.join(', '), maxLength: 120 });
    form.append(makeField('Personne sans compte (prénom, séparés par des virgules)', others), makeButton('Enregistrer', 'btn--admin', () => form.requestSubmit()));
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const chosen = boxes.filter(entry => entry.box.checked).map(entry => entry.profile);
      const names = others.value.split(',').map(name => name.trim()).filter(Boolean);
      try {
        await setItemAssignees(item.id, chosen.map(profile => profile.id), names);
        item.assignees = chosen.map(profile => ({ id: profile.id, firstname: profile.firstname }));
        item.other_people = names;
        closeSheet();
        refreshSection(section);
      } catch (e) {
        closeSheet();
        reportItemError(e);
        reloadEvent(); // l'enregistrement se fait en plusieurs requêtes : l'état réel peut être partiel
      }
    });
    body.append(form);
  } catch (e) {
    body.append(makeElement('p', 'form-error', e.message));
  }
}

// ── Réordonner / supprimer ───────────────────────────────────────────────────
async function moveItem(item, section, delta) {
  const items = section.items;
  const from = items.indexOf(item);
  const to = from + delta;
  if (to >= 0 && to < items.length) {
    items.splice(to, 0, items.splice(from, 1)[0]);
    items.forEach((entry, index) => { entry.position = index; });
    refreshSection(section);
    try {
      await savePositions('items', items.map(entry => entry.id));
    } catch (e) {
      reportItemError(e);
      reloadEvent();
    }
  }
}

async function removeItem(item, section) {
  showMessage('event-error', '');
  try {
    await deleteItem(item.id);
    section.items = section.items.filter(entry => entry !== item);
    openItemId = null;
    refreshSection(section);
  } catch (e) {
    reportItemError(e);
  }
}

// ── Éditeur en place ─────────────────────────────────────────────────────────
function buildItemEditor(item, section) {
  const panel = makeElement('div', 'item-editor');
  const text = Object.assign(document.createElement('input'), { type: 'text', value: item.text, maxLength: 300 });
  const details = Object.assign(document.createElement('textarea'), { value: item.details || '', rows: 3, maxLength: 1000 });
  text.addEventListener('change', () => {
    if (text.value.trim()) saveItemFields(item, section, { text: text.value.trim() }, false);
    else text.value = item.text;
  });
  details.addEventListener('change', () => saveItemFields(item, section, { details: details.value }, false));
  // Échap referme sans enregistrer : le champ reprend sa valeur avant que `change` ne parte.
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      text.value = item.text;
      details.value = item.details || '';
      openItemId = null;
      refreshSection(section);
    }
  });

  const dueField = makeElement('div', 'field');
  dueField.append(makeElement('span', 'field__label', 'Échéance'), makeOffsetEditor(item.offset_days, formatDue(item), offset => saveItemFields(item, section, { offset_days: offset })));
  panel.append(makeField('Texte', text), dueField, makeField('Détails (le comment)', details));
  if (item.done && item.done_by_name) {
    const when = item.done_at ? ' le ' + new Date(item.done_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '';
    panel.append(makeElement('p', 'form-note', `Fait par ${item.done_by_name}${when}`));
  }

  const actions = makeElement('div', 'item-editor__actions');
  if (item.assignees.some(isMe)) actions.append(makeButton('Je ne m\'en occupe plus', '', () => releaseForMe(item, section)));
  else if (item.open_to_all) actions.append(makeButton('Je m\'en occupe aussi', '', () => claimForMe(item, section)));
  if (isAdmin()) actions.append(makeButton('Qui s\'en occupe…', 'btn--admin', () => openAssigneesSheet(item, section)));
  if (isBureau()) {
    const openToAll = makeButton('Ouvert à tous', '', () => saveItemFields(item, section, { open_to_all: !item.open_to_all }));
    openToAll.setAttribute('aria-pressed', String(item.open_to_all));
    actions.append(openToAll);
  }
  const index = section.items.indexOf(item);
  const reorder = makeReorderBtns(() => moveItem(item, section, -1), () => moveItem(item, section, 1));
  setReorderDisabled(reorder.up, index === 0);
  setReorderDisabled(reorder.dn, index === section.items.length - 1);
  actions.append(reorder.wrap);
  if (canDeleteItem(item)) actions.append(makeButton('Supprimer', 'btn--danger', () => removeItem(item, section)));
  actions.append(makeButton('Fermer', '', () => { openItemId = null; refreshSection(section); }));
  panel.append(actions);
  return panel;
}

// ── Ligne fermée ─────────────────────────────────────────────────────────────
// `showSection` : nom de la check-list en tête des infos (onglet À faire, où les tâches sont mêlées).
function buildItem(item, section, showSection = false) {
  const isOpen = openItemId === item.id;
  const li = makeElement('li', 'item' + (item.done ? ' item--done' : '') + (isOverdue(item) ? ' item--overdue' : '') + (isOpen ? ' item--open' : ''));
  const box = makeCheckbox(`${item.done ? 'Décocher' : 'Cocher'} : ${item.text}`, item.done, () => toggleItemDone(item, section));
  if (!canCheckItem(item)) box.setAttribute('aria-disabled', 'true'); // pas `disabled` : le toucher explique pourquoi

  const main = makeElement('div', 'item__main');
  const text = makeElement('button', 'item__text', item.text);
  text.type = 'button';
  text.setAttribute('aria-expanded', String(isOpen));
  text.addEventListener('click', () => { openItemId = isOpen ? null : item.id; refreshSection(section); });
  const meta = makeElement('div', 'item__meta');
  const owners = listOwners(item);
  const myName = currentProfile.firstname;
  if (showSection) meta.append(makeElement('span', 'item__section', section.title));
  meta.append(...(owners.length ? owners.map(name => makeElement('span', 'chip' + (name === myName && item.assignees.some(isMe) ? ' chip--me' : ''), name)) : [makeElement('span', 'pill pill--tbd', 'à désigner')]));
  if (item.open_to_all) meta.append(makeElement('span', 'pill pill--info', 'ouvert à tous'));
  if (item.offset_days !== null) meta.append(makeElement('span', 'item__due', formatDue(item)));
  main.append(text, meta);
  li.append(box, main);
  if (canClaimItem(item)) li.append(makeButton('Je m\'en occupe', 'item__claim', () => claimForMe(item, section)));
  if (isOpen) li.append(buildItemEditor(item, section));
  return li;
}
