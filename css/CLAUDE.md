# css/

Chargé dans l'ordre par `index.html` (avec `?v=N`). Mobile d'abord.

| Fichier | Rôle |
|---|---|
| `reset.css` | Reset global, `[hidden]` toujours respecté |
| `variables.css` | Tokens (couleurs, espacements, rayons, taille tactile) + thème sombre automatique |
| `base.css` | Typographie, focus, composants réutilisables (`h2`, `.btn`, `.btn--primary`, `.btn--accent` (bouton plein dans une rangée), `.btn--danger`, `.btn--link`, `.form-input`, `.form-error`, `.form-info`, `.form-note`) |
| `layout.css` | Barre du haut (56 px : retour, titre, badge du rôle), barre du bas (`.tabbar`, 68 px, 5 colonnes, `.tabbar-btn`, pastille orange et compteur de Coup d'pouce), `.view` (défilement entre les deux barres) |
| `components.css` | Composants de la maquette partagés par les vues : `.card`, `.tabs` / `.tab` (onglets en pilule), `.pill` (+ `--late`, `--soon`, `--open-all`), `.chip` (prénom), `.badge-admin` et `.btn--admin` (violet, éclair), `.btn--dashed` (bouton pointillé « Ajouter… »), `.stat` (carte chiffre), `.progress`, `.checkbox` (26 px dans une cible de 44 px, états coché / partiel / interdit), `.empty` (message de liste vide) |
| `popups.css` | Feuille du bas (`.sheet`), Merci, Au revoir, Bravo, `.toast` ; `@keyframes pop`, `burst`, `rise`, `wave` |
| `home.css` | Accueil : bouton Coup d'pouce, carte du prochain événement |
| `pouce.css` | Vue Coup d'pouce : bandeaux, cartes à prendre, cartes finalisées vertes |
| `events.css` | Cartes des événements, en-tête et chiffres de la page d'un événement, page « Nouvel événement » (bandeau collant) |
| `checklist.css` | Cartes de thème (`.section-card`, repliable), lignes (`.item`, `.item--done`, `.item--overdue`, `.item--open`), champ d'ajout, bibliothèque de lignes, échéance J-x ; aussi utilisé par `templates.js`, l'accueil et l'historique |
| `admin.css` | Vues « Comptes », « Mon compte » et « Plus » : liste des comptes, fiche en feuille, `.btn-row`, `.audit-list`, menu de Plus, carte « Espace admin » |

## Palette (maquette validée le 2026-12-09)
Valeurs claires de référence ; chaque token a sa version sombre dans `variables.css` (à dériver : la maquette n'a que le thème clair).

| Usage | Valeur |
|---|---|
| Fond de page · carte · bordure · séparateur | `#fdf4e5` · `#fffdf9` · `#e6dbca` · `#efe6d6` |
| Texte · texte discret · lien | `#232537` · `#57596d` · `#3f4bc4` |
| Accent (boutons pleins, case cochée) · accent doux | `#5c6ae5` · `#e5edff` |
| Coup d'pouce (orange) · son texte · orange doux | `#ffb733` · `#2b1d00` · `#fff3d6` |
| Succès (fait, merci, bravo) · doux · texte | `#139948` · `#dff3e6` · `#0f6b34` |
| Danger / retard · doux · compteur rouge | `#a3201f` · `#ffe7e3` · `#de4544` |
| Admin (violet) · doux · bordure | `#5a2fc2` · `#f5f0ff` · `#c9b6f5` |
| Bandeau « Agir pour » | `#b3261e` |

Rayons : cartes 15 px, boutons 12 px, champs 10 px, pilules 999 px. Cible tactile 44 px ; champs en 16 px (pas de zoom sur iPhone).

## Règles
- Toute valeur répétée devient une variable ; les couleurs ne sont définies que dans `variables.css`, avec leur version sombre.
- Une propriété par ligne ; états (`:hover`, `.active`) sous la règle de base ; media queries en fin de fichier.
- Un fichier par vue au-delà du socle (`expenses.css`…), ajouté après `components.css`.
- Le violet « Admin » ne sert qu'aux gestes réservés aux administrateurs ; l'orange qu'à Coup d'pouce.
- Animations dans `popups.css` seulement, coupées sous `prefers-reduced-motion: reduce`.
