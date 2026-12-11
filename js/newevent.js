// ═══════════════════════════════════════════════════════════════════════════════
// NOUVEL ÉVÉNEMENT — page complète (bureau / admin) : l'événement, les leçons de la dernière fois,
// « Que reprendre ? » (dernière édition / modèles, thème par thème et tâche par tâche), bandeau de création.
// Les thèmes de même titre fusionnent côté page ; un seul appel createEvent(event, sections).
// ═══════════════════════════════════════════════════════════════════════════════
const NEW_EVENT_TYPES = Object.keys(EVENT_TYPE_LABELS).filter(type => type !== 'asso');
const PICK_TABS = [{ id: 'last', label: 'Dernière édition' }, { id: 'models', label: 'Modèles' }];

// Un groupe = un thème proposé : { title, templateId, items: [{ text, details, offset_days, checked }] }.
let newEvent = null;

function makeLastEditionGroups(edition) {
  const sections = edition ? edition.sections : [];
  return sections.map(section => ({ title: section.title, templateId: null, items: section.items.map(item => ({ text: item.text, details: item.details, offset_days: item.offset_days, checked: true })) }));
}

function makeModelGroups(templates) {
  return templates.map(template => ({ title: template.title, templateId: template.id, items: template.template_items.map(step => ({ text: step.text, details: step.details, offset_days: step.offset_days, checked: false })) }));
}

// « J-13 · ven. 27 févr. » : la date est recalculée depuis la date saisie ; sans date, seulement le J-x.
function describePickedDue(item) {
  let text = 'Sans date';
  if (item.offset_days !== null) {
    text = formatOffset(item.offset_days);
    if (newEvent.start_date) text += ' · ' + formatShortDate(addDays(newEvent.start_date, item.offset_days));
  }
  return text;
}

// Fusion par titre (sans tenir compte de la casse) ; une tâche de même texte n'est reprise qu'une fois.
function mergeSections(groups) {
  const sections = [];
  groups.forEach(group => {
    const picked = group.items.filter(item => item.checked);
    if (picked.length) {
      let section = sections.find(entry => entry.title.trim().toLowerCase() === group.title.trim().toLowerCase());
      if (!section) {
        section = { title: group.title, template_id: group.templateId, items: [] };
        sections.push(section);
      }
      section.template_id = section.template_id || group.templateId;
      picked.forEach(item => {
        if (!section.items.some(entry => entry.text.trim().toLowerCase() === item.text.trim().toLowerCase())) {
          section.items.push({ text: item.text, details: item.details, offset_days: item.offset_days });
        }
      });
    }
  });
  return sections;
}

function makePickBox(label, state, onToggle) {
  const box = makeElement('button', 'checkbox');
  box.type = 'button';
  box.setAttribute('role', 'checkbox');
  box.setAttribute('aria-checked', state);
  box.setAttribute('aria-label', label);
  box.addEventListener('click', onToggle);
  return box;
}

function buildPickCard(group) {
  const checkedCount = group.items.filter(item => item.checked).length;
  const state = checkedCount === 0 ? 'false' : checkedCount === group.items.length ? 'true' : 'mixed';
  const isOpen = newEvent.openGroups.has(group);
  const card = makeElement('section', 'card section-card');
  const head = makeElement('div', 'pick-head');
  const toggle = makeElement('button', 'section-card__head pick-head__toggle');
  toggle.type = 'button';
  toggle.setAttribute('aria-expanded', String(isOpen));
  toggle.append(makeElement('span', 'section-card__title', group.title), makeElement('span', 'section-card__count', `${checkedCount}/${group.items.length}`), makeElement('span', 'section-card__arrow', '▾'));
  toggle.addEventListener('click', () => {
    if (isOpen) newEvent.openGroups.delete(group);
    else newEvent.openGroups.add(group);
    renderPickPanel();
  });
  head.append(makePickBox(`Tout reprendre : ${group.title}`, state, () => {
    group.items.forEach(item => { item.checked = state !== 'true'; });
    renderPickPanel();
  }), toggle);
  card.append(head);
  if (isOpen) {
    const list = makeElement('ul', 'item-list section-card__body');
    group.items.forEach(item => {
      const row = makeElement('li', 'item');
      const main = makeElement('div', 'item__main');
      main.append(makeElement('span', 'item__text', item.text), makeElement('div', 'item__meta', ''));
      main.lastChild.append(makeElement('span', 'item__due', describePickedDue(item)));
      row.append(makePickBox(`Reprendre : ${item.text}`, String(item.checked), () => { item.checked = !item.checked; renderPickPanel(); }), main);
      list.append(row);
    });
    card.append(list);
  }
  return card;
}

