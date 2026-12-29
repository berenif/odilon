# Le balcon d’Odilon

[Observer Odilon](https://berenif.github.io/odilon/) · [Atelier scientifique](https://berenif.github.io/LaboratoireHumain/)

[![Une corneille noire sur un balcon de Belleville en fin de journée](docs/belleville.jpg)](https://berenif.github.io/odilon/)

Une noisette disparaît sous une feuille. Plus tard, Odilon est sur la rampe, la tête penchée vers la rue. Parfois, il ne reste que la feuille.

La fenêtre donne sur un balcon imaginaire de Belleville, à Paris. Odilon est une corneille noire (*Corvus corone*). Il peut remarquer votre arrivée, repart de lui-même sur les toits et dort ici la plupart des nuits.

## À la fenêtre

Le premier clic ou toucher active le son. Odilon ne suit pas le curseur. Le bouton rond en bas à droite ouvre les réglages.

| Touche | Commande |
| --- | --- |
| G ou ? | Ouvrir ou fermer les réglages |
| Échap | Fermer le panneau |
| P ou Espace | Suspendre ou reprendre l’observation |
| S | Activer ou couper le son |
| F | Activer ou quitter le plein écran, selon le navigateur |

L’accessibilité comprend les mouvements réduits, le contraste renforcé et des descriptions pour lecteur d’écran. L’Atelier s’ouvre dans un onglet séparé.

La lumière suit l’heure locale. Le vent et la pluie sont simulés sur l’appareil, sans géolocalisation. Les visites, les trouvailles et les réglages sont conservés dans le stockage local du navigateur. Les anciens souvenirs compatibles sont repris lorsqu’ils sont disponibles sur la même origine. Le carnet peut être effacé depuis **Vie du balcon**.

## Hébergement

GitHub Pages publie [le balcon](https://berenif.github.io/odilon/) depuis la racine de la branche [`gh-pages`](https://github.com/berenif/odilon/tree/gh-pages). Le réglage dans **Settings → Pages** est **Deploy from a branch → gh-pages → / (root)**. L’ancienne adresse `presence.html` renvoie vers l’accueil du jeu.

Les sources du site se trouvent dans [`docs/`](docs/) sur `main`. Pour mettre à jour le site, publier le contenu de ce dossier, y compris `.nojekyll`, à la racine de `gh-pages`. Les changements sur `main` restent en attente jusqu’à cette publication.

Après avoir testé le jeu et envoyé les changements sur `main`, comparer les deux versions.

```sh
git fetch origin main gh-pages
git diff --stat origin/gh-pages origin/main:docs
```

Si `git diff` ne renvoie rien, les deux versions sont identiques. Sinon, pour publier les changements vérifiés depuis un terminal Bash, créer un commit qui reprend exactement le dossier `docs/` et conserve l’historique de `gh-pages`.

```sh
version=$(git commit-tree origin/main:docs -p origin/gh-pages -m "Publier Odilon depuis $(git rev-parse --short origin/main)") &&
git push origin "$version:refs/heads/gh-pages"
```

Le [journal des déploiements](https://github.com/berenif/odilon/actions?query=branch%3Agh-pages) indique quand la nouvelle version est en ligne.

Pour essayer le projet en local, lancer `python3 -m http.server 5173 --bind 127.0.0.1 --directory docs` à la racine du dépôt puis ouvrir [la fenêtre locale](http://127.0.0.1:5173/).

## Tests et fichier hors ligne

Avec Node.js 22.8 ou plus récent, sans paquet à installer, lancer les commandes suivantes à la racine du dépôt.

```sh
npm test
npm run offline
```

Les tests couvrent les routines, le calendrier, les appuis, les trajectoires, les changements d’écran et la mémoire. La seconde commande rassemble le jeu dans `dist/Odilon.html`. Ce fichier s’ouvre directement dans un navigateur récent. Seul le lien vers l’Atelier nécessite une connexion.

### Vérification dans les navigateurs

Playwright est facultatif. Pour vérifier le site et le fichier autonome avec Chromium, Firefox et WebKit, exécuter les commandes suivantes.

```sh
npm ci
npx playwright install chromium firefox webkit
npm run test:browser
```

Sur un poste Linux sans les bibliothèques nécessaires aux navigateurs, utiliser `npx playwright install --with-deps chromium firefox webkit` pour l’installation.

Le test sert les fichiers locaux à l’adresse simulée du projet et intercepte le lien vers l’Atelier. Il vérifie le son, les gestes tactiles, le clavier, les mouvements réduits, le passage en paysage et la conservation des réglages.

Avec `npm run test:browser -- --observe`, Chromium observe aussi le balcon pendant deux minutes sans intervention, puis rouvre la même fenêtre à différents moments. Les contrôles portent sur les départs, les retours, la nuit au dortoir et les souvenirs après un an.

## Crédits

Le balcon est issu de [Laboratoire Humain](https://github.com/berenif/LaboratoireHumain). La corneille est animée en trois dimensions en temps réel, avec un rendu WebGL 2 ou Canvas 2D. Les cinq vues de Belleville, les textures et les objets ont été créés avec OpenAI. Les cris, les bruits d’ailes et les ambiances de rue et de pluie ont été produits avec OpenAI Sound.

- Three.js r180, [licence MIT](docs/vendor/three-LICENSE.txt).
- Inter, [SIL Open Font License 1.1](docs/vendor/inter-LICENSE.txt).
