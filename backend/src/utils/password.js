// password.js - hachage des mots de passe avec bcrypt.
//
// On ne stocke JAMAIS un mot de passe : on stocke son « empreinte » (hash). C'est une
// transformation à sens unique : à partir de l'empreinte, impossible de retrouver le mot de passe.
// Pour vérifier une connexion, on calcule l'empreinte du mot de passe tapé et on la compare.
//
// bcrypt ajoute tout seul un « sel » aléatoire : deux personnes avec le même mot de passe
// auront deux empreintes différentes. Et il est volontairement LENT (réglé par « bcryptRounds »)
// pour qu'un pirate qui volerait la base ne puisse pas tester des milliards de mots de passe.

const bcrypt = require('bcrypt');
const config = require('../config');

/** Calcule l'empreinte d'un mot de passe (à stocker dans la base). */
function hacher(motDePasse) {
    return bcrypt.hash(motDePasse, config.bcryptRounds);
}

/** Vrai si le mot de passe correspond à l'empreinte. */
function verifier(motDePasse, empreinte) {
    return bcrypt.compare(motDePasse, empreinte);
}

// Empreinte « bidon » : sert à faire le même travail (aussi long) quand l'email n'existe pas,
// pour qu'un pirate ne puisse pas deviner quels emails ont un compte en mesurant le temps de réponse.
let empreinteBidon = null;
async function verifierBidon(motDePasse) {
    if (!empreinteBidon) empreinteBidon = await hacher('mot-de-passe-qui-nexiste-pas');
    await bcrypt.compare(motDePasse, empreinteBidon);
}

module.exports = { hacher, verifier, verifierBidon };
