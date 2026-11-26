// contact.routes.js - routes de la fonctionnalité « contact ».
// Une route = une méthode HTTP + un chemin + la fonction (contrôleur) qui le traite.

const router = require('express').Router();
const { creerMessage } = require('../controllers/contact.controller');
const { authentifierSiPresent } = require('../middlewares/auth.middleware');
const { methodesAutorisees } = require('../middlewares/erreurs.middleware');

router.route('/contact').post(authentifierSiPresent, creerMessage).all(methodesAutorisees('POST'));

module.exports = router;
