// programmes.routes.js
//   GET  /api/programmes        public : liste
//   GET  /api/programmes/:ref   public : détail (numéro ou slug)
//   POST /api/programmes        ADMIN seulement : ajout
//   PUT  /api/programmes/:id    ADMIN seulement : modification
//   DELETE /api/programmes/:id  ADMIN seulement : suppression
// Pour le POST, les deux « vigiles » passent avant le contrôleur : d'abord authentifier
// (tu es connecté ? sinon 401), puis exigerAdmin (tu es admin ? sinon 403).

const router = require('express').Router();
const { lister, detail, creer, modifier, supprimer } = require('../controllers/programmes.controller');
const { authentifier, exigerAdmin } = require('../middlewares/auth.middleware');
const { methodesAutorisees } = require('../middlewares/erreurs.middleware');

router.route('/programmes')
    .get(lister)
    .post(authentifier, exigerAdmin, creer)
    .all(methodesAutorisees('GET', 'POST'));

// :ref = numéro ou slug pour la lecture ; modifier et supprimer demandent le numéro (id).
router.route('/programmes/:ref')
    .get(detail)
    .put(authentifier, exigerAdmin, modifier)
    .delete(authentifier, exigerAdmin, supprimer)
    .all(methodesAutorisees('GET', 'PUT', 'DELETE'));

module.exports = router;
