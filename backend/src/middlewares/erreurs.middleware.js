// erreurs.middleware.js - dernier filet de sécurité : toute erreur finit ici et devient une réponse JSON.

const { HttpError } = require('../utils/errors');

/** Aucune route ne correspond : 404. */
function routeIntrouvable(req, res, next) {
    next(new HttpError(404, 'Route introuvable.'));
}

/** Méthode non prévue sur une route qui existe : 405 + liste des méthodes permises. */
function methodesAutorisees(...methodes) {
    return (req, res, next) => {
        res.set('Allow', methodes.join(', '));
        next(new HttpError(405, 'Méthode non autorisée.'));
    };
}

// Express 5 attend exactement 4 paramètres pour reconnaître un gestionnaire d'erreurs.
// eslint-disable-next-line no-unused-vars
function gestionErreurs(erreur, req, res, next) {
    if (res.headersSent) return res.end();

    let status = null;
    let message = null;
    let errors;

    if (erreur instanceof HttpError) {
        ({ status, message, errors } = erreur);
    } else if (erreur.type === 'entity.too.large') {
        status = 413; message = 'Message trop volumineux.';
    } else if (erreur.type === 'entity.parse.failed') {
        status = 400; message = 'JSON invalide.';
    } else if (erreur.type === 'encoding.unsupported' || erreur.type === 'charset.unsupported') {
        status = 415; message = 'Encodage non pris en charge.';
    }

    if (status) {
        const corps = { success: false, message };
        if (errors) corps.errors = errors;
        return res.status(status).json(corps);
    }

    // Erreur inattendue : on la garde pour nous (console), on ne montre aucun détail au client.
    console.error('Erreur inattendue :', erreur);
    res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
}

module.exports = { routeIntrouvable, methodesAutorisees, gestionErreurs };
