# BACKLOG — SAVORA

Dernière mise à jour : 2026-12-18

## Fait

- 2026-12-18 — Administration : informations du site (identité, contact, réseaux, paiements) pilotant le site public (`main@cfab961`).
  - `src/lib/siteSettings.ts` et `src/lib/siteSettingsContext.ts` : modèle `SiteSettings` normalisé (nom, logo, WhatsApp, téléphone, e-mail, adresse, horaires, liens TikTok/Facebook/Instagram, moyens de paiement `mtn|moov|card`, zones de livraison conservées), repli sur les valeurs actuelles si un champ est vide ou invalide, validation (e-mail, téléphone au moins 8 chiffres, URL sociales http(s) ou identifiant `@`, logo en URL ou chemin local), liens `tel:` et `wa.me` au format béninois (`+229`). `SiteSettingsContext` et `useSiteSettings` diffusent les paramètres ; `App` charge une fois `app_settings` clé `business` (RLS `settings_public`) et conserve les valeurs par défaut en cas d’absence ou d’erreur.
  - Public : `src/App.tsx` (nom du site dans l’en-tête, les bandeaux, le journal et le partage ; logo ; pied de page avec coordonnées et réseaux sociaux actifs ou icônes inactives ; bouton WhatsApp flottant et lien « Parler à l’atelier » pilotés par les paramètres ; moyens de paiement dynamiques sur l’accueil, la page formation et le panier avec repli sur le premier moyen actif), `src/AuthPage.tsx`, `src/EbookPage.tsx`, `src/account/AccountShell.tsx` (logo et titre d’onglet) et `src/account/AccountOrders.tsx`.
  - Admin : onglet `settings` libellé « Informations du site » avec nom, logo, WhatsApp, e-mail, téléphone affiché, adresse, horaires, liens TikTok/Facebook/Instagram et cases de moyens de paiement ; validation avant enregistrement (nom, WhatsApp, téléphone, e-mail, logo, liens sociaux, au moins un moyen de paiement), écriture `app_settings` réservée à l’admin principal (`is_full_admin()`), panneau « Ajouter un administrateur » conservé ; logo et nom de la connexion admin repris des paramètres chargés.
  - Styles : `.footer-contact` dans `src/styles.css` (coordonnées sur une ligne dédiée, responsive) ; aides de saisie, fieldset et cases dans `admin/admin.css`.
  - Données : `supabase/seed.sql` complété avec les nouveaux champs ; `supabase/setup-all.sql` régénéré par `scripts/build-setup-all.mjs` (reprend aussi les migrations journal et images déjà présentes dans `supabase/migrations/`). `docs/setup-supabase.md` aligné sur le libellé « Informations du site ».
  - Tests : `src/lib/siteSettings.test.ts` (19 tests) pour les replis, la normalisation sociale et logo, le téléphone/WhatsApp, l’e-mail et les libellés de paiement.
  - Validations locales : lint, typecheck, 139/139 tests, build, intégrité texte (103 fichiers).
  - QA production 2026-12-18 : lien social invalide `javascript:alert(1)` refusé (« Le lien Facebook n’est pas valide (adresse complète ou identifiant @). ») ; champs temporaires (téléphone, e-mail, horaires, Facebook, Instagram) enregistrés puis reflétés sur le site public (pied de page, `tel:`/`mailto:`, réseaux actifs, WhatsApp flottant) ; champs vidés : repli sur les valeurs par défaut ; moyens de paiement passés à carte seule puis rétablis : accueil, panier et page formation alignés à chaque étape. Paramètres de production restaurés (nom SAVORA, logo `/savora-logo.jpg`, WhatsApp `0141568990`, e-mail/téléphone/horaires/Facebook/Instagram vides, TikTok `@culinary_byeni`, paiements MTN/Moov/carte) ; panier de test inchangé.
  - Limites : les contenus statiques de `src/data.ts` (FAQ) et les balises d’`index.html` ne sont pas pilotés par les paramètres ; l’e-mail de contact n’alimente encore aucun formulaire ou envoi d’e-mail.
