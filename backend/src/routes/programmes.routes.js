// programmes.routes.js
//   GET  /api/programmes        public : liste
//   GET  /api/programmes/:ref   public : détail (numéro ou slug)
//   POST /api/programmes        ADMIN seulement : ajout
// Pour le POST, les deux « vigiles » passent avant le contrôleur : d'abord authentifier
// (tu es connecté ? sinon 401), puis exigerAdmin (tu es admin ? sinon 403).

const router = require('express').Router();
const { lister, detail, creer } = require('../controllers/programmes.controller');
const { authentifier, exigerAdmin } = require('../middlewares/auth.middleware');
const { methodesAutorisees } = require('../middlewares/erreurs.middleware');

router.route('/programmes')
    .get(lister)
    .post(authentifier, exigerAdmin, creer)
    .all(methodesAutorisees('GET', 'POST'));

router.route('/programmes/:ref').get(detail).all(methodesAutorisees('GET'));

module.exports = router;
