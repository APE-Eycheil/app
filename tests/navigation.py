"""Socle visuel et navigation, sans compte ni base : barres, onglets, retour, Plus, fiche d'un compte, popups.

  python tests/navigation.py

Le profil et les fonctions de data.js sont remplacés par des faux dans la page : aucune donnée réelle, aucune écriture.
"""
import os, subprocess, sys, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8083
BASE = f'http://localhost:{PORT}/'

failures = []

FAKES = """
currentProfile = { id: 'moi', firstname: 'Test', role: 'admin', is_treasurer: true, status: 'valide' };
window.fakeCalls = [];
loadAccounts = async () => [
  { id: 'moi', firstname: 'Test', role: 'admin', is_treasurer: true, status: 'valide', email: 'a@ape.invalid', created_at: null, last_sign_in_at: null },
  { id: 'p1', firstname: 'Attend', role: 'membre', status: 'en_attente', email: 'b@ape.invalid', created_at: null, last_sign_in_at: null },
  { id: 'm1', firstname: 'Membre', role: 'membre', status: 'valide', email: 'c@ape.invalid', created_at: null, last_sign_in_at: null }
];
loadAuditLog = async () => [];
loadOwnProfile = async () => currentProfile;
updateProfile = async (id, fields) => { window.fakeCalls.push(['updateProfile', id, fields]); };
signOut = async () => {};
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
    check('connexion : ni barre du haut ni barre du bas', page.locator('#topbar').is_hidden() and page.locator('#tabbar').is_hidden())

    page.evaluate(FAKES)
    page.evaluate("history.replaceState(history.state, '', location.pathname + '#garde=1')")
    page.evaluate("showView('home')")
    check('accueil : barres visibles', page.locator('#topbar').is_visible() and page.locator('#tabbar').is_visible())
    check('barre du haut : titre et badge du rôle', page.inner_text('#topbar-title') == 'Accueil' and page.inner_text('#topbar-badge') == 'Administrateur · trésorier')
    check('accueil : pas de flèche retour', page.locator('#topbar-back').is_hidden())
    check('onglets affichés = vues livrées (Accueil, Coup d\'pouce, Événements, Plus)', page.locator('.tabbar-btn').all_inner_texts() == ['Accueil', 'Coup d\'pouce', 'Événements', 'Plus'])
    check('onglet courant : aria-current', page.get_attribute('#tab-home', 'aria-current') == 'page')

    page.click('#tab-plus')
    page.wait_for_selector('#view-plus:not([hidden])')
    check('Plus : prénom, initiale, rôle', page.inner_text('#plus-name') == 'Test' and page.inner_text('#plus-initial') == 'T' and 'Administrateur' in page.inner_text('#plus-role'))
    page.wait_for_function("document.getElementById('plus-pending-count').textContent === '1'")
    check('Plus : Espace admin avec compteur des comptes en attente', page.locator('#nav-admin').is_visible())
    check('adresse : fragment conservé', page.evaluate('location.hash') == '#garde=1')

    page.click('#nav-admin')
    page.wait_for_selector('.account-row')
    check('Comptes : titre, flèche retour, onglet Plus allumé', page.inner_text('#topbar-title') == 'Comptes' and page.locator('#topbar-back').is_visible() and page.get_attribute('#tab-plus', 'aria-current') == 'page')
    check('Comptes : un en attente avec Valider / Refuser', page.locator('#admin-pending .account-row').count() == 1 and page.locator('#admin-pending').get_by_role('button', name='Refuser').count() == 1)
    page.locator('.account-row', has_text='Membre').locator('.account-row__open').click()
    check('fiche en feuille : titre et rôle modifiable', page.locator('.sheet h2').inner_text() == 'Membre' and page.locator('.sheet select').count() == 1)
    page.locator('.sheet').get_by_role('button', name='Désactiver').click()
    check('Désactiver : confirmation en place (pas de confirm())', page.locator('.sheet').get_by_role('button', name='Oui, désactiver').count() == 1)
    page.keyboard.press('Escape')
    check('Échap ferme la fiche', page.locator('.sheet').count() == 0)
    page.locator('.account-row', has_text='Test').locator('.account-row__open').click()
    check('fiche de soi-même : ni rôle ni désactivation', page.locator('.sheet select').count() == 0 and page.locator('.sheet').get_by_role('button', name='Désactiver').count() == 0)
    page.click('.sheet__close')
    check('croix ferme la fiche', page.locator('.sheet').count() == 0)

    page.click('#topbar-back')
    check('retour de la barre du haut : Plus', page.locator('#view-plus').is_visible())
    page.go_back()
    check('bouton retour du téléphone : Comptes (l\'entrée avant le retour)', page.locator('#view-admin').is_visible())
    page.go_back()
    check('bouton retour du téléphone : Plus', page.locator('#view-plus').is_visible())
    page.go_back()
    check('bouton retour du téléphone : Accueil', page.locator('#view-home').is_visible())
    page.go_back()
    check('retour jusqu\'à la connexion : redirigé vers l\'accueil', page.locator('#view-home').is_visible() and page.locator('#view-login').is_hidden())
    check('adresse : fragment toujours conservé', page.evaluate('location.hash') == '#garde=1')

    # Popups
    page.evaluate("window.fakeCalls.length = 0; showThanks(['Acheter les gobelets', 'pour le 5 juin'], () => fakeCalls.push('mine'))")
    check('Merci : prénom et résumé', page.locator('.popup h2').inner_text() == 'Merci Test\u00a0!' and 'gobelets' in page.inner_text('.popup__recap'))
    page.get_by_role('button', name='Mes coups de pouce').click()
    check('Merci : « Mes coups de pouce » appelle le rappel et ferme', page.evaluate('fakeCalls') == ['mine'] and page.locator('#popup-layer').is_hidden())
    page.evaluate("showBye(['Acheter les gobelets'], () => fakeCalls.push('stay'))")
    page.get_by_role('button', name='Finalement, je reste').click()
    check('Au revoir : « Finalement, je reste »', page.evaluate('fakeCalls') == ['mine', 'stay'])
    page.evaluate("showBye([], () => {})")
    page.keyboard.press('Escape')
    check('popup fermée par Échap', page.locator('#popup-layer').is_hidden())
    page.evaluate("showBravo(() => fakeCalls.push('undo'))")
    check('Bravo : bandeau au-dessus de la barre du bas', page.locator('#bravo').is_visible())
    page.get_by_role('button', name='Annuler').click()
    check('Bravo : « Annuler » appelle le rappel', page.evaluate('fakeCalls').pop() == 'undo' and page.locator('#bravo').count() == 0)

    check('360 px : pas de défilement horizontal', page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'))

    page.click('#tab-plus')
    page.click('#btn-logout')
    page.wait_for_selector('#view-login:not([hidden])')
    check('déconnexion : barres masquées', page.locator('#topbar').is_hidden() and page.locator('#tabbar').is_hidden())
    page.go_back()
    check('retour après déconnexion : jamais une vue privée', page.locator('#view-login').is_visible())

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