- 2026-12-18 — Administration : CRUD complet des produits (`main@c3f0f1e`, asset `admin-CRvmq--j.js`).
  - `admin/AdminApp.tsx` : bouton « Modifier » par produit avec préchargement du formulaire (titre, type, catégorie, prix, couverture, état, description, champs vidéo/PDF), enregistrement par `id` avec `updated_at`, slug conservé en modification pour ne pas casser les URL publiques, bouton « Annuler » et titres/boutons de formulaire adaptés. Suppression avec confirmation puis garde-fou : refusée si le produit figure dans `order_items` ou `user_entitlements` (message : masquer en brouillon pour retirer de la boutique sans casser l’historique) ; sinon suppression de la ligne (cascade modules, leçons, progression) puis nettoyage best-effort des fichiers Storage (`product-images`, `course-videos-private`, `ebooks-private`). Repli automatique si les colonnes vidéo optionnelles manquent.
  - `admin/admin.css` : styles des actions de ligne (Modifier, Publier/Masquer, Supprimer) et du bouton secondaire « Annuler ».
  - QA production 2026-12-18 : produit pâtisserie brouillon créé avec photo de couverture téléversée ; passage en modification vérifié (formulaire préchargé, boutons « Enregistrer les modifications » et « Annuler ») ; titre, prix et description modifiés : ligne mise à jour, slug `qa-crud-produit-20261218` conservé, `updated_at` mis à jour, message « Produit modifié. » ; « Annuler » réinitialise le formulaire (« Modification annulée. ») ; suppression de `gel` (référencé par une commande et un entitlement) refusée avec le message attendu, produit intact ; suppression du produit QA non référencé : ligne supprimée, photo de couverture retirée de `product-images` (URL publique 400), liste revenue à 10 produits.
  - Limites connues : la confirmation de suppression est demandée avant la vérification des références (un produit référencé est donc confirmé puis refusé) ; le journal (`contents`) conserve sa création + publier/masquer sans modification ni suppression.
  - Validations : lint, typecheck, 120/120 tests, build, intégrité texte (103 fichiers).
- 2026-12-16 — Journal (Blog / Vlog) : import photo et vidéo, lecture publique des contenus.
  - Liens de contenu vers `/formations` et `/ebooks` retirés (accueil : bouton du héros, liens de sections, note e-books, bandeau chef ; cartes produits : achat par bouton sans redirection et suppression des liens « Voir les autres… » ; pages de repli et espace compte). Les routes restent accessibles par URL directe et par les filtres de la boutique.
  - Admin Journal : photo de couverture importable (bucket `product-images`) ou URL ; pour un vlog, vidéo importée dans `course-videos-private` sous `preview/vlogs/` avec barre de progression, ou URL ; champ texte clarifié (`Description du vlog` / `Texte de l’article`).
  - Public : le journal lit les `contents` publiés dans Supabase (catégorie jointe, tri par date) au lieu des seules histoires locales ; vidéo signée une heure côté client ou URL directe ; repli sur les histoires locales si aucun contenu publié.
  - Migration `20261216000000_content_video.sql` appliquée : colonne `contents.video_url` active.
  - QA production 2026-12-16 : téléversement de la vidéo du vlog (`preview/vlogs/…`), enregistrement d’un vlog publié et affichage public (carte `<video>` avec URL signée répondant 200, page article avec lecteur) vérifiés de bout en bout. Contenu et objets de test supprimés ; journal revenu à 3 contenus.
  - QA production 2026-12-16, import photo : bucket `product-images` opérationnel après application des politiques (`20261216000001_product-images-policies.sql`). Téléversement d’une photo de couverture, enregistrement d’un article publié avec `cover_url`, affichage de la carte avec image sur `/journal` et image chargée (1×1) sur la page article vérifiés de bout en bout. Contenu et objet de test supprimés ; journal revenu à 3 contenus.
  - Tests : `src/lib/journal.test.ts` (5 tests) ; lint, typecheck, 120/120 tests, build, intégrité texte (99 fichiers).
