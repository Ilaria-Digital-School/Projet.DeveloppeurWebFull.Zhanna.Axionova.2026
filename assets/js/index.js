// index.js - quiz d'objectif + inscription (page index.html)
// Aucun onclick inline : écouteurs attachés ici via addEventListener().
// Le formulaire crée un compte : POST /api/auth/register (le serveur hache le mot de passe).

document.addEventListener('DOMContentLoaded', function () {
    var boutonsObjectif = document.querySelectorAll('.btn-objectif');
    var champObjectif = document.getElementById('hidden-goal-id');
    var formulaire = document.getElementById('formulaire-email');
    var champPrenom = document.getElementById('champ-nom');

    /**
     * Affiche le formulaire d'inscription et mémorise l'objectif choisi.
     * @param {string} id - "perte_de_poids", "renforcement_musculaire" ou "nutrition"
     */
    function choisir(id) {
        champObjectif.value = id;
        formulaire.hidden = false;
        champPrenom.focus();
    }

    boutonsObjectif.forEach(function (bouton) {
        bouton.addEventListener('click', function () {
            choisir(bouton.dataset.objectif);
        });
    });

    PW.initFormulaire(formulaire, {
        url: PW_AUTH.urlApi('/api/auth/register'),
        inclureMotDePasse: true,
        succes: 'Compte créé, bienvenue !',
        apres: function (corps) {
            // Le serveur nous connecte directement : on garde le jeton puis on montre les programmes.
            PW_AUTH.ouvrirSession(corps.data);
            window.setTimeout(function () { window.location.href = 'pages/programmes.html'; }, 1200);
        }
    });
});
