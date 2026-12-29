# 3. Schéma fonctionnel et structure du backend

> Mise à jour de l'étape 3 : le backend utilise maintenant **Express** et une base **SQLite**. La première version (Node.js natif, module `http`) correspondait à l'étape 2 et se trouve dans l'historique Git.

## Vue d'ensemble

![Architecture](schemas/architecture.png)

Sources : [`schemas/architecture.mmd`](schemas/architecture.mmd) (Mermaid) et [`schemas/architecture.svg`](schemas/architecture.svg).

Le navigateur envoie une requête HTTP au serveur Express. La requête traverse dans l'ordre : réglages généraux (CORS, limite de taille, lecture du JSON) → route → middlewares de protection (jeton, rôle) → contrôleur → modèle → base SQLite. La réponse suit le chemin inverse, en JSON. Les trois échanges numérotés sur le schéma :

1. **Frontend → backend** : requête JSON envoyée par `fetch`, avec le jeton dans `Authorization: Bearer ...` pour les routes protégées.
2. **Backend → base** : le modèle exécute les requêtes SQL (les contrôleurs ne connaissent pas SQL).
3. **Backend → frontend** : réponse JSON `{success, message, data?, errors?}` avec un code HTTP (200, 201, 400, 401, 403, 404, 409, 429…).

## Déroulements détaillés

- Contact : ![Séquence contact](schemas/sequence-contact.png)
- Inscription, connexion, route protégée : ![Séquence authentification](schemas/sequence-auth.png)
- Ajout d'un programme par un administrateur : ![Séquence admin](schemas/sequence-admin-programme.png)
- Gestion des utilisateurs, programmes et vidéos (consulter, modifier, supprimer) : ![Séquence CRUD](schemas/sequence-admin-crud.png)

Sources et versions vectorielles : `schemas/sequence-*.mmd` et `.svg`.

## Structure des dossiers

```
backend/
├── package.json              scripts npm (start, dev, test, create-admin) et dépendances
├── .gitignore                ignore node_modules et la base de données
├── database/
│   ├── schema.sql            création des tables (SQLite), appliqué au démarrage
│   └── seed.sql              données initiales (sans doublon)
├── data/                     power.db est créé ici automatiquement (ignoré par Git)
├── scripts/
│   └── create-admin.js       crée le premier compte administrateur
├── src/
│   ├── server.js             démarre l'écoute sur un port
│   ├── app.js                assemble Express : CORS, JSON, limiteurs, routes, erreurs, fichiers du site
│   ├── config.js             réglages et variables d'environnement
│   ├── db/database.js        ouvre la base, applique schema.sql et seed.sql
│   ├── routes/               auth, admin, programmes, videos, objectifs, contact, health
│   ├── middlewares/          auth (authentifier, exigerAdmin), erreurs, limites, json
│   ├── controllers/          un contrôleur par fonctionnalité
│   ├── models/               user, programme, video, objectif, contact : seul endroit où il y a du SQL
│   └── utils/                password (bcrypt), token (JWT), validators, errors
└── tests/                    validators, contact.api, auth-programmes.api, admin.api
```

## Rôle de chaque couche

| Couche | Fichier(s) | Responsabilité | Ne doit PAS |
|---|---|---|---|
| Démarrage | `server.js` | Écouter sur un port | Contenir de la logique métier |
| Cœur Express | `app.js` | Brancher CORS, JSON, limiteurs, routes, gestion d'erreurs | Connaître les règles d'une fonctionnalité |
| Routes | `routes/*.js` | Associer « méthode + chemin » à des middlewares puis à un contrôleur | Contenir de la logique |
| Middlewares | `middlewares/*.js` | Étapes communes : vérifier le jeton, le rôle, limiter les essais | Connaître la base |
| Contrôleurs | `controllers/*.js` | Valider, appeler le modèle, répondre | Écrire du SQL |
| Modèles | `models/*.js` | Lire et écrire en base | Connaître HTTP |
| Utilitaires | `utils/*.js` | Fonctions réutilisables et faciles à tester (bcrypt, JWT, regex) | Dépendre d'une fonctionnalité |

Cette séparation a déjà servi : le passage du fichier JSON à SQLite n'a modifié que le modèle du contact, et le passage de Node natif à Express n'a pas modifié les modèles ni les règles de validation.

## Ce qu'Express apporte par rapport à Node natif

| Besoin | Étape 2 (natif, à la main) | Étape 3 (Express) |
|---|---|---|
| Routage | `trouverRoute` écrit à la main | `router.get/post(...)` |
| Lire le JSON du corps | `readJsonBody` | `express.json()` |
| Enchaîner des contrôles (jeton, rôle) | à écrire | middlewares : `route(authentifier, exigerAdmin, controleur)` |
| CORS | en-têtes écrits à la main | paquet `cors` |
| Limiter les essais | non | `express-rate-limit` |

## Ajouter une fonctionnalité

1. Règles de validation dans `utils/validators.js`.
2. `models/xxx.model.js` pour les données (et la table dans `schema.sql`).
3. `controllers/xxx.controller.js` qui orchestre.
4. `routes/xxx.routes.js`, ajouté dans `routes/index.js`, avec `authentifier` / `exigerAdmin` si besoin.
5. Tests dans `tests/`.
