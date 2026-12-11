"""Parcours gestion des comptes (vues « Comptes » et « Mon compte »), sur l'unique projet Supabase.

Variables d'environnement (jamais écrites dans le dépôt) :
  APE_TEST_URL, APE_TEST_KEY : URL et clé anon du projet
  APE_TEST_PASSWORD          : mot de passe commun des trois comptes de test ci-dessous

  python tests/comptes.py --admin MAIL --membre MAIL --attente MAIL
    admin   : compte de test admin validé
    membre  : compte de test membre validé (prénom commençant par « [TEST] »)
    attente : compte de test en attente (prénom commençant par « [TEST] »)
Le code d'invitation n'est pas changé ici (ce serait le vrai) : couvert par supabase/tests/0004.
Comptes créés par le parcours (« [TEST] Créé ») et comptes de test : supprimés à la main après coup.
"""
import os, subprocess, sys, time, uuid
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8082
BASE = f'http://localhost:{PORT}/'
TEMP_PASSWORD = 'provisoire-' + uuid.uuid4().hex[:6]
NEW_PASSWORD = 'nouveau-' + uuid.uuid4().hex[:6]

URL, KEY, PASSWORD = (os.environ[k] for k in ('APE_TEST_URL', 'APE_TEST_KEY', 'APE_TEST_PASSWORD'))
CONFIG = f"const SUPABASE_URL = '{URL}';\nconst SUPABASE_ANON_KEY = '{KEY}';\n"

failures = []


def check(label, condition):
    print(('OK   ' if condition else 'ÉCHEC'), label)
    if not condition:
        failures.append(label)


def arg(name):
    return sys.argv[sys.argv.index(name) + 1]


def login(page, email, password):
    page.fill('#login-email', email)
    page.fill('#login-password', password)
    page.click('#login-form button[type=submit]')


def logout(page):
    page.click('#tab-plus')
    page.click('#btn-logout')
    page.wait_for_selector('#view-login:not([hidden])')


def card(page, firstname):
    """Ligne d'un compte dans la vue Comptes."""
    return page.locator('.account-row', has_text=firstname).first


def sheet_button(page, firstname, label):
    """Ouvre la fiche du compte (feuille du bas) et renvoie son bouton."""
    card(page, firstname).locator('.account-row__open').click()
    return page.locator('.sheet').get_by_role('button', name=label)


def admin_action(page, action):
    """Clique, puis attend le message (succès ou erreur) de la vue Comptes."""
    page.evaluate("['admin-info','admin-error'].forEach(id => document.getElementById(id).hidden = true)")
    action()
    page.wait_for_selector('#admin-info:not([hidden]), #admin-error:not([hidden])')
    return page.locator('#admin-error').is_hidden()


def change_forced_password(page, email, temp, new):
    login(page, email, temp)
    page.wait_for_selector('#view-reset:not([hidden])')
    check(f'{email} : mot de passe provisoire → changement imposé', 'provisoire' in page.inner_text('#reset-info'))
    check('barre du haut masquée pendant le changement', page.locator('#topbar').is_hidden())
    page.fill('#reset-password', new)
    page.fill('#reset-password2', new)
    page.click('#reset-form button[type=submit]')
    page.wait_for_selector('#login-info:not([hidden])')
    login(page, email, new)
    page.wait_for_selector('#view-home:not([hidden])')
    check(f'{email} : nouveau mot de passe → accueil', True)
    logout(page)


