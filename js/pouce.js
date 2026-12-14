// ═══════════════════════════════════════════════════════════════════════════════
// COUP D'POUCE — vue `pouce` : « À prendre » (tâches sans personne ou ouvertes à tous) et « Mes coups de pouce ».
// Données : loadOpenItems / loadMyItems ; prendre / rendre / cocher : mêmes gestes que item-edit.js. Messages : #pouce-error.
// ═══════════════════════════════════════════════════════════════════════════════
const POUCE_TABS = [{ id: 'take', label: 'À prendre' }, { id: 'mine', label: 'Mes coups de pouce' }];

let poucePanel = 'take';
let poucePending = []; // tâches à prendre
let pouceMine = [];    // mes tâches, faites comprises

// Une tâche non faite reste proposée même si son événement est terminé ; seul un événement annulé la retire.
const isNotCancelled = item => item.event.status !== 'annule';
const listParticipants = item => item.assignees.length + item.other_people.length;

// Pastille rouge sur l'onglet Coup d'pouce ; 0 = masquée.
function setPouceCount(count) {
  const tab = document.getElementById('tab-pouce');
  tab?.querySelector('.tabbar-btn__count')?.remove();
  if (tab && count > 0) tab.append(makeElement('span', 'tabbar-btn__count', String(count)));
}

function describeItemWhen(item) {
  return `${item.event.title} · ${formatDue(item)}`;
}

// ── À prendre ────────────────────────────────────────────────────────────────
function openItemDetail(item) {
  const body = openSheet(item.text);
  const rows = [['Événement', item.event.title], ['Check-list', item.section_title], ['Pour quand', formatDue(item)],
    ['Qui', listOwnersOrNobody(item)], ['Comment faire', item.details || 'Pas de détail.']];
  rows.forEach(([label, value]) => {
    const row = makeElement('p', 'pouce-detail');
    row.append(makeElement('strong', '', label), makeElement('span', '', value));
    body.append(row);
  });
}

function listOwnersOrNobody(item) {
  return listOwners(item).join(', ') || 'Personne pour l\'instant';
}

// Prendre une tâche (Coup d'pouce ou accueil) : `onTaken` réaffiche la vue appelante, puis popup Merci.
async function takeItem(item, errorId, onTaken) {
  showMessage(errorId, '');
  try {
    await claimItem(item.id);
    item.assignees.push({ id: currentProfile.id, firstname: currentProfile.firstname });
    onTaken();
    // Déjà sur Coup d'pouce : on change d'onglet sans relire (ni nouvelle entrée d'historique).
    showThanks([item.text, describeItemWhen(item)], () => (currentViewName === 'pouce' ? showPouceTab('mine') : showView('pouce', 'mine')));
  } catch (e) {
    showMessage(errorId, e.message);
  }
}

function makeTakeButton(item, errorId, onTaken) {
  return makeButton(item.open_to_all ? 'Je participe aussi' : 'Je m\'en occupe', 'item__claim', () => takeItem(item, errorId, onTaken));
}

function buildTakeCard(item) {
  const card = makeElement('article', 'card pouce-card' + (isOverdue(item) ? ' item--overdue' : ''));
  const body = makeElement('div', 'pouce-card__body');
  if (item.open_to_all) body.append(makeElement('span', 'pill pill--info', `Ouvert à tous · ${listParticipants(item)} participant${listParticipants(item) > 1 ? 's' : ''}`));
  body.append(makeElement('strong', 'pouce-card__text', item.text), makeElement('span', 'pouce-card__list', item.section_title),
    makeElement('span', 'item__due', formatDue(item)),
    makeButton('Lire le détail ›', 'btn--link', () => openItemDetail(item)));
  const foot = makeElement('div', 'pouce-card__foot');
  foot.append(makeTakeButton(item, 'pouce-error', () => {
    poucePending = poucePending.filter(entry => entry !== item);
    pouceMine.push(item);
    renderPouce();
  }));
  card.append(body, foot);
  return card;
}

function renderTake(panel) {
  const events = [...new Map(poucePending.map(item => [item.event.id, item.event])).values()]; // ordre d'urgence conservé
  const intro = makeElement('div', 'pouce-intro');
  intro.append(makeElement('strong', '', 'Personne ne s\'en occupe encore'), makeElement('span', '', 'Touchez une carte pour lire le détail, puis « Je m\'en occupe ».'));
  panel.replaceChildren(...(events.length ? [intro, ...events.flatMap(event => [
    makeElement('h2', '', event.title),
    ...poucePending.filter(item => item.event.id === event.id).map(buildTakeCard)
  ])] : [makeElement('p', 'empty', 'Rien à prendre pour l\'instant : merci !')]));
}

