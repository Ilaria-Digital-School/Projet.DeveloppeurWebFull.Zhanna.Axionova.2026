// objectif.model.js - les objectifs du quiz (perte de poids, musculation, nutrition).

const { getDb } = require('../db/database');

function findAll() {
    return getDb().prepare('SELECT id, code, libelle FROM objectifs ORDER BY id').all().map((l) => ({ ...l }));
}

function findByCode(code) {
    const ligne = getDb().prepare('SELECT id, code, libelle FROM objectifs WHERE code = ?').get(code);
    return ligne ? { ...ligne } : null;
}

module.exports = { findAll, findByCode };
