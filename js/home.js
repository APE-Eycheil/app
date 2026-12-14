// ═══════════════════════════════════════════════════════════════════════════════
// ACCUEIL — bonjour, bouton Coup d'pouce, tâches à prendre en priorité, prochain événement, mes coups de pouce en cours.
// Données : loadOpenItems (compteur), loadEvents, loadMyItems. Messages : #home-error.
// ═══════════════════════════════════════════════════════════════════════════════
const MAX_HOME_ITEMS = 5;
const MAX_HOME_TAKE = 3;

// Prochain événement : le premier ouvert daté d'aujourd'hui ou après (loadEvents range par date).
function findNextEvent(events) {
  return events.find(event => event.start_date && event.start_date >= todayString() && !CLOSED_EVENT_STATUSES.includes(event.status)) || null;
}

// Ligne : case à cocher + texte (ouvre l'événement) + échéance.
function buildHomeItem(item) {
  const li = makeElement('li', 'item' + (isOverdue(item) ? ' item--overdue' : ''));
  const box = makeCheckbox(`Cocher : ${item.text}`, false, () => finishHomeItem(item, li));
  const main = makeElement('div', 'item__main');
  const text = makeButton(item.text, 'item__text', () => showView('event', item.event.id));
  main.append(text, makeElement('span', 'item__due', describeItemWhen(item)));
  li.append(box, main);
  return li;
}

// Tâche à prendre : texte (ouvre le détail) + événement · échéance + « Je m'en occupe » direct.
function buildHomeTake(item) {
  const li = makeElement('li', 'item home-take' + (isOverdue(item) ? ' item--overdue' : ''));
  const main = makeElement('div', 'item__main');
  main.append(makeButton(item.text, 'item__text', () => openItemDetail(item)), makeElement('span', 'item__due', describeItemWhen(item)));
  li.append(main, makeTakeButton(item, 'home-error', initHome));
  return li;
}

// Les plus urgentes d'abord : loadOpenItems range déjà par échéance. Rien à prendre : pas de bloc.
function buildHomeTakeBlock(openItems) {
  const block = [];
  if (openItems.length) {
    const list = makeElement('ul', 'item-list');
    list.append(...openItems.slice(0, MAX_HOME_TAKE).map(buildHomeTake));
    const card = makeElement('section', 'card');
    card.append(list);
    block.push(makeElement('h2', 'home-take__title', 'À prendre en priorité'), card,
      makeButton('Tout voir dans Coup d\'pouce ›', 'btn--link', () => showView('pouce')));
  }
  return block;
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
  const pouceText = makeElement('span', 'home-pouce__text');
  pouceText.append(makeElement('strong', '', 'Coup d\'pouce'),
    makeElement('span', '', pouceCount ? `${pouceCount} tâche${pouceCount > 1 ? 's' : ''} attendent quelqu'un` : 'Rien n\'attend personne : merci !'));
  const pouceIcon = makeElement('span', 'home-pouce__icon');
  pouceIcon.innerHTML = '<svg width="30" height="30" viewBox="0 0 24 24" stroke-width="2" aria-hidden="true"><path d="M7 10v10H4V10z"/><path d="M7 10l4-7a2 2 0 0 1 2.6 1.6L13 9h5.4a2 2 0 0 1 2 2.4l-1.3 6.8A2 2 0 0 1 17.1 20H7"/></svg>'; // constante, pas de donnée
  const pouceArrow = makeElement('span');
  pouceArrow.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" stroke-width="2.4" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
  pouce.append(pouceIcon, pouceText, pouceArrow);
  const nextEvent = findNextEvent(events);
  const current = myItems.filter(item => !item.done && isNotCancelled(item))
    .sort((a, b) => Number(isOverdue(b)) - Number(isOverdue(a))); // en retard d'abord (tri stable : échéance conservée)
  const list = makeElement('ul', 'item-list');
  list.append(...current.slice(0, MAX_HOME_ITEMS).map(buildHomeItem));
  const mineHead = makeElement('div', 'home-mine__head');
  mineHead.append(makeElement('h2', '', 'Mes coups de pouce en cours'), makeElement('p', 'form-note', 'Ce que vous avez pris ou qu\'on vous a confié. Cochez quand c\'est fait.'));
  const mine = makeElement('section', 'card');
  mine.append(...(current.length ? [list] : [makeElement('p', 'empty', 'Aucun coup de pouce en cours.')]));
  document.getElementById('home-content').replaceChildren(hello, pouce, ...buildHomeTakeBlock(openItems), ...(nextEvent ? [makeEventCard(nextEvent, 'Prochain événement')] : []), mineHead, mine,
    makeButton('Tous mes coups de pouce, finalisés compris ›', 'btn--link', () => showView('pouce', 'mine')));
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
