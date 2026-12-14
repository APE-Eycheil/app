// ═══════════════════════════════════════════════════════════════════════════════
// CHECKLIST — onglet d'un événement : une carte par check-list (section), ses tâches (item-edit.js),
// ajout de tâche, bibliothèque de lignes, gestes du bureau (renommer, supprimer, modèle, ajouter une check-list).
// Écran : « check-list » = section, « tâche » = item.
// ═══════════════════════════════════════════════════════════════════════════════
let openItemId = null; // une seule tâche ouverte à la fois
const collapsedSectionIds = new Set(); // check-lists repliées, le temps de la visite
const sectionCards = new Map();
let lineLibrary = {}; // { titre: [{ text, details, offset_days }] } (loadLineLibrary)

// Remplace la carte d'une check-list (onglet À faire : tout le panneau, une tâche cochée y change de place)
// et remet les chiffres de l'événement à jour.
// Un geste fini sur un thème qui n'est plus dans currentEvent (rechargement arrivé pendant l'écriture) :
// la page relit tout, l'écriture comprise, au lieu de réafficher l'ancien objet.
function refreshSection(section) {
  if (!currentEvent || !currentEvent.sections.includes(section)) {
    if (currentEvent) reloadEvent();
    return;
  }
  const card = sectionCards.get(section.id);
  if (currentEventTab === 'todo') renderEventPanel();
  else if (card) {
    const fresh = buildSectionCard(section);
    card.replaceWith(fresh);
    sectionCards.set(section.id, fresh);
  }
  renderEventStats();
}

function reportSectionError(error) {
  showMessage('event-error', error.message);
}

// ── Ajout d'une tâche ────────────────────────────────────────────────────────
async function addItemToSection(section, fields) {
  showMessage('event-error', '');
  try {
    const row = await saveItem({ section_id: section.id, position: section.items.length, ...fields });
    section.items.push({ ...row, assignees: [], done_by_name: null });
  } catch (e) {
    reportSectionError(e);
  }
  refreshSection(section);
  sectionCards.get(section.id)?.querySelector('.item-add__input').focus();
}

function buildAddItemForm(section) {
  return makeAddForm('Ajouter une tâche…', `Ajouter une tâche à « ${section.title} »`, text => addItemToSection(section, { text }));
}

// « Déjà utilisées dans cette check-list : » + puces « + texte » (textes absents de la carte).
function fillLineLibrary(section, element) {
  const present = section.items.map(item => item.text);
  const lines = (lineLibrary[section.title] || []).filter(line => !present.includes(line.text)).slice(0, 8);
  element.replaceChildren();
  if (lines.length) {
    element.append(makeElement('p', 'form-note', 'Déjà utilisées dans cette check-list :'));
    lines.forEach(line => element.append(makeButton('+ ' + line.text, 'chip chip--add', () => addItemToSection(section, line))));
  }
}

// ── Gestes du bureau ─────────────────────────────────────────────────────────
function buildRenameForm(section, actions) {
  const form = makeElement('form', 'item-add');
  const input = Object.assign(document.createElement('input'), { type: 'text', className: 'form-input', value: section.title, maxLength: 120, required: true });
  input.setAttribute('aria-label', 'Nom de la check-list');
  form.append(input, makeButton('OK', 'btn--accent', () => form.requestSubmit()), makeButton('Annuler', '', () => refreshSection(section)));
  form.addEventListener('submit', async event => {
    event.preventDefault();
    try {
      Object.assign(section, await saveSection({ id: section.id, title: input.value.trim() }));
    } catch (e) {
      reportSectionError(e);
    }
    refreshSection(section);
  });
  actions.replaceChildren(form);
  input.focus();
}

async function removeSection(section) {
  try {
    await deleteSection(section.id);
    currentEvent.sections = currentEvent.sections.filter(entry => entry !== section);
    renderEvent();
  } catch (e) {
    reportSectionError(e);
  }
}

// Champ en place pré-rempli du titre de la check-list ; un modèle de même titre (casse ignorée) refuse l'enregistrement :
// ni doublon, ni remplacement, ni fusion. Le message reste dans le formulaire pour changer le titre.
function buildTemplateForm(section, actions) {
  const form = makeElement('form', 'item-add');
  const input = Object.assign(document.createElement('input'), { type: 'text', className: 'form-input', value: section.title, maxLength: 120, required: true });
  input.setAttribute('aria-label', 'Titre du modèle');
  const error = makeElement('p', 'form-error');
  error.setAttribute('role', 'alert');
  form.append(input, makeButton('Enregistrer', 'btn--accent', () => form.requestSubmit()), makeButton('Annuler', '', () => refreshSection(section)), error);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const title = input.value.trim();
    error.textContent = '';
    showMessage('event-error', '');
    try {
      const taken = (await loadTemplates()).some(template => template.title.trim().toLowerCase() === title.toLowerCase());
      if (taken) {
        error.textContent = `Un modèle « ${title} » existe déjà : choisis un autre titre.`;
        input.focus();
      } else {
        await saveSectionAsTemplate(section.id, title);
        refreshSection(section);
        showMessage('event-info', `Modèle « ${title} » enregistré.`);
      }
    } catch (e) {
      error.textContent = e.message;
    }
  });
  actions.replaceChildren(form);
  input.select();
}

