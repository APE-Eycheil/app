// ═══════════════════════════════════════════════════════════════════════════════
// ÉVÉNEMENTS — vue `events` (cartes) et vue `event` (en-tête, chiffres, onglets, feuille « Modifier »).
// Le contenu des onglets : checklist.js (Checklist), history.js (Historique).
// ═══════════════════════════════════════════════════════════════════════════════
const EVENT_TYPE_LABELS = {
  loto: 'Loto', noel: 'Fête de Noël', kermesse: 'Kermesse', vtc: 'Vide ta chambre',
  vente: 'Vente', reunion: 'Réunion', asso: 'Vie de l\'asso', autre: 'Autre'
};
const EVENT_STATUS_LABELS = { a_venir: 'À venir', en_cours: 'En cours', termine: 'Terminé', annule: 'Annulé' };
const CLOSED_EVENT_STATUSES = ['termine', 'annule'];
const EVENT_TABS = [{ id: 'checklist', label: 'Checklist' }, { id: 'history', label: 'Historique' }];

let currentEvent = null;
let currentEventTab = 'checklist';

// ── Textes communs ───────────────────────────────────────────────────────────
// « mar. 8 déc. à 19h30 · salle des fêtes »
function describeEventWhen(event) {
  const parts = [];
  if (event.start_date) {
    const time = event.start_time ? ` à ${event.start_time.slice(0, 2)}h${event.start_time.slice(3, 5)}` : '';
    parts.push(formatShortDate(event.start_date) + time);
  } else if (event.type !== 'asso') {
    parts.push('Date à fixer');
  }
  if (event.place) parts.push(event.place);
  return parts.join(' · ');
}

// Pastille : compte à rebours (orange à 7 jours ou moins), « Terminé », « Annulé » ; null sans date.
function makeEventPill(event) {
  let pill = null;
  if (event.status === 'termine') pill = makeElement('span', 'pill pill--open-all', 'Terminé');
  else if (event.status === 'annule') pill = makeElement('span', 'pill pill--late', 'Annulé');
  else if (event.start_date) {
    const days = dayOffset(event.start_date, todayString());
    pill = makeElement('span', 'pill' + (days >= 0 && days <= 7 ? ' pill--soon' : ''), formatCountdown(event.start_date));
  }
  return pill;
}

function makeProgress(doneCount, itemCount) {
  const bar = makeElement('div', 'progress');
  bar.setAttribute('role', 'progressbar');
  bar.setAttribute('aria-valuemin', '0');
  bar.setAttribute('aria-valuemax', String(itemCount));
  bar.setAttribute('aria-valuenow', String(doneCount));
  const fill = makeElement('span');
  fill.style.width = (itemCount ? Math.round(doneCount / itemCount * 100) : 0) + '%'; // valeur calculée
  bar.append(fill);
  return bar;
}

// ── Vue « Événements » ───────────────────────────────────────────────────────
function buildEventCard(event) {
  const card = makeElement('button', 'card event-card');
  card.type = 'button';
  const head = makeElement('span', 'event-card__head');
  head.append(makeElement('strong', 'event-card__title', event.title), ...[makeEventPill(event)].filter(Boolean));
  card.append(head);
  const when = describeEventWhen(event);
  if (when) card.append(makeElement('span', 'event-card__when', when));
  card.append(makeProgress(event.doneCount, event.itemCount));
  const counts = makeElement('span', 'event-card__counts', `${event.doneCount}/${event.itemCount} faites`);
  if (event.overdueCount) counts.append(makeElement('span', 'pill pill--late', `${event.overdueCount} en retard`));
  card.append(counts);
  card.addEventListener('click', () => showView('event', event.id));
  return card;
}

async function initEvents() {
  const list = document.getElementById('events-list');
  showMessage('events-error', '');
  document.getElementById('btn-new-event').hidden = !(isBureau() && VIEWS.newevent);
  try {
    const events = await loadEvents();
    const sorted = [...events.filter(e => !CLOSED_EVENT_STATUSES.includes(e.status)), ...events.filter(e => CLOSED_EVENT_STATUSES.includes(e.status))];
    list.replaceChildren(...(sorted.length ? sorted.map(buildEventCard) : [makeElement('p', 'empty', 'Aucun événement pour l\'instant.')]));
  } catch (e) {
    showMessage('events-error', e.message);
  }
}

// ── Vue « Événement » ────────────────────────────────────────────────────────
function renderEventStats() {
  const items = currentEvent.sections.flatMap(section => section.items);
  const stats = document.getElementById('event-stats');
  stats.replaceChildren();
  [['À faire', items.filter(item => !item.done).length], ['En retard', items.filter(isOverdue).length]].forEach(([label, value]) => {
    const stat = makeElement('div', 'stat');
    stat.append(makeElement('span', 'stat__value', String(value)), makeElement('span', 'stat__label', label));
    stats.append(stat);
  });
}

