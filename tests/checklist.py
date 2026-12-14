"""Check-lists avec comptes de test, sur l'unique projet Supabase (vraies requêtes, vraie RLS).

Variables d'environnement (jamais écrites dans le dépôt) :
  APE_TEST_URL, APE_TEST_KEY : URL et clé anon du projet
  APE_TEST_PASSWORD          : mot de passe commun des trois comptes de test

  python tests/checklist.py --admin MAIL --bureau MAIL --membre MAIL [--en-ligne]
    --en-ligne : sur l'appli publiée (service worker actif, config.js réel), captures 360 px dans APE_TEST_SHOTS
    admin / bureau / membre : comptes de test validés (mêmes que tests/comptes.py)

Parcours : le bureau crée un événement « [TEST] » depuis un modèle + la dernière édition, ajoute /
édite / coche (+ Annuler) / supprime des tâches, change la date ; le membre prend une tâche dans
Coup d'pouce, la voit dans « Mes coups de pouce », se retire, ne coche pas la ligne d'un autre ;
l'admin désigne quelqu'un, renomme / enregistre comme modèle / supprime une check-list.
Nettoyage final : événement « [TEST] » supprimé, modèles « [TEST] » supprimés. Aucune autre donnée touchée.
"""
import os, subprocess, sys, time, uuid
from datetime import date, timedelta

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8086
ONLINE = '--en-ligne' in sys.argv
BASE = 'https://ape-eycheil.github.io/app/' if ONLINE else f'http://localhost:{PORT}/'
SHOTS = os.environ.get('APE_TEST_SHOTS')  # dossier hors dépôt pour les captures
REQUIRED = ('APE_TEST_URL', 'APE_TEST_KEY', 'APE_TEST_PASSWORD')

failures = []


def check(label, condition):
    print(('OK   ' if condition else 'ÉCHEC'), label)
    if not condition:
        failures.append(label)


def attempt(label, action):
    """Un bloc qui lève (élément introuvable, délai dépassé) compte comme un échec sans arrêter le parcours."""
    try:
        action()
    except Exception as error:
        check(f'{label} (erreur : {str(error).splitlines()[0][:150]})', False)


def arg(name):
    return sys.argv[sys.argv.index(name) + 1]


def login(page, email, password):
    page.fill('#login-email', email)
    page.fill('#login-password', password)
    page.click('#login-form button[type=submit]')
    page.wait_for_selector('#view-home:not([hidden])')


def open_event(page, event_id):
    page.evaluate(f"showView('event', '{event_id}')")
    page.wait_for_function(f"currentEvent && currentEvent.id === '{event_id}'")
    page.wait_for_selector('.todo-list, #event-panel .empty')
    page.get_by_role('tab', name='Check-lists').click()
    page.wait_for_selector('.section-card')


def fetch_event(page, event_id):
    return page.evaluate(f"loadEventChecklist('{event_id}')")


def find_item(event, text):
    for section in event['sections']:
        for item in section['items']:
            if item['text'] == text:
                return item
    return None


def wait_item(page, event_id, text, condition, timeout=8):
    """Relit la base jusqu'à ce que la tâche remplisse la condition (vraie base : délai variable)."""
    end = time.time() + timeout
    while True:
        item = find_item(fetch_event(page, event_id), text)
        if condition(item) or time.time() > end:
            return item
        page.wait_for_timeout(300)


def add_task(page, text):
    box = page.locator('.item-add__input').first
    box.fill(text)
    box.press('Enter')
    page.wait_for_selector(f'.item:has-text("{text}")')


def run_bureau_creation(page, state, event_date):
    """Création par createEvent : modèle + dernière édition, thèmes fusionnés, échéances recalculées."""
    page.evaluate("showView('events')")
    page.click('#btn-new-event')
    page.wait_for_selector('#view-newevent:not([hidden])')
    page.locator('#newevent-form').get_by_label('Nom', exact=True).fill(state['title'])
    page.locator('#newevent-form').get_by_label('Date (facultative)', exact=True).fill(event_date.isoformat())
    # « Dernière édition » peut être vide sur la vraie base : on attend les thèmes de l'onglet Modèles.
    page.get_by_role('tab', name='Modèles').click()
    page.wait_for_selector('.pick-head')
    page.get_by_role('checkbox', name='Tout reprendre : Boissons').first.click()
    page.click('#btn-create-event')
    page.wait_for_selector('#view-event:not([hidden])')
    page.wait_for_function('currentEvent !== null')
    state['event_id'] = page.evaluate('currentEvent.id')
    event = fetch_event(page, state['event_id'])
    titles = [s['title'].lower() for s in event['sections']]
    check('création : événement « [TEST] » créé par createEvent', event['title'] == state['title'] and event['start_date'] == event_date.isoformat())
    check('création : check-list « Boissons » reprise du modèle, thèmes fusionnés (pas de titre en double)', 'boissons' in titles and len(titles) == len(set(titles)))
    items = [i for s in event['sections'] for i in s['items']]
    with_offset = [i for i in items if i['offset_days'] is not None]
    check('création : échéances = date + J-x', bool(with_offset) and all(
        i['due_date'] == (event_date + timedelta(days=i['offset_days'])).isoformat() for i in with_offset))
    state['offsets'] = {i['id']: i['offset_days'] for i in with_offset}


