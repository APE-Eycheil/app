# Maquette — pending

Goal: une maquette interactive de toute l'appli, testée et validée par Félicien, qui fixe l'apparence et les parcours de la version finale.
Docs written: `cahier-des-charges.md` §4.2, §5.5, §14 (« Retours sur la maquette interactive », décidés le 2026-12-09).

## Où est la maquette
- Artefact Claude privé (canvas Design) : https://claude.ai/artifact/VhS4auXS6cecVnXLQLEhQ8 (slug `e8651402-9896-4bba-9b55-73c4ea90ab35`). Un seul artboard `project/Main.dc.html` (téléphone 390×844, données d'exemple, état en mémoire), ouvert en mode « focused ».
- Source **hors dépôt**. Pour la modifier : `read_file` (outil claude-artifacts) sur `project/Main.dc.html` → copie dans le scratchpad → modification → `publish_files` (mode `patch`, `base_version` = la version en ligne). La logique se teste sans affichage en évaluant le `<script data-dc-script>` dans Chromium (Playwright), avec une fausse classe `DCLogic`.
- Rôles : Plus › « Voir comme » (Trésorier / Bureau / Membre).

## À faire
- [x] Validation (2026-12-09) : **la maquette est la référence de l'appli**, sauf récupération du mot de passe et gestion des comptes où le code fait foi (cahier §14). Maquette alignée sur le code le même jour (version `1796829755-f261`).
- [x] Écrans reportés dans les docs (2026-12-10) : `js/`, `css/`, `supabase/` CLAUDE.md, `AI/Architecture.md`, `AI/Pending/Checklists.md` ; dépenses : cahier §5.5 ; créneaux, notifications, rappels : cahier §14 (déjà décrits), repris dans les docs de code à leur phase.
- [x] Modèle de données mis à jour (cahier §6, 2026-12-10).
- [ ] Relecture de Félicien : 5 choix à confirmer, listés dans `AI/Pending/Checklists.md` (Notes de session, 2026-12-10).
- [x] Écran Plus réparé le 2026-12-11 (fragment de balise et `</sc-if>` orphelin retirés après « Copier le résumé pour WhatsApp » ; balises de nouveau équilibrées). Version en ligne : `1796984831-498b`.
- [x] 2026-12-11 : vocabulaire « tâche » / « check-list » partout dans la maquette ; kermesse au sam. 5 juin 2027, parc de l'IME. Logique vérifiée sans affichage (3 rôles, 11 écrans). Version en ligne : `1796985647-4efe`.
- [x] 2026-12-11 (après l'audit) : « Modifier l'événement » (titre, type, date, heure, lieu, statut, suppression), renommer / supprimer une check-list, événement « Vie de l'asso », « Je m'en occupe aussi » sur les tâches ouvertes seulement, type « Vente », Coup d'pouce selon le statut, modèle enregistré sous le titre de la check-list. 15 vérifications sans affichage vertes. Version en ligne : `1796986178-9632`. Scripts de test : scratchpad de session (`test_maquette.py`), à recréer si besoin.
- [ ] Supprimer ce fichier quand la phase 1 est codée et comparée à la maquette.

## Notes de session
- Ce que la maquette montre des comptes (miroir de `js/admin.js`, `js/account.js`, `js/auth.js`) : Plus › Mon compte (prénom, rôle, « Changer mon mot de passe ») ; Plus › Comptes (admins seulement) : en attente (Valider / Refuser), tous les comptes → fiche (rôle Membre / Bureau / Admin, « Désigner trésorier », mot de passe provisoire, désactiver / réactiver, supprimer si non validé, rien sur soi-même), « Créer un compte », code d'invitation (saisie d'un nouveau code, jamais affiché), journal ; connexion → « Mot de passe oublié » (message neutre) → « Nouveau mot de passe ». Les confirmations (`confirm()`) de l'appli ne sont pas dans la maquette (bloquées dans le cadre de l'artefact).
- « Voir comme » : Admin · trés. (Félicien = administrateur + trésorier) / Bureau / Membre. Badge « Admin » (actions à la place d'un membre, espace admin) = rôle administrateur seulement.
- Photos des justificatifs : la personne qui a saisi, le trésorier, les administrateurs.
- « Agir pour » (2026-12-09, version `1796830377-547d`) : fiche d'un compte › « Agir pour X » → `ME` et le rôle de la maquette deviennent ceux de X, bandeau rouge en haut (toucher = retour), journal « fait par Félicien, admin, à sa place », Mon compte bloqué pendant ce mode. Gestes « Admin » restés dans les écrans : « Qui s'en occupe… », « Inscrire quelqu'un… », « Réponses de chacun », case d'une ligne d'autrui. La dépense « payée par un autre membre » se fait par « Agir pour ».
- 2026-12-09 soir (version `1796842376-c656`) : « Ajouter un créneau » (bureau et admins : poste, début, fin, personnes − / +) dans l'onglet Créneaux ; tous les textes « thème » → « liste ». Tests sans affichage : 47 vérifications vertes.
- 2026-12-09 soir (version `1796848075-4a41`) : Modèles de listes modifiables (bureau / admin) : renommer, étape touchée → texte, détails, −1 j / +1 j / Sans date (tri par J-x), ajouter / supprimer une étape, créer / supprimer un modèle ; membres en lecture seule. 60 vérifications sans affichage vertes.
- Les nouvelles versions de l'artefact apparues entre deux envois venaient des mises à jour du type d'artefact (fichier `Main.dc.html` inchangé, vérifié par empreinte). Avant chaque envoi : comparer l'empreinte de `project/Main.dc.html` (`list_files`) avec la dernière copie publiée.
- Aucune question ouverte sur la maquette.
- Une version de l'artefact a été enregistrée vers 14h50 entre deux envois, peut-être une modification à la main de Félicien, écrasée par l'envoi suivant. À vérifier avec lui.
- Leçons des éditions passées dans la maquette : **exemples inventés**, pas de vraies données.

## Vérifier
- [x] Logique de la maquette évaluée dans Chromium sans affichage après chaque modification (dernier essai, 2026-12-09 : 34 vérifications comptes / mot de passe / droits admin / photos, toutes vertes, aucune clé de gabarit manquante).
- [ ] Rendu visuel jamais regardé par l'agent : retours de Félicien attendus.
