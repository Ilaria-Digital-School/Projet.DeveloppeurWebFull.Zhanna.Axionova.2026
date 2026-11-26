// auth.middleware.js - les « vigiles » placés devant les routes protégées.
// Un middleware est une fonction qui s'exécute AVANT le contrôleur : elle laisse passer
// la requête (next()) ou l'arrête avec une erreur.
//
//   authentifier     : exige une connexion valide (sinon 401)
//   authentifierSiPresent : identifie l'utilisateur s'il est connecté, mais laisse passer les visiteurs
//   exigerAdmin      : à placer APRÈS authentifier ; refuse (403) ceux qui ne sont pas administrateurs

const { HttpError } = require('../utils/errors');
const { verifier } = require('../utils/token');
const UserModel = require('../models/user.model');

/** Lit l'en-tête « Authorization: Bearer <jeton> ». Retourne le jeton ou null. */
function lireJeton(req) {
    const entete = req.get('Authorization') || '';
    const morceaux = entete.split(' ');
    if (morceaux.length === 2 && /^Bearer$/i.test(morceaux[0]) && morceaux[1]) return morceaux[1];
    return null;
}

function identifier(token) {
    let contenu;
    try {
        contenu = verifier(token);
    } catch (erreur) {
        if (erreur.name === 'TokenExpiredError') {
            throw new HttpError(401, 'Ta session a expiré, reconnecte-toi.');
        }
        throw new HttpError(401, 'Session invalide, reconnecte-toi.');
    }
    // On relit l'utilisateur dans la base : si son compte a disparu ou si son rôle a changé,
    // c'est la base qui fait foi, pas ce que le jeton affirmait.
    const utilisateur = UserModel.findById(contenu.id);
    if (!utilisateur) throw new HttpError(401, 'Session invalide, reconnecte-toi.');
    return utilisateur;
}

function authentifier(req, res, next) {
    const token = lireJeton(req);
    if (!token) throw new HttpError(401, 'Connexion requise.');
    req.user = identifier(token);
    next();
}

function authentifierSiPresent(req, res, next) {
    const token = lireJeton(req);
    if (token) req.user = identifier(token);
    next();
}

function exigerAdmin(req, res, next) {
    if (!req.user || req.user.role !== 'admin') {
        throw new HttpError(403, 'Accès réservé aux administrateurs.');
    }
    next();
}

module.exports = { authentifier, authentifierSiPresent, exigerAdmin };
