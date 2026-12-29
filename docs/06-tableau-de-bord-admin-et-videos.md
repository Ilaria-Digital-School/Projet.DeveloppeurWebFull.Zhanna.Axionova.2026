# 06 - Tableau de bord administrateur et page Vidéos

Cette étape ajoute : un **tableau de bord administrateur** pour gérer les utilisateurs, les programmes et les vidéos (consulter, ajouter, modifier, supprimer), organisé en **onglets Bootstrap** sur une seule page, et une **page publique Vidéos** (YouTube) dont le contenu est géré depuis ce tableau de bord.

Schémas : [architecture](schemas/architecture.svg) · [opérations de l'admin](schemas/sequence-admin-crud.svg) · [MCD](schemas/mcd.svg) · [MLD](schemas/mld.svg)

## 1. CRUD : les quatre opérations

CRUD veut dire *Create, Read, Update, Delete* : ajouter, consulter, modifier, supprimer. Chaque opération correspond à une méthode HTTP :

| Opération | Méthode | Exemple | Réponse en cas de succès |
|---|---|---|---|
| Consulter (liste) | `GET` | `GET /api/admin/utilisateurs` | `200` |
| Consulter (un élément) | `GET` | `GET /api/admin/utilisateurs/3` | `200` |
| Ajouter | `POST` | `POST /api/videos` | `201` |
| Modifier | `PUT` | `PUT /api/programmes/2` | `200` |
| Supprimer | `DELETE` | `DELETE /api/videos/5` | `200` |

Erreurs possibles : `400` champs invalides · `401` pas connecté · `403` pas administrateur · `404` élément introuvable · `409` conflit (email ou titre déjà pris, ou règle de prudence).

## 2. L'API

### Utilisateurs (tout est réservé aux administrateurs)

| Route | Rôle |
|---|---|
| `GET /api/admin/utilisateurs` | Liste (prénom, email, rôle, objectif, date) ; jamais le mot de passe, même brouillé |
| `GET /api/admin/utilisateurs/:id` | Un compte |
| `POST /api/admin/utilisateurs` | Ajouter : `prenom`, `email`, `motdepasse`, `role` (`client` ou `admin`), `objectif` facultatif |
| `PUT /api/admin/utilisateurs/:id` | Modifier : `prenom`, `email`, `role`, `objectif` ; `motdepasse` **facultatif** (vide = on garde l'ancien) |
| `DELETE /api/admin/utilisateurs/:id` | Supprimer |

Règles de prudence (appliquées par le serveur, donc impossibles à contourner depuis la page) :
- un administrateur **ne peut pas supprimer son propre compte** ;
- un administrateur **ne peut pas se retirer son propre rôle** admin.

Conséquence : il reste toujours au moins un administrateur, celui qui est connecté. Un changement de rôle est pris en compte tout de suite : le rôle est relu dans la base à chaque requête (il n'est pas écrit dans le jeton).

À la suppression d'un compte, les données liées sont traitées par la base : les abonnements du compte sont supprimés, ses messages de contact sont **conservés** (ils perdent juste le lien avec le compte). Son jeton de connexion ne fonctionne plus (`401`).

### Programmes

| Route | Accès | Rôle |
|---|---|---|
| `GET /api/programmes`, `GET /api/programmes/:ref` | public | Liste et détail (comme avant) |
| `POST /api/programmes` | admin | Ajouter (comme avant) |
| `PUT /api/programmes/:id` | admin | Modifier (numéro obligatoire) |
| `DELETE /api/programmes/:id` | admin | Supprimer |

À la modification, l'**adresse (slug) ne change pas** : un lien déjà partagé (`programme.html?slug=prise-de-masse`) continue de marcher même si le titre change. Un titre qui donnerait la même adresse qu'un autre programme est refusé (`409`).

### Vidéos

| Route | Accès | Rôle |
|---|---|---|
| `GET /api/videos` | public | Liste (la plus récente en premier) |
| `POST /api/videos` | admin | Ajouter : `titre` (3-100 caractères), `url`, `description` facultative (300 max) |
| `PUT /api/videos/:id` | admin | Modifier |
| `DELETE /api/videos/:id` | admin | Supprimer |

## 3. YouTube : sécurité

La personne colle une adresse (`https://www.youtube.com/watch?v=...`, `https://youtu.be/...`, `/embed/...`, `/shorts/...`) **ou** directement l'identifiant. Le serveur (`extraireYoutubeId`) :
1. accepte seulement les sites `youtube.com`, `m.youtube.com`, `youtube-nocookie.com` et `youtu.be` (un faux site comme `youtube.com.evil.com` est refusé) ;
2. extrait l'identifiant et vérifie qu'il fait exactement 11 caractères (lettres, chiffres, `-`, `_`) ;
3. **ne garde que cet identifiant** dans la base (table `videos`, colonne `youtube_id`).

La page Vidéos fabrique elle-même l'adresse d'intégration `https://www.youtube-nocookie.com/embed/<identifiant>` : aucune adresse venant de la base n'est copiée telle quelle dans une page. Ainsi, impossible de faire intégrer un autre site, ni du code, en passant par ce formulaire.

Bonnes pratiques appliquées à la page Vidéos :
- `youtube-nocookie.com` : mode « sans cookies » de YouTube, plus respectueux de la vie privée ;
- `loading="lazy"` : une vidéo n'est chargée que lorsqu'on s'en approche (page plus légère, c'est un critère de poids de ta coach) ;
- attribut `title` sur chaque `iframe` : indispensable pour les lecteurs d'écran (RGAA, critère 2.1) ;
- aucune lecture automatique ;
- adresse `videos.html` ajoutée au `sitemap.xml` et au menu de toutes les pages.

## 4. Côté site : le tableau de bord (`pages/admin.html` + `assets/js/admin.js`)

Une seule page, trois onglets **Bootstrap Tabs** (`nav-tabs` + `tab-content`, sans écrire de JavaScript pour changer d'onglet) : **Programmes**, **Utilisateurs**, **Vidéos**. Chaque onglet contient :
- un **tableau** (consulter) avec, sur chaque ligne, les boutons *Modifier* et *Supprimer* ;
- un **formulaire** sous le tableau : il sert à *ajouter* ; un clic sur *Modifier* le remplit avec la ligne choisie, change son titre et son bouton (« Enregistrer les modifications ») et affiche un bouton *Annuler la modification*.

### Comment c'est écrit
Les trois onglets font la même chose. Plutôt que d'écrire trois fois le même code, `admin.js` contient une fonction `creerGestion(réglages)` qui construit un onglet complet à partir d'une « fiche de réglages » (adresse de l'API, colonnes du tableau, champs du formulaire…). Il y a donc trois fiches : `gestionProgrammes`, `gestionUtilisateurs`, `gestionVideos`.

`validation.js` a été étendu : un formulaire peut maintenant envoyer en `PUT` (modification) et vers une adresse qui dépend de la ligne choisie (`options.methode`, `options.url` peuvent être des fonctions), et trois règles regex ont été ajoutées (`titrevideo`, `descriptioncourte`, `urlyoutube`).

### Accessibilité
- `role="tablist"`, `role="tab"`, `role="tabpanel"` et `aria-controls` / `aria-labelledby` sur les onglets ;
- tableaux avec `<caption>` (masquée visuellement) et `<th scope="col">` ;
- boutons avec un `aria-label` précis (« Supprimer Prise de masse ») : sans cela, un lecteur d'écran lirait seulement « Supprimer » vingt fois ;
- messages de réussite et d'erreur dans une zone `aria-live` ;
- confirmation avant toute suppression (`window.confirm`).

### Sécurité (comme avant)
- La page cache le tableau de bord aux non-administrateurs, mais ce n'est que du confort : **c'est le serveur qui protège** (`401` sans jeton, `403` pour un client sur chaque route d'écriture).
- Tout texte reçu de l'API est inséré avec `textContent`, jamais `innerHTML`.
- Le bouton « Supprimer » de son propre compte est désactivé (et le serveur le refuse de toute façon).

## 5. Base de données

Nouvelle table `videos` (ajoutée à `schema.sql`, créée automatiquement au démarrage sans toucher aux données existantes) :

| Champ | Type | Contraintes | Description |
|---|---|---|---|
| `id` | entier | PK | |
| `titre` | texte | obligatoire | |
| `description` | texte | obligatoire (vide autorisé) | |
| `youtube_id` | texte (11) | unique, longueur 11 | Identifiant YouTube |
| `created_by` | entier | FK vers `utilisateurs`, facultatif | L'admin qui a ajouté la vidéo |
| `created_at` | date | automatique | |

MLD : `videos (id, titre, description, youtube_id, #created_by, created_at)`. Le MCD a une nouvelle entité VIDEO et une association PUBLIER (un utilisateur admin peut publier 0 à n vidéos).
La table `programmes` a aussi été mise à jour dans les schémas (elle avait gagné `contenu`, `duree_semaines`, `niveau` à l'étape précédente).

Aucune vidéo n'est ajoutée par défaut (`seed.sql` ne contient pas de vidéos) : la page Vidéos affiche « Aucune vidéo pour le moment » tant que l'admin n'en a pas ajouté.

## 6. Limites connues

- La suppression est **définitive** (pas de corbeille).
- Pas de pagination ni de recherche dans les tableaux (suffisant pour un petit site).
- Une vidéo YouTube peut être supprimée ou rendue privée par son auteur : la page affichera alors le message de YouTube dans le cadre. Le site ne le vérifie pas.
- Pour afficher une vidéo, le navigateur doit pouvoir joindre YouTube (sans connexion Internet, le cadre reste vide).
- L'image d'un programme se choisit toujours parmi les fichiers déjà présents dans `assets/images/`.
- Il faut au moins un administrateur : le premier se crée avec `npm run create-admin`.

## 7. Tests

`npm test` lance maintenant **82 tests** (19 de plus). Le nouveau fichier `tests/admin.api.test.js` vérifie :
- chaque route d'écriture refuse un visiteur (`401`) et une cliente (`403`), et rien n'est modifié par ces tentatives ;
- la liste des utilisateurs ne contient jamais de mot de passe ;
- ajouter, modifier (mot de passe conservé si vide, changé sinon), supprimer ; email déjà pris ; erreurs de validation ;
- un changement de rôle est pris en compte avec le même jeton ;
- l'admin ne peut ni se supprimer ni se retirer son rôle ;
- un compte supprimé : son jeton ne marche plus et ses messages restent ;
- programmes : modification (adresse conservée), conflits, suppression ;
- vidéos : adresses reconnues et refusées (faux sites, `javascript:`, identifiants invalides), doublon, modification, suppression ;
- CORS : `PUT` et `DELETE` sont autorisés pour le site.

Un test complet dans un vrai navigateur (Chromium) a joué le parcours : cliente refusée sur la page admin → connexion admin → modifier, annuler, ajouter, supprimer un programme → ajouter, modifier (mot de passe facultatif), supprimer un utilisateur → ajouter une vidéo (mauvaise adresse refusée), la voir sur la page publique, la supprimer → affichage sur téléphone sans défilement horizontal.
