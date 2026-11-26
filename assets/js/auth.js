// auth.js - connexion de l'utilisateur côté navigateur (jeton JWT) + menu qui s'adapte.
// Chargé après config.js sur toutes les pages qui parlent à l'API.
//
// Principe : quand on se connecte, le serveur renvoie un « jeton » (JWT). On le garde dans
// le localStorage du navigateur et on le joint à chaque requête qui en a besoin
// (en-tête « Authorization: Bearer <jeton> »). Se déconnecter = oublier le jeton.
//
// Ce que le navigateur sait (prénom, rôle) ne sert QU'À l'affichage (afficher ou cacher un lien).
// La vraie protection est dans le serveur : même si quelqu'un triche ici, l'API refuse.

var PW_AUTH = (function () {
    'use strict';

    var CLE_JETON = 'pw-jeton';
    var CLE_UTILISATEUR = 'pw-utilisateur';

    // localStorage peut être indisponible (navigation privée, réglages) : on ne plante jamais.
    function lire(cle) {
        try { return window.localStorage.getItem(cle); } catch (e) { return null; }
    }
    function ecrire(cle, valeur) {
        try {
            if (valeur === null) { window.localStorage.removeItem(cle); }
            else { window.localStorage.setItem(cle, valeur); }
        } catch (e) { /* tant pis : la session ne sera pas gardée */ }
    }

    function urlApi(chemin) {
        return ((window.PW_CONFIG && window.PW_CONFIG.API_URL) || '') + chemin;
    }

    function getToken() { return lire(CLE_JETON); }

    function getUtilisateur() {
        try { return JSON.parse(lire(CLE_UTILISATEUR)); } catch (e) { return null; }
    }

    function estConnecte() { return Boolean(getToken()); }

    /** Enregistre la session reçue du serveur : { token, user }. */
    function ouvrirSession(donnees) {
        ecrire(CLE_JETON, donnees.token);
        ecrire(CLE_UTILISATEUR, JSON.stringify(donnees.user));
    }

    function deconnecter() {
        ecrire(CLE_JETON, null);
        ecrire(CLE_UTILISATEUR, null);
    }

    /**
     * Appelle l'API. Retourne une promesse de { ok, status, corps }.
     * La promesse est rejetée seulement si le serveur est injoignable.
     * @param {string} chemin  ex. '/api/programmes'
     * @param {{methode?: string, corps?: object, jeton?: boolean}} [options]
     */
    function appeler(chemin, options) {
        options = options || {};
        var entetes = {};
        if (options.corps !== undefined) { entetes['Content-Type'] = 'application/json'; }
        if (options.jeton && getToken()) { entetes.Authorization = 'Bearer ' + getToken(); }

        return fetch(urlApi(chemin), {
            method: options.methode || 'GET',
            headers: entetes,
            body: options.corps === undefined ? undefined : JSON.stringify(options.corps)
        }).then(function (reponse) {
            return reponse.json().then(
                function (corps) { return { ok: reponse.ok, status: reponse.status, corps: corps }; },
                function () { return { ok: reponse.ok, status: reponse.status, corps: null }; }
            );
        });
    }

    /**
     * Demande au serveur « qui suis-je ? » pour vérifier que le jeton est encore bon.
     * Retourne une promesse de l'utilisateur, ou null si on n'est pas (ou plus) connecté.
     * Si le serveur est injoignable, on garde ce qu'on savait déjà.
     */
    function verifierSession() {
        if (!getToken()) { return Promise.resolve(null); }
        return appeler('/api/auth/me', { jeton: true }).then(
            function (r) {
                if (r.ok && r.corps && r.corps.data) {
                    ecrire(CLE_UTILISATEUR, JSON.stringify(r.corps.data.user));
                    return r.corps.data.user;
                }
                if (r.status === 401) { deconnecter(); return null; }
                return getUtilisateur();
            },
            function () { return getUtilisateur(); }
        );
    }

    // ------------------------------------------------------------------
    // Menu : « Connexion » devient « Déconnexion » ; un lien « Admin » apparaît pour les administrateurs.
    // ------------------------------------------------------------------
    var ecouteurAjoute = false;

    function majNav() {
        var lien = document.querySelector('nav a[href$="connexion.html"]');
        if (!lien) { return; }

        // On retire le lien Admin ajouté lors d'un précédent appel, puis on recalcule.
        Array.prototype.forEach.call(document.querySelectorAll('[data-pw-admin]'), function (el) {
            el.parentNode.removeChild(el);
        });

        if (!lien.dataset.texteOrigine) {
            lien.dataset.texteOrigine = lien.textContent;
            lien.dataset.hrefOrigine = lien.getAttribute('href');
        }
        var utilisateur = getUtilisateur();

        if (!estConnecte() || !utilisateur) {
            lien.textContent = lien.dataset.texteOrigine;
            lien.dataset.etat = 'visiteur';
            lien.removeAttribute('title');
            return;
        }

        lien.textContent = 'Déconnexion';
        lien.dataset.etat = 'connecte';
        lien.title = 'Se déconnecter (connecté en tant que ' + utilisateur.prenom + ')';
        lien.removeAttribute('aria-current');

        if (!ecouteurAjoute) {
            ecouteurAjoute = true;
            lien.addEventListener('click', function (evenement) {
                if (lien.dataset.etat !== 'connecte') { return; }
                evenement.preventDefault();
                deconnecter();
                window.location.href = lien.dataset.hrefOrigine;
            });
        }

        if (utilisateur.role === 'admin') {
            var cible = lien.closest('li') || lien;
            var adresse = lien.dataset.hrefOrigine.replace('connexion.html', 'admin.html');
            var a = document.createElement('a');
            a.href = adresse;
            a.textContent = 'Admin';
            if (/admin\.html$/.test(window.location.pathname)) { a.setAttribute('aria-current', 'page'); }

            var element = a;
            if (cible !== lien) { // menu Bootstrap : <li class="nav-item"><a class="nav-link">
                a.className = 'nav-link';
                element = document.createElement('li');
                element.className = 'nav-item';
                element.appendChild(a);
            }
            element.setAttribute('data-pw-admin', '');
            cible.parentNode.insertBefore(element, cible);
        }
    }

    document.addEventListener('DOMContentLoaded', function () {
        majNav();
        // On vérifie auprès du serveur que la session est encore valable, puis on remet le menu à jour.
        if (getToken()) { verifierSession().then(majNav); }
    });

    return {
        urlApi: urlApi,
        getToken: getToken,
        getUtilisateur: getUtilisateur,
        estConnecte: estConnecte,
        ouvrirSession: ouvrirSession,
        deconnecter: deconnecter,
        appeler: appeler,
        verifierSession: verifierSession,
        majNav: majNav
    };
})();