def run_bureau_tasks(page, state):
    event_id = state['event_id']
    open_event(page, event_id)
    add_task(page, 'Tâche libre')
    add_task(page, 'Ligne du bureau')
    add_task(page, 'À supprimer')
    event = fetch_event(page, event_id)
    free = find_item(event, 'Tâche libre')
    check('ajout : tâches enregistrées en base, sans responsable', free is not None and free['assignees'] == [] and find_item(event, 'À supprimer') is not None)
    state['free_id'] = free['id']
    state['bureau_line_id'] = find_item(event, 'Ligne du bureau')['id']

    # Coche + Annuler (sur la vraie base : done_by / done_at / done_by_name)
    page.get_by_role('checkbox', name='Cocher : Tâche libre').click()
    page.wait_for_selector('#bravo')
    done = find_item(fetch_event(page, event_id), 'Tâche libre')
    check('cocher : done, done_at et done_by_name renseignés (profiles!done_by)', done['done'] and done['done_at'] and done['done_by_name'])
    page.locator('#bravo').get_by_role('button', name='Annuler').click()
    page.wait_for_function("!document.querySelector('#bravo')")
    undone = wait_item(page, event_id, 'Tâche libre', lambda i: not i['done'])
    check('Annuler : tâche décochée en base', not undone['done'] and not undone['done_by_name'])

    # Éditer : détails et +1 j
    page.get_by_role('button', name='Tâche libre').click()
    page.locator('.item-editor').get_by_label('Détails (le comment)').fill('détail de test')
    page.locator('.item-editor').get_by_label('Texte').click()
    page.locator('.item-editor').get_by_role('button', name='+1 j').click()
    page.wait_for_timeout(800)
    edited = find_item(fetch_event(page, event_id), 'Tâche libre')
    check('édition : détails et J-x enregistrés', edited['details'] == 'détail de test' and edited['offset_days'] == 1)
    page.get_by_role('button', name='Fermer').click()

    # Supprimer
    page.get_by_role('button', name='À supprimer').click()
    page.locator('.item-editor').get_by_role('button', name='Supprimer').click()
    page.wait_for_function("!document.querySelector('.item-editor')")
    page.wait_for_timeout(500)
    check('suppression d\'une tâche : disparue de la base', find_item(fetch_event(page, event_id), 'À supprimer') is None)

    # Le bureau prend « Ligne du bureau » : une ligne d'un autre pour le membre
    page.locator('.item', has_text='Ligne du bureau').locator('.item__claim').click()
    page.wait_for_selector('.popup')
    page.get_by_role('button', name='Super !').click()
    mine = find_item(fetch_event(page, event_id), 'Ligne du bureau')
    check('prise par le bureau : un responsable en base', len(mine['assignees']) == 1)


def run_bureau_date_change(page, state, new_date):
    event_id = state['event_id']
    open_event(page, event_id)
    page.get_by_role('button', name='✎ Modifier l\'événement').click()
    page.locator('.sheet input[type=date]').fill(new_date.isoformat())
    page.locator('.sheet').get_by_role('button', name='Enregistrer').click()
    page.wait_for_function("!document.querySelector('.sheet')")
    page.wait_for_timeout(800)
    event = fetch_event(page, event_id)
    items = [i for s in event['sections'] for i in s['items'] if i['id'] in state['offsets']]
    check('changement de date : événement et échéances décalées', event['start_date'] == new_date.isoformat() and bool(items) and all(
        i['due_date'] == (new_date + timedelta(days=state['offsets'][i['id']])).isoformat() for i in items))


