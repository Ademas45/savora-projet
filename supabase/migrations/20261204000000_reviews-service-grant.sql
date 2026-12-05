-- Le rôle service_role doit pouvoir lire et modérer les avis côté serveur.
-- La table reviews a été créée après la migration de grants globale : le
-- « grant all on all tables » ne couvrait donc pas cette table. On applique
-- explicitement le privilège manquant, sans élargir l'accès aux autres rôles.
grant select, insert, update, delete on public.reviews to service_role;
