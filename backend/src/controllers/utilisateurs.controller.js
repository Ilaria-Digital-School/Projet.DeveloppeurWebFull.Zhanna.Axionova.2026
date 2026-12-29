// utilisateurs.controller.js - gestion des comptes par l'administrateur (consulter, ajouter, modifier, supprimer).
// Toutes ces routes sont derrière les deux vigiles (authentifier + exigerAdmin) : voir routes/admin.routes.js.
//
// Deux règles de prudence, appliquées ICI (côté serveur, donc impossibles à contourner) :
//   - un administrateur ne peut pas supprimer son propre compte ;
//   - un administrateur ne peut pas se retirer à lui-même le rôle admin.
// Conséquence : il reste toujours au moins un administrateur (celui qui est connecté).

const { validerUtilisateurAdmin } = require('../utils/validators');
const { HttpError, DoublonError } = require('../utils/errors');
const { hacher } = require('../utils/password');
const UserModel = require('../models/user.model');
const ObjectifModel = require('../models/objectif.model');

const MESSAGE_DOUBLON = 'Un compte existe déjà avec cet email.';

/** Lit :id dans l'adresse (un entier seulement) et retrouve le compte, sinon 404. */
function chargerUtilisateur(req) {
    if (!/^\d{1,9}$/.test(req.params.id)) throw new HttpError(404, 'Utilisateur introuvable.');
    const utilisateur = UserModel.findById(Number(req.params.id));
    if (!utilisateur) throw new HttpError(404, 'Utilisateur introuvable.');
    return utilisateur;
}

function trouverObjectifId(code) {
    if (!code) return null;
    const objectif = ObjectifModel.findByCode(code);
    if (!objectif) throw new HttpError(400, 'Certains champs sont invalides.', { objectif: 'Objectif inconnu.' });
    return objectif.id;
}

/** GET /api/admin/utilisateurs */
function lister(req, res) {
    const utilisateurs = UserModel.findAll().map(UserModel.versPublic);
    res.json({ success: true, data: { utilisateurs } });
}

/** GET /api/admin/utilisateurs/:id */
function detail(req, res) {
    res.json({ success: true, data: { utilisateur: UserModel.versPublic(chargerUtilisateur(req)) } });
}

/** POST /api/admin/utilisateurs */
async function creer(req, res) {
    const { valide, erreurs, valeurs } = validerUtilisateurAdmin(req.body, { creation: true });
    if (!valide) throw new HttpError(400, 'Certains champs sont invalides.', erreurs);

    const objectifId = trouverObjectifId(valeurs.objectif);
    const motDePasseHash = await hacher(valeurs.motdepasse);

    let utilisateur;
    try {
        utilisateur = UserModel.create({
            prenom: valeurs.prenom, email: valeurs.email, motDePasseHash, objectifId, role: valeurs.role,
        });
    } catch (erreur) {
        if (erreur instanceof DoublonError) throw new HttpError(409, MESSAGE_DOUBLON, { email: MESSAGE_DOUBLON });
        throw erreur;
    }
    res.status(201).json({ success: true, message: 'Utilisateur ajouté.', data: { utilisateur: UserModel.versPublic(utilisateur) } });
}

/** PUT /api/admin/utilisateurs/:id */
async function modifier(req, res) {
    const cible = chargerUtilisateur(req);
    const { valide, erreurs, valeurs } = validerUtilisateurAdmin(req.body, { creation: false });
    if (!valide) throw new HttpError(400, 'Certains champs sont invalides.', erreurs);

    if (cible.id === req.user.id && valeurs.role !== 'admin') {
        throw new HttpError(409, 'Tu ne peux pas retirer ton propre rôle administrateur.', {
            role: 'Tu ne peux pas retirer ton propre rôle administrateur.',
        });
    }

    const objectifId = trouverObjectifId(valeurs.objectif);
    const motDePasseHash = valeurs.motdepasse ? await hacher(valeurs.motdepasse) : undefined;

    let utilisateur;
    try {
        utilisateur = UserModel.update(cible.id, {
            prenom: valeurs.prenom, email: valeurs.email, role: valeurs.role, objectifId, motDePasseHash,
        });
    } catch (erreur) {
        if (erreur instanceof DoublonError) throw new HttpError(409, MESSAGE_DOUBLON, { email: MESSAGE_DOUBLON });
        throw erreur;
    }
    res.json({ success: true, message: 'Utilisateur modifié.', data: { utilisateur: UserModel.versPublic(utilisateur) } });
}

/** DELETE /api/admin/utilisateurs/:id */
function supprimer(req, res) {
    const cible = chargerUtilisateur(req);
    if (cible.id === req.user.id) {
        throw new HttpError(409, 'Tu ne peux pas supprimer ton propre compte.');
    }
    UserModel.remove(cible.id);
    res.json({ success: true, message: 'Utilisateur supprimé.' });
}

module.exports = { lister, detail, creer, modifier, supprimer };