def run_membre(page, state):
    event_id = state['event_id']
    page.evaluate("showView('pouce')")
    page.wait_for_selector('.pouce-card')
    open_items = page.evaluate('loadOpenItems()')
    check('Coup d\'pouce : la tâche libre « [TEST] » est à prendre (filtre imbriqué sections.events.status)', any(i['id'] == state['free_id'] for i in open_items))
    card = page.locator('.pouce-card', has_text='Tâche libre')
    card.get_by_role('button', name='Je m\'en occupe').click()
    page.wait_for_selector('.popup')
    check('prendre : popup Merci', 'Merci' in page.inner_text('.popup'))
    page.get_by_role('button', name='Mes coups de pouce').last.click()
    page.wait_for_selector('.pouce-card')
    mine = page.evaluate('loadMyItems()')
    own = [i for i in mine if i['id'] == state['free_id']]
    check('Mes coups de pouce : ligne présente, alias « mine » (moi dans assignees)', len(own) == 1 and len(own[0]['assignees']) == 1)
    check('Mes coups de pouce : carte affichée', page.locator('.pouce-card', has_text='Tâche libre').count() == 1)
    page.locator('.pouce-card', has_text='Tâche libre').get_by_role('button', name='Me retirer').click()
    page.wait_for_selector('.popup')
    check('retrait : popup d\'au revoir', 'à une prochaine fois' in page.inner_text('.popup'))
    page.get_by_role('button', name='Finalement, je reste').click()
    page.wait_for_timeout(800)
    again = find_item(fetch_event(page, event_id), 'Tâche libre')
    check('« Finalement, je reste » : le membre est de nouveau responsable', len(again['assignees']) == 1)

    # Ligne d'un autre : refus de l'interface puis refus de la base
    open_event(page, event_id)
    page.get_by_role('checkbox', name='Cocher : Ligne du bureau').click(force=True)
    check('ligne d\'un autre : message explicite', 'Seuls' in page.inner_text('#event-error'))
    refused = page.evaluate(f"setItemDone('{state['bureau_line_id']}', true).then(() => 'accepté', e => e.message)")
    check('ligne d\'un autre : cocher refusé par la base (RLS)', refused != 'accepté')
    refused = page.evaluate(f"deleteItem('{state['bureau_line_id']}').then(() => 'accepté', e => e.message)")
    check('ligne d\'un autre : suppression refusée par la base (RLS)', refused != 'accepté')
    check('ligne d\'un autre : intacte en base', not find_item(fetch_event(page, event_id), 'Ligne du bureau')['done'])


def run_admin(page, state):
    event_id = state['event_id']
    open_event(page, event_id)
    page.get_by_role('button', name='Tâche libre').click()
    page.get_by_role('button', name='Qui s\'en occupe…').click()
    page.wait_for_selector('.sheet .check-line')
    lines = page.locator('.sheet .check-line')
    for index in range(lines.count()):
        box = lines.nth(index).locator('input')
        if box.is_checked():
            box.uncheck()
    lines.first.locator('input').check()
    chosen = lines.first.inner_text().strip()
    page.locator('.sheet').get_by_role('button', name='Enregistrer').click()
    page.wait_for_function("!document.querySelector('.sheet')")
    page.wait_for_timeout(800)
    assigned = find_item(fetch_event(page, event_id), 'Tâche libre')
    check('admin : désigne quelqu\'un (setItemAssignees)', len(assigned['assignees']) == 1 and assigned['assignees'][0]['firstname'] in chosen)
    page.get_by_role('button', name='Fermer').click()

    # Check-list : ajout, renommer, enregistrer comme modèle, supprimer
    page.evaluate(f"saveSection({{ event_id: '{event_id}', title: '[TEST] Extra' }})")
    open_event(page, event_id)
    extra = page.locator('.section-card', has_text='[TEST] Extra')
    extra.get_by_role('button', name='Renommer').click()
    extra.locator('.section-card__actions input').fill('[TEST] Extra bis')
    extra.get_by_role('button', name='OK').click()
    page.wait_for_selector('.section-card:has-text("[TEST] Extra bis")')
    sections = fetch_event(page, event_id)['sections']
    check('renommer une check-list : titre en base', any(s['title'] == '[TEST] Extra bis' for s in sections))
    extra = page.locator('.section-card', has_text='[TEST] Extra bis')
    extra.get_by_role('button', name='Enregistrer cette check-list comme modèle').click()
    extra.get_by_role('button', name='Enregistrer', exact=True).click()
    page.wait_for_selector('#event-info:not([hidden])')
    templates = page.evaluate('loadTemplates()')
    check('enregistrer comme modèle : modèle « [TEST] Extra bis » créé (saveSectionAsTemplate)', any(t['title'] == '[TEST] Extra bis' for t in templates))
    extra.get_by_role('button', name='Supprimer cette check-list').click()
    page.get_by_role('button', name='Oui, supprimer').click()
    page.wait_for_function("!Array.from(document.querySelectorAll('.section-card')).some(c => c.textContent.includes('[TEST] Extra bis'))")
    check('supprimer une check-list : disparue de la base', all(s['title'] != '[TEST] Extra bis' for s in fetch_event(page, event_id)['sections']))
    return chosen


