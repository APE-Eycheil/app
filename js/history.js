// ═══════════════════════════════════════════════════════════════════════════════
// HISTORIQUE — onglet d'un événement : leçons de cette édition, leçons de la dernière, journal.
// « Vie de l'asso » n'a pas de leçons (0009 refuse la colonne) : journal seulement.
// ═══════════════════════════════════════════════════════════════════════════════
function buildLessonsCard(event) {
  const card = makeElement('section', 'card');
  card.append(makeElement('h2', '', 'Leçons de cette édition'));
  if (isBureau()) {
    const lessons = Object.assign(document.createElement('textarea'), { value: event.lessons || '', rows: 5 });
    const saved = makeElement('p', 'form-info', 'Enregistré.');
    saved.hidden = true;
    lessons.addEventListener('change', async () => {
      saved.hidden = true;
      try {
        Object.assign(event, await saveEvent({ id: event.id, lessons: lessons.value }));
        saved.hidden = false;
      } catch (e) {
        showMessage('event-error', e.message);
      }
    });
    card.append(makeField('Ce qui a marché, ce qui est à prévoir la prochaine fois', lessons), saved);
  } else {
    card.append(makeElement('p', event.lessons ? 'history-text' : 'empty', event.lessons || 'Pas encore de leçons.'));
  }
  return card;
}

function buildLastEditionCard(lastEdition) {
  const card = makeElement('section', 'card');
  card.append(makeElement('h2', '', `Leçons de ${lastEdition.title}`));
  card.append(makeElement('p', lastEdition.lessons ? 'history-text' : 'empty', lastEdition.lessons || 'Pas de leçons notées.'));
  return card;
}

// Une phrase par ligne du journal ; actor_name nul = geste sans compte (import).
function describeLogEntry(entry) {
  const actor = entry.actor_name || 'Quelqu\'un';
  const target = entry.profile_name && entry.profile_name !== entry.actor_name ? entry.profile_name : null;
  const task = `« ${entry.item_text} »`;
  const phrases = {
    cree: `${actor} a créé l'événement`,
    coche: `${actor} a coché ${task}${target ? ` pour ${target}` : ''}`,
    decoche: `${actor} a décoché ${task}${target ? ` pour ${target}` : ''}`,
    pris: `${actor} s'occupe de ${task}`,
    rendu: `${actor} ne s'occupe plus de ${task}`,
    designe: `${target || actor} a été désigné pour ${task}${target ? ` par ${actor} (admin)` : ''}`,
    retire: `${target || actor} a été retiré de ${task}${target ? ` par ${actor} (admin)` : ''}`
  };
  return phrases[entry.action];
}

function buildLogCard(log) {
  const card = makeElement('section', 'card');
  card.append(makeElement('h2', '', 'Journal'));
  if (log.length) {
    const list = makeElement('ul', 'log-list');
    log.forEach(entry => {
      const when = new Date(entry.created_at).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      const li = makeElement('li', 'log-list__entry');
      li.append(makeElement('span', '', describeLogEntry(entry)), makeElement('span', 'log-list__when', when));
      list.append(li);
    });
    card.append(list);
  } else {
    card.append(makeElement('p', 'empty', 'Rien dans le journal pour l\'instant.'));
  }
  return card;
}

async function renderHistory(panel, event) {
  panel.replaceChildren(makeElement('p', 'empty', 'Chargement…'));
  const hasLessons = event.type !== 'asso';
  try {
    const [lastEdition, log] = await Promise.all([hasLessons ? loadLastEdition(event.type, event) : null, loadEventLog(event.id)]);
    if (currentEventTab === 'history') {
      panel.replaceChildren(...(hasLessons ? [buildLessonsCard(event)] : []), ...(lastEdition ? [buildLastEditionCard(lastEdition)] : []), buildLogCard(log));
    }
  } catch (e) {
    panel.replaceChildren();
    showMessage('event-error', e.message);
  }
}
