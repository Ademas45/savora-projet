# Mise en route Supabase (SAVORA)

Aucune clé ni aucun projet n’est fourni dans ce dossier : la création du projet Supabase reste à faire avec ton propre compte. Les fichiers SQL sont prêts à être appliqués.

## 1. Créer le projet

- Créer un projet sur https://supabase.com/dashboard (région proche du Bénin, mot de passe DB conservé hors du dépôt).
- Activer `Authentication → Sign In / Providers → User Signups → Allow new users to sign up = on` pour que les clients puissent créer un compte.
- La confirmation d’e-mail est activée sur le projet actuel (`Authentication → Sign In / Providers → Email`). Après l’inscription, le client reçoit un lien de vérification et doit le valider avant de se connecter ; l’application affiche un message de rappel avec l’adresse concernée.
- Longueur minimale du mot de passe : 8 caractères (appliquée dans l’application). Dans Supabase Auth, régler la longueur minimale sur 8, retirer les exigences de composition et activer la protection contre les mots de passe compromis (HaveIBeenPwned, selon l’offre Supabase) : c’est ce qui rend le 8 acceptable.
- Les administrateurs se connectent depuis `/connexion` : un compte `admin` est redirigé vers `/admin/`, un compte `manager` vers `/admin/` sans accès aux informations du site, un client vers `/compte`.

## 2. Créer la base de données

Le plus simple : coller tout `supabase/setup-all.sql` dans le SQL Editor et exécuter une seule fois (migrations + données de départ). Ce fichier est généré : après toute modification d’une migration ou du seed, exécuter `node scripts/build-setup-all.mjs` et committer le résultat.

Ou exécuter séparément, dans cet ordre :

1. `supabase/migrations/20261129000000_savora.sql` — tables, RLS, bucket privé `ebooks-private`, fonction `mark_order_paid`.
2. `supabase/migrations/20261130000000_client-space.sql` — suivi des leçons, progression et fonction `get_course_progress` de l’espace client.
3. `supabase/migrations/20261130000001_grants.sql` — privilèges PostgreSQL `anon` / `authenticated` / `service_role` nécessaires en plus des politiques RLS.
4. `supabase/migrations/20261130000002_client-signup.sql` — fiche client, commandes en attente et fonction `create_client_order`.
5. `supabase/migrations/20261130000003_admin-roles.sql` — rôles `admin` et `manager`.
6. `supabase/migrations/20261130000004_reviews-video-orders.sql` — avis, vidéos privées et gestion des commandes.
7. `supabase/migrations/20261130000005_free-ebooks-video-access.sql` — prix zéro et accès aux contenus offerts.
8. `supabase/migrations/20261203000000_audit-hardening.sql` — modération obligatoire des avis et politiques de stockage clarifiées.
9. `supabase/migrations/20261204000000_reviews-service-grant.sql` — privilèges `service_role` sur la table des avis, créée après la migration de grants globale.
10. `supabase/seed.sql` — catégories, catalogue publié, leçons, articles et paramètres (facultatif mais recommandé).

Sur un projet Supabase hébergé, le renommage de la politique Storage `ebook_owner_read` en `ebook_admin_read` ne peut pas être exécuté par le rôle `postgres` : `storage.objects` appartient à `supabase_storage_admin`. La migration 8 ignore alors ce renommage sans échouer ; la politique reste admin-only sous son ancien nom.

Alternative en local (Docker nécessaire) :

```sh
supabase login
supabase init
supabase start
supabase db reset   # applique la migration puis le seed
```

## 3. Renseigner les variables

Copier `.env.example` vers `.env.local` puis remplir :

- `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` (clé **anon** uniquement, jamais la service-role).
- `VITE_PAYMENTS_ENABLED=false` tant que FedaPay n’est pas configuré, puis `true` pour activer la redirection de paiement.
- `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY` pour les fonctions Netlify.
- `SITE_URL=https://votre-site.netlify.app` : sert à construire l’URL de retour FedaPay `/paiement/retour`. À défaut, Netlify fournit `URL` automatiquement.
- `FEDAPAY_*` et `CF_*` si les paiements et les vidéos protégées sont activés.

Redémarrer `npm run dev` après modification du `.env.local`.

## 4. Créer le premier administrateur

