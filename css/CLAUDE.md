# css/

Chargé dans l'ordre par `index.html` (avec `?v=N`). Mobile d'abord.

| Fichier | Rôle |
|---|---|
| `reset.css` | Reset global, `[hidden]` toujours respecté |
| `variables.css` | Tokens (couleurs, espacements, rayons, hauteurs des barres, taille tactile) + thème sombre automatique (dérivé de la palette ci-dessous) |
| `base.css` | Typographie, focus, composants réutilisables (`h2`, `.btn`, `.btn--primary`, `.btn--accent` (bouton plein dans une rangée), `.btn--pill` (petit bouton arrondi), `.btn--danger`, `.btn--link`, `.form-input`, `.form-error`, `.form-info`, `.form-note`) |
| `layout.css` | Cadre (`body` en colonne : barre du haut, `#views` qui défile, barre du bas), barre du haut (56 px : retour, titre, badge du rôle), barre du bas (`.tabbar`, 68 px, une colonne par onglet affiché, `.tabbar-btn`, pastille orange et compteur de Coup d'pouce), `.view` (défilement entre les deux barres) |
| `components.css` | Composants de la maquette partagés par les vues : `.card`, `.tabs` / `.tab` (contrôle segmenté, colonnes égales), `.pill` (+ `--late`, `--soon`, `--info`, `--open-all`), `.chip` (prénom), `.avatar` (initiale), `.badge-admin` et `.btn--admin` (violet, éclair), `.btn--dashed` (bouton pointillé « Ajouter… »), `.tabs--orange` (Coup d'pouce), `.pill--tbd` (« à désigner »), `.stat` (carte chiffre, alignée à gauche, `.stat__late`), `.progress`, `.checkbox` (26 px dans une cible de 44 px, états coché / partiel / interdit), `.empty` (message de liste vide) |
| `popups.css` | Couche `.popup-layer` (`--sheet` / `--center`), feuille du bas (`.sheet`), Merci / Au revoir (`.popup`), Bravo (`.bravo`) ; `@keyframes pop`, `burst`, `rise`, `wave` |
| `home.css` | Accueil : bouton Coup d'pouce (icône, flèche), carte du prochain événement (pleine couleur d'accent), titre de « Mes coups de pouce en cours », lignes compactes « À prendre en priorité » (`.home-take`) |
| `pouce.css` | Vue Coup d'pouce : bandeaux, cartes à prendre, cartes finalisées vertes |
| `events.css` | Cartes des événements, en-tête et chiffres de la page d'un événement, champs de feuille (`.field`), journal, modèles (`.step-row`) ; page « Nouvel événement » (`.pick-head`, bandeau collant `.newevent-bar`) |
| `checklist.css` | Cartes de thème (`.section-card`, repliable), onglet À faire (`.todo-list`, nom de check-list `.item__section`, bloc replié « Faites »), lignes (`.item`, `.item--done`, `.item--overdue`, `.item--open`), champ d'ajout, bibliothèque de lignes, échéance J-x ; aussi utilisé par `templates.js`, l'accueil et l'historique |
| `admin.css` | Vues « Comptes », « Mon compte » et « Plus » : lignes de comptes (`.account-row`), bandeau violet, `.btn-row`, `.audit-list`, carte du compte et menu de Plus, carte « Espace admin », `.counter` |

## Palette (maquette validée le 2026-12-09)
Valeurs claires de référence ; chaque token a sa version sombre dans `variables.css` (dérivée par nous : la maquette n'a que le thème clair ; l'accent et l'orange gardent la même valeur, le texte d'un lien passe par `--link`, éclairci en sombre). Noms : `--bg --surface --border --separator --text-1 --text-2 --white (texte sur fond coloré) --link --accent --accent-bg --orange --orange-text --orange-bg --orange-bg-text --success --success-bg --success-text --info-bg --info-text --danger --danger-bg --counter --admin --admin-bg --admin-border --acting-for`.

| Usage | Valeur |
|---|---|
| Fond de page · carte · bordure · séparateur | `#fdf4e5` · `#fffdf9` · `#e6dbca` · `#efe6d6` |
| Texte · texte discret · lien | `#232537` · `#57596d` · `#3f4bc4` |
| Accent (boutons pleins, case cochée) · accent doux | `#5c6ae5` · `#e5edff` |
| Coup d'pouce (orange) · son texte · orange doux · texte sur l'orange doux (`--orange-bg-text`, `#ffd27a` en sombre) | `#ffb733` · `#2b1d00` · `#fff3d6` · `#2b1d00` |
| Succès (fait, merci, bravo) · doux · texte | `#139948` · `#dff3e6` · `#0f6b34` |
| Info (« Ouvert à tous ») : fond · texte | `#e3f0ff` · `#1f5fa8` |
| Danger / retard · doux · compteur rouge | `#a3201f` · `#ffe7e3` · `#de4544` |
| Admin (violet) · doux · bordure | `#5a2fc2` · `#f5f0ff` · `#c9b6f5` |
| Bordure de case (`--box-border`) · pointillé (`--dashed`) | `#a99f8f` · `#b9ae9c` |
| Coup d'pouce : piste des onglets (`--orange-track`) · onglet actif (`--brown`) | `#f6e2b8` · `#7a4a00` |
| Carte finalisée : fond (`--done-card`) · bordure (`--done-line`) | `#e3f6ea` · `#7fcf9c` |
| Bandeau « Agir pour » | `#b3261e` |

Rayons : cartes 15 px, boutons 12 px, champs 10 px, pilules 999 px. Cible tactile 44 px ; champs en 16 px (pas de zoom sur iPhone).

## Règles
- Toute valeur répétée devient une variable ; les couleurs ne sont définies que dans `variables.css`, avec leur version sombre.
- Une propriété par ligne ; états (`:hover`, `.active`) sous la règle de base ; media queries en fin de fichier.
- Un fichier par vue au-delà du socle (`expenses.css`…), ajouté après `components.css`.
- Le violet « Admin » ne sert qu'aux gestes réservés aux administrateurs ; l'orange qu'à Coup d'pouce.
- Animations dans `popups.css` seulement, coupées sous `prefers-reduced-motion: reduce`.
