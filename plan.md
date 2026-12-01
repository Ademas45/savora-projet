# Plan — Extension Maison Damala

## Approche et structure

Le projet conserve React 19, TypeScript, Vite et React Router. Les routes existantes restent en place ; l’application ajoute `/commande-gateau` et `/journal`, puis complète les pages d’accueil, formation, paiement, espace client, article et administration. `src/App.tsx` orchestre les routes et l’état local ; `src/data.ts` porte les modèles, prix, produits, avis d’exemple, promotions et chemins médias ; `src/styles.css` maintient les règles responsive, notamment à 390 px et pour le tableau de bord desktop. `public/manifest.webmanifest`, `public/sw.js` et `public/manus-routes.json` restent la référence PWA et de routes.

Le prototype conserve les commandes, favoris, progrès, brouillons et promotions en localStorage. Les paiements, chiffres de ventes, avis et demandes sur mesure sont des simulations, sans traitement externe. Le formulaire personnalisé affiche un acompte indicatif de 30 % et des frais de livraison d’exemple. Les visuels de portraits et témoignages sont explicitement signalés comme démonstration.

La vidéo verticale déjà présente — des mains déposant des croissants sur une plaque — devient l’arrière-plan muet en boucle du hero et l’extrait « Coulisses » ; la photo d’atelier existante sert de poster/repli. Les photos haute résolution déjà fournies par le projet restent les photos produits principales. Les nouvelles photos sourcées sont téléversées au stockage WebDev et référencées par `/manus-storage/...`.

## Direction visuelle

**Mouvement :** éditorial pâtisserie haut de gamme, avec beaucoup d’espace blanc et un contraste calme entre le bleu nuit et les matières chaudes des photos.

**Principes :** contenu lisible et direct ; une action principale clairement visible par écran ; preuve de confiance sans statistiques présentées comme réelles ; priorité à la navigation et aux tap targets sur mobile.

**Couleurs :** fond blanc, bleu nuit `#14284B` pour les actions et la confiance, gris très clair pour les surfaces et lignes, accent miel discret pour les prix et détails artisanaux.

**Mise en page :** hero vidéo pleine largeur avec voile bleu nuit et texte ancré à gauche sur desktop, empilé au-dessus d’une navigation basse sur mobile ; les pages commerce et espace client gardent une lecture en colonne sur téléphone et des panneaux côte à côte sur grand écran.

**Motifs :** petits libellés éditoriaux en capitales, capsules arrondies pour filtres et boutons, légères lignes de séparation et photos cadrées sans illustration.

**Interaction et mouvement :** transitions sobres, aucun mouvement décoratif continu hors vidéo muette ; menu et filtres utilisables au clavier ; formulaires avec retours visibles ; vidéo avec poster et contrôles accessibles hors hero.

**Typographie :** DM Sans pour le texte et Manrope pour les titres, conservées du projet existant ; hiérarchie compacte et lisible sur écran étroit.

**Essence de marque :** une maison de pâtisserie de Cotonou qui vend des douceurs sur mesure et transmet ses gestes ; chaleureuse, précise, généreuse.

**Voix :** ton simple et accueillant, jamais promesse excessive. Exemples : « Un gâteau pensé pour votre moment. » et « Les bons gestes, à votre rythme. »

**Wordmark :** utiliser le logo SAVORA fourni par l’utilisateur, avec son nom et sa signature, sans le régénérer ; l’afficher dans l’en-tête, le pied de page et les vues d’administration.

**Couleur signature :** bleu nuit `#14284B`, distinctif et suffisamment contrasté pour les boutons et le texte.
