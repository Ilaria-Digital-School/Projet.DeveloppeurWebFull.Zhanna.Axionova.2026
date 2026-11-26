// database.js - ouvre la base de données SQLite et prépare les tables.
//
// SQLite = une vraie base de données qui vit dans UN SEUL FICHIER (data/power.db),
// sans serveur à installer. Elle est fournie avec Node.js (module « node:sqlite »,
// Node 22.13 ou plus récent). Node affiche un avertissement « ExperimentalWarning » :
// c'est normal, ça veut juste dire que ce module est encore jeune.
//
// Au premier appel, ce fichier :
//   1. ouvre (ou crée) la base,
//   2. exécute database/schema.sql (crée les tables qui manquent),
//   3. exécute database/seed.sql (ajoute les données de départ qui manquent).
// Seuls les « models » (dossier src/models) ont le droit d'utiliser la base.

const fs = require('node:fs');
const path = require('node:path');
const config = require('../config');

let base = null;

function chargerSqlite() {
    try {
        return require('node:sqlite');
    } catch {
        throw new Error(
            `Cette version de Node.js (${process.version}) ne contient pas la base SQLite intégrée. ` +
            'Installe Node.js 22.13 ou plus récent : https://nodejs.org'
        );
    }
}

function ouvrir(fichier) {
    const { DatabaseSync } = chargerSqlite();
    if (fichier !== ':memory:') {
        fs.mkdirSync(path.dirname(fichier), { recursive: true });
    }
    const db = new DatabaseSync(fichier);
    // Sans cette ligne, SQLite ignorerait les liens entre tables (clés étrangères).
    db.exec('PRAGMA foreign_keys = ON');
    if (fichier !== ':memory:') db.exec('PRAGMA journal_mode = WAL');

    const dossierSql = path.join(__dirname, '..', '..', 'database');
    db.exec(fs.readFileSync(path.join(dossierSql, 'schema.sql'), 'utf8'));
    db.exec(fs.readFileSync(path.join(dossierSql, 'seed.sql'), 'utf8'));
    return db;
}

/** Retourne la base (ouverte au premier appel). */
function getDb() {
    if (!base) base = ouvrir(config.dbFile);
    return base;
}

/** Ferme la base (utilisé à l'arrêt du serveur et dans les tests). */
function fermer() {
    if (base) {
        base.close();
        base = null;
    }
}

/** Vrai si l'erreur vient d'une règle d'unicité (ex. email déjà inscrit). */
function estDoublon(erreur) {
    return /UNIQUE constraint failed/i.test(String(erreur && erreur.message));
}

module.exports = { getDb, fermer, estDoublon };
