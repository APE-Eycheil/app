"""Événements, check-lists, historique et modèles, sans compte ni base : les fonctions de données sont remplacées
par un faux « serveur » en mémoire dans la page (données fictives, aucune écriture réelle).

  python tests/events_ui.py
"""
import os, subprocess, sys, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8084
BASE = f'http://localhost:{PORT}/'

failures = []

FAKES = """
window.role = 'bureau';
currentProfile = { id: 'moi', firstname: 'Test', role: 'bureau', is_treasurer: false, status: 'valide' };
window.calls = [];
const today = todayString();
const mk = (id, text, extra = {}) => ({ id, text, details: null, offset_days: -3, due_date: addDays(today, -1), other_people: [], open_to_all: false,
  done: false, done_by: null, done_at: null, position: 0, created_by: 'autre', assignees: [], done_by_name: null, section_id: 's1', ...extra });
window.db_ = {
  event: { id: 'e1', title: '[TEST] Fête', type: 'noel', start_date: addDays(today, 5), start_time: '19:00:00', place: 'Salle', status: 'a_venir', lessons: null,
    sections: [
      { id: 's1', title: 'Boissons', position: 0, items: [
        mk('i1', 'Commander les jus'),
        mk('i2', 'Gobelets', { assignees: [{ id: 'autre', firstname: 'Lucille' }], due_date: addDays(today, 2), offset_days: 7 }),
        mk('i3', 'Frigo', { open_to_all: true, assignees: [{ id: 'autre', firstname: 'Lucille' }] }),
        mk('i4', 'Nappes', { offset_days: null, due_date: null, created_by: 'moi' })] },
      { id: 's2', title: 'Caisse', position: 1, items: [] }] }
};
loadEvents = async () => [{ ...db_.event, sections: undefined, itemCount: 4, doneCount: 1, overdueCount: 2 },
  { id: 'e2', title: 'Vieux loto', type: 'loto', start_date: '2025-03-01', status: 'termine', itemCount: 2, doneCount: 2, overdueCount: 0 },
  { id: 'e3', title: 'Autre', type: 'autre', start_date: addDays(today, 40), status: 'a_venir', itemCount: 0, doneCount: 0, overdueCount: 0 }];
loadEventChecklist = async id => JSON.parse(JSON.stringify(db_.event));
loadLastEdition = async () => ({ title: 'Noël 2025', lessons: 'Prévoir plus de cakes' });
loadEventLog = async () => [{ action: 'coche', actor_name: 'Lucille', profile_name: 'Lucille', item_text: 'Gobelets', created_at: new Date().toISOString() },
  { action: 'cree', actor_name: null, created_at: new Date().toISOString() }];
loadLineLibrary = async () => ({ Boissons: [{ text: 'Gobelets', details: null, offset_days: -3 }, { text: 'Pailles', details: null, offset_days: -3 }], Caisse: [] });
loadProfiles = async () => [{ id: 'moi', firstname: 'Test' }, { id: 'autre', firstname: 'Lucille' }];
loadTemplates = async () => [{ id: 't1', title: 'Boissons', position: 0, template_items: [
  { id: 'ti1', text: 'Choisir', details: null, offset_days: -14, position: 0 }, { id: 'ti2', text: 'Commander', details: null, offset_days: -8, position: 1 }] }];
let counter = 0;
const rowOf = item => { const { assignees, done_by_name, ...row } = item; return row; };
saveItem = async item => { calls.push(['saveItem', item]); return item.id ? { ...item, due_date: item.offset_days === undefined ? addDays(today, -1) : addDays(addDays(today, 5), item.offset_days) } : rowOf({ ...mk('n' + (++counter), item.text), ...item }); };
setItemDone = async (id, done) => { calls.push(['setItemDone', id, done]); return { done_by: 'moi', done_at: new Date().toISOString() }; };
claimItem = async id => { calls.push(['claimItem', id]); };
unclaimItem = async id => { calls.push(['unclaimItem', id]); };
deleteItem = async id => { calls.push(['deleteItem', id]); };
setItemAssignees = async (...args) => { calls.push(['setItemAssignees', ...args]); };
savePositions = async (table, ids) => { calls.push(['savePositions', table, ids]); };
saveEvent = async event => { calls.push(['saveEvent', event]); return { ...db_.event, ...event }; };
deleteEvent = async id => { calls.push(['deleteEvent', id]); };
saveSection = async s => { calls.push(['saveSection', s]); return { ...s }; };
deleteSection = async id => { calls.push(['deleteSection', id]); };
saveSectionAsTemplate = async (id, title) => { calls.push(['saveSectionAsTemplate', id, title]); return 't9'; };
applyTemplate = async (e, t) => { calls.push(['applyTemplate', e, t]); };
saveTemplate = async t => { calls.push(['saveTemplate', t]); return { id: 't2', ...t }; };
deleteTemplate = async id => { calls.push(['deleteTemplate', id]); };
saveTemplateItem = async s => { calls.push(['saveTemplateItem', s]); return { id: s.id || 'ti9', text: 'x', details: null, offset_days: null, position: 0, ...s }; };
deleteTemplateItem = async id => { calls.push(['deleteTemplateItem', id]); };
loadAccounts = async () => [];
signOut = async () => {};
"""


