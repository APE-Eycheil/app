"""Fonctions de date de js/utils.js, sans compte ni base : évaluées dans la page.

  python tests/utils.py
"""
import os, subprocess, sys, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8084
BASE = f'http://localhost:{PORT}/'

failures = []


def check(label, condition):
    print(('OK   ' if condition else 'ÉCHEC'), label)
    if not condition:
        failures.append(label)


def run(page):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(BASE)
    page.wait_for_selector('#view-login:not([hidden])')
    ev = page.evaluate

    check('addDays : fin de mois', ev("addDays('2026-12-31', 1)") == '2027-01-01')
    check('addDays : en arrière, année bissextile', ev("addDays('2028-03-01', -1)") == '2028-02-29')
    check('addDays : passage à l\'heure d\'été (28 mars 2027)', ev("addDays('2027-03-27', 1)") == '2027-03-28' and ev("addDays('2027-03-28', 1)") == '2027-03-29')
    check('addDays : passage à l\'heure d\'hiver (31 oct. 2027)', ev("addDays('2027-10-30', 2)") == '2027-11-01')
    check('addDays : 0 jour', ev("addDays('2027-03-12', 0)") == '2027-03-12')

    check('dayOffset : avant, jour J, après', ev("[dayOffset('2027-03-09', '2027-03-12'), dayOffset('2027-03-12', '2027-03-12'), dayOffset('2027-03-13', '2027-03-12')]") == [-3, 0, 1])
    check('dayOffset : à cheval sur l\'heure d\'été', ev("dayOffset('2027-03-29', '2027-03-27')") == 2)
    check('dayOffset : inverse de addDays', ev("dayOffset(addDays('2027-06-05', -45), '2027-06-05')") == -45)

    check('formatOffset', ev("[formatOffset(-3), formatOffset(0), formatOffset(1), formatOffset(-93)]") == ['J-3', 'J', 'J+1', 'J-93'])
    check('formatShortDate', ev("[formatShortDate('2026-12-08'), formatShortDate('2027-03-12'), formatShortDate('2027-02-27')]") == ['mar. 8 déc.', 'ven. 12 mars', 'sam. 27 févr.'])

    check('formatCountdown', ev("[formatCountdown('2027-03-12', '2026-12-09'), formatCountdown('2027-03-12', '2027-03-12'), formatCountdown('2027-03-12', '2027-03-11'), formatCountdown('2027-03-12', '2027-03-14')]") == ['Dans 93 jours', 'Jour J', 'Dans 1 jour', 'Il y a 2 jours'])

    today = ev('todayString()')
    local = ev("(() => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); })()")
    check('todayString : date locale', [int(x) for x in today.split('-')] == [int(x) for x in local.split('-')])
    check('isOverdue : hier non fait', ev("isOverdue({ done: false, due_date: addDays(todayString(), -1) })") is True)
    check('isOverdue : aujourd\'hui, fait, sans date', ev("[isOverdue({ done: false, due_date: todayString() }), isOverdue({ done: true, due_date: addDays(todayString(), -5) }), isOverdue({ done: false, due_date: null })]") == [False, False, False])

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
            # Fuseaux opposés : les dates ne doivent jamais bouger
            for timezone in ('Pacific/Kiritimati', 'America/Los_Angeles', 'Europe/Paris'):
                print('Fuseau', timezone)
                page = browser.new_context(timezone_id=timezone, service_workers='block').new_page()
                run(page)
            browser.close()
    finally:
        server.terminate()
    sys.exit(1 if failures else 0)
