# Power Website

Site de coaching sportif en ligne : quiz d'objectif, programmes, abonnements, calculateur IMC / besoins, contact et connexion.
Le projet comprend un **frontend** (HTML, CSS, JavaScript) et un **backend** Node.js + **Express** avec une base de données **SQLite** : inscription / connexion (bcrypt + JWT), routes protégées, espace administrateur pour ajouter des programmes, affichage dynamique des programmes.

**Site en ligne : _à compléter avec l'URL de déploiement_**

## Prérequis

- **Node.js 22.13 ou plus** (développé et testé avec Node 22). Vérifier avec `node --version`. L'installation de Node.js inclut `npm`. (La base SQLite utilise le module `node:sqlite`, intégré à partir de Node 22.13 ; un avertissement « ExperimentalWarning » s'affiche dans le terminal : c'est normal.)

## Installer et lancer

1. **Installer les dépendances** (une seule fois, dans le dossier `backend`) :
   ```bash
   cd backend
   npm install
   ```
2. **Créer le compte administrateur** (une seule fois) : le mot de passe est demandé dans le terminal.
   ```bash
   npm run create-admin -- ton.email@exemple.com TonPrénom
   ```
3. **Démarrer le serveur** :
   ```bash
   npm start
   ```
   Le terminal affiche `Serveur démarré sur http://localhost:3000`. Arrêt : `Ctrl+C`. (`npm run dev` redémarre à chaque modification.)
4. **Ouvrir le site** : le serveur sert aussi les pages, donc aller sur **http://localhost:3000** suffit. (On peut aussi utiliser Live Server ou `python -m http.server 5500`, le serveur doit alors rester lancé.)

La base de données (`backend/data/power.db`) est créée toute seule au premier démarrage, avec les 3 programmes de départ.

> L'adresse de l'API utilisée par les pages est dans `assets/js/config.js`.
> Si le serveur est éteint, les pages affichent un message clair ; `programmes.html` garde ses 3 cartes de secours.

### Parcours à tester

1. `index.html` : choisir un objectif, s'inscrire (mot de passe : 8 caractères minimum avec une lettre et un chiffre) -> redirection vers les programmes.
2. `pages/programmes.html` : les cartes viennent de la base ; « DÉCOUVRIR » ouvre le détail.
3. Se déconnecter (menu), puis se connecter avec le compte administrateur : un lien **Admin** apparaît -> `pages/admin.html` -> ajouter un programme.
4. Un compte normal qui ouvre `admin.html` est refusé ; et l'API refuse aussi (`401` sans jeton, `403` pour un client).

### Réglages du backend (facultatifs)

Variables d'environnement, avec leur valeur par défaut :

| Variable         | Défaut                           | Rôle                                                                                                                                             |
| ---------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `PORT`           | `3000`                           | Port d'écoute du serveur                                                                                                                         |
| `JWT_SECRET`     | clé aléatoire à chaque démarrage | Clé secrète qui signe les jetons. **Obligatoire en production** (32 caractères minimum). Ne jamais l'écrire dans le code ni la mettre sur GitHub |
| `JWT_EXPIRES_IN` | `2h`                             | Durée de validité d'une connexion                                                                                                                |
| `BCRYPT_ROUNDS`  | `12`                             | Coût du hachage des mots de passe                                                                                                                |
| `CORS_ORIGIN`    | `*`                              | Adresse du site autorisée à appeler l'API (à restreindre en production)                                                                          |
| `DB_FILE`        | `backend/data/power.db`          | Fichier de la base SQLite                                                                                                                        |
| `AUTH_RATE_MAX`  | `10`                             | Tentatives autorisées par 15 min et par adresse IP (inscription / connexion)                                                                     |
| `LOG_REQUESTS`   | activé                           | Mettre `false` pour désactiver les logs                                                                                                          |

Exemple : `PORT=4000 npm start` (Windows PowerShell : `$env:PORT=4000; npm start`). Si le port change, mettre à jour `assets/js/config.js`.

## Lancer les tests

```bash
cd backend
npm test
```

63 tests automatiques : validation, API du contact, authentification (bcrypt, JWT falsifié / expiré), routes protégées, programmes, limite de tentatives. Détail dans [`docs/05-authentification-et-programmes.md`](docs/05-authentification-et-programmes.md).

## API

| Route                      | Accès                     | Rôle                                               |
| -------------------------- | ------------------------- | -------------------------------------------------- |
| `POST /api/auth/register`  | public                    | Créer un compte (rôle `client`) ; renvoie un jeton |
| `POST /api/auth/login`     | public                    | Se connecter ; renvoie un jeton                    |
| `GET /api/auth/me`         | connecté                  | Profil de la personne connectée                    |
| `GET /api/programmes`      | public                    | Liste des programmes                               |
| `GET /api/programmes/:ref` | public                    | Détail (numéro ou slug)                            |
| `POST /api/programmes`     | **administrateur**        | Ajouter un programme                               |
| `GET /api/objectifs`       | public                    | Liste des objectifs                                |
| `POST /api/contact`        | public (jeton facultatif) | Envoyer un message de contact                      |
| `GET /api/health`          | public                    | Vérifier que le serveur tourne                     |

