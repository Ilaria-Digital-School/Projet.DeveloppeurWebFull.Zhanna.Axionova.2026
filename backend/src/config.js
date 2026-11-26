// config.js - réglages du serveur, lus depuis les variables d'environnement.
// Chaque valeur a une valeur par défaut : le projet démarre sans configuration.
//
//   PORT             port d'écoute                                   (défaut : 3000)
//   CORS_ORIGIN      origine autorisée à appeler l'API               (défaut : * = toutes, pratique en développement)
//   DB_FILE          fichier de la base SQLite                       (défaut : backend/data/power.db)
//   JWT_SECRET       clé secrète qui signe les jetons de connexion   (OBLIGATOIRE en production, 32 caractères minimum)
//   JWT_EXPIRES_IN   durée de vie d'une connexion                    (défaut : 2h)
//   BCRYPT_ROUNDS    « coût » du hachage des mots de passe           (défaut : 12)
//   AUTH_RATE_MAX    tentatives de connexion/inscription par 15 min  (défaut : 10)
//   SERVE_FRONTEND   "false" pour ne pas servir le site HTML         (défaut : servi)
//   LOG_REQUESTS     "false" pour désactiver les logs                (défaut : activés)
//   NODE_ENV         "production" active les contrôles stricts

const path = require('node:path');
const crypto = require('node:crypto');

const production = process.env.NODE_ENV === 'production';

// La clé secrète ne doit JAMAIS être écrite dans le code (sinon tout le monde peut fabriquer de faux jetons).
let jwtSecret = process.env.JWT_SECRET;
let jwtSecretTemporaire = false;
if (!jwtSecret) {
    if (production) {
        throw new Error('JWT_SECRET est obligatoire en production (32 caractères minimum).');
    }
    // En développement : clé aléatoire créée à chaque démarrage (les connexions sont alors perdues au redémarrage).
    jwtSecret = crypto.randomBytes(32).toString('hex');
    jwtSecretTemporaire = true;
} else if (jwtSecret.length < 32 && production) {
    throw new Error('JWT_SECRET est trop court : 32 caractères minimum.');
}

module.exports = {
    production,
    port: Number(process.env.PORT) || 3000,
    corsOrigin: process.env.CORS_ORIGIN || '*',
    dbFile: process.env.DB_FILE || path.join(__dirname, '..', 'data', 'power.db'),
    jwtSecret,
    jwtSecretTemporaire,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '2h',
    bcryptRounds: Number(process.env.BCRYPT_ROUNDS) || 12,
    authRateMax: Number(process.env.AUTH_RATE_MAX) || 10,
    authRateWindowMs: 15 * 60 * 1000,
    serveFrontend: process.env.SERVE_FRONTEND !== 'false',
    frontendDir: path.join(__dirname, '..', '..'),
    // Taille maximale d'un corps de requête : un formulaire n'a pas besoin de plus.
    maxBody: '10kb',
    logRequests: process.env.LOG_REQUESTS !== 'false',
};
