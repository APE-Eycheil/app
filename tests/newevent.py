"""Page « Nouvel événement », sans compte ni base : fonctions de données remplacées dans la page (données fictives).

  python tests/newevent.py
"""
import os, subprocess, sys, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8085
BASE = f'http://localhost:{PORT}/'

failures = []

FAKES = """
currentProfile = { id: 'moi', firstname: 'Test', role: 'bureau', is_treasurer: false, status: 'valide' };
window.calls = [];
const step = (text, offset) => ({ id: 'x' + text, text, details: null, offset_days: offset, position: 0 });
window.editions = {
  loto: { title: 'Loto 2026', lessons: 'Prévoir plus de lots', sections: [
    { title: 'Boissons', items: [{ text: 'Commander', details: null, offset_days: -8 }, { text: 'Frigo', details: 'chez Lucille', offset_days: -3 }] },
    { title: 'Caisse', items: [{ text: 'Fonds de caisse', details: null, offset_days: -3 }] }] },
  kermesse: null
};
loadLastEdition = async type => editions[type] || null;
loadTemplates = async () => [
  { id: 't1', title: 'boissons', position: 0, template_items: [step('Commander', -8), step('Gobelets', -3)] },
  { id: 't2', title: 'Matériel', position: 1, template_items: [step('Rallonges', -7), step('Sans date', null)] }];
createEvent = async (event, sections) => { calls.push(['createEvent', event, sections]); return 'e9'; };
loadEventChecklist = async id => ({ id, title: 'Nouveau', type: 'loto', start_date: null, status: 'a_venir', sections: [] });
loadLineLibrary = async () => ({});
loadEventLog = async () => [];
"""


def check(label, condition):
    print(('OK   ' if condition else 'ÉCHEC'), label)
    if not condition:
        failures.append(label)


