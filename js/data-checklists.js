// ═══════════════════════════════════════════════════════════════════════════════
// DATA — événements, check-lists (sections), tâches (items), modèles.
// Droits : supabase/CLAUDE.md (Invariants). Outils communs (runQuery, expectRows,
// pickFields, loadOwnId, callRpc) : data.js.
// ═══════════════════════════════════════════════════════════════════════════════

// Colonnes accordées à la page par 0007 (created_by, due_date, done_by, done_at : posées par la base).
const EVENT_FIELDS = ['title', 'type', 'start_date', 'start_time', 'end_date', 'place', 'description', 'status', 'lessons'];
const ITEM_UPDATE_FIELDS = ['text', 'details', 'offset_days', 'position', 'open_to_all', 'other_people'];
const ITEM_INSERT_FIELDS = ['section_id', ...ITEM_UPDATE_FIELDS];
const TEMPLATE_FIELDS = ['title', 'description', 'position'];
const TEMPLATE_ITEM_UPDATE_FIELDS = ['text', 'details', 'offset_days', 'position'];
const REORDERABLE_TABLES = ['sections', 'items', 'templates', 'template_items'];

// Personnes d'une tâche : comptes désignés et auteur de la coche (prénoms).
const ITEM_PEOPLE = 'item_assignees(profile_id, profiles(firstname)), done_by_profile:profiles!done_by(firstname)';
const ITEM_EVENT = 'sections!inner(title, events!inner(id, title, type, start_date, status))';
const OPEN_EVENT_STATUSES = ['a_venir', 'en_cours'];

// ── Mise en forme des lignes lues ────────────────────────────────────────────
// item.assignees = [{ id, firstname }], item.done_by_name = prénom de qui a coché.
function withPeople(item) {
  const { item_assignees, done_by_profile, ...rest } = item;
  return {
    ...rest,
    assignees: item_assignees.map(a => ({ id: a.profile_id, firstname: a.profiles ? a.profiles.firstname : '' })),
    done_by_name: done_by_profile ? done_by_profile.firstname : null
  };
}

// item.section_title, item.event = { id, title, type, start_date, status }.
function withEvent(item) {
  const { sections, mine, ...rest } = item;
  return { ...rest, section_title: sections.title, event: sections.events };
}

async function saveRow(table, row, insertFields, updateFields) {
  return row.id
    ? (await expectRows(db.from(table).update(pickFields(row, updateFields)).eq('id', row.id)))[0]
    : runQuery(db.from(table).insert(pickFields(row, insertFields)).select().single());
}

async function deleteRow(table, id) {
  await expectRows(db.from(table).delete().eq('id', id));
}

// ── Événements ───────────────────────────────────────────────────────────────
// Par date (sans date à la fin) ; event.itemCount, doneCount, overdueCount.
async function loadEvents() {
  const events = await runQuery(db.from('events').select('*, sections(items(done, due_date))')
    .order('start_date', { ascending: true, nullsFirst: false }).order('created_at'));
  return events.map(({ sections, ...event }) => {
    const items = sections.flatMap(section => section.items);
    return {
      ...event,
      itemCount: items.length,
      doneCount: items.filter(item => item.done).length,
      overdueCount: items.filter(isOverdue).length
    };
  });
}

// Modification seulement (création : createEvent). « Vie de l'asso » : titre, lieu, description (0009).
async function saveEvent(event) {
  return (await expectRows(db.from('events').update(pickFields(event, EVENT_FIELDS)).eq('id', event.id)))[0];
}

async function deleteEvent(id) {
  await deleteRow('events', id);
}

// sections = [{ title, template_id, items: [{ text, details, offset_days }] }] ; une transaction (RPC).
async function createEvent(event, sections) {
  return callRpc('create_event', { p_event: pickFields(event, EVENT_FIELDS), p_sections: sections });
}

// Dernière édition du même type, avec ses check-lists et tâches (sans personnes), ou null.
// Nouvel événement : la plus récente (sans date à la fin). Historique de currentEvent :
// une autre, strictement antérieure s'il a une date.
async function loadLastEdition(type, currentEvent = null) {
  let query = db.from('events').select('*, sections(*, items(*))').eq('type', type);
  if (currentEvent) query = query.neq('id', currentEvent.id);
  if (currentEvent && currentEvent.start_date) query = query.lt('start_date', currentEvent.start_date);
  const events = await runQuery(query
    .order('start_date', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false })
    .order('position', { referencedTable: 'sections' }).order('position', { referencedTable: 'sections.items' })
    .limit(1));
  return events.length ? events[0] : null;
}

// L'événement, ses check-lists et leurs tâches (withPeople), en une requête.
async function loadEventChecklist(eventId) {
  const event = await runQuery(db.from('events').select(`*, sections(*, items(*, ${ITEM_PEOPLE}))`).eq('id', eventId)
    .order('position', { referencedTable: 'sections' }).order('position', { referencedTable: 'sections.items' })
    .single());
  event.sections.forEach(section => { section.items = section.items.map(withPeople); });
  return event;
}

// Plus récent d'abord. actor_name nul : geste sans compte (migration, import).
async function loadEventLog(eventId) {
  return runQuery(db.from('item_log').select('*').eq('event_id', eventId).order('id', { ascending: false }));
}

// ── Check-lists (sections) ───────────────────────────────────────────────────
async function saveSection(section) {
  return saveRow('sections', section, ['event_id', 'title', 'position', 'template_id'], ['title', 'position']);
}

async function deleteSection(id) {
  await deleteRow('sections', id);
}

// ── Tâches (items) ───────────────────────────────────────────────────────────
// Renvoie la ligne sans personnes (la vue garde les siennes). Cocher : setItemDone.
async function saveItem(item) {
  return saveRow('items', item, ITEM_INSERT_FIELDS, ITEM_UPDATE_FIELDS);
}

