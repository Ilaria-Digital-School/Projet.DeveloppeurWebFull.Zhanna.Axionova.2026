// contact.controller.js - logique de la fonctionnalité « formulaire de contact ».
// Le contrôleur orchestre : il lit la requête, valide, appelle le modèle, répond.

const { validerContact } = require('../utils/validators');
const { HttpError } = require('../utils/errors');
const ContactModel = require('../models/contact.model');

/** POST /api/contact  (ouvert aux visiteurs ; si la personne est connectée, le message est rattaché à son compte) */
function creerMessage(req, res) {
    const { valide, erreurs, valeurs } = validerContact(req.body);
    if (!valide) {
        throw new HttpError(400, 'Certains champs sont invalides.', erreurs);
    }

    const message = ContactModel.create(valeurs, req.user ? req.user.id : null);

    res.status(201).json({
        success: true,
        message: 'Merci ! Ton message a bien été envoyé, un coach te répond rapidement.',
        data: { id: message.id },
    });
}

module.exports = { creerMessage };