def shoot(page, name):
    if SHOTS:
        page.screenshot(path=os.path.join(SHOTS, f'checklist-{name}.png'), full_page=True)


def clean_up(pages, state):
    """Supprime l'événement « [TEST] » (cascade) et les modèles « [TEST] » ; dit ce qui reste."""
    page = pages['admin']
    try:
        for template in page.evaluate('loadTemplates()'):
            if template['title'].startswith('[TEST]'):
                page.evaluate(f"deleteTemplate('{template['id']}')")
        if state.get('event_id'):
            page.evaluate(f"deleteEvent('{state['event_id']}')")
        print('Nettoyage : événement et modèles « [TEST] » supprimés.')
    except Exception as error:
        print('NETTOYAGE INCOMPLET : supprimer à la main l\'événement', state.get('title'), 'et les modèles « [TEST] » :', str(error)[:150])


def run(browser):
    url, key, password = (os.environ[k] for k in REQUIRED)
    config = f"const SUPABASE_URL = '{url}';\nconst SUPABASE_ANON_KEY = '{key}';\n"
    state = {'title': '[TEST] Fête ' + uuid.uuid4().hex[:6]}
    pages, errors = {}, []
    for role in ('bureau', 'membre', 'admin'):
        # Hors ligne : service worker bloqué, il contournerait la redirection de config.js.
        page = browser.new_context(viewport={'width': 360, 'height': 740}, service_workers='allow' if ONLINE else 'block').new_page()
        page.on('pageerror', lambda e, role=role: errors.append(f'{role} : {e}'))
        # Réponses en erreur : affichées (les refus RLS testés en produisent), pas comptées comme échec.
        page.on('response', lambda r, role=role: print(f'  info {role} : {r.status} {r.request.method} {r.url.split("?")[0]}') if r.status >= 400 else None)
        if not ONLINE:
            page.route('**/js/config.js*', lambda route: route.fulfill(body=config, content_type='text/javascript'))
        page.goto(BASE)
        login(page, arg(f'--{role}'), password)
        pages[role] = page
    today = date.today()
    first_date, second_date = today + timedelta(days=20), today + timedelta(days=27)
    try:
        attempt('bureau : création', lambda: run_bureau_creation(pages['bureau'], state, first_date))
        shoot(pages['bureau'], 'evenement')
        if state.get('event_id'):
            attempt('bureau : tâches', lambda: run_bureau_tasks(pages['bureau'], state))
            attempt('bureau : changement de date', lambda: run_bureau_date_change(pages['bureau'], state, second_date))
            if state.get('free_id'):
                attempt('membre : Coup d\'pouce', lambda: run_membre(pages['membre'], state))
                attempt('admin : désigner, check-list', lambda: run_admin(pages['admin'], state))
                # Retour au premier plan : la page du bureau recharge et voit le changement de l'admin.
                def foreground():
                    bureau = pages['bureau']
                    open_event(bureau, state['event_id'])
                    before = bureau.locator('.item', has_text='Tâche libre').inner_text()
                    bureau.evaluate("Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange'))")
                    bureau.wait_for_timeout(1500)
                    check('retour au premier plan : page rechargée sans erreur', bureau.locator('.item', has_text='Tâche libre').count() == 1 and bool(before))
                attempt('bureau : visibilitychange', foreground)
        for role, page in pages.items():
            shoot(page, f'fin-{role}')
    finally:
        clean_up(pages, state)
    check('aucune erreur JS', not errors)
    if errors:
        print(errors)


if __name__ == '__main__':
    missing = [k for k in REQUIRED if k not in os.environ]
    if missing or not all(f'--{role}' in sys.argv for role in ('admin', 'bureau', 'membre')):
        print('Variables absentes :', ', '.join(missing) or 'aucune', '; arguments attendus : --admin MAIL --bureau MAIL --membre MAIL')
        print('Rien lancé (aucun compte de test).')
        sys.exit(2)
    from playwright.sync_api import sync_playwright
    if ONLINE:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as p:
            browser = p.chromium.launch()
            run(browser)
            browser.close()
        sys.exit(1 if failures else 0)
    server = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=ROOT,
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            run(browser)
            browser.close()
    finally:
        server.terminate()
    sys.exit(1 if failures else 0)