async function deleteItem(id) {
  await deleteRow('items', id);
}

// Renvoie la ligne : done_by / done_at posés par la base.
async function setItemDone(id, done) {
  return (await expectRows(db.from('items').update({ done }).eq('id', id)))[0];
}

async function claimItem(itemId) {
  await runQuery(db.from('item_assignees').insert({ item_id: itemId, profile_id: await loadOwnId() }));
}

async function unclaimItem(itemId) {
  await expectRows(db.from('item_assignees').delete().eq('item_id', itemId).eq('profile_id', await loadOwnId()));
}

// Admin : remplace les comptes désignés et les prénoms sans compte. other_people d'abord :
// la garde de la base refuse un non-admin avant tout changement.
async function setItemAssignees(itemId, profileIds, otherPeople) {
  const names = otherPeople.map(name => name.trim()).filter(Boolean);
  await expectRows(db.from('items').update({ other_people: names }).eq('id', itemId));
  const current = (await runQuery(db.from('item_assignees').select('profile_id').eq('item_id', itemId))).map(a => a.profile_id);
  const removed = current.filter(id => !profileIds.includes(id));
  const added = profileIds.filter(id => !current.includes(id));
  if (removed.length) {
    await expectRows(db.from('item_assignees').delete().eq('item_id', itemId).in('profile_id', removed), removed.length);
  }
  if (added.length) {
    await runQuery(db.from('item_assignees').insert(added.map(profileId => ({ item_id: itemId, profile_id: profileId }))));
  }
}

// position = rang dans ids.
async function savePositions(table, ids) {
  if (!REORDERABLE_TABLES.includes(table)) throw new Error(`Table non réordonnable : ${table}`);
  await Promise.all(ids.map((id, index) => expectRows(db.from(table).update({ position: index }).eq('id', id))));
}

// Mes tâches (en cours et faites), tous événements : withPeople + withEvent ; la vue trie et filtre.
async function loadMyItems() {
  const items = await runQuery(db.from('items')
    .select(`*, mine:item_assignees!inner(profile_id), ${ITEM_PEOPLE}, ${ITEM_EVENT}`)
    .eq('mine.profile_id', await loadOwnId())
    .order('due_date', { ascending: true, nullsFirst: false }));
  return items.map(item => withEvent(withPeople(item)));
}

// Coup d'pouce : tâches non faites des événements ouverts, à personne (ni compte ni prénom),
// ou ouvertes à tous sans moi. Les plus urgentes d'abord (sans date à la fin).
async function loadOpenItems() {
  const [items, me] = await Promise.all([
    runQuery(db.from('items').select(`*, ${ITEM_PEOPLE}, ${ITEM_EVENT}`)
      .eq('done', false).in('sections.events.status', OPEN_EVENT_STATUSES)
      .order('due_date', { ascending: true, nullsFirst: false })),
    loadOwnId()
  ]);
  return items.map(item => withEvent(withPeople(item))).filter(item => item.open_to_all
    ? !item.assignees.some(person => person.id === me)
    : item.assignees.length === 0 && item.other_people.length === 0);
}

// Bibliothèque de lignes : { titre: [{ text, details, offset_days }] }, textes uniques,
// modèle de même titre d'abord, puis tâches des check-lists de même titre (tous événements).
// La vue retire les textes déjà sur la carte.
async function loadLineLibrary(titles) {
  const library = {};
  titles.forEach(title => { library[title] = []; });
  if (titles.length) {
    const [templateItems, items] = await Promise.all([
      runQuery(db.from('template_items').select('text, details, offset_days, templates!inner(title)').in('templates.title', titles)
        .order('position')),
      runQuery(db.from('items').select('text, details, offset_days, sections!inner(title)').in('sections.title', titles)
        .order('created_at', { ascending: false }))
    ]);
    const lines = templateItems.map(line => [line.templates.title, line]).concat(items.map(line => [line.sections.title, line]));
    lines.forEach(([title, { text, details, offset_days }]) => {
      if (!library[title].some(line => line.text === text)) library[title].push({ text, details, offset_days });
    });
  }
  return library;
}

// Comptes validés (feuille « Qui s'en occupe… »).
async function loadProfiles() {
  return runQuery(db.from('profiles').select('id, firstname').eq('status', 'valide').order('firstname'));
}

// ── Modèles ──────────────────────────────────────────────────────────────────
// template.template_items rangées par position.
async function loadTemplates() {
  return runQuery(db.from('templates').select('*, template_items(*)')
    .order('position').order('position', { referencedTable: 'template_items' }));
}

async function saveTemplate(template) {
  return saveRow('templates', template, TEMPLATE_FIELDS, TEMPLATE_FIELDS);
}

async function deleteTemplate(id) {
  await deleteRow('templates', id);
}

async function saveTemplateItem(templateItem) {
  return saveRow('template_items', templateItem, ['template_id', ...TEMPLATE_ITEM_UPDATE_FIELDS], TEMPLATE_ITEM_UPDATE_FIELDS);
}

async function deleteTemplateItem(id) {
  await deleteRow('template_items', id);
}

// Ajoute à l'événement une check-list copiée du modèle (en dernier) ; renvoie son id.
async function applyTemplate(eventId, templateId) {
  return callRpc('apply_template', { p_event: eventId, p_template: templateId });
}

// Nouveau modèle (en dernier) depuis une check-list : étapes sans personnes ni cases, J-x gardé ; renvoie son id.
async function saveSectionAsTemplate(sectionId, title) {
  return callRpc('save_section_as_template', { p_section: sectionId, p_title: title });
}