function renderEventHeader() {
  const header = document.getElementById('event-header');
  header.replaceChildren();
  const line = makeElement('div', 'event-header__line');
  line.append(makeElement('span', 'event-header__when', describeEventWhen(currentEvent)), ...[makeEventPill(currentEvent)].filter(Boolean));
  header.append(line);
  if (isBureau()) header.append(makeButton('Modifier', 'event-header__edit', openEventSheet));
  document.getElementById('topbar-title').textContent = currentEvent.title;
}

function renderEventTabs() {
  const tabs = document.getElementById('event-tabs');
  tabs.replaceChildren(...EVENT_TABS.map(tab => {
    const button = makeButton(tab.label, 'tab', () => { currentEventTab = tab.id; renderEventTabs(); renderEventPanel(); });
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-selected', String(tab.id === currentEventTab));
    return button;
  }));
}

function renderEventPanel() {
  const panel = document.getElementById('event-panel');
  if (currentEventTab === 'checklist') renderChecklist(panel, currentEvent);
  else renderHistory(panel, currentEvent);
}

function renderEvent() {
  renderEventHeader();
  renderEventStats();
  renderEventTabs();
  renderEventPanel();
}

async function reloadEvent(eventId = currentEvent.id) {
  try {
    currentEvent = await loadEventChecklist(eventId);
    if (currentViewName === 'event') renderEvent();
  } catch (e) {
    showMessage('event-error', e.message);
  }
}

async function initEvent(eventId) {
  showMessage('event-error', '');
  showMessage('event-info', '');
  if (!currentEvent || currentEvent.id !== eventId) {
    currentEvent = null;
    currentEventTab = 'checklist';
    openItemId = null;
    collapsedSectionIds.clear();
    document.getElementById('event-header').replaceChildren();
    document.getElementById('event-stats').replaceChildren();
    document.getElementById('event-tabs').replaceChildren();
    document.getElementById('event-panel').replaceChildren(makeElement('p', 'empty', 'Chargement…'));
  }
  await reloadEvent(eventId);
}

// ── Feuille « Modifier l'événement » ─────────────────────────────────────────
function openEventSheet() {
  const event = currentEvent;
  const isAsso = event.type === 'asso'; // « Vie de l'asso » : nom et lieu seulement
  const form = makeElement('form', 'sheet-form');
  const title = Object.assign(document.createElement('input'), { type: 'text', value: event.title, maxLength: 120, required: true });
  const place = Object.assign(document.createElement('input'), { type: 'text', value: event.place || '', maxLength: 120 });
  form.append(makeField('Nom', title));
  const fields = { title, place };
  if (!isAsso) {
    const type = document.createElement('select');
    Object.entries(EVENT_TYPE_LABELS).filter(([id]) => id !== 'asso').forEach(([id, label]) => type.append(new Option(label, id, false, id === event.type)));
    const status = document.createElement('select');
    Object.entries(EVENT_STATUS_LABELS).forEach(([id, label]) => status.append(new Option(label, id, false, id === event.status)));
    const startDate = Object.assign(document.createElement('input'), { type: 'date', value: event.start_date || '' });
    const startTime = Object.assign(document.createElement('input'), { type: 'time', value: (event.start_time || '').slice(0, 5) });
    Object.assign(fields, { type, status, start_date: startDate, start_time: startTime });
    form.append(makeField('Type', type), makeField('Date', startDate), makeField('Heure', startTime));
  }
  form.append(makeField('Lieu', place));
  if (!isAsso) form.append(makeField('Statut', fields.status));
  const error = makeElement('p', 'form-error');
  error.hidden = true;
  error.setAttribute('role', 'alert');
  form.append(error, makeButton('Enregistrer', 'btn--primary', () => form.requestSubmit()));
  form.addEventListener('submit', async submitEvent => {
    submitEvent.preventDefault();
    const values = Object.fromEntries(Object.entries(fields).map(([name, control]) => [name, control.value]));
    try {
      await saveEvent({ id: event.id, ...values });
      closeSheet();
      await reloadEvent();
    } catch (e) {
      error.textContent = e.message;
      error.hidden = false;
    }
  });
  const body = openSheet('Modifier l\'événement', form);
  if (!isAsso) {
    body.append(makeConfirmedAction('Supprimer l\'événement', `Supprimer « ${event.title} » avec ses check-lists et tâches ? C'est définitif.`, 'Oui, supprimer', async () => {
      try {
        await deleteEvent(event.id);
        closeSheet();
        currentEvent = null;
        showView('events');
      } catch (e) {
        error.textContent = e.message;
        error.hidden = false;
      }
    }));
  }
}

// Retour au premier plan : la check-list a pu changer ailleurs (sauf pendant une saisie).
document.addEventListener('visibilitychange', () => {
  const isTyping = document.activeElement?.matches('input, textarea, select') || !document.getElementById('popup-layer').hidden;
  if (document.visibilityState === 'visible' && currentViewName === 'event' && currentEvent && !isTyping) reloadEvent();
});

document.getElementById('btn-new-event').addEventListener('click', () => showView('newevent'));
