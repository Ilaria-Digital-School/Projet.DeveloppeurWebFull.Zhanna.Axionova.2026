# 05 - Authentification, programmes et espace administrateur

Cette étape ajoute : l'inscription et la connexion (bcrypt + JWT), des routes protégées, un espace réservé à l'administrateur pour ajouter des programmes, et l'affichage dynamique des programmes depuis la base de données. Le backend est maintenant écrit avec **Express** (la première fonctionnalité, le contact, était en Node.js natif) et la base est une vraie base **SQLite**.

Schémas : [architecture](schemas/architecture.svg) · [authentification](schemas/sequence-auth.svg) · [ajout d'un programme](schemas/sequence-admin-programme.svg)

## 1. Authentification

### bcrypt : enregistrer les mots de passe de façon sûre
Le mot de passe n'est **jamais** enregistré tel quel. `bcrypt.hash` le transforme en une « empreinte » (ex. `$2b$12$...`) qu'on ne peut pas retransformer en mot de passe. À la connexion, `bcrypt.compare` refait le calcul et compare les deux empreintes.
- Chaque empreinte contient un **sel** aléatoire : deux personnes avec le même mot de passe n'ont pas la même empreinte.
- Le **coût** (12 par défaut, `BCRYPT_ROUNDS`) rend le calcul volontairement lent : tester des millions de mots de passe devient très long pour un pirate.
- bcrypt ne lit que les 72 premiers octets : les mots de passe sont donc limités à 64 caractères et à 72 octets.
- Code : `src/utils/password.js`.

### JWT : savoir qui est connecté
À la connexion réussie, le serveur fabrique un **jeton** (JSON Web Token) : `en-tête.contenu.signature`. Le contenu contient l'identifiant de la personne et une date d'expiration (2 h par défaut, `JWT_EXPIRES_IN`). La signature est calculée avec une **clé secrète** que seul le serveur connaît (`JWT_SECRET`). Si quelqu'un modifie le contenu (par exemple pour se donner le rôle admin), la signature ne correspond plus et le jeton est refusé.
- Le navigateur garde le jeton et l'envoie à chaque requête protégée : `Authorization: Bearer <jeton>`.
- Le contenu du jeton est lisible mais pas modifiable : on n'y met aucun secret. Le **rôle** n'y est pas non plus : il est relu dans la base à chaque requête, donc un compte rétrogradé ou supprimé perd ses droits immédiatement.
- L'algorithme est imposé (`HS256`) à la vérification, ce qui refuse les jetons « sans signature ».
- Code : `src/utils/token.js`, `src/middlewares/auth.middleware.js`.

### Routes de l'API d'authentification

| Route | Accès | Rôle |
|---|---|---|
| `POST /api/auth/register` | public (limité à 10 essais / 15 min / IP) | Crée un compte `client` et le connecte (201, `{token, user}`) |
| `POST /api/auth/login` | public (limité : seuls les échecs comptent) | Connexion (200, `{token, user}`) |
| `GET /api/auth/me` | **connecté** | Retourne le profil du jeton |

Codes : `400` champs invalides · `401` identifiants ou jeton invalides · `409` e-mail déjà utilisé · `415` pas du JSON · `429` trop de tentatives.

Choix de sécurité :
- Message de connexion **identique** pour « email inconnu » et « mauvais mot de passe » (on ne révèle pas quels comptes existent). Un faux calcul bcrypt est fait pour un e-mail inconnu afin que le temps de réponse ne le trahisse pas.
- Impossible de s'inscrire comme administrateur : l'inscription crée toujours un `client` (le champ `role`, s'il est envoyé, est ignoré).
- Le premier administrateur se crée **en ligne de commande** : `npm run create-admin -- toi@exemple.com Prénom`.
- Le serveur refuse de démarrer en production sans `JWT_SECRET` d'au moins 32 caractères. En développement, une clé aléatoire est créée à chaque démarrage (les connexions sont alors perdues quand on relance le serveur).

## 2. Protéger des routes : deux « vigiles » (middlewares)

| Middleware | Question posée | Sinon |
|---|---|---|
| `authentifier` | Y a-t-il un jeton valide d'un compte qui existe ? | `401` |
| `exigerAdmin` | Ce compte est-il administrateur ? | `403` |

Ils se placent devant la route : `router.post('/programmes', authentifier, exigerAdmin, creer)`. Le contrôleur n'est exécuté que si les deux ont dit oui. Le contact utilise une version « facultative » : un visiteur sans jeton peut écrire, et si quelqu'un est connecté son message est rattaché à son compte.

## 3. API des programmes

| Route | Accès | Rôle |
|---|---|---|
| `GET /api/programmes` | public | Liste (sans le texte détaillé). Filtre possible : `?objectif=nutrition` |
| `GET /api/programmes/:ref` | public | Détail ; `:ref` = numéro (`2`) ou slug (`prise-de-masse`) ; `404` si inconnu |
| `POST /api/programmes` | **administrateur** | Ajoute un programme |
| `GET /api/objectifs` | public | Liste des objectifs (pour le menu déroulant de l'admin) |

Corps du `POST /api/programmes` : `titre`, `description` (10-300 car.), `contenu` (20-3000 car.), `image` (nom d'un fichier de `assets/images/`), `duree_semaines` (1-52), `niveau` (`debutant`, `intermediaire`, `avance`), `objectif` (code). Le **slug** (adresse du programme) est fabriqué depuis le titre (« Yoga souple » -> `yoga-souple`). Réponses : `201` créé · `400` champs invalides (une erreur par champ) · `401` · `403` · `409` titre déjà utilisé.

Exemple de réponse du détail :
```json
{ "success": true, "data": { "programme": {
  "id": 4, "slug": "yoga-souple", "titre": "Yoga souple",
  "description": "...", "contenu": "...", "image": "cardio.jpg",
  "duree_semaines": 6, "niveau": "debutant",
  "objectif": { "code": "perte_de_poids", "libelle": "Perte de poids" } } } }
```

## 4. Côté site (frontend)

| Page / fichier | Rôle |
|---|---|
| `index.html` + `index.js` | Le quiz ouvre maintenant une **inscription** (prénom, email, mot de passe) |
| `pages/connexion.html` + `connexion.js` | Connexion ; après succès, retour à la page demandée (`?redirect=admin.html`) |
| `assets/js/auth.js` | Garde le jeton, joint l'en-tête `Authorization`, vérifie la session, change « Connexion » en « Déconnexion » et ajoute le lien « Admin » pour un administrateur |
| `pages/programmes.html` + `programmes.js` | Cartes **créées dynamiquement** depuis `GET /api/programmes` ; les 3 cartes écrites dans le HTML restent affichées si le serveur ne répond pas |
| `pages/programme.html` + `programme.js` | Détail : `programme.html?slug=prise-de-masse` |
| `pages/admin.html` + `admin.js` | Formulaire d'ajout, réservé aux administrateurs (noindex) |
| `validation.js` | Nouvelles règles regex (mot de passe, titre, description, contenu, durée) et options `jeton`, `transformer`, `apres`, `surEchec` |

Tout texte venant de l'API est inséré avec `textContent` (jamais `innerHTML`) : un titre contenant du HTML s'affiche comme du texte et ne s'exécute pas.

**Deux niveaux de protection de la page admin.** La page cache le formulaire aux non-administrateurs (confort), mais c'est le **serveur** qui protège vraiment : même en contournant la page, `POST /api/programmes` répond `401`/`403`. Le navigateur ne prend jamais de décision de sécurité.

## 5. Base de données

Le script [`backend/database/schema.sql`](../backend/database/schema.sql) est maintenant écrit pour **SQLite** et appliqué automatiquement au démarrage (`IF NOT EXISTS` : sans danger si les tables existent). `seed.sql` ajoute les objectifs, formules et les 3 programmes de départ (sans doublon). Le modèle de données (MCD/MLD, [doc 02](02-base-de-donnees.md)) n'a pas changé ; seule la syntaxe a été adaptée. La base est le fichier `backend/data/power.db`, ignoré par Git.

Pour passer à PostgreSQL ou MySQL plus tard, seuls `schema.sql` et le dossier `src/models/` seraient à modifier (les contrôleurs ne connaissent pas la base).

## 6. Limites connues (à connaître pour la présentation)

- **Jeton dans le `localStorage`** : simple, mais lisible par un script malveillant en cas de faille XSS (d'où `textContent` partout). Alternative plus sûre : cookie `httpOnly` (demande une gestion CSRF).
- **E-mail déjà utilisé -> 409** : cela révèle qu'un compte existe. Compromis courant pour une bonne expérience utilisateur ; protégé en partie par la limite de tentatives.
- **Pas de déconnexion côté serveur** : un jeton reste valable jusqu'à son expiration (2 h). Réduire `JWT_EXPIRES_IN` ou ajouter des jetons de rafraîchissement serait l'étape suivante.
- **Images** : l'admin choisit parmi les fichiers déjà présents dans `assets/images/` (pas d'envoi de fichier).
- La modification et la suppression des programmes (et la gestion des utilisateurs) ont été ajoutées à l'étape suivante : voir [`06-tableau-de-bord-admin-et-videos.md`](06-tableau-de-bord-admin-et-videos.md).
- **Backend non hébergé** : le site publié sur GitHub Pages ne peut pas joindre l'API tant qu'elle n'est pas en ligne.

## 7. Tests

`npm test` (dans `backend/`) lance **63 tests** à cette étape (82 à l'étape suivante, voir doc 06) :

| Fichier | Contenu |
|---|---|
| `tests/validators.test.js` | Règles de validation (contact, inscription, connexion, programme, slug) |
| `tests/contact.api.test.js` | API du contact (maintenant enregistrée en base) |
| `tests/auth-programmes.api.test.js` | Inscription, connexion, hachage bcrypt, jetons falsifiés / expirés / « alg none », routes protégées (401/403), ajout de programme par un admin, liste, détail, 409, CORS, limite de tentatives (429), fichiers sensibles non servis |

Un test complet dans un vrai navigateur (Chromium) a aussi été joué : inscription -> déconnexion -> mauvais mot de passe -> connexion admin -> ajout d'un programme -> apparition sur la page publique et en détail -> serveur arrêté (les cartes de secours s'affichent).
