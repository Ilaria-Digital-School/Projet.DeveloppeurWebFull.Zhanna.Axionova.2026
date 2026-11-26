// objectifs.controller.js - liste des objectifs (sert aux menus déroulants).

const ObjectifModel = require('../models/objectif.model');

/** GET /api/objectifs */
function lister(req, res) {
    res.json({ success: true, data: { objectifs: ObjectifModel.findAll() } });
}

module.exports = { lister };
