# BACKLOG — SAVORA

Dernière mise à jour : 2026-12-05

## Fait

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

- Rotation de la clé secrète FedaPay sandbox exposée pendant le diagnostic.

## A faire

- F2 : valider `payload.url` dans `src/account/useAccountData.ts`.
- F4 : rendre le mode démo non pilotable côté client.
- F5 : remplacer les messages d'erreur Supabase bruts par des messages maîtrisés.
- RLS : permettre au client de mettre à jour son `display_name` (`profile_admin_update` réservée à `is_full_admin()`).
- Données produits : `gel` n'a pas de fichier (`ebook_asset_path` nul) ; le bouton Télécharger affiche « Fichier absent ». Renseigner les fichiers réels des e-books et du pack feuilletage.
- Nettoyage : comptes de test e2e (`a0eef0ca...`, `b98fdcc4...`, `7172923b...`, `5016d646...`, `6dbc2fe9...`) et transactions sandbox de diagnostic.
- Vérifier la page `/paiement/retour` pour un client non connecté (message d'erreur attendu) et documenter la limite.
- Webhook : répondre 200 + `ignored` pour les transactions FedaPay inconnues (autres sites du compte) afin d'éviter les relances ; la réponse 400 actuelle génère des réessais.

## Bloqué

- Aucun.
