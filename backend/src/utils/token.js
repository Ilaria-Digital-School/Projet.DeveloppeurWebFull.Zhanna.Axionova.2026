// token.js - jetons de connexion JWT (JSON Web Token).
//
// Un JWT est un petit texte en 3 parties séparées par des points : en-tête.contenu.signature.
//   - le contenu dit qui est connecté (id) et jusqu'à quand le jeton est valable ;
//   - la signature est calculée avec la clé secrète du serveur (JWT_SECRET).
// Le navigateur renvoie ce jeton à chaque requête ; le serveur recalcule la signature :
// si quelqu'un a modifié le contenu (ex. « role: admin »), la signature ne correspond plus
// et le jeton est refusé. Le contenu n'est PAS secret (il est seulement lisible, pas modifiable) :
// on n'y met donc jamais de mot de passe.

const jwt = require('jsonwebtoken');
const config = require('../config');

const ALGORITHME = 'HS256';

/** Fabrique un jeton pour cet utilisateur. */
function signer(utilisateur) {
    return jwt.sign({ sub: String(utilisateur.id) }, config.jwtSecret, {
        algorithm: ALGORITHME,
        expiresIn: config.jwtExpiresIn,
    });
}

/**
 * Vérifie un jeton.
 * @returns {{id: number}}
 * @throws erreur de jsonwebtoken (TokenExpiredError, JsonWebTokenError) si le jeton est expiré ou falsifié
 */
function verifier(token) {
    // On impose l'algorithme : sans ça, un pirate pourrait proposer un jeton « sans signature ».
    const contenu = jwt.verify(token, config.jwtSecret, { algorithms: [ALGORITHME] });
    return { id: Number(contenu.sub) };
}

module.exports = { signer, verifier };
