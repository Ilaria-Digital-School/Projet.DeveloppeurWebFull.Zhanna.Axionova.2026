// user.model.js - accès aux comptes utilisateurs (table utilisateurs).

const { getDb, estDoublon } = require('../db/database');
const { DoublonError } = require('../utils/errors');

const COLONNES = `u.id, u.prenom, u.email, u.role, u.created_at, u.mot_de_passe_hash,
                  o.code AS objectif_code, o.libelle AS objectif_libelle`;
const SELECT = `SELECT ${COLONNES} FROM utilisateurs u LEFT JOIN objectifs o ON o.id = u.objectif_id`;

/**
 * Crée un compte. Le rôle est TOUJOURS « client » ici : un administrateur ne se crée
 * jamais par l'inscription publique (voir scripts/create-admin.js).
 * @throws {DoublonError} si l'email est déjà utilisé
 */
function create({ prenom, email, motDePasseHash, objectifId = null, role = 'client' }) {
    try {
        const info = getDb()
            .prepare('INSERT INTO utilisateurs (prenom, email, mot_de_passe_hash, role, objectif_id) VALUES (?, ?, ?, ?, ?)')
            .run(prenom, email, motDePasseHash, role, objectifId);
        return findById(Number(info.lastInsertRowid));
    } catch (erreur) {
        if (estDoublon(erreur)) throw new DoublonError('email');
        throw erreur;
    }
}

/** Retourne l'utilisateur (avec son empreinte de mot de passe : ne jamais l'envoyer au client). */
function findByEmail(email) {
    const ligne = getDb().prepare(`${SELECT} WHERE u.email = ?`).get(email);
    return ligne ? { ...ligne } : null;
}

function findById(id) {
    const ligne = getDb().prepare(`${SELECT} WHERE u.id = ?`).get(id);
    return ligne ? { ...ligne } : null;
}

/** Version sans danger d'un utilisateur : celle qu'on a le droit d'envoyer au navigateur. */
function versPublic(u) {
    return {
        id: u.id,
        prenom: u.prenom,
        email: u.email,
        role: u.role,
        objectif: u.objectif_code ? { code: u.objectif_code, libelle: u.objectif_libelle } : null,
        created_at: u.created_at,
    };
}

/** Passe un compte existant en administrateur (utilisé par le script create-admin). */
function definirRole(id, role) {
    getDb().prepare('UPDATE utilisateurs SET role = ? WHERE id = ?').run(role, id);
}

/** Tous les comptes, les plus anciens d'abord (pour le tableau de bord admin). */
function findAll() {
    return getDb().prepare(`${SELECT} ORDER BY u.id`).all().map((l) => ({ ...l }));
}

/**
 * Modifie un compte. Le mot de passe (empreinte) n'est changé que si `motDePasseHash` est fourni.
 * @throws {DoublonError} si le nouvel email est déjà pris
 */
function update(id, { prenom, email, role, objectifId = null, motDePasseHash }) {
    try {
        if (motDePasseHash) {
            getDb()
                .prepare('UPDATE utilisateurs SET prenom = ?, email = ?, role = ?, objectif_id = ?, mot_de_passe_hash = ? WHERE id = ?')
                .run(prenom, email, role, objectifId, motDePasseHash, id);
        } else {
            getDb()
                .prepare('UPDATE utilisateurs SET prenom = ?, email = ?, role = ?, objectif_id = ? WHERE id = ?')
                .run(prenom, email, role, objectifId, id);
        }
    } catch (erreur) {
        if (estDoublon(erreur)) throw new DoublonError('email');
        throw erreur;
    }
    return findById(id);
}

/** Supprime un compte. Retourne true si un compte a été supprimé. */
function remove(id) {
    return getDb().prepare('DELETE FROM utilisateurs WHERE id = ?').run(id).changes > 0;
}

module.exports = { create, findByEmail, findById, findAll, update, remove, versPublic, definirRole };
