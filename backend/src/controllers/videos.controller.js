// videos.controller.js - liste publique des vidéos YouTube + gestion par l'administrateur.

const { validerVideo } = require('../utils/validators');
const { HttpError, DoublonError } = require('../utils/errors');
const VideoModel = require('../models/video.model');

const MESSAGE_DOUBLON = 'Cette vidéo est déjà dans la liste.';

function chargerVideo(req) {
    if (!/^\d{1,9}$/.test(req.params.id)) throw new HttpError(404, 'Vidéo introuvable.');
    const video = VideoModel.findById(Number(req.params.id));
    if (!video) throw new HttpError(404, 'Vidéo introuvable.');
    return video;
}

/** GET /api/videos   (public) */
function lister(req, res) {
    res.json({ success: true, data: { videos: VideoModel.findAll() } });
}

/** POST /api/videos   (administrateur) */
function creer(req, res) {
    const { valide, erreurs, valeurs } = validerVideo(req.body);
    if (!valide) throw new HttpError(400, 'Certains champs sont invalides.', erreurs);

    let video;
    try {
        video = VideoModel.create({
            titre: valeurs.titre, description: valeurs.description, youtubeId: valeurs.youtube_id, creePar: req.user.id,
        });
    } catch (erreur) {
        if (erreur instanceof DoublonError) throw new HttpError(409, MESSAGE_DOUBLON, { url: MESSAGE_DOUBLON });
        throw erreur;
    }
    res.status(201).json({ success: true, message: 'Vidéo ajoutée.', data: { video } });
}

/** PUT /api/videos/:id   (administrateur) */
function modifier(req, res) {
    const cible = chargerVideo(req);
    const { valide, erreurs, valeurs } = validerVideo(req.body);
    if (!valide) throw new HttpError(400, 'Certains champs sont invalides.', erreurs);

    let video;
    try {
        video = VideoModel.update(cible.id, { titre: valeurs.titre, description: valeurs.description, youtubeId: valeurs.youtube_id });
    } catch (erreur) {
        if (erreur instanceof DoublonError) throw new HttpError(409, MESSAGE_DOUBLON, { url: MESSAGE_DOUBLON });
        throw erreur;
    }
    res.json({ success: true, message: 'Vidéo modifiée.', data: { video } });
}

/** DELETE /api/videos/:id   (administrateur) */
function supprimer(req, res) {
    const cible = chargerVideo(req);
    VideoModel.remove(cible.id);
    res.json({ success: true, message: 'Vidéo supprimée.' });
}

module.exports = { lister, creer, modifier, supprimer };
