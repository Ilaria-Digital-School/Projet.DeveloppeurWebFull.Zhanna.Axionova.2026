const router = require('express').Router();
const { verifierEtat } = require('../controllers/health.controller');
const { methodesAutorisees } = require('../middlewares/erreurs.middleware');

router.route('/health').get(verifierEtat).all(methodesAutorisees('GET'));

module.exports = router;
