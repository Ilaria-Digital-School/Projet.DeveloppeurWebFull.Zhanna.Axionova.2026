// programme.js - page de détail d'un programme (programme.html?slug=prise-de-masse ou ?id=1)
// Appelle GET /api/programmes/:ref puis remplit la page.

document.addEventListener('DOMContentLoaded', function () {
    var chargement = document.getElementById('detail-chargement');
    var erreur = document.getElementById('detail-erreur');
    var detail = document.getElementById('detail');

    function afficherErreur(texte) {
        chargement.hidden = true;
        erreur.textContent = texte;
        erreur.hidden = false;
    }

    // On accepte un slug (prise-de-masse) ou un numéro (2), rien d'autre.
    var parametres = new URLSearchParams(window.location.search);
    var ref = parametres.get('slug') || parametres.get('id') || '';
    if (!/^([a-z0-9-]{1,80}|\d{1,9})$/.test(ref)) {
        afficherErreur('Programme introuvable.');
        return;
    }

    PW_AUTH.appeler('/api/programmes/' + encodeURIComponent(ref)).then(function (reponse) {
        if (reponse.status === 404) { afficherErreur('Programme introuvable.'); return; }
        if (!reponse.ok || !reponse.corps || !reponse.corps.data) {
            afficherErreur('Impossible de charger ce programme pour le moment.');
            return;
        }
        var p = reponse.corps.data.programme;

        document.title = p.titre + ' - Power Website';
        document.getElementById('detail-titre').textContent = p.titre;
        document.getElementById('detail-meta').textContent = PW_PROGRAMMES.resume(p);
        document.getElementById('detail-description').textContent = p.description;
        document.getElementById('detail-contenu').textContent = p.contenu;
        document.getElementById('detail-image').src = PW_PROGRAMMES.adresseImage(p.image);

        chargement.hidden = true;
        detail.hidden = false;
    }).catch(function () {
        afficherErreur('Le serveur ne répond pas. Réessaie dans un instant.');
    });
});
