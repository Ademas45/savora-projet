# SAVORA — site public et console d’administration

Le site public historique est conservé. L’application d’administration est un point d’entrée distinct sous `/admin/` (sans lien depuis le site public). Le socle est préparé pour Supabase Auth/PostgreSQL/Storage et les fonctions Netlify. Aucune clé réelle ni aucun compte de paiement n’est fourni.

## Prérequis et démarrage

Node.js 22.12+, npm, un projet Supabase et un site Netlify (ou `netlify-cli`). Copier `.env.example` vers `.env.local`, renseigner les valeurs de développement, puis :

```sh
npm install
npm run dev
```

Le build de production est `npm run build`. Avec Netlify CLI, `netlify dev` sert aussi les fonctions sous `/.netlify/functions/`. Le routage multi-page Vite sert séparément l’entrée publique et `admin/index.html` (la redirection `/admin/` fonctionne aussi en développement).

Les clients peuvent créer un compte et se connecter depuis « Compte ». Connectés, ils accèdent à leur espace client (`/compte`, `/compte/achats`, `/compte/commandes`, `/compte/profil`) et passent des commandes réelles enregistrées dans Supabase (en attente de paiement tant que FedaPay n’est pas activé) ; sans compte, le panier reste une démonstration locale. La procédure complète (base, administrateur, paiements) est dans [docs/setup-supabase.md](docs/setup-supabase.md).

## Supabase

1. Créer un projet et exécuter `supabase/setup-all.sql` dans le SQL Editor (ou appliquer les migrations via `supabase db push`). Ce script est généré par `node scripts/build-setup-all.mjs` : le relancer après toute modification d’une migration ou du seed. Il crée les tables, la RLS, les buckets privés et les données de départ.
2. Le détail est dans [docs/setup-supabase.md](docs/setup-supabase.md).
3. Dans les paramètres Auth, désactiver les inscriptions publiques et activer les protections de mot de passe, confirmation d’adresse et durée de session adaptées.
4. Copier les clés publiques dans `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`. Ne jamais mettre la clé service-role dans une variable `VITE_`.
5. Pour le premier administrateur uniquement, définir `FIRST_ADMIN_EMAIL`, `FIRST_ADMIN_PASSWORD` (12 caractères minimum) et exécuter `node scripts/create-first-admin.mjs` avec la clé de service-role dans un terminal privé. Supprimer les variables d’amorçage après usage. Les invitations suivantes passent par la fonction réservée aux admins.

Les RLS filtrent les brouillons du public et limitent les données client à leur propriétaire. Les PDF restent dans le bucket privé `ebooks-private`; le seul accès applicatif est une URL signée de courte durée délivrée après connexion, puis vérification de la commande payée et de l’entitlement pour les contenus payants. Le guide gratuit possède son propre PDF distinct ; les PDF vendus ne sont plus versionnés dans Git (voir `.gitignore`) et doivent être placés localement avant un seed. Les médias du dossier `public/photos` sont des assets publics du site, pas les fichiers d’e-books.

## Paiements et contenus

Renseigner côté Netlify `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `FEDAPAY_SECRET_KEY`, `FEDAPAY_WEBHOOK_SECRET`, `FEDAPAY_ENV=sandbox|live`, et `SITE_URL` (ou laisser Netlify fournir `URL`). Configurer dans FedaPay l’URL webhook `/.netlify/functions/fedapay-webhook`. Le serveur recalcule les montants depuis le catalogue; l’accès n’est créé qu’après validation de la signature, vérification serveur de la transaction, du montant et de XOF, puis mise à jour atomique. Après paiement, FedaPay renvoie vers `/paiement/retour?order=…` qui vérifie le statut et vide le panier. La signature est expliquée dans [docs/integrations/fedapay.md](docs/integrations/fedapay.md). Sans secrets fournisseur, les paiements restent désactivés.

Pour les vidéos, le flux protégé implémenté utilise Cloudflare Stream: saisir `video_provider=cloudflare`, l’ID Stream et configurer `CF_ACCOUNT_ID`, `CF_API_TOKEN`, `CF_STREAM_CUSTOMER_CODE`. `/secure-video` vérifie l’achat puis demande à Cloudflare un jeton de lecture d’une heure. Les anciennes maquettes/statistiques locales ne constituent pas des transactions.

L’expédition réelle de reçus e-mail/WhatsApp n’est pas activée tant qu’un service d’envoi, ses modèles, consentements et secrets ne sont pas configurés. La fonction d’invitation admin suppose que le mail Supabase est configuré. L’admin web permet le catalogue et le journal; le suivi de leçons, la progression, la livraison de gâteaux, les frais par zone, la réception de reçus et l’intégration de vraies images/vidéos restent à finaliser avant la mise en production.

## Route admin et indexation

Le point `/admin/` est séparé, reçoit `noindex` dans son HTML, et `/robots.txt` le disallow. Ce n’est pas un secret d’accès : seule la validation Supabase/Auth/RLS fait autorité. Protéger également la console Netlify et utiliser les règles de sécurité du fournisseur.

## Arborescence

- `src/`, `public/`: pages publiques, thème et assets existants SAVORA.
- `admin/`: connexion et console isolées.
- `supabase/`: migrations SQL, buckets et données de départ; `seed-assets/ebooks/` contient uniquement le guide gratuit versionné. Les PDF payants restent hors Git et doivent être ajoutés localement avant le seed.
- `netlify/functions/`: routes paiement, webhook, invitation et accès protégé.
- `scripts/`: création du premier admin, seed, génération du guide gratuit et de `setup-all.sql`.
- `docs/security-audit-actions.md`: actions propriétaire restantes (dépôt privé, purge d’historique, rotation).

Ne jamais publier de secrets, `.env.local`, PDFs vendus ou clés service-role dans Git/ZIP public.