function buildSectionActions(section) {
  const actions = makeElement('div', 'section-card__actions');
  actions.append(
    makeButton('Renommer', 'btn--link', () => buildRenameForm(section, actions)),
    makeButton('Enregistrer cette check-list comme modèle', 'btn--link', () => buildTemplateForm(section, actions)),
    makeConfirmedAction('Supprimer cette check-list', `Supprimer « ${section.title} » et ses ${section.items.length} tâches ? C'est définitif.`, 'Oui, supprimer', () => removeSection(section))
  );
  return actions;
}

// ── Carte d'une check-list ───────────────────────────────────────────────────
function buildSectionCard(section) {
  const card = makeElement('section', 'card section-card');
  const isCollapsed = collapsedSectionIds.has(section.id);
  const lateCount = section.items.filter(isOverdue).length;
  const head = makeElement('button', 'section-card__head');
  head.type = 'button';
  head.setAttribute('aria-expanded', String(!isCollapsed));
  const arrow = makeElement('span', 'section-card__arrow', '▾');
  arrow.setAttribute('aria-hidden', 'true');
  head.append(makeElement('span', 'section-card__title', section.title));
  if (lateCount) head.append(makeElement('span', 'pill pill--late', `${lateCount} en retard`));
  head.append(makeElement('span', 'section-card__count', `${section.items.filter(item => item.done).length}/${section.items.length}`), arrow);

  const body = makeElement('div', 'section-card__body');
  body.hidden = isCollapsed;
  const list = makeElement('ul', 'item-list');
  list.append(...(section.items.length ? section.items.map(item => buildItem(item, section)) : [makeElement('li', 'empty', 'Aucune tâche.')]));
  const library = makeElement('div', 'line-library');
  fillLineLibrary(section, library);
  body.append(list, buildAddItemForm(section), library);
  if (isBureau()) body.append(buildSectionActions(section));

  head.addEventListener('click', () => {
    const willCollapse = !body.hidden;
    body.hidden = willCollapse;
    head.setAttribute('aria-expanded', String(!willCollapse));
    if (willCollapse) collapsedSectionIds.add(section.id);
    else collapsedSectionIds.delete(section.id);
  });
  card.append(head, body);
  return card;
}

// ── Feuille « Ajouter une check-list » ───────────────────────────────────────
async function openAddSectionSheet() {
  const emptyForm = makeElement('form', 'sheet-form');
  const name = Object.assign(document.createElement('input'), { type: 'text', maxLength: 120, required: true });
  emptyForm.append(makeField('Check-list vide : nom', name), makeButton('Créer', 'btn--primary', () => emptyForm.requestSubmit()));
  emptyForm.addEventListener('submit', async event => {
    event.preventDefault();
    try {
      await saveSection({ event_id: currentEvent.id, title: name.value.trim(), position: currentEvent.sections.length });
      closeSheet();
      await reloadEvent();
    } catch (e) {
      closeSheet();
      reportSectionError(e);
    }
  });
  const body = openSheet('Ajouter une check-list', emptyForm);
  try {
    const modelList = await loadTemplates();
    body.append(makeElement('h3', '', 'Ou partir d\'un modèle'));
    modelList.forEach(template => {
      const card = makeElement('div', 'card template-pick');
      const preview = template.template_items.slice(0, 3).map(step => step.text).join(' · ');
      card.append(makeElement('strong', '', template.title), makeElement('p', 'form-note', preview));
      card.append(makeButton('Ajouter', 'btn--accent', async () => {
        try {
          await applyTemplate(currentEvent.id, template.id);
          closeSheet();
          await reloadEvent();
        } catch (e) {
          closeSheet();
          reportSectionError(e);
        }
      }));
      body.append(card);
    });
  } catch (e) {
    body.append(makeElement('p', 'form-error', e.message));
  }
}

// ── Onglet ───────────────────────────────────────────────────────────────────
function renderChecklist(panel, event) {
  sectionCards.clear();
  panel.replaceChildren();
  if (!event.sections.length) panel.append(makeElement('p', 'empty', 'Aucune check-list pour l\'instant.'));
  event.sections.forEach(section => {
    const card = buildSectionCard(section);
    sectionCards.set(section.id, card);
    panel.append(card);
  });
  if (isBureau()) panel.append(makeButton('+ Ajouter une check-list', 'btn--dashed', openAddSectionSheet));
  // La bibliothèque est facultative : elle se remplit quand elle arrive, sans bloquer la page.
  const titles = [...new Set(event.sections.map(section => section.title))];
  loadLineLibrary(titles).then(library => {
    lineLibrary = library;
    event.sections.forEach(section => {
      const element = sectionCards.get(section.id)?.querySelector('.line-library');
      if (element) fillLineLibrary(section, element);
    });
  }).catch(() => {});
}
