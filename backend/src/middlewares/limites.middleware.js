// limites.middleware.js - limite le nombre de tentatives (protection contre les robots
// qui essaieraient des milliers de mots de passe).

const { rateLimit } = require('express-rate-limit');

/**
 * @param {number} max        nombre de requêtes autorisées par fenêtre et par adresse IP
 * @param {number} fenetreMs  durée de la fenêtre en millisecondes
 * @param {boolean} seulementEchecs  si vrai, les connexions réussies ne comptent pas
 */
function creerLimiteur({ max, fenetreMs, seulementEchecs = false }) {
    return rateLimit({
        windowMs: fenetreMs,
        limit: max,
        standardHeaders: 'draft-7',
        legacyHeaders: false,
        skipSuccessfulRequests: seulementEchecs,
        handler: (req, res) => {
            res.status(429).json({
                success: false,
                message: 'Trop de tentatives. Réessaie dans quelques minutes.',
            });
        },
    });
}

module.exports = { creerLimiteur };
