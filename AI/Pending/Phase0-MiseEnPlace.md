# Phase 0 — mise en place — pending

Goal: une page vide installable avec connexion fonctionnelle, sur le vrai hébergement (cahier §10, phase 0).
Docs written: `CLAUDE.md`, `AI/Architecture.md`, `js/CLAUDE.md`, `css/CLAUDE.md`, `supabase/CLAUDE.md`, `tests/CLAUDE.md`.

## Supabase
- [ ] À vérifier à la main dans le tableau de bord, sur les **deux** projets : (mot de passe 8 caractères minimum : fait) limitation des tentatives de connexion activée ; limites de l'offre gratuite (stockage, bande passante, mise en pause).
- [x] Bucket `justificatifs` privé : migration `0003` appliquée sur le projet **réel**.
- [x] `0003` appliquée sur le projet **test** le 2026-11-22 (bucket privé vérifié).
- [x] Premier compte administrateur : compte de Félicien promu par SQL sur le projet réel le 2026-11-22 (`admin`, `valide`, `is_treasurer`), prénom corrigé. À vérifier : connexion dans l'appli en ligne.

## Test dans un vrai Chromium (après déploiement)
- [ ] Pousser sur `main` (sur demande de Félicien) pour que `https://ape-eycheil.github.io/app/` serve la nouvelle version.
- [ ] Décider : Chromium de l'interface web de Claude, ou accès au Chromium de Félicien.
- [ ] Parcours sur l'appli en ligne : service worker, chemins sous `/app/`, rendu 360 px, console.

## Vérifier
- [ ] Ouverture sur Android et iPhone, ajout à l'écran d'accueil (icônes PNG), connexion d'un compte validé, refus d'un compte en attente.
- [x] `supabase/tests/0001_profiles_rls.sql` écrit ; 10/10 `ok` sur le projet réel et sur le projet test le 2026-11-22 (`rollback` vérifié, aucun compte restant). Script corrigé : `grant` de la table temporaire aussi à `anon`.
