// ═══════════════════════════════════════════════════════════════════════════════
// ACCUEIL — bonjour, bouton Coup d'pouce, prochain événement, mes coups de pouce en cours.
// Données : loadOpenItems (compteur), loadEvents, loadMyItems. Messages : #home-error.
// ═══════════════════════════════════════════════════════════════════════════════
const MAX_HOME_ITEMS = 5;

// Prochain événement : le premier ouvert daté d'aujourd'hui ou après (loadEvents range par date).
function findNextEvent(events) {
  return events.find(event => event.start_date && event.start_date >= todayString() && !CLOSED_EVENT_STATUSES.includes(event.status)) || null;
}

function buildNextEventCard(event) {
  const card = makeElement('button', 'card event-card home-next');
  card.type = 'button';
  const head = makeElement('span', 'event-card__head');
  head.append(makeElement('strong', 'event-card__title', event.title), ...[makeEventPill(event)].filter(Boolean));
  card.append(makeElement('span', 'home-next__label', 'Prochain événement'), head, makeElement('span', 'event-card__when', describeEventWhen(event)),
    makeProgress(event.doneCount, event.itemCount));
  const counts = makeElement('span', 'event-card__counts', `${event.doneCount}/${event.itemCount} faites`);
  if (event.overdueCount) counts.append(makeElement('span', 'pill pill--late', `${event.overdueCount} en retard`));
  card.append(counts);
  card.addEventListener('click', () => showView('event', event.id));
  return card;
}

// Ligne : case à cocher + texte (ouvre l'événement) + échéance.
function buildHomeItem(item) {
  const li = makeElement('li', 'item' + (isOverdue(item) ? ' item--overdue' : ''));
  const box = makeElement('button', 'checkbox');
  box.type = 'button';
  box.setAttribute('role', 'checkbox');
  box.setAttribute('aria-checked', 'false');
  box.setAttribute('aria-label', `Cocher : ${item.text}`);
  box.addEventListener('click', () => finishHomeItem(item, li));
  const main = makeElement('div', 'item__main');
  const text = makeButton(item.text, 'item__text', () => showView('event', item.event.id));
  main.append(text, makeElement('span', 'item__due', describeItemWhen(item)));
  li.append(box, main);
  return li;
}

async function finishHomeItem(item, row) {
  showMessage('home-error', '');
  try {
    await setItemDone(item.id, true);
    row.remove();
    showBravo(async () => {
      try {
        await setItemDone(item.id, false);
      } catch (e) {
        showMessage('home-error', e.message);
      }
      initHome();
    });
  } catch (e) {
    showMessage('home-error', e.message);
  }
}

function renderHome(openItems, events, myItems) {
  const pouceCount = openItems.length;
  const hello = makeElement('div', 'home-hello');
  hello.append(makeElement('h2', '', `Bonjour ${currentProfile.firstname}`), makeElement('p', 'form-note', new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })));
  const pouce = makeButton('', 'home-pouce', () => showView('pouce'));
  pouce.append(makeElement('strong', '', 'Coup d\'pouce'),
    makeElement('span', '', pouceCount ? `${pouceCount} tâche${pouceCount > 1 ? 's' : ''} attendent quelqu'un` : 'Rien n\'attend personne : merci !'));
  const nextEvent = findNextEvent(events);
  const current = myItems.filter(item => !item.done && !CLOSED_EVENT_STATUSES.includes(item.event.status))
    .sort((a, b) => Number(isOverdue(b)) - Number(isOverdue(a))); // en retard d'abord (tri stable : échéance conservée)
  const list = makeElement('ul', 'item-list');
  list.append(...current.slice(0, MAX_HOME_ITEMS).map(buildHomeItem));
  const mine = makeElement('section', 'card');
  mine.append(makeElement('h2', '', 'Mes coups de pouce en cours'),
    ...(current.length ? [list] : [makeElement('p', 'empty', 'Aucun coup de pouce en cours.')]),
    makeButton('Tous mes coups de pouce, finalisés compris ›', 'btn--link', () => { poucePanel = 'mine'; showView('pouce'); }));
  document.getElementById('home-content').replaceChildren(hello, pouce, ...(nextEvent ? [buildNextEventCard(nextEvent)] : []), mine);
}

async function initHome() {
  showMessage('home-error', '');
  try {
    const [openItems, events, myItems] = await Promise.all([loadOpenItems(), loadEvents(), loadMyItems()]);
    setPouceCount(openItems.length);
    renderHome(openItems, events, myItems);
  } catch (e) {
    showMessage('home-error', e.message);
  }
}
