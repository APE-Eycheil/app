"""Accès aux données des check-lists (js/data-checklists.js et outils communs de js/data.js), sans compte.

  python tests/data.py

1. Logique, avec un faux client Supabase dans la page : colonnes envoyées, erreur si une RLS ne touche
   aucune ligne, traduction des erreurs, compteurs, filtres de Coup d'pouce, bibliothèque de lignes.
2. Syntaxe des requêtes, avec le vrai client et la clé publique, sans session : chaque fonction doit être
   refusée par la base (« permission denied », code 42501), jamais par l'API (relation ou filtre inconnu).
   Rien ne peut être écrit : anon n'a aucun droit, et les identifiants visés n'existent pas.
"""
import os, subprocess, sys, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8085
BASE = f'http://localhost:{PORT}/'
NO_ID = '00000000-0000-0000-0000-000000000000'

failures = []
sys.stdout.reconfigure(encoding="utf-8")  # libellés avec « → »

# Faux client : chaque requête enregistre ses étapes (méthode + arguments) et reçoit,
# quand elle est attendue, la réponse suivante prévue pour sa table (ou « rpc:nom »).
FAKE_CLIENT = """
window.makeFakeDb = responses => {
  const calls = [];
  const query = table => {
    const record = { table, steps: [] };
    calls.push(record);
    const proxy = new Proxy({}, { get(_, name) {
      if (name === 'then') {
        const queue = responses[table] || [];
        const response = queue.length ? queue.shift() : { data: [], error: null };
        return resolve => resolve(response);
      }
      return (...args) => { record.steps.push([name, ...args]); return proxy; };
    } });
    return proxy;
  };
  return {
    calls,
    from: query,
    rpc: (name, args) => query('rpc:' + name).args(args),
    auth: { getSession: async () => ({ data: { session: { user: { id: 'moi' } } } }) }
  };
};
window.realDb = db;
window.withFake = async (responses, action) => {
  db = makeFakeDb(responses);
  try {
    return { value: await action(), calls: db.calls };
  } catch (e) {
    return { error: e.message, calls: db.calls };
  } finally {
    db = realDb;
  }
};
"""


def check(label, condition):
    print(('OK   ' if condition else 'ÉCHEC'), label)
    if not condition:
        failures.append(label)


def steps(result, index=0):
    return result['calls'][index]['steps']


def step(result, name, index=0):
    found = [s[1:] for s in steps(result, index) if s[0] == name]
    return found[0] if found else None