def check(label, condition):
    print(('OK   ' if condition else 'ÉCHEC'), label)
    if not condition:
        failures.append(label)


def calls(page, name=None):
    return [c for c in page.evaluate('calls') if name is None or c[0] == name]


def run(page):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(BASE)
    page.wait_for_selector('#view-login:not([hidden])')
    page.evaluate(FAKES)
    page.evaluate("showView('events')")

    # ── Liste des événements ──
    page.wait_for_selector('.event-card')
    cards = page.locator('.event-card')
    check('événements : 3 cartes, terminé en dernier', cards.count() == 3 and 'Vieux loto' in cards.nth(2).inner_text())
    check('événements : compte à rebours orange à 5 jours', 'Dans 5 jours' in cards.nth(0).inner_text() and page.locator('.event-card .pill--soon').count() == 1)
    check('événements : 1/4 faites et 2 en retard', '1/4 faites' in cards.nth(0).inner_text() and '2 en retard' in cards.nth(0).inner_text())
    check('événements : « Nouvel événement » visible pour le bureau', page.locator('#btn-new-event').is_visible())
    check('événements : onglet allumé', page.get_attribute('#tab-events', 'aria-current') == 'page')

    # ── Page d'un événement ──
    cards.nth(0).click()
    page.wait_for_selector('.todo-list')

    # ── Onglet À faire (par défaut) ──
    check('À faire : onglet par défaut, puis Check-lists, Historique',
          page.locator('#event-tabs .tab').all_inner_texts() == ['À faire', 'Check-lists', 'Historique']
          and page.get_by_role('tab', name='À faire').get_attribute('aria-selected') == 'true' and page.locator('.section-card').count() == 0)
    check('À faire : en retard d\'abord, puis échéance, sans date à la fin',
          page.locator('.todo-list .item__text').all_inner_texts() == ['Commander les jus', 'Frigo', 'Gobelets', 'Nappes'])
    check('À faire : nom de la check-list sur chaque tâche', page.locator('.todo-list .item__section').all_inner_texts() == ['Boissons'] * 4)
    check('À faire : pas de bloc « Faites » sans tâche faite', page.locator('.todo-done').count() == 0)
    page.get_by_role('checkbox', name='Cocher : Commander les jus').click()
    page.wait_for_selector('#bravo')
    check('À faire : tâche cochée passée dans « Faites (1) », repliée', page.locator('.todo-list').first.locator('.item').count() == 3
          and page.locator('.todo-done__summary').inner_text() == 'Faites (1)' and not page.locator('.todo-done').evaluate('d => d.open'))
    page.locator('.todo-done__summary').click()
    check('À faire : « Faites » déplié montre la tâche', page.locator('.todo-done .item--done').count() == 1)
    page.locator('#bravo').get_by_role('button', name='Annuler').click()
    page.wait_for_function("calls.filter(c => c[0] === 'setItemDone').length === 2")
    check('À faire : Annuler la remet en haut', page.locator('.todo-list .item__text').first.inner_text() == 'Commander les jus' and page.locator('.todo-done').count() == 0)
    page.evaluate("calls.length = 0")
    page.get_by_role('tab', name='Check-lists').click()
    page.wait_for_selector('.section-card')
    check('événement : titre dans la barre du haut', page.inner_text('#topbar-title') == '[TEST] Fête')
    check('événement : chiffres 4 à faire, dont 2 en retard', page.locator('.stat__value').all_inner_texts() == ['4'] and page.locator('.stat__late').inner_text() == 'dont 2 en retard')
    check('événement : deux check-lists, la seconde vide', page.locator('.section-card').count() == 2 and 'Aucune tâche.' in page.locator('.section-card').nth(1).inner_text())
    check('événement : ligne en retard marquée', page.locator('.item--overdue').count() >= 2)
    check('événement : « à désigner » pour une ligne libre', 'à désigner' in page.locator('.item').nth(0).inner_text())
    check('événement : pastille « Je m\'en occupe » sur ligne libre et ligne ouverte à tous', page.locator('.item__claim').count() == 2 or page.locator('.item__claim').count() == 3)
    page.wait_for_selector('.line-library .chip--add')
    check('bibliothèque : « Gobelets » déjà sur la carte, « Pailles » proposé', page.locator('.chip--add').all_inner_texts() == ['+ Pailles'])

    # Replier
    page.locator('.section-card__head').nth(1).click()
    check('check-list repliée', page.locator('.section-card__body').nth(1).is_hidden())

    # Cocher une ligne libre + Annuler
    page.get_by_role('checkbox', name='Cocher : Commander les jus').click()
    page.wait_for_selector('#bravo')
    check('cocher : appel setItemDone + Bravo', calls(page, 'setItemDone')[0][1:] == ['i1', True] and page.locator('#bravo').is_visible())
    check('cocher : compteur de la carte 1/4 et chiffre À faire 3', page.locator('.section-card__count').first.inner_text() == '1/4' and page.locator('.stat__value').first.inner_text() == '3')
    page.get_by_role('button', name='Annuler').click()
    page.wait_for_function("calls.filter(c => c[0] === 'setItemDone').length === 2")
    check('Annuler décoche', calls(page, 'setItemDone')[1][1:] == ['i1', False])

    # Ligne d'un autre : message
    page.get_by_role('checkbox', name='Cocher : Gobelets').click(force=True)
    check('ligne d\'un autre : message explicite, aucun appel', 'Seuls Lucille ou un administrateur' in page.inner_text('#event-error') and len(calls(page, 'setItemDone')) == 2)

    # « Annuler » du Bravo après un rechargement de la page : agit sur la tâche rechargée, pas sur l'ancien objet
    page.get_by_role('checkbox', name='Cocher : Nappes').click()
    page.wait_for_selector('#bravo')
    page.evaluate("db_.event.sections[0].items[3].done = true; reloadEvent()")
    page.wait_for_function("currentEvent.sections[0].items[3].done === true")
    page.locator('#bravo').get_by_role('button', name='Annuler').click()
    page.wait_for_function("calls.filter(c => c[0] === 'setItemDone').length === 4")
    check('Bravo › Annuler après rechargement : décoche la tâche rechargée', calls(page, 'setItemDone')[3][1:] == ['i4', False] and page.evaluate('currentEvent.sections[0].items[3].done') is False)
    page.evaluate("db_.event.sections[0].items[3].done = false; 0")

    # Prendre
    page.locator('.item', has_text='Commander les jus').locator('.item__claim').click()
    page.wait_for_selector('.popup')
    check('prendre : popup Merci et claimItem', 'Merci Test' in page.inner_text('.popup h2') and calls(page, 'claimItem')[0][1] == 'i1')
    page.get_by_role('button', name='Super !').click()

    # Éditeur en place
    page.get_by_role('button', name='Commander les jus').click()
    check('éditeur ouvert : une seule ligne ouverte', page.locator('.item-editor').count() == 1)
    check('éditeur : « Je ne m\'en occupe plus », « Ouvert à tous », Supprimer (bureau), pas « Qui s\'en occupe » (non admin)',
          page.get_by_role('button', name='Je ne m\'en occupe plus').count() == 1 and page.get_by_role('button', name='Ouvert à tous').count() == 1
          and page.locator('.item-editor').get_by_role('button', name='Supprimer').count() == 1 and page.get_by_role('button', name='Qui s\'en occupe…').count() == 0)
    page.locator('.item-editor').get_by_label('Détails (le comment)').fill('avec le fournisseur')
    page.locator('.item-editor').get_by_label('Texte').click()
    check('éditeur : détails enregistrés à la sortie du champ', any(c[1].get('details') == 'avec le fournisseur' for c in calls(page, 'saveItem')))
    page.locator('.item-editor').get_by_role('button', name='+1 j').click()
    page.wait_for_function("calls.some(c => c[0] === 'saveItem' && c[1].offset_days === -2)")
    check('éditeur : +1 j enregistre offset_days -2', True)
    page.get_by_role('button', name='Je ne m\'en occupe plus').click()
    page.wait_for_selector('.popup')
    check('rendre : popup d\'au revoir', 'à une prochaine fois' in page.inner_text('.popup h2') and calls(page, 'unclaimItem')[0][1] == 'i1')
    page.get_by_role('button', name='D\'accord').click()

    # Texte édité puis « Fermer » pendant l'enregistrement : le nouveau texte reste affiché
    page.evaluate("window.saveItemOrig = saveItem; saveItem = async item => { await new Promise(r => setTimeout(r, 300)); return saveItemOrig(item); }; 0")
    page.get_by_role('button', name='Fermer').click()
    page.get_by_role('button', name='Commander les jus').click()
    page.locator('.item-editor').get_by_label('Texte').fill('Jus bio')
    page.get_by_role('button', name='Fermer').click()
    check('texte édité puis Fermer : nouveau texte affiché sans attendre la réponse', page.get_by_role('button', name='Jus bio').count() == 1)
    page.wait_for_function("!calls.slice(-1)[0] || calls.slice(-1)[0][0] === 'saveItem'")
    page.wait_for_timeout(500)
    page.get_by_role('button', name='Jus bio').click()
    page.locator('.item-editor').get_by_label('Texte').fill('Commander les jus')
    page.get_by_role('button', name='Fermer').click()
    page.wait_for_timeout(500)
    page.evaluate("saveItem = saveItemOrig; 0")

    # Échap sans enregistrer
    before = len(calls(page, 'saveItem'))
    page.get_by_role('button', name='Commander les jus').click()
    page.locator('.item-editor').get_by_label('Texte').fill('Autre texte')
    page.keyboard.press('Escape')
    check('Échap : referme sans enregistrer', page.locator('.item-editor').count() == 0 and len(calls(page, 'saveItem')) == before)

    # Supprimer visible : bureau oui ; membre seulement ses lignes
    page.evaluate("currentProfile.role = 'membre'; renderEvent()")
    page.get_by_role('button', name='Frigo').click()
    check('membre : pas de Supprimer sur la ligne d\'un autre', page.locator('.item-editor').get_by_role('button', name='Supprimer').count() == 0)
    check('membre : « Je m\'en occupe aussi » (ouverte à tous)', page.get_by_role('button', name='Je m\'en occupe aussi').count() == 1)
    page.get_by_role('button', name='Fermer').click()
    page.get_by_role('button', name='Nappes').click()
    check('membre : Supprimer visible sur sa propre ligne', page.locator('.item-editor').get_by_role('button', name='Supprimer').count() == 1)
    page.get_by_role('button', name='Fermer').click()
    check('membre : pas de gestes de check-list ni de bouton Modifier', page.get_by_role('button', name='Renommer').count() == 0 and page.locator('.event-header__edit').count() == 0)
    page.evaluate("currentProfile.role = 'admin'; refreshSection(currentEvent.sections[0])")
    page.get_by_role('button', name='Frigo').click()
    page.get_by_role('button', name='Qui s\'en occupe…').click()
    check('admin : feuille avec les comptes à cocher', page.locator('.sheet .check-line').count() == 2)
    page.locator('.sheet .check-line').nth(0).locator('input').check()
    page.locator('.sheet').get_by_role('button', name='Enregistrer').click()
    check('admin : setItemAssignees appelé', len(calls(page, 'setItemAssignees')) == 1)
    page.evaluate("currentProfile.role = 'bureau'; renderEvent()")

    # Ajout d'une tâche et de la bibliothèque
    page.locator('.item-add__input').first.fill('Sirop')
    page.locator('.item-add__input').first.press('Enter')
    page.wait_for_function("calls.some(c => c[0] === 'saveItem' && c[1].text === 'Sirop')")
    check('ajout : Entrée enregistre et garde le focus', page.evaluate("document.activeElement.classList.contains('item-add__input')"))
    page.get_by_role('button', name='+ Pailles').click()
    page.wait_for_function("calls.some(c => c[0] === 'saveItem' && c[1].text === 'Pailles')")
    check('bibliothèque : ajout en un toucher', True)

    # Gestes de check-list
    page.get_by_role('button', name='Enregistrer cette check-list comme modèle').first.click()
    check('modèle : titre demandé, pré-rempli', page.locator('.section-card__actions input').first.input_value() == 'Boissons' and len(calls(page, 'saveSectionAsTemplate')) == 0)
    page.locator('.section-card__actions input').first.fill(' boissons ')
    page.get_by_role('button', name='Enregistrer', exact=True).click()
    page.wait_for_selector('.section-card__actions .form-error:not(:empty)')
    check('modèle : titre déjà pris refusé (casse ignorée), rien enregistré', 'existe déjà' in page.inner_text('.section-card__actions .form-error') and len(calls(page, 'saveSectionAsTemplate')) == 0)
    page.locator('.section-card__actions input').first.fill('Boissons du soir')
    page.get_by_role('button', name='Enregistrer', exact=True).click()
    page.wait_for_function("calls.some(c => c[0] === 'saveSectionAsTemplate')")
    check('modèle : nouveau titre enregistré, message', calls(page, 'saveSectionAsTemplate')[0][1:] == ['s1', 'Boissons du soir'] and 'enregistré' in page.inner_text('#event-info'))
    page.locator('.section-card__head').nth(1).click()  # dépliée de nouveau
    page.get_by_role('button', name='Supprimer cette check-list').nth(1).click()
    check('suppression de check-list : confirmation avant', len(calls(page, 'deleteSection')) == 0 and 'ses 0 tâches' in page.inner_text('.confirm-action >> nth=1'))
    page.get_by_role('button', name='Oui, supprimer').click()
    page.wait_for_function("calls.some(c => c[0] === 'deleteSection')")
    check('suppression de check-list : confirmée', calls(page, 'deleteSection')[0][1] == 's2' and page.locator('.section-card').count() == 1)
    page.get_by_role('button', name='Renommer').click()
    page.locator('.section-card__actions input').fill('Boissons 2')
    page.get_by_role('button', name='OK').click()
    page.wait_for_function("calls.some(c => c[0] === 'saveSection' && c[1].title === 'Boissons 2')")
    check('renommer en place', 'Boissons 2' in page.inner_text('.section-card__title'))
    page.get_by_role('button', name='+ Ajouter une check-list').click()
    page.wait_for_selector('.template-pick')
    page.locator('.sheet').get_by_role('button', name='Ajouter').click()
    page.wait_for_function("calls.some(c => c[0] === 'applyTemplate')")
    check('ajouter une check-list depuis un modèle', calls(page, 'applyTemplate')[0][1:] == ['e1', 't1'])

    # Modifier l'événement
    page.get_by_role('button', name="Modifier l'événement").click()
    check('Modifier : champs titre, type, date, heure, lieu, statut', page.locator('.sheet .field').count() == 6)
    page.locator('.sheet').get_by_label('Statut').select_option('termine')
    page.locator('.sheet').get_by_role('button', name='Enregistrer').click()
    page.wait_for_function("calls.some(c => c[0] === 'saveEvent')")
    check('Modifier : statut envoyé', calls(page, 'saveEvent')[0][1]['status'] == 'termine')
    page.get_by_role('button', name="Modifier l'événement").click()
    page.get_by_role('button', name='Supprimer l\'événement').click()
    check('suppression d\'événement : confirmation en place', len(calls(page, 'deleteEvent')) == 0)
    page.get_by_role('button', name='Oui, supprimer').click()
    page.wait_for_selector('#view-events:not([hidden])')
    check('suppression d\'événement : retour à la liste', calls(page, 'deleteEvent')[0][1] == 'e1')

    # Historique
    page.evaluate("showView('event', 'e1')")
    page.wait_for_selector('.todo-list')
    check('nouvelle ouverture d\'un événement : onglet À faire', page.get_by_role('tab', name='À faire').get_attribute('aria-selected') == 'true')
    page.get_by_role('tab', name='Historique').click()
    page.wait_for_selector('.log-list')
    check('historique : leçons, dernière édition, journal', 'Leçons de Noël 2025' in page.inner_text('#event-panel') and 'Prévoir plus de cakes' in page.inner_text('#event-panel')
          and 'Lucille a coché «\u00a0Gobelets\u00a0»' in page.inner_text('.log-list') and 'Quelqu\'un a créé' in page.inner_text('.log-list'))
    page.get_by_label('Ce qui a marché').fill('Bien')
    page.get_by_label('Ce qui a marché').blur()
    page.wait_for_function("calls.some(c => c[0] === 'saveEvent' && c[1].lessons === 'Bien')")
    check('historique : leçons enregistrées par le bureau', True)

    # Retour au premier plan : rechargement
    page.get_by_role('tab', name='Check-lists').click()
    page.evaluate("window.reloads = 0; const original = loadEventChecklist; loadEventChecklist = async id => { reloads++; return original(id); };")
    page.evaluate("Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange'))")
    page.wait_for_function('reloads >= 1')
    check('retour au premier plan : check-list rechargée', True)

    # Modèles
    page.evaluate("showView('templates')")
    page.wait_for_selector('.template-card')
    check('modèles : titre modifiable et étapes triées', page.locator('.step-row').count() == 2 and page.locator('.step-row .form-input').first.input_value() == 'Choisir')
    page.locator('.step-row').nth(0).get_by_role('button', name='+1 j').click()
    page.wait_for_function("calls.some(c => c[0] === 'savePositions' && c[1] === 'template_items')")
    check('modèles : +1 j enregistre le J-x et l\'ordre', any(c[1].get('offset_days') == -13 for c in calls(page, 'saveTemplateItem')))
    page.locator('.template-card .item-add__input').fill('Nouvelle étape')
    page.locator('.template-card .item-add__input').press('Enter')
    page.wait_for_function("calls.some(c => c[0] === 'saveTemplateItem' && c[1].text === 'Nouvelle étape')")
    check('modèles : étape ajoutée', page.locator('.step-row').count() == 3)
    page.evaluate("currentProfile.role = 'membre'; initTemplates()")
    page.wait_for_selector('.step-row--read')
    check('modèles : lecture seule pour un membre', page.locator('.template-card input').count() == 0 and page.locator('#btn-new-template').is_hidden())
    page.evaluate("currentProfile.role = 'bureau'")

    # Plus
    page.evaluate("showView('plus')")
    page.click('#nav-templates')
    check('Plus : « Modèles de check-lists » ouvre la vue, retour vers Plus', page.inner_text('#topbar-title') == 'Modèles de check-lists' and page.locator('#topbar-back').is_visible())

    check('360 px : pas de défilement horizontal', page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'))
    check('aucune erreur JS', not errors)
    if errors:
        print(errors)


if __name__ == '__main__':
    server = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=ROOT,
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_context(viewport={'width': 360, 'height': 740}, service_workers='block').new_page()
            page.on('dialog', lambda d: d.accept())
            run(page)
            browser.close()
    finally:
        server.terminate()
    sys.exit(1 if failures else 0)