def run(page):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(BASE)
    page.wait_for_selector('#view-login:not([hidden])')
    page.evaluate(FAKES)
    page.evaluate("showView('events')")
    page.wait_for_selector('#btn-new-event:not([hidden])')
    page.click('#btn-new-event')
    page.wait_for_selector('#view-newevent:not([hidden])')
    page.wait_for_selector('.pick-head')
    check('titre de la barre et retour vers Événements', page.inner_text('#topbar-title') == 'Nouvel événement' and page.locator('#topbar-back').is_visible())
    check('type par défaut : Loto, nom = libellé du type', page.locator('#newevent-form').get_by_label('Nom', exact=True).input_value() == 'Loto')
    check('leçons de la dernière fois affichées', 'Prévoir plus de lots' in page.inner_text('#newevent-lessons'))
    check('dernière édition : tout coché par défaut, 2 thèmes', page.locator('.pick-head').count() == 2 and page.locator('.pick-head .checkbox[aria-checked="true"]').count() == 2)
    check('bandeau : 3 tâches dans 2 check-lists', page.inner_text('#newevent-summary') == '3 tâches dans 2 check-lists')

    # Déplier + décocher une ligne : état partiel
    page.locator('.pick-head__toggle').first.click()
    check('thème déplié : 2 lignes avec J-x sans date (date non saisie)', page.locator('.item').count() == 2 and 'J-8' in page.inner_text('.item >> nth=0') and '·' not in page.inner_text('.item >> nth=0'))
    page.get_by_role('checkbox', name='Reprendre : Frigo').click()
    check('ligne décochée : thème partiel, bandeau 2 tâches', page.locator('.pick-head .checkbox').first.get_attribute('aria-checked') == 'mixed' and page.inner_text('#newevent-summary') == '2 tâches dans 2 check-lists')

    # Date : dates recalculées
    page.locator('#newevent-form').get_by_label('Date (facultative)', exact=True).fill('2027-03-12')
    check('date saisie : J-8 · jeu. 4 mars', 'J-8 · jeu. 4 mars' in page.inner_text('.item >> nth=0'))

    # Modèles : rien de coché ; fusion par titre (« boissons » = « Boissons »), doublon « Commander » écarté
    page.get_by_role('tab', name='Modèles').click()
    check('modèles : rien de coché', page.locator('.pick-head .checkbox[aria-checked="false"]').count() == 2)
    page.get_by_role('checkbox', name='Tout reprendre : boissons').click()
    page.get_by_role('checkbox', name='Tout reprendre : Matériel').click()
    check('bandeau après modèles (doublon fusionné) : 5 tâches dans 3 check-lists', page.inner_text('#newevent-summary') == '5 tâches dans 3 check-lists')
    page.get_by_role('button', name='Tout décocher').click()
    check('Tout décocher', page.locator('.pick-head .checkbox[aria-checked="false"]').count() == 2)
    page.get_by_role('checkbox', name='Tout reprendre : boissons').click()
    page.get_by_role('checkbox', name='Tout reprendre : Matériel').click()

    # Changer de type : dernière édition rechargée (aucune pour kermesse), sélection remise par défaut
    page.locator('#newevent-form').get_by_label('Type', exact=True).select_option('kermesse')
    page.wait_for_function("document.querySelector('#newevent-lessons').hidden")
    check('type changé : nom suit le type, sélection par défaut (modèles décochés)', page.locator('#newevent-form').get_by_label('Nom', exact=True).input_value() == 'Kermesse' and page.inner_text('#newevent-summary') == '0 tâche dans 0 check-list')
    page.get_by_role('tab', name='Dernière édition').click()
    check('kermesse : message sans dernière édition', 'Pas de dernière édition' in page.inner_text('#newevent-picks'))
    # Loto chargé, puis Kermesse dont la lecture échoue : les tâches du Loto ne doivent pas rester
    page.locator('#newevent-form').get_by_label('Type', exact=True).select_option('loto')
    page.wait_for_selector('.pick-head')
    page.evaluate("window.lastOrig = loadLastEdition; loadLastEdition = async () => { throw new Error('panne') }; 0")
    page.locator('#newevent-form').get_by_label('Type', exact=True).select_option('kermesse')
    page.wait_for_selector('#newevent-error:not([hidden])')
    check('échec de la dernière édition : tâches du Loto retirées', page.inner_text('#newevent-summary') == '0 tâche dans 0 check-list')
    page.evaluate("loadLastEdition = lastOrig; 0")
    page.locator('#newevent-form').get_by_label('Type', exact=True).select_option('loto')
    page.wait_for_selector('.pick-head')
    page.locator('#newevent-form').get_by_label('Nom', exact=True).fill('Loto du printemps')
    page.locator('#newevent-form').get_by_label('Type', exact=True).select_option('loto')
    page.get_by_role('tab', name='Modèles').click()
    page.get_by_role('checkbox', name='Tout reprendre : boissons').click()

    page.locator('#newevent-form').get_by_label('Lieu', exact=True).fill('Salle des fêtes')
    page.locator('#newevent-form').get_by_label('Date (facultative)', exact=True).fill('2027-03-12')
    page.click('#btn-create-event')
    page.wait_for_function('calls.length === 1')
    _, event, sections = page.evaluate('calls[0]')
    check('création : un seul appel, champs de l\'événement', event == {'title': 'Loto du printemps', 'type': 'loto', 'start_date': '2027-03-12', 'start_time': None, 'place': 'Salle des fêtes'})
    titles = [s['title'] for s in sections]
    check('création : thèmes fusionnés par titre (Boissons, Caisse), modèle gardé', titles == ['Boissons', 'Caisse'] and sections[0]['template_id'] == 't1')
    check('création : « Commander » pas en double, Frigo et Gobelets repris', [i['text'] for i in sections[0]['items']] == ['Commander', 'Frigo', 'Gobelets'])
    page.wait_for_selector('#view-event:not([hidden])')
    check('après création : page de l\'événement', page.locator('#view-event').is_visible())

    # Nom vide : refus, aucun appel
    page.evaluate("showView('newevent')")
    page.wait_for_selector('.pick-head')
    page.locator('#newevent-form').get_by_label('Nom', exact=True).fill('')
    page.click('#btn-create-event')
    page.wait_for_selector('#newevent-error:not([hidden])')
    check('nom vide : message, aucun nouvel appel', len(page.evaluate('calls')) == 1)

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
            run(page)
            browser.close()
    finally:
        server.terminate()
    sys.exit(1 if failures else 0)
