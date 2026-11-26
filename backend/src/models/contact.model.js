// contact.model.js - accès aux messages de contact (table messages_contact).
// Le contrôleur appelle create() sans rien savoir du stockage : seul ce fichier parle à la base.

const { getDb } = require('../db/database');

/**
 * Enregistre un message de contact.
 * @param {{nom: string, email: string, sujet: string, message: string}} valeurs  données déjà validées
 * @param {number|null} utilisateurId  id de l'utilisateur connecté, ou null pour un visiteur
 * @returns {object} le message enregistré (avec son id)
 */
function create(valeurs, utilisateurId = null) {
    // Les points d'interrogation sont remplis par SQLite : jamais de texte collé dans la requête
    // (c'est ce qui empêche les « injections SQL »).
    const info = getDb()
        .prepare('INSERT INTO messages_contact (nom, email, sujet, message, utilisateur_id) VALUES (?, ?, ?, ?, ?)')
        .run(valeurs.nom, valeurs.email, valeurs.sujet, valeurs.message, utilisateurId);
    return findById(Number(info.lastInsertRowid));
}

function findById(id) {
    const ligne = getDb().prepare('SELECT * FROM messages_contact WHERE id = ?').get(id);
    return ligne ? { ...ligne } : null;
}

/** Retourne tous les messages (utilisé par les tests ; aucune route ne l'expose). */
function findAll() {
    return getDb().prepare('SELECT * FROM messages_contact ORDER BY id').all().map((l) => ({ ...l }));
}

module.exports = { create, findAll, findById };
