// json.middleware.js - lecture et contrôle du corps des requêtes JSON.

const express = require('express');
const config = require('../config');
const { HttpError } = require('../utils/errors');

const AVEC_CORPS = ['POST', 'PUT', 'PATCH'];

/** Refuse (415) tout envoi qui n'est pas annoncé comme du JSON. */
function exigerJson(req, res, next) {
    if (AVEC_CORPS.includes(req.method) && !req.is('application/json')) {
        throw new HttpError(415, 'Les données doivent être envoyées en JSON (Content-Type: application/json).');
    }
    next();
}

/** Après la lecture : le corps doit être un objet { ... } (pas un tableau, pas « null »). */
function exigerObjet(req, res, next) {
    if (AVEC_CORPS.includes(req.method)) {
        const corps = req.body;
        if (corps === undefined || corps === null || typeof corps !== 'object' || Array.isArray(corps)) {
            throw new HttpError(400, 'Le corps de la requête doit être un objet JSON.');
        }
    }
    next();
}

/** À brancher dans l'ordre : exigerJson -> lireJson -> exigerObjet. */
const lireJson = express.json({ limit: config.maxBody, strict: true });

module.exports = [exigerJson, lireJson, exigerObjet];