- 2026-12-16 — Navigation publique et UI de l'aperçu gratuit admin.
  - Liens `Formations` et `E-books` retirés du header, de la barre de navigation mobile basse et du pied de page ; les routes `/formations`, `/ebooks`, `/formation/:slug` et `/ebook/:slug` restent accessibles par URL directe et par les filtres de la boutique.
  - Onglet Formations de l'admin : option « Aperçu gratuit » des formulaires d'ajout et de modification d'une leçon restylée en carte alignée (case à cocher horizontale, libellé et description, état coché et focus visibles, min-height alignée sur le bouton). Corrige la case qui héritait de `display:grid` et s'empilait au-dessus de son texte.
  - Validations locales : lint, typecheck, 115/115 tests, build, intégrité texte (99 fichiers).
- 2026-12-15 — Administration : barre de progression des téléversements vidéo.
  - Helper `src/lib/uploadProgress.ts` : envoi XHR multipart vers Supabase Storage avec le jeton de session (même requête que le SDK : `cacheControl`, `x-upsert: false`), progression réelle bornée entre 0 et 100, messages d'erreur français (session expirée, fichier trop volumineux, refus Storage, coupure réseau, annulation, délai dépassé, configuration absente).
  - Composant `admin/UploadProgress.tsx` : nom du fichier, pourcentage, `role="progressbar"` et `aria-valuenow` ; styles dans `admin/admin.css` avec transition désactivée sous `prefers-reduced-motion`.
  - `AdminCourseManager` : barre de progression par leçon pendant le remplacement ou le premier téléversement, état remis à zéro en cas d'erreur, entrées désactivées pendant l'envoi.
  - `AdminApp` : barre de progression pour « Vidéo complète » et « Aperçu gratuit » d'une formation, formulaire verrouillé pendant l'envoi.
  - Tests : `src/lib/uploadProgress.test.ts` (15 tests : pourcentage, URL Storage, messages d'erreur, requête XHR et FormData, progression, refus, coupure, annulation, délai, session absente, configuration absente).
  - Validations locales : lint, typecheck, 115/115 tests, build, intégrité texte (99 fichiers).
  - QA production (`main@1685063`, assets `admin-C3I-k_rJ.js` et `admin-BNYjjQSY.css`) : barre de progression vérifiée sur le téléversement réel de « Vidéo complète » du formulaire produit (0 %, 64 %, 90 %, `aria-valuenow` et largeur synchronisés, formulaire verrouillé, réponse Storage 200, type `video/mp4` conservé) et sur celui de la leçon « Choisir ses fruits » du brouillon Tartes de saison (0 % puis 33 % dans la carte de la leçon, sélecteur et entrées désactivés, réponse 200, carte passée à « vidéo téléversée » et bouton « Remplacer la vidéo »). Les trois objets de test ont été supprimés de `course-videos-private` et la ligne `lessons` restaurée à son état initial (`video_asset_path` nul). Aucun produit enregistré pendant le test.
- 2026-12-07 — Formations en ligne : modules, leçons vidéo et reprise de progression (branche `feat/cours-en-ligne`).
  - Migration `supabase/migrations/20261207000000_course-modules.sql` : table `course_sections`, colonnes `lessons.section_id/description/duration_seconds`, colonnes `lesson_progress.position_seconds/last_viewed_at/completed_at`, RLS, RPC `has_course_access`, `get_course_curriculum`, `set_lesson_completed`, `save_lesson_position`, `reorder_course_content` et `get_course_progress` mise à jour. Backfill d'un module « Programme » pour les leçons existantes et nettoyage des identifiants vidéo `demo-*`.
  - Lecteur `/compte/formations/:productId` : reprise à la dernière position, sauvegarde pendant la lecture et à la sortie, marquage automatique en fin de vidéo, bouton manuel, navigation précédente/suivante, états chargement, vidéo absente, erreur et accès non confirmé. Repli sur la vidéo complète de la formation quand une leçon n'a pas encore sa vidéo.
  - Page publique de formation : programme par modules, durées, aperçus gratuits, progression et lien « Reprendre mon cours ».
  - Administration : onglet Formations avec CRUD des modules, création et édition des leçons, déplacement d'une leçon entre modules, téléversement/remplacement de la vidéo par leçon, ouverture en aperçu, réordonnancement et suppression nettoie aussi les vidéos du stockage.
  - Sécurité : `secure-lesson-video` réserve les leçons complètes aux sessions avec achat payé confirmé, laisse les aperçus publics et autorise la prévisualisation aux rôles admin et manager.
  - Correctifs de revue : le déplacement d'une leçon ne se fait plus annuler par le tri des anciennes positions ; manager autorisé comme dans `is_admin()` ; position de lecture sauvegardée avant changement de leçon ; repli d'aperçu pris en compte dans `has_video`.
  - Validations locales : lint, typecheck, 100/100 tests, build, intégrité texte (87 fichiers), puis 95 fichiers après le seed.
  - Migration appliquée le 2026-12-08 dans le SQL Editor Supabase. Contrôles REST : `get_course_curriculum` répond pour les formations publiées (`maitriser-le-croissant`, `pack-feuilletage`), retourne `null` pour le brouillon `tartes-de-saison`, aucune leçon sans module, aucun identifiant `demo-*` restant, `has_course_access` et `get_course_progress` refusés aux appels anonymes.
  - Défaut détecté après application : `service_role` n'a aucun privilège sur `course_sections`, car le grant global du projet ne couvre que les tables existantes. Migration corrective `20261208000000_course-sections-service-grant.sql`, appliquée le 2026-12-08 via le SQL Editor. Vérification REST : 3 modules (dont le brouillon `tartes-de-saison`), 12 leçons toutes rattachées, `lesson_progress` accessible au rôle serveur.
- 2026-12-08 — Mise en production des formations (fusion `feat/cours-en-ligne` dans `main`, commit `0c3d379`).
  - QA publique : catalogue, programmes et aperçus jouables sur les deux formations publiées ; brouillon `tartes-de-saison` invisible avec la page « Formation introuvable » ; lecteur anonyme redirigé vers la connexion ; fonction vidéo (aperçu 200, leçon complète anonyme 401, brouillon 404).
  - QA admin : connexion, onglet Formations et programmes des trois formations, lecture du brouillon autorisée, marquage d'une leçon puis retrait fonctionnels.
  - Correctif : `secure-video` ne reconnaissait pas le staff et exigeait le statut publié, ce qui renvoyait « Formation introuvable » sur la vidéo de secours d'un brouillon. Le contrôle staff (`isStaff`, admin ou manager) est partagé dans `_shared.mjs` et appliqué aux deux fonctions vidéo ; les autres utilisateurs gardent les contrôles inchangés (brouillon 404, achat requis 403).
- 2026-12-05 — Correctif espace admin : déconnexion et actions commandes.
  - Déconnexion : après une déconnexion depuis l'espace client, l'URL conserve `redirect=/compte` ; à la reconnexion, un administrateur était renvoyé dans l'espace client. `resolvePostLoginPath` donne désormais la priorité au rôle : admin/manager va toujours sur `/admin/`, le client suit la cible en liste blanche. Un bouton « Déconnexion » est ajouté dans l'en-tête admin (visible en mobile, où le rail est masqué).
  - Commandes : « Valider le paiement » et « Annuler la commande » n'apparaissent plus que pour les statuts `pending` et `failed` (`canAdminActOnOrder`). Une commande `paid`, `cancelled` ou `refunded` est finale. Libellés de statut centralisés (`orderStatusLabel`).
  - Tests : `src/lib/orderStatus.test.ts` (7 tests) et `src/lib/redirect.test.ts` mis à jour (30 tests).
  - Validations locales : lint, typecheck, 83/83 tests, build, intégrité texte (84 fichiers).
- 2026-12-05 — Intégration FedaPay sandbox en confirmation par webhook uniquement.
  - Fonctions Netlify migrées au runtime v2 : `_shared.mjs`, `create-payment`, `fedapay-webhook`, `secure-download`, `secure-video`, `invite-admin`.
  - Webhook sandbox 5701 actif sur `https://savora-byeni.netlify.app/.netlify/functions/fedapay-webhook`, événements `transaction.approved` et `transaction.transferred`.
  - Correctif `create-payment` : retrait de l'objet `customer` du payload FedaPay. En sandbox, un client avec `phone_number` fait décliner la transaction (556246), alors que les variantes sans téléphone sont approuvées (556245, 556249, 556250).
  - Déploiement production `main@5a21729` publié.
  - Test e2e réel : compte client `savora.client.1796490939503@gmail.com`, commande `86f34d1b-207d-4719-ab39-cd646bf8e271` (250 XOF), transaction FedaPay 556253 approuvée, webhook exécuté à 17:19:45 UTC, commande `paid`, paiement `approved`, entitlement `gel` créé, page `/paiement/retour` en « Paiement confirmé », espace client « Mes achats » et « Mes commandes » à jour.
  - Le bouton « Télécharger » de l'achat `gel` affiche « Fichier absent » : le produit n'a pas de fichier (`ebook_asset_path` nul). L'achat et l'entitlement sont corrects ; le fichier est à fournir (suivi dans « A faire »).
- 2026-12-05 — Déploiement `main@d735250` débloqué : le scanner Netlify signalait la valeur de `SITE_URL` (URL publique) dans `doc/BACKLOG.md`. Après validation L8, `SITE_URL` a été recréée non secrète, tous scopes, valeur `https://savora-byeni.netlify.app`. Le prochain déploiement de `main` valide la correction.
- Validations locales : lint, typecheck, 76/76 tests, build, intégrité texte (83 fichiers).

## En cours

- Validation manuelle des commandes : correctif livré (`supabase/migrations/20261218000000_manual-order-payment-fix.sql`, non appliqué en base) — à appliquer dans le SQL Editor Supabase puis QA sur une commande en attente.
- Formations en ligne : QA du parcours client connecté (lecture, reprise, marquage, refus d'accès sur leçon complète) avec le compte de test, puis téléversement des vraies vidéos par leçon.
- Rotation de la clé secrète FedaPay sandbox exposée pendant le diagnostic.

## A faire

- F2 : valider `payload.url` dans `src/account/useAccountData.ts`.
- F4 : rendre le mode démo non pilotable côté client.
- F5 : remplacer les messages d'erreur Supabase bruts par des messages maîtrisés.
- Privilèges : le grant global `service_role` ne couvre pas les tables créées ensuite ; ajouter des privilèges par défaut pour éviter de répéter le correctif à chaque migration.
- RLS : permettre au client de mettre à jour son `display_name` (`profile_admin_update` réservée à `is_full_admin()`).
- Données produits : `gel` n'a pas de fichier (`ebook_asset_path` nul) ; le bouton Télécharger affiche « Fichier absent ». Renseigner les fichiers réels des e-books et du pack feuilletage.
- Nettoyage : comptes de test e2e (`a0eef0ca...`, `b98fdcc4...`, `7172923b...`, `5016d646...`, `6dbc2fe9...`) et transactions sandbox de diagnostic.
- Vérifier la page `/paiement/retour` pour un client non connecté (message d'erreur attendu) et documenter la limite.
- Webhook : répondre 200 + `ignored` pour les transactions FedaPay inconnues (autres sites du compte) afin d'éviter les relances ; la réponse 400 actuelle génère des réessais.
- Admin Journal : aligner le CRUD des contenus sur celui des produits (modification et suppression, nettoyage des fichiers Storage associés).

## Bloqué

- Aucun.
