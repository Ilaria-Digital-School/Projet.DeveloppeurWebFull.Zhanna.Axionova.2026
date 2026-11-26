// programmes.js - affichage des programmes récupérés depuis l'API.
//   - PW_PROGRAMMES : petites fonctions partagées (page liste, page détail, page admin)
//   - Sur programmes.html : GET /api/programmes puis création des cartes.
//
// Sécurité : tout texte venant de l'API est inséré avec textContent (jamais innerHTML),
// donc même un titre contenant du HTML ne peut pas s'exécuter dans la page.

var PW_PROGRAMMES = (function () {
    'use strict';

    var NIVEAUX = { debutant: 'Débutant', intermediaire: 'Intermédiaire', avance: 'Avancé' };

    function libelleNiveau(code) { return NIVEAUX[code] || code; }

    function pluriel(nombre) { return nombre + (nombre > 1 ? ' semaines' : ' semaine'); }

    /** « 12 semaines · Intermédiaire · Musculation » */
    function resume(programme) {
        return [pluriel(programme.duree_semaines), libelleNiveau(programme.niveau), programme.objectif.libelle].join(' · ');
    }

    function adresseImage(nomFichier) {
        return '../assets/images/' + encodeURIComponent(nomFichier);
    }

    function element(balise, classe, texte) {
        var el = document.createElement(balise);
        if (classe) { el.className = classe; }
        if (texte !== undefined) { el.textContent = texte; }
        return el;
    }

    /** Construit une carte de programme (même apparence que les cartes écrites à la main). */
    function creerCarte(programme) {
        var article = element('article', 'col-md-4');
        article.id = programme.slug;

        var carte = element('div', 'card h-100 p-3');
        var image = element('img', 'card-img-top');
        image.src = adresseImage(programme.image);
        image.width = 400;
        image.height = 250;
        image.loading = 'lazy';
        image.alt = ''; // décorative : le titre juste en dessous dit déjà de quoi il s'agit

        var corps = element('div', 'card-body text-center');
        corps.appendChild(element('h2', 'h3 card-title text-gold card-title-custom', programme.titre));
        corps.appendChild(element('p', 'meta-programme', resume(programme)));
        corps.appendChild(element('p', 'card-text', programme.description));

        var lien = element('a', 'btn btn-gold w-100', 'DÉCOUVRIR');
        lien.href = 'programme.html?slug=' + encodeURIComponent(programme.slug);
        lien.title = 'Voir le détail du programme ' + programme.titre;
        lien.appendChild(element('span', 'sr-only', ' le programme ' + programme.titre));

        corps.appendChild(lien);
        carte.appendChild(image);
        carte.appendChild(corps);
        article.appendChild(carte);
        return article;
    }

    // ------------------------------------------------------------------
    // Page programmes.html
    // ------------------------------------------------------------------
    function initPageListe() {
        var conteneur = document.getElementById('liste-programmes');
        var statut = document.getElementById('statut-programmes');
        if (!conteneur) { return; }

        // Le HTML contient déjà les 3 programmes d'origine : ils restent affichés si l'API ne répond pas.
        PW_AUTH.appeler('/api/programmes').then(function (reponse) {
            if (!reponse.ok || !reponse.corps || !reponse.corps.data) { throw new Error('reponse'); }
            var programmes = reponse.corps.data.programmes;

            conteneur.textContent = ''; // vide les cartes de secours
            if (programmes.length === 0) {
                statut.textContent = 'Aucun programme disponible pour le moment.';
                return;
            }
            programmes.forEach(function (p) { conteneur.appendChild(creerCarte(p)); });
            statut.textContent = '';

            // Arrivée par une ancre (ex. programmes.html#nutrition-pro) : les cartes n'existaient pas encore au chargement.
            if (window.location.hash) {
                var cible = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
                if (cible) { cible.scrollIntoView(); }
            }
        }).catch(function () {
            statut.textContent = 'Le serveur ne répond pas : les programmes affichés ne sont peut-être pas à jour.';
        }).then(function () {
            conteneur.setAttribute('aria-busy', 'false');
        });
    }

    document.addEventListener('DOMContentLoaded', initPageListe);

    return { libelleNiveau: libelleNiveau, resume: resume, adresseImage: adresseImage, element: element, creerCarte: creerCarte };
})();
