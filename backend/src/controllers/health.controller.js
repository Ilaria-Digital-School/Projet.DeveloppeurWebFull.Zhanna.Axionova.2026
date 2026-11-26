// health.controller.js - route de contrôle : permet de vérifier que le serveur tourne.

/** GET /api/health */
function verifierEtat(req, res) {
    res.json({ status: 'ok' });
}

module.exports = { verifierEtat };