def run(page, admin, membre, attente):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    prompt_answer = {'value': ''}
    page.on('dialog', lambda d: d.accept(prompt_answer['value']) if d.type == 'prompt' else d.accept())
    page.route('**/js/config.js*', lambda route: route.fulfill(body=CONFIG, content_type='text/javascript'))
    page.goto(BASE)

    # ── En attente : refusé, et la tentative est journalisée ──
    login(page, attente, PASSWORD)
    page.wait_for_selector('#login-error:not([hidden])')
    check('compte en attente refusé', 'en attente' in page.inner_text('#login-error'))

    # ── Membre : pas d'accès « Comptes », change son prénom ──
    login(page, membre, PASSWORD)
    page.wait_for_selector('#view-home:not([hidden])')
    page.click('#tab-plus')
    check('membre : Espace admin masqué', page.locator('#nav-admin').is_hidden())
    refused = page.evaluate("loadAccounts().then(() => 'lu', e => e.message)")
    check('membre : liste des comptes refusée par la base', 'administrateurs' in refused)
    page.click('#nav-account')
    membre_name = page.input_value('#account-firstname')
    renamed = membre_name + ' bis'
    page.fill('#account-firstname', renamed)
    page.click('#account-form button[type=submit]')
    page.wait_for_selector('#account-info:not([hidden])')
    check('membre : prénom changé', page.input_value('#account-firstname') == renamed)
    logout(page)

    # ── Admin ──
    login(page, admin, PASSWORD)
    page.wait_for_selector('#view-home:not([hidden])')
    page.click('#tab-plus')
    check('admin : Espace admin visible', page.locator('#nav-admin').is_visible())
    admin_name = page.inner_text('#plus-name')
    page.click('#nav-admin')
    page.wait_for_selector('.account-row')
    check('admin : barre du haut « Comptes » avec retour', page.inner_text('#topbar-title') == 'Comptes' and page.locator('#topbar-back').is_visible())
    attente_name = page.locator('#admin-pending .account-row__name').first.inner_text()
    check('admin : compte en attente listé', attente_name.startswith('[TEST]'))

    ok = admin_action(page, lambda: card(page, attente_name).get_by_role('button', name='Valider').click())
    check('admin : valide le compte en attente', ok and page.locator('#admin-pending .account-row').count() == 0)

    card(page, renamed).locator('.account-row__open').click()
    ok = admin_action(page, lambda: page.locator('.sheet select').select_option('bureau'))
    check('admin : membre passé au bureau', ok and card(page, renamed).locator('.pill', has_text='Bureau').count() == 1)

    prompt_answer['value'] = 'court'
    ok = admin_action(page, lambda: sheet_button(page, renamed, 'Mot de passe provisoire').click())
    check('admin : mot de passe trop court refusé', not ok and '8 caractères' in page.inner_text('#admin-error'))
    prompt_answer['value'] = TEMP_PASSWORD
    ok = admin_action(page, lambda: sheet_button(page, renamed, 'Mot de passe provisoire').click())
    check('admin : mot de passe provisoire posé', ok and card(page, renamed).locator('.pill', has_text='Mot de passe provisoire').count() == 1)

    created_email = f'test-cree-{uuid.uuid4().hex[:6]}@ape.invalid'
    page.fill('#admin-create-firstname', '[TEST] Créé')
    page.fill('#admin-create-email', created_email)
    page.fill('#admin-create-password', TEMP_PASSWORD)
    ok = admin_action(page, lambda: page.click('#admin-create-form button[type=submit]'))
    check('admin : compte créé et validé', ok and card(page, '[TEST] Créé').locator('.pill', has_text='Membre').count() == 1)

    ok = admin_action(page, lambda: (sheet_button(page, attente_name, 'Désactiver').click(), page.locator('.sheet').get_by_role('button', name='Oui, désactiver').click()))
    check('admin : compte désactivé', ok and card(page, attente_name).locator('.pill', has_text='Désactivé').count() == 1)
    ok = admin_action(page, lambda: (sheet_button(page, attente_name, 'Supprimer').click(), page.locator('.sheet').get_by_role('button', name='Oui, supprimer').click()))
    check('admin : compte supprimé', ok and page.locator('.account-row', has_text=attente_name).count() == 0)

    card(page, admin_name).locator('.account-row__open').click()
    check('admin : ni désactivation ni rôle sur son propre compte',
          page.locator('.sheet').get_by_role('button', name='Désactiver').count() == 0 and page.locator('.sheet select').count() == 0)
    page.keyboard.press('Escape')
    check('fiche fermée par Échap', page.locator('.sheet').count() == 0)
    journal = page.inner_text('#admin-audit')
    for label in ('connexion refusée', 'statut', 'rôle', 'mot de passe provisoire posé', 'compte créé', 'compte supprimé', 'prénom'):
        check(f'journal : « {label} »', label in journal)
    logout(page)

    # ── Mots de passe provisoires : changement imposé ──
    change_forced_password(page, created_email, TEMP_PASSWORD, NEW_PASSWORD)
    change_forced_password(page, membre, TEMP_PASSWORD, PASSWORD)

    check('aucune erreur JS', not errors)
    if errors:
        print(errors)
    return created_email


if __name__ == '__main__':
    server = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=ROOT,
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            # Service worker bloqué : il contournerait la redirection de config.js au rechargement.
            page = browser.new_context(viewport={'width': 360, 'height': 740}, service_workers='block').new_page()
            print('Compte créé :', run(page, arg('--admin'), arg('--membre'), arg('--attente')))
            browser.close()
    finally:
        server.terminate()
    sys.exit(1 if failures else 0)
