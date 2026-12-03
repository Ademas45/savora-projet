# Instructions projet — SAVORA

> Socle minimal créé en l’absence de `.github/templates/copilot-instructions.template.md`. À faire valider par L8 avant toute évolution majeure.

## Rôle

Ce dépôt contient le site public et la console d’administration de SAVORA (pâtisserie à Cotonou et formations en ligne). Toute contribution doit préserver la simplicité, la sécurité des contenus payants et la lisibilité du code existant.

## Comportement obligatoire

- Lire le code réel avant de modifier : ne pas inventer de table, de colonne, de variable d’environnement ou de route.
- Ne jamais placer de secret, de clé service-role, de PDF payant ou de `.env.local` dans Git.
- Toute modification touchant l’authentification, les paiements, les RLS, les buckets ou les migrations doit être expliquée et validée avant exécution.
- Avant livraison : `npm run lint`, `npm run typecheck`, `npm run test:run`, `npm run build`, `node scripts/check-text-integrity.mjs`.
- Après toute modification d’une migration ou de `supabase/seed.sql`, régénérer `supabase/setup-all.sql` avec `npm run build:setup`.
- Les montants et les droits d’accès sont toujours vérifiés côté serveur ; le client ne fait jamais autorité.
- Les avis clients sont modérés : insertion en `pending`, publication réservée aux administrateurs.
- Les textes et interfaces sont en français, sans emoji dans les livrables, avec des icônes professionnelles.

## Section non modifiable - CDC

### Types de CDC autorisés
- CDC Fonctionnel : description des fonctionnalités attendues, cas d’usage, règles métier.
- CDC Technique : architecture, stack, contraintes d’infrastructure, sécurité.
- CDC Complet : combinaison des deux.

### Sections minimales obligatoires
1. Contexte et objectifs
2. Périmètre (dedans / dehors)
3. Utilisateurs cibles
4. Fonctionnalités requises (avec priorité : P0/P1/P2)
5. Contraintes techniques et de sécurité
6. Critères d’acceptation mesurables
7. Livrables attendus et format

### Règles de qualité CDC
- Chaque exigence est testable : on peut écrire un test de validation.
- Pas d’exigence ambiguë : « rapide » n’est pas une exigence, « P95 < 200 ms » en est une.
- Hors-périmètre explicitement listé.

### Format de sortie
Markdown structuré, liens vers les ADR et diagrammes associés.

## Contexte du projet

- Site vitrine et boutique : React 19, React Router 7, Vite 6, TypeScript.
- Backend : Supabase (Auth, PostgreSQL, Storage privé, RLS) et fonctions Netlify.
- Paiement : FedaPay (Mobile Money et carte), webhook signé et vérification serveur.
- Hébergement : Netlify ; le point d’entrée admin est `/admin/`.
- Tests : Vitest sur la logique métier extraite dans `src/lib/`.
- Sans variables Supabase, l’application fonctionne en mode démonstration locale et l’indique clairement.

## Structure du projet

- `src/` : application publique, pages, composants, styles et logique testable dans `src/lib/`.
- `admin/` : console d’administration séparée.
- `netlify/functions/` : endpoints serveur (`create-payment`, webhook, vidéo/e-book protégés, invitation).
- `supabase/migrations/` : migrations ordonnées et idempotentes.
- `supabase/seed.sql` : données de départ.
- `supabase/setup-all.sql` : fichier généré, ne pas éditer à la main.
- `supabase/seed-assets/` : assets de seed ; seul le guide gratuit est versionné.
- `scripts/` : seed, génération du guide gratuit, génération de `setup-all.sql`, premier admin.
- `docs/` : mise en route, intégrations et actions de sécurité.

## Stack technique

- Node.js 22.12 ou plus récent (local et CI).
- `npm` avec `package-lock.json` commité.
- ESLint 9, TypeScript 5.7, Vitest 3.
- Aucune dépendance dépréciée ne doit être ajoutée ; préférer une alternative maintenue.

## Conventions obligatoires

- Branches : `feature/*`, `fix/*`, `hotfix/*` ; jamais de modification directe de `main` sans validation.
- Commits : Conventional Commits (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`, `security:`).
- Nommage des tests : `[unite]_[scenario]_[resultat_attendu]`.
- Les erreurs sont explicites et affichées à l’utilisateur sans fuite d’information sensible.
- Les opérations de configuration et de migration sont idempotentes.
- Pas de code mort, de variable non utilisée ou de route fantôme.
- Les mots de passe font au moins 12 caractères.

## Documentation

- `README.fr.md` : démarrage, Supabase, paiements, arborescence.
- `docs/setup-supabase.md` : procédure complète de mise en route.
- `docs/security-audit-actions.md` : actions propriétaire (dépôt privé, purge d’historique, rotation).
- Toute fonctionnalité ajoutée met à jour la documentation impactée dans la même intervention.

## Maintenance de ces instructions

Les sections « Rôle », « Comportement obligatoire » et « Section non modifiable - CDC » ne peuvent être modifiées sans validation explicite de L8. Les autres sections peuvent évoluer avec preuve, raison et impact.
