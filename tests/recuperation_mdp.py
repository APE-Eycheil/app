"""Parcours mot de passe oublié / nouveau mot de passe.

Variables d'environnement (jamais écrites dans le dépôt) :
  APE_TEST_URL, APE_TEST_KEY  : URL et clé anon du projet

  python tests/recuperation_mdp.py                  écrans sans compte : oubli (message identique), lien de récupération simulé
  python tests/recuperation_mdp.py --connexion MAIL  en plus : compte validé (mot de passe de inscription.py)
                                                     change son mot de passe depuis l'accueil, puis le remet
Le lien réel du mail ne se teste pas en headless : à faire à la main une fois (AI/Testing.md).
"""
import os, subprocess, sys, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8082
BASE = f'http://localhost:{PORT}/'
PASSWORD = os.environ.get('APE_TEST_PASSWORD', 'motdepasse-test-1')  # sinon celui que pose tests/inscription.py
NEW_PASSWORD = 'motdepasse-test-2'

URL, KEY = (os.environ[k] for k in ('APE_TEST_URL', 'APE_TEST_KEY'))
CONFIG = f"const SUPABASE_URL = '{URL}';\nconst SUPABASE_ANON_KEY = '{KEY}';\n"
# Fragment tel que le renvoie le lien du mail (flux implicite) ; jeton factice : seule la vue affichée compte ici.
FAKE_RECOVERY_HASH = '#access_token=faux&expires_in=3600&refresh_token=faux&token_type=bearer&type=recovery'

failures = []


def check(label, condition):
    print(('OK   ' if condition else 'ÉCHEC'), label)
    if not condition:
        failures.append(label)


def text_of(page, selector):
    return page.locator(selector).inner_text() if page.locator(selector).is_visible() else ''


def new_page(browser, errors):
    # Service worker bloqué : il contournerait la redirection de config.js au rechargement.
    page = browser.new_context(viewport={'width': 360, 'height': 740}, service_workers='block').new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/js/config.js*', lambda route: route.fulfill(body=CONFIG, content_type='text/javascript'))
    return page


def forgot_message(page, email):
    page.fill('#forgot-email', email)
    page.click('#forgot-form button[type=submit]')
    page.wait_for_selector('#forgot-info:not([hidden])')
    return text_of(page, '#forgot-info')


def run_without_account(browser, errors):
    page = new_page(browser, errors)
    page.goto(BASE)
    page.click('#btn-to-forgot')
    check('vue « mot de passe oublié » affichée', page.locator('#view-forgot').is_visible())
    check('barre du haut masquée hors connexion', not page.locator('#topbar').is_visible())
    message = forgot_message(page, 'inconnu-recup@ape.invalid')
    check('message générique pour un e-mail inconnu', 'Si un compte existe' in message)
    # Deuxième envoi immédiat : la limite d'envoi ne doit rien changer au message.
    page.fill('#forgot-email', '')
    check('message identique au deuxième envoi', forgot_message(page, 'inconnu-recup@ape.invalid') == message)
    check('aucune erreur affichée', not page.locator('#forgot-error').is_visible())
    page.click('#btn-forgot-back')
    check('retour à la connexion', page.locator('#view-login').is_visible())

    open_recovery_link(page)
    check('lien de récupération : vue « nouveau mot de passe »', True)
    check('lien de récupération : accueil non ouvert', not page.locator('#view-home').is_visible())
    check('lien de récupération : barre du haut masquée', not page.locator('#topbar').is_visible())
    page.fill('#reset-password', 'abcdefgh1')
    page.fill('#reset-password2', 'abcdefgh2')
    page.click('#reset-form button[type=submit]')
    check('mots de passe différents refusés', 'pas identiques' in text_of(page, '#reset-error'))
    page.fill('#reset-password2', 'abcdefgh1')
    page.click('#reset-form button[type=submit]')
    page.wait_for_selector('#reset-error:has-text("expiré")')
    check('jeton invalide : message « lien expiré »', True)
    page.click('#btn-reset-cancel')
    page.wait_for_selector('#view-login:not([hidden])')
    check('annuler depuis le lien : retour à la connexion', True)


def open_recovery_link(page):
    page.goto('about:blank')  # sinon, même adresse + fragment = pas de rechargement de la page
    page.goto(BASE + FAKE_RECOVERY_HASH)
    page.wait_for_selector('#view-reset:not([hidden])')


def login(page, email, password):
    page.fill('#login-email', email)
    page.fill('#login-password', password)
    page.click('#login-form button[type=submit]')


def change_password_from_home(page, old, new):
    page.click('#tab-plus')
    page.click('#nav-account')
    page.click('#btn-change-password')
    page.wait_for_selector('#view-reset:not([hidden])')
    page.fill('#reset-password', new)
    page.fill('#reset-password2', new)
    page.click('#reset-form button[type=submit]')
    page.wait_for_selector('#login-info:not([hidden])')
    return text_of(page, '#login-info')


def run_with_account(browser, errors, email):
    page = new_page(browser, errors)
    page.goto(BASE)
    login(page, email, PASSWORD)
    page.wait_for_selector('#view-home:not([hidden])')
    page.click('#tab-plus')
    page.click('#nav-account')
    page.click('#btn-change-password')
    page.click('#btn-reset-cancel')
    check('annuler depuis Mon compte : retour à Mon compte', page.locator('#view-account').is_visible())

    # Un lien de récupération ouvert avec une session déjà active ne doit pas ouvrir l'accueil.
    open_recovery_link(page)
    page.wait_for_timeout(1500)
    check('session active + lien : reste sur « nouveau mot de passe »', page.locator('#view-reset').is_visible())
    # Le jeton factice du lien est rejeté et supabase-js efface la session : on se reconnecte.
    page.goto(BASE)
    login(page, email, PASSWORD)
    page.wait_for_selector('#view-home:not([hidden])')

    check('changement depuis l\'accueil : message', 'Mot de passe changé' in change_password_from_home(page, PASSWORD, NEW_PASSWORD))
    login(page, email, PASSWORD)
    page.wait_for_selector('#login-error:not([hidden])')
    check('ancien mot de passe refusé', 'incorrect' in text_of(page, '#login-error'))
    login(page, email, NEW_PASSWORD)
    page.wait_for_selector('#view-home:not([hidden])')
    check('nouveau mot de passe accepté', True)
    # Remise du mot de passe d'origine pour les autres parcours.
    check('mot de passe remis', 'Mot de passe changé' in change_password_from_home(page, NEW_PASSWORD, PASSWORD))


if __name__ == '__main__':
    email = sys.argv[sys.argv.index('--connexion') + 1] if '--connexion' in sys.argv else None
    server = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=ROOT,
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    errors = []
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            run_without_account(browser, errors)
            if email:
                run_with_account(browser, errors, email)
            browser.close()
    finally:
        server.terminate()
    check('aucune erreur JS', not errors)
    if errors:
        print(errors)
    sys.exit(1 if failures else 0)
