// errors.js - erreur "métier" qui porte un code HTTP.
// Les contrôleurs la lancent (throw) ; app.js l'attrape et la transforme en réponse JSON.

class HttpError extends Error {
    /**
     * @param {number} status   code HTTP (400, 404, 413...)
     * @param {string} message  message lisible, renvoyé au client
     * @param {object} [errors] erreurs par champ, ex. { email: "Adresse email invalide." }
     */
    constructor(status, message, errors) {
        super(message);
        this.name = 'HttpError';
        this.status = status;
        this.errors = errors;
    }
}

module.exports = { HttpError };

/** Lancée par un « model » quand une donnée existe déjà (ex. email déjà inscrit). Le contrôleur la transforme en 409. */
class DoublonError extends Error {
    constructor(champ) {
        super(`Doublon : ${champ}`);
        this.name = 'DoublonError';
        this.champ = champ;
    }
}

module.exports.DoublonError = DoublonError;
