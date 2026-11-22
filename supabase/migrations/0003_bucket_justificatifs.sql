-- Bucket privé des justificatifs (utilisé dès la phase 2).
-- Aucune politique storage.objects ici : sans politique, aucun accès via l'API.
-- Les politiques (accès selon les droits des dépenses) viennent avec la phase 2.
insert into storage.buckets (id, name, public)
values ('justificatifs', 'justificatifs', false)
on conflict (id) do update set public = false;
