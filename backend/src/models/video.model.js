// video.model.js - accès aux vidéos YouTube (table videos).

const { getDb, estDoublon } = require('../db/database');
const { DoublonError } = require('../utils/errors');

const COLONNES = 'id, titre, description, youtube_id, created_at';

function findAll() {
    // La plus récente en premier : c'est ce qu'on veut voir sur la page Vidéos.
    return getDb().prepare(`SELECT ${COLONNES} FROM videos ORDER BY id DESC`).all().map((l) => ({ ...l }));
}

function findById(id) {
    const ligne = getDb().prepare(`SELECT ${COLONNES} FROM videos WHERE id = ?`).get(id);
    return ligne ? { ...ligne } : null;
}

/** @throws {DoublonError} si cette vidéo est déjà dans la liste */
function create({ titre, description, youtubeId, creePar }) {
    try {
        const info = getDb()
            .prepare('INSERT INTO videos (titre, description, youtube_id, created_by) VALUES (?, ?, ?, ?)')
            .run(titre, description, youtubeId, creePar);
        return findById(Number(info.lastInsertRowid));
    } catch (erreur) {
        if (estDoublon(erreur)) throw new DoublonError('youtube_id');
        throw erreur;
    }
}

/** @returns la vidéo à jour, ou null si elle n'existe pas @throws {DoublonError} */
function update(id, { titre, description, youtubeId }) {
    try {
        const info = getDb()
            .prepare('UPDATE videos SET titre = ?, description = ?, youtube_id = ? WHERE id = ?')
            .run(titre, description, youtubeId, id);
        return info.changes > 0 ? findById(id) : null;
    } catch (erreur) {
        if (estDoublon(erreur)) throw new DoublonError('youtube_id');
        throw erreur;
    }
}

function remove(id) {
    return getDb().prepare('DELETE FROM videos WHERE id = ?').run(id).changes > 0;
}

module.exports = { findAll, findById, create, update, remove };
