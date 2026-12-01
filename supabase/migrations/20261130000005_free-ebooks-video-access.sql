-- Ebooks gratuits téléchargeables, accès vidéo complet sécurisé, prix 0 autorisé.

alter table public.products drop constraint if exists products_price_xof_check;
alter table public.products add constraint products_price_xof_check check (price_xof >= 0);

-- Permettre téléchargement public des ebooks gratuits publiés via signed URL (fonction côté serveur utilisera service role),
-- et lecture des aperçus vidéo déjà couverte par policy preview.

-- Admin peut lire toutes les commandes y compris cancelled (déjà couvert par is_admin policies).
