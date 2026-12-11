-- 0008 — modèles initiaux de check-lists (cahier §5.2 bis) et événement permanent « Vie de l'asso ».
-- Tirés de la fête de Noël 2026, validés le 2026-12-11 ; aucune donnée personnelle. Modifiables ensuite dans l'appli.
-- Étapes rangées par J-x (offset_days : -45 = J-45, 0 = J, 3 = J+3). Tests : tests/0008_modeles_initiaux.sql.

-- ── Modèles ──────────────────────────────────────────────────────────────────
with t as (insert into public.templates (title, position) values ('Décision et partenaire', 0) returning id)
insert into public.template_items (template_id, position, offset_days, text)
select t.id, v.position, v.offset_days, v.text from t, (values
  (0, -45, 'Recevoir la proposition, donner son avis au groupe'),
  (1, -44, 'Sondage de disponibilités'),
  (2, -40, 'Répondre au partenaire (date limite)'),
  (3, -30, 'Réunion : menu, prix, meneurs'),
  (4, -28, 'Relayer l''info aux familles (mot dans les cahiers, IME…)')
) as v(position, offset_days, text);

with t as (insert into public.templates (title, position) values ('Nourriture faite maison', 1) returning id)
insert into public.template_items (template_id, position, offset_days, text)
select t.id, v.position, v.offset_days, v.text from t, (values
  (0,  -30, 'Décider le menu (sucré, salé)'),
  (1,  -14, 'Estimer les quantités (parts par plat × fréquentation)'),
  (2,  -13, 'Fixer une recette commune par plat (date limite des recettes)'),
  (3,  -13, 'Sondage « qui cuisine combien »'),
  (4,   -9, 'Répartir : chaque cuisinier fait 2 fois la même recette'),
  (5,   -9, 'Compléter avec le groupe de parents volontaires'),
  (6,   -9, 'Date limite de la liste de courses'),
  (7,   -8, 'Passer la commande groupée'),
  (8,   -3, 'Envoyer la recette à chaque cuisinier'),
  (9,   -1, 'Remettre à chaque cuisinier son sac d''ingrédients'),
  (10,  -1, 'Acheter les produits frais'),
  (11,   0, 'Récupérer les plats'),
  (12,   1, 'Noter ventes et restes')
) as v(position, offset_days, text);

with t as (insert into public.templates (title, position) values ('Boissons', 2) returning id)
insert into public.template_items (template_id, position, offset_days, text)
select t.id, v.position, v.offset_days, v.text from t, (values
  (0, -21, 'Arrêté de débit de boissons à la mairie (si alcool)'),
  (1, -14, 'Choisir boissons et fournisseur'),
  (2,  -8, 'Commander (négocier la reprise des non-ouverts)'),
  (3,  -6, 'Fixer les prix de vente'),
  (4,  -3, 'Gobelets, pailles, frigo'),
  (5,   3, 'Rendre les non-ouverts, récupérer l''avoir')
) as v(position, offset_days, text);

with t as (insert into public.templates (title, position) values ('Matériel', 3) returning id)
insert into public.template_items (template_id, position, offset_days, text)
select t.id, v.position, v.offset_days, v.text from t, (values
  (0, -14, 'Lister le matériel et qui l''apporte'),
  (1,  -7, 'Vérifier l''électricité du lieu (rallonges, multiprises)'),
  (2,  -6, 'Nappes et décoration de table'),
  (3,  -3, 'Retrouver la boîte à dons'),
  (4,  -1, 'Déposer le matériel sur place')
) as v(position, offset_days, text);

with t as (insert into public.templates (title, position) values ('Caisse', 4) returning id)
insert into public.template_items (template_id, position, offset_days, text)
select t.id, v.position, v.offset_days, v.text from t, (values
  (0, -6, 'Affiches de prix'),
  (1, -3, 'Préparer le ou les fonds de caisse'),
  (2,  0, 'Compter la caisse en fin d''événement'),
  (3,  3, 'Déposer à la banque, remettre factures et tickets au trésorier')
) as v(position, offset_days, text);

with t as (insert into public.templates (title, position) values ('Bénévoles', 5) returning id)
insert into public.template_items (template_id, position, offset_days, text)
select t.id, v.position, v.offset_days, v.text from t, (values
  (0, -7, 'Sondage « mise en place / tenue du stand »'),
  (1, -3, 'Répartir les postes (un par stand)'),
  (2, -1, 'Désigner la personne responsable sur place (clés)')
) as v(position, offset_days, text);

with t as (insert into public.templates (title, position) values ('Communication', 6) returning id)
insert into public.template_items (template_id, position, offset_days, text)
select t.id, v.position, v.offset_days, v.text from t, (values
  (0, -30, 'Affiche et flyers'),
  (1, -21, 'Mot aux familles dans les cahiers'),
  (2, -21, 'Diffusion (groupes, commerçants, réseaux)')
) as v(position, offset_days, text);

with t as (insert into public.templates (title, position) values ('Rangement et bilan', 7) returning id)
insert into public.template_items (template_id, position, offset_days, text)
select t.id, v.position, v.offset_days, v.text from t, (values
  (0, 0, 'Ranger au local'),
  (1, 7, 'Bilan : chiffres, ce qui a marché, à prévoir la prochaine fois')
) as v(position, offset_days, text);

-- ── Vie de l'asso ────────────────────────────────────────────────────────────
-- Tâches hors événement ; sans date (donc sans J-x) ; unique (index events_one_asso).
insert into public.events (title, type) values ('Vie de l''asso', 'asso');