Renseigner temporairement `FIRST_ADMIN_EMAIL` et `FIRST_ADMIN_PASSWORD` (8 caractères minimum), puis :

```sh
node --env-file=.env.local scripts/create-first-admin.mjs
```

Supprimer ensuite ces deux variables du `.env.local`. La connexion se fait sur **http://localhost:3000/admin/**. Les administrateurs suivants sont invités depuis l’onglet `Informations du site → Ajouter un administrateur` (la fonction Netlify `invite-admin` est servie par `npm run dev` via le middleware Vite).

## 5. Commandes et paiement

- Sans compte connecté : le panier crée une **commande de démonstration** dans `localStorage` (`savora-orders`, avec migration automatique depuis l’ancienne clé `damala-orders`), visible dans `Mes achats`. Aucun paiement réel, aucun accès débloqué.
- Avec un compte client connecté et `VITE_PAYMENTS_ENABLED=false` : `Valider la commande` crée une **commande réelle en attente** dans Supabase via `create_client_order` (prix relus côté base). Elle apparaît dans `Mes commandes` et dans l’onglet **Commandes** de l’administration. Aucun accès à une formation ou un e-book tant que le paiement n’est pas confirmé.
- Avec `VITE_PAYMENTS_ENABLED=true` et les clés `FEDAPAY_*` renseignées : le bouton redirige vers **FedaPay** via `/.netlify/functions/create-payment`. FedaPay renvoie ensuite le client vers `/paiement/retour?order=…`, qui relit le statut de la commande et vide le panier une fois le paiement confirmé. La confirmation est écrite exclusivement par le webhook `/.netlify/functions/fedapay-webhook`, qui appelle `mark_order_paid` et crée les accès.
- Les avis clients sont créés avec le statut `pending` et doivent être publiés depuis `Administration → Avis`.
- Le guide gratuit dispose de son propre PDF (`supabase/seed-assets/ebooks/guide-bases-patisserie.pdf`, généré par `node scripts/build-free-guide.mjs`). Les PDF payants ne sont pas versionnés : les placer localement dans `supabase/seed-assets/ebooks/` avant d’exécuter `scripts/seed-content.mjs`.

### Configurer FedaPay

1. Renseigner dans `.env.local` : `FEDAPAY_ENV=sandbox`, `FEDAPAY_SECRET_KEY=sk_sandbox_...` et `VITE_PAYMENTS_ENABLED=true`. La clé publique `pk_...` n’est pas utilisée par le paiement redirigé ; la clé secrète reste exclusivement côté serveur.
2. Créer un point de terminaison dans **FedaPay → Workbench → Webhooks** :
   - URL : `https://votre-site.netlify.app/.netlify/functions/fedapay-webhook`
   - Événements : `transaction.approved` et `transaction.transferred`. Ajouter `transaction.declined` et `transaction.canceled` si vous voulez tracer les échecs.
   - Copier le secret du point de terminaison (`wh_sandbox_...`) dans `FEDAPAY_WEBHOOK_SECRET`. Ce secret est différent de la clé API secrète.
   Le webhook est l’unique source de confirmation : sans point de terminaison actif, la commande reste en attente et aucun accès n’est créé.
3. Renseigner les mêmes variables dans **Netlify → Site configuration → Environment variables**, puis redéployer.
4. `SITE_URL` doit être l’URL publique exacte du site : elle construit le retour `/paiement/retour?order=...`.

Limite locale : le webhook ne peut pas joindre `http://127.0.0.1:3000`. La confirmation exige donc un site déployé ou un tunnel HTTPS déclaré dans FedaPay. En local, la page de retour reste sur « Confirmation en attente » tant que le webhook n’a pas confirmé la commande ; l’administration peut alors valider la commande manuellement. En production, le webhook est l’unique source de confirmation : sans lui, aucun accès n’est accordé.

Sécurité : les clés ne sont jamais committées. Si une clé secrète a été exposée, la révoquer dans FedaPay et en générer une nouvelle.

En développement, `npm run dev` sert aussi `/.netlify/functions/*` : un middleware Vite exécute les fonctions avec les variables serveur de `.env.local`, sans exposer ces clés au navigateur. `netlify dev` reste possible si vous préférez le runtime Netlify complet.