def run_logic(page):
    ev = lambda js: page.evaluate(f'withFake({js})')

    # ── Lignes touchées ──
    r = ev("{ items: [{ data: [], error: null }] }, () => setItemDone('i1', true)")
    check('setItemDone : 0 ligne touchée → erreur', 'Action refusée' in (r.get('error') or ''))
    check('setItemDone : update {done} puis .select()', step(r, 'update') == [{'done': True}] and step(r, 'select') == [] and step(r, 'eq') == ['id', 'i1'])
    r = ev("{ items: [{ data: [{ id: 'i1', done: true, done_by: 'moi' }], error: null }] }, () => setItemDone('i1', true)")
    check('setItemDone : 1 ligne → ligne renvoyée', r.get('value', {}).get('done_by') == 'moi')
    r = ev("{ profiles: [{ data: [], error: null }] }, () => updateProfile('p1', { role: 'bureau' })")
    check('updateProfile : 0 ligne touchée → erreur', 'Action refusée' in (r.get('error') or ''))
    r = ev("{ events: [{ data: [], error: null }] }, () => deleteEvent('asso')")
    check('deleteEvent refusé (« Vie de l\'asso ») : erreur', 'Action refusée' in (r.get('error') or '') and step(r, 'delete') == [])
    r = ev("{ item_assignees: [{ data: [], error: null }] }, () => unclaimItem('i1')")
    check('unclaimItem : 0 ligne → erreur ; filtre sur mon id', 'Action refusée' in (r.get('error') or '') and ['profile_id', 'moi'] in [s[1:] for s in steps(r) if s[0] == 'eq'])

    # ── Colonnes envoyées ──
    r = ev("{ items: [{ data: [{ id: 'i1' }], error: null }] }, () => saveItem({ id: 'i1', text: 'Gobelets', done: true, due_date: '2027-01-01', created_by: 'x', assignees: [] })")
    check('saveItem (modif) : seulement les colonnes accordées', step(r, 'update') == [{'text': 'Gobelets'}])
    r = ev("{ items: [{ data: { id: 'n' }, error: null }] }, () => saveItem({ section_id: 's1', text: 'A', details: '', offset_days: -3, position: 2, done_by: 'x' })")
    check('saveItem (ajout) : colonnes accordées, vide → null, .single()',
          step(r, 'insert') == [{'section_id': 's1', 'text': 'A', 'details': None, 'offset_days': -3, 'position': 2}] and step(r, 'single') == [] and r.get('value') == {'id': 'n'})
    r = ev("{ events: [{ data: [{ id: 'e1' }], error: null }] }, () => saveEvent({ id: 'e1', title: 'Loto', start_time: '', place: '', itemCount: 3 })")
    check('saveEvent : vide → null, compteurs non envoyés', step(r, 'update') == [{'title': 'Loto', 'start_time': None, 'place': None}])
    r = ev("{}, () => createEvent({ title: '[TEST] Loto', type: 'loto', start_date: '2027-03-12', start_time: '', id: 'x' }, [{ title: 'Caisse', template_id: null, items: [{ text: 'Fonds', details: null, offset_days: -3 }] }])")
    check('createEvent : un appel RPC, champs de l\'événement filtrés',
          r['calls'][0]['table'] == 'rpc:create_event' and step(r, 'args') == [{'p_event': {'title': '[TEST] Loto', 'type': 'loto', 'start_date': '2027-03-12', 'start_time': None},
                                                                                 'p_sections': [{'title': 'Caisse', 'template_id': None, 'items': [{'text': 'Fonds', 'details': None, 'offset_days': -3}]}]}])
    r = ev("{ items: [{ data: null, error: { code: '42501', message: 'new row violates row-level security policy' } }] }, () => saveItem({ section_id: 's', text: 'x' })")
    check('erreur 42501 traduite en français', r.get('error') == 'Action refusée\u00a0: tes droits ne le permettent pas.')
    for label, err in (('RPC', "{ code: '23505', message: 'Un modèle porte déjà ce titre.' }"),
                       ('index', "{ code: '23505', message: 'duplicate key value violates unique constraint \"templates_title_unique\"' }")):
        r = ev("{ items: [{ data: null, error: " + err + " }] }, () => saveItem({ section_id: 's', text: 'x' })")
        check(f'23505 titre de modèle ({label}) : message dédié', r.get('error') == 'Un modèle porte déjà ce titre.')
    r = ev("{ items: [{ data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint \"autre\"' } }] }, () => saveItem({ section_id: 's', text: 'x' })")
    check('autre 23505 : Déjà enregistré.', r.get('error') == 'Déjà enregistré.')
    r = ev("{ items: [{ data: null, error: { code: 'P0001', message: 'Seuls les X peuvent cocher.' } }] }, () => setItemDone('i', true)")
    check('message levé par la base gardé tel quel', r.get('error') == 'Seuls les X peuvent cocher.')

    # ── Lectures ──
    r = ev("{ events: [{ data: [{ id: 'e1', title: 'Loto', sections: [{ items: [{ done: true, due_date: '2000-01-01' }, { done: false, due_date: '2000-01-01' }, { done: false, due_date: null }] }, { items: [] }] }], error: null }] }, () => loadEvents()")
    event = r['value'][0]
    check('loadEvents : compteurs fait / total / en retard', (event['itemCount'], event['doneCount'], event['overdueCount']) == (3, 1, 1) and 'sections' not in event)
    check('loadEvents : par date, sans date à la fin', step(r, 'order') == ['start_date', {'ascending': True, 'nullsFirst': False}])

    r = ev("{ events: [{ data: [], error: null }] }, () => loadLastEdition('loto')")
    check('loadLastEdition (nouvel événement) : la plus récente, sans exclusion ; null si aucune',
          r['value'] is None and step(r, 'neq') is None and step(r, 'lt') is None and step(r, 'eq') == ['type', 'loto']
          and step(r, 'limit') == [1] and step(r, 'order') == ['start_date', {'ascending': False, 'nullsFirst': False}])
    r = ev("{ events: [{ data: [{ id: 'e1' }], error: null }] }, () => loadLastEdition('loto', { id: 'e2', start_date: '2027-03-12' })")
    check('loadLastEdition (historique) : autre événement, strictement antérieur',
          r['value'] == {'id': 'e1'} and step(r, 'neq') == ['id', 'e2'] and step(r, 'lt') == ['start_date', '2027-03-12'])
    r = ev("{ events: [{ data: [], error: null }] }, () => loadLastEdition('autre', { id: 'e3', start_date: null })")
    check('loadLastEdition (événement sans date) : seulement « autre que lui »', step(r, 'neq') == ['id', 'e3'] and step(r, 'lt') is None)

    r = ev("{ events: [{ data: { id: 'e1', sections: [{ id: 's1', items: [{ id: 'i1', item_assignees: [{ profile_id: 'p1', profiles: { firstname: 'Alice' } }], done_by_profile: { firstname: 'Bob' } }, { id: 'i2', item_assignees: [], done_by_profile: null }] }] }, error: null }] }, () => loadEventChecklist('e1')")
    items = r['value']['sections'][0]['items']
    check('loadEventChecklist : personnes et auteur de la coche à plat',
          items[0]['assignees'] == [{'id': 'p1', 'firstname': 'Alice'}] and items[0]['done_by_name'] == 'Bob'
          and items[1]['assignees'] == [] and items[1]['done_by_name'] is None and 'item_assignees' not in items[0])
    check('loadEventChecklist : une requête, .single()', len(r['calls']) == 1 and step(r, 'single') == [])

    open_items = """{ items: [{ data: [
      { id: 'libre', open_to_all: false, other_people: [], item_assignees: [], done_by_profile: null, sections: { title: 'Caisse', events: { id: 'e1' } } },
      { id: 'compte', open_to_all: false, other_people: [], item_assignees: [{ profile_id: 'p1', profiles: { firstname: 'Alice' } }], done_by_profile: null, sections: { title: 'Caisse', events: { id: 'e1' } } },
      { id: 'prenom', open_to_all: false, other_people: ['Zoé'], item_assignees: [], done_by_profile: null, sections: { title: 'Caisse', events: { id: 'e1' } } },
      { id: 'tous', open_to_all: true, other_people: [], item_assignees: [{ profile_id: 'p1', profiles: { firstname: 'Alice' } }], done_by_profile: null, sections: { title: 'Caisse', events: { id: 'e1' } } },
      { id: 'tous-avec-moi', open_to_all: true, other_people: [], item_assignees: [{ profile_id: 'moi', profiles: { firstname: 'Test' } }], done_by_profile: null, sections: { title: 'Caisse', events: { id: 'e1' } } }
    ], error: null }] }"""
    r = ev(open_items + ", () => loadOpenItems()")
    check('loadOpenItems : à personne, ou ouverte à tous sans moi', [i['id'] for i in r['value']] == ['libre', 'tous'])
    check('loadOpenItems : non faites, événements non annulés (terminés compris), plus urgentes d\'abord',
          step(r, 'eq') == ['done', False] and step(r, 'neq') == ['sections.events.status', 'annule']
          and step(r, 'order') == ['due_date', {'ascending': True, 'nullsFirst': False}])
    check('loadOpenItems : événement et check-list à plat', r['value'][0]['event'] == {'id': 'e1'} and r['value'][0]['section_title'] == 'Caisse' and 'sections' not in r['value'][0])

    r = ev("{ items: [{ data: [{ id: 'i1', mine: [{ profile_id: 'moi' }], item_assignees: [{ profile_id: 'moi', profiles: { firstname: 'Test' } }], done_by_profile: null, sections: { title: 'Boissons', events: { id: 'e1' } } }], error: null }] }, () => loadMyItems()")
    check('loadMyItems : filtre sur mon compte, sans l\'alias « mine »',
          step(r, 'eq') == ['mine.profile_id', 'moi'] and 'mine' not in r['value'][0] and r['value'][0]['assignees'] == [{'id': 'moi', 'firstname': 'Test'}])

    # ── Désigner (admin) ──
    r = ev("""{ items: [{ data: [{ id: 'i1' }], error: null }],
                item_assignees: [{ data: [{ profile_id: 'p1' }, { profile_id: 'p2' }], error: null }, { data: [{ profile_id: 'p1' }], error: null }, { data: null, error: null }] },
              () => setItemAssignees('i1', ['p2', 'p3'], [' Zoé ', ''])""")
    tables = [c['table'] for c in r['calls']]
    check('setItemAssignees : prénoms d\'abord (garde admin), puis lecture, retrait, ajout',
          'error' not in r and tables == ['items', 'item_assignees', 'item_assignees', 'item_assignees'] and step(r, 'update') == [{'other_people': ['Zoé']}])
    check('setItemAssignees : retire seulement p1, ajoute seulement p3',
          step(r, 'in', 2) == ['profile_id', ['p1']] and step(r, 'insert', 3) == [[{'item_id': 'i1', 'profile_id': 'p3'}]])
    r = ev("""{ items: [{ data: [{ id: 'i1' }], error: null }],
                item_assignees: [{ data: [{ profile_id: 'p1' }, { profile_id: 'p2' }], error: null }, { data: [{ profile_id: 'p1' }], error: null }] },
              () => setItemAssignees('i1', [], [])""")
    check('setItemAssignees : retrait partiel (1 sur 2) → erreur', 'Action refusée' in (r.get('error') or ''))
    r = ev("{}, () => claimItem('i1')")
    check('claimItem : insère mon compte', step(r, 'insert') == [{'item_id': 'i1', 'profile_id': 'moi'}])

    # ── Ordre, bibliothèque ──
    r = ev("{}, () => savePositions('profiles', ['a'])")
    check('savePositions : table non réordonnable refusée', 'non réordonnable' in (r.get('error') or '') and not r['calls'])
    r = ev("{ items: [{ data: [{ id: 'a' }], error: null }, { data: [{ id: 'b' }], error: null }] }, () => savePositions('items', ['a', 'b'])")
    check('savePositions : position = rang', [step(r, 'update', i) for i in range(2)] == [[{'position': 0}], [{'position': 1}]])

    r = ev("""{ template_items: [{ data: [{ text: 'Gobelets', details: null, offset_days: -3, templates: { title: 'Boissons' } }], error: null }],
                items: [{ data: [{ text: 'Gobelets', details: 'x', offset_days: -2, sections: { title: 'Boissons' } }, { text: 'Glaçons', details: null, offset_days: null, sections: { title: 'Boissons' } }], error: null }] },
              () => loadLineLibrary(['Boissons', 'Caisse'])""")
    check('loadLineLibrary : par titre, textes uniques, modèle d\'abord',
          r['value'] == {'Boissons': [{'text': 'Gobelets', 'details': None, 'offset_days': -3}, {'text': 'Glaçons', 'details': None, 'offset_days': None}], 'Caisse': []})
    r = ev("{}, () => loadLineLibrary([])")
    check('loadLineLibrary : sans titre, aucune requête', r['value'] == {} and not r['calls'])


