// videos.js - page publique des vidéos YouTube : GET /api/videos puis une carte par vidéo.
//
// Sécurité : l'API ne donne que l'identifiant de la vidéo (11 caractères). On le revérifie ici
// et c'est NOTRE code qui fabrique l'adresse d'intégration : aucune adresse venant de la base
// n'est jamais copiée telle quelle dans la page. Les textes passent par textContent.
//
// Confidentialité : on utilise youtube-nocookie.com (le mode « sans cookie » de YouTube) et
// loading="lazy" : une vidéo n'est chargée que lorsqu'on s'en approche en faisant défiler la page.

var PW_VIDEOS = (function () {
    'use strict';

    var REGEX_ID = /^[A-Za-z0-9_-]{11}$/;

    /** Adresse d'intégration d'une vidéo, ou null si l'identifiant n'a pas la bonne forme. */
    function adresseIntegration(id) {
        return REGEX_ID.test(id) ? 'https://www.youtube-nocookie.com/embed/' + id : null;
    }

    /** Adresse de la vidéo sur YouTube (lien « Voir sur YouTube »). */
    function adresseYoutube(id) {
        return REGEX_ID.test(id) ? 'https://www.youtube.com/watch?v=' + id : null;
    }

    function creerCarte(video) {
        var adresse = adresseIntegration(video.youtube_id);
        if (!adresse) { return null; }

        var colonne = document.createElement('article');
        colonne.className = 'col-md-6 col-lg-4';
        colonne.id = 'video-' + video.id;

        var carte = document.createElement('div');
        carte.className = 'card h-100 p-3 carte-video';

        var cadre = document.createElement('div');
        cadre.className = 'ratio ratio-16x9';
        var iframe = document.createElement('iframe');
        iframe.src = adresse;
        iframe.title = 'Vidéo : ' + video.titre; // indispensable pour les lecteurs d'écran (RGAA 2.1)
        iframe.loading = 'lazy';
        iframe.allow = 'encrypted-media; picture-in-picture; fullscreen';
        iframe.allowFullscreen = true;
        iframe.referrerPolicy = 'strict-origin-when-cross-origin';
        cadre.appendChild(iframe);

        var corps = document.createElement('div');
        corps.className = 'card-body px-0 pb-0';
        var titre = document.createElement('h2');
        titre.className = 'h5 card-title text-gold';
        titre.textContent = video.titre;
        corps.appendChild(titre);
        if (video.description) {
            var texte = document.createElement('p');
            texte.className = 'card-text';
            texte.textContent = video.description;
            corps.appendChild(texte);
        }

        carte.appendChild(cadre);
        carte.appendChild(corps);
        colonne.appendChild(carte);
        return colonne;
    }

    function initPage() {
        var conteneur = document.getElementById('liste-videos');
        var statut = document.getElementById('statut-videos');
        if (!conteneur) { return; }

        PW_AUTH.appeler('/api/videos').then(function (reponse) {
            if (!reponse.ok || !reponse.corps || !reponse.corps.data) { throw new Error('reponse'); }
            var videos = reponse.corps.data.videos;
            var cartes = videos.map(creerCarte).filter(Boolean);
            if (cartes.length === 0) {
                statut.textContent = 'Aucune vidéo pour le moment. Reviens bientôt !';
                return;
            }
            cartes.forEach(function (c) { conteneur.appendChild(c); });
            statut.textContent = '';
        }).catch(function () {
            statut.textContent = 'Impossible de charger les vidéos pour le moment. Réessaie dans un instant.';
        }).then(function () {
            conteneur.setAttribute('aria-busy', 'false');
        });
    }

    document.addEventListener('DOMContentLoaded', initPage);

    return { adresseIntegration: adresseIntegration, adresseYoutube: adresseYoutube };
})();