Les routes protégées demandent l'en-tête `Authorization: Bearer <jeton>`. Détail des requêtes, réponses et codes d'erreur : [`docs/05-authentification-et-programmes.md`](docs/05-authentification-et-programmes.md) et [`docs/04-fonctionnalite-contact.md`](docs/04-fonctionnalite-contact.md).

## Structure du projet

```
index.html                Quiz d'objectif (page d'entrée)
pages/                    accueil, programmes, programme (détail), contact, connexion, admin
assets/
  css/                    common.css (règles partagées) + un CSS par page
  js/                     common.js, validation.js, config.js, auth.js + un JS par page
  images/  video/         médias optimisés
backend/                  serveur Node.js + Express
  src/                    server.js, app.js, config.js, db/, routes/, middlewares/, controllers/, models/, utils/
  scripts/                create-admin.js
  database/               schema.sql et seed.sql (base de données)
  tests/                  tests automatiques
  data/                   base SQLite power.db (ignorée par Git)
docs/                     documentation et schémas
sitemap.xml, robots.txt   référencement
```

## Documentation

| Document                                                                                         | Contenu                                                                          |
| ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| [`docs/01-analyse-fonctionnalites-et-donnees.md`](docs/01-analyse-fonctionnalites-et-donnees.md) | Quelles fonctionnalités ont besoin d'un serveur, quelles données                 |
| [`docs/02-base-de-donnees.md`](docs/02-base-de-donnees.md)                                       | MCD, MLD, dictionnaire de données, script SQL                                    |
| [`docs/03-schema-fonctionnel-backend.md`](docs/03-schema-fonctionnel-backend.md)                 | Schéma fonctionnel, structure et rôle de chaque dossier du backend               |
| [`docs/04-fonctionnalite-contact.md`](docs/04-fonctionnalite-contact.md)                         | Fonctionnement du formulaire de contact, API, tests                              |
| [`docs/05-authentification-et-programmes.md`](docs/05-authentification-et-programmes.md)         | bcrypt, JWT, routes protégées, espace admin, API des programmes, limites connues |

Les schémas (images et fichiers sources) sont dans [`docs/schemas/`](docs/schemas/).

## Choix techniques du frontend

**Cohérence.** Mêmes liens de navigation (même ordre), même pied de page et même charte noir / or sur toutes les pages. Aucun style inline : tout passe par des classes. Les règles répétées sont dans `common.css`.

**Responsive.** `box-sizing: border-box` global, champs fluides, titres en `clamp()`, grille Bootstrap.

**Accessibilité (RGAA).**

- Contrastes : texte noir sur fond or (≈ 8:1), placeholders éclaircis (critère 3.2).
- Vidéo d'arrière-plan avec bouton pause/lecture, non lancée en mode « mouvement réduit » (critères 4.10, 13.8).
- Chaque champ a un `<label>` visible et un `autocomplete` ; erreurs liées par `aria-describedby` / `aria-invalid` (11.1, 11.10, 11.13).
- Un seul `h1` par page, hiérarchie de titres sans saut (9.1).
- Lien d'évitement, focus visible, `aria-current`, police OpenDyslexic activable, alternative textuelle du graphique (1.1).

**SEO et poids.** Balises sémantiques, title et description uniques, canonical, Open Graph, schema.org. `sitemap.xml` et `robots.txt` ; la page de connexion est en `noindex` et absente du sitemap. Images redimensionnées, `loading="lazy"`. Vidéo en `preload="none"`, lancée seulement sur grand écran.

**JavaScript.**

- `validation.js` : validation par expressions régulières avec messages d'erreur clairs, et envoi des formulaires avec `fetch` sans recharger la page.
- `accueil.js` : calculateur IMC / besoins (formule de Mifflin-St Jeor) avec graphique **Chart.js**, pour éviter de coder à la main un graphique adaptable et accessible.

## Déploiement

- **Frontend** : GitHub Pages (Settings > Pages > Deploy from a branch > `main` / root). Remplacer ensuite `https://www.powerwebsite.fr` par l'URL réelle dans les `canonical`, les balises Open Graph, `sitemap.xml` et `robots.txt`.
- **Backend** : pas encore hébergé. Tant qu'il ne l'est pas, le site publié sur GitHub Pages ne peut pas joindre l'API (inscription, connexion, contact, admin indisponibles ; `programmes.html` affiche ses cartes de secours). Une fois hébergé : mettre son adresse dans `assets/js/config.js`, définir `JWT_SECRET` (32 caractères minimum), `NODE_ENV=production` et restreindre `CORS_ORIGIN` à l'adresse du site.
