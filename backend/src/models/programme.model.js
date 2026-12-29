// programme.model.js - accès aux programmes d'entraînement (table programmes).

const { getDb, estDoublon } = require('../db/database');
const { DoublonError } = require('../utils/errors');

const SELECT = `
    SELECT p.id, p.slug, p.titre, p.description, p.contenu, p.image,
           p.duree_semaines, p.niveau, p.created_at,
           o.code AS objectif_code, o.libelle AS objectif_libelle
    FROM programmes p
    JOIN objectifs o ON o.id = p.objectif_id`;

/** Transforme une ligne de la base en objet pour l'API. `contenu` n'est donné que pour le détail. */
function formater(ligne, avecContenu) {
    const programme = {
        id: ligne.id,
        slug: ligne.slug,
        titre: ligne.titre,
        description: ligne.description,
        image: ligne.image,
        duree_semaines: ligne.duree_semaines,
        niveau: ligne.niveau,
        objectif: { code: ligne.objectif_code, libelle: ligne.objectif_libelle },
        created_at: ligne.created_at,
    };
    if (avecContenu) programme.contenu = ligne.contenu;
    return programme;
}

/** Liste des programmes (les plus anciens d'abord), éventuellement filtrée par objectif. */
function findAll({ objectifCode } = {}) {
    const db = getDb();
    const lignes = objectifCode
        ? db.prepare(`${SELECT} WHERE o.code = ? ORDER BY p.id`).all(objectifCode)
        : db.prepare(`${SELECT} ORDER BY p.id`).all();
    return lignes.map((l) => formater(l, false));
}

function findById(id) {
    const ligne = getDb().prepare(`${SELECT} WHERE p.id = ?`).get(id);
    return ligne ? formater(ligne, true) : null;
}

function findBySlug(slug) {
    const ligne = getDb().prepare(`${SELECT} WHERE p.slug = ?`).get(slug);
    return ligne ? formater(ligne, true) : null;
}

/**
 * Ajoute un programme.
 * @throws {DoublonError} si le slug existe déjà
 */
function create({ slug, titre, description, contenu, image, dureeSemaines, niveau, objectifId, creePar }) {
    try {
        const info = getDb()
            .prepare(`INSERT INTO programmes (slug, titre, description, contenu, image, duree_semaines, niveau, objectif_id, created_by)
                      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
            .run(slug, titre, description, contenu, image, dureeSemaines, niveau, objectifId, creePar);
        return findById(Number(info.lastInsertRowid));
    } catch (erreur) {
        if (estDoublon(erreur)) throw new DoublonError('slug');
        throw erreur;
    }
}

/**
 * Modifie un programme. Son adresse (slug) ne change pas : les liens déjà partagés continuent de marcher.
 * Retourne le programme à jour, ou null s'il n'existe pas.
 */
function update(id, { titre, description, contenu, image, dureeSemaines, niveau, objectifId }) {
    const info = getDb()
        .prepare(`UPDATE programmes SET titre = ?, description = ?, contenu = ?, image = ?,
                  duree_semaines = ?, niveau = ?, objectif_id = ? WHERE id = ?`)
        .run(titre, description, contenu, image, dureeSemaines, niveau, objectifId, id);
    return info.changes > 0 ? findById(id) : null;
}

/** Supprime un programme. Retourne true si un programme a été supprimé. */
function remove(id) {
    return getDb().prepare('DELETE FROM programmes WHERE id = ?').run(id).changes > 0;
}

/** Vrai si un AUTRE programme (id différent) utilise déjà cette adresse. */
function slugPrisParUnAutre(slug, id) {
    return Boolean(getDb().prepare('SELECT 1 FROM programmes WHERE slug = ? AND id <> ?').get(slug, id));
}

module.exports = { findAll, findById, findBySlug, create, update, remove, slugPrisParUnAutre };
