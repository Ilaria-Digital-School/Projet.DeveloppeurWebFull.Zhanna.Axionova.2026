// routes/index.js - regroupe toutes les routes de l'API (toutes commencent par /api).
// Pour ajouter une fonctionnalité : créer xxx.routes.js, puis l'ajouter ci-dessous.

const express = require('express');

/** @param {{inscription: Function, connexion: Function}} limiteurs  protections anti-robots (voir app.js) */
function creerRoutes(limiteurs) {
    const router = express.Router();
    router.use(require('./health.routes'));
    router.use(require('./contact.routes'));
    router.use(require('./objectifs.routes'));
    router.use(require('./programmes.routes'));
    router.use(require('./videos.routes'));
    router.use('/auth', require('./auth.routes')(limiteurs));
    router.use('/admin', require('./admin.routes'));
    return router;
}

module.exports = { creerRoutes };
