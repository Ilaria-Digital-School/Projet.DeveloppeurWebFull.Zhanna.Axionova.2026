// auth.routes.js
//   POST /api/auth/register   créer un compte
//   POST /api/auth/login      se connecter
//   GET  /api/auth/me         qui suis-je ? (protégée : jeton obligatoire)

const express = require('express');
const { inscription, connexion, moi } = require('../controllers/auth.controller');
const { authentifier } = require('../middlewares/auth.middleware');
const { methodesAutorisees } = require('../middlewares/erreurs.middleware');

module.exports = function creerAuthRoutes(limiteurs) {
    const router = express.Router();
    router.route('/register').post(limiteurs.inscription, inscription).all(methodesAutorisees('POST'));
    router.route('/login').post(limiteurs.connexion, connexion).all(methodesAutorisees('POST'));
    router.route('/me').get(authentifier, moi).all(methodesAutorisees('GET'));
    return router;
};
