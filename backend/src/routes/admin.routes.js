// admin.routes.js - gestion des utilisateurs (réservée aux administrateurs).
//   GET    /api/admin/utilisateurs        liste
//   POST   /api/admin/utilisateurs        ajouter
//   GET    /api/admin/utilisateurs/:id    consulter un compte
//   PUT    /api/admin/utilisateurs/:id    modifier
//   DELETE /api/admin/utilisateurs/:id    supprimer
// Les deux vigiles sont placés UNE FOIS pour toutes les routes de ce fichier.

const router = require('express').Router();
const { lister, detail, creer, modifier, supprimer } = require('../controllers/utilisateurs.controller');
const { authentifier, exigerAdmin } = require('../middlewares/auth.middleware');
const { methodesAutorisees } = require('../middlewares/erreurs.middleware');

router.use(authentifier, exigerAdmin);

router.route('/utilisateurs')
    .get(lister)
    .post(creer)
    .all(methodesAutorisees('GET', 'POST'));

router.route('/utilisateurs/:id')
    .get(detail)
    .put(modifier)
    .delete(supprimer)
    .all(methodesAutorisees('GET', 'PUT', 'DELETE'));

module.exports = router;
