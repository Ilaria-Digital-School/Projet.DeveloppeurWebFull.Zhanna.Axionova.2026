// programmes.controller.js - liste, détail et ajout (admin) des programmes.

const { validerProgramme, creerSlug } = require('../utils/validators');
const { HttpError, DoublonError } = require('../utils/errors');
const ProgrammeModel = require('../models/programme.model');
const ObjectifModel = require('../models/objectif.model');

const REGEX_CODE = /^[a-z_]{1,50}$/;

/** GET /api/programmes   (public, filtre facultatif : ?objectif=nutrition) */
function lister(req, res) {
    const { objectif } = req.query;
    if (objectif !== undefined && (typeof objectif !== 'string' || !REGEX_CODE.test(objectif))) {
        throw new HttpError(400, 'Objectif invalide.');
    }
    const programmes = ProgrammeModel.findAll({ objectifCode: objectif });
    res.json({ success: true, data: { programmes } });
}

/** GET /api/programmes/:ref   (ref = numéro, ex. 2, ou slug, ex. prise-de-masse) */
function detail(req, res) {
    const { ref } = req.params;
    let programme = null;
    if (/^\d{1,9}$/.test(ref)) {
        programme = ProgrammeModel.findById(Number(ref));
    } else if (/^[a-z0-9-]{1,80}$/.test(ref)) {
        programme = ProgrammeModel.findBySlug(ref);
    }
    if (!programme) throw new HttpError(404, 'Programme introuvable.');
    res.json({ success: true, data: { programme } });
}

/** POST /api/programmes   (réservé aux administrateurs : voir la route) */
function creer(req, res) {
    const { valide, erreurs, valeurs } = validerProgramme(req.body);
    if (!valide) throw new HttpError(400, 'Certains champs sont invalides.', erreurs);

    const objectif = ObjectifModel.findByCode(valeurs.objectif);
    if (!objectif) throw new HttpError(400, 'Certains champs sont invalides.', { objectif: 'Objectif inconnu.' });

    let programme;
    try {
        programme = ProgrammeModel.create({
            slug: creerSlug(valeurs.titre),
            titre: valeurs.titre,
            description: valeurs.description,
            contenu: valeurs.contenu,
            image: valeurs.image,
            dureeSemaines: valeurs.duree_semaines,
            niveau: valeurs.niveau,
            objectifId: objectif.id,
            creePar: req.user.id,
        });
    } catch (erreur) {
        if (erreur instanceof DoublonError) {
            throw new HttpError(409, 'Un programme avec ce titre existe déjà.', { titre: 'Un programme avec ce titre existe déjà.' });
        }
        throw erreur;
    }

    res.status(201).json({ success: true, message: 'Programme ajouté.', data: { programme } });
}

module.exports = { lister, detail, creer };
