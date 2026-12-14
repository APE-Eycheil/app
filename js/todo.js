// ═══════════════════════════════════════════════════════════════════════════════
// À FAIRE — onglet par défaut d'un événement : les tâches non faites de toutes ses check-lists,
// en retard d'abord, puis par échéance (sans date à la fin) ; « Faites (n) » replié en bas.
// Lignes et gestes : buildItem (item-edit.js) ; après un geste, refreshSection réaffiche ce panneau.
// ═══════════════════════════════════════════════════════════════════════════════
let isTodoDoneOpen = false; // bloc « Faites » ouvert, le temps de la visite

// Échéance la plus proche d'abord, sans date à la fin (dates AAAA-MM-JJ : l'ordre des textes suffit).
function compareDueDates(a, b) {
  if (a.due_date === b.due_date) return 0;
  if (!a.due_date) return 1;
  if (!b.due_date) return -1;
  return a.due_date < b.due_date ? -1 : 1;
}

function buildTodoList(entries) {
  const list = makeElement('ul', 'item-list todo-list');
  list.append(...entries.map(({ item, section }) => buildItem(item, section, true)));
  return list;
}

function renderTodo(panel, event) {
  // Ordre des check-lists puis position : le tri (stable) le garde à échéance égale.
  const entries = event.sections.flatMap(section => section.items.map(item => ({ item, section })));
  const pending = entries.filter(({ item }) => !item.done)
    .sort((a, b) => Number(isOverdue(b.item)) - Number(isOverdue(a.item)) || compareDueDates(a.item, b.item));
  const done = entries.filter(({ item }) => item.done);
  const card = makeElement('section', 'card');
  card.append(pending.length ? buildTodoList(pending)
    : makeElement('p', 'empty', entries.length ? 'Tout est fait 🎉' : 'Aucune tâche pour l\'instant.'));
  panel.replaceChildren(card);
  if (done.length) {
    const details = makeElement('details', 'card todo-done');
    details.open = isTodoDoneOpen;
    details.addEventListener('toggle', () => { isTodoDoneOpen = details.open; });
    details.append(makeElement('summary', 'todo-done__summary', `Faites (${done.length})`), buildTodoList(done));
    panel.append(details);
  }
}
