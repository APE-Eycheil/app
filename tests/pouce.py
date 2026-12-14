"""Accueil et Coup d'pouce, sans compte ni base (faux serveur en mémoire dans la page, 360 px).

  python tests/pouce.py
"""
import os, subprocess, sys, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8085
BASE = f'http://localhost:{PORT}/'

failures = []

FAKES = """
currentProfile = { id: 'moi', firstname: 'Test', role: 'membre', is_treasurer: false, status: 'valide' };
window.calls = [];
const today = todayString();
const ev = { id: 'e1', title: '[TEST] Fête', type: 'noel', start_date: addDays(today, 5), status: 'a_venir' };
const asso = { id: 'e0', title: 'Vie de l\\'asso', type: 'asso', start_date: null, status: 'a_venir' };
const old = { id: 'e2', title: 'Vieux loto', type: 'loto', start_date: '2025-03-01', status: 'termine' };
const mk = (id, text, event, extra = {}) => ({ id, text, details: null, offset_days: -3, due_date: addDays(today, 1), other_people: [], open_to_all: false,
  done: false, done_by: null, done_at: null, created_by: 'autre', assignees: [], done_by_name: null, section_title: 'Boissons', event, ...extra });
window.open_ = [
  mk('o1', 'Commander les jus', ev, { due_date: addDays(today, -1), details: 'Chez le grossiste' }),
  mk('o2', 'Gobelets', ev, { open_to_all: true, assignees: [{ id: 'autre', firstname: 'Lucille' }] }),
  mk('o3', 'Chéquier', asso, { offset_days: null, due_date: null })];
window.mine_ = [
  mk('m1', 'Affiches', ev, { assignees: [{ id: 'moi', firstname: 'Test' }], due_date: addDays(today, -2) }),
  mk('m2', 'Caisse', ev, { assignees: [{ id: 'moi', firstname: 'Test' }] }),
  mk('m3', 'Ancienne', old, { assignees: [{ id: 'moi', firstname: 'Test' }], due_date: '2025-02-01' }),
  mk('m4', 'Déjà faite', ev, { assignees: [{ id: 'moi', firstname: 'Test' }], done: true, done_at: new Date().toISOString() })];
loadOpenItems = async () => JSON.parse(JSON.stringify(open_));
loadMyItems = async () => JSON.parse(JSON.stringify(mine_));
loadEvents = async () => [{ ...ev, itemCount: 4, doneCount: 1, overdueCount: 2 }, { ...old, itemCount: 2, doneCount: 2, overdueCount: 0 }];
claimItem = async id => { calls.push(['claimItem', id]); };
unclaimItem = async id => { calls.push(['unclaimItem', id]); };
setItemDone = async (id, done) => { calls.push(['setItemDone', id, done]); return { done_by: 'moi', done_at: new Date().toISOString() }; };
loadAccounts = async () => [];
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

    # ── Accueil ──
    page.evaluate("showView('home')")
    page.wait_for_selector('.home-pouce')
    check('accueil : bonjour', 'Bonjour Test' in page.inner_text('#home-content'))
    check('accueil : « 3 tâches attendent quelqu\'un »', '3 tâches attendent quelqu\'un' in page.inner_text('.home-pouce'))
    check('accueil : compteur rouge sur l\'onglet', page.inner_text('#tab-pouce .tabbar-btn__count') == '3')
    check('accueil : prochain événement (pas le terminé)', 'Fête' in page.inner_text('.home-next') and 'Dans 5 jours' in page.inner_text('.home-next'))
    takes = page.locator('.home-take')
    check('accueil : « À prendre en priorité », 3 tâches, la plus urgente d\'abord',
          'À prendre en priorité' in page.inner_text('#home-content') and takes.count() == 3 and 'Commander les jus' in takes.nth(0).inner_text()
          and 'item--overdue' in takes.nth(0).get_attribute('class') and takes.nth(1).get_by_role('button', name='Je participe aussi').count() == 1)
    rows = page.locator('#home-content .item:not(.home-take)')
    check('accueil : 3 coups de pouce en cours (faite exclue, événement terminé gardé), en retard d\'abord',
          rows.count() == 3 and 'Affiches' in rows.nth(0).inner_text() and 'Ancienne' in rows.nth(1).inner_text() and rows.nth(0).get_attribute('class').count('item--overdue') == 1)
    rows.nth(0).locator('.item__text').click()
    check('accueil : toucher le texte ouvre l\'événement', page.evaluate('currentViewName') == 'event')
    page.evaluate("showView('home')")
    page.wait_for_selector('.home-pouce')
    page.get_by_role('checkbox', name='Cocher : Affiches').click()
    page.wait_for_selector('#bravo')
    check('accueil : cocher appelle setItemDone, ligne retirée, Bravo', calls(page, 'setItemDone')[0][1:] == ['m1', True] and rows.count() == 2)
    page.locator('#bravo').get_by_role('button', name='Annuler').click()
    page.wait_for_function("calls.filter(c => c[0] === 'setItemDone').length === 2")
    check('accueil : Annuler décoche', calls(page, 'setItemDone')[1][1:] == ['m1', False])

    # « Tous mes coups de pouce » ouvre « Mes coups de pouce » ; le gros bouton, ensuite, « À prendre »
    page.get_by_role('button', name='Tous mes coups de pouce, finalisés compris ›').click()
    page.wait_for_selector('.pouce-card')
    check('« Tous mes coups de pouce » : onglet Mes coups de pouce', page.get_by_role('tab', name='Mes coups de pouce').get_attribute('aria-selected') == 'true')
    page.evaluate("showView('home')")
    page.wait_for_selector('.home-pouce')

    # ── Coup d'pouce : à prendre ──
    page.click('.home-pouce')
    page.wait_for_selector('.pouce-card')
    check('gros bouton Coup d\'pouce : onglet À prendre', page.get_by_role('tab', name='À prendre').get_attribute('aria-selected') == 'true')
    page.wait_for_selector('.pouce-card')
    check('pouce : onglet allumé, groupes par événement', page.get_attribute('#tab-pouce', 'aria-current') == 'page' and page.locator('#pouce-panel h2').all_inner_texts() == ['[TEST] Fête', 'Vie de l\'asso'])
    check('pouce : 3 cartes, pastille « Ouvert à tous · 1 participant »', page.locator('.pouce-card').count() == 3 and 'Ouvert à tous · 1 participant' in page.inner_text('#pouce-panel'))
    check('pouce : « Je participe aussi » sur la ligne ouverte à tous', page.get_by_role('button', name='Je participe aussi').count() == 1)
    page.locator('.pouce-card', has_text='Commander les jus').get_by_role('button', name='Lire le détail ›').click()
    page.wait_for_selector('.sheet')
    check('détail : « Comment faire » affiché', 'Chez le grossiste' in page.inner_text('.sheet'))
    page.keyboard.press('Escape')
    page.locator('.pouce-card', has_text='Commander les jus').get_by_role('button', name='Je m\'en occupe').click()
    page.wait_for_selector('.popup')
    check('prendre : claimItem + popup Merci', calls(page, 'claimItem')[0][1] == 'o1' and 'Merci Test' in page.inner_text('.popup'))
    check('prendre : carte retirée, compteur à 2', page.locator('.pouce-card').count() == 2 and page.inner_text('#tab-pouce .tabbar-btn__count') == '2')
    page.get_by_role('button', name='Mes coups de pouce').last.click()
    check('Merci › Mes coups de pouce ouvre l\'onglet', page.get_by_role('tab', name='Mes coups de pouce').get_attribute('aria-selected') == 'true')

    # ── Mes coups de pouce ──
    panel = page.inner_text('#pouce-panel')
    check('mine : bandeau 1 finalisé, « Fait le »', page.locator('.pouce-banner__count').inner_text() == '1' and 'coup de pouce finalisé' in panel and 'Fait le' in panel)
    check('mine : en cours = Affiches, Caisse, Ancienne (événement terminé gardé), Commander', page.locator('.pouce-card:not(.pouce-card--done)').count() == 4 and 'Ancienne' in panel)
    page.locator('.pouce-card', has_text='Caisse').get_by_role('button', name='C\'est fait').click()
    page.wait_for_selector('#bravo')
    check('mine : « C\'est fait » : setItemDone, carte verte, Bravo', page.locator('.pouce-card--done').count() == 2)
    page.locator('#bravo').get_by_role('button', name='Annuler').click()
    page.wait_for_function("calls.filter(c => c[0] === 'setItemDone' && c[2] === false).length >= 2")
    check('mine : Annuler remet en cours', page.locator('.pouce-card--done').count() == 1)
    page.locator('.pouce-card', has_text='Affiches').get_by_role('button', name='Me retirer').click()
    page.wait_for_selector('.popup')
    check('mine : « Me retirer » : unclaimItem + popup d\'au revoir', calls(page, 'unclaimItem')[0][1] == 'm1' and 'à une prochaine fois' in page.inner_text('.popup'))
    page.get_by_role('button', name='Finalement, je reste').click()
    page.wait_for_function("calls.filter(c => c[0] === 'claimItem').length === 2")
    check('mine : « Finalement, je reste » reprend la ligne', calls(page, 'claimItem')[1][1] == 'm1' and page.locator('.pouce-card', has_text='Affiches').count() == 1)

    # ── Accueil : prendre en direct ──
    page.evaluate("showView('home')")
    page.wait_for_selector('.home-take')
    page.locator('.home-take', has_text='Chéquier').locator('.item__text').click()
    page.wait_for_selector('.sheet')
    check('accueil : toucher une tâche à prendre ouvre son détail', 'Vie de l\'asso' in page.inner_text('.sheet'))
    page.keyboard.press('Escape')
    page.locator('.home-take', has_text='Chéquier').get_by_role('button', name='Je m\'en occupe').click()
    page.wait_for_selector('.popup')
    check('accueil : « Je m\'en occupe » direct : claimItem + popup Merci', calls(page, 'claimItem')[-1][1] == 'o3' and 'Merci Test' in page.inner_text('.popup'))
    page.get_by_role('button', name='Mes coups de pouce').last.click()
    page.wait_for_selector('.pouce-banner')
    check('accueil : Merci › Mes coups de pouce ouvre la vue', page.evaluate('currentViewName') == 'pouce' and page.get_by_role('tab', name='Mes coups de pouce').get_attribute('aria-selected') == 'true')

    # Vide
    page.evaluate("open_.length = 0; mine_.length = 0; showView('home')")
    page.wait_for_selector('.home-pouce')
    check('accueil vide : messages, pas de compteur, pas de bloc à prendre', 'Rien n\'attend personne\u00a0: merci\u00a0!' in page.inner_text('.home-pouce')
          and page.locator('#tab-pouce .tabbar-btn__count').count() == 0 and page.locator('.home-take').count() == 0)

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
