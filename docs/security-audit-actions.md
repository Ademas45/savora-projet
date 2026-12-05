# Actions de sécurité restantes (propriétaire)

Ce document trace les actions qui ne peuvent pas être exécutées avec les droits du compte de développement actuel. Elles nécessitent un accès administrateur au dépôt GitHub et, pour la purge, une coordination avec les autres clones.

## 1. Passer le dépôt en privé

État observé : `Ademas45/savora-projet` est public et le compte courant ne dispose que de `pull` (pas de `push`, pas d’`admin`).

```sh
gh repo edit Ademas45/savora-projet --visibility private --accept-visibility-change-consequences
```

Condition : être propriétaire du dépôt ou disposer du rôle `admin`. Vérifier ensuite avec `gh repo view Ademas45/savora-projet --json visibility`.

## 2. Retirer les PDF payants de l’historique

Les fichiers `supabase/seed-assets/ebooks/carnet-viennoiseries.pdf` et `tartes-maison.pdf` ont été suivis par Git. Ils ont été retirés de l’index courant, mais restent présents dans les commits précédents. Le dépôt doit être considéré comme ayant exposé ces fichiers.

Procédure recommandée (miroir, `git-filter-repo`) :

```sh
python -m pip install --user git-filter-repo
git clone --mirror https://github.com/Ademas45/savora-projet.git savora-mirror.git
cd savora-mirror.git
git filter-repo --path supabase/seed-assets/ebooks/carnet-viennoiseries.pdf \
  --path supabase/seed-assets/ebooks/tartes-maison.pdf --invert-paths
git push --force --all
git push --force --tags
```

Variante BFG :

```sh
java -jar bfg.jar --delete-files "{carnet-viennoiseries,tartes-maison}.pdf" savora-mirror.git
cd savora-mirror.git && git reflog expire --expire=now --all && git gc --prune=now --aggressive
git push --force
```

Conséquences :

- Toutes les autres copies doivent être re-clonées ; un `git pull` sur un clone existant échouera ou réintroduira les objets.
- Les commits déjà publiés changent d’identifiant : prévenir les collaborateurs avant l’opération.
- Les PDF purgés doivent être régénérés ou replacés localement avant un nouveau seed ; ils ne doivent jamais être recommités.
- Si les fichiers doivent rester disponibles pour les clients, les régénérer avec de nouveaux visuels et considérer les anciens comme compromis.

## 3. Vérifier les secrets exposés

```sh
git log --all -p | rg -i "service_role|fedapay_secret|api[_-]?key|password"
```

Si une clé a été commitée, la révoquer et la régénérer dans le fournisseur concerné (Supabase, FedaPay, Cloudflare) avant toute purge. La purge d’historique ne rend pas une clé déjà exposée à nouveau sûre.

## 4. Après l’opération

- Activer la protection de branche sur `main`.
- Exiger une revue avant fusion.
- Activer Dependabot et les alertes de sécurité GitHub.
- Vérifier que `.env.local`, les PDF payants et les sauvegardes ne sont pas suivis : `git status --ignored`.
