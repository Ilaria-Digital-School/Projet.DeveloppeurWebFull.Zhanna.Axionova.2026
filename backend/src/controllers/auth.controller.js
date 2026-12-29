// auth.controller.js - inscription, connexion et « qui suis-je ».

const { validerInscription, validerConnexion } = require("../utils/validators");
const { HttpError, DoublonError } = require("../utils/errors");
const { hacher, verifier, verifierBidon } = require("../utils/password");
const { signer } = require("../utils/token");
const UserModel = require("../models/user.model");
const ObjectifModel = require("../models/objectif.model");

const MESSAGE_IDENTIFIANTS = "Email ou mot de passe incorrect.";

/** POST /api/auth/register */
async function inscription(req, res) {
  console.log("req.body");
  const { valide, erreurs, valeurs } = validerInscription(req.body);
  if (!valide)
    throw new HttpError(400, "Certains champs sont invalides.", erreurs);

  let objectifId = null;
  if (valeurs.objectif) {
    const objectif = ObjectifModel.findByCode(valeurs.objectif);
    if (!objectif)
      throw new HttpError(400, "Certains champs sont invalides.", {
        objectif: "Objectif inconnu.",
      });
    objectifId = objectif.id;
  }

  const motDePasseHash = await hacher(valeurs.motdepasse);

  let utilisateur;

  try {
    utilisateur = UserModel.create({
      prenom: valeurs.prenom,
      email: valeurs.email,
      motDePasseHash,
      objectifId,
    });
    console.log(utilisateur);
  } catch (erreur) {
    if (erreur instanceof DoublonError) {
      throw new HttpError(409, "Un compte existe déjà avec cet email.", {
        email: "Un compte existe déjà avec cet email.",
      });
    }
    throw erreur;
  }

  res.status(201).json({
    success: true,
    message: "Compte créé, bienvenue !",
    data: {
      token: signer(utilisateur),
      user: UserModel.versPublic(utilisateur),
    },
  });
}

/** POST /api/auth/login */
async function connexion(req, res) {
  const { valide, erreurs, valeurs } = validerConnexion(req.body);
  if (!valide)
    throw new HttpError(400, "Certains champs sont invalides.", erreurs);

  // Mot de passe trop long pour bcrypt : aucun compte ne peut en avoir un, donc refus générique.
  const tropLong = Buffer.byteLength(valeurs.motdepasse, "utf8") > 72;
  const utilisateur = UserModel.findByEmail(valeurs.email);

  let ok = false;
  if (utilisateur && !tropLong) {
    ok = await verifier(valeurs.motdepasse, utilisateur.mot_de_passe_hash);
  } else {
    await verifierBidon(valeurs.motdepasse.slice(0, 72));
  }

  // Même message dans tous les cas d'échec : on ne dit pas si c'est l'email ou le mot de passe qui est faux.
  if (!ok) throw new HttpError(401, MESSAGE_IDENTIFIANTS);

  res.json({
    success: true,
    message: `Content de te revoir, ${utilisateur.prenom} !`,
    data: {
      token: signer(utilisateur),
      user: UserModel.versPublic(utilisateur),
    },
  });
}

/** GET /api/auth/me  (route protégée) */
function moi(req, res) {
  res.json({ success: true, data: { user: UserModel.versPublic(req.user) } });
}

module.exports = { inscription, connexion, moi };
