// ═══════════════════════════════════════════════════════════════════════════════
// NAVIGATION — une vue = <section id="view-xxx" class="view">, déclarée dans VIEWS.
// Barre du haut (retour, titre, badge du rôle), barre du bas (onglets), bouton retour du téléphone.
// Les fonctions des vues (`init`) sont appelées au moment de l'affichage : l'ordre des scripts n'importe pas.
// ═══════════════════════════════════════════════════════════════════════════════
// bare : vue sans barres (connexion, mot de passe). parent : cible du retour. tab : onglet allumé.
const VIEWS = {
  login: { bare: true },
  signup: { bare: true },
  forgot: { bare: true },
  reset: { bare: true },
  home: { title: 'Accueil', tab: 'home', init: () => initHome() },
  pouce: { title: 'Coup d\'pouce', tab: 'pouce', init: tab => initPouce(tab) },
  events: { title: 'Événements', tab: 'events', init: () => initEvents() },
  event: { title: 'Événement', parent: 'events', tab: 'events', init: eventId => initEvent(eventId) },
  newevent: { title: 'Nouvel événement', parent: 'events', tab: 'events', init: () => initNewEvent() },
  templates: { title: 'Modèles de check-lists', parent: 'plus', tab: 'plus', init: () => initTemplates() },
  plus: { title: 'Plus', tab: 'plus', init: () => initPlus() },
  account: { title: 'Mon compte', parent: 'plus', tab: 'plus', init: () => initAccount() },
  admin: { title: 'Comptes', parent: 'plus', tab: 'plus', init: () => initAdmin() }
};

// Un onglet n'est affiché que si sa vue existe (les autres arrivent avec leur fonctionnalité).
const TAB_ICONS = {
  home: 'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  pouce: 'M7 10v10H4V10z M7 10l4-7a2 2 0 0 1 2.6 1.6L13 9h5.4a2 2 0 0 1 2 2.4l-1.3 6.8A2 2 0 0 1 17.1 20H7',
  events: 'M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4',
  plus: 'M5 12h.01 M12 12h.01 M19 12h.01'
};
const TABS = [
  { view: 'home', label: 'Accueil' },
  { view: 'pouce', label: 'Coup d\'pouce' },
  { view: 'events', label: 'Événements' },
  { view: 'plus', label: 'Plus' }
];

function renderTabbar() {
  const tabbar = document.getElementById('tabbar');
  TABS.filter(tab => document.getElementById('view-' + tab.view)).forEach(tab => {
    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'tab-' + tab.view;
    button.className = 'tabbar-btn' + (tab.view === 'pouce' ? ' tabbar-btn--pouce' : '');
    button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${TAB_ICONS[tab.view]}"/></svg><span>${escapeHtml(tab.label)}</span>`;
    button.addEventListener('click', () => showView(tab.view));
    tabbar.append(button);
  });
}

let currentViewName = null;

function showView(name, param, { fromHistory = false } = {}) {
  const view = VIEWS[name];
  const withBars = Boolean(currentProfile) && !view.bare;
  closeSheet();
  document.querySelectorAll('.view').forEach(el => { el.hidden = true; });
  document.getElementById('view-' + name).hidden = false;
  document.getElementById('views').scrollTop = 0;

  document.getElementById('topbar').hidden = !withBars;
  document.getElementById('tabbar').hidden = !withBars;
  if (withBars) {
    document.getElementById('topbar-title').textContent = view.title;
    document.getElementById('topbar-badge').textContent = describeRole(currentProfile);
    document.getElementById('topbar-back').hidden = !view.parent;
  }
  document.querySelectorAll('.tabbar-btn').forEach(el => el.removeAttribute('aria-current'));
  const tabButton = document.getElementById('tab-' + view.tab);
  if (tabButton) tabButton.setAttribute('aria-current', 'page');

  // Un état d'historique par vue affichée (sans changer l'adresse : le fragment `type=recovery` reste intact).
  const isSameEntry = history.state?.view === name && history.state?.param === param;
  if (!fromHistory && !isSameEntry) {
    if (history.state?.view) history.pushState({ view: name, param }, '');
    else history.replaceState({ view: name, param }, '');
  }
  currentViewName = name;
  if (view.init) view.init(param);
}

// Bouton retour du téléphone : on ne quitte jamais l'appli pour une vue interdite (connexion une fois entré, vue privée une fois sorti).
window.addEventListener('popstate', event => {
  const name = event.state?.view;
  let target = VIEWS[name] ? name : 'login';
  if (currentProfile && VIEWS[target].bare) target = 'home';
  if (!currentProfile && !VIEWS[target].bare) target = 'login';
  showView(target, target === name ? event.state.param : undefined, { fromHistory: true });
  if (target !== name) history.replaceState({ view: target }, '');
});

document.getElementById('topbar-back').addEventListener('click', () => showView(VIEWS[currentViewName].parent));
renderTabbar();
