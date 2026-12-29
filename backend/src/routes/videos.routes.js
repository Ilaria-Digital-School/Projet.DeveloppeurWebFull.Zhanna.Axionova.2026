// videos.routes.js
//   GET    /api/videos        public : liste (page Vidéos)
//   POST   /api/videos        ADMIN : ajouter
//   PUT    /api/videos/:id    ADMIN : modifier
//   DELETE /api/videos/:id    ADMIN : supprimer

const router = require('express').Router();
const { lister, creer, modifier, supprimer } = require('../controllers/videos.controller');
const { authentifier, exigerAdmin } = require('../middlewares/auth.middleware');
const { methodesAutorisees } = require('../middlewares/erreurs.middleware');

router.route('/videos')
    .get(lister)
    .post(authentifier, exigerAdmin, creer)
    .all(methodesAutorisees('GET', 'POST'));

router.route('/videos/:id')
    .put(authentifier, exigerAdmin, modifier)
    .delete(authentifier, exigerAdmin, supprimer)
    .all(methodesAutorisees('PUT', 'DELETE'));

module.exports = router;