# Chaque appel doit atteindre la base et y être refusé (42501) : requête bien formée.
PROBES = [
    "loadEvents()", "loadLastEdition('loto')", f"loadLastEdition('loto', {{ id: '{NO_ID}', start_date: '2027-03-12' }})",
    f"loadEventChecklist('{NO_ID}')", f"loadEventLog('{NO_ID}')", "loadMyItems()", "loadOpenItems()",
    "loadLineLibrary(['Boissons'])", "loadProfiles()", "loadTemplates()",
    f"saveEvent({{ id: '{NO_ID}', title: '[TEST]' }})", f"deleteEvent('{NO_ID}')",
    "createEvent({ title: '[TEST]', type: 'autre' }, [])",
    f"saveSection({{ event_id: '{NO_ID}', title: '[TEST]', position: 0 }})", f"saveSection({{ id: '{NO_ID}', title: '[TEST]' }})", f"deleteSection('{NO_ID}')",
    f"saveItem({{ section_id: '{NO_ID}', text: '[TEST]' }})", f"saveItem({{ id: '{NO_ID}', text: '[TEST]' }})", f"deleteItem('{NO_ID}')",
    f"setItemDone('{NO_ID}', true)", f"claimItem('{NO_ID}')", f"unclaimItem('{NO_ID}')",
    f"setItemAssignees('{NO_ID}', [], [])", f"savePositions('items', ['{NO_ID}'])",
    f"saveTemplate({{ title: '[TEST]', position: 0 }})", f"saveTemplate({{ id: '{NO_ID}', title: '[TEST]' }})", f"deleteTemplate('{NO_ID}')",
    f"saveTemplateItem({{ template_id: '{NO_ID}', text: '[TEST]' }})", f"saveTemplateItem({{ id: '{NO_ID}', text: '[TEST]' }})", f"deleteTemplateItem('{NO_ID}')",
    f"applyTemplate('{NO_ID}', '{NO_ID}')", f"saveSectionAsTemplate('{NO_ID}', '[TEST]')",
    f"updateProfile('{NO_ID}', {{ role: 'membre' }})",
]


def run_probes(page):
    page.evaluate(f"loadOwnId = async () => '{NO_ID}'")
    for call in PROBES:
        result = page.evaluate(f"(async () => {{ try {{ await {call}; return 'accepté'; }} catch (e) {{ return (e.code || '?') + ' ' + e.message; }} }})()")
        check(f'API : {call} → refusé par la base', result.startswith('42501'))
        if not result.startswith('42501'):
            print('     ', result)


if __name__ == '__main__':
    server = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=ROOT,
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_context(service_workers='block').new_page()
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(BASE)
            page.wait_for_selector('#view-login:not([hidden])')
            page.evaluate(FAKE_CLIENT)
            run_logic(page)
            run_probes(page)
            check('aucune erreur JS', not errors)
            if errors:
                print(errors)
            browser.close()
    finally:
        server.terminate()
    sys.exit(1 if failures else 0)