function renderPickPanel() {
  const groups = newEvent.groups[newEvent.pickTab];
  const panel = document.getElementById('newevent-picks');
  const toolbar = makeElement('div', 'btn-row');
  toolbar.append(makeButton('Tout cocher', 'btn--link', () => { groups.forEach(group => group.items.forEach(item => { item.checked = true; })); renderPickPanel(); }),
    makeButton('Tout décocher', 'btn--link', () => { groups.forEach(group => group.items.forEach(item => { item.checked = false; })); renderPickPanel(); }));
  const emptyText = newEvent.pickTab === 'last' ? 'Pas de dernière édition pour ce type : pars d\'un modèle.' : 'Aucun modèle.';
  panel.replaceChildren(...(groups.length ? [toolbar, ...groups.map(buildPickCard)] : [makeElement('p', 'empty', emptyText)]));
  const tabs = document.getElementById('newevent-tabs');
  tabs.replaceChildren(...PICK_TABS.map(tab => {
    const button = makeButton(tab.label, 'tab', () => { newEvent.pickTab = tab.id; renderPickPanel(); });
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-selected', String(tab.id === newEvent.pickTab));
    return button;
  }));
  const sections = mergeSections([...newEvent.groups.last, ...newEvent.groups.models]);
  const taskCount = sections.reduce((total, section) => total + section.items.length, 0);
  const sectionCount = sections.length;
  document.getElementById('newevent-summary').textContent = `${taskCount} ${taskCount > 1 ? 'tâches' : 'tâche'} dans ${sectionCount} ${sectionCount > 1 ? 'check-lists' : 'check-list'}`;
}

function renderLessons() {
  const box = document.getElementById('newevent-lessons');
  const edition = newEvent.lastEdition;
  box.hidden = !(edition && edition.lessons);
  box.replaceChildren(...(box.hidden ? [] : [makeElement('h2', '', `Leçons de la dernière fois : ${edition.title}`), makeElement('p', 'history-text', edition.lessons)]));
}

// Charge la dernière édition du type et remet la sélection par défaut (dernière édition cochée, modèles non).
async function loadPickSources() {
  showMessage('newevent-error', '');
  try {
    newEvent.lastEdition = await loadLastEdition(newEvent.type);
    newEvent.groups.last = makeLastEditionGroups(newEvent.lastEdition);
  } catch (e) {
    showMessage('newevent-error', e.message);
  }
  newEvent.groups.models.forEach(group => group.items.forEach(item => { item.checked = false; }));
  newEvent.openGroups.clear();
  renderLessons();
  renderPickPanel();
}

function buildNewEventForm() {
  const type = makeElement('select');
  NEW_EVENT_TYPES.forEach(value => type.append(Object.assign(makeElement('option', '', EVENT_TYPE_LABELS[value]), { value })));
  type.value = newEvent.type;
  const title = Object.assign(document.createElement('input'), { type: 'text', maxLength: 120, value: newEvent.title });
  const date = Object.assign(document.createElement('input'), { type: 'date' });
  const time = Object.assign(document.createElement('input'), { type: 'time' });
  const place = Object.assign(document.createElement('input'), { type: 'text', maxLength: 200 });
  type.addEventListener('change', () => {
    newEvent.type = type.value;
    if (!newEvent.titleEdited) {
      newEvent.title = EVENT_TYPE_LABELS[type.value];
      title.value = newEvent.title;
    }
    loadPickSources();
  });
  title.addEventListener('input', () => { newEvent.title = title.value; newEvent.titleEdited = true; });
  date.addEventListener('change', () => { newEvent.start_date = date.value || null; renderPickPanel(); });
  time.addEventListener('change', () => { newEvent.start_time = time.value || null; });
  place.addEventListener('input', () => { newEvent.place = place.value; });
  document.getElementById('newevent-form').replaceChildren(makeField('Type', type), makeField('Nom', title), makeField('Date (facultative)', date), makeField('Heure', time), makeField('Lieu', place));
}

async function submitNewEvent() {
  showMessage('newevent-error', '');
  const sections = mergeSections([...newEvent.groups.last, ...newEvent.groups.models]);
  let message = '';
  if (!newEvent.title.trim()) message = 'Donne un nom à l\'événement.';
  else {
    const button = document.getElementById('btn-create-event');
    button.disabled = true;
    try {
      const eventId = await createEvent({ title: newEvent.title.trim(), type: newEvent.type, start_date: newEvent.start_date, start_time: newEvent.start_time, place: newEvent.place.trim() }, sections);
      showView('event', eventId);
    } catch (e) {
      message = e.message;
    }
    button.disabled = false;
  }
  showMessage('newevent-error', message);
}

async function initNewEvent() {
  const type = NEW_EVENT_TYPES[0];
  newEvent = { type, title: EVENT_TYPE_LABELS[type], titleEdited: false, start_date: null, start_time: null, place: '', pickTab: 'last',
    lastEdition: null, groups: { last: [], models: [] }, openGroups: new Set() };
  showMessage('newevent-error', '');
  buildNewEventForm();
  try {
    newEvent.groups.models = makeModelGroups(await loadTemplates());
  } catch (e) {
    showMessage('newevent-error', e.message);
  }
  await loadPickSources();
}

document.getElementById('btn-create-event').addEventListener('click', submitNewEvent);