// ── Mes coups de pouce ───────────────────────────────────────────────────────
async function finishItem(item) {
  showMessage('pouce-error', '');
  try {
    const row = await setItemDone(item.id, true);
    Object.assign(item, { done: true, done_by: row.done_by, done_at: row.done_at });
    renderPouce();
    showBravo(() => undoFinish(item));
  } catch (e) {
    showMessage('pouce-error', e.message);
  }
}

async function undoFinish(item) {
  try {
    await setItemDone(item.id, false);
    item.done = false;
    renderPouce();
  } catch (e) {
    showMessage('pouce-error', e.message);
  }
}

async function dropItem(item) {
  showMessage('pouce-error', '');
  try {
    await unclaimItem(item.id);
    item.assignees = item.assignees.filter(person => !isMe(person));
    pouceMine = pouceMine.filter(entry => entry !== item);
    if (hasNoOwner(item) || item.open_to_all) poucePending.push(item);
    renderPouce();
    showBye([item.text], () => retakeItem(item));
  } catch (e) {
    showMessage('pouce-error', e.message);
  }
}

async function retakeItem(item) {
  try {
    await claimItem(item.id);
    item.assignees.push({ id: currentProfile.id, firstname: currentProfile.firstname });
    poucePending = poucePending.filter(entry => entry !== item);
    pouceMine.push(item);
    renderPouce();
  } catch (e) {
    showMessage('pouce-error', e.message);
  }
}

function buildMineCard(item) {
  const card = makeElement('article', 'card pouce-card' + (item.done ? ' pouce-card--done' : '') + (isOverdue(item) ? ' item--overdue' : ''));
  const text = makeElement('div', 'pouce-card__body');
  text.append(makeElement('strong', 'pouce-card__text', item.text), makeElement('span', 'pouce-card__list', describeItemWhen(item)));
  card.append(text);
  if (item.done) {
    const tick = makeElement('span', 'pouce-card__tick', '✓');
    tick.setAttribute('aria-hidden', 'true');
    card.prepend(tick);
    text.append(makeElement('span', 'pouce-card__done', item.done_at ? 'Fait le ' + new Date(item.done_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : 'Fait'));
  } else {
    const row = makeElement('div', 'btn-row');
    row.append(makeButton('C\'est fait', 'btn--accent', () => finishItem(item)), makeButton('Me retirer', '', () => dropItem(item)));
    card.append(row);
  }
  return card;
}

function renderMine(panel) {
  const current = pouceMine.filter(item => !item.done && isNotCancelled(item));
  const finished = pouceMine.filter(item => item.done);
  const banner = makeElement('div', 'pouce-banner');
  banner.append(makeElement('span', 'pouce-banner__count', String(finished.length)),
    makeElement('span', '', finished.length ? `coup${finished.length > 1 ? 's' : ''} de pouce finalisé${finished.length > 1 ? 's' : ''}, bravo !` : 'Pas encore de coup de pouce finalisé.'));
  panel.replaceChildren(banner, makeElement('h2', '', 'En cours'),
    ...(current.length ? current.map(buildMineCard) : [makeElement('p', 'empty', 'Rien en cours.')]),
    makeElement('h2', '', 'Finalisés'),
    ...(finished.length ? finished.map(buildMineCard) : [makeElement('p', 'empty', 'Rien de finalisé pour l\'instant.')]));
}

// ── Vue ──────────────────────────────────────────────────────────────────────
function renderPouce() {
  makeTabs(document.getElementById('pouce-tabs'), POUCE_TABS, poucePanel, showPouceTab);
  const panel = document.getElementById('pouce-panel');
  if (poucePanel === 'take') renderTake(panel);
  else renderMine(panel);
  setPouceCount(poucePending.length);
}

function showPouceTab(id) {
  poucePanel = id;
  renderPouce();
}

async function initPouce(tab = 'take') {
  poucePanel = tab;
  showMessage('pouce-error', '');
  try {
    [poucePending, pouceMine] = await Promise.all([loadOpenItems(), loadMyItems()]);
    renderPouce();
  } catch (e) {
    showMessage('pouce-error', e.message);
  }
}
