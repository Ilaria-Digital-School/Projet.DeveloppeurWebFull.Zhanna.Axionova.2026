-- ============================================================
-- Power Website - schéma de la base de données (traduction du MLD)
-- Écrit pour SQLite (la base utilisée par le projet, un simple fichier : data/power.db).
-- Ce fichier est relu à CHAQUE démarrage du serveur : "IF NOT EXISTS" veut dire
-- « crée la table seulement si elle n'existe pas déjà », donc il est sans danger.
-- Voir docs/02-base-de-donnees.md pour le détail des tables.
--
-- Pour PostgreSQL ou MySQL, les différences sont minimes :
--   INTEGER PRIMARY KEY AUTOINCREMENT  ->  INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY  (MySQL : AUTO_INCREMENT)
--   TEXT / dates en texte              ->  VARCHAR / TIMESTAMP
--   0 / 1 pour les booléens            ->  FALSE / TRUE
-- ============================================================

-- Objectifs choisis dans le quiz (perte de poids, musculation, nutrition)
CREATE TABLE IF NOT EXISTS objectifs (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    code    TEXT NOT NULL UNIQUE,
    libelle TEXT NOT NULL
);

-- Comptes des visiteurs inscrits (inscription du quiz + page de connexion)
CREATE TABLE IF NOT EXISTS utilisateurs (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    prenom            TEXT NOT NULL,
    email             TEXT NOT NULL UNIQUE COLLATE NOCASE,   -- un seul compte par adresse (majuscules ignorées)
    mot_de_passe_hash TEXT NOT NULL,                         -- jamais le mot de passe en clair : seulement son empreinte bcrypt
    role              TEXT NOT NULL DEFAULT 'client'
                      CHECK (role IN ('client', 'admin')),
    objectif_id       INTEGER REFERENCES objectifs(id) ON DELETE SET NULL,
    created_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Programmes affichés sur les pages Accueil et Programmes
CREATE TABLE IF NOT EXISTS programmes (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    slug           TEXT NOT NULL UNIQUE,                     -- ex. prise-de-masse (sert d'ancre / d'adresse)
    titre          TEXT NOT NULL,
    description    TEXT NOT NULL,                            -- texte court de la carte
    contenu        TEXT NOT NULL,                            -- texte complet de la page de détail
    image          TEXT NOT NULL,                            -- nom du fichier dans assets/images/
    duree_semaines INTEGER NOT NULL DEFAULT 8
                   CHECK (duree_semaines BETWEEN 1 AND 52),
    niveau         TEXT NOT NULL DEFAULT 'debutant'
                   CHECK (niveau IN ('debutant', 'intermediaire', 'avance')),
    objectif_id    INTEGER NOT NULL REFERENCES objectifs(id),
    created_by     INTEGER REFERENCES utilisateurs(id) ON DELETE SET NULL,   -- l'admin qui l'a ajouté (vide pour les programmes d'origine)
    created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Abonnements proposés : Découverte, Basic, Premium
CREATE TABLE IF NOT EXISTS formules (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    nom           TEXT NOT NULL UNIQUE,
    prix_mensuel  REAL NOT NULL CHECK (prix_mensuel >= 0),
    description   TEXT,
    est_populaire INTEGER NOT NULL DEFAULT 0 CHECK (est_populaire IN (0, 1))
);

-- Qui a souscrit quelle formule, et quand (association SOUSCRIRE du MCD)
CREATE TABLE IF NOT EXISTS souscriptions (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    utilisateur_id INTEGER NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
    formule_id     INTEGER NOT NULL REFERENCES formules(id),
    date_debut     TEXT NOT NULL,
    date_fin       TEXT,
    statut         TEXT NOT NULL DEFAULT 'active'
                   CHECK (statut IN ('active', 'terminee', 'annulee')),
    CHECK (date_fin IS NULL OR date_fin >= date_debut)
);

-- Messages reçus par le formulaire de contact
CREATE TABLE IF NOT EXISTS messages_contact (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    nom            TEXT NOT NULL,
    email          TEXT NOT NULL,
    sujet          TEXT NOT NULL DEFAULT 'autre'
                   CHECK (sujet IN ('programme', 'tarif', 'autre')),
    message        TEXT NOT NULL,
    statut         TEXT NOT NULL DEFAULT 'nouveau'
                   CHECK (statut IN ('nouveau', 'lu', 'traite')),
    utilisateur_id INTEGER REFERENCES utilisateurs(id) ON DELETE SET NULL,  -- vide si le visiteur n'est pas connecté
    created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Résultats du calculateur IMC / besoins de la page Accueil (sauvegarde facultative, pas encore utilisée)
CREATE TABLE IF NOT EXISTS bilans (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    utilisateur_id  INTEGER REFERENCES utilisateurs(id) ON DELETE SET NULL,
    poids_kg        REAL    NOT NULL CHECK (poids_kg BETWEEN 30 AND 250),
    taille_cm       INTEGER NOT NULL CHECK (taille_cm BETWEEN 120 AND 230),
    age             INTEGER NOT NULL CHECK (age BETWEEN 15 AND 99),
    sexe            TEXT    NOT NULL CHECK (sexe IN ('femme', 'homme')),
    objectif_calcul TEXT    NOT NULL CHECK (objectif_calcul IN ('perte', 'masse', 'forme')),
    imc             REAL    NOT NULL,
    kcal            INTEGER NOT NULL,
    proteines_g     INTEGER NOT NULL,
    glucides_g      INTEGER NOT NULL,
    lipides_g       INTEGER NOT NULL,
    created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Vidéos YouTube de la page Vidéos (gérées depuis l'espace admin).
-- On ne garde que l'identifiant de la vidéo (11 caractères, ex. aqz-KE-bpKQ), jamais une adresse complète :
-- la page fabrique elle-même l'adresse d'intégration, donc on ne peut pas y glisser une adresse piégée.
CREATE TABLE IF NOT EXISTS videos (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    titre       TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    youtube_id  TEXT NOT NULL UNIQUE CHECK (length(youtube_id) = 11),
    created_by  INTEGER REFERENCES utilisateurs(id) ON DELETE SET NULL,
    created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Index : accélèrent les recherches les plus fréquentes
CREATE INDEX IF NOT EXISTS idx_messages_contact_statut   ON messages_contact (statut);
CREATE INDEX IF NOT EXISTS idx_souscriptions_utilisateur ON souscriptions (utilisateur_id);
CREATE INDEX IF NOT EXISTS idx_programmes_objectif       ON programmes (objectif_id);
