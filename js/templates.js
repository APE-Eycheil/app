// ═══════════════════════════════════════════════════════════════════════════════
// MODÈLES DE CHECK-LISTS — lecture pour tous ; bureau / admin : renommer, créer, supprimer un modèle,
// éditer ses étapes en place (texte, détails, J-x), ajouter / supprimer une étape. Étapes triées par J-x.
// ═══════════════════════════════════════════════════════════════════════════════
let templates = [];

function reportTemplateError(error) {
  showMessage('templates-error', error.message);
}

// J-x croissant, sans date à la fin (tri stable).
function sortStepsByOffset(template) {
  const key = step => step.offset_days === null ? Number.MAX_SAFE_INTEGER : step.offset_days;
  template.template_items.sort((a, b) => key(a) - key(b));
  template.template_items.forEach((step, index) => { step.position = index; });
}

function redrawTemplate(template) {
  const card = document.querySelector(`[data-template-id="${template.id}"]`);
  if (card) card.replaceWith(buildTemplateCard(template));
}

// `redraw` : le J-x a changé, on retrie, on enregistre l'ordre et on redessine la carte.
async function saveStep(template, step, fields, redraw = false) {
  showMessage('templates-error', '');
  try {
    Object.assign(step, await saveTemplateItem({ id: step.id, ...fields }));
    if (redraw) {
      sortStepsByOffset(template);
      await savePositions('template_items', template.template_items.map(entry => entry.id));
    }
  } catch (e) {
    reportTemplateError(e);
  }
  if (redraw) redrawTemplate(template);
}

function formatStepOffset(step) {
  return step.offset_days === null ? 'Sans date' : formatOffset(step.offset_days);
}

function buildStepRow(template, step) {
  const row = makeElement('li', 'step-row');
  const text = Object.assign(document.createElement('input'), { type: 'text', className: 'form-input', value: step.text, maxLength: 300 });
  text.setAttribute('aria-label', 'Texte de l\'étape');
  text.addEventListener('change', () => {
    if (text.value.trim()) saveStep(template, step, { text: text.value.trim() });
    else text.value = step.text;
  });
  const details = Object.assign(document.createElement('input'), { type: 'text', className: 'form-input', value: step.details || '', maxLength: 1000, placeholder: 'Détails (le comment)' });
  details.setAttribute('aria-label', 'Détails de l\'étape');
  details.addEventListener('change', () => saveStep(template, step, { details: details.value }));
  const remove = makeButton('✕', 'btn--danger', async () => {
    try {
      await deleteTemplateItem(step.id);
      template.template_items = template.template_items.filter(entry => entry !== step);
    } catch (e) {
      reportTemplateError(e);
    }
    redrawTemplate(template);
  });
  remove.setAttribute('aria-label', `Supprimer l'étape « ${step.text} »`);
  row.append(text, details, makeOffsetEditor(step.offset_days, formatStepOffset(step), offset => saveStep(template, step, { offset_days: offset }, true)), remove);
  return row;
}

function buildAddStepForm(template) {
  const form = makeElement('form', 'item-add');
  const input = Object.assign(document.createElement('input'), { type: 'text', className: 'form-input item-add__input', placeholder: 'Ajouter une étape…', maxLength: 300 });
  input.setAttribute('aria-label', `Ajouter une étape à « ${template.title} »`);
  const add = makeButton('➕', 'btn--accent', () => form.requestSubmit());
  add.setAttribute('aria-label', 'Ajouter');
  form.append(input, add);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (input.value.trim()) {
      try {
        template.template_items.push(await saveTemplateItem({ template_id: template.id, text: input.value.trim(), position: template.template_items.length }));
      } catch (e) {
        reportTemplateError(e);
      }
      redrawTemplate(template);
      document.querySelector(`[data-template-id="${template.id}"] .item-add__input`).focus();
    }
  });
  return form;
}

function buildTemplateCard(template) {
  const card = makeElement('section', 'card template-card');
  card.dataset.templateId = template.id;
  const steps = makeElement('ul', 'step-list');
  if (isBureau()) {
    const title = Object.assign(document.createElement('input'), { type: 'text', value: template.title, maxLength: 120 });
    title.addEventListener('change', async () => {
      showMessage('templates-error', '');
      if (title.value.trim()) {
        try {
          Object.assign(template, await saveTemplate({ id: template.id, title: title.value.trim() }));
        } catch (e) {
          reportTemplateError(e);
        }
      }
      title.value = template.title;
    });
    card.append(makeField('Nom du modèle', title));
    steps.append(...template.template_items.map(step => buildStepRow(template, step)));
    card.append(steps, buildAddStepForm(template), makeConfirmedAction('Supprimer ce modèle', `Supprimer le modèle « ${template.title} » et ses ${template.template_items.length} étapes ? Les événements déjà créés ne changent pas.`, 'Oui, supprimer', async () => {
      try {
        await deleteTemplate(template.id);
        templates = templates.filter(entry => entry !== template);
        renderTemplates();
      } catch (e) {
        reportTemplateError(e);
      }
    }));
  } else {
    card.append(makeElement('h2', '', template.title));
    template.template_items.forEach(step => {
      const row = makeElement('li', 'step-row step-row--read');
      row.append(makeElement('span', 'item__due', formatStepOffset(step)), makeElement('span', '', step.text));
      steps.append(row);
    });
    card.append(steps);
  }
  return card;
}

function renderTemplates() {
  document.getElementById('templates-list').replaceChildren(...(templates.length ? templates.map(buildTemplateCard) : [makeElement('p', 'empty', 'Aucun modèle pour l\'instant.')]));
}

function openNewTemplateSheet() {
  const form = makeElement('form', 'sheet-form');
  const name = Object.assign(document.createElement('input'), { type: 'text', maxLength: 120, required: true });
  form.append(makeField('Nom du modèle', name), makeButton('Créer', 'btn--primary', () => form.requestSubmit()));
  form.addEventListener('submit', async event => {
    event.preventDefault();
    try {
      templates.push({ ...(await saveTemplate({ title: name.value.trim(), position: templates.length })), template_items: [] });
      renderTemplates();
    } catch (e) {
      reportTemplateError(e);
    }
    closeSheet();
  });
  openSheet('Nouveau modèle', form);
}

async function initTemplates() {
  showMessage('templates-error', '');
  document.getElementById('btn-new-template').hidden = !isBureau();
  try {
    templates = await loadTemplates();
    renderTemplates();
  } catch (e) {
    reportTemplateError(e);
  }
}

document.getElementById('btn-new-template').addEventListener('click', openNewTemplateSheet);
