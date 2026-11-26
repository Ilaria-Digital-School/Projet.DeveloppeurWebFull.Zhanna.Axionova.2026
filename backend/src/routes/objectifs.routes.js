const router = require('express').Router();
const { lister } = require('../controllers/objectifs.controller');
const { methodesAutorisees } = require('../middlewares/erreurs.middleware');

router.route('/objectifs').get(lister).all(methodesAutorisees('GET'));

module.exports = router;
